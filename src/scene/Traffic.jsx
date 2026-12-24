import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { vehicleMat } from '../lib/kit'
import { FLEET } from '../lib/vehicles'
import { createTraffic } from '../lib/traffic'

const _o = new THREE.Object3D()
const _c = new THREE.Color()
const _s = new THREE.Sphere()
const _m = new THREE.Matrix4()
const _f = new THREE.Frustum()
const NEAR = 34, FAR = 330

export default function Traffic() {
  const nearRefs = useRef([]), farRefs = useRef([])
  const sim = useMemo(createTraffic, [])
  if (import.meta.env.DEV) { window.__traffic = sim.all; window.__sim = sim }
  const everything = useMemo(() => [...sim.all, ...sim.parked], [sim])
  const nearGeos = useMemo(() => FLEET.map((f, i) => {
    const g = f.geo.clone()
    g.setAttribute('aSpin', new THREE.InstancedBufferAttribute(new Float32Array(everything.filter((v) => v.ti === i).length), 1))
    return g
  }), [everything])
  const counts = useMemo(() => FLEET.map((_, i) => everything.filter((v) => v.ti === i).length), [everything])
  useLayoutEffect(() => {
    for (let i = 0; i < 90; i++) { sim.update(0.1, i * 0.1); if (i % 15 === 14) sim.untangle() } // let queues form before the first frame
    for (const m of [...nearRefs.current, ...farRefs.current]) { m.setColorAt(0, _c.set('#fff')); m.count = 0 }
  }, [sim])
  useFrame(({ clock, camera }, delta) => {
    sim.update(Math.min(delta, 0.05), clock.elapsedTime + 9, camera.position)
    _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const n = FLEET.map(() => 0), f = FLEET.map(() => 0)
    const cp = camera.position
    for (const v of everything) {
      const d = Math.hypot(v.x - cp.x, cp.y, v.z - cp.z)
      v.seen = false
      if (d > FAR || v.edge === null) continue
      _s.center.set(v.x, 0.1, v.z)
      _s.radius = 1.5 // keeps shadows of vehicles just off screen
      if (!_f.intersectsSphere(_s)) continue
      v.seen = d < 120
      const close = d < NEAR
      const mesh = (close ? nearRefs : farRefs).current[v.ti]
      const i = close ? n[v.ti]++ : f[v.ti]++
      _o.position.set(v.x, v.y, v.z)
      _o.rotation.set(0, v.a, 0)
      _o.scale.setScalar(1.12)
      _o.updateMatrix()
      mesh.setMatrixAt(i, _o.matrix)
      mesh.setColorAt(i, v.color)
      if (close) nearGeos[v.ti].attributes.aSpin.array[i] = v.odo % 1000
    }
    FLEET.forEach((_, i) => {
      nearGeos[i].attributes.aSpin.needsUpdate = n[i] > 0
      for (const [mesh, c] of [[nearRefs.current[i], n[i]], [farRefs.current[i], f[i]]]) {
        mesh.count = c
        mesh.visible = c > 0
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    })
  })
  return FLEET.map((t, k) => (
    <group key={t.id}>
      <instancedMesh ref={(el) => el && (nearRefs.current[k] = el)} args={[nearGeos[k], vehicleMat, counts[k]]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={(el) => el && (farRefs.current[k] = el)} args={[t.far, vehicleMat, counts[k]]} frustumCulled={false} />
    </group>
  ))
}
