// Palette, cached flat-shaded materials, shared unit geometries and a tiny vertex-colour merge helper.
import * as THREE from 'three';
import { getAtlas, region } from './textures.js';

export const PAL = {
  steel: 0x6f7782, hotSteel: 0x8a5a4a, coldSteel: 0x4a5058, wood: 0xb5713c, woodDark: 0x7a4524, floor: 0x3d2b52,
  floorB: 0x4a3463, wall: 0xffb04a, wallDark: 0xe8892e, lantern: 0xff4f5e, sauce: 0x5a2a12, flameA: 0xff7a1a,
  flameB: 0xffd23f, white: 0xffffff, black: 0x111111, plate: 0xf8f4ec, plateRim: 0x3bc9db, trash: 0x2a2e35,
  noren: 0x2b59c3, gold: 0xffc93c, night: 0x1b2450, moon: 0xfff3b0, red: 0xe03131, green: 0x51cf66,
};
export const CHEF_COLORS = [0xff4d6d, 0x3bc9db, 0x8ce99a, 0xffd43b];

const matCache = new Map();
/** cached MeshLambertMaterial per colour/options */
export function mat(color, o = {}) {
  const key = `${color}|${o.emissive || 0}|${o.ei || 0}|${o.vc ? 1 : 0}|${o.opacity ?? 1}|${o.side || 0}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({
      color, flatShading: true, vertexColors: !!o.vc,
      emissive: o.emissive || 0x000000, emissiveIntensity: o.ei ?? 1,
      transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1, side: o.side || THREE.FrontSide,
    });
    matCache.set(key, m);
  }
  return m;
}
export const VC = () => mat(0xffffff, { vc: true });
export function basic(color, o = {}) {
  const key = `basic|${color}|${o.opacity ?? 1}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1, depthWrite: (o.opacity ?? 1) >= 1 });
    matCache.set(key, m);
  }
  return m;
}

// Shared unit geometries (scale per mesh)
export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 10, 8),
  hemi: new THREE.SphereGeometry(0.5, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  cyl6: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
  cone: new THREE.ConeGeometry(0.5, 1, 8),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  disc: new THREE.CircleGeometry(0.5, 20),
  plane: new THREE.PlaneGeometry(1, 1),
};

// ---------------------------------------------------------------- merge helper
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * Part spec: {g: geometry, c: hex colour, p:[x,y,z], r:[rx,ry,rz], s:[sx,sy,sz] | number}
 * Returns one non-indexed BufferGeometry with position/normal/color attributes.
 */
export function merge(parts) {
  const pos = [], nor = [], col = [];
  for (const part of parts) {
    const g = part.g.index ? part.g.toNonIndexed() : part.g;
    _p.set(...(part.p || [0, 0, 0]));
    _e.set(...(part.r || [0, 0, 0]));
    _q.setFromEuler(_e);
    const sc = part.s == null ? 1 : part.s;
    if (typeof sc === 'number') _s.set(sc, sc, sc); else _s.set(...sc);
    _m.compose(_p, _q, _s);
    const gg = g.clone().applyMatrix4(_m);
    _c.setHex(part.c);
    const pa = gg.attributes.position.array, na = gg.attributes.normal.array;
    for (let i = 0; i < pa.length; i += 3) {
      pos.push(pa[i], pa[i + 1], pa[i + 2]);
      nor.push(na[i], na[i + 1], na[i + 2]);
      col.push(_c.r, _c.g, _c.b);
    }
    gg.dispose();
    if (g !== part.g) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

/** a mesh from merged parts with the shared vertex-colour material (or a given material) */
export function mergedMesh(parts, material) {
  return new THREE.Mesh(merge(parts), material || VC());
}

export function hexLerp(a, b, t, out = new THREE.Color()) {
  _c.setHex(a);
  out.setHex(b);
  return out.lerpColors(_c, out, Math.max(0, Math.min(1, t)));
}

// ---------------------------------------------------------------- atlas materials
// One shared CanvasTexture atlas; geometry carries `uv` (unwrapped, may exceed 0..1 to tile) and `uvRect`
// (x, y, w, h of the atlas region). The shader wraps the uv inside the region. Colour = vertex colour x texture.
let texQuality = 'high';
export function setTexQuality(q) { texQuality = q; }
function patchAtlas(m) {
  m.map = getAtlas(texQuality);
  m.onBeforeCompile = (sh) => {
    // wrap the uv inside the atlas region. Plain implicit-LOD sampling (cheapest everywhere); at the 1-px wrap
    // seams the GPU picks a tiny mip, which is the region's own average colour (regions are power-of-two aligned
    // and only light, uniform cells border the tile regions).
    sh.vertexShader = sh.vertexShader
      .replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nattribute vec4 uvRect;\nvarying vec4 vUvRect;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvRect = uvRect;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\nvarying vec4 vUvRect;')
      .replace('#include <map_fragment>', `
        diffuseColor *= texture2D(map, vUvRect.xy + vec2(fract(vMapUv.x), 1.0 - fract(vMapUv.y)) * vUvRect.zw);
      `);
  };
  m.customProgramCacheKey = () => 'atlas2';
  return m;
}
/** atlas Lambert material. Shared unless o.unique (per-object emissive / colour tint). */
export function atlasMat(o = {}) {
  const key = `atlas|${o.basic ? 1 : 0}|${o.alphaTest || 0}|${o.side || 0}`;
  if (!o.unique && matCache.has(key)) return matCache.get(key);
  const P = { vertexColors: true, color: o.color ?? 0xffffff, side: o.side || THREE.FrontSide, alphaTest: o.alphaTest || 0 };
  const m = patchAtlas(o.basic ? new THREE.MeshBasicMaterial(P) : new THREE.MeshLambertMaterial({ ...P, flatShading: true, emissive: 0x000000 }));
  if (!o.unique) matCache.set(key, m);
  return m;
}

// default world size of one texture repeat per tile region
const TILE_SIZE = { wood: 1.6, planks: 3.2, plaster: 3, fabric: 0.8, tiles: 2.4, noise: 3, steel: 2 };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
const _box = new THREE.Box3();

/**
 * Like merge(), plus `uv` and `uvRect` for the atlas material. Extra part fields:
 *   t: atlas region name (default 'noise'), ts: world size of one repeat (tile regions),
 *   sub: [u0, v0, u1, v1] sub-rectangle of a decal region, uvg: use the geometry's own uv (scaled by rep [u, v])
 *   on tile regions, grain: 'x' | 'y' | 'z' world axis that the texture's u follows (default: the part's long axis).
 */
export function mergeT(parts) {
  const pos = [], nor = [], col = [], uvs = [], rect = [];
  let seed = 1;
  for (const part of parts) {
    const g = part.g.index ? part.g.toNonIndexed() : part.g;
    _p.set(...(part.p || [0, 0, 0]));
    _e.set(...(part.r || [0, 0, 0]));
    _q.setFromEuler(_e);
    const sc = part.s == null ? 1 : part.s;
    if (typeof sc === 'number') _s.set(sc, sc, sc); else _s.set(...sc);
    _m.compose(_p, _q, _s);
    const gg = g.clone().applyMatrix4(_m);
    _c.setHex(part.c);
    const name = part.t || 'noise';
    const reg = region(name);
    const pa = gg.attributes.position.array, na = gg.attributes.normal.array;
    const n = pa.length / 3;
    for (let i = 0; i < pa.length; i += 3) {
      pos.push(pa[i], pa[i + 1], pa[i + 2]);
      nor.push(na[i], na[i + 1], na[i + 2]);
      col.push(_c.r, _c.g, _c.b);
      rect.push(reg.r[0], reg.r[1], reg.r[2], reg.r[3]);
    }
    if (reg.tile && !part.uvg) {
      // box projection per triangle on the dominant axis, u along the part's long axis (wood grain follows beams)
      gg.computeBoundingBox(); _box.copy(gg.boundingBox);
      const ex = _box.max.x - _box.min.x, ey = _box.max.y - _box.min.y, ez = _box.max.z - _box.min.z;
      const ts = part.ts || TILE_SIZE[name] || 2;
      seed = (seed * 16807) % 2147483647;
      const ou = (seed % 1000) / 1000, ov = ((seed / 1000) % 1000) / 1000;
      const ax = { x: 0, y: 1, z: 2 };
      for (let t = 0; t < n; t += 3) {
        _a.fromArray(pa, t * 3 + 3).sub(_b.fromArray(pa, t * 3));
        _n.fromArray(pa, t * 3 + 6).sub(_b);
        _n.crossVectors(_a, _n);
        const anx = Math.abs(_n.x), any = Math.abs(_n.y), anz = Math.abs(_n.z);
        let A, B; // plane axes (indices), A gets u
        if (anx >= any && anx >= anz) { A = 2; B = 1; if (ey > ez) { A = 1; B = 2; } }
        else if (any >= anz) { A = 0; B = 2; if (ez > ex) { A = 2; B = 0; } }
        else { A = 0; B = 1; if (ey > ex) { A = 1; B = 0; } }
        if (part.grain) { const G = ax[part.grain]; if (G === B) { B = A; A = G; } else if (G !== A) { /* grain along the normal: keep */ } }
        for (let k = 0; k < 3; k++) { const o = (t + k) * 3; uvs.push(pa[o + A] / ts + ou, pa[o + B] / ts + ov); }
      }
    } else {
      const ua = gg.attributes.uv ? gg.attributes.uv.array : null;
      const sub = part.sub || [0, 0, 1, 1], rep = part.rep || [1, 1];
      for (let i = 0; i < n; i++) {
        let u = ua ? ua[i * 2] : 0.5, v = ua ? ua[i * 2 + 1] : 0.5;
        if (reg.tile) { uvs.push(u * rep[0], v * rep[1]); continue; }
        u = Math.min(0.996, Math.max(0.004, u)); v = Math.min(0.996, Math.max(0.004, v));
        uvs.push(sub[0] + u * (sub[2] - sub[0]), sub[1] + v * (sub[3] - sub[1]));
      }
    }
    gg.dispose();
    if (g !== part.g) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  out.setAttribute('uvRect', new THREE.Float32BufferAttribute(rect, 4));
  out.computeBoundingSphere();
  return out;
}
/** mesh from mergeT parts with the shared atlas material (or a given one) */
export function atlasMesh(parts, material) { return new THREE.Mesh(mergeT(parts), material || atlasMat()); }
