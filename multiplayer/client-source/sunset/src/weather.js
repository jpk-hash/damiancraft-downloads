import { banks, shops } from './places.js'
import { skyDome } from './sky.js'
import * as T from 'three'
const buildings = [...banks, ...shops]
const tau = 2 * Math.PI
const smooth = T.MathUtils.smoothstep
const blend = T.MathUtils.lerp
export const DAY = 480000
export const WEATHER = 337000
// Independent periods allow storms at any hour. The shared clock drives the
// whole front, including the drying road surface behind the rain band.
// seconds, cloud cover, rain rate, surface water, coastal mist, crosswind
const front = [
  [0, 0.06, 0, 0, 0.04, 0.45],
  [50, 0.16, 0, 0, 0.1, 0.78],
  [82, 0.54, 0, 0, 0.16, 1.6],
  [111, 0.9, 0, 0.01, 0.21, 2.2],
  [132, 0.95, 0.35, 0.52, 0.32, 2.55],
  [164, 1, 0.99, 0.97, 0.56, 3.65],
  [192, 1, 0.91, 1, 0.63, 3.5],
  [219, 0.86, 0.28, 0.98, 0.64, 1.6],
  [238, 0.73, 0, 0.92, 0.87, 0.7],
  [254, 0.55, 0, 0.79, 1, 0.47],
  [284, 0.28, 0, 0.45, 0.34, 0.6],
  [318, 0.13, 0, 0.1, 0.08, 0.68],
  [337, 0.06, 0, 0, 0.04, 0.45],
]
export function weatherAt(now) {
  const phase = (now % DAY) / DAY
  const altitude = -Math.cos(phase * tau)
  const night = 1 - smooth(altitude, -0.22, 0.16)
  const sunset = 1 - smooth(Math.abs(altitude), 0, 0.42)
  const t = (now % WEATHER) / 1000
  const i = front.findIndex((a) => a[0] > t)
  const a = front[i - 1],
    b = front[i],
    k = smooth(t, a[0], b[0])
  const [, cloud, rain, wet, mist, wind] = a.map((v, j) => blend(v, b[j], k))
  const label =
    rain > 0.7
      ? 'Downpour'
      : rain > 0.05
        ? 'Rain'
        : mist > 0.63
          ? 'Sea fog'
          : cloud > 0.68
            ? 'Overcast'
            : cloud > 0.34
              ? 'Cloudy'
              : night > 0.6
                ? 'Starlit'
                : 'Clear'
  const angle = phase * tau + 0.53
  const sunDir = new T.Vector3(Math.cos(angle), 0.12 + Math.abs(altitude) * 1.54, Math.sin(angle)).normalize()
  const fog = new T.Color(0xaaccef)
    .lerp(new T.Color(0xffb173), sunset)
    .lerp(new T.Color(0x97aabe), cloud * 0.74)
    .lerp(new T.Color(0x60778b), rain * 0.65)
    .lerp(new T.Color(0x152c4d), night)
  const minutes = Math.floor(phase * 1440)
  const clock =
    String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
  return {
    phase,
    night,
    sunset,
    rain,
    cloud,
    wet,
    mist,
    wind,
    label,
    angle,
    sunDir,
    fog,
    clock,
    seconds: (now % 1200000) / 1000,
  }
}
function drops(scene) {
  const geometry = new T.BufferGeometry(),
    n = 3800
  const positions = new Float32Array(n * 6),
    alpha = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 34,
      z = Math.random() * 34,
      y = Math.random() * 18
    positions.set([x, y, z, x, y, z], i * 6)
    alpha.set([0, 1], i * 2)
  }
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3))
  geometry.setAttribute('tail', new T.BufferAttribute(alpha, 1))
  const roofs = Array.from({ length: 6 }, () => new T.Vector3())
  const uniforms = { roofs: { value: roofs }, time: { value: 0 }, wind: { value: 0 }, strength: { value: 0 } }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms,
    vertexShader: `
    uniform vec3 roofs[6];attribute float tail;uniform float time,strength,wind;
    varying float fade;
    void main(){
      vec3 p=position+vec3(time*1.7,-time*18.,time*.85);
      vec3 bounds=vec3(34.,18.,34.);
      p=mod(p-cameraPosition+bounds*.5,bounds)-bounds*.5+cameraPosition;
      p+=vec3(.029*wind,-.46,.021)*tail;
      float roof=0.;
      for(int i=0;i<6;i++){
        vec2 off=abs(roofs[i].xy-p.xz);
        roof=max(roof,step(max(off.x,off.y),roofs[i].z));
      }
      float d=length(cameraPosition-p);
      fade=tail*strength*.59*(1.-roof)*smoothstep(.38,2.,d)*(1.-smoothstep(8.,17.,d))*step(.01,p.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `
    varying float fade;
    void main(){
      gl_FragColor=vec4(.51,.74,1.,fade);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  const streaks = new T.LineSegments(geometry, material)
  streaks.frustumCulled = false
  streaks.renderOrder = 15
  scene.add(streaks)
  return (s, camera, quality) => {
    const { x, z, y: height } = camera.position
    let index = 0
    for (const b of buildings) {
      const size = b.type ? 7.2 : 10.4
      if (Math.abs(b.x - x) < size + 18 && Math.abs(b.z - z) < size + 18 && index < roofs.length)
        roofs[index++].set(b.x, b.z, size)
    }
    while (index < roofs.length) roofs[index++].set(0, 0, -1)
    uniforms.time.value = s.seconds
    uniforms.wind.value = s.wind
    uniforms.strength.value = s.rain
    geometry.setDrawRange(0, quality === 'High' ? n * 2 : quality === 'Balanced' ? 4600 : 2000)
    streaks.visible = height < 30 && s.rain > 0.01
  }
}

export function climate(scene, sun, hemi) {
  const sky = skyDome(scene)
  const rain = drops(scene)
  const cool = new T.Color(0x96b7f5),
    gold = new T.Color(0xffb070)
  const lamp = new T.PointLight(0xffc277, 0, 20, 1.8)
  scene.add(lamp)
  const stars = new T.BufferGeometry()
  const xyz = []
  for (let i = 0; i < 1700; i++) {
    const y = Math.random(),
      v = Math.random() * tau,
      r = Math.sqrt(1 - y * y)
    xyz.push(r * Math.cos(v), y, r * Math.sin(v))
  }
  stars.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  const points = new T.Points(
    stars,
    new T.PointsMaterial({
      size: 1.35,
      sizeAttenuation: false,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  )
  points.frustumCulled = false
  scene.add(points)
  return (s, camera, x, z, quality) => {
    const { night, rain: wet, sunset, sunDir, fog } = s
    const airborne = camera.position.y > 30
    sky(s)
    scene.backgroundIntensity = blend(0.28, 0.008, night) * (1 - 0.64 * wet)
    scene.environmentIntensity = blend(0.47, 0.092, night) * (1 - 0.36 * wet)
    scene.backgroundRotation.y = scene.environmentRotation.y = 0.625 - s.angle
    sun.position.copy(sunDir).multiplyScalar(97)
    sun.position.x += x
    sun.position.z += z
    sun.target.position.set(x, 0, z)
    sun.intensity = blend(3.65, 0.32, night) * (1 - 0.58 * s.cloud - 0.24 * wet)
    sun.color.set(0xfff1d4).lerp(gold, sunset).lerp(cool, night)
    hemi.intensity = blend(1.17, 0.44, night) * (1 - 0.18 * s.cloud)
    hemi.color.set(0xe4f3ff).lerp(cool, night)
    hemi.groundColor.set(0xbd9472).lerp(new T.Color(0x504d82), night)
    scene.fog.color.copy(fog)
    scene.fog.density *= 1 + (wet * 0.84 + s.mist * 3.7) * (airborne ? 0.095 : 1) + night * 0.2
    const b = banks.find((b) => Math.abs(b.x - x) < 60 && Math.abs(b.z - z) < 60) || banks[0]
    lamp.position.set(b.x, 4.8, b.z + 11.6)
    lamp.intensity = 17 + night * 74
    points.position.copy(camera.position)
    points.scale.setScalar(camera.far * 0.87)
    points.material.opacity = 0.82 * night * (1 - s.cloud)
    points.visible = points.material.opacity > 0.02
    rain(s, camera, quality)
  }
}
