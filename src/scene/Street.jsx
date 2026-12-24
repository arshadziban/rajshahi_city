import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { kit, vehicleMat } from '../lib/kit'
import { seated } from '../lib/people'
import { EDGES, LOOPS, MEDIANS, MORS, ROAD_Y, inBounds, nearestRoad, solidAt } from '../lib/roads'
import { uniforms } from '../lib/materials'
import { pick, range, rng } from '../lib/noise'

const _o = new THREE.Object3D()
const _c = new THREE.Color()
const _v = new THREE.Vector2()
const make = (fn, scale) => { const k = kit(); fn(k); return k.done(scale) }

/* ——— Street lamps ——— */
const POLE = '#d9dbd8', WARM = '#fff1cf'
/** "Crown" lamp of the main avenues: two tiers of curved arms with round lights. */
const crownLamp = make((k) => {
  k.cyl(0.2, 0.26, 0.5, '#8d9094', [0, 0.25, 0], { seg: 14 }); k.cyl(0.06, 0.12, 8.2, POLE, [0, 4.5, 0], { seg: 12, gloss: 0.4 })
  k.cyl(0.13, 0.13, 0.12, '#c9a24a', [0, 5.9, 0], { seg: 14, gloss: 0.7 }); k.cyl(0.13, 0.13, 0.12, '#c9a24a', [0, 7.6, 0], { seg: 14, gloss: 0.7 })
  for (const [y, n, R] of [[6.1, 6, 1.35], [7.7, 5, 0.85]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a)
    const P = [[0.05, 0], [R * 0.45, 0.08], [R * 0.85, 0.42], [R, 0.85]]
    for (let j = 1; j < 4; j++) k.rod([s * P[j - 1][0], y + P[j - 1][1], c * P[j - 1][0]], [s * P[j][0], y + P[j][1], c * P[j][0]], 0.03, POLE, { gloss: 0.4 })
    k.cyl(0.09, 0.05, 0.1, '#c9a24a', [s * R, y + 0.88, c * R], { gloss: 0.7 })
    k.ball(0.17, WARM, [s * R, y + 1.07, c * R], { glow: 1.5, seg: 12 })
  }
  k.ball(0.2, WARM, [0, 8.8, 0], { glow: 1.5, seg: 12 })
})
/** "Butterfly" lamp of the Bilsimla - Kashiadanga road: a pair of open wings, one light on each. */
const butterflyLamp = make((k) => {
  k.cyl(0.2, 0.26, 0.5, '#8d9094', [0, 0.25, 0], { seg: 14 }); k.cyl(0.07, 0.13, 8, POLE, [0, 4.3, 0], { seg: 12, gloss: 0.4 })
  for (const s of [-1, 1]) {
    const wing = [[0, 7.2], [0.7, 8.4], [1.7, 9.2], [2.5, 9.1], [2.5, 8.3], [1.9, 7.6], [1.2, 7.3], [1.7, 6.9], [1.6, 6.2], [0.9, 6.1], [0.3, 6.6], [0, 7.2]]
    for (let i = 1; i < wing.length; i++) k.rod([s * wing[i - 1][0], wing[i - 1][1], 0], [s * wing[i][0], wing[i][1], 0], 0.035, i < 7 ? '#ffd98a' : '#8fd0ff', { glow: 0.8 })
    k.rod([0, 7.3, 0], [s * 1.9, 8.5, 0], 0.04, POLE, { gloss: 0.4 })
    k.box([0.75, 0.09, 0.3], '#5f6468', [s * 1.95, 8.52, 0], { rot: [0, 0, s * 0.2] }); k.box([0.62, 0.03, 0.24], WARM, [s * 1.95, 8.45, 0], { rot: [0, 0, s * 0.2], glow: 1.6 })
  }
})
/** Plain curved LED pole for secondary streets, standing on the footpath. */
const armLamp = make((k) => {
  k.cyl(0.05, 0.1, 6.4, '#b9bdbf', [0, 3.2, 0], { gloss: 0.4 })
  k.rod([0, 6.35, 0], [0.7, 6.85, 0], 0.04, '#b9bdbf'); k.rod([0.7, 6.85, 0], [1.6, 6.95, 0], 0.035, '#b9bdbf')
  k.box([0.7, 0.08, 0.26], '#5f6468', [1.8, 6.96, 0]); k.box([0.55, 0.03, 0.2], '#eef4ff', [1.8, 6.9, 0], { glow: 1.8 })
})
/** Concrete electricity pole with crossarms and a tangle of cable. */
const powerPole = make((k) => {
  k.cyl(0.09, 0.16, 9, '#a7a39a', [0, 4.5, 0], { seg: 8 })
  k.box([1.7, 0.1, 0.1], '#6d6a64', [0, 8.6, 0]); k.box([1.2, 0.1, 0.1], '#6d6a64', [0, 7.7, 0])
  for (const x of [-0.75, 0, 0.75]) k.cyl(0.04, 0.05, 0.2, '#6b3a2a', [x, 8.75, 0])
  k.add(new THREE.TorusGeometry(0.24, 0.03, 5, 14), '#17181a', [0.12, 6.5, 0.12]); k.add(new THREE.TorusGeometry(0.17, 0.025, 5, 12), '#17181a', [-0.12, 6.2, 0.13])
  k.box([0.3, 0.4, 0.18], '#8f9698', [0, 5.6, 0.18])
})

/* ——— Footpath life: tea stalls, fruit vans, fuchka carts, traffic police ——— */
const umbrella = (k, x, y, z, R, a, b) => {
  k.rod([x, 0.6, z], [x, y + 0.45, z], 0.025, '#d5d5d0')
  for (let i = 0; i < 8; i++) k.add(new THREE.ConeGeometry(R, 0.45, 1, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), i % 2 ? a : b, [x, y + 0.22, z])
  k.add(new THREE.ConeGeometry(R * 0.98, 0.42, 8, 1, true).scale(-1, 1, 1), '#7a5a4a', [x, y + 0.2, z])
}
const teaStall = make((k) => {
  k.box([2.1, 0.85, 1], '#3c6f8c', [0, 0.45, 0]); k.box([2.3, 0.06, 1.2], '#8a6a48', [0, 0.92, 0])
  for (const x of [-1, 1]) for (const z of [-0.5, 0.5]) k.rod([x, 0, z], [x, 2.3, z], 0.035, '#6d5238')
  k.box([2.7, 0.05, 2], '#8f989c', [0, 2.35, 0.2], { rot: [0.12, 0, 0] })
  k.box([2, 0.04, 0.3], '#8a6a48', [0, 1.6, -0.4]); k.box([2, 1.2, 0.04], '#6b5038', [0, 1.6, -0.55])
  for (let i = 0; i < 12; i++) k.cyl(0.055, 0.055, 0.2, ['#c8372d', '#e6b52d', '#2f8a5a', '#d9d5ca'][i % 4], [-0.85 + i * 0.155, 1.73, -0.4], { gloss: 0.5 })
  for (let i = 0; i < 6; i++) k.cyl(0.04, 0.03, 0.09, '#c98a4a', [-0.7 + i * 0.13, 1, 0.3], { gloss: 0.8 })
  k.ball(0.17, '#b9bcc0', [0.6, 1.1, 0.1], { gloss: 0.9 }); k.ball(0.09, '#fff1cf', [0, 2.05, 0], { glow: 1.6 })
  for (const x of [-0.7, 0.75]) { k.box([1.1, 0.05, 0.28], '#7c5b3b', [x, 0.42, 1.25]); for (const d of [-0.45, 0.45]) k.box([0.05, 0.42, 0.24], '#64482f', [x + d, 0.21, 1.25]) }
  seated(k, [-0.75, 0.45, 1.25], { top: '#d5d0c0', legs: '#3d5a86', foot: 0.05 }); seated(k, [0.7, 0.45, 1.25], { top: '#a24a3f', legs: '#2b3038', foot: 0.05 })
  seated(k, [0.2, 0.7, -0.3], { top: '#e9e6da', legs: '#5a4a6a', foot: 0.1 })
})
const fruitVan = make((k) => {
  k.spoked(0.34, [-0.6, 0.34, -0.5]); k.spoked(0.34, [0.6, 0.34, -0.5]); k.spoked(0.34, [0, 0.34, 1.1])
  k.box([1.3, 0.08, 1.9], '#7a5a3a', [0, 0.72, -0.2])
  const F = ['#f0a21c', '#d8402c', '#7fae3a', '#f3cf3b', '#8a2a4a']
  for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) {
    const c = F[(a * 2 + b) % 5]
    for (let i = 0; i < 9; i++) k.ball(0.075, c, [-0.42 + a * 0.42 + ((i % 3) - 1) * 0.12, 0.84 + (i === 4 ? 0.09 : 0), -0.9 + b * 0.46 + (Math.floor(i / 3) - 1) * 0.13], { gloss: 0.25, seg: 6 })
  }
  umbrella(k, 0.3, 2.1, -0.2, 1.35, '#d8453e', '#f0c13a')
})
const fuchkaCart = make((k) => {
  for (const x of [-0.62, 0.62]) k.spoked(0.3, [x, 0.3, 0])
  k.box([1.15, 0.6, 0.8], '#c23a5a', [0, 0.72, 0]); k.box([1.17, 0.1, 0.82], '#f1c338', [0, 0.95, 0])
  k.box([1.1, 0.65, 0.74], '#a9c4cc', [0, 1.36, 0], { gloss: 1 }); k.box([1.3, 0.06, 0.95], '#d8453e', [0, 1.74, 0])
  for (let i = 0; i < 24; i++) k.ball(0.055, '#d99a45', [-0.42 + (i % 8) * 0.12, 1.75 + 0.08 + Math.floor(i / 16) * 0.07, -0.2 + (Math.floor(i / 8) % 2) * 0.18], { seg: 6 })
  k.ball(0.08, '#fff1cf', [0, 1.98, 0.35], { glow: 1.6 })
  umbrella(k, 0, 2.2, 0, 1.2, '#2f8f6a', '#f4efe2')
})
const policeBox = make((k) => {
  k.cyl(0.95, 1.05, 0.35, '#e9e5da', [0, 0.18, 0], { seg: 20 })
  for (let i = 0; i < 12; i++) if (i % 2) k.add(new THREE.CylinderGeometry(1.0, 1.06, 0.34, 3, 1, true, (i / 12) * 6.283, 0.5236), '#b3202c', [0, 0.18, 0], { scale: [1.01, 1, 1.01] })
  // officer: pale blue shirt, navy trousers, white cap, raised arm
  for (const s of [-1, 1]) { k.cyl(0.085, 0.06, 0.85, '#1c2740', [s * 0.09, 0.8, 0]); k.box([0.1, 0.08, 0.26], '#15120f', [s * 0.09, 0.39, 0.04]) }
  k.add(new THREE.CapsuleGeometry(0.16, 0.34, 4, 12), '#8fb3cf', [0, 1.48, 0], { scale: [1.2, 1, 0.78] }); k.box([0.4, 0.4, 0.3], '#d7ef3a', [0, 1.5, 0], { r: 0.1, glow: 0.05 })
  k.ball(0.11, '#8a5a3c', [0, 1.95, 0.01]); k.cyl(0.13, 0.12, 0.09, '#f4f4f0', [0, 2.05, 0], { seg: 14 })
  k.rod([0.2, 1.7, 0], [0.5, 1.9, 0.1], 0.05, '#8fb3cf'); k.rod([0.5, 1.9, 0.1], [0.55, 2.2, 0.15], 0.04, '#8a5a3c'); k.rod([-0.2, 1.7, 0], [-0.75, 1.65, 0.05], 0.045, '#8fb3cf')
  umbrella(k, -0.55, 2.7, -0.4, 1.2, '#1f5aa6', '#f4f4f0')
})
/** Horse statue at Ghora Chattar. */
const horse = make((k) => {
  const B = '#e9e4d6'
  k.cyl(1.1, 1.4, 1.6, '#8a4a3a', [0, 0.8, 0], { seg: 24 }); k.cyl(1.25, 1.25, 0.15, '#e9e2d0', [0, 1.65, 0], { seg: 24 })
  k.add(new THREE.CapsuleGeometry(0.42, 1.05, 6, 16), B, [0, 3.05, 0], { rot: [Math.PI / 2 - 0.35, 0, 0] })
  k.rod([0, 3.35, 0.62], [0, 4.25, 1.1], 0.3, B, { r1: 0.17, seg: 12 }); k.ball(0.24, B, [0, 4.3, 1.15], { scale: [0.8, 1, 1] }); k.rod([0, 4.28, 1.15], [0, 3.95, 1.72], 0.19, B, { r1: 0.11, seg: 10 })
  for (const s of [-1, 1]) {
    k.rod([s * 0.08, 4.45, 1.05], [s * 0.1, 4.7, 1.05], 0.06, B, { r1: 0.01 })
    k.rod([s * 0.24, 2.8, -0.6], [s * 0.26, 2.2, -0.75], 0.17, B, { r1: 0.1 }); k.rod([s * 0.26, 2.2, -0.75], [s * 0.26, 1.7, -0.6], 0.1, B, { r1: 0.08 })
    k.rod([s * 0.22, 3.1, 0.6], [s * 0.25, 3.05 + s * 0.12, 1.2], 0.14, B, { r1: 0.08 }); k.rod([s * 0.25, 3.05 + s * 0.12, 1.2], [s * 0.25, 2.55, 1.25], 0.08, B, { r1: 0.06 })
  }
  for (let i = 0; i < 7; i++) k.ball(0.13, '#5a4632', [0, 3.6 + i * 0.13, 0.55 + i * 0.075])
  k.rod([0, 2.95, -0.85], [0, 2.0, -1.35], 0.12, '#5a4632', { r1: 0.05 })
}, 0.17)
/** Planted roundabout with a plain monument. */
const island = (R) => make((k) => {
  k.cyl(R, R, 0.35, '#d8d3c6', [0, 0.17, 0], { seg: 48 }); k.cyl(R - 0.25, R - 0.25, 0.14, '#4a7a2c', [0, 0.36, 0], { seg: 48 })
  const n = Math.floor(R * 5)
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; k.ball(0.32, ['#2f6a26', '#c4304c', '#2f6a26', '#e0a81e'][i % 4], [Math.sin(a) * (R - 0.75), 0.5, Math.cos(a) * (R - 0.75)], { seg: 6 }) }
  k.cyl(R * 0.36, R * 0.4, 0.5, '#a5523f', [0, 0.6, 0], { seg: 32 }); k.cyl(R * 0.26, R * 0.28, 0.5, '#ece7da', [0, 1.05, 0], { seg: 32 })
  for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; k.rod([Math.sin(a) * R * 0.2, 1.2, Math.cos(a) * R * 0.2], [Math.sin(a) * 0.12, 8, Math.cos(a) * 0.12], 0.34, '#f1eee4', { r1: 0.1, seg: 4 }) }
  k.ball(0.42, '#c0232c', [0, 8.1, 0], { gloss: 0.4, seg: 16 })
})

/** Static instances of one model. */
function Many({ geo, at, shadow = true, material = vehicleMat }) {
  const ref = useRef()
  useLayoutEffect(() => {
    at.forEach((p, i) => {
      _o.position.set(p.x, p.y ?? 0, p.z); _o.rotation.set(0, p.a ?? 0, 0); _o.scale.setScalar(p.s ?? 1); _o.updateMatrix()
      ref.current.setMatrixAt(i, _o.matrix); ref.current.setColorAt(i, _c.set('#ffffff'))
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [at])
  return at.length ? <instancedMesh ref={ref} args={[geo, material, at.length]} castShadow={shadow} receiveShadow={shadow} /> : null
}
/** Same, cut into map blocks so far-off blocks are skipped. */
function Blocks({ at, reach = 90, ...rest }) {
  const groups = useRef([])
  const blocks = useMemo(() => {
    const m = new Map()
    for (const p of at) { const k = Math.floor(p.x / 90) * 100 + Math.floor(p.z / 90); if (!m.has(k)) m.set(k, []); m.get(k).push(p) }
    return [...m.values()]
  }, [at])
  const mid = useMemo(() => blocks.map((b) => [b.reduce((s, p) => s + p.x, 0) / b.length, b.reduce((s, p) => s + p.z, 0) / b.length]), [blocks])
  useFrame(({ camera: { position: c } }) => {
    groups.current.forEach((g, i) => {
      if (!g) return
      const d = Math.hypot(c.x - mid[i][0], c.y, c.z - mid[i][1]) - 45 // blocks are about 90 across
      g.visible = d < reach
      if (g.children[0]) g.children[0].castShadow = d < 25
    })
  })
  return blocks.map((b, i) => <group key={i} ref={(el) => (groups.current[i] = el)}><Many at={b} {...rest} /></group>)
}

const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const poolMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform float uNight; varying vec2 vUv; void main(){ float d = 1.0 - smoothstep(0.0, 0.5, length(vUv)); gl_FragColor = vec4(vec3(1.0, 0.74, 0.42) * d * d * 0.34 * uNight, 1.0); }',
})

const zebraGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const zebraMat = new THREE.MeshStandardMaterial({ color: '#d9d6cb', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 })

function layout() {
  const r = rng(515)
  const crown = [], butterfly = [], arm = [], poles = [], wires = [], pools = [], zebra = []
  const seen = new Set()
  const fresh = (x, z, g) => { const k = `${Math.round(x / g)},${Math.round(z / g)}`; if (seen.has(k)) return false; seen.add(k); return true }
  for (const run of MEDIANS) for (let i = 1; i < run.length; i += 2) {
    const { x, z, a } = run[i]
    if (!inBounds(x, z) || !fresh(x, z, 2)) continue
    const wings = x < -57 && z < -114 // Bilsimla rail crossing to Kashiadanga
    ;(wings ? butterfly : crown).push({ x, z, y: 0.09, a })
    pools.push({ x, z, y: 0.09, s: 3.4 })
  }
  for (const e of EDGES) {
    if (e.cls === 0 && e.len < 5) continue
    if (e.cls === 3 || e.id % 2 || !inBounds(e.end.x, e.end.y)) continue
    let prev = null
    for (let d = 1; d < e.len - 0.4; d += e.cls === 0 ? 4 : 3.2) {
      const a = e.path.at(d, _v), off = e.width / 2 + (e.cls === 2 ? 0.25 : 0.06)
      const put = (s) => ({ x: _v.x + Math.cos(a) * off * s, z: _v.y - Math.sin(a) * off * s, a: s > 0 ? a + Math.PI : a })
      const p = put(-1), q = put(1)
      const ok = !solidAt(p.x, p.z, 0.03) && fresh(p.x, p.z, 1.4)
      if (ok) { poles.push(p); if (prev && Math.hypot(prev.x - p.x, prev.z - p.z) < 5) wires.push([prev, p]); prev = p } else prev = null
      if (e.cls > 0 && !solidAt(q.x, q.z, 0.03) && fresh(q.x + 500, q.z, 2)) { arm.push(q); pools.push({ x: _v.x, z: _v.y, y: e.y, s: 2.4 }) }
    }
  }
  const tea = [], fruit = [], fuchka = [], police = []
  const solidRoad = (x, z, w) => { const h = nearestRoad(x, z); return h && h.d < h.seg.r.width / 2 + w }
  const taken = []
  const stall = (list, x, z, w) => {
    const h = nearestRoad(x, z, 1)
    if (!h || h.d > 2.6 || solidRoad(x, z, w) || solidAt(x, z, w + 0.03) || taken.some((t) => Math.hypot(t.x - x, t.z - z) < 0.42)) return
    const p = { x, z, y: 0.025, a: Math.atan2(h.x - x, h.z - z), s: 1.08 }
    list.push(p); taken.push(p)
  }
  for (const m of MORS) {
    for (let i = 0; i < 150 * m.busy; i++) { const a = r() * 6.28, d = 1 + Math.sqrt(r()) * 11; stall(pick(r, [tea, fruit, fruit, fuchka]), m.pos[0] + Math.cos(a) * d, m.pos[1] + Math.sin(a) * d, 0.12) }
    for (const e of EDGES) if (e.sig?.mor === m && e.zebra) {
      const a = e.path.at(e.zebra, _v)
      for (let k = -e.width / 2 + 0.05; k < e.width / 2; k += 0.1) zebra.push({ x: _v.x + Math.cos(a) * k, z: _v.y - Math.sin(a) * k, a })
    }
  }
  for (const [x, z] of [[82, 53.5], [78, 54], [-214, 50], [-219, 51], [472, 1.5], [465, 1.5]]) for (let i = 0; i < 12; i++) stall(pick(r, [fuchka, tea, fruit]), x + range(r, -3, 3), z + range(r, -2, 2), 0.12)
  // the officer stands at the widest crossing of the junction, unless there is a roundabout or statue
  for (const m of MORS) {
    if (['zero', 'ghora'].includes(m.id) || LOOPS.some((l) => Math.hypot(l.x - m.pos[0], l.z - m.pos[1]) < 4)) continue
    const run = MEDIANS.flat().sort((a, b) => Math.hypot(a.x - m.pos[0], a.z - m.pos[1]) - Math.hypot(b.x - m.pos[0], b.z - m.pos[1]))[0]
    if (run && Math.hypot(run.x - m.pos[0], run.z - m.pos[1]) < 6) police.push({ x: run.x, z: run.z, y: 0.09, a: run.a, s: 0.9 })
  }
  return { crown, butterfly, arm, poles, wires, pools, zebra, tea, fruit, fuchka, police }
}

function Wires({ spans }) {
  const geo = useMemo(() => {
    const pos = []
    for (const [p, q] of spans) for (const [dx, h, sag] of [[-0.075, 0.875, 0.05], [0, 0.875, 0.06], [0.075, 0.875, 0.05], [0.02, 0.64, 0.1], [-0.02, 0.62, 0.085]]) {
      const w = (t) => [p.x + (q.x - p.x) * t + Math.cos(p.a) * dx, h - sag * 4 * t * (1 - t), p.z + (q.z - p.z) * t - Math.sin(p.a) * dx]
      for (let i = 0; i < 6; i++) pos.push(...w(i / 6), ...w((i + 1) / 6))
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    return g
  }, [spans])
  const mat = useMemo(() => new THREE.LineBasicMaterial({ color: '#1a1b1d', transparent: true, opacity: 0.55 }), [])
  return <lineSegments geometry={geo} material={mat} />
}

function Zebra({ at }) {
  const ref = useRef()
  useLayoutEffect(() => {
    at.forEach((p, i) => { _o.position.set(p.x, ROAD_Y[3] + 0.002, p.z); _o.rotation.set(0, p.a, 0); _o.scale.set(0.05, 1, 0.3); _o.updateMatrix(); ref.current.setMatrixAt(i, _o.matrix) })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [at])
  return <instancedMesh ref={ref} args={[zebraGeo, zebraMat, at.length]} receiveShadow />
}

export default function Street() {
  const l = useMemo(layout, [])
  const islands = useMemo(() => LOOPS.filter((q) => q.r > 0.4).map((q) => ({ ...q, geo: island(q.r * 10) })), [])
  const ghora = MORS.find((m) => m.id === 'ghora').pos
  return (
    <>
      <Blocks reach={150} geo={crownLamp} at={l.crown} />
      <Blocks reach={150} geo={butterflyLamp} at={l.butterfly} />
      <Blocks reach={100} geo={armLamp} at={l.arm} />
      <Blocks reach={80} geo={powerPole} at={l.poles} />
      <Wires spans={l.wires} />
      <Many geo={poolGeo} at={l.pools} material={poolMat} shadow={false} />
      <Zebra at={l.zebra} />
      <Blocks reach={55} geo={teaStall} at={l.tea} />
      <Blocks reach={55} geo={fruitVan} at={l.fruit} />
      <Blocks reach={55} geo={fuchkaCart} at={l.fuchka} />
      <Many geo={policeBox} at={l.police} />
      {islands.map((q, i) => <mesh key={i} geometry={q.geo} material={vehicleMat} position={[q.x, 0.05, q.z]} castShadow receiveShadow />)}
      <mesh geometry={horse} material={vehicleMat} position={[ghora[0], 0.05, ghora[1]]} rotation-y={1.2} castShadow receiveShadow />
    </>
  )
}
