param(
    [switch]$PrepareFontsOnly,
    [string]$OutputPath,
    [string]$CorrectedFontDirectory,
    [string]$ArabicLabel = 'مصحف المراجعة - تجربة التجويد',
    [string]$EnglishLabel = 'Revision Mushaf - Tajweed trial'
)

$ErrorActionPreference = 'Stop'

$trialRoot = Split-Path -Parent $PSScriptRoot
$commonGitDir = & git -C $trialRoot rev-parse --path-format=absolute --git-common-dir
if ($LASTEXITCODE -ne 0) { throw 'Cannot locate the shared repository.' }
$workspaceRoot = Split-Path -Parent $commonGitDir
if ($workspaceRoot -eq $trialRoot) { throw 'Build the Tajweed trial from its separate worktree.' }

$androidRoot = Join-Path $trialRoot 'android'
$buildRoot = Join-Path $trialRoot 'artifacts/tajweed-page4-build'
$androidTemplate = Join-Path $workspaceRoot 'artifacts/unified-controls-worktree/android'
$sharedModules = Join-Path $workspaceRoot 'node_modules'
$trialModules = Join-Path $trialRoot 'node_modules'
$gradleCache = Join-Path $workspaceRoot '.gradle-user-home'
$androidCache = Join-Path $workspaceRoot '.android-user-home'
$debugKey = Join-Path $androidCache 'debug.keystore'
$fontManifestPath = Join-Path $trialRoot 'constants/juzOneTajweedFontIntegrity.json'
$fontCacheDirectory = Join-Path $buildRoot 'fonts/v4'
$trialPages = 1..604

$prepareFonts = @'
import base64
import hashlib
import json
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from http.client import IncompleteRead
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

manifest_path, cache_dir = map(Path, sys.argv[1:])
manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
pages = range(1, 605)
if set(manifest) != {str(page) for page in pages}:
    sys.exit('The reviewed font manifest must contain exactly pages 1–604.')
for page in pages:
    if not re.fullmatch(r'sha256-[A-Za-z0-9+/]{43}=', manifest[str(page)]):
        sys.exit(f'Missing or invalid reviewed font checksum for page {page}.')
cache_dir.mkdir(parents=True, exist_ok=True)

def verify(page, content):
    digest = base64.b64encode(hashlib.sha256(content).digest()).decode('ascii')
    if f'sha256-{digest}' != manifest[str(page)]:
        raise ValueError(f'Font for page {page} differs from the reviewed font.')

def prepare(page):
    destination = cache_dir / f'p{page}.woff2'
    if destination.exists():
        verify(page, destination.read_bytes())
        return False

    url = f'https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/{destination.name}'
    for attempt in range(3):
        try:
            with urlopen(url, timeout=25) as response:
                content = response.read(1024 * 1024)
            break
        except HTTPError as error:
            if attempt == 2 or error.code not in (408, 429, 500, 502, 503, 504):
                raise RuntimeError(f'Could not download the reviewed font for page {page}.') from error
        except (OSError, IncompleteRead) as error:
            if attempt == 2:
                raise RuntimeError(f'Could not download the reviewed font for page {page}.') from error
        time.sleep(2 ** attempt)

    verify(page, content)
    temporary = destination.with_suffix('.tmp')
    try:
        temporary.write_bytes(content)
        temporary.replace(destination)
    finally:
        temporary.unlink(missing_ok=True)
    return True

with ThreadPoolExecutor(max_workers=6) as executor:
    downloaded = sum(executor.map(prepare, pages))
print(f'Verified {len(pages)} reviewed fonts ({downloaded} downloaded).')
'@

New-Item -ItemType Directory -Force -Path $buildRoot | Out-Null
$buildLock = [IO.File]::Open((Join-Path $buildRoot 'build.lock'), 'OpenOrCreate', 'Write', 'None')
$releaseProperties = Join-Path $androidRoot 'keystore.properties'
$createdReleaseProperties = $false
$previousEnvironment = @{}

try {
    & python -B -c $prepareFonts $fontManifestPath $fontCacheDirectory
    if ($LASTEXITCODE -ne 0) { throw 'Could not prepare the reviewed Tajweed fonts.' }
    if ($PrepareFontsOnly) { return }

    foreach ($requiredPath in @($androidTemplate, $sharedModules, $gradleCache, $debugKey)) {
        if (-not (Test-Path -LiteralPath $requiredPath)) {
            throw "Missing local build dependency: $requiredPath"
        }
    }

    if (-not (Test-Path -LiteralPath $trialModules)) {
        New-Item -ItemType Junction -Path $trialModules -Target $sharedModules | Out-Null
    }

    $localProperties = Join-Path $androidRoot 'local.properties'
    if (-not (Test-Path -LiteralPath $localProperties)) {
        Copy-Item -LiteralPath (Join-Path $workspaceRoot 'android/local.properties') -Destination $localProperties
    }

    $cordovaTemplate = Join-Path $androidTemplate 'capacitor-cordova-android-plugins'
    $cordovaRoot = Join-Path $androidRoot 'capacitor-cordova-android-plugins'
    if (-not (Test-Path -LiteralPath (Join-Path $cordovaRoot 'build.gradle'))) {
        New-Item -ItemType Directory -Force -Path $cordovaRoot | Out-Null
        $cordovaFiles = @('build.gradle', 'cordova.variables.gradle', 'src') | ForEach-Object { Join-Path $cordovaTemplate $_ }
        Copy-Item -LiteralPath $cordovaFiles -Destination $cordovaRoot -Recurse
    }

    # The inherited Gradle project evaluates release signing even for a debug build.
    # Supply disposable debug credentials if this worktree has no local config.
    if (-not (Test-Path -LiteralPath $releaseProperties)) {
        $debugKeyForGradle = $debugKey.Replace('\', '/')
        $properties = "storeFile=$debugKeyForGradle`nstorePassword=android`nkeyAlias=androiddebugkey`nkeyPassword=android`n"
        [IO.File]::WriteAllText($releaseProperties, $properties)
        $createdReleaseProperties = $true
    }

    $nativeAssets = Join-Path $buildRoot 'assets'
    $webAssets = Join-Path $nativeAssets 'public'
    $trialResources = Join-Path $buildRoot 'res'
    $localizedNames = @{
        'values' = $ArabicLabel
        'values-en' = $EnglishLabel
    }
    foreach ($localeFolder in $localizedNames.Keys) {
        $resourceFolder = Join-Path $trialResources $localeFolder
        New-Item -ItemType Directory -Force -Path $resourceFolder | Out-Null
        $trialLabel = [Security.SecurityElement]::Escape($localizedNames[$localeFolder])
        [IO.File]::WriteAllText((Join-Path $resourceFolder 'strings.xml'), @"
<resources>
    <string name="app_name">$trialLabel</string>
    <string name="title_activity_main">$trialLabel</string>
</resources>
"@)
    }

    $initPath = Join-Path $buildRoot 'trial.init.gradle'
    $initScript = @'
gradle.beforeProject { project ->
    def relativePath = project.path == ':' ? 'root' : project.path.substring(1).replace(':', '/')
    project.layout.buildDirectory.set(new File(System.getenv('MUSHAF_PAGE4_GRADLE_OUT'), relativePath))
    if (project.path != ':app') return
    project.pluginManager.withPlugin('com.android.application') {
        project.extensions.getByName('androidComponents').finalizeDsl { android ->
            android.sourceSets.getByName('main').assets.setSrcDirs([new File(System.getenv('MUSHAF_PAGE4_NATIVE_ASSETS'))])
            android.sourceSets.getByName('debug').res.srcDir(System.getenv('MUSHAF_PAGE4_TRIAL_RES'))
            android.signingConfigs.getByName('debug').storeFile = new File(System.getenv('MUSHAF_PAGE4_DEBUG_KEY'))
        }
    }
}
'@
    [IO.File]::WriteAllText($initPath, $initScript)

    $trialEnvironment = @{
        ANDROID_USER_HOME = $androidCache
        GRADLE_USER_HOME = $gradleCache
        MUSHAF_PAGE4_NATIVE_ASSETS = $nativeAssets
        MUSHAF_PAGE4_TRIAL_RES = $trialResources
        MUSHAF_PAGE4_DEBUG_KEY = $debugKey
        MUSHAF_PAGE4_GRADLE_OUT = (Join-Path $buildRoot 'gradle')
    }
    foreach ($variableName in $trialEnvironment.Keys) {
        $previousEnvironment[$variableName] = [Environment]::GetEnvironmentVariable($variableName, 'Process')
        [Environment]::SetEnvironmentVariable($variableName, $trialEnvironment[$variableName], 'Process')
    }

    Push-Location -LiteralPath $trialRoot
    try {
        $webLog = Join-Path $buildRoot 'web-build.log'
        & npm.cmd run build -- --mode tajweed-juz1-font-trial --outDir $webAssets *> $webLog
        if ($LASTEXITCODE -ne 0) { throw "Trial web build failed. See $webLog" }

        $trialFontDirectory = Join-Path $webAssets 'fonts/tajweed-juz1-font-trial'
        New-Item -ItemType Directory -Force -Path $trialFontDirectory | Out-Null
        $cachedFonts = $trialPages | ForEach-Object { Join-Path $fontCacheDirectory "p$_.woff2" }
        Copy-Item -LiteralPath $cachedFonts -Destination $trialFontDirectory -Force

        if ($CorrectedFontDirectory) {
            $reviewed = @{
                'p60-tajweed-wasla-v2.woff2' = 'f4f00035a8a4725b055e2890c0e88ed0316940548809aefaa603bbf42ecf1cea'
                'p475-tajweed-word-slots-v4.woff2' = '387764a150944f7823972a8e51bc399a6570fa9c8b97b5427bbd85c3dfe83922'
            }
            foreach ($name in $reviewed.Keys) {
                $source = Join-Path $CorrectedFontDirectory $name
                if ((Get-FileHash -LiteralPath $source).Hash -ne $reviewed[$name]) {
                    throw "The corrected Tajweed font differs from the reviewed build: $name"
                }
                Copy-Item -LiteralPath $source -Destination (Join-Path $trialFontDirectory $name) -Force
            }
        } else {
            $savedPythonPath = $env:PYTHONPATH
            try {
                $fontAuditDependencies = Join-Path $buildRoot 'font-audit-deps'
                if (Test-Path -LiteralPath $fontAuditDependencies) {
                    $env:PYTHONPATH = (@($fontAuditDependencies, $savedPythonPath) | Where-Object { $_ }) -join [IO.Path]::PathSeparator
                }
                & python -B 'scripts/build-tajweed-wasla-font.py' 'public/fonts/v2/p60.woff2' (Join-Path $trialFontDirectory 'p60-tajweed-wasla-v2.woff2')
                if ($LASTEXITCODE -ne 0) { throw 'Could not build the local V2 wasla color font for page 60.' }
                & python -B 'scripts/build-tajweed-word-slot-font.py' 'public/fonts/v2/p475.woff2' (Join-Path $fontCacheDirectory 'p475.woff2') (Join-Path $trialFontDirectory 'p475-tajweed-word-slots-v4.woff2')
                if ($LASTEXITCODE -ne 0) { throw 'Could not build the corrected Tajweed word font for page 475.' }
            } finally {
                $env:PYTHONPATH = $savedPythonPath
            }
        }

        $capacitorFiles = @('capacitor.config.json', 'capacitor.plugins.json') | ForEach-Object {
            Join-Path $androidTemplate "app/src/main/assets/$_"
        }
        Copy-Item -LiteralPath $capacitorFiles -Destination $nativeAssets -Force

        $nativeLog = Join-Path $buildRoot 'android-build.log'
        & (Join-Path $androidRoot 'gradlew.bat') -p $androidRoot -g $gradleCache -I $initPath -PtajweedTrial=true :app:assembleBetaDebug --offline *> $nativeLog
        if ($LASTEXITCODE -ne 0) { throw "Trial Android build failed. See $nativeLog" }
    } finally {
        Pop-Location
    }

    $apk = Join-Path $buildRoot 'gradle/app/outputs/apk/beta/debug/app-beta-arm64-v8a-debug.apk'
    $packageOutput = if ($OutputPath) { $OutputPath } else { Join-Path $workspaceRoot 'APK/mushaf-beta-tajweed-full-trial-arm64.apk' }
    Copy-Item -LiteralPath $apk -Destination $packageOutput -Force
    Write-Output $packageOutput
} finally {
    foreach ($variableName in $previousEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($variableName, $previousEnvironment[$variableName], 'Process')
    }
    if ($createdReleaseProperties) { Remove-Item -LiteralPath $releaseProperties }
    $buildLock.Dispose()
}
