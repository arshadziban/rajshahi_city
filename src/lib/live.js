/* Who is where right now: vehicles, parked vehicles, people on the road and you, in one lookup grid.
 * A body is { x, z, a (heading), hl, hw (half length and width), v (speed) }. */
const SIZE = 1.3, N = 1 << 14
const head = new Int32Array(N).fill(-1)
let next = new Int32Array(8192)
let bodies = []
const slot = (i, j) => ((i * 73856093) ^ (j * 19349663)) & (N - 1)

export function rebuild(...lists) {
  head.fill(-1)
  bodies = []
  for (const l of lists) for (const b of l) {
    if (b.edge === null) continue
    const i = bodies.push(b) - 1
    if (i >= next.length) { const n = new Int32Array(next.length * 2); n.set(next); next = n }
    const h = slot(Math.floor(b.x / SIZE), Math.floor(b.z / SIZE))
    next[i] = head[h]; head[h] = i
  }
}
/** Calls fn for every body whose centre is within r. */
export function around(x, z, r, fn) {
  for (let i = Math.floor((x - r) / SIZE); i <= Math.floor((x + r) / SIZE); i++) for (let j = Math.floor((z - r) / SIZE); j <= Math.floor((z + r) / SIZE); j++)
    for (let k = head[slot(i, j)]; k >= 0; k = next[k]) { const b = bodies[k]; if (Math.abs(b.x - x) <= r && Math.abs(b.z - z) <= r) fn(b) }
}
/** The vehicle a person of radius r would bump into at this spot, or null. */
export function vehicleAt(x, z, r, not) {
  let hit = null
  around(x, z, 0.9, (b) => {
    if (b.person || b === not) return
    const dx = x - b.x, dz = z - b.z, s = Math.sin(b.a), c = Math.cos(b.a)
    if (Math.abs(dx * s + dz * c) < b.hl + r && Math.abs(dx * c - dz * s) < b.hw + r) hit = b
  })
  return hit
}
/** People who are on the tarmac at the moment. */
export const onRoad = new Set()
/** Do two bodies overlap by more than `m`? (oriented boxes) */
export function overlap(a, b, m = 0.01) {
  const dx = b.x - a.x, dz = b.z - a.z
  if (dx * dx + dz * dz > (a.hl + b.hl + 0.2) ** 2) return false
  const as = Math.sin(a.a), ac = Math.cos(a.a), bs = Math.sin(b.a), bc = Math.cos(b.a)
  const cs = Math.abs(as * bs + ac * bc), sn = Math.abs(as * bc - ac * bs)
  return Math.abs(dx * as + dz * ac) < a.hl + cs * b.hl + sn * b.hw - m && Math.abs(dx * ac - dz * as) < a.hw + sn * b.hl + cs * b.hw - m
    && Math.abs(dx * bs + dz * bc) < b.hl + cs * a.hl + sn * a.hw - m && Math.abs(dx * bc - dz * bs) < b.hw + sn * a.hl + cs * a.hw - m
}
