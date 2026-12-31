// Teppan Chaos - all game data and tunables.
// Pure data: no DOM, no window access (imported by the sim, the Node tools and the future server).

export const VERSION = '1.0.0';
export const STEP = 1 / 30;
export const DAY_LENGTH = 390;          // sim seconds, 17:00 -> 23:30
export const INTRO_TIME = 3;
export const CLOSE_LINGER = 2.5;        // seconds between "closed" and "ended"
export const DAY_HOURS = 6.5;
export const START_HOUR = 17;
export const MAX_CHEFS = 6;

// ---------------------------------------------------------------- layout
export const GRILL_Y = 0.9;
export const STATION_X = [-10, -6, -2, 2, 6, 10];
export const CHEF_Z = 3.0;
export const SLOT_COLS = [-1.2, 0, 1.2];
export const SLOT_ROWS = [-0.9, 0.3];
export const SLOT_SIZE = 1.1;
export const PLATE_OFFS = [-0.9, 0.3];
export const PLATE_Z = 1.6;
export const PLATE_CAP = 3;
export const TRASH_DX = 1.5;
export const TRASH_Z = 1.7;

// face: direction the customer faces, as a unit vector in xz.
export const SEATS = [
  { x: -7.5, z: -3.4, fx: 0, fz: 1 },
  { x: -4.5, z: -3.4, fx: 0, fz: 1 },
  { x: -1.5, z: -3.4, fx: 0, fz: 1 },
  { x: 1.5, z: -3.4, fx: 0, fz: 1 },
  { x: 4.5, z: -3.4, fx: 0, fz: 1 },
  { x: 7.5, z: -3.4, fx: 0, fz: 1 },
  { x: -9.3, z: -1.4, fx: 1, fz: 0 },
  { x: -9.3, z: 0.6, fx: 1, fz: 0 },
  { x: 9.3, z: -1.4, fx: -1, fz: 0 },
  { x: 9.3, z: 0.6, fx: -1, fz: 0 },
];
// pairs of seats that count as "adjacent" for couples
export const SEAT_PAIRS = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [6, 7], [8, 9]];
// where the dish lands for a seat (on the counter rim in front of the customer)
export function seatPlateSpot(i) {
  const s = SEATS[i];
  return { x: s.x + s.fx * 1.05, z: s.z + s.fz * 1.0 };
}

// ---------------------------------------------------------------- ingredients
// steps: {k:'chop', n} | {k:'crack'} | {k:'cook', d} | {k:'flip'} | {k:'stir'}
export const ING_KEYS = ['shrimp', 'steak', 'chicken', 'veggies', 'onion', 'rice', 'egg', 'noodles'];
export const ING = {
  shrimp:  { name: 'Shrimp',  steps: [{ k: 'cook', d: 4 }, { k: 'flip' }, { k: 'cook', d: 3 }], raw: 0xff8fa3, cooked: 0xff6a3d },
  steak:   { name: 'Steak',   steps: [{ k: 'chop', n: 3 }, { k: 'cook', d: 5 }, { k: 'flip' }, { k: 'cook', d: 4 }], raw: 0xc2304a, cooked: 0x7a3f22 },
  chicken: { name: 'Chicken', steps: [{ k: 'chop', n: 3 }, { k: 'cook', d: 5 }, { k: 'flip' }, { k: 'cook', d: 5 }], raw: 0xf6d7b8, cooked: 0xe0a040 },
  veggies: { name: 'Veggies', steps: [{ k: 'chop', n: 2 }, { k: 'cook', d: 4 }, { k: 'stir' }, { k: 'cook', d: 2 }], raw: 0x5ad65a, cooked: 0x2f9e44 },
  onion:   { name: 'Onion',   steps: [{ k: 'chop', n: 2 }, { k: 'cook', d: 5 }], raw: 0xf4f0ff, cooked: 0xd9a35b },
  rice:    { name: 'Rice',    steps: [{ k: 'cook', d: 3 }, { k: 'stir' }, { k: 'cook', d: 3 }], raw: 0xffffff, cooked: 0xf5dc9a },
  egg:     { name: 'Egg',     steps: [{ k: 'crack' }, { k: 'cook', d: 3 }], raw: 0xfff6e0, cooked: 0xffffff },
  noodles: { name: 'Noodles', steps: [{ k: 'cook', d: 3 }, { k: 'stir' }, { k: 'cook', d: 3 }], raw: 0xffe066, cooked: 0xe8a33c },
};
export const BURNT_COLOR = 0x2b1d17;
export const QUALITY_WINDOWS = { perfect: 3, ok: 7, overcooked: 12 }; // seconds after done
export const WAIT_OVERCOOK = 4;  // waiting on flip/stir
export const WAIT_BURN = 8;
export const QUALITY_MULT = { perfect: 1.25, ok: 1.0, overcooked: 0.6, burnt: 0 };
export const QUALITY_RANK = { perfect: 3, ok: 2, overcooked: 1, burnt: 0 };

// ---------------------------------------------------------------- recipes
// fromH: game hours after 17:00 when the dish appears on the menu
export const RECIPE_KEYS = ['sizzle_shrimp', 'egg_rice', 'yaki_noodles', 'chicken_teppan', 'fire_steak', 'volcano_rice', 'surf_turf'];
export const RECIPES = {
  sizzle_shrimp:  { name: 'Sizzle Shrimp',   items: ['shrimp', 'shrimp'],        price: 12, fromH: 0 },
  egg_rice:       { name: 'Egg Fried Rice',  items: ['rice', 'egg'],             price: 10, fromH: 0 },
  yaki_noodles:   { name: 'Yaki Noodles',    items: ['noodles', 'veggies'],      price: 12, fromH: 0 },
  chicken_teppan: { name: 'Chicken Teppan',  items: ['chicken', 'veggies'],      price: 16, fromH: 0 },
  fire_steak:     { name: 'Fire Steak',      items: ['steak', 'onion'],          price: 20, fromH: 0 },
  volcano_rice:   { name: 'Volcano Rice',    items: ['rice', 'onion', 'egg'],    price: 15, fromH: 1.5 },
  surf_turf:      { name: 'Surf & Turf',     items: ['steak', 'shrimp'],         price: 24, fromH: 2.5 },
};

// ---------------------------------------------------------------- timeline (game hours after 17:00)
export const TIMELINE = [
  { from: 0,    to: 1,    key: 'warmup',  label: 'WARM-UP',     rate: 2.0 },
  { from: 1,    to: 2.5,  key: 'rush',    label: 'DINNER RUSH', rate: 4.0, rush: true, patience: 0.85 },
  { from: 2.5,  to: 3.5,  key: 'steady',  label: 'STEADY',      rate: 2.6 },
  { from: 3.5,  to: 4.5,  key: 'late',    label: 'LATE RUSH',   rate: 3.6, rush: true, patience: 0.9 },
  { from: 4.5,  to: 5.75, key: 'wind',    label: 'WIND-DOWN',   rate: 2.0 },
  { from: 5.75, to: 6.5,  key: 'last',    label: 'LAST CALL',   rate: 0, lastCall: true },
];

// ---------------------------------------------------------------- customers
export const CUSTOMER_TIMES = { walkIn: 1.5, think: 1.5, eating: 6, leaving: 1.5, stormOff: 1.5 };
export const PERSONALITY_KEYS = ['regular', 'grump', 'fan', 'kid', 'critic', 'influencer', 'napper'];
export const PERSONALITIES = {
  regular:    { name: 'Regular',    patience: 60, mood: 60, tipMult: 1.0, showMult: 1.0, pitch: [200, 300], spawn: 30 },
  grump:      { name: 'Grump',      patience: 45, mood: 45, tipMult: 0.6, showMult: 1.0, pitch: [140, 170], spawn: 12 },
  fan:        { name: 'Fan',        patience: 70, mood: 70, tipMult: 1.3, showMult: 1.5, pitch: [240, 320], spawn: 15, orderW: { volcano_rice: 3 } },
  kid:        { name: 'Kid',        patience: 40, mood: 65, tipMult: 0.5, showMult: 1.5, pitch: [360, 420], spawn: 12, orderW: { egg_rice: 3, sizzle_shrimp: 2 } },
  critic:     { name: 'Critic',     patience: 55, mood: 50, tipMult: 0.0, showMult: 0.0, pitch: [170, 220], spawn: 8, orderW: { fire_steak: 3, surf_turf: 3 } },
  influencer: { name: 'Influencer', patience: 50, mood: 55, tipMult: 0.8, showMult: 1.2, pitch: [260, 340], spawn: 10 },
  napper:     { name: 'Napper',     patience: 65, mood: 55, tipMult: 1.0, showMult: 1.0, pitch: [150, 200], spawn: 13 },
};
export const NAPPER_SLEEP_AT = 0.4;   // fraction of patience
export const GRUMP_IMPRESS_TIME = 20; // perfect serve within N seconds of ordering -> tip x3
export const CUSTOMER_NAMES = [
  'Momo', 'Taro', 'Bea', 'Ziggy', 'Pip', 'Lulu', 'Rocco', 'Nina', 'Ollie', 'Juno', 'Kiki', 'Bruno', 'Fifi', 'Gus',
  'Hana', 'Iggy', 'Mabel', 'Otis', 'Pia', 'Rex', 'Suki', 'Tito', 'Uma', 'Vito', 'Wren', 'Yoyo', 'Zara', 'Dot',
];
export const SHIRT_COLORS = [0x3bc9db, 0xff6b6b, 0x845ef7, 0x51cf66, 0xfcc419, 0xff922b, 0xf06595, 0x4dabf7];
export const SKIN_COLORS = [0xffd8b5, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffe0c4];

// ---------------------------------------------------------------- trolls
// fx[type] = [moodDelta, showPts]; catch fx[type] = [chance, moodDelta, showPts]
export const TROLL_KEYS = ['toss', 'catch', 'smack', 'squirt', 'volcano', 'spin', 'prank'];
export const TROLLS = {
  toss: { name: 'Food Toss', cd: 0, chaos: 8, wakes: true,
    fx: { regular: [-15, 5], grump: [-35, 0], fan: [10, 15], kid: [12, 15], critic: [-40, 0], influencer: [-5, 15], napper: [-15, 5] } },
  catch: { name: 'Mouth Catch', cd: 0, chaos: 10, wakes: true,
    fx: { regular: [0.4, 15, 15], grump: [0.1, 5, 5], fan: [0.8, 30, 25], kid: [0.5, 20, 20], critic: [0.2, 0, 5], influencer: [0.6, 20, 20], napper: [0.4, 15, 15] } },
  smack: { name: 'Spatula Smack', cd: 3, chaos: 10, reach: 4, wakes: true,
    fx: { regular: [-25, 5], grump: [-40, 0], fan: [5, 10], kid: [10, 10], critic: [-45, 0], influencer: [-10, 15], napper: [5, 5] } },
  squirt: { name: 'Sauce Squirt', cd: 5, chaos: 6, wakes: true,
    fx: { regular: [-10, 5], grump: [-25, 0], fan: [10, 10], kid: [15, 15], critic: [-30, 0], influencer: [0, 10], napper: [-10, 5] } },
  volcano: { name: 'Onion Volcano', cd: 20, chaos: 20, radius: 5, fullRadius: 3, wakes: true,
    fx: { regular: [10, 10], grump: [-10, 0], fan: [25, 25], kid: [20, 20], critic: [0, 0], influencer: [15, 20], napper: [0, 5] } },
  spin: { name: 'Spin Serve', cd: 8, chaos: 6, wakes: false,
    fx: { regular: [5, 5], grump: [-15, 0], fan: [15, 15], kid: [15, 10], critic: [-10, 0], influencer: [10, 10], napper: [5, 5] } },
  prank: { name: 'Chef Prank', cd: 0, chaos: 5, daze: 1.2 },
};
export const COMBO_WINDOW = 4;
export const COMBO_MAX = 5;
export const CHAOS = { decayDelay: 5, decay: 3, feverTime: 15, lockout: 10, influencerMult: 2 };
export const FEVER = { tipMult: 2, showMult: 1.5, moodBonus: 10 };
export const PROJ_DUR = { toss: 0.55, serve: 0.45, spin: 1.2, sauce: 0.45 };

// ---------------------------------------------------------------- reputation
export const REP = { start: 3.0, max: 5, perfect: 0.05, ok: 0.02, walkout: -0.2, stormOff: -0.3, burnt: -0.1,
  criticGood: 0.6, criticBad: -0.6, influencerGood: 0.3, influencerBad: -0.3, shutdown: 0.5 };

// ---------------------------------------------------------------- scoring
export const AWARDS = {
  ironSpatula: { name: 'Iron Spatula', desc: 'Most dishes served' },
  chaosLord: { name: 'Chaos Lord', desc: 'Most troll points' },
  tipMagnet: { name: 'Tip Magnet', desc: 'Most tips' },
  perfectionist: { name: 'Perfectionist', desc: 'Highest perfect %' },
  zeroWalkouts: { name: 'Zero Walkouts', desc: 'Nobody walked out (team)' },
};
export const AWARD_COINS = 20;

// ---------------------------------------------------------------- shop / cosmetics
export const SHOP = [
  { id: 'hat_toque', name: 'Classic Toque', slot: 'hat', price: 0 },
  { id: 'hat_tall', name: 'Skyscraper Toque', slot: 'hat', price: 150 },
  { id: 'hat_headband', name: 'Sweat Band', slot: 'hat', price: 120 },
  { id: 'hat_bandana', name: 'Pirate Bandana', slot: 'hat', price: 200 },
  { id: 'hat_cone', name: 'Traffic Cone', slot: 'hat', price: 250 },
  { id: 'hat_propeller', name: 'Propeller Cap', slot: 'hat', price: 300 },
  { id: 'hat_viking', name: 'Horned Helmet', slot: 'hat', price: 450 },
  { id: 'hat_crown', name: 'Golden Crown', slot: 'hat', price: 900 },
  { id: 'hat_volcano', name: 'Volcano Hat', slot: 'hat', price: 1200 },
  { id: 'spat_steel', name: 'Steel Spatula', slot: 'spatula', price: 0 },
  { id: 'spat_wood', name: 'Wooden Spatula', slot: 'spatula', price: 100 },
  { id: 'spat_neon', name: 'Neon Spatula', slot: 'spatula', price: 350 },
  { id: 'spat_fish', name: 'Fish Spatula', slot: 'spatula', price: 500 },
  { id: 'spat_gold', name: 'Gold Spatula', slot: 'spatula', price: 800 },
  { id: 'apron_white', name: 'White Apron', slot: 'apron', price: 0 },
  { id: 'apron_red', name: 'Red Apron', slot: 'apron', price: 80 },
  { id: 'apron_blue', name: 'Blue Apron', slot: 'apron', price: 80 },
  { id: 'apron_stripes', name: 'Striped Apron', slot: 'apron', price: 200 },
  { id: 'apron_galaxy', name: 'Galaxy Apron', slot: 'apron', price: 600 },
  { id: 'flame_orange', name: 'Classic Flame', slot: 'flame', price: 0 },
  { id: 'flame_blue', name: 'Blue Flame', slot: 'flame', price: 300 },
  { id: 'flame_green', name: 'Green Flame', slot: 'flame', price: 300 },
  { id: 'flame_rainbow', name: 'Rainbow Flame', slot: 'flame', price: 1000 },
];
export const SHOP_SLOTS = ['hat', 'spatula', 'apron', 'flame'];
export const DEFAULT_COSMETICS = { hat: 'hat_toque', spatula: 'spat_steel', apron: 'apron_white', flame: 'flame_orange' };
export const FLAME_COLORS = {
  flame_orange: [0xff7a1a, 0xffd23f],
  flame_blue: [0x2f6bff, 0x7fe3ff],
  flame_green: [0x2fbf4a, 0xc6ff5a],
  flame_rainbow: [0xff3b6b, 0xffd23f, 0x3bff8a, 0x3bb4ff, 0xb05aff],
};

// ---------------------------------------------------------------- bots
export const BOT_LEVEL_KEYS = ['rookie', 'pro', 'clown'];
export const BOT_LEVELS = {
  rookie: { name: 'Rookie', react: [0.9, 1.4], mistake: 0.12, troll: 0.02, prank: 0, maxClaims: 1 },
  pro:    { name: 'Pro',    react: [0.35, 0.6], mistake: 0.02, troll: 0.01, prank: 0, maxClaims: 2 },
  clown:  { name: 'Clown',  react: [0.5, 0.9], mistake: 0.06, troll: 0.06, prank: 0.003, maxClaims: 2 },
};
export const BOT_THINK_TICKS = 6;
export const BOT_NAMES = ['Chef Pepper', 'Chef Wok-a-Doodle', 'Chef Sizzla', 'Chef Bonk', 'Chef Saucy', 'Chef Flipmaster', 'Chef Noodle'];

// ---------------------------------------------------------------- online services (deploy-time settings)
// Accounts / shop / leaderboard API (PHP, see api/README.md). Usually cross-origin from the game page, so the
// page origin (e.g. https://jpk-hash.github.io) must be listed in api/config.php 'cors_origins'.
// The game never contacts it unless the player opens Account / Leaderboard or is already logged in, and any
// failure silently keeps the local guest profile. Test override: ?api=http://127.0.0.1:8098/  (?api=off = none).
export const API_URL = 'https://damiancraft.com/teppan-api/';
// Multiplayer server WebSocket URL, e.g. 'wss://play.example.com/ws'. null = no server: the Multiplayer
// screen shows the offline fallback ("play with bots") without opening any connection.
// Test override: ?server=ws://127.0.0.1:8091/ws, or bare ?server = same host as the page (wss://<host>/ws).
export const SERVER_URL = globalThis.WebgamesMultiplayer?.enabled ? globalThis.WebgamesMultiplayer.endpoint('teppan') : null;
