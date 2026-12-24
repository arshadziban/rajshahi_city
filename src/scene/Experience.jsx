import { Suspense, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor, Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Vector3 } from 'three'
import { actions, getState } from '../lib/store'
import { inBounds, solidAt } from '../lib/roads'
import { whatIsHere } from '../lib/places'
import World from './World'
import CameraRig from './CameraRig'

/** Follows the view ray to the first building or the ground, and names what is there. */
const _d = new Vector3(), _q = new Vector3()
function identify(e, camera) {
  const s = getState()
  if (!s.started || s.mode === 'walk' || s.hand) return
  const b = e.target.getBoundingClientRect?.()
  if (!b || e.target.tagName !== 'CANVAS') return
  _d.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2, 0.5).unproject(camera).sub(camera.position).normalize()
  if (_d.y > -0.005) return actions.place(null)
  // skip straight to the height of the tallest buildings, then walk down the ray
  let t = Math.max(0, (camera.position.y - 5) / -_d.y)
  const end = camera.position.y / -_d.y
  for (; t < end; t += 0.08) {
    _q.copy(camera.position).addScaledVector(_d, t)
    if (solidAt(_q.x, _q.z, 0, _q.y)) break
  }
  _q.copy(camera.position).addScaledVector(_d, Math.min(t, end))
  if (!inBounds(_q.x, _q.z)) return
  const p = whatIsHere(_q.x, _q.y, _q.z)
  actions.place(p, !!p.exact && p.type !== 'রাস্তা') // a named place: go and stand in front of it
}

export default function Experience() {
  const [dpr, setDpr] = useState(() => Math.min(1.5, window.devicePixelRatio || 1))
  const press = useRef([0, 0])
  const cam = useRef()
  return (
    <Canvas
      onPointerDown={(e) => (press.current = [e.clientX, e.clientY])}
      onPointerMissed={(e) => e.type === 'click' && Math.hypot(e.clientX - press.current[0], e.clientY - press.current[1]) < 6 && identify(e, cam.current)}
      onCreated={(s) => (cam.current = s.camera)}
      shadows="percentage"
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 45, near: 0.8, far: 5000, position: [200, 100, 200] }}
    >
      <PerformanceMonitor
        bounds={() => [24, 55]}
        onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(Math.min(2, window.devicePixelRatio || 1), d + 0.25))}
        flipflops={3}
      />
      {/* Procedural studio-sky environment (no network) so metals & crystals reflect */}
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#9aa6c8']} />
        <Lightformer form="rect" intensity={3} color="#ffe2b8" position={[10, 6, 8]} scale={[12, 6, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#bcd0ff" position={[-10, 8, -6]} scale={[14, 6, 1]} />
        <Lightformer form="circle" intensity={2} color="#ffffff" position={[0, 12, 0]} scale={8} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={0.6} color="#7a6a8c" position={[0, -8, 0]} scale={[30, 30, 1]} rotation-x={-Math.PI / 2} />
      </Environment>
      <Suspense fallback={null}>
        <World />
      </Suspense>
      <CameraRig />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.85} radius={0.75} />
        <Vignette offset={0.28} darkness={0.55} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
  )
}
