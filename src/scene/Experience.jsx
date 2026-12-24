import { Suspense, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor, Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import World from './World'
import CameraRig from './CameraRig'

export default function Experience() {
  const [dpr, setDpr] = useState(() => Math.min(1.5, window.devicePixelRatio || 1))
  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: 45, near: 0.8, far: 5000, position: [200, 100, 200] }}
    >
      <PerformanceMonitor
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
