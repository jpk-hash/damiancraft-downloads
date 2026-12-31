import * as T from 'three'

// Keep the physical maps aligned, with a second scale for seams and wet patches.
// One shader shared across every street and plaza.
export function finishes(surfaces) {
  const water = { value: 0 }
  for (const { mat } of surfaces) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.water = water
      shader.vertexShader =
        'varying vec2 groundPoint;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
       groundPoint=(modelMatrix*vec4(transformed,1.)).xz;
       #include <project_vertex>
     `,
        )
      shader.fragmentShader =
        'uniform float water; varying vec2 groundPoint;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
        #include <map_fragment>
        vec2 g=groundPoint;
        float broad=texture2D(map,g*.032+vec2(.12,.28)).g;
        float fine=texture2D(map,g*.716).g;
        float cut=texture2D(map,g*.106).g;
        float film=water*smoothstep(.05,.40,broad+.36*cut+water*.12-.1*fine);
        diffuseColor.rgb*=clamp(.88+broad*.44+fine*.32,.75,1.25)*(1.-water*.14-film*.26);
       `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.19*cut+.06*fine,.17,.99);
        roughnessFactor=mix(roughnessFactor,.095,film*.73);
       `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
        #include <normal_fragment_maps>
        vec2 grain=texture2D(normalMap,g*.724).xy-.5;
        vec3 grit=mat3(viewMatrix)*vec3(grain.x,0.,grain.y);
        normal=normalize(mix(normal,nonPerturbedNormal,.54*film)+grit*.24*(1.-film));
       `,
          )
    }
  }
  return (wet) => {
    water.value = wet
    for (const { mat, roughness } of surfaces) {
      mat.roughness = (roughness + 0.195) * (1 - 0.37 * wet)
      mat.normalScale.setScalar(0.56 - 0.16 * wet)
    }
  }
}

export function drivingLights(ride) {
  const pair = []
  for (const side of [-1, 1]) {
    const light = new T.SpotLight(0xfff2dc, 0, 36, 0.37, 0.5, 1.6)
    light.position.set(0.58 * side, 0.58, -2.35)
    light.target.position.set(side * 1.44, -0.35, -15)
    ride.add(light, light.target)
    pair.push(light)
  }
  const tail = new T.PointLight(0xff2814, 0, 3.6, 1.8)
  tail.position.set(0, 0.48, 2.5)
  ride.add(tail)
  return (sky, drive, brake, quality) => {
    const power =
      drive && quality !== 'Performance' ? Math.max(sky.night, 0.85 * sky.rain, sky.mist * 0.63) : 0
    for (const lamp of pair) lamp.intensity = power * 215
    tail.intensity = drive && brake ? 7 : power * 1.52
  }
}
