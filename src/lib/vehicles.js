import * as THREE from 'three'
import { kit } from './kit'
import { seated } from './people'

/* All vehicles are modelled in metres at real size, front = +z. White parts marked `T` take the paint colour. */
const T = { tint: 1 }
const G = { gloss: 1 }
const GLASS = '#1d2a31'
const CHROME = '#c4c8cc'
const make = (fn) => {
  const k = kit()
  fn(k)
  return k.done()
}
const lights = (k, w, y, zf, zb, r = 0.07) => {
  for (const s of [-1, 1]) {
    k.ball(r, '#fff3d2', [s * w, y, zf], { glow: 1, gloss: 0.6, scale: [1, 1, 0.5] })
    k.box([r * 1.6, r * 1.6, 0.03], '#d31f1a', [s * w, y, zb], { glow: 0.7 })
  }
}

/** Half hoop over a wheel; `open` leaves the front free. */
const guard = (k, r, w, pos, color, o = {}) => k.add(new THREE.CylinderGeometry(r, r, w, 12, 1, true, -Math.PI * 0.42, Math.PI * 0.84).rotateZ(Math.PI / 2), color, pos, { rot: [-Math.PI / 2 + (o.lean ?? 0), 0, 0], ...o })
/** Dark wheel housing cut into the side of a body. */
const arches = (k, half, zs, r, y) => { for (const s of [-1, 1]) for (const z of zs) k.add(new THREE.CylinderGeometry(r, r, 0.03, 20).rotateZ(Math.PI / 2), '#0f1011', [s * half, y, z]) }
/** Seam lines on a door or panel: a thin dark frame. */
const seam = (k, x, y, z, h, l) => { for (const d of [-1, 1]) { k.box([0.012, h, 0.014], '#1c1e20', [x, y, z + (d * l) / 2], { r: 0 }) } k.box([0.012, 0.014, l], '#1c1e20', [x, y - h / 2, z], { r: 0 }) }
const plate = (k, y, zf, zb) => { k.box([0.46, 0.14, 0.02], '#eceee8', [0, y, zf], { r: 0 }); k.box([0.38, 0.035, 0.022], '#2c3a2e', [0, y + 0.025, zf], { r: 0 }); k.box([0.46, 0.14, 0.02], '#eceee8', [0, y, zb], { r: 0 }); k.box([0.38, 0.035, 0.022], '#2c3a2e', [0, y + 0.025, zb], { r: 0 }) }
// clothes that differ from vehicle to vehicle (see kit.js); `id` marks a seat that may be empty
const DRIVER = { top: '#ffffff', tint: 3.2 }, RIDER1 = { top: '#ffffff', tint: 3.9, id: 1 }, RIDER2 = { top: '#ffffff', tint: 4.6, id: 2, woman: true }

/** Cycle rickshaw: painted hood on hoops, red seat, puller up front, two passengers. */
const rickshaw = make((k) => {
  k.spoked(0.35, [0, 0.35, 1.02])
  k.spoked(0.36, [-0.5, 0.36, -0.55]); k.spoked(0.36, [0.5, 0.36, -0.55])
  k.rod([-0.52, 0.36, -0.55], [0.52, 0.36, -0.55], 0.02, '#333')
  k.rod([0, 0.35, 1.02], [0, 0.98, 0.84], 0.02, '#8b1f24', G)
  k.rod([0, 0.9, 0.86], [0, 0.45, 0.3], 0.02, '#8b1f24', G)
  k.rod([0, 0.45, 0.3], [0, 0.85, 0.18], 0.018, '#8b1f24', G)
  k.rod([0, 0.45, 0.3], [0, 0.42, -0.6], 0.022, '#8b1f24', G)
  k.rod([-0.28, 1.02, 0.78], [0.28, 1.02, 0.78], 0.014, CHROME, G)
  k.box([0.17, 0.07, 0.26], '#26211f', [0, 0.88, 0.16])
  // body, footboard, seat
  k.box([0.84, 0.34, 0.62], '#ffffff', [0, 0.62, -0.6], T)
  k.box([0.86, 0.05, 0.03], '#f1c338', [0, 0.72, -0.28])
  // painted tin back panel: a scene in a flowered frame
  k.box([0.76, 0.3, 0.02], '#f0b52c', [0, 0.6, -0.92]); k.box([0.68, 0.23, 0.02], '#2b8f9c', [0, 0.6, -0.927])
  k.box([0.68, 0.07, 0.02], '#3d7f3a', [0, 0.52, -0.93]); k.ball(0.05, '#f7e07a', [0.2, 0.67, -0.935], { scale: [1, 1, 0.2] }); k.box([0.13, 0.08, 0.02], '#d8413a', [-0.12, 0.59, -0.934]); k.box([0.05, 0.13, 0.02], '#f4f0e2', [0.02, 0.61, -0.934])
  for (let i = 0; i < 9; i++) k.ball(0.022, i % 2 ? '#e2417c' : '#ffffff', [-0.36 + i * 0.09, 0.765, -0.93], { seg: 5 })
  for (const s of [-1, 1]) {
    guard(k, 0.42, 0.13, [s * 0.5, 0.36, -0.55], '#ffffff', { ...T, gloss: 0.5 })
    guard(k, 0.425, 0.02, [s * 0.56, 0.36, -0.55], '#f1c338')
    k.box([0.02, 0.24, 0.46], '#f3c94c', [s * 0.43, 0.62, -0.6]); k.ball(0.075, '#e2417c', [s * 0.44, 0.62, -0.6], { scale: [0.2, 1, 1], seg: 8 }); k.ball(0.035, '#fff3c4', [s * 0.452, 0.62, -0.6], { scale: [0.2, 1, 1], seg: 6 })
    k.rod([s * 0.4, 0.42, -0.95], [s * 0.4, 0.78, -0.95], 0.014, CHROME, G)
    k.rod([s * 0.28, 1.02, 0.78], [s * 0.24, 1.0, 0.62], 0.016, '#1c1c1e')
    k.box([0.06, 0.02, 0.1], '#202020', [s * 0.12, 0.34 + s * 0.1, 0.3 + s * 0.05])
  }
  guard(k, 0.41, 0.09, [0, 0.35, 1.02], '#ffffff', { ...T, gloss: 0.5 })
  k.ball(0.045, CHROME, [0.14, 1.06, 0.8], G); k.ball(0.05, '#f7f2dc', [0, 0.93, 0.95], G)
  k.rod([-0.4, 0.36, -0.98], [0.4, 0.36, -0.98], 0.016, CHROME, G)
  k.box([0.72, 0.05, 0.42], '#6c5038', [0, 0.42, -0.1])
  k.box([0.8, 0.12, 0.46], '#b3202c', [0, 0.85, -0.55])
  k.box([0.8, 0.44, 0.1], '#b3202c', [0, 1.08, -0.8])
  // folding hood: ribbed half barrel
  for (let i = 0; i < 6; i++) {
    const a = -0.35 + i * 0.36
    k.add(new THREE.CylinderGeometry(0.62, 0.62, 0.88, 5, 1, true, 0, 0.38).rotateZ(Math.PI / 2), '#ffffff', [0, 1.12, -0.5], { rot: [-a - 0.9, 0, 0], tint: i % 2 ? 1 : 0.75 })
    k.add(new THREE.CylinderGeometry(0.6, 0.6, 0.87, 5, 1, true, 0, 0.38).rotateZ(Math.PI / 2).scale(-1, 1, 1), '#4a3a32', [0, 1.12, -0.5], { rot: [-a - 0.9, 0, 0] })
  }
  for (const s of [-1, 1]) k.box([0.03, 0.02, 0.9], '#e8c84a', [s * 0.44, 1.02, -0.5])
  seated(k, [0, 0.9, 0.12], { ...DRIVER, legs: '#4e5f80', reach: 0.62, foot: 0.42 })
  seated(k, [-0.19, 0.9, -0.62], { ...RIDER1, legs: '#2d2f36', reach: 0.3, spread: 0.14 })
  seated(k, [0.2, 0.9, -0.62], { ...RIDER2, legs: '#7a2747', reach: 0.3, spread: 0.14 })
})

/** Battery easy bike: the most common vehicle in Rajshahi. */
const easybike = make((k) => {
  k.tyre(0.23, 0.12, [0, 0.23, 1.08]); k.tyre(0.23, 0.12, [-0.5, 0.23, -0.72]); k.tyre(0.23, 0.12, [0.5, 0.23, -0.72])
  k.box([1.02, 0.1, 2.3], '#33363a', [0, 0.36, -0.1])
  k.profile([[0.75, 0.4], [1.3, 0.42], [1.36, 0.7], [1.2, 1.0], [0.92, 1.08], [0.75, 0.5]], 0.98, '#ffffff', [0, 0, 0], T)
  k.box([0.05, 0.42, 1.0], '#ffffff', [-0.5, 0.62, -0.75], T); k.box([0.05, 0.42, 1.0], '#ffffff', [0.5, 0.62, -0.75], T)
  k.box([1.02, 0.6, 0.06], '#ffffff', [0, 0.7, -1.25], T)
  k.add(new THREE.PlaneGeometry(0.9, 0.62), GLASS, [0, 1.36, 1.08], { rot: [-0.24, 0, 0], ...G })
  k.box([0.94, 0.04, 0.04], '#e9e9e4', [0, 1.05, 1.17])
  for (const s of [-1, 1]) {
    k.rod([s * 0.48, 1.05, 1.14], [s * 0.48, 1.72, 0.96], 0.022, CHROME, G)
    k.rod([s * 0.49, 0.8, 0.25], [s * 0.49, 1.72, 0.25], 0.018, CHROME, G)
    k.rod([s * 0.49, 0.8, -1.2], [s * 0.49, 1.72, -1.2], 0.022, CHROME, G)
  }
  k.box([1.12, 0.09, 2.45], '#ffffff', [0, 1.76, -0.12], { ...T, r: 0.045 })
  k.box([1.14, 0.12, 0.03], '#f0c13a', [0, 1.7, 1.1]); k.box([1.14, 0.12, 0.03], '#f0c13a', [0, 1.7, -1.34])
  k.box([0.9, 0.12, 0.4], '#7d2430', [0, 0.72, -0.98]); k.box([0.9, 0.42, 0.08], '#7d2430', [0, 1, -1.17])
  k.box([0.9, 0.12, 0.34], '#7d2430', [0, 0.72, -0.05])
  k.box([0.5, 0.1, 0.32], '#24262a', [0, 0.72, 0.42])
  k.rod([-0.28, 1.08, 0.92], [0.28, 1.08, 0.92], 0.016, '#202124')
  k.ball(0.09, '#fff3d2', [0, 0.82, 1.32], { glow: 1, gloss: 0.6 })
  lights(k, 0.4, 0.62, 1.28, -1.29, 0.05)
  plate(k, 0.5, 1.34, -1.295)
  guard(k, 0.3, 0.17, [0, 0.23, 1.08], '#26282b')
  arches(k, 0.508, [-0.72], 0.29, 0.26)
  k.box([0.5, 0.2, 0.02], '#e8edf0', [0, 0.98, -1.285]); k.box([0.4, 0.05, 0.022], '#b3262b', [0, 1.0, -1.288])
  k.add(new THREE.PlaneGeometry(0.86, 0.42), GLASS, [0, 1.42, -1.24], { rot: [0, Math.PI, 0], ...G })
  k.rod([-0.02, 1.12, 1.17], [0.3, 1.5, 1.06], 0.007, '#111')
  for (const s of [-1, 1]) {
    k.box([0.012, 0.05, 1.5], '#f0c13a', [s * 0.528, 0.72, -0.48]); k.box([0.012, 0.025, 1.5], '#f6f4ee', [s * 0.528, 0.64, -0.48])
    k.rod([s * 0.5, 1.0, -1.2], [s * 0.5, 1.0, 0.25], 0.014, CHROME, G); k.rod([s * 0.5, 1.2, -1.2], [s * 0.5, 1.2, -0.45], 0.012, CHROME, G)
    k.rod([s * 0.5, 1.2, 1.1], [s * 0.64, 1.24, 1.12], 0.01, '#222'); k.box([0.09, 0.13, 0.02], '#24282c', [s * 0.67, 1.25, 1.12], G)
    k.add(new THREE.CylinderGeometry(0.035, 0.05, 0.5, 8), '#43505a', [s * 0.47, 1.45, 0.21]) // rolled rain curtain
    k.box([0.14, 0.05, 0.02], '#f39a1e', [s * 0.34, 0.77, 1.33], { glow: 0.4 })
  }
  seated(k, [0, 0.76, 0.4], { ...DRIVER, legs: '#30343c', reach: 0.5, foot: 0.42 })
  seated(k, [-0.24, 0.78, -1], { ...RIDER1, reach: 0.3, foot: 0.42, spread: 0.12 })
  seated(k, [0.24, 0.78, -1], { ...RIDER2, legs: '#5b2c58', reach: 0.3, foot: 0.42, spread: 0.12 })
})

/** CNG three-wheeler: green, with a grille cage and canvas top. */
const cng = make((k) => {
  k.tyre(0.22, 0.11, [0, 0.22, 0.95]); k.tyre(0.22, 0.11, [-0.55, 0.22, -0.7]); k.tyre(0.22, 0.11, [0.55, 0.22, -0.7])
  k.profile([[-1.18, 0.35], [1.0, 0.35], [1.22, 0.62], [1.0, 1.05], [0.72, 1.1], [0.6, 0.62], [-0.2, 0.62], [-0.3, 0.92], [-1.2, 0.98]], 1.16, '#ffffff', [0, 0, 0], T)
  k.profile([[-1.2, 0.98], [-1.22, 1.5], [-1.0, 1.7], [0.55, 1.72], [0.72, 1.62], [0.62, 1.56], [-0.95, 1.58], [-1.08, 1.0]], 1.18, '#1d3b2a')
  k.add(new THREE.PlaneGeometry(0.98, 0.55), GLASS, [0, 1.36, 0.85], { rot: [-0.32, 0, 0], ...G })
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) k.rod([s * 0.56, 0.7, -0.25 + i * 0.16], [s * 0.56, 1.62, -0.25 + i * 0.14], 0.01, '#d5d8da')
    k.rod([s * 0.54, 1.08, 0.94], [s * 0.54, 1.64, 0.7], 0.022, '#1d3b2a')
  }
  k.box([0.96, 0.14, 0.45], '#2a2a2c', [0, 0.72, -0.78])
  lights(k, 0.4, 0.75, 1.13, -1.23, 0.07)
  plate(k, 0.52, 1.2, -1.25)
  guard(k, 0.29, 0.16, [0, 0.22, 0.95], '#1a1c1e')
  arches(k, 0.585, [-0.7], 0.28, 0.25)
  for (const s of [-1, 1]) k.box([0.012, 0.12, 0.5], '#f1d23c', [s * 0.592, 0.78, -0.75])
  seated(k, [0, 0.72, 0.25], { ...DRIVER, reach: 0.5, foot: 0.4 })
  seated(k, [0.2, 0.78, -0.75], { ...RIDER1, reach: 0.3, foot: 0.4, spread: 0.14 })
})

const motorbike = make((k) => {
  k.tyre(0.3, 0.09, [0, 0.3, 0.66]); k.tyre(0.3, 0.11, [0, 0.3, -0.62])
  k.rod([-0.06, 0.3, 0.66], [-0.06, 0.95, 0.42], 0.022, CHROME, G); k.rod([0.06, 0.3, 0.66], [0.06, 0.95, 0.42], 0.022, CHROME, G)
  k.box([0.26, 0.26, 0.46], '#ffffff', [0, 0.82, 0.18], { ...T, gloss: 0.75, r: 0.1 })
  k.box([0.22, 0.3, 0.36], '#3b3e42', [0, 0.45, 0.08], { gloss: 0.4 })
  k.box([0.24, 0.1, 0.7], '#1b1b1d', [0, 0.82, -0.34], { r: 0.05 })
  k.box([0.2, 0.18, 0.4], '#ffffff', [0, 0.7, -0.5], { ...T, gloss: 0.75, r: 0.06 })
  k.rod([0.13, 0.32, 0.1], [0.15, 0.4, -0.75], 0.04, CHROME, G)
  k.rod([-0.36, 1.05, 0.34], [0.36, 1.05, 0.34], 0.015, '#222')
  guard(k, 0.34, 0.12, [0, 0.3, 0.66], '#ffffff', { ...T, gloss: 0.7 })
  guard(k, 0.35, 0.13, [0, 0.3, -0.62], '#1d1f22')
  k.add(new THREE.CylinderGeometry(0.095, 0.11, 0.24, 10), '#6d7176', [0, 0.47, 0.14], { gloss: 0.5 })
  k.rod([-0.09, 0.3, -0.62], [-0.09, 0.72, -0.42], 0.028, '#b3302a', G); k.rod([0.09, 0.3, -0.62], [0.09, 0.72, -0.42], 0.028, '#b3302a', G)
  k.box([0.34, 0.1, 0.015], '#eceee8', [0, 0.58, -0.82], { r: 0 }); for (const s of [-1, 1]) k.ball(0.03, '#f39a1e', [s * 0.17, 0.85, 0.5], { glow: 0.3, seg: 6 })
  k.box([0.2, 0.09, 0.05], '#141517', [0, 1.02, 0.46], G)
  k.ball(0.1, '#fff3d2', [0, 0.92, 0.52], { glow: 1, gloss: 0.7 })
  k.box([0.14, 0.05, 0.03], '#d31f1a', [0, 0.74, -0.74], { glow: 0.7 })
  for (const s of [-1, 1]) k.box([0.1, 0.07, 0.01], '#30343a', [s * 0.3, 1.2, 0.36], G)
  seated(k, [0, 0.9, -0.55], { ...RIDER2, legs: '#3b2a44', reach: 0.28, foot: 0.4, spread: 0.3 })
  seated(k, [0, 0.88, -0.18], { ...DRIVER, legs: '#27344d', reach: 0.52, foot: 0.35, spread: 0.3, helmet: '#22262c' })
})
const bicycle = make((k) => {
  k.spoked(0.34, [0, 0.34, 0.54]); k.spoked(0.34, [0, 0.34, -0.5])
  const f = [[[0, 0.34, 0.54], [0, 0.92, 0.38]], [[0, 0.84, 0.4], [0, 0.34, 0]], [[0, 0.8, 0.4], [0, 0.78, -0.18]], [[0, 0.34, 0], [0, 0.88, -0.2]], [[0, 0.34, 0], [0, 0.34, -0.5]], [[0, 0.74, -0.16], [0, 0.34, -0.5]]]
  f.forEach(([a, b]) => k.rod(a, b, 0.016, '#1f2a3a', G))
  k.rod([-0.26, 0.98, 0.36], [0.26, 0.98, 0.36], 0.012, CHROME, G)
  k.box([0.14, 0.05, 0.24], '#1c1a19', [0, 0.92, -0.22])
  guard(k, 0.37, 0.05, [0, 0.34, -0.5], '#2a3440'); guard(k, 0.37, 0.05, [0, 0.34, 0.54], '#2a3440'); k.box([0.1, 0.015, 0.34], CHROME, [0, 0.72, -0.66], G); k.box([0.04, 0.05, 0.02], '#d31f1a', [0, 0.62, -0.88])
  seated(k, [0, 0.92, -0.2], { ...DRIVER, legs: '#39424f', reach: 0.5, foot: 0.3, spread: 0.16 })
})

/** Cycle van: flat wooden deck, carrying goods. */
const van = make((k) => {
  k.spoked(0.34, [0, 0.34, 1.15]); k.spoked(0.34, [-0.52, 0.34, -0.5]); k.spoked(0.34, [0.52, 0.34, -0.5])
  k.rod([0, 0.34, 1.15], [0, 0.98, 0.98], 0.02, '#1f5130'); k.rod([0, 0.85, 1], [0, 0.45, 0.2], 0.02, '#1f5130')
  k.rod([-0.27, 1.0, 0.92], [0.27, 1.0, 0.92], 0.014, CHROME); k.box([0.16, 0.06, 0.25], '#222', [0, 0.88, 0.42])
  k.box([1.06, 0.07, 1.6], '#8a6139', [0, 0.72, -0.62])
  for (let i = 0; i < 9; i++) k.box([0.44, 0.3, 0.42], ['#cbb58a', '#b79f73', '#d5c49c'][i % 3], [((i % 2) - 0.5) * 0.48, 0.9 + (i > 5 ? 0.28 : 0), -1.12 + (Math.floor(i / 2) % 3) * 0.46], { r: 0.1 })
  seated(k, [0, 0.9, 0.38], { ...DRIVER, legs: '#6a4a56', reach: 0.55, foot: 0.42 })
})

const ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Body plan: sides lean in above the waist and draw together at nose and tail. */
const plan = (waist, top, lean, half, nose) => (y, z) => (1 - lean * ease(waist, top, y)) * (1 - nose * ease(half * 0.55, half, Math.abs(z)))
const carBody = plan(0.72, 1.5, 0.16, 2.2, 0.14)
const car = make((k) => {
  k.profile([[-2.05, 0.26], [2.05, 0.26], [2.16, 0.42], [2.17, 0.6], [2.06, 0.74], [1.5, 0.85], [0.95, 0.92], [-1.5, 0.97], [-2.0, 0.95], [-2.13, 0.86], [-2.16, 0.5]], 1.72, '#ffffff', [0, 0, 0], { ...T, gloss: 0.72, bevel: 0.08, shape: carBody })
  k.profile([[-1.72, 0.94], [1.0, 0.9], [0.72, 1.1], [0.3, 1.36], [-0.1, 1.43], [-0.85, 1.42], [-1.25, 1.26]], 1.56, GLASS, [0, 0, 0], { ...G, bevel: 0.07, shape: carBody })
  k.profile([[0.26, 1.38], [-0.1, 1.45], [-0.85, 1.44], [-1.2, 1.3], [-1.2, 1.36], [-0.86, 1.49], [-0.1, 1.5], [0.24, 1.43]], 1.5, '#ffffff', [0, 0, 0], { ...T, gloss: 0.72, bevel: 0.03, shape: carBody })
  arches(k, 0.862, [-1.3, 1.35], 0.375, 0.34)
  for (const s of [-1, 1]) {
    for (const z of [-1.3, 1.35]) k.tyre(0.32, 0.2, [s * 0.78, 0.32, z])
    k.rod([s * 0.75, 0.93, 0.93], [s * 0.655, 1.42, 0.2], 0.03, '#ffffff', { ...T, gloss: 0.6 }) // pillars
    k.rod([s * 0.775, 0.93, -0.3], [s * 0.675, 1.44, -0.32], 0.028, '#1a1c1e'); k.rod([s * 0.76, 0.96, -1.6], [s * 0.66, 1.42, -0.95], 0.045, '#ffffff', { ...T, gloss: 0.6 })
    seam(k, s * 0.866, 0.66, 0.28, 0.5, 1.12); seam(k, s * 0.866, 0.66, -0.72, 0.5, 0.86)
    k.box([0.18, 0.12, 0.09], '#ffffff', [s * 0.93, 0.98, 0.68], { ...T, gloss: 0.6 }); k.box([0.15, 0.09, 0.012], '#5b656b', [s * 0.93, 0.98, 0.632], G)
    for (const z of [-0.12, -1.0]) k.box([0.02, 0.028, 0.17], CHROME, [s * 0.872, 0.8, z], G)
    k.box([0.015, 0.02, 2.4], '#15171a', [s * 0.868, 0.42, 0])
    k.box([0.36, 0.13, 0.12], '#e9f0f2', [s * 0.6, 0.67, 2.1], { glow: 1, gloss: 0.9, rot: [0, s * 0.35, 0] })
    k.box([0.34, 0.14, 0.09], '#b5120f', [s * 0.62, 0.8, -2.12], { glow: 0.7, gloss: 0.7, rot: [0, -s * 0.25, 0] })
    k.ball(0.05, '#f3f0dc', [s * 0.62, 0.4, 2.2], { glow: 0.4, gloss: 0.6 })
    k.rod([s * 0.1, 0.93, 0.98], [s * 0.1 + 0.36, 1.05, 0.8], 0.007, '#111')
  }
  k.box([0.84, 0.13, 0.05], '#121315', [0, 0.62, 2.2]); for (let i = 0; i < 3; i++) k.box([0.8, 0.012, 0.055], CHROME, [0, 0.585 + i * 0.035, 2.205], G)
  k.box([1.1, 0.12, 0.05], '#17181a', [0, 0.38, 2.2]); k.box([1.3, 0.14, 0.05], '#1b1c1e', [0, 0.38, -2.2]); k.ball(0.045, CHROME, [0, 0.72, 2.22], { ...G, scale: [1, 1, 0.3] })
  plate(k, 0.48, 2.245, -2.24)
  seated(k, [-0.36, 0.62, -0.05], { ...DRIVER, reach: 0.4, foot: 0.3 })
})
const vanBody = plan(1.0, 2.1, 0.07, 2.4, 0.07)
const micro = make((k) => {
  for (const x of [-0.81, 0.81]) for (const z of [-1.45, 1.5]) k.tyre(0.33, 0.2, [x, 0.33, z])
  k.profile([[-2.3, 0.34], [2.25, 0.34], [2.34, 0.8], [2.1, 1.08], [1.35, 1.86], [1.1, 1.95], [-2.2, 1.95], [-2.34, 1.1]], 1.76, '#ffffff', [0, 0, 0], { ...T, gloss: 0.7, bevel: 0.07, shape: vanBody })
  for (const s of [-1, 1]) for (const [z, l] of [[-1.55, 1.05], [-0.35, 1.1], [0.72, 0.8]]) k.box([0.03, 0.5, l], GLASS, [s * 0.862, 1.45, z], G)
  k.add(new THREE.PlaneGeometry(1.5, 0.98), GLASS, [0, 1.5, 1.81], { rot: [-0.76, 0, 0], ...G })
  k.box([1.4, 0.55, 0.03], GLASS, [0, 1.48, -2.36], G)
  lights(k, 0.68, 0.82, 2.33, -2.38, 0.11)
  k.box([1.0, 0.16, 0.05], '#202226', [0, 0.72, 2.36])
  arches(k, 0.882, [-1.45, 1.5], 0.39, 0.36); plate(k, 0.5, 2.4, -2.4)
  for (const s of [-1, 1]) { seam(k, s * 0.89, 1.05, 0.78, 1.1, 0.95); seam(k, s * 0.89, 1.05, -0.33, 1.1, 1.2); k.box([0.02, 0.03, 0.18], CHROME, [s * 0.9, 0.98, 0.45], G); k.box([0.02, 0.03, 2.2], '#24262a', [s * 0.89, 1.16, -1.1]); k.box([0.14, 0.24, 0.1], '#1c1e21', [s * 0.99, 1.3, 1.45]) }
  k.box([1.62, 0.2, 0.08], '#24272a', [0, 0.42, 2.34]); k.box([1.62, 0.2, 0.08], '#24272a', [0, 0.42, -2.36])
})
const ambulance = make((k) => {
  for (const x of [-0.81, 0.81]) for (const z of [-1.45, 1.5]) k.tyre(0.33, 0.2, [x, 0.33, z])
  k.profile([[-2.3, 0.34], [2.25, 0.34], [2.34, 0.8], [2.1, 1.08], [1.35, 1.96], [1.1, 2.05], [-2.2, 2.05], [-2.34, 1.1]], 1.76, '#f6f6f4', [0, 0, 0], { gloss: 0.6, bevel: 0.07, shape: vanBody })
  for (const s of [-1, 1]) { k.box([0.03, 0.14, 4.2], '#c8202a', [s * 0.885, 0.95, -0.1]); k.box([0.03, 0.5, 0.8], GLASS, [s * 0.88, 1.5, 0.72], G); k.box([0.03, 0.42, 0.13], '#c8202a', [s * 0.89, 1.5, -1]); k.box([0.03, 0.13, 0.42], '#c8202a', [s * 0.892, 1.5, -1]) }
  k.add(new THREE.PlaneGeometry(1.5, 1.05), GLASS, [0, 1.55, 1.81], { rot: [-0.73, 0, 0], ...G })
  k.box([0.9, 0.14, 0.2], '#2f62ff', [0, 2.13, 0.8], { glow: 1 })
  arches(k, 0.882, [-1.45, 1.5], 0.39, 0.36); plate(k, 0.5, 2.4, -2.4)
  for (const s of [-1, 1]) { seam(k, s * 0.89, 1.05, 0.78, 1.1, 0.95); seam(k, s * 0.89, 1.05, -0.33, 1.1, 1.2); k.box([0.02, 0.03, 0.18], CHROME, [s * 0.9, 0.98, 0.45], G); k.box([0.02, 0.03, 2.2], '#24262a', [s * 0.89, 1.16, -1.1]); k.box([0.14, 0.24, 0.1], '#1c1e21', [s * 0.99, 1.3, 1.45]) }
  k.box([1.62, 0.2, 0.08], '#24272a', [0, 0.42, 2.34]); k.box([1.62, 0.2, 0.08], '#24272a', [0, 0.42, -2.36])
  lights(k, 0.68, 0.82, 2.33, -2.38, 0.11)
})

/** Intercity coach with mirrors, roof carrier, wide windscreen and livery stripes. */
const bus = make((k) => {
  for (const x of [-1.13, 1.13]) for (const z of [-2.9, 3.2]) k.tyre(0.5, 0.28, [x, 0.5, z])
  k.box([2.46, 2.45, 10.4], '#ffffff', [0, 1.75, 0], { ...T, gloss: 0.5, r: 0.16 })
  k.box([2.5, 0.35, 9.8], '#23262a', [0, 0.62, 0])
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) { k.box([0.03, 0.82, 1.14], GLASS, [s * 1.235, 2.15, -4.15 + i * 1.24], G); k.box([0.035, 0.02, 1.14], '#aab0b5', [s * 1.24, 2.2, -4.15 + i * 1.24]) }
    k.box([0.03, 0.16, 10], '#f2c233', [s * 1.235, 1.48, 0]); k.box([0.03, 0.08, 10], '#f6f4ee', [s * 1.235, 1.3, 0])
    k.rod([s * 1.2, 2.6, 5.15], [s * 1.5, 2.45, 5.45], 0.025, '#222'); k.box([0.16, 0.42, 0.08], '#1d1f22', [s * 1.52, 2.22, 5.45])
    k.rod([s * 1, 3.2, -4.6], [s * 1, 3.2, 2.6], 0.025, CHROME)
  }
  k.box([0.05, 1.9, 0.9], '#30363b', [-1.225, 1.6, 4.3], G); k.box([0.06, 1.9, 0.03], '#c9cdd1', [-1.235, 1.6, 4.3]); k.rod([-1.27, 1.2, 4.42], [-1.27, 2.0, 4.42], 0.018, CHROME, G)
  arches(k, 1.24, [-2.9, 3.2], 0.6, 0.56); plate(k, 0.62, 5.31, -5.23)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) k.box([0.03, 0.62 - i * 0.05, 0.34], i % 2 ? '#f2c233' : '#f6f4ee', [s * 1.237, 1.0, -4.5 + i * 0.42], { rot: [0.55, 0, 0] }) // slanting livery
    for (const z of [-1.2, 0.2, 1.6]) seam(k, s * 1.253, 0.66, z, 0.4, 1.2)
    k.box([0.05, 0.5, 0.05], '#d31f1a', [s * 1.12, 1.7, -5.21], { glow: 0.6 }); k.box([0.34, 0.2, 0.05], '#fff3d2', [s * 0.9, 0.98, 5.22], { glow: 1, gloss: 0.8 }); k.box([0.12, 0.1, 0.05], '#f39a1e', [s * 1.12, 1.16, 5.2], { glow: 0.4 })
    k.rod([s * 0.35, 0.8, -5.3], [s * 0.35, 3.2, -5.3], 0.018, CHROME); k.rod([s * 0.1, 1.5, 5.24], [s * 0.1 + 0.6, 2.05, 5.24], 0.012, '#111')
  }
  for (let i = 0; i < 7; i++) k.rod([-0.35, 0.95 + i * 0.35, -5.3], [0.35, 0.95 + i * 0.35, -5.3], 0.012, CHROME)
  for (let i = 0; i < 6; i++) k.rod([-1, 3.2, -4.5 + i * 1.4], [1, 3.2, -4.5 + i * 1.4], 0.014, CHROME)
  k.box([0.03, 1.2, 0.05], '#1b1d20', [0, 2.05, 5.23])
  seated(k, [0.72, 1.35, 4.55], { ...DRIVER, reach: 0.4 })
  k.box([2.2, 1.25, 0.05], GLASS, [0, 2.05, 5.2], G); k.box([2.1, 0.9, 0.05], GLASS, [0, 2.25, -5.2], G)
  k.box([1.9, 0.26, 0.04], '#fff0c0', [0, 2.82, 5.2], { glow: 0.5 })
  k.box([1.4, 0.3, 0.05], '#222529', [0, 1.05, 5.22]); k.box([2.44, 0.28, 0.18], '#3a3d41', [0, 0.62, 5.2])
  for (let i = 0; i < 6; i++) k.box([0.6, 0.3, 0.7], ['#7b4a32', '#39546d', '#a08a5c'][i % 3], [(i % 2 ? 1 : -1) * 0.45, 3.12, -3.8 + i * 0.75], { r: 0.06 })
  k.box([1.6, 0.2, 1.6], '#e6e7e6', [0, 3.05, 2.2])
  lights(k, 0.95, 0.98, 5.2, -5.24, 0.15)
})
const truck = make((k) => {
  for (const x of [-0.95, 0.95]) for (const z of [-2.3, -1.35, 2.45]) k.tyre(0.48, 0.3, [x, 0.48, z])
  k.box([1, 0.25, 7], '#2b2d30', [0, 0.72, -0.2])
  k.profile([[1.7, 0.6], [3.5, 0.6], [3.56, 1.5], [3.35, 2.5], [1.7, 2.6]], 2.2, '#f0c02e', [0, 0, 0], { gloss: 0.3, bevel: 0.08 })
  k.add(new THREE.PlaneGeometry(1.9, 0.85), GLASS, [0, 2.02, 3.56], { rot: [-0.2, 0, 0], ...G })
  k.box([2, 0.3, 0.05], '#c22b2b', [0, 1.35, 3.62]); k.box([1.7, 0.3, 0.05], '#2a2c2f', [0, 0.95, 3.62])
  for (const s of [-1, 1]) { k.box([0.03, 0.6, 0.8], GLASS, [s * 1.1, 1.98, 2.75], G); k.box([0.07, 1, 5], '#ffffff', [s * 1.13, 1.5, -1], T); for (let i = 0; i < 6; i++) k.box([0.05, 1, 0.09], '#d9a92c', [s * 1.19, 1.5, -3.3 + i * 0.9]) }
  k.box([2.3, 1, 0.07], '#ffffff', [0, 1.5, -3.5], T); k.box([2.3, 1.3, 0.07], '#ffffff', [0, 1.6, 1.5], T)
  k.box([2.2, 0.1, 5], '#6d5238', [0, 1, -1]); plate(k, 0.66, 3.66, -3.56)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { k.box([0.02, 0.42, 0.6], ['#f3e6c4', '#2b8f9c', '#f3e6c4', '#3d7f3a', '#f3e6c4'][i], [s * 1.172, 1.55, -2.85 + i * 0.9]); k.ball(0.13, ['#d8413a', '#f7e07a', '#2f6fb0', '#e2417c', '#d9862a'][i], [s * 1.18, 1.55, -2.85 + i * 0.9], { scale: [0.12, 1, 1], seg: 8 }) }
    k.rod([s * 1.1, 2.2, 3.4], [s * 1.36, 2.1, 3.55], 0.02, '#222'); k.box([0.16, 0.36, 0.06], '#1d1f22', [s * 1.38, 1.95, 3.55]); seam(k, s * 1.112, 1.5, 2.75, 1.5, 1.0)
    guard(k, 0.58, 0.34, [s * 0.95, 0.48, 2.45], '#26282b')
  }
  k.box([2.2, 0.18, 0.12], '#d9d9d3', [0, 0.72, 3.62]); k.box([2.1, 0.32, 0.5], '#2b8f9c', [0, 2.72, 3.1]); k.box([1.7, 0.16, 0.02], '#f7e07a', [0, 2.72, 3.36])
  seated(k, [0.55, 1.4, 2.6], { ...DRIVER, reach: 0.4 })
  k.add(new THREE.SphereGeometry(1, 14, 8), '#a78c5c', [0, 1.5, -1], { scale: [1.02, 0.75, 2.3] })
  lights(k, 0.85, 1.05, 3.62, -3.55, 0.12)
})

/* Simple stand-ins drawn from far away. */
const far = (w, h, l, y, glassY) =>
  make((k) => {
    k.box([w, h, l], '#ffffff', [0, y + h / 2, 0], { ...T, r: 0 })
    k.box([w + 0.03, h * 0.28, l * 0.9], GLASS, [0, glassY, 0], { ...G, r: 0 })
    k.box([w * 0.8, 0.12, 0.05], '#fff3d2', [0, y + h * 0.3, l / 2], { glow: 1, r: 0 })
    k.box([w * 0.8, 0.12, 0.05], '#d31f1a', [0, y + h * 0.3, -l / 2], { glow: 0.7, r: 0 })
  })
const farRick = make((k) => {
  k.box([0.9, 0.6, 0.8], '#ffffff', [0, 0.8, -0.5], { ...T, r: 0 }); k.box([0.88, 0.35, 0.7], '#ffffff', [0, 1.5, -0.6], { ...T, r: 0 })
  k.box([0.35, 0.8, 0.3], '#c9b48a', [0, 1.2, 0.15], { r: 0 }); k.box([0.06, 0.6, 1.6], '#222', [0, 0.35, 0.3], { r: 0 })
})
const farBike = make((k) => {
  k.box([0.14, 0.7, 1.8], '#24262a', [0, 0.4, 0], { r: 0 }); k.box([0.4, 0.75, 0.35], '#ffffff', [0, 1.25, -0.15], { ...T, r: 0 })
  k.box([0.14, 0.14, 0.05], '#fff3d2', [0, 0.9, 0.9], { glow: 1, r: 0 })
})

const RICK = ['#c1272d', '#1f7a4d', '#1d5fa8', '#7b2d86', '#d9742b']
const PAINT = ['#f1f1ee', '#c3c7ca', '#2a2d32', '#7f1f24', '#2c456e', '#e8e4d8', '#5d6368']
/**
 * count = how many drive around, speed in units / s (1 unit = 10 m), len and wide in units,
 * min = smallest road class it uses (0 lane … 3 trunk). `filter` = slips between lanes.
 */
export const FLEET = [
  { id: 'easybike', geo: easybike, far: far(1.1, 1.4, 2.5, 0.35, 1.35), count: 760, min: 0, speed: [0.5, 0.8], len: 0.3, wide: 0.128, colors: ['#1f8a4f', '#b3262b', '#1f8a4f', '#8f1f2c', '#2767ad'] },
  { id: 'rickshaw', geo: rickshaw, far: farRick, count: 460, min: 0, speed: [0.28, 0.45], len: 0.27, wide: 0.122, colors: RICK },
  { id: 'motorbike', geo: motorbike, far: farBike, count: 430, min: 0, speed: [0.8, 1.35], len: 0.21, wide: 0.085, filter: true, colors: ['#b01c22', '#1d1e21', '#1f4f9b', '#e6e6e2', '#2f3a34'] },
  { id: 'bicycle', geo: bicycle, far: farBike, count: 150, min: 0, speed: [0.35, 0.5], len: 0.19, wide: 0.07, filter: true, colors: ['#6b8fb5', '#d6d2c4', '#6f7f4d', '#9b4f4a'] },
  { id: 'car', geo: car, far: far(1.7, 1.1, 4.3, 0.3, 1.15), count: 190, min: 1, speed: [0.8, 1.25], len: 0.505, wide: 0.2, colors: PAINT },
  { id: 'micro', geo: micro, far: far(1.76, 1.6, 4.6, 0.35, 1.5), count: 70, min: 1, speed: [0.8, 1.1], len: 0.53, wide: 0.2, colors: ['#f3f3f0', '#d5d8da', '#8f969b', '#2d3035'] },
  { id: 'cng', geo: cng, far: far(1.2, 1.35, 2.4, 0.35, 1.35), count: 70, min: 1, speed: [0.6, 0.9], len: 0.28, wide: 0.135, colors: ['#1d7a46', '#23854d'] },
  { id: 'van', geo: van, far: farRick, count: 70, min: 0, speed: [0.25, 0.35], len: 0.3, wide: 0.125, colors: ['#8a6139'] },
  { id: 'bus', geo: bus, far: far(2.5, 2.6, 10.4, 0.5, 2.15), count: 64, min: 3, speed: [0.7, 1.05], len: 1.2, wide: 0.285, colors: ['#b8262c', '#1d5a9c', '#1f7d52', '#e9e6dc', '#d8862a', '#5a2f7a'] },
  { id: 'truck', geo: truck, far: far(2.3, 1.9, 7, 0.6, 2.2), count: 44, min: 3, speed: [0.55, 0.8], len: 0.81, wide: 0.27, colors: ['#a92d28', '#2b6f8f', '#3a7a45'] },
  { id: 'ambulance', geo: ambulance, far: far(1.76, 1.7, 4.6, 0.35, 1.55), count: 8, min: 2, speed: [1, 1.4], len: 0.53, wide: 0.2, colors: ['#ffffff'] },
]
export const fleetById = Object.fromEntries(FLEET.map((f) => [f.id, f]))
