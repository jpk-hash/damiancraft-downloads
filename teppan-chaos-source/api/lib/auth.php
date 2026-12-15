<?php
// Passwords, session tokens, rate limiting, and HMAC auth for the Node game server.
declare(strict_types=1);

function password_algo(): string|int|null
{
    return defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT;
}

function make_password_hash(string $pw): string
{
    return password_hash($pw, password_algo());
}

/** A valid hash of a random password, used to equalize timing when a username doesn't exist. */
function dummy_hash(): string
{
    static $h = null;
    return $h ??= make_password_hash(bin2hex(random_bytes(12)));
}

function validate_username($u): string
{
    if (!is_string($u)) fail(400, 'invalid_username', 'Username must be 3-16 characters: a-z, 0-9, _.');
    $u = strtolower(trim($u));
    if (!preg_match('/^[a-z0-9_]{3,16}$/', $u)) fail(400, 'invalid_username', 'Username must be 3-16 characters: a-z, 0-9, _.');
    return $u;
}

function validate_password($p): string
{
    if (!is_string($p) || strlen($p) < 8 || strlen($p) > 128 || !preg_match('//u', $p)) {
        fail(400, 'invalid_password', 'Password must be 8-128 characters.');
    }
    return $p;
}

/** Creates a session, returns the raw token (only its sha256 is stored). */
function create_session(Db $db, int $userId, array $cfg): string
{
    $token = bin2hex(random_bytes(32));
    $now = time();
    $db->run('INSERT INTO ' . $db->t('sessions') . ' (token_hash, user_id, created, expires, ip) VALUES (?,?,?,?,?)',
        [hash('sha256', $token), $userId, $now, $now + 86400 * (int)$cfg['token_ttl_days'], client_ip($cfg)]);
    return $token;
}

/** Resolves a raw token to its user row (or null). */
function user_for_token(Db $db, ?string $token): ?array
{
    if ($token === null || !preg_match('/^[0-9a-f]{64}$/', $token)) return null;
    return $db->one('SELECT u.* FROM ' . $db->t('sessions') . ' s JOIN ' . $db->t('users') . ' u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?',
        [hash('sha256', $token), time()]);
}

function require_user(Db $db): array
{
    $u = user_for_token($db, bearer_token());
    if (!$u) fail(401, 'unauthorized', 'Missing, invalid or expired token.');
    return $u;
}

function count_attempts(Db $db, string $ip, string $kind, int $windowSec): int
{
    $r = $db->one('SELECT COUNT(*) AS n FROM ' . $db->t('login_attempts') . ' WHERE ip = ? AND kind = ? AND ts > ?',
        [$ip, $kind, time() - $windowSec]);
    return (int)($r['n'] ?? 0);
}

function record_attempt(Db $db, string $ip, string $kind): void
{
    $db->run('INSERT INTO ' . $db->t('login_attempts') . ' (ip, kind, ts) VALUES (?,?,?)', [$ip, $kind, time()]);
}

/** Occasional cleanup of expired sessions / old attempts (cheap, probabilistic). */
function maybe_gc(Db $db, int $chancePct = 2): void
{
    if (random_int(1, 100) > $chancePct) return;
    $now = time();
    $db->run('DELETE FROM ' . $db->t('sessions') . ' WHERE expires < ?', [$now]);
    $db->run('DELETE FROM ' . $db->t('login_attempts') . ' WHERE ts < ?', [$now - 86400]);
}

/**
 * Verifies an HMAC-signed request from the Node game server.
 *   X-Signature: sha256=<hex(hmac_sha256(SERVER_SECRET, rawBody))>   (the "sha256=" prefix is optional)
 * The JSON body must contain "ts" (unix seconds) within server.max_skew_sec of now.
 */
function require_server_auth(array $cfg): array
{
    $secret = (string)$cfg['server_secret'];
    if (strlen($secret) < 16) fail(503, 'server_auth_disabled', 'server_secret is not configured.');
    $raw = raw_body($cfg);
    $sig = (string)($_SERVER['HTTP_X_SIGNATURE'] ?? '');
    if (str_starts_with($sig, 'sha256=')) $sig = substr($sig, 7);
    $expected = hash_hmac('sha256', $raw, $secret);
    if (!preg_match('/^[0-9a-f]{64}$/i', $sig) || !hash_equals($expected, strtolower($sig))) {
        fail(401, 'bad_signature', 'Invalid X-Signature.');
    }
    $body = json_body($cfg);
    $ts = $body['ts'] ?? null;
    if (!is_int($ts) || abs(time() - $ts) > (int)$cfg['server']['max_skew_sec']) {
        fail(401, 'stale_request', 'Body "ts" missing or outside the allowed clock skew.');
    }
    return $body;
}
