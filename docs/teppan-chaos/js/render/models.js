// Procedural low-poly model factories (no model files). Front of every character faces +z.
import * as THREE from 'three';
import { GEO, mat, merge, mergedMesh, PAL, CHEF_COLORS, mergeT, atlasMat, atlasMesh } from './materials.js';
import { region } from './textures.js';
import { ING } from '../config.js';

const PI = Math.PI;
const torusArc = (r, t, arc, rs = 4, ts = 10) => new THREE.TorusGeometry(r, t, rs, ts, arc);
const TORUS = {
  ring: new THREE.TorusGeometry(0.5, 0.08, 5, 14),
  mouth: torusArc(0.1, 0.028, PI, 4, 8),
  shrimp: torusArc(0.2, 0.09, PI * 1.35, 6, 9),
  thin: new THREE.TorusGeometry(0.5, 0.05, 4, 14),
};

// ---------------------------------------------------------------- cosmetics
export const APRONS = {
  apron_white: [0xf8f9fa], apron_red: [0xe03131], apron_blue: [0x1c7ed6],
  apron_stripes: [0xff6b6b, 0xffffff], apron_galaxy: [0x2b1055],
};

/** hat parts relative to the top of the head (y = 0). Returns {parts, glow:[parts]} */
export function hatParts(id) {
  const W = 0xffffff;
  switch (id) {
    case 'hat_tall':
      return { parts: [
        { g: GEO.cyl, c: W, p: [0, 0.05, 0], s: [0.62, 0.14, 0.62] },
        { g: GEO.cyl, c: W, p: [0, 0.45, 0], s: [0.5, 0.75, 0.5] },
        { g: GEO.sphere, c: W, p: [0, 0.9, 0], s: [0.72, 0.38, 0.72] },
      ] };
    case 'hat_headband':
      return { parts: [
        { g: TORUS.ring, c: 0xff3b6b, p: [0, -0.12, 0], r: [PI / 2, 0, 0], s: [0.7, 0.7, 1.4] },
        { g: GEO.box, c: 0xff3b6b, p: [0, -0.12, -0.36], r: [0.6, 0, 0], s: [0.06, 0.22, 0.05] },
        { g: GEO.hemi, c: 0x4a2c1a, p: [0, -0.15, 0], s: [0.66, 0.32, 0.66] },
      ] };
    case 'hat_bandana':
      return { parts: [
        { g: GEO.hemi, c: 0xc92a2a, p: [0, -0.16, 0], s: [0.74, 0.5, 0.74] },
        { g: GEO.sphere, c: 0xffffff, p: [0.12, 0.05, 0.25], s: 0.07 },
        { g: GEO.sphere, c: 0xffffff, p: [-0.15, 0.08, 0.2], s: 0.06 },
        { g: GEO.cone, c: 0xc92a2a, p: [0, -0.05, -0.38], r: [-1.9, 0, 0], s: [0.12, 0.3, 0.06] },
        { g: GEO.cone, c: 0xc92a2a, p: [0.08, -0.1, -0.4], r: [-2.2, 0.4, 0], s: [0.1, 0.26, 0.06] },
      ] };
    case 'hat_cone':
      return { parts: [
        { g: GEO.box, c: 0xff6b00, p: [0, -0.05, 0], s: [0.72, 0.06, 0.72] },
        { g: GEO.cone, c: 0xff6b00, p: [0, 0.38, 0], s: [0.52, 0.85, 0.52] },
        { g: GEO.cyl, c: 0xffffff, p: [0, 0.38, 0], s: [0.37, 0.12, 0.37] },
      ] };
    case 'hat_propeller':
      return { parts: [
        { g: GEO.hemi, c: 0x4dabf7, p: [0, -0.14, 0], s: [0.7, 0.45, 0.7] },
        { g: GEO.hemi, c: 0xffd43b, p: [0, -0.13, 0], r: [0, 0.6, 0], s: [0.71, 0.46, 0.35] },
        { g: GEO.cyl, c: 0xff6b6b, p: [0, 0.16, 0], s: [0.04, 0.14, 0.04] },
        { g: GEO.box, c: 0xff6b6b, p: [0, 0.23, 0], s: [0.62, 0.02, 0.1] },
        { g: GEO.box, c: 0x51cf66, p: [0, 0.235, 0], r: [0, PI / 2, 0], s: [0.62, 0.02, 0.1] },
      ] };
    case 'hat_viking':
      return { parts: [
        { g: GEO.hemi, c: 0xadb5bd, p: [0, -0.15, 0], s: [0.76, 0.55, 0.76] },
        { g: GEO.cyl, c: 0x8d6e3f, p: [0, -0.13, 0], s: [0.78, 0.08, 0.78] },
        { g: GEO.cone, c: 0xfff3d6, p: [0.42, 0.12, 0], r: [0, 0, -0.9], s: [0.14, 0.42, 0.14] },
        { g: GEO.cone, c: 0xfff3d6, p: [-0.42, 0.12, 0], r: [0, 0, 0.9], s: [0.14, 0.42, 0.14] },
      ] };
    case 'hat_crown': {
      const parts = [{ g: GEO.cyl, c: PAL.gold, p: [0, 0.03, 0], s: [0.6, 0.18, 0.6] }];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * PI * 2;
        parts.push({ g: GEO.cone, c: PAL.gold, p: [Math.sin(a) * 0.26, 0.2, Math.cos(a) * 0.26], s: [0.12, 0.2, 0.12] });
        parts.push({ g: GEO.sphere, c: i % 2 ? 0xe03131 : 0x3bc9db, p: [Math.sin(a) * 0.3, 0.03, Math.cos(a) * 0.3], s: 0.07 });
      }
      return { parts };
    }
    case 'hat_volcano':
      return {
        parts: [
          { g: GEO.cone, c: 0x6b3e26, p: [0, 0.3, 0], s: [0.7, 0.7, 0.7] },
          { g: GEO.box, c: 0x4a2a18, p: [0, 0.05, 0], s: [0.7, 0.08, 0.7] },
        ],
        glow: [{ g: GEO.cone, c: 0xff7a1a, p: [0, 0.6, 0], s: [0.22, 0.25, 0.22] }, { g: GEO.sphere, c: 0xffd23f, p: [0, 0.72, 0], s: 0.14 }],
      };
    case 'hat_toque':
    default:
      return { parts: [
        { g: GEO.cyl, c: W, p: [0, 0.06, 0], s: [0.62, 0.16, 0.62] },
        { g: GEO.cyl, c: W, p: [0, 0.22, 0], s: [0.56, 0.3, 0.56] },
        { g: GEO.sphere, c: W, p: [0, 0.45, 0], s: [0.78, 0.42, 0.78] },
        { g: GEO.sphere, c: 0xf1f3f5, p: [0.18, 0.5, 0.05], s: [0.4, 0.3, 0.4] },
      ] };
  }
}

export function spatulaParts(id) {
  const blade = { steel: 0xced4da, wood: 0xc68642, neon: 0x111111, fish: 0xadb5bd, gold: PAL.gold }[id.replace('spat_', '')] || 0xced4da;
  const handle = id === 'spat_gold' ? 0xb8860b : id === 'spat_wood' ? 0x8b5a2b : 0x343a40;
  const parts = [
    { g: GEO.cyl, c: handle, p: [0, 0, 0.18], r: [PI / 2, 0, 0], s: [0.06, 0.42, 0.06] },
    { g: GEO.box, c: blade, p: [0, -0.02, 0.5], r: [0.25, 0, 0], s: [0.3, 0.03, 0.34] },
  ];
  const glow = [];
  if (id === 'spat_fish') {
    parts.push({ g: GEO.cone, c: blade, p: [0, -0.06, 0.72], r: [PI / 2 + 0.25, 0, 0], s: [0.26, 0.16, 0.05] });
    parts.push({ g: GEO.sphere, c: 0x111111, p: [0.08, 0.0, 0.45], s: 0.04 });
  }
  if (id === 'spat_neon') glow.push({ g: GEO.box, c: 0x39ff14, p: [0, -0.02, 0.5], r: [0.25, 0, 0], s: [0.32, 0.035, 0.36] });
  return { parts, glow };
}

const glowMat = (c) => mat(c, { emissive: c, ei: 1.2 });

/** build a group of {mesh (vertex colours)} + optional glow mesh */
function buildCosmetic(spec) {
  const g = new THREE.Group();
  if (spec.parts.length) g.add(mergedMesh(spec.parts));
  if (spec.glow && spec.glow.length) {
    for (const p of spec.glow) {
      const m = new THREE.Mesh(merge([{ ...p, c: 0xffffff }]), glowMat(p.c));
      g.add(m);
    }
  }
  return g;
}

// ---------------------------------------------------------------- faces
// A face is a patch of a slightly larger sphere over the front of the head, textured from the atlas
// (eyes with whites and pupils, brows, mouth). Expressions swap the patch's atlas region (no extra draw call).
const FACE_GEO = new THREE.SphereGeometry(0.5, 8, 6, PI / 2 - PI * 0.27, PI * 0.54, PI * 0.25, PI * 0.5);
const FACE_VERTS = FACE_GEO.toNonIndexed().attributes.position.count;
function facePart(hx, hy, hz, sx, sy, sz) {
  return { g: FACE_GEO, c: 0xffffff, p: [hx, hy, hz], s: [sx * 1.05, sy * 1.05, sz * 1.06], t: 'face_neutral' };
}
/** set the expression of a character mesh built with a face patch (userData.faceStart) */
export function setFace(u, key) {
  if (u.face === key || u.faceStart == null) return;
  u.face = key;
  const attr = u.torso.geometry.attributes.uvRect, a = attr.array, r = region('face_' + key).r;
  for (let i = u.faceStart; i < u.faceStart + FACE_VERTS; i++) a.set(r, i * 4);
  attr.needsUpdate = true;
}
const TORSO_GEO = new THREE.CylinderGeometry(0.4, 0.5, 1, 10);
export const ARM_GEO = new THREE.CylinderGeometry(0.5, 0.42, 1, 7);

// ---------------------------------------------------------------- chef
const CHEF_HAIR = [0x2b1d0e, 0x1a1a1a, 0xa0522d, 0x5c3a1e];
export function makeChef(cos, colorIdx = 0, opts = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = [0xffd8b5, 0xe0ac69, 0xf1c27d, 0xc68642][colorIdx % 4];
  const hair = CHEF_HAIR[colorIdx % 4];
  const accent = CHEF_COLORS[colorIdx % CHEF_COLORS.length];
  const torsoParts = [
    { g: GEO.cyl, c: 0x2b2d42, p: [-0.17, 0.3, 0], s: [0.22, 0.6, 0.22], t: 'fabric' },
    { g: GEO.cyl, c: 0x2b2d42, p: [0.17, 0.3, 0], s: [0.22, 0.6, 0.22], t: 'fabric' },
    { g: GEO.sphere, c: 0x212529, p: [-0.17, 0.04, 0.06], s: [0.24, 0.14, 0.34] },
    { g: GEO.sphere, c: 0x212529, p: [0.17, 0.04, 0.06], s: [0.24, 0.14, 0.34] },
    { g: TORSO_GEO, c: 0xf8f9fa, p: [0, 1.05, 0], s: [0.86, 0.95, 0.74], t: 'fabric' },
    { g: GEO.sphere, c: 0xf8f9fa, p: [0, 1.5, 0], s: [0.8, 0.34, 0.7], t: 'fabric' },
    // double-breasted buttons
    ...[[-0.1, 1.38], [0.1, 1.38], [-0.1, 1.22], [0.1, 1.22]].map(([x, y]) => ({ g: GEO.sphere, c: 0x343a40, p: [x, y, 0.33], s: 0.06 })),
    { g: TORUS.ring, c: accent, p: [0, 1.66, 0], r: [PI / 2, 0, 0], s: [0.5, 0.42, 1.4], t: 'fabric' },
    { g: GEO.cone, c: accent, p: [0, 1.55, 0.3], r: [PI, 0, 0], s: [0.22, 0.2, 0.05], t: 'fabric' },
    { g: GEO.sphere, c: skin, p: [0, 1.98, 0], s: [0.62, 0.6, 0.6] },
    { g: GEO.sphere, c: skin, p: [0, 1.93, 0.31], s: [0.12, 0.11, 0.12] },
    { g: GEO.sphere, c: skin, p: [-0.31, 1.98, 0], s: [0.1, 0.16, 0.1] },
    { g: GEO.sphere, c: skin, p: [0.31, 1.98, 0], s: [0.1, 0.16, 0.1] },
    { g: GEO.sphere, c: hair, p: [0, 2.05, -0.1], s: [0.64, 0.5, 0.5] },
    { g: GEO.sphere, c: hair, p: [-0.27, 1.95, -0.06], s: [0.1, 0.24, 0.24] },
    { g: GEO.sphere, c: hair, p: [0.27, 1.95, -0.06], s: [0.1, 0.24, 0.24] },
  ];
  if (colorIdx % 4 === 1) torsoParts.push({ g: GEO.sphere, c: hair, p: [0, 1.83, 0.31], s: [0.26, 0.07, 0.07] });
  if (colorIdx % 4 === 3) torsoParts.push({ g: GEO.sphere, c: hair, p: [0, 1.74, 0.25], s: [0.3, 0.16, 0.14] });
  // apron (wraps front and sides; visible as side panels from behind) + bow on the back
  const ap = APRONS[cos.apron] || APRONS.apron_white;
  const apronGeo = new THREE.CylinderGeometry(0.44, 0.47, 1, 12, 1, true, -PI * 0.62, PI * 1.24);
  if (ap.length === 2) {
    for (let i = 0; i < 4; i++) torsoParts.push({ g: apronGeo, c: ap[i % 2], p: [0, 0.55 + i * 0.2, 0], s: [1, 0.2, 1], t: 'fabric' });
  } else torsoParts.push({ g: apronGeo, c: ap[0], p: [0, 0.85, 0], s: [1, 0.8, 1], t: 'fabric' });
  if (cos.apron === 'apron_galaxy') {
    const stars = [[0.2, 0.7], [-0.25, 0.95], [0.05, 1.1], [-0.1, 0.6], [0.3, 1.0], [-0.33, 0.75]];
    for (const [x, y] of stars) torsoParts.push({ g: GEO.ico, c: 0xfff3b0, p: [x, y, Math.sqrt(Math.max(0, 0.22 - x * x)) + 0.03], s: 0.06 });
  }
  const tieC = ap[0] === 0xf8f9fa ? 0xdee2e6 : ap[0];
  torsoParts.push({ g: GEO.box, c: tieC, p: [0, 1.2, -0.36], s: [0.7, 0.07, 0.06], t: 'fabric' });
  torsoParts.push({ g: GEO.sphere, c: tieC, p: [-0.1, 1.2, -0.39], s: [0.18, 0.12, 0.06], t: 'fabric' });
  torsoParts.push({ g: GEO.sphere, c: tieC, p: [0.1, 1.2, -0.39], s: [0.18, 0.12, 0.06], t: 'fabric' });
  torsoParts.push({ g: GEO.box, c: tieC, p: [0.05, 1.05, -0.38], r: [0, 0, 0.3], s: [0.05, 0.25, 0.04], t: 'fabric' });
  // the hat is merged into the body mesh (one draw call); only glowing hat parts stay separate
  const hs = hatParts(cos.hat);
  for (const hp of hs.parts) {
    const pp = hp.p || [0, 0, 0];
    torsoParts.push({ ...hp, p: [pp[0], pp[1] + 2.22, pp[2]], t: hp.t || 'fabric' });
  }
  torsoParts.push(facePart(0, 1.98, 0, 0.62, 0.6, 0.6));
  const geo = mergeT(torsoParts);
  const torso = new THREE.Mesh(geo, atlasMat({ alphaTest: 0.5 }));
  body.add(torso);

  const hat = buildCosmetic({ parts: [], glow: hs.glow });
  hat.position.set(0, 2.22, 0);
  body.add(hat);

  const mkArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.46 * side, 1.5, 0.02);
    const arm = atlasMesh([
      { g: ARM_GEO, c: 0xf8f9fa, p: [0, -0.28, 0], s: [0.22, 0.6, 0.22], t: 'fabric' },
      { g: GEO.cyl, c: accent, p: [0, -0.52, 0], s: [0.2, 0.08, 0.2], t: 'fabric' },
      { g: GEO.sphere, c: skin, p: [0, -0.64, 0], s: 0.18 },
    ]);
    pivot.add(arm);
    return pivot;
  };
  const armR = mkArm(-1); // chef's right hand is on -x when facing +z
  const armL = mkArm(1);
  body.add(armR, armL);
  const spat = buildCosmetic(spatulaParts(cos.spatula));
  spat.position.set(0, -0.64, 0.05);
  spat.rotation.x = -PI / 2;
  armR.add(spat);
  const flameC = cos.flame;

  root.userData = { body, torso, hat, armR, armL, spat, accent, flameC, faceStart: geo.attributes.position.count - FACE_VERTS, face: 'neutral', colorIdx, arm: { kind: 'chef', skin, accent } };
  setFace(root.userData, 'focus');
  if (opts.shadow) torso.castShadow = true; // body only (draw-call budget)
  return root;
}

export function setChefCosmetics(chef, cos) {
  const u = chef.userData;
  const rebuilt = makeChef(cos, u.colorIdx ?? CHEF_COLORS.indexOf(u.accent));
  const nu = rebuilt.userData;
  const replace = (oldO, newO) => { const p = oldO.parent; p.add(newO); newO.position.copy(oldO.position); newO.rotation.copy(oldO.rotation); p.remove(oldO); };
  nu.torso.castShadow = u.torso.castShadow;
  replace(u.torso, nu.torso); u.torso = nu.torso; u.faceStart = nu.faceStart; u.face = nu.face;
  replace(u.hat, nu.hat); u.hat = nu.hat;
  replace(u.spat, nu.spat); u.spat = nu.spat;
  u.flameC = cos.flame;
}

// ---------------------------------------------------------------- customers
const TYPE_SHIRT = { grump: 0x868e96, critic: 0x343a40, influencer: 0xf06595, napper: 0xf1f3f5, fan: 0xff922b };
const HAIR = [0x2b1d0e, 0x5c3a1e, 0xd9a441, 0x1a1a1a, 0xa0522d, 0x7048e8, 0xe8590c, 0xf1f3f5];
const PANTS = [0x343a40, 0x364fc7, 0x5c3d2e, 0x495057, 0x2b8a3e];
const HAT_C = [0xe03131, 0x1c7ed6, 0xfab005, 0x2b8a3e, 0x862e9c, 0x212529];
const HAIR_STYLES = ['short', 'bob', 'bun', 'spiky', 'afro', 'ponytail', 'bald', 'mohawk', 'cap', 'beanie', 'bucket', 'long'];
const hash = (n, k) => { let x = (n * 374761393 + k * 668265263) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

/** hair / hat parts around a head centred at y = 1.88 (r ~0.31). Leaves the face patch open. */
function hairParts(style, hair, id) {
  const P = [];
  const cap = (z = -0.07, y = 1.98, sy = 0.55) => P.push({ g: GEO.sphere, c: hair, p: [0, y, z], s: [0.67, sy, 0.62] });
  const hatC = HAT_C[Math.floor(hash(id, 9) * HAT_C.length)];
  switch (style) {
    case 'bob': cap(); for (const sx of [-1, 1]) P.push({ g: GEO.sphere, c: hair, p: [sx * 0.26, 1.8, -0.06], s: [0.2, 0.46, 0.44] }); break;
    case 'bun': cap(); P.push({ g: GEO.sphere, c: hair, p: [0, 2.22, -0.14], s: 0.26 }); break;
    case 'spiky': cap(-0.08, 1.96); for (let i = 0; i < 5; i++) P.push({ g: GEO.cone, c: hair, p: [(i - 2) * 0.1, 2.16, -0.06 - Math.abs(i - 2) * 0.03], r: [-0.3, 0, (i - 2) * -0.3], s: [0.14, 0.28, 0.14] }); break;
    case 'afro': P.push({ g: GEO.ico, c: hair, p: [0, 2.06, -0.18], s: [0.9, 0.8, 0.82] }); break;
    case 'ponytail': cap(); P.push({ g: GEO.sphere, c: hair, p: [0, 1.95, -0.33], s: [0.16, 0.16, 0.16] }, { g: GEO.cone, c: hair, p: [0, 1.72, -0.38], r: [0.25, 0, 0], s: [0.18, 0.42, 0.14] }); break;
    case 'bald': for (const sx of [-1, 1]) P.push({ g: GEO.sphere, c: hair, p: [sx * 0.27, 1.92, -0.08], s: [0.12, 0.2, 0.3] }); break;
    case 'mohawk': cap(-0.1, 1.95, 0.42); P.push({ g: GEO.box, c: hair === 0x1a1a1a ? 0x37b24d : hair, p: [0, 2.2, -0.08], s: [0.07, 0.2, 0.5] }); break;
    case 'long': cap(); P.push({ g: GEO.sphere, c: hair, p: [0, 1.74, -0.14], s: [0.66, 0.72, 0.4] }); break;
    case 'cap':
      cap(-0.07, 1.95, 0.5);
      P.push({ g: GEO.hemi, c: hatC, p: [0, 2.02, -0.02], s: [0.68, 0.42, 0.66], t: 'fabric' }, { g: GEO.box, c: hatC, p: [0, 2.03, 0.36], r: [-0.15, 0, 0], s: [0.42, 0.03, 0.26], t: 'fabric' });
      break;
    case 'beanie':
      P.push({ g: GEO.hemi, c: hatC, p: [0, 2.0, -0.02], s: [0.68, 0.56, 0.66], t: 'fabric' }, { g: TORUS.ring, c: hatC, p: [0, 2.02, -0.02], r: [PI / 2 + 0.12, 0, 0], s: [0.62, 0.62, 1.4], t: 'fabric' }, { g: GEO.sphere, c: 0xffffff, p: [0, 2.3, -0.04], s: 0.13, t: 'fabric' });
      break;
    case 'bucket':
      cap(-0.07, 1.96, 0.5);
      P.push({ g: GEO.cyl, c: hatC, p: [0, 2.12, -0.02], s: [0.6, 0.22, 0.6], t: 'fabric' }, { g: GEO.cyl, c: hatC, p: [0, 2.03, -0.02], r: [0.12, 0, 0], s: [0.92, 0.03, 0.92], t: 'fabric' });
      break;
    case 'short': default: cap(); break;
  }
  return P;
}

export function makeCustomer(c) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const id = c.id | 0;
  const shirt = TYPE_SHIRT[c.type] || c.shirt;
  const skin = c.skin;
  const hair = HAIR[Math.floor(hash(id, 1) * HAIR.length)];
  const sc = c.type === 'kid' ? 0.9 : 1.2;
  // body shape: slim / regular / round
  const shape = c.type === 'kid' ? 1 : [0.86, 1, 1.16][Math.floor(hash(id, 2) * 3)];
  const bw = shape, pants = PANTS[Math.floor(hash(id, 3) * PANTS.length)];
  const parts = [
    { g: GEO.cyl, c: pants, p: [0, 0.86, 0], s: [0.78 * bw, 0.18, 0.64 * bw], t: 'fabric' },
    { g: TORSO_GEO, c: shirt, p: [0, 1.17, 0], s: [0.8 * bw, 0.66, 0.64 * bw], t: 'fabric' },
    { g: GEO.sphere, c: shirt, p: [0, 1.5, 0], s: [0.74 * bw, 0.3, 0.6 * bw], t: 'fabric' },
    { g: GEO.cyl, c: skin, p: [0, 1.62, 0], s: [0.22, 0.14, 0.22] },
    { g: GEO.sphere, c: skin, p: [0, 1.88, 0], s: [0.62, 0.6, 0.58] },
    { g: GEO.sphere, c: skin, p: [0, 1.83, 0.3], s: [0.11, 0.1, 0.11] },
    { g: GEO.sphere, c: skin, p: [-0.31, 1.88, 0], s: [0.1, 0.15, 0.1] },
    { g: GEO.sphere, c: skin, p: [0.31, 1.88, 0], s: [0.1, 0.15, 0.1] },
  ];
  const style = HAIR_STYLES[Math.floor(hash(id, 4) * HAIR_STYLES.length)];
  const glasses = hash(id, 5) < 0.3;
  let glassesC = [0x212529, 0xe03131, 0x1c7ed6, 0xfab005][Math.floor(hash(id, 6) * 4)];
  switch (c.type) {
    case 'grump':
      parts.push(...hairParts('bald', 0xadb5bd, id));
      parts.push({ g: GEO.sphere, c: 0xadb5bd, p: [-0.08, 1.78, 0.3], r: [0, 0, 0.3], s: [0.18, 0.07, 0.08] }, { g: GEO.sphere, c: 0xadb5bd, p: [0.08, 1.78, 0.3], r: [0, 0, -0.3], s: [0.18, 0.07, 0.08] });
      glassesC = 0x495057;
      break;
    case 'fan':
      parts.push(...hairParts('short', hair, id));
      parts.push({ g: TORUS.ring, c: 0xe03131, p: [0, 2.03, -0.02], r: [PI / 2 + 0.12, 0, 0], s: [0.64, 0.6, 1.2], t: 'fabric' });
      parts.push({ g: GEO.box, c: 0xffffff, p: [0, 2.06, 0.29], r: [-0.3, 0, 0], s: [0.12, 0.1, 0.03] });
      parts.push({ g: GEO.box, c: 0xffffff, p: [0, 1.2, 0.3 * bw + 0.02], s: [0.22, 0.28, 0.02] });
      parts.push({ g: GEO.box, c: 0xe03131, p: [0, 1.2, 0.3 * bw + 0.03], s: [0.06, 0.2, 0.02] });
      break;
    case 'kid':
      parts.push({ g: GEO.hemi, c: 0xfcc419, p: [0, 1.97, 0], s: [0.66, 0.42, 0.64], t: 'fabric' });
      parts.push({ g: GEO.hemi, c: 0x4dabf7, p: [0, 1.97, 0], r: [0, 0.8, 0], s: [0.67, 0.43, 0.3], t: 'fabric' });
      parts.push({ g: GEO.box, c: 0xfcc419, p: [0, 1.99, 0.32], r: [0.2, 0, 0], s: [0.4, 0.03, 0.22], t: 'fabric' });
      parts.push({ g: GEO.cyl, c: 0xe03131, p: [0, 2.22, 0], s: [0.03, 0.12, 0.03] });
      break;
    case 'critic':
      parts.push(...hairParts('short', 0x868e96, id));
      parts.push({ g: GEO.cyl, c: 0x7b2d26, p: [0.04, 2.13, -0.02], r: [0, 0, 0.2], s: [0.68, 0.1, 0.68], t: 'fabric' });
      parts.push({ g: GEO.sphere, c: 0x7b2d26, p: [0.06, 2.17, -0.02], r: [0, 0, 0.2], s: [0.62, 0.16, 0.62], t: 'fabric' });
      parts.push({ g: TORUS.thin, c: PAL.gold, p: [0.11, 1.9, 0.31], s: [0.16, 0.16, 0.16] });
      parts.push({ g: GEO.box, c: 0xffffff, p: [0, 1.45, 0.28], s: [0.14, 0.1, 0.04] }, { g: GEO.box, c: 0xe03131, p: [0, 1.45, 0.3], s: [0.12, 0.05, 0.03] });
      break;
    case 'influencer':
      parts.push(...hairParts(hash(id, 7) < 0.5 ? 'bun' : 'long', hair, id));
      parts.push({ g: GEO.box, c: 0x111111, p: [-0.1, 1.9, 0.3], r: [0, -0.25, 0], s: [0.17, 0.09, 0.04] }, { g: GEO.box, c: 0x111111, p: [0.1, 1.9, 0.3], r: [0, 0.25, 0], s: [0.17, 0.09, 0.04] }, { g: GEO.box, c: 0x111111, p: [0, 1.92, 0.32], s: [0.08, 0.02, 0.02] });
      break;
    case 'napper':
      parts.push(...hairParts('short', hair, id));
      parts.push({ g: GEO.box, c: 0x1c7ed6, p: [0, 1.25, 0.32 * bw], s: [0.1, 0.45, 0.03] });
      parts.push({ g: GEO.cone, c: 0x1c7ed6, p: [0, 1.5, 0.32 * bw], r: [PI, 0, 0], s: [0.14, 0.1, 0.03] });
      break;
    default:
      parts.push(...hairParts(style, hair, id));
      break;
  }
  if (glasses && c.type !== 'influencer' && c.type !== 'critic' && c.type !== 'kid') {
    for (const sx of [-1, 1]) parts.push({ g: TORUS.thin, c: glassesC, p: [sx * 0.11, 1.9, 0.29], r: [0, sx * 0.35, 0], s: [0.2, 0.2, 0.3] });
    parts.push({ g: GEO.box, c: glassesC, p: [0, 1.91, 0.32], s: [0.06, 0.02, 0.02] });
  }
  // shirt details: collar or buttons
  if (c.type !== 'napper' && c.type !== 'fan' && c.type !== 'critic') {
    if (hash(id, 8) < 0.5) parts.push({ g: GEO.cone, c: 0xffffff, p: [0, 1.52, 0.25 * bw], r: [PI + 0.3, 0, 0], s: [0.24, 0.16, 0.06], t: 'fabric' });
    else for (const y of [1.3, 1.12]) parts.push({ g: GEO.sphere, c: 0xffffff, p: [0, y, 0.3 * bw + 0.02], s: 0.05 });
  }
  parts.push(facePart(0, 1.88, 0, 0.62, 0.6, 0.58));
  const geo = mergeT(parts);
  const torso = new THREE.Mesh(geo, atlasMat({ unique: true, alphaTest: 0.5 }));
  body.add(torso);
  const mkArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set((0.36 + 0.08 * bw) * side, 1.45, 0.05);
    pivot.add(atlasMesh([
      { g: ARM_GEO, c: shirt, p: [0, -0.2, 0], s: [0.18 * Math.sqrt(bw), 0.42, 0.18 * Math.sqrt(bw)], t: 'fabric' },
      { g: GEO.sphere, c: skin, p: [0, -0.44, 0], s: 0.16 },
    ]));
    pivot.rotation.x = -0.9;
    return pivot;
  };
  const armL = mkArm(1), armR = mkArm(-1);
  body.add(armL, armR);
  let phone = null;
  if (c.type === 'influencer') {
    phone = new THREE.Group();
    phone.add(new THREE.Mesh(GEO.box, mat(0x212529)));
    phone.children[0].scale.set(0.16, 0.28, 0.03);
    const scr = new THREE.Mesh(GEO.box, glowMat(0x74c0fc));
    scr.scale.set(0.13, 0.23, 0.01);
    scr.position.z = 0.02;
    phone.add(scr);
    phone.position.set(0, -0.5, 0.08);
    phone.rotation.x = 0.9;
    armR.add(phone);
  }
  if (c.type === 'critic') {
    const pad = mergedMesh([{ g: GEO.box, c: 0xffffff, s: [0.2, 0.26, 0.03] }, { g: GEO.box, c: 0x868e96, p: [0, 0.05, 0.02], s: [0.14, 0.02, 0.01] }]);
    pad.position.set(0, -0.48, 0.1);
    pad.rotation.x = 0.9;
    armL.add(pad);
  }
  let prop = null;
  if (c.type === 'kid') {
    prop = mergedMesh([{ g: GEO.box, c: 0xff6b6b, s: [0.5, 0.02, 0.08] }, { g: GEO.box, c: 0x51cf66, r: [0, PI / 2, 0], s: [0.5, 0.02, 0.08] }]);
    prop.position.set(0, 2.28, 0);
    body.add(prop);
  }
  const splat = new THREE.Mesh(GEO.ico, new THREE.MeshLambertMaterial({ color: 0xffd43b, flatShading: true }));
  splat.position.set(0, 1.9, 0.27);
  splat.scale.set(0.5, 0.42, 0.14);
  splat.visible = false;
  body.add(splat);
  body.scale.setScalar(sc);
  root.userData = { body, torso, armL, armR, phone, prop, splat, extras: [], faceStart: geo.attributes.position.count - FACE_VERTS, face: 'neutral', arm: { kind: 'cust', skin, shirt, k: Math.sqrt(bw) } };
  return root;
}

// ---------------------------------------------------------------- ingredients
// variant: 'whole' | 'cut' (chopped / cracked). Geometry is white or multi-colour vertex colours.
const ingGeoCache = new Map();
export const MULTI = { veggies: true, egg: true };

function ingParts(ing, cut) {
  const W = 0xffffff;
  switch (ing) {
    case 'shrimp':
      return [
        { g: TORUS.shrimp, c: W, r: [-PI / 2, 0, 0.3], s: [1.1, 1.1, 1.1], t: 'shrimp' },
        { g: GEO.cone, c: W, p: [0.22, 0.04, 0.12], r: [0, 0, -PI / 2], s: [0.16, 0.2, 0.08] },
        { g: TORUS.shrimp, c: W, p: [0, 0, 0.05], r: [-PI / 2, 0, 2.2], s: [0.75, 0.75, 0.75], t: 'shrimp' },
        { g: GEO.sphere, c: 0x1a1a1a, p: [0.2, 0.08, 0.17], s: 0.035, t: 'white' },
      ];
    case 'steak':
      if (!cut) return [{ g: GEO.box, c: W, p: [0, 0.07, 0], s: [0.72, 0.15, 0.52], t: 'steak' }, { g: GEO.box, c: 0xf8e0d0, p: [0.3, 0.075, 0], s: [0.12, 0.155, 0.48] }];
      return [[-0.17, -0.13], [0.17, -0.13], [-0.17, 0.15], [0.17, 0.15]].map(([x, z], i) => ({ g: GEO.box, c: W, p: [x, 0.08, z], r: [0, i * 0.2, 0], s: [0.26, 0.16, 0.24], t: 'steak' }));
    case 'chicken':
      if (!cut) return [{ g: GEO.sphere, c: W, p: [0, 0.07, 0], s: [0.72, 0.18, 0.5], t: 'chicken' }];
      return [[-0.17, -0.12], [0.16, -0.14], [-0.14, 0.15], [0.18, 0.13]].map(([x, z], i) => ({ g: GEO.ico, c: W, p: [x, 0.09, z], r: [i, i * 0.7, 0], s: [0.28, 0.2, 0.26], t: 'chicken' }));
    case 'veggies':
      if (!cut) return [
        { g: GEO.cone, c: 0xff8c1a, p: [-0.12, 0.08, 0], r: [0, 0, PI / 2], s: [0.16, 0.55, 0.16] },
        { g: GEO.sphere, c: 0x37b24d, p: [0.2, 0.15, -0.1], s: [0.3, 0.26, 0.3] },
        { g: GEO.cyl, c: 0x8ce99a, p: [0.2, 0.05, -0.1], s: [0.08, 0.12, 0.08] },
        { g: GEO.sphere, c: 0xe03131, p: [0.12, 0.1, 0.18], s: [0.24, 0.2, 0.22] },
      ];
      return [
        [0xff8c1a, -0.2, -0.1], [0xff8c1a, 0.05, 0.2], [0x37b24d, 0.2, -0.15], [0x37b24d, -0.15, 0.18],
        [0xe03131, 0.0, -0.05], [0xff8c1a, 0.24, 0.1], [0x37b24d, -0.05, -0.25],
      ].map(([c, x, z], i) => ({ g: GEO.ico, c, p: [x, 0.07, z], r: [i, i * 1.3, 0], s: [0.17, 0.12, 0.17] }));
    case 'onion':
      if (!cut) return [
        { g: TORUS.ring, c: W, p: [0, 0.06, 0], r: [PI / 2, 0, 0], s: [0.62, 0.62, 1.4] },
        { g: TORUS.ring, c: W, p: [0, 0.16, 0], r: [PI / 2, 0, 0], s: [0.46, 0.46, 1.4] },
        { g: TORUS.ring, c: W, p: [0, 0.25, 0], r: [PI / 2, 0, 0], s: [0.3, 0.3, 1.4] },
        { g: GEO.cyl, c: W, p: [0, 0.18, 0], s: [0.12, 0.2, 0.12] },
      ];
      return [
        { g: TORUS.ring, c: W, p: [-0.18, 0.05, -0.1], r: [PI / 2, 0, 0], s: [0.4, 0.4, 1.3] },
        { g: TORUS.ring, c: W, p: [0.18, 0.05, -0.08], r: [PI / 2, 0, 0], s: [0.34, 0.34, 1.3] },
        { g: TORUS.ring, c: W, p: [0.0, 0.05, 0.18], r: [PI / 2, 0, 0], s: [0.3, 0.3, 1.3] },
        { g: TORUS.ring, c: W, p: [0.0, 0.12, -0.02], r: [PI / 2 + 0.3, 0, 0], s: [0.24, 0.24, 1.3] },
      ];
    case 'rice':
      return [[0, 0, 0.22], [-0.17, -0.1, 0.18], [0.17, -0.1, 0.18], [-0.1, 0.15, 0.17], [0.12, 0.14, 0.18], [0, 0, 0.12]].map(([x, z, r], i) => ({
        g: GEO.ico, c: W, p: [x, i === 5 ? 0.2 : 0.08, z], r: [i, i, 0], s: [r * 2, r * 1.3, r * 2],
      }));
    case 'egg':
      if (!cut) return [{ g: GEO.sphere, c: 0xfff4e0, p: [0, 0.2, 0], s: [0.32, 0.42, 0.32], t: 'egg' }];
      return [
        { g: GEO.cyl, c: 0xffffff, p: [0, 0.025, 0], s: [0.66, 0.05, 0.58], t: 'white' },
        { g: GEO.hemi, c: 0xffc107, p: [0.04, 0.04, 0.02], s: [0.26, 0.2, 0.26], t: 'egg' },
      ];
    case 'noodles':
    default: {
      const parts = [];
      for (let i = 0; i < 7; i++) parts.push({ g: GEO.cyl6, c: W, p: [-0.24 + i * 0.08, 0.05 + (i % 2) * 0.04, (i % 3) * 0.03], r: [PI / 2, 0.2 * (i - 3), 0], s: [0.05, 0.6, 0.05] });
      parts.push({ g: GEO.cyl6, c: W, p: [0, 0.12, 0], r: [0, 0, PI / 2], s: [0.07, 0.55, 0.07] });
      return parts;
    }
  }
}
export function ingGeometry(ing, cut) {
  const key = ing + (cut ? ':cut' : '');
  let g = ingGeoCache.get(key);
  if (!g) { g = mergeT(ingParts(ing, cut)); ingGeoCache.set(key, g); }
  return g;
}
export function makeIngredientMesh(ing) {
  const m = new THREE.Mesh(ingGeometry(ing, false), atlasMat({ unique: true, color: ING[ing].raw }));
  return m;
}

// ---------------------------------------------------------------- plates & dishes
export const plateGeo = mergeT([
  { g: GEO.cyl, c: PAL.plate, p: [0, 0.03, 0], s: [0.95, 0.06, 0.95] },
  { g: TORUS.thin, c: PAL.plateRim, p: [0, 0.06, 0], r: [PI / 2, 0, 0], s: [0.43, 0.43, 0.5] },
]);
export const PLATE_ITEM_OFFS = [[-0.17, -0.1], [0.17, -0.1], [0, 0.17]];
const dishCache = new Map();
/** merged plate + cooked items (for served dishes and flying plates) */
export function dishGeometry(ings) {
  const key = ings.join(',');
  let g = dishCache.get(key);
  if (g) return g;
  const parts = [
    { g: GEO.cyl, c: PAL.plate, p: [0, 0.03, 0], s: [0.95, 0.06, 0.95] },
    { g: TORUS.thin, c: PAL.plateRim, p: [0, 0.06, 0], r: [PI / 2, 0, 0], s: [0.43, 0.43, 0.5] },
  ];
  ings.forEach((ing, i) => {
    const off = PLATE_ITEM_OFFS[i % 3];
    const cut = ING[ing].steps.some((s) => s.k === 'chop' || s.k === 'crack');
    for (const p of ingParts(ing, cut)) {
      const tint = MULTI[ing] ? p.c : ING[ing].cooked;
      const s = typeof p.s === 'number' ? [p.s, p.s, p.s] : (p.s || [1, 1, 1]);
      const pp = p.p || [0, 0, 0];
      parts.push({ g: p.g, c: tint, r: p.r, t: p.t, p: [off[0] + pp[0] * 0.55, 0.07 + pp[1] * 0.55, off[1] + pp[2] * 0.55], s: s.map((v) => v * 0.55) });
    }
  });
  g = mergeT(parts);
  dishCache.set(key, g);
  return g;
}
export function makeDishMesh(ings) { return new THREE.Mesh(dishGeometry(ings), atlasMat()); }
