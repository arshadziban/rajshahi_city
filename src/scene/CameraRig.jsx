import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { actions, getState, useStore, world } from '../lib/store'
import { solidAt } from '../lib/roads'
import { clearView, frontOf } from '../lib/places'
import { OVERVIEW, locationById } from '../data/world'

// smootherstep: zero velocity and acceleration at both ends, so flights never jerk
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10)
const _v = new THREE.Vector3()
const _f = new THREE.Vector3()
const _r = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)

/**
 * Cinematic camera: slow orbit during the intro, eased arcing flights
 * between locations, then free orbit / pan / zoom + WASD gliding.
 */
export default function CameraRig() {
  const controls = useRef()
  const { camera, size } = useThree()
  const started = useStore((s) => s.started)
  const selected = useStore((s) => s.selected)
  const resetNonce = useStore((s) => s.resetNonce)
  const selectNonce = useStore((s) => s.selectNonce)
  const flight = useRef(null)
  const keys = useRef({})
  const glide = useRef(new THREE.Vector3())
  const introAngle = useRef(1.05)
  const mode = useStore((s) => s.mode)
  const hand = useStore((s) => s.hand)
  const follow = useRef(null) // camera offset from your character

  // Hold Space (or press the hand button) and drag to pull the map around.
  useEffect(() => {
    const down = (e) => {
      if (e.code !== 'Space' || e.target instanceof HTMLInputElement || !getState().started) return
      e.preventDefault()
      if (!e.repeat && getState().mode === 'fly') actions.hand(true)
    }
    const up = (e) => { if (e.code === 'Space' && !(e.target instanceof HTMLInputElement) && getState().started) { e.preventDefault(); if (getState().mode === 'fly') actions.hand(false) } }
    const off = () => actions.hand(false)
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', off)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', off) }
  }, [])
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const el = gl.domElement
    controls.current.mouseButtons.LEFT = hand ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE
    controls.current.touches.ONE = hand ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE
    if (!hand) { el.style.cursor = ''; return }
    el.style.cursor = 'grab'
    const grab = () => (el.style.cursor = 'grabbing'), free = () => (el.style.cursor = 'grab')
    el.addEventListener('pointerdown', grab); window.addEventListener('pointerup', free)
    return () => { el.removeEventListener('pointerdown', grab); window.removeEventListener('pointerup', free); el.style.cursor = '' }
  }, [hand, gl])

  const placeNonce = useStore((s) => s.placeNonce)
  useEffect(() => {
    const p = getState().place
    if (!placeNonce || !p) return
    const v = frontOf(p, size.width / size.height < 1 ? 1.35 : 1)
    flyTo(v.camera, v.target, 2.6, 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeNonce])

  // Leaving the street: rise back above the rooftops where you were.
  const wasWalking = useRef(false)
  useEffect(() => {
    if (mode === 'walk') { actions.place(null); wasWalking.current = true; flight.current = null }
    else if (wasWalking.current) {
      wasWalking.current = false
      follow.current = null
      const s = getState(), p = world.player
      if (!s.selected && !s.place && resetNonce === seenReset.current) flyTo([p.x + 6, 9, p.z + 10], [p.x, 0, p.z], 1.8)
    }
    seenReset.current = resetNonce
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, resetNonce])
  const seenReset = useRef(0)

  // Pull the camera back on portrait / small screens so landmarks fit.
  const aspectScale = () => (size.width / size.height < 1 ? 1.65 : size.width < 900 ? 1.2 : 1)

  const flyTo = (camPos, target, duration = 2.6, scale = aspectScale()) => {
    const t = new THREE.Vector3(...target)
    const c = new THREE.Vector3(...camPos).sub(t).multiplyScalar(scale).add(t)
    flight.current = {
      fromPos: camera.position.clone(),
      toPos: c,
      fromTarget: controls.current.target.clone(),
      toTarget: t,
      t: 0,
      duration,
      arc: Math.min(45, camera.position.distanceTo(c) * 0.18),
    }
  }

  if (import.meta.env.DEV) window.__fly = flyTo

  useEffect(() => {
    if (started) flyTo(OVERVIEW.camera, OVERVIEW.target, 3.4)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started])

  useEffect(() => {
    if (!started) return
    const loc = selected && locationById(selected)
    if (loc) flyTo(loc.kind === 'mor' ? clearView(loc.camera, loc.target) : loc.camera, loc.target)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectNonce])

  useEffect(() => {
    if (resetNonce > 0) flyTo(OVERVIEW.camera, OVERVIEW.target, 2.6)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetNonce])

  useEffect(() => {
    const down = (e) => {
      if (e.target instanceof HTMLInputElement) return
      keys.current[e.code] = true
    }
    const up = (e) => (keys.current[e.code] = false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    const clear = () => (keys.current = {})
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('blur', clear)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  useFrame((_, delta) => {
    const ctl = controls.current
    if (!ctl) return
    const dt = Math.min(delta, 0.05)

    if (!started) {
      // Intro: slow, high cinematic orbit over the city.
      introAngle.current += dt * 0.035
      const a = introAngle.current
      const R = 170 * aspectScale()
      camera.position.set(Math.cos(a) * R, 74 + Math.sin(a * 0.7) * 10, 10 + Math.sin(a) * R)
      ctl.target.set(20, 0, 5)
      ctl.update()
      return
    }

    const near = THREE.MathUtils.clamp(camera.position.distanceTo(ctl.target) * 0.06, 0.02, 0.8)
    if (Math.abs(near - camera.near) > camera.near * 0.15) { camera.near = near; camera.updateProjectionMatrix() }

    const p = world.player
    if (mode === 'walk' && p.active) {
      const riding = getState().character.ride !== 'walk'
      const back = riding ? 1 : 0.7
      if (p.arrive || !follow.current) {
        follow.current = new THREE.Vector3(-Math.sin(p.a) * back, back * 0.36, -Math.cos(p.a) * back)
        p.arrive = false
      }
      // orbit from the unobstructed offset, then pull in if a wall is in the way
      ctl.target.set(p.x, p.y + 0.19, p.z)
      camera.position.copy(ctl.target).add(follow.current)
      ctl.update()
      follow.current.copy(camera.position).sub(ctl.target)
      let clear = 1
      for (let i = 1; i <= 8; i++) {
        _v.copy(ctl.target).addScaledVector(follow.current, i / 8)
        if (solidAt(_v.x, _v.z, 0.03, _v.y)) { clear = Math.max(0.2, (i - 1) / 8); break }
      }
      camera.position.copy(ctl.target).addScaledVector(follow.current, clear)
      camera.position.y = Math.max(camera.position.y, 0.06)
      return
    }

    const f = flight.current
    if (f) {
      f.t = Math.min(1, f.t + dt / f.duration)
      const e = ease(f.t)
      glide.current.set(0, 0, 0)
      camera.position.lerpVectors(f.fromPos, f.toPos, e)
      camera.position.y += Math.sin(Math.PI * e) * f.arc
      ctl.target.lerpVectors(f.fromTarget, f.toTarget, e)
      if (f.t >= 1) flight.current = null
    } else {
      // WASD / arrow gliding relative to the view direction.
      const k = keys.current
      const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0)
      const strafe = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0)
      const lift = (k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0)
      const vel = glide.current
      if (fwd || strafe || lift || vel.lengthSq() > 0.01) {
        const dist = camera.position.distanceTo(ctl.target)
        const speed = THREE.MathUtils.clamp(dist * 0.9, 1, 160)
        camera.getWorldDirection(_f).setY(0).normalize()
        _r.crossVectors(_f, UP).normalize()
        _v.set(0, 0, 0).addScaledVector(_f, fwd * speed).addScaledVector(_r, strafe * speed).addScaledVector(UP, lift * speed * 0.6)
        // ease in and coast out instead of starting and stopping dead
        vel.lerp(_v, 1 - Math.exp(-6 * dt))
        _v.copy(vel).multiplyScalar(dt)
        camera.position.add(_v)
        ctl.target.add(_v)
        // stay over the city
        const dx = ctl.target.x - THREE.MathUtils.clamp(ctl.target.x, -290, 610)
        const dz = ctl.target.z - THREE.MathUtils.clamp(ctl.target.z, -200, 200)
        ctl.target.x -= dx; ctl.target.z -= dz
        camera.position.x -= dx; camera.position.z -= dz
        ctl.target.y = THREE.MathUtils.clamp(ctl.target.y, 0, 60)
      }
    }
    ctl.update()
    const ox = ctl.target.x - THREE.MathUtils.clamp(ctl.target.x, -290, 610), oz = ctl.target.z - THREE.MathUtils.clamp(ctl.target.z, -200, 200)
    if (ox || oz) { ctl.target.x -= ox; ctl.target.z -= oz; camera.position.x -= ox; camera.position.z -= oz }
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={started}
      enableDamping
      dampingFactor={0.07}
      rotateSpeed={0.55}
      zoomSpeed={0.8}
      panSpeed={0.8}
      minDistance={mode === 'walk' ? 0.28 : 0.8}
      maxDistance={mode === 'walk' ? 4 : 430}
      enablePan={mode !== 'walk'}
      maxPolarAngle={Math.PI * (mode === 'walk' ? 0.52 : 0.485)}
      screenSpacePanning={false}
      onStart={() => (flight.current = null)}
    />
  )
}
