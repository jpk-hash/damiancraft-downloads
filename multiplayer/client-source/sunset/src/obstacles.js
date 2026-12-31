// Hash each footprint into every occupied 16 m tile. The vehicle controller
// samples a line of overlapping discs, including both bumpers, every substep.
export function roadside() {
  const cells = new Map()
  const key = (i, j) => i * 65536 + j
  const tile = (a) => Math.floor(a / 16)
  function add(x, z, w, d = w, angle = 0) {
    const sideways = Math.abs(Math.sin(angle)) > 0.5
    const box = { x, z, w: sideways ? d : w, d: sideways ? w : d }
    for (let i = tile(x - box.w); i <= tile(x + box.w); i++)
      for (let j = tile(z - box.d); j <= tile(z + box.d); j++) {
        const id = key(i, j)
        if (!cells.has(id)) cells.set(id, [])
        cells.get(id).push(box)
      }
  }
  function solid(x, z, r = 0.32) {
    for (let i = tile(x - r); i <= tile(x + r); i++)
      for (let j = tile(z - r); j <= tile(z + r); j++) {
        const local = cells.get(key(i, j))
        if (!local) continue
        for (const b of local) {
          const dx = Math.max(0, Math.abs(x - b.x) - b.w),
            dz = Math.max(0, Math.abs(z - b.z) - b.d)
          if (dx * dx + dz * dz <= r * r) return true
        }
      }
    return false
  }
  return { add, solid }
}
