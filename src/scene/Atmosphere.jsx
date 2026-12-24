import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useStore, world } from '../lib/store'
import { uniforms, updateMaterials, glslNoise } from '../lib/materials'
import { rng } from '../lib/noise'
import { cloudMaterials } from './Environment'

const CLOUD_DAY = new THREE.Color('#9da4cb')
const CLOUD_NIGHT = new THREE.Color('#1c2146')

const SUN_DIR = new THREE.Vector3(-0.75, 0.42, 0.4).normalize()
const MOON_DIR = new THREE.Vector3(-0.55, 0.55, -0.62).normalize()

const FOG_DAY = new THREE.Color('#c3cfdf')
const FOG_NIGHT = new THREE.Color('#141631')
const tmpColor = new THREE.Color()

/** Gradient sky dome: golden horizon toward the sun, lavender away, starry night. */
function SkyDome() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          ...uniforms,
          uSunDir: { value: SUN_DIR },
          uMoonDir: { value: MOON_DIR },
          uFogDay: { value: FOG_DAY },
          uFogNight: { value: FOG_NIGHT },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main(){
            vDir = normalize(position);
            vec4 p = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * p;
            gl_Position.z = gl_Position.w; // keep at far plane
          }`,
        fragmentShader: /* glsl */ `
          uniform float uNight; uniform float uTime;
          uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform vec3 uFogDay; uniform vec3 uFogNight;
          varying vec3 vDir;
          ${glslNoise}
          void main(){
            vec3 d = normalize(vDir);
            float h = d.y;
            vec2 dh = normalize(d.xz + 1e-5);
            float towardSun = max(dot(dh, normalize(uSunDir.xz)), 0.0);

            // --- Day
            vec3 zenith = vec3(0.16, 0.36, 0.74);
            vec3 horizon = mix(uFogDay, vec3(1.0, 0.78, 0.52), pow(towardSun, 2.2) * 0.75);
            vec3 day = mix(horizon, zenith, pow(smoothstep(0.0, 0.6, h), 0.55));
            day = mix(day, uFogDay, smoothstep(0.02, -0.25, h));
            float s = max(dot(d, uSunDir), 0.0);
            day += vec3(1.0, 0.78, 0.5) * (pow(s, 10.0) * 0.45 + pow(s, 120.0) * 0.8);
            day += vec3(1.2, 1.05, 0.9) * smoothstep(0.9993, 0.9996, s) * 6.0;

            // --- Night
            vec3 nZen = vec3(0.012, 0.018, 0.06);
            vec3 nHor = mix(uFogNight, vec3(0.20, 0.15, 0.16), 0.5);
            vec3 night = mix(nHor, nZen, pow(smoothstep(0.0, 0.6, h), 0.6));
            night = mix(night, uFogNight, smoothstep(0.02, -0.25, h));
            float m = max(dot(d, uMoonDir), 0.0);
            night += vec3(0.5, 0.6, 0.9) * pow(m, 40.0) * 0.25;
            float disc = smoothstep(0.9990, 0.9993, m);
            float crater = vnoise(d.xy * 900.0) * 0.25;
            night += vec3(1.5, 1.55, 1.7) * disc * (1.0 - crater);

            // melt seamlessly into the fog at the horizon (matches distant geometry)
            vec3 col = mix(day, night, uNight);
            vec3 fogCol = mix(uFogDay, uFogNight, uNight);
            col = mix(fogCol, col, smoothstep(-0.02, 0.16, h));
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [],
  )
  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[2500, 48, 24]} />
    </mesh>
  )
}

/** Night-only star field. */
function Stars() {
  const { geometry, material } = useMemo(() => {
    const r = rng(9)
    const n = 2600
    const pos = new Float32Array(n * 3)
    const size = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1
      const y = Math.abs(u) * 0.95 + 0.02 // upper hemisphere
      const a = r() * Math.PI * 2
      const rad = Math.sqrt(1 - y * y)
      pos.set([Math.cos(a) * rad * 2000, y * 2000, Math.sin(a) * rad * 2000], i * 3)
      size[i] = 0.6 + Math.pow(r(), 4) * 3
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: /* glsl */ `
        attribute float aSize; uniform float uTime; varying float vTw;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          vTw = 0.6 + 0.4 * sin(uTime * (1.0 + aSize) + position.x);
          gl_PointSize = aSize * 2.0;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight; varying float vTw;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d) * uNight * vTw;
          gl_FragColor = vec4(vec3(1.0, 0.95, 0.9) * 1.6, a);
        }`,
    })
    return { geometry: g, material: m }
  }, [])
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-9} />
}

/**
 * Lighting + fog + the day/night driver. All animated values are
 * mutated directly each frame — no React renders.
 */
export default function Atmosphere() {
  const isNight = useStore((s) => s.night)
  const sun = useRef()
  const hemi = useRef()
  const ambient = useRef()
  const warmLights = useRef([])
  const { scene } = useThree()
  const shadow = useRef({ size: 0, tick: 0 })
  const focus = useMemo(() => new THREE.Vector3(), [])
  const lightDir = useMemo(() => new THREE.Vector3(), [])

  const fog = useMemo(() => new THREE.FogExp2(FOG_DAY.clone(), 0.0011), [])
  scene.fog = fog

  const sunPos = useMemo(() => SUN_DIR.clone().multiplyScalar(260), [])
  const moonPos = useMemo(() => MOON_DIR.clone().multiplyScalar(260), [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1)
    const target = isNight ? 1 : 0
    world.night = THREE.MathUtils.damp(world.night, target, 1.6, dt)
    if (Math.abs(world.night - target) < 0.001) world.night = target
    const n = world.night
    const t = state.clock.elapsedTime
    uniforms.uTime.value = t
    uniforms.uNight.value = n
    updateMaterials(n, t)

    fog.color.copy(FOG_DAY).lerp(FOG_NIGHT, n)
    fog.density = THREE.MathUtils.lerp(0.00095, 0.0011, n)
    state.scene.environmentIntensity = THREE.MathUtils.lerp(0.55, 0.12, n)
    cloudMaterials.forEach((m) => m.emissive.copy(CLOUD_DAY).lerp(CLOUD_NIGHT, n))

    // shadows are half the cost of a frame: refresh them every other frame, less often from high up
    state.gl.shadowMap.autoUpdate = false
    if (++shadow.current.tick % (state.camera.position.y > 45 ? 4 : 2) === 0) state.gl.shadowMap.needsUpdate = true

    if (sun.current) {
      // Sun sets, moon rises: the same shadow-casting light travels between them.
      // The shadow box follows the view and tightens as you zoom in, so shadows stay crisp.
      const ctl = state.controls
      if (ctl) {
        const dist = state.camera.position.distanceTo(ctl.target)
        const size = [2.5, 6, 12, 22, 45, 90, 170, 290].find((s) => s > dist * 0.8) ?? 290
        const cam = sun.current.shadow.camera
        if (size !== shadow.current.size) {
          shadow.current.size = size
          state.gl.shadowMap.needsUpdate = true
          cam.left = cam.bottom = -size
          cam.right = cam.top = size
          cam.updateProjectionMatrix()
          sun.current.shadow.normalBias = size * 0.0006
        }
        const snap = size / 16
        focus.set(Math.round(ctl.target.x / snap) * snap, 0, Math.round(ctl.target.z / snap) * snap)
      }
      lightDir.copy(sunPos).lerp(moonPos, n)
      sun.current.position.copy(focus).add(lightDir)
      sun.current.target.position.copy(focus)
      sun.current.target.updateMatrixWorld()
      sun.current.color.set('#ffd3a0').lerp(tmpColor.set('#8fa6ff'), n)
      sun.current.intensity = THREE.MathUtils.lerp(4.2, 0.7, n)
    }
    if (hemi.current) {
      hemi.current.color.set('#b9cdf5').lerp(tmpColor.set('#3a3f7a'), n)
      hemi.current.groundColor.set('#8a7a6a').lerp(tmpColor.set('#120f24'), n)
      hemi.current.intensity = THREE.MathUtils.lerp(1.15, 0.55, n)
    }
    if (ambient.current) ambient.current.intensity = THREE.MathUtils.lerp(0.15, 0.08, n)
    warmLights.current.forEach((l, i) => {
      if (l) l.intensity = THREE.MathUtils.lerp(0, 60, n) * (1 + Math.sin(t * 3 + i) * 0.06)
    })
  })

  const shadowSize = 170
  return (
    <>
      <SkyDome />
      <Stars />
      <hemisphereLight ref={hemi} intensity={1.1} />
      <ambientLight ref={ambient} intensity={0.15} />
      <directionalLight
        ref={sun}
        castShadow
        position={sunPos.toArray()}
        intensity={3.2}
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
        shadow-camera-near={10}
        shadow-camera-far={700}
        shadow-camera-left={-shadowSize}
        shadow-camera-right={shadowSize}
        shadow-camera-top={shadowSize}
        shadow-camera-bottom={-shadowSize}
      />
      {/* Warm pools of light at the landmarks after dark */}
      {[
        [85, 4, 15, '#ffb066'],
        [51, 4, 1, '#ffa050'],
        [76, 4, 54, '#ffb070'],
        [-196, 5, -19, '#bfe0ff'],
      ].map(([x, y, z, c], i) => (
        <pointLight
          key={i}
          ref={(el) => (warmLights.current[i] = el)}
          position={[x, y, z]}
          color={c}
          intensity={0}
          distance={26}
          decay={2}
        />
      ))}
    </>
  )
}
