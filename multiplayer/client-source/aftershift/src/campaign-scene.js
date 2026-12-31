import * as T from 'three';
import { activeMissions, CAMPAIGN_SITES, SIGNAL_TIME } from './campaign.js';
import { distance, FLOOD_SURFACE } from './world.js';
import { cityTexture } from './streetscape.js';

const cube = new T.BoxGeometry();
const signFace = new T.PlaneGeometry(1, 1);
const barrel = new T.CylinderGeometry(1, 1, 1, 12);
const wheel = new T.TorusGeometry(1, .13, 5, 12);

function hardware(color, name, repeat = 1) {
  return new T.MeshStandardMaterial({ color, map: cityTexture(name, repeat), roughness: .81, metalness: .25 });
}

function mesh(parent, geometry, material, x, y, z, w, h, d) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.scale.set(w, h, d);
  parent.add(object);
  return object;
}

function block(parent, mat, ...pose) {
  return mesh(parent, cube, mat, ...pose);
}

function plaque(point, parent) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#293e3a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#9e986e';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#d9c89c';
  ctx.textAlign = 'center';
  ctx.font = '600 36px monospace';
  ctx.fillText(point.name.toUpperCase(), 256, 75, 450);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const face = new T.MeshBasicMaterial({ map, side: T.DoubleSide });
  mesh(parent, signFace, face, 0, 1.95, -.05, 2.55, .64, 1);
}

export function renderCampaign(scene) {
  const cast = hardware(0x687a70, 'precast');
  const metal = hardware(0x465459, 'concrete');
  const base = hardware(0x9a8971, 'concrete');
  const red = hardware(0xb56b51, 'precast');
  const olive = hardware(0x858756, 'precast');
  const cable = new T.MeshLambertMaterial({ color: 0x232a2a });
  const amber = new T.MeshBasicMaterial({ color: 0xebac65 });
  const green = new T.MeshBasicMaterial({ color: 0x75cda3 });
  const dark = new T.MeshBasicMaterial({ color: 0x45433a });
  const sites = CAMPAIGN_SITES.map(point => {
    const model = new T.Group();
    const moving = new T.Group();
    let lighter = null;
    model.position.set(point.x, point.y, point.z);
    block(model, base, 0, .08, 0, 2.26, .22, 1.46);
    model.add(moving);
    if (point.model === 'antenna') {
      block(moving, metal, 0, .43, 0, 1.46, .75, 1.11);
      block(moving, cast, 0, .85, 0, 1.3, .09, .94);
      for (const side of [-1, 1]) {
        block(moving, cable, side * .23, 2.10, .16, .106, 3.17, .11);
        block(moving, metal, side * .70, .79, 0, .12, 1.52, .1);
      }
      for (let i = 0; i < 4; i++) block(moving, cast, 0, 2.22 + i * .42, .15, .70, .068, .11);
      block(moving, red, 0, 3.60, .14, .18, .35, .17);
      lighter = block(moving, amber, 0, 3.84, .14, .26, .19, .21);
    } else if (point.model === 'valve') {
      const pipe = mesh(moving, barrel, cast, 0, .71, 0, .36, 1.07, .36);
      pipe.rotation.z = Math.PI / 2;
      for (const side of [-1, 1]) {
        block(moving, base, side * .58, .38, 0, .36, .68, .73);
        mesh(moving, barrel, metal, side * .45, .71, 0, .43, .09, .43).rotation.z = Math.PI / 2;
      }
      mesh(moving, barrel, metal, 0, 1.1, 0, .17, .49, .17);
      const handle = mesh(moving, wheel, red, 0, 1.38, 0, .37, .37, .26);
      handle.rotation.x = -Math.PI / 2;
      block(moving, red, 0, 1.40, 0, .68, .058, .062);
      lighter = block(moving, amber, .62, .83, -.29, .11, .069, .08);
    } else if (point.model === 'freight' || point.model === 'generator') {
      const loader = point.model === 'freight';
      block(moving, loader ? red : olive, 0, .67, 0, 1.79, 1.13, 1.14);
      for (let i = 0; i < 5; i++) block(moving, metal, -.62 + i * .31, .67, .59, .06, .99, .10);
      block(moving, cast, 0, 1.23, 0, 1.84, .12, 1.25);
      block(moving, cable, 0, 1.32, .06, .90, .19, .47);
      lighter = block(moving, amber, 0, 1.43, .19, .42, .06, .087);
    } else {
      const cache = point.model === 'cache';
      const h = cache ? .70 : 1.42;
      block(moving, cache ? olive : cast, 0, h / 2, 0, 1.36, h, .78);
      block(moving, metal, 0, h, 0, 1.46, .11, .86);
      for (const side of [-1, 1]) block(moving, cast, side * .39, h * .64, .41, .13, h * .65, .07);
      block(moving, red, 0, h * .72, .427, .35, .16, .034);
      lighter = block(moving, amber, 0, h * .8, .46, .24, .037, .048);
    }
    plaque(point, moving);
    scene.add(model);
    return { point, model, moving, lighter };
  });
  return (player, state, low, time) => {
    const active = new Set(activeMissions(state).map(point => point.id));
    const flooded = state.phase === 'night' && state.shift === 1;
    for (const { model, point, moving, lighter } of sites) {
      model.visible = state.campaign && distance(point, player) < (low ? 72 : 118);
      if (!model.visible) continue;
      const done = state.missions.done.includes(point.id);
      moving.position.y = !point.door && flooded ? Math.max(0, FLOOD_SURFACE - point.y) : 0;
      const transmitting = point.id === 'broadcast' && state.missions.transmitting;
      lighter.material = done || point.id === 'broadcast' && state.missions.signal === SIGNAL_TIME ? green :
        active.has(point.id) && (!transmitting || Math.sin(time * 4) > -.45) || point.reward ? amber : dark;
    }
  };
}
