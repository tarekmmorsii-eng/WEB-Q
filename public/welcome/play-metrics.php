<?php
declare(strict_types=1);

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Content-Type-Options: nosniff');

$locales = explode(' ', 'am ar bn bs de en es fa fil fr ha hi id ja kk ko ku ms om ru rw si sq sw ta tr ur uz vi yo zh');
$placements = ['header', 'hero', 'footer'];
$reportHash = 'b5964bbc9c53094317a6e971675e48c38b79466b8a191a620b8446444ced0068';
$directory = dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/\\')) . '/.mushaf-welcome-metrics';
$metricFile = $directory . '/google-play.json';
$action = $_POST['action'] ?? '';

function fail(int $code): void {
    http_response_code($code);
    exit;
}

function readTotals(string $file): array {
    if (!is_file($file)) {
        return ['since' => gmdate('Y-m-d'), 'clicks' => 0, 'browsers' => 0, 'days' => [], 'sources' => [], 'campaigns' => []];
    }
    $data = file_get_contents($file);
    return json_decode($data === false ? '' : $data, true, 512, JSON_THROW_ON_ERROR) + ['campaigns' => []];
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action !== 'report') {
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== 'https://mushafalmurajaa.com' || (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 512) {
        fail(403);
    }

    $lang = $_POST['lang'] ?? '';
    $placement = $_POST['placement'] ?? '';
    $first = $_POST['first'] ?? '';
    $sourceTag = $_POST['source'] ?? '';
    $campaign = $_POST['campaign'] ?? '';
    $ad = $_POST['ad'] ?? '';
    $visit = $action === 'visit';
    foreach ([[$sourceTag, 24], [$campaign, 64], [$ad, 64]] as [$label, $limit]) {
        if (!is_string($label) || strlen($label) > $limit || ($label !== '' && !preg_match('/^[a-z0-9_-]+$/iD', $label))) fail(400);
    }
    $hasCampaign = $sourceTag !== '' && $campaign !== '';
    if (!in_array($lang, $locales, true)
        || ($visit ? !$hasCampaign : ($action !== '' || !in_array($placement, $placements, true) || !in_array($first, ['0','1'], true)))) {
        fail(400);
    }

    if (!is_dir($directory) && !@mkdir($directory, 0700) && !is_dir($directory)) fail(503);
    $lock = @fopen($directory . '/write.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) fail(503);
    try {
        $totals = readTotals($metricFile);
        $day = gmdate('Y-m-d');
        $source = $lang . ':' . $placement;
        if (!$visit) {
            ++$totals['clicks'];
            $totals['browsers'] += (int) $first;
            $totals['days'][$day] = ($totals['days'][$day] ?? 0) + 1;
            $totals['sources'][$source] = ($totals['sources'][$source] ?? 0) + 1;
        }
        if ($hasCampaign) {
            $campaignKey = implode(':', [$sourceTag, $campaign, $ad]);
            if (!isset($totals['campaigns'][$campaignKey]) && count($totals['campaigns']) >= 1000) $campaignKey = 'other';
            $totals['campaigns'][$campaignKey] ??= ['visits' => 0, 'clicks' => 0];
            ++$totals['campaigns'][$campaignKey][$visit ? 'visits' : 'clicks'];
        }
        $payload = json_encode($totals, JSON_THROW_ON_ERROR);
        $temp = $directory . '/google-play.tmp';
        if (file_put_contents($temp, $payload) !== strlen($payload) || !rename($temp, $metricFile)) fail(503);
    } catch (Throwable $error) {
        fail(503);
    } finally {
        fclose($lock);
    }
    fail(204);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $key = $_POST['key'] ?? '';
    if (!is_string($key) || !hash_equals($reportHash, hash('sha256', $key))) fail(403);
    header('Content-Type: application/json; charset=UTF-8');
    try {
        if (!is_dir($directory) && !@mkdir($directory, 0700) && !is_dir($directory)) fail(503);
        if (!is_writable($directory)) fail(503);
        echo json_encode(readTotals($metricFile), JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
    } catch (Throwable $error) {
        fail(503);
    }
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') fail(405);
header('Content-Type: text/html; charset=UTF-8');
?>
<!doctype html>
<html lang="ar" dir="rtl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>&#1578;&#1602;&#1585;&#1610;&#1585; Google Play</title>
<main>
  <h1>&#1578;&#1602;&#1585;&#1610;&#1585; &#1590;&#1594;&#1591;&#1575;&#1578; Google Play</h1>
  <form method="post">
    <input type="hidden" name="action" value="report">
    <label>&#1605;&#1601;&#1578;&#1575;&#1581; &#1575;&#1604;&#1578;&#1602;&#1585;&#1610;&#1585; <input name="key" type="password" autocomplete="off" required></label>
    <button type="submit">&#1593;&#1585;&#1590; &#1575;&#1604;&#1578;&#1602;&#1585;&#1610;&#1585;</button>
  </form>
</main>
</html>
