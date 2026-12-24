import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mats } from '../lib/materials'
import { createArchGeometry, createGableGeometry, createSpireRoofGeometry, createTurnedGeometry, roundedBox } from '../lib/geometry'
import { rng } from '../lib/noise'

const gable = createGableGeometry()
const windowGeo = createArchGeometry(0.55, 1.05, 0.2)
const merlonGeo = roundedBox(0.7, 0.8, 0.7, 0.08)
const gateGeo = createArchGeometry(3.2, 5.2, 0.3)
// Unit tower parts, scaled per tower
const shaftGeo = new THREE.CylinderGeometry(1, 1.08, 1, 48)
const galleryGeo = createTurnedGeometry([[0.98, -0.5], [1.02, -0.3], [1.14, 0], [1.22, 0.25], [1.2, 0.45], [0.9, 0.5]])
const spireRoofGeo = createSpireRoofGeometry()
const finialGeo = new THREE.CylinderGeometry(0.05, 0.08, 1.4, 12)
const orbGeo = new THREE.SphereGeometry(0.2, 20, 14)
const WARM = new THREE.Color(1, 0.68, 0.32)
const DIM = new THREE.Color(0.08, 0.09, 0.14)

/**
 * Tower spec: [x, z, radius, height, roofHeight, baseY, roofMaterial]
 * The castle is data-driven so windows and battlements can be generated
 * for every tower in a single instanced draw.
 */
const PLATEAU_Y = 3
const RING_R = 14
const plateauGeo = new THREE.LatheGeometry(
  [[17.6, 0], [17.4, 0.4], [16.75, PLATEAU_Y - 0.45], [16.65, PLATEAU_Y - 0.16], [16.4, PLATEAU_Y], [0, PLATEAU_Y]].map(([x, y]) => new THREE.Vector2(x, y)),
  112,
)
const ringTowers = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2 + Math.PI / 8
  return { x: Math.cos(a) * RING_R, z: Math.sin(a) * RING_R, r: 1.9, h: 11, roof: 5, y: PLATEAU_Y }
})
const innerTowers = [
  { x: 6.5, z: -5, r: 2.0, h: 27, roof: 8, y: PLATEAU_Y },
  { x: -6.5, z: -5, r: 2.0, h: 24, roof: 7.5, y: PLATEAU_Y },
  { x: 6.5, z: 5, r: 1.7, h: 20, roof: 6.5, y: PLATEAU_Y, teal: true },
  { x: -6.5, z: 5, r: 1.7, h: 22, roof: 7, y: PLATEAU_Y, teal: true },
  { x: 0, z: -8.5, r: 1.5, h: 17, roof: 6, y: PLATEAU_Y },
]
const turrets = [
  { x: 8.6, z: -5, r: 0.8, h: 5, roof: 3.5, y: 21 },
  { x: -8.4, z: -5, r: 0.8, h: 5, roof: 3.5, y: 18 },
  { x: 2.6, z: 2.4, r: 0.9, h: 6, roof: 4, y: 36 },
  { x: -2.6, z: 2.4, r: 0.9, h: 6, roof: 4, y: 33 },
  { x: 0, z: -3.6, r: 0.9, h: 6, roof: 4, y: 38 },
]
const GREAT = { x: 0, z: 0, r: 3.3, h: 40, roof: 13, y: PLATEAU_Y }
const gateTowers = [
  { x: -3.6, z: 13.6, r: 1.6, h: 12, roof: 5, y: PLATEAU_Y },
  { x: 3.6, z: 13.6, r: 1.6, h: 12, roof: 5, y: PLATEAU_Y },
]
const ALL_TOWERS = [...ringTowers, ...innerTowers, ...turrets, GREAT, ...gateTowers]

function Tower({ x, z, r, h, roof, y, teal }) {
  return (
    <group position={[x, y, z]}>
      <mesh geometry={shaftGeo} material={mats.stone} position-y={h / 2} scale={[r, h, r]} castShadow receiveShadow />
      {/* corbelled gallery */}
      <mesh material={mats.stoneDark} geometry={galleryGeo} position-y={h - 0.1} scale={[r, 1, r]} castShadow />
      <mesh material={teal ? mats.roofTeal : mats.roofSlate} geometry={spireRoofGeo} position-y={h + 0.35} scale={[r * 1.36, roof, r * 1.36]} castShadow />
      <mesh material={mats.gold} geometry={finialGeo} position-y={h + 0.35 + roof + 0.6} />
      <mesh material={mats.gold} geometry={orbGeo} position-y={h + 0.35 + roof + 0.1} />
    </group>
  )
}

/** Thin pennant waving from the great spire. */
function Banner({ position, color = '#7a1f3d', scale = 1 }) {
  const ref = useRef()
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(3, 0.9, 32, 4)
    g.translate(1.5, 0, 0)
    g.userData.base = g.attributes.position.array.slice()
    return g
  }, [])
  useFrame(({ clock }) => {
    const p = geo.attributes.position
    const base = geo.userData.base
    const t = clock.elapsedTime
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3]
      p.setZ(i, Math.sin(x * 1.6 - t * 4) * 0.25 * (x / 3))
      p.setY(i, base[i * 3 + 1] * (1 - x / 6))
    }
    p.needsUpdate = true
    geo.computeVertexNormals()
  })
  return (
    <mesh ref={ref} geometry={geo} position={position} scale={scale}>
      <meshStandardMaterial color={color} side={THREE.DoubleSide} roughness={0.8} />
    </mesh>
  )
}

/** Windows + battlements for the whole castle in two instanced draws. */
function CastleDetails() {
  const winRef = useRef()
  const merRef = useRef()

  const { windows, merlons } = useMemo(() => {
    const r = rng(3)
    const windows = []
    const merlons = []
    const o = new THREE.Object3D()
    ALL_TOWERS.forEach((t) => {
      const perRow = Math.max(3, Math.floor((Math.PI * 2 * t.r) / 2.4))
      for (let y = 2.5, row = 0; y < t.h - 1.5; y += 3.2, row++) {
        for (let k = 0; k < perRow; k++) {
          const a = (k / perRow) * Math.PI * 2 + row * 0.5
          const rr = t.r * (1.08 - (0.08 * y) / t.h) + 0.02
          o.position.set(t.x + Math.cos(a) * rr, t.y + y, t.z + Math.sin(a) * rr)
          o.rotation.set(0, Math.atan2(Math.cos(a), Math.sin(a)), 0)
          o.scale.set(t.r > 2.5 ? 1.4 : 1, t.r > 2.5 ? 1.6 : 1, 1)
          o.updateMatrix()
          windows.push({ m: o.matrix.clone(), lit: r() < 0.72 })
        }
      }
    })
    // Keep (two tiers) windows on its faces
    const keepFaces = [
      { w: 14, d: 10, y0: PLATEAU_Y, h: 12 },
      { w: 10, d: 8, y0: PLATEAU_Y + 12, h: 7 },
    ]
    keepFaces.forEach(({ w, d, y0, h }) => {
      for (let y = y0 + 2.5; y < y0 + h - 1; y += 3) {
        for (let x = -w / 2 + 1.5; x <= w / 2 - 1.5; x += 2.2) {
          ;[1, -1].forEach((s) => {
            o.position.set(x, y, (s * d) / 2 + s * 0.05)
            o.rotation.set(0, 0, 0)
            o.scale.set(1.1, 1.4, 1)
            o.updateMatrix()
            windows.push({ m: o.matrix.clone(), lit: r() < 0.75 })
          })
        }
      }
    })
    // Battlements along the octagonal curtain wall
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2 + Math.PI / 8
      const a1 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8
      const p0 = new THREE.Vector3(Math.cos(a0) * RING_R, 0, Math.sin(a0) * RING_R)
      const p1 = new THREE.Vector3(Math.cos(a1) * RING_R, 0, Math.sin(a1) * RING_R)
      const len = p0.distanceTo(p1)
      const n = Math.floor(len / 1.3)
      for (let k = 1; k < n; k++) {
        const p = p0.clone().lerp(p1, k / n)
        if (i === 1 && Math.abs(k - n / 2) < 2.5) continue // gate gap (south)
        o.position.set(p.x, PLATEAU_Y + 7 + 0.4, p.z)
        o.rotation.set(0, -Math.atan2(p1.z - p0.z, p1.x - p0.x), 0)
        o.scale.set(1, 1, 1)
        o.updateMatrix()
        merlons.push(o.matrix.clone())
      }
    }
    return { windows, merlons }
  }, [])

  useLayoutEffect(() => {
    windows.forEach((w, i) => {
      winRef.current.setMatrixAt(i, w.m)
      winRef.current.setColorAt(i, w.lit ? WARM : DIM)
    })
    winRef.current.instanceMatrix.needsUpdate = true
    winRef.current.instanceColor.needsUpdate = true
    winRef.current.computeBoundingSphere()
    merlons.forEach((m, i) => merRef.current.setMatrixAt(i, m))
    merRef.current.instanceMatrix.needsUpdate = true
    merRef.current.computeBoundingSphere()
  }, [windows, merlons])

  return (
    <>
      <instancedMesh ref={winRef} args={[windowGeo, mats.window, windows.length]} />
      <instancedMesh ref={merRef} args={[merlonGeo, mats.stoneWall, merlons.length]} castShadow receiveShadow />
    </>
  )
}

function CurtainWall() {
  const segments = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const a0 = (i / 8) * Math.PI * 2 + Math.PI / 8
        const a1 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8
        const x0 = Math.cos(a0) * RING_R, z0 = Math.sin(a0) * RING_R
        const x1 = Math.cos(a1) * RING_R, z1 = Math.sin(a1) * RING_R
        return {
          pos: [(x0 + x1) / 2, PLATEAU_Y + 3.5, (z0 + z1) / 2],
          rot: -Math.atan2(z1 - z0, x1 - x0),
          len: Math.hypot(x1 - x0, z1 - z0),
          gate: i === 1,
        }
      }),
    [],
  )
  return segments.map((s, i) =>
    s.gate ? (
      <group key={i} position={s.pos} rotation-y={s.rot}>
        {[-1, 1].map((side) => (
          <mesh key={side} material={mats.stoneWall} position-x={side * (s.len / 4 + 1.4)} geometry={roundedBox(s.len / 2 - 2.8, 7, 1.6, 0.12)} castShadow receiveShadow />
        ))}
        {/* gate arch + glowing portcullis */}
        <mesh material={mats.stoneWall} geometry={roundedBox(5.6, 1.8, 2.2, 0.18, 3)} position-y={2.6} castShadow />
        <mesh material={mats.lantern} geometry={gateGeo} position={[0, -0.9, 0]} />
      </group>
    ) : (
      <mesh key={i} material={mats.stoneWall} position={s.pos} rotation-y={s.rot} geometry={roundedBox(s.len, 7, 1.6, 0.12)} castShadow receiveShadow />
    ),
  )
}

export default function Castle(props) {
  return (
    <group {...props}>
      {/* plateau + steps */}
      <mesh geometry={plateauGeo} material={mats.stoneDark} castShadow receiveShadow />
      {Array.from({ length: 5 }, (_, i) => {
        const h = PLATEAU_Y - 0.5 * (i + 1)
        return <mesh key={i} material={mats.stoneDark} geometry={roundedBox(4.4, h, 1.4, 0.08)} position={[0, h / 2, 16.9 + i * 0.7]} castShadow receiveShadow />
      })}
      <mesh material={mats.marble} position-y={PLATEAU_Y + 0.02} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[13, 96]} />
      </mesh>

      <CurtainWall />

      {/* Keep: two tiers with gabled roofs */}
      <mesh material={mats.stoneWall} position={[0, PLATEAU_Y + 6, 0]} geometry={roundedBox(14, 12, 10, 0.25, 3)} castShadow receiveShadow />
      <mesh material={mats.roofSlate} geometry={gable} position={[0, PLATEAU_Y + 12, 0]} scale={[11, 5, 15]} rotation-y={Math.PI / 2} castShadow />
      <mesh material={mats.stoneWall} position={[0, PLATEAU_Y + 15.5, 0]} geometry={roundedBox(10, 7, 8, 0.22, 3)} castShadow receiveShadow />
      <mesh material={mats.roofSlate} geometry={gable} position={[0, PLATEAU_Y + 19, 0]} scale={[8.8, 4.5, 10.8]} rotation-y={Math.PI / 2} castShadow />

      {ALL_TOWERS.map((t, i) => (
        <Tower key={i} {...t} />
      ))}

      {/* crown of the great spire */}
      <mesh material={mats.gold} position-y={PLATEAU_Y + GREAT.h - 3} rotation-x={Math.PI / 2}>
        <torusGeometry args={[3.42, 0.2, 16, 80]} />
      </mesh>
      <Banner position={[0, PLATEAU_Y + GREAT.h + GREAT.roof + 1.4, 0]} color="#8a1d3f" />
      <Banner position={[6.5, PLATEAU_Y + 27 + 8 + 1.2, -5]} color="#24407a" scale={0.6} />
      <Banner position={[-6.5, PLATEAU_Y + 24 + 7.5 + 1.2, -5]} color="#24407a" scale={0.6} />

      <CastleDetails />
    </group>
  )
}
