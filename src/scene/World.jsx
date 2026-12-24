import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import Atmosphere from './Atmosphere'
import { HighClouds } from './Environment'
import City from './City'
import Landmarks from './Landmarks'
import Campus from './Campus'
import Life from './Life'
import Street from './Street'
import Traffic from './Traffic'
import People from './People'
import Player from './Player'
import Particles from './Particles'
import Labels from './Labels'
import { setState } from '../lib/store'

/** Marks the scene as ready once it has compiled and rendered a few frames. */
function ReadySignal() {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    let raf
    let frames = 0
    if (import.meta.env.DEV) window.__scene = { gl, scene, camera } // for inspecting performance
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
  return (
    <>
      <Atmosphere />
      <HighClouds />
      <City />
      <Landmarks />
      <Campus />
      <Life />
      <Street />
      <Traffic />
      <People />
      <Player />
      <Particles />
      <Labels />
      <ReadySignal />
    </>
  )
}
