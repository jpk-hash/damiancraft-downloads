// Static restaurant: a cozy evening teppanyaki bar. Everything is merged into a few meshes that share one
// procedural texture atlas: lit surfaces (1 mesh), unlit glowing parts (1), the neon sign (1, flickers), the grill
// top (1, fever glow), fake lantern glow sprites (1 Points), a swaying lantern (1) and, in first person only, the
// ceiling + extraction hood (1). Nothing here is pickable (picking works on the grill plane, not on meshes).
import * as THREE from 'three';
import { GEO, PAL, mergeT, atlasMat } from './materials.js';
import { grillTexture, glowTexture } from './textures.js';
import { t } from '../i18n.js';
import { STATION_X, SLOT_COLS, SLOT_ROWS, SLOT_SIZE, GRILL_Y, SEATS, TRASH_DX, TRASH_Z } from '../config.js';

const PI = Math.PI;
const TUBE = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, true);
const TORUS = new THREE.TorusGeometry(0.5, 0.06, 4, 14);
const BOWL = new THREE.SphereGeometry(0.5, 8, 4, 0, PI * 2, PI / 2, PI / 2);
const RIB_LANTERN = new THREE.SphereGeometry(0.5, 10, 8);

export function buildRestaurant(activeStations, quality) {
  const low = quality === 'low';
  const root = new THREE.Group();
  const L = [], E = [], C = [], N = [];
  const lit = (g, c, p, s, tt, o) => L.push({ g, c, p, s, t: tt, ...o });
  const glow = (g, c, p, s, tt, o) => E.push({ g, c, p, s, t: tt, ...o });
  const ceil = (g, c, p, s, tt, o) => C.push({ g, c, p, s, t: tt, ...o });
  const B = GEO.box;
  const glowPts = []; // [x, y, z, hex, size]

  // ------------------------------------------------------------ floor: dark planks in the dining room, tiles in the kitchen
  lit(B, 0x8c4a2f, [0, -0.05, -4.6], [28.4, 0.1, 9.2], 'planks', { ts: 3.2 });
  lit(B, 0x5ec8bf, [0, -0.05, 4.6], [28.4, 0.1, 9.2], 'tiles', { ts: 2.4 });
  // runner rug under the stools
  lit(B, 0x2b3a8c, [0, 0.012, -3.75], [18.6, 0.02, 2.1], 'fabric');
  lit(B, 0xffc94a, [0, 0.016, -3.75], [18.0, 0.02, 1.7], 'fabric');
  lit(B, 0x34479e, [0, 0.02, -3.75], [17.6, 0.02, 1.4], 'fabric');
  for (const sx of [-1, 1]) {
    lit(B, 0x2b3a8c, [sx * 9.45, 0.012, -0.4], [1.9, 0.02, 4.4], 'fabric');
    lit(B, 0xffc94a, [sx * 9.45, 0.016, -0.4], [1.5, 0.02, 4.0], 'fabric');
    lit(B, 0x34479e, [sx * 9.45, 0.02, -0.4], [1.2, 0.02, 3.7], 'fabric');
  }

  // ------------------------------------------------------------ walls: plaster, wood wainscot, posts and a top beam
  const WALL = PAL.wall, WD = PAL.woodDark, WD2 = 0x5c3317;
  lit(B, WALL, [0, 3.7, -9.2], [28.8, 7.4, 0.4], 'plaster');
  for (const sx of [-1, 1]) lit(B, WALL, [sx * 14.2, 3.7, 0], [0.4, 7.4, 18.8], 'plaster');
  lit(B, WD, [0, 0.65, -8.97], [28, 1.3, 0.08], 'wood');
  lit(B, WD2, [0, 1.33, -8.93], [28, 0.1, 0.16], 'wood');
  for (const sx of [-1, 1]) {
    lit(B, WD, [sx * 13.97, 0.65, 0], [0.08, 1.3, 18], 'wood');
    lit(B, WD2, [sx * 13.93, 1.33, 0], [0.16, 0.1, 18], 'wood');
    lit(B, WD2, [sx * 13.9, 6.2, 0], [0.3, 0.4, 18.4], 'wood');
    for (const z of [-4.5, 0.5, 5.5]) lit(B, WD, [sx * 13.92, 3.1, z], [0.22, 6.2, 0.35], 'wood');
  }
  lit(B, WD2, [0, 6.2, -8.9], [28.4, 0.4, 0.3], 'wood');
  for (const x of [-13.75, -8.7, -3.05, 3.05, 8.7, 13.75]) lit(B, WD, [x, 3.1, -8.88], [0.34, 6.2, 0.22], 'wood');

  // ------------------------------------------------------------ entrance: frame, dark hallway, noren curtain, neon sign
  lit(B, 0x2a1810, [0, 1.55, -8.97], [3.2, 3.1, 0.05], 'noise');
  lit(B, WD2, [0, 3.25, -8.85], [3.9, 0.3, 0.22], 'wood');
  for (const sx of [-1, 1]) lit(B, WD2, [sx * 1.75, 1.55, -8.85], [0.26, 3.1, 0.22], 'wood');
  lit(GEO.cyl, 0x3a2414, [0, 3.04, -8.76], [0.06, 3.5, 0.06], 'wood', { r: [0, 0, PI / 2] });
  for (let i = 0; i < 4; i++) {
    lit(B, 0xffffff, [-1.2 + i * 0.8, 2.42, -8.76], [0.76, 1.24, 0.04], 'noren', { sub: [i / 4, 0, (i + 1) / 4, 1], r: [(i % 2 ? 1 : -1) * 0.035, 0, 0] });
  }
  glowPts.push([0, 1.3, -8.9, 0xff9a3c, 2.2]);
  N.push({ g: B, c: 0xffffff, p: [-1.225, 4.45, -8.86], s: [2.45, 1.2, 0.1], t: 'neonL' }, { g: B, c: 0xffffff, p: [1.225, 4.45, -8.86], s: [2.45, 1.2, 0.1], t: 'neonR' });
  lit(B, 0x1b1030, [0, 4.45, -8.93], [5.1, 1.36, 0.06], 'noise');
  glowPts.push([-1.4, 4.45, -8.7, 0xff4fd8, 3.0], [1.4, 4.45, -8.7, 0xff4fd8, 3.0]);
  for (const sx of [-1, 1]) lit(GEO.cyl, 0x343a40, [sx * 2.2, 5.4, -8.86], [0.04, 0.8, 0.04], 'steel');

  // ------------------------------------------------------------ left: open shelf with bottles, jars and bowl stacks
  const SX = -5.87, SW = 4.9;
  lit(B, 0x6b3a1f, [SX, 4.0, -8.95], [SW, 2.95, 0.05], 'wood');
  for (const y of [2.55, 3.5, 4.45, 5.42]) lit(B, 0xb5713c, [SX, y, -8.68], [SW + 0.1, 0.09, 0.56], 'wood');
  for (const dx of [-SW / 2, SW / 2]) lit(B, 0x8a4a22, [SX + dx, 4.0, -8.68], [0.1, 2.98, 0.56], 'wood');
  const bottleC = [0x2f9e44, 0xe03131, 0x1c7ed6, 0xf59f00, 0x845ef7, 0x12b886, 0xd6336c, 0xfab005];
  const bottle = (x, y, z, c, h = 0.62) => {
    lit(GEO.cyl, c, [x, y + h * 0.36, z], [0.24, h * 0.72, 0.24], 'noise');
    lit(GEO.cyl, 0xfff3d6, [x, y + h * 0.36, z], [0.25, h * 0.26, 0.25], 'white');
    lit(GEO.cone, c, [x, y + h * 0.8, z], [0.24, h * 0.2, 0.24], 'noise');
    lit(GEO.cyl, c, [x, y + h * 0.96, z], [0.08, h * 0.14, 0.08], 'noise');
    lit(GEO.cyl, 0x212529, [x, y + h * 1.04, z], [0.09, 0.05, 0.09], 'noise');
  };
  const jar = (x, y, z, c, lid = 0xe03131) => {
    lit(GEO.cyl, c, [x, y + 0.2, z], [0.36, 0.4, 0.36], 'noise');
    lit(GEO.cyl, lid, [x, y + 0.43, z], [0.3, 0.07, 0.3], 'noise');
  };
  const bowls = (x, y, z, c, n) => {
    for (let i = 0; i < n; i++) {
      lit(BOWL, c, [x, y + 0.13 + i * 0.075, z], [0.44, 0.24, 0.44], 'noise', { r: [PI, 0, 0] });
      lit(TORUS, 0xffffff, [x, y + 0.14 + i * 0.075, z], [0.44, 0.44, 0.6], 'white', { r: [PI / 2, 0, 0] });
    }
  };
  // row 1: bottles
  for (let i = 0; i < 8; i++) bottle(SX - 2.0 + i * 0.57, 2.6, -8.68, bottleC[i], i % 3 === 1 ? 0.7 : 0.6);
  // row 2: jars + bowl stacks
  jar(SX - 1.9, 3.55, -8.68, 0x94d82d); jar(SX - 1.38, 3.55, -8.68, 0xff922b, 0x1c7ed6);
  bowls(SX - 0.6, 3.55, -8.66, 0x1c7ed6, 4); bowls(SX + 0.1, 3.55, -8.66, 0xe03131, 3);
  jar(SX + 0.85, 3.55, -8.68, 0xf06595, 0xffd43b); jar(SX + 1.4, 3.55, -8.68, 0xffd43b); jar(SX + 1.95, 3.55, -8.68, 0x63e6be, 0x845ef7);
  // row 3: tall bottles + teapot + bowls
  if (!low) {
    for (let i = 0; i < 4; i++) bottle(SX - 2.0 + i * 0.52, 4.5, -8.68, bottleC[(i + 3) % 8], 0.75);
    lit(GEO.sphere, 0x2b8a3e, [SX + 0.45, 4.75, -8.66], [0.55, 0.45, 0.5], 'noise');
    lit(GEO.cyl, 0x2b8a3e, [SX + 0.75, 4.8, -8.66], [0.07, 0.3, 0.07], 'noise', { r: [0, 0, -0.9] });
    lit(TORUS, 0x8a4a22, [SX + 0.45, 5.03, -8.66], [0.3, 0.3, 0.6], 'wood');
    bowls(SX + 1.2, 4.5, -8.66, 0xfab005, 3); bowls(SX + 1.85, 4.5, -8.66, 0x12b886, 4);
    // top: two big jars
    jar(SX - 1.5, 5.47, -8.68, 0xc2552d, 0x212529); jar(SX + 1.6, 5.47, -8.68, 0x845ef7, 0xfab005);
  }

  // ------------------------------------------------------------ right: menu board with the dish pictograms and spot lamps
  const MX = 5.87;
  lit(B, 0x5c3317, [MX, 4.0, -8.93], [4.6, 3.05, 0.1], 'wood');
  lit(B, 0xffffff, [MX, 4.0, -8.86], [4.3, 2.8, 0.06], 'menu');
  for (const dx of [-1.2, 1.2]) {
    lit(GEO.cyl, 0x212529, [MX + dx, 5.7, -8.7], [0.05, 0.5, 0.05], 'steel', { r: [PI / 2.6, 0, 0] });
    lit(GEO.cone, 0x212529, [MX + dx, 5.55, -8.45], [0.32, 0.26, 0.32], 'steel', { r: [-0.5, 0, 0] });
    glow(GEO.disc, 0xfff3b0, [MX + dx, 5.44, -8.39], [0.26, 0.26, 1], 'white', { r: [PI / 2 + 0.5, 0, 0] });
    glowPts.push([MX + dx, 5.35, -8.35, 0xffe08a, 1.4]);
  }

  // ------------------------------------------------------------ windows with a night city view
  for (const sx of [-1, 1]) {
    const x = sx * 11.25;
    lit(B, WD2, [x, 3.75, -8.92], [3.5, 2.7, 0.14], 'wood');
    glow(B, 0xffffff, [x, 3.75, -8.84], [3.1, 2.3, 0.04], 'city', { sub: sx < 0 ? [0, 0.12, 0.72, 0.9] : [0.28, 0.1, 1, 0.88] });
    lit(B, WD2, [x, 3.75, -8.8], [0.08, 2.3, 0.04], 'wood');
    lit(B, WD2, [x, 3.75, -8.8], [3.1, 0.08, 0.04], 'wood');
    lit(B, 0xb5713c, [x, 2.35, -8.75], [3.7, 0.12, 0.42], 'wood');
    // little plant on the sill
    lit(GEO.cyl, 0xe8590c, [x + sx * 1.1, 2.55, -8.72], [0.3, 0.28, 0.3], 'noise');
    lit(GEO.ico, 0x40c057, [x + sx * 1.1, 2.82, -8.72], [0.42, 0.36, 0.42], 'noise');
  }

  // ------------------------------------------------------------ corners: big plant (left), drum on a stand (right), door plants
  const plant = (x, z, k) => {
    lit(GEO.cyl, 0xc2552d, [x, 0.42 * k, z], [0.95 * k, 0.84 * k, 0.95 * k], 'noise');
    lit(GEO.cyl, 0x8c3b1d, [x, 0.86 * k, z], [1.05 * k, 0.1 * k, 1.05 * k], 'noise');
    lit(GEO.ico, 0x2f9e44, [x, 1.45 * k, z], [1.3 * k, 1.2 * k, 1.3 * k], 'noise');
    lit(GEO.ico, 0x40c057, [x + 0.3 * k, 2.05 * k, z + 0.1], [0.95 * k, 1.0 * k, 0.95 * k], 'noise');
    lit(GEO.ico, 0x37b24d, [x - 0.35 * k, 1.9 * k, z + 0.2], [0.7 * k, 0.8 * k, 0.7 * k], 'noise');
  };
  plant(-12.85, -8.0, 1); plant(12.85, 7.6, 0.9); plant(-12.85, 7.6, 0.9);
  if (!low) { plant(-2.45, -8.45, 0.55); plant(2.45, -8.45, 0.55); }
  {
    const x = 12.5, z = -7.9, y = 1.25;
    for (const sx of [-1, 1]) lit(B, WD2, [x + sx * 0.32, 0.55, z], [0.12, 1.25, 0.12], 'wood', { r: [0, 0, sx * 0.35] });
    lit(TUBE, 0xa83c1e, [x, y, z], [1.2, 0.9, 1.2], 'wood', { r: [PI / 2, 0, 0], uvg: true, rep: [3, 1] });
    lit(GEO.disc, 0xffffff, [x, y, z + 0.451], [1.2, 1.2, 1], 'drum');
    lit(TORUS, 0x212529, [x, y, z + 0.42], [1.22, 1.22, 1], 'noise');
    lit(TORUS, 0x212529, [x, y, z - 0.42], [1.22, 1.22, 1], 'noise');
    if (!low) for (const sx of [-1, 1]) lit(GEO.cyl, 0xd9a066, [x + sx * 0.25, y + 0.85, z + 0.2], [0.06, 0.8, 0.06], 'wood', { r: [0.4, 0, sx * 0.5] });
  }

  // ------------------------------------------------------------ decorations: crossed fans, hanging herbs, side shelves
  const fan = (x, y, z, rot, face, c) => {
    const r = face === 'x' ? [0, -Math.sign(x) * PI / 2, rot] : [0, 0, rot];
    lit(GEO.disc, c, [x, y, z], [0.9, 0.9, 1], 'fan', { r });
    const dx = face === 'x' ? 0 : Math.sin(rot) * 0.55, dz = face === 'x' ? -Math.sin(rot) * 0.55 * Math.sign(x) : 0;
    lit(B, 0x8a4a22, [x + dx, y - Math.cos(rot) * 0.55, z + dz], face === 'x' ? [0.04, 0.4, 0.06] : [0.06, 0.4, 0.04], 'wood', { r: face === 'x' ? [-rot * Math.sign(x), 0, 0] : [0, 0, rot] });
  };
  if (!low) {
    for (const sx of [-1, 1]) {
      fan(sx * 13.95, 4.4, 2.8, 0.45, 'x', 0xffffff); fan(sx * 13.93, 4.4, 3.4, -0.45, 'x', 0xffe3e3);
      // herbs + garlic hanging from the top beam
    }
    for (const x of [-7.7, -6.9, -4.6, -3.9]) {
      lit(GEO.cyl, 0x5c3317, [x, 5.95, -8.72], [0.02, 0.4, 0.02], 'noise');
      lit(GEO.cone, 0x5c940d, [x, 5.55, -8.72], [0.28, 0.55, 0.22], 'noise', { r: [PI, 0, 0] });
      lit(GEO.cone, 0x74b816, [x + 0.08, 5.5, -8.66], [0.18, 0.45, 0.16], 'noise', { r: [PI, 0, 0.2] });
    }
    for (const x of [-7.3, -4.25]) for (let i = 0; i < 3; i++) lit(GEO.sphere, 0xf8f0e3, [x + (i - 1) * 0.12, 5.55 - i * 0.12, -8.7], [0.18, 0.2, 0.18], 'noise');
  }
  // side walls: shelves with jars and bottles, a framed wave picture
  for (const sx of [-1, 1]) {
    const x = sx * 13.75;
    for (const y of [3.0, 4.3]) lit(B, 0xb5713c, [x, y, -2.4], [0.5, 0.1, 4.6], 'wood');
    const n = low ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const z = -4.3 + i * (3.8 / (n - 1)), c = bottleC[(i * 3 + (sx > 0 ? 1 : 0)) % 8];
      if (i % 2) bottle(x, 3.05, z, c, 0.62); else jar(x, 3.05, z, c, 0xfff3d6);
      if (!low) { if (i % 2) jar(x, 4.35, z, bottleC[(i + 4) % 8], 0x212529); else bottle(x, 4.35, z, bottleC[(i + 5) % 8], 0.7); }
    }
    lit(B, WD2, [sx * 13.96, 3.6, 6.6], [0.08, 1.7, 2.6], 'wood');
    lit(B, 0xffffff, [sx * 13.9, 3.6, 6.6], [0.06, 1.5, 2.4], 'fan', { r: [0, 0, 0] });
  }

  // ------------------------------------------------------------ counter: honey wood, slatted front, trim lips
  const WOOD = 0xc98a4b;
  lit(B, WOOD, [0, 0.42, 0], [17.4, 0.84, 5.8], 'wood');
  lit(B, 0x6b3a1f, [0, 0.1, 0], [17.6, 0.2, 6.0], 'wood');
  for (let x = -8.4; x <= 8.41; x += 0.6) for (const sz of [-1, 1]) lit(B, 0x9c5a2c, [x, 0.5, sz * 2.92], [0.14, 0.56, 0.06], 'wood', { grain: 'y' });
  for (const sz of [-1, 1]) {
    lit(B, 0x8a4a22, [0, 0.82, sz * 2.92], [17.4, 0.06, 0.08], 'wood');
    lit(GEO.cyl6, 0x7a3f1d, [0, GRILL_Y - 0.0, sz * 3.0], [0.13, 17.6, 0.13], 'wood', { r: [0, 0, PI / 2] });
    lit(B, 0xd9a066, [0, GRILL_Y - 0.02, sz * 2.6], [17.4, 0.08, 0.8], 'wood');
  }
  for (const sx of [-1, 1]) {
    lit(B, 0xd9a066, [sx * 8.45, GRILL_Y - 0.02, 0], [0.9, 0.08, 4.4], 'wood', { grain: 'z' });
    lit(B, WOOD, [sx * 8.4, 0.42, 0], [1.2, 0.84, 5.8], 'wood', { grain: 'z' });
    lit(GEO.cyl6, 0x7a3f1d, [sx * 8.98, GRILL_Y, 0], [0.13, 6.1, 0.13], 'wood', { r: [PI / 2, 0, 0] });
  }
  // steel grill frame + the grill plate's edges (its top is a separate textured plane)
  lit(B, 0x8d96a2, [0, GRILL_Y - 0.035, 0], [16, 0.06, 4.4], 'steel');
  lit(B, 0x495057, [0, GRILL_Y - 0.05, -2.22], [16.2, 0.1, 0.06], 'steel');
  lit(B, 0x495057, [0, GRILL_Y - 0.05, 2.22], [16.2, 0.1, 0.06], 'steel');

  // ------------------------------------------------------------ padded stools
  for (const s of SEATS) {
    lit(GEO.cyl, 0x2b2f36, [s.x, 0.03, s.z], [0.72, 0.06, 0.72], 'steel');
    lit(GEO.cyl, 0x868e96, [s.x, 0.37, s.z], [0.12, 0.66, 0.12], 'steel');
    lit(TORUS, 0xc9a227, [s.x, 0.3, s.z], [0.62, 0.62, 1.2], 'steel', { r: [PI / 2, 0, 0] });
    lit(GEO.cyl, 0x343a40, [s.x, 0.66, s.z], [0.7, 0.06, 0.7], 'steel');
    lit(GEO.cyl, 0xd6336c, [s.x, 0.75, s.z], [0.84, 0.14, 0.84], 'fabric');
    lit(GEO.hemi, 0xe64980, [s.x, 0.81, s.z], [0.82, 0.14, 0.82], 'fabric');
    if (!low) lit(TORUS, 0xffe066, [s.x, 0.8, s.z], [0.84, 0.84, 1.2], 'fabric', { r: [PI / 2, 0, 0] });
  }

  // ------------------------------------------------------------ per station: slot outlines, plate boards, bins, closed signs
  for (let st = 0; st < 4; st++) {
    const sx = STATION_X[st];
    const on = activeStations.includes(st);
    for (const rz of SLOT_ROWS) for (const cx of SLOT_COLS) {
      const x = sx + cx, z = rz, h = SLOT_SIZE / 2, c = on ? 0x4b525c : 0x3a3f46;
      lit(B, c, [x, GRILL_Y + 0.004, z - h], [SLOT_SIZE, 0.01, 0.05], 'noise');
      lit(B, c, [x, GRILL_Y + 0.004, z + h], [SLOT_SIZE, 0.01, 0.05], 'noise');
      lit(B, c, [x - h, GRILL_Y + 0.004, z], [0.05, 0.01, SLOT_SIZE], 'noise');
      lit(B, c, [x + h, GRILL_Y + 0.004, z], [0.05, 0.01, SLOT_SIZE], 'noise');
    }
    if (on) {
      lit(B, 0xe0a86a, [sx - 0.3, GRILL_Y + 0.01, 1.6], [2.4, 0.04, 1.0], 'wood');
      const tx = sx + TRASH_DX;
      lit(GEO.cyl, 0x3a4048, [tx, GRILL_Y + 0.22, TRASH_Z], [0.55, 0.44, 0.55], 'steel');
      lit(TORUS, 0x5c636c, [tx, GRILL_Y + 0.1, TRASH_Z], [0.56, 0.56, 1], 'steel', { r: [PI / 2, 0, 0] });
      lit(GEO.cyl, 0x5c636c, [tx, GRILL_Y + 0.46, TRASH_Z], [0.6, 0.06, 0.6], 'steel');
      lit(B, 0xadb5bd, [tx, GRILL_Y + 0.52, TRASH_Z], [0.2, 0.06, 0.06], 'steel');
    } else {
      lit(B, 0x6b4226, [sx, GRILL_Y + 0.4, 0.2], [0.08, 0.8, 0.08], 'wood');
      lit(B, 0xe03131, [sx, GRILL_Y + 0.95, 0.2], [1.5, 0.6, 0.08], 'noise', { r: [-0.25, 0, 0] });
    }
  }
  const closed = [0, 1, 2, 3].filter((st) => !activeStations.includes(st));
  if (closed.length) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 96;
    const g = cv.getContext('2d');
    g.fillStyle = '#e03131'; g.fillRect(0, 0, 256, 96);
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 80);
    const word = t('closedSign');
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 46; g.font = `900 ${fs}px sans-serif`;
    while (g.measureText(word).width > 220 && fs > 16) { fs -= 2; g.font = `900 ${fs}px sans-serif`; }
    g.fillText(word, 128, 50);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const signMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
    const geo = new THREE.PlaneGeometry(1.42, 0.53);
    for (const st of closed) {
      for (const side of low ? [1] : [1, -1]) {
        const m = new THREE.Mesh(geo, signMat);
        m.position.set(STATION_X[st], GRILL_Y + 0.95, 0.2 + side * 0.045);
        m.rotation.set(-0.25, side > 0 ? 0 : Math.PI, 0);
        root.add(m);
      }
    }
  }

  // ------------------------------------------------------------ lanterns (unlit paper + glow sprites)
  const lanternC = [0xff4f5e, 0xff6b3d, 0xff4f5e, 0xffb340];
  const lantern = (arr, x, y, z, c, cords = true) => {
    arr.push({ g: RIB_LANTERN, c, p: [x, y, z], s: [0.8, 1.0, 0.8], t: 'lantern', uvg: true });
    const capC = 0x1a1a1a;
    const cap = { g: GEO.cyl, c: capC, s: [0.42, 0.1, 0.42], t: 'noise' };
    L.push({ ...cap, p: [x, y + 0.52, z] }, { ...cap, p: [x, y - 0.52, z] });
    if (cords) L.push({ g: GEO.cyl, c: capC, p: [x, y + 1.3, z], s: [0.025, 1.5, 0.025], t: 'noise' });
    L.push({ g: GEO.cone, c: 0xffd43b, p: [x, y - 0.72, z], s: [0.12, 0.3, 0.12], t: 'fabric', r: [PI, 0, 0] });
  };
  const SWAY = [3.05, 5.0, -7.4];
  const spots = [[-8.7, 5.0, -7.4], [-3.05, 5.0, -7.4], [8.7, 5.0, -7.4], [-13.1, 4.7, -3.2], [-13.1, 4.7, 1.8], [13.1, 4.7, -3.2], [13.1, 4.7, 1.8]];
  spots.forEach(([x, y, z], i) => { lantern(E, x, y, z, lanternC[i % 4]); glowPts.push([x, y, z, 0xff7a4a, 3.2]); });
  // the swaying one: its own small group (pivot at the top of the cord); static on low quality (draw calls)
  let sway = null, swayGlow = -1;
  if (low) {
    lantern(E, SWAY[0], SWAY[1], SWAY[2], 0xff4f5e);
    glowPts.push([SWAY[0], SWAY[1], SWAY[2], 0xff7a4a, 3.2]);
  } else {
    const swayParts = [];
    const keepL = L.length;
    lantern(swayParts, 0, -1.6, 0, 0xff4f5e);
    swayParts.push(...L.splice(keepL)); // caps / cord / tassel of this lantern go into the sway group too
    sway = new THREE.Group();
    sway.position.set(SWAY[0], SWAY[1] + 1.6, SWAY[2]);
    sway.add(new THREE.Mesh(mergeT(swayParts.filter((p) => p.t === 'lantern')), atlasMat({ basic: true })));
    sway.add(new THREE.Mesh(mergeT(swayParts.filter((p) => p.t !== 'lantern')), atlasMat()));
    root.add(sway);
    swayGlow = glowPts.length;
    glowPts.push([SWAY[0], SWAY[1], SWAY[2], 0xff7a4a, 3.2]);
  }

  // ------------------------------------------------------------ ceiling + extraction hood (first person only; would block the overview)
  ceil(B, 0x7a4524, [0, 7.45, 0], [28.8, 0.2, 18.8], 'planks', { ts: 3.0 });
  for (const x of [-10.5, -3.5, 3.5, 10.5]) ceil(B, 0x4a2814, [x, 7.15, 0], [0.4, 0.4, 18.8], 'wood');
  if (!low) for (const z of [-6, -1]) ceil(B, 0x5c3317, [0, 6.85, z], [28.8, 0.32, 0.32], 'wood');
  const HC = 0xc3ccd6;
  ceil(B, HC, [0, 6.05, 0], [17.2, 0.08, 5.0], 'steel');
  for (const sz of [-1, 1]) {
    ceil(B, HC, [0, 5.75, sz * 2.5], [17.2, 0.62, 0.08], 'steel');
    ceil(B, 0xe03131, [0, 5.48, sz * 2.53], [17.3, 0.12, 0.06], 'noise');
  }
  for (const sx of [-1, 1]) ceil(B, HC, [sx * 8.6, 5.75, 0], [0.08, 0.62, 5.0], 'steel');
  for (const x of [-4, 4]) ceil(GEO.cyl, 0x9aa5b1, [x, 6.75, 0], [0.9, 1.4, 0.9], 'steel');
  const fpOnly = new THREE.Mesh(mergeT(C), atlasMat());
  fpOnly.visible = false;
  root.add(fpOnly);

  // ------------------------------------------------------------ merged meshes
  const litMesh = new THREE.Mesh(mergeT(L), atlasMat());
  litMesh.receiveShadow = quality === 'high';
  root.add(litMesh);
  root.add(new THREE.Mesh(mergeT(E), atlasMat({ basic: true })));
  const neonMat = atlasMat({ basic: true, unique: true });
  root.add(new THREE.Mesh(mergeT(N), neonMat));

  // grill top: brushed steel with heat rings (separate material so it can glow during fever)
  const steelMat = new THREE.MeshLambertMaterial({ color: 0x9aa3ae, flatShading: true, emissive: 0x000000, map: grillTexture(quality, activeStations) });
  const steel = new THREE.Mesh(new THREE.PlaneGeometry(16, 4.4), steelMat);
  steel.rotation.x = -PI / 2;
  steel.position.set(0, GRILL_Y, 0);
  steel.receiveShadow = quality === 'high';
  root.add(steel);

  // fake light: additive glow sprites (one Points draw)
  const gp = new Float32Array(glowPts.length * 3), gc = new Float32Array(glowPts.length * 3);
  const _c = new THREE.Color();
  glowPts.forEach(([x, y, z, c], i) => { gp.set([x, y, z], i * 3); _c.setHex(c); gc.set([_c.r, _c.g, _c.b], i * 3); });
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.BufferAttribute(gp, 3));
  gGeo.setAttribute('color', new THREE.BufferAttribute(gc, 3));
  const glowMat = new THREE.PointsMaterial({ size: 3.0, map: glowTexture(), vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const glowMesh = new THREE.Points(gGeo, glowMat);
  glowMesh.frustumCulled = false;
  root.add(glowMesh);

  // ambient life: neon flicker, swaying lantern, lantern pulse during the rush
  let flick = 0, flickT = 2 + Math.random() * 4;
  const update = (T, dt, rm, pulse) => {
    // neon: steady hum, occasionally a quick stutter (no stutter with reduced motion)
    let k = 1;
    if (!rm) {
      flickT -= dt;
      if (flickT <= 0) { flick = 0.35 + Math.random() * 0.25; flickT = 3 + Math.random() * 6; }
      if (flick > 0) { flick -= dt; k = Math.sin(flick * 70) > 0 ? 0.45 : 1; }
      k *= 0.96 + 0.04 * Math.sin(T * 23);
    }
    neonMat.color.setScalar(k);
    // lantern sway
    if (sway) {
      sway.rotation.z = rm ? 0 : Math.sin(T * 1.1) * 0.09;
      sway.rotation.x = rm ? 0 : Math.sin(T * 0.7 + 1) * 0.05;
      const a = sway.rotation.z, b = sway.rotation.x;
      gp[swayGlow * 3] = SWAY[0] + Math.sin(a) * 1.6;
      gp[swayGlow * 3 + 1] = SWAY[1] + 1.6 - Math.cos(a) * Math.cos(b) * 1.6;
      gp[swayGlow * 3 + 2] = SWAY[2] - Math.sin(b) * 1.6;
      gGeo.attributes.position.needsUpdate = true;
    }
    glowMat.opacity = 0.5 + pulse * 0.15 * (rm ? 0 : Math.sin(T * 6)) + pulse * 0.1;
  };

  return { root, steelMat, fpOnly, update };
}
