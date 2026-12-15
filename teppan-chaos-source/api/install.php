<?php
// One-time installer: creates the tables. Protected by config 'install_key'.
//   Browser: https://example.com/teppan-chaos/api/install.php?key=<install_key>
//   CLI:     php install.php            (CLI needs no key)
// Re-running is safe (existing tables/indexes are skipped). After installing, set
// 'install_key' => '' in config.php (disables this script) or delete install.php.
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';

$cli = PHP_SAPI === 'cli';
if (!$cli) {
    security_headers();
    header('Content-Type: text/plain; charset=utf-8');
}
try {
    $cfg = api_config();
    if (!$cli) {
        $key = (string)$cfg['install_key'];
        $given = is_string($_GET['key'] ?? null) ? $_GET['key'] : '';
        if (strlen($key) < 12 || !hash_equals($key, $given)) {
            http_response_code(403);
            echo "Forbidden. Set a long 'install_key' in config.php and pass it as ?key=...\n";
            exit;
        }
    }
    $db = new Db($cfg);
    echo "Driver: {$db->driver}, prefix '{$db->prefix}'\n";
    foreach ($db->install() as $line) echo $line, "\n";
    echo "Done. Now clear 'install_key' in config.php (or delete install.php).\n";
} catch (Throwable $e) {
    http_response_code(500);
    error_log('[teppan-api install] ' . $e->getMessage());
    echo $cli ? 'Install failed: ' . $e->getMessage() . "\n" : "Install failed (see server error log).\n";
    exit(1);
}
