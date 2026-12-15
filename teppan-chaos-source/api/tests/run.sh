#!/usr/bin/env bash
# Runs the API test-suite against `php -S` with a throwaway SQLite database.
# Usage: api/tests/run.sh   (exit code 0 = all passed)
set -euo pipefail
API_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${PORT:-8099}"
TMP="$(mktemp -d)"
trap 'kill "${SERVER_PID:-0}" 2>/dev/null || true; rm -rf "$TMP"' EXIT

cat > "$TMP/config.php" <<PHP
<?php
return [
  'db_dsn' => 'sqlite:$TMP/test.sqlite', 'db_user' => null, 'db_pass' => null,
  'table_prefix' => 'tc_',
  'server_secret' => 'test-secret-0123456789abcdef',
  'cors_origins' => ['https://jpk-hash.github.io', 'https://damiancraft.com', 'https://www.damiancraft.com'],
  'max_body_bytes' => 16384,
  'register_max_per_ip' => 4,
  'solo' => ['enabled' => true, 'min_interval_sec' => 300, 'max_take' => 2500,
             'max_coins_per_day' => 400, 'max_coins_per_hour' => 800, 'max_coins_per_24h' => 4000],
  'leaderboard_mode' => 'all',
  'debug' => true,
];
PHP
export TEPPAN_API_CONFIG="$TMP/config.php"
php "$API_DIR/install.php"
php -S "127.0.0.1:$PORT" -t "$API_DIR" > "$TMP/server.log" 2>&1 &
SERVER_PID=$!
for _ in $(seq 1 50); do
  curl -fs "http://127.0.0.1:$PORT/index.php?r=health" > /dev/null 2>&1 && break
  sleep 0.1
done
set +e
php "$API_DIR/tests/test.php" "http://127.0.0.1:$PORT" "$TMP/test.sqlite" "test-secret-0123456789abcdef"
RC=$?
if [ $RC -ne 0 ]; then echo "---- server log ----"; tail -n 40 "$TMP/server.log"; fi
exit $RC
