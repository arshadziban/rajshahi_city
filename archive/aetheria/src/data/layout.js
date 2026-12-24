import * as THREE from 'three'
import { ISLANDS, ISLETS, RIVER_CURVE, ROADS, BRIDGES, PYLONS } from './world'
import { rimRadiusAt } from '../lib/geometry'
import { rng, pick, range } from '../lib/noise'

/**
 * Deterministic placement of houses and trees across every island.
 * Computed once at module load; components only read the results.
 */

const WALLS = ['#efe6d2', '#f5f0e6', '#e6cfa3', '#e9d2c6', '#d6cfc2', '#f0dcc0']
const ROOFS = ['#b5523b', '#9a3a2f', '#2f6b73', '#34497a', '#c4863a', '#6b3a5e', '#a84a36', '#3f5f8a']

const sample = (curve, n = 60) => curve.getSpacedPoints(n).map((p) => [p.x, p.z])
const riverPts = sample(RIVER_CURVE, 80)
const roadPts = ROADS.flatMap((c) => sample(c, 50))
const pylonPts = PYLONS.map(([x, , z]) => [x, z])
const nearPts = (pts, x, z, d) => pts.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < d * d)

function insideIsland(island, lx, lz, margin) {
  const a = Math.atan2(lz, lx)
  return Math.hypot(lx, lz) < rimRadiusAt(island, a) - margin
}

function scatter({ island, count, rMin, rMax, minDist, seed, avoid, taken, make }) {
  const r = rng(seed)
  const out = []
  const [cx, cy, cz] = island.pos
  for (let tries = 0; tries < count * 40 && out.length < count; tries++) {
    const a = r() * Math.PI * 2
    const rad = Math.sqrt(range(r, rMin * rMin, rMax * rMax))
    const lx = Math.cos(a) * rad
    const lz = Math.sin(a) * rad
    const item = make(r, lx, lz)
    const fp = item.footprint ?? 2
    if (!insideIsland(island, lx, lz, fp + 0.6)) continue
    if (avoid && avoid(lx, lz, fp)) continue
    const x = cx + lx, z = cz + lz
    if (taken.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (minDist + t.fp + fp) ** 2)) continue
    const placed = { ...item, x, y: cy, z, island: island, fp }
    taken.push(placed)
    out.push(placed)
  }
  return out
}

const makeHouse = (faceX, faceZ) => (r, lx, lz) => {
  const w = range(r, 2.6, 4.2)
  const d = range(r, 2.6, 3.8)
  const tall = r() < 0.4
  const h = tall ? range(r, 4.2, 5.6) : range(r, 2.6, 3.6)
  return {
    kind: 'house',
    w, d, h,
    roofH: range(r, 1.6, 2.6),
    rot: Math.atan2(faceX - lx, faceZ - lz) + range(r, -0.15, 0.15),
    wall: pick(r, WALLS),
    roof: pick(r, ROOFS),
    chimney: r() < 0.55,
    footprint: Math.max(w, d) * 0.62,
  }
}

const taken = []
const I = ISLANDS

// Bridge-head clearings
const bridgeHeads = BRIDGES.flatMap((b) => [b.from, b.to])
const nearBridgeHead = (x, z, d = 6) => bridgeHeads.some(([bx, , bz]) => (bx - x) ** 2 + (bz - z) ** 2 < d * d)

export const HOUSES = [
  // Citadel isle: rings of houses around the castle, facing it
  ...scatter({
    island: I.citadel, count: 78, rMin: 20, rMax: 40, minDist: 1.1, seed: 11, taken,
    avoid: (x, z, fp) => nearPts(riverPts, x, z, 3 + fp) || nearPts(roadPts, x, z, 2.2 + fp) || nearBridgeHead(x, z) || nearPts(pylonPts, x, z, 2.5 + fp),
    make: makeHouse(0, 0),
  }),
  // Lanternfall Market: dense lower town around a central plaza
  ...scatter({
    island: I.market, count: 46, rMin: 7.5, rMax: 24, minDist: 0.8, seed: 22, taken,
    avoid: (x, z, fp) => nearBridgeHead(x + I.market.pos[0], z + I.market.pos[2], 5 + fp),
    make: makeHouse(0, 0),
  }),
  // Sky Harbor: a handful of dockside houses (dock faces away from citadel)
  ...scatter({
    island: I.harbor, count: 14, rMin: 6, rMax: 17, minDist: 1, seed: 33, taken,
    avoid: (x, z, fp) => nearBridgeHead(x + I.harbor.pos[0], z + I.harbor.pos[2], 5 + fp) || (x < 2 && z > -2) /* dock + lighthouse quadrant */,
    make: makeHouse(0, 0),
  }),
  // Warden cottages at the Elder Grove edge
  ...scatter({
    island: I.grove, count: 4, rMin: 14, rMax: 19, minDist: 2, seed: 44, taken,
    avoid: (x, z) => nearBridgeHead(x + I.grove.pos[0], z + I.grove.pos[2], 6),
    make: makeHouse(0, 0),
  }),
]

const makeTree = (glowChance) => (r, lx, lz) => {
  const cypress = r() < 0.35
  const s = range(r, 0.8, 1.5)
  const glow = r() < glowChance
  return {
    kind: 'tree',
    type: cypress ? 'cypress' : 'round',
    s,
    glow,
    color: cypress ? pick(r, ['#2f4a2a', '#34512c', '#28402a']) : pick(r, ['#3e6b2e', '#4f7a33', '#5d8a3a', '#7a8f3a', '#8a6a2e']),
    rot: r() * Math.PI * 2,
    footprint: 1.1 * s,
  }
}

export const TREES = [
  ...scatter({
    island: I.citadel, count: 70, rMin: 18, rMax: 41, minDist: 0.4, seed: 101, taken,
    avoid: (x, z, fp) => nearPts(riverPts, x, z, 2 + fp) || nearPts(roadPts, x, z, 1.8 + fp) || nearBridgeHead(x, z, 4) || nearPts(pylonPts, x, z, 2 + fp),
    make: makeTree(0.08),
  }),
  ...scatter({
    island: I.grove, count: 34, rMin: 9, rMax: 22, minDist: 0.6, seed: 102, taken,
    avoid: (x, z) => nearBridgeHead(x + I.grove.pos[0], z + I.grove.pos[2], 4),
    make: makeTree(0.6),
  }),
  ...scatter({ island: I.market, count: 18, rMin: 6, rMax: 25, minDist: 0.4, seed: 103, taken, make: makeTree(0.1),
    avoid: (x, z) => nearBridgeHead(x + I.market.pos[0], z + I.market.pos[2], 4) }),
  ...scatter({ island: I.harbor, count: 14, rMin: 5, rMax: 19, minDist: 0.4, seed: 104, taken, make: makeTree(0.1),
    avoid: (x, z) => nearBridgeHead(x + I.harbor.pos[0], z + I.harbor.pos[2], 4) || (x < 2 && z > -2) }),
  ...scatter({ island: I.spire, count: 12, rMin: 9, rMax: 17, minDist: 0.4, seed: 105, taken, make: makeTree(0.3),
    avoid: (x, z) => nearBridgeHead(x + I.spire.pos[0], z + I.spire.pos[2], 4) }),
]

/** Islet decorations (they bob separately so they're rendered inside each islet). */
export const ISLET_PROPS = ISLETS.map((islet, i) => {
  const r = rng(500 + i)
  return {
    trees: islet.tree ? Array.from({ length: 2 + Math.floor(r() * 2) }, () => ({
      x: range(r, -islet.radius * 0.5, islet.radius * 0.5),
      z: range(r, -islet.radius * 0.5, islet.radius * 0.5),
      s: range(r, 0.9, 1.4),
    })) : [],
    house: islet.house ? { w: 3, d: 3, h: 3.4, roofH: 2, wall: pick(r, WALLS), roof: pick(r, ROOFS) } : null,
  }
})

export const tmpColor = new THREE.Color()
