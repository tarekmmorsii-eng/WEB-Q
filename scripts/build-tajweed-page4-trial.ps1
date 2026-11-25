$ErrorActionPreference = 'Stop'

$trialRoot = Split-Path -Parent $PSScriptRoot
$commonGitDir = & git -C $trialRoot rev-parse --path-format=absolute --git-common-dir
if ($LASTEXITCODE -ne 0) { throw 'Cannot locate the shared repository.' }
$workspaceRoot = Split-Path -Parent $commonGitDir
if ($workspaceRoot -eq $trialRoot) { throw 'Build the Juz 1 Tajweed trial from its separate worktree.' }

$androidRoot = Join-Path $trialRoot 'android'
$buildRoot = Join-Path $trialRoot 'artifacts/tajweed-page4-build'
$androidTemplate = Join-Path $workspaceRoot 'artifacts/unified-controls-worktree/android'
$sharedModules = Join-Path $workspaceRoot 'node_modules'
$trialModules = Join-Path $trialRoot 'node_modules'
$gradleCache = Join-Path $workspaceRoot '.gradle-user-home'
$androidCache = Join-Path $workspaceRoot '.android-user-home'
$debugKey = Join-Path $androidCache 'debug.keystore'
foreach ($requiredPath in @($androidTemplate, $sharedModules, $gradleCache, $debugKey)) {
    if (-not (Test-Path -LiteralPath $requiredPath)) {
        throw "Missing local build dependency: $requiredPath"
    }
}

New-Item -ItemType Directory -Force -Path $buildRoot | Out-Null
$buildLock = [IO.File]::Open((Join-Path $buildRoot 'build.lock'), 'OpenOrCreate', 'Write', 'None')
$releaseProperties = Join-Path $androidRoot 'keystore.properties'
$createdReleaseProperties = $false
$previousEnvironment = @{}

try {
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
        'values' = 'مصحف المراجعة - تجربة التجويد'
        'values-en' = 'Revision Mushaf - Tajweed trial'
    }
    foreach ($localeFolder in $localizedNames.Keys) {
        $resourceFolder = Join-Path $trialResources $localeFolder
        New-Item -ItemType Directory -Force -Path $resourceFolder | Out-Null
        $trialLabel = $localizedNames[$localeFolder]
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

        $fontManifestPath = Join-Path $trialRoot 'constants/juzOneTajweedFontIntegrity.json'
        $fontManifest = Get-Content -Raw -LiteralPath $fontManifestPath | ConvertFrom-Json
        $trialPages = 1..21
        if (@($fontManifest.PSObject.Properties).Count -ne $trialPages.Count) {
            throw 'The reviewed font manifest must contain exactly pages 1–21.'
        }

        $fontCacheDirectory = Join-Path $buildRoot 'fonts/v4'
        $trialFontDirectory = Join-Path $webAssets 'fonts/tajweed-juz1-font-trial'
        New-Item -ItemType Directory -Force -Path $fontCacheDirectory, $trialFontDirectory | Out-Null
        $downloadFont = @'
import base64
import hashlib
import sys
import urllib.request
from pathlib import Path

url, destination, expected = sys.argv[1:]
with urllib.request.urlopen(url, timeout=25) as response:
    content = response.read()
integrity = 'sha256-' + base64.b64encode(hashlib.sha256(content).digest()).decode('ascii')
if integrity != expected:
    sys.exit('Downloaded font differs from the reviewed font.')
with Path(destination).open('xb') as font:
    font.write(content)
'@

        $fontDigest = [Security.Cryptography.SHA256]::Create()
        try {
            foreach ($trialPage in $trialPages) {
                $expectedIntegrity = $fontManifest.PSObject.Properties[[string]$trialPage].Value
                if ($expectedIntegrity -cnotmatch '\Asha256-[A-Za-z0-9+/]{43}=\z') {
                    throw "Missing or invalid reviewed font checksum for page $trialPage."
                }
                $fontName = "p$trialPage.woff2"
                $fontCache = Join-Path $fontCacheDirectory $fontName
                if (-not (Test-Path -LiteralPath $fontCache)) {
                    $fontUrl = "https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/$fontName"
                    & python -B -c $downloadFont $fontUrl $fontCache $expectedIntegrity
                    if ($LASTEXITCODE -ne 0) { throw "Could not download the reviewed font for page $trialPage." }
                }
                $fontBytes = [IO.File]::ReadAllBytes($fontCache)
                $actualIntegrity = 'sha256-' + [Convert]::ToBase64String($fontDigest.ComputeHash($fontBytes))
                if ($actualIntegrity -cne $expectedIntegrity) {
                    throw "Cached font for page $trialPage differs from the reviewed font."
                }
                [IO.File]::WriteAllBytes((Join-Path $trialFontDirectory $fontName), $fontBytes)
            }
        } finally {
            $fontDigest.Dispose()
        }

        $capacitorFiles = @('capacitor.config.json', 'capacitor.plugins.json') | ForEach-Object {
            Join-Path $androidTemplate "app/src/main/assets/$_"
        }
        Copy-Item -LiteralPath $capacitorFiles -Destination $nativeAssets -Force

        $nativeLog = Join-Path $buildRoot 'android-build.log'
        & (Join-Path $androidRoot 'gradlew.bat') -p $androidRoot -g $gradleCache -I $initPath -PpageFourTajweedTrial=true :app:assembleBetaDebug --offline *> $nativeLog
        if ($LASTEXITCODE -ne 0) { throw "Trial Android build failed. See $nativeLog" }
    } finally {
        Pop-Location
    }

    $apk = Join-Path $buildRoot 'gradle/app/outputs/apk/beta/debug/app-beta-arm64-v8a-debug.apk'
    $packageOutput = Join-Path $workspaceRoot 'APK/mushaf-tajweed-juz1-font-trial-arm64.apk'
    Copy-Item -LiteralPath $apk -Destination $packageOutput -Force
    Write-Output $packageOutput
} finally {
    foreach ($variableName in $previousEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($variableName, $previousEnvironment[$variableName], 'Process')
    }
    if ($createdReleaseProperties) { Remove-Item -LiteralPath $releaseProperties }
    $buildLock.Dispose()
}
