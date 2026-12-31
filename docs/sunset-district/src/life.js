import * as T from 'three'
import { shops } from './places.js'
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const lines = {
  child: ['Can we get pancakes?', 'I saw a yellow car in the window!'],
  parent: [
    'We’re picking up supplies before the rain.',
    'The kids love the arcade. Have you tried Quick Draw?',
  ],
  teen: ['Try the bridge at sunset. Best view in town.', 'The café gives out espresso. Good for a sprint.'],
  officer: ['Keep your speed down near the shops.', 'Have a safe night.'],
  rogue: ['Nothing to see here. Keep walking.', 'You didn’t see me, alright?'],
  pedestrian: [
    'My shift’s almost over.',
    'I’m saving for the Vela GT.',
    'Try the side streets if traffic gets bad.',
    'The island charms are worth collecting.',
  ],
}
const protectedRole = (a) => ['child', 'teen'].includes(a.userData.role)
export function life({ make, world, toast, fx, progress, prefs, $, camera, save, busted }) {
  let time = 0,
    heat = 0,
    lastCrime = -100,
    lastAttack = -20,
    talking,
    nearest,
    crowd = []
  const fallen = new Map()
  const group = ['parent', 'child', 'teen', 'pedestrian', 'officer', 'rogue', 'officer'].map((role, i) => {
    const a = make(role, 35 + i)
    a.visible = false
    return { a, role, goal: null, wait: 0, idx: i }
  })
  function say(a, line, voice = false) {
    talking = { a, line, end: time + 3 }
    a.userData.greeting = true
    if (voice && prefs.sound && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const phrase = new SpeechSynthesisUtterance(line)
      phrase.lang = 'en-US'
      phrase.pitch = protectedRole(a) ? 1.2 : 0.88 + (a.id % 5) * 0.06
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(phrase)
    }
  }
  function talk() {
    if (!nearest) return toast('Walk closer to someone to talk')
    const a = nearest,
      list = lines[a.userData.role] || lines.pedestrian
    say(a, heat ? 'Get away from here!' : list[(a.id + Math.floor(time / 3)) % list.length], true)
  }
  function offense(n) {
    heat = Math.min(5, heat + n)
    lastCrime = time
  }
  function knock(a, vx, vz, vy) {
    const p = a.position.clone()
    fallen.set(a, { p, vx, vz, vy, t: 0, origin: p.clone() })
    a.userData.falling = true
  }
  function shoot(origin, direction, range, power) {
    let victim = null
    for (const a of crowd) {
      if (fallen.has(a) || protectedRole(a) || !a.visible) continue
      const delta = a.position.clone().sub(origin)
      delta.y += 0.97
      const t = delta.dot(direction)
      if (t < 0 || t > range) continue
      const offset = delta.addScaledVector(direction, -t)
      if (Math.abs(offset.y) > 0.92 || Math.hypot(offset.x, offset.z) > 0.4) continue
      range = t
      victim = a
    }
    offense(victim?.userData.role === 'officer' ? 3 : 1)
    if (victim) {
      knock(victim, direction.x * power, direction.z * power, 2.1)
      return range
    }
    return null
  }
  function step(a, goal, speed, dt) {
    const p = a.position,
      x = goal.x - p.x,
      z = goal.z - p.z
    const len = Math.hypot(x, z)
    if (len < 0.18) return 0
    const stride = Math.min(len, speed * dt) / len
    a.rotation.y = Math.atan2(-x, -z)
    if (!world.solid(p.x + x * stride, p.z, 0.19)) p.x += x * stride
    if (!world.solid(p.x, p.z + z * stride, 0.19)) p.z += z * stride
    return speed
  }
  function update({ p, dt, drive, speed, yaw, extra, alarm, night }) {
    time += dt
    if (heat && time - lastCrime > 10) {
      heat--
      lastCrime = time - 5
    }
    const nearby = shops.filter((s) => dist(p, s) < 100).sort((a, b) => dist(p, a) - dist(p, b))
    const rogue = group[5].a
    // After dark the local patrol and the thief share a beat.
    if (night > 0.45 && !heat && group[4].shop && group[5].shop !== group[4].shop) {
      group[5].shop = group[4].shop
      group[5].a.position.set(group[4].shop.x - 4, 0.04, group[4].shop.z + 10)
    }
    for (const slot of group) {
      const { a, role, idx } = slot,
        cop = role === 'officer',
        family = idx < 3
      if (fallen.has(a)) continue
      const responding = cop && heat > 0
      if (!responding && slot.shop?.temporary) slot.shop = null
      if (
        !slot.shop ||
        (!responding && dist(p, slot.shop) > 110) ||
        (responding && dist(p, a.position) > 65)
      ) {
        slot.shop = nearby[family ? 0 : idx % Math.max(1, nearby.length)]
        if (!slot.shop && !responding) {
          a.visible = false
          continue
        }
        if (responding && !slot.shop)
          slot.shop = { x: Math.round(p.x / 128) * 128, z: p.z - 30, temporary: true }
        const { x, z } = slot.shop
        a.position.set(x + [-5, -4, -6, 3, 6, -7, 7][idx], 0.055, z + 9.8)
        if (responding && dist(p, a.position) > 50) {
          for (let k = 0; k < 16; k++) {
            const phi = k * 0.39 + idx
            const x = p.x + Math.sin(phi) * 23,
              z = p.z + Math.cos(phi) * 23
            if (!world.solid(x, z)) {
              a.position.set(x, 0.025, z)
              break
            }
          }
        }
        slot.phase = 0
        slot.wait = 0
      }
      a.visible = responding || night < 0.84 || !family
      if (!a.visible) continue
      const { x, z } = slot.shop
      const d = dist(p, a.position)
      let pace = 1.42,
        goal
      const danger = heat || (alarm && dist(alarm, a.position) < 60)
      a.userData.grab = false
      if (responding) {
        goal = p
        pace = 4.7 + heat * 0.3
        if (
          d < 2.55 &&
          time - lastAttack > 1.25 &&
          !drive &&
          !world.solid((p.x + a.position.x) / 2, (p.z + a.position.z) / 2, 0.15)
        ) {
          lastAttack = time
          say(a, 'Stop! Hands up!')
          const loss = Math.min(progress.armor || 0, 12)
          progress.armor = (progress.armor || 0) - loss
          progress.health = (progress.health ?? 100) - 12 + loss
          fx(120, 34, 0.18)
          if (progress.health <= 0) {
            progress.health = 100
            progress.cash = Math.max(0, progress.cash - 150)
            heat = 0
            busted()
            toast('Busted · Released here · Fine up to $150')
          }
          save()
        }
      } else if ((danger && d < 24) || (protectedRole(a) && drive && d < 9)) {
        const v = a.position
        pace = 5.6
        goal = { x: v.x + (v.x - p.x || 1), z: v.z + (v.z - p.z || 1) }
      } else if (cop && rogue.visible && dist(a.position, rogue.position) < 14 && night > 0.5) {
        goal = rogue.position
        pace = 2.9
        if (dist(a.position, goal) < 1.6) {
          if (group[5].wait < time) {
            group[5].wait = time + 4
            if (d < 13) say(a, 'Stop right there!')
          }
          pace = 0
        }
      } else if (role === 'rogue' || cop) {
        goal = { x: x + (slot.phase % 2 ? 10 : -10), z: z + 10 }
        if (dist(a.position, goal) < 0.3) slot.phase++
        if (
          role === 'rogue' &&
          night > 0.45 &&
          group[4].a.visible &&
          dist(a.position, group[4].a.position) < 12
        ) {
          pace = 2.5
          goal = { x: x + (a.position.x < group[4].a.position.x ? -12 : 12), z: z + 10 }
        }
        if (slot.wait > time) pace = 0
      } else {
        const lane = family ? [0, 0.59, -0.57][idx] : 0.32
        const aisle = [
          [lane, 9.8],
          [lane, 1.55 + idx * 0.37],
          [lane, 9.8],
          [idx === 3 ? 6 : -5 + idx, 9.8],
        ]
        const [dx, dz] = aisle[slot.phase]
        goal = { x: x + dx, z: z + dz }
        if (dist(a.position, goal) < 0.21) {
          if (!slot.wait) slot.wait = time + (slot.phase === 1 ? 5 : slot.phase === 3 ? 3 : 0.12)
          if (slot.wait <= time) {
            slot.wait = 0
            slot.phase = (slot.phase + 1) % 4
          }
          pace = 0
          a.userData.grab = slot.phase === 1 && slot.wait > time + 3
        }
      }
      a.userData.greeting = talking?.a === a && talking.end > time
      if (a.userData.greeting && !danger) {
        pace = 0
        a.rotation.y = Math.atan2(a.position.x - p.x, a.position.z - p.z)
      }
      if (pace) pace = step(a, goal, pace, dt)
      a.userData.update(dt, pace, time)
    }
    crowd = [...extra, ...group.map((s) => s.a)].filter((a) => a.visible)
    nearest = null
    for (const a of crowd) {
      if (fallen.has(a)) continue
      if (talking?.a !== a || time > talking.end) a.userData.greeting = false
      const d = dist(p, a.position)
      if (
        !drive &&
        d < 4 &&
        !world.solid((p.x + a.position.x) / 2, (p.z + a.position.z) / 2, 0.15) &&
        (!nearest || d < dist(nearest.position, p))
      )
        nearest = a
      if (!drive || Math.abs(speed) < 3 || d > 4 || protectedRole(a)) continue
      const dx = a.position.x - p.x,
        dz = a.position.z - p.z
      if (
        Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < 1.25 &&
        Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) < 2.55
      ) {
        const push = Math.sign(speed) * Math.min(13, Math.abs(speed) * 0.62)
        knock(a, -Math.sin(yaw) * push, -Math.cos(yaw) * push, Math.min(8, 2 + Math.abs(speed) * 0.23))
        offense(1)
        fx(90, 32, 0.16)
      }
    }
    for (const [a, f] of fallen) {
      f.t += dt
      if (!a.visible || f.t > 4) {
        a.rotation.x = a.rotation.z = 0
        a.userData.falling = false
        if (dist(a.position, f.p) < 0.1) a.position.copy(f.origin)
        fallen.delete(a)
        continue
      }
      if (f.p.y > 0) {
        f.vy -= 14 * dt
        f.p.y = Math.max(0, f.p.y + f.vy * dt)
        const x = f.p.x + dt * f.vx,
          z = f.p.z + dt * f.vz
        if (!world.solid(x, z, 0.15)) {
          f.p.x = x
          f.p.z = z
        }
      }
      a.position.copy(f.p)
      a.position.y += 0.24
      a.rotation.x = Math.min(Math.PI / 2, 0.12 + f.t * 4.5)
      a.rotation.z = 0.12 * Math.sin(f.t * 3)
    }
    const bubble = $('speech')
    bubble.hidden = true
    if (talking && time < talking.end && talking.a.visible) {
      const a = talking.a
      const v = a.position.clone()
      v.y += a.scale.y * 2.25
      v.project(camera)
      if (Math.abs(v.x) < 0.8 && Math.abs(v.y) < 0.85 && Math.abs(v.z) < 1) {
        bubble.hidden = false
        bubble.textContent = talking.line
        bubble.style.left = (v.x + 1) * 50 + '%'
        bubble.style.top = (1 - v.y) * 50 + '%'
      }
    }
    $('heat').textContent = heat ? '★'.repeat(heat) + '☆'.repeat(5 - heat) : ''
  }
  return { update, shoot, talk, near: () => !!nearest }
}
