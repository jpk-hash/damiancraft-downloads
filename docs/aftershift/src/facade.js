import * as T from 'three';
import { seededRandom } from './world.js';

const palettes = [
  ['#555752', '#29434b', '#76958d', '#9b876d'],
  ['#746458', '#253b43', '#718b91', '#bc9d80'],
  ['#8d9791', '#23404a', '#92b2b5', '#c8c5b0'],
  ['#414548', '#202b37', '#608189', '#848b89'],
];

function canvasMap(draw, color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  draw(canvas.getContext('2d'));
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  if (color) map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 6;
  return map;
}

function aroundFrame(ctx, x, y, width, height) {
  ctx.fillStyle = '#5781f5';
  ctx.fillRect(x - 3, y, 3, height);
  ctx.fillStyle = '#ac80f4';
  ctx.fillRect(x + width, y, 3, height);
  ctx.fillStyle = '#80a9f4';
  ctx.fillRect(x - 3, y - 3, width + 6, 3);
  ctx.fillStyle = '#8056f4';
  ctx.fillRect(x - 3, y + height, width + 6, 3);
  ctx.fillStyle = '#ac80f4';
  ctx.fillRect(x + width * .51, y, 2, height);
  ctx.fillStyle = '#5781f5';
  ctx.fillRect(x + width * .51 + 3, y, 2, height);
}

export function createBuildingMaterials() {
  return palettes.map(([wall, glass, reflection, trim], index) => {
    const random = seededRandom(155 + index * 973);
    const openings = [];
    const rows = 7;
    const columns = index === 0 ? 5 : 4;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        openings.push({
          x: 512 * column / columns + 9, y: row * 512 / rows + 10,
          w: 512 / columns - 18, h: 512 / rows - 17,
          lit: random() > .83, shutter: random() > .68, tint: random(),
        });
      }
    }

    const map = canvasMap(ctx => {
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 13000; i++) {
        const tint = random();
        ctx.fillStyle = tint > .55 ? '#e3ceaf15' : '#0e1a1b22';
        ctx.fillRect(random() * 512, random() * 512, .5 + random() * 3.9, .3 + random() * 1.3);
      }
      for (let r = 0; r < rows; r++) {
        const y = Math.round(r * 512 / rows);
        ctx.fillStyle = '#191f2088';
        ctx.fillRect(0, y + 1, 512, 2);
        ctx.fillStyle = trim;
        ctx.fillRect(0, y + 3, 512, 2);
        for (let c = 0; c < columns * 3; c++) {
          const x = (c * 512 / (columns * 3) + (r % 2) * 10) % 512;
          ctx.fillStyle = '#18222042';
          ctx.fillRect(x, y + 6, 1, 63);
        }
      }

      for (const { x, y, w, h, tint, shutter } of openings) {
        ctx.fillStyle = '#151f20';
        ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
        const gradient = ctx.createLinearGradient(x + tint * 14, y, x + w, y + h);
        gradient.addColorStop(0, tint > .57 ? reflection : glass);
        gradient.addColorStop(.41, glass);
        gradient.addColorStop(1, '#131e23');
        ctx.fillStyle = gradient;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#abc7c71a';
        ctx.fillRect(x, y + 5, w, 2);
        ctx.fillStyle = '#12202557';
        ctx.fillRect(x + 3, y + h - 16, w - 6, 12);
        if (shutter) {
          for (let slat = 3; slat < h - 20; slat += 4) {
            ctx.fillStyle = slat % 3 ? '#4d5d566b' : '#8a9f8b7b';
            ctx.fillRect(x + 3, y + slat, w - 6, 1.4);
          }
        }
        ctx.fillStyle = '#0e181b';
        ctx.fillRect(x + w * .51, y, 4, h);
        ctx.fillStyle = '#4e6565';
        ctx.fillRect(x + w * .51 + 4, y, 1, h);
        ctx.fillStyle = '#9da393';
        ctx.fillRect(x - 3, y + h + 2, w + 6, 2);
        ctx.fillStyle = '#1c222487';
        ctx.fillRect(x + w - 9, y + h + 8, 6, 13);
      }
    }, true);
    const normalMap = canvasMap(ctx => {
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, 512, 512);
      for (const { x, y, w, h } of openings) aroundFrame(ctx, x, y, w, h);
    }, false);
    const roughnessMap = canvasMap(ctx => {
      ctx.fillStyle = '#d0d0d0';
      ctx.fillRect(0, 0, 512, 512);
      for (const { x, y, w, h } of openings) {
        ctx.fillStyle = '#404040';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#798989';
        ctx.fillRect(x + .51 * w, y, 4, h);
      }
    }, false);
    const metalnessMap = canvasMap(ctx => {
      ctx.fillStyle = '#0b0b0b';
      ctx.fillRect(0, 0, 512, 512);
      for (const { x, y, w, h } of openings) {
        ctx.fillStyle = '#959595';
        ctx.fillRect(x, y, w, h);
      }
    }, false);
    const emissiveMap = canvasMap(ctx => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 512, 512);
      for (const { x, y, w, h, lit, tint } of openings) {
        if (!lit) continue;
        const shade = ctx.createLinearGradient(x, y, x, y + h);
        shade.addColorStop(0, tint > .4 ? '#c7a479' : '#7daca3');
        shade.addColorStop(.52, '#533e2e');
        shade.addColorStop(1, '#0c1113');
        ctx.fillStyle = shade;
        ctx.fillRect(x + 2, y + 2, w * .5 - 2, h - 4);
        ctx.fillStyle = '#cea77c';
        ctx.fillRect(x + 11, y + 5, w * .31, 2);
      }
    }, true);
    const facade = new T.MeshStandardMaterial({
      map, normalMap, roughnessMap, metalnessMap, emissiveMap,
      normalScale: new T.Vector2(.44, .44),
      roughness: .91, metalness: .66, emissive: 0xffe7c8, emissiveIntensity: .22,
    });
    facade.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        #ifdef USE_INSTANCING
          vec3 dim = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          float horizontal = mix(dim.x,dim.z,abs(normal.x));
          vec2 tiles = vec2(max(1.0, floor(horizontal / 11.6)), max(1.0, floor(dim.y / 16.5)));
          vMapUv *= tiles; vNormalMapUv *= tiles; vRoughnessMapUv *= tiles;
          vMetalnessMapUv *= tiles; vEmissiveMapUv *= tiles;
        #endif
      `);
    };
    return facade;
  });
}
