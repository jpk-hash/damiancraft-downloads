# Shared graphics pass

Uses the user's Sunset District rendering work as the starting point. Three.js
Pass and Reflector keep their MIT license. Compact PBR maps come from the supplied
CC0 Poly Haven pavement/asphalt images; credits ship with `docs/graphics-v1/`.

- Diffuse, normal and roughness textures on pavement and asphalt; physical surface
  materials and environment lighting.
- Real planar reflection targets on water or wet ground, updated every 2/4 frames
  on High/Balanced. Feathered alpha keeps wet patches from looking like mirrors.
- HDR emissive bloom, depth-based contact shading, half-resolution volumetric
  scattering and a final cinematic color transform, adapted from Sunset optics.
- Directional PCF shadows and local vehicle/weapon lights.
- Performance bypasses the post stack, reflection targets and shadow rendering.
  Balanced uses 8 fog steps; High uses 16. Pixel ratio is capped per preset.
  Software rendering and touch devices start on Performance; users can override.

`node tools/build-graphics.cjs` copies JavaScript from this directory. Runtime
textures and notices stay in `docs/graphics-v1/`. The old arcade simulation is
unchanged. New terrain and market structures stay clear of the movement course
or inside existing cover footprints. First-person viewmodels use a separate
render layer so they do not appear as floating geometry in planar reflections.
