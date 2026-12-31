import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { assetUrl } from './paths.js';

export function loadCityLighting(scene, sky) {
  const loader = new HDRLoader();
  loader.load(assetUrl('lighting/street-reflections.hdr'), texture => {
    texture.mapping = T.EquirectangularReflectionMapping;
    scene.userData.reflectionMap = texture;
    if (scene.userData.reflections) scene.environment = texture;
    scene.environmentRotation.y = -.93;
  }, undefined, error => console.warn('Environment reflections unavailable', error));
  loader.load(assetUrl('lighting/dusk-sky.hdr'), texture => {
    texture.mapping = T.EquirectangularReflectionMapping;
    sky.material.uniforms.duskMap.value = texture;
    sky.material.uniforms.hasDusk.value = 1;
  }, undefined, error => console.warn('Photographic sky unavailable', error));
}

export function createCinematicPasses(renderer, scene, camera) {
  if (!renderer.getContext().getExtension('EXT_color_buffer_float')) return null;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 256, 256, undefined, {
    radius: 2.15, distanceExponent: 1.85, thickness: 1.55, samples: 12, screenSpaceRadius: false,
  }, { radius: 3.9, samples: 12 });
  ao.blendIntensity = .61;
  composer.addPass(ao);
  const glow = new UnrealBloomPass(new T.Vector2(1, 1), .22, .39, 1.04);
  composer.addPass(glow);
  composer.addPass(new OutputPass());
  composer.addPass(new SMAAPass());
  return { composer, ao, glow };
}
