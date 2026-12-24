import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { glslNoise, uniforms } from './materials'

/**
 * Small modelling kit for vehicles, people and street furniture. Models are written in
 * metres (y up, front = +z). Every vertex carries
 *   color, aSurf = (tint, gloss, glow), aLimb = (swing, hip height, knee height)
 * tint 0 = own colour, 1 = instance colour, 2 = second instance colour (people only).
 */
const fill = (n, v) => {
  const a = new Float32Array(n * v.length)
  for (let i = 0; i < n; i++) a.set(v, i * v.length)
  return new THREE.BufferAttribute(a, v.length)
}

export function kit(hi = true) {
  const parts = []
  const add = (geo, color, pos = [0, 0, 0], { rot, tint = 0, gloss = 0, glow = 0, limb = [0, 0, 0], scale } = {}) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))),
      new THREE.Vector3(...(scale ?? [1, 1, 1])),
    )
    g.applyMatrix4(m)
    const c = new THREE.Color(color)
    const n = g.attributes.position.count
    g.setAttribute('color', fill(n, [c.r, c.g, c.b]))
    g.setAttribute('aSurf', fill(n, [tint, gloss, glow]))
    if (typeof limb === 'function') {
      const l = new Float32Array(n * 3), p = g.attributes.position
      for (let i = 0; i < n; i++) l.set(limb(p.getX(i), p.getY(i), p.getZ(i)), i * 3)
      g.setAttribute('aLimb', new THREE.BufferAttribute(l, 3))
    } else g.setAttribute('aLimb', fill(n, limb ?? [0, 0, 0]))
    parts.push(g)
  }
  const k = {
    hi,
    add,
    /** Smooth skin through a stack of ovals: [y, half width, half depth, x, z]. */
    loft: (rings, color, o = {}) => {
      const seg = o.seg ?? (hi ? 16 : 7), pos = [], idx = []
      rings.forEach(([y, rx, rz, x = 0, z = 0], j) => {
        for (let i = 0; i < seg; i++) {
          const a = (i / seg) * Math.PI * 2, f = 1 + (o.pleat ? Math.cos(a * o.pleat[0]) * o.pleat[1] * (1 - j / (rings.length - 1)) : 0)
          pos.push(x + Math.sin(a) * rx * f, y, z + Math.cos(a) * rz * f)
          if (j) { const p = (j - 1) * seg, q = j * seg, n = (i + 1) % seg; idx.push(p + i, p + n, q + i, p + n, q + n, q + i) }
        }
      })
      for (const [j, s] of [[0, -1], [rings.length - 1, 1]]) { // close the ends
        const [y, , , x = 0, z = 0] = rings[j], c = pos.length / 3, b = j * seg
        pos.push(x, y, z)
        for (let i = 0; i < seg; i++) idx.push(...(s < 0 ? [c, b + ((i + 1) % seg), b + i] : [c, b + i, b + ((i + 1) % seg)]))
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setIndex(idx)
      g.computeVertexNormals()
      add(g, color, o.pos, o)
    },
    box: (s, color, pos, o = {}) =>
      add(o.r === 0 ? new THREE.BoxGeometry(...s) : new RoundedBoxGeometry(...s, 1, Math.min(o.r ?? 0.03, ...s.map((v) => v * 0.45))), color, pos, o),
    cyl: (r0, r1, h, color, pos, o = {}) => add(new THREE.CylinderGeometry(r0, r1, h, o.seg ?? 10), color, pos, o),
    ball: (r, color, pos, o = {}) => add(new THREE.SphereGeometry(r, o.seg ?? 10, (o.seg ?? 10) - 2), color, pos, o),
    /** Rod between two points. */
    rod: (a, b, r, color, o = {}) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
      const d = B.clone().sub(A)
      const g = new THREE.CylinderGeometry(o.r1 ?? r, r, d.length(), o.seg ?? 6)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
      add(g, color, A.add(B).multiplyScalar(0.5).toArray(), { ...o, rot: undefined })
    },
    /** Side profile (z, y) extruded across the width, for car bodies and hoods. */
    profile: (pts, width, color, pos = [0, 0, 0], o = {}) => {
      const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)))
      const bev = o.bevel ?? 0.05
      const g = new THREE.ExtrudeGeometry(s, { depth: width - bev * 2, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 })
      g.translate(0, 0, -width / 2 + bev).rotateY(-Math.PI / 2)
      if (o.shape) { // pull the sides in towards the roof, nose and tail
        const p = g.attributes.position
        for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * o.shape(p.getY(i), p.getZ(i)))
        g.deleteAttribute('uv')
        return add(toCreasedNormals(g, 0.55), color, pos, o)
      }
      add(g, color, pos, o)
    },
    tyre: (r, w, pos) => {
      const limb = [-r, pos[1], pos[2]] // turns with the distance driven
      add(new THREE.CylinderGeometry(r, r, w * 0.82, 20).rotateZ(Math.PI / 2), '#17181a', pos, { limb })
      add(new THREE.CylinderGeometry(r * 0.93, r * 0.93, w, 20).rotateZ(Math.PI / 2), '#202124', pos, { limb })
      add(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.012, 16).rotateZ(Math.PI / 2), '#8f9499', pos, { gloss: 0.6, limb })
      add(new THREE.CylinderGeometry(r * 0.16, r * 0.16, w + 0.04, 8).rotateZ(Math.PI / 2), '#c9cdd1', pos, { gloss: 0.7, limb })
      for (let i = 0; i < 5; i++) { // openings between the spokes
        const a = (i / 5) * Math.PI * 2
        add(new THREE.BoxGeometry(w + 0.022, r * 0.2, r * 0.24), '#1b1c1e', [pos[0], pos[1] + Math.cos(a) * r * 0.4, pos[2] + Math.sin(a) * r * 0.4], { rot: [a, 0, 0], limb })
      }
    },
    /** Thin spoked wheel for rickshaws and cycles. */
    spoked: (r, pos) => {
      const limb = [-r, pos[1], pos[2]]
      add(new THREE.TorusGeometry(r - 0.02, 0.022, 6, 28).rotateY(Math.PI / 2), '#1b1b1d', pos, { limb })
      add(new THREE.TorusGeometry(r - 0.05, 0.01, 4, 22).rotateY(Math.PI / 2), '#c9ccd0', pos, { gloss: 0.8, limb })
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 8).rotateZ(Math.PI / 2), '#8d9196', pos, { gloss: 0.7, limb })
      for (let i = 0; i < 9; i++) add(new THREE.CylinderGeometry(0.005, 0.005, r * 1.9, 3), '#b9bcc0', pos, { rot: [(i * Math.PI) / 9, 0, 0], gloss: 0.6, limb })
    },
    done: (scale = 0.1) => {
      const g = mergeGeometries(parts)
      g.scale(scale, scale, scale)
      const l = g.attributes.aLimb
      for (let i = 0; i < l.count; i++) l.setXYZ(i, l.getX(i), l.getY(i) * scale, l.getZ(i) * scale)
      return g
    },
  }
  return k
}

/** Folds, checks, stripes and prints on clothes. vSurf.z picks the weave: 1 shirt, 2 lungi checks, 3 printed cotton. */
const CLOTH = /* glsl */ `
  if (vSurf.x > 0.5 && vSurf.x < 2.5) {
    vec3 p = vCloth.xyz; float rnd = vCloth.w;
    float around = atan(p.x, p.z), px = max(fwidth(p.x) + fwidth(p.z), fwidth(p.y));
    float close = 1.0 - smoothstep(0.01, 0.05, px);
    float fold = vnoise(vec2(around * 3.2 + rnd * 40.0, p.y * 2.6 + around)) * 0.6 + vnoise(vec2(around * 7.0, p.y * 9.0 + rnd * 20.0)) * 0.4;
    diffuseColor.rgb *= 0.74 + 0.5 * fold;
    vec2 w = vec2(around * 0.17, p.y);
    vec3 other = mix(vec3(0.85), diffuseColor.rgb * 0.35, step(0.18, dot(diffuseColor.rgb, vec3(0.333))));
    if (vSurf.z > 2.5) { vec2 c = w / 0.055, f = fract(c) - 0.5; float dots = 1.0 - smoothstep(0.2, 0.28, length(f + 0.18 * (hash21(floor(c)) - 0.5))); diffuseColor.rgb = mix(diffuseColor.rgb, mix(other, vec3(0.85, 0.62, 0.2), 0.4), dots * close * 0.6 * step(0.35, rnd)); }
    else if (vSurf.z > 1.5) { vec2 f = abs(fract(w / 0.075) - 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, other, (step(0.36, f.x) + step(0.36, f.y)) * 0.32 * close); }
    else if (vSurf.z > 0.5 && rnd < 0.5) { vec2 f = abs(fract(w / 0.045) - 0.5); diffuseColor.rgb = mix(diffuseColor.rgb, other, (step(0.4, f.x) + step(0.4, f.y) * step(rnd, 0.3)) * 0.35 * close); }
  }`

/** Material that understands aSurf. `people` adds the walk cycle and a second colour. */
export function kitMaterial({ people = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, side: people ? THREE.DoubleSide : THREE.FrontSide })
  const tinted = THREE.ShaderChunk.color_vertex.replace(
    'vColor.rgb *= instanceColor.rgb;',
    people
      ? 'vColor.rgb *= aSurf.x > 2.5 ? mix(vec3(0.105, 0.042, 0.019), vec3(0.47, 0.235, 0.12), aWalk.z) : aSurf.x > 1.5 ? aBottom : mix(vec3(1.0), instanceColor.rgb, min(aSurf.x, 1.0));'
      // tints above 3 are the clothes of drivers and passengers: another colour in every vehicle
      : 'float who = fract(sin(dot(instanceColor.rgb, vec3(127.1, 311.7, 74.7)) * 43.7) * 4375.5);\nvColor.rgb *= aSurf.x > 3.0 ? cloth(fract(who + aSurf.x * 0.377)) : mix(vec3(1.0), instanceColor.rgb, aSurf.x);',
  )
  const limbs = people
    ? /* glsl */ `
      float swing = 0.0, knee = 0.0;
      if (abs(aLimb.x) > 0.001) {
        swing = sin(aWalk.x) * aWalk.y * aLimb.x;
        if (aLimb.z > 0.0) knee = max(0.0, sin(aWalk.x * 1.0 + (aLimb.x > 0.0 ? 1.9 : 5.04))) * aWalk.y * 1.1;
      }`
    : ''
  // vehicles: aLimb.x > 0 marks passenger 1 or 2 (not every seat is taken), < 0 a wheel of that radius that turns
  const riders = /* glsl */ `
    if (aLimb.x > 0.5 && fract(who * (7.3 + aLimb.x * 5.1)) < 0.3) transformed = vec3(0.0);
    if (aLimb.x < 0.0) { vec2 c = aLimb.yz; float w = aSpin / (-aLimb.x * 0.112); float cs = cos(w), sn = sin(w); vec2 d = transformed.yz - c; transformed.yz = c + vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y); }`
  const patch = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader.replace(
      '#include <common>',
      `#include <common>
      attribute vec3 aSurf; attribute vec3 aLimb; varying vec3 vSurf;
      ${people ? 'attribute vec4 aWalk; attribute vec3 aBottom; varying vec4 vCloth;\nvec2 turn(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }' : `attribute float aSpin;
        vec3 cloth(float h){ vec3 c = 0.42 + 0.3 * cos(6.283 * (h + vec3(0.02, 0.30, 0.55))); float l = fract(h * 7.0); c = mix(c, vec3(dot(c, vec3(0.333))), 0.35 + 0.3 * l); c = c * c * (0.55 + l); if (c.r > c.g && c.g > c.b) c = mix(c.bgr, vec3(0.62), l * 0.7); return c; }`}`,
    )
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSurf = aSurf;
      ${people ? `{ ${limbs}
        if (knee > 0.0 && position.y < aLimb.z) transformed.yz = turn(transformed.yz - vec2(aLimb.z, 0.0), -knee) + vec2(aLimb.z, 0.0);
        if (swing != 0.0) transformed.yz = turn(transformed.yz - vec2(aLimb.y, 0.0), swing) + vec2(aLimb.y, 0.0);
        transformed.y += abs(cos(aWalk.x)) * aWalk.y * 0.003;
        vCloth = vec4(position * 10.0, aWalk.w);
      }` : `
#ifdef USE_INSTANCING_COLOR
${riders}
#endif`}`)
  }
  m.onBeforeCompile = (s) => {
    patch(s)
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', tinted)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurf; uniform float uNight;' + (people ? `varying vec4 vCloth;\n${glslNoise}` : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>${people ? CLOTH : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.14, vSurf.y);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vSurf.y * 0.45;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * ${people ? '0.0' : 'vSurf.z'} * mix(0.12, 3.2, uNight);`)
  }
  m.customProgramCacheKey = () => `kit${people}`
  return m
}

export const vehicleMat = kitMaterial()
export const peopleMat = kitMaterial({ people: true })
