import * as THREE from 'three'
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { fbm3, rng, range } from './noise'

const cache = new Map()

/** Radial resolution of the main islands; rimRadiusAt must sample the same rim. */
const ISLAND_SEGMENTS = 128

const ROCK_WARM = new THREE.Color(0.62, 0.52, 0.42)
const ROCK_DARK = new THREE.Color(0.2, 0.19, 0.22)
const MOSS = new THREE.Color(0.26, 0.36, 0.18)
const GRASS_LIGHT = new THREE.Color(0.47, 0.55, 0.26)

/**
 * Floating-island geometry: a flat grassy top cap plus a craggy rock
 * underside that tapers into a hanging point. Vertex-coloured.
 */
export function createIslandGeometry({ radius, depth, seed = 1, segments = ISLAND_SEGMENTS, rings = 44 }) {
  const key = `${radius}|${depth}|${seed}|${segments}|${rings}`
  if (cache.has(key)) return cache.get(key)

  const pos = []
  const col = []
  const idx = []
  const topRadii = []
  const c = new THREE.Color()

  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    const profile = radius * Math.pow(1 - t, 0.72) * (1 + 0.06 * Math.sin(t * 9 + seed))
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2
      const ca = Math.cos(a), sa = Math.sin(a)
      const n = fbm3(ca * 1.6 + seed * 3.1, t * 3.2, sa * 1.6 - seed)
      // fine vertical striations for a weathered cliff look
      const fine = i === 0 ? 0 : fbm3(ca * 6 + seed, t * 14, sa * 6) - 0.5
      const jitter = n - 0.5
      const strength = i === 0 ? 0.12 : 0.55
      let rr = profile * (1 + jitter * strength + fine * 0.09) * (1 + 0.07 * Math.sin(a * 7 + seed * 2))
      if (i === 0) topRadii.push(rr)
      let y = -t * depth
      if (i > 0) y += jitter * depth * 0.09 * Math.min(1, t * 8)
      pos.push(ca * rr, y, sa * rr)
      // Earth → layered rock → dark base
      if (t < 0.06) c.setRGB(0.36, 0.3, 0.2)
      else {
        const band = 0.5 + 0.5 * Math.sin(y * 0.9 + n * 6)
        c.setRGB(0.5, 0.45, 0.4).lerp(ROCK_WARM, band * 0.5)
        c.lerp(ROCK_DARK, Math.min(1, t * 1.15))
        // mossy streaks just below the lip
        if (t < 0.25) c.lerp(MOSS, 0.6 * THREE.MathUtils.smoothstep(n, 0.46, 0.6) * (1 - t / 0.25))
      }
      c.multiplyScalar(0.8 + n * 0.3 + fine * 0.5)
      col.push(c.r, c.g, c.b)
    }
  }
  const tip = pos.length / 3
  pos.push(0, -depth * 1.08, 0)
  col.push(0.15, 0.14, 0.16)

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const j2 = (j + 1) % segments
      const a = i * segments + j
      const b = i * segments + j2
      const cc = (i + 1) * segments + j
      const d = (i + 1) * segments + j2
      idx.push(a, b, cc, b, d, cc)
    }
  }
  for (let j = 0; j < segments; j++) {
    const j2 = (j + 1) % segments
    idx.push(rings * segments + j, rings * segments + j2, tip)
  }

  const under = new THREE.BufferGeometry()
  under.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  under.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  under.setIndex(idx)
  under.computeVertexNormals()

  // Top cap — concentric rings out to the cliff edge, then a turf lip that rolls over it.
  const tp = [0, 0, 0]
  const tc = []
  const grass = (x, z) => {
    const n = fbm3(x * 0.06 + seed, 0, z * 0.06 - seed)
    const n2 = fbm3(x * 0.3, seed, z * 0.3)
    c.setRGB(0.3, 0.46, 0.2).lerp(GRASS_LIGHT, n).multiplyScalar(0.82 + n2 * 0.3)
    tc.push(c.r, c.g, c.b)
  }
  grass(0, 0)
  const flatRings = 10
  const lip = [[0.16, -0.03], [0.28, -0.12], [0.34, -0.28], [0.3, -0.5], [0.1, -0.72], [-0.3, -0.85]]
  const capRings = flatRings + lip.length
  for (let k = 1; k <= capRings; k++) {
    const f = Math.min(1, k / flatRings)
    const [out, drop] = k > flatRings ? lip[k - flatRings - 1] : [0, 0]
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2
      const r = topRadii[j] * f + out
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      tp.push(x, drop, z)
      grass(x, z)
    }
  }
  const ti = []
  for (let j = 0; j < segments; j++) ti.push(0, 1 + ((j + 1) % segments), 1 + j)
  for (let k = 1; k < capRings; k++) {
    for (let j = 0; j < segments; j++) {
      const j2 = (j + 1) % segments
      const a = 1 + (k - 1) * segments + j
      const b = 1 + (k - 1) * segments + j2
      const cc = 1 + k * segments + j
      const d = 1 + k * segments + j2
      ti.push(a, b, cc, b, d, cc)
    }
  }
  const top = new THREE.BufferGeometry()
  top.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3))
  top.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3))
  top.setIndex(ti)
  top.computeVertexNormals()

  const result = { under, top }
  cache.set(key, result)
  return result
}

/** Flat ribbon following a curve (rivers, paths). */
export function createRibbonGeometry(curve, width, segments = 120, yOffset = 0) {
  const pos = []
  const uv = []
  const idx = []
  const up = new THREE.Vector3(0, 1, 0)
  const side = new THREE.Vector3()
  const length = curve.getLength()
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const p = curve.getPointAt(t)
    const tg = curve.getTangentAt(t)
    side.crossVectors(tg, up).normalize()
    const w = width * (0.85 + 0.15 * Math.sin(t * 17))
    pos.push(p.x - side.x * w * 0.5, p.y + yOffset, p.z - side.z * w * 0.5)
    pos.push(p.x + side.x * w * 0.5, p.y + yOffset, p.z + side.z * w * 0.5)
    uv.push(0, (t * length) / width, 1, (t * length) / width)
    if (i < segments) {
      const a = i * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const nrm = g.attributes.normal
  for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0)
  return g
}

/** Gable roof: base 1×1 at y=0, ridge at y=1 along Z, with softly swept slopes and rounded edges. */
export function createGableGeometry() {
  const b = 0.035
  const shape = new THREE.Shape()
  shape.moveTo(-0.5 + b * 2, b)
  shape.lineTo(0.5 - b * 2, b)
  shape.quadraticCurveTo(0.19, 0.43, 0.035, 0.92)
  shape.quadraticCurveTo(0, 1 - b, -0.035, 0.92)
  shape.quadraticCurveTo(-0.19, 0.43, -0.5 + b * 2, b)
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 1 - b * 2, curveSegments: 6, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2,
  })
  g.translate(0, 0, -0.5 + b)
  return toCreasedNormals(g, 0.7)
}

/** Box with rounded edges (cached by size). */
export function roundedBox(w, h, d, radius = 0.1, segments = 2) {
  const key = `box|${w}|${h}|${d}|${radius}|${segments}`
  if (!cache.has(key)) cache.set(key, new RoundedBoxGeometry(w, h, d, segments, radius))
  return cache.get(key)
}

/** Round-topped window or doorway, centred on the origin. */
export function createArchGeometry(w, h, depth) {
  const r = w / 2
  const shape = new THREE.Shape()
  shape.moveTo(-r, -h / 2)
  shape.lineTo(r, -h / 2)
  shape.lineTo(r, h / 2 - r)
  shape.absarc(0, h / 2 - r, r, 0, Math.PI, false)
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -depth / 2)
}

/** Unit spire roof (radius 1, height 1, base at y=0) with a rounded eave and flared skirt. */
export function createSpireRoofGeometry(segments = 48) {
  const pts = [[0, 0.02], [0.9, 0], [0.97, 0.006], [1, 0.022], [0.985, 0.042]].map(([x, y]) => new THREE.Vector2(x, y))
  for (let i = 1; i <= 20; i++) {
    const t = i / 20
    pts.push(new THREE.Vector2(Math.max(0, 0.985 * (0.72 * (1 - t) + 0.28 * (1 - t) ** 3)), 0.042 + t * 0.958))
  }
  return new THREE.LatheGeometry(pts, segments)
}

/** Lathe from plain [radius, y] pairs, rounded through a spline. */
export function createTurnedGeometry(profile, segments = 48, steps = 24) {
  const curve = new THREE.SplineCurve(profile.map(([x, y]) => new THREE.Vector2(x, y)))
  const pts = curve.getPoints(steps).map((p) => p.set(Math.max(0, p.x), p.y))
  return new THREE.LatheGeometry(pts, segments)
}

/** Tube that narrows from full radius to `endScale` along its length (branches, roots). */
export function createTaperedTube(curve, radius, endScale = 0.35, tubular = 32, radial = 16) {
  const g = new THREE.TubeGeometry(curve, tubular, radius, radial)
  const p = g.attributes.position
  const v = new THREE.Vector3()
  const c = new THREE.Vector3()
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular
    curve.getPointAt(t, c)
    const k = 1 - (1 - endScale) * t
    for (let j = 0; j <= radial; j++) {
      const n = i * (radial + 1) + j
      v.fromBufferAttribute(p, n).sub(c).multiplyScalar(k).add(c)
      p.setXYZ(n, v.x, v.y, v.z)
    }
  }
  return g
}

/** Welds duplicate vertices (seams, facets) so displaced surfaces shade smoothly. */
export function weld(g) {
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  return mergeVertices(g)
}

/** Crystal with polished, softly rounded edges: an octahedron pushed out to a superellipsoid. */
export function createCrystalGeometry(detail = 9, power = 1.22) {
  const g = weld(new THREE.OctahedronGeometry(1, detail))
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const k = (Math.abs(x) ** power + Math.abs(y) ** power + Math.abs(z) ** power) ** (-1 / power)
    p.setXYZ(i, x * k, y * k, z * k)
  }
  g.computeVertexNormals()
  return g
}

/** Water-worn boulder for floating debris. */
export function createBoulderGeometry(seed = 4) {
  const g = weld(new THREE.IcosahedronGeometry(1, 5))
  const p = g.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    v.multiplyScalar(0.8 + fbm3(v.x * 0.9 + seed, v.y * 0.9, v.z * 0.9, 1) * 0.45)
    p.setXYZ(i, v.x, v.y * 0.85, v.z)
  }
  g.computeVertexNormals()
  return g
}

/** Mountain: displaced cone with rock-to-snow vertex colours. */
export function createMountainGeometry(radius, height, seed) {
  const g = weld(new THREE.ConeGeometry(radius, height, 88, 40, true))
  g.translate(0, height / 2, 0)
  const p = g.attributes.position
  const colors = []
  const v = new THREE.Vector3()
  const c = new THREE.Color()
  const rock = new THREE.Color(0.46, 0.44, 0.52)
  const snow = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const h = v.y / height
    const a = Math.atan2(v.z, v.x)
    const n = fbm3(Math.cos(a) * 2 + seed, h * 4, Math.sin(a) * 2 - seed, 5)
    const ridge = 1 - Math.abs(fbm3(Math.cos(a) * 7 + seed, h * 6, Math.sin(a) * 7, 3) - 0.5) * 2
    const s = 1 + (n - 0.5) * 0.9 * (1 - h * 0.4) + ridge * 0.12
    v.x *= s
    v.z *= s
    // fade the displacement out toward the summit, and round the tip off
    v.y += (n - 0.5) * height * 0.12 * (1 - THREE.MathUtils.smoothstep(h, 0.8, 1))
    v.y -= height * 0.05 * THREE.MathUtils.smoothstep(h, 0.88, 1)
    p.setXYZ(i, v.x, v.y, v.z)
    const snowLine = 0.62 + (n - 0.5) * 0.25
    c.setRGB(0.3, 0.31, 0.4).lerp(rock, n)
    snow.setRGB(0.95, 0.96, 1.0).multiplyScalar(0.85 + ridge * 0.15)
    c.lerp(snow, THREE.MathUtils.smoothstep(h, snowLine - 0.1, snowLine + 0.03))
    colors.push(c.r, c.g, c.b)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

/** Exact radius of an island's top rim at a given angle (matches createIslandGeometry). */
export function rimRadiusAt({ radius, seed = 1 }, angle, segments = ISLAND_SEGMENTS) {
  const ring = (j) => {
    const a = (j / segments) * Math.PI * 2
    const ca = Math.cos(a), sa = Math.sin(a)
    const n = fbm3(ca * 1.6 + seed * 3.1, 0, sa * 1.6 - seed)
    const profile = radius * (1 + 0.06 * Math.sin(seed))
    return profile * (1 + (n - 0.5) * 0.12) * (1 + 0.07 * Math.sin(a * 7 + seed * 2))
  }
  let f = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
  f = (f / (Math.PI * 2)) * segments
  const j = Math.floor(f)
  const k = f - j
  // chord interpolation is slightly inside the true arc: conservative
  return ring(j % segments) * (1 - k) + ring((j + 1) % segments) * k
}

/**
 * Puffy canopy shared by all trees: soft rounded lobes blended with a smooth
 * maximum, so clumps read as foliage without hard creases.
 */
export function createFoliageGeometry(seed = 1, detail = 6, amount = 0.26, lobeCount = 18) {
  const g = weld(new THREE.IcosahedronGeometry(1, detail))
  const p = g.attributes.position
  const v = new THREE.Vector3()
  const r = rng(seed * 97)
  const lobes = Array.from({ length: lobeCount }, (_, i) => {
    // evenly spread (Fibonacci sphere), then jittered
    const y = 1 - ((i + 0.5) / lobeCount) * 2
    const a = i * 2.39996 + range(r, -0.35, 0.35)
    const s = Math.sqrt(1 - y * y)
    return { dir: new THREE.Vector3(Math.cos(a) * s, y + range(r, -0.12, 0.12), Math.sin(a) * s).normalize(), size: range(r, 0.75, 1.1) }
  })
  const K = 9 // blend sharpness
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    let sum = 0
    for (const l of lobes) sum += Math.exp(K * (l.size - (1 - l.dir.dot(v)) * 5.5))
    v.multiplyScalar(1 - amount * 0.7 + amount * (Math.log(sum) / K))
    if (v.y < -0.3) {
      const d = -0.3 - v.y
      v.y = -0.3 - d / (1 + d * 1.2) // flatter underside, eased in
    }
    p.setXYZ(i, v.x, v.y, v.z)
  }
  g.computeVertexNormals()
  return addHeightShade(g, -1, 1.2, 0.45)
}

/** Bakes a vertical light gradient (fake ambient occlusion) into vertex colours. */
export function addHeightShade(g, yMin, yMax, dark = 0.5) {
  const p = g.attributes.position
  const col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const t = Math.min(1, Math.max(0, (y - yMin) / (yMax - yMin)))
    const n = fbm3(p.getX(i) * 3, y * 3, p.getZ(i) * 3, 2)
    const k = dark + (1 - dark) * Math.pow(t, 0.8) * (0.8 + n * 0.4)
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}
