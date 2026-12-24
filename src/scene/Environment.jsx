import { useMemo } from 'react'
import { Clouds, Cloud } from '@react-three/drei'
import * as THREE from 'three'
import { createCloudDataURL } from '../lib/textures'
import { rng, range } from '../lib/noise'

const CLOUD_URL = createCloudDataURL()

/** Lambert cloud material with an emissive floor so puffs never turn muddy grey. */
export const cloudMaterials = new Set()
class CloudMaterial extends THREE.MeshLambertMaterial {
  constructor(params) {
    super(params)
    this.emissive = new THREE.Color('#aaa6c4')
    cloudMaterials.add(this)
  }
}

/** Fair-weather clouds drifting around the horizon, clear of the city itself. */
export function HighClouds() {
  const puffs = useMemo(() => {
    const r = rng(5)
    return Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + range(r, -0.2, 0.2)
      const d = range(r, 640, 900)
      return {
        seed: i + 1,
        position: [165 + Math.cos(a) * d, range(r, 95, 190), Math.sin(a) * d],
        bounds: [range(r, 50, 85), 9, range(r, 22, 36)],
        segments: 12,
        volume: range(r, 34, 54),
        opacity: 0.5,
        speed: 0.08,
        growth: 6,
      }
    })
  }, [])
  return (
    <Clouds material={CloudMaterial} texture={CLOUD_URL} limit={200} frustumCulled={false}>
      {puffs.map((p) => (
        <Cloud key={p.seed} {...p} color="#fff6ec" fade={30} />
      ))}
    </Clouds>
  )
}
