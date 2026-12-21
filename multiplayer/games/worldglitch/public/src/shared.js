// WORLDGLITCH — data shared by the client and the multiplayer server.
// Pure data: no DOM or three.js, so server.mjs can import it too.

export const GLITCH_INTERVAL = 300; // seconds between glitches (5 minutes)
export const GLITCH_WARNING = 10;   // cinematic warning before a glitch
// chaos pacing (a glitch every 30 s): shorter glitches and warnings so they never pile up
export const glitchDur = (id, interval) => (interval <= 30 ? Math.min(GLITCHES[id].dur, 24) : GLITCHES[id].dur);
export const warnFor = (interval) => (interval <= 30 ? 5 : GLITCH_WARNING);

// rarity: common · rare · legendary · catastrophic (legendary and catastrophic get a cinematic intro and a reward)
export const GLITCHES = {
  reverse:  { name: 'Reverse Gravity', dur: 40, rarity: 'common', group: 'gravity', color: '#7cf7ff', desc: 'Gravity inverts. Everything unsecured falls into the sky. Get under a roof or near a Gravity Stabilizer.' },
  ocean:    { name: 'Ocean Rise',      dur: 70, rarity: 'rare', group: 'water', color: '#3aa0ff', desc: 'Sea level surges 18 m. Find high ground or an Underwater Habitat. Flooded generators shut down.' },
  tiny:     { name: 'Tiny World',      dur: 60, rarity: 'common', group: 'size', color: '#b6ff6a', desc: 'You shrink to insect size. Predators see prey. Micro-crystals become visible.' },
  shadow:   { name: 'Shadow Attack',   dur: 55, rarity: 'rare', color: '#ff3d6e', desc: 'Your shadow detaches and hunts you. Light hurts it.' },
  giant:    { name: 'Giant Mode',      dur: 60, rarity: 'rare', group: 'size', color: '#ffb347', desc: 'Creatures grow enormous: triple health, double damage, triple loot.' },
  freeze:   { name: 'Time Freeze',     dur: 35, rarity: 'rare', group: 'time', color: '#c9b6ff', desc: 'Creatures, water and weather stop. Frozen creatures take double damage.' },
  rotate:   { name: 'World Rotation',  dur: 40, rarity: 'rare', group: 'gravity', color: '#ff7af5', desc: 'Gravity turns 90°. You slide across the world until something stops you.' },
  merge:    { name: 'Reality Merge',   dur: 60, rarity: 'rare', group: 'water', color: '#9dfcff', desc: 'Two biomes overlap: water freezes solid, a blizzard rolls in and lava vents erupt.' },
  meteor:   { name: 'Meteor Storm',    dur: 50, rarity: 'rare', group: 'sky', color: '#ff6a2a', desc: 'Glowing meteors rain down. Shields protect bases. Craters hold quantum shards.' },
  zerog:    { name: 'Zero Gravity',    dur: 45, rarity: 'common', group: 'gravity', color: '#e8f0ff', desc: 'Everything floats. Push off in any direction. Space rises, Ctrl descends.' },
  teleport: { name: 'Teleport Chaos',  dur: 50, rarity: 'common', group: 'space', color: '#d18cff', desc: 'Space hiccups: you randomly blink to nearby places.' },
  clone:    { name: 'Clone Invasion',  dur: 55, rarity: 'common', group: 'crowd', color: '#7dff9b', desc: 'Glitched copies of every player appear. Some dance. Some steal.' },
  speed:    { name: 'Super Speed',     dur: 45, rarity: 'common', color: '#ffe14d', desc: 'Everyone moves at ridiculous speed. Fall damage still applies.' },
  blackout: { name: 'Blackout',        dur: 60, rarity: 'rare', group: 'light', color: '#5b5bff', desc: 'The sun goes out. Only lamps and glowing life remain. Predators grow bold.' },
  // ---- 2.0 ----
  blackhole: { name: 'Black Hole',       dur: 40, rarity: 'rare', group: 'space', color: '#b36bff', desc: 'A singularity tears open nearby. It drags in players, creatures and vehicles. Do not touch the core.' },
  lava:      { name: 'Floor Is Lava',    dur: 55, rarity: 'rare', group: 'water', color: '#ff4a1a', desc: 'Molten lava floods every low valley and keeps rising. Climb, build up, or fly.' },
  powers:    { name: 'Random Superpowers', dur: 60, rarity: 'rare', color: '#ffd23f', desc: 'Every survivor gets a different temporary superpower. Press Q to use it.' },
  invisible: { name: 'Invisible World',  dur: 40, rarity: 'common', group: 'light', color: '#a8f0ff', desc: 'Trees, rocks and buildings fade out of existence, but you can still bump into them. Only things right next to you shimmer back.' },
  madness:   { name: 'Vehicle Madness',  dur: 45, rarity: 'common', color: '#ff9a3d', desc: 'Vehicle physics go haywire: random launches, spins, boosts and reversed steering.' },
  gstorm:    { name: 'Gravity Storm',    dur: 45, rarity: 'rare', group: 'gravity', color: '#6ab8ff', desc: 'Gravity swings to a new direction every few seconds. Hold on to something.' },
  iceage:    { name: 'Ice Age',          dur: 60, rarity: 'rare', group: 'water', color: '#d8f4ff', desc: 'The temperature crashes. Oceans freeze solid, snow buries everything and exposed survivors freeze.' },
  portals:   { name: 'Portal Chaos',     dur: 50, rarity: 'rare', group: 'space', color: '#3dffd8', desc: 'Random portals rip open and link to distant parts of the world. Step through, if you dare.' },
  infection: { name: 'Reality Infection', dur: 60, rarity: 'rare', group: 'ground', color: '#ff2fd0', desc: 'A corruption spreads across the ground. It burns survivors and mutates the creatures it touches.' },
  mirror:    { name: 'Mirror Universe',  dur: 40, rarity: 'common', color: '#ffffff', desc: 'You slip into the mirrored universe. Left is right, east is west.' },
  swap:      { name: 'Body Swap',        dur: 45, rarity: 'rare', minPlayers: 2, color: '#ff7ab8', desc: 'Survivors swap places and bodies. Who is who?' },
  titan:     { name: 'Titan Invasion',   dur: 75, rarity: 'legendary', group: 'crowd', color: '#ff8a2a', desc: 'Colossal titans stride across the world. Their hearts are worth a fortune.', reward: { quantum: 3, crystal: 10 } },
  migration: { name: 'Animal Apocalypse', dur: 60, rarity: 'legendary', group: 'crowd', color: '#ffcf4a', desc: 'Every creature on the planet panics and stampedes. Do not stand in their way.', reward: { quantum: 2, meat: 12, fiber: 12 } },
  rewind:    { name: 'Time Rewind',      dur: 14, rarity: 'legendary', group: 'time', color: '#7affc8', desc: 'Time runs backwards. You, the creatures and the vehicles return to where you were 20 seconds ago.', reward: { quantum: 2, glowgel: 6 } },
  moon:      { name: 'Moon Collision',   dur: 70, rarity: 'catastrophic', group: 'sky', color: '#ff5a3d', desc: 'A rogue moon breaks apart overhead. Its fragments bombard the surface. Take cover!', reward: { quantum: 6, obsidian: 6, crystal: 14 } },
  collapse:  { name: 'Planet Collapse',  dur: 70, rarity: 'catastrophic', group: 'ground', color: '#ff7a3a', desc: 'The crust is failing. Sinkholes tear open around survivors and their floors glow with magma. When the ground cracks and glows, run.', reward: { quantum: 5, obsidian: 10, crystal: 8 } },
  dinos:     { name: 'Dinosaur Invasion', dur: 80, rarity: 'legendary', group: 'crowd', color: '#9adf4a', desc: 'A time rift spills prehistoric beasts into the present: pack hunters, armoured giants and an apex predator. Tame one and it stays when the rift closes.', reward: { quantum: 3, meat: 15, fiber: 10 } },
  chaos:     { name: 'Ultimate Chaos',   dur: 60, rarity: 'catastrophic', color: '#ff00aa', desc: 'Three glitches at once. Good luck.', reward: { quantum: 5, crystal: 12 } },
};
export const GLITCH_IDS = Object.keys(GLITCHES);

// Glitches a player's Glitch Remote can trigger as a 20 s local prank, and what unlocks each.
export const PRANKS = [
  { id: 'speed', needs: 1 },
  { id: 'tiny', needs: 1 },
  { id: 'zerog', needs: 'gravity' },
  { id: 'reverse', needs: 'gravity' },
  { id: 'teleport', needs: 'chrono' },
  { id: 'freeze', needs: 'chrono' },
];
export const PRANK_DUR = 20;

export const MAX_PLAYERS = 16;

export const RARITY = {
  common: { name: 'Common', color: '#9fb3c8', weight: 55 },
  rare: { name: 'Rare', color: '#38c8ff', weight: 32 },
  legendary: { name: 'Legendary', color: '#ffb320', weight: 10 },
  catastrophic: { name: 'Catastrophic', color: '#ff2a4a', weight: 3 },
};
// harder tables: hardcore shifts the odds toward big glitches
export const RARITY_HARD = { common: 28, rare: 40, legendary: 21, catastrophic: 11 };

// small deterministic RNG (same as util.js) so server and clients agree from a seed
export function seeded(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// pick the next glitch: first a rarity tier by weight, then a glitch inside it (recent ones are avoided)
export function pickGlitch(rnd, { history = [], players = 1, hard = false, exclude = [] } = {}) {
  const ok = (id) => !exclude.includes(id) && (GLITCHES[id].minPlayers || 1) <= players;
  for (let attempt = 0; attempt < 20; attempt++) {
    const weights = hard ? RARITY_HARD : Object.fromEntries(Object.entries(RARITY).map(([k, v]) => [k, v.weight]));
    let x = rnd() * Object.values(weights).reduce((a, b) => a + b, 0), tier = 'common';
    for (const [k, w] of Object.entries(weights)) { if (x < w) { tier = k; break; } x -= w; }
    const pool = GLITCH_IDS.filter((id) => GLITCHES[id].rarity === tier && ok(id));
    if (!pool.length) continue;
    const id = pool[Math.floor(rnd() * pool.length)];
    if (history.includes(id) && rnd() < 0.85) continue;
    return id;
  }
  return 'speed';
}

// Ultimate Chaos: three glitches that do not fight over the same thing (one gravity, one water level, …)
const CHAOS_OK = ['reverse', 'zerog', 'gstorm', 'rotate', 'ocean', 'lava', 'iceage', 'tiny', 'giant', 'meteor', 'teleport', 'clone', 'speed', 'blackout', 'blackhole', 'powers', 'invisible', 'madness', 'portals', 'infection', 'mirror', 'shadow'];
export function chaosCombo(seed) {
  const r = seeded(seed ^ 0x5bd1e995), out = [], groups = new Set();
  for (let k = 0; k < 200 && out.length < 3; k++) {
    const id = CHAOS_OK[Math.floor(r() * CHAOS_OK.length)], gr = GLITCHES[id].group;
    if (out.includes(id) || (gr && groups.has(gr))) continue;
    out.push(id); if (gr) groups.add(gr);
  }
  return out;
}
