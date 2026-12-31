import * as T from 'three';
import { cityTexture, renderStreetscape } from './streetscape.js';
import { renderShops } from './shops.js';
import { renderCampaign } from './campaign-scene.js';
import { renderInteriors, renderSupplyDrop } from './interiors.js';
import { renderDispatchRoom } from './dispatch-room.js';
import { placeScenery, renderStreetAssets, renderSupplyAssets, sceneryDetail } from './scene-assets.js';
import { createBuildingMaterials } from './facade.js';
import { createCinematicPasses, loadCityLighting } from './graphics.js';
import { buildings, props, platforms, crates, RELAYS, RIFTS, GATE, LIMIT, CITY_SIDE, CITY_BLOCK, STREET_STOCK, BUILD_PIECES, FLOOD_SURFACE, seededRandom, canMove, terrainHeight, heightAt } from './world.js';

T.Cache.enabled = true;

const boxGeometry = new T.BoxGeometry();
const canopyGeometry = new T.IcosahedronGeometry(1, 1);
const sphereGeometry = new T.SphereGeometry(1, 12, 8);
const wheelGeometry = new T.CylinderGeometry(.39, .39, .25, 14);
const dummy = new T.Object3D();
const SIDE = CITY_SIDE;
const LAST_INTERSECTION = SIDE / 2 - CITY_BLOCK;
const random = seededRandom(420);
const dayFog = new T.Color(0x64797f);
const floodFog = new T.Color(0x244954);
const nightFog = new T.Color(0x273b48);
const nightSun = new T.Color(0x9bbde4);

function material(color, options = {}) {
  return new T.MeshStandardMaterial({ color, roughness: .78, ...options });
}

function texture(size, paint, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

function mesh(parent, geometry, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const object = new T.Mesh(geometry, mat);
  object.position.set(x, y, z);
  object.scale.set(sx, sy, sz);
  parent.add(object);
  return object;
}

function box(parent, mat, x, y, z, w, h, d) {
  return mesh(parent, boxGeometry, mat, x, y, z, w, h, d);
}

function instanced(scene, geometry, mat, placements, shadow = false) {
  const group = new T.InstancedMesh(geometry, mat, placements.length);
  placements.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.rotation ?? 0, 0);
    dummy.scale.set(p.w, p.h, p.d);
    dummy.updateMatrix();
    group.setMatrixAt(i, dummy.matrix);
  });
  group.castShadow = shadow;
  group.receiveShadow = true;
  scene.add(group);
  return group;
}

const surface = {
  trim: material(0x303b3c, { metalness: .45 }),
  roof: material(0x465251),
  metal: material(0x181f22, { metalness: .5 }),
  rust: material(0x8b4834),
  white: material(0xb1c7bd),
  tire: material(0x13191a),
  glass: material(0x283f49, { metalness: .75, roughness: .2 }),
  cyan: material(0x529c91, { emissive: 0x3fc9a9, emissiveIntensity: 1.6 }),
  amber: material(0xcf8b46, { emissive: 0xe46e34, emissiveIntensity: 1.85 }),
  red: material(0x9b2f24, { emissive: 0xe93614, emissiveIntensity: 1.8 }),
};

function sign(parent, text, x, y, z, width, color = '#91e0cb') {
  const map = texture(512, ctx => {
    ctx.fillStyle = '#152121';
    ctx.fillRect(0, 198, 512, 116);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(5, 202, 502, 108);
    ctx.font = 'bold 49px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, 256, 257, 466);
  });
  const object = mesh(parent, new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, depthWrite: false }), x, y, z, width, width, 1);
  object.rotation.y = Math.PI;
  return object;
}

function gradedPatch(width, depth, x, z, segments, raise) {
  const geometry = new T.PlaneGeometry(width, depth, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(x, 0, z);
  const vertices = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < vertices.count; i++) {
    const point = { x: vertices.getX(i), z: vertices.getZ(i) };
    vertices.setY(i, terrainHeight(point) + raise);
    uv.setXY(i, .5 + point.x / SIDE, .5 - point.z / SIDE);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function renderTerrain(scene) {
  const groundMap = texture(2048, (ctx, size) => {
    const s = size / SIDE;
    ctx.scale(s, s);
    ctx.fillStyle = '#393e40';
    ctx.fillRect(0, 0, SIDE, SIDE);
    for (let i = 0; i < 39000; i++) {
      ctx.fillStyle = random() > .51 ? '#02060627' : '#93a39b21';
      ctx.fillRect(random() * SIDE, random() * SIDE, random() * .8 + .08, random() * .4 + .08);
    }
    for (let i = 0; i <= SIDE; i += 36) {
      ctx.fillStyle = '#4a5053';
      ctx.fillRect(i - 4.5, 0, 9, SIDE);
      ctx.fillRect(0, i - 4.5, SIDE, 9);
    }
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = random() > .5 ? '#0d161534' : '#a1b3ac29';
      ctx.beginPath();
      ctx.ellipse(random() * SIDE, random() * SIDE, random() * 1.9 + .3, random() * .5 + .2, random() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const asphalt = cityTexture('asphalt');
  const asphaltNormal = cityTexture('asphalt-normal', 100, false);
  const pavement = cityTexture('concrete');
  const pavementNormal = cityTexture('concrete-normal', 1, false);
  const wetness = { value: .55 };
  const road = material(0xe0e3e0, {
    map: groundMap, normalMap: asphaltNormal, roughness: .78, metalness: .05,
    normalScale: new T.Vector2(.56, .56),
  });
  road.onBeforeCompile = shader => {
    shader.uniforms.roadAggregate = { value: asphalt };
    shader.uniforms.roadWetness = wetness;
    shader.uniforms.cityPavement = { value: pavement };
    shader.uniforms.cityPavementNormal = { value: pavementNormal };
    shader.fragmentShader = 'uniform sampler2D roadAggregate, cityPavement, cityPavementNormal; uniform float roadWetness;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec3 aggregate = texture2D(roadAggregate, vMapUv * 150.0).rgb;
      float wetBands = sin(vMapUv.x*532.0 + sin(vMapUv.y*497.0))*sin(vMapUv.y*610.0)
          + .31*sin(vMapUv.y*1780.0+vMapUv.x*1302.0);
      vec2 block = abs(fract(vMapUv*12.0)-.5)*36.0;
      float blockEdge = max(block.x,block.y);
      float sidewalk = 1.0-smoothstep(13.21,13.3,blockEdge);
      float wet = smoothstep(-.23,.83,wetBands) * roadWetness * (1.0-.68*sidewalk);
      vec3 pavement = texture2D(cityPavement,vMapUv*138.0).rgb;
      vec2 joints = abs(fract(vMapUv*308.55)-.5);
      float joint = smoothstep(.480,.498,max(joints.x,joints.y));
      float curb = smoothstep(12.99,13.11,blockEdge);
      pavement *= mix(.82,1.10,curb) * (1.0-.20*joint) * (1.0-wet*.13);
      diffuseColor.rgb *= mix(vec3(0.38), aggregate * 2.4, 0.74) * (1.0-wet*.26);
      diffuseColor.rgb = mix(diffuseColor.rgb,pavement,sidewalk);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor,.91,sidewalk);
      roughnessFactor = mix(roughnessFactor,.135,wet*.94);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
      T.ShaderChunk.normal_fragment_maps.replace(
        'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        'vec3 mapN = mix(texture2D(normalMap,vNormalMapUv).xyz, texture2D(cityPavementNormal,vMapUv*138.0).xyz,sidewalk) * 2.0 - 1.0;',
      ));
  };
  const cheapRoad = new T.MeshLambertMaterial({ map: groundMap, color: 0xdde4de });
  const grounds = [];
  const patch = CITY_BLOCK * 2;
  const start = -SIDE / 2 + patch / 2;
  for (let x = start; x < SIDE / 2; x += patch) {
    for (let z = start; z < SIDE / 2; z += patch) {
      const ground = mesh(scene, gradedPatch(patch, patch, x, z, 26, -.06), road, 0, 0, 0);
      ground.receiveShadow = true;
      grounds.push(ground);
    }
  }
  const curb = material(0x495758, { metalness: .15 });
  const barriers = [];
  for (let i = -LIMIT + 3; i < LIMIT; i += 7) {
    for (const side of [-1, 1]) {
      barriers.push({ x: side * LIMIT, y: .7, z: i, w: .56, h: 1.6, d: 6.85 });
      barriers.push({ x: i, y: .7, z: side * LIMIT, w: 6.85, h: 1.6, d: .56 });
    }
  }
  instanced(scene, boxGeometry, curb, barriers.map(p => ({ ...p, y: p.y + terrainHeight(p) })));
  const outskirts = material(0x343e3e);
  box(scene, outskirts, 0, -8.1, 0, 1000, 1.4, 1000);
  return { wetness, detail: low => { for (const patch of grounds) patch.material = low ? cheapRoad : road; } };
}

function renderCity(scene) {
  const facades = createBuildingMaterials();
  const stationWall = material(0xb0b3ae, {
    map: cityTexture('precast', 4), normalMap: cityTexture('precast-normal', 4, false),
    roughnessMap: cityTexture('precast-rough', 4, false), normalScale: new T.Vector2(.61, .61), roughness: .87,
  });
  const stationDeck = material(0x7e8382, {
    map: cityTexture('station-floor', 6), normalMap: cityTexture('station-floor-normal', 6, false),
    roughnessMap: cityTexture('station-floor-rough', 6, false), normalScale: new T.Vector2(.53, .53), roughness: .7,
  });
  const foundations = [];
  const towers = facades.map(() => []);
  const crowns = [];
  const rooftop = [];
  for (const b of buildings) {
    if (b.kind === 'station') {
      box(scene, stationWall, b.x, b.h, b.z, b.w, .4, b.d).receiveShadow = true;
      for (const s of [-1, 1]) box(scene, surface.trim, b.x + s * 4.2, 5.73, b.z, .31, .61, b.d);
      box(scene, stationWall, b.x - b.w / 2, b.h / 2, b.z, .5, b.h, b.d);
      box(scene, stationWall, b.x + b.w / 2, b.h / 2, b.z, .5, b.h, b.d);
      box(scene, stationWall, b.x, b.h / 2, b.z + b.d / 2, b.w, b.h, .5);
      for (const s of [-1, 1]) box(scene, stationWall, b.x + s * 5.7, b.h / 2, b.z - b.d / 2, 6.6, b.h, .5);
      box(scene, stationWall, b.x, (b.h + 3.06) / 2, b.z - b.d / 2, 4.80, b.h - 3.06, .46);
      box(scene, surface.metal, b.x, 3.28, b.z - b.d / 2 - .27, 4.99, .20, .37);
      box(scene, surface.amber, b.x, 3.147, b.z - b.d / 2 - .30, 4.12, .035, .11);
      box(scene, stationDeck, b.x, .078, b.z, b.w, .134, b.d).receiveShadow = true;
      const stationSign = sign(scene, 'SAFEHOUSE 01', b.x, 5.2, b.z - b.d / 2 - .3, 8);
      stationSign.material.side = T.FrontSide;
      for (let i = 0; i < 4; i++) {
        box(scene, surface.trim, b.x + 4, 1.2, b.z - 4 + i * 2.5, 1.5, 2.3, 1.7);
        box(scene, surface.cyan, b.x + 3.2, 1.9, b.z - 4 + i * 2.5, .026, .046, .79);
      }
      continue;
    }
    const { x, z, w, h, d, style } = b;
    const grade = terrainHeight(b);
    const lobby = 3.82;
    const upper = h - lobby;
    if (!b.store) foundations.push({ x, y: grade - 2.3, z, w: w + .1, h: 4.5, d: d + .1 });
    towers[style].push({ x, y: grade + lobby + upper / 2, z, w, h: upper, d });
    crowns.push({ x, y: grade + h + .18, z, w: w + .35, h: .45, d: d + .35 });
    rooftop.push({ x: x - 2, y: grade + h + 1.06, z, w: w * .42, h: 2.1, d: d * .36 });
    if (h > 26) {
      crowns.push({ x, y: grade + h * .7, z, w: w + .32, h: .33, d: d + .32 });
      crowns.push({ x, y: grade + h * .36, z, w: w + .30, h: .28, d: d + .30 });
      rooftop.push({ x: x - 2, y: grade + h + 3.1, z, w: .14, h: 6.4, d: .14 });
      box(scene, surface.red, x - 2, grade + h + 6.35, z, .23, .23, .23);
    }
  }
  for (let x = -4; x <= 4; x++) {
    for (let z = -4; z <= 4; z++) {
      if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
      const h = 16 + random() * 60;
      const side = 26 + random() * 14;
      towers[(x * x + z * z) % 4].push({ x: x * 64, y: h / 2, z: z * 64, w: side, h, d: side });
    }
  }
  const cheapFacades = facades.map(facade => new T.MeshLambertMaterial({
    map: facade.map, emissiveMap: facade.emissiveMap, emissive: facade.emissive, emissiveIntensity: .22,
  }));
  const towerBatches = towers.map((list, i) => instanced(scene, boxGeometry, facades[i], list, true));
  instanced(scene, boxGeometry, surface.trim, foundations);
  instanced(scene, boxGeometry, surface.roof, crowns);
  instanced(scene, boxGeometry, surface.trim, rooftop);
  for (const p of platforms) {
    const y = terrainHeight(p);
    box(scene, surface.roof, p.x, y + (p.h - .5) / 2, p.z, p.w, p.h + .5, p.d).receiveShadow = true;
  }
  sign(scene, 'RELAY WORKS', -82, 7.9 + terrainHeight({x: -82, z: -78.5}), -78.5, 10, '#ffc47b');
  const gateGrade = terrainHeight(GATE);
  sign(scene, 'EXTRACTION', GATE.x, gateGrade + 5.8, GATE.z - 1.15, 11, '#ffc47b');
  box(scene, surface.trim, GATE.x - 3, gateGrade + 2, GATE.z, 1.2, 4, 1.2);
  box(scene, surface.trim, GATE.x + 3, gateGrade + 2, GATE.z, 1.2, 4, 1.2);
  box(scene, surface.trim, GATE.x, gateGrade + 4, GATE.z, 7.2, .6, 1.25);
  box(scene, surface.amber, GATE.x, gateGrade + 3.65, GATE.z - .3, 5.4, .09, .64);
  return { facades: [...facades, ...cheapFacades], detail: low => {
    towerBatches.forEach((batch, i) => { batch.material = (low ? cheapFacades : facades)[i]; });
  } };
}

function renderStreets(scene) {
  const lamps = [];
  const arcs = [];
  const glows = [];
  const signalBoxes = [];
  const rubble = [];
  const trunks = [];
  const foliage = [];
  const foliageHighlights = [];
  const trees = [...props];
  for (let z = -LAST_INTERSECTION; z <= LAST_INTERSECTION; z += CITY_BLOCK) {
    for (let x = -LAST_INTERSECTION; x <= LAST_INTERSECTION; x += CITY_BLOCK) {
      const side = (Math.abs(x + z) / 36) % 2 ? -1 : 1;
      lamps.push({ x: x + 5.5 * side, y: 3.1, z: z + 9, w: .16, h: 6.2, d: .16 });
      arcs.push({ x: x + 4.6 * side, y: 6.05, z: z + 9, w: 1.9, h: .16, d: .14 });
      glows.push({ x: x + 3.69 * side, y: 5.99, z: z + 9, w: .55, h: .15, d: .39 });
      if (random() > .56) signalBoxes.push({ x: x + 5.5 * side, y: .56, z: z + 10, w: .63, h: 1.1, d: .39 });
      for (let i = 0; i < 3; i++) rubble.push({ x: x + 5.3 * side + random() * 1.5, y: .09, z: z + random() * 15, w: .12 + random() * .27, h: .07, d: .14 + random() * .39, rotation: random() * 6 });
      if (random() > .58) trees.push({ x: x - 7, z: z + 10 });
    }
  }
  trees.forEach(p => {
    const h = 2.8 + random() * 1.9;
    if (Math.hypot(p.x, p.z + 9) < 51) {
      placeScenery(scene, 'tree_small_02', { ...p, yaw: random() * 6.28 },
        { axis: 'y', meters: h + 2.45, shadows: false });
      return;
    }
    trunks.push({ x: p.x, y: h / 2, z: p.z, w: .23, h, d: .24, rotation: random() * 6.28 });
    for (let i = 0; i < 8; i++) {
      const angle = random() * Math.PI * 2;
      const radius = .38 + 1.45 * random();
      const width = .78 + random() * .67;
      const group = i % 3 ? foliage : foliageHighlights;
      group.push({ x: p.x + Math.sin(angle) * radius, y: h + random() * 1.6, z: p.z + Math.cos(angle) * radius,
        w: width, h: width * (.85 + random() * .6), d: width, rotation: angle });
    }
  });
  const graded = points => points.map(p => ({ ...p, y: p.y + terrainHeight(p) }));
  instanced(scene, boxGeometry, surface.metal, graded(lamps));
  instanced(scene, boxGeometry, surface.metal, graded(arcs));
  instanced(scene, boxGeometry, surface.amber, graded(glows));
  instanced(scene, boxGeometry, surface.trim, graded(signalBoxes));
  instanced(scene, boxGeometry, surface.trim, graded(rubble));
  const glow = texture(64, (ctx, size) => {
    const center = size * .5;
    const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);
    gradient.addColorStop(0, '#ffb37f91');
    gradient.addColorStop(.34, '#e37d522e');
    gradient.addColorStop(1, '#ec674800');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  });
  const lampGlow = new T.SpriteMaterial({ map: glow, opacity: .5, blending: T.AdditiveBlending, depthWrite: false });
  const glowSprites = new T.Group();
  glows.forEach(p => {
    const sprite = new T.Sprite(lampGlow);
    sprite.position.set(p.x, p.y + terrainHeight(p), p.z);
    sprite.scale.set(2.0, 2.0, 1);
    glowSprites.add(sprite);
  });
  scene.add(glowSprites);
  scene.userData.glowSprites = glowSprites;
  scene.userData.lampGlow = lampGlow;
  instanced(scene, boxGeometry, material(0x534d3f), graded(trunks));
  const canopies = new T.Group();
  instanced(canopies, canopyGeometry, material(0x394c37), graded(foliage), true);
  instanced(canopies, canopyGeometry, material(0x63734c), graded(foliageHighlights), true);
  scene.add(canopies);
  return canopies;
}

function makeSky(scene) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { blend: { value: 0 }, duskMap: { value: null }, hasDusk: { value: 0 } },
    vertexShader: 'varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `
      varying vec3 dir;
      uniform float blend;
      uniform float hasDusk;
      uniform sampler2D duskMap;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec3 d=normalize(dir);
        float t=smoothstep(-.13,.7,d.y);
        vec3 col=mix(mix(vec3(.57,.39,.32),vec3(.11,.22,.28),t),mix(vec3(.075,.16,.18),vec3(.012,.035,.064),t),blend);
        float sun=dot(d,normalize(vec3(-.60,.17,-.77)));
        col+=vec3(.81,.36,.09)*(pow(clamp(sun,0.,1.),12.)*.65+smoothstep(.9985,.9993,sun))*(1.-blend);
        vec2 a=d.xz/(max(d.y,.02)+.39);
        float cloudShape=sin(a.x*5.4+sin(a.y*4.))*sin(a.y*9.+cos(a.x*3.));
        float cloudDetail=sin(a.x*13.+a.y*7.)*.28+sin(a.x*23.-a.y*17.)*.15+sin(a.x*35.+a.y*29.)*.07;
        float clouds=smoothstep(.12,.88,cloudShape+cloudDetail)*smoothstep(-.01,.21,d.y);
        vec3 cloudEdge=mix(vec3(.19,.25,.28),vec3(.58,.36,.28),pow(clamp(sun,0.,1.),7.));
        col=mix(col,cloudEdge*(1.-.64*blend),clouds*.62);
        float star=hash(floor(d.xz*1200.));
        col+=smoothstep(.9985,.9998,star)*blend*.24*smoothstep(.1,.5,d.y);
        col *= col;
        vec2 panoUv = vec2(fract(atan(d.z,d.x)*.159154943+.81),asin(clamp(d.y,-1.,1.))*.318309886+.5);
        vec3 photo = min(texture2D(duskMap,panoUv).rgb,10.) * vec3(.57,.43,.35);
        float visible = hasDusk * (1.-blend) * smoothstep(-.09,.035,d.y);
        col = mix(col, photo, visible*.93);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = mesh(scene, new T.SphereGeometry(440, 32, 18), mat, 0, 0, 0);
  sky.frustumCulled = false;
  sky.renderOrder = 1000;
  return sky;
}

function makeWater(scene) {
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 world; void main(){world=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}',
    fragmentShader: `
      varying vec3 world; uniform float time;
      void main(){
        vec2 p=world.xz*.25;
        float a=sin(p.x*2.1+p.y*.9+time*1.8)+sin(p.x*.7-p.y*3.1+time*1.1);
        float b=sin(p.x*5.+p.y*4.+a+time*3.);
        float foam=pow(max(0.,sin(a+b*.24)),9.);
        vec3 col=mix(vec3(.03,.18,.22),vec3(.32,.58,.59),foam*.65+.1*b);
        float fog=smoothstep(14.,105.,distance(world,cameraPosition));
        gl_FragColor=vec4(mix(col,vec3(.08,.21,.24),fog*.72),.61+fog*.15);
      }`,
  });
  const water = mesh(scene, new T.PlaneGeometry(SIDE, SIDE), mat, 0, FLOOD_SURFACE, 0);
  water.rotation.x = -Math.PI / 2;
  water.visible = false;
  return water;
}

function rainField(scene) {
  const count = 1400;
  const array = new Float32Array(count * 6);
  const seeds = Array.from({ length: count }, () => [random() * 78 - 39, random() * 29, random() * 78 - 39]);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(array, 3).setUsage(T.DynamicDrawUsage));
  const lines = new T.LineSegments(geometry, new T.LineBasicMaterial({ color: 0x97c7cd, transparent: true, opacity: .24, depthWrite: false }));
  lines.frustumCulled = false;
  scene.add(lines);
  return (dt, center, visible) => {
    lines.visible = visible;
    if (!visible) return;
    seeds.forEach(([x, y, z], i) => {
      const height = center.y + (y - dt * 17 % 29 + 29) % 29 - 3;
      array.set([center.x + x, height, center.z + z, center.x + x + .13, height + .91, center.z + z + .08], i * 6);
    });
    geometry.attributes.position.needsUpdate = true;
  };
}

function createCrates(scene, replacement) {
  const outdoor = crates.filter(crate => !crate.house && !crate.fixture).map(crate => ({ ...crate, y: terrainHeight(crate) }));
  const fixtures = new Map();
  for (const crate of crates) {
    if (!crate.fixture) continue;
    const { height, color } = STREET_STOCK[crate.fixture];
    const group = new T.Group();
    const mat = material(color, { metalness: .26 });
    group.position.set(crate.x, terrainHeight(crate), crate.z);
    box(group, mat, 0, height / 2, 0, .88, height, .45);
    box(group, surface.metal, 0, height * .61, -.23, .70, height * .62, .035);
    box(group, surface.cyan, .18, height * .70, -.25, .17, .067, .025);
    box(group, mat, -.12, height * .32, -.26, .42, .13, .035);
    scene.add(group);
    fixtures.set(crate.id, group);
  }
  const pieces = [
    { x: 0, y: .47, w: 1.14, h: .7, d: .85, mat: material(0x946345) },
    { x: -.39, y: .48, w: .10, h: .74, d: .88, mat: surface.trim },
    { x: .39, y: .48, w: .10, h: .74, d: .88, mat: surface.trim },
    { x: 0, y: .83, w: .28, h: .032, d: .23, mat: surface.cyan },
  ];
  const meshes = pieces.map(part => instanced(scene, boxGeometry, part.mat, outdoor.map(c => ({
    ...part, x: c.x + part.x, y: part.y + c.y, z: c.z,
  }))));
  let previous;
  return taken => {
    // The online snapshot is new each tick, so compare only the crates this batch renders.
    fixtures.forEach((model, id) => { model.children[2].visible = !taken[id]; });
    const key = outdoor.map(crate => Number(Boolean(taken[crate.id]))).join('') + replacement.size;
    if (key === previous) return;
    previous = key;
    replacement.forEach((model, id) => { model.visible = !taken[id]; });
    for (const [i, part] of pieces.entries()) {
      const batch = meshes[i];
      outdoor.forEach((c, index) => {
        dummy.position.set(c.x + part.x, part.y + c.y, c.z);
        dummy.rotation.set(0, 0, 0);
        const visible = taken[c.id] || replacement.has(c.id) ? 0 : 1;
        dummy.scale.set(part.w * visible, part.h * visible, part.d * visible);
        dummy.updateMatrix();
        batch.setMatrixAt(index, dummy.matrix);
      });
      batch.instanceMatrix.needsUpdate = true;
    }
  };
}

function beveledProfile(points, width, bevel) {
  const shape = new T.Shape(points.map(([z, y]) => new T.Vector2(-z, y)));
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: width, bevelEnabled: true, bevelSegments: 2, bevelThickness: bevel, bevelSize: bevel, steps: 1,
  });
  geometry.translate(0, 0, -width / 2);
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

const coupeBody = beveledProfile([
  [-2.01, .45], [-1.91, .72], [-1.43, .79], [-.51, .89], [.39, .93],
  [1.67, .86], [2.0, .73], [2.05, .44], [1.66, .34], [-1.86, .34],
], 1.77, .065);
const coupeCabin = beveledProfile([
  [-.93, .85], [-.38, 1.22], [.26, 1.26], [.84, 1.14], [1.23, .86],
], 1.51, .048);
const utilityBody = beveledProfile([
  [-2.04, .44], [-1.96, .92], [-1.22, .98], [-.75, 1.0], [.23, .91], [2.02, .91],
  [2.07, .43], [1.89, .36], [-1.94, .36],
], 1.77, .058);
const utilityCabin = beveledProfile([
  [-1.1, .91], [-.69, 1.66], [.6, 1.66], [.74, .92],
], 1.57, .047);
const headlightMetal = material(0xb9cac5, { emissive: 0x75aca5, emissiveIntensity: .3, roughness: .38 });
const wheelMetal = material(0xa3aaa5, { metalness: .6, roughness: .45 });

function createCar(scene, data) {
  const model = new T.Group();
  const paint = new T.MeshPhysicalMaterial({
    color: data.color, roughness: .35, metalness: .33, clearcoat: .71, clearcoatRoughness: .19,
  });
  const truck = data.id === 'utility';
  mesh(model, truck ? utilityBody : coupeBody, paint, 0, 0, 0);
  mesh(model, truck ? utilityCabin : coupeCabin, surface.glass, 0, 0, 0);
  box(model, paint, 0, truck ? 1.72 : 1.3, truck ? -.04 : .02,
    truck ? 1.56 : 1.51, .095, truck ? 1.36 : .63);
  box(model, surface.metal, 0, .48, -2.08, 1.35, .13, .09);
  box(model, surface.metal, 0, .52, 2.09, 1.57, .14, .12);
  box(model, surface.trim, 0, .57, -2.085, .56, .10, .09);
  if (truck) {
    box(model, surface.trim, 0, .97, 1.32, 1.52, .09, 1.08);
    box(model, surface.metal, 0, 1.78, -.11, 1.34, .12, 1.07);
  }
  for (const x of [-.66, .66]) {
    box(model, headlightMetal, x, truck ? .81 : .65, -2.075, .35, .105, .07);
    box(model, surface.red, x, .68, 2.11, .35, .08, .07);
    box(model, paint, x * 1.44, truck ? 1.35 : 1.0, -.43, .29, .13, .22);
    box(model, surface.trim, x * 1.47, .85, .35, .045, .035, .21);
  }
  for (const x of [-.94, .94]) {
    for (const z of [-1.24, 1.3]) {
      mesh(model, wheelGeometry, surface.tire, x, .39, z, truck ? 1.16 : 1.01, 1.22, truck ? 1.16 : 1.01).rotation.z = Math.PI / 2;
      mesh(model, wheelGeometry, wheelMetal, x * 1.142, .39, z, .53, .16, .53).rotation.z = Math.PI / 2;
      mesh(model, wheelGeometry, surface.trim, x * 1.168, .39, z, .19, .09, .19).rotation.z = Math.PI / 2;
    }
  }
  model.traverse(o => { if (o.isMesh) o.castShadow = true; });
  model.userData.paint = paint;
  scene.add(model);
  return model;
}

const creatureSkin = material(0x2b3337, { roughness: .9 });
const creatureRibs = material(0x424a4a, { roughness: .87 });
const creatureEye = material(0xb32e26, { emissive: 0xff440f, emissiveIntensity: 2.3 });
const boneGeometry = new T.CylinderGeometry(.6, 1, 1, 7);
const bodyGeometry = new T.IcosahedronGeometry(1, 1);

function createCreature(scene, type) {
  const group = new T.Group();
  const watcher = type === 'watcher';
  const torso = mesh(group, bodyGeometry, creatureSkin, 0, watcher ? 1.68 : 1.31, 0, watcher ? .28 : .36,
    watcher ? .58 : .46, watcher ? .20 : .34);
  torso.rotation.x = watcher ? .06 : -.32;
  mesh(group, boneGeometry, creatureRibs, 0, watcher ? 2.2 : 1.62, watcher ? -.02 : -.27, .095, .42, .103);
  const skull = mesh(group, bodyGeometry, creatureRibs, 0, watcher ? 2.41 : 1.78, watcher ? -.04 : -.35,
    .18, watcher ? .3 : .22, .174);
  skull.rotation.x = -.22;
  const mouthY = watcher ? 2.36 : 1.74;
  for (const sign of [-1, 1]) {
    mesh(group, sphereGeometry, creatureEye, sign * .076, mouthY + .071, watcher ? -.187 : -.508, .027, .018, .012);
    for (let rib = 0; rib < 4; rib++) {
      const edge = mesh(group, boneGeometry, creatureRibs, sign * (.12 + rib * .016),
        (watcher ? 1.82 : 1.42) - rib * .108, -.151, .038, .23, .042);
      edge.rotation.z = sign * .90;
    }
  }
  const joints = [];
  for (const sign of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(sign * (watcher ? .29 : .39), watcher ? 2.03 : 1.56, 0);
    arm.rotation.z = sign * (watcher ? .13 : .33);
    mesh(arm, boneGeometry, creatureSkin, 0, -.37, 0, .073, .72, .082);
    mesh(arm, boneGeometry, creatureRibs, 0, -.88, -.035, .044, watcher ? .65 : .48, .05);
    mesh(arm, bodyGeometry, creatureSkin, 0, watcher ? -1.16 : -1.07, -.05, .078, .14, .047);
    group.add(arm);
    joints.push(arm);
    const leg = new T.Group();
    leg.position.set(sign * .14, watcher ? 1.31 : .99, .03);
    mesh(leg, boneGeometry, creatureSkin, 0, watcher ? -.31 : -.24, 0, .09, watcher ? .62 : .48, .095);
    mesh(leg, boneGeometry, creatureRibs, 0, watcher ? -.90 : -.68, .047, .059, watcher ? .57 : .41, .057);
    mesh(leg, bodyGeometry, creatureSkin, 0, watcher ? -1.22 : -.92, -.07, .074, .072, .17);
    group.add(leg);
    joints.push(leg);
  }
  group.userData.joints = joints;
  group.userData.creatureType = type;
  scene.add(group);
  return group;
}

function createPerson(scene, color) {
  const group = new T.Group();
  const tone = material(color);
  const limbs = material(0x2b3433);
  box(group, tone, 0, 1.24, 0, .59, .68, .35);
  mesh(group, sphereGeometry, tone, 0, 1.75, 0, .24, .26, .22);
  box(group, surface.metal, 0, 1.75, -.207, .21, .071, .049);
  box(group, surface.trim, 0, 1.24, .235, .43, .49, .23);
  const joints = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group();
    arm.position.set(.36 * s, 1.49, 0);
    box(arm, limbs, 0, -.3, 0, .14, .62, .18);
    group.add(arm);
    joints.push(arm);
    const leg = new T.Group();
    leg.position.set(.16 * s, .92, 0);
    box(leg, limbs, 0, -.43, 0, .19, .86, .23);
    box(leg, surface.metal, 0, -.82, -.09, .22, .18, .36);
    group.add(leg);
    joints.push(leg);
  }
  group.userData.joints = joints;
  scene.add(group);
  return group;
}

function makeRelays(scene) {
  return RELAYS.map(r => {
    const model = new T.Group();
    model.position.set(r.x, r.y, r.z);
    scene.add(model);
    box(model, surface.trim, 0, .68, 0, 1.25, 1.35, 1.08);
    box(model, surface.cyan, 0, 1.39, 0, .83, .12, .62);
    box(model, surface.metal, 0, 2.19, .25, .10, 1.9, .10);
    const light = mesh(model, sphereGeometry, surface.amber, 0, 3.2, .25, .21, .21, .21);
    return { id: r.id, light };
  });
}

function meshPortal(scene, r) {
  const portal = new T.Group();
  const mat = new T.MeshBasicMaterial({ color: 0x89eadb, side: T.DoubleSide, transparent: true, opacity: .79, blending: T.AdditiveBlending, depthWrite: false });
  const inner = mat.clone();
  inner.opacity = .19;
  mesh(portal, new T.CircleGeometry(1.44, 34), inner, 0, 2.0, 0, 1, 1.35, 1);
  const ring = mesh(portal, new T.TorusGeometry(1.48, .068, 8, 48), mat, 0, 2, 0, 1, 1.35, 1);
  portal.position.set(r.x, terrainHeight(r), r.z);
  portal.userData.ring = ring;
  scene.add(portal);
  return portal;
}

export class CityRenderer {
  constructor(canvas, quality) {
    this.canvas = canvas;
    const touch = matchMedia('(pointer: coarse)').matches;
    this.smallDisplay = touch || Math.min(innerWidth, innerHeight) < 540;
    this.renderer = new T.WebGLRenderer({
      canvas, antialias: quality === 'high', powerPreference: 'high-performance', stencil: false,
    });
    const gl = this.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const backend = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    this.software = /swiftshader|llvmpipe|softpipe|software/i.test(backend);
    this.perfSeconds = 0;
    this.perfFrames = 0;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.21;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.lastShadowPosition = new T.Vector3(Infinity, Infinity, Infinity);
    this.nextShadowRefresh = 0;
    this.scene = new T.Scene();
    this.fastMaterials = new WeakMap();
    this.originalMaterials = new WeakMap();
    this.coloredSky = new T.Color();
    this.scene.fog = new T.FogExp2(0x8e9184, .009);
    this.camera = new T.PerspectiveCamera(68, 1, .07, 460);
    this.camera.rotation.order = 'YXZ';
    this.sky = makeSky(this.scene);
    loadCityLighting(this.scene, this.sky);
    this.cinematic = null;
    this.sun = new T.DirectionalLight(0xffc394, 2.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -36;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 36;
    this.sun.shadow.camera.far = 145;
    this.sun.shadow.normalBias = .058;
    this.sun.shadow.bias = -.00016;
    this.scene.add(this.sun, this.sun.target);
    this.ambient = new T.HemisphereLight(0xc4dce8, 0x7c6661, 1.55);
    this.scene.add(this.ambient);
    this.flashlight = new T.SpotLight(0xc8e3e0, 94, 34, .38, .52, 1.35);
    this.scene.add(this.flashlight, this.flashlight.target);
    this.playerFill = new T.PointLight(0xd29267, 3.5, 13, 1.4);
    this.scene.add(this.playerFill);
    this.terrain = renderTerrain(this.scene);
    this.city = renderCity(this.scene);
    renderStreetAssets(this.scene);
    this.trees = renderStreets(this.scene);
    this.streetPower = renderStreetscape(this.scene);
    this.shopPower = renderShops(this.scene);
    this.houseInteriors = renderInteriors(this.scene);
    this.campaignSites = renderCampaign(this.scene);
    this.supplyDrop = renderSupplyDrop(this.scene);
    this.dispatchPower = renderDispatchRoom(this.scene);
    this.water = makeWater(this.scene);
    this.rain = rainField(this.scene);
    this.crates = createCrates(this.scene, renderSupplyAssets(this.scene));
    this.relays = makeRelays(this.scene);
    this.rifts = RIFTS.map(r => meshPortal(this.scene, r));
    this.vehicles = new Map();
    this.people = new Map();
    this.monsters = new Map();
    this.structures = new Map();
    this.buildMaterials = {
      oak: material(0xb1a18c, { map: cityTexture('reclaimed-oak'), roughness: .90 }),
      frame: material(0x647472, { map: cityTexture('precast'), metalness: .46, roughness: .58 }),
      sheet: material(0x837867, { map: cityTexture('precast'), roughness: .92, metalness: .27 }),
    };
    this.preview = new T.Group();
    this.previewMat = new T.MeshBasicMaterial({ color: 0x79e6be, transparent: true, opacity: .17, depthWrite: false });
    this.previewEdges = new T.LineBasicMaterial({ color: 0x79e6be, transparent: true, opacity: .84 });
    box(this.preview, this.previewMat, 0, .5, 0, 1, 1, 1);
    const outline = new T.LineSegments(new T.EdgesGeometry(boxGeometry), this.previewEdges);
    outline.position.y = .5;
    this.preview.add(outline);
    this.scene.add(this.preview);
    this.clock = 0;
    this.cameraPoint = new T.Vector3();
    this.cameraReady = false;
    this.night = 0;
    this.settings(quality);
  }

  settings(quality) {
    this.automatic = quality === 'auto';
    this.quality = this.automatic ? (this.software || this.smallDisplay ? 'low' : 'balanced') : quality;
    this.applyQuality();
  }

  applyQuality() {
    const low = this.quality === 'low';
    this.renderer.shadowMap.enabled = !low;
    this.camera.far = low ? (this.software ? 112 : 154) : this.quality === 'balanced' ? 294 : 460;
    this.scene.userData.reflections = !low;
    this.sky.visible = !low;
    this.scene.background = low ? this.coloredSky : null;
    this.scene.environment = low ? null : this.scene.userData.reflectionMap ?? null;
    if (!low) this.refreshMaterials(false);
    this.terrain.detail(low);
    this.city.detail(low);
    const shadowSize = this.quality === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== shadowSize) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    }
    if (this.quality === 'high' && !this.cinematic) {
      this.cinematic = createCinematicPasses(this.renderer, this.scene, this.camera);
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.userData.glowSprites.visible = this.quality !== 'low';
    this.resolutionCap = this.quality === 'high' ? 1.65 : this.quality === 'low' ? .88 : 1.18;
    const cap = Math.min(devicePixelRatio, this.resolutionCap);
    this.pixelScale = low && this.software ? Math.min(cap, .47) : cap;
    this.renderer.setPixelRatio(this.pixelScale);
    this.perfSeconds = 0;
    this.perfFrames = 0;
    this.slowSamples = 0;
    this.materialRefresh = 0;
    this.resize();
  }

  measure(seconds) {
    if (!this.automatic || seconds > 2.5) return;
    this.perfSeconds += seconds;
    this.perfFrames++;
    if (this.perfSeconds < 3 || this.perfFrames < 4) return;
    const fps = this.perfFrames / this.perfSeconds;
    this.slowSamples = fps < 24 ? this.slowSamples + 1 : 0;
    if (this.quality === 'balanced' && this.slowSamples >= 2) {
      this.quality = 'low';
      this.applyQuality();
      return;
    }
    const cap = Math.min(devicePixelRatio, this.resolutionCap, this.software ? .55 : Infinity);
    const next = fps < 30 ? Math.max(this.software ? .33 : .61, this.pixelScale * .80) :
      fps > 54 ? Math.min(cap, this.pixelScale + .06) : this.pixelScale;
    if (Math.abs(next - this.pixelScale) > .02) {
      this.pixelScale = next;
      this.renderer.setPixelRatio(next);
    }
    this.perfFrames = 0;
    this.perfSeconds = 0;
  }

  refreshMaterials(low) {
    this.scene[low ? 'traverseVisible' : 'traverse'](object => {
      if (!object.isMesh || Array.isArray(object.material)) return;
      if (!low) {
        const original = this.originalMaterials.get(object);
        if (original) {
          object.material = original;
          this.originalMaterials.delete(object);
        }
        return;
      }
      const original = this.originalMaterials.get(object) ?? object.material;
      if (!original.isMeshStandardMaterial) return;
      let lite = this.fastMaterials.get(original);
      if (!lite) {
        const { map, alphaMap, emissiveMap, transparent, opacity, side, vertexColors, alphaTest,
          depthWrite, depthTest, polygonOffset, polygonOffsetFactor, polygonOffsetUnits } = original;
        lite = new T.MeshLambertMaterial({ map, alphaMap, emissiveMap, transparent, opacity, side, vertexColors, alphaTest,
          depthWrite, depthTest, polygonOffset, polygonOffsetFactor, polygonOffsetUnits });
        lite.color = original.color;
        lite.emissive = original.emissive;
        this.fastMaterials.set(original, lite);
      }
      this.originalMaterials.set(object, original);
      lite.emissiveIntensity = original.emissiveIntensity;
      object.material = lite;
    });
  }

  resize() {
    const width = innerWidth;
    const height = innerHeight;
    this.renderer.setSize(width, height, false);
    if (this.cinematic) {
      this.cinematic.composer.setPixelRatio(this.pixelScale);
      this.cinematic.composer.setSize(width, height);
    }
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  reset() {
    for (const group of [this.vehicles, this.people, this.monsters, this.structures]) {
      group.forEach(o => this.scene.remove(o));
      group.clear();
    }
    this.cameraReady = false;
    this.night = 0;
  }

  syncModels(group, data, create, animate) {
    const ids = new Set(data.map(d => d.id));
    for (const [id, model] of group) {
      if (ids.has(id)) continue;
      this.scene.remove(model);
      group.delete(id);
    }
    data.forEach(d => {
      if (!group.has(d.id)) group.set(d.id, create(d));
      animate(group.get(d.id), d);
    });
  }

  personFrame(model, data, dt, moving, visible) {
    const y = data.y || 0;
    if (!model.userData.initialized || model.position.distanceToSquared({ x: data.x, y, z: data.z }) > 144) {
      model.position.set(data.x, y, data.z);
      model.userData.initialized = true;
    } else model.position.lerp({ x: data.x, y, z: data.z }, Math.min(1, dt * 22));
    model.rotation.y = data.yaw;
    model.visible = visible;
    const lean = data.crouch ? .2 : 0;
    model.rotation.x = lean;
    const creature = model.userData.creatureType;
    const cycle = moving ? Math.sin(this.clock * (creature === 'runner' ? 15 : 10)) * .65 : 0;
    if (creature) {
      model.rotation.x = creature === 'runner' ? -.17 : 0;
      model.rotation.z = Math.sin(this.clock * 1.7 + data.id) * .045;
    }
    model.userData.joints.forEach((part, i) => { part.rotation.x = cycle * (i === 1 || i === 2 ? 1 : -1); });
  }

  frame(state, id, view, dt) {
    const player = state.players[id];
    if (!player) return;
    this.clock += dt;
    const active = state.phase === 'night';
    const blackout = active && state.shift === 0;
    const flood = active && state.shift === 1;
    const rain = flood || active && state.shift === 2;
    this.night = this.cameraReady
      ? T.MathUtils.lerp(this.night, active ? 1 : 0, Math.min(1, dt * 1.8))
      : Number(active);
    const { x, z, y } = player;
    let yaw = view.yaw;
    let pitch = view.pitch;
    const car = state.vehicles.find(v => v.id === player.car);
    const third = view.third || !!car;
    if (car) {
      yaw = car.yaw;
      pitch = -.16;
    }
    const eye = player.crouch ? 1.06 : car ? 1.55 : 1.73;
    let trailing = car ? 6.0 : third ? 4.2 : 0;
    while (trailing > .7 && !canMove({ x: x + Math.sin(yaw) * trailing, z: z + Math.cos(yaw) * trailing }, y + eye, state.structures, .25)) {
      trailing -= .45;
    }
    const ease = view.reducedMotion ? 0 : 1;
    const offset = player.moving && !third ? Math.sin(this.clock * 11) * .039 * ease : 0;
    const zoom = 68 + (view.sprint && !third ? 4 * ease : 0) + (car ? Math.abs(car.speed) * .16 * ease : 0);
    if (Math.abs(this.camera.fov - zoom) > .05) {
      this.camera.fov += (zoom - this.camera.fov) * Math.min(1, dt * 7);
      this.camera.updateProjectionMatrix();
    }
    this.cameraPoint.set(x + Math.sin(yaw) * trailing + (third ? Math.cos(yaw) * .65 : 0),
      y + eye + offset + (third ? 1.25 : 0), z + Math.cos(yaw) * trailing);
    if (!this.cameraReady || this.camera.position.distanceToSquared(this.cameraPoint) > 108) {
      this.camera.position.copy(this.cameraPoint);
      this.cameraReady = true;
    } else this.camera.position.lerp(this.cameraPoint, 1 - Math.exp(-dt * (third ? 10 : 30)));
    this.camera.rotation.set(pitch + (third && !car ? -.12 : 0), yaw, player.moving && !third ? offset * .17 : 0, 'YXZ');
    this.sky.position.copy(this.camera.position);
    this.sky.material.uniforms.blend.value = this.night * .92;
    this.scene.fog.color.copy(dayFog).lerp(flood ? floodFog : nightFog, this.night);
    this.coloredSky.copy(this.scene.fog.color).multiplyScalar(1.12);
    this.scene.environmentIntensity = T.MathUtils.lerp(.59, blackout ? .13 : .26, this.night);
    this.terrain.wetness.value = T.MathUtils.lerp(.49, rain ? .96 : .69, this.night);
    for (const facade of this.city.facades) facade.emissiveIntensity = blackout ? .009 : .24 + this.night * .74;
    this.scene.fog.density = (this.quality === 'low' ? this.software ? .021 : .014 : .0075) + this.night * (blackout ? .011 : .005);
    const grade = terrainHeight(player);
    this.sun.position.set(x - 31, 41 + grade, z - 24);
    this.sun.target.position.set(x, grade, z);
    if (this.quality !== 'low' &&
      (this.sun.target.position.distanceToSquared(this.lastShadowPosition) > 2.25 || this.clock >= this.nextShadowRefresh)) {
      this.lastShadowPosition.copy(this.sun.target.position);
      this.nextShadowRefresh = this.clock + .6;
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.sun.color.set(0xffc896).lerp(nightSun, this.night);
    const pulse = !view.reducedMotion && active && state.time < .85 ? (1 - state.time / .85) * 2.2 : 0;
    const thunder = rain && !view.reducedMotion ? Math.max(0, .11 - state.time % 13) * 17 : 0;
    this.sun.intensity = T.MathUtils.lerp(2.1, blackout ? .16 : .61, this.night) + pulse + thunder;
    this.ambient.intensity = T.MathUtils.lerp(this.quality === 'low' ? 1.45 : 1.19, blackout ? .29 : .70, this.night);
    this.streetPower(blackout, this.night, this.clock);
    this.shopPower(player, blackout, this.night, view.reducedMotion ? 0 : this.clock);
    this.activeInteriors = this.houseInteriors(player, state.taken, blackout, this.quality === 'low');
    this.supplyDrop(state.drop, this.clock, view.reducedMotion, flood);
    this.campaignSites(player, state, this.quality === 'low', view.reducedMotion ? 0 : this.clock);
    this.dispatchPower(player, state, this.clock);
    surface.amber.emissiveIntensity = blackout ? .035 : active ? 2.5 : 1.55;
    surface.cyan.emissiveIntensity = blackout ? .38 : 1.65;
    this.scene.userData.lampGlow.opacity = blackout ? 0 : this.quality === 'low' ? 0 : .25 + this.night * .62;
    this.flashlight.visible = player.light;
    this.flashlight.position.set(x, y + eye, z);
    this.flashlight.target.position.set(x - Math.sin(yaw) * 13, y + eye + Math.sin(pitch) * 12, z - Math.cos(yaw) * 13);
    this.playerFill.position.set(x, y + 2.5, z);
    this.playerFill.intensity = blackout ? 1 : 3.5;
    this.water.visible = flood;
    this.water.material.uniforms.time.value = this.clock;
    this.rain(this.clock, player, rain && this.quality !== 'low');
    this.trees.rotation.y = Math.sin(this.clock * .7) * .00075;
    this.crates(state.taken);
    this.relays.forEach(relay => { relay.light.visible = !state.relays.includes(relay.id) && Math.sin(this.clock * 5) > -.65; });
    this.rifts.forEach((portal, i) => {
      portal.visible = active && state.shift === 2;
      portal.rotation.y = Math.atan2(x - RIFTS[i].x, z - RIFTS[i].z);
      portal.userData.ring.scale.x = 1 + Math.sin(this.clock * 4 + i) * .09;
    });
    this.syncModels(this.vehicles, state.vehicles, d => createCar(this.scene, d), (model, v) => {
      model.position.set(v.x, heightAt(v, state.structures) + .04, v.z);
      const behind = { x: v.x + Math.sin(v.yaw), z: v.z + Math.cos(v.yaw) };
      const ahead = { x: v.x - Math.sin(v.yaw), z: v.z - Math.cos(v.yaw) };
      model.rotation.x = Math.atan2(terrainHeight(ahead) - terrainHeight(behind), 2);
      model.rotation.order = 'YXZ';
      model.rotation.y = v.yaw;
      model.userData.paint.color.set(v.color);
    });
    this.syncModels(this.people, Object.values(state.players), d => createPerson(this.scene, d.color), (model, d) =>
      this.personFrame(model, d, dt, d.moving, !d.dead && !d.car && (d.id !== id || third)));
    this.syncModels(this.monsters, state.monsters, d => createCreature(this.scene, d.type), (model, d) =>
      this.personFrame(model, d, dt, d.moving ?? Boolean(d.target), true));
    this.syncModels(this.structures, state.structures, d => this.makeStructure(d), (model, d) => {
      if (model.userData.gate) model.userData.gate.rotation.y = d.open ? Math.PI * .5 : 0;
    });
    this.preview.visible = !!view.site;
    if (view.site) {
      const { w, d } = view.site;
      this.preview.position.set(view.site.x, view.site.y + .025, view.site.z);
      this.preview.scale.set(w, BUILD_PIECES[view.site.kind].height, d);
      const color = view.siteValid ? 0x86eac4 : 0xf57560;
      this.previewMat.color.setHex(color);
      this.previewEdges.color.setHex(color);
    }
    sceneryDetail(this.scene, player, this.quality === 'low');
    if (this.quality === 'low' && this.materialRefresh <= this.clock) {
      this.refreshMaterials(true);
      this.materialRefresh = this.clock + .35;
    }
    if (this.quality === 'high' && this.cinematic) {
      this.cinematic.glow.strength = view.reducedMotion ? .10 : .23 + this.night * .12;
      this.cinematic.composer.render(dt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  makeStructure(d) {
    const model = new T.Group();
    model.position.set(d.x, d.y ?? terrainHeight(d), d.z);
    this.scene.add(model);
    const { oak, frame: steel, sheet } = this.buildMaterials;
    if (d.kind === 'floor') {
      box(model, oak, 0, .09, 0, d.w, .18, d.d).receiveShadow = true;
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) {
          const lx = x * (d.w / 2 - .22);
          const lz = z * (d.d / 2 - .22);
          const post = Math.max(.19, model.position.y - terrainHeight({ x: d.x + lx, z: d.z + lz }) + .08);
          box(model, steel, lx, -post / 2 + .06, lz, .25, post, .25);
        }
      }
    } else if (d.kind === 'door') {
      const frame = new T.Group();
      frame.rotation.y = d.w < d.d ? Math.PI / 2 : 0;
      model.add(frame);
      for (const x of [-1.9, 1.9]) box(frame, surface.metal, x, 1.25, 0, .16, 2.5, .29);
      box(frame, surface.trim, 0, 2.43, 0, 4.0, .16, .28);
      const hinge = new T.Group();
      hinge.position.set(-1.79, 0, 0);
      frame.add(hinge);
      model.userData.gate = hinge;
      box(hinge, oak, 1.75, .53, 0, 3.49, 1.04, .15);
      box(hinge, surface.trim, 1.75, 1.13, 0, 3.52, .13, .18);
      box(hinge, surface.trim, 1.75, 2.28, 0, 3.52, .13, .18);
      for (let i = 0; i < 12; i++) box(hinge, surface.metal, .12 + i * .29, 1.72, 0, .075, 1.14, .085);
      box(hinge, surface.amber, 3.35, 1.17, .112, .19, .15, .08);
    } else if (d.kind === 'wall') {
      box(model, oak, 0, 1.2, 0, d.w, 2.4, d.d).castShadow = true;
      box(model, surface.trim, 0, 2.42, 0, d.w + .1, .16, d.d + .1);
      for (let i = 0; i < 3; i++) box(model, surface.trim, 0, i * .71 + .35, 0, d.w + .08, .13, d.d + .08);
    } else {
      box(model, surface.trim, 0, .08, 0, d.w, .16, d.d);
      box(model, sheet, 0, 2.63, 0, d.w, .21, d.d).castShadow = true;
      box(model, surface.cyan, 0, 2.49, 0, d.w - .2, .075, d.d - .2);
      box(model, sheet, 0, 1.31, d.d / 2, d.w, 2.62, .19);
      for (const x of [-d.w / 2, d.w / 2]) {
        for (const z of [-d.d / 2, d.d / 2]) box(model, surface.trim, x, 1.3, z, .22, 2.6, .22);
      }
    }
    return model;
  }
}
