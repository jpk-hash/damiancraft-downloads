import * as T from 'three';
import { assetUrl } from './paths.js';
import { CITY_BLOCK, CITY_SIDE, seededRandom, STREETSIDE, terrainHeight } from './world.js';

const box = new T.BoxGeometry();
const cylinder = new T.CylinderGeometry(1, 1, 1, 16);
const taper = new T.CylinderGeometry(.65, 1, 1, 7);
const panel = new T.PlaneGeometry();
const foliage = new T.IcosahedronGeometry(1, 1);
const random = seededRandom(707);
const textureBank = new Map();
export function cityTexture(name, tiles = 1, color = true) {
  const key = `${name}:${tiles}:${color}`;
  if (textureBank.has(key)) return textureBank.get(key);
  const map = new T.TextureLoader().load(assetUrl(`materials/${name}.webp`));
  if (color) map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.setScalar(tiles);
  map.anisotropy = 4;
  textureBank.set(key, map);
  return map;
}

function physical(color, options = {}) {
  return new T.MeshStandardMaterial({ color, roughness: .76, ...options });
}

function glow(color, intensity) {
  return physical(color, { emissive: color, emissiveIntensity: intensity, roughness: .4 });
}

function paintedTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

class StreetBatch {
  constructor(scene) {
    this.scene = scene;
    this.shapes = new Map();
  }

  add(mat, x, y, z, w, h, d, yaw = 0, geometry = box, pitch = 0, roll = 0) {
    if (!this.shapes.has(geometry)) this.shapes.set(geometry, new Map());
    const materials = this.shapes.get(geometry);
    if (!materials.has(mat)) materials.set(mat, []);
    materials.get(mat).push({ x, y, z, w, h, d, yaw, pitch, roll });
  }

  finish() {
    const temp = new T.Object3D();
    const up = new T.Vector3(0, 1, 0);
    const surfaceNormal = new T.Vector3();
    const tilt = new T.Quaternion();
    for (const [geometry, materials] of this.shapes) {
      for (const [mat, parts] of materials) {
        const mesh = new T.InstancedMesh(geometry, mat, parts.length);
        parts.forEach(({ x, y, z, w, h, d, yaw, pitch, roll }, index) => {
          temp.position.set(x, y + terrainHeight({ x, z }), z);
          temp.scale.set(w, h, d);
          temp.rotation.set(pitch, yaw, roll, 'YXZ');
          if (geometry === panel && pitch === -Math.PI / 2) {
            const dx = terrainHeight({ x: x + .5, z }) - terrainHeight({ x: x - .5, z });
            const dz = terrainHeight({ x, z: z + .5 }) - terrainHeight({ x, z: z - .5 });
            surfaceNormal.set(-dx, 1, -dz).normalize();
            temp.quaternion.premultiply(tilt.setFromUnitVectors(up, surfaceNormal));
          }
          temp.updateMatrix();
          mesh.setMatrixAt(index, temp.matrix);
        });
        mesh.receiveShadow = mat.isMeshStandardMaterial;
        this.scene.add(mesh);
      }
    }
  }
}

function sign(scene, text, subtext, x, y, z, w, h, yaw, color, powered) {
  const map = paintedTexture(512, 160, (ctx, width, height) => {
    ctx.fillStyle = '#172123';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(7, 7, width - 14, height - 14);
    ctx.fillStyle = color;
    ctx.font = '700 59px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, width / 2, subtext ? 81 : 101, width - 42);
    if (subtext) {
      ctx.font = '500 21px monospace';
      ctx.fillText(subtext, width / 2, 119, width - 42);
    }
  });
  const mat = new T.MeshBasicMaterial({ map, color: 0xffffff, toneMapped: false });
  const label = new T.Mesh(panel, mat);
  label.position.set(x, y + terrainHeight({ x, z }), z);
  label.scale.set(w, h, 1);
  label.rotation.y = yaw;
  scene.add(label);
  if (powered) powered.push(mat);
}

function streetFurniture(batch, mat) {
  for (const prop of STREETSIDE) {
    const { x, z, w, h, d, kind } = prop;
    if (kind === 'cabinet') {
      batch.add(mat.concrete, x, .14, z, w + .20, .26, d + .22);
      batch.add(mat.steel, x, h / 2 + .19, z, w, h - .35, d);
      batch.add(mat.dark, x, h - .12, z, w + .06, .15, d + .07);
      batch.add(mat.mint, x, .98, z + d / 2 + .018, .16, .05, .03);
      batch.add(mat.paper, x, .75, z + d / 2 + .018, .18, .17, .03);
    } else if (kind === 'planter') {
      batch.add(mat.concrete, x, h / 2, z, w, h, d);
      batch.add(mat.earth, x, h + .011, z, w - .21, .03, d - .21);
      for (let i = 0; i < 7; i++) {
        const height = .24 + random() * .43;
        batch.add(i % 2 ? mat.leaves : mat.leavesLight, x + (random() - .5) * (w - .28),
          h + height * .54, z + (random() - .5) * (d - .30), .46, height, .5, random() * 6.28, foliage);
      }
    } else {
      batch.add(mat.steel, x, h / 2, z, w * .5, h, d * .5, 0, cylinder);
      batch.add(mat.amber, x, h * .77, z, w * .51, .15, d * .51, 0, cylinder);
      batch.add(mat.dark, x, .12, z, w * .68, .24, d * .68, 0, cylinder);
    }
  }
}

function roadPaint(batch, mat, x, z, w, d, yaw = 0) {
  batch.add(mat, x, -.025, z, w, d, 1, yaw, panel, -Math.PI / 2);
}

function dressing(batch, mat) {
  const puddles = new T.MeshBasicMaterial({
    map: paintedTexture(128, 128, (ctx, w, h) => {
      const center = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      center.addColorStop(0, '#8b919e8f');
      center.addColorStop(.44, '#7d8f9c66');
      center.addColorStop(.75, '#5e6f7966');
      center.addColorStop(1, '#455d6600');
      ctx.fillStyle = center;
      ctx.fillRect(0, 0, w, h);
    }),
    transparent: true, depthWrite: false, color: 0xaec8ce, opacity: .49,
  });
  const last = CITY_SIDE / CITY_BLOCK / 2 - 1;
  for (let k = -last; k <= last; k++) {
    const lane = k * CITY_BLOCK;
    for (let i = -last; i <= last; i++) {
      const cross = i * CITY_BLOCK;
      if (Math.abs(k) > 3 || Math.abs(i) > 3) {
        for (const side of [-1, 1]) {
          roadPaint(batch, mat.faded, lane, cross + side * 11, .13, 4.4);
          roadPaint(batch, mat.faded, cross + side * 11, lane, .13, 4.4, Math.PI / 2);
        }
        continue;
      }
      for (const offset of [-1, 1]) {
        for (let stripe = -3.5; stripe < 4; stripe += .95) {
          roadPaint(batch, mat.paint, lane + stripe, cross + offset * 5.7, .56, 2.18);
          roadPaint(batch, mat.paint, cross + offset * 5.7, lane + stripe, .56, 2.18, Math.PI / 2);
        }
      }
      for (let j = 8; j < 29; j += 4.4) {
        roadPaint(batch, mat.faded, lane - .10, cross + j, .083, 2);
        roadPaint(batch, mat.faded, lane + .10, cross + j, .083, 2);
        roadPaint(batch, mat.faded, cross + j, lane - .10, .083, 2, Math.PI / 2);
        roadPaint(batch, mat.faded, cross + j, lane + .10, .083, 2, Math.PI / 2);
      }
      for (const offset of [-1, 1]) {
        for (let n = 0; n < 2; n++) {
          roadPaint(batch, puddles, lane + offset * (2.4 + random()), cross + .9 + random() * 26, .5 + random() * 1.45, 1 + random() * 7);
        }
      }
    }
  }
  for (let i = 0; i < 100; i++) {
    const x = (random() - .5) * 19;
    const z = -3 - random() * 31;
    const y = Math.abs(x) > 4.8 ? .08 : -.04;
    if (random() > .38) {
      batch.add(mat[(i % 2) ? 'paper' : 'earth'], x, y + .025, z,
        .06 + random() * .18, .008 + random() * .06, .07 + random() * .26, random() * Math.PI * 2);
    }
  }
  for (const x of [-4.28, 4.28]) {
    for (let i = 0; i < 7; i++) {
      const z = 2 - i * 5.1;
      batch.add(mat.dark, x, -.027, z, .51, .038, .69);
      for (let k = -3; k <= 3; k++) batch.add(mat.steel, x + k * .058, -.003, z, .019, .012, .64);
    }
  }
}

function checkpoint(batch, scene, mat, poweredSigns) {
  const z = -29.8;
  for (const x of [-4.98, 4.98]) {
    batch.add(mat.concrete, x, .25, z, .81, .5, 1.19);
    batch.add(mat.steel, x, 2.78, z, .34, 5.3, .65);
    batch.add(mat.dark, x, 2.54, z + .36, .2, 3.25, .13);
    batch.add(mat.amber, x, 2.65, z + .45, .08, 2.21, .045);
    batch.add(mat.amber, x, 5.92, z, .21, .21, .21, 0, cylinder);
  }
  batch.add(mat.steel, 0, 5.49, z, 10.29, .46, .82);
  batch.add(mat.dark, 0, 5.04, z, 7.44, .75, .32);
  batch.add(mat.amber, 0, 4.64, z + .13, 7.43, .054, .22);
  sign(scene, 'PERIMETER CONTROL', 'TRANSIT CORRIDOR  /  KEEP CLEAR', 0, 5.04, z + .424, 7.25, 1.07, 0, '#ffd389', poweredSigns);
  for (const x of [-4.7, 4.7]) {
    for (let i = 0; i < 4; i++) {
      const cz = z + 2.6 + i * .88;
      batch.add(mat.rust, x, .29, cz, .22, .43, .23, 0, taper);
      batch.add(mat.paint, x, .36, cz, .155, .058, .155, 0, taper);
      batch.add(mat.dark, x, .075, cz, .54, .10, .54);
    }
  }
  for (let i = 0; i < 7; i++) {
    roadPaint(batch, i % 2 ? mat.paint : mat.faded, i * 1.04 - 3.12, z + 4.9, .48, 1.37, -.47);
  }
}

function tramPlaza(batch, scene, mat, poweredSigns) {
  const z = -16.5;
  const x = -8.2;
  batch.add(mat.concrete, x - .7, .105, z, 4.45, .21, 10.6);
  batch.add(mat.steel, x - .8, 2.74, z, 3.44, .19, 6.25);
  batch.add(mat.rust, x - .7, 2.87, z + 2.88, 3.73, .25, .46);
  batch.add(mat.mint, x + .76, 2.62, z, .058, .08, 5.9);
  for (const dx of [-2.18, .68]) {
    for (const dz of [-2.88, 2.88]) {
      batch.add(mat.steel, x + dx, 1.44, z + dz, .10, 2.63, .10);
    }
  }
  batch.add(mat.glass, x - 2.15, 1.41, z, .075, 2.35, 5.69);
  batch.add(mat.dark, x - 1.64, .74, z + .8, .43, .12, 2.48);
  for (const dz of [-.6, 2.19]) batch.add(mat.steel, x - 1.64, .43, z + dz, .30, .62, .14);
  sign(scene, 'NORTHLINE', 'PLATFORM 01', x - .75, 2.91, z + 3.11, 3.48, .58, 0, '#a3ded5', poweredSigns);
  sign(scene, 'NO SERVICE', 'TEMPORARILY SUSPENDED', x - 2.06, 1.67, z - .95, 1.82, .70, Math.PI / 2, '#d5b87e');
}

function skylineLandmarks(batch, scene, mat, poweredSigns) {
  const works = [-84, -91, -98];
  for (let i = 0; i < works.length; i++) {
    const x = works[i];
    const z = -90 - i * 6.4;
    const h = 10 + i * 3.1;
    batch.add(mat.oxidized, x, h / 2, z, 2.9, h, 2.9, 0, cylinder);
    batch.add(mat.steel, x, h - .29, z, 3.1, .4, 3.1, 0, cylinder);
    batch.add(mat.steel, x, .64, z, 3.17, 1.3, 3.17, 0, cylinder);
    batch.add(mat.amber, x, h + .1, z, .25, .22, .25, 0, cylinder);
  }
  for (const x of [55, 89]) batch.add(mat.steel, x, 21, -88, 1.32, 42, 1.32);
  batch.add(mat.steel, 72, 27.75, -88, 35, .52, 3.2);
  batch.add(mat.glass, 72, 29.1, -88, 35, 2.22, 3.2);
  batch.add(mat.steel, 72, 30.39, -88, 35, .37, 3.44);
  batch.add(mat.mint, 72, 27.95, -86.3, 34, .095, .095);
  sign(scene, 'GLASS DISTRICT', 'CIVIC SKYWALK', 72, 29, -86.29, 7.7, 1.62, 0, '#70cfc9', poweredSigns);

  for (const x of [-12, 12]) {
    batch.add(mat.steel, x, 12.35, -88, 1.08, 24.7, 1.08);
    batch.add(mat.amber, x, 25, -88, .22, .35, .22);
  }
  batch.add(mat.steel, 0, 20.7, -88, 24.8, .48, 3.25);
  batch.add(mat.glass, 0, 21.6, -88, 24.8, 1.85, 3.06);
  batch.add(mat.steel, 0, 22.65, -88, 24.8, .30, 3.32);
  batch.add(mat.mint, 0, 20.95, -86.43, 24.1, .11, .075);
  for (let x = -11; x < 12; x += 2.75) batch.add(mat.steel, x, 21.61, -86.44, .18, 1.85, .14);
  sign(scene, 'NORTHLINE', 'STATION CLOSED', 0, 21.82, -86.35, 5.1, 1.33, 0, '#99d0c8', poweredSigns);

  for (const x of [-78, -67]) {
    batch.add(mat.brick, x, 2.05, 76, .74, 4.10, .74);
    batch.add(mat.concrete, x, 4.21, 76, .99, .23, .99);
  }
  batch.add(mat.rust, -72.5, 4.33, 76, 11.9, .27, 1.36);
  batch.add(mat.amber, -72.5, 4.18, 75.44, 10.1, .045, .09);
  sign(scene, 'OLD MARKET', 'NIGHT TRADING SUSPENDED', -72.5, 4.81, 76.04, 8.1, 1.43, 0, '#edb284', poweredSigns);
}

export function renderStreetscape(scene) {
  const mat = {
    paint: physical(0x99968a, { roughness: .87 }),
    faded: physical(0xa0814b, { roughness: .89 }),
    concrete: physical(0x888f89, { map: cityTexture('concrete', 2) }),
    steel: physical(0x516b6d, { metalness: .46 }),
    brick: physical(0xc4ada0, { map: cityTexture('brick', 2) }),
    dark: physical(0x21292a),
    rust: physical(0xb76643),
    oxidized: physical(0x647777, { map: cityTexture('concrete', 3), roughness: .65, metalness: .3 }),
    wood: physical(0x655445),
    paper: physical(0xb5b1a0),
    earth: physical(0x4b4b39),
    leaves: physical(0x3f5c4a),
    leavesLight: physical(0x75835d),
    glass: physical(0x36545a, { metalness: .3, roughness: .24 }),
    mint: glow(0x72bfb0, 1.5),
    amber: glow(0xf8a55d, 1.4),
  };

  const batch = new StreetBatch(scene);
  const poweredSigns = [];
  checkpoint(batch, scene, mat, poweredSigns);
  tramPlaza(batch, scene, mat, poweredSigns);
  skylineLandmarks(batch, scene, mat, poweredSigns);
  streetFurniture(batch, mat);
  dressing(batch, mat);
  batch.finish();

  const checkpointLight = new T.PointLight(0xffaf62, 39, 12, 2);
  checkpointLight.position.set(0, 4.33 + terrainHeight({ x: 0, z: -29.4 }), -29.4);
  scene.add(checkpointLight);

  return (blackout, night, time) => {
    const power = blackout ? 0 : 1;
    mat.mint.emissiveIntensity = power * (1.15 + night * 1.9);
    mat.amber.emissiveIntensity = power * (1.2 + night * 2.0);
    const color = blackout ? 0x414747 : 0xffffff;
    for (const sign of poweredSigns) sign.color.setHex(color);
    checkpointLight.intensity = power * (31 + night * 32) * (.84 + Math.sin(time * 1.7) * .16);
  };
}
