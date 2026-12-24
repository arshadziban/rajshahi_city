import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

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
  const pos = [], idx = [], uv = []
  for (const line of lines) {
    const base = pos.length / 3
    let run = 0
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)]
      const dx = b.x - a.x, dz = b.y - a.y
      const l = Math.hypot(dx, dz) || 1
      const nx = -dz / l, nz = dx / l
      const h = width / 2
      if (i) run += p.distanceTo(line[i - 1])
      uv.push(run, h, run, -h)
      pos.push(p.x + nx * (offset + h), y, p.y + nz * (offset + h), p.x + nx * (offset - h), y, p.y + nz * (offset - h))
      if (i) {
        const k = base + i * 2
        idx.push(k - 2, k, k - 1, k - 1, k, k + 1)
      }
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', attr(pos, 3))
  g.setAttribute('uv', attr(uv, 2))
  g.setAttribute('normal', attr(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setIndex(idx)
  return g
}

export const FLOOR = 0.34 // storey height, slightly exaggerated so the skyline reads from the air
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
