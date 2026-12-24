import * as THREE from 'three'
import { createStoneTexture } from './textures'

/** Uniforms shared by every custom shader (time + day/night blend). */
export const uniforms = {
  uTime: { value: 0 },
  uNight: { value: 0 },
}

const stoneMap = createStoneTexture()
const stoneMapLarge = stoneMap.clone()
stoneMapLarge.repeat.set(3, 3)
stoneMap.repeat.set(1.5, 1.5)

const std = (o) => new THREE.MeshStandardMaterial(o)

/** Shared materials: one instance each keeps shader programs & draw state minimal. */
export const mats = {
  stone: std({ color: '#f1e9db', roughness: 0.9, map: stoneMap, bumpMap: stoneMap, bumpScale: 0.6 }),
  stoneWall: std({ color: '#e2d8c6', roughness: 0.92, map: stoneMapLarge, bumpMap: stoneMapLarge, bumpScale: 0.6 }),
  stoneDark: std({ color: '#9d9384', roughness: 0.95, map: stoneMapLarge }),
  marble: std({ color: '#f4f0ea', roughness: 0.45 }),
  roofSlate: std({ color: '#2f3f6e', roughness: 0.55, metalness: 0.15 }),
  roofTeal: std({ color: '#2d6670', roughness: 0.55, metalness: 0.15 }),
  gold: std({ color: '#e0b25a', roughness: 0.28, metalness: 1 }),
  wood: std({ color: '#7a5434', roughness: 0.85 }),
  woodDark: std({ color: '#4a3020', roughness: 0.9 }),
  rope: std({ color: '#b39c76', roughness: 1 }),
  plaster: std({ color: '#ffffff', roughness: 0.9 }), // tinted per instance
  roof: std({ color: '#ffffff', roughness: 0.7 }), // tinted per instance
  foliage: std({ color: '#ffffff', roughness: 0.85, vertexColors: true }), // tinted per instance
  bark: std({ color: '#5b4330', roughness: 1 }),
  fabric: std({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide }),
  // Glowing materials (brightness animated with day/night)
  window: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
  lantern: new THREE.MeshBasicMaterial({ color: '#ffb35c', toneMapped: false }),
  glowLeaf: std({ color: '#4a8f68', emissive: '#29e3c4', emissiveIntensity: 0.2, roughness: 0.75, vertexColors: true }),
  glowLeafViolet: std({ color: '#7d63b0', emissive: '#a06bff', emissiveIntensity: 0.2, roughness: 0.75, vertexColors: true }),
  crystal: std({
    color: '#c7b4ff',
    emissive: '#7c4dff',
    emissiveIntensity: 0.8,
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.93,
  }),
  crystalCyan: std({
    color: '#a8f0ff',
    emissive: '#2ec5ff',
    emissiveIntensity: 0.8,
    roughness: 0.12,
    metalness: 0.35,
  }),
  rune: new THREE.MeshBasicMaterial({ color: '#8fe9ff', toneMapped: false, transparent: true, opacity: 0.9 }),
}

// Leaf glow follows the canopy's form (brighter on top, dim in the folds) instead of a flat fill.
for (const m of [mats.glowLeaf, mats.glowLeafViolet]) {
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float leafUp = inverseTransformDirection(normal, viewMatrix).y * 0.5 + 0.5;
      totalEmissiveRadiance *= vColor.r * vColor.r * mix(0.12, 1.25, leafUp * leafUp);`,
    )
  }
}

const lerp = THREE.MathUtils.lerp

/** Called once per frame from <Atmosphere/>. n = night factor (0..1), t = time. */
export function updateMaterials(n, t) {
  const w = lerp(0.55, 4.2, n)
  mats.window.color.setScalar(w)
  const l = lerp(1.1, 6.0, n) * (1 + Math.sin(t * 7.3) * 0.03)
  mats.lantern.color.setRGB(1.0 * l, 0.6 * l, 0.26 * l)
  const pulse = Math.sin(t * 1.4) * 0.15
  mats.glowLeaf.emissiveIntensity = lerp(0.15, 1.5, n) + pulse * (0.3 + n * 0.5)
  mats.glowLeafViolet.emissiveIntensity = lerp(0.12, 1.5, n) - pulse * (0.3 + n * 0.5)
  mats.crystal.emissiveIntensity = lerp(0.7, 3.0, n) + Math.sin(t * 2.1) * 0.25
  mats.crystalCyan.emissiveIntensity = lerp(0.7, 2.6, n) + Math.sin(t * 1.7 + 1) * 0.25
  const r = lerp(1.2, 4.0, n)
  mats.rune.color.setRGB(0.56 * r, 0.91 * r, 1.0 * r)
}

/** GLSL value-noise helpers shared by water / sky shaders. */
export const glslNoise = /* glsl */ `
  float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p);
    float a = hash21(i), b = hash21(i+vec2(1.,0.)), c = hash21(i+vec2(0.,1.)), d = hash21(i+vec2(1.,1.));
    vec2 u = f*f*(3.-2.*f);
    return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
  }
  float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p*=2.03; a*=.5; } return s; }
`
