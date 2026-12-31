import { banks } from './places.js'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

// World-space room coordinates keep the panes aligned as the observer moves past a facade.
export function facade() {
  const material = new T.MeshStandardMaterial({ roughness: 0.19, metalness: 0.42, envMapIntensity: 1.72 })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 site; varying vec3 outward;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
    site=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    outward=normal;
    #include <project_vertex>`,
      )
    shader.fragmentShader =
      'varying vec3 site; varying vec3 outward;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
    #include <emissivemap_fragment>
    if(abs(outward.y)<.3){
      vec3 ray=normalize(site-cameraPosition);
      float panel=abs(outward.x)>.5 ? site.z : site.x;
      float u=panel/2.9;
      float v=site.y<4.4?site.y/4.4:(site.y-4.4)/3.25+1.;
      vec2 cell=floor(vec2(u,v));
      vec2 local=fract(vec2(u,v));
      float hash=fract(sin(dot(cell,vec2(13.7,36.65)))*2135.247);
      vec2 slope=vec2(abs(outward.x)>.5?ray.z:ray.x,ray.y)/max(abs(dot(ray,outward)),.03);
      vec2 hit=(step(vec2(0.),slope)-local)/(slope+.00001);
      float depth=min(.83,min(hit.x,hit.y));
      vec2 back=local+slope*depth;
      float energy=(hash>.73||site.y<4.)?.44:.022;
      vec3 room=mix(vec3(.6,.73,.88),vec3(1.,.51,.21),step(.44,hash));
      float led=(1.-smoothstep(.038,.06,abs(depth-.42)))*step(.995,back.y)*step(.15,back.x)*step(back.x,.85);
      float wall=depth>=.829?.58:mix(.16,.51,back.y);
      float blind=step(.54+hash*.57,local.y);
      float shade=mix(wall,.64+.19*sin(local.y*146.),blind);
      float frame=step(.012,min(local.x,1.-local.x))*step(.024,min(local.y,1.-local.y));
      totalEmissiveRadiance+=room*energy*frame*(shade*.58+led*3.);
      diffuseColor.rgb*=mix(.11,1.,frame);
    }`,
      )
  }
  return material
}

// The mirror follows the camera. Depth testing masks raised curbs and buildings.
// A local road mask keeps the reflection off beaches, turf and the sea.
export function wetStreets(scene, noise, roads) {
  let mirror
  const surface = document.createElement('canvas')
  surface.width = surface.height = 2048
  const g = surface.getContext('2d')
  g.fillStyle = '#000'
  g.fillRect(0, 0, 2048, 2048)
  g.scale(2048 / 3328, 2048 / 3328)
  g.translate(2039, 1664)
  g.lineWidth = 13.8
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.strokeStyle = 'white'
  for (const route of roads) {
    g.beginPath()
    for (const point of route) g.lineTo(point.x, point.z)
    g.stroke()
  }
  g.fillStyle = '#c8c8c8'
  for (const b of banks) g.fillRect(b.x - 10, b.z + 10, 20, 4)
  const mask = new T.CanvasTexture(surface)
  mask.flipY = false
  return (enabled, x, z, wet, t, rain = wet) => {
    if (!enabled) {
      if (mirror) mirror.visible = false
      return
    }
    if (!mirror) {
      const base = Reflector.ReflectorShader
      const shader = {
        uniforms: {
          ...base.uniforms,
          surfaceNoise: { value: null },
          roadMask: { value: null },
          wet: { value: 0 },
          rain: { value: 0 },
          clock: { value: 0 },
        },
        vertexShader:
          'varying vec2 ground;\n' +
          base.vertexShader.replace('vUv =', 'ground=(modelMatrix*vec4(position,1.)).xz; vUv ='),
        fragmentShader: `
          uniform sampler2D tDiffuse, surfaceNoise, roadMask;
          uniform float clock,rain,wet;
          varying vec4 vUv;
          varying vec2 ground;
          float hash(vec2 p){
            vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
            q+=dot(q,q.yzx+33.33);
            return fract((q.x+q.y)*q.z);
          }
          // Continuous terrain noise puts puddles in low spots in world space.
          float relief(vec2 p){
            vec2 f=fract(p); f=f*f*(3.-2.*f);
            vec2 id=floor(p);
            return mix(mix(hash(id),hash(id+vec2(1,0)),f.x),
                       mix(hash(id+vec2(0,1)),hash(id+vec2(1)),f.x),f.y);
          }
          vec2 impact(vec2 p){
            vec2 id=floor(p);
            float seed=hash(id);
            float age=fract(clock*(1.2+seed*.91)+seed*7.);
            vec2 d=fract(p)-.5+.26*vec2(seed-.5,hash(id+23.)-.5);
            float x=length(d)-.34*age;
            float ring=sin(99.*x)*exp(-38.*abs(x));
            return d*(ring*(1.-age));
          }
          void main(){
            float mask=texture2D(roadMask,(ground+vec2(2039.,1664.))/3328.).r;
            if(mask<.05)discard;
            vec2 st=vUv.xy/vUv.w;
            vec2 slope=texture2D(surfaceNoise,ground*.24).rg-.5;
            vec2 swell=texture2D(surfaceNoise,ground*.052).rg-.5;
            float low=relief(ground*.43)*.60+relief(ground*1.41)*.28+relief(ground*5.8)*.12;
            float pool=smoothstep(.69,.81,low+wet*.36+.31*swell.x);
            float film=wet*mix(.45,1.,pool);
            float rough=1.-film;
            vec2 ripple=impact(ground*2.45)+impact(ground*2.97+3.4);
            vec2 bend=slope*(.009+.05*rough)+swell*.014+ripple*(.085*rain*film);
            vec2 projected=clamp(st+bend,.001,.999);
            float distanceFade=1.-smoothstep(30.,63.,vUv.w);
            float blur=.28+rough*3.12+.86*(1.-distanceFade);
            vec3 color=textureLod(tDiffuse,projected,blur).rgb;
            float cosine=clamp(cameraPosition.y/max(.01,length(vec3(ground.x,.018,ground.y)-cameraPosition)),0.,1.);
            float fresnel=.035+.965*pow(1.-cosine,5.);
            float alpha=.026+.058*pool+film*(.30+.47*fresnel)+.095*fresnel;
            gl_FragColor=vec4(color,alpha*distanceFade*mask);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }
      mirror = new Reflector(new T.PlaneGeometry(136, 136), {
        textureWidth: 1024,
        textureHeight: 576,
        multisample: 0,
        shader,
      })
      // Prefilter the reflected view for rough, drying asphalt.
      const reflection = mirror.getRenderTarget().texture
      reflection.generateMipmaps = true
      reflection.minFilter = T.LinearMipmapLinearFilter
      mirror.material.uniforms.surfaceNoise.value = noise
      mirror.material.uniforms.roadMask.value = mask
      mirror.material.transparent = true
      mirror.material.depthWrite = false
      mirror.rotation.x = -Math.PI / 2
      scene.add(mirror)
    }
    mirror.visible = true
    mirror.position.set(x, 0.018, z)
    mirror.material.uniforms.clock.value = t
    mirror.material.uniforms.rain.value = rain
    mirror.material.uniforms.wet.value = wet
  }
}

// Bake the silhouettes of the large buildings once so aerial views can show long
// afternoon shadows without allocating a shadow map as large as the island.
export function districtShadows(scene, blocks) {
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = 2048
  const g = atlas.getContext('2d')
  g.scale(2048 / 3328, 2048 / 3328)
  g.translate(2039, 1664)
  for (const { x, z, w, d, h } of blocks) {
    if (h < 3 || w < 1 || d < 1) continue
    const dx = -h * 1.13,
      dz = h * 2.24
    g.beginPath()
    g.moveTo(x - w, z - d)
    g.lineTo(x + w, z - d)
    g.lineTo(x + w, z + d)
    g.lineTo(x + w + dx, z + d + dz)
    g.lineTo(x - w + dx, z + d + dz)
    g.lineTo(x - w + dx, z - d + dz)
    g.closePath()
    g.fillStyle = '#081321'
    g.fill()
  }
  const map = new T.CanvasTexture(atlas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -0.1,
    polygonOffsetUnits: -1,
  })
  const shadow = new T.Mesh(new T.PlaneGeometry(3328, 3328), material)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(-375, 0.067, 0)
  scene.add(shadow)
  return shadow
}
