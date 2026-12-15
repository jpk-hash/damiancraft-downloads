// ProfileStore interface (all async) + default profile + migration.
//
// interface ProfileStore {
//   load(): Promise<Profile>
//   save(p): Promise<void>
//   awardDay(summary, chefId): Promise<{coins, profile}>
//   buy(itemId): Promise<{ok, err?, profile}>
//   equip(slot, itemId): Promise<{ok, profile}>
// }
import { DEFAULT_COSMETICS, TROLL_KEYS } from '../config.js';

export const PROFILE_VERSION = 1;

export function defaultProfile(rand = Math.random) {
  return {
    v: PROFILE_VERSION,
    id: 'guest-' + Math.floor(rand() * 0xffffffff).toString(36),
    name: 'Guest Chef',
    coins: 0,
    owned: ['hat_toque', 'spat_steel', 'apron_white', 'flame_orange'],
    equipped: { ...DEFAULT_COSMETICS },
    stats: {
      days: 0, shutdowns: 0, totalEarnings: 0, bestDay: 0, dishes: 0, perfect: 0, burnt: 0,
      trolls: Object.fromEntries(TROLL_KEYS.map((k) => [k, 0])),
      walkouts: 0, fevers: 0, bestCombo: 0, kidsBooped: 0, nappersWoken: 0, awards: {}, coinsEarned: 0,
    },
    settings: {
      master: 0.8, music: 0.6, sfx: 0.9, muted: false, quality: 'auto', reduceMotion: false, haptics: true, lang: '', camera: 'fp',
      lastSetup: { bots: 2, levels: ['pro', 'clown', 'rookie'], station: 1 },
    },
  };
}

function fill(target, defaults) {
  for (const k of Object.keys(defaults)) {
    const d = defaults[k];
    if (target[k] === undefined || target[k] === null || typeof target[k] !== typeof d) target[k] = Array.isArray(d) ? d.slice() : (d && typeof d === 'object' ? JSON.parse(JSON.stringify(d)) : d);
    else if (d && typeof d === 'object' && !Array.isArray(d) && k !== 'awards') fill(target[k], d);
  }
  return target;
}

/** fill in missing fields from defaultProfile() */
export function migrate(p) {
  const d = defaultProfile();
  if (!p || typeof p !== 'object') return d;
  fill(p, d);
  for (const id of d.owned) if (!p.owned.includes(id)) p.owned.push(id);
  for (const slot of Object.keys(d.equipped)) if (!p.owned.includes(p.equipped[slot])) p.equipped[slot] = d.equipped[slot];
  p.v = PROFILE_VERSION;
  return p;
}
