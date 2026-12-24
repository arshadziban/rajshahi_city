import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { peopleMat, vehicleMat } from '../lib/kit'
import { LOOKS, personGeos, withWalk } from '../lib/people'
import { fleetById } from '../lib/vehicles'
import { groundY, inBounds, nearestRoad, solidAt } from '../lib/roads'
import { getState, useStore, world } from '../lib/store'
import { vehicleAt } from '../lib/live'

const SPEED = { walk: [0.2, 0.55], bicycle: [0.6, 1], motorbike: [1.3, 2.4], rickshaw: [0.45, 0.8], easybike: [0.8, 1.3] } // units / s, normal and Shift
const _f = new THREE.Vector3()
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

/** You, in the street: walk, run, jump or ride. Buildings are solid and traffic stops for you. */
export default function Player() {
  const mode = useStore((s) => s.mode)
  const me = useStore((s) => s.character)
  const { camera } = useThree()
  const controls = useThree((s) => s.controls)
  const group = useRef(), mesh = useRef()
  const keys = useRef({})
  const move = useRef({ v: 0, vy: 0, phase: 0, jump: 0 })
  const riding = me.ride !== 'walk'
  const look = Math.max(0, LOOKS.findIndex((l) => l.id === me.look))
  const geo = useMemo(() => withWalk(personGeos[look], 1), [look])

  useEffect(() => {
    if (mode !== 'walk') { world.player.active = false; return }
    // step out onto the footpath nearest to what the camera is looking at
    const t = controls?.target ?? new THREE.Vector3(86, 0, 13)
    let spot = null
    for (let d = 0; d < 40 && !spot; d += 0.25) for (let i = 0; i < 14 && !spot; i++) {
      const x = t.x + Math.cos(i * 0.45 + d) * d, z = t.z + Math.sin(i * 0.45 + d) * d
      const h = nearestRoad(x, z, 1)
      if (h && inBounds(x, z) && h.d > h.seg.r.width / 2 + 0.04 && h.d < h.seg.r.width / 2 + 0.3 && !solidAt(x, z, 0.08)) spot = [x, z, Math.atan2(h.dirX, h.dirZ)]
    }
    spot ??= [86, 15, 0]
    Object.assign(world.player, { active: true, x: spot[0], z: spot[1], a: spot[2], y: groundY(spot[0], spot[1]), arrive: true })
  }, [mode, controls])

  useEffect(() => {
    const on = (e) => {
      if (e.target instanceof HTMLInputElement) return
      keys.current[e.code] = e.type === 'keydown'
      if (e.type === 'keydown' && e.code === 'Space' && getState().mode === 'walk' && !move.current.jump) move.current.jump = 1
    }
    const clear = () => (keys.current = {})
    window.addEventListener('keydown', on); window.addEventListener('keyup', on); window.addEventListener('blur', clear)
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('keyup', on); window.removeEventListener('blur', clear) }
  }, [])

  useFrame((_, delta) => {
    const p = world.player
    if (!p.active || !group.current) return
    const dt = Math.min(delta, 0.05), k = keys.current, m = move.current
    const y = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - world.stick.y
    const x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + world.stick.x
    const push = Math.min(1, Math.hypot(x, y))
    const [slow, fast] = SPEED[me.ride]
    const top = (k.ShiftLeft || k.ShiftRight || Math.hypot(world.stick.x, world.stick.y) > 0.92 ? fast : slow) * push
    if (push > 0.05) {
      camera.getWorldDirection(_f)
      const want = Math.atan2(_f.x, _f.z) - Math.atan2(x, y)
      p.a = wrap(p.a + wrap(want - p.a) * (1 - Math.exp(-(riding ? 3.2 : 10) * dt)))
    }
    m.v += (top - m.v) * (1 - Math.exp(-(riding ? 1.8 : 9) * dt))
    if (m.v < 0.002) m.v = 0
    const r = riding ? 0.07 : 0.03
    const nx = p.x + Math.sin(p.a) * m.v * dt, nz = p.z + Math.cos(p.a) * m.v * dt
    // slide along walls
    p.ride = me.ride
    const hit = (x, z) => solidAt(x, z, r) || (vehicleAt(x, z, r) && !vehicleAt(p.x, p.z, r)) // vehicles are solid too
    if (inBounds(nx, p.z) && !hit(nx, p.z)) p.x = nx
    if (inBounds(p.x, nz) && !hit(p.x, nz)) p.z = nz
    if (m.jump === 1 && !riding) { m.vy = 0.36; m.jump = 2 } else if (m.jump === 1) m.jump = 0
    if (m.jump === 2) { m.air = (m.air ?? 0) + m.vy * dt; m.vy -= 0.98 * dt; if (m.air <= 0) { m.air = 0; m.jump = 0 } }
    p.y += (groundY(p.x, p.z) - p.y) * (1 - Math.exp(-14 * dt))
    group.current.position.set(p.x, p.y + (m.air ?? 0), p.z)
    group.current.rotation.y = p.a
    if (!riding && mesh.current) {
      m.phase += m.v * dt * (m.v > 0.3 ? 28 : 44)
      geo.attributes.aWalk.setXYZW(0, m.phase, Math.min(0.85, m.v * 2.6), 0.45, 0.9)
      geo.attributes.aWalk.needsUpdate = true
    }
  })

  const setup = (el) => {
    mesh.current = el
    if (!el) return
    el.setMatrixAt(0, new THREE.Matrix4().makeScale(1.1, 1.1, 1.1))
    el.setColorAt(0, new THREE.Color(me.top))
    el.instanceMatrix.needsUpdate = el.instanceColor.needsUpdate = true
    if (!riding) {
      const b = new THREE.Color(me.bottom)
      geo.attributes.aBottom.setXYZ(0, b.r, b.g, b.b)
      geo.attributes.aBottom.needsUpdate = true
    }
  }
  if (mode !== 'walk') return null
  return (
    <group ref={group}>
      <instancedMesh key={`${me.ride}${look}${me.top}${me.bottom}`} ref={setup} args={[riding ? fleetById[me.ride].geo : geo, riding ? vehicleMat : peopleMat, 1]} castShadow receiveShadow frustumCulled={false} />
      {me.name && (
        <Html position={[0, me.ride === 'rickshaw' || me.ride === 'easybike' ? 0.24 : 0.225, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <span className="rounded-full bg-slate-950/60 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-amber-50">{me.name}</span>
        </Html>
      )}
    </group>
  )
}
