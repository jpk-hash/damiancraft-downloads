const PUBLIC = new URL('../public/', import.meta.url).href
import * as T from 'three'

// The signed area of each ring is positive in XZ. Subdivide every headland
// at approximately 12 m intervals so the same survey drives map and scenery.
const mainland = [
  [186, 0],
  [201, 155],
  [255, 257],
  [408, 337],
  [433, 454],
  [534, 547],
  [592, 682],
  [552, 834],
  [445, 912],
  [461, 1019],
  [366, 1128],
  [263, 1170],
  [220, 1356],
  [108, 1446],
  [-65, 1401],
  [-253, 1465],
  [-356, 1507],
  [-562, 1491],
  [-704, 1417],
  [-825, 1458],
  [-960, 1435],
  [-1118, 1344],
  [-1224, 1388],
  [-1383, 1354],
  [-1504, 1230],
  [-1609, 1121],
  [-1718, 1101],
  [-1821, 983],
  [-1783, 851],
  [-1640, 632],
  [-1656, 526],
  [-1778, 557],
  [-1838, 411],
  [-1745, 206],
  [-1761, 118],
  [-1858, 32],
  [-1838, -123],
  [-1779, -289],
  [-1825, -455],
  [-1805, -587],
  [-1837, -762],
  [-1761, -851],
  [-1781, -1003],
  [-1671, -1238],
  [-1534, -1287],
  [-1432, -1401],
  [-1251, -1418],
  [-1059, -1341],
  [-928, -1421],
  [-745, -1502],
  [-608, -1456],
  [-508, -1413],
  [-377, -1426],
  [-248, -1488],
  [-82, -1458],
  [88, -1342],
  [233, -1368],
  [376, -1313],
  [478, -1158],
  [448, -1006],
  [535, -852],
  [495, -664],
  [548, -539],
  [524, -447],
  [426, -338],
  [261, -267],
  [208, -163],
]
const barrier = [
  [1089, 0],
  [1185, 168],
  [1146, 331],
  [1213, 530],
  [1160, 721],
  [1185, 818],
  [1134, 1038],
  [1095, 1143],
  [975, 1202],
  [864, 1161],
  [815, 1010],
  [694, 888],
  [703, 662],
  [658, 556],
  [682, 367],
  [768, 250],
  [765, 140],
  [674, 23],
  [634, -121],
  [684, -262],
  [672, -421],
  [727, -575],
  [659, -787],
  [678, -943],
  [827, -1063],
  [856, -1241],
  [959, -1302],
  [1080, -1235],
  [1124, -1069],
  [1204, -979],
  [1199, -767],
  [1113, -629],
  [1208, -529],
  [1189, -281],
]
function survey(points) {
  const curve = new T.CatmullRomCurve3(
    points.map(([x, z]) => new T.Vector3(x, 0, z)),
    true,
  )
  curve.arcLengthDivisions = points.length * 20
  return curve
    .getSpacedPoints(Math.round(curve.getLength() / 12))
    .slice(0, -1)
    .map(({ x, z }) => ({ x, z }))
}
export const outlines = [mainland, barrier].map(survey)
export const bridges = [-384, 384].map((z) => ({ x1: 128, x2: 896, z }))

const rows = new Map()
for (const ring of outlines)
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length],
      dx = b.x - a.x,
      dz = b.z - a.z
    const segment = { a, b, dx, dz, len2: dx * dx + dz * dz }
    for (let j = Math.floor(Math.min(a.z, b.z) / 32); j <= Math.floor(Math.max(a.z, b.z) / 32); j++) {
      if (!rows.has(j)) rows.set(j, [])
      rows.get(j).push(segment)
    }
  })

export function land(x, z, margin = 0) {
  const line = rows.get(Math.floor(z / 32))
  let inside = false
  if (line)
    for (const { a, b, dx, dz } of line) {
      if (a.z > z !== b.z > z && x < a.x + ((z - a.z) * dx) / dz) inside = !inside
    }
  if (!margin || margin > 0 !== inside) return inside
  const r = Math.abs(margin)
  for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) {
    const strip = rows.get(j)
    if (strip)
      for (const { a, dx, dz, len2 } of strip) {
        const u = x - a.x,
          v = z - a.z,
          t = Math.max(0, Math.min(1, (u * dx + v * dz) / len2))
        if ((u - t * dx) ** 2 + (v - t * dz) ** 2 < r * r) return !inside
      }
  }
  return inside
}

export function accessible(x, z, r = 0) {
  return (x >= 128 && x <= 896 && Math.abs(Math.abs(z) - 384) <= 8 - r) || land(x, z, r)
}

// Poly Haven CC0 textures, https://polyhaven.com/a/grass_ground and /a/coast_sand_01
async function surface(url) {
  const tex = await new T.TextureLoader().loadAsync(url)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 2
  return tex
}
function draw(scene, geometry, material) {
  const mesh = new T.Mesh(geometry, material)
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}
function beaches(scene, lawnTexture, sandTexture) {
  const grass = new T.MeshLambertMaterial({ map: lawnTexture, color: new T.Color(0.5, 1.22, 1.08) })
  const sand = new T.MeshLambertMaterial({
    map: sandTexture,
    vertexColors: true,
    side: T.DoubleSide,
  })
  for (const ring of outlines) {
    const vertices = [],
      uv = [],
      faces = [],
      colors = [],
      interior = []
    const n = ring.length
    ring.forEach(({ x, z }, i) => {
      const before = ring[(i + n - 1) % n],
        after = ring[(i + 1) % n]
      const normal = new T.Vector2(after.z - before.z, before.x - after.x).normalize()
      const width = 12 + 5 * Math.sin(i * 0.38) + 3 * Math.sin(i * 0.12)
      interior.push(new T.Vector2(x - width * normal.x, z - width * normal.y))
      // Dry beach, tide line and a narrow shelf beneath the water.
      const levels = [
        [-width, -0.07, 1.2],
        [0, -0.07, 1.48],
        [2, -0.74, 1.22],
        [3.9, -1.36, 0.6],
        [7, -2.4, 0.48],
      ]
      levels.forEach(([offset, y, brightness], k) => {
        const u = x + normal.x * offset,
          v = z + normal.y * offset
        vertices.push(u, y, v)
        uv.push(u / 7, v / 7)
        colors.push(brightness, brightness * 0.98, brightness * 0.92)
        const a = i * 5 + k,
          b = ((i + 1) % n) * 5 + k
        if (k > 0) faces.push(a - 1, b - 1, b, a - 1, b, a)
      })
    })
    const beach = new T.BufferGeometry()
    beach.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    beach.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    beach.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    beach.setIndex(faces)
    beach.computeVertexNormals()
    draw(scene, beach, sand)
    const lawn = new T.BufferGeometry()
    lawn.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        interior.flatMap((p) => [p.x, -0.07, p.y]),
        3,
      ),
    )
    lawn.setAttribute(
      'uv',
      new T.Float32BufferAttribute(
        interior.flatMap((p) => [p.x / 9, p.y / 9]),
        2,
      ),
    )
    lawn.setIndex(T.ShapeUtils.triangulateShape(interior, []).flat().reverse())
    lawn.computeVertexNormals()
    draw(scene, lawn, grass)
  }
}

// Rasterize unsigned distance to shore once. The sea shader uses it to model
// the depth gradient and moving breakers without an additional camera pass.
function depthMap() {
  const n = 1664,
    data = new Uint8Array(n * n)
  for (const ring of outlines)
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]
      const x = p.x / 2 + 976,
        y = p.z / 2 + 832,
        u = (q.x - p.x) / 2,
        v = (q.z - p.z) / 2,
        len = u * u + v * v
      for (let j = Math.floor(y) - 31; j < y + 31; j++)
        for (let k = Math.floor(x) - 31; k < x + 31; k++) {
          const a = k + 0.5 - x,
            b = j + 0.5 - y,
            t = Math.min(1, Math.max(0, (a * u + b * v) / len))
          const d = (a - u * t) ** 2 + (b - v * t) ** 2
          if (d < 576) data[j * n + k] = Math.max(data[j * n + k], 255 - 10.625 * Math.sqrt(d))
        }
    })
  const tex = new T.DataTexture(data, n, n, T.RedFormat)
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
function waveMap() {
  const n = 128,
    data = new Uint8Array(4 * n * n)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4,
        u = (x * Math.PI * 2) / n,
        v = (y * Math.PI * 2) / n
      data[i] =
        128 + 42 * Math.sin(4 * u + 9 * v) + 39 * Math.cos(2 * u - 4 * v) + 44 * Math.sin(6 * u + 2 * v)
      data[i + 1] = 128 + 56 * Math.sin(3 * u + 8 * v) + 32 * Math.cos(u + 11 * v) + 39 * Math.cos(u - 6 * v)
      data[i + 2] =
        128 + 34 * Math.sin(5 * u - 4 * v) + 43 * Math.cos(u - 5 * v) + 48 * Math.cos(3 * u + 6 * v)
      data[i + 3] = 255
    }
  const tex = new T.DataTexture(data, n, n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.needsUpdate = true
  return tex
}
function ocean(scene) {
  const time = { value: 0 }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthFunc: T.LessDepth,
    polygonOffset: true,
    polygonOffsetUnits: 6,
    polygonOffsetFactor: 0,
    uniforms: {
      time,
      waves: { value: waveMap() },
      shoals: { value: depthMap() },
      sourceDir: { value: new T.Vector3(0.42, 0.37, -0.83) },
      sky: { value: scene.background },
      strength: { value: scene.backgroundIntensity },
      skyAngle: { value: scene.backgroundRotation.y },
      fogTint: { value: scene.fog?.color || new T.Color(0xffceb1) },
      density: { value: scene.fog?.density || 0.0005 },
    },
    vertexShader: `
      varying vec3 point;
      void main(){
        point=(modelMatrix*vec4(position,1.0)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.0);
      }`,
    fragmentShader: `
      varying vec3 point;
      uniform float time,skyAngle,strength,density; uniform vec3 sourceDir;
      uniform vec3 fogTint;
      uniform sampler2D waves,shoals,sky;
      void main(){
        vec2 p=point.xz;
        vec3 eye=cameraPosition-point;
        float dist=length(eye);
        vec3 V=eye/dist;
        vec2 warp=texture2D(waves,p*.0032+time*.0015).rg-.5;
        vec3 a=texture2D(waves,p*.041+warp*.13+time*vec2(.005,.017)).rgb-.5;
        vec3 b=texture2D(waves,mat2(.87,.49,-.49,.87)*p*.128+warp*.23+time*vec2(-.022,.031)).rgb-.5;
        vec3 c=texture2D(waves,p*.47+warp*.31-time*vec2(.038,.094)).rgb-.5;
        vec2 slope=(a.xy+b.yz*.76+c.xz*.65)*mix(.29,.1,smoothstep(16.,187.,dist));
        vec3 N=normalize(vec3(slope.x,1.,slope.y));
        vec3 r=reflect(-V,N);
        vec2 uv=vec2(.5+(atan(r.z,r.x)+skyAngle)*.15915494,.5+asin(abs(r.y))*.31830989);
        vec3 reflection=texture2D(sky,vec2(fract(uv.x),uv.y)).rgb*strength;
        float depth=1.-texture2D(shoals,(p+vec2(1952.,1664.))/3328.).r;
        float shallow=1.-smoothstep(.04,.94,depth+.085*a.z);
        vec3 water=mix(vec3(.007,.096,.158),vec3(.036,.39,.334),shallow);
        water*=clamp(strength*4.5,.09,1.);
        float fresnel=.09+.81*pow(clamp(1.-dot(N,V),0.,1.),3.);
        vec3 color=mix(water*(1.+.34*a.y+.19*b.z+.31*warp.x),min(vec3(4.),reflection),fresnel);
        float sparkle=max(dot(r,normalize(sourceDir)),0.);
        color+=vec3(3.5,2.05,.93)*pow(sparkle,198.)*strength*4.;
        float surf=depth*48.+a.z*1.6+b.x;
        float breaker=.5+.5*sin(surf*2.45+time*1.71+2.*c.r);
        float foam=1.-smoothstep(4.7,7.2,surf+c.g*1.8+sin(time));
        foam+=pow(breaker,4.)*(1.-smoothstep(4.,16.,surf))*.57;
        color=mix(color,vec3(1.08,1.16,1.19),clamp(foam*(.7+c.g),0.,1.));
        float haze=density*dist*mix(1.,.48,smoothstep(100.,1100.,cameraPosition.y));
        float edge = smoothstep(2850.,5550.,dist)*(1.-smoothstep(.08,.30,V.y));
        gl_FragColor=vec4(mix(color,fogTint,1.-exp(-haze*haze)),1.-edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const water = draw(scene, new T.PlaneGeometry(16000, 16000), mat)
  water.position.y = -1.6
  water.rotation.x = -Math.PI / 2
  water.renderOrder = 10
  return (dt, skyState) => {
    if (skyState) mat.uniforms.sourceDir.value.copy(skyState.sunDir)
    time.value += dt
    mat.uniforms.strength.value = scene.backgroundIntensity
    mat.uniforms.skyAngle.value = scene.backgroundRotation.y
    mat.uniforms.density.value = scene.fog?.density ?? 0.0005
  }
}

function suspension(scene, z, asphalt) {
  const north = z < 0
  const start = north ? 440 : 388,
    end = 708,
    width = end - start,
    cx = (start + end) * 0.5
  const half = width * 0.245,
    tower = north ? 47 : 56,
    rail = 8.25
  const steel = north ? 0xc6d4da : 0xb84731
  const trim = north ? 0x3c5f79 : 0x74322e
  const concrete = 0x999d9b,
    slate = 0x354858,
    amber = 0xffcb6d
  const pieces = [],
    lighting = [],
    obj = new T.Object3D(),
    up = new T.Vector3(0, 1, 0)
  function box(x, y, d, l, h, w, color, glow = false) {
    obj.position.set(cx + x, y, z + d)
    obj.scale.set(l, h, w)
    obj.rotation.set(0, 0, 0)
    obj.updateMatrix()
    ;(glow ? lighting : pieces).push([obj.matrix.clone(), color])
  }
  function cable(x0, y0, d0, x1, y1, d1, r, color) {
    const dir = new T.Vector3(x1 - x0, y1 - y0, d1 - d0)
    obj.position.set(cx + (x0 + x1) / 2, (y0 + y1) / 2, z + (d0 + d1) / 2)
    obj.scale.set(r, dir.length() + 0.035, r)
    obj.quaternion.setFromUnitVectors(up, dir.normalize())
    obj.updateMatrix()
    pieces.push([obj.matrix.clone(), color])
  }
  const road = new T.PlaneGeometry(width, 16)
  const uv = road.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (start + uv.getX(i) * width) / 6, (uv.getY(i) * 16 - 8 - z) / 6)
  const surface = draw(
    scene,
    road,
    new T.MeshStandardMaterial({ map: asphalt, color: 0xb3b9bf, roughness: 0.54 }),
  )
  surface.position.set(cx, -0.025, z)
  surface.rotation.x = -Math.PI / 2
  box(0, -0.51, 0, width, 0.94, 16.6, slate)
  for (const s of [-1, 1]) {
    box(0, -0.023, s * 0.135, width - 36, 0.005, 0.09, 0xffbd4a)
    box(0, -0.023, s * 5.85, width - 36, 0.005, 0.12, 0xe4e1d7)
    for (let x = -width / 2 + 20; x < width / 2 - 16; x += 8)
      box(x, -0.023, s * 3.16, 4, 0.005, 0.095, 0xe4e1d7)
    const x = s * half
    // Pier footings, crossheads and braced portals.
    box(x, -1.6, 0, 8, 2.15, 24, concrete)
    for (const f of [-1, 1]) {
      const d = 9.05 * f
      box(x, 1, d, 6.1, 4.5, 3.8, concrete)
      box(x, tower / 2, d, 3.7, tower, 2.65, steel)
      for (const k of [-1, 1]) {
        box(x + 1.88 * k, tower / 2, d, 0.28, tower, 2.88, trim)
        box(x + 2.04 * k, tower / 2, d, 0.12, tower, 1.98, steel)
        box(x + 2.13 * k, tower * 0.53, d, 0.12, tower * 0.77, 0.21, amber, true)
      }
      for (const y of [4, 11, tower * 0.54, tower - 3, tower]) box(x, y, d, 4.58, 0.62, 3.25, steel)
      box(x, tower + 1, d, 3, 1.9, 2.1, trim)
      box(x, tower + 2.12, d, 0.56, 0.38, 0.56, 0xff3622, true)
    }
    for (const y of [10.8, tower * 0.55, tower - 3]) {
      box(x, y, 0, 2.64, 1.55, 16.7, steel)
      box(x, y - 0.85, 0, 2.86, 0.21, 16.7, trim)
      for (const f of [-1, 1]) {
        cable(x, y - 3.6, 8 * f, x, y, 4.7 * f, 0.77, steel)
        if (y < tower - 5) cable(x, y, 8 * f, x, y + (north ? 12 : 14), -8 * f, 0.59, steel)
      }
    }
    // End the barriers before the coastal boulevard crossings.
    const span = width - 42,
      d = s * rail
    box(0, 0.12, d, span, 0.32, 1.23, concrete)
    box(0, 0.52, d, span, 0.11, 0.14, slate)
    box(0, 1.08, d, span, 0.12, 0.15, slate)
    box(0, -0.55, d, span, 0.45, 0.35, steel)
    const anchor = span / 2
    const length = anchor - half
    function height(t) {
      const u = Math.abs(t)
      if (u < half) return 6 + (tower - 6) * (u / half) ** 2
      return 1.4 + (tower - 1.4) * ((anchor - u) / length) ** 1.36
    }
    for (let i = -30; i <= 30; i++) {
      const t =
        i < -16
          ? -half + (length * (i + 16)) / 14
          : i > 16
            ? half + (length * (i - 16)) / 14
            : (half * i) / 16
      box(t, 0.63, d, 0.14, 1.15, 0.15, slate)
      const y = height(t)
      if (Math.abs(i) !== 16) cable(t, 0.3, d, t, y, d, 0.097, trim)
      box(t, y, d, 0.53, 0.61, 0.58, steel)
      if (i % 2 === 0) box(t, y + 0.36, d, 0.33, 0.23, 0.32, amber, true)
      if (i < 30) {
        const t1 = t + (i < -16 || i >= 16 ? length / 14 : half / 16)
        cable(t, y, d, t1, height(t1), d, 0.418, steel)
      }
      if (i % 6 === 0 && Math.abs(i) < 30) {
        box(t, 3.53, d - s * 0.68, 0.13, 7.08, 0.13, slate)
        cable(t, 6.91, d - s * 0.68, t, 7.69, d - s * 2.12, 0.15, slate)
        box(t, 7.63, d - s * 2.4, 0.41, 0.12, 0.91, 0xffebbd, true)
      }
    }
  }
  for (const [items, material] of [
    [pieces, new T.MeshLambertMaterial()],
    [lighting, new T.MeshBasicMaterial({ toneMapped: false })],
  ]) {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), material, items.length)
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, new T.Color(color))
    })
    mesh.castShadow = mesh.receiveShadow = items === pieces
    scene.add(mesh)
  }
}
export async function buildIsland(scene) {
  const [lawn, sand, asphalt] = await Promise.all([
    surface(PUBLIC + 'island/grass_ground.jpg'),
    surface(PUBLIC + 'island/coast_sand_01.jpg'),
    surface(PUBLIC + 'asphalt.jpg'),
  ])
  beaches(scene, lawn, sand)
  for (const { z } of bridges) suspension(scene, z, asphalt)
  return ocean(scene)
}
