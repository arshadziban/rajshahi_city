// Turns two Overpass API answers (named places, named roads) into src/data/places.json.
// Usage: node scripts/build-places.mjs places-raw.json roads-raw.json
//   places: nwr["name"][!"highway"](24.342,88.555,24.390,88.660);out center tags;
//   roads:  (way["name"]["highway"](…);node["name"]["highway"](…););out geom;
import fs from 'node:fs'
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')).elements)
// fitted to the city model: 1 unit = 10 m, origin 24.3665 N 88.5915 E
const X = (lon) => (lon - 88.5915) * 111.32 * Math.cos((24.3665 * Math.PI) / 180) * 100
const Z = (lat) => -(lat - 24.3665) * 110.8 * 100
const KEYS = ['amenity', 'healthcare', 'tourism', 'leisure', 'historic', 'railway', 'office', 'shop', 'place', 'natural', 'landuse', 'man_made', 'building']
const bangla = /[\u0980-\u09ff]/
const split = (t) => {
  let en = (t['name:en'] ?? t.name).trim(), bn = t['name:bn'] ?? (bangla.test(t.name) ? t.name : '')
  const m = en.match(/^([^\u0980-\u09ff]+?)[\s,(]*([\u0980-\u09ff].*?)\)?$/)
  if (m) { en = m[1].trim(); bn ||= m[2].trim() }
  if (/[a-z]/i.test(bn)) bn = bn.match(/[\u0980-\u09ff][\u0980-\u09ff\s.,()-]*/)?.[0] ?? '' // drop repeated English
  en = en.replace(/[\s,]+Rajshahi( city)?[\s,]*$/i, '') || en
  return [en.replace(/\s*,\s*/g, ', ').replace(/[,\s]+$/, ''), bn.trim()]
}
const places = [], seen = []
const add = (t, x, z, kind) => {
  if (x < -335 || x > 635 || Math.abs(z) > 200) return
  const [en, bn] = split(t)
  if (en.length < 3 || /^building\s*\d*$/i.test(en)) return
  if (seen.some((s) => s.en === en.toLowerCase() && Math.hypot(s.x - x, s.z - z) < 6)) return
  seen.push({ en: en.toLowerCase(), x, z })
  places.push([en, bn === en ? '' : bn, kind, Math.round(x * 10), Math.round(z * 10)])
}
for (const e of a) {
  const t = e.tags, k = KEYS.find((q) => t[q])
  if (t.boundary) continue
  if (k === 'building' && /house|residential|apartments|detached/.test(t.building)) continue // private homes
  const c = e.center ?? e
  add(t, X(c.lon), Z(c.lat), !k ? 'place' : t[k] === 'yes' ? k : t[k])
}
const roads = new Map()
for (const e of b) {
  if (e.type === 'node') { add(e.tags, X(e.lon), Z(e.lat), e.tags.highway); continue }
  const [en, bn] = split(e.tags)
  if (!roads.has(en)) roads.set(en, { en, bn, lines: [] })
  roads.get(en).lines.push(e.geometry.flatMap((p) => [Math.round(X(p.lon) * 10), Math.round(Z(p.lat) * 10)]))
}
fs.writeFileSync('src/data/places.json', JSON.stringify({ places, roads: [...roads.values()].map((r) => [r.en, r.bn, r.lines]) }))
console.log(places.length, 'places,', roads.size, 'roads')
