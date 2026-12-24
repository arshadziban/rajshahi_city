import * as THREE from 'three'
import { rimRadiusAt } from '../lib/geometry'

/** Floating islands. `pos` is the centre of the grassy top surface. */
export const ISLANDS = {
  citadel: { pos: [0, 0, 0], radius: 42, depth: 58, seed: 1 },
  grove: { pos: [-100, 14, -45], radius: 23, depth: 36, seed: 7 },
  spire: { pos: [92, 26, -62], radius: 17, depth: 32, seed: 13 },
  market: { pos: [72, -8, 74], radius: 25, depth: 34, seed: 21 },
  harbor: { pos: [-80, -4, 80], radius: 19, depth: 30, seed: 33 },
}

/** Small decorative islets drifting between the main isles. */
export const ISLETS = [
  { pos: [-40, 30, -95], radius: 7, depth: 12, seed: 101, tree: true },
  { pos: [40, 42, -110], radius: 5, depth: 9, seed: 102 },
  { pos: [130, 8, 10], radius: 8, depth: 14, seed: 103, tree: true },
  { pos: [-140, -10, 20], radius: 6, depth: 11, seed: 104, house: true },
  { pos: [10, -20, 120], radius: 7, depth: 12, seed: 105, tree: true },
  { pos: [-25, 55, 60], radius: 4, depth: 8, seed: 106 },
  { pos: [150, 40, -100], radius: 5, depth: 10, seed: 107 },
  { pos: [-150, 35, -110], radius: 6, depth: 11, seed: 108, tree: true },
  { pos: [100, -25, 140], radius: 5, depth: 9, seed: 109 },
  { pos: [-120, 20, 140], radius: 4, depth: 8, seed: 110 },
]

/** Point on an island rim facing another point (for bridges). */
export function rimPoint(island, toward, inset = 0.95) {
  const [cx, cy, cz] = island.pos
  const a = Math.atan2(toward[2] - cz, toward[0] - cx)
  const r = rimRadiusAt(island, a) * inset
  return [cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r]
}

const I = ISLANDS
export const BRIDGES = [
  { from: rimPoint(I.citadel, I.grove.pos), to: rimPoint(I.grove, I.citadel.pos), arch: 7 },
  { from: rimPoint(I.citadel, I.spire.pos), to: rimPoint(I.spire, I.citadel.pos), arch: 6 },
  { from: rimPoint(I.citadel, I.market.pos), to: rimPoint(I.market, I.citadel.pos), arch: 5 },
  { from: rimPoint(I.citadel, I.harbor.pos), to: rimPoint(I.harbor, I.citadel.pos), arch: 6 },
]

/** River across the citadel isle, ending at Silverveil Falls. */
export const FALLS_ANGLE = Math.atan2(39.4, -16) // direction the river leaves the isle
export const FALLS_RADIUS = rimRadiusAt(ISLANDS.citadel, FALLS_ANGLE)
export const FALLS_POINT = [Math.cos(FALLS_ANGLE) * FALLS_RADIUS, 0, Math.sin(FALLS_ANGLE) * FALLS_RADIUS]
export const RIVER_CURVE = new THREE.CatmullRomCurve3(
  [
    [-7.5, 0, 16.4],
    [-11, 0, 21.5],
    [-8, 0, 28],
    [-12, 0, 33.5],
    [FALLS_POINT[0] * 0.93, 0, FALLS_POINT[2] * 0.93],
    [FALLS_POINT[0] + Math.cos(FALLS_ANGLE) * 0.6, 0, FALLS_POINT[2] + Math.sin(FALLS_ANGLE) * 0.6],
  ].map((p) => new THREE.Vector3(...p)),
)

/** Crystal pylons on the citadel isle. */
export const PYLONS = [
  [-3.8, 0, 20.5],
  [3.8, 0, 20.5],
  [-30, 0, -10],
  [26, 0, -24],
]

/** Cobblestone roads from the castle to each bridge head, plus the gate road. */
const GATE_ROAD = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 18), new THREE.Vector3(1, 0, 26), new THREE.Vector3(5, 0, 35)])
export const ROADS = [GATE_ROAD, ...BRIDGES.map((b) => {
  const [x, , z] = b.from
  const a = Math.atan2(z, x)
  const start = new THREE.Vector3(Math.cos(a) * 16.5, 0, Math.sin(a) * 16.5)
  const end = new THREE.Vector3(x, 0, z)
  const mid = start.clone().lerp(end, 0.5)
  mid.add(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(2.5))
  return new THREE.CatmullRomCurve3([start, mid, end])
})]

/** Points of interest: camera framing + lore. */
export const LOCATIONS = [
  {
    id: 'citadel',
    name: 'The Citadel of Aether',
    epithet: 'Seat of the Cloud Throne',
    marker: [0, 62, 0],
    target: [0, 18, 0],
    camera: [48, 34, 58],
    lore:
      'Raised by the first skywrights a thousand winters ago, the Citadel anchors every isle of Aetheria. Its great spire hums with the same aether that keeps the kingdom aloft, and its windows never all go dark.',
  },
  {
    id: 'grove',
    name: 'The Elder Grove',
    epithet: 'Where the Old Tree Dreams',
    marker: [-100, 52, -45],
    target: [-100, 26, -45],
    camera: [-66, 40, -14],
    lore:
      'The Elder Tree is older than the kingdom itself. Its leaves drink starlight and give it back at dusk, and the wardens say its roots are what bind the grove to the sky.',
  },
  {
    id: 'spire',
    name: 'The Crystal Spire',
    epithet: 'Heart of the Aether',
    marker: [92, 88, -62],
    target: [92, 54, -62],
    camera: [142, 66, -12],
    lore:
      'A single crystal, grown over a hundred years, turns slowly above the spire. It gathers the aether winds and sends the light skyward. When it falters, every isle drops a hand-span closer to the clouds.',
  },
  {
    id: 'market',
    name: 'Lanternfall Market',
    epithet: 'The Lower Town',
    marker: [72, 22, 74],
    target: [72, -2, 74],
    camera: [106, 18, 112],
    lore:
      'Crowded rooftops and lantern-strung lanes where traders from the far mountains sell their goods. When the lanterns are lit at dusk the whole isle glows like a dropped ember.',
  },
  {
    id: 'harbor',
    name: 'Sky Harbor',
    epithet: 'Gate of the Winds',
    marker: [-80, 30, 80],
    target: [-84, 4, 84],
    camera: [-120, 22, 120],
    lore:
      'Airships from the six winds dock here beneath the lighthouse of Halveth, whose beam has guided sky-sailors home through every storm for three hundred years.',
  },
  {
    id: 'falls',
    name: 'Silverveil Falls',
    epithet: 'The Endless Descent',
    marker: [-17, 10, 42],
    target: [-17, -16, 42],
    camera: [-60, -6, 92],
    lore:
      'The river Aelune rises at the Citadel walls and pours off the world’s edge into the cloud sea. No one has ever found where the water lands.',
  },
]

export const OVERVIEW = { camera: [26, 104, 262], target: [0, 4, 8] }
export const locationById = (id) => LOCATIONS.find((l) => l.id === id)
