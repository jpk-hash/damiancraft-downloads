// Troll actions, projectiles, the reaction table, combo, chaos and Fever.
import {
  TROLLS, COMBO_WINDOW, COMBO_MAX, CHAOS, FEVER, REP, PROJ_DUR, CHEF_Z, STATION_X, GRILL_Y, seatPlateSpot,
} from '../config.js';
import { EV } from './events.js';
import { rngNext } from './rng.js';
import { newId, custAtSeat, findItem, isWaiting, findSlot } from './state.js';
import { removeItem, isChopped } from './cooking.js';
import { leave, react, setMood, wake, startEating, addRep } from './customers.js';

export function addChaos(state, amt, events) {
  const ch = state.chaos;
  ch.idle = 0;
  if (ch.fever > 0 || ch.lockout > 0 || amt <= 0) return;
  ch.value = Math.min(100, ch.value + amt);
  if (ch.value >= 100) {
    ch.fever = CHAOS.feverTime;
    ch.fevers++;
    events.push({ e: EV.feverStart });
  }
}

export function updateChaos(state, dt, events) {
  const ch = state.chaos;
  ch.idle += dt;
  if (ch.comboT > 0) { ch.comboT -= dt; if (ch.comboT <= 0) { ch.comboT = 0; ch.combo = 0; } }
  if (ch.fever > 0) {
    ch.fever -= dt;
    ch.value = Math.max(0, (ch.fever / CHAOS.feverTime) * 100);
    if (ch.fever <= 0) {
      ch.fever = 0; ch.value = 0; ch.lockout = CHAOS.lockout;
      events.push({ e: EV.feverEnd });
    }
  } else if (ch.lockout > 0) {
    ch.lockout = Math.max(0, ch.lockout - dt);
  } else if (ch.idle > CHAOS.decayDelay) {
    ch.value = Math.max(0, ch.value - CHAOS.decay * dt);
  }
}

/** register one troll action (once per action, even with many targets); returns combo context */
function beginTroll(state, chefId, key, events) {
  const ch = state.chaos;
  ch.combo = ch.comboT > 0 ? Math.min(COMBO_MAX, ch.combo + 1) : 1;
  ch.comboT = COMBO_WINDOW;
  ch.bestCombo = Math.max(ch.bestCombo, ch.combo);
  const chef = state.chefs[chefId];
  if (chef) {
    chef.stats.trolls[key]++;
    chef.stats.bestCombo = Math.max(chef.stats.bestCombo, ch.combo);
  }
  state.totals.trolls++;
  if (ch.combo >= 2) events.push({ e: EV.combo, n: ch.combo, chef: chefId });
  return { combo: ch.combo, fever: ch.fever > 0, influencer: false };
}

function endTroll(state, chefId, key, ctx, events) {
  const mult = 1 + 0.25 * (ctx.combo - 1);
  const amt = TROLLS[key].chaos * mult * (ctx.influencer ? CHAOS.influencerMult : 1);
  addChaos(state, amt, events);
  const chef = state.chefs[chefId];
  if (chef) chef.stats.trollPts += TROLLS[key].chaos;
}

function reactKind(d) {
  if (d >= 15) return 'love';
  if (d > 0) return 'laugh';
  if (d === 0) return 'wow';
  if (d > -20) return 'shock';
  return 'angry';
}

/** apply a table effect to one customer */
function applyToCustomer(state, chefId, c, key, ctx, events, opts = {}) {
  const fx = opts.fx || TROLLS[key].fx[c.type];
  const scale = opts.scale || 1;
  let mood = fx[0] * scale, show = fx[1] * scale;
  if (ctx.fever) { mood += FEVER.moodBonus; show *= FEVER.showMult; }
  show *= 1 + 0.5 * (ctx.combo - 1);
  c.trolled = true;
  c.trollCount++;
  if (c.type === 'influencer') ctx.influencer = true;
  const chef = state.chefs[chefId];
  if (c.state === 'asleep' && TROLLS[key].wakes) {
    wake(state, c, events, key === 'smack' ? 0.7 : 0.5);
    if (chef) chef.stats.nappersWoken++;
  }
  if (key === 'smack' && c.type === 'kid' && chef) chef.stats.kidsBooped++;
  setMood(state, c, c.mood + mood);
  if (show > 0 && chef) {
    c.show[chefId] = (c.show[chefId] || 0) + show;
    chef.stats.trollPts += show;
  }
  react(state, c, opts.kind || reactKind(mood), events);
  if (c.mood <= 0 && mood < 0) {
    leave(state, c, 'stormOff', events);
    if (chef) chef.stats.walkoutsCaused++;
    addChaos(state, 5, events);
  }
  return { mood, show };
}

const trollable = (c) => c && (c.state === 'think' || c.state === 'waiting' || c.state === 'asleep' || c.state === 'eating');

// ---------------------------------------------------------------- projectiles
export function seatHeadPos(state, i) {
  const s = state.seats[i];
  return { x: s.x, y: GRILL_Y + 1.1, z: s.z };
}
export function chefHeadPos(state, chefId) {
  const ch = state.chefs[chefId];
  return { x: STATION_X[ch.station], y: GRILL_Y + 1.5, z: CHEF_Z };
}

export function launch(state, p, events) {
  p.id = newId(state);
  p.t = 0;
  if (p.to.k === 'seat') {
    if (p.mode === 'serve') { const sp = seatPlateSpot(p.to.i); p.toPos = { x: sp.x, y: GRILL_Y + 0.05, z: sp.z }; }
    else p.toPos = seatHeadPos(state, p.to.i);
  } else p.toPos = chefHeadPos(state, p.to.i);
  state.projectiles.push(p);
  events.push({ e: EV.throw, proj: p.id, kind: p.kind, mode: p.mode, chef: p.chef, ing: p.ing || null, to: p.to, spin: !!p.spin });
  return p;
}

export function updateProjectiles(state, dt, events, force = false) {
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.t += dt;
    if (p.t >= p.dur || force) {
      state.projectiles.splice(i, 1);
      resolve(state, p, events);
    }
  }
}

function resolve(state, p, events) {
  if (p.kind === 'item') {
    const it = findItem(state, p.ref);
    if (it) removeItem(state, it);
  }
  if (p.mode === 'serve') return resolveServe(state, p, events);
  if (p.to.k === 'chef') {
    const target = state.chefs[p.to.i];
    if (!target) return;
    target.dazed = TROLLS.prank.daze;
    const ctx = beginTroll(state, p.chef, 'prank', events);
    events.push({ e: EV.prank, chef: p.chef, target: target.id, ing: p.ing });
    events.push({ e: EV.hit, chef: p.chef, targetChef: target.id, kind: p.kind, ing: p.ing });
    endTroll(state, p.chef, 'prank', ctx, events);
    return;
  }
  const c = custAtSeat(state, p.to.i);
  if (!trollable(c)) {
    events.push({ e: EV.miss, seat: p.to.i, kind: p.kind, ing: p.ing, chef: p.chef });
    return;
  }
  if (p.mode === 'squirt') {
    const ctx = beginTroll(state, p.chef, 'squirt', events);
    c.splat = 3; c.splatIng = 'sauce';
    events.push({ e: EV.hit, seat: c.seat, cust: c.id, kind: 'sauce', chef: p.chef, voice: c.voice });
    applyToCustomer(state, p.chef, c, 'squirt', ctx, events);
    endTroll(state, p.chef, 'squirt', ctx, events);
    return;
  }
  // food toss / mouth catch
  if (p.catchRoll != null) {
    const ctx = beginTroll(state, p.chef, 'catch', events);
    if (p.catchRoll) {
      const fx = TROLLS.catch.fx[c.type];
      events.push({ e: EV.catch, seat: c.seat, cust: c.id, chef: p.chef, voice: c.voice });
      state.chefs[p.chef].stats.catches++;
      applyToCustomer(state, p.chef, c, 'catch', ctx, events, { fx: [fx[1], fx[2]], kind: 'love' });
    } else {
      events.push({ e: EV.catchMiss, seat: c.seat, cust: c.id, chef: p.chef, voice: c.voice });
      c.splat = 3; c.splatIng = p.ing;
      applyToCustomer(state, p.chef, c, 'toss', ctx, events);
    }
    endTroll(state, p.chef, 'catch', ctx, events);
    return;
  }
  const ctx = beginTroll(state, p.chef, 'toss', events);
  const rawEgg = p.ing === 'egg' && p.raw;
  c.splat = rawEgg ? 5 : 3;
  c.splatIng = rawEgg ? 'rawEgg' : (p.burnt ? 'burnt' : (p.ing || 'mess'));
  events.push({ e: EV.hit, seat: c.seat, cust: c.id, kind: p.kind, ing: p.ing, burnt: !!p.burnt, chef: p.chef, voice: c.voice });
  applyToCustomer(state, p.chef, c, 'toss', ctx, events, { scale: p.burnt ? 2 : 1 });
  endTroll(state, p.chef, 'toss', ctx, events);
}

function resolveServe(state, p, events) {
  const c = custAtSeat(state, p.to.i);
  const chef = state.chefs[p.chef];
  if (!c || !isWaiting(c) || (p.cust != null && c.id !== p.cust)) {
    events.push({ e: EV.miss, seat: p.to.i, kind: 'dish', chef: p.chef, recipe: p.recipe });
    return;
  }
  if (p.spin) {
    const ctx = beginTroll(state, p.chef, 'spin', events);
    applyToCustomer(state, p.chef, c, 'spin', ctx, events);
    endTroll(state, p.chef, 'spin', ctx, events);
    if (!isWaiting(c)) return; // stormed off
  }
  if (c.state === 'asleep') wake(state, c, events, 0.5);
  if (p.quality === 'burnt') {
    setMood(state, c, c.mood - 30);
    chef.stats.burnt++;
    state.totals.burntServed++;
    events.push({ e: EV.serveBurnt, seat: c.seat, cust: c.id, chef: p.chef, voice: c.voice });
    react(state, c, 'angry', events);
    addRep(state, REP.burnt, 'burnt', events, c.seat);
    if (c.mood <= 0) leave(state, c, 'walkout', events);
    return;
  }
  if (p.recipe !== c.order) {
    chef.stats.wrong++;
    state.totals.wrongServed++;
    if (c.type === 'fan') {
      setMood(state, c, c.mood - 5);
      c.show[p.chef] = (c.show[p.chef] || 0) + 5;
      react(state, c, 'laugh', events);
    } else {
      setMood(state, c, c.mood - 20);
      react(state, c, 'shock', events);
    }
    events.push({ e: EV.serveWrong, seat: c.seat, cust: c.id, chef: p.chef, recipe: p.recipe, voice: c.voice });
    if (c.mood <= 0) leave(state, c, 'walkout', events);
    return;
  }
  chef.stats.served++;
  state.totals.served++;
  if (p.quality === 'perfect') { chef.stats.perfect++; addRep(state, REP.perfect, 'perfect', events, c.seat); }
  else if (p.quality === 'ok') addRep(state, REP.ok, 'ok', events, c.seat);
  events.push({ e: EV.serve, seat: c.seat, cust: c.id, chef: p.chef, recipe: p.recipe, quality: p.quality, spin: !!p.spin, voice: c.voice });
  startEating(state, c, { recipe: p.recipe, quality: p.quality }, p.chef, events);
}

// ---------------------------------------------------------------- instant abilities
export function smackReachable(state, chefId, seatIdx) {
  const ch = state.chefs[chefId];
  const seat = state.seats[seatIdx];
  if (!ch || !seat) return false;
  if (seatIdx >= 6 && seatIdx <= 7) return ch.station === 0;
  if (seatIdx >= 8) return ch.station === 3;
  return Math.abs(seat.x - STATION_X[ch.station]) <= TROLLS.smack.reach;
}

export function doSmack(state, chefId, seatIdx, events) {
  const c = custAtSeat(state, seatIdx);
  const chef = state.chefs[chefId];
  chef.cd.smack = TROLLS.smack.cd;
  events.push({ e: EV.smack, chef: chefId, seat: seatIdx, cust: c.id, type: c.type, voice: c.voice });
  const ctx = beginTroll(state, chefId, 'smack', events);
  applyToCustomer(state, chefId, c, 'smack', ctx, events, c.type === 'napper' ? { kind: 'wow' } : {});
  endTroll(state, chefId, 'smack', ctx, events);
}

export function doSquirt(state, chefId, seatIdx, events) {
  const chef = state.chefs[chefId];
  chef.cd.squirt = TROLLS.squirt.cd;
  events.push({ e: EV.squirt, chef: chefId, seat: seatIdx });
  launch(state, {
    kind: 'sauce', mode: 'squirt', chef: chefId, ref: null, ing: 'sauce',
    from: { x: STATION_X[chef.station], y: GRILL_Y + 1.2, z: CHEF_Z - 0.6 }, to: { k: 'seat', i: seatIdx }, dur: PROJ_DUR.sauce,
  }, events);
}

export function volcanoValid(state, chefId, item) {
  return item && item.chef === chefId && item.ing === 'onion' && item.loc.k === 'slot' && isChopped(item) && item.status !== 'burnt';
}

export function doVolcano(state, chefId, item, events) {
  const chef = state.chefs[chefId];
  chef.cd.volcano = TROLLS.volcano.cd;
  const slot = findSlot(state, item.loc.id);
  // the onion becomes perfectly done
  item.step = 99; item.status = 'done'; item.doneT = 0; item.quality = 'perfect'; item.over = false; item.prog = 0;
  events.push({ e: EV.volcano, chef: chefId, item: item.id, x: slot.x, z: slot.z, flame: chef.cosmetics.flame });
  // adjacent slots cook 2 s faster
  for (const s of state.slots) {
    if (s.chef !== chefId || s.item == null || s.id === slot.id) continue;
    if (Math.abs(s.x - slot.x) + Math.abs(s.z - slot.z) > 1.3) continue;
    const it = findItem(state, s.item);
    if (!it) continue;
    if (it.status === 'cooking') it.prog += 2;
    else if (it.status === 'done') it.doneT += 2;
  }
  const ctx = beginTroll(state, chefId, 'volcano', events);
  const R = TROLLS.volcano;
  for (const c of state.customers.slice()) {
    if (!trollable(c)) continue;
    const s = state.seats[c.seat];
    const d = Math.hypot(s.x - slot.x, s.z - slot.z);
    if (d > R.radius) continue;
    applyToCustomer(state, chefId, c, 'volcano', ctx, events, { scale: d > R.fullRadius ? 0.5 : 1 });
  }
  endTroll(state, chefId, 'volcano', ctx, events);
}

export { rngNext };
