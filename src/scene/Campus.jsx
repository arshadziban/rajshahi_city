import { useMemo } from 'react'
import * as THREE from 'three'
import { mats } from '../lib/materials'
import { roundedBox } from '../lib/geometry'
import { fuse, painted } from '../lib/mapgeo'
import Interactive from './Interactive'
import { Site } from './Landmarks'

/* Rajshahi University and RUET, authored in metres. Each model is fused into one mesh. */

const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })
const unit = new THREE.BoxGeometry(1, 1, 1)
const V = (x, y, z) => new THREE.Vector3(x, y, z)

/** Collects painted parts and lit window panes, then fuses each set into a single mesh. */
function kit(build) {
  const solid = [], lit = []
  const k = {
    add: (g, c, x = 0, y = 0, z = 0) => solid.push(painted(g, c, [x, y, z])),
    /** Box standing on height y. */
    box: (w, h, d, x, y, z, c, r = 0.15) => k.add(r ? roundedBox(w, h, d, Math.min(r, w * 0.45, h * 0.45, d * 0.45)) : unit.clone().scale(w, h, d), c, x, y + h / 2, z),
    cyl: (r0, r1, h, x, y, z, c, s = 32) => k.add(new THREE.CylinderGeometry(r1, r0, h, s), c, x, y + h / 2, z),
    limb: (a, b, r, c) => {
      const d = b.clone().sub(a)
      const g = new THREE.CapsuleGeometry(r, d.length(), 6, 14)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()))
      const m = a.clone().add(b).multiplyScalar(0.5)
      k.add(g, c, m.x, m.y, m.z)
    },
    shape: (s, depth, c, x, y, z) => k.add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 32 }), c, x, y, z),
    pane: (w, h, d, x, y, z) => lit.push(painted(unit.clone().scale(w, h, d), '#fff', [x, y + h / 2, z])),
  }
  build(k)
  return { solid: fuse(solid), lit: lit.length ? fuse(lit) : null }
}
function Kit({ build }) {
  const g = useMemo(() => kit(build), [build])
  return (
    <>
      <mesh geometry={g.solid} material={paint} castShadow receiveShadow />
      {g.lit && <mesh geometry={g.lit} material={mats.window} />}
    </>
  )
}
const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
const steps = (k, n, w, d, x, z, h, c) => {
  for (let i = 0; i < n; i++) k.box(w - i * 1.1, h, d - i * 1.1, x, i * h, z, c, 0.06)
}

/* ——— Rajshahi University ——— */

/** Administration building: long white three-storey front with fins and a raised centre. */
function admin(k) {
  const W = '#eceae3', PANEL = '#d9b9a2', DARK = '#3a3634'
  k.box(94, 0.3, 30, 0, 0, 22, '#5f9240', 0)
  k.box(9, 0.4, 32, 0, 0, 22, '#cfc6b4', 0)
  k.box(92, 11, 22, 0, 0, -4, W)
  for (const x of [-42, 0, 42]) {
    k.box(x ? 12 : 16, x ? 12 : 13, 30, x, 0, -2, W)
    k.box(x ? 13 : 17, 0.6, 31, x, x ? 12 : 13, -2, '#d8d5cc')
  }
  for (let f = 0; f < 3; f++) {
    const y = 0.8 + f * 3.55
    for (const s of [-1, 1]) {
      k.box(28, 2.5, 0.4, s * 22, y, 7.05, DARK, 0)
      for (let i = 0; i < 11; i++) {
        k.box(0.9, 2.6, 0.9, s * 22 + (i - 5) * 2.7, y, 7.3, i % 2 ? PANEL : W, 0)
        if (i < 10) k.pane(1.1, 1.2, 0.3, s * 22 + (i - 4.5) * 2.7, y + 0.7, 7.2)
      }
      k.box(28.5, 0.5, 1.4, s * 22, y + 2.7, 7.5, W, 0.1)
    }
    for (const x of [-46, -42, -38, 38, 42, 46]) k.box(1.8, 1.9, 0.3, x * 0.95 + Math.sign(x) * 2, y + 0.5, 13, DARK, 0)
    for (const x of [-5, 0, 5]) if (f) { k.box(3, 2, 0.3, x, y + 0.5, 13, DARK, 0); k.pane(1.4, 1.2, 0.4, x, y + 0.9, 13) }
  }
  k.box(15, 0.7, 8, 0, 4, 16, '#d8d5cc')
  for (const x of [-6.5, 6.5]) k.cyl(0.5, 0.5, 4, x, 0, 19, W, 18)
  k.box(6, 3.2, 0.4, 0, 0, 13, DARK, 0)
  steps(k, 3, 13, 5, 0, 17, 0.25, '#c4bbaa')
  // small memorial on the lawn
  k.cyl(3, 2.8, 0.7, 0, 0.3, 30, '#d8d1c2')
  k.box(3, 1.6, 1.2, 0, 1, 30, '#f2efe8')
}

/** Central Library: white concrete frame filled with red brick panels and narrow slits. */
function library(k) {
  const W = '#e9e7e1', RED = '#8e3a32', DARK = '#33211e'
  k.box(50, 16, 58, 0, 0, 0, RED)
  for (const [n, half, rot] of [[5, 29, 0], [5, 29, 2], [6, 25, 1], [6, 25, 3]]) {
    const span = rot % 2 ? 58 : 50, step = span / n
    const put = (w, h, d, u, y, out, c) => {
      const flip = rot === 0 || rot === 1 ? 1 : -1
      if (rot % 2) k.box(d, h, w, flip * (half + out), y, u, c, 0)
      else k.box(w, h, d, u, y, flip * (half + out), c, 0)
    }
    for (let i = 0; i <= n; i++) put(1.3, 16.6, 1.3, -span / 2 + i * step, 0, 0.4, W)
    for (const y of [4, 8, 12, 15.8]) put(span + 1, 0.8, 1.5, 0, y, 0.4, W)
    for (let f = 0; f < 4; f++) for (let i = 0; i < n; i++) for (const o of [-0.3, 0, 0.3]) put(0.9, 2.5, 0.2, -span / 2 + (i + 0.5 + o) * step, f * 4 + 0.9, 0.08, DARK)
  }
  k.box(51.5, 0.7, 59.5, 0, 16.3, 0, W)
  k.box(12, 4, 12, 8, 17, -8, W)
  k.box(12, 0.6, 7, 0, 3.7, 32, W)
  for (const x of [-5.3, 5.3]) k.box(0.9, 3.7, 0.9, x, 0, 35, W, 0.1)
  k.box(8, 3.2, 0.3, 0, 0, 29.6, '#22262a', 0)
  for (const x of [-20, -10, 0, 10, 20]) for (const y of [5.6, 9.6, 13.4]) k.pane(1, 1.4, 0.3, x, y, 29.25)
}

/** Senate Building: low cream hall with a deep flat roof and a projecting porch. */
function senate(k) {
  const C = '#e3d3a4', TRIM = '#c4ad78'
  k.box(46, 6, 24, 0, 0, 0, C)
  k.box(50, 1, 28, 0, 6, 0, TRIM)
  for (let i = -5; i <= 5; i++) {
    k.box(0.8, 6, 0.8, i * 4.4, 0, 13, '#f0e6c6', 0.1)
    if (i < 5) { k.box(2, 3, 0.3, i * 4.4 + 2.2, 1.6, 12.1, '#4a4034', 0); k.pane(1, 1.6, 0.4, i * 4.4 + 2.2, 2.2, 12.1) }
  }
  k.box(16, 0.9, 12, -12, 4.6, 18, '#8a5a4a')
  for (const x of [-18.5, -5.5]) k.box(1.6, 4.6, 1.6, x, 0, 22.5, '#5b4a40', 0.1)
}

/** Shabash Bangladesh: two freedom fighters before a tall slab pierced by a circle. */
function shabash(k) {
  const RED = '#a4493a', DEEP = '#8a3a2f', WHITE = '#e6e1d6'
  // stepped plinth with red terracotta panels
  for (let i = 0; i < 4; i++) k.add(new THREE.CylinderGeometry(8.6 - i * 0.7, 8.6 - i * 0.7, 0.36, 8).rotateY(Math.PI / 8).scale(1.15, 1, 0.8), i % 2 ? '#d3b9aa' : WHITE, 0, 0.18 + i * 0.36, 0)
  k.box(8, 1.2, 2, 0, 0, 6.3, WHITE, 0.08)
  for (const x of [-2.6, 0, 2.6]) k.box(2, 0.7, 0.1, x, 0.25, 7.32, RED, 0)
  // slab with circular opening
  const slab = poly([[-1.5, 0], [1.5, 0], [1.5, 11.2], [-1.5, 11.2]])
  const hole = new THREE.Path()
  hole.absarc(0, 7.9, 1.1, 0, Math.PI * 2, true)
  slab.holes.push(hole)
  k.shape(slab, 0.9, WHITE, 0, 1.4, -2.4)
  k.box(3.2, 0.3, 1.1, 0, 12.5, -1.95, '#d3cdbf', 0.05)
  // relief walls
  for (const s of [-1, 1]) {
    k.box(3.6, 2.5, 0.6, s * 3.9, 1.4, -0.6, WHITE, 0.06)
    k.box(3, 1.9, 0.1, s * 3.9, 1.7, -0.27, '#cfc8b9', 0.03)
    for (let i = 0; i < 4; i++) k.limb(V(s * 3.9 - 1.1 + i * 0.72, 1.95, -0.2), V(s * 3.9 - 1 + i * 0.75, 3.1, -0.2), 0.13, '#b9b1a1')
  }
  k.box(3.4, 1.9, 2.4, 0, 1.4, 0.2, DEEP, 0.1)
  const man = (x, z, h, lean, arm) => {
    const p = (dx, y, dz = 0) => V(x + dx + lean * y, 3.3 + y * h, z + dz)
    k.limb(p(-0.32, 0.2, 0.05), p(-0.24, 1.75), 0.29, RED)
    k.limb(p(0.34, 0.2, 0.25), p(0.24, 1.75), 0.29, RED)
    k.limb(p(0, 1.6), p(0, 2.9), 0.47, RED)
    k.limb(p(-0.42, 3), p(0.42, 3), 0.27, RED)
    k.limb(p(0, 3.2), p(0, 3.5), 0.17, RED)
    k.add(new THREE.SphereGeometry(0.34, 24, 18).scale(0.88, 1.15, 0.95), RED, ...p(0, 3.85, 0.05).toArray())
    if (arm) {
      // raised fist
      k.limb(p(0.55, 3, 0), p(0.98, 3.45, 0.2), 0.17, RED)
      k.limb(p(0.98, 3.45, 0.2), p(0.72, 4.35, 0.2), 0.15, RED)
      k.add(new THREE.SphereGeometry(0.21, 16, 12), RED, ...p(0.7, 4.5, 0.2).toArray())
    } else k.limb(p(0.55, 2.95), p(0.75, 2.1, 0.4), 0.17, RED)
    // rifle held low across the body
    k.limb(p(-0.55, 2.95), p(-0.75, 2.15, 0.25), 0.17, RED)
    k.limb(p(-0.75, 2.15, 0.25), p(-0.2, 1.75, 0.6), 0.14, RED)
    k.limb(p(-1.25, 1.55, 0.6), p(0.95, 2.25, 0.6), 0.075, DEEP)
  }
  man(-0.62, -0.05, 1.08, 0.02, true)
  man(0.68, 0.45, 0.94, -0.02, false)
}

/** Central Mosque: white arcades edged in pale blue around a domed square hall. */
function mosque(k) {
  const W = '#f3f3ef', BLUE = '#78aed0', DARK = '#3c4a55'
  k.box(74, 0.3, 40, 2, 0, 26, '#c9c1b2', 0)
  k.box(34, 1, 34, 0, 0, -6, '#d9d6cd')
  k.box(27, 7, 27, 0, 1, -6, '#8fa6b4')
  for (let r = 0; r < 4; r++) for (let i = 0; i <= 12; i++) {
    const u = -15 + i * 2.5, a = (r * Math.PI) / 2
    k.cyl(0.42, 0.42, 7, Math.cos(a) * u + Math.sin(a) * 15, 1, -6 - Math.sin(a) * u + Math.cos(a) * 15, W, 14)
    if (i < 12) k.pane(...(r % 2 ? [0.2, 3, 1.1] : [1.1, 3, 0.2]), Math.cos(a) * (u + 1.25) + Math.sin(a) * 13.6, 2.4, -6 - Math.sin(a) * (u + 1.25) + Math.cos(a) * 13.6)
  }
  k.box(34, 1.2, 34, 0, 8, -6, W)
  k.box(34.6, 0.5, 34.6, 0, 9, -6, BLUE)
  k.cyl(10.4, 10.4, 1.8, 0, 9.4, -6, W, 64)
  // ribbed dome
  const dome = new THREE.SphereGeometry(10, 96, 28, 0, Math.PI * 2, 0, Math.PI / 2)
  const p = dome.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i))
    const rib = 1 + 0.018 * Math.cos(a * 24)
    p.setXYZ(i, p.getX(i) * rib, p.getY(i) * 0.72, p.getZ(i) * rib)
  }
  dome.computeVertexNormals()
  k.add(dome, '#c3dcea', 0, 11.1, -6)
  k.cyl(0.35, 0.05, 2.6, 0, 18.2, -6, '#d8b24a', 12)
  // front arcade
  const bay = (x, z, turn) => {
    const s = poly([[-3, 0], [3, 0], [3, 5.6], [-3, 5.6]])
    const o = new THREE.Path()
    o.moveTo(-2.6, 0.01); o.lineTo(-2.6, 2.2); o.quadraticCurveTo(-2.4, 4.7, 0, 4.7); o.quadraticCurveTo(2.4, 4.7, 2.6, 2.2); o.lineTo(2.6, 0.01)
    s.holes.push(o)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false, curveSegments: 16 })
    k.add(turn ? g.rotateY(Math.PI / 2) : g, W, x, 0.6, z)
  }
  for (let i = -5; i <= 5; i++) { bay(i * 6, 22); bay(i * 6, 16.5) }
  k.box(67, 0.8, 7.6, 0, 6.1, 19.4, W)
  k.box(67.6, 0.5, 8.2, 0, 6.7, 19.4, BLUE)
  k.box(66, 0.6, 7, 0, 0, 19.4, '#d9d6cd')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) bay(s * 33 - 0.3, 13 - i * 6, true)
    k.box(5, 0.7, 19, s * 33 - s * 2, 6.1, 7, W)
    k.box(5.4, 0.4, 19.4, s * 33 - s * 2, 6.7, 7, BLUE)
  }
  // slim blue minaret
  k.cyl(1.2, 0.9, 27, 24, 0, -14, BLUE, 28)
  for (const y of [18, 25]) k.cyl(1.9, 1.9, 0.6, 24, y, -14, W, 28)
  k.cyl(0.9, 0.05, 3.5, 24, 27, -14, DARK, 24)
}

/** Central Shaheed Minar: tapering white pillars on a stepped mound before a mosaic wall. */
function minar(k) {
  const W = '#efece4', BRICK = '#9a4b38'
  k.cyl(23, 23, 0.5, 0, 0, 4, '#5f9240', 72)
  k.cyl(15, 11, 2.4, 0, 0.4, 0, '#6a9a48', 72)
  for (let i = 0; i < 9; i++) k.box(10, 0.55 + i * 0.3, 0.7, 0, 0, 16.4 - i * 0.64, i % 2 ? '#cdc5b6' : '#dcd5c7', 0.04)
  k.cyl(8.5, 8.5, 0.3, 0, 2.75, 0, '#cdc5b6', 64)
  for (const z of [-1.9, 1.5]) for (const s of [-1, 1]) {
    // each pillar leans gently out toward a pointed tip
    k.shape(poly([[s * 0.9, 0], [s * 2.3, 0], [s * 2.05, 9], [s * 2.75, 17.5], [s * 1.35, 14.2], [s * 1.05, 9]]), 0.9, W, 0, 3, z)
  }
  k.box(2.8, 1.4, 0.7, 0, 12.6, 1.6, W, 0.08)
  k.box(2.8, 1.4, 0.7, 0, 12.6, -1.8, W, 0.08)
  for (const s of [-1, 1]) k.box(0.7, 1.2, 4, s * 1.7, 10.4, -0.1, W, 0.08)
  // curved mosaic wall
  const colors = [BRICK, '#7c3b30', '#c98a4a', '#4f4a4c', BRICK, '#d9c79a', '#8d4434']
  const n = 46
  for (let i = 0; i < n; i++) for (let r = 0; r < 6; r++) {
    const a = Math.PI * (1.16 + (0.68 * i) / (n - 1))
    const branch = Math.abs(((i + r * 2) % 15) - 7) < 1.2 + r * 0.25
    const g = new THREE.BoxGeometry(0.62, 0.72, 0.4).rotateY(-a + Math.PI / 2)
    k.add(g, branch ? '#dfd3a6' : colors[(i * 7 + r * 5 + ((i * r) % 3)) % 7], Math.cos(a) * 11.5, 3.1 + r * 0.72, Math.sin(a) * 11.5 + 3)
  }
  // low white walls sweeping down either side
  for (const s of [-1, 1]) {
    k.shape(poly([[s * 5.6, 0], [s * 20, 0], [s * 20, 1.5], [s * 5.6, 4.3]]), 0.5, W, 0, 0, 9.4)
    k.box(0.9, 4.8, 0.9, s * 5.4, 0, 9.6, BRICK, 0.06)
    k.box(0.9, 1.9, 0.9, s * 20.2, 0, 9.6, BRICK, 0.06)
  }
  for (const s of [-1, 1]) for (const z of [2, 12]) { k.cyl(0.12, 0.08, 8, s * 13, 0.4, z, '#d9d9d6', 10); k.pane(0.7, 0.3, 0.7, s * 13, 8.4, z) }
}

/** Shaheed Smriti Sangrahashala, simplified from its eight-sided plan. */
function memory(k) {
  k.add(new THREE.CylinderGeometry(9, 9, 4.6, 8).rotateY(Math.PI / 8).toNonIndexed(), '#93493a', 0, 2.3, 0)
  k.add(new THREE.CylinderGeometry(9.9, 9.9, 0.7, 8).rotateY(Math.PI / 8).toNonIndexed(), '#e4ded0', 0, 4.9, 0)
  k.add(new THREE.CylinderGeometry(4, 4.4, 1.6, 8).rotateY(Math.PI / 8).toNonIndexed(), '#e4ded0', 0, 6, 0)
  k.box(4, 3, 1, 0, 0, 8.4, '#2f2a28', 0.05)
  k.pane(2, 1.8, 0.2, 0, 0.5, 8.95)
}

/** University stadium: open field ringed by low stepped stands and a small pavilion. */
function stadium(k) {
  const disc = (rx, rz, h, y, c) => k.add(new THREE.CylinderGeometry(1, 1, h, 96).scale(rx, 1, rz), c, 0, y, 0)
  disc(88, 100, 0.3, 0.1, '#b89468')
  disc(76, 88, 0.3, 0.2, '#689a42')
  k.box(3.2, 0.2, 20, 0, 0.3, 0, '#c2aa78', 0)
  const stand = (a0, a1) => {
    for (let t = 0; t < 5; t++) {
      const s = new THREE.Shape(), r = 90 + t * 2.4, n = 40
      for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r * 1.1) }
      for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; s.lineTo(Math.cos(a) * (r + 2.4), Math.sin(a) * (r + 2.4) * 1.1) }
      k.add(new THREE.ExtrudeGeometry(s, { depth: 1 + t * 1.1, bevelEnabled: false }).rotateX(-Math.PI / 2), ['#b9b2a5', '#a25a4c', '#c7c0b2', '#6d7fa3', '#b9b2a5'][t])
    }
  }
  stand(-0.85, 0.85)
  stand(Math.PI - 1.1, Math.PI - 0.22)
  stand(Math.PI + 0.22, Math.PI + 1.1)
  k.box(12, 9, 34, -96, 0, 0, '#ece6d8')
  k.box(20, 0.8, 38, -92, 10, 0, '#4f6fa0')
  for (const z of [-12, -4, 4, 12]) { k.box(0.3, 3, 5, -89.9, 4.6, z, '#33424c', 0); k.pane(0.4, 1.4, 2.6, -89.9, 5.4, z) }
}

/* ——— RUET ——— */

/** Main gate: pale pylon with one long curved beam and a small round-ended gatehouse. */
function gate(k) {
  const G = '#c9d3da', DEEP = '#9fb0bb'
  k.shape(poly([[-2.6, 0], [2.6, 0], [2.2, 11.6], [-2.2, 11.6]]), 2.2, G, 0, 0, -1.1)
  for (let i = 0; i < 3; i++) k.box(2.9 - i * 0.4, 0.5, 0.12, 0, 6.8 - i * 0.95, 1.16, '#2c4a66', 0)
  k.add(new THREE.CylinderGeometry(0.65, 0.65, 0.14, 28).rotateX(Math.PI / 2), '#d8a83c', 0, 8.6, 1.16)
  const beam = new THREE.Shape()
  beam.moveTo(-3.4, 11.4); beam.lineTo(-3.4, 10.5); beam.quadraticCurveTo(13, 10.4, 25, 5.6); beam.lineTo(25.4, 6.7); beam.quadraticCurveTo(14, 12, -3.4, 11.4)
  k.shape(beam, 2.6, '#dfe5e9', 0, 0, -1.3)
  k.shape(poly([[23.6, 0], [25.6, 0], [25.4, 6.7], [24.2, 6.7]]), 2, G, 0, 0, -1)
  // steel truss to the left
  for (const y of [8.9, 10.3]) for (const z of [-0.6, 0.6]) k.limb(V(-22, y, z), V(-2, y, z), 0.09, '#8a939a')
  for (let i = 0; i < 14; i++) { const x = -22 + i * 1.43; k.limb(V(x, 8.9, 0.6), V(x + 0.71, 10.3, 0.6), 0.06, '#8a939a'); k.limb(V(x + 0.71, 10.3, 0.6), V(x + 1.43, 8.9, 0.6), 0.06, '#8a939a') }
  k.box(1.2, 10.6, 1.4, -22, 0, 0, G)
  // gatehouse
  k.box(10, 3.8, 5, 3, 0, -4.6, DEEP)
  k.cyl(2.5, 2.5, 3.8, 8, 0, -4.6, DEEP, 36)
  k.box(10.6, 0.5, 5.8, 3, 3.8, -4.6, '#e6ebee')
  k.cyl(2.9, 2.9, 0.5, 8.2, 3.8, -4.6, '#e6ebee', 36)
  for (const x of [-0.8, 5.4]) { k.box(2.6, 1.9, 0.2, x, 1.1, -2.05, '#27506e', 0); k.pane(1.4, 1, 0.3, x, 1.5, -2.05) }
  for (const x of [-3, 0, 3, 6]) k.add(new THREE.SphereGeometry(1, 18, 12).scale(1.5, 0.8, 0.9), '#5f8f34', x, 0.5, 3)
}

/** RUET Shaheed Minar: open white frames stepping up to a red centre panel. */
function ruetMinar(k) {
  const W = '#f1efe9', BRICK = '#9c5341'
  for (let i = 0; i < 4; i++) k.box(26 - i * 2.4, 0.5, 14 - i * 2, 0, i * 0.45, 0, i % 2 ? '#ae6853' : BRICK, 0.05)
  k.box(5, 0.5, 5, 0, 1.2, 4, '#b7745f', 0.05)
  for (const x of [-1.6, -0.55, 0.55, 1.6]) k.box(0.36, 7.4, 0.9, x, 1.9, -1, W, 0.05)
  k.box(3.6, 0.5, 0.95, 0, 9.1, -1, W, 0.05)
  k.box(3, 6.2, 0.2, 0, 2.2, -1.2, '#a92a33', 0)
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = s * (3.6 + i * 0.95), h = 5.6 - i * 0.6
    k.box(0.3, h, 1.1, x, 1.9, -0.8 + i * 0.35, W, 0.05)
    k.box(0.62, 0.32, 1.1, x + s * 0.2, 1.7 + h, -0.8 + i * 0.35, W, 0.05)
  }
}

/** RUET administration building with open balconies and an angular entrance canopy. */
function ruetAdmin(k) {
  const W = '#e4e1d8'
  k.box(52, 11, 18, 0, 0, 0, '#d3d0c6')
  for (let f = 0; f < 3; f++) {
    k.box(53, 0.5, 21, 0, 3.4 + f * 3.6, 0.8, W, 0.1)
    if (f) k.box(52.5, 1, 0.25, 0, f * 3.6 + 0.2, 11, W, 0.05)
    for (let i = 0; i < 12; i++) { k.box(2.6, 2.2, 0.2, -23.4 + i * 4.25, f * 3.6 + 0.8, 9.05, '#46545c', 0); if (f) k.pane(1.4, 1.1, 0.3, -23.4 + i * 4.25, f * 3.6 + 1.4, 9.05) }
  }
  for (let i = 0; i <= 12; i++) k.box(0.55, 11, 0.7, -25.5 + i * 4.25, 0, 10.8, W, 0.05)
  k.box(53, 0.8, 21, 0, 11, 0.8, W, 0.1)
  k.shape(poly([[-5, 3.6], [5, 3.6], [9, 7.4], [8.4, 7.9], [4.6, 4.3], [-5, 4.3]]), 9, '#f1eee6', 0, 0, 10)
  for (const x of [-4, 4]) k.box(0.7, 3.6, 0.7, x, 0, 18, W, 0.05)
}

export default function Campus() {
  return (
    <>
      <Interactive id="ru">
        <Site at="ruAdmin" scale={1.05}><Kit build={admin} /></Site>
        <Site at="ruLibrary" scale={1}><Kit build={library} /></Site>
      </Interactive>
      <Interactive id="shabash">
        <Site at="shabash" scale={1.9}><Kit build={shabash} /></Site>
        <Site at="senate" scale={1}><Kit build={senate} /></Site>
      </Interactive>
      <Interactive id="ruMosque"><Site at="ruMosque" scale={1}><Kit build={mosque} /></Site></Interactive>
      <Interactive id="ruMinar">
        <Site at="ruMinar" scale={1.2}><Kit build={minar} /></Site>
        <Site at="memory" scale={1}><Kit build={memory} /></Site>
      </Interactive>
      <Interactive id="ruet">
        <Site at="ruetGate" scale={1.1}><Kit build={gate} /></Site>
        <Site at="ruetMinar" scale={1.5}><Kit build={ruetMinar} /></Site>
        <Site at="ruetAdmin" scale={1}><Kit build={ruetAdmin} /></Site>
      </Interactive>
      <Site at="stadium" scale={1}><Kit build={stadium} /></Site>
    </>
  )
}
