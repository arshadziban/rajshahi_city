import { useMemo } from 'react'
import { Clouds, Cloud } from '@react-three/drei'
import * as THREE from 'three'
import { createCloudDataURL } from '../lib/textures'
import { createMountainGeometry } from '../lib/geometry'
import { rng, range } from '../lib/noise'
import { uniforms, glslNoise } from '../lib/materials'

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

/** Distant ring of snow-capped mountains, softened by atmospheric fog. */
export function Mountains() {
  const peaks = useMemo(() => {
    const r = rng(77)
    const list = []
    const count = 20
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + range(r, -0.1, 0.1)
      const d = range(r, 760, 1000)
      // a main peak plus a shoulder peak for a more natural range silhouette
      for (let k = 0; k < 2; k++) {
        const h = k === 0 ? range(r, 230, 330) : range(r, 150, 220)
        const off = k === 0 ? 0 : range(r, 0.05, 0.1) * (r() < 0.5 ? -1 : 1)
        const dd = d + (k === 0 ? 0 : range(r, 40, 120))
        list.push({
          pos: [Math.cos(a + off) * dd, -230, Math.sin(a + off) * dd],
          geo: createMountainGeometry(range(r, 150, 220), h, i * 3.3 + k * 11 + 1),
          rot: r() * Math.PI,
        })
      }
    }
    return list
  }, [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), [])
  return (
    <group>
      {peaks.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={mat} position={p.pos} rotation-y={p.rot} />
      ))}
    </group>
  )
}

/** Endless cloud floor: a shader plane beneath volumetric cloud puffs. */
function CloudFloor() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        fog: true,
        transparent: false,
        uniforms: { ...THREE.UniformsLib.fog, ...uniforms },
        vertexShader: /* glsl */ `
          #include <fog_pars_vertex>
          varying vec2 vXZ;
          void main(){
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vXZ = wp.xz;
            vec4 mvPosition = viewMatrix * wp;
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uNight;
          varying vec2 vXZ;
          #include <fog_pars_fragment>
          ${glslNoise}
          void main(){
            vec2 p = vXZ * 0.006 + vec2(uTime * 0.004, uTime * 0.002);
            float n = fbm(p) * 0.65 + fbm(p * 3.1 - uTime * 0.01) * 0.35;
            n = smoothstep(0.25, 0.75, n);
            vec3 dayLo = vec3(0.50, 0.57, 0.77), dayHi = vec3(0.93, 0.91, 0.94);
            vec3 nightLo = vec3(0.05, 0.06, 0.14), nightHi = vec3(0.16, 0.18, 0.34);
            vec3 col = mix(mix(dayLo, dayHi, n), mix(nightLo, nightHi, n), uNight);
            gl_FragColor = vec4(col, 1.0);
            #include <fog_fragment>
          }`,
      }),
    [],
  )
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, -78, 0]} material={material}>
      <planeGeometry args={[5000, 5000, 1, 1]} />
    </mesh>
  )
}

/** Cloud sea and drifting high clouds. */
export function CloudSea() {
  const puffs = useMemo(() => {
    const r = rng(5)
    const list = []
    // Low cloud sea surrounding the islands
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + range(r, -0.15, 0.15)
      const d = range(r, 40, 260)
      list.push({
        seed: i + 1,
        position: [Math.cos(a) * d, range(r, -74, -62), Math.sin(a) * d],
        bounds: [range(r, 50, 80), 5, range(r, 50, 80)],
        segments: 12,
        volume: range(r, 60, 90),
        opacity: 0.7,
        speed: 0.06,
        growth: 10,
      })
    }
    // Wisps drifting at island height
    for (let i = 0; i < 7; i++) {
      const a = r() * Math.PI * 2
      const d = range(r, 120, 260)
      list.push({
        seed: 100 + i,
        position: [Math.cos(a) * d, range(r, 10, 70), Math.sin(a) * d],
        bounds: [range(r, 20, 35), 3, range(r, 10, 18)],
        segments: 7,
        volume: range(r, 18, 28),
        opacity: 0.4,
        speed: 0.12,
        growth: 3,
      })
    }
    return list
  }, [])

  return (
    <>
      <CloudFloor />
      <Clouds material={CloudMaterial} texture={CLOUD_URL} limit={400} frustumCulled={false}>
        {puffs.map((p) => (
          <Cloud key={p.seed} {...p} color="#f3efff" fade={30} />
        ))}
      </Clouds>
    </>
  )
}
