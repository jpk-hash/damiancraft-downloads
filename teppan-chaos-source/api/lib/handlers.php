<?php
// Endpoint handlers. Each receives (Db $db, array $cfg) and returns the response array
// (an "ok" => true is added by the front controller), or throws ApiError.
declare(strict_types=1);

const API_VERSION = '1.0.0';

function new_user_profile_fields(): array
{
    return [
        'stats' => json_enc(default_stats()),
        'owned' => json_enc(default_owned()),
        'equipped' => json_enc(DEFAULT_EQUIPPED),
    ];
}

function reload_user(Db $db, int $id): array
{
    return $db->one('SELECT * FROM ' . $db->t('users') . ' WHERE id = ?', [$id]);
}

// ---- auth -----------------------------------------------------------------

function h_register(Db $db, array $cfg): array
{
    $b = json_body($cfg);
    $username = validate_username($b['username'] ?? null);
    $password = validate_password($b['password'] ?? null);
    $ip = client_ip($cfg);
    if (count_attempts($db, $ip, 'register', 3600) >= (int)$cfg['register_max_per_ip']) {
        fail(429, 'rate_limited', 'Too many accounts created from this address. Try again later.', ['retryAfter' => 3600]);
    }
    $hash = make_password_hash($password);
    $f = new_user_profile_fields();
    $id = $db->tx(function (Db $db) use ($username, $hash, $f, $ip) {
        if ($db->one('SELECT id FROM ' . $db->t('users') . ' WHERE username = ?', [$username])) {
            fail(409, 'username_taken', 'That username is taken.');
        }
        try {
            $db->run('INSERT INTO ' . $db->t('users') . ' (username, pass_hash, created_at, coins, stats, owned, equipped) VALUES (?,?,?,?,?,?,?)',
                [$username, $hash, time(), 0, $f['stats'], $f['owned'], $f['equipped']]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') fail(409, 'username_taken', 'That username is taken.');
            throw $e;
        }
        $id = (int)$db->pdo->lastInsertId();
        record_attempt($db, $ip, 'register');
        return $id;
    });
    $token = create_session($db, $id, $cfg);
    return ['token' => $token, 'expiresIn' => 86400 * (int)$cfg['token_ttl_days'], 'profile' => profile_from_row(reload_user($db, $id))];
}

function h_login(Db $db, array $cfg): array
{
    $b = json_body($cfg);
    $ip = client_ip($cfg);
    $window = (int)$cfg['login_window_sec'];
    if (count_attempts($db, $ip, 'login_fail', $window) >= (int)$cfg['login_max_fails']) {
        fail(429, 'rate_limited', 'Too many failed logins. Wait a minute and try again.', ['retryAfter' => $window]);
    }
    $u = is_string($b['username'] ?? null) ? strtolower(trim($b['username'])) : '';
    $p = is_string($b['password'] ?? null) ? $b['password'] : '';
    $row = null;
    if (preg_match('/^[a-z0-9_]{3,16}$/', $u) && strlen($p) <= 128) {
        $row = $db->one('SELECT * FROM ' . $db->t('users') . ' WHERE username = ?', [$u]);
    }
    // Always run one password_verify so response time doesn't reveal whether the user exists.
    $okPw = password_verify(substr($p, 0, 128), $row ? $row['pass_hash'] : dummy_hash());
    if (!$row || !$okPw) {
        record_attempt($db, $ip, 'login_fail');
        maybe_gc($db);
        fail(401, 'bad_credentials', 'Wrong username or password.');
    }
    if (password_needs_rehash($row['pass_hash'], password_algo())) {
        $db->run('UPDATE ' . $db->t('users') . ' SET pass_hash = ? WHERE id = ?', [make_password_hash($p), $row['id']]);
    }
    maybe_gc($db);
    $token = create_session($db, (int)$row['id'], $cfg);
    return ['token' => $token, 'expiresIn' => 86400 * (int)$cfg['token_ttl_days'], 'profile' => profile_from_row($row)];
}

function h_logout(Db $db, array $cfg): array
{
    $b = json_body($cfg);
    $u = require_user($db);
    if (!empty($b['all'])) {
        $db->run('DELETE FROM ' . $db->t('sessions') . ' WHERE user_id = ?', [$u['id']]);
    } else {
        $db->run('DELETE FROM ' . $db->t('sessions') . ' WHERE token_hash = ?', [hash('sha256', (string)bearer_token())]);
    }
    return [];
}

function h_profile(Db $db, array $cfg): array
{
    return ['profile' => profile_from_row(require_user($db))];
}

// ---- guest import ---------------------------------------------------------

function h_import_guest(Db $db, array $cfg): array
{
    $b = json_body($cfg);
    $me = require_user($db);
    $g = $b['profile'] ?? null;
    if (!is_array($g) || array_is_list($g)) fail(400, 'invalid_profile', 'profile must be an object.');
    $cap = (int)$cfg['import_max_coins'];
    $result = $db->tx(function (Db $db) use ($me, $g, $cap) {
        $u = $db->lockUser((int)$me['id']);
        if ((int)$u['guest_imported']) fail(409, 'already_imported', 'A guest profile was already imported into this account.');
        $addCoins = int_in($g['coins'] ?? 0, 0, $cap);
        $owned = sanitize_owned(array_merge(json_dec($u['owned']) ?: [], is_array($g['owned'] ?? null) ? $g['owned'] : []));
        $equipped = sanitize_equipped($g['equipped'] ?? null, $owned);
        // Stats: summed into the account for display (each guest value clamped). Leaderboard
        // columns are NOT touched: guest days are unverified.
        $cur = normalize_stats(json_dec($u['stats']));
        $gs = normalize_stats($g['stats'] ?? null, 1_000_000);
        foreach ($cur as $k => $v) {
            if (!is_int($v)) continue;
            $cur[$k] = in_array($k, ['bestDay', 'bestCombo'], true) ? max($v, $gs[$k]) : $v + $gs[$k];
        }
        foreach (TROLL_KEYS as $k) $cur['trolls'][$k] += $gs['trolls'][$k];
        $aw = (array)$cur['awards'];
        foreach ((array)$gs['awards'] as $k => $n) $aw[$k] = ($aw[$k] ?? 0) + $n;
        $cur['awards'] = $aw ?: new stdClass();
        $newCoins = (int)$u['coins'] + $addCoins;
        $db->run('UPDATE ' . $db->t('users') . ' SET coins = ?, owned = ?, equipped = ?, stats = ?, guest_imported = 1 WHERE id = ?',
            [$newCoins, json_enc($owned), json_enc($equipped), json_enc($cur), $u['id']]);
        if ($addCoins > 0) $db->ledger((int)$u['id'], $addCoins, 'import', null, $newCoins);
        return ['importedCoins' => $addCoins];
    });
    return $result + ['profile' => profile_from_row(reload_user($db, (int)$me['id']))];
}

// ---- shop -----------------------------------------------------------------

function h_shop_buy(Db $db, array $cfg): array
{
    $b = json_body($cfg);
    $me = require_user($db);
    $itemId = str_field($b, 'itemId', 64);
    $item = catalog_item($itemId);
    if (!$item) fail(404, 'unknown_item', 'No such shop item.');
    $db->tx(function (Db $db) use ($me, $itemId, $item) {
        $u = $db->lockUser((int)$me['id']);
        $owned = sanitize_owned(json_dec($u['owned']));
        if (in_array($itemId, $owned, true)) fail(409, 'already_owned', 'You already own this item.');
        $price = (int)$item['price'];
        if ((int)$u['coins'] < $price) fail(402, 'insufficient_coins', 'Not enough coins.', ['price' => $price, 'coins' => (int)$u['coins']]);
        $owned = sanitize_owned(array_merge($owned, [$itemId]));
        $newCoins = (int)$u['coins'] - $price;
        $db->run('UPDATE ' . $db->t('users') . ' SET coins = ?, owned = ? WHERE id = ?', [$newCoins, json_enc($owned), $u['id']]);
        $db->ledger((int)$u['id'], -$price, 'shop_buy', $itemId, $newCoins);
    });
    return ['profile' => profile_from_row(reload_user($db, (int)$me['id']))];
}

function h_shop_equip(Db $db, array $cfg): array
{
    $b = json_body($cfg);
    $me = require_user($db);
    $slot = str_field($b, 'slot', 16);
    $itemId = str_field($b, 'itemId', 64);
    if (!in_array($slot, SHOP_SLOTS, true)) fail(400, 'invalid_slot', 'Unknown slot.');
    $item = catalog_item($itemId);
    if (!$item) fail(404, 'unknown_item', 'No such shop item.');
    if ($item['slot'] !== $slot) fail(400, 'wrong_slot', 'That item does not go in that slot.');
    $db->tx(function (Db $db) use ($me, $slot, $itemId) {
        $u = $db->lockUser((int)$me['id']);
        $owned = sanitize_owned(json_dec($u['owned']));
        if (!in_array($itemId, $owned, true)) fail(403, 'not_owned', 'You do not own this item.');
        $eq = sanitize_equipped(json_dec($u['equipped']), $owned);
        $eq[$slot] = $itemId;
        $db->run('UPDATE ' . $db->t('users') . ' SET equipped = ? WHERE id = ?', [json_enc($eq), $u['id']]);
    });
    return ['profile' => profile_from_row(reload_user($db, (int)$me['id']))];
}

// ---- results --------------------------------------------------------------

function ledger_sum_since(Db $db, int $userId, string $reason, int $since): int
{
    $r = $db->one('SELECT COALESCE(SUM(delta), 0) AS s FROM ' . $db->t('coin_ledger') . ' WHERE user_id = ? AND reason = ? AND ts > ?',
        [$userId, $reason, $since]);
    return (int)($r['s'] ?? 0);
}

function h_solo_result(Db $db, array $cfg): array
{
    $b = json_body($cfg);
    $me = require_user($db);
    $sc = $cfg['solo'];
    if (empty($sc['enabled'])) fail(403, 'solo_disabled', 'Solo rewards are disabled on this server.');
    $sum = clean_summary($b['summary'] ?? null);
    // Which chef is the player: explicit chefId, else the only human chef.
    if (array_key_exists('chefId', $b)) {
        $chefId = int_in($b['chefId'], -1, 3, -1);
    } else {
        $humans = array_keys(array_filter($sum['chefs'], fn($c) => !$c['isBot']));
        $chefId = count($humans) === 1 ? $humans[0] : -1;
    }
    $row = $sum['chefs'][$chefId] ?? null;
    if (!$row || $row['isBot']) fail(400, 'invalid_chef', 'chefId must name the human chef in summary.chefs.');
    $ref = null;
    if (isset($b['ref'])) {
        if (!is_string($b['ref']) || !preg_match('/^[A-Za-z0-9_-]{8,64}$/', $b['ref'])) fail(400, 'invalid_ref', 'ref must be 8-64 chars [A-Za-z0-9_-].');
        $ref = $b['ref'];
    }
    $uid = (int)$me['id'];

    $res = $db->tx(function (Db $db) use ($uid, $sum, $row, $sc, $ref, $cfg) {
        $u = $db->lockUser($uid);
        $now = time();
        $wait = (int)$sc['min_interval_sec'] - ($now - (int)$u['last_solo_at']);
        if ($wait > 0) {
            return ['coins' => 0, 'coinsRaw' => 0, 'capped' => 'too_soon', 'retryAfter' => $wait];
        }
        if ($ref !== null && !$db->claimRef("solo:$uid:$ref")) {
            return ['coins' => 0, 'coinsRaw' => 0, 'capped' => 'duplicate', 'duplicate' => true];
        }
        $takeCap = (int)$sc['max_take'];
        $raw = coins_for_row($row, $sum['day'], PHP_INT_MAX);
        $coins = coins_for_row($row, $sum['day'], $takeCap);
        $capped = $coins < $raw ? 'take' : null;
        $limits = [
            'day' => (int)$sc['max_coins_per_day'],
            'hour' => (int)$sc['max_coins_per_hour'] - ledger_sum_since($db, $uid, 'solo', $now - 3600),
            '24h' => (int)$sc['max_coins_per_24h'] - ledger_sum_since($db, $uid, 'solo', $now - 86400),
        ];
        foreach ($limits as $why => $lim) {
            $lim = max(0, $lim);
            if ($coins > $lim) { $coins = $lim; $capped = $why; }
        }
        $stats = stats_add_day(normalize_stats(json_dec($u['stats'])), $row, $sum['day'], $takeCap);
        $take = min($row['take'], $takeCap);
        $newCoins = (int)$u['coins'] + $coins;
        $db->run('UPDATE ' . $db->t('users') . ' SET coins = ?, stats = ?, best_day = ?, total_earnings = total_earnings + ?, days_played = days_played + 1, last_solo_at = ? WHERE id = ?',
            [$newCoins, json_enc($stats), max((int)$u['best_day'], $take), $take, $now, $uid]);
        if ($coins > 0) $db->ledger($uid, $coins, 'solo', $ref, $newCoins);
        return ['coins' => $coins, 'coinsRaw' => $raw, 'capped' => $capped];
    });
    return $res + ['profile' => profile_from_row(reload_user($db, $uid))];
}

function h_server_result(Db $db, array $cfg): array
{
    $b = require_server_auth($cfg);
    $roomRef = $b['roomRef'] ?? null;
    if (!is_string($roomRef) || !preg_match('/^[A-Za-z0-9_.:-]{1,100}$/', $roomRef)) fail(400, 'invalid_roomRef', 'roomRef must be 1-100 chars [A-Za-z0-9_.:-].');
    $players = $b['players'] ?? null;
    if (!is_array($players) || !array_is_list($players) || count($players) < 1 || count($players) > 4) {
        fail(400, 'invalid_players', 'players must be an array of 1-4 entries.');
    }
    $maxCoins = (int)$cfg['server']['max_coins_per_player'];
    // Validate everything before touching the DB.
    $jobs = [];
    foreach ($players as $i => $p) {
        if (!is_array($p)) fail(400, 'invalid_players', "players[$i] must be an object.");
        $sum = clean_summary($p['summary'] ?? ($b['summary'] ?? null));
        $chefId = int_in($p['chefId'] ?? -1, -1, 3, -1);
        $row = $sum['chefs'][$chefId] ?? null;
        if (!$row) fail(400, 'invalid_chef', "players[$i].chefId not found in summary.chefs.");
        $jobs[] = [
            'token' => is_string($p['token'] ?? null) ? strtolower($p['token']) : null,
            'userId' => isset($p['userId']) ? int_in($p['userId'], 0, PHP_INT_MAX) : null,
            'coins' => int_in($p['coins'] ?? 0, 0, $maxCoins),
            'row' => $row, 'day' => $sum['day'],
        ];
    }
    return $db->tx(function (Db $db) use ($roomRef, $jobs) {
        if (!$db->claimRef('room:' . $roomRef)) return ['duplicate' => true, 'results' => []];
        $results = [];
        $seen = [];
        foreach ($jobs as $i => $j) {
            $u = $j['token'] !== null ? user_for_token($db, $j['token']) : ($j['userId'] ? $db->lockUser($j['userId']) : null);
            if (!$u) { $results[] = ['index' => $i, 'ok' => false, 'error' => 'unknown_player']; continue; }
            $uid = (int)$u['id'];
            if (isset($seen[$uid])) { $results[] = ['index' => $i, 'ok' => false, 'error' => 'duplicate_player']; continue; }
            $seen[$uid] = true;
            $u = $db->lockUser($uid);
            $take = $j['row']['take'];
            $stats = stats_add_day(normalize_stats(json_dec($u['stats'])), $j['row'], $j['day']);
            $newCoins = (int)$u['coins'] + $j['coins'];
            $db->run('UPDATE ' . $db->t('users') . ' SET coins = ?, stats = ?, best_day = ?, best_day_verified = ?, total_earnings = total_earnings + ?, total_earnings_verified = total_earnings_verified + ?, days_played = days_played + 1 WHERE id = ?',
                [$newCoins, json_enc($stats), max((int)$u['best_day'], $take), max((int)$u['best_day_verified'], $take), $take, $take, $uid]);
            if ($j['coins'] > 0) $db->ledger($uid, $j['coins'], 'server', $roomRef, $newCoins);
            $results[] = ['index' => $i, 'ok' => true, 'userId' => $uid, 'username' => $u['username'], 'coins' => $j['coins'], 'balance' => $newCoins];
        }
        return ['duplicate' => false, 'results' => $results];
    });
}

function h_server_verify(Db $db, array $cfg): array
{
    $b = require_server_auth($cfg);
    $tok = is_string($b['token'] ?? null) ? strtolower($b['token']) : null;
    $u = user_for_token($db, $tok);
    if (!$u) fail(404, 'invalid_token', 'Token unknown or expired.');
    $p = profile_from_row($u);
    return ['userId' => $p['userId'], 'username' => $p['username'], 'equipped' => $p['equipped']];
}

// ---- public ---------------------------------------------------------------

function h_leaderboard(Db $db, array $cfg): array
{
    $board = (string)($_GET['board'] ?? 'bestDay');
    $verified = $cfg['leaderboard_mode'] === 'verified';
    $cols = ['bestDay' => 'best_day', 'totalEarnings' => 'total_earnings'];
    if (!isset($cols[$board])) fail(400, 'invalid_board', 'board must be bestDay or totalEarnings.');
    $col = $cols[$board] . ($verified ? '_verified' : '');
    $limit = int_in($_GET['limit'] ?? 20, 1, 100, 20);   // validated int, safe to inline
    $rows = $db->all("SELECT id, username, $col AS value, equipped, owned FROM " . $db->t('users') . " WHERE $col > 0 ORDER BY $col DESC, id ASC LIMIT $limit");
    $entries = [];
    foreach ($rows as $i => $r) {
        $entries[] = ['rank' => $i + 1, 'username' => $r['username'], 'value' => (int)$r['value'],
            'equipped' => sanitize_equipped(json_dec($r['equipped']), sanitize_owned(json_dec($r['owned'])))];
    }
    return ['board' => $board, 'mode' => $verified ? 'verified' : 'all', 'entries' => $entries];
}

function h_health(Db $db, array $cfg): array
{
    $installed = true;
    try {
        $db->one('SELECT COUNT(*) AS n FROM ' . $db->t('users'));
    } catch (PDOException) {
        $installed = false;
    }
    return ['version' => API_VERSION, 'db' => $db->driver, 'installed' => $installed, 'time' => time(),
        'serverAuth' => strlen((string)$cfg['server_secret']) >= 16, 'soloRewards' => !empty($cfg['solo']['enabled'])];
}
