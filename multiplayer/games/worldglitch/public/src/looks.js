// WORLDGLITCH 2.0 — character and vehicle cosmetics: every option, its label, and the achievement that unlocks the
// locked ones. Pure data (no three.js) so the server can validate looks with the same table. Cosmetics are purely
// visual: nothing here changes stats, and nothing can be bought.
export const SUITS = ['#e8ecf4', '#2b2f3a', '#ff8a3d', '#46f0d2', '#7a4fd8', '#ffe14d', '#ff3d6e', '#3a8bff', '#6b8f4e', '#c0c6d0'];
export const ACCENTS = ['#ff4fd8', '#38f5ff', '#b6ff6a', '#ffb347', '#ffffff', '#ff3d3d', '#ffe14d', '#9d7bff'];
export const VISORS = ['#38f5ff', '#ffb347', '#ff4fd8', '#b6ff6a', '#111111', '#ffe14d'];
export const HAIRCOLS = ['#1a1412', '#3a2a1a', '#7a4a22', '#d8b46a', '#e8e4dc', '#b03a2a', '#ff4fd8', '#38f5ff', '#b6ff6a'];
export const SKINS = ['#f3d2b8', '#e0b08a', '#c68a5e', '#9a6238', '#6a4024', '#3e2616', '#8ac6ff', '#9ee0a0', '#c9a6ff'];
export const EYES = ['#3a6aff', '#3a2a1a', '#2a8a4a', '#8a6a2a', '#ff4fd8', '#38f5ff'];

export const OPTIONS = {
  outfit: ['suit', 'armour', 'casual', 'explorer', 'aurelian', 'void', 'whale', 'golden', 'titan'],
  suit: SUITS, accent: ACCENTS, visor: VISORS,
  helmet: ['round', 'antenna', 'horns', 'fin', 'glass', 'crest', 'none'],
  hair: ['none', 'crop', 'mohawk', 'long', 'bun', 'spikes', 'afro', 'braids'], hairCol: HAIRCOLS,
  skin: SKINS, eyes: EYES, face: ['calm', 'smile', 'grin', 'fierce'], mark: ['none', 'freckles', 'stripes', 'glow'],
  pack: ['jetpack', 'none', 'tank', 'wings', 'crate', 'antenna'],
  acc: ['none', 'halo', 'orbit', 'bands', 'crown', 'shoulder'],
  vskin: ['stock', 'matte', 'chrome', 'neon', 'camo', 'galaxy', 'gold', 'holo'],
};
export const LOOK_DEFAULT = { outfit: 'suit', suit: '#e8ecf4', accent: '#ff4fd8', visor: '#38f5ff', helmet: 'round', hair: 'crop', hairCol: '#3a2a1a', skin: '#c68a5e', eyes: '#3a6aff', face: 'calm', mark: 'none', pack: 'jetpack', acc: 'none', vskin: 'stock' };
export const LABELS = {
  outfit: { suit: 'Spacesuit', armour: 'Futuristic armour', casual: 'Casual clothes', explorer: 'Explorer gear', aurelian: 'Aurelian Regalia', void: 'Voidwalker', whale: 'Sky Whale Suit', golden: 'Golden Suit', titan: 'Titan Plate' },
  helmet: { round: 'Round', antenna: 'Antenna', horns: 'Horns', fin: 'Fin', glass: 'Glass bubble', crest: 'Crest', none: 'No helmet' },
  hair: { none: 'Bald', crop: 'Crop', mohawk: 'Mohawk', long: 'Long', bun: 'Bun', spikes: 'Spikes', afro: 'Afro', braids: 'Braids' },
  face: { calm: 'Calm', smile: 'Smile', grin: 'Grin', fierce: 'Fierce' }, mark: { none: 'None', freckles: 'Freckles', stripes: 'Stripes', glow: 'Glow tattoo' },
  pack: { jetpack: 'Jetpack', none: 'None', tank: 'Twin tanks', wings: 'Glider wings', crate: 'Supply crate', antenna: 'Radio pack' },
  acc: { none: 'None', halo: 'Halo', orbit: 'Orbiting motes', bands: 'Neon bands', crown: 'Crown', shoulder: 'Shoulder lights' },
  vskin: { stock: 'Stock paint', matte: 'Matte', chrome: 'Chrome', neon: 'Neon edge', camo: 'Camo', galaxy: 'Galaxy', gold: 'Solid gold', holo: 'Holographic' },
};
export const LEGENDARY = new Set(['outfit:aurelian', 'outfit:void', 'outfit:whale', 'outfit:golden', 'outfit:titan', 'vskin:gold', 'vskin:holo', 'acc:crown', 'emote:glitch']);
export const EMOTES = ['wave', 'dance', 'laugh', 'flop', 'salute', 'cheer', 'sit', 'spin', 'robot', 'glitch'];
export const EMOTE_NAMES = { wave: 'Wave', dance: 'Dance', laugh: 'Laugh', flop: 'Flop', salute: 'Salute', cheer: 'Cheer', sit: 'Sit', spin: 'Spin', robot: 'Robot', glitch: 'Glitch out' };

// achievements: unlock condition text; the checks live in cosmetics.js (they read game state)
export const ACH = {
  ch1: { name: 'Awakened', desc: 'Finish Chapter I of the campaign' },
  ch3: { name: 'Aftershock', desc: 'Finish Chapter III' },
  ch5: { name: 'Between Worlds', desc: 'Finish Chapter V' },
  story: { name: 'Reality Decided', desc: 'Reach any ending' },
  end_repair: { name: 'The Mender', desc: 'Restore reality' },
  end_purge: { name: 'The Purifier', desc: 'Destroy the corruption' },
  end_control: { name: 'The Controller', desc: 'Become the reality controller' },
  explorer: { name: 'Cartographer', desc: 'Discover 12 places' },
  logs: { name: 'Archivist', desc: 'Read all 8 holo-logs' },
  relay: { name: 'High Ground', desc: 'Wake the Orbital Relay' },
  bosses3: { name: 'Guardian Breaker', desc: 'Defeat 3 guardians' },
  glitch25: { name: 'Glitch-Proof', desc: 'Survive 25 glitches' },
  legendary: { name: 'Legend Survivor', desc: 'Survive a legendary or catastrophic glitch' },
  tamer: { name: 'Pack Leader', desc: 'Have 3 tamed creatures at once' },
  builder: { name: 'Architect', desc: 'Have 100 building pieces in one world' },
  ev_invasion: { name: 'Pod Cracker', desc: 'Complete an Alien Invasion event' },
  ev_hero: { name: 'Lifeline', desc: 'Rescue 3 survivors' },
  ev_veteran: { name: 'Event Veteran', desc: 'Complete 10 world events' },
  signals: { name: 'Listener', desc: 'Decode a mysterious signal' },
  skywhale: { name: 'Whale Whisperer', desc: 'Touch the Sky Whale (rare event)' },
  golden: { name: 'Gold Rush', desc: 'Harvest a Golden Meteor (rare event)' },
  racer: { name: 'Podium', desc: 'Win a Racing mode race' },
  titanhunt: { name: 'Titan Slayer', desc: 'Clear a Titan Hunt' },
  champion: { name: 'Last One Standing', desc: 'Win a Battle Royale' },
};
// cosmetic → achievement that unlocks it (anything not listed is available from the start)
export const UNLOCK = {
  'outfit:explorer': 'explorer', 'outfit:aurelian': 'story', 'outfit:void': 'end_control', 'outfit:whale': 'skywhale', 'outfit:golden': 'golden', 'outfit:titan': 'titanhunt',
  'helmet:crest': 'bosses3', 'hair:braids': 'logs', 'mark:glow': 'glitch25',
  'pack:tank': 'tamer', 'pack:wings': 'ev_hero', 'pack:crate': 'builder', 'pack:antenna': 'signals',
  'acc:bands': 'ch1', 'acc:shoulder': 'ch3', 'acc:halo': 'end_repair', 'acc:orbit': 'ev_veteran', 'acc:crown': 'champion',
  'vskin:neon': 'ev_invasion', 'vskin:camo': 'racer', 'vskin:galaxy': 'relay', 'vskin:gold': 'golden', 'vskin:holo': 'end_purge',
  'emote:spin': 'legendary', 'emote:robot': 'ch5', 'emote:glitch': 'glitch25',
};
// keep only known values (used by the client on load and by the server for everyone else's look)
export function sanitizeLook(l) {
  const out = {}; if (!l || typeof l !== 'object') return { ...LOOK_DEFAULT };
  for (const [k, list] of Object.entries(OPTIONS)) out[k] = list.includes(l[k]) ? l[k] : LOOK_DEFAULT[k];
  return out;
}
