import DATA from '../data/places.json'
import { LOCATIONS } from '../data/world'
import { nearestRoad, solidAt } from './roads'
import { SIGN_OF, signKey } from './shops'

/* Every named place and road in the city (© OpenStreetMap contributors), with search and "what is here?". */
const KIND = {
  university: 'বিশ্ববিদ্যালয়', college: 'কলেজ', school: 'স্কুল', kindergarten: 'স্কুল', hospital: 'হাসপাতাল', clinic: 'ক্লিনিক', pharmacy: 'ফার্মেসি', doctors: 'ডাক্তার', dentist: 'ডাক্তার',
  place_of_worship: 'উপাসনালয়', mosque: 'মসজিদ', bank: 'ব্যাংক', atm: 'এটিএম', restaurant: 'রেস্তোরাঁ', fast_food: 'খাবারের দোকান', food_court: 'খাবারের দোকান', cafe: 'ক্যাফে', hotel: 'হোটেল', hostel: 'হোস্টেল', guest_house: 'গেস্ট হাউস', dormitory: 'হল / ছাত্রাবাস',
  police: 'পুলিশ', fire_station: 'ফায়ার সার্ভিস', post_office: 'ডাকঘর', library: 'লাইব্রেরি', marketplace: 'বাজার', mall: 'মার্কেট', supermarket: 'সুপারমার্কেট', fuel: 'পেট্রল পাম্প', bus_station: 'বাসস্ট্যান্ড', bus_stop: 'বাসস্টপ', station: 'রেলস্টেশন',
  park: 'পার্ক', garden: 'বাগান', playground: 'মাঠ', pitch: 'মাঠ', stadium: 'স্টেডিয়াম', picnic_site: 'বেড়ানোর জায়গা', attraction: 'দর্শনীয় স্থান', zoo: 'চিড়িয়াখানা', theme_park: 'পার্ক', museum: 'জাদুঘর', monument: 'স্মৃতিস্তম্ভ', memorial: 'স্মৃতিস্তম্ভ', artwork: 'ভাস্কর্য',
  water: 'পুকুর / জলাশয়', suburb: 'এলাকা', neighbourhood: 'এলাকা', quarter: 'এলাকা', square: 'মোড়', crossing: 'মোড়', traffic_signals: 'মোড়', government: 'সরকারি অফিস', townhall: 'সরকারি অফিস', courthouse: 'আদালত', prison: 'কারাগার', community_centre: 'কমিউনিটি সেন্টার', ferry_terminal: 'ঘাট',
  road: 'রাস্তা', mor: 'মোড়', landmark: 'দর্শনীয় স্থান', office: 'অফিস', company: 'অফিস', building: 'ভবন', place: 'জায়গা', shop: 'দোকান',
}
const SHOPS = /clothes|convenience|tea|furniture|books|bakery|computer|jewelry|electronics|mobile|hairdresser|repair|shop|goods|wares|tailor|optic|cosmetic|shoes|car|motor/
export const seenFrom = (a, b) => open(b, a)
export const kindName = (k) => KIND[k] ?? (SHOPS.test(k) ? 'দোকান' : 'জায়গা')

const RANK = [
  [1, /^(university|hospital|station|stadium|zoo|suburb|townhall|museum|bus_station|theme_park)$/],
  [2, /^(college|school|place_of_worship|mosque|marketplace|mall|park|monument|memorial|neighbourhood|quarter|square|crossing|police|courthouse|library|hotel|government|fuel|attraction|picnic_site|dormitory|post_office|fire_station|prison|water|playground)$/],
]
const rank = (k) => RANK.find(([, re]) => re.test(k))?.[0] ?? 3

/* ——— Matching: Bangla and English spellings meet in one consonant skeleton ——— */
const WORDS = { হাসপাতাল: 'hospital', মেডিকেল: 'medical', মসজিদ: 'masjid', মন্দির: 'mandir', স্কুল: 'school', বিদ্যালয়: 'school', বিশ্ববিদ্যালয়: 'university', কলেজ: 'college', ব্যাংক: 'bank', ফার্মেসি: 'pharmacy', ফার্মেসী: 'pharmacy', থানা: 'police', পুলিশ: 'police', বাজার: 'bazar', রোড: 'road', সড়ক: 'road', রাস্তা: 'road', মোড়: 'mor', মোড: 'mor', স্টেশন: 'station', রেলস্টেশন: 'railway station', পার্ক: 'park', রেস্টুরেন্ট: 'restaurant', রেস্তোরাঁ: 'restaurant', হোটেল: 'hotel', ঘাট: 'ghat', চিড়িয়াখানা: 'zoo', জাদুঘর: 'museum', ক্লিনিক: 'clinic', লাইব্রেরি: 'library', গেট: 'gate', মার্কেট: 'market', স্টেডিয়াম: 'stadium', মাঠ: 'field', হল: 'hall', রাজশাহী: 'rajshahi', কোর্ট: 'court', আদালত: 'court', ডাকঘর: 'post office', বাস: 'bus', রুয়েট: 'ruet', রাবি: 'rajshahi university' }
const LETTERS = { ক: 'k', খ: 'k', গ: 'g', ঘ: 'g', ঙ: 'n', চ: 'c', ছ: 'c', জ: 'j', ঝ: 'j', ঞ: 'n', ট: 't', ঠ: 't', ড: 'd', ঢ: 'd', ণ: 'n', ত: 't', থ: 't', দ: 'd', ধ: 'd', ন: 'n', প: 'p', ফ: 'f', ব: 'b', ভ: 'b', ম: 'm', য: 'j', র: 'r', ল: 'l', শ: 's', ষ: 's', স: 's', '\u09dc': 'r', '\u09dd': 'r', '\u09ce': 't', '\u0982': 'n' }
const clean = (t) => t.normalize('NFC').replace(/\u09a1\u09bc/g, '\u09dc').replace(/\u09a2\u09bc/g, '\u09dd').replace(/\u09af\u09bc/g, '\u09df').toLowerCase()
const ENTRIES = Object.entries(WORDS).map(([k, v]) => [clean(k), v])
const lookup = new Map(ENTRIES)
export const skeleton = (s) =>
  clean(s).split(/[\s,.()/&-]+/).filter(Boolean).map((w) => {
    const known = lookup.get(w) ?? w
    return [...known].map((c) => LETTERS[c] ?? c).join('')
      .replace(/ks[h]?m|x/g, (m) => (m === 'x' ? 'ks' : 'ksm')).replace(/kkh/g, 'ks').replace(/ph/g, 'f').replace(/[vw]/g, 'b').replace(/[zy]/g, (c) => (c === 'z' ? 'j' : '')).replace(/q/g, 'k')
      .replace(/([bcdgjkpst])h/g, '$1').replace(/ck/g, 'k').replace(/[aeiouh\u0980-\u09ff]/g, '').replace(/ng/g, 'n').replace(/(.)\1+/g, '$1')
  }).filter(Boolean).join(' ')

const entry = (o) => ({ ...o, text: clean(`${o.name} ${o.bn}`), skel: ` ${skeleton(o.name)} ${skeleton(o.bn || '')}`, type: kindName(o.kind) })
const height = (x, z) => solidAt(x, z, 0.02)?.h ?? 0
const curated = LOCATIONS.map((l) => entry({ id: l.id, name: l.name, bn: l.bn, kind: l.kind === 'mor' ? 'mor' : 'landmark', x: l.marker[0], y: l.marker[1], z: l.marker[2], rank: 0 }))
const named = DATA.places
  .map(([name, bn, kind, x, z], i) => entry({ id: `p${i}`, name, bn, kind, x: x / 10, z: z / 10, y: height(x / 10, z / 10) + 0.12, rank: rank(kind) }))
  .filter((p) => !curated.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 6 && skeleton(p.name).split(' ').every((w) => c.skel.includes(w)))) // already a main entry
const roads = DATA.roads.map(([name, bn, lines], i) => {
  const long = lines.reduce((a, b) => (b.length > a.length ? b : a))
  const m = Math.floor(long.length / 4) * 2
  const e = entry({ id: `r${i}`, name, bn, kind: 'road', x: long[m] / 10, z: long[m + 1] / 10, y: 0.15, rank: 9 })
  return Object.assign(e, { lines })
}).filter((r) => r.x > -335 && r.x < 635 && Math.abs(r.z) < 200)
/** Everything that gets a floating label, most important first. */
export const LABELS = [...curated, ...named].sort((a, b) => a.rank - b.rank)
const ALL = [...LABELS, ...roads]

/** A viewpoint in the street, looking at the front of a place. `k` steps further back on narrow screens. */
export function frontOf(p, k = 1) {
  let f = null
  for (let d = 0; d < 1 && !f; d += 0.2) for (let i = 0; i < 8 && !f; i++) f = solidAt(p.x + Math.cos(i * 0.785) * d, p.z + Math.sin(i * 0.785) * d, 0.02)
  if (p.kind === 'road' || p.type === 'রাস্তা') f = null
  const h = nearestRoad(p.x, p.z)
  if (!f) {
    const l = h ? Math.hypot(h.dirX, h.dirZ) || 1 : 1
    const [dx, dz] = !h ? [0, 1] : h.d < h.seg.r.width / 2 + 0.2 ? [h.dirX / l, h.dirZ / l] : [(h.x - p.x) / h.d, (h.z - p.z) / h.d]
    for (let y = 1.2; y < 7; y += 0.5) for (const s of [1, -1]) {
      const c = [p.x + dx * 3.2 * k * s, y, p.z + dz * 3.2 * k * s]
      if (open(c, [p.x, 0.3, p.z])) return { camera: c, target: [p.x, 0.2, p.z] }
    }
    return { camera: [p.x + dx * 3, 7, p.z + dz * 3], target: [p.x, 0, p.z] }
  }
  const cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2
  const road = nearestRoad(p.x, p.z) ?? nearestRoad(cx, cz)
  // the shop's own bit of the wall, seen square on
  let best = null
  f.ring.forEach((a, i) => {
    const b = f.ring[(i + 1) % f.ring.length], l = a.distanceTo(b)
    if (l < 0.3) return
    const nx = (b.y - a.y) / l, nz = -(b.x - a.x) / l
    const t = Math.min(0.85, Math.max(0.15, ((p.x - a.x) * (b.x - a.x) + (p.z - a.y) * (b.y - a.y)) / (l * l)))
    const x = a.x + (b.x - a.x) * t, z = a.y + (b.y - a.y) * t
    const r = nearestRoad(x, z) ?? road
    const score = r ? r.d + (1 - ((r.x - x) * nx + (r.z - z) * nz) / (r.d || 1)) * 0.8 - Math.min(l, 2) * 0.2 - r.seg.r.cls * 0.15 : 9 - l
    if (!best || score < best.score) best = { x, z, nx, nz, score }
  })
  const board = SIGN_OF.get(signKey(p))
  if (board) best = board
  const H = board ? Math.min(f.h, board.y * 2 + 0.25) : f.h
  const reach = Math.min(9, Math.max(1.5, H * 1.35)) * k
  for (let up = 0; up < 9; up += 0.5) for (const d of [1, 0.8, 0.62]) for (const turn of [0.35, -0.35, 0, 0.7, -0.7]) {
    const c = Math.cos(turn), s = Math.sin(turn), nx = best.nx * c - best.nz * s, nz = best.nx * s + best.nz * c
    const cam = [best.x + nx * reach * d, Math.max(0.42, H * 0.5 + 0.25) + up, best.z + nz * reach * d]
    if (open(cam, [best.x + best.nx * 0.04, 0.2, best.z + best.nz * 0.04])) return { camera: cam, target: [best.x, H * 0.42, best.z] }
  }
  return { camera: [best.x + best.nx * 3, H + 5, best.z + best.nz * 3], target: [best.x, H * 0.4, best.z] }
}
/** The given viewpoint, or the nearest one from which the junction itself is not hidden by real buildings. */
export function clearView(camera, target) {
  const dx = camera[0] - target[0], dz = camera[2] - target[2], R = Math.hypot(dx, dz, camera[1]), az = Math.atan2(dx, dz), el = Math.asin(camera[1] / R)
  const spots = [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].filter(([x, z]) => !solidAt(target[0] + x, target[2] + z))
  let best = null
  for (let e = el; e < 1.35; e += 0.1) for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 2.6, -2.6, 3.14]) {
    const c = [target[0] + Math.sin(az + turn) * Math.cos(e) * R, Math.sin(e) * R, target[2] + Math.cos(az + turn) * Math.cos(e) * R]
    const seen = spots.filter(([x, z]) => open(c, [target[0] + x, 0.25, target[2] + z])).length / (spots.length || 1)
    const score = seen * 3 - (e - el) * 1.6 - Math.abs(turn) * 0.12
    if (!best || score > best.score) best = { score, c }
  }
  return best.c
}
/** Nothing built between the two points? */
function open(a, b) {
  const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 0.12)
  for (let i = 0; i <= n; i++) { const t = i / n; if (solidAt(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t, i ? 0.01 : 0.15, a[1] + (b[1] - a[1]) * t)) return false }
  return true
}

export function search(query, n = 8) {
  const q = clean(query).trim()
  if (!q) return []
  const words = q.split(/\s+/), sk = skeleton(q).split(' ').filter(Boolean)
  const hits = []
  for (const p of ALL) {
    let s = 0
    if (p.text.startsWith(q)) s = 100
    else if (words.every((w) => p.text.includes(w))) s = 70 + (p.text.includes(` ${q}`) ? 10 : 0)
    else if (sk.length && sk.join('').length > 1 && sk.every((w) => p.skel.includes(` ${w}`))) s = 45 + sk.join('').length
    else if (sk.length && sk.join('').length > 3 && p.skel.replace(/ /g, '').includes(sk.join(''))) s = 35
    else if (p.type.includes(q)) s = 25
    if (s) hits.push([s - p.rank * 2 - p.name.length * 0.05, p])
  }
  return hits.sort((a, b) => b[0] - a[0]).slice(0, n).map((h) => h[1])
}

const roadAt = (x, z) => {
  let best = null, bd = 1.3
  for (const r of roads) for (const l of r.lines) for (let i = 0; i < l.length - 2; i += 2) {
    const ax = l[i] / 10, az = l[i + 1] / 10, dx = l[i + 2] / 10 - ax, dz = l[i + 3] / 10 - az
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    const d = Math.hypot(ax + dx * t - x, az + dz * t - z)
    if (d < bd) { bd = d; best = r }
  }
  return best
}
/** What is at this spot? Exact name if the map has one, otherwise the nearest road, place or area. */
export function whatIsHere(x, y, z) {
  const f = solidAt(x, z, 0.02)
  const onRoad = nearestRoad(x, z)
  let near = null, nd = Infinity, area = null, ad = 45
  for (const p of LABELS) {
    const d = Math.hypot(p.x - x, p.z - z)
    if (f && d < 12 && solidAt(p.x, p.z, 0.02) === f) return { ...p, x, y, z, exact: true }
    if (/suburb|neighbourhood|quarter/.test(p.kind)) { if (d < ad) { ad = d; area = p } } else if (d < nd) { nd = d; near = p }
  }
  const base = { id: 'spot', x, y, z, area }
  if (!f && onRoad && onRoad.d < onRoad.seg.r.width / 2 + 0.1) {
    const r = roadAt(x, z)
    if (r) return { ...base, name: r.name, bn: r.bn, type: 'রাস্তা', exact: true, near }
    return { ...base, name: '', bn: onRoad.seg.r.cls ? 'রাস্তা' : 'গলি', type: 'ম্যাপে নাম নেই', near }
  }
  if (nd < 1.6) return { ...near, x, y, z, exact: true, area }
  return { ...base, name: '', bn: f ? 'ভবন' : 'খোলা জায়গা', type: 'ম্যাপে নাম নেই', near }
}
