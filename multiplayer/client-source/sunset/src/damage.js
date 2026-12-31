import * as T from 'three'
import { car } from './props.js'
const models = [
  { name: 'Coast', desc: 'Sport · 151 km/h', price: 0, paint: 0xff570c, max: 42 },
  { name: 'Ranger', desc: 'Armored · 130 km/h', price: 3500, paint: 0x467273, max: 36 },
  { name: 'Vela GT', desc: 'Track · 198 km/h', price: 7500, paint: 0x7926ea, max: 55 },
]
const cube = new T.BoxGeometry()
const metal = new T.MeshStandardMaterial({ color: 0x272e33, roughness: 0.36, metalness: 0.68 })
const alloy = new T.MeshStandardMaterial({ color: 0xa1b3bf, roughness: 0.31, metalness: 0.52 })
export function tune(ride, id = 0, wear = 0) {
  const prev = ride.userData.trim
  if (prev?.id === id && prev.wear === wear) return
  if (prev) {
    ride.remove(prev.g)
    ride.children[0].geometry.dispose()
  }
  const g = new T.Group()
  ride.add(g)
  const parts = []
  const part = (x, y, z, w, h, d, loss = 101, m = metal) => {
    const a = new T.Mesh(cube, m)
    a.position.set(x, y, z)
    a.scale.set(w, h, d)
    a.castShadow = true
    a.visible = wear < loss
    g.add(a)
    parts.push({ a, loss })
    return a
  }
  part(0, 0.186, -2.28, 1.74, 0.09, 0.14, 21)
  part(0, 0.205, 2.29, 1.78, 0.12, 0.1, 51)
  for (const s of [-1, 1]) {
    part(0.94 * s, 0.205, 0, 0.09, 0.15, 2.08, s > 0 ? 68 : 82)
    if (id === 2) {
      part(0.56 * s, 1.02, 1.92, 0.055, 0.39, 0.18, 42)
      part(0.95 * s, 1.25, 1.92, 0.05, 0.19, 0.34, 42)
    }
    if (id === 1) {
      part(0.55 * s, 1.65, 0.29, 0.06, 0.1, 1.8, 72)
      part(0.45 * s, 0.52, -2.32, 0.075, 0.62, 0.09, 45, alloy)
    }
  }
  if (id === 1) {
    part(0, 0.72, -2.39, 1.96, 0.13, 0.12, 45)
    part(0, 1.26, 1.06, 1.58, 0.65, 1.54, 101)
    part(0, 1.39, 1.84, 1.46, 0.32, 0.03, 62, alloy)
    for (const i of [-1, 1]) part(0, 1.69, 0.33 + i * 0.68, 1.39, 0.045, 0.08, 72, alloy)
  }
  if (id === 2) part(0, 1.22, 1.92, 1.95, 0.082, 0.28, 42)
  const body = ride.children[0]
  const original = car(models[id].paint).children[0].geometry
  body.geometry = original.clone()
  const pos = body.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const crush = (Math.max(0, Math.abs(z) - 1.39) * (z < 0 ? 0.68 : 0.43) * wear) / 100
    pos.setXYZ(
      i,
      x * (1 - 0.13 * crush),
      y +
        (id === 1 ? 0.14 + Math.max(0, y - 0.8) * 0.25 : 0) +
        crush * (0.22 + 0.17 * Math.cos(17 * z + 5 * x)),
      z - Math.sign(z) * crush,
    )
  }
  for (const tire of ride.children.slice(1, 5)) {
    tire.scale.setScalar(id === 1 ? 1.15 : 1)
    tire.position.y = id === 1 ? 0.41 : 0.359
  }
  pos.needsUpdate = true
  ride.userData.trim = { g, parts, id, wear }
}
export function damage({ scene, ride, progress, toast, fx, save }) {
  const debris = []
  const smoke = Array.from({ length: 8 }, (_, i) => {
    const puff = new T.Mesh(
      new T.IcosahedronGeometry(0.2, 1),
      new T.MeshBasicMaterial({ color: 0x35393c, transparent: true, depthWrite: false }),
    )
    puff.visible = false
    scene.add(puff)
    return puff
  })
  let time = 0
  const refresh = () => tune(ride, progress.model || 0, progress.damage || 0)
  refresh()
  function impact(v) {
    if (Math.abs(v) < 3) return
    const old = progress.damage || 0
    const d = (progress.damage = Math.min(
      100,
      old + Math.ceil(Math.abs(v) ** 1.27 * 0.58 * (progress.model === 1 ? 0.5 : 1)),
    ))
    for (const { a, loss } of ride.userData.trim.parts)
      if (loss > old && loss <= d) {
        const piece = a.clone()
        a.getWorldPosition(piece.position)
        piece.quaternion.copy(ride.quaternion)
        scene.add(piece)
        debris.push({
          piece,
          v: new T.Vector3(5 * Math.random() - 2.5, 3, Math.sign(v) * 2).applyQuaternion(ride.quaternion),
          t: 4,
        })
      }
    refresh()
    save()
    fx(140, 26, 0.36)
    toast(d === 100 ? 'Engine failing · G for roadside repair' : 'Impact · ' + (100 - d) + '% condition')
  }
  function repair(road = false) {
    progress.damage = road ? 45 : 0
    refresh()
    save()
    toast(road ? 'Patched up · Visit Redline for full repair' : 'Car restored')
  }
  function setModel(i) {
    if (i && !progress.owned?.includes(i)) (progress.owned ??= []).push(i)
    progress.model = i
    repair()
  }
  function update(dt) {
    time += dt
    for (const o of [...debris]) {
      o.t -= dt
      o.piece.position.addScaledVector(o.v, dt)
      o.v.y -= 11 * dt
      if (o.piece.position.y < 0.1) {
        o.piece.position.y = 0.1
        o.v.set(0, 0, 0)
        o.piece.rotation.z = 0
      } else o.piece.rotation.z += dt * 5
      if (o.t <= 0) {
        scene.remove(o.piece)
        debris.splice(debris.indexOf(o), 1)
      }
    }
    smoke.forEach((s, i) => {
      s.visible = ride.visible && progress.damage > 60
      if (!s.visible) return
      const age = (time * 0.82 + i / 8) % 1
      s.position
        .set(0.21 * Math.sin(i * 18), 0.84 + age * 2.1, -1.63 + age * age * 2.4)
        .applyQuaternion(ride.quaternion)
        .add(ride.position)
      s.scale.setScalar(0.45 + age * 2)
      s.material.opacity = 0.46 * (1 - age)
    })
  }
  function limit(boost) {
    const max = boost ? 62 : models[progress.model || 0].max + (progress.tuned ? 8 : 0)
    return Math.max(4, max * (1 - 0.0095 * (progress.damage || 0)))
  }
  return { models, repair, impact, update, setModel, limit }
}
