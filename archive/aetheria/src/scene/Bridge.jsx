import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mats } from '../lib/materials'
import { createSpireRoofGeometry, roundedBox } from '../lib/geometry'

const plankGeo = roundedBox(1, 0.2, 0.74, 0.05, 1)
const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 1, 12).translate(0, 0.5, 0)
const lampGeo = new THREE.SphereGeometry(0.28, 20, 14)
const pillarGeo = roundedBox(0.8, 3.6, 0.8, 0.14)
const capGeo = createSpireRoofGeometry(28)

/**
 * Arched rope-and-timber skybridge between two rim points, with
 * lantern posts at each end and glowing lamps along the rails.
 */
export default function Bridge({ from, to, arch = 6, width = 3.2 }) {
  const planks = useRef()
  const posts = useRef()
  const lamps = useRef()

  const data = useMemo(() => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    // extend a little onto each island
    const dir = b.clone().sub(a).setY(0).normalize()
    a.addScaledVector(dir, -2)
    b.addScaledVector(dir, 2)
    const mid = a.clone().lerp(b, 0.5)
    mid.y += arch
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b)
    const length = curve.getLength()
    const n = Math.floor(length / 0.85)
    const up = new THREE.Vector3(0, 1, 0)
    const frames = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const p = curve.getPointAt(t)
      const fwd = curve.getTangentAt(t)
      const right = new THREE.Vector3().crossVectors(fwd, up).normalize()
      const u = new THREE.Vector3().crossVectors(right, fwd).normalize()
      frames.push({ p, fwd, right, up: u })
    }
    const railPts = (side, h) =>
      new THREE.CatmullRomCurve3(frames.map((f) => f.p.clone().addScaledVector(f.right, (side * width) / 2).addScaledVector(f.up, h)))
    return {
      frames,
      rails: [railPts(1, 1.2), railPts(-1, 1.2), railPts(1, 0.55), railPts(-1, 0.55)],
      ends: [frames[2], frames[frames.length - 3]],
    }
  }, [from, to, arch, width])

  const postFrames = useMemo(() => data.frames.filter((_, i) => i % 4 === 0), [data])
  const lampFrames = useMemo(() => data.frames.filter((_, i) => i % 12 === 6), [data])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const s = new THREE.Vector3()
    data.frames.forEach((f, i) => {
      m.makeBasis(f.right, f.up, f.fwd).setPosition(f.p)
      m.scale(s.set(width, 1, 1))
      planks.current.setMatrixAt(i, m)
    })
    let k = 0
    postFrames.forEach((f) => {
      for (const side of [1, -1]) {
        const p = f.p.clone().addScaledVector(f.right, (side * width) / 2)
        m.makeTranslation(p.x, p.y, p.z).scale(s.set(1, 1.25, 1))
        posts.current.setMatrixAt(k++, m)
      }
    })
    let l = 0
    lampFrames.forEach((f) => {
      for (const side of [1, -1]) {
        const p = f.p.clone().addScaledVector(f.right, (side * width) / 2).addScaledVector(f.up, 1.5)
        m.makeTranslation(p.x, p.y, p.z)
        lamps.current.setMatrixAt(l++, m)
      }
    })
    for (const mesh of [planks.current, posts.current, lamps.current]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [data, postFrames, lampFrames, width])

  return (
    <group>
      <instancedMesh ref={planks} args={[plankGeo, mats.wood, data.frames.length]} castShadow receiveShadow />
      <instancedMesh ref={posts} args={[postGeo, mats.woodDark, postFrames.length * 2]} castShadow />
      <instancedMesh ref={lamps} args={[lampGeo, mats.lantern, lampFrames.length * 2]} />
      {data.rails.map((c, i) => (
        <mesh key={i} material={i < 2 ? mats.woodDark : mats.rope}>
          <tubeGeometry args={[c, data.frames.length * 2, i < 2 ? 0.09 : 0.05, 10]} />
        </mesh>
      ))}
      {/* stone gate posts with lanterns at each end */}
      {data.ends.map((f, i) =>
        [1, -1].map((side) => {
          const p = f.p.clone().addScaledVector(f.right, side * (width / 2 + 0.5))
          return (
            <group key={`${i}${side}`} position={p}>
              <mesh material={mats.stone} geometry={pillarGeo} position-y={1.6} castShadow />
              <mesh material={mats.roofSlate} geometry={capGeo} position-y={3.38} scale={[0.72, 1, 0.72]} />
              <mesh material={mats.lantern} position-y={3.0} geometry={lampGeo} scale={1.2} />
            </group>
          )
        }),
      )}
    </group>
  )
}
