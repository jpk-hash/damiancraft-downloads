// Screen-space nearest picking (forgiving for fingers) + ray/plane for grill slots.
import * as THREE from 'three';
import { GRILL_Y, CHEF_Z, STATION_X } from '../config.js';

const _v = new THREE.Vector3();
const _p = { x: 0, y: 0, z: 0 };
const _w = new THREE.Vector3();
const trollable = (c) => c && (c.state === 'think' || c.state === 'waiting' || c.state === 'asleep' || c.state === 'eating');

export class Picker {
  constructor(rig, world) { this.rig = rig; this.world = world; }

  /** pick radius in px: max(44, 0.6 x projected slot size) */
  radius() {
    const fx = this.rig.focusX;
    const a = this.rig.project(_v.set(fx, GRILL_Y, -0.3), { x: 0, y: 0 });
    const b = this.rig.project(_v.set(fx + 1.2, GRILL_Y, -0.3), { x: 0, y: 0 });
    const r = 0.6 * Math.hypot(b.x - a.x, b.y - a.y);
    // first person: slots are big on screen, keep neighbours apart (nearest wins anyway)
    return Math.max(44, this.rig.fp ? Math.min(r * 0.75, 110) : r);
  }

  screen(x, y, z) { return this.rig.project(_v.set(x, y, z), _p); }

  nearest(cands, sx, sy, R) {
    let best = null, bd = R;
    for (const c of cands) {
      const p = this.screen(c.x, c.y, c.z);
      if (p.z > 1) continue;
      const d = Math.hypot(p.x - sx, p.y - sy) - (c.bonus || 0);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  items(state, local, { onPlate = false, badges = false } = {}) {
    const out = [];
    for (const it of state.items) {
      if (it.chef !== local || it.loc.k === 'fly') continue;
      if (!onPlate && it.loc.k === 'plate') continue;
      const v = this.world.items.get(it.id);
      const pos = v ? v.mesh.position : null;
      if (!pos) continue;
      out.push({ kind: 'item', id: it.id, item: it, x: pos.x, y: GRILL_Y + 0.15, z: pos.z });
      // the action icon above the item is a tap target for the same item
      if (badges && v.badge && v.badge.visible) { const b = v.badge.position; out.push({ kind: 'item', id: it.id, item: it, x: b.x, y: b.y, z: b.z }); }
    }
    return out;
  }

  plates(state, local, needItems = true) {
    const out = [];
    for (const p of state.plates) {
      if (p.chef !== local || (needItems && !p.items.length)) continue;
      out.push({ kind: 'plate', id: p.id, plate: p, x: p.x, y: GRILL_Y + 0.1, z: p.z });
    }
    return out;
  }

  customers(state, filter = trollable) {
    const out = [];
    for (const c of state.customers) {
      if (!filter(c)) continue;
      const s = state.seats[c.seat];
      const sc = c.type === 'kid' ? 0.9 : 1.2;
      out.push({ kind: 'cust', id: c.id, seat: c.seat, cust: c, x: s.x, y: 1.6 * sc, z: s.z, bonus: 8 });
      out.push({ kind: 'cust', id: c.id, seat: c.seat, cust: c, x: s.x, y: 1.9 * sc + 1.5, z: s.z, bonus: 8 });
    }
    return out;
  }

  chefs(state, local) {
    // where the chef is drawn (bots walk along their station)
    const out = [];
    for (const c of state.chefs) {
      if (c.id === local) continue;
      const cv = this.world.chefs && this.world.chefs[c.id];
      let x = STATION_X[c.station], z = CHEF_Z, yc = 2.1;
      const torso = cv && cv.u && cv.u.torso;
      if (torso && torso.geometry) {
        // the posed body (lean, walk, spin) is drawn away from the group origin: pick the drawn body's centre
        const g = torso.geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        torso.updateWorldMatrix(true, false);
        g.boundingBox.getCenter(_w).applyMatrix4(torso.matrixWorld);
        x = _w.x; z = _w.z; yc = _w.y;
      } else if (cv && cv.m) x = cv.m.position.x;
      // points up the body (a neighbour walking close is big on screen in first person)
      for (const dy of [-0.9, -0.2, 0.5, 1.2]) out.push({ kind: 'chef', id: c.id, x, y: yc + dy, z, bonus: 10 });
    }
    return out;
  }

  trash(state, local) {
    const ch = state.chefs[local];
    return ch ? [{ kind: 'trash', id: local, x: ch.trashX, y: GRILL_Y + 0.35, z: ch.trashZ }] : [];
  }

  /** nearest own slot under the pointer (ray-plane), within ~0.8 units */
  slot(state, local, sx, sy) {
    const hit = this.rig.rayPlane(sx, sy, GRILL_Y, _v);
    if (!hit) return null;
    let best = null, bd = 0.8;
    for (const s of state.slots) {
      if (s.chef !== local) continue;
      const d = Math.hypot(s.x - hit.x, s.z - hit.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best ? { kind: 'slot', id: best.id, slot: best, x: best.x, y: GRILL_Y, z: best.z } : null;
  }
}

export { trollable };
