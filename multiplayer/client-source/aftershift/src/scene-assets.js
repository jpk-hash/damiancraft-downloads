import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { assetUrl } from './paths.js';
import { crates, terrainHeight } from './world.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const geometryLods = new WeakMap();
const sceneScenery = new WeakMap();
const worldPos = new T.Vector3();

function lightweightGeometry(original) {
  const cached = geometryLods.get(original);
  if (cached) return cached;
  const source = original.getIndex();
  if (!source || source.count < 2400 || !MeshoptSimplifier.supported) return original;
  const pos = original.getAttribute('position');
  const points = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    points[i * 3] = pos.getX(i);
    points[i * 3 + 1] = pos.getY(i);
    points[i * 3 + 2] = pos.getZ(i);
  }
  const target = Math.floor(source.count * .20 / 3) * 3;
  const [indices] = MeshoptSimplifier.simplify(source.array, points, 3, target, .045, ['Permissive']);
  const geometry = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(original.attributes)) geometry.setAttribute(name, attr);
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  geometry.boundingBox = original.boundingBox;
  geometry.boundingSphere = original.boundingSphere;
  geometryLods.set(original, geometry);
  return geometry;
}

export function sceneryDetail(scene, player, low) {
  for (const asset of sceneScenery.get(scene) ?? []) {
    const range = Math.hypot(asset.x - player.x, asset.z - player.z);
    const simple = range > (low ? 5 : 42);
    if (simple === asset.simple) continue;
    asset.simple = simple;
    for (const part of asset.parts) part.item.geometry = simple ? part.simple : part.original;
  }
}
const bounds = new T.Box3();
const dims = new T.Vector3();
const center = new T.Vector3();
let shadowMaterial;

function softContact(holder, pose, width, depth) {
  if (!shadowMaterial) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    const shadow = context.createRadialGradient(32, 32, 7, 32, 32, 32);
    shadow.addColorStop(0, 'rgba(0,0,0,.44)');
    shadow.addColorStop(.49, 'rgba(0,0,0,.28)');
    shadow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = shadow;
    context.fillRect(0, 0, 64, 64);
    shadowMaterial = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1,
    });
  }
  const geometry = new T.PlaneGeometry(width, depth, 4, 4);
  geometry.rotateX(-Math.PI / 2);
  const coords = geometry.getAttribute('position');
  const cy = terrainHeight(pose);
  const angle = pose.yaw ?? 0;
  for (let i = 0; i < coords.count; i++) {
    const x = coords.getX(i);
    const z = coords.getZ(i);
    const wx = pose.x + Math.cos(angle) * x + Math.sin(angle) * z;
    const wz = pose.z - Math.sin(angle) * x + Math.cos(angle) * z;
    coords.setY(i, terrainHeight({ x: wx, z: wz }) - cy - .028);
  }
  holder.add(new T.Mesh(geometry, shadowMaterial));
}

function getAsset(name) {
  if (!cache.has(name)) {
    cache.set(name, loader.loadAsync(assetUrl(`models/${name}.glb`))
      .then(result => result.scene)
      .catch(error => {
        console.warn('Scenery asset unavailable', name, error);
        return null;
      }));
  }
  return cache.get(name);
}

export function placeScenery(parent, name, pose, size) {
  const holder = new T.Group();
  holder.position.set(pose.x, pose.y ?? terrainHeight(pose), pose.z);
  holder.rotation.y = pose.yaw ?? 0;
  parent.add(holder);
  const ready = getAsset(name).then(source => {
    if (!source) return null;
    const model = source.clone(true);
    bounds.setFromObject(model);
    bounds.getSize(dims);
    bounds.getCenter(center);
    const dimension = Math.max(.001, size.axis === 'x' ? dims.x : size.axis === 'z' ? dims.z : dims.y);
    const k = size.meters / dimension;
    model.scale.multiplyScalar(k);
    model.position.set(-center.x * k, -bounds.min.y * k + (pose.raise ?? 0), -center.z * k);
    model.traverse(item => {
      if (!item.isMesh) return;
      item.castShadow = size.shadows !== false;
      item.receiveShadow = true;
    });
    holder.add(model);
    let scene = holder;
    while (scene.parent) scene = scene.parent;
    if (scene.isScene && MeshoptSimplifier.supported) {
      holder.getWorldPosition(worldPos);
      const asset = { x: worldPos.x, z: worldPos.z, parts: [], simple: false };
      MeshoptSimplifier.ready.then(() => {
        model.traverse(item => {
          if (!item.isMesh) return;
          const original = item.geometry;
          const simple = lightweightGeometry(original);
          if (original !== simple) asset.parts.push({ item, original, simple });
        });
        if (!sceneScenery.has(scene)) sceneScenery.set(scene, []);
        sceneScenery.get(scene).push(asset);
      }).catch(error => console.warn('Prop detail unavailable', name, error.message));
    }
    if (pose.y === undefined) softContact(holder, pose,
      Math.max(.58, Math.min(3.6, dims.x * k * 1.43)), Math.max(.55, Math.min(3.6, dims.z * k * 1.43)));
    return model;
  });
  return { holder, ready };
}

export function renderStreetAssets(scene) {
  for (const { x, z, yaw } of [
    { x: 7.25, z: 8.95, yaw: -.25 },
    { x: 28.1, z: -9.6, yaw: .42 },
    { x: -8.22, z: -3.1, yaw: -1.55 },
  ]) placeScenery(scene, 'street_lamp_02', { x, z, yaw }, { axis: 'y', meters: 5.18, shadows: false });
  for (const { x, z, yaw } of [
    { x: -6.23, z: -26.68, yaw: Math.PI / 2 },
    { x: 6.29, z: -28.40, yaw: Math.PI / 2 },
    { x: 41.75, z: -66.5, yaw: .12 },
    { x: -72.5, z: -64.3, yaw: Math.PI / 2 },
    { x: 102.6, z: -110.0, yaw: -.08 },
  ]) placeScenery(scene, 'concrete_road_barrier_02', { x, z, yaw }, { axis: 'y', meters: .82 });

  for (const { x, z, yaw } of [
    { x: -6.22, z: -11.8, yaw: .92 },
    { x: -9.55, z: -12.15, yaw: 1.45 },
    { x: 6.49, z: -21.65, yaw: .3 },
    { x: 10.16, z: -7.36, yaw: .62 },
    { x: 27.4, z: -10.46, yaw: -1.47 },
    { x: 36.8, z: -38.85, yaw: -1.11 },
    { x: 10.6, z: -31.1, yaw: 1.65 },
    { x: -72.52, z: 76.1, yaw: -1.35 },
    { x: 70.2, z: -69.2, yaw: .93 },
  ]) placeScenery(scene, 'trashbag', { x, z, yaw }, { axis: 'y', meters: .46, shadows: false });
}

export function renderSupplyAssets(scene) {
  const replacements = new Map();
  for (const supply of crates.filter(entry => entry.id.startsWith('supply-') || entry.id.startsWith('safehouse-'))) {
    const { holder, ready } = placeScenery(scene, 'old_military_crate', { ...supply, yaw: (supply.x * .17) % .45 },
      { axis: 'x', meters: supply.id === 'safehouse-kit' ? 1.24 : 1.05 });
    ready.then(model => {
      if (model) replacements.set(supply.id, holder);
    });
  }
  return replacements;
}
