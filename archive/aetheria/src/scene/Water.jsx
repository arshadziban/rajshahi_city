import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { uniforms, glslNoise } from '../lib/materials'
import { createRibbonGeometry } from '../lib/geometry'
import { getCloudTexture } from '../lib/textures'

const fogUniforms = THREE.UniformsLib.fog
const MIST_DAY = new THREE.Color('#ffffff')
const MIST_NIGHT = new THREE.Color('#4a5488')

/** Flowing river ribbon that softly glows at night. */
export function River({ curve, width = 3.2 }) {
  const { water, bank } = useMemo(
    () => ({
      water: createRibbonGeometry(curve, width, 140, 0.09),
      bank: createRibbonGeometry(curve, width + 1.8, 140, 0.045),
    }),
    [curve, width],
  )
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        fog: true,
        transparent: true,
        uniforms: { ...fogUniforms, ...uniforms },
        vertexShader: /* glsl */ `
          #include <fog_pars_vertex>
          varying vec2 vUv;
          void main(){
            vUv = uv;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uNight; varying vec2 vUv;
          #include <fog_pars_fragment>
          ${glslNoise}
          void main(){
            vec2 p = vec2(vUv.x * 2.0, vUv.y - uTime * 0.9);
            float n = fbm(p * vec2(1.5, 0.8));
            float ripple = smoothstep(0.55, 0.85, vnoise(vec2(vUv.x * 6.0, vUv.y * 3.0 - uTime * 1.6)));
            vec3 deep = mix(vec3(0.1, 0.36, 0.48), vec3(0.04, 0.12, 0.3), uNight);
            vec3 light = mix(vec3(0.55, 0.82, 0.9), vec3(0.3, 0.9, 1.0) * 1.6, uNight);
            float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
            vec3 col = mix(light, deep, edge * (0.6 + n * 0.4));
            col += ripple * mix(vec3(0.9), vec3(0.5, 1.4, 1.6), uNight) * 0.35;
            gl_FragColor = vec4(col, 0.92);
            #include <fog_fragment>
          }`,
      }),
    [],
  )
  return (
    <group>
      <mesh geometry={bank} receiveShadow>
        <meshStandardMaterial color="#6d5f48" roughness={1} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh geometry={water} material={material} renderOrder={1} />
    </group>
  )
}

/** Cobblestone road ribbon. */
export function Road({ curve, width = 3 }) {
  const geo = useMemo(() => createRibbonGeometry(curve, width, 60, 0.035), [curve, width])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial color="#b5a68c" roughness={0.95} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  )
}

/**
 * A waterfall pouring off an island rim into the cloud sea. The sheet
 * widens and curves outward as it falls; mist billows at its base.
 */
export function Waterfall({ position, angle, width = 4, length = 60, mist = true }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1, 10, 48)
    const p = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) // -0.5..0.5 across
      const v = 0.5 - p.getY(i) // 0 top .. 1 bottom
      const spread = 1 + v * 1.4
      const out = Math.pow(v, 0.55) * length * 0.1 + v * 3
      p.setXYZ(i, u * width * spread, -v * length, out)
      uv.setXY(i, u + 0.5, v)
    }
    g.computeVertexNormals()
    return g
  }, [width, length])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        fog: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { ...fogUniforms, ...uniforms },
        vertexShader: /* glsl */ `
          #include <fog_pars_vertex>
          varying vec2 vUv;
          void main(){
            vUv = uv;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uNight; varying vec2 vUv;
          #include <fog_pars_fragment>
          ${glslNoise}
          void main(){
            float streak = vnoise(vec2(vUv.x * 26.0, vUv.y * 4.0 - uTime * 2.6));
            float streak2 = vnoise(vec2(vUv.x * 60.0, vUv.y * 9.0 - uTime * 3.8));
            float foam = smoothstep(0.35, 0.9, streak * 0.6 + streak2 * 0.5);
            vec3 water = mix(vec3(0.55, 0.75, 0.85), vec3(0.15, 0.3, 0.55), uNight);
            vec3 white = mix(vec3(1.0, 0.98, 0.95), vec3(0.55, 0.9, 1.1) * 1.4, uNight);
            vec3 col = mix(water, white, foam);
            float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
            float fade = smoothstep(0.0, 0.03, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
            float alpha = edge * fade * (0.55 + foam * 0.45);
            gl_FragColor = vec4(col, alpha);
            #include <fog_fragment>
          }`,
      }),
    [],
  )

  return (
    <group position={position} rotation-y={Math.PI / 2 - angle}>
      <mesh geometry={geo} material={material} renderOrder={2} />
      {mist && <Mist y={-length * 0.82} z={length * 0.1 + 3} width={width} />}
      <Mist y={-0.6} z={0.6} width={width * 0.35} count={3} scale={2.5} opacity={0.35} />
    </group>
  )
}

/** Billowing mist sprites. */
function Mist({ y, z, width, count = 7, scale = 14, opacity = 0.55 }) {
  const group = useRef()
  const material = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: getCloudTexture(),
        transparent: true,
        depthWrite: false,
        opacity,
        color: '#ffffff',
      }),
    [opacity],
  )
  const sprites = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (i / (count - 1 || 1) - 0.5) * width * 2.5,
        phase: i * 1.7,
        s: scale * (0.7 + (i % 3) * 0.25),
      })),
    [count, width, scale],
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    material.color.copy(MIST_DAY).lerp(MIST_NIGHT, uniforms.uNight.value)
    group.current?.children.forEach((sp, i) => {
      const d = sprites[i]
      const k = (t * 0.15 + d.phase) % 1
      sp.position.set(d.x, y + k * scale * 0.25, z + Math.sin(t * 0.3 + d.phase))
      sp.scale.setScalar(d.s * (0.8 + k * 0.5))
      sp.material.rotation = t * 0.05 + d.phase
    })
  })
  return (
    <group ref={group}>
      {sprites.map((_, i) => (
        <sprite key={i} material={material} renderOrder={3} />
      ))}
    </group>
  )
}
