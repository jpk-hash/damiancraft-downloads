// Bot chefs: read the sim state, emit the same actions a human would.
// Deterministic: own mulberry32 stream, timing driven by sim ticks only.
import { BOT_LEVELS, RECIPES, STEP, STATION_X } from '../config.js';
import { makeRng, rngNext, randRange, pick } from '../sim/rng.js';
import { isWaiting } from '../sim/state.js';
import { choosePlate, plateQuality, totalCook } from '../sim/cooking.js';
import { autoServeTarget, validateAction, singleChoppedOnion } from '../sim/sim.js';
import { smackReachable } from '../sim/trolls.js';

const LIKABLE = { fan: 1, kid: 1, influencer: 1 };
const trollable = (c) => c && (c.state === 'think' || c.state === 'waiting' || c.state === 'asleep' || c.state === 'eating');

/**
 * Soft claims for human chefs (bots never write them, they only avoid them): a waiting order counts as taken
 * when a human near that seat already has ingredients of it on the grill or a plate.
 */
export function humanSoftClaims(state) {
  const out = new Set();
  for (const ch of state.chefs) {
    if (ch.isBot) continue;
    const have = state.items.filter((it) => it.chef === ch.id && it.status !== 'burnt' && it.loc.k !== 'fly').map((it) => it.ing);
    if (!have.length) continue;
    const sx = STATION_X[ch.station];
    const near = state.customers.filter((c) => isWaiting(c) && state.botClaims[c.id] == null && !out.has(c.id))
      .sort((a, b) => Math.abs(state.seats[a.seat].x - sx) - Math.abs(state.seats[b.seat].x - sx) || a.id - b.id);
    for (const c of near) {
      const items = RECIPES[c.order].items;
      let hit = false;
      for (const ing of items) { const i = have.indexOf(ing); if (i >= 0) { have.splice(i, 1); hit = true; } }
      if (hit) out.add(c.id);
      if (!have.length) break;
    }
  }
  return out;
}

export class BotBrain {
  constructor(chefId, level, seed) {
    this.chef = chefId;
    this.levelKey = BOT_LEVELS[level] ? level : 'pro';
    this.level = BOT_LEVELS[this.levelKey];
    this.rng = makeRng(((seed >>> 0) ^ Math.imul(chefId + 1, 0x9e3779b1)) >>> 0);
    this.busyUntil = 0;
    this.plateMem = {};
  }

  think(state) {
    const now = state.tick * STEP;
    if (now < this.busyUntil) return [];
    const chef = state.chefs[this.chef];
    if (!chef || chef.dazed > 0 || state.phase === 'closed' || state.phase === 'ended') return [];
    const a = this.decide(state, chef, now);
    if (!a) return [];
    a.chef = this.chef;
    if (!validateAction(state, a).ok) return [];
    this.busyUntil = now + randRange(this.rng, this.level.react[0], this.level.react[1]);
    return [a];
  }

  decide(state, chef, now) {
    const me = this.chef;
    const L = this.level;
    // forgetful moment
    if (rngNext(this.rng) < L.mistake) { this.busyUntil = now + L.react[1]; return null; }
    const mine = state.items.filter((it) => it.chef === me && it.loc.k !== 'fly');
    const onGrill = mine.filter((it) => it.loc.k === 'slot');
    const plates = state.plates.filter((p) => p.chef === me);
    const trollRoll = rngNext(this.rng);
    const chance = L.troll * (state.chaos.value > 70 && state.chaos.fever <= 0 ? 3 : 1);

    // 0. Pros and everybody else: wake sleeping nappers in reach (the useful troll)
    if (chef.cd.smack <= 0 && this.levelKey !== 'rookie') {
      const nap = state.customers.find((c) => c.state === 'asleep' && smackReachable(state, me, c.seat));
      if (nap) return { t: 'ability', ab: 'smack', target: nap.seat };
    }
    // 1. urgent steps: flips/stirs
    const needs = onGrill.find((it) => it.status === 'needsAction');
    if (needs) return { t: 'tap', item: needs.id };
    // clown: volcano whenever possible
    if (this.levelKey === 'clown' && chef.cd.volcano <= 0) {
      const onion = singleChoppedOnion(state, me) || onGrill.find((it) => it.ing === 'onion' && it.status !== 'burnt' && it.step > 0);
      if (onion && state.customers.some(trollable)) return { t: 'ability', ab: 'volcano', target: onion.id };
    }
    // 2. burnt items: toss (charcoal surprise) or trash
    const burnt = onGrill.find((it) => it.status === 'burnt');
    if (burnt) {
      if (this.levelKey === 'clown') {
        const tgt = this.pickTarget(state, (c) => LIKABLE[c.type]);
        if (tgt) return { t: 'toss', item: burnt.id, to: { k: 'seat', i: tgt.seat } };
      }
      return { t: 'move', item: burnt.id, to: { k: 'trash' } };
    }
    // 3. ready plates -> serve; burnt dishes -> clear
    for (const p of plates) {
      if (!p.items.length) continue;
      if (plateQuality(state, p) === 'burnt' || p.mess) return { t: 'clearPlate', plate: p.id };
      if (p.recipe && autoServeTarget(state, p)) {
        if (this.levelKey === 'clown' && chef.cd.spin <= 0 && !chef.spinArmed && rngNext(this.rng) < 0.3) return { t: 'spinToggle' };
        return { t: 'tapPlate', plate: p.id };
      }
    }
    // 4. done items -> plate (clown: maybe a mouth-catch toss with a spare shrimp)
    const done = onGrill.filter((it) => it.status === 'done');
    for (const it of done) {
      if (this.levelKey === 'clown' && it.ing === 'shrimp' && trollRoll < chance * 4) {
        const tgt = this.pickTarget(state, (c) => c.type === 'fan' || c.type === 'influencer');
        if (tgt) return { t: 'toss', item: it.id, to: { k: 'seat', i: tgt.seat } };
      }
      if (choosePlate(state, me, it)) {
        if (this.levelKey === 'rookie' && rngNext(this.rng) < L.mistake) continue; // dawdles
        return { t: 'tap', item: it.id };
      }
    }
    // 5. pending chops / cracks
    const raw = onGrill.find((it) => it.status === 'raw');
    if (raw) return { t: 'tap', item: raw.id };
    // 6. troll opportunity
    if (trollRoll < chance) {
      const a = this.troll(state, chef);
      if (a) return a;
    }
    // 7. stuck plates
    for (const p of plates) {
      const sig = p.items.join(',');
      const mem = this.plateMem[p.id];
      if (!mem || mem.sig !== sig) this.plateMem[p.id] = { sig, since: now };
      else if (p.items.length && now - mem.since > 10) return { t: 'clearPlate', plate: p.id };
    }
    // 8. orders: spawn what is missing for my claims, or claim another order
    const claims = state.customers.filter((c) => isWaiting(c) && state.botClaims[c.id] === me);
    const need = [];
    for (const c of claims) need.push(...RECIPES[c.order].items);
    const have = mine.filter((it) => it.status !== 'burnt').map((it) => it.ing);
    for (const h of have) { const i = need.indexOf(h); if (i >= 0) need.splice(i, 1); }
    const free = state.slots.filter((s) => s.chef === me && s.item == null).length;
    if (need.length && free > 0) {
      need.sort((a, b) => totalCook(b) - totalCook(a));
      return { t: 'spawn', ing: need[0] };
    }
    const freePlates = plates.filter((p) => !p.items.length).length;
    if (claims.length < L.maxClaims && free >= 2 && freePlates > 0 && !need.length) {
      let best = null;
      const humanBusy = humanSoftClaims(state);
      for (const c of state.customers) {
        if (!isWaiting(c) || state.botClaims[c.id] != null || humanBusy.has(c.id)) continue;
        const score = c.patience - Math.abs(state.seats[c.seat].x - STATION_X[chef.station]) * 0.6;
        if (!best || score < best.score) best = { c, score };
      }
      if (best) return { t: 'claim', cust: best.c.id };
    }
    return null;
  }

  pickTarget(state, pred) {
    const list = state.customers.filter((c) => trollable(c) && pred(c));
    return list.length ? pick(this.rng, list) : null;
  }

  troll(state, chef) {
    const me = this.chef;
    const lk = this.levelKey;
    const pred = lk === 'pro' ? (c) => LIKABLE[c.type] : lk === 'clown' ? (c) => LIKABLE[c.type] || rngNext(this.rng) < 0.35 : () => true;
    // prank a human chef (clowns, rarely)
    if (this.level.prank > 0 && rngNext(this.rng) < this.level.prank * 10) {
      const human = state.chefs.find((c) => !c.isBot && c.id !== me);
      const spare = state.items.find((it) => it.chef === me && it.loc.k === 'slot' && it.status === 'raw');
      if (human && spare) return { t: 'toss', item: spare.id, to: { k: 'chef', i: human.id } };
    }
    const opts = [];
    if (chef.cd.squirt <= 0) opts.push('squirt');
    if (chef.cd.smack <= 0) opts.push('smack');
    if (!opts.length) return null;
    const ab = pick(this.rng, opts);
    const tgt = this.pickTarget(state, (c) => pred(c) && (ab !== 'smack' || smackReachable(state, me, c.seat)));
    if (!tgt) return null;
    return { t: 'ability', ab, target: tgt.seat };
  }
}

