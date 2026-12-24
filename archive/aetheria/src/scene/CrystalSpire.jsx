import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mats, uniforms } from '../lib/materials'
import { rng, range } from '../lib/noise'
import { createCrystalGeometry } from '../lib/geometry'

export const crystalGeo = createCrystalGeometry()
// needle radius at a given height (must match the needle mesh below)
const needleRadius = (y, top) => 3.6 - (2 * (y - 3.5)) / (top - 3.5)

/** Additive energy column rising into the sky. */
export function EnergyBeam({ height = 220, radius = 1.2, color = '#a98bff', ...props }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { ...uniforms, uColor: { value: new THREE.Color(color) } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uNight; uniform vec3 uColor; varying vec2 vUv;
          void main(){
            float flow = 0.55 + 0.45 * sin(vUv.y * 60.0 - uTime * 6.0);
            float fade = smoothstep(0.0, 0.04, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
            float sx = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159); float edge = sx * sx;
            float k = mix(0.35, 1.0, uNight);
            gl_FragColor = vec4(uColor * 2.5, fade * flow * k * 0.6 * (0.4 + 0.6 * edge));
          }`,
      }),
    [color],
  )
  return (
    <group {...props}>
      <mesh material={material} position-y={height / 2}>
        <cylinderGeometry args={[radius * 0.6, radius, height, 40, 1, true]} />
      </mesh>
    </group>
  )
}

function CrystalCluster({ count = 26, radius = 13, seed = 5 }) {
  const ref = useRef()
  const items = useMemo(() => {
    const r = rng(seed)
    return Array.from({ length: count }, () => {
      const a = r() * Math.PI * 2
      const d = range(r, 5, radius)
      const s = range(r, 0.5, 1.8)
      return { p: [Math.cos(a) * d, s * 1.2, Math.sin(a) * d], s, rx: range(r, -0.4, 0.4), rz: range(r, -0.4, 0.4) }
    })
  }, [count, radius, seed])
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    items.forEach((it, i) => {
      o.position.set(...it.p)
      o.rotation.set(it.rx, it.s * 3, it.rz)
      o.scale.set(it.s * 0.5, it.s * 1.8, it.s * 0.5)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[crystalGeo, mats.crystalCyan, count]} castShadow />
}

/** The Crystal Spire: a stone needle crowned by a floating, turning crystal. */
export default function CrystalSpire(props) {
  const crystal = useRef()
  const shards = useRef()
  const rings = useRef()
  const top = 34

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (crystal.current) {
      crystal.current.rotation.y = t * 0.25
      crystal.current.position.y = top + 9 + Math.sin(t * 0.8) * 0.8
    }
    if (shards.current) {
      shards.current.rotation.y = -t * 0.4
      shards.current.position.y = top + 9 + Math.sin(t * 0.8 + 1) * 0.6
    }
    if (rings.current) {
      rings.current.children.forEach((m, i) => {
        m.rotation.x = Math.PI / 2 + Math.sin(t * 0.5 + i) * 0.35
        m.rotation.y = t * (0.3 + i * 0.15) * (i % 2 ? -1 : 1)
      })
    }
  })

  return (
    <group {...props}>
      {/* stepped base */}
      <mesh material={mats.stoneDark} position-y={1} castShadow receiveShadow>
        <cylinderGeometry args={[8, 9, 2, 64]} />
      </mesh>
      <mesh material={mats.stone} position-y={2.75} castShadow receiveShadow>
        <cylinderGeometry args={[6, 7, 1.5, 64]} />
      </mesh>
      {/* tapering needle with gold bands */}
      <mesh material={mats.stone} position-y={3.5 + (top - 3.5) / 2} castShadow receiveShadow>
        <cylinderGeometry args={[1.6, 3.6, top - 3.5, 48]} />
      </mesh>
      {[10, 18, 26].map((y) => (
        <mesh key={y} material={mats.gold} position-y={y} rotation-x={Math.PI / 2} scale={[1, 1, 1.6]}>
          <torusGeometry args={[needleRadius(y, top), 0.18, 16, 64]} />
        </mesh>
      ))}
      {/* cradle of four claws */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2
        return (
          <mesh key={i} material={mats.gold} position={[Math.cos(a) * 2.2, top + 1.5, Math.sin(a) * 2.2]} rotation={[Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]}>
            <coneGeometry args={[0.35, 4, 20]} />
          </mesh>
        )
      })}
      {/* the great crystal */}
      <mesh ref={crystal} geometry={crystalGeo} material={mats.crystal} scale={[3.2, 7, 3.2]} castShadow />
      {/* orbiting shards */}
      <group ref={shards}>
        {Array.from({ length: 7 }, (_, i) => {
          const a = (i / 7) * Math.PI * 2
          return (
            <mesh key={i} material={mats.crystal} geometry={crystalGeo} position={[Math.cos(a) * 7, Math.sin(i * 2) * 2, Math.sin(a) * 7]} scale={[0.5, 1.3, 0.5]} />
          )
        })}
      </group>
      {/* runic rings */}
      <group ref={rings} position-y={top + 9}>
        {[9.5, 11.5, 13.5].map((r, i) => (
          <mesh key={i} material={mats.rune}>
            <torusGeometry args={[r, 0.08, 12, 160]} />
          </mesh>
        ))}
      </group>
      <EnergyBeam position-y={top + 16} height={240} radius={1.4} />
      <CrystalCluster />
    </group>
  )
}
