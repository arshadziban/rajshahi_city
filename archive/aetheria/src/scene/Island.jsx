import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createIslandGeometry, createBoulderGeometry } from '../lib/geometry'
import { rng, range } from '../lib/noise'

const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })
const debrisMat = new THREE.MeshStandardMaterial({ color: '#7d7066', roughness: 1 })
const debrisGeo = createBoulderGeometry()

/** Chunks of rock that drift around under an island. */
function Debris({ radius, depth, seed, count }) {
  const ref = useRef()
  const items = useMemo(() => {
    const r = rng(seed * 17)
    return Array.from({ length: count }, () => {
      const a = r() * Math.PI * 2
      const d = radius * range(r, 0.7, 1.35)
      return {
        x: Math.cos(a) * d,
        y: -range(r, 2, depth * 0.9),
        z: Math.sin(a) * d,
        s: range(r, 0.25, 0.8) * (radius / 28 + 0.35),
        phase: r() * 10,
        spin: range(r, -0.3, 0.3),
      }
    })
  }, [radius, depth, seed, count])
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    const t = clock.elapsedTime
    items.forEach((it, i) => {
      dummy.position.set(it.x, it.y + Math.sin(t * 0.5 + it.phase) * 0.6, it.z)
      dummy.rotation.set(t * it.spin, t * it.spin * 0.7 + it.phase, 0)
      dummy.scale.setScalar(it.s)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })

  return <instancedMesh ref={ref} args={[debrisGeo, debrisMat, count]} castShadow frustumCulled={false} />
}

/**
 * A floating island that bobs gently. Children are placed on the grass
 * surface (local y = 0).
 */
export default function Island({ pos, radius, depth, seed, bob = 0.35, debris = true, children }) {
  const group = useRef()
  const { under, top } = useMemo(() => createIslandGeometry(radius < 10 ? { radius, depth, seed, segments: 72, rings: 24 } : { radius, depth, seed }), [radius, depth, seed])
  const phase = useMemo(() => seed * 1.37, [seed])

  useFrame(({ clock }) => {
    if (group.current && bob) group.current.position.y = pos[1] + Math.sin(clock.elapsedTime * 0.35 + phase) * bob
  })

  return (
    <group ref={group} position={pos}>
      <mesh geometry={top} material={grassMat} receiveShadow />
      <mesh geometry={under} material={rockMat} castShadow receiveShadow />
      {debris && <Debris radius={radius} depth={depth} seed={seed} count={Math.round(4 + radius / 3)} />}
      {children}
    </group>
  )
}
