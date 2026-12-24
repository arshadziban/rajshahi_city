import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mats } from '../lib/materials'
import { createFoliageGeometry, roundedBox } from '../lib/geometry'
import { fuse, makePath, painted } from '../lib/mapgeo'
import { pick, range, rng } from '../lib/noise'
import { RAILS, ROADS, TREES, WATER_Y } from '../data/world'

const paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
const _o = new THREE.Object3D()
const _c = new THREE.Color()
const _p = new THREE.Vector2()

function commit(...meshes) {
  for (const m of meshes) {
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }
}

/* ——— Trees ——— */
const crownGeo = createFoliageGeometry(4, 3, 0.36, 12)
const trunkGeo = new THREE.CylinderGeometry(0.05, 0.09, 1, 7).translate(0, 0.5, 0)

/** Palm crown: arching fronds that droop toward the tip. */
const frondGeo = (() => {
  const pos = [], idx = []
  const n = 11, seg = 5
  for (let f = 0; f < n; f++) {
    const a = (f / n) * Math.PI * 2 + (f % 2) * 0.12
    const ca = Math.cos(a), sa = Math.sin(a), lift = f % 2 ? 0.34 : 0.2
    for (let i = 0; i <= seg; i++) {
      const t = i / seg
      const w = 0.085 * Math.sin(Math.PI * (0.12 + t * 0.85))
      const r = t * 0.62, y = lift * Math.sin(t * 2.2) - t * t * 0.34
      const b = pos.length / 3
      pos.push(ca * r - sa * w, y - 0.03, sa * r + ca * w, ca * r, y, sa * r, ca * r + sa * w, y - 0.03, sa * r - ca * w)
      if (i) idx.push(b - 3, b, b - 2, b - 2, b, b + 1, b - 2, b + 1, b - 1, b - 1, b + 1, b + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
})()
const palmMat = new THREE.MeshStandardMaterial({ color: '#4c7d2e', roughness: 0.75, side: THREE.DoubleSide })
const GREENS = ['#4c7a2a', '#5d8c33', '#3f6b27', '#6c9438', '#547f35', '#7a9a3c']

const GROVES = [[-Infinity, 220], [220, 400], [400, Infinity]].map(([a, b]) => TREES.filter((t) => t.x >= a && t.x < b))
/** The University campus is known for its big old rain trees. */
const onCampus = (t) => t.x > 405 && t.x < 565 && t.y > -125 && t.y < 5

function Trees({ list }) {
  const crown = useRef(), trunk = useRef(), palm = useRef()
  const items = useMemo(() => {
    const r = rng(31)
    return list.map((t) => ({ x: t.x, z: t.y, palm: r() < (onCampus(t) ? 0.05 : 0.16), s: range(r, 0.42, 0.85) * (onCampus(t) ? 1.25 : 1), rot: r() * 6.28, c: pick(r, GREENS), k: range(r, 0.85, 1.15) }))
  }, [list])
  useLayoutEffect(() => {
    let ci = 0, pi = 0
    items.forEach((t, i) => {
      const h = t.palm ? 1.1 + t.s * 0.9 : t.s * 0.9
      _o.position.set(t.x, 0, t.z)
      _o.rotation.set(0, t.rot, 0)
      _o.scale.set(t.palm ? 0.7 : 1, h, t.palm ? 0.7 : 1)
      _o.updateMatrix()
      trunk.current.setMatrixAt(i, _o.matrix)
      if (t.palm) {
        _o.position.y = h
        _o.scale.setScalar(0.9 + t.s * 0.4)
        _o.updateMatrix()
        palm.current.setMatrixAt(pi++, _o.matrix)
      } else {
        _o.position.y = h + t.s * 0.45
        _o.scale.set(t.s, t.s * 0.86, t.s)
        _o.updateMatrix()
        crown.current.setMatrixAt(ci, _o.matrix)
        crown.current.setColorAt(ci++, _c.set(t.c).multiplyScalar(t.k))
      }
    })
    crown.current.count = ci
    palm.current.count = pi
    commit(crown.current, trunk.current, palm.current)
  }, [items])
  const n = items.length
  return (
    <>
      <instancedMesh ref={trunk} args={[trunkGeo, mats.bark, n]} />
      <instancedMesh ref={crown} args={[crownGeo, mats.foliage, n]} castShadow receiveShadow />
      <instancedMesh ref={palm} args={[frondGeo, palmMat, n]} castShadow />
    </>
  )
}

/* ——— Decorative street lamps along the main roads ——— */
const lampPost = fuse([
  painted(new THREE.CylinderGeometry(0.016, 0.03, 1.15, 10), '#e8e6df', [0, 0.575, 0]),
  painted(new THREE.CylinderGeometry(0.06, 0.075, 0.12, 12), '#b9b4a8', [0, 0.06, 0]),
  ...[-1, 1].map((s) => painted(new THREE.TorusGeometry(0.2, 0.013, 8, 20, Math.PI * 0.8).rotateZ(s > 0 ? 0.1 : Math.PI * 0.2 - 0.1), '#e8e6df', [s * 0.2, 1.08, 0])),
])
const lampGlow = fuse([-1, 1].flatMap((s) => [
  painted(new THREE.SphereGeometry(0.055, 14, 10), '#fff', [s * 0.39, 1.1, 0]),
  painted(new THREE.SphereGeometry(0.035, 12, 8), '#fff', [s * 0.2, 1.3, 0]),
]))

function Lamps() {
  const spots = useMemo(() => {
    const out = [], seen = new Set()
    const v = new THREE.Vector2()
    for (const r of ROADS) {
      if (r.cls < 2) continue
      const path = makePath(r.pts)
      for (let d = 1; d < path.length; d += 3.4) {
        const a = path.at(d, v)
        const key = `${Math.round(v.x / 2.6)},${Math.round(v.y / 2.6)}`
        if (v.x < -330 || v.x > 600 || Math.abs(v.y) > 180 || seen.has(key)) continue
        seen.add(key)
        out.push([v.x, v.y, a])
      }
    }
    return out
  }, [])
  const post = useRef(), glow = useRef()
  useLayoutEffect(() => {
    spots.forEach(([x, z, a], i) => {
      _o.position.set(x, 0.09, z)
      _o.rotation.set(0, a, 0)
      _o.scale.setScalar(1)
      _o.updateMatrix()
      post.current.setMatrixAt(i, _o.matrix)
      glow.current.setMatrixAt(i, _o.matrix)
    })
    commit(post.current, glow.current)
  }, [spots])
  return (
    <>
      <instancedMesh ref={post} args={[lampPost, paintMat, spots.length]} castShadow />
      <instancedMesh ref={glow} args={[lampGlow, mats.lantern, spots.length]} />
    </>
  )
}

/* ——— Traffic: battery rickshaws, cars and buses (white parts take the instance colour) ——— */
const wheel = (x, y, z, r = 0.035) => painted(new THREE.CylinderGeometry(r, r, 0.025, 12).rotateZ(Math.PI / 2), '#1c1c1e', [x, y, z])
const autoGeo = fuse([
  painted(roundedBox(0.2, 0.1, 0.36, 0.03), '#ffffff', [0, 0.1, 0]),
  painted(roundedBox(0.22, 0.025, 0.38, 0.01), '#ffffff', [0, 0.3, 0]),
  painted(roundedBox(0.17, 0.1, 0.02, 0.008), '#26343c', [0, 0.21, 0.16]),
  ...[[-0.09, 0.15], [0.09, 0.15], [-0.09, -0.16], [0.09, -0.16]].map(([x, z]) => painted(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 6), '#dddddd', [x, 0.21, z])),
  painted(roundedBox(0.16, 0.06, 0.08, 0.02), '#5a2a22', [0, 0.17, -0.08]),
  wheel(0, 0.035, 0.17), wheel(-0.1, 0.035, -0.12), wheel(0.1, 0.035, -0.12),
])
const carGeo = fuse([
  painted(roundedBox(0.21, 0.08, 0.46, 0.03), '#ffffff', [0, 0.085, 0]),
  painted(roundedBox(0.18, 0.08, 0.25, 0.03), '#25323a', [0, 0.155, -0.02]),
  painted(roundedBox(0.17, 0.015, 0.2, 0.007), '#ffffff', [0, 0.197, -0.02]),
  ...[[-0.1, 0.14], [0.1, 0.14], [-0.1, -0.14], [0.1, -0.14]].map(([x, z]) => wheel(x, 0.04, z, 0.04)),
])
const busGeo = fuse([
  painted(roundedBox(0.28, 0.27, 0.95, 0.04), '#ffffff', [0, 0.2, 0]),
  painted(roundedBox(0.287, 0.09, 0.86, 0.02), '#22303a', [0, 0.25, 0]),
  painted(roundedBox(0.24, 0.12, 0.02, 0.008), '#22303a', [0, 0.23, 0.47]),
  ...[[-0.13, 0.3], [0.13, 0.3], [-0.13, -0.3], [0.13, -0.3]].map(([x, z]) => wheel(x, 0.05, z, 0.05)),
])
const FLEET = [
  { geo: autoGeo, count: 480, speed: [0.5, 0.85], colors: ['#2f9e5b', '#d23c3c', '#2f7fc4', '#e8b22e', '#26a0a0'] },
  { geo: carGeo, count: 130, speed: [0.9, 1.4], colors: ['#f2f2f0', '#b3b8bd', '#30343a', '#9b2f2f', '#35507a'] },
  { geo: busGeo, count: 34, speed: [0.7, 1], colors: ['#c93f34', '#2d6fb0', '#2f8f5a', '#e0a32f'] },
]

function Traffic() {
  const refs = useRef([])
  const fleets = useMemo(() => {
    const r = rng(404)
    const paths = ROADS.filter((q) => q.cls >= 1)
      .map((q) => ({ cls: q.cls, path: makePath(q.pts) }))
      .filter((q) => q.path.length > 7)
    const main = paths.filter((q) => q.cls >= 2)
    // pick roads in proportion to their length so traffic is even
    const draw = (list) => {
      let k = r() * list.reduce((s, q) => s + Math.min(q.path.length, 90), 0)
      return list.find((q) => (k -= Math.min(q.path.length, 90)) <= 0) ?? list[0]
    }
    return FLEET.map((f, fi) =>
      Array.from({ length: f.count }, () => {
        const q = draw(fi === 0 && r() < 0.45 ? paths : main)
        return { path: q.path, dir: r() < 0.5 ? 1 : -1, lane: q.cls === 3 ? range(r, 0.22, 0.46) : q.cls === 2 ? 0.24 : 0.15, y: [0.03, 0.05, 0.07, 0.09][q.cls], d: r() * 900, v: range(r, ...f.speed), c: pick(r, f.colors) }
      }),
    )
  }, [])
  useLayoutEffect(() => {
    fleets.forEach((list, k) => {
      list.forEach((v, i) => refs.current[k].setColorAt(i, _c.set(v.c)))
      refs.current[k].instanceColor.needsUpdate = true
    })
  }, [fleets])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    fleets.forEach((list, k) => {
      const mesh = refs.current[k]
      if (!mesh) return
      list.forEach((v, i) => {
        const L = v.path.length
        const s = (v.d + t * v.v) % L
        const a = v.path.at(v.dir > 0 ? s : L - s, _p) + (v.dir > 0 ? 0 : Math.PI)
        // Bangladesh drives on the left
        _o.position.set(_p.x + Math.cos(a) * v.lane, v.y, _p.y - Math.sin(a) * v.lane)
        _o.rotation.set(0, a, 0)
        _o.scale.setScalar(1.25 * Math.min(1, s * 1.5, (L - s) * 1.5)) // ease in/out at road ends
        _o.updateMatrix()
        mesh.setMatrixAt(i, _o.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    })
  })
  return FLEET.map((f, k) => (
    <instancedMesh key={k} ref={(el) => (refs.current[k] = el)} args={[f.geo, paintMat, f.count]} castShadow frustumCulled={false} />
  ))
}

/* ——— Country boats on the Padma ——— */
const boatGeo = (() => {
  const hull = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
  const p = hull.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    p.setXYZ(i, x * 0.2, y * 0.16 + z * z * 0.17, z * 0.95) // bow and stern sweep upward
  }
  hull.computeVertexNormals()
  const roof = new THREE.CylinderGeometry(0.17, 0.17, 0.6, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2)
  return fuse([
    painted(hull, '#3b2a20'),
    painted(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 28).scale(1, 1, 3.7), '#8a6239', [0, 0.02, 0]),
    painted(roof, '#ffffff', [0, 0.03, -0.12]),
    painted(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6).rotateX(0.7), '#caa46a', [0.12, 0.1, -0.75]),
  ])
})()
const boatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })

function Boats() {
  const ref = useRef()
  const boats = useMemo(() => {
    const r = rng(88)
    const moving = Array.from({ length: 26 }, () => ({ x: range(r, -190, 260), z: range(r, 80, 150), v: range(r, 0.35, 1) * (r() < 0.5 ? -1 : 1), ph: r() * 6, c: pick(r, ['#c9a366', '#d9c08a', '#3f7fae', '#b5493a', '#5a9a6a']) }))
    // moored beside T-Badh
    const moored = Array.from({ length: 9 }, (_, i) => ({ x: -224 + i * 2, z: 63.2 + (i % 2) * 0.5, v: 0, ph: i, c: pick(r, ['#c9a366', '#3f7fae', '#b5493a']), rot: range(r, -0.3, 0.3) }))
    return [...moving, ...moored]
  }, [])
  useLayoutEffect(() => {
    boats.forEach((b, i) => ref.current.setColorAt(i, _c.set(b.c)))
    ref.current.instanceColor.needsUpdate = true
  }, [boats])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    boats.forEach((b, i) => {
      const span = 450
      const x = b.v ? ((((b.x + 190 + t * b.v) % span) + span) % span) - 190 : b.x
      const bank = Math.max(0, (x - 60) * 0.12) // the channel bends south-east
      _o.position.set(x, WATER_Y + 0.13 + Math.sin(t * 1.1 + b.ph) * 0.025, b.z + (b.v ? bank + Math.sin(x * 0.03 + b.ph) * 4 : 0))
      _o.rotation.set(Math.sin(t * 0.8 + b.ph) * 0.03, b.v ? (b.v > 0 ? Math.PI / 2 : -Math.PI / 2) : b.rot, Math.sin(t * 1.3 + b.ph) * 0.05)
      _o.scale.setScalar(1.5 * (b.v ? Math.min(1, (x + 190) * 0.2, (260 - x) * 0.2) : 1))
      _o.updateMatrix()
      ref.current.setMatrixAt(i, _o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[boatGeo, boatMat, boats.length]} castShadow frustumCulled={false} />
}

/* ——— Intercity train ——— */
const coachGeo = fuse([
  painted(roundedBox(0.36, 0.38, 2.1, 0.06), '#1f7a4a', [0, 0.36, 0]),
  painted(roundedBox(0.368, 0.1, 1.9, 0.02), '#1b2830', [0, 0.42, 0]),
  painted(roundedBox(0.37, 0.045, 2.08, 0.015), '#d8b23a', [0, 0.29, 0]),
  painted(roundedBox(0.3, 0.04, 2, 0.015), '#c9c9c4', [0, 0.56, 0]),
  painted(roundedBox(0.24, 0.12, 1.7, 0.03), '#2a2a2c', [0, 0.14, 0]),
])
function Train({ coaches = 8 }) {
  const ref = useRef()
  const path = useMemo(() => {
    const paths = RAILS.map(makePath).sort((a, b) => b.length - a.length)
    return paths[0]
  }, [])
  useFrame(({ clock }) => {
    const span = Math.min(path.length, 520) - coaches * 2.25 - 2
    // ease between the far end and the platform, pausing at each
    const k = 0.5 - 0.5 * Math.cos((clock.elapsedTime * Math.PI) / 75)
    const s = path.length - Math.min(path.length, 520) + 1 + span * k * k * (3 - 2 * k)
    for (let i = 0; i < coaches; i++) {
      const a = path.at(s + i * 2.25, _p)
      _o.position.set(_p.x, 0.1, _p.y)
      _o.rotation.set(0, a, 0)
      _o.scale.setScalar(1)
      _o.updateMatrix()
      ref.current.setMatrixAt(i, _o.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[coachGeo, paintMat, coaches]} castShadow frustumCulled={false} />
}

export default function Life() {
  return (
    <>
      {GROVES.map((list, i) => <Trees key={i} list={list} />)}
      <Lamps />
      <Traffic />
      <Boats />
      <Train />
    </>
  )
}
