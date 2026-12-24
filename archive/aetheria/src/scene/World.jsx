import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Atmosphere from './Atmosphere'
import { Mountains, CloudSea } from './Environment'
import Island from './Island'
import Castle from './Castle'
import GreatTree from './GreatTree'
import CrystalSpire from './CrystalSpire'
import { River, Road, Waterfall } from './Water'
import Bridge from './Bridge'
import Airships from './Airships'
import Particles from './Particles'
import { Houses, Trees } from './Town'
import { Harbor, Market, Pylons } from './Districts'
import Interactive from './Interactive'
import Hotspots from './Hotspots'
import { ISLANDS, ISLETS, BRIDGES, ROADS, RIVER_CURVE, FALLS_POINT, FALLS_ANGLE } from '../data/world'
import { ISLET_PROPS } from '../data/layout'
import { rimRadiusAt, createArchGeometry, createFoliageGeometry, createGableGeometry, roundedBox } from '../lib/geometry'
import { mats } from '../lib/materials'
import { setState } from '../lib/store'

const isletLeaf = new THREE.MeshStandardMaterial({ color: '#5d8a3a', roughness: 0.85, vertexColors: true })
const isletTrunk = new THREE.CylinderGeometry(0.15, 0.25, 2, 14).translate(0, 1, 0)
const isletCanopy = createFoliageGeometry(6, 6, 0.32).scale(1.6, 1.45, 1.6)
const isletGable = createGableGeometry()
const isletWindow = createArchGeometry(0.6, 0.95, 0.06)

/** Waterfall placed on an island rim at a given angle (island-local coordinates). */
function RimFall({ island, angle, ...props }) {
  const r = rimRadiusAt(island, angle) - 0.2
  return <Waterfall position={[Math.cos(angle) * r, 0, Math.sin(angle) * r]} angle={angle} {...props} />
}

/** Marks the scene as ready once it has compiled and rendered a few frames. */
function ReadySignal() {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let raf
    let frames = 0
    gl.compile(scene, camera)
    const tick = () => {
      frames++
      if (frames > 4) setState({ ready: true })
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [gl, scene, camera])
  return null
}

export default function World() {
  const I = ISLANDS
  return (
    <>
      <Atmosphere />
      <Mountains />
      <CloudSea />

      {/* ——— The Citadel isle ——— */}
      <Island {...I.citadel} bob={0}>
        <Interactive id="citadel">
          <Castle />
        </Interactive>
        <River curve={RIVER_CURVE} />
        {ROADS.map((c, i) => (
          <Road key={i} curve={c} width={i === 0 ? 3.6 : 3} />
        ))}
        <Pylons />
      </Island>
      <Interactive id="falls">
        <Waterfall position={FALLS_POINT} angle={FALLS_ANGLE} width={3.4} length={68} />
      </Interactive>

      {/* ——— Satellite isles ——— */}
      <Island {...I.grove} bob={0}>
        <Interactive id="grove">
          <GreatTree height={24} />
        </Interactive>
        <RimFall island={I.grove} angle={2.75} width={2.6} length={78} />
      </Island>

      <Island {...I.spire} bob={0}>
        <Interactive id="spire">
          <CrystalSpire />
        </Interactive>
      </Island>

      <Island {...I.market} bob={0}>
        <Interactive id="market">
          <Market />
        </Interactive>
        <RimFall island={I.market} angle={0.25} width={2.4} length={54} />
      </Island>

      <Island {...I.harbor} bob={0}>
        <Interactive id="harbor">
          <Harbor />
        </Interactive>
        <RimFall island={I.harbor} angle={-2.3} width={2.2} length={58} />
      </Island>

      {/* ——— Drifting islets ——— */}
      {ISLETS.map((islet, i) => {
        const props = ISLET_PROPS[i]
        return (
          <Island key={i} {...islet} bob={0.8}>
            {props.trees.map((t, k) => (
              <group key={k} position={[t.x, 0, t.z]} scale={t.s}>
                <mesh geometry={isletTrunk} material={mats.bark} castShadow />
                <mesh geometry={isletCanopy} material={isletLeaf} position-y={2.6} castShadow />
              </group>
            ))}
            {props.house && (
              <group>
                <mesh geometry={roundedBox(3, 3.4, 3, 0.14)} position-y={1.7} castShadow receiveShadow>
                  <meshStandardMaterial color={props.house.wall} roughness={0.9} />
                </mesh>
                <mesh geometry={isletGable} position-y={3.35} scale={[3.5, 2.2, 3.4]} castShadow>
                  <meshStandardMaterial color={props.house.roof} roughness={0.7} />
                </mesh>
                <mesh material={mats.window} geometry={isletWindow} position={[0, 2, 1.52]} />
              </group>
            )}
          </Island>
        )
      })}

      <Houses />
      <Trees />
      {BRIDGES.map((b, i) => (
        <Bridge key={i} {...b} />
      ))}

      <Airships />
      <Particles />
      <Hotspots />
      <ReadySignal />
    </>
  )
}
