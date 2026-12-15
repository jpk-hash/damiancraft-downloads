<?php
// Server-side shop catalog.
//
// !!! MUST MATCH js/config.js `SHOP` (ids, slots, prices) and DESIGN.md §1.11. !!!
// If you add/rename/reprice an item in the client, update this table too, otherwise
// purchases will be rejected (unknown_item) or charged a different price.
// price 0 = "default" item, owned by every account from the start.
declare(strict_types=1);

const SHOP_SLOTS = ['hat', 'spatula', 'apron', 'flame'];

const SHOP_CATALOG = [
    'hat_toque'     => ['slot' => 'hat',     'price' => 0,    'name' => 'Classic Toque'],
    'hat_tall'      => ['slot' => 'hat',     'price' => 150,  'name' => 'Skyscraper Toque'],
    'hat_headband'  => ['slot' => 'hat',     'price' => 120,  'name' => 'Sweat Band'],
    'hat_bandana'   => ['slot' => 'hat',     'price' => 200,  'name' => 'Pirate Bandana'],
    'hat_cone'      => ['slot' => 'hat',     'price' => 250,  'name' => 'Traffic Cone'],
    'hat_propeller' => ['slot' => 'hat',     'price' => 300,  'name' => 'Propeller Cap'],
    'hat_viking'    => ['slot' => 'hat',     'price' => 450,  'name' => 'Horned Helmet'],
    'hat_crown'     => ['slot' => 'hat',     'price' => 900,  'name' => 'Golden Crown'],
    'hat_volcano'   => ['slot' => 'hat',     'price' => 1200, 'name' => 'Volcano Hat'],
    'spat_steel'    => ['slot' => 'spatula', 'price' => 0,    'name' => 'Steel Spatula'],
    'spat_wood'     => ['slot' => 'spatula', 'price' => 100,  'name' => 'Wooden Spatula'],
    'spat_neon'     => ['slot' => 'spatula', 'price' => 350,  'name' => 'Neon Spatula'],
    'spat_fish'     => ['slot' => 'spatula', 'price' => 500,  'name' => 'Fish Spatula'],
    'spat_gold'     => ['slot' => 'spatula', 'price' => 800,  'name' => 'Gold Spatula'],
    'apron_white'   => ['slot' => 'apron',   'price' => 0,    'name' => 'White Apron'],
    'apron_red'     => ['slot' => 'apron',   'price' => 80,   'name' => 'Red Apron'],
    'apron_blue'    => ['slot' => 'apron',   'price' => 80,   'name' => 'Blue Apron'],
    'apron_stripes' => ['slot' => 'apron',   'price' => 200,  'name' => 'Striped Apron'],
    'apron_galaxy'  => ['slot' => 'apron',   'price' => 600,  'name' => 'Galaxy Apron'],
    'flame_orange'  => ['slot' => 'flame',   'price' => 0,    'name' => 'Classic Flame'],
    'flame_blue'    => ['slot' => 'flame',   'price' => 300,  'name' => 'Blue Flame'],
    'flame_green'   => ['slot' => 'flame',   'price' => 300,  'name' => 'Green Flame'],
    'flame_rainbow' => ['slot' => 'flame',   'price' => 1000, 'name' => 'Rainbow Flame'],
];

// Mirrors js/config.js DEFAULT_COSMETICS.
const DEFAULT_EQUIPPED = ['hat' => 'hat_toque', 'spatula' => 'spat_steel', 'apron' => 'apron_white', 'flame' => 'flame_orange'];

function catalog_item(string $id): ?array
{
    return SHOP_CATALOG[$id] ?? null;
}

/** Items every account owns. */
function default_owned(): array
{
    $out = [];
    foreach (SHOP_CATALOG as $id => $it) if ($it['price'] === 0) $out[] = $id;
    return $out;
}

/** Keeps only known catalog ids, always includes defaults, catalog order, no duplicates. */
function sanitize_owned($list): array
{
    $set = array_fill_keys(default_owned(), true);
    if (is_array($list)) {
        foreach ($list as $id) if (is_string($id) && isset(SHOP_CATALOG[$id])) $set[$id] = true;
    }
    return array_values(array_filter(array_keys(SHOP_CATALOG), fn($id) => isset($set[$id])));
}

/** Valid equipped map: each slot holds an owned item of that slot, else the default. */
function sanitize_equipped($eq, array $owned): array
{
    $out = DEFAULT_EQUIPPED;
    if (is_array($eq)) {
        foreach (SHOP_SLOTS as $slot) {
            $id = $eq[$slot] ?? null;
            if (is_string($id) && isset(SHOP_CATALOG[$id]) && SHOP_CATALOG[$id]['slot'] === $slot && in_array($id, $owned, true)) {
                $out[$slot] = $id;
            }
        }
    }
    return $out;
}
