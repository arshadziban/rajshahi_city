import { useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { uniforms } from '../lib/materials'
import { rng } from '../lib/noise'

/** Tiny motes of aether drifting upward through the whole city. */
export default function Particles({ count = 1600 }) {
  const dpr = useThree((s) => s.viewport.dpr)
  const { geometry, material } = useMemo(() => {
    const r = rng(12)
    const pos = new Float32Array(count * 3)
    const data = new Float32Array(count * 2)
    const col = new Float32Array(count * 3)
    const palette = [new THREE.Color('#ffd27a'), new THREE.Color('#9fd8ff'), new THREE.Color('#c9a6ff')]
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2
      const d = Math.sqrt(r()) * 170
      pos.set([Math.cos(a) * d, -40 + r() * 130, Math.sin(a) * d], i * 3)
      data.set([r() * 100, 0.4 + r() * 1.4], i * 2)
      const c = palette[Math.floor(r() * palette.length)]
      col.set([c.r, c.g, c.b], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aData', new THREE.BufferAttribute(data, 2))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 20, 0), 260)
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...uniforms, uDpr: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec2 aData; attribute vec3 aColor;
        uniform float uTime; uniform float uDpr;
        varying vec3 vColor; varying float vFade;
        void main(){
          vec3 p = position;
          float seed = aData.x;
          p.y = mod(p.y + 40.0 + uTime * aData.y * 1.2, 130.0) - 40.0;
          p.x += sin(uTime * 0.25 + seed) * 3.0;
          p.z += cos(uTime * 0.2 + seed * 1.3) * 3.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float edge = smoothstep(-40.0, -25.0, p.y) * (1.0 - smoothstep(75.0, 90.0, p.y));
          float near = smoothstep(8.0, 40.0, -mv.z);
          vFade = edge * near * (0.6 + 0.4 * sin(uTime * 1.5 + seed * 5.0));
          vColor = aColor;
          gl_PointSize = clamp(aData.y * 90.0 * uDpr / -mv.z, 1.0, 5.0 * uDpr);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight; varying vec3 vColor; varying float vFade;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d);
          float k = mix(0.45, 1.0, uNight);
          gl_FragColor = vec4(vColor * mix(1.2, 2.6, uNight), a * vFade * k);
        }`,
    })
    return { geometry: g, material: m }
  }, [count])
  material.uniforms.uDpr.value = dpr
  return <points geometry={geometry} material={material} />
}
