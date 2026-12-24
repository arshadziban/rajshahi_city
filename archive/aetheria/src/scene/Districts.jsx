import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mats, uniforms } from '../lib/materials'
import { Airship } from './Airships'
import { rng, range, pick } from '../lib/noise'
import { PYLONS } from '../data/world'
import { crystalGeo } from './CrystalSpire'
import { createSpireRoofGeometry, createTurnedGeometry, roundedBox } from '../lib/geometry'

const roofGeo = createSpireRoofGeometry()
const basinGeo = createTurnedGeometry([[2.75, 0], [2.6, 0.12], [2.42, 0.35], [2.62, 0.72], [2.6, 0.9], [2.4, 0.95], [2.2, 0.88], [2.12, 0.7]], 64, 40)
const columnGeo = createTurnedGeometry([[0.6, 0.6], [0.42, 0.9], [0.28, 1.4], [0.3, 2.1], [0.62, 2.45], [0.6, 2.55], [0, 2.5]], 32, 32)

/** Cloth awning sagging between its poles. */
const awningGeo = new THREE.PlaneGeometry(2.7, 1.9, 24, 12).rotateX(-Math.PI / 2)
{
  const p = awningGeo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 1.35, z = p.getZ(i) / 0.95
    p.setY(i, 0.22 * (1 - x * x) - 0.16 * z * z)
  }
  awningGeo.computeVertexNormals()
}

/** Halveth lighthouse with a sweeping beam. */
function Lighthouse(props) {
  const beam = useRef()
  const beamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uNight; varying vec2 vUv;
          void main(){
            float y = clamp(vUv.y, 0.0, 1.0);                 // clamp: pow() of a negative is NaN on some GPUs
            float a = y * y * sqrt(y);                         // brightest at the lamp, fading outward
            float edge = 0.55 + 0.45 * sin(vUv.x * 6.2831);  // soft streaks around the cone
            gl_FragColor = vec4(vec3(1.0,0.85,0.55)*1.6, a * edge * mix(0.03, 0.22, uNight));
          }`,
      }),
    [],
  )
  useFrame(({ clock }) => {
    if (beam.current) beam.current.rotation.y = clock.elapsedTime * 0.6
  })
  return (
    <group {...props}>
      <mesh material={mats.stoneDark} position-y={1} castShadow receiveShadow>
        <cylinderGeometry args={[3.2, 3.6, 2, 56]} />
      </mesh>
      <mesh material={mats.marble} position-y={10} castShadow receiveShadow>
        <cylinderGeometry args={[1.5, 2.6, 16, 56]} />
      </mesh>
      {[5, 10, 15].map((y) => (
        <mesh key={y} material={mats.roofSlate} position-y={y}>
          <cylinderGeometry args={[2.6 - (y - 2) * 0.069, 2.6 - (y - 2) * 0.069, 1, 56]} />
        </mesh>
      ))}
      <mesh material={mats.stoneDark} position-y={18.3}>
        <cylinderGeometry args={[2.2, 1.6, 0.6, 56]} />
      </mesh>
      <mesh material={mats.lantern} position-y={19.8}>
        <cylinderGeometry args={[1.1, 1.1, 2.4, 40]} />
      </mesh>
      <mesh material={mats.roofSlate} geometry={roofGeo} position-y={20.95} scale={[1.8, 2.7, 1.8]} castShadow />
      <group ref={beam} position-y={19.8}>
        <mesh material={beamMat} rotation-z={Math.PI / 2} position-x={22}>
          <coneGeometry args={[5, 44, 56, 1, true]} />
        </mesh>
      </group>
    </group>
  )
}

/** Wooden dock that juts off the harbor rim, with a moored airship. */
function Dock(props) {
  const ship = useRef()
  useFrame(({ clock }) => {
    if (ship.current) {
      const t = clock.elapsedTime
      ship.current.position.y = 3.2 + Math.sin(t * 0.8) * 0.4
      ship.current.rotation.z = Math.sin(t * 0.6) * 0.03
    }
  })
  return (
    <group {...props}>
      <mesh material={mats.wood} position={[0, 0.4, 7]} geometry={roundedBox(4, 0.35, 18, 0.08)} castShadow receiveShadow />
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i}>
          {[-1, 1].map((s) => (
            <mesh key={s} material={mats.woodDark} position={[s * 2, -1, 1 + i * 3]} castShadow>
              <cylinderGeometry args={[0.18, 0.18, 3.4, 16]} />
            </mesh>
          ))}
        </group>
      ))}
      {[4, 10, 15.5].map((z) => (
        <mesh key={z} material={mats.lantern} position={[2, 1.9, z]}>
          <sphereGeometry args={[0.24, 18, 12]} />
        </mesh>
      ))}
      <group ref={ship} position={[6.5, 3.2, 10]} rotation-y={0.05}>
        <Airship color="#c7562f" trim="#f2e4c8" scale={1.15} />
      </group>
      {/* cargo */}
      {[[-1, 0.9, 1.5], [-0.9, 0.9, 3], [-1.2, 1.9, 2.1]].map((p, i) => (
        <mesh key={i} material={mats.wood} position={p} geometry={roundedBox(1, 1, 1, 0.07)} castShadow />
      ))}
    </group>
  )
}

export function Harbor(props) {
  return (
    <group {...props}>
      <Lighthouse position={[-9, 0, 6]} />
      <Dock position={[-4, 0, 12]} rotation-y={-0.5} />
    </group>
  )
}

/** Market plaza: fountain, striped stall canopies and festoons of lanterns. */
export function Market(props) {
  const stalls = useMemo(() => {
    const r = rng(61)
    return Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + 0.2
      return {
        pos: [Math.cos(a) * 5.6, 0, Math.sin(a) * 5.6],
        rot: -a + Math.PI / 2,
        color: pick(r, ['#b03a3a', '#2f6b73', '#d39a3a', '#5b3a6b', '#3f5f8a']),
      }
    })
  }, [])
  const festoons = useMemo(() => {
    const r = rng(62)
    const lamps = []
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2
      const a1 = a0 + Math.PI * 0.55
      const p0 = new THREE.Vector3(Math.cos(a0) * 7.5, 4.2, Math.sin(a0) * 7.5)
      const p1 = new THREE.Vector3(Math.cos(a1) * 7.5, 4.2, Math.sin(a1) * 7.5)
      for (let k = 1; k < 8; k++) {
        const t = k / 8
        const p = p0.clone().lerp(p1, t)
        p.y -= Math.sin(t * Math.PI) * 1.2 + range(r, 0, 0.1)
        lamps.push(p)
      }
    }
    return lamps
  }, [])
  return (
    <group {...props}>
      <mesh material={mats.stoneDark} position-y={0.03} rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[8.5, 96]} />
      </mesh>
      {/* fountain */}
      <mesh material={mats.stone} geometry={basinGeo} castShadow receiveShadow />
      <mesh position-y={0.82} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[2.2, 64]} />
        <meshStandardMaterial color="#3d8fa6" roughness={0.1} metalness={0.3} emissive="#1a6f8a" emissiveIntensity={0.4} />
      </mesh>
      <mesh material={mats.stone} geometry={columnGeo} castShadow />
      <mesh material={mats.crystalCyan} geometry={crystalGeo} position-y={3.5} scale={[0.5, 1, 0.5]} />
      {stalls.map((s, i) => (
        <group key={i} position={s.pos} rotation-y={s.rot}>
          <mesh material={mats.wood} geometry={roundedBox(2.2, 1, 1.2, 0.08)} position-y={0.5} castShadow />
          {[-1, 1].map((x) => (
            <mesh key={x} material={mats.woodDark} position={[x, 1.3, 0.5]}>
              <cylinderGeometry args={[0.06, 0.06, 2.6, 12]} />
            </mesh>
          ))}
          <mesh position={[0, 2.55, 0.1]} rotation-x={-0.35} geometry={awningGeo} castShadow>
            <meshStandardMaterial color={s.color} roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {festoons.map((p, i) => (
        <mesh key={i} material={mats.lantern} position={p}>
          <sphereGeometry args={[0.16, 14, 10]} />
        </mesh>
      ))}
    </group>
  )
}

/** Crystal pylons flanking the citadel road, linked by a faint energy arc. */
export function Pylons() {
  const ref = useRef()
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.children.forEach((g, i) => {
      const c = g.children[2]
      if (c) {
        c.rotation.y = clock.elapsedTime * 0.6 + i
        c.position.y = 7.5 + Math.sin(clock.elapsedTime * 1.2 + i) * 0.3
      }
    })
  })
  const spots = PYLONS
  return (
    <group ref={ref}>
      {spots.map((p, i) => (
        <group key={i} position={p}>
          <mesh material={mats.stoneDark} position-y={0.6} castShadow receiveShadow>
            <cylinderGeometry args={[1.2, 1.5, 1.2, 40]} />
          </mesh>
          <mesh material={mats.stone} position-y={3.6} castShadow>
            <cylinderGeometry args={[0.45, 0.8, 5, 32]} />
          </mesh>
          <mesh material={mats.crystal} geometry={crystalGeo} scale={[0.8, 1.8, 0.8]} castShadow />
        </group>
      ))}
    </group>
  )
}
