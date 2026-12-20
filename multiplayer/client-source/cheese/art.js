import * as T from "three";
import { MAP_SCALE } from "./sim.cjs";
export const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(38, 1, 0.035, 130),
  renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.background = new T.Color(0xffe3ad);
scene.fog = new T.FogExp2(0xffdfad, 0.025);
let sun = new T.DirectionalLight(0xffedce, 2.25),
  ambient = new T.HemisphereLight(0xfff5ea, 0xffbb97, 1.86);
sun.position.set(7, 14, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun, ambient, cam);
let world,
  hero,
  kitty,
  actors = [],
  loot = [],
  props = [],
  houses = [],
  floor,
  menu,
  decor;
const pink = 0xff8898,
  ink = 0x25192b,
  cream = 0xffedd0,
  red = 0xf33132,
  gold = 0xffb209,
  wood = 0xac5330;
let mats = {},
  geo = [
    new T.BoxGeometry(),
    new T.SphereGeometry(1, 20, 14),
    new T.CylinderGeometry(1, 1, 1, 20),
    new T.ConeGeometry(1, 1, 16),
    new T.TorusGeometry(1, 0.19, 8, 30),
  ];
function group(p, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  p.add(g);
  g.position.set(x, y, z);
  return g;
}
function mesh(p, k, c, x, y, z, w, h, d) {
  let m = new T.Mesh(
    geo[k],
    (mats[c] ??= new T.MeshStandardMaterial({
      color: c,
      roughness: 0.79,
      flatShading: k == 3,
    })),
  );
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  p.add(m);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const box = (p, ...a) => mesh(p, 0, ...a),
  ball = (p, ...a) => mesh(p, 1, ...a),
  cyl = (p, c, x, y, z, w, h) => mesh(p, 2, c, x, y, z, w, h, w);
function rope(p, c, r, ...pts) {
  let m = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map((a) => new T.Vector3(...a))),
      20,
      r,
      7,
    ),
    (mats[c] ??= new T.MeshStandardMaterial({ color: c })),
  );
  p.add(m);
  return m;
}
function cheese(p, x, y, z, k = 0) {
  let g = group(p, x, y, z),
    c = [0xffc113, 0x81dcff, 0xff9300, 0xffce30, 0xbb5aff][k];
  if (k > 4) {
    mesh(g, 4, 0x55ffed, 0, 0, 0, 0.43, 0.43, 0.43);
    box(g, 0xffffff, 0, 0, 0, 0.5, 0.14, 0.2);
    box(g, 0xffffff, 0, 0, 0, 0.14, 0.5, 0.2);
    return g;
  }
  let shape = new T.Shape();
  shape.moveTo(-0.65, -0.4);
  shape.lineTo(0.65, -0.4);
  shape.lineTo(0.45, 0.52);
  shape.closePath();
  geo[5] ??= new T.ExtrudeGeometry(shape, {
    depth: 0.69,
    bevelSize: 0.035,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  mesh(g, 5, c, 0, -0.35, 0, 1, 1, 1).rotation.x = -Math.PI / 2;
  let hole = k == 1 ? 0x258abd : k == 4 ? 0x652093 : 0xe67a00;
  for (let [a, b, r] of [
    [-0.43, 0.08, 0.115],
    [0.02, -0.13, 0.15],
    [0.46, 0.14, 0.1],
    [0.26, -0.25, 0.06],
  ])
    ball(g, hole, a, b, 0.432, r, r, 0.018);
  for (let [a, b, r] of [
    [0.38, -0.2, 0.14],
    [-0.19, 0.23, 0.1],
    [0.25, 0.21, 0.06],
  ])
    ball(g, hole, a, 0.377, b, r, 0.016, r);
  if (k == 2) mesh(g, 4, 0xffff92, 0, 0, 0, 0.86, 0.86, 0.86);
  return g;
}
function mouse(p, style = [], big = false) {
  let g = group(p),
    fur = [0x888699, 0xbf7549, 0xf5eee2, 0x6452ae][style[0] || 0];
  rope(
    g,
    pink,
    0.055,
    [0, 0.46, -0.32],
    [0.95, 0.1, -0.58],
    [1.72, 0.16, -0.35],
    [1.98, 0.54, -0.33],
    [1.81, 0.65, -0.34],
  );
  ball(g, fur, 0, 0.95, 0, 0.74, 0.91, 0.63);
  ball(g, cream, 0, 0.91, 0.38, 0.52, 0.66, 0.3);
  g.feet = [];
  let h = group(g, 0, 2.14, 0);
  g.head = h;
  for (let i of [-1, 1]) {
    let foot = group(g);
    g.feet.push(foot);
    ball(foot, fur, i * 0.45, 0.24, 0.09, 0.37, 0.245, 0.46);
    ball(foot, pink, i * 0.46, 0.17, 0.33, 0.34, 0.17, 0.4);
    ball(h, fur, i * 0.91, 0.55, -0.12, 0.63, 0.68, 0.29);
    ball(h, 0xff93a4, i * 0.94, 0.55, 0.035, 0.48, 0.52, 0.2);
  }
  ball(h, fur, 0, 0, 0, 1.11, 1, 0.9);
  ball(h, ink, 0, 0.03, 0.36, 1.118, 0.46, 0.63);
  for (let i of [-1, 1]) {
    ball(h, 0xfffafa, i * 0.435, 0.075, 0.89, 0.265, 0.318, 0.122);
    ball(h, ink, i * 0.411, 0.054, 0.98, 0.173, 0.242, 0.088);
    ball(h, 0xffffff, i * 0.411 - 0.05, 0.156, 1.058, 0.062, 0.074, 0.026);
    ball(h, cream, i * 0.24, -0.352, 0.827, 0.394, 0.291, 0.26);
    for (let j of [-1, 1])
      rope(
        h,
        ink,
        0.013,
        [i * 0.5, -0.32, 0.92],
        [i * 0.95, -0.32 + j * 0.07, 0.84],
        [i * 1.31, -0.31 + j * 0.17, 0.65],
      );
    if (style[2]) ball(h, 0x111227, i * 0.43, 0.04, 1.02, 0.383, 0.29, 0.105);
  }
  ball(h, ink, 0, -0.525, 0.83, 0.26, 0.22, 0.13);
  box(h, 0xffffff, 0, -0.584, 0.99, 0.165, 0.18, 0.1);
  ball(h, 0xff6580, 0, -0.22, 1.098, 0.223, 0.15, 0.15);
  ball(h, 0xffbbbe, -0.05, -0.165, 1.22, 0.061, 0.031, 0.021);
  ball(g, red, 0, 1.51, 0.01, 0.837, 0.231, 0.75);
  for (let i of [0, 1])
    ball(g, red, 1.01, 1.35 + i * 0.24, -0.34, 0.72, 0.155, 0.135).rotation.z =
      i * 0.47 - 0.22;
  if (style[1]) {
    cyl(h, ink, 0, 0.88, 0, 0.69, 0.12);
    cyl(h, ink, 0, 1.24, 0, 0.48, 0.7);
    cyl(h, red, 0, 1.03, 0, 0.49, 0.16);
  }
  if (style[3]) box(g, 0x26cfb1, 0, 1, -0.62, 1.19, 1, 0.58);
  let food = cheese(g, 0, 0.94, 1);
  food.rotation.z = -0.16;
  g.food = food;
  for (let i of [-1, 1]) {
    ball(g, fur, i * 0.64, 1, 0.46, 0.254, 0.26, 0.53).rotation.y = -i * 0.19;
    ball(g, pink, i * 0.61, 0.93, 0.998, 0.206, 0.203, 0.233);
    for (let j = -1; j < 2; j++)
      ball(g, pink, i * 0.56, 0.91 + j * 0.097, 1.16, 0.124, 0.063, 0.095);
  }
  if (!big) g.scale.setScalar(0.39);
  return g;
}
function cat(p) {
  let g = group(p),
    orange = 0xf48234,
    dark = 0xb6431d;
  ball(g, orange, 0, 1.33, -1, 2.38, 1.67, 2.32);
  let h = group(g, 0, 1.38, 1.05);
  g.head = h;
  for (let i of [-1, 1]) {
    mesh(h, 3, orange, i * 1.25, 1, 0, 0.83, 1.95, 0.72).rotation.z = -i * 0.31;
    mesh(h, 3, pink, i * 1.31, 1.09, 0.29, 0.53, 1.24, 0.46).rotation.z =
      -i * 0.31;
    ball(g, cream, i * 1.59, 0.39, 2, 0.74, 0.42, 0.89);
  }
  ball(h, orange, 0, 0, 0, 2, 1.49, 1.44);
  g.eyes = [];
  g.tail = group(g, 0, 0.85, -2.4);
  rope(
    g.tail,
    orange,
    0.29,
    [0, 0, 0],
    [1.42, -0.23, 0.17],
    [2.24, -0.28, 1.18],
    [2.55, -0.12, 2.23],
    [2.41, 0.18, 2.57],
  );
  ball(g.tail, cream, 2.41, 0.18, 2.57, 0.31, 0.34, 0.33);

  for (let i of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      ball(
        h,
        dark,
        1.78 * i,
        0.48 - 0.29 * j,
        0.53,
        0.148,
        0.064,
        0.31,
      ).rotation.z = i * 0.28;
    for (let j = 0; j < 3; j++)
      ball(g, cream, i * (1.24 + j * 0.34), 0.32, 2.64, 0.223, 0.22, 0.23);
  }
  g.nostrils = group(h, 0, -0.59, 1.35);
  ball(g.nostrils, ink, 0, 0, 0, 0.33, 0.28, 0.16);
  ball(g.nostrils, 0xff8090, 0, -0.2, 0.09, 0.18, 0.115, 0.11);
  for (let i of [-1, 1])
    mesh(
      g.nostrils,
      3,
      cream,
      i * 0.19,
      0.067,
      0.15,
      0.07,
      0.17,
      0.07,
    ).rotation.x = Math.PI;

  for (let i of [-1, 1]) {
    ball(h, cream, i * 0.41, -0.46, 1.19, 0.65, 0.5, 0.36);
    rope(
      h,
      ink,
      0.06,
      [i * 0.39, 0.1, 1.43],
      [i * 0.77, -0.06, 1.34],
      [i * 1.14, 0.12, 1.17],
    );
    let eye = group(h, i * 0.75, 0.15, 1.35);
    g.eyes.push(eye);
    ball(eye, 0xffdc32, 0, 0, 0, 0.43, 0.49, 0.18);
    ball(eye, ink, 0, 0, 0.13, 0.13, 0.44, 0.1);
    for (let j of [-1, 1])
      rope(
        h,
        ink,
        0.021,
        [i * 0.84, -0.42, 1.48],
        [i * 1.46, -0.4 + j * 0.14, 1.41],
        [i * 2.19, -0.42 + j * 0.32, 1.26],
      );
  }
  for (let i = -1; i <= 1; i++)
    ball(h, dark, i * 0.44, 1, 0.925, 0.136, 0.52, 0.188).rotation.x = -0.7;
  ball(h, pink, 0, -0.25, 1.57, 0.28, 0.17, 0.15);
  return g;
}
let grain, softShade;
function materials() {
  if (grain) return;
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d");
  let seed = 119,
    random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 4; row++) {
    let y = row * 128,
      v = 226 + Math.floor(random() * 27);
    ctx.fillStyle = "rgb(" + v + "," + (v - 5) + "," + (v - 10) + ")";
    ctx.fillRect(0, y, 1024, 128);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, 1024, 128);
    ctx.clip();
    for (let i = 0; i < 180; i++) {
      let x = random() * 1180 - 155,
        h = random() * 128 + y,
        w = random() * 560 + 40;
      ctx.strokeStyle =
        random() < 0.65 ? "rgba(120,61,13,.065)" : "rgba(255,255,255,.22)";
      ctx.lineWidth = random() * 1.9 + 0.2;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.bezierCurveTo(
        x + w * 0.39,
        h + Math.sin(h * 0.3) * 9,
        x + w * 0.78,
        h + Math.sin(h * 0.2) * 8,
        x + w,
        h,
      );
      ctx.stroke();
    }
    let x = random() * 960 + 32,
      h = y + 24 + random() * 80;
    for (let i = 1; i <= 7; i++) {
      ctx.beginPath();
      ctx.ellipse(x, h, i * i * 1.7, i * 2, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(109,55,15,.12)";
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(101,48,16,.35)";
    ctx.fillRect(0, y, 1024, 1.7);
    ctx.fillStyle = "rgba(255,255,255,.68)";
    ctx.fillRect(0, y + 2, 1024, 1.5);
    ctx.restore();
  }
  grain = new T.CanvasTexture(c);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(3.5, 5.5);
  grain.anisotropy = 4;
  grain.colorSpace = T.SRGBColorSpace;
  let a = document.createElement("canvas");
  a.width = a.height = 96;
  let k = a.getContext("2d"),
    grad = k.createRadialGradient(48, 48, 1, 48, 48, 48);
  grad.addColorStop(0, "rgba(36,13,21,.58)");
  grad.addColorStop(0.55, "rgba(36,13,21,.31)");
  grad.addColorStop(1, "rgba(36,13,21,0)");
  k.fillStyle = grad;
  k.fillRect(0, 0, 96, 96);
  softShade = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(a),
    transparent: true,
    depthWrite: false,
  });
}
const shadowGeo = new T.PlaneGeometry(1, 1);
function shadow(parent, x, z, w, d) {
  let o = new T.Mesh(shadowGeo, softShade);
  o.position.set(x, 0.016, z);
  o.rotation.x = -Math.PI / 2;
  o.scale.set(w, d, 1);
  parent.add(o);
  return o;
}

function room(m) {
  materials();
  let wall = [0x49b6b1, 0xa990ec, 0x5fa3d7, 0xe77853, 0x407769, 0xfdab20][m];
  floor = box(world, 0xda9054, 0, -0.24, 0, 44, 0.46, 44);
  floor.material.map = [0, 3, 4].includes(m) ? grain : null;
  floor.material.needsUpdate = true;
  floor.material.roughness = 0.62;
  if (m === 6) arcade();
  else {
    for (let i = -10; i <= 10; i++) {
      box(world, 0xb76f3c, 0, -0.006, i * 2, 42, 0.009, 0.024);
      for (let j = -2; j <= 2; j++)
        box(
          world,
          0xb76f3c,
          j * 10 + (i % 2) * 5,
          -0.005,
          i * 2 + 1,
          0.029,
          0.008,
          2,
        );
    }
    for (let i = 0; i < 4; i++) {
      let g = group(world);
      g.rotation.y = (i * Math.PI) / 2;
      box(g, wall, 0, 7, -17, 36, 18, 1);
      box(g, cream, 0, 0.41, -15.42, 33, 0.82, 0.26);
      for (let j = -3; j <= 3; j++) {
        let a = group(g, j * 4.8, 0, -16.1);
        if (i == 2 && !j) continue;
        box(a, wall, 0, 3, 0, 4.74, 6, 2);
        box(a, cream, 0, 6, 0, 4.8, 0.36, 2.6);
        box(a, 0x277477, 0, 3, 1, 4.5, 5.65, 0.11);
        box(a, wall, 0, 3, 1.09, 4.32, 5.48, 0.12);
        box(a, gold, 0, 5, 1.31, 1.54, 0.21, 0.32);
        if (m == 2 || m == 5 || m == 1) {
          for (let k = 0; k < 3; k++) {
            box(a, cream, 0, k * 1.7 + 1, 1.45, 4.7, 0.13, 0.96);
            for (let t = -1; t <= 1; t++)
              cyl(
                a,
                [red, gold, 0x559aff][(k + t + 1) % 3],
                t * 1.3,
                k * 1.7 + 1.65,
                1.45,
                0.44,
                1.2,
              );
          }
        }
        if (j % 2) {
          cyl(a, red, 0, 7.23, 0, 0.91, 2.1);
          cyl(a, cream, 0, 8.28, 0, 1, 0.23);
        }
      }
      box(g, 0xfff7ca, 0, 10, -16.3, 10, 7, 0.26);
      for (let x of [-5, 0, 5]) box(g, cream, x, 10, -16, 0.32, 7, 0.46);
      box(g, cream, 0, 10, -16, 10, 0.31, 0.49);
    }
  }
  box(world, ink, 0, 1, -0 + 15.45, 5, 2, 0.3);
  ball(world, ink, 0, 2, 15.42, 2.5, 2, 0.28);
  mesh(world, 4, 0x55ffcc, 0, 0.04, 13, 2.24, 2.24, 0.26).rotation.x = 1.571;
}
function furniture(b, m) {
  let g = group(world, b.x, 0, b.z),
    w = b.w,
    d = b.d;
  if (m === 6 && b.k === "solid") {
    box(g, 0x322554, 0, 0.8, 0, w, 1.6, d);
    box(g, 0x22faff, 0, 1.6, 0, w, 0.1, d);
    cyl(g, ink, 0, 2, 0, 0.13, 0.84);
    ball(g, 0xff2bac, 0, 2.67, 0, 0.51, 0.51, 0.51);
  } else if (b.k == "table") {
    for (let i of [-1, 1])
      for (let j of [-1, 1]) cyl(g, wood, i * 2.21, 1.5, j * 1.19, 0.21, 3);
    box(g, m == 1 ? 0xb392ff : wood, 0, 3, 0, w, 0.5, d);
    box(
      g,
      [cream, 0xef94d2, red, 0x418ebc, gold, 0xffb010, 0xff2bac][m],
      0,
      3.4,
      0,
      w,
      0.35,
      d,
    );
    if (m == 1) ball(g, cream, 1.5, 3.8, 0, 0.9, 0.37, 1.22);
    else cyl(g, red, 0, 4.35, 0, 0.64, 1.6);
  } else if (b.k == "box") {
    for (let i of [-1, 1]) box(g, 0xc67c42, i * 1.45, 1.12, 0, 0.12, 2.24, 3);
    box(g, 0xedab61, 0, 2.27, 0, 3, 0.15, 3);
    box(g, cream, 0, 2.36, 0, 0.49, 0.05, 3);
  } else if (b.k == "can") {
    let v = group(g);
    cyl(v, red, 0, 1.1, 0, 0.72, 2.2);
    for (let y of [0.1, 2.12, 1])
      cyl(v, cream, 0, y, 0, 0.74, y == 1 ? 0.54 : 0.15);
    g.can = v;
  } else {
    box(g, wood, 0, 1, 0, w, 2, d);
    box(g, cream, 0, 2, 0, w + 0.07, 0.16, d + 0.06);
    for (let i = -1; i <= 1; i++)
      ball(
        g,
        [red, 0x75c334, gold][i + 1],
        i * 0.91,
        2.58,
        0,
        0.53,
        0.58,
        0.53,
      );
  }
  return g;
}
export function build(s, style) {
  if (paws) cam.remove(paws);
  if (world) {
    world.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && o.geometry !== shadowGeo && !geo.includes(o.geometry))
        o.geometry.dispose();
    });
    scene.remove(world);
  }
  world = group(scene);
  cameraMotion = 0;
  renderer.shadowMap.needsUpdate = true;
  menu = !s;
  const stage = world;
  const shell = group(stage);
  world = shell;
  room(s?.m || 0);
  scene.background.set(s?.m === 6 ? 0x150a34 : 0xffe3ad);
  scene.fog.color.set(s?.m === 6 ? 0x291043 : 0xffdfad);
  theme(s?.m || 0);
  if (s) shell.scale.set(MAP_SCALE, 1, MAP_SCALE);
  world = stage;
  staticBatch();
  let range = s ? 19 * MAP_SCALE : 8;
  Object.assign(sun.shadow.camera, {
    left: -range,
    right: range,
    top: range,
    bottom: -range,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.025;
  if (menu) {
    hero = mouse(world, style, true);
    let hat = royal(hero.head);
    hat.position.set(0, 0.79, 0.06);
    hat.rotation.z = -0.17;
    hat.scale.setScalar(0.82);
    hat.visible = !style[1];
    glints = Array.from({ length: 24 }, (_, i) => {
      let g = group(world);
      box(g, 0xfff18a, 0, 0, 0, 0.15, 0.03, 0.03);
      box(g, cream, 0, 0, 0, 0.03, 0.19, 0.03);
      return g;
    });
    shadow(world, 1.35, 0, 2.9, 1.91);
    kitty = cat(world);
    kitty.position.set(6.8, 0, -8);
    kitty.rotation.y = -0.48;
    kitty.scale.setScalar(1.02);
    for (let i = 0; i < 28; i++) {
      let x = Math.sin(i * 87) * 5 + 1,
        z = Math.cos(i * 29) * 3,
        r = 0.035 + (i % 4) * 0.024;
      box(world, gold, x, r, z, r * 2, r * 2, r * 2).rotation.y = i;
    }
    cheese(world, 2.86, 0.39, 1.34).rotation.y = -0.58;
    let mug = group(world, -2, 0, -4);
    cyl(mug, red, 0, 1.76, 0, 1.6, 3.52);
    cyl(mug, cream, 0, 3.5, 0, 1.63, 0.16);
    cyl(mug, wood, 0, 3.6, 0, 1.45, 0.06);
    mesh(mug, 4, red, 1.55, 1.8, 0, 0.92, 1, 1);
  } else {
    extras(s);
    actors = s.p.map((p) => mouse(world, p.style));
    houses = s.cats.map(() => cat(world));
    props = s.l.map((b) => furniture(b, s.m));
    for (let b of s.l)
      if (b.k !== "can") shadow(world, b.x, b.z, b.w * 1.63, b.d * 1.74);
    shades = s.p.map(() => shadow(world, 0, 0, 1.45, 1.15));
    catShades = s.cats.map(() => shadow(world, 0, 0, 6.8, 7.8));
    loot = [];
    decor = group(world);
    ball(decor, red, 0, 0.75, 0, 1.42, 0.8, 1.5);
    box(decor, ink, 0, 0.24, 1.3, 3, 0.44, 0.89);
    for (let i of [-1, 1])
      ball(decor, cream, i * 0.42, 1.24, 1, 0.28, 0.33, 0.22);
  }
}
function breathe(g, awake, t) {
  g.tail.rotation.y = Math.sin(t * (awake ? 7 : 1.4)) * (awake ? 0.32 : 0.09);
  g.nostrils.visible = !!awake;
  g.nostrils.scale.y = 0.77 + 0.23 * Math.sin(t * 11);
  g.eyes.forEach((o) => (o.visible = !!awake));
  g.head.position.y =
    (awake ? 2.16 : 1.43) + Math.sin(t * (awake ? 9 : 2)) * 0.073;
  g.head.rotation.z = awake ? 0 : -0.1;
}
let lowFrames = 0,
  previousDraw = 0,
  quality = 1;
let cameraMotion = 0,
  shades = [],
  catShades = [],
  frameTime = 0,
  focus = 78;
export function draw(s, id, yaw, pitch) {
  let t = performance.now() / 1000,
    ar = innerWidth / innerHeight;
  let resize = false;
  if (previousDraw && t - previousDraw > 0.044) lowFrames++;
  else lowFrames = Math.max(0, lowFrames - 1);
  previousDraw = t;
  if (lowFrames > 14 && quality > 0.65) {
    quality -= 0.18;
    resize = true;
    lowFrames = 0;
  }
  if (
    resize ||
    cam.aspect !== ar ||
    renderer.domElement.clientWidth !== innerWidth ||
    renderer.domElement.clientHeight !== innerHeight
  ) {
    renderer.setPixelRatio(
      Math.min(quality, Math.sqrt(1900000 / (innerWidth * innerHeight))),
    );
    renderer.setSize(innerWidth, innerHeight);
    cam.aspect = ar;
  }
  sun.intensity = s?.e == 0 ? 0.09 : 2.25;
  ambient.intensity = s?.e == 0 ? 0.32 : 1.86;
  if (!s) {
    cam.fov = 38;
    cam.position.set(0, 2.88, 8);
    cam.lookAt(0, 1.64, 0);
    hero.position.set(ar < 0.93 ? 0 : 0.82 * ar, ar < 0.93 ? 1.89 : 0, 0);
    hero.scale.setScalar(ar < 0.93 ? 0.49 : 0.96);
    kitty.position.x = 4.12 * ar;
    hero.rotation.y = -0.34 + 0.064 * Math.sin(t);
    hero.head.rotation.z = 0.07 * Math.sin(t * 1.7);
    hero.head.position.y = 2.14 + 0.044 * Math.sin(3 * t);
    glints.forEach((g, i) => {
      g.position.set(
        Math.sin(i * 4) * 4 + 2,
        (t * 0.48 + i * 1.68) % 5,
        -1 - Math.cos(i) * 2,
      );
      g.rotation.z = t + i;
      g.scale.setScalar(0.5 + 0.45 * Math.sin(t * 3 + i));
    });
    breathe(kitty, false, t);
  } else {
    let p = s.p[id];
    let dt = Math.max(0, Math.min(0.08, t - frameTime));
    frameTime = t;
    let motion =
      p.y || p.slide > 0 ? 0 : Math.min(1.4, Math.hypot(p.vx, p.vz) / 5);
    cameraMotion += (motion - cameraMotion) * (1 - Math.exp(-dt * 12));
    let bob = Math.sin(p.pace * 3.3) * cameraMotion;
    animateExtras(s, p, t, ar);
    let targetFov = p.boost
      ? 94
      : p.slide > 0
        ? 90
        : s.slow > 0
          ? 71
          : 78 + cameraMotion * 2.5;
    focus += (targetFov - focus) * (1 - Math.exp(-dt * 11));
    cam.fov = focus;
    cam.position.set(
      p.x,
      p.y +
        Math.sin(p.pace * 6.6) * 0.021 * cameraMotion +
        (p.cat ? 2.62 : p.slide > 0 ? 0.42 : p.pow == 7 ? 1.64 : 0.94),
      p.z,
    );
    cam.rotation.set(pitch, -yaw, bob * 0.008, "YXZ");
    paws.position.y += bob * 0.016;
    paws.rotation.z = -bob * 0.032;
    floor.material.color.set(
      s.e == 7
        ? 0xff3411
        : [
            0xda9054, 0xaa78ba, 0x87b3c6, 0xf4c19b, 0x9f4358, 0x948987,
            0x231840,
          ][s.m],
    );
    decor.visible = s.e == 6;
    decor.position.set(s.vac.x, 0, s.vac.z);
    actors.forEach((o, i) => {
      let a = s.p[i];
      o.visible = i != id && !a.cat && a.pow != 0 && !(p.cat && a.hide);
      let run = a.moving;
      shades[i].visible = o.visible;
      shades[i].position.set(a.x, 0.017, a.z);
      o.feet.forEach((foot, j) => {
        let stride = run ? Math.sin(a.pace * 5.2) * (j ? 1 : -1) : 0;
        foot.position.set(0, Math.max(0, stride) * 0.21, stride * 0.34);
      });
      o.head.rotation.z = a.hide ? 0.14 : run ? 0.05 * Math.sin(a.pace * 4) : 0;
      o.position.set(
        a.x,
        a.y + (run ? 0.055 * Math.abs(Math.sin(12 * t)) : 0),
        a.z,
      );
      o.rotation.set(
        a.slide > 0 ? -0.88 : 0,
        Math.PI - a.a,
        (run ? 0.12 : 0.03) * Math.sin(t * 10 + i),
      );
      o.food.visible = !!a.bag.length;
      o.scale.setScalar(a.pow == 7 ? 0.71 : 0.39);
    });
    houses.forEach((o, i) => {
      let c = s.cats[i];
      o.visible = i ? s.e == 5 : !p.cat;
      catShades[i].visible = o.visible;
      catShades[i].position.set(c.x, 0.018, c.z);
      let gasp = Math.sin((Math.PI * s.startle) / 0.72);
      o.position.set(
        c.x,
        s.h ? gasp * 0.64 + 0.081 * Math.abs(Math.sin(10 * t)) : 0,
        c.z,
      );
      o.scale.set(1 - gasp * 0.084, 1 + gasp * 0.17, 1 - gasp * 0.084);
      o.rotation.z = c.stun ? .24 * Math.sin(t * 22) : s.h ? 0.034 * Math.sin(t * 9) : 0;
      o.rotation.x = c.stun ? -.18 : 0;
      o.rotation.y = s.h ? c.a || 0 : 0;
      breathe(o, s.h, t);
    });
    props.forEach((o, i) => {
      let b = s.l[i];
      if (o.can) {
        o.position.set(b.x, 0, b.z);
        o.rotation.y = -b.dir * b.spin || 0;
        o.can.rotation.z = -(b.f || 0) * b.dir || 0;
        o.can.position.y = 0.71 * Math.sin(b.f || 0);
      }
    });
    let list = s.items.concat(s.dec);
    loot.forEach((o, i) => (o.visible = i < list.length));
    list.forEach((b, i) => {
      let o = loot[i];
      if (!o || o.k !== b.k) {
        if (o) {
          world.remove(o);
          if (o.k === undefined)
            o.traverse((q) => {
              if (q.geometry && !geo.includes(q.geometry)) q.geometry.dispose();
            });
        }
        o = loot[i] = b.life ? mouse(world) : cheese(world, 0, 0, 0, b.k);
        o.k = b.k;
      }
      o.position.set(
        b.x,
        b.life
          ? 0
          : b.y + (b.k == 3 ? 0.72 : 0.46) + 0.095 * Math.sin(t * 3 + i),
        b.z,
      );
      o.rotation.y = t * 1.45 + i;
      if (!b.life) o.scale.setScalar(b.k == 3 ? 1.48 : 0.79);
    });
  }
  cam.updateProjectionMatrix();
  renderer.shadowMap.autoUpdate = false;
  if (
    quality > 0.9 ||
    !renderer.shadowMap.last ||
    t - renderer.shadowMap.last > 0.085
  ) {
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.last = t;
  }
  renderer.render(scene, cam);
}
function theme(m) {
  if (!m || m === 6) return;
  for (let i = 0; i < 4; i++) {
    let a = group(world);
    a.rotation.y = (i * Math.PI) / 2;
    if (m == 1) {
      for (let j of [-1, 1]) {
        let pillow = ball(a, 0xffbed3, j * 8, 3.5, -14.3, 2.1, 1.7, 0.66);
        for (let k of [-1, 1])
          ball(a, 0xb56a93, j * 8 + k * 0.72, 3.68, -13.68, 0.12, 0.17, 0.09);
        rope(
          a,
          ink,
          0.043,
          [j * 8 - 0.38, 3.2, -13.64],
          [j * 8, 3, -13.63],
          [j * 8 + 0.38, 3.2, -13.64],
        );
      }
    } else if (m == 2) {
      box(a, red, 0, 6.6, -14.7, 29, 1, 0.3);
      for (let j = -6; j <= 6; j++) {
        box(a, cream, j * 2.12, 6.55, -14.5, 1.3, 0.6, 0.1);
        box(a, red, j * 2.12, 6.55, -14.43, 0.8, 0.2, 0.04);
      }
    } else if (m == 3) {
      box(a, wood, 0, 5, -14.88, 11, 5, 0.32);
      box(a, 0x135744, 0, 5, -14.69, 10.6, 4.6, 0.18);
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++)
          box(
            a,
            cream,
            j * 3.3,
            5 + k * 0.86,
            -14.56,
            1.7 + 0.5 * Math.sin(k + j),
            0.12,
            0.06,
          );
      for (let j of [-1, 1])
        for (let k = -1; k <= 1; k++)
          box(a, 0x499dba, j * 10 + k * 2.3, 2.74, -14.96, 2.14, 5.44, 0.46);
    } else if (m == 4) {
      for (let j of [-12, -5, 5, 12]) {
        cyl(a, cream, j, 6, -14.9, 0.78, 12);
        for (let y of [0.5, 1.55, 10.5]) cyl(a, gold, j, y, -14.9, 1.05, 0.42);
      }
      for (let j of [-9, 9]) {
        box(a, gold, j, 4, -14.9, 3.82, 4.8, 0.26);
        box(a, 0x852441, j, 4, -14.7, 3.42, 4.4, 0.16);
        cheese(a, j, 4, -14.3).scale.setScalar(2);
      }
    } else {
      for (let j = -2; j <= 2; j++) {
        let v = group(a, j * 5.1, 0, -15.3);
        if (!j && i == 2) continue;
        cyl(v, 0x738590, 0, 4, 0, 1.38, 8);
        for (let y of [1, 5, 8]) cyl(v, 0x3d4c65, 0, y, 0, 1.48, 0.33);
        cyl(v, gold, 0, 3, 0, 1.4, 1.95);
        mesh(v, 4, red, 0, 5, 1.49, 0.8, 0.8, 0.8);
        box(v, red, 0, 5, 1.49, 1.64, 0.14, 0.13);
      }
    }
  }
}
let crown,
  vault,
  keyArt = [],
  portals = [],
  paws,
  held,
  glints,
  halo;
function royal(parent) {
  let g = group(parent);
  cyl(g, gold, 0, 0.13, 0, 0.53, 0.24);
  cyl(g, 0xffda39, 0, 0.02, 0, 0.59, 0.083);
  for (let i = 0; i < 8; i++) {
    let arm = group(g);
    arm.rotation.y = (i * Math.PI) / 4;
    mesh(arm, 3, 0xffcd1c, 0, 0.38, 0.436, 0.235, i % 2 ? 0.44 : 0.75, 0.17);
    ball(arm, 0xffd742, 0, i % 2 ? 0.6 : 0.77, 0.44, 0.066, 0.066, 0.066);
    ball(arm, i % 2 ? 0x22fff2 : 0xf2195c, 0, 0.15, 0.535, 0.087, 0.09, 0.05);
  }
  return g;
}
function staticBatch() {
  world.updateMatrixWorld();
  let groups = new Map();
  world.traverse((o) => {
    if (!o.isMesh || o === floor || !geo.includes(o.geometry)) return;
    let id = o.geometry.uuid + o.material.uuid;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(o);
  });
  for (let list of groups.values()) {
    if (list.length < 4) continue;
    let o = list[0],
      batch = new T.InstancedMesh(o.geometry, o.material, list.length);
    batch.receiveShadow = batch.castShadow = true;
    list.forEach((m, i) => {
      batch.setMatrixAt(i, m.matrixWorld);
      m.removeFromParent();
    });
    world.add(batch);
  }
}
function extras(s) {
  portals = [];
  keyArt = [];
  for (let b of s.pads) {
    let g = group(world, b.x, 0, b.z);
    cyl(g, ink, 0, 0.08, 0, 1, 0.16);
    cyl(g, 0xff4373, 0, 0.175, 0, 0.93, 0.06);
    for (let i of [-1, 1])
      box(g, cream, i * 0.27, 0.225, 0, 0.7, 0.046, 0.22).rotation.y =
        -i * 0.65;
  }
  s.gates.forEach((b, i) => {
    let g = group(world, b.x, 0.06, b.z),
      col = i < 2 ? 0x834bff : 0x148cff;
    cyl(g, ink, 0, 0, 0, 1.18, 0.14);
    cyl(g, col, 0, 0.06, 0, 0.94, 0.06);
    let a = group(g);
    portals.push(a);
    for (let j = 0; j < 3; j++) {
      let r = 0.86 - j * 0.23;
      mesh(
        a,
        4,
        j ? cream : col,
        0,
        0.14 + j * 0.16,
        0,
        r,
        r,
        0.19,
      ).rotation.x = 1.571;
    }
  });
  if (s.mode == 3) {
    vault = group(world, 0, 0, -14.62 * MAP_SCALE);
    box(vault, 0x293355, 0, 2, 0, 5, 4, 0.67);
    box(vault, 0x566786, 0, 2, 0.34, 4.55, 3.6, 0.3);
    let door = group(vault, -2.24, 0, 0.55);
    vault.door = door;
    box(door, 0x1c2338, 2.24, 2, 0, 4.4, 3.5, 0.15);
    mesh(door, 4, gold, 2.24, 2, 0.15, 1.13, 1.13, 0.79);
    for (let i = 0; i < 3; i++)
      box(door, gold, 2.24, 2, 0.16, 2.24, 0.14, 0.2).rotation.z =
        (i * Math.PI) / 3;
    ball(door, 0xff4749, 2.24, 2, 0.29, 0.38, 0.38, 0.17);
    for (let i = 0; i < 3; i++) {
      let g = group(world);
      mesh(g, 4, gold, 0, 0.43, 0, 0.29, 0.29, 0.43);
      box(g, gold, 0, -0.16, 0, 0.15, 0.79, 0.14);
      for (let y of [-0.28, -0.49]) box(g, gold, 0.134, y, 0, 0.27, 0.11, 0.14);
      mesh(g, 4, 0xfff3a4, 0, 0, 0, 0.93, 0.93, 0.13);
      keyArt.push(g);
    }
    crown = royal(world);
  }
  paws = group(cam);
  held = cheese(paws, 0, 0, 0);
  held.scale.setScalar(0.24);
  held.rotation.set(0.18, -0.24, -0.1);
  for (let i of [-1, 1]) {
    ball(paws, 0x7d7a91, i * 0.19, -0.11, 0.09, 0.07, 0.084, 0.2).rotation.x =
      0.55;
    ball(paws, pink, i * 0.158, -0.02, 0.04, 0.061, 0.06, 0.081);
  }
  halo = mesh(world, 4, 0x37ffdf, 0, 0, 0, 1.32, 1.32, 0.25);
  halo.rotation.x = 1.57;
}
function animateExtras(s, p, t, ar) {
  portals.forEach((g, i) => (g.position.y = 0.09 + 0.09 * Math.sin(5 * t + i)));
  paws.visible = !p.cat && !!p.bag.length;
  paws.position.set(
    0.26 * Math.min(ar, 1),
    -0.435 + 0.012 * Math.sin(t * 6),
    -0.72,
  );
  paws.scale.setScalar(Math.min(1, ar * 1.3));
  halo.visible = !!p.boost;
  halo.position.set(p.x, 0.16, p.z);
  if (s.mode !== 3) return;
  vault.door.position.y +=
    ((s.keys.length ? 0 : 3.52) - vault.door.position.y) * 0.16;
  keyArt.forEach((o, i) => {
    let b = s.keys[i];
    o.visible = !!b;
    if (!b) return;
    o.position.set(b.x, 1.25 + 0.16 * Math.sin(t * 3 + i), b.z);
    o.rotation.y = t * 1.68 + i;
  });
  crown.visible = !s.keys.length && s.owner !== p.i;
  let a = s.p[s.owner] || s.crown;
  crown.position.set(
    a.x,
    (a.y || 0) + (s.owner < 0 ? 0.88 : 1.54) + 0.09 * Math.sin(4 * t),
    a.z,
  );
  crown.rotation.y = t;
}
function arcade() {
  let blue = 0x22faff,
    rose = 0xff2bac;
  for (let c of [blue, rose, 0xb557ff])
    mats[c] ??= new T.MeshBasicMaterial({ color: c });
  for (let i = 0; i < 4; i++) {
    let wall = group(world);
    wall.rotation.y = (i * Math.PI) / 2;
    box(wall, 0x291758, 0, 7, -17, 36, 18, 1);
    for (let y of [0.25, 8.8, 9.2, 13])
      box(wall, y === 9.2 ? rose : blue, 0, y, -16, 34, 0.11, 0.1);
    for (let j = -3; j <= 3; j++) {
      if (!j && (i === 0 || i === 2)) continue;
      let a = group(wall, j * 4.31, 0, -15.84),
        c = [blue, rose, 0xb557ff][(j + 3 + i) % 3];
      box(a, 0x252048, 0, 3.4, 0, 4, 6.8, 1.3);
      for (let k of [-1, 1]) box(a, c, k * 1.94, 3.5, 0.69, 0.105, 6.96, 0.1);
      box(a, c, 0, 6.48, 0.85, 4, 0.62, 0.59);
      box(a, 0x070322, 0, 4.53, 0.68, 3.54, 2.76, 0.06);
      box(a, 0x6836b5, 0, 2.72, 0.87, 4, 0.41, 0.87);
      cyl(a, ink, -0.97, 3.2, 1.08, 0.07, 0.55);
      ball(a, red, -0.97, 3.5, 1.08, 0.21, 0.21, 0.21);
      for (let x of [0.38, 1.04]) cyl(a, c, x, 2.98, 1.09, 0.19, 0.17);
      let pat =
        j % 2
          ? ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"]
          : ["0011100", "0111110", "1101011", "1111111", "1010101", "1000001"];
      pat.forEach((row, y) =>
        [...row].forEach((bit, x) => {
          if (+bit)
            box(a, c, (x - 3) * 0.32, 5.33 - y * 0.32, 0.74, 0.31, 0.31, 0.05);
        }),
      );
    }
  }
  for (let j = -7; j <= 7; j++) {
    box(world, 0xb557ff, 2 * j, 0, 0, 0.023, 0.01, 30);
    box(world, 0xb557ff, 0, 0, 2 * j, 30, 0.01, 0.023);
  }
}
