import MAP from './rajshahi.json'
import { unpack } from '../lib/mapgeo'

/**
 * Rajshahi from T-Badh to the University, built from OpenStreetMap (© OpenStreetMap contributors, ODbL).
 * 1 unit = 10 m, x = east, z = south, origin near 24.3665° N, 88.5915° E.
 */
export const BUILDINGS = MAP.buildings
export const ROADS = MAP.roads.map((r) => ({ cls: r[0], pts: unpack(r, 1) })) // 3 trunk … 0 lane
export const RAILS = MAP.rail.map((r) => unpack(r))
export const PONDS = MAP.ponds.map((r) => unpack(r))
export const PARKS = MAP.parks.map((r) => unpack(r))
export const RIVER = unpack(MAP.river)
export const ISLAND = unpack(MAP.island)
export const TREES = unpack(MAP.trees)
export const WATER_Y = -0.9

/** Landmarks at their real positions; hand-modelled and enlarged so they read from the air. */
export const PLACES = {
  college: { pos: [48.8, 0, 5.4], rot: 2.9 },
  museum: { pos: [9.6, 0, -7], rot: -1.7 },
  station: { pos: [173.3, 0, -94], rot: 0 },
  novo: { pos: [-203, 0, -26], rot: 0.75 },
  kuthi: { pos: [67.2, 0, 49.4], rot: -0.22 },
  dargah: { pos: [25, 0, 38], rot: 0.5 },
  masjid: { pos: [87, 0, 18.4], rot: 0.24 },
  zero: { pos: [85.2, 0, 13.8], rot: -0.5 },
  tbadh: { pos: [-217, 0, 50], rot: 0 },
  garden: { pos: [81, 0, 51], rot: 0.2 },
  ruAdmin: { pos: [468, 0, -20], rot: 0 },
  ruLibrary: { pos: [460.4, 0, -26.5], rot: 0 },
  shabash: { pos: [461.8, 0, -4.9], rot: 0 },
  senate: { pos: [461.8, 0, -9.9], rot: 0 },
  ruMosque: { pos: [485, 0, -6.3], rot: Math.PI / 2 },
  ruMinar: { pos: [489.7, 0, -22.2], rot: -0.35 },
  memory: { pos: [494.7, 0, -17], rot: -0.8 },
  stadium: { pos: [503.4, 0, -45.6], rot: 0 },
  ruetGate: { pos: [379.1, 0, 41.6], rot: 0.47 },
  ruetMinar: { pos: [383.7, 0, 38.4], rot: 0.6 },
  ruetAdmin: { pos: [372.4, 0, 32.5], rot: 0.25 },
}

/** Points of interest: camera framing + story. */
export const LOCATIONS = [
  {
    id: 'zero',
    kind: 'mor',
    name: 'Saheb Bazar Zero Point',
    short: 'Zero Point',
    bn: 'সাহেব বাজার জিরো পয়েন্ট',
    epithet: 'The heart of the city',
    marker: [86, 9, 14],
    target: [86, 0.3, 12.5],
    camera: [93.5, 6, 20.5],
    lore: 'Every road seems to end up here. Shops, billboards and battery rickshaws crowd the crossing from morning until late at night, watched over by the white domes of the Boro Masjid.',
  },
  {
    id: 'college',
    name: 'Rajshahi College',
    bn: 'রাজশাহী কলেজ',
    epithet: 'Founded 1873',
    marker: [48.8, 6, 5.4],
    target: [48.8, 1, 5],
    camera: [55, 8, -10],
    lore: 'One of the oldest colleges in Bangladesh. Its deep red administrative building, raised in 1884, wraps two storeys of white arches around a brick courtyard, with a lily pond behind.',
  },
  {
    id: 'museum',
    name: 'Varendra Research Museum',
    short: 'Varendra Museum',
    bn: 'বরেন্দ্র গবেষণা জাদুঘর',
    epithet: 'Established 1910',
    marker: [9.6, 5.5, -7],
    target: [9.6, 0.8, -7],
    camera: [-7, 8, 2],
    lore: 'Regarded as the oldest museum in Bangladesh. The white hall with its domed corner kiosks keeps sculpture, coins and terracotta from the ancient land of Varendra, and is run by Rajshahi University.',
  },
  {
    id: 'dargah',
    name: 'Shah Makhdum Dargah',
    short: 'Dargah',
    bn: 'শাহ মখদুম দরগাহ',
    epithet: 'Shrine of the saint',
    marker: [25, 5, 38],
    target: [25.5, 0.8, 38.5],
    camera: [36, 7, 52],
    lore: 'The shrine of Shah Makhdum Rupos, the Sufi who helped bring Islam to Varendra. White pointed arches ring the red hall, and pilgrims enter through a bright blue gate.',
  },
  {
    id: 'kuthi',
    name: 'Boro Kuthi & Padma Garden',
    short: 'Padma Garden',
    bn: 'বড়কুঠি ও পদ্মা গার্ডেন',
    epithet: 'By the river',
    marker: [70, 6, 49],
    target: [75.5, 0.5, 50.5],
    camera: [77, 10, 68],
    lore: 'Dutch traders built this riverside house in the eighteenth century, and it later served as the first office of Rajshahi University. Next to it, Padma Garden fills every evening with tea, umbrellas and sunset watchers.',
  },
  {
    id: 'tbadh',
    name: 'T-Badh',
    bn: 'টি-বাঁধ',
    epithet: 'Sunset over the Padma',
    marker: [-216, 5, 54],
    target: [-216, 0, 52],
    camera: [-196, 14, 82],
    lore: 'A T-shaped river groyne built to guard the bank, now one of the city’s favourite places to sit by the water. Country boats wait at its edge to take people out on the Padma.',
  },
  {
    id: 'novo',
    name: 'Novo Theatre',
    bn: 'নভোথিয়েটার',
    epithet: 'Rajshahi’s planetarium',
    marker: [-203, 7.5, -26],
    target: [-202, 1.5, -25],
    camera: [-184, 11, -8],
    lore: 'The city’s planetarium stands beside the central park and zoo. A domed theatre sits above a ring of glass, with a fountain and a model space rocket outside.',
  },
  {
    id: 'station',
    name: 'Rajshahi Railway Station',
    short: 'Railway Station',
    bn: 'রাজশাহী রেলওয়ে স্টেশন',
    epithet: 'Gateway to the north-west',
    marker: [173.3, 7, -94],
    target: [173.3, 1, -94],
    camera: [185, 10, -73],
    lore: 'The city’s main station, known for its sweeping folded roof. Trains leave here for Dhaka, and the headquarters of Bangladesh Railway’s West Zone shares the grounds.',
  },
  {
    id: 'ru',
    name: 'Rajshahi University',
    bn: 'রাজশাহী বিশ্ববিদ্যালয়',
    epithet: 'Founded 1953',
    marker: [468, 5, -20],
    target: [470.5, 0.8, -19],
    camera: [474, 8.5, 0.5],
    lore: 'The second university founded in what was then East Pakistan. The long white administration building looks over a green lawn toward Paris Road, the tree-lined avenue students treat as the signature of the campus, with the brick-panelled central library behind.',
  },
  {
    id: 'shabash',
    name: 'Shabash Bangladesh',
    bn: 'সাবাশ বাংলাদেশ',
    epithet: 'The freedom fighters',
    marker: [461.8, 3.4, -4.9],
    target: [462, 1.1, -5],
    camera: [464, 2.6, 1.8],
    lore: 'Nitun Kundu’s tribute to those who fought in the Liberation War of 1971. The figures stand before a tall white slab pierced by a circle, and the title comes from a poem by Sukanta Bhattacharya.',
  },
  {
    id: 'ruMosque',
    name: 'University Central Mosque',
    short: 'RU Mosque',
    bn: 'রাবি কেন্দ্রীয় মসজিদ',
    epithet: 'The pale blue dome',
    marker: [485, 3.6, -6.3],
    target: [485.6, 0.7, -6.3],
    camera: [496, 5, 0.5],
    lore: 'White arcades edged in pale blue open onto a wide paved forecourt. Behind them a ring of slim columns carries the ribbed dome, with a single slender minaret beside it.',
  },
  {
    id: 'ruMinar',
    name: 'University Shaheed Minar',
    short: 'RU Shaheed Minar',
    bn: 'রাবি শহীদ মিনার',
    epithet: 'In memory of the martyrs',
    marker: [489.7, 3.8, -22.2],
    target: [491, 1, -21.5],
    camera: [487.5, 4.2, -10.5],
    lore: 'White pillars rise from a stepped mound in front of a long mosaic wall. Beside them is the Shaheed Smriti Sangrahashala, set up in 1972 and described as the oldest Liberation War museum in the country.',
  },
  {
    id: 'ruet',
    name: 'RUET',
    bn: 'রুয়েট',
    epithet: 'Engineering & Technology',
    marker: [379.5, 3.2, 41],
    target: [383.2, 0.6, 39.5],
    camera: [387.5, 5, 53],
    lore: 'Rajshahi University of Engineering & Technology began in 1964 as an engineering college and became a university in 2003. Its curved gate opens from the Dhaka road, a short walk from the campus Shaheed Minar.',
  },
]

/** Busy junctions, shown in their own list. */
const MOR_PLACES = [
  { id: 'sonadighi', kind: 'mor', name: 'Sona Dighi Mor', short: 'Sona Dighi', bn: 'সোনাদীঘির মোড়', epithet: 'Books, sweets and tea', marker: [62, 4.5, 1], target: [62, 0.3, 1], camera: [56.4, 4.5, 9.1], lore: 'The crossing beside Rajshahi College where bookshops, sweet shops and tea stalls sit shoulder to shoulder, a few minutes on foot from Zero Point.' },
  { id: 'alupotti', kind: 'mor', name: 'Alupotti Mor', short: 'Alupotti', bn: 'আলুপট্টি মোড়', epithet: 'Banks by the river', marker: [130, 4.5, 33], target: [130, 0.3, 33], camera: [123.2, 5.0, 41.1], lore: 'Banks and restaurants gather around this crossing, where the road from Saheb Bazar meets the river side of the city.' },
  { id: 'cnb', kind: 'mor', name: 'C&B Mor', short: 'C&B Mor', bn: 'সিঅ্যান্ডবি মোড়', epithet: 'The green end of town', marker: [-105, 4.5, -20], target: [-105, 0.3, -20], camera: [-96.9, 5.0, -11.3], lore: 'A calmer, leafier junction to the west of the centre, on the way to the central park and zoo.' },
  { id: 'laxmipur', kind: 'mor', name: 'Laxmipur Mor', short: 'Laxmipur', bn: 'লক্ষ্মীপুর মোড়', epithet: 'The hospital quarter', marker: [-92.3, 4.5, -57.9], target: [-92.3, 0.3, -57.9], camera: [-84.9, 5.0, -49.8], lore: 'Rajshahi Medical College Hospital makes this one of the busiest crossings in the city, ringed by pharmacies, clinics and waiting rickshaws.' },
  { id: 'ghora', kind: 'mor', name: 'Ghora Chattar', short: 'Ghora Chattar', bn: 'ঘোড়া চত্বর', epithet: 'Horse Square', marker: [-51.5, 4.5, -113], target: [-51.5, 0.3, -113], camera: [-44.1, 4.5, -104.9], lore: 'Named for its horse, this junction joins the bypass to the Greater Road. The statue here is a simple stand-in.' },
  { id: 'railgate', kind: 'mor', name: 'Rail Gate', short: 'Rail Gate', bn: 'রেলগেট', epithet: 'The way in and out', marker: [128, 4.5, -88], target: [128, 0.3, -88], camera: [119.9, 5.5, -78.7], lore: 'Easy bikes, coaches and rickshaws all squeeze through here on their way to the station, Naogaon and Chapainawabganj.' },
  { id: 'bhadra', kind: 'mor', name: 'Bhadra Mor', short: 'Bhadra', bn: 'ভদ্রা মোড়', epithet: 'Coach counters', marker: [309, 4.5, -92.5], target: [309, 0.3, -92.5], camera: [300.9, 5.0, -83.8], lore: 'Coach counters line this roundabout, where buses pull in on the road toward Natore and Dhaka.' },
  { id: 'talaimari', kind: 'mor', name: 'Talaimari Mor', short: 'Talaimari', bn: 'তালাইমারী মোড়', epithet: 'Meeting of the highways', marker: [358.5, 4.5, 53.5], target: [358.5, 0.3, 53.5], camera: [351.1, 5.0, 62.2], lore: 'The river road, the Bhadra road and the Dhaka highway meet here, close to both RUET and the university.' },
  { id: 'kazla', kind: 'mor', name: 'Kazla Mor', short: 'Kazla', bn: 'কাজলা মোড়', epithet: 'Student corner', marker: [418.5, 4.5, 23.5], target: [418.5, 0.3, 23.5], camera: [412.3, 4.0, 30.9], lore: 'A student crossing on the Dhaka highway between RUET and Rajshahi University.' },
]
LOCATIONS.push(...MOR_PLACES)

export const OVERVIEW = { camera: [40, 105, 205], target: [10, 0, 8] }
export const locationById = (id) => LOCATIONS.find((l) => l.id === id)
