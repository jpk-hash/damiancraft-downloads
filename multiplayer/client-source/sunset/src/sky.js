import * as T from 'three'

// The sky dome follows the viewer. Sample one linear HDR panorama and move a
// multi-scale cloud field across it. A world-space light direction keeps the disc and
// the shadow camera in agreement.
export function skyDome(scene) {
  const panorama = scene.background
  scene.background = null
  panorama.mapping = T.UVMapping
  const size = 256,
    bytes = new Uint8Array(size * size)
  let seed = 257
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    bytes[i] = seed >>> 24
  }
  const noise = new T.DataTexture(bytes, size, size, T.RedFormat)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.generateMipmaps = true
  noise.magFilter = T.LinearFilter
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.needsUpdate = true
  const uniforms = {
    panorama: { value: panorama },
    field: { value: noise },
    sun: { value: null },
    horizon: { value: null },
    amount: { value: 0 },
    night: { value: 0 },
    dusk: { value: 0 },
    rain: { value: 0 },
    drift: { value: 0 },
    mist: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
    varying vec3 dir;
    void main(){
      dir=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=clip.xyww;
    }`,
    fragmentShader: `
    varying vec3 dir;
    uniform sampler2D panorama,field;
    uniform vec3 sun,horizon;
    uniform float amount,night,dusk,rain,drift,mist;
    float fieldAt(vec2 a){ return texture2D(field,a).r; }
    void main(){
      vec3 d=normalize(dir);
      float h=max(0.,d.y);
      float glare=max(0.,dot(d,sun));
      float arc=smoothstep(.0,.68,h);
      vec3 zenith=mix(vec3(.07,.26,.57),vec3(.118,.125,.265),dusk);
      zenith=mix(zenith,vec3(.002,.007,.024),night);
      vec3 tone=mix(horizon,zenith,sqrt(arc));
      vec2 uv=vec2(fract(atan(d.z,d.x)*.159155+.5+drift*.0012),asin(h)*.31831+.5);
      vec3 photo=texture2D(panorama,uv).rgb;
      float l=dot(photo,vec3(.2126,.7152,.0722));
      tone=mix(tone,photo*.31,.52*dusk*(1.-night));
      tone*=.86+.37*min(1.,l);
      vec2 p=(d.xz/(.10+h))*.014+vec2(drift*.003,drift*.001);
      float n=.48*fieldAt(p)+.26*fieldAt(p*2.16)+.15*fieldAt(p*4.53)+.075*fieldAt(p*9.3)+.035*fieldAt(p*20.);
      float density=smoothstep(.55-amount*.37,.78-amount*.33,n);
      vec3 source=mix(vec3(1.,.91,.73),vec3(1.,.38,.125),dusk);
      source=mix(source,vec3(.54,.74,1.),night);
      vec3 air=source*(pow(glare,5.)*.18+pow(glare,64.)*.82+pow(glare,420.)*2.0);
      tone+=air*(1.-night*.91);
      float radius=mix(.012,.017,night);
      float disk=1.-smoothstep(radius-.0015,radius+.0015,distance(d,sun));
      tone+=source*disk*mix(8.,1.5,night);
      vec3 cloud=mix(vec3(.98,1.,1.04),vec3(.115,.155,.22),rain);
      cloud*=mix(1.,.038,night)*mix(1.24,.55,smoothstep(.32,.8,n));
      cloud+=source*pow(glare,15.)*max(0.,.8-n)*(.5+.7*dusk)*(1.-.91*night);
      tone=mix(tone,cloud,density*(.58+.41*amount));
      tone=mix(horizon,tone,smoothstep(-.035,.14+mist*.28,h));
      gl_FragColor=vec4(tone,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  const shell = new T.Mesh(new T.SphereGeometry(10, 48, 24), mat)
  shell.frustumCulled = false
  shell.renderOrder = -999
  scene.add(shell)
  return (s) => {
    uniforms.sun.value = s.sunDir
    uniforms.horizon.value = s.fog
    uniforms.amount.value = s.cloud
    uniforms.dusk.value = s.sunset
    uniforms.night.value = s.night
    uniforms.rain.value = s.rain
    uniforms.drift.value = s.seconds * 0.11
    uniforms.mist.value = s.mist
  }
}
