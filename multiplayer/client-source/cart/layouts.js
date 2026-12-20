// The third coordinate marks an escalator to a new floor partway through the straight.
export const rises = 12
const plans = [
  [
    [-90, 74],
    [-90, -72, 1],
    [-28, -72],
    [-28, 21],
    [28, 21],
    [28, -72, 2],
    [92, -72],
    [92, 73, 1],
    [56, 73],
    [56, -5, 0],
    [-35, -5],
    [-35, 60],
    [85, 60],
  ],
  [
    [-96, 78],
    [-96, -72],
    [-6, -72, 1],
    [-6, 32],
    [87, 32, 2],
    [87, -68],
    [26, -68],
    [26, 76],
    [-67, 76, 1],
    [-67, -20, 0],
    [60, -20],
    [60, 53],
    [-25, 53],
  ],
  [
    [0, 80],
    [0, -64, 1],
    [88, -64],
    [88, 70],
    [38, 70],
    [38, -15, 2],
    [-88, -15],
    [-88, 67],
    [-36, 67],
    [-36, -70, 3],
    [82, -70],
    [82, 65],
    [0, 65],
  ],
  [
    [-96, 78],
    [-96, -58, 1],
    [0, -58],
    [0, 47],
    [90, 47],
    [90, -30, 2],
    [-84, -30],
    [-84, 34],
    [-32, 34],
    [-32, -72, 3],
    [58, -72],
    [58, 75, 2],
    [-92, 75],
  ],
  [
    [-92, 78],
    [-92, -70],
    [-45, -70],
    [-45, 18, 1],
    [8, 18],
    [8, -68],
    [92, -68, 2],
    [92, 72],
    [-85, 72, 1],
    [-85, -40],
    [-22, -40],
    [-22, 55, 0],
    [92, 55],
  ],
  [
    [-100, 76],
    [-100, -70, 1],
    [-32, -70],
    [-32, 55, 2],
    [28, 55],
    [28, -65],
    [92, -65],
    [92, 70, 3],
    [-80, 70],
    [-80, -48, 2],
    [0, -48],
    [0, 14, 1],
    [94, 14],
    [94, 70],
    [10, 70],
  ],
]
export function layout(index) {
  const pts = plans[index],
    nodes = [],
    links = [],
    runs = []
  let s = 0,
    a = 0,
    floor = 0
  let x = pts[0][0],
    z = pts[0][1]
  const add = (x, z, a) => {
    let p = nodes.at(-1)
    if (p) s += Math.hypot(x - p.x, z - p.z)
    nodes.push({ x, z, a, s })
  }
  add(x, z, 0)
  for (let i = 1; i < pts.length; i++) {
    let [u, v, dest] = pts[i],
      corner = i < pts.length - 1,
      r = corner ? 12 : 0
    let dx = Math.sign(u - x),
      dz = Math.sign(v - z)
    if (Math.abs(u - x) < 0.0001) dx = 0
    if (Math.abs(v - z) < 0.0001) dz = 0
    let len = Math.round(Math.hypot(x - u, z - v) - r),
      start = s
    for (let k = 1; k <= len; k++) add(x + dx * k, z + dz * k, a)
    x += dx * len
    z += dz * len
    runs.push({ start, end: s, from: floor, to: dest ?? floor })
    if (dest != null) {
      let mid =
        start +
        len *
          ({ '0,1': 0.42, '1,4': 0.72, '2,9': 0.29, '3,9': 0.31, '4,3': 0.68, '4,11': 0.29 }[
            index + ',' + i
          ] ?? 0.5)
      let half = Math.min(17, Math.floor((len - 10) / 2))
      links.push({ start: mid - half, end: mid + half, from: floor, to: dest })
      floor = dest
    }
    if (corner) {
      let [xx, zz] = pts[i + 1],
        sign = dx * Math.sign(zz - v) - dz * Math.sign(xx - u)
      let cx = x + r * sign * Math.cos(a),
        cz = z + r * sign * Math.sin(a)
      for (let j = 1; j <= 19; j++) {
        const b = a + (sign * j * Math.PI) / 38
        x = cx - r * sign * Math.cos(b)
        z = cz - r * sign * Math.sin(b)
        add(x, z, b)
      }
      x = Math.round(x)
      z = Math.round(z)
      a += (sign * Math.PI) / 2
    }
  }
  const pads = [],
    jumps = []
  for (let [i, run] of runs.entries()) {
    let len = run.end - run.start
    if (run.to !== run.from || len < 35) continue
    if (i % 3 === 1 && len > 52) jumps.push([run.start + len * 0.52, 2.46])
    else pads.push([run.start + len * 0.52, i % 2 ? 2.49 : -2.49])
  }
  const floors = 1 + Math.max(...links.map((r) => r.to))
  function height(t) {
    let n = 0
    for (let L of links) {
      if (t < L.start) break
      if (t < L.end) return rises * (L.from + ((L.to - L.from) * (t - L.start)) / (L.end - L.start))
      n = L.to
    }
    return n * rises
  }
  return { nodes, links, runs, pads, jumps, floors, height, length: s }
}
