import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng, pick } from './noise'

/** Map data is stored as integers at 1/20 unit. 1 unit = 10 metres, north = -z. */
export const unpack = (flat, start = 0) => {
  const out = []
  for (let i = start; i < flat.length; i += 2) out.push(new THREE.Vector2(flat[i] / 20, flat[i + 1] / 20))
  return out
}

const attr = (a, n) => new THREE.Float32BufferAttribute(a, n)

/** Flat, upward-facing surface from an outline (x, z), with optional holes. */
export function areaGeometry(outlines, y = 0) {
  const pos = [], idx = []
  for (const { ring, holes = [] } of outlines) {
    const base = pos.length / 3
    ;[ring, ...holes].flat().forEach((p) => pos.push(p.x, y, p.y))
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring, holes)) idx.push(base + a, base + c, base + b)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', attr(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  // Winding depends on the source outline; force every surface to face up.
  const n = g.attributes.normal
  if (n.count && n.getY(0) < 0) idx.reverse() && g.setIndex(idx)
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0)
  return g
}

/** Sloped embankment around a counter-clockwise outline. `out` > 0 slopes away from it. */
export function bankGeometry(ring, out, y0, y1) {
  const pos = [], idx = []
  const N = ring.length
  ring.forEach((p, i) => {
    const a = ring[(i + N - 1) % N], b = ring[(i + 1) % N]
    const dx = b.x - a.x, dz = b.y - a.y
    const l = Math.hypot(dx, dz) || 1
    pos.push(p.x, y0, p.y, p.x + (dz / l) * out, y1, p.y - (dx / l) * out)
    const k = i * 2, m = ((i + 1) % N) * 2
    idx.push(k, k + 1, m, m, k + 1, m + 1)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', attr(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Many polylines merged into one flat ribbon mesh, with mitred joints. */
export function ribbonsGeometry(lines, width, y, offset = 0) {
  const pos = [], idx = []
  for (const line of lines) {
    const base = pos.length / 3
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]
      const dx = b.x - a.x, dz = b.y - a.y
      const l = Math.hypot(dx, dz) || 1
      const nx = -dz / l, nz = dx / l
      const h = width / 2
      pos.push(p.x + nx * (offset + h), y, p.y + nz * (offset + h), p.x + nx * (offset - h), y, p.y + nz * (offset - h))
      if (i) {
        const k = base + i * 2
        idx.push(k - 2, k, k - 1, k - 1, k, k + 1)
      }
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', attr(pos, 3))
  g.setAttribute('normal', attr(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setIndex(idx)
  return g
}

export const FLOOR = 0.34 // storey height, slightly exaggerated so the skyline reads from the air
const PARAPET = 0.09
const WALLS = ['#d9ccaf', '#e2d8c0', '#c4bcac', '#aeaaa0', '#d9b79c', '#cba48f', '#b9c9b4', '#a9c0cc', '#d8c07e', '#a4634e', '#98938a', '#e6e0d2', '#cdbfa2', '#b7b0a2', '#c99a72', '#8fb0a6']
const ROOFS = ['#a9a49a', '#b8b2a6', '#98948c', '#c2bbad', '#8f8a80']
const TIN = ['#8d9aa3', '#a0613f', '#7f8b8f', '#b4b9ba', '#8a5a44']

/**
 * Every mapped building footprint extruded into a single mesh.
 * aWall = (metres along the wall, height, seed); seed < 0 marks a roof.
 */
export function buildingsGeometry(list) {
  let verts = 0
  for (const b of list) verts += ((b.length - 1) / 2) * 5
  const pos = new Float32Array(verts * 3), nor = new Int8Array(verts * 3), col = new Uint8Array(verts * 3), wall = new Float32Array(verts * 3)
  const idx = []
  const tanks = []
  const r = rng(2024)
  const c = new THREE.Color()
  let v = 0
  const put = (x, y, z, nx, ny, nz, u, h, s) => {
    pos.set([x, y, z], v * 3)
    nor.set([nx * 127, ny * 127, nz * 127], v * 3)
    col.set([c.r * 255, c.g * 255, c.b * 255], v * 3)
    wall.set([u, h, s], v * 3)
    return v++
  }
  for (const b of list) {
    const floors = Math.max(1, b[0])
    const ring = []
    let x = 0, z = 0
    for (let i = 1; i < b.length; i += 2) {
      x += b[i]; z += b[i + 1]
      ring.push(new THREE.Vector2(x / 20, z / 20))
    }
    const H = floors * FLOOR * (0.94 + r() * 0.12)
    const seed = r() * 100
    const tin = floors === 1 && r() < 0.45
    const top = tin ? H : H + PARAPET
    c.set(pick(r, WALLS)).multiplyScalar(0.8 + r() * 0.2)
    let u = 0
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]
      const dx = q.x - p.x, dz = q.y - p.y
      const l = Math.hypot(dx, dz) || 1
      const nx = dz / l, nz = -dx / l
      const a = put(p.x, 0, p.y, nx, 0, nz, u, 0, seed)
      const e = put(q.x, 0, q.y, nx, 0, nz, u + l, 0, seed)
      const f = put(q.x, top, q.y, nx, 0, nz, u + l, top, seed)
      const g = put(p.x, top, p.y, nx, 0, nz, u, top, seed)
      idx.push(a, f, e, a, g, f)
      u += l
    })
    c.set(pick(r, tin ? TIN : ROOFS)).multiplyScalar(0.88 + r() * 0.2)
    const base = v
    ring.forEach((p) => put(p.x, H, p.y, 0, 1, 0, 0, 0, -1))
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring, [])) idx.push(base + i, base + k, base + j)
    if (floors > 1 && r() < 0.3) {
      // rooftop water tank, tucked toward one corner
      const cx = ring.reduce((s, p) => s + p.x, 0) / ring.length, cz = ring.reduce((s, p) => s + p.y, 0) / ring.length
      tanks.push([cx + (ring[0].x - cx) * 0.35, H, cz + (ring[0].y - cz) * 0.35])
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true))
  g.setAttribute('aWall', new THREE.BufferAttribute(wall, 3))
  g.setIndex(idx)
  return { geometry: g, tanks }
}

/** Bakes a flat colour into a part so several parts can merge into one instanced mesh. */
export function painted(geo, color, [x, y, z] = [0, 0, 0]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
  const c = new THREE.Color(color)
  g.setAttribute('color', attr(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3))
  return g.translate(x, y, z)
}
export const fuse = (parts) => mergeGeometries(parts)

/** Polyline with arc-length lookup, for things that travel along streets. */
export function makePath(points) {
  const cum = [0]
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + points[i].distanceTo(points[i - 1]))
  const length = cum[cum.length - 1]
  return {
    length,
    /** Writes position into `out` and returns the heading angle (rotation-y). */
    at(d, out) {
      let lo = 0, hi = cum.length - 1
      const s = Math.min(length, Math.max(0, d))
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1
        if (cum[m] <= s) lo = m
        else hi = m
      }
      const a = points[lo], b = points[hi]
      out.lerpVectors(a, b, (s - cum[lo]) / (cum[hi] - cum[lo] || 1))
      return Math.atan2(b.x - a.x, b.y - a.y)
    },
  }
}
