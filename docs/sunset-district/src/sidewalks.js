// Use a small character pool for the sidewalks of the surrounding blocks.
// World time gives late joiners the same pedestrian routes.
import { land } from './island.js'
const paths = new Map()
function route(i, j) {
  const id = i * 100 + j
  if (paths.has(id)) return paths.get(id)
  const x = i * 128 + 64,
    z = j * 128 + 64
  const clear =
    !(Math.abs(x) < 128 && Math.abs(z) < 128) &&
    !(x > -1408 && x < -1024 && z > -128 && z < 512) &&
    [-57, 57].every((dx) => [-57, 57].every((dz) => land(x + dx, z + dz, 40)))
  const result = clear ? { x, z, seed: Math.abs(i * 337 + j * 137) } : null
  paths.set(id, result)
  return result
}
export function sidewalks(make) {
  const pool = []
  return function update(p, dt, seconds, night, active, quality, alarm) {
    let count = 0
    const ix = Math.floor(p.x / 128),
      iz = Math.floor(p.z / 128)
    const limit = quality === 'Performance' ? 7 : quality === 'High' ? 18 : 12
    if (active)
      for (let i = ix - 1; i <= ix + 1; i++)
        for (let j = iz - 1; j <= iz + 1; j++) {
          const path = route(i, j)
          if (!path) continue
          for (let n = 0; n < 8 && count < limit; n++) {
            if (n > 3 && night > 0.7) continue
            const sign = n % 2 ? -1 : 1
            const r = sign > 0 ? 55.5 : 56.45
            const speed = 1.03 + ((path.seed + n * 3) % 7) * 0.087
            const t = (seconds * speed + path.seed + n * 55) % (r * 8)
            const k = sign > 0 ? t : (r * 8 - t) % (r * 8)
            const side = Math.floor(k / (2 * r)),
              u = (k % (2 * r)) - r
            const x = path.x + [u, r, -u, -r][side],
              z = path.z + [-r, u, r, -u][side]
            if (Math.hypot(x - p.x, z - p.z) > 82) continue
            // The storefront actors handle this stretch of sidewalk during a heist.
            if (alarm && Math.abs(z - alarm.z - 12) < 2 && Math.abs(x - alarm.x) < 55) continue
            const a = (pool[count] ??= make('pedestrian', count + 12))
            count++
            a.visible = true
            a.position.set(x, 0.026, z)
            a.rotation.y = (-(side + 1) * Math.PI) / 2 + (sign < 0 ? Math.PI : 0)
            a.userData.update(dt, speed, seconds)
          }
        }
    for (let i = count; i < pool.length; i++) pool[i].visible = false
    return pool.slice(0, count)
  }
}
