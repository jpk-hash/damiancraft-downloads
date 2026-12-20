import * as T from 'three'
import { box, ball, cyl, rod, star, batch, white, ink, gold, pi, matte, flat } from './models.js'

// Make one shared model for each landmark used on this course.
export function landmarks(scene) {
  const cache = new Map()
  return function place(name, x, y, z, size = 1, yaw = 0, tilt = 0) {
    if (!cache.has(name)) {
      const p = new T.Group()
      const red = 0xff3048,
        teal = 0x0ed7d7,
        pink = 0xff32ae,
        orange = 0xff861a
      if (name === 'plane') {
        ball(p, white, 0, 0, 0, 0.38, 0.38, 1.63, 14)
        ball(p, 0x145692, 0, 0.13, 1.16, 0.28, 0.16, 0.28)
        for (let s of [-1, 1]) {
          box(p, 0x1775e9, 0.78 * s, 0, -0.17, 1.7, 0.12, 0.49).rotation.y = s * 0.35
          box(p, orange, 1.59 * s, 0.07, -0.46, 0.14, 0.25, 0.44)
          cyl(p, orange, s * 0.83, -0.19, -0.03, 0.17, 0.61).rotation.x = pi / 2
          cyl(p, ink, s * 0.83, -0.19, 0.28, 0.135, 0.028).rotation.x = pi / 2
          for (let j = 0; j < 6; j++)
            ball(p, ink, 0.37 * s, 0.06, j * 0.22 - 0.51, 0.046, 0.068, 0.073, 6)
        }
        box(p, orange, 0, 0.33, -1.29, 0.11, 0.85, 0.48).rotation.x = -0.44
        box(p, 0x165bde, 0, 0.09, -1.27, 1.28, 0.08, 0.34)
      } else if (name === 'penguin') {
        ball(p, ink, 0, -0.22, 0, 0.71, 0.86, 0.62)
        ball(p, ink, 0, 0.44, 0, 0.64, 0.63, 0.57)
        ball(p, white, 0, -0.32, 0.22, 0.59, 0.69, 0.48)
        for (let s of [-1, 1]) {
          ball(p, white, s * 0.21, 0.48, 0.39, 0.26, 0.31, 0.21)
          ball(p, ink, s * 0.2, 0.5, 0.59, 0.083, 0.118, 0.045)
          ball(p, white, s * 0.18, 0.54, 0.633, 0.025, 0.032, 0.02, 6)
          ball(p, orange, s * 0.33, -0.97, 0.18, 0.34, 0.14, 0.45)
          ball(p, ink, s * 0.73, -0.16, 0, 0.2, 0.51, 0.22).rotation.z = s * 0.65
        }
        ball(p, orange, 0, 0.31, 0.625, 0.18, 0.085, 0.15)
        cyl(p, red, 0, 0.02, 0, 0.71, 0.19)
        box(p, red, 0.28, -0.22, 0.68, 0.21, 0.49, 0.1).rotation.z = 0.23
        cyl(p, red, 0, 0.98, 0, 0.64, 0.52, 0.2)
        cyl(p, white, 0, 0.79, 0, 0.66, 0.14)
        ball(p, white, 0, 1.32, 0, 0.18)
      } else if (name === 'alien' || name === 'heart') {
        const sprite =
          name === 'alien'
            ? [
                '001000100',
                '000101000',
                '001111100',
                '011111110',
                '110111011',
                '111111111',
                '101111101',
                '101000101',
                '000110000',
              ]
            : [
                '011000110',
                '111101111',
                '111111111',
                '111111111',
                '011111110',
                '001111100',
                '000111000',
                '000010000',
              ]
        for (let j = 0; j < sprite.length; j++)
          for (let i = 0; i < 9; i++)
            if (sprite[j][i] === '1')
              box(
                p,
                name === 'heart' ? (i === 1 && j === 2 ? white : pink) : j < 5 ? 0x44fff5 : 0x4a94ff,
                (i - 4) * 0.235,
                (4 - j) * 0.235,
                0,
                0.235,
                0.235,
                0.32,
              )
      } else if (name === 'palm') {
        for (let i = 0; i < 6; i++)
          cyl(
            p,
            i % 2 ? 0x965119 : 0xc77a2d,
            0.08 * Math.sin(i * 0.7),
            i * 0.31 - 1,
            0,
            0.16,
            0.35,
            0.135,
            8,
          )
        for (let j = 0; j < 7; j++) {
          const a = (j * pi * 2) / 7
          for (let k = 0; k < 2; k++) {
            let d = k ? 1.05 : 0.42
            const b = box(
              p,
              j % 2 ? 0x77ce21 : 0x04ae58,
              d * Math.cos(a),
              k ? 0.5 : 0.74,
              -d * Math.sin(a),
              k ? 0.72 : 0.97,
              0.12,
              k ? 0.27 : 0.51,
            )
            b.rotation.set(0, a, k ? -0.74 : 0.13, 'YXZ')
          }
        }
        for (let j = -1; j <= 1; j++) ball(p, 0x965020, j * 0.23, 0.47, 0.21, 0.18, 0.19, 0.18, 7)
      } else if (name === 'umbrella') {
        cyl(p, 0xf7df9e, 0, -0.35, 0, 0.063, 2)
        for (let i = 0; i < 10; i++) {
          let a = (i * pi) / 5
          let cloth = new T.Mesh(new T.CylinderGeometry(0.018, 1.46, 0.63, 3, 1, true, a, pi / 5), matte)
          cloth.userData.tint = i % 2 ? white : orange
          cloth.position.y = 0.58
          p.add(cloth)
        }
        ball(p, red, 0, 0.9, 0, 0.104)
      } else if (name === 'sun') {
        ball(p, 0xffab00, 0, 0, 0, 0.84, 0.84, 0.46)
        for (let j = 0; j < 12; j++) {
          let a = (j * pi) / 6
          box(p, gold, 1.12 * Math.sin(a), 1.12 * Math.cos(a), 0, 0.13, 0.4, 0.19).rotation.z = -a
        }
        for (let s of [-1, 1]) box(p, ink, s * 0.34, 0.12, 0.412, 0.53, 0.34, 0.1).rotation.z = 0.13 * s
        box(p, ink, 0, 0.14, 0.434, 0.32, 0.07, 0.08)
        for (let j = -2; j <= 2; j++)
          box(p, ink, j * 0.102, -0.336 + 0.025 * j * j, 0.43, 0.122, 0.065, 0.075)
      } else if (name === 'bag') {
        box(p, 0xf66319, 0, 0, 0, 1.96, 1.51, 0.82, 0.14)
        for (let s of [-1, 1]) {
          box(p, ink, s * 0.59, 0, 0, 0.16, 1.56, 0.86)
          cyl(p, ink, s * 0.65, -0.8, 0, 0.15, 0.57).rotation.x = pi / 2
          box(p, ink, s * 0.32, 0.87, 0, 0.09, 0.31, 0.12)
        }
        box(p, ink, 0, 1, 0, 0.72, 0.13, 0.17)
        star(p, white, 0, 0, 0.43, 0.36)
      } else if (name === 'plant') {
        cyl(p, 0xff6142, 0, -0.53, 0, 0.4, 0.79, 0.58)
        cyl(p, 0xffb22c, 0, -0.19, 0, 0.61, 0.18)
        for (let i = -2; i <= 2; i++)
          ball(
            p,
            i % 2 ? 0x2ac550 : 0x00835a,
            i * 0.28,
            0.52 - Math.abs(i) * 0.12,
            (i % 2) * 0.13,
            0.24,
            0.85,
            0.25,
            7,
          ).rotation.z = -0.48 * i
      } else if (name === 'clock') {
        cyl(p, red, 0, 0, 0, 1, 0.32, 1, 32).rotation.x = pi / 2
        cyl(p, 0xffe696, 0, 0, 0.18, 0.91, 0.09, 0.91, 32).rotation.x = pi / 2
        for (let j = 0; j < 12; j++) {
          let a = (j * pi) / 6
          box(p, ink, 0.76 * Math.sin(a), 0.76 * Math.cos(a), 0.24, 0.04, 0.14, 0.04).rotation.z = -a
        }
        rod(p, ink, [0, 0, 0.26], [0.44, 0.46, 0.26], 0.044)
        rod(p, ink, [0, 0, 0.27], [-0.34, 0.07, 0.27], 0.064)
        ball(p, red, 0, 0, 0.32, 0.09)
      } else if (name === 'snow') {
        for (let i = 0; i < 6; i++) {
          const a = (i * pi) / 3
          rod(p, white, [0, 0, 0], [Math.sin(a), Math.cos(a), 0], 0.066, 5)
          for (let s of [-1, 1])
            rod(
              p,
              0x8affff,
              [0.55 * Math.sin(a), 0.55 * Math.cos(a), 0],
              [0.8 * Math.sin(a + s * 0.31), 0.8 * Math.cos(a + s * 0.31), 0],
              0.058,
              5,
            )
        }
      } else if (name === 'gift') {
        box(p, pink, 0, 0, 0, 1.62, 1.54, 1.62)
        box(p, 0xff598b, 0, 0.59, 0, 1.73, 0.34, 1.73)
        for (let j = 0; j < 2; j++) box(p, gold, 0, 0, 0, 0.26, 1.57, 1.76).rotation.y = (j * pi) / 2
        for (let s of [-1, 1]) ball(p, gold, s * 0.29, 0.93, 0, 0.41, 0.19, 0.15).rotation.z = s * 0.48
      } else if (name === 'fruit' || name === 'pear') {
        const apple = name === 'fruit'
        for (let s of [-1, 1]) ball(p, apple ? red : 0x8fda21, s * 0.24, -0.12, 0, 0.72, 0.83, 0.8)
        rod(p, 0x783414, [0, 0.43, 0], [0.13, 1.04, 0], 0.065)
        ball(p, 0x15993b, 0.44, 0.89, 0, 0.48, 0.18, 0.29).rotation.z = 0.44
        for (let s of [-1, 1]) {
          ball(p, ink, s * 0.32, -0.03, 0.797, 0.078, 0.13, 0.055, 7)
          ball(p, white, s * 0.32, -0.002, 0.85, 0.025, 0.036, 0.02, 6)
        }
        for (let j = -2; j <= 2; j++)
          box(p, ink, j * 0.08, -0.37 + 0.025 * j * j, 0.767, 0.085, 0.06, 0.067)
      }
      batch(p, ['heart', 'alien', 'snow'].includes(name) ? flat : matte)
      cache.set(name, p)
    }
    const m = cache.get(name).clone()
    m.position.set(x, y, z)
    m.rotation.set(0, yaw, tilt, 'YXZ')
    m.scale.setScalar(size)
    scene.add(m)
    return m
  }
}
