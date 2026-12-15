// LocalProfileStore: guest profile in localStorage ('teppanChaos.profile.v1'), with an in-memory fallback.
import { migrate, defaultProfile } from './profileStore.js';
import { SHOP, TROLL_KEYS } from '../config.js';
import { coinsFor } from '../sim/scoring.js';

export const STORAGE_KEY = 'teppanChaos.profile.v1';

export class LocalProfileStore {
  constructor() {
    this.persistent = true;
    this.profile = null;
    try {
      const k = '__tc_test';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
    } catch (_) { this.persistent = false; }
  }
  async load() {
    let p = null;
    if (this.persistent) {
      try { p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (_) { p = null; }
    }
    this.profile = migrate(p);
    await this.save(this.profile);
    return this.profile;
  }
  async save(p = this.profile) {
    this.profile = p;
    if (!this.persistent) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch (_) { this.persistent = false; }
  }
  async reset() {
    if (this.persistent) { try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* ignore */ } }
    this.profile = defaultProfile();
    await this.save(this.profile);
    return this.profile;
  }
  async awardDay(summary, chefId) {
    const p = this.profile;
    const coins = coinsFor(summary, chefId);
    const me = summary.chefs.find((c) => c.id === chefId);
    const s = p.stats;
    p.coins += coins;
    s.coinsEarned += coins;
    s.days++;
    if (summary.shutDown) s.shutdowns++;
    if (me) {
      s.totalEarnings += me.take;
      s.bestDay = Math.max(s.bestDay, me.take);
      s.dishes += me.served; s.perfect += me.perfect; s.burnt += me.burnt;
      for (const k of TROLL_KEYS) s.trolls[k] += me.trollBreakdown[k] || 0;
      s.walkouts += me.walkoutsCaused;
      s.bestCombo = Math.max(s.bestCombo, me.bestCombo);
      s.kidsBooped += me.kidsBooped; s.nappersWoken += me.nappersWoken;
      for (const a of me.awards) s.awards[a] = (s.awards[a] || 0) + 1;
    }
    s.fevers += summary.fevers;
    await this.save();
    return { coins, profile: p };
  }
  async buy(itemId) {
    const p = this.profile;
    const item = SHOP.find((x) => x.id === itemId);
    if (!item) return { ok: false, err: 'unknown', profile: p };
    if (p.owned.includes(itemId)) return { ok: false, err: 'owned', profile: p };
    if (p.coins < item.price) return { ok: false, err: 'coins', profile: p };
    p.coins -= item.price;
    p.owned.push(itemId);
    await this.save();
    return { ok: true, profile: p };
  }
  async equip(slot, itemId) {
    const p = this.profile;
    const item = SHOP.find((x) => x.id === itemId);
    if (!item || item.slot !== slot || !p.owned.includes(itemId)) return { ok: false, profile: p };
    p.equipped[slot] = itemId;
    await this.save();
    return { ok: true, profile: p };
  }
}
