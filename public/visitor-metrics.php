<?php
declare(strict_types=1);

header('Cache-Control: no-store, max-age=0');
header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');

function fail(int $status, string $code = 'request_failed'): void {
    http_response_code($status);
    echo json_encode(['code' => $code]);
    exit;
}

function respond(array $data): void {
    echo json_encode($data, JSON_THROW_ON_ERROR);
    exit;
}

function readMetrics(string $file): array {
    if (!is_file($file)) return ['total' => 0, 'days' => [], 'dailyDevices' => [], 'dailyCountries' => [], 'active' => []];
    $contents = file_get_contents($file);
    $decoded = json_decode($contents === false ? '' : $contents, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($decoded)) throw new RuntimeException('Visitor metrics storage is invalid.');
    return [
        'total' => max(0, (int) ($decoded['total'] ?? 0)),
        'days' => is_array($decoded['days'] ?? null) ? $decoded['days'] : [],
        'dailyDevices' => is_array($decoded['dailyDevices'] ?? null) ? $decoded['dailyDevices'] : [],
        'dailyCountries' => is_array($decoded['dailyCountries'] ?? null) ? $decoded['dailyCountries'] : [],
        'active' => is_array($decoded['active'] ?? null) ? $decoded['active'] : [],
    ];
}

function reportValues(array $metrics, string $period = 'last7Days'): array {
    $utc = new DateTimeZone('UTC');
    $today = new DateTimeImmutable('today', $utc);
    $todayKey = $today->format('Y-m-d');
    $days = $metrics['days'];
    $sum = static function (string $start, string $end) use ($days): int {
        $result = 0;
        foreach ($days as $date => $count) {
            if (is_string($date) && $date >= $start && $date <= $end) $result += max(0, (int) $count);
        }
        return $result;
    };
    $activeCutoff = time() - 86_400;
    $last24Hours = 0;
    foreach ($metrics['active'] as $entry) {
        $lastSeen = is_array($entry) ? (int) ($entry['seen'] ?? 0) : (int) $entry;
        if ($lastSeen >= $activeCutoff) ++$last24Hours;
    }
    $start = static fn (string $relative): string => $today->modify($relative)->format('Y-m-d');
    $ranges = [
        'yesterday' => [$today->modify('-1 day')->format('Y-m-d'), $today->modify('-1 day')->format('Y-m-d')],
        'last7Days' => [$start('-6 days'), $todayKey],
        'thisMonth' => [$today->modify('first day of this month')->format('Y-m-d'), $todayKey],
        'last3Months' => [$start('-3 months'), $todayKey],
        'last6Months' => [$start('-6 months'), $todayKey],
        'lastYear' => [$start('-1 year'), $todayKey],
        'last2Years' => [$start('-2 years'), $todayKey],
    ];
    $period = isset($ranges[$period]) ? $period : 'last7Days';
    [$rangeStart, $rangeEnd] = $ranges[$period];
    $aggregateDailyMap = static function (array $dailyMap) use ($rangeStart, $rangeEnd): array {
        $totals = [];
        foreach ($dailyMap as $date => $counts) {
            if (!is_string($date) || $date < $rangeStart || $date > $rangeEnd || !is_array($counts)) continue;
            foreach ($counts as $key => $count) {
                if (!is_string($key)) continue;
                $totals[$key] = ($totals[$key] ?? 0) + max(0, (int) $count);
            }
        }
        arsort($totals);
        return $totals;
    };
    $result = [
        'last24Hours' => $last24Hours,
        'total' => (int) $metrics['total'],
        'yesterday' => $sum(...$ranges['yesterday']),
        'last7Days' => $sum(...$ranges['last7Days']),
        'thisMonth' => $sum(...$ranges['thisMonth']),
        'last3Months' => $sum(...$ranges['last3Months']),
        'last6Months' => $sum(...$ranges['last6Months']),
        'lastYear' => $sum(...$ranges['lastYear']),
        'last2Years' => $sum(...$ranges['last2Years']),
        'breakdown' => [
            'devices' => $aggregateDailyMap($metrics['dailyDevices']),
            'countries' => $aggregateDailyMap($metrics['dailyCountries']),
        ],
    ];
    return $result;
}

function requestCountry(): string {
    $candidates = [
        $_SERVER['HTTP_CF_IPCOUNTRY'] ?? '',
        $_SERVER['HTTP_CLOUDFRONT_VIEWER_COUNTRY'] ?? '',
        $_SERVER['HTTP_FASTLY_CLIENT_COUNTRY'] ?? '',
        $_SERVER['GEOIP_COUNTRY_CODE'] ?? '',
    ];
    foreach ($candidates as $candidate) {
        if (is_string($candidate) && preg_match('/^[A-Za-z]{2}$/D', $candidate)) {
            $code = strtoupper($candidate);
            if (!in_array($code, ['XX', 'T1'], true)) return $code;
        }
    }
    return 'ZZ';
}

function startReportSession(): void {
    session_name('mushaf_visitor_report');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => !empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off',
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigins = ['https://mushafalmurajaa.com', 'https://www.mushafalmurajaa.com'];
$originHost = is_string($origin) ? parse_url($origin, PHP_URL_HOST) : null;
$isLocalPreview = is_string($originHost)
    && in_array(strtolower($originHost), ['localhost', '127.0.0.1', '::1'], true)
    && parse_url($origin, PHP_URL_SCHEME) === 'http';
if (!in_array($origin, $allowedOrigins, true) && !$isLocalPreview) fail(403);
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 512) fail(400);

$action = $_POST['action'] ?? '';
$directory = dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/\\')) . '/.mushaf-site-visitor-metrics';
$metricFile = $directory . '/visitors.json';

if ($action === 'pulse') {
    $visitor = $_POST['visitor'] ?? '';
    $device = $_POST['device'] ?? 'unknown';
    if (!is_string($device) || !in_array($device, ['phone', 'tablet', 'computer', 'unknown'], true)) $device = 'unknown';
    if (!is_string($visitor) || !preg_match('/^[a-zA-Z0-9_-]{16,80}$/D', $visitor)) fail(400);
    if (!is_dir($directory) && !@mkdir($directory, 0700) && !is_dir($directory)) fail(503, 'storage_unavailable');
    @chmod($directory, 0700);
    $lock = @fopen($directory . '/write.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) fail(503, 'storage_unavailable');
    try {
        $metrics = readMetrics($metricFile);
        $now = time();
        $cutoff = $now - 86_400;
        foreach ($metrics['active'] as $key => $entry) {
            $lastSeen = is_array($entry) ? (int) ($entry['seen'] ?? 0) : (int) $entry;
            if ($lastSeen < $cutoff) unset($metrics['active'][$key]);
        }
        $oldestReportDay = (new DateTimeImmutable('@' . $now))
            ->setTimezone(new DateTimeZone('UTC'))
            ->modify('-2 years')
            ->format('Y-m-d');
        foreach ($metrics['days'] as $day => $_count) {
            if (is_string($day) && $day < $oldestReportDay) {
                unset($metrics['days'][$day], $metrics['dailyDevices'][$day], $metrics['dailyCountries'][$day]);
            }
        }
        $visitorKey = hash('sha256', $visitor);
        $country = requestCountry();
        $entry = $metrics['active'][$visitorKey] ?? null;
        $isNewSession = $entry === null;
        if ($isNewSession) {
            ++$metrics['total'];
        }
        $day = gmdate('Y-m-d', $now);
        $oldDay = is_array($entry) ? (string) ($entry['countedDay'] ?? '') : '';
        $oldDevice = is_array($entry) ? (string) ($entry['device'] ?? 'unknown') : 'unknown';
        $oldCountry = is_array($entry) ? (string) ($entry['country'] ?? 'ZZ') : 'ZZ';
        if ($isNewSession || $oldDay !== $day) {
            $metrics['days'][$day] = (int) ($metrics['days'][$day] ?? 0) + 1;
            $metrics['dailyDevices'][$day][$device] = (int) ($metrics['dailyDevices'][$day][$device] ?? 0) + 1;
            $metrics['dailyCountries'][$day][$country] = (int) ($metrics['dailyCountries'][$day][$country] ?? 0) + 1;
        } elseif (is_array($entry)) {
            if ($oldDevice !== $device) {
                $metrics['dailyDevices'][$day][$oldDevice] = max(0, (int) ($metrics['dailyDevices'][$day][$oldDevice] ?? 0) - 1);
                $metrics['dailyDevices'][$day][$device] = (int) ($metrics['dailyDevices'][$day][$device] ?? 0) + 1;
            }
            if ($oldCountry !== $country) {
                $metrics['dailyCountries'][$day][$oldCountry] = max(0, (int) ($metrics['dailyCountries'][$day][$oldCountry] ?? 0) - 1);
                $metrics['dailyCountries'][$day][$country] = (int) ($metrics['dailyCountries'][$day][$country] ?? 0) + 1;
            }
        }
        $metrics['active'][$visitorKey] = ['seen' => $now, 'countedDay' => $day, 'device' => $device, 'country' => $country];
        $payload = json_encode($metrics, JSON_THROW_ON_ERROR);
        $temporaryFile = $metricFile . '.tmp';
        if (file_put_contents($temporaryFile, $payload, LOCK_EX) !== strlen($payload) || !@rename($temporaryFile, $metricFile)) {
            @unlink($temporaryFile);
            throw new RuntimeException('Could not save visitor metrics.');
        }
        @chmod($metricFile, 0600);
        $result = reportValues($metrics);
    } catch (Throwable $error) {
        flock($lock, LOCK_UN);
        fclose($lock);
        fail(503, 'storage_unavailable');
    }
    flock($lock, LOCK_UN);
    fclose($lock);
    respond(['last24Hours' => $result['last24Hours'], 'total' => $result['total']]);
}

if ($action === 'unlock') {
    $configuredKey = getenv('MUSHAF_VISITOR_REPORT_KEY');
    $providedKey = $_POST['key'] ?? '';
    if (!is_string($configuredKey) || strlen($configuredKey) < 32) fail(503, 'setup_required');
    if (!is_string($providedKey) || !hash_equals($configuredKey, $providedKey)) fail(403, 'invalid_key');
    startReportSession();
    session_regenerate_id(true);
    $_SESSION['visitor_report_until'] = time() + 1_800;
    session_write_close();
} elseif ($action === 'report') {
    startReportSession();
    $authorized = isset($_SESSION['visitor_report_until']) && (int) $_SESSION['visitor_report_until'] > time();
    session_write_close();
    if (!$authorized) fail(401, 'locked');
} elseif ($action === 'lock') {
    startReportSession();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42_000,
            'path' => $params['path'],
            'domain' => $params['domain'],
            'secure' => $params['secure'],
            'httponly' => $params['httponly'],
            'samesite' => $params['samesite'] ?? 'Strict',
        ]);
    }
    session_destroy();
    respond(['ok' => true]);
} else {
    fail(400);
}

try {
    $period = $_POST['period'] ?? 'last7Days';
    respond(['report' => reportValues(readMetrics($metricFile), is_string($period) ? $period : 'last7Days')]);
} catch (Throwable $error) {
    fail(503, 'storage_unavailable');
}

