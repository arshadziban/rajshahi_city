import * as THREE from 'three'
import { rng, fbm3 } from './noise'

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

/** Soft, wispy cloud sprite generated per-pixel from fbm noise (no network assets). */
export function createCloudDataURL() {
  const size = 128
  const c = makeCanvas(size, size)
  const g = c.getContext('2d')
  const img = g.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size - 0.5
      const v = y / size - 0.5
      const d = Math.sqrt(u * u + v * v) * 2
      const n = fbm3(x * 0.045, y * 0.045, 3.7, 5)
      const falloff = Math.max(0, 1 - d)
      const a = Math.max(0, Math.min(1, (n - 0.32) * 2.2)) * Math.pow(falloff, 1.6)
      const i = (y * size + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
      img.data[i + 3] = Math.round(a * 200)
    }
  }
  g.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}

let cloudTexture
/** Cloud sprite as a THREE texture (shared). */
export function getCloudTexture() {
  if (!cloudTexture) {
    cloudTexture = new THREE.TextureLoader().load(createCloudDataURL())
    cloudTexture.colorSpace = THREE.SRGBColorSpace
  }
  return cloudTexture
}

/** Subtle ashlar stone pattern used on castle masonry. */
export function createStoneTexture() {
  const r = rng(7)
  const size = 512
  const c = makeCanvas(size, size)
  const g = c.getContext('2d')
  g.fillStyle = '#bdb4a4'
  g.fillRect(0, 0, size, size)
  const rows = 16
  const rh = size / rows
  for (let row = 0; row < rows; row++) {
    let x = row % 2 ? -r() * 40 : 0
    while (x < size) {
      const w = 40 + r() * 50
      const shade = 175 + Math.floor(r() * 50)
      const warm = Math.floor(r() * 12)
      g.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm / 2)},${shade - 6})`
      g.fillRect(x + 1.5, row * rh + 1.5, w - 3, rh - 3)
      // speckle for weathering
      for (let k = 0; k < 12; k++) {
        g.fillStyle = `rgba(80,70,60,${r() * 0.12})`
        g.fillRect(x + r() * w, row * rh + r() * rh, 2 + r() * 4, 1 + r() * 3)
      }
      x += w
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
