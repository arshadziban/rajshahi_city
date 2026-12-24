import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mats } from '../lib/materials'
import { roundedBox } from '../lib/geometry'
import { fuse, makePath, painted } from '../lib/mapgeo'
import { pick, range, rng } from '../lib/noise'
import { nearestRoad } from '../lib/roads'
import { RAILS, TREES, WATER_Y } from '../data/world'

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
/** Crown of leafy sprays around a dark core: airy up close and light enough for thousands of trees. */
const crownGeo = (() => {
  const r = rng(8)
  const pos = [], nor = [], uv = [], col = [], idx = []
  const lobes = Array.from({ length: 7 }, (_, i) => { const a = i * 2.4; return new THREE.Vector3(Math.cos(a) * 0.5, range(r, -0.15, 0.5), Math.sin(a) * 0.5).multiplyScalar(i ? 1 : 0) })
  const n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  for (let i = 0; i < 74; i++) {
    const y = range(r, -0.55, 1), a = r() * 6.283, s = Math.sqrt(1 - y * y)
    n.set(Math.cos(a) * s, y, Math.sin(a) * s)
    c.copy(lobes[i % 7]).addScaledVector(n, 0.52)
    const out = c.clone().normalize()
    t.set(range(r, -1, 1), range(r, -1, 1), range(r, -1, 1)).cross(n).normalize()
    b.crossVectors(n, t).lerp(n, 0.45).normalize()
    const k = pos.length / 3, h = range(r, 0.3, 0.44)
    const shade = 0.5 + 0.5 * Math.min(1, Math.max(0, (c.y + 0.6) / 1.4))
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(c.x + (t.x * u + b.x * v) * h, c.y + (t.y * u + b.y * v) * h, c.z + (t.z * u + b.z * v) * h)
      nor.push(out.x, out.y + 0.25, out.z); uv.push(u * 0.5 + 0.5, v * 0.5 + 0.5); col.push(shade, shade, shade)
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  const core = new THREE.IcosahedronGeometry(0.66, 1)
  const q = core.attributes.position, m = pos.length / 3
  for (let i = 0; i < q.count; i++) {
    pos.push(q.getX(i), q.getY(i) * 0.8 + 0.12, q.getZ(i)); nor.push(q.getX(i), q.getY(i), q.getZ(i)); uv.push(0.5, 0.5); col.push(0.42, 0.42, 0.42); idx.push(m + i)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
  return g
})()
const leafMap = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d'), r = rng(3)
  for (let i = 0; i < 190; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 100, s = range(r, 11, 19), l = Math.floor(range(r, 150, 255))
    g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(a + range(r, -0.9, 0.9))
    g.fillStyle = `rgb(${l},${l},${Math.floor(l * 0.86)})`
    g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.55, s, 0); g.quadraticCurveTo(0, s * 0.55, -s, 0); g.fill(); g.restore()
  }
  // colour bleeds under the transparent texels so mipmaps have no dark fringe
  const img = g.getImageData(0, 0, 256, 256)
  for (let i = 0; i < img.data.length; i += 4) if (!img.data[i + 3]) img.data[i] = img.data[i + 1] = img.data[i + 2] = 190
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
})()
const leafMat = new THREE.MeshStandardMaterial({ map: leafMap, alphaTest: 0.42, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })
// both faces of a spray are lit as part of the crown, not as a flat card
// mipmaps thin the leaves out with distance, so alpha is raised to keep far crowns full
leafMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec2 lw = fwidth(vMapUv) * 256.0;\ndiffuseColor.a *= 1.0 + max(0.0, log2(max(lw.x, lw.y))) * 0.55;').replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '').replace('vec3 normal = normalize( vNormal );', 'vec3 normal = normalize( vNormal );')) }
const trunkGeo = new THREE.CylinderGeometry(0.05, 0.09, 1, 7).translate(0, 0.5, 0)

/** Palm crown: arching fronds that droop toward the tip. */
const frondGeo = (() => {
  const pos = [], idx = []
  const n = 20, seg = 5
  for (let f = 0; f < n; f++) {
    const a = (f / n) * Math.PI * 2 + (f % 2) * 0.12
    const ca = Math.cos(a), sa = Math.sin(a), lift = [0.42, 0.12, 0.28][f % 3]
    for (let i = 0; i <= seg; i++) {
      const t = i / seg
      const w = 0.05 * Math.sin(Math.PI * (0.12 + t * 0.85))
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
const palmMat = new THREE.MeshStandardMaterial({ color: '#456b2b', roughness: 0.75, side: THREE.DoubleSide })
const GREENS = ['#4c7a2a', '#5d8c33', '#3f6b27', '#6c9438', '#547f35', '#7a9a3c']

const GROVES = [[-Infinity, 220], [220, 400], [400, Infinity]].map(([a, b]) => TREES.filter((t) => t.x >= a && t.x < b))
/** The University campus is known for its big old rain trees. */
const onCampus = (t) => t.x > 405 && t.x < 565 && t.y > -125 && t.y < 5

function Trees({ list }) {
  const crown = useRef(), trunk = useRef(), palm = useRef()
  const items = useMemo(() => {
    const r = rng(31)
    return list.filter((t) => { const h = nearestRoad(t.x, t.y); return !(h && h.d < h.seg.r.width / 2 + 0.05) }).map((t) => ({ x: t.x, z: t.y, palm: r() < (onCampus(t) ? 0.05 : 0.16), s: range(r, 0.42, 0.85) * (onCampus(t) ? 1.25 : 1), rot: r() * 6.28, c: pick(r, GREENS), k: range(r, 0.85, 1.15) }))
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
        _o.scale.setScalar(0.6 + t.s * 0.35)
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
      <instancedMesh ref={crown} args={[crownGeo, leafMat, n]} castShadow receiveShadow />
      <instancedMesh ref={palm} args={[frondGeo, palmMat, n]} castShadow />
    </>
  )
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
      <Boats />
      <Train />
    </>
  )
}
