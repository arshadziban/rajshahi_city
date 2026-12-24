import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mats, uniforms } from '../lib/materials'
import { fbm3, rng, range } from '../lib/noise'
import { createFoliageGeometry, createTaperedTube, weld } from '../lib/geometry'

/** Gnarled, flared trunk from a lathe profile with noise displacement. */
function makeTrunk(height, seed) {
  const pts = []
  for (let i = 0; i <= 56; i++) {
    const t = i / 56
    const r = 1.6 + 3.6 * Math.pow(1 - t, 4) + (1 - t) * 0.8
    pts.push(new THREE.Vector2(r, t * height))
  }
  const g = weld(new THREE.LatheGeometry(pts, 80))
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const a = Math.atan2(v.z, v.x)
    const n = fbm3(Math.cos(a) * 2 + seed, v.y * 0.15, Math.sin(a) * 2)
    const twist = v.y * 0.05
    const s = 0.75 + n * 0.6
    const x = v.x * s, z = v.z * s
    p.setXYZ(i, x * Math.cos(twist) - z * Math.sin(twist), v.y, x * Math.sin(twist) + z * Math.cos(twist))
  }
  g.computeVertexNormals()
  return g
}

const leafGeo = createFoliageGeometry(9, 9, 0.34, 26)
const fruitGeo = new THREE.SphereGeometry(0.22, 16, 12)

const rootGeos = Array.from({ length: 7 }, (_, i) => {
  const a = (i / 7) * Math.PI * 2 + 0.3
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(Math.cos(a) * 2.5, 3, Math.sin(a) * 2.5),
    new THREE.Vector3(Math.cos(a) * 6, 0.6, Math.sin(a) * 6),
    new THREE.Vector3(Math.cos(a + 0.2) * 10, -0.4, Math.sin(a + 0.2) * 10),
  ])
  return createTaperedTube(curve, 0.95, 0.4)
})

/** Fireflies drifting around the tree (additive points). */
function Fireflies({ count = 220, radius = 20, height = 34, color = '#9dffe8' }) {
  const { geometry, material } = useMemo(() => {
    const r = rng(81)
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2
      const d = Math.sqrt(r()) * radius
      pos.set([Math.cos(a) * d, 2 + r() * height, Math.sin(a) * d], i * 3)
      seed[i] = r() * 100
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...uniforms, uColor: { value: new THREE.Color(color) } },
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime; varying float vBlink;
        void main(){
          vec3 p = position;
          p.x += sin(uTime * 0.4 + aSeed) * 1.5;
          p.y += sin(uTime * 0.3 + aSeed * 1.7) * 1.2;
          p.z += cos(uTime * 0.35 + aSeed * 0.6) * 1.5;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vBlink = 0.5 + 0.5 * sin(uTime * 2.0 + aSeed * 3.0);
          gl_PointSize = clamp(260.0 / -mv.z, 1.0, 14.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uNight; varying float vBlink;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          float k = mix(0.25, 1.0, uNight) * vBlink;
          gl_FragColor = vec4(uColor * 3.0, a * k);
        }`,
    })
    return { geometry: g, material: m }
  }, [count, radius, height, color])
  return <points geometry={geometry} material={material} />
}

/** The Elder Tree: a vast ancient tree whose leaves glow at dusk. */
export default function GreatTree({ height = 24, seed = 3, ...props }) {
  const leaves = useRef()
  const leavesV = useRef()
  const fruit = useRef()
  const canopy = useRef()

  const trunk = useMemo(() => makeTrunk(height, seed), [height, seed])

  const { branches, blobs, fruits } = useMemo(() => {
    const r = rng(seed * 13)
    const branches = []
    const blobs = []
    const fruits = []
    const nB = 9
    for (let i = 0; i < nB; i++) {
      const a = (i / nB) * Math.PI * 2 + range(r, -0.3, 0.3)
      const reach = range(r, 9, 15)
      const y0 = height * range(r, 0.55, 0.9)
      const end = new THREE.Vector3(Math.cos(a) * reach, y0 + range(r, 4, 9), Math.sin(a) * reach)
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, y0, 0),
        new THREE.Vector3(Math.cos(a) * reach * 0.45, y0 + 3.5, Math.sin(a) * reach * 0.45),
        end,
      ])
      branches.push(createTaperedTube(curve, range(r, 0.7, 1), 0.35))
      for (let k = 0; k < 9; k++) {
        blobs.push({
          p: end.clone().add(new THREE.Vector3(range(r, -5, 5), range(r, -2, 4), range(r, -5, 5))),
          s: range(r, 2.2, 3.8),
          violet: r() < 0.16,
        })
      }
    }
    for (let k = 0; k < 16; k++) {
      blobs.push({
        p: new THREE.Vector3(range(r, -8, 8), height + range(r, 3, 11), range(r, -8, 8)),
        s: range(r, 3, 5),
        violet: r() < 0.16,
      })
    }
    blobs.forEach((b) => {
      for (let k = 0; k < 2; k++) {
        fruits.push(b.p.clone().add(new THREE.Vector3(range(r, -0.8, 0.8) * b.s, -b.s * range(r, 0.3, 0.5), range(r, -0.8, 0.8) * b.s)))
      }
    })
    return { branches, blobs, fruits }
  }, [height, seed])

  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    let gi = 0, vi = 0
    blobs.forEach((b) => {
      o.position.copy(b.p)
      o.scale.set(b.s, b.s * 0.75, b.s)
      o.rotation.set(b.s, b.s * 2, 0)
      o.updateMatrix()
      if (b.violet) leavesV.current.setMatrixAt(vi++, o.matrix)
      else leaves.current.setMatrixAt(gi++, o.matrix)
    })
    leaves.current.count = gi
    leavesV.current.count = vi
    fruits.forEach((p, i) => {
      o.position.copy(p)
      o.scale.setScalar(1)
      o.rotation.set(0, 0, 0)
      o.updateMatrix()
      fruit.current.setMatrixAt(i, o.matrix)
    })
    for (const m of [leaves.current, leavesV.current, fruit.current]) {
      m.instanceMatrix.needsUpdate = true
      m.computeBoundingSphere()
    }
  }, [blobs, fruits])

  // canopy sways very slightly
  useFrame(({ clock }) => {
    if (canopy.current) {
      const t = clock.elapsedTime
      canopy.current.rotation.z = Math.sin(t * 0.4) * 0.008
      canopy.current.rotation.x = Math.cos(t * 0.33) * 0.008
    }
  })

  return (
    <group {...props}>
      <mesh geometry={trunk} material={mats.bark} castShadow receiveShadow />
      {/* roots spilling over the ground */}
      {rootGeos.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.bark} castShadow receiveShadow />
      ))}
      <group ref={canopy}>
        {branches.map((g, i) => (
          <mesh key={i} geometry={g} material={mats.bark} castShadow />
        ))}
        <instancedMesh ref={leaves} args={[leafGeo, mats.glowLeaf, blobs.length]} castShadow />
        <instancedMesh ref={leavesV} args={[leafGeo, mats.glowLeafViolet, blobs.length]} castShadow />
        <instancedMesh ref={fruit} args={[fruitGeo, mats.lantern, fruits.length]} />
      </group>
      <Fireflies />
    </group>
  )
}
