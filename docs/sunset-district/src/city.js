import { banks, shoppingStreets } from './places.js'
import * as T from 'three'
import { land } from './island.js'

// One draw per tile for the built environment, including the window patterns.
// 1 curtain wall, 2 stucco, 3 horizontal bands, 4 shopfront, 5 paving, 6 turf,
// 7 luminous trim, 8 contact shadow, 9 domestic window, 10 siding.
function facadeMaterial(weather, pbr) {
  const mat = pbr ? new T.MeshStandardMaterial({ roughness: 0.81 }) : new T.MeshLambertMaterial()
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.cityWeather = weather
    const varying = 'varying vec4 vPanel; varying vec3 vCity; uniform vec2 cityWeather;'
    shader.vertexShader =
      varying +
      '\nattribute float surface;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float width = abs(normal.x) > 0.5 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[0].xyz);
        float height = length(instanceMatrix[1].xyz);
        vCity = (instanceMatrix * vec4(position, 1.)).xyz;
        float salt = floor(dot(instanceMatrix[3].xz,vec2(.351,.726)));
        float kind = abs(normal.y) > .5 && surface < 5. ? 0. : surface;
        if (abs(normal.y) > .5 && surface >= 9.) kind = 0.;
        float bay = kind == 1. ? 1.8 : (kind == 4. ? 2.5 : 3.45);
        vPanel = vec4(uv * max(vec2(1.),floor(vec2(width / bay, height / 3.45)+.5)),kind,salt);
        if(kind == 8.) vPanel.xy = uv;
      `,
      )
    shader.fragmentShader =
      varying +
      `
      float cityHash(vec2 point) {
        vec3 p = fract(vec3(point.xyx) * vec3(.1031,.103,.0973));
        p += dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float kind = floor(vPanel.z+.5);
      vec2 cell = vPanel.xy;
      float glassMask=0.;
      float night=cityWeather.x;
      vec2 delta = max(fwidth(cell),vec2(.001));
      if ((kind > .5 && kind < 4.5) || kind == 9.) {
        vec2 edge = .5-abs(fract(cell)-.5);
        float rng = cityHash(floor(cell)+floor(vPanel.w+.5));
        vec2 trim = kind == 1. ? vec2(.019,.052) :
                    kind == 2. ? vec2(.124,.158) :
                    kind == 3. ? vec2(.025,.12) :
                    kind == 9. ? vec2(.19,.2) : vec2(.028,.045);
        vec2 pane = smoothstep(trim-delta*.5,trim+delta*.5,edge);
        float area = pane.x*pane.y;
        float distanceFade = smoothstep(.28,1.,max(delta.x,delta.y));
        glassMask=mix(area,.72,distanceFade);
        vec3 wall = diffuseColor.rgb;
        vec3 glazing = kind == 1. ? wall : vec3(.045,.097,.133);
        if(kind == 1.) wall *= .32;
        vec3 viewRay = normalize(vCity-cameraPosition);
        float sky = smoothstep(-.33,.6,viewRay.y+.055*(rng-.5));
        float blind = step(fract(cell.y),.17+.5*rng);
        glazing *= (.65+.58*rng+.2*blind)*(.6+.8*sky);
        // Each bay gets its own blind height, recessed sill and colour temperature.
        float stripe = .5+.5*cos(6.283185*fract(cell.y)*21.);
        float shutter = (1.-distanceFade)*(1.-smoothstep(.006,.055,delta.y))*blind;
        float lintel = smoothstep(.64,.69,fract(cell.y))*(1.-smoothstep(.7,.72,fract(cell.y)));
        float occupied = smoothstep(.96-.31*night,1.0-.23*night,rng);
        vec3 light = mix(vec3(1.,.58,.23),vec3(.65,.85,1.),step(.77,cityHash(floor(cell)+7.)));
        vec3 warm = light*occupied*(.35+1.14*night)*(.74+.24*blind+.5*lintel)*(1.-shutter*.38*stripe);
        vec3 sheen = mix(vec3(.018,.025,.039),vec3(.11,.163,.24),sky);
        sheen *= 1.-.78*night;
        float mean = (1.-2.*trim.x)*(1.-2.*trim.y);
        diffuseColor.rgb = mix(mix(wall,glazing,area),mix(wall,glazing/(.75+.44*rng),mean),distanceFade);
        totalEmissiveRadiance += mix((warm+sheen)*area,mean*(sheen+vec3(.042,.019,.005)+night*vec3(.24,.145,.081)),distanceFade);
        diffuseColor.rgb *= .79+.21*smoothstep(1.,22.,vCity.y);
      } else if (kind == 5.) {
        vec2 uv = vCity.xz*.58;
        vec2 fw = fwidth(uv);
        vec2 seam = smoothstep(vec2(.003),.01+fw*.55,.5-abs(fract(uv)-.5));
        float fade = 1.-smoothstep(.08,.42,max(fw.x,fw.y));
        diffuseColor.rgb *= 1.-fade*(.16*(1.-seam.x*seam.y)+.08*cityHash(floor(uv)));
      } else if (kind == 6.) {
        diffuseColor.rgb *= .85+.15*cos(vCity.x*.84);
      } else if (kind == 7.) {
        totalEmissiveRadiance += diffuseColor.rgb*(.52+2.35*night);
      } else if (kind == 8.) {
        float d = max(abs(cell.x-.5),abs(cell.y-.5));
        diffuseColor.rgb *= mix(.51,.98,smoothstep(.42,.5,d));
      } else if (kind == 10.) {
        float panel = .5-abs(fract(vCity.y*2.)-.5);
        diffuseColor.rgb *= .74+.26*smoothstep(0.,.14,panel);
      }
    `,
      )
    if (pbr)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        `
      #include <metalnessmap_fragment>
      float wet = cityWeather.y * float(kind == 5.);
      roughnessFactor = mix(.82-.51*wet,.19+.058*cityHash(floor(cell)),glassMask);
      metalnessFactor = .49*glassMask;
    `,
      )
  }
  return mat
}

const plaster = [0xe4d8c5, 0xc7bdbc, 0xeee9df, 0xceb993, 0xd9c5ae, 0xafa9a4]
const glass = [0x57768a, 0x396881, 0x58687a, 0x688f96, 0x3c5870, 0x38505d]
const brick = [0xcc8b6e, 0xab745f, 0xe1a470, 0xad9283, 0x926954]
const leaf = [0x436632, 0x507947, 0x749343, 0x58774e, 0x738942, 0x456443]
const dark = 0x303b47,
  concrete = 0xc4bfb3,
  white = 0xece6db,
  asphalt = 0x53555a
const accent = [0xffad53, 0x65d5df, 0xff7c52, 0xffe6af]
const gold = 0xffd272
const unit = new T.BoxGeometry()
// Radial lobes and a warm tint on sun-facing leaves break up the silhouette.
const crown = new T.IcosahedronGeometry(0.5, 1)
const simpleCrown = new T.IcosahedronGeometry(0.5, 0)
simpleCrown.setAttribute(
  'color',
  new T.Float32BufferAttribute(new Float32Array(simpleCrown.attributes.position.count * 3).fill(0.82), 3),
)
{
  const p = crown.attributes.position
  const shades = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const r = 0.98 + 0.14 * Math.sin(34 * x + 9 * z) * Math.cos(19 * z - 16 * y)
    p.setXYZ(i, x * r, y * r, z * r)
    const k = 0.84 + y * 0.94 + 1.7 * (r - 1)
    shades.push(k * 1.05, k, 0.79 * k)
  }
  crown.computeVertexNormals()
  crown.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
}
const scratch = new T.Object3D(),
  color = new T.Color()

export function buildCity(scene) {
  let seed = 128705
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(random() * a.length)]
  const range = (a, b) => a + (b - a) * random()
  // Tiles control render distance. The smaller 128 m cells match the road
  // grid and keep collision queries independent of graphical quality.
  const tiles = new Map(),
    cells = new Map(),
    blocks = []
  const tileSize = 256
  let tile
  function focus(x, z) {
    const tx = Math.floor(x / tileSize) * tileSize,
      tz = Math.floor(z / tileSize) * tileSize
    const key = tx * 10000 + tz
    if (!tiles.has(key))
      tiles.set(key, {
        x: tx + tileSize / 2,
        z: tz + tileSize / 2,
        bands: [[], [], []],
        foliage: [[], [], []],
        meshes: [],
      })
    tile = tiles.get(key)
  }
  function obstacle(x, z, w, d, h, small = false) {
    const b = { x, z, w: w * 0.5, d: d * 0.5, h }
    if (!small) blocks.push(b)
    for (let i = Math.floor((x - b.w) / 128); i <= Math.floor((x + b.w) / 128); i++)
      for (let j = Math.floor((z - b.d) / 128); j <= Math.floor((z + b.d) / 128); j++) {
        const key = i * 256 + j
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(b)
      }
  }
  function solid(x, z, r = 0.32, y = 0) {
    for (let i = Math.floor((x - r) / 128); i <= Math.floor((x + r) / 128); i++)
      for (let j = Math.floor((z - r) / 128); j <= Math.floor((z + r) / 128); j++) {
        const list = cells.get(i * 256 + j)
        if (list)
          for (const b of list) {
            if (y < b.h && Math.abs(x - b.x) < b.w + r && Math.abs(z - b.z) < b.d + r) return true
          }
      }
    return false
  }
  function box(x, y, z, w, h, d, c, style = 0, band = 0, rot = 0, tilt = 0) {
    tile.bands[band].push(x, y, z, w, h, d, c, style, rot, tilt)
  }
  function pad(x, z, w, d, c, style = 5, band = 0, top = 0.012) {
    box(x, top - 0.06, z, w, 0.12, d, c, style, band)
  }
  function tree(x, z, s = 1, band = 1) {
    const h = range(4.3, 7.4) * s,
      spread = range(3.6, 6.3) * s
    box(x, h * 0.3, z, 0.29 * s, h * 0.6, 0.29 * s, 0x68523b, 0, band)
    const c = pick(leaf)
    tile.foliage[band].push(x, h * 0.76, z, spread, spread * 1.16, spread, c, 0, random() * 3, 0)
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + x
      tile.foliage[2].push(
        x + Math.sin(a) * spread * 0.26,
        h * (0.65 + 0.06 * i),
        z + Math.cos(a) * spread * 0.26,
        spread * 0.75,
        spread * 0.75,
        spread * 0.75,
        i === 2 ? pick(leaf) : c,
        0,
        a,
        0.1,
      )
    }
    obstacle(x, z, 0.32 * s, 0.32 * s, h, true)
  }
  function plaza(x, z, w, d) {
    pad(x, z, w, d, concrete)
    for (const s of [-1, 1]) {
      box(x + s * (w / 2 - 0.08), 0.025, z, 0.18, 0.082, d, white, 0, 2)
      box(x, 0.025, z + s * (d / 2 - 0.08), w, 0.082, 0.18, white, 0, 2)
      for (let i = -1; i <= 1; i += 2) {
        const a = x + s * (w * 0.5 - 2.4),
          b = z + i * (d * 0.5 - 7)
        box(a, 3.3, b, 0.14, 6.6, 0.14, dark, 0, 2)
        box(a + s * 0.8, 6.6, b, 1.76, 0.15, 0.27, dark, 0, 2)
        box(a + 1.5 * s, 6.5, b, 0.82, 0.06, 0.24, 0xffdc99, 7, 2)
      }
    }
  }
  function garden(x, z, w, d) {
    pad(x, z, w, d, pick([0x78954a, 0x899e62, 0x819654]), 6, 0, 0.022)
    const n = Math.max(1, Math.floor((w * d) / 370))
    for (let i = 0; i < n; i++) {
      tree(x + range(-0.42, 0.42) * w, z + range(-0.42, 0.42) * d, range(0.85, 1.5), i % 3 === 0 ? 0 : 1)
    }
  }
  function streetFront(x, z, w, d, c) {
    for (const s of [-1, 1]) {
      const b = z + s * (d * 0.5 + 0.12)
      box(x, 3.65, b, w * 0.65, 0.61, 0.34, c, 0, 2)
      box(x, 3.25, b + s * 0.9, w * 0.67, 0.14, 2.25, dark, 0, 2)
      box(x, 3.15, b + s * 1.85, w * 0.62, 0.045, 0.08, 0xffe6b4, 7, 2)
      for (let i = -1; i <= 1; i++) {
        box(x + i * 1.5, 1.57, b, 0.08, 3.14, 0.1, 0xc2c9ce, 0, 2)
      }
      for (const k of [-1, 1]) {
        box(x + k * w * 0.45, 2.1, b, 0.49, 4.2, 0.48, c, 0, 2)
        box(x + s * (w / 2 + 0.07), 2.13, z + k * d * 0.32, 0.38, 4.3, 0.38, c, 0, 2)
      }
    }
  }
  function rooftop(x, z, w, d, h, c, spire = false) {
    const band = h > 62 ? 0 : 1
    box(x, h + 0.16, z, w + 0.52, 0.36, d + 0.52, c, 0, band)
    box(x, h + 0.38, z, w - 1.4, 0.14, d - 1.4, 0x768087, 0, 1)
    const m = Math.min(w, d) * 0.35
    box(x, h + 1.55, z, m, 2.7, m, dark, 10, band)
    box(x, h + 3, z, m + 0.6, 0.26, m + 0.6, c, 0, band)
    for (const k of [-1, 1]) {
      box(x + k * w * 0.31, h + 1, z, 2.2, 1.6, d * 0.43, 0x999fa0, 10, 1)
      for (let i = -1; i <= 1; i++)
        box(x + k * w * 0.31, h + 1.83, z + i * d * 0.133, 1.26, 0.1, 1.24, dark, 0, 2)
    }
    if (spire) {
      const sp = Math.max(11, h * 0.14)
      box(x, h + sp * 0.31, z, 1.12, sp * 0.62, 1.12, dark)
      box(x, h + sp * 0.75, z, 0.4, sp * 0.5, 0.4, white)
      box(x, h + sp, z, 0.78, 1.2, 0.78, 0xff3030, 7)
      obstacle(x, z, 1.12, 1.12, h + sp, true)
    }
  }
  function tower(x, z, w, d, floors, style, landmark = false) {
    const c = pick(plaster),
      t = pick(glass),
      frame = pick([dark, c, white]),
      flash = pick(accent)
    const h = 4.4 + 3.45 * floors
    const glassy = style === 1
    const step = landmark ? 3 : glassy && floors > 26 ? 1 : 0
    const first = step ? Math.round(floors * (landmark ? 0.55 : 0.77)) : floors
    const setback = landmark ? 0.13 : 0.18
    const edge = landmark ? gold : flash
    obstacle(x, z, w + 0.5, d + 0.5, h + 3.1)
    pad(x, z, w + 4, d + 4, concrete, 8, 1, 0.019)
    box(x, 2.175, z, w, 4.35, d, 0x869298, 4)
    box(x, 4.29, z, w + 1.6, 0.43, d + 1.6, frame, 0, 1)
    streetFront(x, z, w, d, style === 2 ? pick(brick) : frame)
    // Tall towers have actual setbacks visible from the street and above.
    let bottom = 4.35,
      sw = w,
      sd = d
    for (let j = 0; j <= step; j++) {
      const top = 4.4 + 3.45 * (j === step ? floors : first + Math.round(((floors - first) * j) / step))
      const mid = (top + bottom) / 2
      box(x, mid, z, sw, top - bottom, sd, glassy ? t : c, style)
      if (h > 45 || landmark) {
        for (const s of [-1, 1]) {
          const r = landmark ? 1.75 : 0.74
          for (const k of [-1, 1]) {
            box(
              x + s * (sw * 0.5 - r * 0.42),
              mid,
              z + k * (sd * 0.5 - r * 0.39),
              r,
              top - bottom + 0.68,
              r + 0.07,
              frame,
              0,
              landmark ? 0 : 1,
            )
          }
          if (landmark) {
            box(x + s * (sw * 0.5 + 0.15), mid, z, 0.51, top - bottom + 0.4, 2.4, frame)
            box(x + s * (sw * 0.5 + 0.44), mid, z, 0.1, top - bottom, 0.46, gold, 7)
          }
          if (landmark || h > 92) {
            box(x + s * (sw * 0.5 - r * 0.5), mid, z + sd * 0.5 + 0.28, 0.28, top - bottom, 0.07, edge, 7, 1)
            box(x + s * (sw * 0.5 - r * 0.5), mid, z - sd * 0.5 - 0.28, 0.28, top - bottom, 0.07, edge, 7, 1)
          }
        }
      }
      if (j < step) {
        box(x, top - 0.54, z, sw + 0.96, 1.3, sd + 0.96, frame)
        box(x, top + 0.21, z, sw + 1, 0.26, sd + 1, edge, 7)
        sw -= w * setback
        sd -= d * setback
        bottom = top
      }
    }
    if (style === 3) {
      for (let i = 1; i <= floors; i++) {
        box(x, 4.26 + 3.45 * i, z, w + 1.24, 0.19, d + 1.24, c, 0, 2)
      }
    } else if (glassy) {
      for (let f = 5; f < first; f += 7) box(x, 4.4 + 3.45 * f, z, w + 0.23, 0.46, d + 0.23, dark, 0, 1)
    }
    rooftop(x, z, sw, sd, h, frame, landmark || h > 130)
    if (h > 65) box(x, h - 0.29, z, sw + 0.53, 0.5, sd + 0.53, edge, 7)
    if (landmark) {
      for (const s of [-1, 1])
        for (const k of [-1, 1]) {
          box(x + s * sw * 0.39, h + 4, z + k * sd * 0.39, 0.86, 8, 0.86, white)
          box(x + s * sw * 0.39, h + 8.23, z + k * sd * 0.39, 0.91, 0.5, 0.91, gold, 7)
        }
      box(x, h + 7, z, sw * 0.88, 0.61, sd * 0.88, gold, 7)
      box(x, h + 3, z, sw * 0.74, 6, sd * 0.74, t, 1)
    }
  }
  function villa(x, z, s) {
    const w = range(17, 23),
      d = range(13, 19)
    const c = pick(plaster),
      roof = pick([0x994d33, 0x9e7964, 0x635656, 0x515663])
    const h = random() > 0.43 ? 6.9 : 3.45
    const b = z + s * 7
    box(x, h * 0.5, b, w, h, d, c, 9)
    obstacle(x, b, w, d, h + 1.9)
    box(x, h + 0.47, b, w * 0.76, 0.98, d, c, 10, 1)
    box(x, h + 1.25, b, w * 0.39, 0.67, d, c, 10, 1)
    for (const sign of [-1, 1]) {
      box(x + sign * w * 0.25, h + 0.97, b, w * 0.55, 0.29, d + 1.5, roof, 0, 0, 0, -sign * 0.31)
    }
    const front = b + s * d * 0.5
    pad(x + 3.5, z + s * 20, 10.6, 12, 0xd4d1cb, 5, 1, 0.033)
    box(x + 4, 1.52, front, 6.4, 3, 0.48, white, 10, 1)
    box(x - 2.3, 1.3, front, 1.6, 2.6, 0.33, dark, 0, 1)
    box(x, 3.05, front + s * 0.8, w * 0.87, 0.28, 2.46, roof, 0, 1)
    for (const k of [-1, 1]) box(x + k * w * 0.39, 1.52, front + 1.7 * s, 0.18, 3.1, 0.18, white, 0, 2)
    if (random() < 0.46) {
      pad(x, z - 14 * s, w * 0.8, 11, white, 5, 0, 0.034)
      pad(x, z - 14 * s, w * 0.69, 9, 0x489fba, 0, 0, 0.05)
    }
    tree(x - 9, z + s * 19, 0.87, 0)
    tree(x + 11, z - s * 18, 1.14)
  }
  function park(x, z) {
    for (const s of [-1, 1]) for (const t of [-1, 1]) garden(x + 25 * s, z + 25 * t, 46, 46)
    for (const s of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        box(x + s * 51, 0.42, z + i * 19, 1.1, 0.68, 3.3, 0x886445, 0, 2)
        box(x + s * 51.5, 0.91, z + i * 19, 0.15, 0.4, 3.3, 0x945f38, 0, 2)
      }
    }
  }
  function stadium(x, z) {
    pad(x, z, 62, 93, 0x488345, 6, 0, 0.03)
    for (const s of [-1, 1]) {
      box(x + s * 28, 0.039, z, 0.35, 0.01, 88, white)
      box(x, 0.039, z + s * 44, 56, 0.01, 0.35, white)
      box(x, 0.039, z + s * 30, 32, 0.01, 0.25, white)
      box(x, 0.039, z + s * 39, 15, 0.01, 0.25, white)
      for (const k of [-1, 1]) {
        box(x + k * 16, 0.039, z + s * 37, 0.25, 0.01, 14, white)
        box(x + k * 7.5, 0.039, z + s * 41.5, 0.25, 0.01, 5, white)
        box(x + k * 3.7, 1.32, z + s * 44, 0.13, 2.6, 0.13, white)
        const a = x + k * 32,
          b = z + s * 44
        box(a, 13, b, 0.72, 26, 0.72, 0x7e8590)
        box(a, 25, b, 5, 2.3, 1, dark)
        for (let i = -2; i <= 2; i++) box(a + i * 0.95, 25, b - s * 0.54, 0.8, 1.95, 0.26, 0xffefdc, 7)
      }
      box(x, 2.6, z + s * 44, 7.55, 0.13, 0.13, white)
      for (let i = 0; i < 14; i++) {
        const height = i * 0.72 + 1
        box(x + s * (32 + i * 1.31), height * 0.5, z, 1.33, height, 92, i % 4 === 0 ? white : 0x246882)
      }
      const stand = x + s * 42
      obstacle(stand, z, 22, 92, 16)
      box(x + s * 51, 7, z, 3.6, 14, 94, 0x737779, 3)
      for (let i = -4; i <= 4; i++) {
        box(stand + s * 6.1, 7, z + i * 10, 0.54, 14, 0.66, white)
        box(stand, 14.2, z + i * 10, 19, 0.48, 0.54, white, 0, 1, 0, -s * 0.14)
      }
      box(stand, 14.82, z, 21, 0.56, 94, white, 0, 0, 0, -s * 0.14)
    }
    box(x, 0.039, z, 56, 0.01, 0.3, white)
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16
      box(x + Math.sin(a) * 8, 0.04, z + Math.cos(a) * 8, 1.62, 0.014, 0.28, white, 0, 0, a)
    }
    box(x, 5.5, z - 49, 17, 7, 0.88, dark)
    box(x, 5.5, z - 48.5, 16, 5, 0.24, 0x255366, 7)
    for (const s of [-1, 1]) box(x + s * 7, 3, z - 49, 0.46, 6, 0.46, dark)
    obstacle(x, z - 49, 17, 1, 9)
  }
  function jet(x, z, tint) {
    // Cross-aisle commuter aircraft at the terminal gates.
    box(x, 2.72, z, 21, 2.52, 2.66, white)
    box(x, 2.52, z, 24, 1.94, 2.2, white)
    box(x + 12.5, 2.3, z, 2.2, 1.38, 1.85, white)
    box(x + 11, 3.14, z, 1.8, 0.76, 2.3, 0x274456)
    for (const s of [-1, 1]) {
      const angle = -s * 0.28
      box(x - 1.6, 2.08, z + s * 6.1, 3.5, 0.49, 12, white, 0, 0, angle)
      box(x - 3.2, 2.47, z + s * 11.67, 2, 0.9, 0.24, tint)
      box(x - 0.15, 1.43, z + s * 4.85, 3.25, 1.33, 1.44, tint)
      box(x + 1.51, 1.43, z + s * 4.85, 0.1, 1, 1.01, dark)
      box(x - 10, 3, z + s * 2.42, 2, 0.31, 5, white, 0, 0, angle)
      box(x - 2, 0.91, z + s * 2.36, 0.42, 1.82, 0.41, dark)
      for (let i = -8; i <= 8; i++) box(x + i, 3.01, z + s * 1.35, 0.37, 0.32, 0.04, dark, 0, 1)
    }
    box(x + 8, 0.84, z, 0.4, 1.68, 0.47, dark)
    box(x - 10.1, 4.73, z, 3, 5.41, 0.47, tint, 0, 0, 0, 0.44)
    obstacle(x, z, 26, 3, 6)
    obstacle(x - 1.6, z, 4, 23, 2.6, true)
  }
  function airport() {
    focus(-1216, 192)
    const x = -1320,
      z = 192
    pad(-1216, z, 370, 626, 0x7a9155, 6, 0, -0.013)
    pad(x, z, 46, 600, 0x44484e, 0, 0, 0.018)
    pad(-1238, z, 24, 552, asphalt, 0, 0, 0.012)
    pad(-1160, z, 133, 438, 0x898985, 5, 0, 0.027)
    pad(-1061, z, 62, 552, asphalt, 0, 0, 0.028)
    for (const s of [-1, 1]) {
      pad(x + s * 22, z, 0.64, 600, white, 0, 0, 0.038)
      pad(-1275, z + s * 262, 81, 24, asphalt, 0, 0, -0.005)
      pad(-1275, z + s * 262, 81, 0.33, gold, 0, 0, 0.037)
      pad(-1063, z + s * 267, 56, 0.3, white, 0, 1, 0.034)
      for (let i = -5; i <= 5; i++) pad(x + i * 3.2, z + s * 278, 1.62, 19, white, 0, 0, 0.045)
      for (let i = -23; i <= 23; i++) {
        box(x + s * 23, 0.25, z + i * 13, 0.38, 0.47, 0.39, 0xffecb9, 7)
        box(-1238 + s * 11.8, 0.19, z + i * 11, 0.29, 0.34, 0.31, 0x48bbff, 7, 1)
      }
      for (let i = 0; i < 8; i++) pad(-1060, z + s * 72 + i * 4, 25, 0.18, white, 0, 1, 0.037)
    }
    for (let i = -15; i <= 15; i++) pad(x, z + i * 17, 1.5, 9, white, 0, 0, 0.039)
    pad(-1238, z, 0.39, 531, gold, 0, 0, 0.036)
    pad(-1140, z, 48, 396, concrete, 5, 0, 0.07)
    for (const i of [-2, -1, 0, 1, 2]) {
      const b = z + i * 74
      const t = pick([0xe85838, 0x146c97, 0x304758])
      jet(-1170, b, t)
      pad(-1205, b, 64, 0.44, gold, 0, 1, 0.041)
      box(-1142, 3.4, b, 31, 2.02, 3.51, 0x939b9e, 3)
    }
    box(-1111, 5.19, z, 43, 10.36, 395, 0x6a8395, 1)
    obstacle(-1111, z, 43, 395, 15)
    for (let i = -10; i <= 10; i++) {
      const b = z + i * 19
      box(-1111, 11, b, 50, 0.67, 18.55, white)
      box(-1111, 11.83, b, 38, 1.34, 7.6, 0x637d89, 1)
      box(-1087, 5.22, b, 0.51, 10.44, 0.48, white, 0, 1)
      box(-1134, 5.22, b, 0.51, 10.44, 0.48, white, 0, 1)
    }
    box(-1104, 7, z, 43, 14, 57, 0x3f6075, 1)
    box(-1103, 14.5, z, 50, 1, 59, white)
    box(-1080, 4.77, z, 18, 0.44, 57, dark)
    for (const b of [-48, 432]) {
      tower(-1164, b, 61, 52, 2, 3)
      tower(-1095, b, 45, 52, 2, 2)
    }
    // Observation deck, radar boom and beacon.
    box(-1206, 17, -47, 8, 34, 8, concrete)
    box(-1206, 34, -47, 16, 2.4, 16, dark)
    box(-1206, 37, -47, 14.5, 4.7, 14.5, 0x698da2, 1)
    box(-1206, 39.6, -47, 16, 0.61, 16, white)
    box(-1206, 42, -47, 0.32, 5, 0.32, dark)
    box(-1206, 44, -47, 9, 0.47, 0.62, white)
    box(-1206, 45, -47, 0.51, 0.92, 0.51, 0xff1a1a, 7)
    obstacle(-1206, -47, 9, 9, 45)
  }
  function neighborhood(x, z) {
    const resort = x > 580
    const central = Math.exp(-((x + 35) ** 2 + (z + 247) ** 2) / 173000)
    const west = Math.exp(-((x + 622) ** 2 + (z + 550) ** 2) / 126000)
    const south = Math.exp(-((x + 170) ** 2 + (z - 570) ** 2) / 82000)
    const height = 1.4 + 35 * central + 19 * west + 12 * south + (resort ? 10 : 0)
    const low = height < 5.5
    focus(x, z)
    const street = shoppingStreets.find((s) => s.x === x && s.z === z)
    if (street) {
      const kind = street.landmark
      plaza(x, z, 114, 114)
      const dark = 0x283542,
        ivory = 0xf2deba
      const tint = {
        theatre: 0xab3742,
        hospital: 0x43999d,
        garage: 0xe99342,
        library: 0x925337,
        factory: 0x756b63,
        hotel: 0x44bfb3,
      }[kind]
      for (const s of [-1, 1]) {
        garden(x + s * 45, z - 14, 14, 68)
        for (let i = -2; i <= 2; i++) tree(x + s * 46, z - 11 + i * 15, 1.04)
      }
      const height = { theatre: 17, hospital: 24, garage: 14, library: 16, factory: 12, hotel: 9 }[kind]
      const wall = kind === 'garage' || kind === 'factory' ? dark : ivory
      box(x, height / 2, z - 14, 68, height, 60, wall, kind === 'hospital' ? 1 : 0)
      obstacle(x, z - 14, 68, 60, height)
      box(x, height, z - 14, 70, 0.8, 62, tint)
      for (let i = -6; i <= 6; i++) {
        box(x + i * 5, height * 0.48, z + 16.2, 4.5, height * 0.91, 0.42, dark, 1)
        box(x + i * 5 + 2.35, height * 0.5, z + 16.6, 0.44, height, 0.8, tint)
      }
      for (let i = 0; i < height; i += 3.4) box(x, i, z + 17, 67, 0.34, 1.4, wall)
      box(x, 5, z + 19, 33, 0.65, 8, tint)
      for (const s of [-1, 1]) {
        box(x + s * 15, 2.5, z + 21, 0.64, 5, 0.64, dark)
        obstacle(x + s * 15, z + 21, 0.64, 0.64, 5, true)
      }
      if (kind === 'hotel') for (const s of [-1, 1]) tower(x + s * 17, z - 17, 28, 38, 24, 3)
      if (kind === 'hospital')
        for (let i = 0; i < 2; i++) box(x, 18, z + 17.9, i ? 3 : 10, i ? 10 : 3, 0.35, 0xff3940, 0, 2)
      if (kind === 'theatre') {
        box(x, 10, z + 18, 38, 7, 2, tint)
        for (let i = -18; i <= 18; i++)
          for (const h of [7, 13]) box(x + i, h, z + 19.1, 0.4, 0.4, 0.4, 0xffdb85, 0, 2)
        for (let i = -3; i <= 3; i++) box(x + i * 2, 10, z + 19.15, 0.88, 5 - Math.abs(i), 0.3, ivory, 0, 2)
      }
      if (kind === 'garage') for (let i = 0; i < 5; i++) box(x, i * 3.5, z - 14, 70, 0.7, 64, 0x9f9d93)
      if (kind === 'factory')
        for (let i = -1; i <= 1; i++)
          for (let k = 0; k < 6; k++)
            box(x + i * 16, height + 2 + k * 4, z - 26, 5, 4, 5, k % 2 ? ivory : 0xb04c37)
      if (kind === 'library') for (let i = -6; i <= 6; i++) box(x + i * 5, 11, z + 17.5, 1.25, 10, 2, ivory)
      return
    }
    if (banks.some((b) => b.x === x && b.z === z + 44)) {
      plaza(x, z, 114, 114)
      for (const side of [-1, 1]) {
        tower(x + side * 26, z - 29, 36, 31, Math.round(4 + height * (side > 0 ? 0.7 : 1)), side > 0 ? 2 : 1)
        garden(x + side * 44, z + 10, 16, 40)
        tree(x + side * 13, z + 46, 1)
        tree(x + side * 13, z + 32, 0.88)
      }
      garden(x, z - 26, 12, 52)
      return
    }
    const inside = (x, z, r) =>
      land(x - r, z - r, 40) && land(x + r, z - r, 40) && land(x + r, z + r, 40) && land(x - r, z + r, 40)
    if (!inside(x, z, 57)) {
      // Step the edge lots inward along the curving coastal boulevard.
      for (const s of [-1, 1])
        for (const t of [-1, 1]) {
          const a = x + s * 28.5,
            b = z + t * 28.5
          if (!inside(a, b, 28)) continue
          if (random() < 0.29) garden(a, b, 55, 55)
          else {
            plaza(a, b, 57, 57)
            tower(a, b, range(18, 32), range(18, 32), 2 + Math.floor(height * random()), pick([2, 3]))
            tree(a - 21, b - 19, 1.15, 0)
            tree(a + 21, b + 19, 1.15)
          }
        }
      return
    }
    plaza(x, z, 114, 114)
    if (x === -448 && z === 448) return stadium(x, z)
    if (x === 64 && z === -192) {
      tower(70, -218, 41, 43, 59, 1, true)
      tower(30, -208, 19, 47, 16, 3)
      tower(38, -159, 36, 26, 10, 1)
      tower(92, -159, 37, 26, 19, 1)
      garden(108, -216, 17, 49)
      garden(73, -160, 19, 25)
      return
    }
    if (x === -64 && z === -320) {
      tower(x - 24, z, 29, 36, 49, 1)
      tower(x + 24, z, 29, 36, 49, 1)
      for (const h of [81, 121]) {
        box(x, h, z, 21, 5, 14, 0x427281, 1)
        box(x, h + 2.7, z, 21, 0.6, 15, white)
      }
      garden(x, z - 36, 96, 23)
      garden(x, z + 36, 96, 23)
      return
    }
    const chance = random()
    if (chance < (low ? 0.19 : 0.072)) return park(x, z)
    if (low && chance < 0.84) {
      pad(x, z, 106, 105, 0x819c5b, 6, 0, 0.025)
      for (let i = -1; i <= 1; i++)
        for (const s of [-1, 1]) {
          if (random() < 0.16) garden(x + 34 * i, z + 26 * s, 31, 49)
          else villa(x + 34 * i, z + 26 * s, s)
        }
    } else if (resort && chance < 0.8) {
      const floors = 7 + Math.floor(random() * 17)
      tower(x - 24, z, 25, 74, floors, 3)
      tower(x + 16, z - 30, 45, 22, floors - 4, 3)
      pad(x + 19, z + 12, 42, 45, white, 5, 0, 0.022)
      pad(x + 19, z + 12, 34, 36, 0x3da2bc, 0, 0, 0.04)
      for (let j = -2; j <= 2; j++) {
        tree(x + j * 20, z + 45, 1.33, 0)
        box(x + 19 + j * 6, 0.32, z + 33, 2.1, 0.64, 3.4, white, 0, 1)
      }
    } else {
      const n = chance > 0.79 ? 3 : 2
      const spacing = 104 / n
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 2; j++) {
          const a = x + (i + 0.5 - n * 0.5) * spacing,
            b = z + (j - 0.5) * 51
          if (random() < (low ? 0.24 : 0.15)) {
            garden(a, b, spacing - 4, 46)
            continue
          }
          const floors = Math.floor(1 + height * range(0.22, 1.25))
          const style = floors > 16 ? pick([1, 1, 3]) : pick([1, 2, 2, 3])
          const w = spacing * range(0.51, 0.82),
            d = range(21, 40)
          tower(a, b, w, d, floors, style)
        }
      for (let i = -2; i <= 2; i++) {
        const s = i % 2 === 0 ? 1 : -1
        for (const t of [-1, 1]) {
          const a = x + t * 51,
            b = z + 21 * i
          box(a, 0.21, b, 2.2, 0.37, 3.7, 0x86857e, 0, 2)
          tree(a, b, range(0.81, 1.34), s === t ? 0 : 1)
        }
      }
    }
  }
  for (let i = -15; i <= 8; i++)
    for (let j = -11; j <= 10; j++) {
      const x = i * 128 + 64,
        z = j * 128 + 64
      if (Math.abs(x) < 128 && Math.abs(z) < 128) continue
      if (x > -1408 && x < -1024 && z > -128 && z < 512) continue
      neighborhood(x, z)
    }
  airport()

  const localWeather = { value: new T.Vector2() }
  const facade = facadeMaterial(localWeather, true),
    simple = facadeMaterial(localWeather, false)
  const canopy = new T.MeshLambertMaterial({ vertexColors: true })
  // Keep far, medium and street detail in one immutable instance buffer. The
  // active prefix changes with distance, avoiding remeshing during travel.
  function batch(t, bands, geometry, material) {
    const counts = []
    let total = 0
    for (const rows of bands) {
      total += rows.length / 10
      counts.push(total)
    }
    if (!total) return
    const geo = material === canopy ? geometry : geometry.clone()
    const mesh = new T.InstancedMesh(geo, material, total)
    const styles = new Float32Array(total)
    let index = 0
    for (const rows of bands) {
      for (let i = 0; i < rows.length; i += 10) {
        scratch.position.set(rows[i], rows[i + 1], rows[i + 2])
        scratch.scale.set(rows[i + 3], rows[i + 4], rows[i + 5])
        scratch.rotation.set(0, rows[i + 8], rows[i + 9])
        scratch.updateMatrix()
        mesh.setMatrixAt(index, scratch.matrix)
        mesh.setColorAt(index, color.setHex(rows[i + 6]))
        styles[index++] = rows[i + 7]
      }
      rows.length = 0
    }
    if (material === facade) geo.setAttribute('surface', new T.InstancedBufferAttribute(styles, 1))
    // Compute once at highest detail so changing count cannot clip a tile.
    mesh.computeBoundingSphere()
    mesh.receiveShadow = true
    t.meshes.push({ mesh, counts })
    scene.add(mesh)
  }
  for (const t of tiles.values()) {
    batch(t, t.bands, unit, facade)
    batch(t, t.foliage, crown, canopy)
  }
  function update(x, z, altitude = 0, quality = 'Balanced', sky) {
    localWeather.value.set(sky?.night ?? 0, sky?.wet ?? 0)
    const low = quality === 'Performance'
    const high = quality === 'High'
    const reach = altitude > 40 ? Infinity : low ? 810 : high ? 1840 : 1260
    const mid = low ? 218 : high ? 540 : 330
    const detail = low ? 60 : high ? 170 : 105
    for (const t of tiles.values()) {
      const dx = Math.max(0, Math.abs(t.x - x) - tileSize / 2)
      const dz = Math.max(0, Math.abs(t.z - z) - tileSize / 2)
      const gap = Math.hypot(dx, dz)
      const dist = Math.hypot(gap, altitude * 0.83)
      const lod = dist < detail ? 2 : dist < mid ? 1 : 0
      for (const { mesh, counts } of t.meshes) {
        if (mesh.material !== canopy) mesh.material = low || altitude > 65 || dist > 440 ? simple : facade
        else mesh.geometry = low || dist > detail ? simpleCrown : crown
        mesh.visible = gap < reach
        mesh.castShadow = !low && gap < 115 && altitude < 64
        mesh.count = counts[lod]
      }
    }
  }
  update(0, 0)
  return { blocks, solid, update }
}
