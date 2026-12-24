import * as THREE from 'three'
import { FLEET } from './vehicles'
import { BUS_STOPS, EDGES, MORS, inBounds, nearestRoad, onCarriageway, outOf, solidAt } from './roads'
import { around, onRoad, overlap, rebuild } from './live'
import { pick, range, rng } from './noise'
import { world } from './store'

const r = rng(404)
const _p = new THREE.Vector2()
const GAP = 0.055 // bumper to bumper in a queue
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const body = (type) => ({ hl: type.len / 2, hw: type.wide / 2, wb: type.len * 0.56 })

/**
 * Street traffic. Vehicles keep to their lane and follow the one ahead, wait at a stop line until the
 * junction is free for their movement and there is room beyond it, take turns there, and brake for
 * anything that is really in front of them: other vehicles, people crossing, or you.
 */
export function createTraffic() {
  const usable = EDGES.filter((e) => !e.closed && inBounds(e.end.x, e.end.y))
  const pools = [0, 1, 2, 3].map((min) => {
    const list = usable.filter((e) => e.cls >= min && e.len > 0.8 && !e.inside)
    let sum = 0
    const cum = list.map((e) => {
      const m = Math.min(...MORS.map((q) => Math.hypot(e.end.x - q.pos[0], e.end.y - q.pos[1]) / q.busy))
      return (sum += Math.min(e.len, 40) * [0.12, 0.8, 1.2, 1.3][e.cls] * (1 + 3 * Math.exp(-m / 14)))
    })
    return { list, cum, sum }
  })
  const draw = (min) => {
    const { list, cum, sum } = pools[min]
    const k = r() * sum
    let lo = 0, hi = cum.length - 1
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < k) lo = m + 1; else hi = m }
    return list[lo]
  }
  const laneOn = (v, e, want = v.li) => (v.type.filter && e.slip !== null ? -1 : Math.min(Math.max(want, 0), e.lanes.length - 1))
  const listOn = (e, li) => (li < 0 ? e.filter : e.lists[li])
  const offset = (v, e, li) => (li < 0 ? e.slip : e.lanes[li]) + v.jit * (e.cls ? 0.6 : 0.3)
  const choose = (v, from) => {
    const opts = (outOf.get(from.to) ?? []).filter((e) => (!v.home || v.home === e.way || from.oneway) && e.cls >= v.type.min && e !== from.twin && !e.closed && inBounds(e.end.x, e.end.y))
    if (!opts.length) return from.twin ?? null
    let sum = 0
    const w = opts.map((e) => (sum += [0.15, 0.7, 1, 1.6][e.cls]))
    const k = r() * sum
    return opts[w.findIndex((q) => q >= k)]
  }
  /** Way through the junction ahead, up to and including the street it leaves by. */
  const plan = (v, from = v.edge) => {
    const route = []
    let e = from, li = v.li
    for (let i = 0; i < 9; i++) {
      e = choose(v, e)
      if (!e) break
      li = laneOn(v, e, li)
      route.push({ e, li })
      if (!e.inside) break
    }
    v.route = route
    v.path = null
    const t = route.length ? Math.abs(wrap(route[0].e.path.at(0, _p) - from.path.at(from.len, _p))) : 0
    v.bend = t > 1.9 ? 0.16 : t > 0.45 ? 0.3 : 9
  }

  const all = []
  const settle = (v, e, li, s) => {
    Object.assign(v, { edge: e, li, s, v: 0, wait: 0, fresh: true, dwell: 0, served: -1, holds: new Set(), since: -1, able: false })
    const list = listOn(e, li)
    list.push(v)
    list.sort((a, b) => b.s - a.s)
    plan(v)
  }
  const roomAt = (v, e, li, s) => listOn(e, li).every((q) => Math.abs(q.s - s) > q.hl + v.hl + 0.1)
  const drop = (v) => {
    if (!v.edge) return
    const l = listOn(v.edge, v.li), i = l.indexOf(v)
    if (i >= 0) l.splice(i, 1)
    for (const j of v.holds) j.holders.delete(v)
    v.edge.junction.waiting.delete(v)
  }
  const place = (v, cam) => {
    for (let tries = 0; tries < 40; tries++) {
      const e = draw(v.type.min)
      if (cam && Math.hypot(e.end.x - cam.x, e.end.y - cam.z) < 60 + e.len) continue // never pop up in view
      const li = laneOn(v, e, /bus|truck|car/.test(v.type.id) ? 9 : Math.floor(r() * e.lanes.length))
      const lo = v.hl + 0.3, hi = e.len - e.back - v.hl
      if (hi < lo) continue
      const s = lo + r() * (hi - lo)
      if (!roomAt(v, e, li, s)) continue
      settle(v, e, li, s)
      return true
    }
    v.edge = null
    return false
  }
  const vehicle = (ti, extra = {}) => {
    const type = FLEET[ti], c = new THREE.Color(pick(r, type.colors))
    c.multiplyScalar(0.88 + r() * 0.2) // no two quite the same; also decides who sits inside
    return { type, ti, ...body(type), top: range(r, ...type.speed), color: c, jit: range(r, -0.025, 0.025), odo: r() * 9, x: 0, z: 0, y: 0, a: 0, id: all.length, ...extra }
  }
  FLEET.forEach((type, ti) => {
    for (let i = 0; i < type.count; i++) { const v = vehicle(ti); place(v); all.push(v) }
  })
  // every street and lane keeps rickshaws of its own, going up and down it
  const LOCALS = ['rickshaw', 'rickshaw', 'easybike'].map((id) => FLEET.findIndex((f) => f.id === id))
  const perWay = new Map()
  for (const e of usable) if (!e.way.loop) { const w = perWay.get(e.way) ?? { len: 0, list: [] }; w.len += e.oneway ? e.len : e.len / 2; if (e.len > 0.7 && !e.inside) w.list.push(e); perWay.set(e.way, w) }
  for (const [way, w] of perWay) if (w.list.length) for (let i = 0; i < Math.ceil(w.len / 22); i++) {
    const v = vehicle(pick(r, LOCALS), { home: way })
    for (let k = 0; k < 6; k++) {
      const e = pick(r, w.list), li = laneOn(v, e, 0), s = v.hl + 0.05 + r() * Math.max(0, e.len - v.hl * 2 - 0.1)
      if (roomAt(v, e, li, s)) { settle(v, e, li, s); all.push(v); break }
    }
  }

  /* ——— Junctions ——— */
  const near = new Map() // closest approach of two movements, worked out once
  let ids = 0
  const pathOf = (v) => {
    if (v.path) return v.path
    const e = v.edge
    if (!e.moves) e.moves = new Map()
    const key = `${v.li}|${v.route.map((q) => `${q.e.id}.${q.li}`).join()}`
    let m = e.moves.get(key)
    if (!m) {
      m = { id: ids++, pts: [], entry: e, li: v.li }
      const lane = (q, li, a, b) => { for (let s = a; s <= b + 0.001; s += 0.07) { const h = q.path.at(s, _p), o = li < 0 ? q.slip : q.lanes[li]; m.pts.push(_p.x + Math.cos(h) * o, _p.y - Math.sin(h) * o) } }
      lane(e, v.li, Math.max(0, e.len - e.mouth), e.len)
      v.route.forEach(({ e: q, li }) => lane(q, li, 0, q.inside ? q.len : Math.min(q.len, clearOf(q))))
      // include the diagonals where lanes jump at corners
      const P = m.pts
      for (let i = 2; i < P.length; i += 2) { const d = Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1]); if (d > 0.1) { P.splice(i, 0, (P[i] + P[i - 2]) / 2, (P[i + 1] + P[i - 1]) / 2); i -= 2 } }
      e.moves.set(key, m)
    }
    return (v.path = m)
  }
  const clearOf = (e) => (e.twin ? e.twin.mouth : 0.3) + 0.05
  const clash = (v, w) => {
    const a = pathOf(v), b = pathOf(w)
    if (a === b || (a.entry === b.entry && a.li === b.li)) return false
    const key = a.id < b.id ? a.id * 1e6 + b.id : b.id * 1e6 + a.id
    let d = near.get(key)
    if (d === undefined) {
      d = 9
      for (let i = 0; i < a.pts.length; i += 2) for (let j = 0; j < b.pts.length; j += 2) d = Math.min(d, Math.hypot(a.pts[i] - b.pts[j], a.pts[i + 1] - b.pts[j + 1]))
      near.set(key, d)
    }
    return d < v.hw + w.hw + 0.02
  }
  const mayEnter = (v, e, t) => {
    const j = e.junction
    v.able = false
    if (!v.route.length) return true
    if (e.sig && Math.floor(t / 11 + e.sig.mor.pos[0]) % 2 !== e.sig.phase) return false
    // do not block the box: is there room on the far side?
    const out = v.route.at(-1), list = listOn(out.e, out.li)
    let need = v.hl * 2 + clearOf(out.e) + 0.06
    for (const w of j.holders) if (w !== v && w.edge !== out.e && w.route.at(-1)?.e === out.e && w.route.at(-1).li === out.li) need += w.hl * 2 + 0.08
    const tail = list[list.length - 1]
    if (tail && tail.s - tail.hl < need && tail.s < out.e.len - 0.01) return false
    v.able = true
    for (const w of j.holders) if (w !== v && w.go && clashWith(v, w)) return false
    for (const [w, since] of j.waiting) if (w !== v && w.able && since < v.since - 3 && clash(v, w)) return false
    return true
  }
  // a vehicle inside the junction keeps the movement it entered with
  const clashWith = (v, w) => {
    const m = w.go
    const own = w.path, r0 = w.route
    w.path = m
    const c = clash(v, w)
    w.path = own; w.route = r0
    return c
  }

  /** Free distance ahead of the bumper, looking at what is physically there. */
  const lookAhead = (v) => {
    const s = Math.sin(v.a), c = Math.cos(v.a), look = 0.12 + v.v * v.v * 0.42 + v.hl
    let gap = 9
    v.blocker = null
    around(v.x + s * look * 0.5, v.z + c * look * 0.5, look * 0.5 + 0.75, (w) => {
      if (w === v || (w.edge && w.edge === v.edge && w.li === v.li)) return
      const dx = w.x - v.x, dz = w.z - v.z, f = dx * s + dz * c
      if (f <= 0) return
      const side = Math.abs(dx * c - dz * s), d = w.a - v.a, cs = Math.abs(Math.cos(d)), sn = Math.abs(Math.sin(d))
      const ex = cs * w.hl + sn * w.hw, ey = sn * w.hl + cs * w.hw
      if (side > v.hw + ey + (w.person ? 0.045 : Math.cos(d) < -0.7 ? -0.012 : 0.006)) return
      const g = f - ex - v.hl - (w.person ? 0.09 : 0.03)
      if (g < -v.hl * 1.4) return
      if (g < gap) { gap = g; v.blocker = w }
    })
    return gap
  }

  const step = (list, e, dt, t, cam) => {
    for (let i = 0; i < list.length; i++) {
      const v = list[i]
      let gap = 9
      const lead = list[i - 1]
      if (lead) gap = lead.s - v.s - lead.hl - v.hl - GAP
      let ahead = e.len - v.s
      for (const { e: q, li } of v.route) { // the queue may continue round the corner
        if (gap < 9 || ahead > 1.9) break
        const l = listOn(q, li), last = l[l.length - 1]
        if (last && last !== v) gap = Math.min(gap, ahead + last.s - last.hl - v.hl - GAP)
        ahead += q.len
      }
      const j = e.junction, front = e.len - e.back - v.s - v.hl
      if (!e.inside && !v.holds.has(j)) {
        if (front < 0.35 + v.v * v.v * 0.6) {
          if (v.since < 0) v.since = t
          j.waiting.set(v, v.since)
          if ((!lead || lead.holds.has(j)) && (v.ask = (v.ask ?? v.id % 8) + dt * 60) > 8 && !(v.ask = 0) && mayEnter(v, e, t)) { v.holds.add(j); j.holders.add(v); j.waiting.delete(v); v.go = pathOf(v); v.since = -1 }
          else gap = Math.min(gap, Math.max(0, front))
        }
      }
      if (v.type.id === 'bus') for (const st of e.stops) if (v.served !== st && v.s < st && st - v.s < 2) { // buses pull in at the mapped stops
        gap = Math.min(gap, st - v.s)
        if (st - v.s < 0.12) { v.dwell += dt; if (v.dwell > 7) { v.served = st; v.dwell = 0 } }
      }
      gap = Math.min(gap, lookAhead(v))
      const w = v.blocker
      if (w && v.wait > 2 && w.blocker === v && (v.holds.size ? !w.holds.size || v.id > w.id : !w.holds.size && v.id > w.id) && v.s > v.hl + 0.1) { // nose to nose: one of the two backs off
        const behind = list[i + 1]
        if (!behind || v.s - behind.s - v.hl - behind.hl > 0.06) {
          const d = Math.min(0.14 * dt, v.s)
          v.s -= d; v.odo -= d
          v.fx -= Math.sin(v.a) * d; v.fz -= Math.cos(v.a) * d; v.bx -= Math.sin(v.a) * d; v.bz -= Math.cos(v.a) * d
        }
      }
      const turning = (e.len - v.s < 0.45 && v.route.length) || e.inside || v.s < 0.3 ? v.bend : 9
      const want = Math.min(v.top * (e.cls === 0 ? 0.6 : e.slow), turning, Math.sqrt(Math.max(0, gap) * 1.7))
      v.v = gap <= 0 ? 0 : Math.max(0, v.v + THREE.MathUtils.clamp(want - v.v, -2.6 * dt, 0.35 * dt))
      const go = Math.min(v.v * dt, Math.max(0, gap))
      v.wait = v.v < 0.02 ? v.wait + dt : 0
      v.s += go
      v.odo += go
      if (v.holds.size && !e.inside && v.s - v.hl > clearOf(e)) for (const h of v.holds) if (h !== j) { h.holders.delete(v); v.holds.delete(h) }
    }
    while (list.length && list[0].s >= e.len) {
      const v = list.shift()
      const over = Math.min(v.s - e.len, 0.2)
      e.junction.waiting.delete(v)
      const n = v.route.shift()
      if (!n) { for (const h of v.holds) h.holders.delete(v); v.holds.clear(); place(v, cam); continue }
      const l = listOn(n.e, n.li)
      v.edge = n.e; v.li = n.li; v.served = -1; v.s = over
      let at = l.length
      while (at > 0 && l[at - 1].s < v.s) at--
      l.splice(at, 0, v)
      if (!v.route.length) plan(v)
    }
  }

  /** Where the lane is, `d` ahead of the vehicle's middle. */
  const lanePoint = (v, d, out) => {
    let e = v.edge, li = v.li, s = v.s + d
    for (const q of v.route) { if (s <= e.len) break; s -= e.len; e = q.e; li = q.li }
    const a = e.path.at(s, out), o = offset(v, e, li)
    if (s > e.len) { out.x += Math.sin(a) * (s - e.len); out.y += Math.cos(a) * (s - e.len) }
    out.x += Math.cos(a) * o; out.y -= Math.sin(a) * o
    return a
  }
  let tick = 0, sweep = 0
  const past = [0, 0, 0, 0]
  /** Out of sight, anything that did end up on top of something else is sent somewhere else. */
  const untangle = (cam) => {
    let n = 0
    for (const v of all) {
      if (!v.edge || v.fresh || (cam && Math.hypot(v.x - cam.x, v.z - cam.z) < 45)) continue
      let bad = false
      around(v.x, v.z, v.hl + 0.65, (w) => { if (w !== v && !w.person && !w.fresh && (w.id === undefined || w.id < v.id) && overlap(v, w)) bad = true })
      if (bad) { drop(v); place(v, cam); n++ }
    }
    return n
  }
  const me = { person: true, x: 0, z: 0, a: 0, hl: 0.03, hw: 0.03, v: 0 }
  const parked = parkedVehicles()
  const sim = {
    untangle,
    all,
    parked,
    update(dt, t, cam) {
      if (world.player.active) {
        const p = world.player, ty = p.ride && p.ride !== 'walk' ? FLEET.find((f) => f.id === p.ride) : null
        Object.assign(me, { x: p.x, z: p.z, a: p.a, hl: ty ? ty.len / 2 : 0.03, hw: ty ? ty.wide / 2 : 0.03 })
      }
      rebuild(all, parked, onRoad, world.player.active ? [me] : [])
      // streets far from the camera are worked out four times less often, in turns
      tick = (tick + 1) % 4
      past[tick] = dt
      const long = past[0] + past[1] + past[2] + past[3]
      for (const e of EDGES) {
        const far = cam && Math.abs(e.end.x - cam.x) + Math.abs(e.end.y - cam.z) > 75 + e.len
        e.dt = !far ? dt : e.id % 4 === tick ? long : 0
        if (!e.dt) continue
        for (const l of e.lists) if (l.length) step(l, e, e.dt, t, cam)
        if (e.filter.length) step(e.filter, e, e.dt, t, cam)
      }
      if (cam && (sweep = (sweep + 1) % 90) === 0) untangle(cam)
      for (const v of all) {
        const e = v.edge
        if (!e || !(e.dt || v.fresh)) continue
        const k = 1 - Math.exp(-11 * (e.dt || dt))
        if (v.wait > 25 && !v.seen && cam) { drop(v); place(v, cam); continue }
        const half = v.wb / 2
        const a = lanePoint(v, half, _p)
        if (v.fresh) {
          v.fx = _p.x; v.fz = _p.y; v.bx = _p.x - Math.sin(a) * v.wb; v.bz = _p.y - Math.cos(a) * v.wb
          v.y = e.y; v.fresh = false
        } else if (v.v > 0.004) {
          // the front wheels take the lane, the back wheels are pulled along behind
          v.fx += (_p.x - v.fx) * k; v.fz += (_p.y - v.fz) * k
          const dx = v.fx - v.bx, dz = v.fz - v.bz, l = Math.hypot(dx, dz) || 1
          v.bx = v.fx - (dx / l) * v.wb; v.bz = v.fz - (dz / l) * v.wb
        }
        v.x = (v.fx + v.bx) / 2; v.z = (v.fz + v.bz) / 2
        v.a = Math.atan2(v.fx - v.bx, v.fz - v.bz)
        v.y += (e.y - v.y) * k
      }
    },
  }
  return sim
}

/** Rickshaws, easy bikes and cars standing on the open ground beside the junctions, coaches at the stands. */
export function parkedVehicles() {
  const out = []
  const R = rng(77)
  const tryPut = (id, x, z) => {
    const h = nearestRoad(x, z, 1)
    if (!h || h.d > 4) return
    const type = FLEET.find((f) => f.id === id), b = body(type)
    const L = Math.hypot(h.dirX, h.dirZ) || 1
    const side = Math.sign((x - h.x) * -h.dirZ + (z - h.z) * h.dirX) || 1
    const off = h.seg.r.width / 2 + b.hw + (h.seg.r.cls > 1 ? 0.32 : 0.12) // behind the footpath, never on it
    const px = h.x - (h.dirZ / L) * side * off, pz = h.z + (h.dirX / L) * side * off, a = Math.atan2(h.dirX, h.dirZ) + (side > 0 ? 0 : Math.PI)
    for (const d of [-1, 0, 1]) { // the whole length has to stand clear of walls and roads
      const qx = px + Math.sin(a) * b.hl * d, qz = pz + Math.cos(a) * b.hl * d
      if (solidAt(qx, qz, b.hw + 0.03) || onCarriageway(qx, qz, b.hw + 0.05)) return
    }
    if (out.some((q) => Math.hypot(q.x - px, q.z - pz) < q.hl + b.hl + 0.06)) return
    out.push({ type, ti: FLEET.indexOf(type), ...b, x: px, z: pz, y: 0.004, a, v: 0, odo: 0, color: new THREE.Color(pick(R, type.colors)).multiplyScalar(0.88 + R() * 0.2) })
  }
  for (const m of MORS) for (let i = 0; i < 60 * m.busy; i++) {
    const a = R() * 6.28, d = 1 + R() * 9
    tryPut(R() < 0.5 ? 'easybike' : R() < 0.65 ? 'rickshaw' : R() < 0.7 ? 'motorbike' : 'car', m.pos[0] + Math.cos(a) * d, m.pos[1] + Math.sin(a) * d)
  }
  for (const [x, z] of [...BUS_STOPS, [185, -88], [180, -88], [190, -89]]) for (let i = 0; i < 9; i++) tryPut('bus', x + range(R, -7, 7), z + range(R, -3, 3))
  return out
}

