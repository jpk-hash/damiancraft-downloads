// Procedural textures, generated once at boot and cached (no image files):
// - one shared atlas (1024 px on high quality, 512 px on low) holding tileable surfaces (wood, planks, plaster,
//   fabric, tiles, noise, brushed steel), decals (neon sign, menu board, night city, noren, lantern paper, fan,
//   drum head, food details) and the character face expressions;
// - the grill top (brushed steel with heat discolouration per cook zone);
// - a soft round glow sprite for fake lantern light.
// Atlas regions are addressed by name; geometry carries a per-vertex `uvRect` so one material can tile any region.
import * as THREE from 'three';
import { RECIPES } from '../config.js';
import { dishIcon } from '../ui/icons.js';

// ---------------------------------------------------------------- layout (in 1024-px design space)
// tile regions: 256 cells, the repeating period is the inner 224 px; the 16 px border repeats the pattern so
// filtering/mipmaps never bleed a neighbour into a tile.
const TILE = { wood: [0, 0], planks: [256, 0], plaster: [512, 0], fabric: [768, 0], steel: [0, 256], noise: [256, 256], tiles: [512, 256] };
// only light, near-uniform cells border the tile regions (the wrap seams sample a tiny mip of the neighbourhood)
const DECAL = {
  neonL: [768, 256, 256, 128], neonR: [768, 384, 256, 128],
  lantern: [0, 512, 128, 128], fan: [128, 512, 128, 128], drum: [256, 512, 128, 128], shrimp: [384, 512, 128, 128],
  white: [512, 512, 128, 128], egg: [640, 512, 128, 128], chicken: [768, 512, 128, 128], steak: [896, 512, 128, 128],
  menu: [0, 640, 256, 256], city: [256, 640, 256, 256], noren: [512, 640, 256, 256],
};
export const FACES = ['neutral', 'happy', 'laugh', 'love', 'worried', 'angry', 'shock', 'eat1', 'eat2', 'asleep', 'focus', 'dazed'];
FACES.forEach((k, i) => { DECAL['face_' + k] = i < 8 ? [i * 128, 896, 128, 128] : [768 + ((i - 8) % 2) * 128, 640 + Math.floor((i - 8) / 2) * 128, 128, 128]; });

const PERIOD = 224, GUT = 16;
let atlas = null;

/** normalized [x, y, w, h] (canvas top-down) of a region, plus whether it tiles */
export function region(name) {
  if (TILE[name]) { const [x, y] = TILE[name]; return { tile: true, r: [(x + GUT) / 1024, (y + GUT) / 1024, PERIOD / 1024, PERIOD / 1024] }; }
  const d = DECAL[name] || DECAL.white;
  const i = 1.5; // inset (px) against bilinear bleed
  return { tile: false, r: [(d[0] + i) / 1024, (d[1] + i) / 1024, (d[2] - 2 * i) / 1024, (d[3] - 2 * i) / 1024] };
}

// ---------------------------------------------------------------- seeded noise helpers
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const LAT = 64;
const lat = (() => { const r = rng(7), a = new Float32Array(LAT * LAT); for (let i = 0; i < a.length; i++) a[i] = r(); return a; })();
const sm = (t) => t * t * (3 - 2 * t);
/** periodic value noise: (u, v) in [0,1), fu/fv lattice frequencies (integers <= 64), o = table offset */
function vn(u, v, fu, fv, o = 0) {
  const x = u * fu, y = v * fv;
  const ix = Math.floor(x), iy = Math.floor(y), tx = sm(x - ix), ty = sm(y - iy);
  const x0 = ((ix % fu) + fu) % fu, x1 = (x0 + 1) % fu, y0 = ((iy % fv) + fv) % fv, y1 = (y0 + 1) % fv;
  const at = (a, b) => lat[((a + o) % LAT) + ((b + o * 3) % LAT) * LAT];
  const a = at(x0, y0) + (at(x1, y0) - at(x0, y0)) * tx, b = at(x0, y1) + (at(x1, y1) - at(x0, y1)) * tx;
  return a + (b - a) * ty;
}
function fbm(u, v, f, oct, o = 0) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += vn(u, v, f << i, f << i, o + i * 5) * a; n += a; a *= 0.5; } return s / n; }
const fr = (x) => x - Math.floor(x);

/** fill a tile cell from fn(u, v) -> [r, g, b] (0..1) with the periodic border */
function tileCell(g, S, name, fn) {
  const [x0, y0] = TILE[name];
  const n = Math.round(256 * S), P = PERIOD * S, G = GUT * S;
  const img = g.createImageData(n, n), d = img.data;
  for (let py = 0; py < n; py++) {
    const v = fr((py - G + 0.5) / P);
    for (let px = 0; px < n; px++) {
      const u = fr((px - G + 0.5) / P);
      const c = fn(u, v), i = (py * n + px) * 4;
      d[i] = Math.max(0, Math.min(255, c[0] * 255)); d[i + 1] = Math.max(0, Math.min(255, c[1] * 255)); d[i + 2] = Math.max(0, Math.min(255, c[2] * 255)); d[i + 3] = 255;
    }
  }
  g.putImageData(img, Math.round(x0 * S), Math.round(y0 * S));
}

// ---------------------------------------------------------------- tileable surfaces (near-white; tinted by vertex colour)
const grain = (u, v, o) => {
  // long fibres along u, a few darker growth bands, wavy
  const w = fbm(u, v, 2, 3, o) * 1.6;
  const band = Math.pow(Math.abs(Math.sin((v * 6 + w) * Math.PI)), 6);
  const fib = vn(u, v, 4, 64, o + 9);
  return 1 - band * 0.22 - fib * 0.12 - fbm(u, v, 4, 2, o + 2) * 0.08;
};
function drawTiles(g, S) {
  tileCell(g, S, 'wood', (u, v) => { const k = grain(u, v, 0); return [k, k * 0.97, k * 0.93]; });
  tileCell(g, S, 'planks', (u, v) => {
    const row = Math.floor(v * 4), lv = v * 4 - row;
    const shift = (row * 0.37) % 1, uu = fr(u + shift);
    let k = grain(uu, v, row * 3 + 1) * (0.9 + lat[row * 11] * 0.14);
    if (lv < 0.045 || lv > 0.955) k *= 0.45; // seam
    else if (lv < 0.09) k *= 1.06; // bevel light
    if (uu < 0.012 || (row % 2 && Math.abs(uu - 0.5) < 0.008)) k *= 0.55; // butt joints
    return [k, k * 0.97, k * 0.93];
  });
  tileCell(g, S, 'plaster', (u, v) => {
    const k = 0.9 + fbm(u, v, 3, 4, 20) * 0.12 - Math.pow(vn(u, v, 48, 48, 31), 6) * 0.08;
    return [k, k * 0.985, k * 0.96];
  });
  tileCell(g, S, 'fabric', (u, v) => {
    const a = Math.sin(u * Math.PI * 2 * 32), b = Math.sin(v * Math.PI * 2 * 32);
    const k = 0.9 + (a > 0 ? 0.05 : -0.04) * (b > 0 ? 1 : -1) * 0.8 + (vn(u, v, 8, 32, 40) - 0.5) * 0.1;
    return [k, k, k];
  });
  tileCell(g, S, 'tiles', (u, v) => {
    const tu = Math.floor(u * 4), tv = Math.floor(v * 4), lu = u * 4 - tu, lv = v * 4 - tv;
    const grout = lu < 0.04 || lu > 0.96 || lv < 0.04 || lv > 0.96;
    if (grout) return [0.42, 0.42, 0.44];
    let k = ((tu + tv) % 2 ? 0.74 : 1) * (0.94 + lat[tu * 7 + tv * 13] * 0.06);
    if (lu < 0.1 || lv < 0.1) k *= 1.06; else if (lu > 0.9 || lv > 0.9) k *= 0.9;
    k -= fbm(u, v, 8, 2, 50) * 0.06;
    return [k, k, k];
  });
  tileCell(g, S, 'noise', (u, v) => { const k = 0.9 + fbm(u, v, 4, 4, 60) * 0.1; return [k, k, k]; });
  tileCell(g, S, 'steel', (u, v) => {
    const k = 0.84 + vn(u, v, 2, 64, 70) * 0.1 + vn(u, v, 8, 64, 71) * 0.06 + (fbm(u, v, 2, 2, 72) - 0.5) * 0.08;
    return [k, k * 1.0, k * 1.02];
  });
}

// ---------------------------------------------------------------- faces
const INK = '#1a1a2e';
function drawFace(g, kind) {
  // drawn in a 128x128 box mapped onto the front of the head: big, bold features so mood reads from afar
  g.lineCap = 'round'; g.lineJoin = 'round';
  const ex = 27, ey = 56;
  const eye = (x, y, px = 0, py = 0, sc = 1) => {
    g.fillStyle = '#ffffff'; g.strokeStyle = INK; g.lineWidth = 5;
    g.beginPath(); g.ellipse(x, y, 16 * sc, 20 * sc, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(x + px, y + 3 + py, 10 * sc, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + px - 3.5, y - 1 + py, 3.6 * sc, 0, 7); g.fill();
  };
  const closed = (x, y, up) => { g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); if (up) g.arc(x, y + 8, 14, Math.PI * 1.15, Math.PI * 1.85); else g.arc(x, y - 6, 14, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); };
  const brow = (x, y, tilt, lift = 0) => { // tilt > 0: inner end down (angry), < 0: inner end up (worried)
    g.strokeStyle = INK; g.lineWidth = 8; g.beginPath();
    const s = x < 64 ? 1 : -1; // s = +1 for the left eye: inner end is at +x
    g.moveTo(x - 15 * s, y - lift - tilt * -3); g.quadraticCurveTo(x, y - lift - 6, x + 15 * s, y - lift + tilt * 8); g.stroke();
  };
  const cheeks = (a = 0.55) => { g.fillStyle = `rgba(255,90,120,${a})`; g.beginPath(); g.ellipse(64 - 44, 84, 12, 7, 0, 0, 7); g.ellipse(64 + 44, 84, 12, 7, 0, 0, 7); g.fill(); };
  const mouthFill = () => { g.fillStyle = '#7a1f2b'; g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); };
  const L = 64 - ex, R = 64 + ex;
  switch (kind) {
    case 'happy':
      cheeks(); eye(L, ey); eye(R, ey); brow(L, 28, -0.4, 4); brow(R, 28, -0.4, 4);
      g.beginPath(); g.moveTo(38, 92); g.quadraticCurveTo(64, 126, 90, 92); g.closePath(); mouthFill();
      break;
    case 'laugh':
      cheeks(0.7); closed(L, ey, true); closed(R, ey, true); brow(L, 28, -0.5, 6); brow(R, 28, -0.5, 6);
      g.beginPath(); g.moveTo(34, 88); g.quadraticCurveTo(64, 134, 94, 88); g.closePath(); mouthFill();
      g.fillStyle = '#ff8fa3'; g.beginPath(); g.ellipse(64, 110, 13, 7, 0, 0, 7); g.fill();
      break;
    case 'love': {
      cheeks(0.8);
      const heart = (x, y) => { g.fillStyle = '#ff2d6f'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y + 16); g.bezierCurveTo(x - 26, y - 2, x - 12, y - 24, x, y - 8); g.bezierCurveTo(x + 12, y - 24, x + 26, y - 2, x, y + 16); g.fill(); g.stroke(); };
      heart(L, ey); heart(R, ey); brow(L, 26, -0.4, 6); brow(R, 26, -0.4, 6);
      g.beginPath(); g.moveTo(42, 94); g.quadraticCurveTo(64, 122, 86, 94); g.closePath(); mouthFill();
      break;
    }
    case 'worried':
      eye(L, ey, 0, 3, 0.95); eye(R, ey, 0, 3, 0.95); brow(L, 32, -1.3, 2); brow(R, 32, -1.3, 2);
      g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(42, 106); g.quadraticCurveTo(53, 96, 64, 104); g.quadraticCurveTo(75, 112, 86, 102); g.stroke();
      g.fillStyle = '#4dabf7'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.moveTo(112, 26); g.quadraticCurveTo(122, 44, 112, 48); g.quadraticCurveTo(102, 44, 112, 26); g.fill(); g.stroke();
      break;
    case 'angry':
      eye(L, ey + 4, 3, 0, 0.88); eye(R, ey + 4, -3, 0, 0.88);
      brow(L, 38, 1.6, 0); brow(R, 38, 1.6, 0);
      g.beginPath(); g.moveTo(38, 114); g.quadraticCurveTo(64, 84, 90, 114); g.closePath(); mouthFill();
      g.fillStyle = '#ffffff'; g.fillRect(50, 101, 28, 6);
      break;
    case 'shock':
      eye(L, ey - 2, 0, -2, 1.1); eye(R, ey - 2, 0, -2, 1.1); brow(L, 18, -0.3, 4); brow(R, 18, -0.3, 4);
      g.beginPath(); g.ellipse(64, 104, 13, 16, 0, 0, 7); mouthFill();
      break;
    case 'eat1': case 'eat2':
      cheeks(0.6); closed(L, ey, true); closed(R, ey, true); brow(L, 30, -0.3, 2); brow(R, 30, -0.3, 2);
      if (kind === 'eat1') {
        g.strokeStyle = INK; g.lineWidth = 6;
        g.beginPath(); g.moveTo(42, 100); g.quadraticCurveTo(53, 112, 64, 100); g.quadraticCurveTo(75, 112, 86, 100); g.stroke();
      } else { g.beginPath(); g.ellipse(64, 102, 16, 12, 0, 0, 7); mouthFill(); }
      break;
    case 'asleep':
      closed(L, ey + 4, false); closed(R, ey + 4, false); brow(L, 36, -0.2, 0); brow(R, 36, -0.2, 0);
      g.beginPath(); g.ellipse(64, 104, 8, 7, 0, 0, 7); mouthFill();
      break;
    case 'focus':
      eye(L, ey, 0, 1); eye(R, ey, 0, 1); brow(L, 32, 0.6, 0); brow(R, 32, 0.6, 0);
      g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(44, 100); g.quadraticCurveTo(64, 112, 86, 96); g.stroke();
      break;
    case 'dazed': {
      g.strokeStyle = INK; g.lineWidth = 5;
      for (const x of [L, R]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, ey, 17, 0, 7); g.fill(); g.beginPath(); for (let a = 0; a < Math.PI * 5; a += 0.3) { const r = 1 + a * 1.0; g.lineTo(x + Math.cos(a) * r, ey + Math.sin(a) * r); } g.stroke(); }
      g.beginPath(); g.moveTo(40, 106); g.quadraticCurveTo(52, 94, 64, 106); g.quadraticCurveTo(76, 118, 88, 102); g.lineWidth = 6; g.stroke();
      break;
    }
    case 'neutral':
    default:
      eye(L, ey); eye(R, ey); brow(L, 30, 0, 2); brow(R, 30, 0, 2);
      g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(46, 100); g.quadraticCurveTo(64, 110, 82, 100); g.stroke();
      break;
  }
}

// ---------------------------------------------------------------- decals
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function drawNeon(g) {
  const W = 512, H = 128;
  g.fillStyle = '#1b1030'; g.fillRect(0, 0, W, H);
  rr(g, 6, 6, W - 12, H - 12, 18); g.strokeStyle = '#3bc9db'; g.lineWidth = 5; g.shadowColor = '#3bc9db'; g.shadowBlur = 14; g.stroke();
  g.font = '900 64px "Arial Black", "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 64; while (g.measureText('TEPPAN CHAOS').width > 420 && fs > 30) { fs -= 2; g.font = `900 ${fs}px "Arial Black", "Trebuchet MS", sans-serif`; }
  g.shadowColor = '#ff3bd4'; g.shadowBlur = 18; g.fillStyle = '#ff7be5'; g.fillText('TEPPAN CHAOS', W / 2 + 18, H / 2 + 3);
  g.shadowBlur = 6; g.fillStyle = '#ffe3fa'; g.fillText('TEPPAN CHAOS', W / 2 + 18, H / 2 + 3);
  // little flame mark
  g.shadowColor = '#ffb13b'; g.shadowBlur = 14; g.fillStyle = '#ffb13b';
  g.beginPath(); g.moveTo(40, 98); g.bezierCurveTo(14, 96, 18, 60, 42, 30); g.bezierCurveTo(40, 52, 58, 56, 56, 74); g.bezierCurveTo(66, 66, 64, 56, 62, 50); g.bezierCurveTo(78, 70, 70, 98, 40, 98); g.fill();
  g.shadowBlur = 0;
}
function drawCity(g) {
  const W = 256, H = 256, r = rng(3);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#120c3a'); sky.addColorStop(0.6, '#3a1f6b'); sky.addColorStop(1, '#b0477d');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,243,176,${0.4 + r() * 0.6})`; const s = r() < 0.2 ? 2.5 : 1.5; g.fillRect(r() * W, r() * H * 0.5, s, s); }
  g.fillStyle = '#fff3b0'; g.shadowColor = '#fff3b0'; g.shadowBlur = 16; g.beginPath(); g.arc(196, 52, 20, 0, 7); g.fill(); g.shadowBlur = 0;
  g.fillStyle = '#3a1f6b'; g.beginPath(); g.arc(186, 46, 17, 0, 7); g.globalAlpha = 0.18; g.fill(); g.globalAlpha = 1;
  // far + near skyline
  for (const [base, col, lit] of [[150, '#2a1d55', 0.25], [185, '#170f33', 0.55]]) {
    let x = -10;
    while (x < W) {
      const w = 22 + r() * 34, h = 30 + r() * 90;
      g.fillStyle = col; g.fillRect(x, base - h + 60, w, H);
      if (r() < 0.25) { g.fillRect(x + w / 2 - 2, base - h + 40, 4, 22); g.fillStyle = '#ff4f5e'; g.fillRect(x + w / 2 - 2, base - h + 38, 4, 4); }
      for (let wy = base - h + 68; wy < H - 6; wy += 10) for (let wx = x + 4; wx < x + w - 6; wx += 8) {
        if (r() < lit) { g.fillStyle = r() < 0.7 ? '#ffd166' : (r() < 0.5 ? '#ff9f6b' : '#9be7ff'); g.fillRect(wx, wy, 4, 5); }
      }
      x += w + 2 + r() * 6;
    }
  }
}
function drawNoren(g) {
  const W = 256, H = 256;
  g.fillStyle = '#2547a6'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 3) { g.fillStyle = `rgba(0,0,30,${0.05 + (y % 6 ? 0 : 0.05)})`; g.fillRect(0, y, W, 1); }
  g.fillStyle = '#1c3580'; g.fillRect(0, 0, W, 26); g.fillRect(0, H - 14, W, 14);
  // emblem (original): a white ring around a three-tongue flame
  const cx = W / 2, cy = 112;
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 60, 0, 7); g.fill();
  g.fillStyle = '#2547a6'; g.beginPath(); g.arc(cx, cy, 49, 0, 7); g.fill();
  const flame = (sc, col) => {
    g.fillStyle = col; g.beginPath();
    g.moveTo(cx, cy + 36 * sc);
    g.bezierCurveTo(cx - 34 * sc, cy + 34 * sc, cx - 36 * sc, cy - 4 * sc, cx - 16 * sc, cy - 22 * sc);
    g.bezierCurveTo(cx - 16 * sc, cy - 8 * sc, cx - 8 * sc, cy - 4 * sc, cx - 4 * sc, cy - 6 * sc);
    g.bezierCurveTo(cx - 10 * sc, cy - 22 * sc, cx - 2 * sc, cy - 36 * sc, cx + 6 * sc, cy - 42 * sc);
    g.bezierCurveTo(cx + 4 * sc, cy - 24 * sc, cx + 14 * sc, cy - 16 * sc, cx + 16 * sc, cy - 6 * sc);
    g.bezierCurveTo(cx + 20 * sc, cy - 12 * sc, cx + 22 * sc, cy - 18 * sc, cx + 20 * sc, cy - 24 * sc);
    g.bezierCurveTo(cx + 38 * sc, cy - 4 * sc, cx + 32 * sc, cy + 34 * sc, cx, cy + 36 * sc);
    g.fill();
  };
  flame(1, '#ffffff'); flame(0.5, '#ff6b3d');
  // panel slits
  g.fillStyle = 'rgba(0,0,20,0.45)'; for (const x of [64, 128, 192]) g.fillRect(x - 1, 26, 2, H);
}
function drawMenu(g, icons) {
  const W = 256, H = 256;
  g.fillStyle = '#6b3a1f'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff3d6'; rr(g, 10, 10, W - 20, H - 20, 8); g.fill();
  g.fillStyle = '#e03131'; g.fillRect(10, 10, W - 20, 30);
  g.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(70 + i * 29, 25, 5, 0, 7); g.fill(); }
  const keys = Object.keys(RECIPES);
  keys.forEach((k, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 18 + col * 118, y = 46 + row * 50;
    if (i === keys.length - 1 && keys.length % 2) { /* last one centred */ }
    g.fillStyle = 'rgba(122,74,40,0.12)'; rr(g, x, y, 108, 44, 6); g.fill();
    if (icons && icons[k]) g.drawImage(icons[k], x + 2, y, 46, 46);
    else { g.fillStyle = '#f8f4ec'; g.beginPath(); g.ellipse(x + 24, y + 26, 20, 11, 0, 0, 7); g.fill(); }
    g.fillStyle = '#1a1a2e'; g.font = '900 22px "Trebuchet MS", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(RECIPES[k].price + '€', x + 52, y + 24);
  });
}
function drawDecals(g, icons) {
  const at = (name, fn) => { const d = DECAL[name]; g.save(); g.translate(d[0], d[1]); g.beginPath(); g.rect(0, 0, d[2], d[3]); g.clip(); fn(d[2], d[3]); g.restore(); };
  at('white', (w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); });
  {
    const nc = document.createElement('canvas'); nc.width = 512; nc.height = 128;
    drawNeon(nc.getContext('2d'));
    g.drawImage(nc, 0, 0, 256, 128, DECAL.neonL[0], DECAL.neonL[1], 256, 128);
    g.drawImage(nc, 256, 0, 256, 128, DECAL.neonR[0], DECAL.neonR[1], 256, 128);
  }
  at('city', () => drawCity(g));
  at('noren', () => drawNoren(g));
  at('menu', () => drawMenu(g, icons));
  at('lantern', (w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#d9d0d0'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(1, '#d9d0d0');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(90,20,20,0.35)'; for (let y = 6; y < h; y += 12) g.fillRect(0, y, w, 2);
    g.fillStyle = 'rgba(40,10,10,0.6)'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
    g.strokeStyle = '#2b1010'; g.lineWidth = 5; g.beginPath(); g.arc(w * 0.25, h / 2, 14, 0, 7); g.stroke(); g.beginPath(); g.arc(w * 0.75, h / 2, 14, 0, 7); g.stroke();
  });
  at('fan', (w, h) => {
    g.fillStyle = '#f1f3f5'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1c7ed6'; g.lineWidth = 4;
    for (let row = 0; row < 7; row++) for (let i = -1; i < 6; i++) { const x = i * 26 + (row % 2) * 13, y = row * 20 + 8; for (const r of [12, 7]) { g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.stroke(); } }
    g.fillStyle = '#e03131'; g.beginPath(); g.arc(w * 0.66, h * 0.36, 18, 0, 7); g.fill();
  });
  at('drum', (w, h) => {
    g.fillStyle = '#f3e5c8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7a4524'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, 7); g.stroke();
    g.fillStyle = '#c92a2a'; for (let i = 0; i < 3; i++) { const a = i * 2.094; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 18, h / 2 + Math.sin(a) * 18, 11, 0, 7); g.fill(); }
  });
  at('steak', (w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, 20 + i * 24); g.bezierCurveTo(40, 10 + i * 24, 80, 34 + i * 24, w, 18 + i * 24); g.stroke(); }
    g.fillStyle = 'rgba(60,20,10,0.55)'; g.save(); g.translate(w / 2, h / 2); g.rotate(-0.7); for (let i = -3; i <= 3; i++) g.fillRect(i * 22 - 4, -h, 8, h * 2); g.restore();
  });
  at('shrimp', (w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(120,30,10,0.35)'; g.fillRect(i * 16, 0, 4, h); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(i * 16 + 5, 0, 3, h); }
  });
  at('egg', (w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,140,0,0.25)'; g.fillRect(0, h * 0.6, w, h * 0.4);
    g.fillStyle = 'rgba(255,255,255,1)'; g.shadowColor = '#fff'; g.shadowBlur = 8;
    g.beginPath(); g.ellipse(w * 0.3, h * 0.3, w * 0.12, h * 0.09, 0, 0, 7); g.fill(); g.shadowBlur = 0;
  });
  at('chicken', (w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(90,40,10,0.4)'; g.save(); g.translate(w / 2, h / 2); g.rotate(0.6); for (let i = -3; i <= 3; i++) g.fillRect(i * 24 - 4, -h, 7, h * 2); g.restore();
  });
  for (const k of FACES) at('face_' + k, (w) => { g.clearRect(0, 0, w, w); g.save(); g.scale(w / 128, w / 128); drawFace(g, k); g.restore(); });
}

/** rasterise the HUD's dish icons (inline SVG) for the menu board; resolves to {key: image} (or {} on failure) */
function loadDishIcons() {
  const keys = Object.keys(RECIPES);
  return Promise.all(keys.map((k) => new Promise((res) => {
    const img = new Image();
    const src = dishIcon(k).replace('<svg ', '<svg width="96" height="96" ');
    img.onload = () => res([k, img]); img.onerror = () => res([k, null]);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  }))).then((list) => Object.fromEntries(list.filter((e) => e[1])));
}

/** the shared atlas texture (built once; low quality = 512 px) */
export function getAtlas(quality = 'high') {
  if (atlas) return atlas;
  const S = quality === 'low' ? 0.5 : 1;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1024 * S;
  const g = cv.getContext('2d');
  drawTiles(g, S);
  g.save(); g.scale(S, S); drawDecals(g, null); g.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 1;
  if (S < 1) tex.minFilter = THREE.LinearMipmapNearestFilter; // phones: bilinear (one mip level per sample)
  tex.userData = { size: cv.width, maxLod: S < 1 ? 2 : 3 };
  atlas = tex;
  // the menu board gets the real dish icons once they are rasterised
  loadDishIcons().then((icons) => {
    if (!Object.keys(icons).length) return;
    g.save(); g.scale(S, S); const d = DECAL.menu; g.translate(d[0], d[1]); drawMenu(g, icons); g.restore();
    tex.needsUpdate = true;
  }).catch(() => {});
  return tex;
}

// ---------------------------------------------------------------- grill top
let grillBase = null;
/** brushed steel grill top with heat rings under each active station (u spans x -8..8, v spans z -2.2..2.2) */
export function grillTexture(quality, stations) {
  const S = quality === 'low' ? 0.5 : 1;
  const W = 1024 * S, H = 288 * S;
  if (!grillBase || grillBase.width !== W) {
    grillBase = document.createElement('canvas'); grillBase.width = W; grillBase.height = H;
    const g = grillBase.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H;
      const k = 0.86 + vn(u, v, 2, 64, 80) * 0.08 + vn(u * 4 % 1, v, 4, 64, 81) * 0.06 + (fbm(u, v, 4, 2, 82) - 0.5) * 0.06;
      const i = (y * W + x) * 4; d[i] = d[i + 1] = k * 255; d[i + 2] = Math.min(255, k * 262); d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.drawImage(grillBase, 0, 0);
  for (let st = 0; st < 4; st++) {
    const cx = ((st * 4 - 6 + 8) / 16) * W, cy = ((-0.3 + 2.2) / 4.4) * H;
    if (!stations.includes(st)) { g.fillStyle = 'rgba(40,46,56,0.35)'; g.fillRect(cx - W * 0.12, 0, W * 0.24, H); continue; }
    g.save(); g.translate(cx, cy); g.scale(1, 0.62);
    const R = W * 0.11;
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
    // faint heat tint (strong dark rings read like a stain on empty cells)
    gr.addColorStop(0, 'rgba(160,110,70,0.14)'); gr.addColorStop(0.5, 'rgba(190,140,80,0.12)'); gr.addColorStop(0.7, 'rgba(200,160,90,0.1)');
    gr.addColorStop(0.85, 'rgba(120,130,200,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
    g.restore();
  }
  // oil sheen streaks
  g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 12; i++) g.fillRect(0, (i / 12) * H, W, 2 * S);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------- glow sprite
let glow = null;
export function glowTexture() {
  if (glow) return glow;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glow = new THREE.CanvasTexture(cv);
  glow.colorSpace = THREE.SRGBColorSpace;
  return glow;
}
