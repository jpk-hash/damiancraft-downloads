// The deterministic simulation: step(state, dt) -> events, applyAction(state, a) -> events, validateAction(state, a).
// Isomorphic: no DOM, no three, no global randomness, no wall clock.
import { ING, PLATE_CAP, CLOSE_LINGER, PROJ_DUR, TROLLS, GRILL_Y, RECIPES } from '../config.js';
import { EV } from './events.js';
import { rngNext } from './rng.js';
import { findItem, findSlot, findPlate, custAtSeat, findCust, isWaiting } from './state.js';
import {
  createItem, cookItem, actOnItem, choosePlate, putOnPlate, removeItem, detachItem, plateQuality, plateIngs, refreshPlate,
} from './cooking.js';
import { spawnTick, updateCustomers, closeRestaurant } from './customers.js';
import {
  updateChaos, updateProjectiles, launch, smackReachable, doSmack, doSquirt, volcanoValid, doVolcano,
} from './trolls.js';
import { segmentAt, availableRecipes } from './timeline.js';
import { summary } from './scoring.js';
import { REP } from '../config.js';

export { EV };

const trollable = (c) => c && (c.state === 'think' || c.state === 'waiting' || c.state === 'asleep' || c.state === 'eating');

function stamp(state, events, from = 0) {
  for (let i = from; i < events.length; i++) events[i].tick = state.tick;
  return events;
}

// ---------------------------------------------------------------- step
export function step(state, dt) {
  const events = [];
  if (state.phase === 'ended') return events;
  state.tick++;
  if (state.phase === 'intro') {
    state.introT -= dt;
    if (state.introT <= 0) { state.introT = 0; state.phase = 'open'; events.push({ e: EV.open }); }
  } else if (state.phase === 'open' || state.phase === 'lastCall') {
    state.time += dt;
    const seg = segmentAt(state);
    if (seg.key !== state.segKey) {
      const prev = state.segKey;
      state.segKey = seg.key;
      if (seg.rush) events.push({ e: EV.rush, on: true, label: seg.label });
      else if (prev && (prev === 'rush' || prev === 'late')) events.push({ e: EV.rush, on: false, label: seg.label });
      if (seg.lastCall && state.phase === 'open') { state.phase = 'lastCall'; events.push({ e: EV.lastCall }); }
    }
    const menu = availableRecipes(state).length;
    if (state.menuCount != null && menu > state.menuCount) {
      const rk = availableRecipes(state)[menu - 1];
      events.push({ e: 'menu', recipe: rk, name: RECIPES[rk].name });
    }
    state.menuCount = menu;
    spawnTick(state, dt, events);
    if (state.time >= state.dayLength) { state.time = state.dayLength; close(state, events); }
  } else if (state.phase === 'closed') {
    state.closeT += dt;
  }

  for (const ch of state.chefs) {
    for (const k in ch.cd) if (ch.cd[k] > 0) ch.cd[k] = Math.max(0, ch.cd[k] - dt);
    if (ch.dazed > 0) ch.dazed = Math.max(0, ch.dazed - dt);
  }
  for (const it of state.items) if (it.loc.k === 'slot') cookItem(state, it, dt, events);
  updateProjectiles(state, dt, events);
  updateCustomers(state, dt, events);
  updateChaos(state, dt, events);

  if (!state.shutDown && state.rep <= REP.shutdown && (state.phase === 'open' || state.phase === 'lastCall')) {
    state.shutDown = true;
    events.push({ e: EV.shutdown });
    close(state, events);
  }
  if (state.phase === 'closed' && state.closeT >= CLOSE_LINGER && state.customers.length === 0) {
    state.phase = 'ended';
    events.push({ e: EV.dayEnd, summary: summary(state) });
  } else if (state.phase === 'closed' && state.closeT >= CLOSE_LINGER + 5) {
    state.customers.length = 0;
    for (const s of state.seats) s.cust = null;
  }
  return stamp(state, events);
}

function close(state, events) {
  updateProjectiles(state, 0, events, true);
  closeRestaurant(state, events);
  state.phase = 'closed';
  state.closeT = 0;
  events.push({ e: EV.closed, shutDown: state.shutDown });
}

// ---------------------------------------------------------------- validation
const OK = { ok: true, err: null };
const no = (err) => ({ ok: false, err });

function freeSlot(state, chef) {
  return state.slots.find((s) => s.chef === chef && s.item == null) || null;
}
function ownItem(state, chef, id) {
  const it = findItem(state, id);
  return it && it.chef === chef && it.loc.k !== 'fly' ? it : null;
}
function ownPlate(state, chef, id) {
  const p = findPlate(state, id);
  return p && p.chef === chef ? p : null;
}
/** auto-serve target: waiting customer ordering the plate's recipe with the lowest patience */
export function autoServeTarget(state, plate) {
  if (!plate || !plate.recipe) return null;
  let best = null;
  for (const c of state.customers) {
    if (!isWaiting(c) || c.order !== plate.recipe) continue;
    if (state.projectiles.some((p) => p.mode === 'serve' && p.cust === c.id)) continue;
    if (!best || c.patience < best.patience) best = c;
  }
  return best;
}
export function singleChoppedOnion(state, chef) {
  const ons = state.items.filter((it) => volcanoValid(state, chef, it));
  return ons.length === 1 ? ons[0] : null;
}

export function validateAction(state, a) {
  if (!a || typeof a !== 'object') return no('bad');
  const chef = state.chefs[a.chef];
  if (!chef) return no('noChef');
  if (state.phase === 'closed' || state.phase === 'ended') return no('closed');
  if (a.t === 'claim') {
    const c = findCust(state, a.cust);
    if (!c || !isWaiting(c)) return no('noTarget');
    if (state.botClaims[c.id] != null && state.botClaims[c.id] !== a.chef) return no('claimed');
    return OK;
  }
  if (chef.dazed > 0) return no('dazed');
  switch (a.t) {
    case 'spawn':
      if (!ING[a.ing]) return no('bad');
      return freeSlot(state, a.chef) ? OK : no('grillFull');
    case 'tap': {
      const it = ownItem(state, a.chef, a.item);
      if (!it) return no('notYours');
      if (it.loc.k !== 'slot') return no('onPlate');
      if (it.status === 'cooking') return no('cooking');
      if (it.status === 'done' || it.status === 'burnt') return choosePlate(state, a.chef, it) ? OK : no('platesFull');
      return OK;
    }
    case 'move': {
      const it = ownItem(state, a.chef, a.item);
      if (!it || !a.to) return no('notYours');
      if (a.to.k === 'trash') return OK;
      if (a.to.k === 'slot') {
        const s = findSlot(state, a.to.id);
        if (!s || s.chef !== a.chef) return no('notYours');
        if (s.item != null && s.item !== it.id) return no('slotTaken');
        return OK;
      }
      if (a.to.k === 'plate') {
        const p = ownPlate(state, a.chef, a.to.id);
        if (!p) return no('notYours');
        if (it.loc.k === 'plate' && it.loc.id === p.id) return no('same');
        if (p.items.length >= PLATE_CAP) return no('plateFull');
        if (it.status !== 'done' && it.status !== 'burnt') return no('notCooked');
        return OK;
      }
      return no('bad');
    }
    case 'tapPlate': {
      const p = ownPlate(state, a.chef, a.plate);
      if (!p) return no('notYours');
      if (!p.items.length) return no('empty');
      if (!p.recipe) return no('noDish');
      return autoServeTarget(state, p) ? OK : no('noMatch');
    }
    case 'serve': {
      const p = ownPlate(state, a.chef, a.plate);
      if (!p) return no('notYours');
      if (!p.items.length) return no('empty');
      const c = custAtSeat(state, a.seat);
      return isWaiting(c) ? OK : no('noTarget');
    }
    case 'toss': {
      if (!a.to) return no('bad');
      const it = ownItem(state, a.chef, a.item);
      const p = it ? null : ownPlate(state, a.chef, a.item);
      if (!it && !(p && p.items.length)) return no('notYours');
      if (a.to.k === 'seat') return trollable(custAtSeat(state, a.to.i)) ? OK : no('noTarget');
      if (a.to.k === 'chef') return state.chefs[a.to.i] && a.to.i !== a.chef ? OK : no('noTarget');
      return no('bad');
    }
    case 'clearPlate': {
      const p = ownPlate(state, a.chef, a.plate);
      return p && p.items.length ? OK : no('empty');
    }
    case 'ability': {
      const ab = a.ab;
      if (!(ab in chef.cd) || ab === 'spin') return no('bad');
      if (chef.cd[ab] > 0) return no('cooldown');
      if (ab === 'volcano') {
        const it = a.target != null ? findItem(state, a.target) : singleChoppedOnion(state, a.chef);
        return volcanoValid(state, a.chef, it) ? OK : no('noOnion');
      }
      const c = custAtSeat(state, a.target);
      if (!trollable(c)) return no('noTarget');
      if (ab === 'smack' && !smackReachable(state, a.chef, a.target)) return no('reach');
      return OK;
    }
    case 'spinToggle':
      if (chef.spinArmed) return OK;
      return chef.cd.spin > 0 ? no('cooldown') : OK;
    default:
      return no('bad');
  }
}

// ---------------------------------------------------------------- actions
function serveFromPlate(state, chef, plate, seatIdx, cust, events) {
  const recipe = plate.recipe;
  const quality = plateQuality(state, plate);
  const ings = plateIngs(state, plate);
  for (const id of plate.items.slice()) { const it = findItem(state, id); if (it) removeItem(state, it); }
  plate.items = []; refreshPlate(state, plate);
  const spin = chef.spinArmed;
  if (spin) { chef.spinArmed = false; chef.cd.spin = TROLLS.spin.cd; events.push({ e: EV.spinServe, chef: chef.id, seat: seatIdx }); }
  launch(state, {
    kind: 'dish', mode: 'serve', chef: chef.id, ref: plate.id, recipe, ings, quality, cust: cust ? cust.id : null, spin,
    from: { x: plate.x, y: GRILL_Y + 0.05, z: plate.z }, to: { k: 'seat', i: seatIdx }, dur: spin ? PROJ_DUR.spin : PROJ_DUR.serve,
  }, events);
}

export function applyAction(state, a) {
  const events = [];
  const v = validateAction(state, a);
  if (!v.ok) {
    events.push({ e: EV.denied, chef: a && a.chef, err: v.err, t: a && a.t });
    return stamp(state, events);
  }
  if (state.actionLog) state.actionLog.push([state.tick, a]);
  const chef = state.chefs[a.chef];
  switch (a.t) {
    case 'claim':
      state.botClaims[a.cust] = a.chef;
      break;
    case 'spawn': {
      const slot = freeSlot(state, a.chef);
      const it = createItem(state, a.chef, a.ing, slot);
      events.push({ e: EV.place, item: it.id, chef: a.chef, ing: a.ing, slot: slot.id });
      break;
    }
    case 'tap': {
      const it = findItem(state, a.item);
      if (it.status === 'done' || it.status === 'burnt') {
        putOnPlate(state, it, choosePlate(state, a.chef, it), events);
      } else {
        actOnItem(state, it, events);
      }
      break;
    }
    case 'move': {
      const it = findItem(state, a.item);
      if (a.to.k === 'trash') {
        events.push({ e: EV.trash, item: it.id, chef: a.chef, ing: it.ing });
        removeItem(state, it);
      } else if (a.to.k === 'slot') {
        const s = findSlot(state, a.to.id);
        detachItem(state, it);
        it.loc = { k: 'slot', id: s.id };
        s.item = it.id;
        events.push({ e: EV.move, item: it.id, chef: a.chef, slot: s.id });
      } else {
        putOnPlate(state, it, findPlate(state, a.to.id), events);
      }
      break;
    }
    case 'tapPlate': {
      const p = findPlate(state, a.plate);
      const c = autoServeTarget(state, p);
      serveFromPlate(state, chef, p, c.seat, c, events);
      break;
    }
    case 'serve': {
      const p = findPlate(state, a.plate);
      serveFromPlate(state, chef, p, a.seat, custAtSeat(state, a.seat), events);
      break;
    }
    case 'clearPlate': {
      const p = findPlate(state, a.plate);
      for (const id of p.items.slice()) { const it = findItem(state, id); if (it) removeItem(state, it); }
      p.items = []; refreshPlate(state, p);
      events.push({ e: EV.trash, plate: p.id, chef: a.chef });
      break;
    }
    case 'toss': {
      const it = findItem(state, a.item);
      let from, proj;
      if (it && it.chef === a.chef) {
        const pos = it.loc.k === 'slot' ? findSlot(state, it.loc.id) : findPlate(state, it.loc.id);
        from = { x: pos.x, y: GRILL_Y + 0.2, z: pos.z };
        detachItem(state, it);
        const c = a.to.k === 'seat' ? custAtSeat(state, a.to.i) : null;
        let catchRoll = null;
        if (c && it.ing === 'shrimp' && it.status === 'done') {
          catchRoll = rngNext(state.rng) < TROLLS.catch.fx[c.type][0];
        }
        proj = { kind: 'item', mode: 'toss', chef: a.chef, ref: it.id, ing: it.ing, burnt: it.status === 'burnt',
          raw: it.status === 'raw' || (it.ing === 'egg' && it.step === 0), catchRoll, from, to: a.to, dur: PROJ_DUR.toss };
        it.loc = { k: 'fly', id: null };
        const p = launch(state, proj, events);
        it.loc.id = p.id;
      } else {
        const plate = findPlate(state, a.item);
        const quality = plateQuality(state, plate);
        const ings = plateIngs(state, plate);
        for (const id of plate.items.slice()) { const x = findItem(state, id); if (x) removeItem(state, x); }
        plate.items = []; refreshPlate(state, plate);
        launch(state, { kind: 'dish', mode: 'toss', chef: a.chef, ref: plate.id, ing: ings[0], ings, recipe: null,
          burnt: quality === 'burnt', quality, from: { x: plate.x, y: GRILL_Y + 0.1, z: plate.z }, to: a.to, dur: PROJ_DUR.toss }, events);
      }
      break;
    }
    case 'ability': {
      if (a.ab === 'smack') doSmack(state, a.chef, a.target, events);
      else if (a.ab === 'squirt') doSquirt(state, a.chef, a.target, events);
      else {
        const it = a.target != null ? findItem(state, a.target) : singleChoppedOnion(state, a.chef);
        doVolcano(state, a.chef, it, events);
      }
      break;
    }
    case 'spinToggle':
      chef.spinArmed = !chef.spinArmed;
      events.push({ e: EV.spinArm, chef: a.chef, on: chef.spinArmed });
      break;
    default: break;
  }
  return stamp(state, events);
}
