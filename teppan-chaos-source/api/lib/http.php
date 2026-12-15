<?php
// HTTP helpers: config, JSON I/O, errors, CORS, headers, client identity.
declare(strict_types=1);

final class ApiError extends Exception
{
    public int $status;
    public string $errCode;
    public array $extra;

    public function __construct(int $status, string $errCode, string $msg = '', array $extra = [])
    {
        parent::__construct($msg !== '' ? $msg : $errCode);
        $this->status = $status;
        $this->errCode = $errCode;
        $this->extra = $extra;
    }
}

/** Throw a client-facing error. */
function fail(int $status, string $code, string $msg = '', array $extra = []): never
{
    throw new ApiError($status, $code, $msg, $extra);
}

function api_config(): array
{
    static $cfg = null;
    if ($cfg !== null) return $cfg;
    $path = getenv('TEPPAN_API_CONFIG') ?: (dirname(__DIR__) . '/config.php');
    if (!is_file($path)) {
        throw new ApiError(500, 'not_configured', 'API is not configured (config.php missing).');
    }
    $loaded = require $path;
    if (!is_array($loaded)) throw new ApiError(500, 'not_configured', 'config.php must return an array.');
    $defaults = require dirname(__DIR__) . '/config.sample.php';
    $cfg = array_replace_recursive($defaults, $loaded);
    if (!preg_match('/^[a-z0-9_]*$/', (string)$cfg['table_prefix'])) {
        throw new ApiError(500, 'not_configured', 'Invalid table_prefix.');
    }
    return $cfg;
}

function send_json(int $status, array $data): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
}

function security_headers(): void
{
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
    header('Cache-Control: no-store');
    header('Cross-Origin-Resource-Policy: same-site');
    header_remove('X-Powered-By');
}

/** Applies CORS headers for allow-listed origins. Same-origin requests need nothing. */
function apply_cors(array $cfg): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    header('Vary: Origin');
    if ($origin !== '' && in_array($origin, (array)$cfg['cors_origins'], true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Auth-Token');
        header('Access-Control-Max-Age: 600');
    }
}

/** Raw request body, bounded. Cached so HMAC and JSON parsing see the same bytes. */
function raw_body(array $cfg): string
{
    static $raw = null;
    if ($raw !== null) return $raw;
    $max = (int)$cfg['max_body_bytes'];
    $len = (int)($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($len > $max) fail(413, 'too_large', 'Request body too large.');
    $in = fopen('php://input', 'rb');
    $raw = $in ? (string)stream_get_contents($in, $max + 1) : '';
    if ($in) fclose($in);
    if (strlen($raw) > $max) fail(413, 'too_large', 'Request body too large.');
    return $raw;
}

/** Parsed JSON object body (empty body = empty object). */
function json_body(array $cfg): array
{
    $raw = raw_body($cfg);
    if (trim($raw) === '') return [];
    try {
        $data = json_decode($raw, true, 16, JSON_THROW_ON_ERROR | JSON_BIGINT_AS_STRING);
    } catch (JsonException) {
        fail(400, 'bad_json', 'Body must be valid JSON.');
    }
    if (!is_array($data) || ($data !== [] && array_is_list($data))) fail(400, 'bad_json', 'Body must be a JSON object.');
    return $data;
}

function client_ip(array $cfg): string
{
    if ($cfg['trust_proxy_ip'] && !empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $first = trim(explode(',', (string)$_SERVER['HTTP_X_FORWARDED_FOR'])[0]);
        if (filter_var($first, FILTER_VALIDATE_IP)) return $first;
    }
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
    return substr($ip, 0, 45);
}

/** Bearer token from Authorization (several CGI spellings) or X-Auth-Token fallback. */
function bearer_token(): ?string
{
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($h === '' && function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strcasecmp($k, 'Authorization') === 0) { $h = $v; break; }
        }
    }
    if (preg_match('/^\s*Bearer\s+([0-9a-f]{64})\s*$/i', (string)$h, $m)) return strtolower($m[1]);
    $x = $_SERVER['HTTP_X_AUTH_TOKEN'] ?? '';
    if (preg_match('/^[0-9a-f]{64}$/i', (string)$x)) return strtolower($x);
    return null;
}

// ---- small validation helpers ---------------------------------------------

function int_in($v, int $min, int $max, int $default = 0): int
{
    if (is_bool($v) || !is_numeric($v)) return $default;
    $f = (float)$v;
    if (!is_finite($f)) return $default;
    return (int)max($min, min($max, floor($f)));
}

function float_in($v, float $min, float $max, float $default = 0.0): float
{
    if (is_bool($v) || !is_numeric($v)) return $default;
    $f = (float)$v;
    if (!is_finite($f)) return $default;
    return max($min, min($max, $f));
}

function str_field(array $body, string $key, int $maxLen = 256): string
{
    $v = $body[$key] ?? null;
    if (!is_string($v)) fail(400, 'invalid_' . $key, "Field '$key' must be a string.");
    if (strlen($v) > $maxLen) fail(400, 'invalid_' . $key, "Field '$key' is too long.");
    return $v;
}
