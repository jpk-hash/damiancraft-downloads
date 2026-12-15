<?php
// API integration tests. Run via tests/run.sh (needs a running server + sqlite path + secret).
declare(strict_types=1);

[$_, $BASE, $DBPATH, $SECRET] = $argv + [null, null, null, null];
if (!$BASE) { fwrite(STDERR, "usage: test.php <baseUrl> <sqlitePath> <secret>\n"); exit(2); }

$pass = 0; $failN = 0;
function check(string $name, bool $cond, $detail = null): void
{
    global $pass, $failN;
    if ($cond) { $pass++; echo "  ok   $name\n"; }
    else { $failN++; echo "  FAIL $name" . ($detail !== null ? ' :: ' . json_encode($detail) : '') . "\n"; }
}

/** Returns [status, json|null, headers(lowercased name => value), rawBody]. */
function req(string $method, string $path, $body = null, array $headers = [], ?string $raw = null): array
{
    global $BASE;
    $h = $headers;
    $content = $raw;
    if ($body !== null && $raw === null) $content = json_encode($body);
    if ($content !== null && !array_filter($h, fn($x) => stripos($x, 'content-type:') === 0)) $h[] = 'Content-Type: application/json';
    $ctx = stream_context_create(['http' => [
        'method' => $method, 'header' => implode("\r\n", $h), 'content' => $content ?? '',
        'ignore_errors' => true, 'timeout' => 10,
    ]]);
    $resp = @file_get_contents($BASE . $path, false, $ctx);
    $status = 0; $hdrs = [];
    foreach ($http_response_header ?? [] as $line) {
        if (preg_match('#^HTTP/\S+\s+(\d+)#', $line, $m)) $status = (int)$m[1];
        elseif (str_contains($line, ':')) { [$k, $v] = explode(':', $line, 2); $hdrs[strtolower(trim($k))] = trim($v); }
    }
    return [$status, json_decode((string)$resp, true), $hdrs, (string)$resp];
}
function api(string $method, string $route, $body = null, ?string $token = null, array $headers = []): array
{
    if ($token) $headers[] = "Authorization: Bearer $token";
    return req($method, "/index.php?r=$route", $body, $headers);
}
function signed(string $route, array $body, ?string $secretOverride = null): array
{
    global $SECRET;
    $raw = json_encode($body);
    $sig = hash_hmac('sha256', $raw, $secretOverride ?? $SECRET);
    return req('POST', "/index.php?r=$route", null, ["X-Signature: sha256=$sig"], $raw);
}
function summary(int $take, array $opts = []): array
{
    $chef = fn($id, $bot, $sales, $awards = []) => [
        'id' => $id, 'name' => "c$id", 'isBot' => $bot, 'served' => 12, 'perfect' => 6, 'burnt' => 1, 'wrong' => 0,
        'trolls' => 3, 'trollBreakdown' => ['toss' => 2, 'catch' => 1, 'smack' => 0, 'squirt' => 0, 'volcano' => 0, 'spin' => 0, 'prank' => 0],
        'trollPts' => 20, 'bestCombo' => 4, 'catches' => 1, 'walkoutsCaused' => 1, 'kidsBooped' => 1, 'nappersWoken' => 0,
        'sales' => $sales, 'tips' => 0, 'show' => 0, 'take' => 999999, 'perfectPct' => 50, 'awards' => $awards,
    ];
    return array_merge([
        'v' => 1, 'seed' => 42, 'dayLength' => 390, 'time' => 390, 'shutDown' => false, 'rep' => 3.4,
        'totals' => [], 'fevers' => 2, 'bestCombo' => 4,
        'chefs' => [$chef(0, true, 100), $chef(1, false, $take, ['ironSpatula', 'bogusAward'])], 'teamAwards' => [],
    ], $opts);
}
$db = new PDO("sqlite:$DBPATH");
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$coinsOf = fn(string $u) => (int)$db->query("SELECT coins FROM tc_users WHERE username = " . $db->quote($u))->fetchColumn();

echo "== basics\n";
[$s, $j, $h] = api('GET', 'health');
check('health 200', $s === 200 && $j['ok'] === true && $j['installed'] === true && $j['db'] === 'sqlite', $j);
check('security headers', ($h['x-content-type-options'] ?? '') === 'nosniff' && isset($h['content-security-policy']));
[$s, $j] = req('GET', '/index.php/health');
check('PATH_INFO routing', $s === 200 && $j['ok'] === true, [$s, $j]);
[$s, $j] = api('GET', 'nope');
check('unknown route 404', $s === 404 && $j['error'] === 'not_found');
[$s, $j, $h] = api('GET', 'register');
check('wrong method 405', $s === 405 && $j['error'] === 'method_not_allowed' && isset($h['allow']));
[$s, $j] = req('POST', '/index.php?r=login', null, ['Content-Type: text/plain'], 'x');
check('non-JSON content type 415', $s === 415);
[$s, $j] = req('POST', '/index.php?r=login', null, [], '{bad json');
check('bad json 400', $s === 400 && $j['error'] === 'bad_json');
[$s, $j] = req('POST', '/index.php?r=login', null, [], '[1,2]');
check('json array body rejected', $s === 400 && $j['error'] === 'bad_json');
[$s, $j] = req('POST', '/index.php?r=login', null, [], json_encode(['x' => str_repeat('a', 20000)]));
check('body too large 413', $s === 413 && $j['error'] === 'too_large');
[$s, $j, $h] = api('GET', 'health', null, null, ['Origin: https://damiancraft.com']);
check('CORS allowed origin', ($h['access-control-allow-origin'] ?? '') === 'https://damiancraft.com');
[$s, $j, $h] = api('GET', 'health', null, null, ['Origin: https://evil.example']);
check('CORS other origin not allowed', !isset($h['access-control-allow-origin']));
[$s, , $h] = api('OPTIONS', 'login', null, null, ['Origin: https://damiancraft.com', 'Access-Control-Request-Method: POST']);
check('CORS preflight 204', $s === 204 && str_contains($h['access-control-allow-headers'] ?? '', 'Authorization'));

echo "== register / login\n";
[$s, $j] = api('POST', 'register', ['username' => 'ab', 'password' => 'longenough']);
check('short username rejected', $s === 400 && $j['error'] === 'invalid_username');
[$s, $j] = api('POST', 'register', ['username' => 'bad name!', 'password' => 'longenough']);
check('bad chars username rejected', $s === 400 && $j['error'] === 'invalid_username');
[$s, $j] = api('POST', 'register', ['username' => 'alice', 'password' => 'short']);
check('short password rejected', $s === 400 && $j['error'] === 'invalid_password');
[$s, $j] = api('POST', 'register', ['username' => 'Alice', 'password' => 'correct horse']);
$alice = $j['token'] ?? null;
check('register alice', $s === 200 && strlen((string)$alice) === 64 && $j['profile']['username'] === 'alice', $j);
$p = $j['profile'];
check('new profile shape', $p['coins'] === 0 && $p['owned'] === ['hat_toque', 'spat_steel', 'apron_white', 'flame_orange']
    && $p['equipped']['hat'] === 'hat_toque' && $p['stats']['days'] === 0 && isset($p['stats']['trolls']['prank']) && $p['guestImported'] === false, $p);
$stored = $db->query("SELECT token_hash FROM tc_sessions")->fetchColumn();
check('only sha256 of token stored', $stored === hash('sha256', $alice));
[$s, $j] = api('POST', 'register', ['username' => 'alice', 'password' => 'another pass']);
check('duplicate username 409', $s === 409 && $j['error'] === 'username_taken');
[$s, $j] = api('POST', 'register', ['username' => 'bob', 'password' => 'bobpassword']);
$bob = $j['token'] ?? null;
check('register bob', $s === 200 && $bob);
[$s, $j] = api('POST', 'register', ['username' => 'carol', 'password' => 'carolpassword']);
$carol = $j['token'] ?? null;
check('register carol', $s === 200 && $carol);
[$s, $j] = api('POST', 'register', ['username' => 'dave', 'password' => 'davepassword']);
check('register dave', $s === 200);
[$s, $j, $h] = api('POST', 'register', ['username' => 'eve', 'password' => 'evepassword']);
check('register rate limit per IP 429', $s === 429 && $j['error'] === 'rate_limited' && isset($h['retry-after']), $j);

[$s, $j] = api('POST', 'login', ['username' => 'alice', 'password' => 'wrong password']);
check('bad password 401', $s === 401 && $j['error'] === 'bad_credentials');
[$s, $j] = api('POST', 'login', ['username' => 'nobody', 'password' => 'whatever1']);
check('unknown user 401 (same error)', $s === 401 && $j['error'] === 'bad_credentials');
[$s, $j] = api('POST', 'login', ['username' => 'ALICE', 'password' => 'correct horse']);
$alice2 = $j['token'] ?? null;
check('login ok (case-insensitive username)', $s === 200 && $alice2 && $alice2 !== $alice && $j['profile']['username'] === 'alice');

echo "== profile / logout\n";
[$s, $j] = api('GET', 'profile');
check('profile without token 401', $s === 401 && $j['error'] === 'unauthorized');
[$s, $j] = api('GET', 'profile', null, str_repeat('ab', 32));
check('profile with bogus token 401', $s === 401);
[$s, $j] = api('GET', 'profile', null, $alice);
check('profile with token', $s === 200 && $j['profile']['username'] === 'alice');
[$s, $j] = req('GET', '/index.php?r=profile', null, ["X-Auth-Token: $alice"]);
check('X-Auth-Token fallback header', $s === 200);
$gh = 'Origin: https://jpk-hash.github.io';
[$s, , $h] = req('OPTIONS', '/index.php?r=shop_buy', null, [$gh, 'Access-Control-Request-Method: POST', 'Access-Control-Request-Headers: authorization, content-type, x-auth-token']);
$allowH = strtolower($h['access-control-allow-headers'] ?? '');
check('CORS preflight from GitHub Pages (Bearer + X-Auth-Token + JSON)', $s === 204
    && ($h['access-control-allow-origin'] ?? '') === 'https://jpk-hash.github.io'
    && str_contains($allowH, 'authorization') && str_contains($allowH, 'x-auth-token') && str_contains($allowH, 'content-type')
    && str_contains($h['access-control-allow-methods'] ?? '', 'POST'), $h);
[$s, $j, $h] = api('GET', 'profile', null, $alice, [$gh]);
check('cross-origin Bearer profile has CORS header', $s === 200 && ($h['access-control-allow-origin'] ?? '') === 'https://jpk-hash.github.io');
[$s, $j, $h] = req('GET', '/index.php?r=profile', null, ["X-Auth-Token: $alice", 'Origin: https://www.damiancraft.com']);
check('cross-origin X-Auth-Token profile has CORS header', $s === 200 && ($h['access-control-allow-origin'] ?? '') === 'https://www.damiancraft.com');
[$s, $j, $h] = api('POST', 'login', ['username' => 'alice', 'password' => 'wrong pass!'], null, [$gh]);
check('cross-origin error responses are readable (CORS on 401)', $s === 401 && $j['error'] === 'bad_credentials' && ($h['access-control-allow-origin'] ?? '') === 'https://jpk-hash.github.io');
[$s, $j] = api('POST', 'logout', [], $alice2);
check('logout', $s === 200 && $j['ok'] === true);
[$s, $j] = api('GET', 'profile', null, $alice2);
check('token dead after logout', $s === 401);
[$s, $j] = api('GET', 'profile', null, $alice);
check('other session still alive', $s === 200);

echo "== shop\n";
[$s, $j] = api('POST', 'shop_buy', ['itemId' => 'hat_tall'], $alice);
check('buy unaffordable 402', $s === 402 && $j['error'] === 'insufficient_coins' && $j['price'] === 150, $j);
[$s, $j] = api('POST', 'shop_buy', ['itemId' => 'hat_unicorn'], $alice);
check('buy unknown item 404', $s === 404 && $j['error'] === 'unknown_item');
[$s, $j] = api('POST', 'shop_buy', ['itemId' => 'hat_toque'], $alice);
check('buy default item -> already_owned', $s === 409 && $j['error'] === 'already_owned');
[$s, $j] = api('POST', 'shop_buy', ['itemId' => 5], $alice);
check('buy non-string itemId 400', $s === 400);

echo "== import_guest\n";
$guest = ['v' => 1, 'id' => 'guest-x', 'coins' => 5000,
    'owned' => ['hat_toque', 'hat_crown', 'not_real', 'flame_blue'],
    'equipped' => ['hat' => 'hat_crown', 'spatula' => 'spat_gold', 'apron' => 'apron_white', 'flame' => 'flame_blue'],
    'stats' => ['days' => 3, 'dishes' => 40, 'bestDay' => 600, 'trolls' => ['toss' => 5], 'awards' => ['chaosLord' => 2, 'fake' => 9]]];
[$s, $j] = api('POST', 'import_guest', ['profile' => $guest], $alice);
$p = $j['profile'] ?? [];
check('import caps coins at 2000', $s === 200 && $j['importedCoins'] === 2000 && $p['coins'] === 2000, $j);
check('import keeps only valid owned', in_array('hat_crown', $p['owned'], true) && in_array('flame_blue', $p['owned'], true) && !in_array('not_real', $p['owned'], true));
check('import equipped validated', $p['equipped']['hat'] === 'hat_crown' && $p['equipped']['spatula'] === 'spat_steel' && $p['equipped']['flame'] === 'flame_blue', $p['equipped']);
check('import stats merged', $p['stats']['days'] === 3 && $p['stats']['dishes'] === 40 && $p['stats']['trolls']['toss'] === 5 && ($p['stats']['awards']['chaosLord'] ?? 0) === 2 && !isset($p['stats']['awards']['fake']), $p['stats']);
[$s, $j] = api('POST', 'import_guest', ['profile' => $guest], $alice);
check('second import 409', $s === 409 && $j['error'] === 'already_imported');
$best = (int)$db->query("SELECT best_day FROM tc_users WHERE username='alice'")->fetchColumn();
check('import does not touch leaderboard columns', $best === 0);

echo "== shop with coins\n";
[$s, $j] = api('POST', 'shop_buy', ['itemId' => 'hat_tall'], $alice);
check('buy hat_tall', $s === 200 && $j['profile']['coins'] === 1850 && in_array('hat_tall', $j['profile']['owned'], true), $j);
[$s, $j] = api('POST', 'shop_buy', ['itemId' => 'hat_tall'], $alice);
check('buy twice 409', $s === 409 && $j['error'] === 'already_owned');
check('coins unchanged after failed buy', $coinsOf('alice') === 1850);
[$s, $j] = api('POST', 'shop_equip', ['slot' => 'hat', 'itemId' => 'hat_tall'], $alice);
check('equip owned', $s === 200 && $j['profile']['equipped']['hat'] === 'hat_tall');
[$s, $j] = api('POST', 'shop_equip', ['slot' => 'hat', 'itemId' => 'hat_viking'], $alice);
check('equip not owned 403', $s === 403 && $j['error'] === 'not_owned');
[$s, $j] = api('POST', 'shop_equip', ['slot' => 'flame', 'itemId' => 'hat_tall'], $alice);
check('equip wrong slot 400', $s === 400 && $j['error'] === 'wrong_slot');
[$s, $j] = api('POST', 'shop_equip', ['slot' => 'shoes', 'itemId' => 'hat_tall'], $alice);
check('equip bad slot 400', $s === 400 && $j['error'] === 'invalid_slot');
$ledger = (int)$db->query("SELECT COUNT(*) FROM tc_coin_ledger WHERE reason IN ('import','shop_buy')")->fetchColumn();
check('ledger records import + buy', $ledger === 2);

echo "== solo_result\n";
// bob: take 500, rep 3.4, 1 valid award -> 125 + 30 + 20 = 175
[$s, $j] = api('POST', 'solo_result', ['summary' => summary(500), 'ref' => 'bobday0001'], $bob);
check('solo coins match formula (175)', $s === 200 && $j['coins'] === 175 && $j['capped'] === null && $j['profile']['coins'] === 175, $j);
$st = $j['profile']['stats'] ?? [];
check('solo stats updated', $st['days'] === 1 && $st['dishes'] === 12 && $st['bestDay'] === 500 && $st['totalEarnings'] === 500
    && $st['fevers'] === 2 && $st['trolls']['toss'] === 2 && ($st['awards']['ironSpatula'] ?? 0) === 1 && !isset($st['awards']['bogusAward']), $st);
[$s, $j] = api('POST', 'solo_result', ['summary' => summary(500), 'ref' => 'bobday0002'], $bob);
check('solo too soon -> 0 coins', $s === 200 && $j['coins'] === 0 && $j['capped'] === 'too_soon' && $j['retryAfter'] > 0 && $j['profile']['coins'] === 175, $j);
$db->exec("UPDATE tc_users SET last_solo_at = 0 WHERE username='bob'");
[$s, $j] = api('POST', 'solo_result', ['summary' => summary(500), 'ref' => 'bobday0001'], $bob);
check('solo replayed ref -> duplicate, no coins', $s === 200 && $j['coins'] === 0 && !empty($j['duplicate']) && $j['profile']['coins'] === 175, $j);
$db->exec("UPDATE tc_users SET last_solo_at = 0 WHERE username='bob'");
[$s, $j] = api('POST', 'solo_result', ['summary' => summary(99999), 'ref' => 'bobday0003'], $bob);
check('absurd take capped to per-day max', $s === 200 && $j['coins'] === 400 && $j['capped'] === 'day', $j);
check('bestDay capped at max_take', $j['profile']['stats']['bestDay'] === 2500);
$db->exec("UPDATE tc_users SET last_solo_at = 0 WHERE username='bob'");
[$s, $j] = api('POST', 'solo_result', ['summary' => summary(2000), 'ref' => 'bobday0004'], $bob);
check('hourly cap (800 - 575 already = 225)', $s === 200 && $j['coins'] === 225 && $j['capped'] === 'hour', $j);
$db->exec("UPDATE tc_users SET last_solo_at = 0 WHERE username='bob'");
[$s, $j] = api('POST', 'solo_result', ['summary' => summary(500, ['shutDown' => true]), 'chefId' => 0], $bob);
check('chefId pointing at bot rejected', $s === 400 && $j['error'] === 'invalid_chef');
[$s, $j] = api('POST', 'solo_result', ['summary' => ['chefs' => 'x']], $bob);
check('malformed summary 400', $s === 400 && $j['error'] === 'invalid_summary');
[$s, $j] = api('POST', 'solo_result', ['summary' => summary(500)]);
check('solo without token 401', $s === 401);
// carol: shut-down day halves coins: take 400 -> 100 + 30 + 20 = 150 -> 75
[$s, $j] = api('POST', 'solo_result', ['summary' => summary(400, ['shutDown' => true])], $carol);
check('shutdown halves coins (75)', $s === 200 && $j['coins'] === 75, $j);

echo "== server_verify / server_result\n";
[$s, $j] = signed('server_verify', ['ts' => time(), 'token' => $alice]);
check('server_verify ok', $s === 200 && $j['username'] === 'alice' && $j['equipped']['hat'] === 'hat_tall' && is_int($j['userId']), $j);
[$s, $j] = signed('server_verify', ['ts' => time(), 'token' => str_repeat('0', 64)]);
check('server_verify unknown token 404', $s === 404 && $j['error'] === 'invalid_token');
[$s, $j] = signed('server_verify', ['ts' => time(), 'token' => $alice], 'wrong-secret-wrong-secret');
check('server_verify bad HMAC 401', $s === 401 && $j['error'] === 'bad_signature');
[$s, $j] = req('POST', '/index.php?r=server_verify', ['ts' => time(), 'token' => $alice]);
check('server_verify no signature 401', $s === 401 && $j['error'] === 'bad_signature');
[$s, $j] = signed('server_verify', ['ts' => time() - 3600, 'token' => $alice]);
check('server_verify stale ts 401', $s === 401 && $j['error'] === 'stale_request');

$bobId = (int)$db->query("SELECT id FROM tc_users WHERE username='bob'")->fetchColumn();
$aliceBefore = $coinsOf('alice'); $bobBefore = $coinsOf('bob');
$room = ['ts' => time(), 'roomRef' => 'room-ABCD-1', 'players' => [
    ['token' => $alice, 'chefId' => 1, 'coins' => 210, 'summary' => summary(700)],
    ['userId' => $bobId, 'chefId' => 0, 'coins' => 5000, 'summary' => summary(700)],
    ['token' => str_repeat('1', 64), 'chefId' => 1, 'coins' => 10, 'summary' => summary(700)],
]];
[$s, $j] = signed('server_result', $room);
$r = $j['results'] ?? [];
check('server_result ok', $s === 200 && $j['duplicate'] === false && count($r) === 3, $j);
check('server_result awards coins', $coinsOf('alice') === $aliceBefore + 210 && ($r[0]['coins'] ?? 0) === 210);
check('server_result caps coins per player', $coinsOf('bob') === $bobBefore + 1000);
check('server_result unknown player reported', ($r[2]['ok'] ?? true) === false && $r[2]['error'] === 'unknown_player');
$v = $db->query("SELECT best_day_verified, total_earnings_verified FROM tc_users WHERE username='alice'")->fetch(PDO::FETCH_NUM);
check('verified leaderboard columns updated', (int)$v[0] === 700 && (int)$v[1] === 700, $v);
$room['ts'] = time();
[$s, $j] = signed('server_result', $room);
check('replayed server_result is idempotent', $s === 200 && $j['duplicate'] === true && $coinsOf('alice') === $aliceBefore + 210);
$tampered = json_encode($room);
$sig = hash_hmac('sha256', $tampered, $SECRET);
[$s, $j] = req('POST', '/index.php?r=server_result', null, ["X-Signature: $sig"], str_replace('210', '999', $tampered));
check('tampered body bad HMAC 401', $s === 401 && $j['error'] === 'bad_signature');
[$s, $j] = signed('server_result', ['ts' => time(), 'roomRef' => 'bad ref!', 'players' => []]);
check('server_result invalid roomRef 400', $s === 400);

echo "== leaderboard\n";
[$s, $j] = api('GET', 'leaderboard&board=bestDay&limit=2');
$e = $j['entries'] ?? [];
check('leaderboard bestDay', $s === 200 && count($e) === 2 && $e[0]['username'] === 'bob' && $e[0]['value'] === 2500 && $e[0]['rank'] === 1 && isset($e[0]['equipped']['hat']), $j);
[$s, $j] = api('GET', 'leaderboard&board=totalEarnings');
$names = array_column($j['entries'] ?? [], 'username');
check('leaderboard totalEarnings', $s === 200 && $names[0] === 'bob' && in_array('alice', $names, true) && in_array('carol', $names, true) && !in_array('dave', $names, true), $j);
[$s, $j] = api('GET', 'leaderboard&board=coins');
check('leaderboard invalid board 400', $s === 400 && $j['error'] === 'invalid_board');
[$s, $j] = api('GET', 'leaderboard&board=bestDay&limit=999999');
check('leaderboard limit clamped', $s === 200);

echo "== login rate limit\n";
for ($i = 0; $i < 3; $i++) api('POST', 'login', ['username' => 'bob', 'password' => 'nope-nope-' . $i]);
// 2 earlier failures + 3 = 5 failures in the window
[$s, $j, $h] = api('POST', 'login', ['username' => 'bob', 'password' => 'bobpassword']);
check('6th attempt rate limited 429 (even with right password)', $s === 429 && $j['error'] === 'rate_limited' && isset($h['retry-after']), $j);
$db->exec("DELETE FROM tc_login_attempts WHERE kind='login_fail'");
[$s, $j] = api('POST', 'login', ['username' => 'bob', 'password' => 'bobpassword']);
check('login works again after window', $s === 200);

echo "\n$pass passed, $failN failed\n";
exit($failN ? 1 : 0);
