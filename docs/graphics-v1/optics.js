import * as T from '../teppan-chaos/vendor/three.module.js'
import { FullScreenQuad } from './Pass.js'

const vertexShader = `
 varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const pass = (uniforms, fragment) =>
  new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: 'varying vec2 st;\n' + fragment,
      depthWrite: false,
      depthTest: false,
    }),
  )
const value = (v) => ({ value: v })
const buffer = (depth = false) =>
  new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: depth,
    depthTexture: depth ? new T.DepthTexture(1, 1) : null,
  })

// Bloom is extracted from unclamped radiance. The soft knee keeps dim concrete
// out of the blur, while lamp cores and window highlights illuminate their edges.
function bloom() {
  const bright = buffer(),
    near = buffer(),
    wide = buffer(),
    scratch = buffer(),
    scratchWide = buffer()
  const extract = pass(
    { source: value(null) },
    `
 uniform sampler2D source;
 void main(){
   vec3 rgb=texture2D(source,st).rgb;
   float peak=max(rgb.r,max(rgb.g,rgb.b));
   gl_FragColor=vec4(rgb*(smoothstep(.65,1.45,peak)/(1.+.13*peak)),1.);
 }`,
  )
  const blur = pass(
    { source: value(null), stride: value(new T.Vector2()) },
    `
 uniform sampler2D source;
 uniform vec2 stride;
 void main(){
   vec3 sum=texture2D(source,st).rgb*.227027;
   sum+=.316216*(texture2D(source,st+stride*1.384615).rgb+texture2D(source,st-stride*1.384615).rgb);
   sum+=.070270*(texture2D(source,st+stride*3.230769).rgb+texture2D(source,st-stride*3.230769).rgb);
   gl_FragColor=vec4(sum,1.);
 }`,
  )
  const drawGlow = (renderer, frame) => {
    function draw(quad, from, to, scale, dx, dy) {
      to.setSize(Math.max(1, Math.ceil(frame.width / scale)), Math.max(1, Math.ceil(frame.height / scale)))
      quad.material.uniforms.source.value = from.texture
      quad.material.uniforms.stride?.value.set(dx / to.width, dy / to.height)
      renderer.setRenderTarget(to)
      quad.render(renderer)
    }
    draw(extract, frame, bright, 2)
    draw(blur, bright, scratch, 2, 1, 0)
    draw(blur, scratch, near, 2, 0, 1)
    draw(blur, near, scratchWide, 8, 1.5, 0)
    draw(blur, scratchWide, wide, 8, 0, 1.5)
    return { near: near.texture, wide: wide.texture }
  };drawGlow.dispose=()=>{for(const t of [bright,near,wide,scratch,scratchWide])t.dispose();extract.material.dispose();blur.material.dispose();};return drawGlow;
}

// All depth-dependent passes use the camera's current inverse projection.
// This handles the tour's different near/far planes as well as the street camera.
const common = `
  uniform mat4 invProjection;
  uniform sampler2D depthBuffer;
  uniform vec2 texel;
  uniform float night,rain,steps;
  vec3 viewAt(vec2 uv) {
    vec4 q=invProjection*vec4(uv*2.-1.,texture2D(depthBuffer,uv).r*2.-1.,1.);
    return q.xyz/q.w;
  }
  float jitter() {
    return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  }
`

// Half-resolution, front-to-back single scattering. March in world space through
// the same sun shadow map that shades buildings so roofs cut shafts into mist.
const volume =
  common +
  `
  #include <packing>
  uniform mat4 worldFromCamera,sunMatrix;
  uniform sampler2D clouds,sunMap;
  uniform vec3 sunDir,sunTint,fogColor;
  uniform vec2 lobby;
  uniform float density,clock,sunPower;
  float sunlight(vec3 coord){
    vec2 edge=abs(2.*coord.xy-1.);
    float blend=smoothstep(.77,1.,max(edge.x,edge.y));
    float z=unpackRGBAToDepth(texture2D(sunMap,coord.xy));
    return mix(step(coord.z-.0006,z),.56,blend);
  }
  void main(){
    vec3 delta=mat3(worldFromCamera)*viewAt(st);
    float distanceToScene=min(length(delta),185.);
    vec3 ray=normalize(delta);
    float ds=distanceToScene/steps;
    vec3 stepRay=ray*ds;
    vec3 q=worldFromCamera[3].xyz+stepRay*jitter();
    vec3 qSun=(sunMatrix*vec4(q,1.)).xyz;
    vec3 stepSun=mat3(sunMatrix)*stepRay;
    float T=1.;
    vec3 scatter=vec3(0.);
    float phase=max(0.,dot(ray,sunDir));
    vec3 source=sunPower*sunTint*(.11+.55*pow(phase,8.)+.82*pow(phase,58.));
    for(int i=0;i<16;i++){
      if(float(i)>=steps)break;
      vec2 uv=q.xz*.0054+q.y*vec2(.004,-.002)+clock*vec2(.0013,-.0021);
      float field=texture2D(clouds,uv).r;
      float fine=texture2D(clouds,uv.yx*2.73+clock*.001).r;
      float d=density*(.27+1.08*field+.38*fine)*exp(-max(0.,q.y)*.076);
      vec2 toLobby=abs(q.xz-lobby);
      d*=mix(.05,1.,smoothstep(9.5,11.,max(toLobby.x,toLobby.y)));
      float opacity=1.-exp(-ds*d);
      vec3 light=fogColor*.77+source*sunlight(qSun);
      vec3 lamp=q-vec3(lobby.x,5.5,lobby.y+10.);
      light+=vec3(.23,1.,.87)*exp(-.062*dot(lamp,lamp));
      scatter+=light*(T*opacity);
      T*=1.-opacity;
      q+=stepRay;
      qSun+=stepSun;
    }
    gl_FragColor=vec4(scatter,T);
  }
`

// Compare nearby samples to a view-space tangent plane. A limited world-space
// radius stops distant backgrounds from darkening foreground silhouettes.
const composite =
  common +
  `
  uniform sampler2D source,smallGlow,largeGlow,mist;
  uniform float density,sunset;
  float occlusion(vec3 p){
    vec3 n=cross(dFdx(p),dFdy(p));
    n*=inversesqrt(max(1.e-16,dot(n,n)));
    if(p.z < -48. || dot(n,-p)<=0.)return 1.;
    float seed=jitter();
    vec2 dir=vec2(cos(seed*6.283),sin(seed*6.283));
    float amount=0.;
    float count=steps>.0?steps*.5+2.:6.;
    float radius=min(.7,-p.z*.17);
    float span=clamp(radius/(-2.*p.z*invProjection[1][1]*texel.y),3.,47.);
    for(int i=0;i<10;i++){
      if(float(i)>=count)break;
      float r=(float(i)+.65)/count;
      vec2 uv=st+floor(dir*(1.+span*r*r)+.5)*texel;
      vec3 delta=viewAt(uv)-p;
      float d2=dot(delta,delta);
      float horizon=dot(n,delta)*inversesqrt(d2+.00005);
      amount+=max(0.,horizon-.095)*(1.-smoothstep(.0,radius*radius,d2));
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    return 1.-min(.54,amount*(2.05/count))*(1.-smoothstep(27.,48.,-p.z));
  }
  void main(){
    vec3 color=texture2D(source,st).rgb;
    vec3 p=viewAt(st);
    float luma=dot(color,vec3(.2126,.7152,.0722));
    float ao=occlusion(p);
    color*=mix(ao,1.,smoothstep(.45,1.9,luma));
    if(density>0.){
      vec4 fog=texture2D(mist,st);
      // Bound low-resolution fog by the full-resolution surface depth.
      float limit=1.-exp(-density*length(p)*1.35);
      float factor=min(1.,limit/max(.00001,1.-fog.a));
      color=mix(color,color*fog.a+fog.rgb,factor);
    }
    vec3 bloom=texture2D(smallGlow,st).rgb*.64+texture2D(largeGlow,st).rgb*.82;
    color+=mix(.28,.50,night)*bloom;
    luma=dot(color,vec3(.2126,.7152,.0722));
    vec3 shade=mix(vec3(.94,1.,1.05),vec3(.84,1.,1.15),night);
    vec3 light=mix(vec3(1.035,1.01,.98),vec3(1.12,1.,.87),sunset*(1.-rain));
    color*=mix(shade,light,smoothstep(.035,.65,luma));
    color=mix(vec3(luma),color,1.085-.18*rain);
    color*=1.-.26*dot(st-.5,st-.5);
    gl_FragColor=vec4(max(vec3(0.),color),1.);
  }
`

// Detect high contrast diagonals in perceptual luminance and sample along the
// edge. Keep the output in linear HDR until the final display transform.
const resolve = `
  uniform sampler2D image;
  uniform vec2 texel;
  float luma(vec3 c){
    float y=dot(c,vec3(.299,.587,.114));
    return sqrt(y/(1.+y));
  }
  vec3 resolveEdge(){
    vec3 center=texture2D(image,st).rgb;
    float mid=luma(center);
    vec2 q=texel*.75;
    float a=luma(texture2D(image,st-q).rgb);
    float b=luma(texture2D(image,st+vec2(q.x,-q.y)).rgb);
    float c=luma(texture2D(image,st+vec2(-q.x,q.y)).rgb);
    float d=luma(texture2D(image,st+q).rgb);
    float low=min(mid,min(min(a,b),min(c,d)));
    float high=max(mid,max(max(a,b),max(c,d)));
    if(high-low<max(.037,.145*high))return center;
    vec2 axis=vec2(c+d-a-b,a+c-b-d);
    axis=clamp(axis/(min(abs(axis.x),abs(axis.y))+.02+.03*(a+b+c+d)),-5.,5.)*texel;
    vec3 inner=(texture2D(image,st-axis*.167).rgb+texture2D(image,st+axis*.167).rgb)*.5;
    vec3 outer=(texture2D(image,st-axis*.5).rgb+texture2D(image,st+axis*.5).rgb)*.25+inner*.5;
    float y=luma(outer);
    return mix(center,y<low||y>high?inner:outer,.88);
  }
  void main(){
    gl_FragColor=vec4(resolveEdge(),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function optics(renderer, scene, camera) {
  const hdr =
    renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
  const frame = buffer(true),
    haze = buffer(),
    graded = buffer()
  const glow = bloom()
  const sun = scene.children.find((o) => o.isDirectionalLight && o.castShadow)
  const field = new Uint8Array(128 * 128)
  for (let i = 0; i < field.length; i++) {
    const x = ((i % 128) * Math.PI) / 64,
      y = (Math.floor(i / 128) * Math.PI) / 64
    field[i] =
      125 +
      46 * Math.sin(5 * x - 6 * y) +
      31 * Math.cos(13 * x + 9 * y) +
      21 * Math.sin(22 * x - 18 * y) +
      17 * Math.cos(45 * y)
  }
  const clouds = new T.DataTexture(field, 128, 128, T.RedFormat)
  clouds.wrapS = clouds.wrapT = T.RepeatWrapping
  clouds.minFilter = clouds.magFilter = T.LinearFilter
  clouds.needsUpdate = true
  const u = {
    texel: value(new T.Vector2()),
    lobby: value(new T.Vector2()),
    source: value(frame.texture),
    depthBuffer: value(frame.depthTexture),
    clouds: value(clouds),
    invProjection: value(camera.projectionMatrixInverse),
    worldFromCamera: value(camera.matrixWorld),
    smallGlow: value(null),
    largeGlow: value(null),
    mist: value(haze.texture),
    clock: value(0),
    steps: value(8),
    density: value(0),
    sunDir: value(null),
    fogColor: value(null),
    night: value(0),
    rain: value(0),
    sunset: value(0),
    sunMatrix: value(sun?.shadow.matrix ?? new T.Matrix4()),
    sunMap: value(null),
    sunPower: value(0),
    sunTint: value(sun?.color ?? new T.Color()),
  }
  const scatter = pass(u, volume),
    grade = pass(u, composite),
    output = pass({ image: value(graded.texture), texel: u.texel }, resolve)
  const dims = new T.Vector2()
  return {
    hdr,
    dispose(){for(const t of [frame,haze,graded])t.dispose();glow.dispose();clouds.dispose();for(const q of [scatter,grade,output])q.material.dispose();},
    draw(quality, sky) {
      if (quality === 'Performance' || !hdr) {
        renderer.render(scene, camera)
        return
      }
      renderer.getDrawingBufferSize(dims)
      frame.setSize(dims.x, dims.y)
      renderer.setRenderTarget(frame)
      renderer.render(scene, camera)
      const { near, wide } = glow(renderer, frame)
      u.smallGlow.value = near
      u.largeGlow.value = wide
      u.texel.value.set(1 / dims.x, 1 / dims.y)
      u.clock.value = sky.seconds
      u.steps.value = quality === 'High' ? 16 : 8
      u.density.value =
        camera.position.y > 32 ? 0 : 0.0022 + 0.001 * sky.night + 0.003 * sky.rain + (sky.mist ?? 0) * 0.0045
      const b = {x:100000,z:100000}
      u.lobby.value.set(b.x, b.z)
      u.sunDir.value = sky.sunDir
      u.fogColor.value = sky.fog
      u.night.value = sky.night
      u.rain.value = sky.rain
      u.sunset.value = sky.sunset ?? 0
      u.sunMap.value = sun?.shadow.map?.texture ?? null
      u.sunPower.value = (sun?.intensity ?? 0) * 0.39
      if (u.density.value > 0) {
        haze.setSize(Math.ceil(dims.x / 2), Math.ceil(dims.y / 2))
        renderer.setRenderTarget(haze)
        scatter.render(renderer)
      }
      graded.setSize(dims.x, dims.y)
      renderer.setRenderTarget(graded)
      grade.render(renderer)
      renderer.setRenderTarget(null)
      output.render(renderer)
    },
  }
}
