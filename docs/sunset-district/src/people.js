import * as THREE from 'three'

// All body and clothing sections share one skinned mesh. Dimensions in metres.
const fabric = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
const models = new Map()
const tau = 2 * Math.PI

function tailor(role, seed) {
  const positions = [],
    colors = [],
    indices = [],
    joints = [],
    weights = [],
    rig = []
  let active = 0
  function joint(parent, x, y, z = 0) {
    active = rig.length
    rig.push({ parent, x, y, z })
    return active
  }
  function vertex(x, y, z, tint, factor, blend = 0) {
    positions.push(x, y, z)
    colors.push(tint.r * factor, tint.g * factor, tint.b * factor)
    joints.push(active, rig[active].parent ?? 0, 0, 0)
    weights.push(1 - blend, blend, 0, 0)
  }
  // Cross-sections: height, half width, depth, center x/z, parent weight.
  function form(color, rows, n = 16, ripple = 0) {
    const tint = new THREE.Color(color)
    const start = positions.length / 3
    rows.forEach(([y, w, d, x = 0, z = 0, mix = 0], r) => {
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          f = ripple * (0.6 * Math.cos(a * 7 + r * 0.5) + 0.4 * Math.sin(a * 3 - r * 2))
        vertex(x + w * Math.sin(a) * (1 + f), y, z - d * Math.cos(a) * (1 + f), tint, 1 + f * 1.7, mix)
        const p = start + r * n + i,
          q = start + r * n + ((i + 1) % n)
        if (r) indices.push(p - n, p, q - n, p, q, q - n)
      }
    })
    // End caps, wound outwards.
    const end = start + (rows.length - 1) * n
    for (let i = 1; i < n - 1; i++) indices.push(start, start + i, start + i + 1, end, end + i + 1, end + i)
  }
  function oval(c, x, y, z, w, h, d, n = 10) {
    const sections = []
    for (let j = -3; j <= 3; j++) {
      const a = (j * Math.PI) / 6
      sections.push([y + h * Math.sin(a), w * Math.cos(a), d * Math.cos(a), x, z])
    }
    form(c, sections, n)
  }
  function line(c, x, y, z, u, v, w, r) {
    const dir = new THREE.Vector3(u - x, v - y, w - z).normalize()
    const side = new THREE.Vector3()
    side
      .crossVectors(dir, Math.abs(dir.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0))
      .normalize()
    const fwd = dir.clone().cross(side)
    const start = positions.length / 3,
      tint = new THREE.Color(c)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6,
        off = side
          .clone()
          .multiplyScalar(r * Math.cos(a))
          .addScaledVector(fwd, r * Math.sin(a))
      vertex(x + off.x, y + off.y, z + off.z, tint, 1)
      vertex(u + off.x, v + off.y, w + off.z, tint, 1)
      const p = start + i * 2,
        q = start + ((i + 1) % 6) * 2
      indices.push(p, q, p + 1, q, q + 1, p + 1)
    }
  }
  const chief = role === 'architect',
    crew = role === 'builder',
    hero = role === 'player',
    visitor = role === 'remote'
  const officer = role === 'officer',
    rogue = role === 'rogue',
    child = role === 'child',
    teen = role === 'teen',
    parent = role === 'parent'
  const local = role === 'pedestrian' || parent || teen || child,
    casual = local && seed % 2 === 1
  const sunglasses = chief || rogue || (local && !child && seed % 3 === 0)
  const skin = [0xb67452, 0x81472f, 0xd0926e, 0x96573b, 0x633528][seed % 5]
  const hair = [0x211919, 0x1b1513, 0x49342c, 0x271d1c, 0x1e1412][seed % 5]
  const dark = 0x171922,
    leather = 0x442f22,
    white = 0xf2f0e6
  const jacket = officer
    ? 0x18324e
    : rogue
      ? 0x913631
      : child
        ? 0xf9bf38
        : teen
          ? 0x4271a2
          : parent
            ? 0x19a394
            : crew
              ? 0xef7821
              : chief
                ? 0x246e76
                : hero
                  ? 0x273140
                  : [0x873e35, 0x24596a, 0x7f7658, 0x516d58, 0x7a5473, 0x876042][seed % 6]
  const denim = officer
    ? 0x1d2a3b
    : rogue
      ? 0x222127
      : teen
        ? 0x6e8797
        : parent
          ? 0xc6a489
          : chief
            ? 0x715b43
            : crew
              ? 0x334357
              : hero
                ? 0x252835
                : 0x303343
  const trim = crew ? 0xe9e8b1 : chief ? 0xe5c993 : 0xf7b346
  const sleeve = crew ? 0x474850 : jacket
  const bone = {}
  const pelvis = (bone.pelvis = joint(null, 0, 0.943))
  form(
    denim,
    [
      [0.867, 0.144, 0.09, 0, 0.007],
      [0.932, 0.174, 0.115, 0, 0.015],
      [1.044, 0.158, 0.108],
    ],
    18,
  )
  form(dark, [
    [1.005, 0.165, 0.116],
    [1.04, 0.165, 0.116],
  ])
  const chest = (bone.chest = joint(pelvis, 0, 1.06))
  form(white, [
    [0.997, 0.178, 0.125, 0, 0, 0.9],
    [1.076, 0.174, 0.122, 0, 0, 0.35],
    [1.39, 0.205, 0.14],
    [1.517, 0.1, 0.09],
  ])
  form(
    jacket,
    [
      [1.036, 0.179, 0.127, 0, 0, 0.65],
      [1.071, 0.185, 0.13, 0, 0.002, 0.4],
      [1.09, 0.2, 0.142],
      [1.124, 0.198, 0.14],
      [1.15, 0.195, 0.135],
      [1.188, 0.198, 0.136],
      [1.25, 0.202, 0.139],
      [1.32, 0.206, 0.146],
      [1.397, 0.225, 0.154],
      [1.455, 0.238, 0.142],
      [1.496, 0.2, 0.124],
      [1.535, 0.109, 0.1],
    ],
    24,
    0.031,
  )
  form(
    dark,
    [
      [1.025, 0.18, 0.13, 0, 0, 0.6],
      [1.074, 0.19, 0.136, 0, 0, 0.4],
    ],
    24,
    0.015,
  )
  form(skin, [
    [1.48, 0.075, 0.073],
    [1.57, 0.062, 0.066],
    [1.636, 0.069, 0.073],
  ])
  form(
    dark,
    [
      [1.495, 0.126, 0.118],
      [1.542, 0.108, 0.101],
      [1.563, 0.103, 0.092],
    ],
    20,
    0.03,
  )
  form(white, [
    [1.297, 0.003, 0.014, 0, -0.131],
    [1.398, 0.033, 0.024, 0, -0.135],
    [1.532, 0.066, 0.03, 0, -0.107],
  ])
  for (const s of [-1, 1]) {
    line(dark, 0, 1.297, -0.146, 0.067 * s, 1.531, -0.119, 0.008)
    line(dark, 0.076 * s, 1.113, -0.131, 0.158 * s, 1.217, -0.084, 0.008)
    line(jacket, 0.172 * s, 1.117, 0.067, 0.18 * s, 1.31, 0.082, 0.006)
  }
  line(0x888885, 0, 1.064, -0.14, 0, 1.303, -0.146, 0.003)
  if (officer) {
    // Duty belt, badge, two flap pockets, shoulder radio and reflective chevrons.
    form(
      dark,
      [
        [0.977, 0.185, 0.132],
        [1.068, 0.188, 0.135],
      ],
      20,
    )
    for (const s of [-1, 1]) {
      form(
        0x273446,
        [
          [0.936, 0.052, 0.044, s * 0.163, 0.046],
          [1.05, 0.054, 0.042, s * 0.163, 0.046],
        ],
        8,
      )
      form(
        0x132233,
        [
          [1.25, 0.055, 0.017, s * 0.095, -0.126],
          [1.342, 0.059, 0.018, s * 0.095, -0.14],
        ],
        8,
      )
      line(0x6387a4, s * 0.046, 1.332, -0.155, s * 0.144, 1.332, -0.148, 0.005)
      line(0x89b2cb, s * 0.055, 1.358, 0.152, s * 0.145, 1.358, 0.126, 0.012)
      line(0x89b2cb, s * 0.145, 1.358, 0.126, s * 0.186, 1.409, 0.087, 0.012)
      line(dark, s * 0.081, 1.514, -0.087, s * 0.203, 1.48, -0.048, 0.017)
      oval(trim, s * 0.112, 1.51, -0.068, 0.011, 0.007, 0.008)
    }
    oval(trim, 0.097, 1.404, -0.153, 0.031, 0.036, 0.008, 12)
    oval(0x314561, 0.097, 1.404, -0.161, 0.015, 0.017, 0.004, 10)
    line(white, -0.126, 1.385, -0.148, -0.061, 1.385, -0.156, 0.009)
    line(dark, -0.165, 1.458, -0.096, -0.116, 1.3, -0.152, 0.015)
    line(dark, -0.117, 1.323, -0.154, -0.117, 1.261, -0.154, 0.032)
    line(0xb6bdd7, -0.134, 1.309, -0.183, -0.1, 1.309, -0.183, 0.006)
    line(0x5591dc, -0.126, 1.285, -0.184, -0.112, 1.285, -0.184, 0.005)
    line(white, -0.039, 1.358, 0.161, 0.039, 1.358, 0.161, 0.013)
  } else if (rogue) {
    form(
      dark,
      [
        [1.435, 0.186, 0.107, 0, 0.062],
        [1.535, 0.175, 0.126, 0, 0.054],
        [1.612, 0.14, 0.115, 0, 0.046],
      ],
      16,
      0.05,
    )
    for (const s of [-1, 1]) {
      line(white, s * 0.05, 1.51, -0.126, s * 0.069, 1.293, -0.149, 0.005)
      line(0xffd593, s * 0.074, 1.501, 0.108, 0, 1.293, 0.16, 0.012)
    }
    oval(0xf6c15b, 0, 1.32, -0.157, 0.028, 0.03, 0.009)
  } else if (teen || child) {
    // Curved school satchel with front pocket and two shoulder straps.
    const color = child ? 0xd85534 : 0x172941
    form(
      color,
      [
        [1.061, 0.137, 0.058, 0, 0.165],
        [1.09, 0.174, 0.066, 0, 0.166],
        [1.382, 0.164, 0.081, 0, 0.168],
        [1.459, 0.11, 0.041, 0, 0.162],
      ],
      16,
      0.018,
    )
    form(
      color,
      [
        [1.116, 0.126, 0.036, 0, 0.24],
        [1.237, 0.124, 0.035, 0, 0.249],
      ],
      12,
    )
    line(white, -0.087, 1.237, 0.269, 0.087, 1.237, 0.269, 0.006)
    for (const s of [-1, 1]) {
      line(color, s * 0.109, 1.499, 0.067, s * 0.146, 1.41, 0.174, 0.023)
      line(color, s * 0.109, 1.499, 0.067, s * 0.13, 1.497, -0.089, 0.022)
      line(color, s * 0.13, 1.497, -0.089, s * 0.14, 1.136, -0.122, 0.022)
    }
  } else if (crew) {
    for (const s of [-1, 1]) {
      line(trim, s * 0.12, 1.085, 0.116, s * 0.126, 1.39, 0.133, 0.023)
      line(trim, s * 0.126, 1.39, 0.133, s * 0.126, 1.486, 0.111, 0.023)
      line(trim, s * 0.12, 1.085, -0.116, s * 0.126, 1.39, -0.133, 0.023)
      line(trim, s * 0.126, 1.39, -0.133, s * 0.126, 1.486, -0.111, 0.023)
    }
    form(
      trim,
      [
        [1.151, 0.207, 0.15],
        [1.198, 0.21, 0.151],
      ],
      24,
    )
    form(leather, [
      [1.005, 0.191, 0.148],
      [1.064, 0.192, 0.145],
    ])
    for (const s of [-1, 1])
      form(
        leather,
        [
          [0.88, 0.055, 0.055, s * 0.167, 0.098],
          [1.042, 0.072, 0.057, s * 0.167, 0.098],
        ],
        7,
      )
  } else if (chief) {
    for (const s of [-1, 1]) {
      line(leather, s * 0.135, 1.483, 0.108, s * 0.14, 1.392, 0.13, 0.017)
      line(leather, s * 0.14, 1.392, 0.13, s * 0.14, 1.13, 0.113, 0.017)
      line(leather, s * 0.135, 1.483, -0.108, s * 0.14, 1.392, -0.13, 0.017)
      line(leather, s * 0.14, 1.392, -0.13, s * 0.14, 1.13, -0.113, 0.017)
    }
    line(white, -0.144, 1.016, 0.143, 0.138, 1.535, 0.154, 0.045)
    line(0x367394, -0.021, 1.238, 0.148, 0.004, 1.28, 0.151, 0.048)
    for (const s of [-1, 1]) line(0xcba455, s * 0.14, 1.394, -0.135, s * 0.14, 1.377, -0.135, 0.019)
  } else if (hero || visitor) {
    // Embroidered sunset and wave motif
    oval(trim, 0, 1.366, 0.155, 0.056, 0.055, 0.008, 20)
    for (let i = 0; i < 4; i++)
      line(jacket, -0.061, 1.365 - 0.011 * i, 0.163, 0.061, 1.365 - 0.011 * i, 0.163, 0.003)
    for (let i = 0; i < 3; i++) {
      line(white, -0.081, 1.313 - 0.013 * i, 0.148, -0.012, 1.328 - 0.013 * i, 0.158, 0.0032)
      line(white, -0.012, 1.328 - 0.013 * i, 0.158, 0.079, 1.311 - 0.013 * i, 0.148, 0.0032)
    }
    for (let i = -5; i < 5; i++) {
      const z = (j) => 0.154 * Math.sqrt(1 - (j * 0.165) ** 2)
      line(0x151b24, i * 0.038, 1.434, z(i), (i + 1) * 0.038, 1.434, z(i + 1), 0.003)
    }
  }
  const headStart = positions.length
  bone.head = joint(chest, 0, 1.564)
  form(
    skin,
    [
      [1.561, 0.025, 0.024, 0, -0.066],
      [1.569, 0.05, 0.055, 0, -0.042],
      [1.582, 0.066, 0.068, 0, -0.034],
      [1.627, 0.082, 0.095, 0, -0.012],
      [1.666, 0.088, 0.098, 0, -0.01],
      [1.697, 0.089, 0.105],
      [1.728, 0.089, 0.108],
      [1.772, 0.075, 0.092],
      [1.799, 0.041, 0.063],
    ],
    20,
  )
  form(
    skin,
    [
      [1.627, 0.011, 0.013, 0, -0.106],
      [1.636, 0.017, 0.02, 0, -0.108],
      [1.644, 0.012, 0.016, 0, -0.108],
      [1.675, 0.009, 0.011, 0, -0.102],
    ],
    12,
  )
  if (hero || crew || visitor) {
    form(
      0x54362c,
      [
        [1.557, 0.033, 0.037, 0, -0.061],
        [1.568, 0.056, 0.057, 0, -0.048],
        [1.58, 0.07, 0.071, 0, -0.035],
        [1.593, 0.077, 0.069, 0, -0.026],
        [1.61, 0.082, 0.07, 0, -0.017],
      ],
      18,
    )
  }
  line(0x743e31, -0.021, 1.606, -0.106, 0.021, 1.606, -0.106, 0.0024)
  oval(skin, 0, 1.601, -0.102, 0.019, 0.004, 0.006)
  for (const s of [-1, 1]) {
    oval(skin, s * 0.089, 1.648, 0.002, 0.014, 0.025, 0.017)
    oval(0xdbcebd, s * 0.034, 1.666, -0.1, 0.015, 0.005, 0.005, 8)
    oval(hair, s * 0.034, 1.666, -0.105, 0.005, 0.005, 0.003, 8)
    line(hair, s * 0.014, 1.682, -0.108, s * 0.054, 1.684, -0.09, 0.004)
    if (sunglasses) {
      oval(0x1a3340, s * 0.039, 1.665, -0.11, 0.036, 0.021, 0.009)
      line(dark, s * 0.069, 1.666, -0.11, s * 0.092, 1.67, 0, 0.004)
    }
  }
  if (sunglasses) line(dark, -0.015, 1.665, -0.117, 0.015, 1.665, -0.117, 0.005)
  form(
    hair,
    [
      [1.586, 0.056, 0.04, 0, 0.048],
      [1.624, 0.086, 0.059, 0, 0.051],
      [1.683, 0.094, 0.093, 0, 0.023],
      [1.721, 0.096, 0.112],
      [1.785, 0.087, 0.103],
      [1.812, 0.03, 0.043],
    ],
    20,
    0.027,
  )
  if (officer || rogue) {
    const cap = officer ? 0x17263b : 0x212129
    form(
      cap,
      [
        [1.699, 0.106, 0.122],
        [1.753, 0.114, 0.124],
        [1.798, 0.097, 0.118],
        [1.826, 0.042, 0.07],
      ],
      18,
      0.024,
    )
    if (officer) {
      oval(dark, 0, 1.706, -0.126, 0.1, 0.009, 0.071, 18)
      oval(trim, 0, 1.75, -0.126, 0.021, 0.023, 0.006)
      for (const s of [-1, 1]) line(trim, s * 0.06, 1.718, -0.103, s * 0.103, 1.718, -0.031, 0.005)
    } else
      form(
        0x343340,
        [
          [1.679, 0.109, 0.119],
          [1.718, 0.113, 0.13],
        ],
        16,
        0.033,
      )
  } else if (chief || crew) {
    const color = chief ? white : 0xffb71e
    form(
      color,
      [
        [1.702, 0.109, 0.136, 0, -0.013],
        [1.715, 0.11, 0.14, 0, -0.013],
        [1.719, 0.102, 0.12],
        [1.769, 0.104, 0.123],
        [1.811, 0.075, 0.095],
        [1.821, 0.034, 0.063],
      ],
      20,
    )
    form(
      color,
      [
        [1.809, 0.024, 0.1],
        [1.822, 0.024, 0.075],
        [1.828, 0.022, 0.065],
      ],
      8,
    )
    for (const s of [-1, 1]) line(0x474747, s * 0.108, 1.712, -0.032, s * 0.108, 1.712, 0.029, 0.005)
  } else if (casual) {
    oval(hair, 0, 1.688, 0.083, 0.09, 0.107, 0.058, 14)
    oval(hair, 0, 1.699, 0.149, 0.054, 0.06, 0.06, 12)
    if (seed % 3 === 1)
      form(
        hair,
        [
          [1.458, 0.025, 0.025, 0, 0.174],
          [1.54, 0.055, 0.052, 0, 0.158],
          [1.69, 0.036, 0.042, 0, 0.145],
        ],
        12,
        0.07,
      )
  } else if (local) {
    form(
      dark,
      [
        [1.702, 0.101, 0.123],
        [1.737, 0.106, 0.122],
        [1.791, 0.087, 0.11],
        [1.815, 0.038, 0.044],
      ],
      16,
    )
    oval(jacket, 0, 1.704, -0.127, 0.096, 0.011, 0.069, 14)
  } else {
    for (let i = 0; i < 15; i++) {
      const a = (tau * i) / 15
      oval(
        hair,
        0.061 * Math.sin(a),
        1.751 + 0.009 * Math.sin(a * 4),
        -0.078 * Math.cos(a),
        0.039,
        0.044,
        0.044,
        8,
      )
    }
    oval(hair, -0.013, 1.778, -0.018, 0.08, 0.043, 0.1, 12)
  }
  for (let i = headStart; i < positions.length; i += 3) {
    if (child) positions[i + 1] = 1.565 + (positions[i + 1] - 1.565) * 1.18
    positions[i] *= child ? 1.25 : 1.058
    positions[i + 2] *= child ? 1.24 : 1.05
  }
  bone.limbs = []
  for (const s of [-1, 1]) {
    const pair = { s }
    bone.limbs.push(pair)
    const x = 0.093 * s
    const thigh = (pair.thigh = joint(pelvis, x, 0.943))
    form(
      denim,
      [
        [0.469, 0.048, 0.056, x],
        [0.491, 0.066, 0.072, x],
        [0.519, 0.07, 0.074, x],
        [0.551, 0.065, 0.075, x],
        [0.59, 0.072, 0.076, x],
        [0.687, 0.082, 0.089, x],
        [0.802, 0.092, 0.104, x],
        [0.902, 0.095, 0.111, x, 0.009, 0.38],
        [0.974, 0.081, 0.079, x, 0, 0.88],
      ],
      14,
      0.052,
    )
    line(dark, x + s * 0.071, 0.577, 0, x + s * 0.092, 0.874, 0.012, 0.003)
    const shin = (pair.shin = joint(thigh, x, 0.5))
    form(
      denim,
      [
        [0.122, 0.056, 0.063, x],
        [0.158, 0.065, 0.068, x],
        [0.19, 0.054, 0.056, x],
        [0.215, 0.06, 0.063, x],
        [0.24, 0.053, 0.056, x],
        [0.351, 0.063, 0.077, x, 0.016],
        [0.413, 0.066, 0.075, x, 0.016],
        [0.458, 0.061, 0.067, x],
        [0.504, 0.066, 0.075, x, 0, 0.57],
        [0.543, 0.052, 0.057, x, 0, 1],
      ],
      14,
      0.057,
    )
    pair.foot = joint(shin, x, 0.089)
    const shoe = crew ? leather : dark
    form(
      shoe,
      [
        [0.024, 0.068, 0.146, x, -0.057],
        [0.059, 0.069, 0.147, x, -0.057],
        [0.079, 0.067, 0.134, x, -0.047],
        [0.106, 0.063, 0.095, x, -0.017],
        [0.149, 0.06, 0.076, x, 0.004],
      ],
      16,
    )
    form(
      crew ? dark : white,
      [
        [0.001, 0.066, 0.14, x, -0.055],
        [0.013, 0.071, 0.149, x, -0.057],
        [0.035, 0.07, 0.149, x, -0.057],
      ],
      16,
    )
    for (let i = 0; i < 4; i++)
      line(
        white,
        x - 0.034,
        0.084 + i * 0.008,
        -0.135 + i * 0.018,
        x + 0.034,
        0.084 + i * 0.008,
        -0.135 + i * 0.018,
        0.003,
      )
    line(white, x - 0.03, 0.071, 0.083, x + 0.03, 0.071, 0.083, 0.008)
    if (hero || visitor) line(trim, x - 0.013, 0.087, 0.079, x + 0.013, 0.087, 0.079, 0.006)

    const a = 0.213 * s,
      b = 0.251 * s
    const arm = (pair.arm = joint(chest, a, 1.441))
    form(
      sleeve,
      [
        [1.106, 0.042, 0.053, b],
        [1.129, 0.067, 0.073, b],
        [1.166, 0.073, 0.077, b],
        [1.202, 0.068, 0.079, b],
        [1.306, 0.081, 0.085, s * 0.238],
        [1.398, 0.088, 0.091, s * 0.221],
        [1.461, 0.08, 0.086, a],
        [1.485, 0.06, 0.072, a],
        [1.493, 0.033, 0.043, a],
      ],
      14,
      0.049,
    )
    if (officer) {
      oval(0x253a58, s * 0.29, 1.383, 0, 0.015, 0.052, 0.048)
      oval(trim, s * 0.302, 1.383, 0, 0.009, 0.035, 0.031)
      oval(0x16315b, s * 0.312, 1.383, 0, 0.005, 0.022, 0.02)
    }
    if (hero || visitor || crew || teen || child || rogue) {
      form(
        trim,
        [
          [1.252, 0.082, 0.087, s * 0.245],
          [1.268, 0.083, 0.088, s * 0.242],
        ],
        14,
      )
      form(
        white,
        [
          [1.278, 0.083, 0.09, s * 0.241],
          [1.286, 0.083, 0.09, s * 0.24],
        ],
        14,
      )
    }
    const elbow = (pair.elbow = joint(arm, b, 1.139))
    form(
      sleeve,
      [
        [0.844, 0.046, 0.047, b],
        [0.897, 0.062, 0.062, b],
        [0.93, 0.056, 0.058, b],
        [0.958, 0.062, 0.064, b],
        [1.044, 0.069, 0.073, b],
        [1.096, 0.064, 0.068, b],
        [1.139, 0.071, 0.075, b, 0, 0.61],
        [1.168, 0.052, 0.053, b, 0, 0.97],
      ],
      12,
      0.05,
    )
    form(
      dark,
      [
        [0.813, 0.042, 0.046, b],
        [0.863, 0.05, 0.051, b],
      ],
      12,
    )
    const glove = crew ? leather : skin
    oval(glove, b, 0.786, 0, 0.032, 0.066, 0.047, 10)
    line(glove, b, 0.797, -0.022, b - s * 0.023, 0.747, -0.052, 0.014)
    pair.fingers = joint(elbow, b, 0.756, 0)
    for (let i = 0; i < 4; i++) {
      line(
        glove,
        b,
        0.759,
        i * 0.019 - 0.03,
        b - s * 0.009,
        0.722 + Math.abs(i - 1) * 0.006,
        i * 0.018 - 0.03,
        0.01,
      )
      line(
        glove,
        b - s * 0.009,
        0.722 + Math.abs(i - 1) * 0.006,
        i * 0.018 - 0.03,
        b - s * 0.029,
        0.702 + Math.abs(i - 1) * 0.009,
        i * 0.018 - 0.03,
        0.009,
      )
    }
  }
  const g = new THREE.BufferGeometry()
  for (const [attr, data, size] of [
    ['position', positions, 3],
    ['color', colors, 3],
    ['skinWeight', weights, 4],
  ])
    g.setAttribute(attr, new THREE.Float32BufferAttribute(data, size))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4))
  g.setIndex(indices)
  g.computeVertexNormals()
  return { g, rig, bone }
}

/**
 * Feet are at the origin, facing -Z. Supply a numeric seed for variation.
 * Call userData.update(deltaSeconds, metresPerSecond, elapsedSeconds) each frame.
 * Dispose the instance's skeleton via userData.dispose() after removing it.
 * Geometry and the material are shared between instances.
 */
export function person(role = 'player', seed = 0) {
  seed = Math.abs(Math.floor(Number(seed) || 0)) % 30
  const key = role + seed
  if (!models.has(key)) models.set(key, tailor(role, seed))
  const { g, rig, bone } = models.get(key)
  const actor = new THREE.Group()
  const body = new THREE.SkinnedMesh(g, fabric)
  body.castShadow = true
  body.receiveShadow = true
  const bones = rig.map(() => new THREE.Bone())
  rig.forEach(({ parent, x, y, z }, i) => {
    const p = rig[parent] || { x: 0, y: 0, z: 0 }
    bones[i].position.set(x - p.x, y - p.y, z - p.z)
    if (parent === null) body.add(bones[i])
    else bones[parent].add(bones[i])
  })
  body.bind(new THREE.Skeleton(bones))
  actor.add(body)
  actor.userData.role = role
  actor.userData.arms = bone.limbs.map(({ s, arm, elbow, fingers }) => ({
    s,
    arm: bones[arm],
    elbow: bones[elbow],
    fingers: bones[fingers],
  }))
  if (role === 'child') actor.scale.set(0.61, 0.625, 0.63)
  if (role === 'teen') actor.scale.set(0.79, 0.877, 0.84)
  if (role === 'parent') actor.scale.set(0.9, 0.968, 0.944)
  if (role === 'officer') actor.scale.set(1.07, 1.028, 1.04)
  if (role === 'pedestrian') {
    const scale = 0.91 + (seed % 5) * 0.025
    actor.scale.set((seed % 2 === 1 ? 0.87 : 1.03) * scale, scale, scale)
  }
  let phase = (seed * 0.37) % 1,
    velocity = 0
  actor.userData.update = (dt, speed, t) => {
    velocity += (Math.min(Math.abs(speed), 8) - velocity) * (1 - Math.exp(-dt * 15))
    const blend = Math.min(velocity, 1),
      run = THREE.MathUtils.smoothstep(velocity, 1.8, 5)
    // Each foot is planted for a fraction of the cycle. Match the
    // backward speed to the actor's travel, then swing the heel clear.
    const stance = 0.5 - 0.24 * run
    const rate = Math.max(0.6 + velocity * 0.18, (velocity * stance) / 0.76)
    const reach = (velocity * stance) / (2 * rate)
    phase = (phase + dt * rate * blend) % 1
    const breath = Math.sin(t * 2.3 + seed)
    const stride = Math.cos(tau * (phase - stance * 0.5 + 0.25)) * blend
    const bounce = Math.cos(2 * tau * (phase - stance * 0.5))
    const hip = 0.943 + blend * ((0.022 - 0.048 * run) * bounce - 0.027 - 0.015 * run)
    bones[bone.pelvis].position.y = hip
    bones[bone.pelvis].rotation.set(0, stride * 0.083, Math.sin(phase * tau) * 0.021 * blend)
    bones[bone.chest].rotation.set(
      -0.04 - 0.19 * run + breath * 0.012,
      -stride * 0.227,
      -Math.sin(phase * tau) * 0.032 * blend,
    )
    bones[bone.head].rotation.set(
      0.05 + 0.15 * run,
      0.09 * stride + 0.16 * Math.sin(t * 0.83 + seed) * (1 - blend),
      0,
    )
    for (const { s, thigh, shin, foot, arm, elbow, fingers } of bone.limbs) {
      const swing = s * stride
      const cycle = (phase + (s < 0 ? 0.5 : 0)) % 1
      let forward,
        lift = 0,
        roll
      if (cycle < stance) {
        const p = cycle / stance
        forward = reach * (1 - 2 * p)
        roll = blend * (0.17 * Math.max(0, 1 - p * 3) - (0.35 + 0.39 * run) * Math.max(0, p * 3 - 2))
      } else {
        const p = (cycle - stance) / (1 - stance)
        const arc = Math.sin(Math.PI * p)
        forward = -reach * Math.cos(Math.PI * p) - 0.075 * blend * Math.sin(tau * p)
        lift = blend * (0.084 + 0.186 * run) * arc * (1 + 0.41 * Math.cos(Math.PI * p))
        roll = blend * (-(0.35 + 0.39 * run) * (0.5 + 0.5 * Math.cos(Math.PI * p)) + 0.17 * p - 0.32 * arc)
      }
      // Inverse kinematics of the two leg segments, measured hip to ankle.
      const heel = 0.089 * Math.cos(roll) + Math.max(0.08 * Math.sin(roll), -0.193 * Math.sin(roll))
      const drop = hip - heel - lift
      const length = Math.hypot(drop, forward)
      const upper = 0.443,
        lower = 0.411
      const bend = Math.acos(
        THREE.MathUtils.clamp((length * length - upper * upper - lower * lower) / (2 * upper * lower), -1, 1),
      )
      const angle =
        Math.atan2(forward, drop) + Math.atan2(lower * Math.sin(bend), upper + lower * Math.cos(bend))
      bones[thigh].rotation.x = angle
      bones[shin].rotation.x = -bend
      bones[foot].rotation.x = roll - angle + bend
      bones[arm].rotation.set(
        -0.16 - swing * (0.38 + run * 0.44) - run * 0.19,
        0,
        s * (0.02 + 0.009 * breath + run * 0.037),
      )
      bones[elbow].rotation.x = 0.27 + 0.12 * blend + run * 0.88
      bones[fingers].rotation.set(0, 0, -s * (0.02 + run * 0.89))
      if (actor.userData.greeting && s === 1) {
        bones[arm].rotation.set(0.27, 0, 0.92)
        bones[elbow].rotation.set(0.9, 0, 1.68 + Math.sin(t * 11) * 0.23)
      } else if (actor.userData.grab) {
        bones[arm].rotation.set(1.09, 0.15 * s, 0.26 * s)
        bones[elbow].rotation.set(0.65, 0, 0)
      } else {
        bones[elbow].rotation.z = 0
      }
      if (actor.userData.falling) {
        bones[arm].rotation.set(1.12 + s * 0.37, 0, s * 0.85)
        bones[elbow].rotation.set(0.52, 0, s * 0.21)
        bones[thigh].rotation.x = 0.45 + s * 0.37
        bones[shin].rotation.x = -0.5 - s * 0.32
      }
    }
  }
  actor.userData.dispose = () => body.skeleton.dispose()
  actor.userData.update(0, 0, 0)
  return actor
}
