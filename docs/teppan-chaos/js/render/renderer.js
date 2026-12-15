// WebGLRenderer setup, lights, adaptive pixel ratio, resize and the per-frame render.
import * as THREE from 'three';
import { CameraRig } from './cameraRig.js';
import { FX } from './fx.js';
import { WorldView } from './sync.js';
import { ViewModel } from './viewmodel.js';
import { AimArc } from './aim.js';
import { setTexQuality } from './materials.js';

export function detectMobile() {
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
}

export class Renderer {
  constructor(canvas, { quality = 'auto' } = {}) {
    this.mobile = detectMobile();
    this.autoQuality = quality === 'auto'; // only an automatic choice may be lowered at runtime
    this.onQualityDrop = null;
    this.quality = quality === 'auto' ? (this.mobile ? 'low' : 'high') : quality;
    this.canvas = canvas;
    setTexQuality(this.quality);
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: !this.mobile, powerPreference: 'high-performance' });
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.setClearColor(0x2a1d3a);
    this.maxRatio = Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 2);
    this.ratio = this.maxRatio;
    this.gl.setPixelRatio(this.ratio);
    this.gl.shadowMap.enabled = this.quality === 'high';
    this.gl.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x2a1d3a, 40, 80);
    const hemi = new THREE.HemisphereLight(0xfff3e0, 0x5a3a2a, 1.6);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-6, 14, 9);
    sun.target.position.set(0, 0, -1);
    this.scene.add(sun, sun.target);
    if (this.quality === 'high') {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      const sc = sun.shadow.camera;
      sc.left = -13; sc.right = 13; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 40;
      sun.shadow.bias = -0.0015;
    }
    this.sun = sun;
    this.rig = new CameraRig();
    this.fx = new FX(this.scene);
    this.fx.lowQuality = this.quality === 'low';
    this.world = new WorldView(this.scene, this.rig, this.fx, this.quality);
    this.vm = new ViewModel();
    this.world.vm = this.vm;
    this.aim = new AimArc(this.scene);
    this.frameTimes = [];
    this.slowT = 0; this.fastT = 0;
    this.stats = { fps: 0, drawCalls: 0, triangles: 0, pixelRatio: this.ratio, quality: this.quality };
    this.fpsAcc = 0; this.fpsN = 0;
    this.resize();
  }

  resize() {
    const W = window.innerWidth, H = window.innerHeight;
    this.gl.setSize(W, H, false);
    this.canvas.style.width = W + 'px';
    this.canvas.style.height = H + 'px';
    this.rig.resize(W, H);
  }

  setPixelRatio(r) {
    this.ratio = Math.max(0.75, Math.min(this.maxRatio, r));
    this.gl.setPixelRatio(this.ratio);
    this.resize();
    this.stats.pixelRatio = this.ratio;
  }

  dropQuality() {
    this.quality = 'low';
    this.gl.shadowMap.enabled = false;
    this.sun.castShadow = false;
    this.fx.lowQuality = true;
    this.world.quality = 'low';
    this.scene.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.stats.quality = 'low';
    if (this.onQualityDrop) this.onQualityDrop('low');
  }

  /** adaptive quality: drop pixel ratio if frames are slow for 2 s, raise after 5 s of fast frames */
  adapt(realDt) {
    const ms = realDt * 1000;
    this.fpsAcc += realDt; this.fpsN++;
    if (this.fpsAcc >= 0.5) { this.stats.fps = Math.round(this.fpsN / this.fpsAcc); this.fpsAcc = 0; this.fpsN = 0; }
    if (document.hidden) return;
    if (ms > 22) { this.slowT += realDt; this.fastT = 0; } else if (ms < 12) { this.fastT += realDt; this.slowT = 0; } else { this.slowT = 0; this.fastT = 0; }
    if (this.slowT > 2 && this.ratio > 0.75) { this.slowT = 0; this.setPixelRatio(this.ratio - 0.25); }
    // still slow at the lowest pixel ratio: high -> low (shadows and particle extras off now, cheaper meshes from the next build)
    else if (this.slowT > 3 && this.ratio <= 0.75 && this.quality === 'high' && this.autoQuality) { this.slowT = 0; this.dropQuality(); }
    if (this.fastT > 5 && this.ratio < this.maxRatio) { this.fastT = 0; this.setPixelRatio(this.ratio + 0.25); }
  }

  render(state, realDt, alpha, ctx) {
    const rig = this.rig;
    rig.fever = !!(state && state.chaos.fever > 0);
    rig.update(realDt);
    const L = this.world.localChef;
    const fp = rig.fp && !!state && L >= 0 && !!ctx && !!ctx.inDay;
    this.world.fp = fp;
    const dt = ctx && ctx.paused ? 0 : realDt;
    if (fp) {
      const ch = state.chefs[L];
      if (ch) this.vm.setCosmetics(ch.cosmetics, L);
      this.vm.update(rig, dt, ch, ctx);
    }
    if (state) this.world.sync(state, dt, alpha, ctx);
    this.aim.update(fp && ctx ? ctx.aim : null, this.vm, realDt);
    this.gl.info.autoReset = false;
    this.gl.info.reset();
    this.gl.render(this.scene, rig.camera);
    if (fp) {
      this.gl.autoClear = false;
      this.gl.clearDepth();
      this.gl.render(this.vm.scene, rig.camera);
      this.gl.autoClear = true;
    }
    const info = this.gl.info.render;
    this.stats.drawCalls = info.calls;
    this.stats.triangles = info.triangles;
    this.adapt(realDt);
  }
}
