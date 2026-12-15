<?php
// Game rules mirrored from the client: day-summary validation, coin formula, profile stats.
// Coin formula mirrors js/sim/scoring.js coinsFor() / DESIGN.md §1.9:
//   coins = floor(take/4) + 10*floor(rep) + 20*awards ; x0.5 if shut down.
// Summary shape mirrors js/sim/scoring.js summary().
declare(strict_types=1);

const AWARD_KEYS = ['ironSpatula', 'chaosLord', 'tipMagnet', 'perfectionist', 'zeroWalkouts'];
const AWARD_COINS = 20;
const TROLL_KEYS = ['toss', 'catch', 'smack', 'squirt', 'volcano', 'spin', 'prank'];

function default_stats(): array
{
    return [
        'days' => 0, 'shutdowns' => 0, 'totalEarnings' => 0, 'bestDay' => 0, 'dishes' => 0, 'perfect' => 0, 'burnt' => 0,
        'trolls' => array_fill_keys(TROLL_KEYS, 0),
        'walkouts' => 0, 'fevers' => 0, 'bestCombo' => 0, 'kidsBooped' => 0, 'nappersWoken' => 0, 'awards' => new stdClass(),
    ];
}

/** Normalizes a stats object (from DB or a guest import) to the canonical shape with clamped ints. */
function normalize_stats($s, int $cap = 1_000_000_000): array
{
    $d = default_stats();
    if (!is_array($s)) return $d;
    foreach ($d as $k => $v) {
        if (is_int($v)) $d[$k] = int_in($s[$k] ?? 0, 0, $cap);
    }
    $tr = is_array($s['trolls'] ?? null) ? $s['trolls'] : [];
    foreach (TROLL_KEYS as $k) $d['trolls'][$k] = int_in($tr[$k] ?? 0, 0, $cap);
    $aw = [];
    if (is_array($s['awards'] ?? null)) {
        foreach (AWARD_KEYS as $k) if (isset($s['awards'][$k])) $aw[$k] = int_in($s['awards'][$k], 0, $cap);
    }
    $d['awards'] = $aw ?: new stdClass();
    return $d;
}

/**
 * Validates/cleans a day summary (untrusted). Returns
 *   ['day' => [shutDown, rep, fevers, time, dayLength, seed], 'chefs' => [id => cleanRow]]
 * Throws ApiError on structurally invalid input; numbers are clamped.
 */
function clean_summary($s): array
{
    if (!is_array($s) || array_is_list($s)) fail(400, 'invalid_summary', 'summary must be an object.');
    $chefs = $s['chefs'] ?? null;
    if (!is_array($chefs) || !array_is_list($chefs) || count($chefs) < 1 || count($chefs) > 4) {
        fail(400, 'invalid_summary', 'summary.chefs must be an array of 1-4 chefs.');
    }
    $dayLength = float_in($s['dayLength'] ?? 390, 10, 3600, 390);
    $day = [
        'shutDown' => !empty($s['shutDown']),
        'rep' => float_in($s['rep'] ?? 0, 0, 5),
        'fevers' => int_in($s['fevers'] ?? 0, 0, 100),
        'time' => float_in($s['time'] ?? 0, 0, 100000),
        'dayLength' => $dayLength,
        'seed' => is_scalar($s['seed'] ?? null) ? substr((string)$s['seed'], 0, 32) : '',
    ];
    $out = [];
    foreach ($chefs as $c) {
        if (!is_array($c)) fail(400, 'invalid_summary', 'chef rows must be objects.');
        $id = int_in($c['id'] ?? -1, -1, 3, -1);
        if ($id < 0 || isset($out[$id])) fail(400, 'invalid_summary', 'chef ids must be unique 0-3.');
        $row = ['id' => $id, 'isBot' => !empty($c['isBot'])];
        foreach (['served' => 500, 'perfect' => 500, 'burnt' => 500, 'wrong' => 500, 'trollPts' => 100000,
                  'bestCombo' => 500, 'catches' => 1000, 'walkoutsCaused' => 100, 'kidsBooped' => 1000,
                  'nappersWoken' => 1000, 'sales' => 100000, 'tips' => 100000, 'show' => 100000] as $k => $max) {
            $row[$k] = int_in($c[$k] ?? 0, 0, $max);
        }
        $row['perfect'] = min($row['perfect'], $row['served']);
        $row['take'] = $row['sales'] + $row['tips'] + $row['show'];   // recomputed, never trusted
        $tb = is_array($c['trollBreakdown'] ?? null) ? $c['trollBreakdown'] : [];
        $row['trollBreakdown'] = [];
        foreach (TROLL_KEYS as $k) $row['trollBreakdown'][$k] = int_in($tb[$k] ?? 0, 0, 1000);
        $aw = [];
        if (is_array($c['awards'] ?? null)) {
            foreach ($c['awards'] as $a) if (is_string($a) && in_array($a, AWARD_KEYS, true)) $aw[$a] = true;
        }
        $row['awards'] = array_keys($aw);
        $out[$id] = $row;
    }
    return ['day' => $day, 'chefs' => $out];
}

/** Coin formula (DESIGN §1.9). $takeCap bounds the take used. */
function coins_for_row(array $row, array $day, int $takeCap = PHP_INT_MAX): int
{
    $take = min($row['take'], $takeCap);
    $coins = intdiv(max(0, $take), 4) + 10 * (int)floor($day['rep']) + AWARD_COINS * count($row['awards']);
    if ($day['shutDown']) $coins = intdiv($coins, 2);
    return max(0, $coins);
}

/** Adds one day's chef row to a stats array (same mapping the local profile uses). */
function stats_add_day(array $st, array $row, array $day, int $takeCap = PHP_INT_MAX): array
{
    $take = min($row['take'], $takeCap);
    $st['days']++;
    if ($day['shutDown']) $st['shutdowns']++;
    $st['totalEarnings'] += $take;
    $st['bestDay'] = max($st['bestDay'], $take);
    $st['dishes'] += $row['served'];
    $st['perfect'] += $row['perfect'];
    $st['burnt'] += $row['burnt'];
    foreach (TROLL_KEYS as $k) $st['trolls'][$k] += $row['trollBreakdown'][$k];
    $st['walkouts'] += $row['walkoutsCaused'];
    $st['fevers'] += $day['fevers'];
    $st['bestCombo'] = max($st['bestCombo'], $row['bestCombo']);
    $st['kidsBooped'] += $row['kidsBooped'];
    $st['nappersWoken'] += $row['nappersWoken'];
    $aw = (array)$st['awards'];
    foreach ($row['awards'] as $a) $aw[$a] = ($aw[$a] ?? 0) + 1;
    $st['awards'] = $aw ?: new stdClass();
    return $st;
}

function json_enc($v): string
{
    return json_encode($v, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
}

function json_dec(?string $s)
{
    if ($s === null || $s === '') return null;
    try {
        return json_decode($s, true, 32, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        return null;
    }
}

/** Public profile JSON for a user row (shape compatible with the client Profile, minus settings). */
function profile_from_row(array $u): array
{
    $owned = sanitize_owned(json_dec($u['owned']));
    return [
        'v' => 1,
        'id' => 'u' . $u['id'],
        'userId' => (int)$u['id'],
        'username' => $u['username'],
        'name' => $u['username'],
        'coins' => (int)$u['coins'],
        'owned' => $owned,
        'equipped' => sanitize_equipped(json_dec($u['equipped']), $owned),
        'stats' => normalize_stats(json_dec($u['stats'])),
        'guestImported' => (bool)$u['guest_imported'],
        'createdAt' => (int)$u['created_at'],
        'remote' => true,
    ];
}
