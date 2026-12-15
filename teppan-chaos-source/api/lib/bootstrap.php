<?php
// Loads the library. Included by index.php and install.php only.
declare(strict_types=1);

ini_set('display_errors', '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);
// Turn warnings/notices into exceptions so nothing half-works silently.
set_error_handler(function (int $no, string $str, string $file, int $line): bool {
    if (!(error_reporting() & $no)) return false;
    throw new ErrorException($str, 0, $no, $file, $line);
});

require __DIR__ . '/http.php';
require __DIR__ . '/db.php';
require __DIR__ . '/catalog.php';
require __DIR__ . '/game.php';
require __DIR__ . '/auth.php';
require __DIR__ . '/handlers.php';
