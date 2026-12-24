import DATA from '../data/places.json'
import { solidAt } from './roads'

/* Which building holds which shop, clinic, bank, school… Names and positions © OpenStreetMap contributors. */
const NOT_A_SIGN = /^(water|suburb|neighbourhood|quarter|square|crossing|city|bus_stop|playground|pitch|park|picnic_site|monument|artwork|station|place|grassland|wetland|aquaculture|garden|parking|traffic_mirror|bench|water_tank|tower|bridge|motorway_junction|swimming_pool|grave_yard|fixme|residential|construction|city_gate|ferry_terminal|military|prison|outpost|stadium)$/

const building = (x, z) => {
  for (let d = 0; d <= 1.6; d += 0.2) for (let i = 0; i < (d ? 12 : 1); i++) {
    const f = solidAt(x + Math.cos(i * 0.5236) * d, z + Math.sin(i * 0.5236) * d, 0.01)
    if (f) return f
  }
  return null
}

/** What the ground floor looks like: 0 grocery, 1 pharmacy / clinic, 2 food, 3 clothes, 4 bank / office, 5 electronics and hardware, 6 institution. */
export const interiorOf = (kind) =>
  /pharmacy|hospital|clinic|doctors|dentist|physio|Laboratory|radio|optician/.test(kind) ? 1
    : /restaurant|cafe|fast_food|food_court|tea|bakery|confectionery|pastry|dairy/.test(kind) ? 2
      : /clothes|tailor|laundry|shoes|jewelry/.test(kind) ? 3
        : /bank|atm|bureau|office|company|telecom|hotel|mall|agent|agency|ngo|research|foundation|supermarket/.test(kind) ? 4
          : /electronics|mobile|computer|appliance|repair|motorcycle|car|furniture|tiles|trade|craft|studio/.test(kind) ? 5
            : /school|college|university|educat|library|worship|mosque|government|police|townhall|court|post_office|dormitory|hostel|museum|building|alternative|monastery|church|theatre|community|centre|political|union|sports|hospice|fire/.test(kind) ? 6 : 0

/** Where each named board ended up, filled in while the buildings are dressed. */
export const SIGN_OF = new Map()
export const signKey = (p) => `${p.name}|${Math.round(p.x * 10)}|${Math.round(p.z * 10)}`
export const SHOPS_AT = new Map()
for (const [name, bn, kind, X, Z] of DATA.places) {
  if (NOT_A_SIGN.test(kind)) continue
  const x = X / 10, z = Z / 10, f = building(x, z)
  if (!f) continue
  if (!SHOPS_AT.has(f)) SHOPS_AT.set(f, [])
  SHOPS_AT.get(f).push({ name, bn, kind, x, z })
}
