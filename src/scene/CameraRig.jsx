import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../lib/store'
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

  // Pull the camera back on portrait / small screens so landmarks fit.
  const aspectScale = () => (size.width / size.height < 1 ? 1.65 : size.width < 900 ? 1.2 : 1)

  const flyTo = (camPos, target, duration = 2.6) => {
    const t = new THREE.Vector3(...target)
    const c = new THREE.Vector3(...camPos).sub(t).multiplyScalar(aspectScale()).add(t)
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

  useEffect(() => {
    if (started) flyTo(OVERVIEW.camera, OVERVIEW.target, 3.4)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started])

  useEffect(() => {
    if (!started) return
    const loc = selected && locationById(selected)
    if (loc) flyTo(loc.camera, loc.target)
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
        const speed = THREE.MathUtils.clamp(dist * 0.9, 6, 160)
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
      minDistance={4}
      maxDistance={430}
      maxPolarAngle={Math.PI * 0.485}
      screenSpacePanning={false}
      onStart={() => (flight.current = null)}
    />
  )
}
