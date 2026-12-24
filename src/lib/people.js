import * as THREE from 'three'
import { kit } from './kit'

export const SKIN = '#8a5a3c'
const HAIR = '#0f0c0b'
const WHITE = '#ffffff'
const OWN = 3 // tint: this person's own skin tone

/** Head and neck, standing height; dy / dz move it for people who sit. */
function head(k, { veil, cap, beard, bun, glasses, helmet, tint = 1, cloth = WHITE, dy = 0, dz = 0, skin = WHITE, skinTint = OWN, limb } = {}) {
  const S = { tint: skinTint, limb }, at = (rings) => rings.map(([y, a, b, x = 0, z = 0]) => [y + dy, a, b, x, z + dz])
  const P = (x, y, z) => [x, y + dy, z + dz]
  k.loft(at([[1.36, 0.062, 0.058], [1.42, 0.05, 0.052, 0, 0.004], [1.48, 0.05, 0.054, 0, 0.004]]), skin, S)
  k.loft(at([[1.437, 0.022, 0.026, 0, 0.05], [1.446, 0.04, 0.05, 0, 0.034], [1.47, 0.054, 0.069, 0, 0.018], [1.51, 0.064, 0.082, 0, 0.009], [1.55, 0.069, 0.087, 0, 0.004], [1.59, 0.071, 0.091], [1.625, 0.066, 0.086], [1.655, 0.05, 0.066], [1.672, 0.022, 0.03]]), skin, S)
  if (k.hi) {
    k.add(new THREE.ConeGeometry(0.017, 0.05, 8), skin, P(0, 1.541, 0.095), { ...S, scale: [0.95, 1, 0.9], rot: [-0.18, 0, 0] })
    k.ball(0.0135, skin, P(0, 1.522, 0.099), { ...S, seg: 8, scale: [1.25, 0.8, 0.9] })
    k.ball(0.022, '#c98a80', P(0, 1.484, 0.079), { ...S, seg: 8, scale: [1.05, 0.34, 0.5] })
    k.ball(0.021, '#a86a60', P(0, 1.491, 0.079), { ...S, seg: 8, scale: [1.05, 0.22, 0.5] })
    for (const s of [-1, 1]) {
      k.ball(0.0125, '#e9e4dc', P(s * 0.029, 1.556, 0.08), { limb, seg: 8, scale: [1.15, 0.62, 0.6] })
      k.ball(0.0066, '#120b08', P(s * 0.029, 1.556, 0.0862), { limb, seg: 7, gloss: 0.7 })
      k.box([0.032, 0.0055, 0.008], HAIR, P(s * 0.03, 1.577, 0.082), { limb, r: 0, rot: [0, s * 0.3, -s * 0.1] })
      if (!veil) k.ball(0.021, skin, P(s * 0.07, 1.543, 0.0), { ...S, seg: 8, scale: [0.42, 1.25, 0.75] })
      if (glasses) k.add(new THREE.TorusGeometry(0.0185, 0.0022, 5, 14), '#15130f', P(s * 0.029, 1.555, 0.094), { limb })
    }
    if (glasses) k.box([0.018, 0.003, 0.003], '#15130f', P(0, 1.559, 0.098), { limb, r: 0 })
  } else for (const s of [-1, 1]) k.box([0.022, 0.012, 0.01], '#1a100c', P(s * 0.029, 1.558, 0.085), { limb, r: 0 })
  if (beard) k.loft(at([[1.4, 0.022, 0.024, 0, 0.056], [1.43, 0.045, 0.05, 0, 0.044], [1.47, 0.0585, 0.071, 0, 0.0185], [1.505, 0.066, 0.05, 0, 0.002]]), '#1a1412', { limb })
  if (helmet) {
    k.loft(at([[1.5, 0.088, 0.1, 0, -0.012], [1.56, 0.1, 0.118], [1.62, 0.1, 0.12], [1.68, 0.082, 0.098], [1.725, 0.045, 0.052], [1.738, 0.008, 0.01]]), helmet, { gloss: 0.75, limb })
    k.box([0.13, 0.055, 0.02], '#0c1013', P(0, 1.558, 0.112), { gloss: 1, limb })
    return
  }
  if (veil) {
    // cloth over the hair, under the chin and down to the shoulders; the face stays open
    k.loft(at([[1.2, 0.2, 0.135], [1.3, 0.192, 0.13], [1.365, 0.15, 0.115], [1.41, 0.096, 0.09, 0, 0.006], [1.45, 0.079, 0.079, 0, 0.0], [1.5, 0.079, 0.086, 0, -0.022], [1.56, 0.083, 0.094, 0, -0.026], [1.61, 0.081, 0.1, 0, -0.013], [1.65, 0.068, 0.088, 0, -0.004], [1.685, 0.042, 0.054], [1.697, 0.008, 0.01]]), cloth, { tint, limb })
    return
  }
  k.loft(at([[1.475, 0.045, 0.028, 0, -0.048], [1.52, 0.068, 0.056, 0, -0.036], [1.56, 0.0755, 0.074, 0, -0.024], [1.6, 0.078, 0.091, 0, -0.011], [1.635, 0.075, 0.096, 0, -0.001], [1.668, 0.06, 0.079, 0, 0.002], [1.69, 0.033, 0.045], [1.698, 0.006, 0.008]]), HAIR, { gloss: 0.18, limb })
  if (bun) k.ball(0.042, HAIR, P(0, 1.55, -0.108), { gloss: 0.18, limb, seg: 9 })
  if (cap) k.loft(at([[1.618, 0.0805, 0.099, 0, -0.002], [1.67, 0.077, 0.095], [1.702, 0.062, 0.076], [1.707, 0.01, 0.01]]), '#eeebe2', { limb })
}

const TORSO = [[0.95, 0.158, 0.108], [1.05, 0.15, 0.1], [1.14, 0.158, 0.106, 0, 0.004], [1.24, 0.173, 0.113, 0, 0.006], [1.32, 0.18, 0.105, 0, 0.002], [1.375, 0.16, 0.086], [1.408, 0.1, 0.066], [1.425, 0.062, 0.058]]

/** Seated figure used by drivers, passengers and riders. y = seat height; `id` 1 or 2 marks a passenger seat that may be empty. */
export function seated(k, [x, y, z], { top = WHITE, tint = 0, legs = '#2b3038', reach = 0.35, spread = 0.2, woman = false, helmet, foot = y - 0.42, id = 0, cap = false } = {}) {
  const limb = id ? [id, 0, 0] : [0, 0, 0], dy = y - 0.9
  const C = { tint, limb }
  k.loft([[0.88, 0.168, 0.125, x, z], ...TORSO.map(([a, b, c, , d = 0]) => [a, b, c, x, z + d])].map(([a, ...q]) => [a + dy, ...q]), top, C)
  const sub = { ...k, loft: (r, c, o) => k.loft(r.map(([a, b, c2, dx = 0, dz = 0]) => [a, b, c2, x + dx, dz]), c, o), ball: (r, c, p, o) => k.ball(r, c, [p[0] + x, p[1], p[2]], o), box: (r, c, p, o) => k.box(r, c, [p[0] + x, p[1], p[2]], o), add: (g, c, p, o) => k.add(g, c, [p[0] + x, p[1], p[2]], o) }
  head(sub, { dy, dz: z, veil: woman, helmet, cap, tint, cloth: top, skin: SKIN, skinTint: 0, limb })
  const seg = k.hi ? 10 : 6
  for (const s of [-1, 1]) {
    const kx = x + s * spread * 0.6, hx = x + s * 0.09
    k.rod([hx, y + 0.05, z], [kx, y + 0.045, z + 0.4], 0.082, legs, { r1: 0.064, limb, seg })
    k.ball(0.064, legs, [kx, y + 0.045, z + 0.4], { limb, seg: k.hi ? 9 : 6 })
    k.rod([kx, y + 0.045, z + 0.4], [kx, foot + 0.05, z + 0.42], 0.062, legs, { r1: 0.047, limb, seg })
    k.box([0.085, 0.06, 0.23], '#211a17', [kx, foot, z + 0.47], { limb })
    const E = [x + s * 0.235, y + 0.27, z + reach * 0.45], H = [x + s * 0.2, y + 0.33, z + reach]
    k.ball(0.056, top, [x + s * 0.178, y + 0.455, z], { ...C, seg: k.hi ? 9 : 6 })
    k.rod([x + s * 0.18, y + 0.455, z], E, 0.05, top, { ...C, r1: 0.043, seg })
    k.ball(0.041, woman ? top : SKIN, E, { limb, tint: woman ? tint : 0, seg: k.hi ? 8 : 5 })
    k.rod(E, H, 0.039, woman ? top : SKIN, { limb, tint: woman ? tint : 0, r1: 0.028, seg })
    k.ball(0.036, SKIN, H, { limb, seg: k.hi ? 8 : 5, scale: [0.8, 0.8, 1.2] })
  }
}

/** Cloth below the waist follows the legs. */
const follow = (x, y) => [Math.max(-1, Math.min(1, x / 0.1)) * Math.min(1, Math.max(0, (0.92 - y) / 0.22)) * 0.9, 0.9, 0]

function base(k, { longSleeve, tunic, skirt, veil, cap, beard, bag, tucked, glasses, bun, pallu, robe, weave = 0, handbag }) {
  const W = { tint: 1, glow: weave }
  head(k, { veil, cap, beard, bun, glasses })
  // shirt, panjabi, kameez or robe
  const hem = robe ? [[0.05, 0.235, 0.19], [0.3, 0.215, 0.168], [0.6, 0.195, 0.145], [0.8, 0.182, 0.13]] : tunic ? [[0.5, 0.208, 0.15], [0.62, 0.198, 0.142], [0.76, 0.184, 0.132], [0.87, 0.172, 0.12]] : tucked ? [[0.92, 0.158, 0.108]] : [[0.83, 0.172, 0.122], [0.88, 0.168, 0.117]]
  k.loft([...hem, ...TORSO], WHITE, { ...W, limb: follow, pleat: robe || tunic ? [9, 0.035] : undefined })
  if (!veil && k.hi) {
    if (!skirt || !pallu) {
      for (const s of [-1, 1]) k.box([0.055, 0.03, 0.012], '#f2f2f2', [s * 0.036, 1.418, 0.062], { tint: 1, rot: [-0.5, s * 0.5, -s * 0.5], r: 0.004 }) // collar
      k.box([0.022, 0.3, 0.004], '#e2e2e2', [0, 1.25, 0.1165], { tint: 1, r: 0, rot: [0.02, 0, 0] })
      for (let i = 0; i < 4; i++) k.ball(0.0058, '#e8e4da', [0, 1.36 - i * 0.075, 0.1165 + (i ? 0.002 : -0.012)], { seg: 5 })
      if (!tunic) k.box([0.07, 0.075, 0.005], '#ededed', [0.075, 1.255, 0.112], { tint: 1, r: 0, rot: [0, 0.28, 0] })
    }
  }
  if (tucked) { k.loft([[0.915, 0.161, 0.111], [0.95, 0.16, 0.11]], '#1d1512'); k.box([0.035, 0.032, 0.006], '#b9b2a0', [0, 0.932, 0.112], { gloss: 0.9, r: 0 }) }
  if (skirt) {
    k.loft([[0.055, 0.215, 0.175], [0.25, 0.2, 0.162], [0.5, 0.188, 0.148], [0.75, 0.178, 0.132], [0.94, 0.162, 0.113]], WHITE, { tint: 2, glow: pallu ? 3 : 2, limb: follow, pleat: [11, 0.05] })
    if (pallu) k.loft([[0.05, 0.219, 0.179], [0.1, 0.216, 0.176]], '#c9a33c', { limb: follow, pleat: [11, 0.05] })
  }
  if (pallu) {
    // the free end of the saree: across the chest, over the left shoulder and down the back
    const T = { tint: 2, glow: 3 }
    for (let i = 0; i < 6; i++) { const t = i / 5; k.box([0.125, 0.115, 0.018], WHITE, [-0.105 + t * 0.215, 0.99 + t * 0.35, 0.108 - Math.abs(t - 0.45) * 0.045], { ...T, rot: [0, (t - 0.5) * 1.1, -0.95], r: 0.008 }) }
    k.box([0.11, 0.03, 0.2], WHITE, [0.115, 1.405, 0], { ...T, rot: [0, 0, -0.32], r: 0.012 })
    k.box([0.17, 0.72, 0.018], WHITE, [0.09, 1.03, -0.128], { ...T, r: 0.008 }); k.box([0.17, 0.05, 0.02], '#c9a33c', [0.09, 0.67, -0.128], { r: 0.004 })
  }
  // legs and feet
  const sandals = skirt || tunic
  for (const s of [-1, 1]) {
    const limb = skirt || robe ? [s * 0.55, 0.9, 0] : [s, 0.9, 0.49]
    if (!skirt && !robe) k.loft([[0.07, 0.056, 0.062, s * 0.088, -0.004], [0.2, 0.052, 0.058, s * 0.088, -0.012], [0.35, 0.06, 0.068, s * 0.088, -0.012], [0.47, 0.061, 0.067, s * 0.087, 0.002], [0.52, 0.063, 0.069, s * 0.086, 0.003], [0.65, 0.073, 0.082, s * 0.083], [0.8, 0.083, 0.098, s * 0.079], [0.93, 0.08, 0.104, s * 0.072]], WHITE, { tint: 2, limb, seg: k.hi ? 12 : 6 })
    const F = { limb }
    if (sandals) {
      k.loft([[0.0, 0.041, 0.118, s * 0.09, 0.04], [0.018, 0.041, 0.118, s * 0.09, 0.04]], '#33231a', F)
      k.loft([[0.018, 0.034, 0.108, s * 0.09, 0.04], [0.045, 0.033, 0.085, s * 0.09, 0.025], [0.08, 0.03, 0.036, s * 0.09, -0.015], [0.14, 0.031, 0.034, s * 0.09, -0.015]], WHITE, { ...F, tint: OWN })
      k.box([0.074, 0.02, 0.03], '#2a1c14', [s * 0.09, 0.045, 0.075], F)
    } else {
      k.loft([[0.0, 0.046, 0.132, s * 0.09, 0.04], [0.022, 0.046, 0.132, s * 0.09, 0.04]], '#d8d4ca', F)
      k.loft([[0.02, 0.044, 0.13, s * 0.09, 0.04], [0.05, 0.043, 0.118, s * 0.09, 0.03], [0.078, 0.04, 0.066, s * 0.09, 0.0], [0.1, 0.038, 0.048, s * 0.09, -0.01]], '#241d1a', { ...F, gloss: 0.25 })
    }
  }
  // arms swing against the legs
  const long = longSleeve || robe, seg = k.hi ? 12 : 6
  for (const s of [-1, 1]) {
    const limb = [-s * 0.72, 1.37, 0]
    const arm = [[0.84, 0.024, 0.029, s * 0.236, 0.05], [0.92, 0.03, 0.034, s * 0.235, 0.034], [1.02, 0.039, 0.042, s * 0.23, 0.012], [1.09, 0.04, 0.043, s * 0.226, 0.0], [1.2, 0.045, 0.05, s * 0.214], [1.3, 0.052, 0.058, s * 0.2]]
    if (!long) k.loft(arm, WHITE, { tint: OWN, limb, seg })
    k.loft([...(long ? arm.map(([y, a, b, x, z]) => [y, a * 1.16 + 0.004, b * 1.16 + 0.004, x, z]) : [[1.13, 0.054, 0.058, s * 0.223, 0.0], [1.2, 0.054, 0.059, s * 0.215]]), [1.31, 0.056, 0.062, s * 0.198], [1.365, 0.046, 0.055, s * 0.176], [1.392, 0.018, 0.03, s * 0.158]], WHITE, { ...W, limb, seg })
    k.loft([[0.735, 0.011, 0.02, s * 0.231, 0.074], [0.765, 0.015, 0.032, s * 0.233, 0.07], [0.81, 0.016, 0.037, s * 0.236, 0.062], [0.845, 0.02, 0.026, s * 0.236, 0.052]], WHITE, { tint: OWN, limb, seg: k.hi ? 10 : 5 })
    if (k.hi) k.rod([s * 0.23, 0.825, 0.085], [s * 0.224, 0.775, 0.105], 0.0095, WHITE, { tint: OWN, limb, r1: 0.007 })
  }
  if (bag) {
    k.box([0.28, 0.4, 0.15], bag, [0, 1.15, -0.19], { r: 0.05 }); k.box([0.2, 0.17, 0.05], '#1b2c4b', [0, 1.06, -0.275], { r: 0.02 })
    for (const s of [-1, 1]) { k.box([0.036, 0.34, 0.014], bag, [s * 0.105, 1.245, 0.113], { r: 0.004 }); k.box([0.036, 0.02, 0.2], bag, [s * 0.105, 1.4, 0.0], { r: 0.004 }) }
  }
  if (handbag) { k.box([0.05, 0.17, 0.23], handbag, [0.262, 0.93, -0.03], { r: 0.02 }); k.rod([0.262, 1.01, -0.03], [0.17, 1.4, 0], 0.007, handbag) }
}

/** The looks a pedestrian (or your own character) can have. */
export const LOOKS = [
  { id: 'shirt', name: 'শার্ট-প্যান্ট', build: { weave: 1 } },
  { id: 'panjabi', name: 'পাঞ্জাবি-টুপি', build: { longSleeve: true, tunic: true, cap: true, beard: true } },
  { id: 'lungi', name: 'লুঙ্গি-শার্ট', build: { skirt: true, weave: 1 } },
  { id: 'salwar', name: 'সালোয়ার-কামিজ', build: { longSleeve: true, tunic: true, veil: true, weave: 3, handbag: '#3a221b' } },
  { id: 'saree', name: 'শাড়ি', build: { skirt: true, pallu: true, bun: true } },
  { id: 'student', name: 'শিক্ষার্থী', build: { bag: '#27406b', tucked: true, glasses: true } },
  { id: 'borka', name: 'বোরকা', build: { robe: true, veil: true, handbag: '#5a3a26' } },
]
const all = (hi) => LOOKS.map((l) => {
  const k = kit(hi)
  base(k, l.build)
  return k.done()
})
export const personGeos = all(true)
/** The same people with far fewer triangles, for anyone more than a few metres away. */
export const farPersonGeos = all(false)

/** Instanced attributes that drive the walk cycle, skin tone, weave and the trouser / skirt colour. */
export function withWalk(geo, count) {
  const g = geo.clone()
  g.setAttribute('aWalk', new THREE.InstancedBufferAttribute(new Float32Array(count * 4).fill(0.6), 4))
  g.setAttribute('aBottom', new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(0.2), 3))
  return g
}
