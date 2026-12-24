import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mats } from '../lib/materials'
import { createArchGeometry, createGableGeometry, createFoliageGeometry, createTurnedGeometry, roundedBox, addHeightShade } from '../lib/geometry'
import { HOUSES, TREES } from '../data/layout'
import { rng } from '../lib/noise'

const boxGeo = roundedBox(1, 1, 1, 0.045).clone().translate(0, 0.5, 0)
const gableGeo = createGableGeometry()
const winGeo = createArchGeometry(0.5, 0.85, 0.12)
const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 1, 14).translate(0, 0.5, 0)
const roundGeo = createFoliageGeometry(4, 6, 0.32)
const cypressGeo = addHeightShade(createTurnedGeometry([[0, 0], [0.55, 0.03], [0.82, 0.14], [0.78, 0.32], [0.5, 0.62], [0.22, 0.86], [0, 1]], 24, 22), 0, 1, 0.5)
const WARM = new THREE.Color(1, 0.66, 0.3)
const DIM = new THREE.Color(0.07, 0.08, 0.12)

const _m = new THREE.Matrix4()
const _base = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()
const _c = new THREE.Color()
const UP = new THREE.Vector3(0, 1, 0)

/** All houses on all islands: 5 instanced draws total. */
export function Houses({ lots = HOUSES }) {
  const body = useRef()
  const roof = useRef()
  const chim = useRef()
  const win = useRef()
  const plinth = useRef()

  const windowCount = useMemo(() => lots.length * 12, [lots])

  useLayoutEffect(() => {
    const r = rng(9)
    let wi = 0
    let ci = 0
    lots.forEach((h, i) => {
      _q.setFromAxisAngle(UP, h.rot)
      _base.compose(_p.set(h.x, h.y, h.z), _q, _s.set(1, 1, 1))

      _m.compose(_p.set(h.x, h.y - 0.3, h.z), _q, _s.set(h.w, h.h + 0.3, h.d))
      body.current.setMatrixAt(i, _m)
      body.current.setColorAt(i, _c.set(h.wall))

      _m.compose(_p.set(h.x, h.y - 0.3, h.z), _q, _s.set(h.w + 0.18, 1.0, h.d + 0.18))
      plinth.current.setMatrixAt(i, _m)

      _m.compose(_p.set(h.x, h.y + h.h, h.z), _q, _s.set(h.w * 1.14, h.roofH, h.d * 1.12))
      roof.current.setMatrixAt(i, _m)
      roof.current.setColorAt(i, _c.set(h.roof))

      if (h.chimney) {
        _m.makeTranslation(h.w * 0.25, h.h + h.roofH * 0.45, -h.d * 0.2)
        _m.premultiply(_base)
        _m.scale(_s.set(0.45, h.roofH * 0.8, 0.45))
        chim.current.setMatrixAt(ci++, _m)
      }

      // windows: front/back rows, plus side windows on wider houses
      const rows = h.h > 4 ? 2 : 1
      const cols = h.w > 3.3 ? 2 : 1
      for (let row = 0; row < rows; row++) {
        const y = rows === 2 ? (row === 0 ? h.h * 0.3 : h.h * 0.7) : h.h * 0.5
        for (let col = 0; col < cols; col++) {
          const x = cols === 2 ? (col === 0 ? -h.w * 0.24 : h.w * 0.24) : 0
          for (const side of [1, -1]) {
            if (wi >= windowCount) break
            _m.makeTranslation(x, y - 0.4, (side * h.d) / 2)
            _m.premultiply(_base)
            win.current.setMatrixAt(wi, _m)
            win.current.setColorAt(wi, r() < 0.65 ? WARM : DIM)
            wi++
          }
        }
        if (wi < windowCount && h.d > 3.1) {
          _m.makeRotationY(Math.PI / 2).setPosition(h.w / 2, y - 0.4, 0)
          _m.premultiply(_base)
          win.current.setMatrixAt(wi, _m)
          win.current.setColorAt(wi, r() < 0.5 ? WARM : DIM)
          wi++
        }
      }
    })
    win.current.count = wi
    chim.current.count = ci
    for (const m of [body.current, roof.current, chim.current, win.current, plinth.current]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      m.computeBoundingSphere()
    }
  }, [lots, windowCount])

  return (
    <group>
      <instancedMesh ref={body} args={[boxGeo, mats.plaster, lots.length]} castShadow receiveShadow />
      <instancedMesh ref={roof} args={[gableGeo, mats.roof, lots.length]} castShadow receiveShadow />
      <instancedMesh ref={chim} args={[boxGeo, mats.stoneDark, lots.length]} castShadow />
      <instancedMesh ref={plinth} args={[boxGeo, mats.stoneDark, lots.length]} receiveShadow />
      <instancedMesh ref={win} args={[winGeo, mats.window, windowCount]} />
    </group>
  )
}

/** All scattered trees: trunks + round canopies + cypresses (+ glowing variants). */
export function Trees({ items = TREES }) {
  const trunk = useRef()
  const round = useRef()
  const cyp = useRef()
  const glow = useRef()

  useLayoutEffect(() => {
    let ri = 0, ci = 0, gi = 0
    items.forEach((t, i) => {
      const s = t.s
      const trunkH = t.type === 'cypress' ? 1.2 * s : 2.2 * s
      _q.setFromAxisAngle(UP, t.rot)
      _m.compose(_p.set(t.x, t.y, t.z), _q, _s.set(s, trunkH, s))
      trunk.current.setMatrixAt(i, _m)
      if (t.type === 'cypress') {
        _m.compose(_p.set(t.x, t.y + trunkH * 0.6, t.z), _q, _s.set(s * 0.9, 6.5 * s, s * 0.9))
        cyp.current.setMatrixAt(ci, _m)
        cyp.current.setColorAt(ci++, _c.set(t.color))
      } else {
        const target = t.glow ? glow.current : round.current
        const idx = t.glow ? gi : ri
        // two overlapping blobs per canopy
        _m.compose(_p.set(t.x, t.y + trunkH + 0.9 * s, t.z), _q, _s.set(1.9 * s, 1.6 * s, 1.9 * s))
        target.setMatrixAt(idx * 2, _m)
        _m.compose(_p.set(t.x + 0.6 * s, t.y + trunkH + 1.8 * s, t.z - 0.3 * s), _q, _s.set(1.3 * s, 1.2 * s, 1.3 * s))
        target.setMatrixAt(idx * 2 + 1, _m)
        if (!t.glow) {
          round.current.setColorAt(ri * 2, _c.set(t.color))
          round.current.setColorAt(ri * 2 + 1, _c.set(t.color).multiplyScalar(1.12))
          ri++
        } else gi++
      }
    })
    round.current.count = ri * 2
    cyp.current.count = ci
    glow.current.count = gi * 2
    for (const m of [trunk.current, round.current, cyp.current, glow.current]) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      m.computeBoundingSphere()
    }
  }, [items])

  const n = items.length
  return (
    <group>
      <instancedMesh ref={trunk} args={[trunkGeo, mats.bark, n]} castShadow />
      <instancedMesh ref={round} args={[roundGeo, mats.foliage, n * 2]} castShadow receiveShadow />
      <instancedMesh ref={cyp} args={[cypressGeo, mats.foliage, n]} castShadow receiveShadow />
      <instancedMesh ref={glow} args={[roundGeo, mats.glowLeaf, n * 2]} castShadow />
    </group>
  )
}
