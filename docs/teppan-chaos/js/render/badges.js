// Item/customer badges drawn into a single small CanvasTexture atlas (4x4 cells) used by sprites.
import * as THREE from 'three';

export const BADGE = { bang: 0, flip: 1, stir: 2, crack: 3, chop1: 4, chop2: 5, chop3: 6, star: 7, zzz: 8, warn: 9, check: 10, you: 11 };
let atlas = null;
const mats = new Map();

function draw() {
  const S = 64, cv = document.createElement('canvas');
  cv.width = cv.height = S * 4;
  const g = cv.getContext('2d');
  const cell = (i, fn) => { g.save(); g.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); fn(); g.restore(); };
  const disc = (fill, r = 27) => {
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill();
    g.lineWidth = 4; g.strokeStyle = '#1a1a2e'; g.stroke();
  };
  const ink = '#1a1a2e';
  g.lineCap = 'round'; g.lineJoin = 'round';
  cell(BADGE.bang, () => { disc('#ffd43b'); g.fillStyle = ink; g.fillRect(-5, -18, 10, 24); g.beginPath(); g.arc(0, 14, 5.5, 0, 7); g.fill(); });
  cell(BADGE.flip, () => {
    disc('#ffd43b'); g.strokeStyle = ink; g.lineWidth = 6;
    g.beginPath(); g.arc(0, 0, 14, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    g.beginPath(); g.arc(0, 0, 14, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
    g.fillStyle = ink;
    g.beginPath(); g.moveTo(14, -12); g.lineTo(22, -2); g.lineTo(8, -2); g.fill();
    g.beginPath(); g.moveTo(-14, 12); g.lineTo(-22, 2); g.lineTo(-8, 2); g.fill();
  });
  cell(BADGE.stir, () => {
    disc('#ffd43b'); g.strokeStyle = ink; g.lineWidth = 5; g.beginPath();
    for (let a = 0; a < Math.PI * 4; a += 0.2) { const r = 3 + a * 1.4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.stroke();
  });
  cell(BADGE.crack, () => {
    disc('#ffd43b'); g.fillStyle = '#fff8e8'; g.beginPath(); g.ellipse(0, 2, 13, 17, 0, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = ink; g.stroke();
    g.beginPath(); g.moveTo(-13, 0); g.lineTo(-6, -5); g.lineTo(0, 2); g.lineTo(6, -5); g.lineTo(13, 0); g.stroke();
  });
  for (let n = 1; n <= 3; n++) cell(BADGE['chop' + n], () => {
    disc('#ffffff');
    g.fillStyle = '#adb5bd'; g.beginPath(); g.moveTo(-16, 4); g.lineTo(12, -16); g.lineTo(16, -10); g.lineTo(-10, 10); g.closePath(); g.fill();
    g.strokeStyle = ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#8b5a2b'; g.fillRect(-20, 6, 10, 8);
    g.fillStyle = '#e03131';
    for (let i = 0; i < n; i++) { g.beginPath(); g.arc(-8 + i * 9, 18, 4.5, 0, 7); g.fill(); }
  });
  cell(BADGE.star, () => {
    g.fillStyle = '#ffd43b'; g.strokeStyle = '#e67700'; g.lineWidth = 4; g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 26, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.stroke();
  });
  cell(BADGE.zzz, () => {
    g.strokeStyle = '#ffffff'; g.lineWidth = 6;
    const z = (x, y, s) => { g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x - s, y + s); g.lineTo(x + s, y + s); g.stroke(); };
    g.strokeStyle = '#1a1a2e'; g.lineWidth = 9; z(-10, 8, 10); z(12, -14, 7);
    g.strokeStyle = '#a5d8ff'; g.lineWidth = 5; z(-10, 8, 10); z(12, -14, 7);
  });
  cell(BADGE.warn, () => {
    disc('#ff6b00');
    g.fillStyle = '#ffd43b'; g.beginPath(); g.moveTo(0, -18); g.quadraticCurveTo(14, -2, 9, 10); g.quadraticCurveTo(0, 20, -9, 10); g.quadraticCurveTo(-14, -2, 0, -18); g.fill();
  });
  cell(BADGE.check, () => { disc('#51cf66'); g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); g.moveTo(-12, 0); g.lineTo(-3, 10); g.lineTo(13, -10); g.stroke(); });
  cell(BADGE.you, () => {
    g.fillStyle = '#ffffff'; g.strokeStyle = ink; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-16, -18); g.lineTo(16, -18); g.lineTo(0, 16); g.closePath(); g.fill(); g.stroke();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  return tex;
}

export function badgeMaterial(i) {
  if (!atlas) atlas = draw();
  let m = mats.get(i);
  if (!m) {
    const t = atlas.clone();
    t.repeat.set(0.25, 0.25);
    t.offset.set((i % 4) * 0.25, 0.75 - Math.floor(i / 4) * 0.25);
    t.needsUpdate = true;
    m = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true });
    mats.set(i, m);
  }
  return m;
}

export function makeBadge() {
  const s = new THREE.Sprite(badgeMaterial(BADGE.bang));
  s.scale.set(0.6, 0.6, 1);
  s.renderOrder = 10;
  s.visible = false;
  s.userData.cell = BADGE.bang;
  return s;
}
export function setBadge(s, cell) {
  if (cell == null) { s.visible = false; return; }
  s.visible = true;
  if (s.userData.cell !== cell) { s.material = badgeMaterial(cell); s.userData.cell = cell; }
}
