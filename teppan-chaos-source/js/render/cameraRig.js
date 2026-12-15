// Camera framing (landscape fits the whole table, portrait frames your station and pans), shake, projection helpers.
import * as THREE from 'three';
import { GRILL_Y, STATION_X, SLOT_COLS, SLOT_ROWS, SLOT_SIZE, PLATE_OFFS, PLATE_Z, TRASH_DX, TRASH_Z, SEATS, CHEF_Z } from '../config.js';

const DEG = Math.PI / 180;
const _v = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _ray = new THREE.Raycaster();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _cv = new THREE.Vector3();

// first-person look limits (radians, relative to the fitted base view)
export const FP_YAW_MAX = 62 * DEG;
export const FP_PITCH_UP = 16 * DEG;
export const FP_PITCH_DOWN = 24 * DEG;

export class CameraRig {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    this.W = 1; this.H = 1;
    this.insetTop = 0; this.insetBottom = 0; this.insetRight = 0;
    this.Wv = 1; this.fracX = 1; this.arUse = 1;
    this.portrait = false;
    this.camX = 0; this.camXTarget = 0; this.homeX = 0;
    this.base = new THREE.Vector3(); this.target = new THREE.Vector3();
    this.shakeAmp = 0; this.shakeT = 0; this.shakeDur = 0;
    this.orbit = false; this.orbitT = 0;
    this.reduceMotion = false;
    this.panLimit = 5.5;
    // first person ('fp') or the classic overhead view ('overview')
    this.mode = 'fp';
    this.eye = new THREE.Vector3(0, 2.35, 3.4);
    this.fpBaseFov = 60; this.fpBasePitch = -18 * DEG;
    this.yaw = 0; this.pitch = 0; this.yawT = 0; this.pitchT = 0;
    this.lean = 0; this.leanT = 0;
    this.fever = false; this.fovKick = 0; this.bobT = 0; this.recoil = 0;
    this.tanV = Math.tan(30 * DEG); this.frac = 1;
  }

  get fp() { return this.mode === 'fp' && !this.orbit; }
  /** x the camera is centred on (own station in fp, camX in portrait overview) */
  get focusX() { return this.fp ? this.homeX : (this.portrait ? this.camX : 0); }

  setMode(m) { this.mode = m === 'overview' ? 'overview' : 'fp'; this.fit(); }

  /** fp: turn the head by (dyaw, dpitch) radians, clamped */
  look(dyaw, dpitch) {
    this.yawT = Math.max(-FP_YAW_MAX, Math.min(FP_YAW_MAX, this.yawT + dyaw));
    this.pitchT = Math.max(-FP_PITCH_DOWN, Math.min(FP_PITCH_UP, this.pitchT + dpitch));
  }
  recenter() { this.yawT = 0; this.pitchT = 0; }
  /** fp: turn the head toward a world point (x, z) */
  lookToward(x, z) {
    const dx = x - (this.eye.x), dz = z - this.eye.z;
    const yaw = Math.atan2(-dx, -dz); // 0 = straight ahead (-z)
    this.yawT = Math.max(-FP_YAW_MAX, Math.min(FP_YAW_MAX, yaw));
  }
  /** radians per screen pixel (horizontal) at the current fov */
  radPerPixel() { return (2 * Math.atan(this.tanV * this.camera.aspect)) / Math.max(1, this.Wv); }

  setInsets(top, bottom, right = 0) { this.insetTop = top; this.insetBottom = bottom; this.insetRight = right; }

  resize(W, H) { this.W = Math.max(1, W); this.H = Math.max(1, H); this.fit(); }

  setHome(x) { this.homeX = x; this.yaw = this.yawT = 0; this.pitch = this.pitchT = 0; this.lean = this.leanT = 0; this.fit(); this.camX = this.camXTarget = Math.max(-this.panLimit, Math.min(this.panLimit, x)); }

  pan(dx) { this.camXTarget = Math.max(-this.panLimit, Math.min(this.panLimit, this.camXTarget + dx)); }
  panTo(x) { this.camXTarget = Math.max(-this.panLimit, Math.min(this.panLimit, x)); }

  /** world units per pixel horizontally at the grill plane (for drag-panning) */
  unitsPerPixel() {
    const a = this.project(_v.set(this.camX - 1, GRILL_Y, 0)).x;
    const b = this.project(_v.set(this.camX + 1, GRILL_Y, 0)).x;
    return 2 / Math.max(1, Math.abs(b - a));
  }

  fit() {
    const { W, H } = this;
    const top = Math.min(this.insetTop, H * 0.4), bottom = Math.min(this.insetBottom, H * 0.5);
    const Ha = Math.max(50, H - top - bottom);
    const c = top + Ha / 2;
    const Hv = 2 * Math.max(c, H - c);
    const oy = Hv / 2 - c;
    // a right-hand HUD column (landscape ability buttons): centre the frame on the area left of it
    const R = Math.min(this.insetRight, W * 0.25);
    const Wv = W + R, ox = R;
    this.Wv = Wv; this.fracX = (W - R) / Wv; this.arUse = (W - R) / Ha;
    const cam = this.camera;
    // layout mode from the screen shape (same rule as main.js layoutClass), not from the area left by the HUD
    this.portrait = W / H < 1.1;
    this.frac = Ha / Hv;
    if (this.fp) { this.fitFP(Hv, oy, Wv, ox); return; }
    let fov, elev, pts, T;
    if (!this.portrait) {
      fov = 38; elev = 52; T = new THREE.Vector3(0, GRILL_Y, -0.5);
      pts = [];
      for (const x of [-10.2, 10.2]) for (const z of [-4.2, 3.3]) pts.push([x, GRILL_Y, z]);
      for (const x of [-7.5, 7.5]) pts.push([x, 4.3, -3.4]);
    } else {
      fov = 50; elev = 62; T = new THREE.Vector3(0, GRILL_Y, -0.3);
      // frame width follows the area between the HUD bars (phones ~9.5 units, tablets more of the table)
      const hw = Math.max(4.75, Math.min(10.2, 4.75 * (W - Math.min(this.insetRight, W * 0.25)) / Ha / 0.8));
      this.panLimit = Math.max(0, Math.min(5.5, 10.4 - hw));
      pts = [];
      for (const x of [-hw, hw]) for (const z of [-4.0, 3.1]) pts.push([x, GRILL_Y, z]);
      for (const x of [-hw + 0.25, hw - 0.25]) pts.push([x, 3.4, -3.4]);
    }
    cam.fov = fov;
    cam.aspect = Wv / Hv;
    cam.setViewOffset(Wv, Hv, ox, oy, W, H);
    const frac = Ha / Hv, fx = this.fracX;
    const tanH = Math.tan((fov * DEG) / 2);
    const dir = new THREE.Vector3(0, Math.sin(elev * DEG), Math.cos(elev * DEG));
    const f = dir.clone().negate();
    const r = new THREE.Vector3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(r, f);
    const bounds = (d, Tt) => {
      const C = Tt.clone().addScaledVector(dir, d);
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, zs = 0;
      for (const p of pts) {
        const v = new THREE.Vector3(p[0] - C.x, p[1] - C.y, p[2] - C.z);
        const zc = v.dot(f);
        const nx = v.dot(r) / (zc * tanH * cam.aspect), ny = v.dot(u) / (zc * tanH);
        minX = Math.min(minX, nx); maxX = Math.max(maxX, nx); minY = Math.min(minY, ny); maxY = Math.max(maxY, ny); zs += zc;
      }
      return { minX, maxX, minY, maxY, zAvg: zs / pts.length };
    };
    let d = 20;
    for (let iter = 0; iter < 3; iter++) {
      let lo = 3, hi = 120;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        const b = bounds(mid, T);
        const ok = b.minX >= -0.97 * fx && b.maxX <= 0.97 * fx && b.minY >= -frac * 0.96 && b.maxY <= frac * 0.96;
        if (ok) hi = mid; else lo = mid;
      }
      d = hi;
      const b = bounds(d, T);
      const ym = (b.minY + b.maxY) / 2;
      T.addScaledVector(u, ym * b.zAvg * tanH);
    }
    this.target.copy(T);
    this.base.copy(T).addScaledVector(dir, d);
    cam.updateProjectionMatrix();
    this.apply();
  }

  /**
   * First person: eye at the local chef's head, behind the grill. Solve for the pitch + vertical fov that keep
   * the own grill cells, plates, bin and the customers straight ahead inside the area between the HUD bars.
   */
  fitFP(Hv, oy, Wv, ox) {
    const { W, H } = this;
    const cam = this.camera;
    cam.aspect = Wv / Hv;
    cam.setViewOffset(Wv, Hv, ox, oy, W, H);
    const sx = this.homeX;
    const aspect = (Wv / Hv) * this.fracX, frac = this.frac;
    const tall = aspect / frac < 1.1; // usable area is portrait-shaped
    // tall screens: eye higher (look down onto the grill, less wall) so the customer row + bubbles fit under the HUD
    this.eye.set(sx, tall ? 4.1 : 3.1, CHEF_Z + (tall ? 1.3 : 1.0));
    const pts = [];
    const h = SLOT_SIZE / 2;
    for (const cx of [SLOT_COLS[0] - h, SLOT_COLS[2] + h]) for (const rz of [SLOT_ROWS[0] - h, SLOT_ROWS[1] + h]) pts.push([sx + cx, GRILL_Y + 0.15, rz]);
    for (const o of PLATE_OFFS) { pts.push([sx + o - 0.45, GRILL_Y, PLATE_Z + 0.25]); pts.push([sx + o + 0.45, GRILL_Y, PLATE_Z + 0.25]); }
    if (!tall) pts.push([sx + TRASH_DX + 0.3, GRILL_Y + 0.5, TRASH_Z]);
    // customers straight ahead: head + order bubble (the bubble's anchor needs ~80px of room above it)
    const ahead = SEATS.filter((s) => s.fz === 1 && Math.abs(s.x - sx) <= 2.6);
    const mb = 80 / (Hv / 2);
    for (const s of ahead) { pts.push([s.x, 3.0, s.z]); pts.push([s.x + (s.x < sx ? -0.5 : 0.5), 3.33, s.z, mb]); }
    const eye = this.eye;
    let best = null;
    for (let pd = -6; pd >= -45; pd -= 0.5) {
      const p = pd * DEG, cp = Math.cos(p), sp = Math.sin(p);
      let need = 0;
      for (const q of pts) {
        const dx = q[0] - eye.x, dy = q[1] - eye.y, dz = q[2] - eye.z;
        // camera looks down -z, pitched by p around x
        const zc = -(dz * cp) + dy * sp; // forward distance
        const yc = dy * cp + dz * sp;
        if (zc <= 0.05) { need = 99; break; }
        const lim = frac * 0.94 - (yc > 0 ? (q[3] || 0) : 0);
        need = Math.max(need, Math.abs(yc / zc) / Math.max(0.2, lim), Math.abs(dx / zc) / (aspect * 0.95));
      }
      if (!best || need < best.need) best = { need, p };
    }
    const fov = Math.max(52, Math.min(100, 2 * Math.atan(best.need) / DEG));
    this.fpBaseFov = fov;
    this.fpBasePitch = best.p;
    this.tanV = Math.tan((fov * DEG) / 2);
    cam.fov = fov;
    cam.updateProjectionMatrix();
    this.apply();
  }

  shake(amp, dur) {
    if (this.reduceMotion) amp *= 0.25;
    if (amp > this.shakeAmp * (this.shakeT / Math.max(0.001, this.shakeDur))) { this.shakeAmp = amp; this.shakeDur = dur; this.shakeT = dur; }
  }

  update(dt) {
    if (this.fp) {
      const k = Math.min(1, dt * 14);
      this.yaw += (this.yawT - this.yaw) * k;
      this.pitch += (this.pitchT - this.pitch) * k;
      this.lean += (this.leanT - this.lean) * Math.min(1, dt * 8);
      this.bobT += dt;
      this.recoil = Math.max(0, this.recoil - dt * 3);
      // fov kick on chaos fever (skipped with reduced motion)
      const kick = this.fever && !this.reduceMotion ? 7 : 0;
      this.fovKick += (kick - this.fovKick) * Math.min(1, dt * 3);
      const fov = this.fpBaseFov + this.fovKick;
      if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    }
    if (this.portrait) this.camX += (this.camXTarget - this.camX) * Math.min(1, dt * 10);
    if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.orbit) this.orbitT += dt;
    this.apply();
  }

  apply() {
    const cam = this.camera;
    if (this.orbit) {
      const a = Math.sin(this.orbitT * 0.12) * 0.55;
      const R = this.portrait ? 21 : 17;
      cam.position.set(Math.sin(a) * R, 8.5, -1 + Math.cos(a) * R);
      cam.lookAt(0, 1.2, -1.5);
      return;
    }
    if (this.fp) { this.applyFP(); return; }
    const x = this.portrait ? this.camX : 0;
    cam.position.set(this.base.x + x, this.base.y, this.base.z);
    cam.lookAt(this.target.x + x, this.target.y, this.target.z);
    if (this.shakeT > 0) {
      const k = (this.shakeT / this.shakeDur) * this.shakeAmp;
      const t = this.shakeT * 60;
      cam.position.x += Math.sin(t * 1.7) * k;
      cam.position.y += Math.cos(t * 2.3) * k * 0.6;
    }
  }

  applyFP() {
    const cam = this.camera;
    const rm = this.reduceMotion;
    const bob = rm ? 0 : 1;
    cam.position.copy(this.eye);
    cam.position.x += this.lean + Math.sin(this.bobT * 0.9) * 0.015 * bob;
    cam.position.y += Math.sin(this.bobT * 1.8) * 0.012 * bob;
    let yaw = this.yaw, pitch = this.fpBasePitch + this.pitch - this.recoil * 0.05 * bob, roll = Math.sin(this.bobT * 0.9) * 0.004 * bob;
    if (this.shakeT > 0) {
      const k = (this.shakeT / this.shakeDur) * this.shakeAmp;
      const t = this.shakeT * 60;
      yaw += Math.sin(t * 1.7) * k * 0.05;
      pitch += Math.cos(t * 2.3) * k * 0.04;
      roll += Math.sin(t * 1.3) * k * 0.03;
    }
    _e.set(pitch, yaw, roll, 'YXZ');
    cam.quaternion.setFromEuler(_e);
    cam.updateMatrixWorld();
  }

  /** true when the world point is in front of the camera */
  inFront(v) {
    _cv.copy(v).applyMatrix4(this.camera.matrixWorldInverse);
    return _cv.z < 0;
  }
  /** camera-space position of a world point (reused vector) */
  toCamera(v, out = _cv) { return out.copy(v).applyMatrix4(this.camera.matrixWorldInverse); }

  /** world -> screen px; returns a reused object {x, y, z} */
  project(v, out = { x: 0, y: 0, z: 0 }) {
    _v.copy(v).project(this.camera);
    out.x = ((_v.x + 1) / 2) * this.W;
    out.y = ((1 - _v.y) / 2) * this.H;
    out.z = _v.z;
    return out;
  }

  /** the camera ray through a screen point (reused) */
  ray(sx, sy) {
    _ndc.set((sx / this.W) * 2 - 1, -(sy / this.H) * 2 + 1);
    this.camera.updateMatrixWorld();
    _ray.setFromCamera(_ndc, this.camera);
    return _ray.ray;
  }

  /** intersect the screen ray with the horizontal plane y = h */
  rayPlane(sx, sy, h = GRILL_Y, out = new THREE.Vector3()) {
    _ndc.set((sx / this.W) * 2 - 1, -(sy / this.H) * 2 + 1);
    this.camera.updateMatrixWorld();
    _ray.setFromCamera(_ndc, this.camera);
    _plane.constant = -h;
    return _ray.ray.intersectPlane(_plane, out);
  }
}
