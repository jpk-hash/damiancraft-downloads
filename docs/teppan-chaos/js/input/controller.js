// Gestures and commands -> sim actions for the local chef. Never mutates state directly.
import * as THREE from 'three';
import { GRILL_Y, ING_KEYS, STATION_X } from '../config.js';
import { Picker, trollable } from './picking.js';
import { smackReachable, volcanoValid } from '../sim/trolls.js';
import { singleChoppedOnion, autoServeTarget } from '../sim/sim.js';
import { t } from '../i18n.js';

const isWaiting = (c) => c && (c.state === 'waiting' || c.state === 'asleep');

export class Controller {
  constructor(o) {
    this.net = o.net; this.rig = o.rig; this.world = o.world; this.hud = o.hud;
    this.local = o.local;
    this.picker = new Picker(this.rig, this.world);
    this.cb = o.callbacks; // {pause, mute, feedback(kind)}
    this.armed = null;
    this.drag = null;
    this.hoverT = null;
    this.ctxObj = { drag: null, highlights: [], armed: null, targetSeats: new Set(), hoverSeat: -1, hasOnion: false, aim: null, reticle: null, inDay: true };
    this.aimObj = { to: new THREE.Vector3(), color: 0xffffff, h: 1.6 };
    this.enabled = true;
  }

  get state() { return this.net.state; }
  send(a) { this.net.sendAction(a); }

  // ---------------------------------------------------------------- HUD buttons
  spawn(ing) { if (!this.enabled) return; this.hud.lastPressed = this.hud.ingBtns[ing]; this.send({ t: 'spawn', ing }); }

  ability(k) {
    if (!this.enabled) return;
    const st = this.state, ch = st.chefs[this.local];
    this.hud.lastPressed = this.hud.abBtns[k];
    if (k === 'spin') { this.armed = null; this.send({ t: 'spinToggle' }); return; }
    if (this.armed === k) { this.armed = null; return; }
    if (ch.cd[k] > 0) { this.hud.flashButton(this.hud.abBtns[k]); this.cb.feedback('denied'); return; }
    if (k === 'volcano') {
      const one = singleChoppedOnion(st, this.local);
      if (one) { this.send({ t: 'ability', ab: 'volcano', target: one.id }); this.armed = null; return; }
      if (!st.items.some((it) => volcanoValid(st, this.local, it))) { this.hud.toast(t('deny.noOnion'), 'deny'); this.hud.flashButton(this.hud.abBtns[k]); this.cb.feedback('denied'); return; }
    }
    this.armed = k;
  }

  /** HUD arrows / A-D keys: pan (portrait overview) or turn the head (first person) */
  pan(dir) { if (this.rig.fp) this.rig.look(-dir * 0.38, 0); else this.rig.pan(dir * 3.5); }
  recenter() { if (this.rig.fp) this.rig.recenter(); }
  get fp() { return this.rig.fp; }

  /** pointer-look (right-drag on desktop: the view turns toward the mouse) */
  look(dx, dy) {
    if (!this.rig.fp) return;
    const k = this.rig.radPerPixel();
    this.rig.look(-dx * k, -dy * k);
  }

  cancel() { this.armed = null; this.drag = null; }

  /** long-press released in place: cancel the lift and tap the thing that was lifted (picked at its grill spot) */
  slowTap(x, y) {
    const d = this.drag;
    this.drag = null;
    if (d && (d.kind === 'item' || d.kind === 'plate')) return this.tap(x, y, d);
    this.tap(x, y);
  }

  // ---------------------------------------------------------------- gestures
  tap(x, y, forced = null) {
    if (!this.enabled) return;
    const st = this.state, L = this.local, P = this.picker, R = P.radius();
    if (forced) {
      const it = forced.kind === 'item' && st.items.find((i) => i.id === forced.id && i.chef === L && i.loc.k !== 'fly');
      const pl = forced.kind === 'plate' && st.plates.find((p) => p.id === forced.id);
      if (it) return this.tapItem(it);
      if (pl) return this.tapPlate(pl);
    }
    if (this.armed) {
      const k = this.armed;
      if (k === 'volcano') {
        const it = P.nearest(P.items(st, L).filter((c) => volcanoValid(st, L, c.item)), x, y, R * 1.3);
        if (it) { this.send({ t: 'ability', ab: 'volcano', target: it.id }); this.armed = null; }
        else this.cb.feedback('miss'); // stays armed: tap the onion, or the button / Esc to cancel
        return;
      }
      const c = P.nearest(P.customers(st), x, y, R * 1.5);
      if (c) { this.send({ t: 'ability', ab: k, target: c.seat }); this.armed = null; }
      else this.cb.feedback('miss');
      return;
    }
    const it = P.nearest(P.items(st, L, { badges: true }), x, y, R);
    if (it) return this.tapItem(it.item);
    const pl = P.nearest(P.plates(st, L), x, y, R * 1.1);
    if (pl) return this.tapPlate(pl.plate);
    const c = P.nearest(P.customers(st, isWaiting), x, y, R * 1.3);
    if (c) {
      const plate = st.plates.find((p) => p.chef === L && p.recipe && p.recipe === c.cust.order);
      if (plate) this.send({ t: 'serve', plate: plate.id, seat: c.seat });
      else this.cb.feedback('order', c.cust);
      return;
    }
    // portrait: tap near the edge pans
    if (this.rig.portrait && !this.rig.fp) {
      if (x < this.rig.W * 0.12) this.pan(-1);
      else if (x > this.rig.W * 0.88) this.pan(1);
    }
  }

  tapItem(item) {
    if (item.status === 'cooking') { this.cb.feedback('busy'); const v = this.world.items.get(item.id); if (v) v.chopT = 0.1; return; }
    this.send({ t: 'tap', item: item.id });
  }

  tapPlate(plate) {
    const st = this.state;
    if (!plate.items.length) return;
    if (autoServeTarget(st, plate)) { this.binAsk = null; this.send({ t: 'tapPlate', plate: plate.id }); return; }
    // nobody wants this plate: a second tap bins it (un-jams the plates on touch without dragging to the bin)
    const now = performance.now();
    if (this.binAsk && this.binAsk.id === plate.id && now - this.binAsk.t < 2500) { this.binAsk = null; this.send({ t: 'clearPlate', plate: plate.id }); return; }
    this.binAsk = { id: plate.id, t: now };
    this.hud.toast(t(plate.recipe ? 'plateNoTaker' : 'plateNotDish'), 'deny');
    this.cb.feedback('soft');
  }

  dragStart(x, y, long) {
    if (!this.enabled) return false;
    const st = this.state, L = this.local, P = this.picker, R = P.radius();
    this.armed = null;
    const it = P.nearest(P.items(st, L), x, y, R);
    const pl = P.nearest(P.plates(st, L), x, y, R * 1.1);
    if (it) this.drag = { kind: 'item', id: it.id, ref: it.item, world: new THREE.Vector3(it.x, GRILL_Y + 0.6, it.z), target: null, x, y };
    else if (pl) this.drag = { kind: 'plate', id: pl.id, ref: pl.plate, world: new THREE.Vector3(pl.x, GRILL_Y + 0.6, pl.z), target: null, x, y };
    else if (this.rig.fp && !long) { this.drag = { kind: 'look', lastX: x, lastY: y, x, y }; return true; }
    else if (this.rig.portrait && !long) { this.drag = { kind: 'pan', lastX: x, upp: this.rig.unitsPerPixel(), x, y }; return true; }
    else return false;
    this.cb.feedback('lift');
    this.dragMove(x, y);
    return true;
  }

  dragMove(x, y) {
    const d = this.drag;
    if (!d) return;
    d.x = x; d.y = y;
    if (d.kind === 'pan') {
      this.rig.pan(-(x - d.lastX) * d.upp);
      d.lastX = x;
      return;
    }
    if (d.kind === 'look') {
      // grab the world: it follows the finger
      const k = this.rig.radPerPixel();
      this.rig.look((x - d.lastX) * k, (y - d.lastY) * k);
      d.lastX = x; d.lastY = y;
      return;
    }
    this.carryPos(x, y, d.world);
    d.target = this.dropTarget(x, y, d);
  }

  /** where a carried thing floats: over the grill under the pointer; in first person never farther than arm's reach */
  carryPos(x, y, out) {
    const rig = this.rig;
    const hit = rig.rayPlane(x, y, GRILL_Y);
    if (!rig.fp) { if (hit) out.set(hit.x, GRILL_Y + 0.6, hit.z); return; }
    const cam = rig.camera.position;
    if (hit && hit.z > -1.8 && hit.distanceTo(cam) < 6) { out.set(hit.x, GRILL_Y + 0.35, hit.z); return; }
    // aiming far away: the food hovers just under the pointer at arm's length (the arc + reticle show the throw)
    out.copy(rig.ray(x, y).direction).multiplyScalar(3.4).add(cam);
    out.y -= 0.45;
  }

  dropTarget(x, y, d) {
    const st = this.state, L = this.local, P = this.picker, R = P.radius();
    // a chef in range wins over the customers behind them (neighbour pranks)
    const chef = d.kind === 'item' ? P.nearest(P.chefs(st, L), x, y, R * 1.5) : null;
    if (chef) return chef;
    const cust = P.nearest(P.customers(st), x, y, R * 1.4);
    if (cust) return cust;
    if (d.kind === 'item') {
      const plate = P.nearest(P.plates(st, L, false), x, y, R * 1.1);
      if (plate && (d.ref.status === 'done' || d.ref.status === 'burnt') && !(d.ref.loc.k === 'plate' && d.ref.loc.id === plate.id)) return plate;
    }
    const tr = P.nearest(P.trash(st, L), x, y, R * 1.1);
    if (tr) return tr;
    if (d.kind === 'item') {
      const s = P.slot(st, L, x, y);
      if (s && (s.slot.item == null || s.slot.item === d.id)) return s;
    }
    return null;
  }

  dragEnd(x, y) {
    const d = this.drag;
    this.drag = null;
    if (!d || d.kind === 'pan' || d.kind === 'look') return;
    const t = this.dropTarget(x, y, d);
    const st = this.state;
    if (!t) { this.cb.feedback('drop'); return; }
    if (d.kind === 'item') {
      if (t.kind === 'cust') this.send({ t: 'toss', item: d.id, to: { k: 'seat', i: t.seat } });
      else if (t.kind === 'chef') this.send({ t: 'toss', item: d.id, to: { k: 'chef', i: t.id } });
      else if (t.kind === 'plate') this.send({ t: 'move', item: d.id, to: { k: 'plate', id: t.id } });
      else if (t.kind === 'trash') this.send({ t: 'move', item: d.id, to: { k: 'trash' } });
      else if (t.kind === 'slot' && t.id !== (d.ref.loc.k === 'slot' ? d.ref.loc.id : -1)) this.send({ t: 'move', item: d.id, to: { k: 'slot', id: t.id } });
    } else if (d.kind === 'plate') {
      if (t.kind === 'cust') {
        const c = st.customers.find((x) => x.id === t.id);
        if (isWaiting(c)) this.send({ t: 'serve', plate: d.id, seat: t.seat });
        else this.send({ t: 'toss', item: d.id, to: { k: 'seat', i: t.seat } });
      } else if (t.kind === 'trash') this.send({ t: 'clearPlate', plate: d.id });
    }
  }

  hover(x, y) {
    if (x < 0 || !this.enabled) { this.hoverT = null; return; }
    if (this.drag) return;
    const st = this.state, L = this.local, P = this.picker, R = P.radius();
    if (this.armed) {
      this.hoverT = this.armed === 'volcano'
        ? P.nearest(P.items(st, L).filter((c) => volcanoValid(st, L, c.item)), x, y, R * 1.3)
        : P.nearest(P.customers(st), x, y, R * 1.5);
    } else {
      this.hoverT = P.nearest(P.items(st, L), x, y, R) || P.nearest(P.plates(st, L), x, y, R * 1.1) || P.nearest(P.customers(st, isWaiting), x, y, R * 1.3);
    }
    document.body.style.cursor = this.hoverT ? 'pointer' : '';
  }

  key(e) {
    const k = e.key;
    if (k === 'Escape') { if (this.armed || this.drag) { this.cancel(); return true; } this.cb.pause(); return true; }
    if (k === 'p' || k === 'P') { this.cb.pause(); return true; }
    if (k === 'm' || k === 'M') { this.cb.mute(); return true; }
    if (!this.enabled) return false;
    if (e.repeat) return false;
    const n = Number(k);
    if (n >= 1 && n <= 8) { this.spawn(ING_KEYS[n - 1]); return true; }
    const ab = { q: 'smack', w: 'squirt', e: 'volcano', r: 'spin' }[k.toLowerCase()];
    if (ab) { this.ability(ab); return true; }
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { this.pan(-1); return true; }
    if (k === 'ArrowRight' || k === 'd' || k === 'D') { this.pan(1); return true; }
    if (this.rig.fp && (k === 'ArrowUp' || k === 'ArrowDown')) { this.rig.look(0, k === 'ArrowUp' ? 0.2 : -0.2); return true; }
    if (k === 'c' || k === 'C') { this.recenter(); return true; }
    if ((k === 'v' || k === 'V') && this.cb.toggleCamera) { this.cb.toggleCamera(); return true; }
    return false;
  }

  update(dt) {
    const d = this.drag;
    if (d && d.kind !== 'pan' && d.kind !== 'look' && this.rig.fp) {
      // carrying near the left/right edge turns the head (to reach customers out of view)
      const W = this.rig.W, m = Math.max(36, W * 0.07);
      if (d.x < m) this.rig.look(1.3 * dt, 0);
      else if (d.x > W - m) this.rig.look(-1.3 * dt, 0);
      if (d.x < m || d.x > W - m) { this.carryPos(d.x, d.y, d.world); d.target = this.dropTarget(d.x, d.y, d); }
    } else if (d && d.kind !== 'pan' && d.kind !== 'look' && this.rig.portrait) {
      const W = this.rig.W;
      if (d.x < 40) this.rig.pan(-8 * dt);
      else if (d.x > W - 40) this.rig.pan(8 * dt);
    }
  }

  /** render/HUD context: highlights, drag, armed state */
  ctx() {
    const st = this.state, L = this.local, o = this.ctxObj;
    o.drag = this.drag && this.drag.kind !== 'pan' && this.drag.kind !== 'look' ? this.drag : null;
    o.aim = null; o.reticle = null;
    o.armed = this.armed;
    o.highlights.length = 0;
    o.targetSeats.clear();
    o.hoverSeat = -1;
    if (!st) return o;
    o.hasOnion = st.items.some((it) => volcanoValid(st, L, it));
    const ring = (x, y, z, r, color) => o.highlights.push({ x, y, z, r, color });
    if (this.armed === 'smack' || this.armed === 'squirt') {
      for (const c of st.customers) {
        if (!trollable(c)) continue;
        if (this.armed === 'smack' && !smackReachable(st, L, c.seat)) continue;
        const s = st.seats[c.seat];
        o.targetSeats.add(c.seat);
        if (o.highlights.length < 10) ring(s.x, 1.25, s.z, 0.75, this.armed === 'smack' ? 0xff6b6b : 0xb35a2a);
      }
    } else if (this.armed === 'volcano') {
      for (const it of st.items) if (volcanoValid(st, L, it)) {
        const v = this.world.items.get(it.id);
        if (v) ring(v.mesh.position.x, GRILL_Y + 0.03, v.mesh.position.z, 0.55, 0xff7a1a);
      }
    }
    const t = o.drag ? this.drag.target : this.hoverT;
    if (t && o.drag && this.rig.fp) {
      // first person: dotted throw arc + reticle on the drop target
      const A = this.aimObj;
      let col = 0xffffff, h = 0.35, to = null;
      if (t.kind === 'cust') {
        const s = st.seats[t.seat];
        const serve = o.drag.kind === 'plate' && isWaiting(t.cust);
        col = serve ? 0x51cf66 : 0xff3b6b; h = serve ? 0.9 : 1.6;
        to = A.to.set(s.x, t.cust.type === 'kid' ? 1.9 : 2.2, s.z);
      } else if (t.kind === 'chef') { col = 0xff3b6b; h = 1.2; to = A.to.set(t.x, 2.0, t.z); }
      else if (t.kind === 'trash') { col = 0xff922b; to = A.to.set(t.x, t.y, t.z); }
      else if (t.kind === 'plate') { col = 0x51cf66; to = A.to.set(t.x, t.y + 0.1, t.z); }
      else if (t.kind === 'slot') { col = 0x74c0fc; to = A.to.set(t.x, GRILL_Y + 0.1, t.z); }
      if (to) { A.color = col; A.h = h; o.aim = A; o.reticle = { x: to.x, y: to.y, z: to.z, color: col, kind: t.kind }; }
    }
    if (t) {
      if (t.kind === 'cust') {
        const s = st.seats[t.seat];
        o.hoverSeat = t.seat;
        const serve = this.drag && this.drag.kind === 'plate' && isWaiting(t.cust);
        ring(s.x, 1.25, s.z, 0.8, this.drag ? (serve ? 0x51cf66 : 0xff3b6b) : 0xffffff);
      } else if (t.kind === 'chef') ring(t.x, 0.06, t.z, 0.8, 0xff3b6b);
      else if (t.kind === 'trash') ring(t.x, GRILL_Y + 0.02, t.z, 0.45, 0xff922b);
      else if (t.kind === 'slot') ring(t.x, GRILL_Y + 0.02, t.z, 0.5, 0x74c0fc);
      else if (t.kind === 'plate') ring(t.x, GRILL_Y + 0.02, t.z, 0.6, 0x51cf66);
      else if (t.kind === 'item') ring(t.x, GRILL_Y + 0.02, t.z, 0.5, 0xffffff);
    }
    return o;
  }

  homeX() { const ch = this.state && this.state.chefs[this.local]; return ch ? STATION_X[ch.station] : 0; }
}
