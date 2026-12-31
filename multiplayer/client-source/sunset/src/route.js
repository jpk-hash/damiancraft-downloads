// Build a road graph from the very same centrelines used to lay the asphalt.
// Distances and headings are in the game's XZ plane, with north at -Z.
const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
const cross = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)
function project(p, a, b) {
  const x = b.x - a.x,
    z = b.z - a.z
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z)))
  return { x: a.x + t * x, z: a.z + t * z }
}

function graph(roads) {
  const nodes = [],
    ids = new Map(),
    lines = []
  function node(p) {
    const key = Math.round(p.x * 1000) + ',' + Math.round(p.z * 1000)
    if (!ids.has(key)) {
      ids.set(key, nodes.length)
      nodes.push({ x: p.x, z: p.z, id: nodes.length, links: new Map() })
    }
    return nodes[ids.get(key)]
  }
  function link(a, b) {
    if (a === b) return
    const cost = distance(a, b)
    a.links.set(b, cost)
    b.links.set(a, cost)
  }
  for (const r of roads) {
    let a = node(r[0])
    for (let i = 1; i < r.length; i++) {
      if (i + 1 < r.length && Math.abs(cross(a, r[i], r[i + 1])) < 1e-7) continue
      const b = node(r[i])
      if (a === b) continue
      lines.push({
        a,
        b,
        cuts: new Set([a, b]),
        min: Math.min(a.x, b.x),
        max: Math.max(a.x, b.x),
        top: Math.min(a.z, b.z),
        bottom: Math.max(a.z, b.z),
      })
      a = b
    }
  }
  // Coastal streets curve between sample points. Intersect the actual segments,
  // including overlapping bridge and grid segments and short apron gaps.
  const join = 5
  lines.sort((a, b) => a.min - b.min)
  function snap(p, line) {
    const q = project(p, line.a, line.b)
    if (distance(p, q) > join) return
    const n = node(q)
    line.cuts.add(n)
    link(p, n)
  }
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i],
      { a, b } = s
    for (let j = i + 1; j < lines.length; j++) {
      const t = lines[j]
      if (t.min > s.max + join) break
      if (t.top > s.bottom + join || t.bottom < s.top - join) continue
      const { a: c, b: d } = t
      const ca = cross(c, d, a),
        cb = cross(c, d, b)
      if (Math.abs(ca - cb) > 1e-7 && ca * cb <= 0 && cross(a, b, c) * cross(a, b, d) <= 0) {
        const k = ca / (ca - cb)
        const cut = node({ x: a.x + k * (b.x - a.x), z: a.z + k * (b.z - a.z) })
        s.cuts.add(cut)
        t.cuts.add(cut)
      } else {
        snap(a, t)
        snap(b, t)
        snap(c, s)
        snap(d, s)
      }
    }
  }
  for (const { a, cuts } of lines) {
    const split = [...cuts].sort((u, v) => distance(a, u) - distance(a, v))
    for (let i = 1; i < split.length; i++) link(split[i - 1], split[i])
  }
  // Exclude isolated bits of coastal pavement from automatic routing.
  const seen = new Set()
  let main = []
  for (const n of nodes) {
    if (seen.has(n)) continue
    const component = [n]
    seen.add(n)
    for (const item of component)
      for (const p of item.links.keys())
        if (!seen.has(p)) {
          seen.add(p)
          component.push(p)
        }
    if (component.length > main.length) main = component
  }
  const edges = []
  for (const a of main) for (const b of a.links.keys()) if (a.id < b.id) edges.push({ a, b })
  return { nodes, edges }
}

// Reverse Dijkstra. A fixed destination needs just one search, even if a
// driver misses a turn and changes roads. Re-anchor the start as they drive.
function directions(nodes, stop) {
  const cost = new Float64Array(nodes.length).fill(Infinity)
  const next = new Array(nodes.length)
  const heap = []
  function offer(n, d, to) {
    if (cost[n.id] <= d) return
    cost[n.id] = d
    next[n.id] = to
    let i = heap.length
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (heap[parent].d <= d) break
      heap[i] = heap[parent]
      i = parent
    }
    heap[i] = { n, d }
  }
  const { a, b } = stop.edge
  offer(a, distance(a, stop), null)
  offer(b, distance(b, stop), null)
  while (heap.length) {
    const { n, d } = heap[0]
    const last = heap.pop()
    if (heap.length) {
      let i = 0
      while (i * 2 + 1 < heap.length) {
        let child = i * 2 + 1
        if (child + 1 < heap.length && heap[child + 1].d < heap[child].d) child++
        if (last.d <= heap[child].d) break
        heap[i] = heap[child]
        i = child
      }
      heap[i] = last
    }
    if (d !== cost[n.id]) continue
    for (const [p, length] of n.links) offer(p, d + length, n)
  }
  return { cost, next }
}

export function createRouter(roads) {
  const { nodes, edges } = graph(roads)
  function closest(p) {
    let best = Infinity,
      near
    for (const edge of edges) {
      const { a, b } = edge
      if (
        p.x < Math.min(a.x, b.x) - best ||
        p.x > Math.max(a.x, b.x) + best ||
        p.z < Math.min(a.z, b.z) - best ||
        p.z > Math.max(a.z, b.z) + best
      )
        continue
      const q = project(p, a, b)
      const d = distance(q, p)
      if (d < best) {
        best = d
        near = { ...q, edge }
      }
    }
    return near
  }
  let target, stop, tree
  function route(from, to) {
    const start = closest(from)
    if (!target || distance(to, target) > 1) {
      target = { x: to.x, z: to.z }
      stop = closest(to)
      tree = directions(nodes, stop)
    }
    const points = []
    function append(p) {
      if (!points.length || distance(points.at(-1), p) > 0.01) points.push({ x: p.x, z: p.z })
    }
    append(start)
    if (start.edge !== stop.edge) {
      const { a, b } = start.edge
      let n = distance(start, a) + tree.cost[a.id] < distance(start, b) + tree.cost[b.id] ? a : b
      while (n) {
        append(n)
        n = tree.next[n.id]
      }
    }
    append(stop)
    const approach = distance(from, start),
      walk = distance(to, stop)
    let length = approach + walk
    for (let i = 1; i < points.length; i++) length += distance(points[i - 1], points[i])
    return { points, length, approach, walk }
  }
  return { route, closest }
}
export const meters = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m')

export function guidance(route, yaw, drive) {
  const { points, approach, walk, length } = route
  if (approach > 16) return ['To road', approach]
  if (points.length < 2 || length - walk < 10) return [drive && walk > 8 ? 'Park' : 'Arrive', length]
  let traveled = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i]
    const segment = distance(a, b)
    const dx = b.x - a.x,
      dz = b.z - a.z
    if (drive && traveled === 0 && segment > 14 && -dx * Math.sin(yaw) - dz * Math.cos(yaw) < -0.72 * segment)
      return ['Turn around', length]
    traveled += segment
    if (i === points.length - 1 || traveled < 2) continue
    const c = points[i + 1]
    const dot = dx * (c.x - b.x) + dz * (c.z - b.z)
    const angle = Math.atan2(cross(a, b, c), dot)
    if (Math.abs(angle) > 0.78) return [angle > 0 ? 'Right' : 'Left', traveled]
  }
  return [drive && walk > 8 ? 'Park' : 'Ahead', traveled]
}
