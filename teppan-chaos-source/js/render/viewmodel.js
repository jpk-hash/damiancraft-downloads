// First-person viewmodel: the local chef's hands, sleeves and equipped spatula, drawn in a second pass on top
// of the world (no clipping into the grill). Animations are render-only and driven by the local chef's events.
import * as THREE from 'three';
import { GEO, mat, mergedMesh, CHEF_COLORS } from './materials.js';
import { spatulaParts, APRONS } from './models.js';
import { GRILL_Y, seatPlateSpot } from '../config.js';
import { clamp01, damp } from './anim.js';

const PI = Math.PI;
const SKIN = 0xffd8b5;
const VM_SCALE = 0.62; // hand size relative to the view
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

// keyframe tracks: channel -> [[t, value], ...] (t in 0..1, smoothstep between keys)
const ANIMS = {
  chop:   { dur: 0.24, rx: [[0, 0], [0.35, -0.9], [0.6, 0.55], [1, 0]], py: [[0, 0], [0.35, 0.14], [0.6, -0.08], [1, 0]], reach: [[0, 0], [0.25, 1], [0.8, 1], [1, 0]] },
  flip:   { dur: 0.42, rx: [[0, 0], [0.25, 0.35], [0.55, -1.2], [1, 0]], py: [[0, 0], [0.25, -0.06], [0.55, 0.28], [1, 0]], rz: [[0, 0], [0.55, -0.7], [1, 0]], reach: [[0, 0], [0.2, 1], [0.7, 1], [1, 0]] },
  stir:   { dur: 0.42, ry: [[0, 0], [0.2, 0.55], [0.4, -0.55], [0.6, 0.55], [0.8, -0.5], [1, 0]], reach: [[0, 0], [0.2, 1], [0.8, 1], [1, 0]] },
  crack:  { dur: 0.3, rx: [[0, 0], [0.4, -0.6], [0.6, 0.45], [1, 0]], reach: [[0, 0], [0.3, 1], [0.8, 1], [1, 0]], lreach: [[0, 0], [0.4, 0.7], [1, 0]] },
  place:  { dur: 0.32, lreach: [[0, 0], [0.45, 1], [1, 0]], lpy: [[0, 0], [0.3, 0.12], [1, 0]] },
  plate:  { dur: 0.32, rx: [[0, 0], [0.4, 0.3], [0.7, -0.4], [1, 0]], rz: [[0, 0], [0.6, 0.5], [1, 0]], reach: [[0, 0], [0.4, 1], [1, 0]] },
  throw:  { dur: 0.42, pz: [[0, 0], [0.3, 0.3], [0.55, -0.45], [1, 0]], py: [[0, 0], [0.3, 0.3], [0.55, 0.12], [1, 0]], rx: [[0, 0], [0.3, -1.3], [0.55, 0.8], [1, 0]], reach: [[0, 0], [0.4, 0], [0.6, 0.6], [1, 0]] },
  serve:  { dur: 0.45, pz: [[0, 0], [0.4, -0.35], [1, 0]], lpz: [[0, 0], [0.4, -0.35], [1, 0]], py: [[0, 0], [0.4, 0.15], [1, 0]], lpy: [[0, 0], [0.4, 0.2], [1, 0]], reach: [[0, 0], [0.4, 0.5], [1, 0]] },
  smack:  { dur: 0.45, px: [[0, 0], [0.2, 0.18], [0.42, -0.3], [1, 0]], pz: [[0, 0], [0.2, 0.2], [0.42, -0.55], [1, 0]], ry: [[0, 0], [0.2, -0.6], [0.42, 0.9], [1, 0]], rx: [[0, 0], [0.2, -1.1], [0.42, 0.55], [1, 0]], reach: [[0, 0], [0.3, 0.7], [0.6, 0.7], [1, 0]] },
  squirt: { dur: 0.6, lpy: [[0, 0], [0.2, 0.42], [0.8, 0.42], [1, 0]], lpz: [[0, 0], [0.2, -0.2], [0.8, -0.2], [1, 0]], lreach: [[0, 0], [0.2, 0.55], [0.8, 0.55], [1, 0]], lsq: [[0, 0], [0.3, 1], [0.4, 0], [0.5, 1], [0.6, 0], [0.7, 1], [1, 0]], bottle: [[0, 1], [1, 1]] },
  spin:   { dur: 0.6, rz: [[0, 0], [1, -4 * PI]], py: [[0, 0], [0.3, 0.22], [1, 0]] },
  cheer:  { dur: 1.0, py: [[0, 0], [0.2, 0.55], [0.8, 0.55], [1, 0]], lpy: [[0, 0], [0.2, 0.6], [0.8, 0.6], [1, 0]], rz: [[0, 0], [0.3, 0.4], [0.5, -0.4], [0.7, 0.4], [1, 0]] },
  poke:   { dur: 0.2, rx: [[0, 0], [0.5, 0.35], [1, 0]], reach: [[0, 0], [0.5, 0.35], [1, 0]] },
  denied: { dur: 0.3, px: [[0, 0], [0.2, 0.06], [0.4, -0.06], [0.6, 0.05], [0.8, -0.03], [1, 0]] },
};
const CH = ['px', 'py', 'pz', 'rx', 'ry', 'rz', 'reach', 'lpx', 'lpy', 'lpz', 'lreach', 'lsq', 'bottle'];

function track(keys, t) {
  if (!keys) return 0;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      const k = clamp01((t - t0) / Math.max(1e-4, t1 - t0));
      return v0 + (v1 - v0) * k * k * (3 - 2 * k);
    }
  }
  return keys[keys.length - 1][1];
}

// forearm sleeve: tapered (elbow end, +y, wider than the wrist end), low-poly
const FOREARM = new THREE.CylinderGeometry(0.5, 0.4, 1, 8);

function makeArm(side, cuff) {
  // built around the fist at the origin; the chunky forearm runs back/down/out so the elbow leaves the screen at the corner
  const g = new THREE.Group();
  const dir = new THREE.Vector3(0.72 * side, -0.5, 0.48).normalize();
  _q.setFromUnitVectors(UP, dir);
  const e = new THREE.Euler().setFromQuaternion(_q);
  const at = (d) => dir.clone().multiplyScalar(d).toArray();
  const arm = mergedMesh([
    { g: FOREARM, c: 0xf8f9fa, p: at(0.95), r: [e.x, e.y, e.z], s: [0.66, 1.3, 0.66] },
    { g: GEO.cyl, c: cuff, p: at(0.33), r: [e.x, e.y, e.z], s: [0.58, 0.16, 0.58] },
    { g: GEO.sphere, c: SKIN, p: at(0.18), r: [e.x, e.y, e.z], s: [0.3, 0.3, 0.3] }, // wrist
    { g: GEO.sphere, c: SKIN, p: [0, 0, 0], s: [0.46, 0.4, 0.48] }, // fist
    { g: GEO.sphere, c: SKIN, p: [-0.17 * side, 0.1, -0.12], s: [0.17, 0.15, 0.22] }, // thumb
  ]);
  g.add(arm);
  return g;
}

function makeBottle() {
  const b = mergedMesh([
    { g: GEO.cyl, c: 0xe03131, p: [0, 0.18, 0], s: [0.2, 0.4, 0.2] },
    { g: GEO.cyl, c: 0xffffff, p: [0, 0.4, 0], s: [0.16, 0.05, 0.16] },
    { g: GEO.cone, c: 0xffd43b, p: [0, 0.5, 0], s: [0.09, 0.16, 0.09] },
  ]);
  const g = new THREE.Group();
  b.rotation.x = -0.9; // nozzle forward
  g.add(b);
  return g;
}

export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xfff3e0, 0x5a3a2a, 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.3);
    sun.position.set(-3, 6, 4);
    this.scene.add(sun);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.rig = new THREE.Group(); // scaled to the view size
    this.root.add(this.rig);
    this.anim = null; this.animT = 0;
    this.target = new THREE.Vector3(); this.hasTarget = false;
    this.ltarget = new THREE.Vector3(); this.hasLTarget = false;
    this.cos = '';
    this.visible = false;
    this.cur = Object.fromEntries(CH.map((k) => [k, 0]));
    this.time = 0;
    this.hold = 0; // carrying something (drag): hand raised toward the pointer
    this.ready = 0; // armed smack: spatula raised
    this.rightRest = new THREE.Vector3(); this.leftRest = new THREE.Vector3();
  }

  /** (re)build hands for the local chef's cosmetics */
  setCosmetics(cos, chefId) {
    const key = JSON.stringify(cos) + chefId;
    if (key === this.cos) return;
    this.cos = key;
    this.rig.clear();
    const ap = APRONS[cos.apron] || APRONS.apron_white;
    const cuff = ap[0] === 0xf8f9fa ? CHEF_COLORS[chefId % 4] : ap[0];
    this.armR = makeArm(1, cuff);
    this.armL = makeArm(-1, cuff);
    // spatula in the right hand, built along +z: turn it to point forward (-z), tip angled down-inward
    this.spatPivot = new THREE.Group();
    const sp = spatulaParts(cos.spatula || 'spat_steel');
    const spat = new THREE.Group();
    spat.add(mergedMesh(sp.parts));
    for (const p of sp.glow || []) {
      const m = mergedMesh([{ ...p, c: 0xffffff }]);
      m.material = mat(p.c, { emissive: p.c, ei: 1.2 });
      spat.add(m);
    }
    spat.scale.setScalar(1.25);
    spat.rotation.y = PI;
    this.spatPivot.add(spat);
    this.spatPivot.position.set(-0.04, 0.08, -0.14);
    this.armR.add(this.spatPivot);
    this.bottle = makeBottle();
    this.bottle.position.set(0.06, 0.1, -0.08);
    this.bottle.visible = false;
    this.armL.add(this.bottle);
    this.rig.add(this.armR, this.armL);
  }

  play(kind, target, left) {
    const a = ANIMS[kind];
    if (!a) return;
    this.anim = a; this.animKind = kind; this.animT = 0;
    if (target) { (left ? this.ltarget : this.target).copy(target); if (left) this.hasLTarget = true; else this.hasTarget = true; }
    else if (left) this.hasLTarget = false; else this.hasTarget = false;
  }

  /** local chef events -> hand animations */
  consume(events, state, local, world) {
    for (const ev of events) {
      if (ev.chef !== local) {
        if (ev.e === 'hit' && ev.targetChef === local) this.play('denied');
        continue;
      }
      const itemPos = (id) => { const v = world.items.get(id); return v ? _w.copy(v.mesh.position) : null; };
      switch (ev.e) {
        case 'place': { const s = state.slots.find((x) => x.id === ev.slot); this.play('place', s ? _w.set(s.x, GRILL_Y, s.z) : null, true); break; }
        case 'chop': this.play('chop', itemPos(ev.item)); break;
        case 'flip': this.play('flip', itemPos(ev.item)); break;
        case 'stir': this.play('stir', itemPos(ev.item)); break;
        case 'crack': this.play('crack', itemPos(ev.item)); break;
        case 'plateAdd': { const p = state.plates.find((x) => x.id === ev.plate); this.play('plate', p ? _w.set(p.x, GRILL_Y, p.z) : null); break; }
        case 'trash': { const c = state.chefs[local]; this.play('plate', c ? _w.set(c.trashX, GRILL_Y + 0.4, c.trashZ) : null); break; }
        case 'throw': {
          if (ev.kind === 'sauce') break;
          const tgt = ev.to && ev.to.k === 'seat' ? state.seats[ev.to.i] : null;
          this.play(ev.mode === 'serve' ? 'serve' : 'throw', tgt ? _w.set(tgt.x, 2.2, tgt.z) : null);
          break;
        }
        case 'smack': { const s = state.seats[ev.seat]; this.play('smack', s ? _w.set(s.x, 2.4, s.z) : null); break; }
        case 'squirt': { const s = state.seats[ev.seat]; this.play('squirt', s ? _w.set(s.x, 2.2, s.z) : null, true); break; }
        case 'volcano': this.play('cheer'); break;
        case 'spinServe': this.play('spin'); break;
        case 'spinArm': if (ev.on) this.play('spin'); break;
        case 'catch': this.play('cheer'); break;
        case 'serve': if (ev.spin) this.play('spin'); break;
        case 'denied': this.play('denied'); break;
        default: break;
      }
    }
  }

  /** direction of a world point as a point on the z = -1 plane in camera space (null if behind) */
  aimPoint(rig, world, out) {
    rig.toCamera(world, _v);
    if (_v.z > -0.05) return null;
    return out.set(_v.x / -_v.z, _v.y / -_v.z, -1);
  }

  /** world position of the spatula tip (for effects that start at the hand) */
  handWorld(out) {
    if (!this.armR) return null;
    this.armR.updateWorldMatrix(true, false);
    return out.set(0, 0.05, -0.5).applyMatrix4(this.armR.matrixWorld);
  }

  update(rig, dt, ch, ctx) {
    this.time += dt;
    const cam = rig.camera;
    this.root.position.copy(cam.position);
    this.root.quaternion.copy(cam.quaternion);
    // one unit = half the usable view height at depth 1 (hands keep their screen size on every device)
    const tanV = Math.tan((cam.fov * PI) / 360);
    const u = tanV * rig.frac;
    const ar = Math.min(1.9, rig.arUse);
    this.rig.scale.setScalar(u * VM_SCALE);
    this.rig.position.set(0, 0, 0);
    // rest poses (in units; z = depth in units/u so the rig scale keeps depth at 1)
    const zr = -1 / (u * VM_SCALE);
    // low in the corners: the fists sit near the bottom edge, outside the grill/bin columns
    // (tall screens: lower and further out, the grill fills the width there)
    const tall = ar < 1.2;
    this.rightRest.set(tall ? 0.92 * ar : 0.9 * ar, tall ? -1.0 : -0.84, zr);
    this.leftRest.set(-(tall ? 0.86 : 0.92) * ar, tall ? -0.86 : -0.92, zr); // left corner is free (the bin is on the right)
    // animation channels
    const c = this.cur;
    if (this.anim) {
      this.animT += dt;
      const p = clamp01(this.animT / this.anim.dur);
      for (const k of CH) c[k] = track(this.anim[k], p);
      if (p >= 1) { this.anim = null; for (const k of CH) c[k] = 0; }
    }
    const rm = rig.reduceMotion ? 0.3 : 1;
    const sway = Math.sin(this.time * 1.7) * 0.015 * rm, sway2 = Math.cos(this.time * 1.3) * 0.012 * rm;
    // holding / armed poses
    const drag = ctx && ctx.drag;
    this.hold = damp(this.hold, drag ? 1 : 0, 14, dt);
    this.ready = damp(this.ready, ctx && ctx.armed === 'smack' ? 1 : 0, 10, dt);
    const sqReady = ctx && ctx.armed === 'squirt';
    // right hand
    const R = this.armR, L = this.armL;
    if (!R) return;
    let rx = this.rightRest.x + c.px + sway, ry = this.rightRest.y + c.py + sway2 + this.ready * 0.12, rz = this.rightRest.z + c.pz / (u * VM_SCALE);
    let reach = c.reach, tgt = this.hasTarget ? this.aimPoint(rig, this.target, _w) : null;
    if (drag && drag.world && this.hold > 0.01) {
      const dp = this.aimPoint(rig, drag.world, _w);
      if (dp) { tgt = dp; reach = Math.max(reach, this.hold * 0.75); }
    }
    if (tgt && reach > 0) {
      // the spatula tip sits up-left of the hand: aim the hand a bit below/right of the target
      const tx = tgt.x / u + 0.22, ty = tgt.y / u - 0.32;
      rx += (Math.max(-0.4 * ar, Math.min(1.1 * ar, tx)) - rx) * reach * 0.6;
      ry += (Math.max(-0.95, Math.min(0.3, ty)) - ry) * reach * 0.6;
    }
    R.position.set(rx / VM_SCALE, ry / VM_SCALE, rz);
    R.rotation.set(0, 0, 0);
    const spin = ch && ch.spinArmed ? this.time * 9 : 0;
    // at rest the blade points up and slightly outward (off the grill and bin); actions swing it inward
    const act = Math.max(reach, this.ready, this.hold);
    // (narrower screens: the bin sits in the lower right corner, so the blade lies further out to the side)
    const out = ar > 1.6 ? 0.35 : 0.95;
    this.spatPivot.rotation.set(0.32 + c.rx - this.ready * 0.6 - this.hold * 0.3, 0.28 - 0.6 * (1 - act) + c.ry, c.rz + spin - out * (1 - act), 'YXZ');
    // left hand
    let lx = this.leftRest.x + c.lpx - sway * 0.7, ly = this.leftRest.y + c.lpy + sway2 * 0.8 + (sqReady ? 0.35 : 0), lz = this.leftRest.z + c.lpz / (u * VM_SCALE);
    let lreach = c.lreach, ltgt = this.hasLTarget ? this.aimPoint(rig, this.ltarget, _v) : null;
    if (ltgt && lreach > 0) {
      lx += (Math.max(-1.1 * ar, Math.min(0.4 * ar, ltgt.x / u - 0.15)) - lx) * lreach * 0.6;
      ly += (Math.max(-0.95, Math.min(0.3, ltgt.y / u - 0.2)) - ly) * lreach * 0.6;
    }
    L.position.set(lx / VM_SCALE, ly / VM_SCALE, lz);
    this.bottle.visible = c.bottle > 0.5 || !!sqReady;
    const sq = 1 - c.lsq * 0.25;
    this.bottle.scale.set(1 + c.lsq * 0.15, sq, 1 + c.lsq * 0.15);
    // dazed: hands wobble
    if (ch && ch.dazed > 0) {
      R.rotation.z = Math.sin(this.time * 18) * 0.25;
      L.rotation.z = Math.cos(this.time * 16) * 0.25;
    } else { L.rotation.z = 0; }
  }
}

export { seatPlateSpot };
