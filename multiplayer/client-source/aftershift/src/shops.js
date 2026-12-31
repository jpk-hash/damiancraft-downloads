import * as T from 'three';
import { STORES, seededRandom } from './world.js';
import { cityTexture } from './streetscape.js';

const box = new T.BoxGeometry();
const plane = new T.PlaneGeometry();
const random = seededRandom(8507);
const standard = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: .78, ...options });

function sign(text, caption, color, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#142022';
  ctx.fillRect(0, 0, 640, 160);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 628, 148);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.font = '700 58px sans-serif';
  ctx.fillText(text.toUpperCase(), 320, 75, 598);
  ctx.font = '500 24px monospace';
  ctx.fillText(caption, 320, 119, 598);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(plane, new T.MeshBasicMaterial({ map, toneMapped: false }));
  mesh.scale.set(width, height, 1);
  return mesh;
}

function placeSign(parent, text, caption, color, x, y, z, width, height, yaw = 0) {
  // Keep the lettering on its own plane so power can dim it independently.
  const mesh = sign(text, caption, color, width, height);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  parent.add(mesh);
  return mesh.material;
}

function furniture(store, add, mat) {
  const { w, d } = store.building;
  if (store.key === 'southbank') {
    for (const side of [-1, 1]) {
      for (const z of [-3, .1, 3.2]) {
        const x = side * (w / 2 - 2.2);
        add(mat.dark, x, .64, z, .075, 1.16, .075);
        add(mat.wood, x, 1.22, z, 1.12, .10, 1.09);
        for (const seat of [-1, 1]) {
          add(mat.goods[4], x, .53, z + seat * .90, 1.04, .18, .41);
          add(mat.goods[4], x, .92, z + seat * 1.12, 1.05, .71, .115);
        }
        add(mat.goods[2], x + .22, 1.35, z, .135, .15, .135);
      }
    }
  } else if (store.key === 'nightshift') {
    for (const side of [-1, 1]) {
      for (const z of [-2.7, .25, 3.2]) {
        const x = side * (w / 2 - 2.33);
        add(mat.wood, x, .68, z, 1.32, 1.22, 1.5);
        for (let i = 0; i < 12; i++) add(mat.goods[i % 5], x, 1.25 + random() * .12, z - .64 + i * .115, 1.15, .32, .055);
      }
    }
    add(mat.steel, 1.9, 1.66, -d / 2 + 2.5, .82, .105, .52);
    add(mat.dark, 1.77, 1.73, -d / 2 + 2.45, .35, .03, .35);
  } else if (store.key === 'vale') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = side * (w / 2 - 1.55);
        const z = -4.0 + i * 1.54;
        add(mat.steel, x, .45, z, .92, .79, .78);
        add(mat.wood, x, .87, z, .94, .11, .82);
        add(mat.goods[0], x, 1.07, z, .32, .29, .45);
      }
    }
  }
  const shelfX = w / 2 - 1.12;
  const rows = ['southbank', 'nightshift'].includes(store.key) ? 1 : 3;
  for (const side of [-1, 1]) {
    for (let row = 0; row < rows; row++) {
      const z = (row - 1) * d * .23 - .7;
      const x = side * shelfX;
      add(mat.steel, x, 1.05, z, .52, 2.10, 2.2);
      for (const y of [.38, .92, 1.46]) {
        add(mat.wood, x - side * .20, y, z, .64, .08, 2.22);
        for (let i = 0; i < 5; i++) {
          const height = .15 + random() * .32;
          const depth = .13 + random() * .17;
          add(mat.goods[Math.floor(random() * mat.goods.length)], x - side * .39, y + .04 + height / 2,
            z - .83 + i * .4, depth, height, depth);
        }
      }
    }
  }
  const rearZ = -d / 2 + .42;
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 3.0);
    add(mat.steel, x, 1.14, rearZ, 3.1, 2.26, .54);
    for (let level = 0; level < 4; level++) {
      const y = .41 + level * .46;
      add(mat.wood, x, y, rearZ + .315, 3.07, .08, .70);
      for (let i = 0; i < 8; i++) {
        const h = .13 + random() * .23;
        add(mat.goods[(i + level) % mat.goods.length], x + (i - 3.5) * .37, y + h / 2 + .05,
          rearZ + .52, .15 + random() * .15, h, .21);
      }
    }
  }
  add(mat.wood, 1.9, .66, -d / 2 + 2.1, 2.64, 1.32, .91);
  add(mat.dark, 1.9, 1.36, -d / 2 + 2.1, 2.9, .14, .98);
  add(mat.steel, 1.34, 1.59, -d / 2 + 2.17, .42, .36, .26);
  add(mat.backup, 1.34, 1.62, -d / 2 + 2.02, .25, .11, .025);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 2.8;
    add(mat.dark, x, 3.53, -1.2, 1.78, .17, .37);
    add(mat.lamp, x, 3.43, -1.2, 1.64, .07, .23);
  }
}

function storefront(scene, store, mat) {
  const { x, z, w, d } = store.building;
  const group = new T.Group();
  group.position.set(x, store.y, z);
  scene.add(group);
  const batches = new Map();
  function add(material, x, y, z, w, h, d) {
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push([x, y, z, w, h, d]);
  }
  const front = d / 2;
  const doorWidth = store.door.w;
  const frontWidth = (w - doorWidth) / 2;
  add(mat.floor, 0, .035, 0, w, .07, d + .3);
  add(mat.dark, 0, 3.86, 0, w + .34, .45, d + .30);
  add(mat.plaster, 0, 3.61, 0, w - .26, .055, d - .25);
  for (let x = -w / 2 + 1; x < w / 2; x += 2) {
    add(mat.trim, x, 3.565, 0, .041, .043, d - .32);
    add(mat.trim, x, .076, 0, .032, .018, d - .38);
  }
  for (let z = -d / 2 + 1; z < d / 2; z += 2) {
    add(mat.trim, 0, 3.565, z, w - .40, .043, .041);
    add(mat.trim, 0, .076, z, w - .38, .018, .032);
  }
  add(mat.accent, 0, 2.78, -front + .19, w - .54, .085, .047);
  add(mat.wall, 0, 1.87, -front, w, 3.74, .36);
  for (const side of [-1, 1]) {
    const sideX = side * w / 2;
    const frontX = side * (doorWidth + w) / 4;
    add(mat.wall, sideX, 1.86, 0, .34, 3.72, d);
    add(mat.steel, frontX, 3.30, front, frontWidth, .90, .38);
    add(mat.wall, frontX, .30, front, frontWidth, .60, .40);
    add(mat.glass, frontX, 1.73, front + .02, frontWidth - .12, 2.30, .13);
    for (let i = 0; i < 3; i++) {
      add(mat.steel, frontX + (i - 1) * frontWidth / 3, 1.73, front + .12, .081, 2.32, .16);
    }
    add(mat.steel, side * doorWidth / 2, 1.85, front, .17, 3.71, .44);
    add(mat.accent, side * doorWidth / 2, 1.85, front + .245, .045, 2.43, .055);
  }
  add(mat.steel, 0, 3.25, front, doorWidth, .99, .40);
  add(mat.dark, 0, 3.84, front + .62, w + .32, .28, 1.42);
  add(mat.accent, 0, 3.68, front + 1.15, w - .42, .055, .16);
  add(mat.backup, 0, 2.78, front - .18, .37, .12, .10);
  const board = placeSign(group, store.name, store.category, store.color, 0, 4.22, front + .55,
    Math.min(8.1, w - 1), 1.18);
  const sideBoard = placeSign(group, store.name, 'ENTRANCE AROUND CORNER', store.color, -w / 2 - .19, 3.08, 0,
    Math.min(6.4, d - 1), 1.09, -Math.PI / 2);
  const counter = placeSign(group, store.key === 'bell' ? 'DISPENSARY' : 'CHECKOUT',
    store.key === 'bell' ? 'FIRST AID SUPPLIES' : store.category, store.color,
    1.14, 2.49, -front + .196, 3.74, .76);
  placeSign(group, 'EXIT', '', '#dc8a68', 0, 2.98, front - .235, 1.15, .33, Math.PI);
  furniture(store, add, mat);

  const dummy = new T.Object3D();
  for (const [material, parts] of batches) {
    const mesh = new T.InstancedMesh(box, material, parts.length);
    parts.forEach(([x, y, z, w, h, d], index) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return [board, sideBoard, counter];
}

export function renderShops(scene) {
  const lamp = standard(0xe2e0b3, { emissive: 0xc1e6cd, emissiveIntensity: .9 });
  const backup = standard(0x9d2c28, { emissive: 0xb9452c, emissiveIntensity: .7 });
  const shared = {
    floor: standard(0xb4a894, { map: cityTexture('concrete', 6) }),
    wall: standard(0xbcb4a8, {
      map: cityTexture('brick', 4), normalMap: cityTexture('brick-normal', 4, false),
      roughnessMap: cityTexture('brick-rough', 4, false),
      normalScale: new T.Vector2(.55, .55), emissive: 0x221d18, emissiveIntensity: .35,
    }),
    plaster: standard(0xa29e8d, { emissive: 0x302f28, emissiveIntensity: .63 }),
    trim: standard(0x58554d),
    steel: standard(0x384d4c, { metalness: .25 }),
    wood: standard(0x6d5540), dark: standard(0x1c282b),
    glass: standard(0x9db4b8, {
      transparent: true, opacity: .34, depthWrite: false, roughness: .11, metalness: .37,
    }),
    goods: [0xa3774a, 0x54766e, 0x93775f, 0x8f9b89, 0x9b4c46].map(color => standard(color)),
    lamp, backup,
  };
  const stores = STORES.map(store => {
    const accent = standard(store.color, { emissive: store.color, emissiveIntensity: 1.1 });
    const boards = storefront(scene, store, { ...shared, accent });
    return { store, accent, boards };
  });
  const light = new T.PointLight(0xaad7bf, 0, 18, 1.7);
  scene.add(light);
  return (player, blackout, night, time) => {
    const flicker = night > .45 && Math.sin(time * 6.71) * Math.sin(time * 17.37) > .86 ? .38 : 1;
    const power = blackout ? 0 : flicker;
    lamp.emissiveIntensity = power * (1.0 + night * .72);
    backup.emissiveIntensity = blackout ? 1.8 : .35;
    let closest = null;
    let closestSquared = 19 ** 2;
    for (const { store, accent, boards } of stores) {
      accent.emissiveIntensity = power * (1.05 + night * .9);
      for (const board of boards) board.color.setHex(blackout ? 0x4b4c48 : 0xffffff);
      const { x, z } = store.building;
      const squared = (x - player.x) ** 2 + (z - player.z) ** 2;
      if (squared < closestSquared) {
        closest = store;
        closestSquared = squared;
      }
    }
    light.intensity = closest ? blackout ? 12 : 49 * power : 0;
    if (closest) {
      light.color.setHex(blackout ? 0xce5434 : closest.light);
      light.position.set(closest.building.x, closest.y + 2.9, closest.door.z - 3.4);
    }
  };
}
