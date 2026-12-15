// Customer speech bubbles (order icon, components, patience ring, reactions), off-screen indicators, floating texts.
import * as THREE from 'three';
import { h, setStyle, toggleClass } from './dom.js';
import { dishIcon, ingIcon, reactIcon } from './icons.js';
import { RECIPES, GRILL_Y } from '../config.js';
import { CHEF_COLORS } from '../render/materials.js';
import { t, tList, fmtNum, money } from '../i18n.js';

const MOOD_COLORS = ['#ff3b3b', '#ff922b', '#ffd43b', '#94d82d', '#51cf66'];
const _v = new THREE.Vector3();
const _p = { x: 0, y: 0, z: 0 };
let phraseN = 0;
function phrase(kind, type) {
  const tp = tList('ph.' + type + '.' + kind);
  const list = tp && (phraseN % 2 === 0) ? tp : tList('ph.' + kind) || tList('ph.wow');
  return list[(phraseN++) % list.length];
}

export class Bubbles {
  constructor(parent, rig) {
    this.rig = rig;
    this.root = h('div', { class: 'bubbles' });
    parent.appendChild(this.root);
    this.map = new Map();
    this.floaters = [];
    this.floatIdx = 0;
    for (let i = 0; i < 18; i++) {
      const f = h('div', { class: 'floater' });
      this.root.appendChild(f);
      this.floaters.push({ el: f, t: 0, wx: 0, wy: 0, wz: 0, life: 0 });
    }
    this.onIndicator = null;
    // first-person drop reticle
    this.reticle = h('div', { class: 'reticle' });
    this.root.appendChild(this.reticle);
    this.retOn = false;
  }

  /** rendered bubble height (measured when its content changes, scaled for edge indicators) */
  bubbleH(b, k) {
    if (b.hKey !== b.mode + b.recipe) { b.hKey = b.mode + b.recipe; b.h = b.el.offsetHeight || 70; b.w = b.el.offsetWidth || 70; }
    return Math.max(40, b.h * k);
  }

  clear() {
    for (const b of this.map.values()) b.el.remove();
    this.map.clear();
    for (const f of this.floaters) { f.life = 0; f.el.style.opacity = '0'; }
    this.retOn = false; this.reticle.classList.remove('on');
  }

  float(text, x, y, z, cls = '') {
    const f = this.floaters[this.floatIdx++ % this.floaters.length];
    f.el.textContent = text;
    f.el.className = 'floater show ' + cls;
    f.wx = x; f.wy = y; f.wz = z; f.t = 0; f.life = 1.4;
  }

  consume(events, state, localChef, world) {
    for (const ev of events) {
      const b = ev.cust != null ? this.map.get(ev.cust) : null;
      const c = ev.cust != null ? state.customers.find((x) => x.id === ev.cust) : null;
      switch (ev.e) {
        case 'react':
          if (b && c) this.say(b, phrase(ev.kind, c.type), ev.kind);
          break;
        case 'wake': if (b) this.say(b, t('say.wake'), 'wow'); break;
        case 'serveWrong': if (b) this.say(b, c && c.type === 'fan' ? t('say.wrongFan') : t('say.wrong'), 'shock'); break;
        case 'serveBurnt': if (b) this.say(b, t('say.burnt'), 'angry'); break;
        case 'walkout': if (b) this.say(b, t('say.slow'), 'angry'); break;
        case 'stormOff': if (b) this.say(b, '!!@#', 'angry'); break;
        case 'catch': if (b) this.say(b, t('say.gulp'), 'love'); break;
        case 'eatStart': if (b) this.say(b, ev.impressed ? t('say.impressed') : ev.quality === 'perfect' ? t('say.perfect') : t('say.yum'), 'love'); break;
        case 'pay': {
          const s = state.seats[ev.seat];
          if (s) {
            const mine = ev.chef === localChef;
            this.float('+' + money(ev.sale + ev.tip), s.x, 2.9, s.z, mine ? 'money' : 'money other');
            if (ev.impressed) this.float(t('tipX3'), s.x, 3.4, s.z, 'gold');
          }
          break;
        }
        case 'perfect': {
          if (ev.chef !== localChef) break;
          const v = world && world.items.get(ev.item);
          if (v) {
            // several items finishing together: stack the texts instead of overlapping them
            const now = performance.now();
            this.perfN = now - (this.perfT || 0) < 600 ? (this.perfN || 0) + 1 : 0;
            this.perfT = now;
            this.float(t('perfectF'), v.mesh.position.x, GRILL_Y + 1.2 + this.perfN * 0.45, v.mesh.position.z, 'gold small');
          }
          break;
        }
        case 'repChange':
          if (ev.seat != null && Math.abs(ev.d) >= 0.1) {
            const s = state.seats[ev.seat];
            if (s) this.float(`${ev.d > 0 ? '+' : ''}${fmtNum(ev.d)}★`, s.x + 0.6, 3.3, s.z, ev.d > 0 ? 'rep up' : 'rep down');
          }
          break;
        case 'hit':
          if (ev.targetChef != null && ev.targetChef === localChef) {
            const ch = state.chefs[localChef];
            this.float(t('dazedF'), ch.x, 3.4, 3, 'bad');
          }
          break;
        default: break;
      }
    }
  }

  say(b, text, kind) {
    b.sayT = 1.3;
    b.say.textContent = text;
    b.say.className = 'say ' + kind;
    b.sayIcon.innerHTML = reactIcon(kind);
  }

  make(c) {
    const ring = h('div', { class: 'pring' });
    const icon = h('div', { class: 'dish' });
    const comps = h('div', { class: 'comps' });
    const claim = h('div', { class: 'claim' });
    const order = h('div', { class: 'order' }, ring, icon, comps, claim);
    const think = h('div', { class: 'think' }, h('i'), h('i'), h('i'));
    const zzz = h('div', { class: 'zzz' }, t('zzz'));
    const say = h('div', { class: 'say' });
    const sayIcon = h('div', { class: 'sayicon' });
    const el = h('div', { class: 'bubble t-' + c.type }, order, think, zzz, h('div', { class: 'sayrow' }, sayIcon, say));
    el.addEventListener('click', () => { if (el.classList.contains('edge') && this.onIndicator) this.onIndicator(c.seat); });
    this.root.appendChild(el);
    return { el, ring, icon, comps, claim, order, think, zzz, say, sayIcon, sayT: 0, x: -999, y: -999, recipe: null, mode: '', claimBy: null, ringV: -1 };
  }

  update(state, dt, ctx) {
    const W = this.rig.W, H = this.rig.H;
    const seen = new Set();
    const portrait = this.rig.portrait;
    const fp = this.rig.fp;
    const top = this.rig.insetTop, bottom = this.rig.insetBottom;
    const WR = W - (this.rig.insetRight || 0); // right edge left of a landscape ability column
    // first person: screen rect of the neon sign over the entrance (bubbles step aside so it stays readable)
    let sign = null;
    if (fp) {
      const a = this.rig.project(_v.set(-2.45, 3.85, -8.86), { x: 0, y: 0, z: 0 }), bR = this.rig.project(_v.set(2.45, 5.05, -8.86), { x: 0, y: 0, z: 0 });
      if (a.z < 1 && bR.z < 1) sign = { l: Math.min(a.x, bR.x), r: Math.max(a.x, bR.x), t: Math.min(a.y, bR.y), b: Math.max(a.y, bR.y) };
    }
    for (const c of state.customers) {
      seen.add(c.id);
      let b = this.map.get(c.id);
      if (!b) { b = this.make(c); this.map.set(c.id, b); }
      // what to show
      let mode = 'none';
      if (c.state === 'think') mode = 'think';
      else if (c.state === 'waiting') mode = 'order';
      else if (c.state === 'asleep') mode = 'sleep';
      if (b.sayT > 0) b.sayT -= dt;
      const saying = b.sayT > 0;
      const visible = mode !== 'none' || saying;
      toggleClass(b.el, 'hidden', !visible);
      if (!visible) continue;
      if (mode !== b.mode) {
        b.mode = mode;
        toggleClass(b.el, 'm-think', mode === 'think');
        toggleClass(b.el, 'm-order', mode === 'order' || mode === 'sleep');
        toggleClass(b.el, 'm-sleep', mode === 'sleep');
      }
      toggleClass(b.el, 'saying', saying);
      if (c.order && c.order !== b.recipe) {
        b.recipe = c.order;
        b.icon.innerHTML = dishIcon(c.order);
        b.comps.innerHTML = RECIPES[c.order].items.map((k) => ingIcon(k)).join('');
      }
      if (mode === 'order' || mode === 'sleep') {
        const frac = Math.max(0, Math.min(1, c.patience / c.patienceMax));
        const v = Math.round(frac * 100);
        if (v !== b.ringV) {
          b.ringV = v;
          const mood = Math.max(0, Math.min(4, Math.floor(c.mood / 20)));
          b.ring.style.background = `conic-gradient(${MOOD_COLORS[Math.min(mood, frac < 0.25 ? 0 : 4)]} ${v}%, rgba(0,0,0,0.25) 0)`;
          toggleClass(b.el, 'urgent', frac < 0.25);
        }
        const cl = state.botClaims[c.id];
        if (cl !== b.claimBy) {
          b.claimBy = cl;
          b.claim.style.display = cl == null ? 'none' : 'block';
          if (cl != null) b.claim.style.background = '#' + CHEF_COLORS[cl % 4].toString(16).padStart(6, '0');
        }
      }
      toggleClass(b.el, 'target', !!(ctx && ctx.targetSeats && ctx.targetSeats.has(c.seat)));
      toggleClass(b.el, 'hover', !!(ctx && ctx.hoverSeat === c.seat));
      // position: above the head
      const seat = state.seats[c.seat];
      const sc = c.type === 'kid' ? 0.9 : 1.2;
      _v.set(seat.x, 1.9 * sc + 1.05, seat.z);
      this.rig.project(_v, _p);
      let x = _p.x, y = _p.y;
      let edge = false;
      const m = 34;
      if (fp) {
        // first person: customers behind / beside the view get an edge indicator (tap = turn toward them)
        const cs = this.rig.toCamera(_v);
        const behind = cs.z > -0.2;
        if (behind) { edge = cs.x < 0 ? -1 : 1; x = edge < 0 ? m : WR - m; y = top + 90; }
        else if (x < m || x > WR - m) { edge = x < m ? -1 : 1; x = Math.max(m, Math.min(WR - m, x)); }
        // the whole bubble (anchored at its bottom) stays below the top HUD
        const bh = this.bubbleH(b, edge ? 0.7 : 1);
        if (edge) y = Math.max(top + bh + 6, Math.min(H - bottom - 20, y));
        else {
          y = Math.max(top + bh + 6, y);
          if (sign) {
            const w = b.w || 70;
            if (x + w / 2 > sign.l && x - w / 2 < sign.r && y > sign.t && y - bh < sign.b) {
              const dl = x + w / 2 - sign.l + 4, dr = sign.r - (x - w / 2) + 4, mx = (sign.l + sign.r) / 2;
              // step to the near side of the sign, at most ~1.4 bubble widths (it stays beside its customer)
              const sh = x < mx ? -dl : dr;
              if (Math.abs(sh) <= w * 1.4) x += sh;
              else y = Math.max(y, sign.b + bh + 4); // centred customer: the bubble hangs just under the sign
            }
          }
        }
      } else {
        if (portrait && (x < m || x > W - m)) { edge = x < m ? -1 : 1; x = Math.max(m, Math.min(W - m, x)); }
        y = Math.max(top + this.bubbleH(b, 1) + 6, y); // never under the top bar
      }
      toggleClass(b.el, 'edge', !!edge);
      toggleClass(b.el, 'edgeL', edge === -1);
      if (Math.abs(x - b.x) > 0.5 || Math.abs(y - b.y) > 0.5) {
        b.x = x; b.y = y;
        b.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }
    for (const [id, b] of this.map) if (!seen.has(id)) { b.el.remove(); this.map.delete(id); }
    // drop reticle (first person, while carrying)
    const r = ctx && ctx.reticle;
    if (r) {
      _v.set(r.x, r.y, r.z);
      this.rig.project(_v, _p);
      if (!this.retOn) { this.retOn = true; this.reticle.classList.add('on'); }
      this.reticle.style.transform = `translate3d(${_p.x.toFixed(1)}px, ${_p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      const col = '#' + r.color.toString(16).padStart(6, '0');
      if (this.retCol !== col) { this.retCol = col; this.reticle.style.setProperty('--rc', col); }
      this.reticle.classList.toggle('big', r.kind === 'cust' || r.kind === 'chef');
    } else if (this.retOn) { this.retOn = false; this.reticle.classList.remove('on'); }
    // floaters
    for (const f of this.floaters) {
      if (f.life <= 0) continue;
      f.t += dt;
      if (f.t >= f.life) { f.life = 0; f.el.className = 'floater'; f.el.style.opacity = '0'; continue; }
      _v.set(f.wx, f.wy + f.t * 0.9, f.wz);
      this.rig.project(_v, _p);
      f.el.style.transform = `translate3d(${_p.x.toFixed(1)}px, ${_p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      setStyle(f.el, 'opacity', String(Math.min(1, (f.life - f.t) * 2.5)));
    }
  }
}
