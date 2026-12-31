import * as T from 'three'
import { land } from './island.js'

// Local coordinates run from stern to bow along -Z. One instanced draw per vessel type.
export function harbor(scene) {
  const parts = [],
    transform = new T.Object3D()
  const ivory = 0xfff5df,
    navy = 0x182738,
    teak = 0x986039
  function part(x, y, z, w, h, d, c, a = 0, b = 0) {
    transform.position.set(x, y, z)
    transform.rotation.set(a, b, 0)
    transform.scale.set(w, h, d)
    transform.updateMatrix()
    parts.push({ matrix: transform.matrix.clone(), color: new T.Color(c) })
  }
  function group() {
    const m = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({ roughness: 0.45, metalness: 0.12 }),
      parts.length,
    )
    parts.forEach(({ matrix, color }, i) => {
      m.setMatrixAt(i, matrix)
      m.setColorAt(i, color)
    })
    parts.length = 0
    scene.add(m)
    return m
  }
  const yachts = []
  const positions = [
    [281, 38],
    [367, 102],
    [484, -136],
    [581, 97],
    [533, 225],
    [560, -209],
    [315, -122],
    [421, -81],
    [1370, 58],
    [-2029, -90],
  ]
  for (const [i, [x, z]] of positions.entries()) {
    const hull = [navy, ivory, 0x27545a][i % 3]
    part(0, 0.24, 1, 5.3, 1.8, 13, hull)
    part(0, 1.2, 0.7, 5.5, 0.2, 13.6, ivory)
    part(0, 1.36, 4.9, 5, 0.11, 5, teak)
    part(0, 2, -1, 4.7, 1.6, 8, ivory)
    part(0, 2.52, -1, 4.86, 0.92, 8.05, navy)
    part(0, 3.13, -0.8, 5.16, 0.36, 9.8, ivory)
    part(0, 3.61, -0.6, 3.3, 0.72, 4, navy)
    part(0, 4, -0.5, 3.58, 0.29, 4.58, ivory)
    part(0, 5.13, 0, 0.085, 2.34, 0.085, ivory)
    part(0, 5, 0, 2, 0.09, 0.1, ivory)
    for (let j = 0; j < 15; j++) {
      const w = 5.3 * (1 - Math.pow((j + 0.2) / 15, 1.6))
      part(0, 0.5, -5.6 - j * 0.31, w, 1.63, 0.36, hull)
      part(0, 1.34, -5.6 - j * 0.31, w + 0.12, 0.14, 0.36, ivory)
    }
    for (const side of [-1, 1]) {
      part(side * 2.64, 1.87, 0.72, 0.055, 0.05, 13.2, ivory)
      for (let j = 0; j <= 7; j++) part(side * 2.64, 1.59, 7 - j * 1.8, 0.047, 0.57, 0.047, ivory)
      for (let j = 0; j <= 4; j++)
        part(side * 2.66, 0.57, 2 - j * 1.37, 0.04, 0.36, 0.78, hull === ivory ? navy : 0x94b4ce)
    }
    const craft = group()
    craft.position.set(x, -1.6, z)
    craft.rotation.order = 'YXZ'
    craft.rotation.y = 1.12 + i * 1.47
    craft.scale.setScalar(0.65 + (i % 5) * 0.14)
    yachts.push(craft)
  }
  // Canvas cabanas and sun loungers on the bay-facing promenade.
  for (let i = 0; i < 10; i++) {
    const z = -95 + 20 * i,
      x = 172 + 0.0012 * z * z
    if (!land(x, z, 4)) continue
    const color = [0xef622d, 0x1b9eae, 0xffb63a][i % 3]
    part(x, 1.28, z, 0.09, 2.72, 0.09, teak)
    for (let k = -3; k <= 3; k++) {
      part(x, 2.55 - 0.075 * Math.abs(k), z + k * 0.53, 3.7, 0.1, 0.54, k % 2 ? ivory : color)
      for (const side of [-1, 1])
        part(
          x + 1.81 * side,
          2.37 - 0.075 * Math.abs(k),
          z + k * 0.53,
          0.08,
          0.35,
          0.54,
          k % 2 ? ivory : color,
        )
    }
    for (const s of [-1, 1]) {
      part(x, 0.24, z + s * 0.79, 2.25, 0.19, 0.88, ivory)
      part(x - 1.16, 0.46, z + s * 0.79, 0.17, 0.78, 0.88, color)
    }
  }
  const cabanas = group()
  return (x, z, t, height) => {
    cabanas.visible = height < 480 && Math.hypot(172 - x, z) < 700
    yachts.forEach((m, i) => {
      m.visible = height < 1100
      m.position.y = -1.6 + 0.066 * Math.sin(t * 1.52 + i * 2)
      m.rotation.x = 0.018 * Math.sin(t * 1.4 + i)
      m.rotation.z = 0.026 * Math.cos(t * 1.71 + i * 0.7)
    })
  }
}
