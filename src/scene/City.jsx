import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { BUILDINGS, ISLAND, PARKS, PONDS, RAILS, RIVER, ROADS, WATER_Y } from '../data/world'
import { areaGeometry, bankGeometry, buildingsGeometry, ribbonsGeometry, FLOOR } from '../lib/mapgeo'
import { glslNoise, uniforms } from '../lib/materials'

const flat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...o })

/** Adds world-space noise so large surfaces never look like flat colour. */
function textured(material, body) {
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = (modelMatrix * vec4(position, 1.0)).xz;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vXZ;\n${glslNoise}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`)
  }
  return material
}

// Dusty town soil and grass inside the city, a patchwork of paddy and mustard fields beyond it.
const groundMat = textured(flat('#ffffff'), /* glsl */ `
  float gn = fbm(vXZ * 0.22), gf = vnoise(vXZ * 2.6);
  vec3 town = mix(vec3(0.27, 0.36, 0.13), vec3(0.47, 0.40, 0.27), smoothstep(0.32, 0.68, gn));
  vec2 fp = vXZ * mat2(0.96, 0.28, -0.28, 0.96) / vec2(11.0, 7.0);
  float fh = hash21(floor(fp));
  vec3 field = fh < 0.45 ? vec3(0.25, 0.40, 0.11) : fh < 0.7 ? vec3(0.36, 0.45, 0.14) : fh < 0.85 ? vec3(0.58, 0.50, 0.14) : vec3(0.42, 0.34, 0.21);
  vec2 fe = min(fract(fp), 1.0 - fract(fp));
  field *= mix(0.72, 1.0, smoothstep(0.0, 0.05, min(fe.x, fe.y)));
  float edge = max(max(-268.0 - vXZ.x, vXZ.x - 593.0), max(-127.0 - vXZ.y, vXZ.y - 114.0));
  diffuseColor.rgb = mix(town, field, smoothstep(-3.0, 9.0, edge + gn * 8.0)) * (0.88 + gf * 0.2);`)

const sandMat = textured(flat('#ffffff'), /* glsl */ `
  float sn = fbm(vXZ * 0.05);
  vec3 sand = mix(vec3(0.70, 0.61, 0.44), vec3(0.60, 0.51, 0.35), vnoise(vXZ * 0.6));
  diffuseColor.rgb = mix(sand, vec3(0.34, 0.42, 0.16), smoothstep(0.48, 0.62, sn)) * (0.94 + vnoise(vXZ * 3.0) * 0.1);`)

const bankMat = flat('#a79a80', { side: THREE.DoubleSide })
const parkMat = flat('#4d7a2c', { polygonOffset: true, polygonOffsetFactor: -1 })
const pondMat = new THREE.MeshStandardMaterial({ color: '#2f6a5c', roughness: 0.12, metalness: 0.25 })
const railBed = flat('#7d7468')
const railSteel = new THREE.MeshStandardMaterial({ color: '#8c8f94', roughness: 0.4, metalness: 0.8 })

const roadStyles = [
  { cls: 0, width: 0.36, y: 0.03, mat: flat('#8d877b') },
  { cls: 1, width: 0.62, y: 0.05, mat: flat('#6d6c6b') },
  { cls: 2, width: 0.95, y: 0.07, mat: flat('#5a5b5e') },
  { cls: 3, width: 1.35, y: 0.09, mat: flat('#4b4d52') },
]
const lineMat = flat('#e9e4d2')
const medianMat = flat('#4f7d33')

/** Walls get procedural windows, floor bands and, at night, lit rooms. */
const buildingMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide })
buildingMat.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, uniforms)
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 aWall; varying vec3 vWall;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall;')
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vWall; uniform float uNight; float winMask = 0.0; float winLit = 0.0;\n${glslNoise}`)
    .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
      if (vWall.z >= 0.0) {
        vec2 q = vec2(vWall.x / 0.34, vWall.y / ${FLOOR.toFixed(2)});
        vec2 fw = max(fwidth(q), vec2(1e-4));
        vec2 f = fract(q);
        float seed = floor(vWall.z);
        float ground = 1.0 - step(1.0, q.y);
        vec2 lo = mix(vec2(0.27, 0.32), vec2(0.12, 0.06), ground * step(50.0, seed));
        vec2 hi = mix(vec2(0.73, 0.76), vec2(0.88, 0.74), ground * step(50.0, seed));
        vec2 m = smoothstep(lo - fw, lo + fw, f) * (1.0 - smoothstep(hi - fw, hi + fw, f));
        float detail = 1.0 - smoothstep(0.3, 0.8, max(fw.x, fw.y));
        winMask = mix(0.2, m.x * m.y, detail);
        winLit = mix(0.42, step(0.58, hash21(floor(q) + seed * 1.7)), detail);
        float band = (1.0 - smoothstep(0.06, 0.06 + fw.y, f.y)) * detail * step(1.0, q.y);
        diffuseColor.rgb *= 1.0 + band * 0.16;
        diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.0, 0.35, vWall.y)); // grime + contact shade
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.14, 0.17), winMask * 0.82);
      }`)
    .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
      vec3 roomCol = mix(vec3(1.0, 0.62, 0.26), vec3(0.85, 0.92, 1.0), step(0.7, fract(vWall.z * 7.3)));
      totalEmissiveRadiance += roomCol * winMask * winLit * uNight * 1.9;`)
}

const tankGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.17, 12).translate(0, 0.12, 0)
const tankMat = flat('#23262b', { roughness: 0.6 })

/** Mapped buildings, split west to east so districts out of view are skipped. */
const DISTRICTS = [[-Infinity, 220], [220, 400], [400, Infinity]].map(([a, b]) => BUILDINGS.filter((q) => q[1] / 20 >= a && q[1] / 20 < b))

/** One district in a single draw call, plus its rooftop water tanks. */
function Buildings({ list }) {
  const { geometry, tanks } = useMemo(() => buildingsGeometry(list), [list])
  const ref = useRef()
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    tanks.forEach((t, i) => ref.current.setMatrixAt(i, m.makeTranslation(...t)))
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [tanks])
  return (
    <>
      <mesh geometry={geometry} material={buildingMat} castShadow receiveShadow />
      <instancedMesh ref={ref} args={[tankGeo, tankMat, tanks.length]} castShadow />
    </>
  )
}

/** The Padma: wide, silty and slow, catching the low sun. */
function River() {
  const geometry = useMemo(() => areaGeometry([{ ring: RIVER }], WATER_Y), [])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        fog: true,
        uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms },
        vertexShader: /* glsl */ `
          #include <fog_pars_vertex>
          varying vec3 vP;
          void main(){
            vP = position;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uNight; varying vec3 vP;
          #include <fog_pars_fragment>
          ${glslNoise}
          float wave(vec2 p){ return vnoise(p + vec2(-uTime * 0.35, uTime * 0.1)) + 0.5 * vnoise(p * 2.3 + vec2(uTime * 0.4, uTime * 0.25)); }
          void main(){
            vec3 V = normalize(cameraPosition - vP);
            float dist = length(cameraPosition - vP);
            float calm = 1.0 / (1.0 + dist * 0.012);
            vec2 p = vP.xz * vec2(0.9, 1.5);
            float h = wave(p);
            vec3 N = normalize(vec3((h - wave(p + vec2(0.2, 0.0))) * calm, 0.55, (h - wave(p + vec2(0.0, 0.2))) * calm));
            float silt = fbm(vP.xz * vec2(0.012, 0.045) + vec2(-uTime * 0.01, 0.0));
            vec3 body = mix(vec3(0.20, 0.33, 0.35), vec3(0.46, 0.43, 0.32), smoothstep(0.3, 0.7, silt));
            body = mix(body, vec3(0.02, 0.035, 0.08), uNight);
            vec3 sky = mix(vec3(0.62, 0.72, 0.86), vec3(0.07, 0.09, 0.2), uNight);
            float fres = 0.06 + 0.8 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
            vec3 L = normalize(mix(vec3(-0.75, 0.42, 0.4), vec3(-0.55, 0.55, -0.62), uNight));
            float spec = pow(max(dot(N, normalize(L + V)), 0.0), 90.0);
            vec3 col = mix(body, sky, clamp(fres, 0.0, 1.0));
            col += spec * mix(vec3(1.5, 1.15, 0.75), vec3(0.35, 0.42, 0.6), uNight);
            gl_FragColor = vec4(col, 1.0);
            #include <fog_fragment>
          }`,
      }),
    [],
  )
  return <mesh geometry={geometry} material={material} />
}

function Land() {
  const g = useMemo(() => {
    const S = 2200
    const outer = [[-S, -S], [S, -S], [S, S], [-S, S]].map(([x, z]) => new THREE.Vector2(x, z))
    return {
      ground: areaGeometry([{ ring: outer, holes: [RIVER] }]),
      bank: bankGeometry(RIVER, -1.7, 0, -1.4),
      island: areaGeometry([{ ring: ISLAND }], -0.45),
      shore: bankGeometry(ISLAND, 5, -0.45, -1.2),
      parks: areaGeometry(PARKS.map((ring) => ({ ring })), 0.02),
      ponds: areaGeometry(PONDS.map((ring) => ({ ring })), 0.035),
    }
  }, [])
  return (
    <>
      <mesh geometry={g.ground} material={groundMat} receiveShadow />
      <mesh geometry={g.bank} material={bankMat} receiveShadow />
      <mesh geometry={g.island} material={sandMat} receiveShadow />
      <mesh geometry={g.shore} material={sandMat} receiveShadow />
      <mesh geometry={g.parks} material={parkMat} receiveShadow />
      <mesh geometry={g.ponds} material={pondMat} receiveShadow />
    </>
  )
}

function Streets() {
  const g = useMemo(() => {
    const trunk = ROADS.filter((r) => r.cls === 3).map((r) => r.pts)
    return {
      roads: roadStyles.map((s) => ({ ...s, geo: ribbonsGeometry(ROADS.filter((r) => r.cls === s.cls).map((r) => r.pts), s.width, s.y) })),
      median: ribbonsGeometry(trunk, 0.1, 0.115),
      edges: [0.58, -0.58].map((o) => ribbonsGeometry(trunk, 0.035, 0.115, o)),
      bed: ribbonsGeometry(RAILS, 0.5, 0.06),
      steel: [0.09, -0.09].map((o) => ribbonsGeometry(RAILS, 0.035, 0.12, o)),
    }
  }, [])
  return (
    <>
      {g.roads.map((r) => (
        <mesh key={r.cls} geometry={r.geo} material={r.mat} receiveShadow />
      ))}
      <mesh geometry={g.median} material={medianMat} receiveShadow />
      {g.edges.map((e, i) => <mesh key={i} geometry={e} material={lineMat} />)}
      <mesh geometry={g.bed} material={railBed} receiveShadow />
      {g.steel.map((e, i) => <mesh key={i} geometry={e} material={railSteel} />)}
    </>
  )
}

export default function City() {
  return (
    <>
      <Land />
      <River />
      <Streets />
      {DISTRICTS.map((list, i) => <Buildings key={i} list={list} />)}
    </>
  )
}
