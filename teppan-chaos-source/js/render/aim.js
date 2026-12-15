// First-person aim arc: a dotted throw parabola from the hand to the drop target while carrying food or a plate.
import * as THREE from 'three';
import { arc } from './anim.js';

const N = 18;
const _m = new THREE.Matrix4();
const _from = new THREE.Vector3(), _p = new THREE.Vector3();

export class AimArc {
  constructor(scene) {
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false });
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6), this.mat, N);
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 10;
    this.dots.visible = false;
    scene.add(this.dots);
    this.t = 0;
  }

  /** aim: {to: Vector3, color, h} or null; vm: ViewModel (hand position) */
  update(aim, vm, dt) {
    if (!aim || !vm.handWorld(_from)) { this.dots.visible = false; return; }
    this.t += dt;
    this.dots.visible = true;
    this.mat.color.setHex(aim.color);
    const to = aim.to, h = aim.h ?? 1.6;
    const off = (this.t * 1.6) % 1;
    for (let i = 0; i < N; i++) {
      const k = (i + off) / N;
      _p.set(_from.x + (to.x - _from.x) * k, _from.y + (to.y - _from.y) * k + arc(k, h), _from.z + (to.z - _from.z) * k);
      const s = 0.07 + 0.05 * k;
      _m.makeScale(s, s, s).setPosition(_p);
      this.dots.setMatrixAt(i, _m);
    }
    this.dots.instanceMatrix.needsUpdate = true;
  }
}
