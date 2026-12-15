// Pooled particle system: one InstancedMesh of icosahedra with per-instance colour (1 draw call).
import * as THREE from 'three';
import { FLAME_COLORS } from '../config.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export class FX {
  constructor(scene, max = 420) {
    this.max = max;
    const geo = new THREE.IcosahedronGeometry(0.5, 0);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), max);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, _c.set(0xffffff));
    scene.add(this.mesh);
    const F = (n) => new Float32Array(max * n);
    this.pos = F(3); this.vel = F(3); this.scl = F(3); this.rot = F(3); this.spin = F(3);
    this.life = F(1); this.maxLife = F(1); this.grav = F(1); this.drag = F(1); this.col = F(3); this.shrink = new Uint8Array(max);
    this.grow = F(1);
    this.n = 0;
    this.emitters = [];
    this.lowQuality = false;
  }

  clear() { this.n = 0; this.emitters.length = 0; this.mesh.count = 0; }

  spawn(x, y, z, vx, vy, vz, life, size, color, o = {}) {
    if (this.n >= this.max) return -1;
    const i = this.n++;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    const sx = o.sx ?? 1, sy = o.sy ?? 1, sz = o.sz ?? 1;
    this.scl[i3] = size * sx; this.scl[i3 + 1] = size * sy; this.scl[i3 + 2] = size * sz;
    this.rot[i3] = Math.random() * 6; this.rot[i3 + 1] = Math.random() * 6; this.rot[i3 + 2] = 0;
    const sp = o.spin ?? 4;
    this.spin[i3] = (Math.random() - 0.5) * sp; this.spin[i3 + 1] = (Math.random() - 0.5) * sp; this.spin[i3 + 2] = 0;
    this.life[i] = life; this.maxLife[i] = life;
    this.grav[i] = o.grav ?? 9; this.drag[i] = o.drag ?? 0.5; this.grow[i] = o.grow ?? 0;
    this.shrink[i] = o.shrink === false ? 0 : 1;
    _c.set(color);
    this.col[i3] = _c.r; this.col[i3 + 1] = _c.g; this.col[i3 + 2] = _c.b;
    return i;
  }

  burst(x, y, z, n, colors, speed = 3, o = {}) {
    if (this.lowQuality) n = Math.ceil(n * 0.6);
    const cols = Array.isArray(colors) ? colors : [colors];
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const up = o.up ?? 0.6;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.spawn(x, y, z, Math.cos(a) * s, (up + Math.random() * (1 - up)) * s * 1.2, Math.sin(a) * s,
        (o.life ?? 0.7) * (0.6 + Math.random() * 0.6), (o.size ?? 0.14) * (0.6 + Math.random() * 0.8), cols[k % cols.length], o);
    }
  }

  smoke(x, y, z, dark = true) {
    const c = dark ? (Math.random() < 0.5 ? 0x343a40 : 0x495057) : 0xdee2e6;
    this.spawn(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 0.9 + Math.random() * 0.5, 0,
      1.4, dark ? 0.3 : 0.22, c, { grav: -0.2, drag: 0.8, grow: 0.5, spin: 1 });
  }
  steam(x, y, z) { this.smoke(x, y + 0.1, z, false); }
  sparkle(x, y, z) { this.burst(x, y + 0.3, z, 8, [0xfff3b0, 0xffd43b, 0xffffff], 1.8, { life: 0.6, size: 0.1, grav: 1 }); }
  splat(x, y, z, color, n = 14) {
    this.burst(x, y, z, n, color, 3.5, { life: 0.6, size: 0.14, grav: 12 });
  }
  decal(x, y, z, color, size = 0.6) {
    this.spawn(x, y, z, 0, 0, 0, 4, size, color, { sx: 1, sy: 0.06, sz: 1, grav: 0, drag: 0, spin: 0 });
  }
  coins(x, y, z, n = 8) { this.burst(x, y, z, n, [0xffd43b, 0xfab005, 0xfff3bf], 3, { life: 0.9, size: 0.13, grav: 9, up: 0.8 }); }
  hearts(x, y, z) { this.burst(x, y, z, 6, [0xff4d6d, 0xff8fa3], 1.5, { life: 0.9, size: 0.14, grav: -1, up: 0.9 }); }
  anger(x, y, z) { this.burst(x, y, z, 6, [0xff3b3b, 0xffffff], 1.6, { life: 0.6, size: 0.12, grav: -2, up: 0.9 }); }
  stars(x, y, z) { this.burst(x, y, z, 6, [0xffd43b, 0xffffff], 1.2, { life: 0.8, size: 0.12, grav: 0, up: 0.2 }); }

  flame(x, y, z, flameId, dur = 2.5) {
    const cols = FLAME_COLORS[flameId] || FLAME_COLORS.flame_orange;
    this.emitters.push({ x, y, z, t: 0, dur, acc: 0, rate: this.lowQuality ? 50 : 90, cols });
  }

  update(dt) {
    for (let k = this.emitters.length - 1; k >= 0; k--) {
      const em = this.emitters[k];
      em.t += dt;
      em.acc += em.rate * dt;
      const power = Math.min(1, em.t / 0.3) * (em.t > em.dur - 0.4 ? Math.max(0, (em.dur - em.t) / 0.4) : 1);
      while (em.acc >= 1) {
        em.acc -= 1;
        const col = em.cols[Math.floor(Math.random() * em.cols.length)];
        this.spawn(em.x + (Math.random() - 0.5) * 0.5, em.y, em.z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.8, (5 + Math.random() * 4) * power, (Math.random() - 0.5) * 0.8,
          0.5 + Math.random() * 0.4, 0.28 + Math.random() * 0.2, col, { grav: -1, drag: 0.5, spin: 6 });
      }
      if (em.t >= em.dur) this.emitters.splice(k, 1);
    }
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.kill(i); continue; }
      const i3 = i * 3;
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= d; this.vel[i3 + 2] *= d;
      this.vel[i3 + 1] = this.vel[i3 + 1] * d - this.grav[i] * dt;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.grav[i] > 0 && this.pos[i3 + 1] < 0.93 && Math.abs(this.pos[i3]) < 8.5 && Math.abs(this.pos[i3 + 2]) < 2.9) {
        this.pos[i3 + 1] = 0.93; this.vel[i3 + 1] *= -0.3; this.vel[i3] *= 0.6; this.vel[i3 + 2] *= 0.6;
      } else if (this.pos[i3 + 1] < 0.02) { this.pos[i3 + 1] = 0.02; this.vel[i3 + 1] = 0; }
      this.rot[i3] += this.spin[i3] * dt; this.rot[i3 + 1] += this.spin[i3 + 1] * dt;
      if (this.grow[i]) { const g = 1 + this.grow[i] * dt; this.scl[i3] *= g; this.scl[i3 + 1] *= g; this.scl[i3 + 2] *= g; }
      i++;
    }
    for (let j = 0; j < this.n; j++) {
      const j3 = j * 3;
      const lf = this.life[j] / this.maxLife[j];
      const k = this.shrink[j] ? Math.min(1, lf * 3) : (lf < 0.15 ? lf / 0.15 : 1);
      _p.set(this.pos[j3], this.pos[j3 + 1], this.pos[j3 + 2]);
      _e.set(this.rot[j3], this.rot[j3 + 1], 0);
      _q.setFromEuler(_e);
      _s.set(this.scl[j3] * k, this.scl[j3 + 1] * k, this.scl[j3 + 2] * k);
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(j, _m);
      _c.setRGB(this.col[j3], this.col[j3 + 1], this.col[j3 + 2]);
      this.mesh.setColorAt(j, _c);
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  kill(i) {
    const last = --this.n;
    if (i === last) return;
    const copy3 = (arr) => { arr[i * 3] = arr[last * 3]; arr[i * 3 + 1] = arr[last * 3 + 1]; arr[i * 3 + 2] = arr[last * 3 + 2]; };
    copy3(this.pos); copy3(this.vel); copy3(this.scl); copy3(this.rot); copy3(this.spin); copy3(this.col);
    this.life[i] = this.life[last]; this.maxLife[i] = this.maxLife[last]; this.grav[i] = this.grav[last];
    this.drag[i] = this.drag[last]; this.shrink[i] = this.shrink[last]; this.grow[i] = this.grow[last];
  }
}
