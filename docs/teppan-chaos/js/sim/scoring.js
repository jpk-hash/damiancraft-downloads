// Paying, tip/show split, awards, day summary and coin calculation.
import { RECIPES, PERSONALITIES, QUALITY_MULT, FEVER, AWARDS, AWARD_COINS, TROLL_KEYS } from '../config.js';
import { EV } from './events.js';

export function payCustomer(state, c, events) {
  if (!c.dish || c.paid) return;
  c.paid = true;
  const P = PERSONALITIES[c.type];
  const price = RECIPES[c.dish].price;
  const sale = Math.round(price * QUALITY_MULT[c.quality || 'ok']);
  const fever = state.chaos.fever > 0 ? FEVER.tipMult : 1;
  let baseTip = price * (c.mood / 100) * 0.5 * P.tipMult;
  if (c.impressed) baseTip *= 3;
  baseTip = Math.round(baseTip * fever);
  let showTotal = 0;
  for (const k in c.show) showTotal += c.show[k];
  const showTip = showTotal * 0.4 * P.showMult * fever;
  const chef = state.chefs[c.servedBy];
  if (chef) { chef.stats.sales += sale; chef.stats.tips += baseTip; }
  let showPaid = 0;
  if (showTotal > 0 && showTip > 0) {
    for (const k in c.show) {
      const ch = state.chefs[Number(k)];
      const part = Math.round(showTip * (c.show[k] / showTotal));
      if (ch && part > 0) { ch.stats.show += part; showPaid += part; }
    }
  }
  events.push({ e: EV.pay, cust: c.id, seat: c.seat, chef: c.servedBy, sale, tip: baseTip + showPaid, baseTip, show: showPaid, impressed: c.impressed });
}

export const chefTake = (ch) => ch.stats.sales + ch.stats.tips + ch.stats.show;

export function summary(state) {
  const chefs = state.chefs.map((ch) => {
    const s = ch.stats;
    let trolls = 0;
    for (const k of TROLL_KEYS) trolls += s.trolls[k];
    return {
      id: ch.id, name: ch.name, isBot: ch.isBot, botLevel: ch.botLevel, station: ch.station, cosmetics: { ...ch.cosmetics },
      served: s.served, perfect: s.perfect, burnt: s.burnt, wrong: s.wrong, trolls, trollBreakdown: { ...s.trolls },
      trollPts: Math.round(s.trollPts), bestCombo: s.bestCombo, catches: s.catches, walkoutsCaused: s.walkoutsCaused,
      kidsBooped: s.kidsBooped, nappersWoken: s.nappersWoken,
      sales: s.sales, tips: s.tips, show: s.show, take: chefTake(ch),
      perfectPct: s.served ? Math.round((100 * s.perfect) / s.served) : 0,
      awards: [],
    };
  });
  const award = (key, val, minVal = 1) => {
    let best = -Infinity;
    for (const c of chefs) best = Math.max(best, val(c));
    if (best < minVal) return;
    for (const c of chefs) if (val(c) === best) c.awards.push(key);
  };
  award('ironSpatula', (c) => c.served);
  award('chaosLord', (c) => c.trollPts);
  award('tipMagnet', (c) => c.tips + c.show);
  award('perfectionist', (c) => (c.served >= 3 ? c.perfectPct : 0));
  const t = state.totals;
  const teamAwards = [];
  if (t.walkouts + t.stormOffs === 0 && t.served > 0 && !state.shutDown) {
    teamAwards.push('zeroWalkouts');
    for (const c of chefs) c.awards.push('zeroWalkouts');
  }
  return {
    v: 1, seed: state.seed, dayLength: state.dayLength, time: Math.round(state.time * 100) / 100,
    shutDown: state.shutDown, rep: Math.round(state.rep * 100) / 100,
    totals: { ...t }, fevers: state.chaos.fevers, bestCombo: state.chaos.bestCombo,
    chefs, teamAwards,
  };
}

export function coinsFor(sum, chefId) {
  const c = sum.chefs.find((x) => x.id === chefId);
  if (!c) return 0;
  let coins = Math.floor(Math.max(0, c.take) / 4) + 10 * Math.floor(sum.rep) + AWARD_COINS * c.awards.length;
  if (sum.shutDown) coins = Math.floor(coins * 0.5);
  return Math.max(0, coins);
}

export { AWARDS };
