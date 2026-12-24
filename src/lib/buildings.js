import * as THREE from 'three'
import { footprints, nearestRoad, MORS } from './roads'
import { FLOOR } from './mapgeo'
import { SHOPS_AT, SIGN_OF, interiorOf, signKey } from './shops'
import { BLANKS, nameSign, paintSigns } from './signs'
import { pick, rng } from './noise'

/* Extrudes the mapped footprints and dresses them like present-day Rajshahi: rendered or bare-brick
 * RCC frames, balconies, stair rooms, unfinished columns, water tanks, shopfronts and glass towers. */
const WALLS = ['#d8cdb4', '#e3dcca', '#c9c4b8', '#b3b0a8', '#dcc3a6', '#cfae95', '#bccab8', '#b2c5cd', '#dccb92', '#e9e5da', '#d2c6ab', '#bab4a8', '#cfa787', '#a3bdb2', '#e2cfc4', '#8f8c86', '#c98d74', '#efece3']
const TOWERS = ['#efece3', '#e6e0d2', '#dccfba', '#d9b9a0', '#e9e5da', '#cfc9bd', '#d6c3b4', '#dfe3e2'] // flats seen in recent aerial views
const BRICK = ['#a65f48', '#b06a50', '#9a5642']
const ROOFS = ['#a6a29a', '#b5b0a6', '#97938c', '#bdb7ab', '#8c8881', '#9c8f82']
const TIN = ['#8d9aa3', '#9a6244', '#7f8b8f', '#b4b9ba', '#80543f']
const GLASSY = ['#8fb0bf', '#7fa3b3', '#9db8b2', '#8aa2bd']
const CLOTH = ['#2f5fa8', '#b5352f', '#2d7a4c', '#d9a02e', '#7d8790', '#c9c3b2', '#8a4a2c']
const CRATES = ['#8a6136', '#b0382f', '#2c5ea6', '#a3834f', '#2f7a4a', '#c7b48b']
const GOODS = ['#d8701f', '#c0a23a', '#7a9a38', '#b5342e', '#e3d6b4', '#6d4a2c', '#5a7f3a']
const PAINTS = ['#e8e3d6', '#8fb6c9', '#c9826a', '#d9c06d', '#9ab58c', '#c7c2b6']

/** Growable typed vertex buffers; plain arrays would be far too big for a whole city. */
class Buffers {
  n = 0
  cap = 1 << 18
  idx = []
  pos = new Float32Array(this.cap * 3); nor = new Int8Array(this.cap * 3); col = new Uint8Array(this.cap * 3); wall = new Float32Array(this.cap * 3)
  put(x, y, z, nx, ny, nz, c, u, h, s) {
    if (this.n === this.cap) {
      this.cap *= 2
      for (const [k, T] of [['pos', Float32Array], ['nor', Int8Array], ['col', Uint8Array], ['wall', Float32Array]]) { const a = new T(this.cap * 3); a.set(this[k]); this[k] = a }
    }
    const i = this.n * 3
    this.pos[i] = x; this.pos[i + 1] = y; this.pos[i + 2] = z
    this.nor[i] = nx * 127; this.nor[i + 1] = ny * 127; this.nor[i + 2] = nz * 127
    this.col[i] = Math.min(255, c.r * 255); this.col[i + 1] = Math.min(255, c.g * 255); this.col[i + 2] = Math.min(255, c.b * 255)
    this.wall[i] = u; this.wall[i + 1] = h; this.wall[i + 2] = s
    return this.n++
  }
  side(p, q, y0, y1, c, s, u = 0, span = 0) {
    const dx = q.x - p.x, dz = q.y - p.y, d = Math.hypot(dx, dz) || 1, l = span || d, nx = dz / d, nz = -dx / d
    const a = this.put(p.x, y0, p.y, nx, 0, nz, c, u, y0, s), e = this.put(q.x, y0, q.y, nx, 0, nz, c, u + l, y0, s)
    const f = this.put(q.x, y1, q.y, nx, 0, nz, c, u + l, y1, s), g = this.put(p.x, y1, p.y, nx, 0, nz, c, u, y1, s)
    this.idx.push(a, f, e, a, g, f)
    return l
  }
  /** Box standing at (x, z): `t` is a unit tangent, hx / hz half sizes along and across it. */
  box(x, z, t, hx, hz, y0, y1, c, under = false) {
    const P = (a, b) => new THREE.Vector2(x + t.x * a * hx - t.y * b * hz, z + t.y * a * hx + t.x * b * hz)
    const R = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)]
    for (let i = 0; i < 4; i++) this.side(R[i], R[(i + 1) % 4], y0, y1, c, -2)
    const b = this.n
    R.forEach((p) => this.put(p.x, y1, p.y, 0, 1, 0, c, 0, 0, -2))
    this.idx.push(b, b + 2, b + 1, b, b + 3, b + 2)
    if (under) {
      const d = this.n
      R.forEach((p) => this.put(p.x, y0, p.y, 0, -1, 0, c, 0, 0, -2))
      this.idx.push(d, d + 1, d + 2, d, d + 2, d + 3)
    }
  }
  /** Thin sloping sheet, seen from both sides (the material is double sided). */
  slab(a, b, c, d, col) {
    const u = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), v = new THREE.Vector3(...d).sub(new THREE.Vector3(...a)), n = u.cross(v).normalize()
    if (n.y < 0) n.negate()
    const i = this.n
    for (const p of [a, b, c, d]) this.put(...p, n.x, n.y, n.z, col, 0, 0, -2)
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    const cut = (a) => a.slice(0, this.n * 3)
    g.setAttribute('position', new THREE.BufferAttribute(cut(this.pos), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(cut(this.nor), 3, true))
    g.setAttribute('color', new THREE.BufferAttribute(cut(this.col), 3, true))
    g.setAttribute('aWall', new THREE.BufferAttribute(cut(this.wall), 3))
    g.setIndex(this.idx)
    return g
  }
}

/** Well-known buildings redrawn from photographs: facade style, colours, podium. Keys are positions in the map file. */
const KNOWN = {
  960: { style: 200, color: '#3fa597', upper: '#4c86c0', podium: 8 }, // City Center: sea-green glass podium, blue glass tower
  14646: { floors: 11, style: 400, color: '#ece9e1', plinth: true }, // Nagar Bhaban: white concrete, ribbon windows, brick base
  14652: { floors: 8, style: 400, color: '#ece9e1', plinth: true },
  17662: { style: 401, color: '#77777a' }, // Theme Omor Plaza: grey panels, upright strips of blue glass
  11343: { floors: 8, style: 402, color: '#d3cfc6' }, // Grand Riverview Hotel: pale ribbed walls, arched windows
}

function dress(list, seed) {
  const B = new Buffers()
  const r = rng(seed)
  const c = new THREE.Color(), d = new THREE.Color()
  const tanks = [], signs = []
  for (const f of list) {
    let { ring } = f
    const cx = ring.reduce((s, p) => s + p.x, 0) / ring.length, cz = ring.reduce((s, p) => s + p.y, 0) / ring.length
    const wide = Math.min(f.x1 - f.x0, f.z1 - f.z0)
    // the wall that faces a street
    let front = null
    const names = SHOPS_AT.get(f) ?? []
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]
      const l = p.distanceTo(q)
      if (l < 0.35) return
      const mx = (p.x + q.x) / 2, mz = (p.y + q.y) / 2
      const h = nearestRoad(mx, mz)
      if (!h) return
      const gap = h.d - h.seg.r.width / 2
      const facing = ((h.x - mx) * (q.y - p.y) - (h.z - mz) * (q.x - p.x)) / l / (h.d || 1)
      const score = h.seg.r.cls * 0.6 - gap + facing
      if (gap > 0.01 && gap < (names.length ? 9 : 1.9) && facing > (names.length ? 0.1 : 0.55) && (!front || score > front.score)) front = { p, q, l, gap, cls: h.seg.r.cls, score }
    })
    const busy = MORS.reduce((m, q) => Math.max(m, q.busy * Math.exp(-Math.hypot(cx - q.pos[0], cz - q.pos[1]) / 13)), 0)
    const shop = !!front && (front.cls >= 1 || busy > 0.35) && (r() < 0.9 || names.length > 0)
    const known = KNOWN[f.id]
    let floors = known?.floors ?? Math.max(1, f.floors)
    // storeys come from measured heights; only the few buildings without one are estimated
    if (!f.measured && shop && wide > 0.6) floors = Math.max(floors, 1 + Math.floor(r() * 2.2))
    const tin = !known && floors === 1 && !shop && r() < 0.5
    const glassy = !known && shop && floors >= 5 && r() < 0.2
    const brick = !known && !shop && !tin && floors < 5 && r() < 0.17
    const H = floors * FLOOR * (0.96 + r() * 0.08)
    f.h = H
    const top = tin ? H : H + 0.1
    // style: 0-59 plaster, 60-79 brick, +100 shopfront, +200 glass
    let style = (brick ? 60 + Math.floor(r() * 20) : Math.floor(r() * 60)) + (glassy ? 200 : shop ? 100 : 0) + r() * 0.98
    c.set(pick(r, glassy ? GLASSY : brick ? BRICK : floors > 5 ? TOWERS : WALLS)).multiplyScalar(0.84 + r() * 0.16)
    if (known) { c.set(known.color); style = known.style + 0.4 }
    let u = 0
    if (known?.upper) { // a wider shopping podium below, the tower set back above it
      const y = known.podium * FLOOR, k = (p) => new THREE.Vector2(cx + (p.x - cx) * 0.86, cz + (p.y - cz) * 0.86)
      const e = new THREE.Color(known.upper), w = new THREE.Color('#dedbd2')
      ring.forEach((p, i) => { u += B.side(p, ring[(i + 1) % ring.length], 0, y, c, style, u) })
      ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; B.side(p, q, y, y + 0.12, w, -2); B.side(k(p), k(q), y, top, e, style, 0) })
      const b0 = B.n
      ring.forEach((p) => B.put(p.x, y + 0.02, p.y, 0, 1, 0, w, 0, 0, -2))
      for (const [i, j, l] of THREE.ShapeUtils.triangulateShape(ring, [])) B.idx.push(b0 + i, b0 + l, b0 + j)
      ring = ring.map(k)
    } else ring.forEach((p, i) => { u += B.side(p, ring[(i + 1) % ring.length], 0, top, c, style, u) })
    if (known?.plinth) ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = p.distanceTo(q) || 1, nx = ((q.y - p.y) / l) * 0.012, nz = (-(q.x - p.x) / l) * 0.012; const o = (v) => new THREE.Vector2(v.x + nx, v.y + nz); B.side(o(p), o(q), 0, 0.2, d.set('#8e3b2c'), 60.3, 0) })
    d.set(pick(r, tin ? TIN : ROOFS)).multiplyScalar(0.88 + r() * 0.2)
    const base = B.n
    ring.forEach((p) => B.put(p.x, H, p.y, 0, 1, 0, d, 0, 0, tin ? -3 : -1))
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring, [])) B.idx.push(base + i, base + k, base + j)
    if (tin) continue

    const e0 = ring[0], e1 = ring[1]
    const t = new THREE.Vector2(e1.x - e0.x, e1.y - e0.y).normalize()
    const inset = (p, k) => new THREE.Vector2(cx + (p.x - cx) * k, cz + (p.y - cz) * k)
    if (floors > 1 && wide > 0.7 && r() < 0.62) { // stair room with a tank on top
      const s = inset(ring[Math.floor(r() * ring.length)], 0.42)
      B.box(s.x, s.y, t, 0.16, 0.13, H, H + 0.27, c)
      B.box(s.x, s.y, t, 0.19, 0.16, H + 0.27, H + 0.295, d)
      if (r() < 0.6) tanks.push([s.x, H + 0.29, s.y])
    } else if (floors > 1 && r() < 0.35) { const s = inset(ring[0], 0.4); tanks.push([s.x, H, s.y]) }
    if (floors < 5 && !glassy && ring.length <= 6 && wide > 0.6 && r() < 0.16) { // columns waiting for the next floor
      d.set('#8f8b84')
      ring.forEach((p) => { const s = inset(p, 0.88); B.box(s.x, s.y, t, 0.015, 0.015, H, H + 0.2, d); B.box(s.x, s.y, t, 0.005, 0.005, H + 0.2, H + 0.32, c.clone().set('#6b3f2b')) })
    }
    if (!front) continue
    const ft = new THREE.Vector2(front.q.x - front.p.x, front.q.y - front.p.y).normalize()
    const n = new THREE.Vector2(ft.y, -ft.x)
    const at = (s, out) => new THREE.Vector2(front.p.x + ft.x * s + n.x * out, front.p.y + ft.y * s + n.y * out)
    // the real names, on the stretch of wall where the map puts them
    const named = new Set()
    if (names.length) {
      const slots = Math.max(1, Math.min(7, Math.floor(front.l / 0.5))), w = front.l / slots, used = []
      for (const p of names) {
        const want = ((p.x - front.p.x) * ft.x + (p.z - front.p.y) * ft.y) / w - 0.5
        let row = 0, i = -1
        for (; row < Math.max(1, floors) && i < 0; row++) {
          const free = [...Array(slots).keys()].filter((q) => !used.includes(row * 10 + q)).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))
          if (free.length) { i = free[0]; break }
        }
        if (i < 0) break
        used.push(row * 10 + i)
        if (!row) named.add(i)
        const sw = Math.min(w * 0.96, 1.1), sh = Math.min(0.135, sw * 0.24)
        const s = at((i + 0.5) * w, row || !shop ? 0.02 : 0.118)
        signs.push({ x: s.x, y: row ? row * (H / floors) + FLOOR * 0.12 : Math.min(H - 0.05, FLOOR * 0.95 + 0.03 + sh / 2), z: s.y, a: Math.atan2(n.x, n.y), w: sw, h: sh, k: nameSign(p, sw / sh) })
        SIGN_OF.set(signKey(p), { x: s.x, z: s.y, y: signs.at(-1).y, nx: n.x, nz: n.y })
        if (!row) { // its own shopfront
          const bays = Math.max(1, Math.round((w * 0.98) / 0.3))
          B.side(at((i + 0.01) * w, 0.006), at((i + 0.99) * w, 0.006), 0, FLOOR * 0.93, c, 300 + interiorOf(p.kind) + 0.01 + r() * 0.95, 0, bays * 0.3)
        }
      }
    }
    if (shop) {
      const m = at(front.l / 2, 0.055)
      d.copy(c).multiplyScalar(0.82)
      B.box(m.x, m.y, ft, front.l / 2, 0.055, FLOOR * 0.95, FLOOR * 0.95 + 0.025, d, true)
      const slots = Math.max(1, Math.min(7, Math.floor(front.l / 0.5))), w = front.l / slots
      const deep = front.gap - (front.cls > 1 ? 0.3 : 0.04) // room between the wall and the footpath
      for (let i = 0; i < slots; i++) {
        const s0 = (i + 0.5) * w
        if (!named.has(i) && r() < 0.8) { const s = at(s0, 0.116); signs.push({ x: s.x, y: FLOOR * 0.95 + 0.07, z: s.y, a: Math.atan2(n.x, n.y), w: w * 0.92, h: 0.085, k: Math.floor(r() * BLANKS) }) }
        if (r() < 0.45) { // cloth awning on two poles
          const reach = Math.min(0.2, Math.max(0.11, deep)), y1 = FLOOR * 0.93, y0 = y1 - 0.055
          d.set(pick(r, CLOTH)).multiplyScalar(0.9)
          const A = at(s0 - w * 0.46, 0.005), D = at(s0 + w * 0.46, 0.005), E = at(s0 + w * 0.46, reach), F = at(s0 - w * 0.46, reach)
          B.slab([A.x, y1, A.y], [D.x, y1, D.y], [E.x, y0, E.y], [F.x, y0, F.y], d)
          B.side(F, E, y0 - 0.018, y0, d, -2)
        }
        if (deep > 0.07 && r() < 0.6) { // goods put out in front of the shop
          const m = 1 + Math.floor(r() * 3)
          for (let j = 0; j < m; j++) {
            const g = at(s0 + (j - (m - 1) / 2) * 0.095, 0.05 + r() * 0.02), tall = 0.03 + r() * 0.05
            B.box(g.x, g.y, ft, 0.04, 0.028, 0, tall, d.set(pick(r, CRATES)))
            B.box(g.x, g.y, ft, 0.035, 0.023, tall, tall + 0.012, d.set(pick(r, GOODS)))
          }
        }
      }
      if (floors > 2 && front.l > 0.8 && r() < 0.2) { const s = at(front.l * (0.2 + r() * 0.6), 0.02); signs.push({ x: s.x, y: FLOOR * (1.6 + Math.floor(r() * (floors - 1.6))), z: s.y, a: Math.atan2(n.x, n.y), w: 0.5, h: 0.12, k: Math.floor(r() * BLANKS) }) }
      if (floors > 2 && front.l > 1.1 && busy > 0.3 && r() < 0.1) { const s = at(front.l / 2, -0.12); signs.push({ x: s.x, y: H + 0.4, z: s.y, a: Math.atan2(n.x, n.y), w: 1.3, h: 0.5, k: -1 - Math.floor(r() * 4), board: true }) }
    }
    if (floors > 1 && !glassy && !known && (front.cls > 0 ? r() < 0.75 : r() < 0.45)) {
      const w = Math.min(front.l * (0.3 + r() * 0.3), 0.95), s0 = w / 2 + (front.l - w) * r()
      d.set(pick(r, PAINTS)).multiplyScalar(0.9)
      for (let k = 1; k < floors; k++) { // balcony slab, railing and side posts
        const y = k * (H / floors), m = at(s0, 0.055), e = at(s0, 0.105)
        B.box(m.x, m.y, ft, w / 2, 0.055, y - 0.015, y + 0.008, c, true)
        B.box(e.x, e.y, ft, w / 2, 0.005, y + 0.03, y + 0.1, d)
      }
    }
  }
  return { geometry: B.geometry(), tanks, signs }
}

const split = [[-Infinity, -60], [-60, 60], [60, 160], [160, 290], [290, 400], [400, Infinity]]
export const DISTRICTS = split.map(([a, b], i) => dress(footprints.filter((f) => f.ring[0].x >= a && f.ring[0].x < b), 2026 + i))
paintSigns()
