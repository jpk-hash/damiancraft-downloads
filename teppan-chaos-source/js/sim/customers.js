// Customer spawning, seat choice, mood/patience, eating/paying, leaving.
import {
  PERSONALITIES, PERSONALITY_KEYS, CUSTOMER_TIMES, CUSTOMER_NAMES, SHIRT_COLORS, SKIN_COLORS, SEAT_PAIRS,
  STATION_X, NAPPER_SLEEP_AT, REP,
} from '../config.js';
import { EV } from './events.js';
import { rngNext, randRange, pick, weighted } from './rng.js';
import { newId } from './state.js';
import { segmentAt, arrivalRatePerSec, availableRecipes } from './timeline.js';
import { payCustomer } from './scoring.js';

export function addRep(state, d, reason, events, seat = null) {
  if (!d) return;
  const before = state.rep;
  state.rep = Math.max(0, Math.min(REP.max, state.rep + d));
  events.push({ e: EV.repChange, d: state.rep - before, rep: state.rep, reason, seat });
}

function freeSeats(state) { return state.seats.filter((s) => s.cust == null); }

function seatWeight(state, seat) {
  let w = 1;
  for (const c of state.chefs) {
    const dx = Math.abs(seat.x - STATION_X[c.station]);
    w = Math.max(w, 1 + 2 * Math.max(0, 1 - dx / 8));
  }
  return w;
}

export function spawnTick(state, dt, events) {
  if (state.phase !== 'open') return;
  state.spawnAcc += arrivalRatePerSec(state) * dt;
  // Poisson-like: once the accumulator crosses a random threshold, spawn
  if (state.spawnAcc < 1) return;
  const free = freeSeats(state);
  if (!free.length) { state.spawnAcc = Math.min(state.spawnAcc, 1.5); return; }
  state.spawnAcc -= 0.6 + rngNext(state.rng) * 0.8;
  // 20% pairs
  if (rngNext(state.rng) < 0.2) {
    const pairs = SEAT_PAIRS.filter(([a, b]) => state.seats[a].cust == null && state.seats[b].cust == null);
    if (pairs.length) {
      const pr = weighted(state.rng, pairs.map((p) => [p, seatWeight(state, state.seats[p[0]])]));
      spawnCustomer(state, pr[0], events);
      spawnCustomer(state, pr[1], events);
      return;
    }
  }
  const seat = weighted(state.rng, free.map((s) => [s, seatWeight(state, s)]));
  spawnCustomer(state, seat.i, events);
}

export function spawnCustomer(state, seatIdx, events, forceType = null) {
  const type = forceType || weighted(state.rng, PERSONALITY_KEYS.map((k) => [k, PERSONALITIES[k].spawn]));
  const P = PERSONALITIES[type];
  const seg = segmentAt(state);
  const patienceMax = P.patience * (seg.patience || 1);
  const c = {
    id: newId(state), seat: seatIdx, type,
    name: CUSTOMER_NAMES[(state.nameIdx++ * 7 + state.seed) % CUSTOMER_NAMES.length],
    voice: { pitch: Math.round(randRange(state.rng, P.pitch[0], P.pitch[1])), speed: 0.85 + rngNext(state.rng) * 0.3 },
    shirt: pick(state.rng, SHIRT_COLORS), skin: pick(state.rng, SKIN_COLORS),
    state: 'walkIn', t: CUSTOMER_TIMES.walkIn, order: null,
    patience: patienceMax, patienceMax, mood: P.mood, moodStart: P.mood,
    show: {}, trolled: false, trollCount: 0, servedBy: null, dish: null, quality: null, waitT: 0,
    splat: 0, splatIng: null, react: null, leaveKind: null, impressed: false, spinBonus: 0,
  };
  state.customers.push(c);
  state.seats[seatIdx].cust = c.id;
  state.totals.arrived++;
  events.push({ e: EV.arrive, cust: c.id, seat: seatIdx, type, voice: c.voice });
  return c;
}

function chooseOrder(state, c) {
  const avail = availableRecipes(state);
  const ow = PERSONALITIES[c.type].orderW || {};
  return weighted(state.rng, avail.map((k) => [k, ow[k] || 1]));
}

export function react(state, c, kind, events) {
  c.react = { kind, t: 1.2 };
  events.push({ e: EV.react, seat: c.seat, cust: c.id, kind, voice: c.voice });
}

/** start leaving; kind: 'happy' | 'walkout' | 'stormOff' | 'closing' | 'refused' */
export function leave(state, c, kind, events) {
  if (c.state === 'leaving' || c.state === 'stormOff') return;
  c.leaveKind = kind;
  c.state = kind === 'stormOff' ? 'stormOff' : 'leaving';
  c.t = kind === 'stormOff' ? CUSTOMER_TIMES.stormOff : CUSTOMER_TIMES.leaving;
  delete state.botClaims[c.id];
  if (kind === 'walkout') {
    state.totals.walkouts++;
    events.push({ e: EV.walkout, cust: c.id, seat: c.seat, voice: c.voice });
    addRep(state, REP.walkout, 'walkout', events, c.seat);
  } else if (kind === 'stormOff') {
    state.totals.stormOffs++;
    events.push({ e: EV.stormOff, cust: c.id, seat: c.seat, voice: c.voice });
    addRep(state, REP.stormOff, 'stormOff', events, c.seat);
  } else {
    events.push({ e: EV.leave, cust: c.id, seat: c.seat, kind });
  }
  if (kind === 'closing') { state.totals.closedLeft++; return; }
  // critic / influencer leave effects
  const angry = kind === 'walkout' || kind === 'stormOff';
  if (c.type === 'critic') {
    if (c.trolled || angry) addRep(state, REP.criticBad, 'critic', events, c.seat);
    else if (c.quality === 'perfect' && kind === 'happy') addRep(state, REP.criticGood, 'critic', events, c.seat);
  } else if (c.type === 'influencer') {
    addRep(state, c.mood > 60 && !angry ? REP.influencerGood : REP.influencerBad, 'influencer', events, c.seat);
  }
}

export function setMood(state, c, mood) { c.mood = Math.max(0, Math.min(100, mood)); }

export function wake(state, c, events, restore) {
  if (c.state !== 'asleep') return false;
  c.state = 'waiting';
  c.patience = Math.max(c.patience, c.patienceMax * restore);
  events.push({ e: EV.wake, cust: c.id, seat: c.seat, voice: c.voice });
  return true;
}

export function startEating(state, c, dish, chef, events) {
  c.state = 'eating';
  c.t = CUSTOMER_TIMES.eating;
  c.dish = dish.recipe;
  c.quality = dish.quality;
  c.servedBy = chef;
  c.impressed = c.type === 'grump' && dish.quality === 'perfect' && c.waitT <= 20;
  delete state.botClaims[c.id];
  const P = PERSONALITIES[c.type];
  setMood(state, c, c.mood + (dish.quality === 'perfect' ? 35 : 25));
  events.push({ e: EV.eatStart, cust: c.id, seat: c.seat, chef, recipe: dish.recipe, quality: dish.quality, impressed: c.impressed });
  return P;
}

export function updateCustomers(state, dt, events) {
  for (let i = state.customers.length - 1; i >= 0; i--) {
    const c = state.customers[i];
    if (c.react) { c.react.t -= dt; if (c.react.t <= 0) c.react = null; }
    if (c.splat > 0) c.splat = Math.max(0, c.splat - dt);
    switch (c.state) {
      case 'walkIn':
        c.t -= dt;
        if (c.t <= 0) { c.state = 'think'; c.t = CUSTOMER_TIMES.think; }
        break;
      case 'think':
        c.t -= dt;
        if (c.t <= 0) {
          c.state = 'waiting';
          c.order = chooseOrder(state, c);
          c.waitT = 0;
          events.push({ e: EV.order, cust: c.id, seat: c.seat, recipe: c.order, voice: c.voice, type: c.type });
        }
        break;
      case 'waiting':
      case 'asleep': {
        const rate = c.moodStart / c.patienceMax;
        c.waitT += dt;
        if (c.state === 'waiting') {
          c.patience -= dt;
          c.mood -= rate * dt;
          if (c.type === 'napper' && c.patience < c.patienceMax * NAPPER_SLEEP_AT && c.patience > 0) {
            c.state = 'asleep';
            events.push({ e: EV.sleep, cust: c.id, seat: c.seat });
          }
        } else {
          c.mood -= rate * 2 * dt;
        }
        if (c.patience <= 0 || c.mood <= 0) { c.mood = Math.max(0, c.mood); leave(state, c, 'walkout', events); }
        break;
      }
      case 'eating':
        c.t -= dt;
        if (c.t <= 0) {
          payCustomer(state, c, events);
          leave(state, c, 'happy', events);
        }
        break;
      case 'leaving':
      case 'stormOff':
        c.t -= dt;
        if (c.t <= 0) {
          state.seats[c.seat].cust = null;
          state.customers.splice(i, 1);
        }
        break;
      default: break;
    }
  }
}

/** closing time: waiting customers leave neutrally, eating customers pay immediately */
export function closeRestaurant(state, events) {
  for (const c of state.customers.slice()) {
    if (c.state === 'eating') { payCustomer(state, c, events); leave(state, c, 'happy', events); }
    else if (c.state !== 'leaving' && c.state !== 'stormOff') leave(state, c, 'closing', events);
  }
}

