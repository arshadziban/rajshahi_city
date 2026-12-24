import * as THREE from 'three'

/* Signboards, painted into one texture. Shops that are on the map carry their real name;
 * the others get a plain board without a name. Colours and lettering are my own. */
const CW = 384, CH = 48, COLS = 8, W = CW * COLS, BOARD_H = 300
export const BLANKS = 16
const BOARDS = [['পদ্মা নদী', 'রাজশাহী'], ['আমের শহর', 'রাজশাহী'], ['পরিচ্ছন্ন নগরী', 'সবুজ রাজশাহী'], ['রেশমের শহর', 'রাজশাহী']]
const COLORS = [['#b3141c', '#ffffff'], ['#0b5d3b', '#ffe45c'], ['#0f3f8c', '#ffffff'], ['#f2c21a', '#8f0f16'], ['#f4f2ea', '#b3141c'], ['#1b1c20', '#f5c542'], ['#6a1f7a', '#ffffff'], ['#c9541a', '#ffffff'], ['#0d6f7a', '#ffffff'], ['#f4f2ea', '#0f3f8c']]
const BY_KIND = [
  [/pharmacy|hospital|clinic|doctors|dentist|physio|Laboratory|radio/, [['#f7f7f3', '#0a7a45'], ['#0a7a45', '#ffffff'], ['#f7f7f3', '#b3141c'], ['#1257a0', '#ffffff']]],
  [/bank|atm|bureau/, [['#0f3f8c', '#ffffff'], ['#0b5d3b', '#ffffff'], ['#f4f2ea', '#0b5d3b']]],
  [/school|college|university|education|library|kindergarten|dormitory|hostel/, [['#f4f2ea', '#12325f'], ['#12325f', '#ffffff'], ['#5c1a1f', '#ffffff']]],
  [/government|police|townhall|court|post_office|fire/, [['#0b5d3b', '#ffffff'], ['#12325f', '#ffffff']]],
  [/worship|mosque|monastery|church/, [['#0b5d3b', '#ffffff'], ['#f4f2ea', '#0b5d3b']]],
]
const entries = []
const canvas = document.createElement('canvas')
export const signTexture = new THREE.CanvasTexture(canvas)
signTexture.colorSpace = THREE.SRGBColorSpace
signTexture.anisotropy = 8

/** Reserves a board for a mapped place and returns its number. `aspect` = width / height on the wall. */
export const nameSign = ({ name, bn, kind }, aspect) => BLANKS + entries.push({ name, bn, kind, aspect }) - 1
let rows = 0

export function paintSigns() {
  rows = Math.ceil((BLANKS + entries.length) / COLS)
  canvas.width = W; canvas.height = rows * CH + BOARD_H
  const draw = () => {
    const g = canvas.getContext('2d')
    g.textAlign = 'center'; g.textBaseline = 'middle'
    const FONT = '"Hind Siliguri", "Nirmala UI", sans-serif'
    const line = (t, size, max, x, y) => {
      g.font = `600 ${size}px ${FONT}`
      const w = g.measureText(t).width
      if (w > max) g.font = `600 ${(size * max) / w}px ${FONT}`
      g.fillText(t, x, y)
    }
    const cellAt = (i) => [(i % COLS) * CW, Math.floor(i / COLS) * CH]
    for (let i = 0; i < BLANKS; i++) {
      const [x, y] = cellAt(i), [bg, fg] = COLORS[i % COLORS.length]
      g.fillStyle = bg; g.fillRect(x, y, CW, CH)
      g.fillStyle = fg; g.globalAlpha = 0.55; g.fillRect(x, y + CH - 8, CW, 3); if (i % 2) g.fillRect(x, y + 5, CW, 2); g.globalAlpha = 1
    }
    entries.forEach((e, i) => {
      const [x, y] = cellAt(BLANKS + i)
      const set = BY_KIND.find(([re]) => re.test(e.kind))?.[1] ?? COLORS
      const [bg, fg] = set[[...e.name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % set.length]
      g.save()
      g.beginPath(); g.rect(x, y, CW, CH); g.clip()
      g.fillStyle = bg; g.fillRect(x, y, CW, CH)
      // draw in the board's true proportions; the cell is stretched back on the wall
      g.translate(x, y); g.scale(CW / (CH * e.aspect), 1)
      const w = CH * e.aspect
      g.fillStyle = fg
      g.globalAlpha = 0.8; g.fillRect(0, CH - 3, w, 1.5); g.fillRect(0, 1.5, w, 1.5); g.globalAlpha = 1
      if (e.bn && e.name && e.bn !== e.name) { line(e.bn, 27, w * 0.92, w / 2, 19); line(e.name, 13, w * 0.9, w / 2, 38) }
      else line(e.bn || e.name, 27, w * 0.92, w / 2, 25)
      g.restore()
    })
    BOARDS.forEach(([a, b], i) => {
      const w = W / 4, x = i * w, y = rows * CH
      const grd = g.createLinearGradient(x, y, x + w, y + BOARD_H)
      const [p, q] = [['#123f7a', '#f0925a'], ['#f3b21c', '#4d8f2c'], ['#0c6b45', '#8fcf6a'], ['#7b1238', '#e8a13a']][i]
      grd.addColorStop(0, p); grd.addColorStop(1, q)
      g.fillStyle = grd; g.fillRect(x, y, w, BOARD_H)
      g.fillStyle = '#ffffff'; line(a, 120, w * 0.9, x + w / 2, y + 125); line(b, 62, w * 0.8, x + w / 2, y + 232)
    })
    signTexture.needsUpdate = true
  }
  draw()
  document.fonts?.load('600 40px "Hind Siliguri"', 'রাজশাহী').then(draw).catch(() => {})
}

/** Texture window (u, v, width, height) of board k; negative numbers are billboards. */
export const signCell = (k) => {
  const H = rows * CH + BOARD_H
  if (k < 0) return [(-1 - k) / 4, 0, 0.25, BOARD_H / H]
  return [((k % COLS) * CW + 1) / W, 1 - ((Math.floor(k / COLS) + 1) * CH - 1) / H, (CW - 2) / W, (CH - 2) / H]
}
