<?php
// Teppan Chaos API configuration.
// Copy this file to config.php (same folder) and fill it in. config.php is gitignored
// and denied by .htaccess. Never commit real credentials.
return [
    // ---- Database (PDO) ----------------------------------------------------
    // Infomaniak MySQL (Manager > Web hosting > Databases): host looks like xxxx.myd.infomaniak.com
    'db_dsn'  => 'mysql:host=CHANGE-ME.myd.infomaniak.com;dbname=CHANGE_ME_teppan;charset=utf8mb4',
    'db_user' => 'CHANGE_ME',
    'db_pass' => 'CHANGE_ME',
    // Local dev alternative (keep the file OUTSIDE the web root when possible):
    // 'db_dsn' => 'sqlite:' . __DIR__ . '/data/teppan.sqlite', 'db_user' => null, 'db_pass' => null,
    'table_prefix' => 'tc_',          // [a-z0-9_]*, lets you share one MySQL DB with other apps

    // ---- Secrets -----------------------------------------------------------
    // Shared with the Node multiplayer server (HMAC-SHA256 of request bodies).
    // Generate with: php -r 'echo bin2hex(random_bytes(32)), "\n";'
    'server_secret' => '',            // empty = server_* endpoints disabled
    // One-time key that unlocks install.php (?key=...). Set it, run install, then set back to ''.
    'install_key'   => '',

    // ---- HTTP --------------------------------------------------------------
    // Page origins allowed to call the API cross-origin (scheme + host [+ port], no path, no trailing slash).
    // The game is served from GitHub Pages (https://jpk-hash.github.io/damiancraft-downloads/teppan-chaos/)
    // and linked from damiancraft.com, while the API lives on damiancraft.com/teppan-api/, so all three
    // are cross-origin callers. Add 'http://localhost:8080' only while testing locally.
    'cors_origins'   => [
        'https://jpk-hash.github.io',
        'https://damiancraft.com',
        'https://www.damiancraft.com',
    ],
    'max_body_bytes' => 65536,
    // Only true if the site is behind a reverse proxy you trust to set X-Forwarded-For.
    'trust_proxy_ip' => false,

    // ---- Auth --------------------------------------------------------------
    'token_ttl_days'      => 30,
    'login_max_fails'     => 5,       // failed logins per IP per window
    'login_window_sec'    => 60,
    'register_max_per_ip' => 10,      // successful registrations per IP per hour

    // ---- Coins / anti-farming (solo days reported by the browser) ---------
    'solo' => [
        'enabled'            => true,
        'min_interval_sec'   => 300,  // min real time between rewarded solo claims
        'max_take'           => 2500, // $ per day considered plausible (good day ~ $500)
        'max_coins_per_day'  => 400,
        'max_coins_per_hour' => 800,
        'max_coins_per_24h'  => 4000,
    ],
    // Days reported by the Node server (HMAC-signed).
    'server' => [
        'max_coins_per_player' => 1000,
        'max_skew_sec'         => 300, // allowed |now - body.ts|
    ],
    // Guest profile import (one-time per account).
    'import_max_coins' => 2000,

    // Leaderboard: 'all' = solo + server days, 'verified' = only server-simulated days.
    'leaderboard_mode' => 'all',

    // Show internal error messages in responses (NEVER enable in production).
    'debug' => false,
];
