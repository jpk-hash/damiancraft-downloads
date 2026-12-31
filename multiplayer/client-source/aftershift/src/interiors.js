import * as T from 'three';
import { CITY_BLOCK, FLOOD_SURFACE, HOUSES, terrainHeight } from './world.js';
import { exteriorWalls } from './house-plans.js';
import { cityTexture } from './streetscape.js';

const cube = new T.BoxGeometry();
const matrix = new T.Object3D();
const color = new T.Color();
const accents = [0x7b4645, 0x436965, 0x857048, 0x5f6781, 0x67734c, 0x7a5c46, 0x655b71];
const buffer = (draw, target, receivesShadow) => {
  draw.forEach(([x, y, z, w, h, d, shade], i) => {
    matrix.position.set(x, y, z);
    matrix.scale.set(w, h, d);
    matrix.updateMatrix();
    target.setMatrixAt(i, matrix.matrix);
    target.setColorAt(i, color.setHex(shade));
  });
  target.receiveShadow = receivesShadow;
  target.computeBoundingSphere();
  return target;
};

function batch(group, draw, material, receivesShadow = true) {
  if (!draw.length) return;
  group.add(buffer(draw, new T.InstancedMesh(cube, material, draw.length), receivesShadow));
}

function surface(options) {
  return new T.MeshStandardMaterial({ roughness: .85, ...options });
}

function materials() {
  return {
    solid: surface(),
    reclaimed: surface({ map: cityTexture('reclaimed-oak'), roughness: .93 }),
    plaster: surface({
      map: cityTexture('precast', 2),
      normalMap: cityTexture('precast-normal', 2, false),
      normalScale: new T.Vector2(.56, .56),
    }),
    inside: surface({ map: cityTexture('concrete', 2), normalScale: new T.Vector2(.20, .20) }),
    floor: surface({
      map: cityTexture('station-floor', 3),
      normalMap: cityTexture('station-floor-normal', 3, false),
      roughnessMap: cityTexture('station-floor-rough', 3, false),
    }),
    signal: surface({ emissive: 0xe9a27a, emissiveIntensity: .30 }),
  };
}

function exterior(house, draw, trim) {
  const { building: b, front, doorX, doorWidth, height, y, theme, tint } = house;
  const shade = color.setHex(theme.wall).offsetHSL(0, -.05, (tint - 4) * .027).getHex();
  for (const wall of exteriorWalls(b, front, doorX, doorWidth, height)) {
    draw.push([wall.x, y + height / 2, wall.z, wall.w, height, wall.d, shade]);
  }
  const door = house.door;
  draw.push([door.x, y + (height + 2.68) / 2, door.z, doorWidth, height - 2.68, .35, shade]);
  const perimeter = 0x303733;
  for (const side of [-1, 1]) {
    trim.push([door.x + side * (doorWidth / 2 + .065), y + 1.33, door.z, .14, 2.66, .49, perimeter]);
  }
  trim.push([door.x, y + 2.7, door.z, doorWidth + .38, .14, .51, perimeter]);
  trim.push([door.x, y + .035, door.z, doorWidth, .09, .68, 0x77726a]);
  trim.push([door.x, y + 2.91, door.z + .4 * front, .64, .15, .13, 0xcfb988]);
  const row = [-.34, -.17, 0, .17, .34];
  for (const u of row) {
    const glaze = u === -.17 || u === .34 ? 0x4e5b59 : 0x354043;
    for (const side of [-1, 1]) {
      trim.push([b.x + side * (b.w / 2 + .211), y + 1.95, b.z + u * b.d, .10, 1.25, 1.75, 0x575451]);
      trim.push([b.x + side * (b.w / 2 + .268), y + 1.96, b.z + u * b.d, .03, 1.08, 1.58, glaze]);
    }
    for (const side of [-1, 1]) {
      if (side === front && Math.abs(u * b.w - doorX) < 2.38) continue;
      const z = b.z + side * (b.d / 2 + .21);
      trim.push([b.x + u * b.w, y + 2, z, 1.75, 1.26, .10, 0x575451]);
      trim.push([b.x + u * b.w, y + 2.02, z + side * .058, 1.57, 1.08, .03, glaze]);
    }
  }
}

function address(house, shared) {
  const panel = document.createElement('canvas');
  panel.width = 256;
  panel.height = 64;
  const ctx = panel.getContext('2d');
  ctx.fillStyle = '#353c36';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#baad83';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#efe1bf';
  ctx.textAlign = 'center';
  ctx.font = '600 23px monospace';
  ctx.fillText(house.theme.name.toUpperCase(), 128, 29, 240);
  ctx.font = '18px monospace';
  ctx.fillText(String(house.number), 128, 51);
  const map = new T.CanvasTexture(panel);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({ map });
  const sign = new T.Mesh(shared, material);
  sign.position.set(house.doorX, 2.99, house.front * (house.building.d / 2 + .53));
  sign.rotation.y = house.front === 1 ? 0 : Math.PI;
  return sign;
}

function furnish(add, trim, { x, z, kind, back }, accent, worn) {
  const wood = 0x6f5040;
  const steel = 0x536467;
  const black = 0x2d3330;
  const cement = 0xa0a8a3;
  const part = (dx, y, dz, w, h, d, shade) => (shade === wood ? trim : add)(x + dx, y, z + dz * back, w, h, d, shade === wood ? 0xb0a68f : shade);
  const legs = (w, d, height, shade) => {
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) part(side * w, height / 2, end * d, .115, height, .115, shade);
    }
  };
  switch (kind) {
    case 'sofa':
    case 'booth': {
      part(0, .34, 0, 2.40, .48, 1.02, worn ? 0x5a483b : accent);
      part(0, .81, .43, 2.41, .73, .24, accent);
      for (const side of [-1, 1]) {
        part(side * 1.11, .65, -.02, .25, .42, .97, accent);
        part(side * .49, .63, -.05, .94, .15, .68, accent);
      }
      if (kind === 'booth') {
        part(0, .74, -1.08, 1.66, .07, .63, wood);
        part(0, .34, -1.08, .11, .68, .11, black);
      }
      break;
    }
    case 'bed':
    case 'exam':
      legs(.53, .95, .39, steel);
      part(0, .40, 0, 1.37, .13, 2.22, steel);
      part(0, .55, 0, 1.33, .24, 2.14, cement);
      part(0, .69, .65, .93, .12, .51, 0xbab8a3);
      part(0, .68, -.32, 1.24, .06, 1.32, accent);
      part(0, .72, 1.05, 1.44, .70, .11, wood);
      break;
    case 'desk':
    case 'table':
    case 'workbench':
      legs(.89, .33, .83, kind === 'workbench' ? steel : wood);
      part(0, .89, 0, 2.10, .13, .88, wood);
      if (kind !== 'table') {
        part(-.66, .64, .10, .54, .38, .66, steel);
        part(.28, 1.02, .05, .47, .11, .28, accent);
        part(.60, 1.10, .15, .25, .25, .46, black);
        part(-.48, 1.0, -.21, .31, .06, .25, cement);
      } else {
        part(0, .99, -.05, .64, .09, .38, accent);
        part(-.57, .97, .22, .30, .025, .23, 0xa99a81);
      }
      break;
    case 'shelves':
      for (const side of [-1, 1]) part(side * .97, .96, 0, .09, 1.90, .61, steel);
      for (let row = 0; row < 4; row++) {
        part(0, .34 + row * .44, 0, 2.00, .075, .60, wood);
        for (let i = 0; i < 3; i++) {
          const h = .12 + .075 * ((row * 2 + i + Number(worn)) % 3);
          part(-.65 + i * .64, .38 + row * .44 + h / 2, .04, .23 + i * .07, h, .33, i % 2 ? cement : accent);
        }
      }
      break;
    case 'kitchen':
    case 'washer':
      for (const side of [-1, 1]) {
        part(side * .50, .48, 0, .96, .91, .78, cement);
        part(side * .50, .56, -.398, .63, .53, .045, kind === 'washer' ? steel : accent);
        part(side * .50, .79, -.427, .35, .055, .049, black);
      }
      part(0, .96, 0, 2.06, .10, .85, steel);
      part(.68, 1.025, .11, .43, .07, .32, black);
      break;
    case 'locker':
      for (const side of [-1, 1]) {
        part(side * .48, 1.02, 0, .94, 2.02, .67, steel);
        part(side * .48, 1.06, -.34, .83, 1.85, .028, accent);
        part(side * .48 + .30, .95, -.373, .06, .23, .05, black);
        for (let slat = 0; slat < 3; slat++) part(side * .48, 1.74 + slat * .043, -.36, .40, .015, .026, black);
      }
      break;
  }
}

function room(house, mats, plane) {
  const group = new T.Group();
  const { building: b, y, theme, partition, accent, carpet, mirror, front } = house;
  group.position.set(b.x, y, b.z);
  const plain = [];
  const tiling = [];
  const paint = [];
  const timber = [];
  const add = (...piece) => plain.push(piece);
  const warm = accents[accent];
  tiling.push([0, .025, 0, b.w - .16, .09, b.d - .16, theme.floor]);
  paint.push([0, 3.765, 0, b.w - .18, .08, b.d - .18, 0x93928c]);
  for (const wall of exteriorWalls(b, front, house.doorX, house.doorWidth, house.height)) {
    const isSide = wall.w < wall.d;
    const localX = wall.x - b.x;
    const localZ = wall.z - b.z;
    const innerX = localX - (isSide ? Math.sign(localX) * .196 : 0);
    const innerZ = localZ - (isSide ? 0 : Math.sign(localZ) * .196);
    paint.push([innerX, 1.90, innerZ, isSide ? .051 : wall.w - .04, 3.80, isSide ? wall.d - .04 : .051, theme.wall]);
    add(innerX, .46, innerZ, isSide ? .078 : wall.w - .08, .82, isSide ? wall.d - .08 : .078, warm);
    add(innerX, .88, innerZ, isSide ? .092 : wall.w - .08, .047, isSide ? wall.d - .08 : .092, 0x77736a);
  }
  const boardX = b.w * .22 * mirror;
  const wallZ = -front * (b.d / 2 - .25);
  add(boardX, 1.92, wallZ, 1.48, 1.06, .09, 0x353c37);
  add(boardX, 1.92, wallZ + front * .058, 1.31, .89, .035, theme.name === 'Clinic' ? 0x858e8b : 0x6d6356);
  for (let i = 0; i < 3; i++) {
    add(boardX + (i - 1) * .35, 1.93 + (i % 2) * .18, wallZ + front * .082,
      .22, .31 - (i % 2) * .11, .014, [0xaba79b, 0x9b865f, 0x9a9585][i]);
  }
  if (partition) {
    const { x, z, w, d } = partition;
    tiling.push([x, 1.475, z, w, 2.95, d, theme.wall]);
    plain.push([x, .12, z, w, .22, d + .045, 0x343b36]);
  }
  for (const side of [-1, 1]) {
    add(side * (b.w / 2 - .23), .115, 0, .10, .20, b.d - .32, 0x413b34);
  }
  if (carpet) {
    const runner = carpet === 1 ? 1.45 : 2.33;
    const drift = mirror * .44;
    add(drift, .075, front * .50, runner, .024, b.d * .36, warm);
    for (const side of [-1, 1]) add(drift + side * (runner / 2 - .1), .09, front * .50, .04, .022, b.d * .34, 0x9b8267);
  }
  for (const item of house.furniture) furnish(add, (...piece) => timber.push(piece), item, warm, Boolean(house.tint % 2));
  const lights = [];
  for (const side of [-1, 1]) {
    const lx = side * b.w * .245;
    add(lx, 3.67, 0, 1.78, .13, .30, 0x535552);
    lights.push([lx, 3.585, 0, 1.45, .04, .18, 0xd0bd9e]);
    for (let i = 0; i < 3; i++) {
      const dz = -b.d * .25 + i * b.d * .24;
      add(side * b.w * .36, .088, dz, .45 + i * .15, .02, .13 + i * .13, i % 2 ? 0x837961 : 0x554e41);
    }
  }
  const loot = house.stock.map(stock => {
    const x = stock.x - b.x;
    const z = stock.z - b.z;
    const side = Math.sign(x);
    const shade = [0x786b47, 0x516474, 0x665649, 0x7d6c61, 0x535c50][stock.index];
    add(x + side * .20, .51, z, .55, .98, 1.02, shade);
    add(x - side * .09, .60, z, .038, .68, .86, warm);
    add(x - side * .135, .69, z, .065, .058, .29, 0xa09880);
    const portion = new T.Mesh(cube, mats.signal);
    portion.position.set(x - side * .182, .81, z);
    portion.scale.set(.036, .042, .25);
    group.add(portion);
    return { marker: portion, id: stock.id };
  });
  batch(group, plain, mats.solid);
  batch(group, timber, mats.reclaimed);
  batch(group, tiling, mats.floor);
  batch(group, paint, mats.inside);
  batch(group, lights, mats.signal, false);
  group.add(address(house, plane));
  group.userData.stock = loot;
  return group;
}

export function renderInteriors(scene) {
  const mats = materials();
  const plane = new T.PlaneGeometry(2.16, .54);
  const cache = new Map();
  const exteriors = new Map();
  const sectors = new Map();
  const cell = ({ x, z }) => `${Math.floor(x / CITY_BLOCK)}:${Math.floor(z / CITY_BLOCK)}`;
  for (const house of HOUSES) {
    const key = cell(house.building);
    sectors.set(key, house);
    const x = Math.floor(house.building.x / 72);
    const z = Math.floor(house.building.z / 72);
    const cluster = `${x}:${z}`;
    if (!exteriors.has(cluster)) exteriors.set(cluster, { plaster: [], trim: [] });
    const section = exteriors.get(cluster);
    exterior(house, section.plaster, section.trim);
  }
  for (const section of exteriors.values()) {
    batch(scene, section.plaster, mats.plaster);
    batch(scene, section.trim, mats.solid);
  }
  let active = [];
  let priorCell = '';
  let priorLow;
  return (player, taken, blackout, low) => {
    const x = Math.floor(player.x / CITY_BLOCK);
    const z = Math.floor(player.z / CITY_BLOCK);
    const key = `${x}:${z}`;
    if (key !== priorCell || low !== priorLow) {
      const nearby = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const house = sectors.get(`${x + dx}:${z + dz}`);
          if (house) nearby.push(house);
        }
      }
      active = nearby;
      priorCell = key;
      priorLow = low;
    }
    const visible = new Set();
    const reach = low ? 30 : 40;
    for (const house of active) {
      const { building: b } = house;
      if (Math.abs(player.x - b.x) > reach || Math.abs(player.z - b.z) > reach) continue;
      // An opaque wall surrounds the room. A player can only see inside from its entrance side.
      const fromDoor = (player.z - house.door.z) * house.front >= -2;
      const close = Math.abs(player.x - b.x) < b.w / 2 + 3 && Math.abs(player.z - b.z) < b.d / 2 + 3;
      if (!fromDoor && !close) continue;
      let model = cache.get(house);
      if (!model) {
        model = room(house, mats, plane);
        scene.add(model);
      }
      cache.delete(house);
      cache.set(house, model);
      model.visible = true;
      visible.add(model);
      for (const { marker, id } of model.userData.stock) marker.visible = !taken[id];
    }
    for (const [house, model] of cache) {
      if (visible.has(model)) continue;
      model.visible = false;
      if (cache.size <= 12) continue;
      scene.remove(model);
      model.traverse(object => {
        if (object.isInstancedMesh) object.dispose();
        if (object.geometry !== plane) return;
        object.material.map.dispose();
        object.material.dispose();
      });
      cache.delete(house);
    }
    mats.signal.emissiveIntensity = blackout ? .10 : .41;
    return visible.size;
  };
}

export function renderSupplyDrop(scene) {
  const group = new T.Group();
  const crate = new T.Group();
  const rig = new T.Group();
  const crateMat = surface({ color: 0x58604b, metalness: .35 });
  const frameMat = surface({ color: 0x35372c, metalness: .60 });
  const markerMat = new T.MeshBasicMaterial({ color: 0xffb454 });
  const cloth = surface({ color: 0xc6a75b, side: T.DoubleSide });
  const flare = new T.MeshBasicMaterial({ color: 0xffa143, transparent: true, opacity: .25, depthWrite: false });
  function piece(parent, mat, x, y, z, w, h, d) {
    const mesh = new T.Mesh(cube, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
  }
  piece(crate, crateMat, 0, .61, 0, 1.72, 1.02, 1.21);
  piece(crate, frameMat, 0, 1.16, 0, 1.79, .16, 1.29);
  for (const side of [-1, 1]) {
    piece(crate, frameMat, side * .61, .60, 0, .15, 1.11, 1.29);
    piece(crate, markerMat, side * .46, .72, .622, .22, .085, .033);
  }
  piece(crate, markerMat, 0, 1.28, 0, .20, .13, .24);
  const canopy = new T.Mesh(new T.SphereGeometry(2.34, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
  canopy.scale.y = .60;
  canopy.position.y = 4.42;
  rig.add(canopy);
  const ties = [];
  for (let i = 0; i < 8; i++) {
    const theta = i * Math.PI / 4;
    ties.push(2.34 * Math.sin(theta), 4.42, 2.34 * Math.cos(theta),
      .60 * Math.sin(theta), 1.23, .47 * Math.cos(theta));
  }
  const lines = new T.BufferGeometry();
  lines.setAttribute('position', new T.Float32BufferAttribute(ties, 3));
  rig.add(new T.LineSegments(lines, new T.LineBasicMaterial({ color: 0xdbcb9f })));
  const beacon = new T.Mesh(new T.CylinderGeometry(.18, .035, 12, 8, 1, true), flare);
  beacon.position.y = 7.3;
  group.add(crate, rig, beacon);
  group.visible = false;
  scene.add(group);
  return (drop, time, still, flood) => {
    group.visible = !!drop;
    if (!drop) return;
    const height = Math.max(terrainHeight(drop), flood ? FLOOD_SURFACE - .18 : -Infinity);
    const inAir = drop.descent > 0;
    group.position.set(drop.x, height + drop.descent * 3.8, drop.z);
    group.rotation.y = inAir && !still ? Math.sin(time) * .13 : 0;
    rig.visible = inAir;
    beacon.visible = !inAir;
    flare.opacity = still ? .35 : .39 + Math.sin(time * 4) * .13;
  };
}
