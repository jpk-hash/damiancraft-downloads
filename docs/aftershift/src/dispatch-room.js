import * as T from 'three';
import { FIELD_RADIO } from './operation.js';
import { cityTexture } from './streetscape.js';
import { placeScenery } from './scene-assets.js';

const geometry = new T.BoxGeometry();
const std = (color, options = {}) => new T.MeshStandardMaterial({ color, roughness: .73, ...options });
const paint = {
  iron: std(0x233638, { metalness: .42 }),
  frame: std(0x706e53),
  case: std(0x3f5145, { metalness: .52, roughness: .45 }),
  shadow: std(0x1b2728),
  paper: std(0xada990, { roughness: .95 }),
  orange: std(0xe16d40, { emissive: 0xec6f2c, emissiveIntensity: 1.1 }),
  wire: std(0x2d3333),
  screen: std(0x74bf95, { emissive: 0x3bce96, emissiveIntensity: 1.3 }),
};
function shape(group, material, x, y, z, w, h, d, meshGeometry = geometry) {
  const mesh = new T.Mesh(meshGeometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function makePanel(parent, x, y, z, height, width, text, subtitle, side = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#202a29';
  ctx.fillRect(0, 0, 640, 224);
  ctx.strokeStyle = '#b89564';
  ctx.lineWidth = 4;
  ctx.strokeRect(7, 7, 626, 207);
  ctx.fillStyle = '#e3c096';
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px monospace';
  ctx.fillText(text, 320, 108, 580);
  ctx.font = '500 25px monospace';
  ctx.fillText(subtitle, 320, 159, 580);
  const decal = new T.CanvasTexture(canvas);
  decal.colorSpace = T.SRGBColorSpace;
  const label = shape(parent, new T.MeshBasicMaterial({ map: decal, toneMapped: false }), x, y, z,
    width, height, 1, new T.PlaneGeometry());
  label.rotation.y = side;
}

export function renderDispatchRoom(scene) {
  const { x, z } = FIELD_RADIO;
  const room = new T.Group();
  const radio = new T.Group();
  const base = new T.Group();
  const radioShell = new T.Group();
  radio.add(base, radioShell);
  radio.position.set(x, 0, z);
  room.add(radio);
  scene.add(room);

  shape(base, paint.frame, 0, 1.03, 0, 1.45, .17, .74);
  shape(base, paint.iron, -.59, .53, 0, .12, .99, .55);
  shape(base, paint.iron, .59, .53, 0, .12, .99, .55);
  shape(radioShell, paint.case, -.04, 1.33, -.05, .72, .40, .54);
  shape(radioShell, paint.iron, -.04, 1.49, -.05, .83, .07, .57);
  shape(radioShell, paint.shadow, -.08, 1.34, .228, .7, .33, .036);
  shape(radioShell, paint.screen, -.16, 1.4, .253, .29, .055, .016);
  for (let i = 0; i < 6; i++) shape(radioShell, paint.wire, .08 + i * .047, 1.35, .255, .018, .14, .021);
  shape(radioShell, paint.orange, -.307, 1.24, .252, .04, .037, .017);
  shape(radioShell, paint.iron, -.33, 1.79, -.22, .025, .55, .027).rotation.z = .10;
  const radioPaper = shape(radio, paint.paper, .45, 1.126, .05, .28, .006, .43);
  radioPaper.rotation.y = -.2;
  // High-detail objects replace the lightweight geometry once their local assets load.
  const desk = placeScenery(radio, 'metal_office_desk', { x: 0, y: .04, z: 0, yaw: 0 }, { axis: 'x', meters: 1.51 });
  const receiver = placeScenery(radio, 'vintage_radio_transceiver', { x: -.06, y: .92, z: -.034, yaw: Math.PI },
    { axis: 'x', meters: .75 });
  const taskLamp = placeScenery(radio, 'desk_lamp_arm_01', { x: .51, y: .92, z: -.265, yaw: -.7 },
    { axis: 'y', meters: .48 });
  desk.ready.then(model => {
    if (!model) return;
    base.visible = false;
    const desktop = new T.Box3().setFromObject(model).max.y - radio.position.y;
    receiver.holder.position.y = desktop + .014;
    taskLamp.holder.position.y = desktop + .014;
    radioPaper.position.y = desktop + .011;
  });
  receiver.ready.then(model => { if (model) radioShell.visible = false; });
  placeScenery(room, 'metal_toolbox', { x: 21.5, y: .111, z: 12.16, yaw: .17 }, { axis: 'x', meters: .67 });
  makePanel(room, 18, 3.48, 10.27, .62, 3.64, 'NORTHLINE', 'SAFEHOUSE  /  PERIMETER DISPATCH');
  makePanel(room, 22.2, 2.83, 24.60, 1.28, 3.59, 'RADIO LIVE', 'KEEP THE STREET CLEAR', Math.PI);

  const concrete = std(0xc2c0b5, {
    map: cityTexture('precast', 3), normalMap: cityTexture('precast-normal', 3, false),
    roughnessMap: cityTexture('precast-rough', 3, false), roughness: .83,
  });
  const steel = std(0x454e4a, { metalness: .5, roughness: .55 });
  for (const px of [9.42, 26.58]) {
    shape(room, steel, px, .68, 18.1, .128, 1.20, 14.9);
    shape(room, concrete, px, 1.6, 18, .17, .25, 14.85);
  }
  for (const side of [-1, 1]) {
    shape(room, steel, 18 + 2.39 * side, 1.48, 10.1, .14, 2.95, .73);
    shape(room, concrete, 18 + 5.7 * side, 1.16, 10.32, 6.40, .28, .16);
  }
  shape(room, steel, 18, 2.98, 10.1, 4.99, .25, .72);
  for (const wx of [14.2, 21.7]) {
    shape(room, paint.iron, wx, 4.8, 15.8, .38, .16, 6.65);
    shape(room, paint.orange, wx, 4.71, 15.8, .26, .055, 6.31);
  }
  for (const bx of [13, 15.2]) {
    shape(room, paint.case, bx, .85, 23.85, 1.84, 1.67, 1.42);
    shape(room, paint.iron, bx, 1.71, 23.85, 1.98, .157, 1.49);
    shape(room, paint.paper, bx, .9, 23.14, .40, .22, .038);
  }

  const lamp = new T.PointLight(0xf5c097, 0, 14, 1.7);
  lamp.position.set(18, 3.96, 14.46);
  room.add(lamp);
  return (player, state, time) => {
    const near = (player.x - x) ** 2 + (player.z - z) ** 2 < 21 ** 2;
    lamp.intensity = near ? 36 + Math.sin(time * 1.4) * 2.5 : 0;
    paint.orange.emissiveIntensity = state.operation && !state.briefed ? 1.1 + Math.sin(time * 3.7) * .85 : .82;
  };
}
