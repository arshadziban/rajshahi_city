import HEIGHTS from '../data/heights.json'
import * as THREE from 'three'
import { BUILDINGS, RAILS, ROADS, PLACES } from '../data/world'
import { makePath } from './mapgeo'

/* Road network derived from the map: carriageways, medians, a drivable graph and fast lookups. */
export const ROAD_Y = [0.03, 0.045, 0.06, 0.075]

/** Busy junctions, at their OpenStreetMap positions. `busy` scales the crowd and the traffic. */
export const MORS = [
  { id: 'zero', pos: [86, 13], busy: 1.5 },
  { id: 'sonadighi', pos: [62, 1], busy: 1.1 },
  { id: 'alupotti', pos: [130, 33], busy: 0.9 },
  { id: 'cnb', pos: [-105, -20], busy: 0.8 },
  { id: 'laxmipur', pos: [-92.3, -57.9], busy: 1.4 },
  { id: 'ghora', pos: [-51.5, -113], busy: 0.8 },
  { id: 'bondhogate', pos: [-27, -111], busy: 0.7 },
  { id: 'railgate', pos: [128, -88], busy: 1.5 },
  { id: 'bhadra', pos: [309, -92.5], busy: 1.1 },
  { id: 'talaimari', pos: [358.5, 53.5], busy: 1.2 },
  { id: 'kazla', pos: [418.5, 23.5], busy: 0.8 },
  { id: 'rugate', pos: [468, 3.6], busy: 0.7 },
]
/** Bus stops and coach stands named on the map. */
export const BUS_STOPS = [[378, 44], [312, -95], [419, 23], [130, -96], [-57, -115], [475, -1], [359, 53], [167, -88], [-28, -111], [93, 17], [-105, -22]]

const near = (list, x, z) => {
  let best = Infinity, hit = null
  for (const s of list) {
    const abx = s.b.x - s.a.x, abz = s.b.y - s.a.y
    const l = abx * abx + abz * abz || 1
    const t = Math.min(1, Math.max(0, ((x - s.a.x) * abx + (z - s.a.y) * abz) / l))
    const px = s.a.x + abx * t, pz = s.a.y + abz * t
    const d = Math.hypot(px - x, pz - z)
    if (d < best) { best = d; hit = { x: px, z: pz, d, seg: s, dirX: abx, dirZ: abz } }
  }
  return hit
}

/* Trunk roads are usually mapped as two one-way carriageways: find each one's partner. */
const isLoop = (r) => r.pts.length > 4 && r.pts[0].distanceTo(r.pts.at(-1)) < 0.2
const trunkSegs = []
ROADS.forEach((r, i) => r.cls === 3 && r.pts.forEach((p, k) => k && trunkSegs.push({ a: r.pts[k - 1], b: p, way: i })))
export const MEDIANS = []
ROADS.forEach((r, i) => {
  r.loop = r.cls === 3 && isLoop(r)
  r.oneway = r.loop
  r.width = [0.36, 0.62, 0.95, 1.4][r.cls]
  if (r.cls !== 3 || r.loop) { if (r.loop) r.width = 0.8; return }
  const others = trunkSegs.filter((s) => s.way !== i && !ROADS[s.way].loop)
  const mids = []
  let paired = 0, n = 0
  const path = makePath(r.pts), v = new THREE.Vector2()
  for (let d = 0; d <= path.length; d += Math.min(1.5, path.length / 3)) {
    const a = path.at(d, v)
    const opp = near(others.filter((s) => (s.b.x - s.a.x) * Math.sin(a) + (s.b.y - s.a.y) * Math.cos(a) < 0), v.x, v.y)
    n++
    if (opp && opp.d < 2.2 && opp.d > 0.25) { paired++; mids.push({ x: (v.x + opp.x) / 2, z: (v.y + opp.z) / 2, a }) }
    else mids.push(null)
  }
  if (paired / n > 0.45 || path.length < 3.5) {
    r.oneway = true
    r.width = 0.8
    // each pair shares one median: keep the west/north-going half only
    const h = r.pts.at(-1).x - r.pts[0].x || r.pts.at(-1).y - r.pts[0].y
    if (h > 0) {
      let run = []
      for (const m of [...mids, null]) {
        if (m) run.push(m)
        else { if (run.length > 2) MEDIANS.push(run); run = [] }
      }
    }
  } else {
    const run = []
    for (let d = 0.6; d < path.length - 0.6; d += 1.5) { const a = path.at(d, v); run.push({ x: v.x, z: v.y, a }) }
    MEDIANS.push(run)
  }
})
export const LOOPS = ROADS.filter((r) => r.loop).map((r) => {
  const c = r.pts.reduce((s, p) => s.add(p), new THREE.Vector2()).divideScalar(r.pts.length)
  return { x: c.x, z: c.y, r: Math.min(...r.pts.map((p) => p.distanceTo(c))) - 0.45 }
})

/* ——— Drivable graph ——— */
const key = (p) => `${Math.round(p.x * 20)},${Math.round(p.y * 20)}`
const LANES = (r) => (r.oneway ? [-0.19, 0.19] : r.cls === 3 ? [0.53, 0.2] : r.cls === 2 ? [0.25] : r.cls === 1 ? [0.13] : [0.085])
/** Where two-wheelers slip past the queue; narrow lanes have no room, so there they queue too. */
const SLIP = (r) => (r.oneway ? 0 : [null, 0.245, 0.39, 0.365][r.cls])
export const EDGES = []
export const outOf = new Map()
{
  const use = new Map()
  ROADS.forEach((r) => r.pts.forEach((p, i) => use.set(key(p), (use.get(key(p)) ?? 0) + (i === 0 || i === r.pts.length - 1 ? 2 : 1))))
  const push = (pts, r) => {
    const path = makePath(pts)
    if (path.length < 0.05) return null
    const from = key(pts[0]), to = key(pts.at(-1))
    const lanes = LANES(r)
    const e = { path, len: path.length, cls: r.cls, width: r.width, oneway: r.oneway, y: ROAD_Y[r.cls], from, to, lanes, lists: lanes.map(() => []), filter: [], slip: SLIP(r), sig: null, slow: 1, stops: [], end: pts.at(-1), way: r }
    e.id = EDGES.push(e) - 1
    if (!outOf.has(from)) outOf.set(from, [])
    outOf.get(from).push(e)
    return e
  }
  for (const r of ROADS) {
    let run = [r.pts[0]]
    for (let i = 1; i < r.pts.length; i++) {
      run.push(r.pts[i])
      if (use.get(key(r.pts[i])) > 1 || i === r.pts.length - 1) {
        const a = push(run, r)
        if (!r.oneway) { const b = push([...run].reverse(), r); if (a && b) { a.twin = b; b.twin = a } }
        run = [r.pts[i]]
      }
    }
  }
  const v = new THREE.Vector2()
  for (const e of EDGES) {
    for (const m of MORS) {
      const dEnd = Math.hypot(e.end.x - m.pos[0], e.end.y - m.pos[1])
      const st = e.path.at(0, v) && Math.hypot(v.x - m.pos[0], v.y - m.pos[1])
      if (e.cls > 0 && dEnd < 4 && st > dEnd && e.len > 1.2) {
        const a = e.path.at(e.len, v)
        e.sig = { mor: m, phase: Math.abs(Math.sin(a)) > 0.707 ? 0 : 1 }
        e.slow = 0.75
      }
    }
    if (e.cls === 3) for (const [x, z] of BUS_STOPS) {
      let best = 3, at = -1
      for (let d = 0.8; d < e.len - 0.8; d += 0.5) { e.path.at(d, v); const q = Math.hypot(v.x - x, v.y - z); if (q < best) { best = q; at = d } }
      if (at > 0) e.stops.push(at)
    }
  }
}

/* ——— Spatial lookups ——— */
const CELL = 4
const cell = (x, z) => (Math.floor(x / CELL) + 500) * 2000 + Math.floor(z / CELL) + 500
const segGrid = new Map()
ROADS.forEach((r) => r.pts.forEach((p, i) => {
  if (!i) return
  const s = { a: r.pts[i - 1], b: p, r }
  const n = Math.ceil(s.a.distanceTo(p) / 2) || 1
  const seen = new Set()
  for (let k = 0; k <= n; k++) {
    const x = s.a.x + ((p.x - s.a.x) * k) / n, z = s.a.y + ((p.y - s.a.y) * k) / n
    for (let i2 = -1; i2 < 2; i2++) for (let j = -1; j < 2; j++) seen.add(cell(x + i2 * 2.5, z + j * 2.5))
  }
  seen.forEach((c) => { if (!segGrid.has(c)) segGrid.set(c, []); segGrid.get(c).push(s) })
}))
/** Nearest road within about 25 m, or null. */
export const nearestRoad = (x, z, minCls = 0) => {
  const l = segGrid.get(cell(x, z))
  return l ? near(minCls ? l.filter((s) => s.r.cls >= minCls) : l, x, z) : null
}
/** Is this point on the tarmac of any road (other than `skip`)? */
export const onCarriageway = (x, z, pad = 0, skip = null) => {
  const l = segGrid.get(cell(x, z))
  if (!l) return false
  for (const s of l) {
    if (s.r === skip) continue
    const dx = s.b.x - s.a.x, dz = s.b.y - s.a.y, t = Math.min(1, Math.max(0, ((x - s.a.x) * dx + (z - s.a.y) * dz) / (dx * dx + dz * dz || 1)))
    if (Math.hypot(s.a.x + dx * t - x, s.a.y + dz * t - z) < s.r.width / 2 + pad) return true
  }
  return false
}

/* ——— Junctions: crossing points closer together than a vehicle's length are run as one ——— */
export const JUNCTIONS = []
{
  const up = new Map()
  const root = (k) => { while (up.get(k) !== k) { up.set(k, up.get(up.get(k))); k = up.get(k) } return k }
  for (const e of EDGES) for (const k of [e.from, e.to]) if (!up.has(k)) up.set(k, k)
  for (const e of EDGES) if (e.len < (e.cls === 3 ? 1.5 : 0.75) && !e.way.loop) up.set(root(e.from), root(e.to))
  const at = new Map()
  for (const k of up.keys()) { const q = root(k); if (!at.has(q)) JUNCTIONS.push((at.set(q, { in: [], holders: new Set(), waiting: new Map(), ways: new Set() }), at.get(q))) }
  const v = new THREE.Vector2()
  for (const e of EDGES) {
    e.junction = at.get(root(e.to))
    e.inside = root(e.from) === root(e.to) && e.len < 1.5
    e.junction.ways.add(e.way); at.get(root(e.from)).ways.add(e.way)
    if (!e.inside) e.junction.in.push(e)
  }
  for (const e of EDGES) {
    // stop line: just before any crossing carriageway
    e.back = 0.02; e.mouth = 0.02
    if (e.junction.in.length < 3 || e.inside) continue
    const lane = e.lanes[0]
    for (let b = 0; b < Math.min(1.8, e.len * 0.6); b += 0.05) {
      const a = e.path.at(e.len - b, v)
      const x = v.x + Math.cos(a) * lane, z = v.y - Math.sin(a) * lane
      let hit = false
      for (const s of segGrid.get(cell(x, z)) ?? []) {
        if (s.r === e.way || !e.junction.ways.has(s.r)) continue
        const sa = Math.atan2(s.b.x - s.a.x, s.b.y - s.a.y)
        if (Math.abs(Math.sin(sa - a)) < 0.45) continue // the same street carrying on
        if (toLine(x, z, s) < s.r.width / 2 + 0.04) { hit = true; break }
      }
      if (hit) e.back = b + 0.05
    }
    e.mouth = e.back
    // zebra crossing just ahead of the stop line at the big junctions
    if (e.sig && e.cls > 1 && e.len > e.back + 1.2) { e.zebra = e.len - e.back - 0.16; e.back += 0.34 }
  }
}
function toLine(x, z, s) {
  const dx = s.b.x - s.a.x, dz = s.b.y - s.a.y, t = Math.min(1, Math.max(0, ((x - s.a.x) * dx + (z - s.a.y) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(s.a.x + dx * t - x, s.a.y + dz * t - z)
}
/** Height of the walking surface. */
export const groundY = (x, z) => {
  const h = nearestRoad(x, z)
  return h ? (h.d < h.seg.r.width / 2 ? ROAD_Y[h.seg.r.cls] : h.d < h.seg.r.width / 2 + 0.3 && h.seg.r.cls > 1 ? 0.026 : 0.004) : 0
}

/* Mapped outlines sometimes lie across a street or the railway: cut them back so nothing drives through a wall. */
const area = (R) => { let s = 0; for (let i = 0, j = R.length - 1; i < R.length; j = i++) s += R[j].x * R[i].y - R[i].x * R[j].y; return Math.abs(s) / 2 }
const cut = (R, px, pz, nx, nz) => { // keep the side of the line that n points to
  const out = []
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
    const a = R[j], b = R[i], da = (a.x - px) * nx + (a.y - pz) * nz, db = (b.x - px) * nx + (b.y - pz) * nz
    if (da < 0 !== db < 0) out.push(new THREE.Vector2(a.x + ((b.x - a.x) * da) / (da - db), a.y + ((b.y - a.y) * da) / (da - db)))
    if (db >= 0) out.push(b)
  }
  return out.filter((p, i) => p.distanceTo(out[(i + 1) % out.length]) > 0.01)
}
const inside = (R, x, z) => {
  let hit = false
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const a = R[i], b = R[j]; if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) hit = !hit }
  return hit
}
const toSeg = (x, z, a, b) => {
  const dx = b.x - a.x, dz = b.y - a.y, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(a.x + dx * t - x, a.y + dz * t - z)
}
const touches = (R, s, c) => {
  const n = Math.max(1, Math.ceil(s.a.distanceTo(s.b) / 0.25))
  for (let i = 0; i <= n; i++) {
    const x = s.a.x + ((s.b.x - s.a.x) * i) / n, z = s.a.y + ((s.b.y - s.a.y) * i) / n
    if (inside(R, x, z)) return true
    for (let k = 0, j = R.length - 1; k < R.length; j = k++) if (toSeg(x, z, R[j], R[k]) < c) return true
  }
  return false
}
const railSegs = RAILS.flatMap((pts) => pts.slice(1).map((b, i) => ({ a: pts[i], b, r: null })))
function giveWay(ring, x0, x1, z0, z1) {
  const segs = new Set()
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) segGrid.get(cell(i * CELL + 0.1, j * CELL + 0.1))?.forEach((s) => segs.add(s))
  for (const s of railSegs) segs.add(s)
  for (const s of segs) {
    const c = s.r ? s.r.width / 2 + (s.r.cls > 1 ? 0.14 : 0.03) : 0.27
    if (Math.max(s.a.x, s.b.x) < x0 - c || Math.min(s.a.x, s.b.x) > x1 + c || Math.max(s.a.y, s.b.y) < z0 - c || Math.min(s.a.y, s.b.y) > z1 + c) continue
    if (!touches(ring, s, c)) continue
    const l = s.a.distanceTo(s.b) || 1, dx = (s.b.x - s.a.x) / l, dz = (s.b.y - s.a.y) / l
    // step back to either side of the street, or behind its end: whichever keeps most of the building
    let best = [], most = 0
    for (const [p, nx, nz] of [[s.a, -dz, dx], [s.a, dz, -dx], [s.b, dx, dz], [s.a, -dx, -dz]]) {
      const q = cut(ring, p.x + nx * (c + 0.005), p.y + nz * (c + 0.005), nx, nz), k = q.length > 2 ? area(q) : 0
      if (k > most) { most = k; best = q }
    }
    if (most < 0.1) return null
    ring = best
  }
  return ring
}

const solids = new Map()
export const footprints = BUILDINGS.map((b, id) => {
  let ring = []
  let x = 0, z = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let i = 1; i < b.length; i += 2) {
    x += b[i]; z += b[i + 1]
    const X = x / 20, Z = z / 20
    ring.push(new THREE.Vector2(X, Z))
    x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z)
  }
  const kept = giveWay(ring, x0, x1, z0, z1)
  if (!kept) return null
  if (kept !== ring) {
    ring = kept
    x0 = Math.min(...ring.map((p) => p.x)); x1 = Math.max(...ring.map((p) => p.x)); z0 = Math.min(...ring.map((p) => p.y)); z1 = Math.max(...ring.map((p) => p.y))
  }
  const tall = parseInt(HEIGHTS.floors[id], 36) // storeys measured from above; 0 = not measured
  const f = { ring, id, floors: tall || b[0], measured: tall > 0, h: 1, x0, x1, z0, z1 }
  for (let i = Math.floor((x0 - 0.2) / CELL); i <= Math.floor((x1 + 0.2) / CELL); i++)
    for (let j = Math.floor((z0 - 0.2) / CELL); j <= Math.floor((z1 + 0.2) / CELL); j++) {
      const c = cell(i * CELL + 0.1, j * CELL + 0.1)
      if (!solids.has(c)) solids.set(c, [])
      solids.get(c).push(f)
    }
  return f
}).filter(Boolean)
/* The hand-made landmarks stand on the same ground: x0, x1, z0, z1 around their position, and height. */
const LANDMARKS = {
  masjid: [-1.45, 1.45, -1.2, 1.2, 2.8], zero: [-0.26, 0.26, -0.26, 0.26, 2.4], college: [-2, 2, -1.05, 1.1, 1.6], museum: [-2.8, 2.8, -1.15, 1.25, 1.6],
  dargah: [-1.35, 1.35, -1.35, 1.35, 1.8], kuthi: [-1.6, 1.6, -1.1, 1.1, 1.6], novo: [-2.5, 2.2, -2.5, 4.6, 3], ruAdmin: [-4.9, 4.9, -3, 3.2, 1.4],
  senate: [-2.1, 2.1, -1.2, 1.25, 0.7], ruMosque: [-3.35, 3.35, -2.05, 2.3, 3], ruetAdmin: [-2.5, 2.5, -0.9, 0.95, 1.2],
}
for (const [id, [x0, x1, z0, z1, h]] of Object.entries(LANDMARKS)) {
  const { pos, rot } = PLACES[id], c = Math.cos(rot), s = Math.sin(rot)
  const ring = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => new THREE.Vector2(pos[0] + x * c + z * s, pos[2] - x * s + z * c))
  const X = ring.map((p) => p.x), Z = ring.map((p) => p.y)
  const f = { ring, id: -1, landmark: id, floors: 2, h, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }
  for (let i = Math.floor((f.x0 - 0.2) / CELL); i <= Math.floor((f.x1 + 0.2) / CELL); i++) for (let j = Math.floor((f.z0 - 0.2) / CELL); j <= Math.floor((f.z1 + 0.2) / CELL); j++) {
    const k = cell(i * CELL + 0.1, j * CELL + 0.1)
    if (!solids.has(k)) solids.set(k, [])
    solids.get(k).push(f)
  }
}
/** Is a point (with radius) inside a building lower bound? Returns the building or null. */
export function solidAt(x, z, pad = 0.03, y = 0) {
  const l = solids.get(cell(x, z))
  if (!l) return null
  for (const f of l) {
    if (y > f.h || x < f.x0 - pad || x > f.x1 + pad || z < f.z0 - pad || z > f.z1 + pad) continue
    let inside = false
    const R = f.ring
    for (let i = 0, j = R.length - 1; i < R.length; j = i++) {
      const a = R[i], b = R[j]
      if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) inside = !inside
      const dx = b.x - a.x, dz = b.y - a.y
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(a.x + dx * t - x, a.y + dz * t - z) < pad) return f
    }
    if (inside) return f
  }
  return null
}
export const inBounds = (x, z) => x > -340 && x < 640 && Math.abs(z) < 200
// a lane that runs into a landmark is closed to traffic
{
  const v = new THREE.Vector2()
  for (const e of EDGES) for (let d = 0; d < e.len && !e.closed; d += 0.12) {
    const a = e.path.at(d, v), x = v.x + Math.cos(a) * e.lanes[0], z = v.y - Math.sin(a) * e.lanes[0]
    if (solidAt(x, z, 0.05)?.landmark) e.closed = true
  }
}
