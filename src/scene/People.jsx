import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { peopleMat } from '../lib/kit'
import { LOOKS, farPersonGeos, personGeos, withWalk } from '../lib/people'
import { EDGES, MORS, groundY, inBounds, nearestRoad, onCarriageway, solidAt } from '../lib/roads'
import { around, onRoad, vehicleAt } from '../lib/live'
import { parkedVehicles } from '../lib/traffic'
import { PLACES } from '../data/world'
import { LABELS } from '../lib/places'
import { pick, range, rng } from '../lib/noise'

const TOPS = [
  ['#e9e7e0', '#7fa3c7', '#2f4a6d', '#9c3b38', '#5d7a4e', '#c9b27c', '#3b3f46', '#b8c4cc'],
  ['#f3f1ea', '#e4ddc8', '#b7c9cf', '#d8d2c2', '#8b9a7c'],
  ['#8fa0a8', '#b9a37b', '#7a4f42', '#cfc9ba', '#5f7a86'],
  ['#c2405f', '#2f8a7b', '#e0a13a', '#6a3f8c', '#d86f4a', '#2c5fa3', '#1c1b20'],
  ['#a8233a', '#1f6b4c', '#d08a2a', '#5a2a6b', '#17161a', '#c65a7c'],
  ['#f2f2ef', '#dfe6ee', '#9db7d4', '#c8d6c2'],
  ['#17161a', '#1d1c26', '#2a2230', '#33251f', '#1f2b2a', '#4a4650'],
]
const BOTTOMS = [
  ['#20242c', '#3a4048', '#2b3b57', '#6b5f4a'],
  ['#f0ede4', '#dcd6c6', '#cfcabb'],
  ['#3f5a86', '#7a3b3b', '#4a6f58', '#6a5b86'],
  ['#e8e0d0', '#3a2f3f', '#a83f5a', '#2f5f57'],
  ['#a8233a', '#1f6b4c', '#d08a2a', '#5a2a6b', '#17161a', '#c65a7c'],
  ['#23324f', '#23272f', '#5a5144'],
  ['#17161a'],
]
const MIX = [0, 0, 0, 0, 0, 1, 2, 2, 3, 3, 3, 4, 5, 5, 6, 6]
const _p = new THREE.Vector2()
const _o = new THREE.Object3D()
const _c = new THREE.Color()
const _s = new THREE.Sphere()
const _m = new THREE.Matrix4()
const _f = new THREE.Frustum()
const REACH = 62
const CLOSE = 5.5 // fully detailed within this distance
const CAP = 420, CAP_CLOSE = 90 // drawn at once, per look

function populate() {
  const r = rng(77)
  const cells = new Map()
  const id = (x, z) => Math.floor(x / 2) * 4096 + Math.floor(z / 2)
  for (const v of parkedVehicles()) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const k = id(v.x + i * 2, v.z + j * 2); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(v) }
  /** Is a parked vehicle, a wall or (unless told otherwise) the tarmac in the way here? */
  const blocked = (x, z, road = true) => solidAt(x, z, 0.03) || (road && onCarriageway(x, z, 0.012)) || cells.get(id(x, z))?.some((v) => {
    const dx = x - v.x, dz = z - v.z, s = Math.sin(v.a), c = Math.cos(v.a)
    return Math.abs(dx * s + dz * c) < v.hl + 0.05 && Math.abs(dx * c - dz * s) < v.hw + 0.05
  })
  const people = []
  const person = (o, looks = MIX) => {
    const look = pick(r, looks)
    const top = pick(r, TOPS[look])
    people.push({ look, top: new THREE.Color(top), bottom: new THREE.Color(look === 4 ? top : pick(r, BOTTOMS[look])), size: range(r, 0.92, 1.07), wide: range(r, 0.94, 1.14), skin: r() * r() * 0.6 + r() * 0.4, rnd: r(), ph: r() * 40, ...o })
  }
  /** Walks back and forth along one side of a street. */
  const walker = (e, s0, span, looks) => {
    const side = e.oneway ? 1 : r() < 0.5 ? 1 : -1 // one-way halves only have an outer pavement
    const off = side * (e.width / 2 + (e.cls > 1 ? range(r, 0.05, 0.24) : range(r, 0.035, 0.085)))
    // the longest stretch round the middle that is free of side streets, walls and parked vehicles
    const ok = (s) => { const a = e.path.at(s, _p); return !blocked(_p.x + Math.cos(a) * off, _p.y - Math.sin(a) * off) }
    const mid = s0 + span / 2
    if (!ok(mid)) return false
    let lo = mid, hi = mid
    while (lo - 0.1 > s0 && ok(lo - 0.1)) lo -= 0.1
    while (hi + 0.1 < s0 + span && ok(hi + 0.1)) hi += 0.1
    s0 = lo; span = hi - lo
    if (span < 0.6) return false
    e.path.at(s0 + span / 2, _p)
    person({ e, s0, span, off, x: _p.x, z: _p.y, y: e.cls > 1 ? 0.03 : 0.006, v: range(r, 0.1, 0.17) }, looks)
    return true
  }
  /** Waits at the kerb, looks, and walks over when nothing is coming. */
  const crosser = (e, zebra) => {
    const at = zebra ? e.zebra + range(r, -0.09, 0.09) : e.len * range(r, 0.25, 0.75)
    const a = e.path.at(at, _p) + Math.PI / 2, half = e.width / 2 + 0.05
    for (const s of [-1, 1]) if (blocked(_p.x + Math.sin(a) * half * s, _p.y + Math.cos(a) * half * s, false)) return
    person({ x: _p.x, z: _p.y, y: e.y, road: true, half, a, v: range(r, 0.11, 0.17), u: r() < 0.5 ? -half : half, dir: 0, rest: r() * 8 })
  }
  const stander = (x, z, a, looks) => {
    if (blocked(x, z)) return false
    person({ x, z, y: groundY(x, z), a, v: 0 }, looks)
    return true
  }
  const live = EDGES.filter((e) => inBounds(e.end.x, e.end.y) && e.len > 1)

  for (const m of MORS) {
    const local = live.filter((e) => e.cls > 0 && Math.hypot(e.end.x - m.pos[0], e.end.y - m.pos[1]) < 11)
    if (!local.length) continue
    for (let i = 0; i < 95 * m.busy; i++) {
      const e = pick(r, local)
      const span = Math.min(e.len, range(r, 2, 9))
      walker(e, Math.max(0, e.len - span - r() * 2), Math.min(span, e.len))
    }
    // knots of people talking, waiting and shopping at the corners
    for (let i = 0; i < 70 * m.busy; i++) {
      const a = r() * 6.28, d = 0.8 + Math.sqrt(r()) * 6
      const x = m.pos[0] + Math.cos(a) * d, z = m.pos[1] + Math.sin(a) * d
      const h = nearestRoad(x, z, 1)
      if (!h || h.d > h.seg.r.width / 2 + 0.9) continue
      const n = 1 + Math.floor(r() * 4)
      for (let k = 0; k < n; k++) { const q = (k / n) * 6.28; stander(x + Math.cos(q) * 0.055, z + Math.sin(q) * 0.055, Math.atan2(-Math.cos(q), -Math.sin(q))) }
    }
    // crossing at the zebras
    const zebras = local.filter((e) => e.zebra)
    if (zebras.length) for (let i = 0; i < 22 * m.busy; i++) crosser(pick(r, zebras), true)
  }
  // places people go to sit, stroll and pray
  const gather = (x, z, rad, n, looks) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * rad
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d
      if (r() < 0.5) stander(px, pz, r() * 6.28, looks)
      else {
        const c = range(r, 0.4, 1.6), h = r() * 6.28
        let free = true
        for (let q = -c; q <= c && free; q += 0.12) free = !blocked(px + Math.sin(h) * q, pz + Math.cos(h) * q)
        if (free) person({ x: px, z: pz, y: 0.012, cross: c, a: h, v: range(r, 0.07, 0.13) }, looks)
      }
    }
  }
  const STUDENTS = [5, 5, 5, 0, 3, 3]
  gather(81, 53, 4, 90); gather(-216, 52, 5, 90); gather(PLACES.college.pos[0] - 1, -4, 4, 45, STUDENTS)
  gather(468, -12, 6, 80, STUDENTS); gather(462, -3, 3, 35, STUDENTS); gather(489, -16, 4, 35, STUDENTS)
  gather(381, 41, 3, 40, STUDENTS); gather(173, -86, 6, 90); gather(25, 45, 4, 35, [1, 1, 2, 3, 4]); gather(-198, -20, 4, 35)

  // around every named place: schools, mosques, markets, hospitals, parks, shops…
  const BUSY = { marketplace: 34, hospital: 26, bus_station: 34, station: 34, mall: 26, university: 18, college: 22, school: 20, park: 22, place_of_worship: 12, mosque: 12, clinic: 12, bank: 9, restaurant: 10, bus_stop: 16, picnic_site: 18, zoo: 26, theme_park: 24, playground: 16, stadium: 18 }
  const SCHOOL = /school|college|university|library|educat/
  for (const p of LABELS) if (inBounds(p.x, p.z) && !/water|suburb|neighbourhood|quarter|city|wetland|aquaculture/.test(p.kind)) gather(p.x, p.z, p.rank > 2 ? 1.6 : 3.2, BUSY[p.kind] ?? 6, SCHOOL.test(p.kind) ? STUDENTS : /worship|mosque/.test(p.kind) ? [0, 1, 1, 1, 2] : MIX)

  // the rest of the city
  const cum = []
  let sum = 0
  for (const e of live) cum.push((sum += Math.min(e.len, 30) * [0.8, 1.4, 1.6, 1.2][e.cls]))
  for (let i = 0; i < 8200; i++) {
    const k = r() * sum
    let lo = 0, hi = cum.length - 1
    while (lo < hi) { const q = (lo + hi) >> 1; if (cum[q] < k) lo = q + 1; else hi = q }
    const e = live[lo], span = Math.min(e.len, range(r, 2, 10))
    walker(e, r() * (e.len - span), span)
  }
  const wide = live.filter((e) => e.cls > 0 && e.len > 2)
  for (let i = 0; i < 420; i++) crosser(pick(r, wide), false)
  return people
}

/** Is it safe to step off the kerb? Nothing on the line, nothing about to reach it. */
function clear(q) {
  let ok = true
  const lx = Math.sin(q.a), lz = Math.cos(q.a)
  around(q.x, q.z, 2.4, (b) => {
    if (!ok || b.person) return
    const dx = b.x - q.x, dz = b.z - q.z, s = Math.sin(b.a), c = Math.cos(b.a)
    const cs = Math.abs(s * lx + c * lz), sn = Math.sqrt(Math.max(0, 1 - cs * cs))
    if (Math.abs(dx * lx + dz * lz) > q.half + cs * b.hl + sn * b.hw) return
    const off = Math.abs(dx * lz - dz * lx) - sn * b.hl - cs * b.hw
    if (off < 0.05) ok = false
    else if (b.v > 0.03 && -(dx * lz - dz * lx) * (s * lz - c * lx) > 0 && off < 0.14 + b.v * 1.5) ok = false
  })
  return ok
}
/** Off the tarmac at once: nobody is looking, and nobody may be left standing in the traffic. */
function leaveRoad(q) {
  q.u = q.dir * q.half; q.dir = 0; q.held = 0; q.rest = Math.random() * 6
  onRoad.delete(q.body)
}
function crossRoad(q, dt) {
  if (!q.dir) {
    onRoad.delete(q.body)
    q.rest -= dt
    if (q.rest < 0) { if (clear(q)) { q.dir = q.u < 0 ? 1 : -1; q.held = 0 } else q.rest = 0.4 }
    return
  }
  const u = q.u + q.dir * q.v * dt
  const x = q.x + Math.sin(q.a) * u, z = q.z + Math.cos(q.a) * u
  if (!vehicleAt(q.x + Math.sin(q.a) * q.u, q.z + Math.cos(q.a) * q.u, 0) && vehicleAt(x + Math.sin(q.a) * q.dir * 0.03, z + Math.cos(q.a) * q.dir * 0.03, 0.035)) { q.held += dt; if (q.held > 2.5) { q.dir *= -1; q.held = 0 } }
  else { q.u = u; q.step = (q.step ?? 0) + q.v * dt }
  q.body ??= { person: true, hl: 0.03, hw: 0.03, a: 0, v: 0 }
  q.body.x = q.x + Math.sin(q.a) * q.u; q.body.z = q.z + Math.cos(q.a) * q.u
  onRoad.add(q.body)
  if (Math.abs(q.u) >= q.half) { q.u = Math.sign(q.u) * q.half; q.dir = 0; q.rest = 3 + Math.random() * 12; onRoad.delete(q.body) }
}

export default function People() {
  const near = useRef([]), far = useRef([])
  const people = useMemo(populate, [])
  if (import.meta.env.DEV) window.__people = people
  const geos = useMemo(() => [personGeos.map((g) => withWalk(g, CAP_CLOSE)), farPersonGeos.map((g) => withWalk(g, CAP))], [])
  useLayoutEffect(() => {
    for (const m of [...near.current, ...far.current]) { m.setColorAt(0, _c.set('#fff')); m.count = 0 }
  }, [])
  useFrame(({ clock, camera }, delta) => {
    const t = clock.elapsedTime
    const cp = camera.position
    const counts = [LOOKS.map(() => 0), LOOKS.map(() => 0)]
    if (cp.y >= REACH && onRoad.size) for (const q of people) if (q.dir) leaveRoad(q)
    if (cp.y < REACH) {
      _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      for (const q of people) {
        const dx = q.x - cp.x, dz = q.z - cp.z
        if (dx > REACH || dx < -REACH || dz > REACH || dz < -REACH) { if (q.dir) leaveRoad(q); continue }
        const d = Math.hypot(dx, cp.y, dz)
        if (q.road) crossRoad(q, Math.min(delta, 0.05))
        if (d > REACH) continue
        _s.center.set(q.x, 0.1, q.z)
        _s.radius = q.e ? q.span / 2 + 0.6 : 2
        if (!_f.intersectsSphere(_s)) continue
        let x = q.x, z = q.z, a = q.a, phase = 0, amp = 0
        if (q.road) {
          x += Math.sin(q.a) * q.u; z += Math.cos(q.a) * q.u
          if ((q.dir || (q.u < 0 ? 1 : -1)) < 0) a += Math.PI
          const moving = q.dir && !q.held
          phase = moving ? q.step * 44 : t * 0.7 + q.ph
          amp = moving ? 0.5 : 0.05
        } else if (q.v) {
          const span = q.e ? q.span : q.cross * 2
          const u = (t * q.v + q.ph) % (span * 2)
          const back = u > span
          const s = back ? span * 2 - u : u
          if (q.e) {
            a = q.e.path.at(q.s0 + s, _p)
            x = _p.x + Math.cos(a) * q.off; z = _p.y - Math.sin(a) * q.off
          } else { x += Math.sin(a) * (s - q.cross); z += Math.cos(a) * (s - q.cross) }
          if (back) a += Math.PI
          const left = (back ? span * 2 : span) - u // turn round over the last steps, not in one frame
          const turn = Math.max(0, 1 - left / 0.09)
          a += turn * Math.PI
          phase = (t * q.v + q.ph) * 44
          amp = (0.36 + q.v * 1.1) * (1 - turn * 0.6)
        } else {
          // people who stand shift their weight and look about
          a += Math.sin(t * 0.4 + q.ph) * 0.25
          phase = t * 0.7 + q.ph
          amp = 0.05
        }
        let lod = Math.hypot(x - cp.x, cp.y, z - cp.z) < CLOSE ? 0 : 1
        if (!lod && counts[0][q.look] >= CAP_CLOSE) lod = 1
        if (lod && counts[1][q.look] >= CAP) continue
        const m = (lod ? far : near).current[q.look], g = geos[lod][q.look].attributes, i = counts[lod][q.look]++
        if (import.meta.env.DEV) { q.nx = x; q.nz = z }
        const k = 1.1 * q.size * Math.min(1, (REACH - d) * 0.2)
        _o.position.set(x, q.y, z)
        _o.rotation.set(0, a, 0)
        _o.scale.set(k * q.wide, k, k * q.wide)
        _o.updateMatrix()
        m.setMatrixAt(i, _o.matrix)
        m.setColorAt(i, q.top)
        g.aWalk.setXYZW(i, phase, amp, q.skin, q.rnd)
        g.aBottom.setXYZ(i, q.bottom.r, q.bottom.g, q.bottom.b)
      }
    }
    ;[near, far].forEach((refs, lod) => refs.current.forEach((m, i) => {
      m.count = counts[lod][i]
      m.visible = m.count > 0
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
      geos[lod][i].attributes.aWalk.needsUpdate = geos[lod][i].attributes.aBottom.needsUpdate = true
    }))
  })
  return geos.map((set, lod) => set.map((g, i) => <instancedMesh key={`${lod}${i}`} ref={(el) => el && ((lod ? far : near).current[i] = el)} args={[g, peopleMat, lod ? CAP : CAP_CLOSE]} castShadow receiveShadow={!lod} frustumCulled={false} />))
}
