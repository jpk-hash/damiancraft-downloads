import { exteriorWalls, planHouse } from './house-plans.js';

export const CITY_BLOCK = 36;
export const CITY_SIDE = 432;
export const LIMIT = CITY_SIDE / 2 - 2;
export const DAY_LENGTH = 140;
export const NIGHT_LENGTH = 78;
export const WARNING_LENGTH = 15;
export const FLOOD_SURFACE = 1.24;
export const MODES = {
  survival: { label: 'Survival', dayLength: DAY_LENGTH, nightLength: NIGHT_LENGTH, description: 'Scavenge, build, and recover the recordings.' },
  creative: { label: 'Creative', dayLength: DAY_LENGTH, nightLength: NIGHT_LENGTH, description: 'Build freely with unlimited materials and no survival damage.' },
  extreme: { label: 'Extreme Survival', dayLength: 110, nightLength: 90, description: 'Supplies stay depleted and creatures hit harder.' },
  chaos: { label: 'Chaos', dayLength: 60, nightLength: 55, description: 'Midnight arrives in 60 seconds.' },
};

export const SHIFTS = [
  { name: 'The Blackout', brief: 'Grid failure. Press 1 for your flashlight. Movement draws predators.' },
  { name: 'The Flood', brief: 'Street level is flooded. Swim to high ground for supplies and dry footing.' },
  { name: 'The Portal Storm', brief: 'Three rifts are open. Approach one to cross the district.' },
];

export const ZONES = [
  { name: 'Old Market', x: -104, z: 97 },
  { name: 'Glass District', x: 94, z: -99 },
  { name: 'Relay Works', x: -96, z: -99 },
  { name: 'Floodway', x: 99, z: 100 },
  { name: 'Ash Row', x: -179, z: -152 },
  { name: 'Hillcrest', x: 159, z: -174 },
  { name: 'South Estates', x: -155, z: 173 },
  { name: 'East Freight', x: 174, z: 152 },
];

export const RELAYS = [
  { id: 'market', name: 'Old Market', x: -72, z: 72, y: 0 },
  { id: 'works', name: 'Relay Works', x: -82, z: -72, y: 4.8 },
  { id: 'glass', name: 'Glass District', x: 72, z: -72, y: 0 },
];

export const GATE = { x: 108, z: -108 };
export const SAFEHOUSE = { x: 18, z: 18, w: 17.5, d: 15.5 };
export const RIFTS = [{ x: 0, z: -72 }, { x: -72, z: 36 }, { x: 108, z: 72 }];
export const CATALOG = {
  food: { label: 'Ration pack', desc: 'Restores 32 hunger.' },
  water: { label: 'Water bottle', desc: 'Restores 38 thirst.' },
  scrap: { label: 'Salvaged metal', desc: 'Used to build barricades and repair cars.' },
  med: { label: 'Field dressing', desc: 'Restores 38 health.' },
  cells: { label: 'Power cell', desc: 'Used to craft field dressings and supply caches.' },
  trauma: { label: 'Trauma kit', desc: 'Rare drop loot. Restores 80 health and warms you.' },
  armor: { label: 'Impact vest', desc: 'Rare drop loot. Absorbs up to 45 damage from creatures.' },
};
export const BUILD_PIECES = {
  floor: { label: 'Foundation', desc: 'A platform with snap points along every edge.', cost: { scrap: 1 }, size: 4, depth: 4, height: .18 },
  wall: { label: 'Barricade', desc: 'Blocks creatures and vehicles.', cost: { scrap: 2 }, size: 4, depth: .38, height: 2.5 },
  door: { label: 'Gate', desc: 'Open or close it with the interact key.', cost: { scrap: 2, cells: 1 }, size: 4, depth: .38, height: 2.5 },
  shelter: { label: 'Field shelter', desc: 'Restores health and hides survivors.', cost: { scrap: 5, cells: 1 }, size: 4.6, depth: 4.6, height: 2.75 },
};
export const RECIPES = {
  med: { scrap: 2, cells: 1 },
  ...Object.fromEntries(Object.entries(BUILD_PIECES).map(([kind, piece]) => [kind, piece.cost])),
};

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const within = (point, box, padding = 0) => Math.abs(point.x - box.x) < box.w / 2 + padding && Math.abs(point.z - box.z) < box.d / 2 + padding;

const cellKey = (x, z) => x * 64 + z;
const cellAt = ({ x, z }) => cellKey(Math.floor(x / CITY_BLOCK), Math.floor(z / CITY_BLOCK));
const gradePads = new Map();

function indexBox(index, box, padding, entry = box) {
  for (let x = Math.floor((box.x - box.w / 2 - padding) / CITY_BLOCK); x <= Math.floor((box.x + box.w / 2 + padding) / CITY_BLOCK); x++) {
    for (let z = Math.floor((box.z - box.d / 2 - padding) / CITY_BLOCK); z <= Math.floor((box.z + box.d / 2 + padding) / CITY_BLOCK); z++) {
      const key = cellKey(x, z);
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(entry);
    }
  }
}

const local = (index, point) => index.get(cellAt(point)) ?? [];
const addGradePad = pad => indexBox(gradePads, pad, 4);
const smooth = (lo, hi, value) => {
  const t = clamp((value - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

function streetGrade({ x, z }) {
  return 12.5 * smooth(24, 72, -z) + 5.5 * smooth(35, 72, -x) +
    4.2 * smooth(42, 94, x) - 6.8 * smooth(37, 91, z);
}

export function terrainHeight(point) {
  let y = streetGrade(point);
  for (const pad of local(gradePads, point)) {
    const edge = Math.max(Math.abs(point.x - pad.x) - pad.w / 2, Math.abs(point.z - pad.z) - pad.d / 2);
    if (edge < 4) y += (pad.y - y) * (1 - smooth(0, 4, edge));
  }
  return y;
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const random = seededRandom(20411);
export const STREET_STOCK = {
  vending: { source: 'vending machine', verb: 'Check', index: 1, count: 2, height: 1.94, color: 0x43627a },
  utility: { source: 'utility cabinet', verb: 'Salvage', index: 4, count: 2, height: 1.17, color: 0x696a4b },
  firstAid: { source: 'emergency locker', verb: 'Open', index: 3, count: 1, height: 1.64, color: 0x824c48 },
};
export const buildings = [];
export const props = [];
export const crates = [];
export const driveable = [
  { id: 'roadster', name: 'Roadster', x: -3, z: -10, yaw: 0, color: '#bd5835' },
  { id: 'utility', name: 'Utility truck', x: 36, z: -32, yaw: -1.57, color: '#647b74' },
  { id: 'interceptor', name: 'Interceptor', x: -72, z: 39, yaw: 1.57, color: '#98a6a0' },
];

function addPlot(gx, gz) {
  const x = gx * CITY_BLOCK + CITY_BLOCK / 2;
  const z = gz * CITY_BLOCK + CITY_BLOCK / 2;
  const id = `${gx}:${gz}`;
  if ((gx === -1 && gz === 0) || (gx === -3 && (gz === -3 || gz === -2))) return;
  const civic = gx === 0 && gz === 0;
  const outer = gx < -4 || gx >= 4 || gz < -4 || gz >= 4;
  const low = outer || gz > 1 || gx < -2;
  const height = civic ? 7 : low ? 6.5 + random() * (outer ? 11 : 17) : 12 + random() ** 2 * 45;
  const kind = civic ? 'station' : gx < 0 && gz < -1 ? 'works' : low ? 'market' : 'tower';
  if ((gx + gz + 12) % 6 === 4 && !civic) {
    props.push({ id, kind: 'park', x, z });
  } else {
    buildings.push({ id, kind, x, z, w: civic ? 18 : 13 + random() * 9, d: civic ? 16 : 13 + random() * 8, h: height, style: Math.floor(random() * 4) });
  }
  const crate = { id, x: x + (random() > .5 ? 9 : -9), z: gz * CITY_BLOCK + 5.7, index: Math.floor(random() * 5) };
  if (!outer) crates.push(crate);
  else if ((gx + gz) % 3 === 0) {
    const types = Object.keys(STREET_STOCK);
    const fixture = types[(gx * 2 + gz + 30) % types.length];
    const { source, verb, index, count } = STREET_STOCK[fixture];
    crates.push({ ...crate, fixture, source, verb, index, count });
  }
}

for (let gx = -4; gx < 4; gx++) {
  for (let gz = -4; gz < 4; gz++) addPlot(gx, gz);
}
const halfBlocks = CITY_SIDE / CITY_BLOCK / 2;
for (let gx = -halfBlocks; gx < halfBlocks; gx++) {
  for (let gz = -halfBlocks; gz < halfBlocks; gz++) {
    if (gx < -4 || gx >= 4 || gz < -4 || gz >= 4) addPlot(gx, gz);
  }
}

crates.unshift(
  { id: 'supply-1', x: 1.9, z: -1.0, index: 2 },
  { id: 'supply-2', x: 4.9, z: 7.7, index: 3 },
  { id: 'supply-3', x: -6.7, z: -4, index: 1 },
  { id: 'supply-4', x: 5.4, z: -6.3, index: 2 },
  { id: 'supply-5', x: -79, z: -65, index: 4 },
  { id: 'safehouse-kit', x: 16.1, z: 14.5, index: 2 },
  { id: 'safehouse-aid', x: 21.6, z: 15.2, index: 3 },
);

const storePlans = [
  { key: 'bell', plot: [18, -18], name: 'Bell Pharmacy', category: 'PHARMACY', color: '#78daca', loot: [3, 3, 1], light: 0x91d8c0 },
  { key: 'mercury', plot: [-54, -18], name: 'Mercury Grocer', category: 'FOOD & SUPPLY', color: '#ffd498', loot: [0, 0, 1], light: 0xf1c58c },
  { key: 'vale', plot: [54, -18], name: 'Vale Hardware', category: 'TOOLS & ELECTRIC', color: '#b2d2ec', loot: [2, 2, 4], light: 0x8ca7ce },
  { key: 'southbank', plot: [18, 54], name: 'South Bank Café', category: 'COFFEE & FOOD', color: '#f9b582', loot: [0, 1, 0], light: 0xe6ab84 },
  { key: 'floodway', plot: [90, 90], name: 'Floodway Mart', category: 'CORNER STORE', color: '#aecf85', loot: [1, 4, 0], light: 0xa2c57a },
  { key: 'nightshift', plot: [-90, 54], name: 'Night Shift Records', category: 'VINYL & RADIO', color: '#e1a0c5', loot: [4, 2, 0], light: 0xd891b8 },
];

export const STORES = storePlans.map(plan => {
  const [x, z] = plan.plot;
  let building = buildings.find(b => b.x === x && b.z === z);
  if (!building) {
    building = { id: `shop:${plan.key}`, kind: 'market', x, z, w: 17, d: 15, h: 9, style: 1 };
    buildings.push(building);
    const park = props.findIndex(p => p.x === x && p.z === z);
    if (park >= 0) props.splice(park, 1);
  }
  building.store = plan.key;
  const y = streetGrade(building);
  addGradePad({ ...building, y, w: building.w + 1, d: building.d + 1 });
  const door = { x, y, z: z + building.d / 2, w: 2.5 };
  const shelfOffset = Math.min(building.w / 2 - 2.75, 4.3);
  plan.loot.forEach((index, i) => {
    crates.push({ id: `${plan.key}:cabinet:${i}`, store: plan.key, x: x + (i - 1) * shelfOffset, z: z - 1.1, index });
  });
  return { ...plan, building, y, door };
});

addGradePad({ ...SAFEHOUSE, y: streetGrade(SAFEHOUSE) });
export const HOUSES = buildings.filter(b => b.kind !== 'station' && !b.store).map(building => {
  const y = streetGrade(building);
  const house = planHouse(building, y);
  addGradePad({ ...building, y, w: building.w + 1, d: building.d + 1 });
  crates.push(...house.stock);
  return house;
});

const housesById = new Map(HOUSES.map(house => [house.building.id, house]));
export function houseAt(point) {
  const plot = `${Math.floor(point.x / CITY_BLOCK)}:${Math.floor(point.z / CITY_BLOCK)}`;
  const house = housesById.get(plot);
  return house && within(point, house.building) && Math.abs(point.y - house.y) < house.height ? house : null;
}
const lootCells = new Map();
for (const crate of crates) indexBox(lootCells, { ...crate, w: 0, d: 0 }, 5, crate);
export const lootNear = point => local(lootCells, point);
export const lootById = new Map(crates.map(crate => [crate.id, crate]));

const worksLanding = { x: -82, z: -68, w: 13, d: 25 };
addGradePad({ ...worksLanding, y: streetGrade({ x: -82, z: -62 }) });
for (const relay of RELAYS) relay.y += terrainHeight(relay);

export const platforms = [
  { x: -82, z: -72, w: 10, d: 13, h: 4.8 },
  { x: -82, z: -64.2, w: 7, d: 2.6, h: 3.8 },
  { x: -82, z: -62.7, w: 7, d: 2.6, h: 2.8 },
  { x: -82, z: -61.2, w: 7, d: 2.6, h: 1.8 },
  { x: -82, z: -59.7, w: 7, d: 2.6, h: .8 },
];

// Sidewalk props share dimensions with collision so the transit lane stays clear.
export const STREETSIDE = [
  { kind: 'cabinet', x: -5.43, z: -7.78, w: .9, h: 1.56, d: .57 },
  { kind: 'cabinet', x: 5.73, z: -10.0, w: .86, h: 1.44, d: .58 },
  { kind: 'planter', x: 6.0, z: -19.5, w: .9, h: .55, d: 3.3 },
  { kind: 'planter', x: -6.62, z: -22.18, w: 1.11, h: .57, d: 3.18 },
  { kind: 'planter', x: -10.7, z: -10.13, w: 3.27, h: .57, d: 1.21 },
  { kind: 'bollard', x: -5.18, z: -12.85, w: .19, h: .86, d: .19 },
  { kind: 'bollard', x: -5.18, z: -15.85, w: .19, h: .86, d: .19 },
  { kind: 'bollard', x: -5.18, z: -18.85, w: .19, h: .86, d: .19 },
  { kind: 'bollard', x: 5.18, z: -25.84, w: .19, h: .86, d: .19 },
  { kind: 'bollard', x: -5.18, z: -25.84, w: .19, h: .86, d: .19 },
];

const streetColliders = [
  ...STREETSIDE,
  { x: 19.6, z: 13.8, w: 1.45, d: .74, h: 1.23 },
  { x: -6.23, z: -26.68, w: .68, d: 2.09, h: .82 },
  { x: 6.29, z: -28.40, w: .68, d: 2.09, h: .82 },
  { x: 41.75, z: -66.5, w: 2.09, d: .68, h: .82 },
  { x: -72.5, z: -64.3, w: .68, d: 2.09, h: .82 },
  { x: 102.6, z: -110, w: 2.09, d: .68, h: .82 },
  ...[-4.98, 4.98].map(x => ({ x, z: -29.8, w: .81, h: 5.43, d: 1.19 })),
  { x: -10.35, z: -16.5, w: .13, h: 2.7, d: 5.77 },
  ...[-19.38, -13.62].map(z => ({ x: -7.52, z, w: .1, h: 2.7, d: .1 })),
];

export const startPosition = { x: 0, y: 0, z: 1, yaw: 0 };
const buildingWalls = new Map();
for (const building of buildings) {
  const house = housesById.get(building.id);
  const front = house?.front ?? (building.store ? 1 : -1);
  const height = building.h;
  const doorway = house?.doorWidth ?? (building.store ? 2.5 : 4.8);
  const walls = exteriorWalls(building, front, house?.doorX ?? 0, doorway, height);
  if (house?.partition) {
    const part = house.partition;
    walls.push({ ...part, x: building.x + part.x, z: building.z + part.z, h: 2.95 });
  }
  for (const piece of house?.furniture ?? []) {
    walls.push({ ...piece, x: building.x + piece.x, z: building.z + piece.z });
  }
  for (const wall of walls) indexBox(buildingWalls, { ...wall, y: terrainHeight(wall) }, 2);
}

function platformTop(platform) {
  return terrainHeight(platform) + platform.h;
}

export function heightAt(point, structures = []) {
  let y = terrainHeight(point);
  for (const p of platforms) {
    if (within(point, p)) y = Math.max(y, platformTop(p));
  }
  for (const p of structures) {
    if (p.kind === 'floor' && within(point, p)) y = Math.max(y, (p.y ?? terrainHeight(p)) + BUILD_PIECES.floor.height);
  }
  return y;
}

export function canMove(point, y, walls, radius = .42) {
  if (Math.abs(point.x) > LIMIT - radius || Math.abs(point.z) > LIMIT - radius) return false;
  const grade = terrainHeight(point);
  const walkingHeight = Math.max(y ?? grade, grade);
  if (local(buildingWalls, point).some(w => within(point, w, radius) && walkingHeight < w.y + w.h)) return false;
  if (streetColliders.some(w => within(point, w, radius) && walkingHeight < terrainHeight(w) + w.h)) return false;
  if (platforms.some(p => within(point, p, radius) && platformTop(p) > walkingHeight + 1.05)) return false;
  return !walls.some(w => (w.kind === 'wall' || w.kind === 'door' && !w.open) &&
    within(point, w, radius) && walkingHeight < (w.y ?? terrainHeight(w)) + 2.5);
}
