<?php
// Teppan Chaos JSON API - single front controller.
// Route with ?r=<name> (works everywhere) or PATH_INFO (index.php/<name>); "shop/buy" == "shop_buy".
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';

const ROUTES = [
    'health'        => ['GET',  'h_health'],
    'register'      => ['POST', 'h_register'],
    'login'         => ['POST', 'h_login'],
    'logout'        => ['POST', 'h_logout'],
    'profile'       => ['GET',  'h_profile'],
    'import_guest'  => ['POST', 'h_import_guest'],
    'shop_buy'      => ['POST', 'h_shop_buy'],
    'shop_equip'    => ['POST', 'h_shop_equip'],
    'solo_result'   => ['POST', 'h_solo_result'],
    'server_result' => ['POST', 'h_server_result'],
    'server_verify' => ['POST', 'h_server_verify'],
    'leaderboard'   => ['GET',  'h_leaderboard'],
];

security_headers();
$cfg = null;
try {
    $cfg = api_config();
    apply_cors($cfg);
    $method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
    if ($method === 'OPTIONS') { http_response_code(204); exit; }

    $route = $_GET['r'] ?? ($_SERVER['PATH_INFO'] ?? '');
    $route = is_string($route) ? strtolower(trim(str_replace('/', '_', $route), '_')) : '';
    if ($route === '') $route = 'health';
    if (!isset(ROUTES[$route])) fail(404, 'not_found', 'Unknown route.');
    [$want, $fn] = ROUTES[$route];
    if ($method !== $want && !($want === 'GET' && $method === 'HEAD')) {
        header('Allow: ' . $want . ', OPTIONS');
        fail(405, 'method_not_allowed', "Use $want for this route.");
    }
    if ($method === 'POST') {
        $ct = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
        // Requiring JSON makes simple cross-site form posts impossible (forces a CORS preflight).
        if (!str_starts_with($ct, 'application/json')) fail(415, 'unsupported_media_type', 'Send Content-Type: application/json.');
    }
    $db = new Db($cfg);
    $out = $fn($db, $cfg);
    send_json(200, ['ok' => true] + $out);
} catch (ApiError $e) {
    if (isset($e->extra['retryAfter'])) header('Retry-After: ' . (int)$e->extra['retryAfter']);
    send_json($e->status, ['ok' => false, 'error' => $e->errCode, 'msg' => $e->getMessage()] + $e->extra);
} catch (Throwable $e) {
    error_log('[teppan-api] ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    $debug = is_array($cfg) && !empty($cfg['debug']);
    send_json(500, ['ok' => false, 'error' => 'server_error', 'msg' => $debug ? $e->getMessage() : 'Internal error.']);
}
