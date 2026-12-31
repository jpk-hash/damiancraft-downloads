// Sim state creation and lookup helpers. Pure JSON state; no DOM, no three.
import {
  DAY_LENGTH, INTRO_TIME, STATION_X, SLOT_COLS, SLOT_ROWS, PLATE_OFFS, PLATE_Z, SEATS, REP, DEFAULT_COSMETICS,
  TRASH_DX, TRASH_Z,
} from '../config.js';
import { makeRng } from './rng.js';

export function emptyChefStats() {
  return {
    sales: 0, tips: 0, show: 0, served: 0, perfect: 0, burnt: 0, wrong: 0, catches: 0,
    trolls: { toss: 0, catch: 0, smack: 0, squirt: 0, volcano: 0, spin: 0, prank: 0 },
    trollPts: 0, walkoutsCaused: 0, bestCombo: 0, kidsBooped: 0, nappersWoken: 0,
  };
}

/**
 * @param {{seed:number, chefs:Array<{name:string,isBot:boolean,botLevel?:string,cosmetics?:object,station?:number}>, dayLength?:number, record?:boolean}} opts
 */
export function createState(opts) {
  const seed = (opts.seed >>> 0);
  const state = {
    v: 1, seed, rng: makeRng(seed ^ 0x5eed1234),
    tick: 0, time: 0, dayLength: opts.dayLength || DAY_LENGTH,
    phase: 'intro', introT: INTRO_TIME, closeT: 0, segKey: null,
    shutDown: false, rep: REP.start,
    chaos: { value: 0, idle: 0, fever: 0, lockout: 0, combo: 0, comboT: 0, fevers: 0, bestCombo: 0 },
    nextId: 1,
    chefs: [], slots: [], plates: [], items: [], customers: [], projectiles: [],
    seats: SEATS.map((s, i) => ({ i, x: s.x, z: s.z, fx: s.fx, fz: s.fz, cust: null })),
    spawnAcc: 0.85, nameIdx: 0, // first guest a few seconds after the doors open
    botClaims: {},
    totals: { arrived: 0, served: 0, walkouts: 0, stormOffs: 0, burntServed: 0, wrongServed: 0, closedLeft: 0, trolls: 0 },
    actionLog: opts.record ? [] : null,
  };
  const used = new Set();
  opts.chefs.forEach((c, id) => {
    let station = c.station;
    if (station == null || used.has(station)) station = [1, 2, 0, 3, 4, 5].find((s) => !used.has(s));
    used.add(station);
    const sx = STATION_X[station];
    state.chefs.push({
      id, station, name: c.name || `Chef ${id + 1}`, isBot: !!c.isBot, botLevel: c.botLevel || null,
      cosmetics: { ...DEFAULT_COSMETICS, ...(c.cosmetics || {}) },
      x: sx, trashX: sx + TRASH_DX, trashZ: TRASH_Z,
      cd: { smack: 0, squirt: 0, volcano: 0, spin: 0 }, spinArmed: false, dazed: 0,
      stats: emptyChefStats(),
    });
    let i = 0;
    for (const rz of SLOT_ROWS) for (const cx of SLOT_COLS) {
      state.slots.push({ id: state.nextId++, chef: id, i: i++, x: sx + cx, z: rz, item: null });
    }
    PLATE_OFFS.forEach((ox, pi) => {
      state.plates.push({ id: state.nextId++, chef: id, i: pi, x: sx + ox, z: PLATE_Z, items: [], recipe: null, mess: false });
    });
  });
  return state;
}

export const newId = (state) => state.nextId++;
export const findItem = (state, id) => state.items.find((it) => it.id === id) || null;
export const findSlot = (state, id) => state.slots.find((s) => s.id === id) || null;
export const findPlate = (state, id) => state.plates.find((p) => p.id === id) || null;
export const findCust = (state, id) => state.customers.find((c) => c.id === id) || null;
export const findChef = (state, id) => state.chefs[id] || null;
export const custAtSeat = (state, i) => {
  const seat = state.seats[i];
  return seat && seat.cust != null ? findCust(state, seat.cust) : null;
};
export const chefSlots = (state, chef) => state.slots.filter((s) => s.chef === chef);
export const chefPlates = (state, chef) => state.plates.filter((p) => p.chef === chef);
export function itemPos(state, item) {
  if (!item) return null;
  if (item.loc.k === 'slot') { const s = findSlot(state, item.loc.id); return s && { x: s.x, z: s.z }; }
  if (item.loc.k === 'plate') { const p = findPlate(state, item.loc.id); return p && { x: p.x, z: p.z }; }
  return null;
}
export function isActiveCustomer(c) {
  return c && (c.state === 'waiting' || c.state === 'asleep' || c.state === 'think' || c.state === 'eating' || c.state === 'walkIn');
}
export function isWaiting(c) { return c && (c.state === 'waiting' || c.state === 'asleep'); }
