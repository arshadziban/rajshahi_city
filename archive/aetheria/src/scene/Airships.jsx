import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mats } from '../lib/materials'
import { roundedBox } from '../lib/geometry'

const hullGeo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
const deckGeo = new THREE.CylinderGeometry(1, 0.97, 1, 64)
const balloonGeo = new THREE.SphereGeometry(1, 64, 40)
const ropeGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 8).translate(0, 0.5, 0)
/** Side sail bellied out by the wind. */
const sailGeo = new THREE.PlaneGeometry(2.2, 2.6, 16, 16)
{
  const p = sailGeo.attributes.position
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, 0.45 * Math.cos((p.getX(i) / 2.2) * Math.PI) * Math.cos((p.getY(i) / 2.6) * Math.PI))
  }
  sailGeo.computeVertexNormals()
}

/** A sky-galleon: timber hull hanging beneath an envelope, with sails and lanterns. */
export function Airship({ color = '#8a2a36', trim = '#e9dcc0', scale = 1, propRef }) {
  const ropes = useMemo(() => {
    const list = []
    for (const x of [-1.1, 1.1]) {
      for (const z of [-2.6, 0, 2.6]) {
        const from = new THREE.Vector3(x, 0.2, z)
        const to = new THREE.Vector3(x * 1.6, 4.4, z * 1.25)
        const dir = to.clone().sub(from)
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize())
        list.push({ from, q, len: dir.length() })
      }
    }
    return list
  }, [])
  return (
    <group scale={scale}>
      {/* hull */}
      <mesh geometry={hullGeo} material={mats.wood} scale={[1.5, 1.3, 4.6]} castShadow />
      <mesh material={mats.woodDark} geometry={deckGeo} position-y={0.02} scale={[1.56, 0.24, 4.68]} castShadow />
      <mesh material={mats.wood} position={[0, 0.8, -2.6]} geometry={roundedBox(2, 1.4, 2.3, 0.2, 3)} castShadow />
      <mesh material={mats.window} geometry={roundedBox(1.3, 0.42, 0.1, 0.045)} position={[0, 0.9, -1.45]} />
      {/* bowsprit + figurehead */}
      <mesh material={mats.woodDark} position={[0, 0.5, 5.2]} rotation-x={Math.PI / 2.6}>
        <cylinderGeometry args={[0.06, 0.1, 2.4, 14]} />
      </mesh>
      <mesh material={mats.gold} position={[0, 0.1, 4.6]}>
        <sphereGeometry args={[0.25, 20, 14]} />
      </mesh>
      {/* envelope */}
      <mesh geometry={balloonGeo} position-y={6.4} scale={[2.7, 2.3, 7.2]} castShadow>
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      <mesh position-y={6.4} rotation-x={Math.PI / 2} scale={[2.75, 7.25, 1]}>
        <torusGeometry args={[1, 0.035, 12, 112]} />
        <meshStandardMaterial color={trim} roughness={0.7} />
      </mesh>
      <mesh position-y={6.4} rotation-y={Math.PI / 2} scale={[7.25, 2.35, 1]}>
        <torusGeometry args={[1, 0.03, 12, 112]} />
        <meshStandardMaterial color={trim} roughness={0.7} />
      </mesh>
      {/* tail fins */}
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((r, i) => (
        <mesh key={i} position={[0, 6.4, -6.6]} rotation-z={r} geometry={roundedBox(0.1, 2.6, 1.8, 0.05)}>
          <meshStandardMaterial color={trim} roughness={0.7} />
        </mesh>
      ))}
      {/* side sails */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 2.4, 1.6, 0.6]} rotation={[0, 0, s * -0.35]} geometry={sailGeo}>
          <meshStandardMaterial color={trim} side={THREE.DoubleSide} roughness={0.85} />
        </mesh>
      ))}
      {/* rigging */}
      {ropes.map((r, i) => (
        <mesh key={i} geometry={ropeGeo} material={mats.rope} position={r.from} quaternion={r.q} scale={[1, r.len, 1]} />
      ))}
      {/* propeller */}
      <group ref={propRef} position={[0, 0.9, -4.4]}>
        {[0, Math.PI / 2].map((r) => (
          <mesh key={r} material={mats.woodDark} rotation-z={r} geometry={roundedBox(0.2, 2.6, 0.08, 0.04)} />
        ))}
      </group>
      {/* lanterns */}
      {[[0, 1.0, 4.2], [1.3, 0.6, -3.8], [-1.3, 0.6, -3.8], [0, 3.8, 0]].map((p, i) => (
        <mesh key={i} material={mats.lantern} position={p}>
          <sphereGeometry args={[0.2, 18, 12]} />
        </mesh>
      ))}
    </group>
  )
}

/** An airship following a looping flight path between the isles. */
function FlyingShip({ points, speed, offset, color, trim, scale }) {
  const group = useRef()
  const prop = useRef()
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), true, 'centripetal'), [points])
  const look = useMemo(() => new THREE.Vector3(), [])
  const ahead = useMemo(() => new THREE.Vector3(), [])
  const tan = useMemo(() => new THREE.Vector3(), [])
  const bank = useRef(0)

  useFrame(({ clock }, delta) => {
    const g = group.current
    if (!g) return
    const t = (clock.elapsedTime * speed + offset) % 1
    curve.getPointAt(t, g.position)
    g.position.y += Math.sin(clock.elapsedTime * 0.9 + offset * 10) * 0.6
    curve.getPointAt((t + 0.012) % 1, look)
    look.y = g.position.y
    g.lookAt(look)
    // bank into the turn ahead, eased so it never depends on the frame rate
    curve.getTangentAt(t, tan)
    curve.getTangentAt((t + 0.02) % 1, ahead)
    const turn = tan.x * ahead.z - tan.z * ahead.x
    bank.current = THREE.MathUtils.damp(bank.current, THREE.MathUtils.clamp(-turn * 1.4, -0.25, 0.25), 1.5, Math.min(delta, 0.1))
    g.rotateZ(bank.current)
    if (prop.current) prop.current.rotation.z += delta * 8
  })

  return (
    <group ref={group}>
      <Airship color={color} trim={trim} scale={scale} propRef={prop} />
    </group>
  )
}

const ROUTES = [
  {
    points: [[60, 38, 20], [20, 46, -70], [-60, 40, -80], [-120, 34, -10], [-90, 30, 40], [-20, 36, 70], [40, 40, 60]],
    speed: 0.006, offset: 0, color: '#8a2a36', trim: '#efe2c4', scale: 1.1,
  },
  {
    points: [[130, 55, -30], [60, 62, -120], [-40, 60, -60], [10, 58, 40], [100, 52, 30]],
    speed: 0.008, offset: 0.4, color: '#e8dcc0', trim: '#2f4a7a', scale: 0.9,
  },
  {
    points: [[-150, 20, 60], [-60, 14, 120], [40, 10, 120], [110, 18, 60], [60, 24, 0], [-40, 18, 20]],
    speed: 0.005, offset: 0.7, color: '#2c5d63', trim: '#e6c88a', scale: 1.3,
  },
  {
    points: [[-30, 75, -30], [40, 80, -10], [30, 78, 50], [-40, 72, 40]],
    speed: 0.01, offset: 0.2, color: '#5b3a6b', trim: '#f0d9a8', scale: 0.7,
  },
]

export default function Airships() {
  return ROUTES.map((r, i) => <FlyingShip key={i} {...r} />)
}
