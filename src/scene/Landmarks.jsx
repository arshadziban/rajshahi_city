import { useMemo } from 'react'
import * as THREE from 'three'
import { mats } from '../lib/materials'
import { createArchGeometry, createTurnedGeometry, roundedBox } from '../lib/geometry'
import { PLACES } from '../data/world'
import Interactive from './Interactive'

/* Landmarks are authored in metres and scaled into the 1:10 map (plus a little extra presence). */

const matCache = new Map()
const M = (color, o = {}) => {
  const key = color + JSON.stringify(o)
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...o }))
  return matCache.get(key)
}
const geoCache = new Map()
const cached = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make())
  return geoCache.get(key)
}
const arch = (w, h, d) => cached(`a${w}|${h}|${d}`, () => createArchGeometry(w, h, d))
const cyl = (a, b, h, s = 40) => cached(`c${a}|${b}|${h}|${s}`, () => new THREE.CylinderGeometry(a, b, h, s))
const dome = (r) => cached(`d${r}`, () => new THREE.SphereGeometry(r, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2))

const GLASS = M('#27404a', { roughness: 0.15, metalness: 0.4 })
const DARK = M('#2b2622')
const WHITE = M('#f3efe6')

const Box = ({ s, p, c, m, r = 0.15, ...rest }) => (
  <mesh geometry={roundedBox(s[0], s[1], s[2], Math.min(r, ...s.map((v) => v * 0.45)))} material={m ?? M(c)} position={p} castShadow receiveShadow {...rest} />
)
const Part = ({ g, c, m, p, ...rest }) => <mesh geometry={g} material={m ?? M(c)} position={p} castShadow receiveShadow {...rest} />

/** Row of arched openings: surround, dark opening and a warm glow after dusk. */
function Arches({ xs, y, z, w, h, surround = WHITE, open = DARK, rim = 0.45, rotation, position }) {
  return (
    <group rotation={rotation} position={position}>
      {xs.map((x) => (
        <group key={x} position={[x, y, z]}>
          <mesh geometry={arch(w + rim * 2, h + rim, 0.35)} material={surround} position-y={rim / 2} castShadow />
          <mesh geometry={arch(w, h, 0.5)} material={open} />
          <mesh geometry={arch(w * 0.45, h * 0.5, 0.56)} material={mats.window} position-y={-h * 0.08} />
        </group>
      ))}
    </group>
  )
}
const span = (n, step) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step)

export function Site({ at, scale, children }) {
  const { pos, rot } = PLACES[at]
  return <group position={pos} rotation-y={rot} scale={scale * 0.1}>{children}</group>
}

/** Rajshahi College administrative building (1884): red, U-shaped, two storeys of white arches. */
function College() {
  const RED = '#a5333a', GOLD = '#dcb54e'
  const finial = cached('finial', () => createTurnedGeometry([[0.5, 0], [0.55, 0.4], [0.25, 0.7], [0.45, 1.1], [0.12, 1.6], [0, 2]], 16, 16))
  const bands = (w, d, x, z) => (
    <>
      <Box s={[w + 0.7, 0.5, d + 0.7]} p={[x, 5.3, z]} c={GOLD} />
      <Box s={[w + 0.5, 0.35, d + 0.5]} p={[x, 4.75, z]} m={WHITE} />
      <Box s={[w + 1.3, 0.45, d + 1.3]} p={[x, 10.2, z]} m={WHITE} />
      <Box s={[w + 0.3, 1.3, d + 0.3]} p={[x, 11, z]} c={RED} />
      <Box s={[w + 0.7, 0.3, d + 0.7]} p={[x, 11.75, z]} m={WHITE} />
      <Box s={[w + 0.9, 1, d + 0.9]} p={[x, 0.5, z]} c="#8d2a30" />
    </>
  )
  return (
    <Site at="college" scale={1.9}>
      <Box s={[46, 0.3, 40]} p={[0, 0.1, 6]} c="#b0604b" />
      <Box s={[7, 0.36, 22]} p={[0, 0.12, 15]} c="#cfc4b2" />
      {/* arcaded centre */}
      <Box s={[17, 10.5, 9]} p={[0, 5.4, -6]} c={RED} />
      {bands(17, 9, 0, -6)}
      <Arches xs={span(4, 3.9)} y={2.9} z={-1.45} w={2.7} h={3.7} />
      <Arches xs={span(4, 3.9)} y={7.8} z={-1.45} w={2.7} h={3.6} />
      {[-1, 0, 1].map((i) => <Part key={i} g={finial} m={WHITE} p={[i * 2, 11.8, -2.2]} />)}
      {[0, 1, 2].map((i) => <Box key={i} s={[5 - i, 0.35, 3 - i * 0.8]} p={[0, 0.3 + i * 0.33, 0.6 - i * 0.4]} c="#c9b8a4" />)}
      {/* projecting wings */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box s={[9, 10.5, 20]} p={[s * 12.6, 5.4, -1]} c={RED} />
          {bands(9, 20, s * 12.6, -1)}
          <Arches xs={[s * 12.6 - 2, s * 12.6 + 2]} y={2.7} z={9.05} w={1.5} h={2.7} rim={0.4} />
          {[-2, 2].map((x) => (
            <group key={x} position={[s * 12.6 + x, 7.8, 9.05]}>
              <Box s={[2.3, 3.2, 0.3]} m={WHITE} />
              <Box s={[1.5, 2.6, 0.45]} m={DARK} />
              <mesh geometry={roundedBox(0.7, 1.4, 0.55, 0.1)} material={mats.window} />
            </group>
          ))}
          <Arches xs={span(4, 4.4)} y={2.7} z={4.55} w={1.5} h={2.7} rim={0.4} rotation={[0, (s * Math.PI) / 2, 0]} position={[s * 12.6, 0, -1]} />
          <Arches xs={span(4, 4.4)} y={7.7} z={4.55} w={1.5} h={2.8} rim={0.4} rotation={[0, (s * Math.PI) / 2, 0]} position={[s * 12.6, 0, -1]} />
          {/* deep timber eaves over the upper windows */}
          <Box s={[10.6, 0.25, 2.2]} p={[s * 12.6, 9.75, 9.9]} c="#3d3733" rotation-x={0.35} />
          {[-1, 1].map((x) => [-10.5, 8.6].map((z) => <Part key={`${x}${z}`} g={finial} m={WHITE} p={[s * 12.6 + x * 4.1, 11.8, z]} />))}
        </group>
      ))}
    </Site>
  )
}

/** Varendra Research Museum: long white hall, arched windows, domed kiosks on the corners. */
function Museum() {
  const kiosk = cached('kiosk', () => createTurnedGeometry([[1.9, 0], [2, 0.4], [1.7, 0.9], [1.75, 1.7], [2.05, 2.1], [1.85, 2.9], [1.25, 3.7], [0.5, 4.2], [0.35, 4.6], [0, 5.1]], 28, 40))
  const W = M('#f1ede3')
  const pavilion = (x, z) => (
    <group key={`${x}${z}`} position={[x, 0, z]}>
      <Box s={[8, 8.4, 8]} p={[0, 4.2, 0]} m={W} />
      <Box s={[9, 0.6, 9]} p={[0, 8.3, 0]} m={W} />
      <Box s={[8.2, 1, 8.2]} p={[0, 9, 0]} m={W} />
      {[-3, 3].map((a) => [-3, 3].map((b) => <Part key={`${a}${b}`} g={kiosk} m={W} p={[a, 9.3, b]} scale={0.62} />))}
      {[0, 1, 2, 3].map((k) => <Arches key={k} xs={[-1.9, 1.9]} y={3.9} z={4.02} w={1.7} h={3.2} rim={0.55} surround={M('#d8d2c4')} rotation={[0, (k * Math.PI) / 2, 0]} />)}
    </group>
  )
  return (
    <Site at="museum" scale={1.6}>
      <Box s={[58, 0.25, 36]} p={[0, 0.1, 3]} c="#5c8a3a" />
      <Box s={[5, 0.32, 16]} p={[0, 0.12, 14]} c="#c8b79c" />
      <Box s={[42, 7.2, 14]} p={[0, 3.6, 0]} m={W} />
      <Box s={[43, 0.5, 15]} p={[0, 7.1, 0]} m={W} />
      <Box s={[42, 0.8, 14.2]} p={[0, 7.7, 0]} m={W} />
      {[1, -1].map((s) => <Arches key={s} xs={span(10, 3.3).filter((x) => Math.abs(x) > 4)} y={3.6} z={7.02} w={1.7} h={3.4} rim={0.5} surround={M('#d8d2c4')} rotation={[0, s > 0 ? 0 : Math.PI, 0]} />)}
      {[-21, 21].map((x) => [-6, 6].map((z) => pavilion(x, z)))}
      {/* entrance porch */}
      <Box s={[11, 8.6, 5]} p={[0, 4.3, 8.4]} m={W} />
      <Box s={[12, 0.6, 6]} p={[0, 8.6, 8.4]} m={W} />
      <Arches xs={span(3, 3.3)} y={3.4} z={10.95} w={2.2} h={5} rim={0.5} surround={M('#d8d2c4')} />
      <Part g={kiosk} m={W} p={[0, 8.9, 8.4]} scale={1.15} />
      {[-4.6, 4.6].map((x) => <Part key={x} g={kiosk} m={W} p={[x, 8.9, 10]} scale={0.6} />)}
    </Site>
  )
}

/** Folded concrete roof that sweeps up toward both ends of the station. */
function makeStationRoof() {
  const nx = 22, nz = 8, pos = [], idx = []
  for (let i = 0; i <= nx; i++) {
    const u = (i / nx) * 2 - 1
    for (let j = 0; j <= nz; j++) {
      const v = (j / nz) * 2 - 1
      const fold = (i % 2 ? 1 : -1) * 1.1
      pos.push(u * 46, 14 + 7.5 * Math.pow(Math.abs(u), 1.5) + fold * (0.35 + 0.65 * Math.abs(v)) + v * 0.8, v * 24 + (i % 2 ? Math.sign(v) * 2.2 * Math.abs(v) : 0))
      if (i && j) {
        const a = i * (nz + 1) + j, b = a - 1, c = a - nz - 1, d = c - 1
        idx.push(d, c, b, c, a, b)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}

function Station() {
  const roof = useMemo(makeStationRoof, [])
  const CON = M('#cdc8bd', { side: THREE.DoubleSide })
  const BRICK = M('#8d3f30')
  return (
    <Site at="station" scale={1.25}>
      <Box s={[120, 0.3, 46]} p={[0, 0.1, 34]} c="#a9a598" />
      {[-34, 34].map((x) => <Box key={x} s={[34, 0.8, 12]} p={[x, 0.3, 40]} c="#5a8c3c" r={0.4} />)}
      <Box s={[74, 13, 34]} p={[0, 6.5, -2]} m={M('#e9e5da')} />
      <Box s={[26, 12, 1]} p={[-19, 6.6, 15.2]} m={GLASS} />
      <Box s={[26, 12, 1]} p={[19, 6.6, 15.2]} m={GLASS} />
      {span(9, 8.4).map((x) => <Box key={x} s={[1.3, 13.4, 2]} p={[x, 6.7, 15.6]} m={BRICK} />)}
      {span(8, 8.4).map((x) => <mesh key={x} geometry={roundedBox(5, 1.1, 0.4, 0.1)} material={mats.window} position={[x, 8.8, 15.75]} />)}
      <mesh geometry={roof} material={CON} castShadow receiveShadow />
      {/* entrance canopy */}
      <Box s={[32, 1.6, 15]} p={[0, 7.6, 23]} m={CON} />
      {[-13, -4.5, 4.5, 13].map((x) => <Box key={x} s={[1.4, 7, 1.4]} p={[x, 3.5, 28.5]} m={BRICK} />)}
      <mesh geometry={roundedBox(14, 0.7, 0.4, 0.1)} material={mats.lantern} position={[0, 7.6, 30.6]} />
      {/* water tank block */}
      <Box s={[7, 9, 7]} p={[0, 21, -12]} m={M('#dcd8cd')} />
      <Box s={[9, 3, 9]} p={[0, 26, -12]} m={M('#7d9db0')} r={0.8} />
      {/* platforms */}
      {[-40, -58].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <Box s={[190, 1, 8]} p={[0, 0.5, 0]} c="#b7ae9e" />
          <Box s={[176, 0.6, 9]} p={[0, 6.6, 0]} m={CON} />
          {span(12, 14.5).map((x) => <Part key={x} g={cyl(0.7, 0.7, 6, 16)} c="#d9d3c4" p={[x, 3.6, 0]} />)}
          {span(12, 14.5).map((x) => <mesh key={x} geometry={roundedBox(4, 0.2, 0.6, 0.05)} material={mats.window} position={[x + 5, 6.2, 0]} />)}
        </group>
      ))}
    </Site>
  )
}

/** Novo Theatre: planetarium dome over a ring of glass, with fountain and rocket model. */
function Novo() {
  const PALE = M('#e8e8e6', { roughness: 0.5 })
  const nose = cached('nose', () => createTurnedGeometry([[2.1, 0], [2.15, 1], [2.15, 14], [1.7, 17], [0.8, 19.3], [0, 20.4]], 28, 40))
  const booster = cached('booster', () => createTurnedGeometry([[1.1, 0], [0.8, 0.5], [0.8, 11.5], [0.45, 13], [0, 14]], 20, 30))
  return (
    <Site at="novo" scale={1.35}>
      <Part g={cyl(46, 46, 0.4, 96)} c="#c9c2b4" p={[0, 0.1, 4]} />
      <Part g={cyl(27, 27, 12, 96)} m={GLASS} p={[0, 6, -4]} />
      {[4.2, 8.2].map((y) => <Part key={y} g={cyl(27.5, 27.5, 0.8, 96)} m={PALE} p={[0, y, -4]} />)}
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2
        return <Part key={i} g={cyl(0.9, 0.9, 12.6, 20)} m={PALE} p={[Math.cos(a) * 29.6, 6.3, -4 + Math.sin(a) * 29.6]} />
      })}
      {Array.from({ length: 24 }, (_, i) => {
        const a = ((i + 0.5) / 24) * Math.PI * 2
        return <mesh key={i} geometry={roundedBox(3.4, 1.4, 0.3, 0.1)} material={mats.window} position={[Math.cos(a) * 27.2, 6.2, -4 + Math.sin(a) * 27.2]} rotation-y={Math.PI / 2 - a} />
      })}
      <Part g={cyl(32, 31, 1.8, 96)} m={PALE} p={[0, 13, -4]} />
      <Part g={cyl(19, 20, 4, 96)} m={PALE} p={[0, 15.6, -4]} />
      <Part g={dome(17.5)} m={M('#d5dbe0', { roughness: 0.28, metalness: 0.55 })} p={[0, 17, -4]} />
      <Part g={cached('dring', () => new THREE.TorusGeometry(17.7, 0.45, 12, 96).rotateX(Math.PI / 2))} m={PALE} p={[0, 17.4, -4]} />
      {/* fountain */}
      <Part g={cyl(8, 8.4, 1.4, 64)} c="#dcd6c8" p={[-16, 0.7, 36]} />
      <Part g={cyl(7.3, 7.3, 0.2, 64)} m={M('#3a93b5', { roughness: 0.08, metalness: 0.3 })} p={[-16, 1.36, 36]} />
      {[5, 3.4, 1.9].map((r, i) => <Part key={r} g={cached(`ring${r}`, () => new THREE.TorusGeometry(r, 0.14, 10, 56).rotateX(Math.PI / 2))} c="#b8c0c6" p={[-16, 2.6 + i * 2, 36]} />)}
      <Part g={cyl(0.25, 0.35, 8, 14)} c="#b8c0c6" p={[-16, 4, 36]} />
      {/* rocket model */}
      <Box s={[9, 2, 8]} p={[16, 1, 36]} c="#8d9195" />
      <Part g={nose} c="#d9822b" p={[16, 2.6, 36]} />
      {[-3, 3].map((x) => <Part key={x} g={booster} c="#e6e8ea" p={[16 + x, 2.2, 36]} />)}
    </Site>
  )
}

/** Boro Kuthi: weathered Dutch trading house with pilasters and green shutters. */
function Kuthi() {
  const P = M('#c9c3b3', { roughness: 1 }), T = M('#b5ad9b', { roughness: 1 }), GREEN = M('#2f6249')
  const face = (n, step, z, rot) =>
    [2.6, 7.7].map((y) => <Arches key={`${y}${rot}`} xs={span(n, step)} y={y} z={z} w={1.5} h={3} rim={0.35} surround={T} open={GREEN} rotation={[0, rot, 0]} />)
  return (
    <Site at="kuthi" scale={1.7}>
      <Box s={[40, 0.3, 32]} p={[0, 0.1, 2]} c="#7d9a4c" />
      <Box s={[28, 10.4, 19]} p={[0, 5.2, 0]} m={P} />
      <Box s={[29, 0.6, 20]} p={[0, 5.1, 0]} m={T} />
      <Box s={[29.6, 0.7, 20.6]} p={[0, 10.3, 0]} m={T} />
      <Box s={[28.4, 1.1, 19.4]} p={[0, 11, 0]} m={P} />
      <Box s={[10, 3.4, 8]} p={[-6, 12.4, -3]} m={P} />
      {span(7, 4.55).map((x) => [9.65, -9.65].map((z) => <Box key={`${x}${z}`} s={[0.8, 10, 0.5]} p={[x, 5.1, z]} m={T} />))}
      {face(6, 4.55, 9.5, 0)}
      {face(6, 4.55, 9.5, Math.PI)}
      {face(4, 4.4, 14, Math.PI / 2)}
      {face(4, 4.4, 14, -Math.PI / 2)}
      {/* riverside veranda */}
      <Box s={[14, 0.5, 5]} p={[0, 5.4, 12]} m={T} />
      {span(5, 3.2).map((x) => <Part key={x} g={cyl(0.38, 0.45, 5, 18)} m={WHITE} p={[x, 2.7, 13.8]} />)}
    </Site>
  )
}

/** Shah Makhdum Dargah: round red hall ringed with white pointed arches, and the blue gate. */
function Dargah() {
  const ogive = (w, h, d) =>
    cached(`o${w}|${h}`, () => {
      const s = new THREE.Shape()
      s.moveTo(-w / 2, 0)
      s.lineTo(w / 2, 0)
      s.quadraticCurveTo(w / 2, h * 0.62, 0, h)
      s.quadraticCurveTo(-w / 2, h * 0.62, -w / 2, 0)
      return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 16 })
    })
  const BLUE = M('#3f8fd0'), LIME = M('#8fbf4a')
  return (
    <Site at="dargah" scale={1.35}>
      <Part g={cyl(25, 25, 0.4, 80)} c="#e8e2d2" p={[0, 0.1, 0]} />
      <Part g={cyl(13, 13, 7, 80)} c="#c3202f" p={[0, 3.6, 0]} />
      <Part g={cyl(14.4, 14, 0.6, 80)} m={WHITE} p={[0, 7.2, 0]} />
      <Part g={cyl(14.8, 14.6, 0.5, 80)} c="#3f8f6a" p={[0, 7.7, 0]} />
      <Part g={cyl(9, 10, 1.2, 64)} m={WHITE} p={[0, 8.4, 0]} />
      <Part g={dome(7.6)} c="#4f9c78" p={[0, 8.8, 0]} scale={[1, 0.85, 1]} />
      <Part g={cached('dfin', () => createTurnedGeometry([[0.6, 0], [0.3, 0.8], [0.5, 1.4], [0.12, 2.2], [0, 3.4]], 14, 16))} m={mats.gold} p={[0, 15, 0]} />
      {Array.from({ length: 12 }, (_, i) => (
        <group key={i} rotation-y={(i / 12) * Math.PI * 2}>
          <mesh geometry={ogive(5.4, 6.4, 0.5)} material={WHITE} position={[0, 0.3, 12.7]} castShadow />
          <mesh geometry={ogive(3.7, 5, 0.5)} material={DARK} position={[0, 0.3, 12.9]} />
          <mesh geometry={ogive(1.7, 2.8, 0.5)} material={mats.window} position={[0, 0.9, 12.95]} />
        </group>
      ))}
      {/* gate */}
      <group position={[4, 0, 30]}>
        {[-5, 5].map((x) => <Box key={x} s={[2.6, 8, 2.6]} p={[x, 4, 0]} m={BLUE} />)}
        <Box s={[13, 2.6, 2.4]} p={[0, 8.6, 0]} m={BLUE} />
        <Box s={[14.6, 0.7, 3.2]} p={[0, 10.1, 0]} m={WHITE} />
        <Box s={[13.6, 0.4, 2.8]} p={[0, 10.6, 0]} m={LIME} />
        <Box s={[7, 1.2, 0.3]} p={[0, 8.6, 1.3]} c="#e9cf57" />
        {[-10.4, 10.4].map((x) => <Box key={x} s={[8.4, 4, 1.2]} p={[x, 2, 0]} m={BLUE} />)}
        {[-10.4, 10.4].map((x) => <Box key={x} s={[8.6, 0.4, 1.5]} p={[x, 4.1, 0]} m={LIME} />)}
      </group>
    </Site>
  )
}

/** Boro Masjid at Zero Point: white domes on round towers beside a tall minaret. */
function Masjid() {
  const PANEL = M('#7a3f33')
  const tower = (x, z, r, h) => (
    <group key={`${x}${z}`} position={[x, 0, z]}>
      <Part g={cyl(r * 0.92, r * 0.92, h, 36)} m={WHITE} p={[0, h / 2, 0]} />
      <Part g={cyl(r * 1.08, r, 0.6, 36)} m={WHITE} p={[0, h, 0]} />
      <Part g={cached('sph', () => new THREE.SphereGeometry(1, 40, 28))} m={WHITE} p={[0, h + r * 0.72, 0]} scale={r} />
      <Part g={cyl(0.06, 0.12, 2, 10)} m={mats.gold} p={[0, h + r * 1.72 + 0.8, 0]} />
    </group>
  )
  return (
    <Site at="masjid" scale={1.45}>
      <Box s={[27, 11, 22]} p={[0, 5.5, 0]} m={M('#ece8de')} />
      <Box s={[28, 0.7, 23]} p={[0, 11, 0]} m={WHITE} />
      {[0, 1, 2, 3].map((k) => <Arches key={k} xs={span(k % 2 ? 4 : 5, 4.7)} y={2.8} z={k % 2 ? 13.55 : 11.05} w={2.5} h={4.4} surround={PANEL} rim={0.6} rotation={[0, (k * Math.PI) / 2, 0]} />)}
      {[0, 1, 2, 3].map((k) => <Arches key={k} xs={span(k % 2 ? 4 : 5, 4.7)} y={8.2} z={k % 2 ? 13.55 : 11.05} w={2} h={3} surround={PANEL} rim={0.5} rotation={[0, (k * Math.PI) / 2, 0]} />)}
      {tower(-11, 9, 3, 12)}
      {tower(11, 9, 3.4, 15)}
      {tower(11, -8, 2.7, 12)}
      {tower(0, 0, 4.2, 12)}
      <Part g={cyl(1.7, 2, 24, 28)} c="#b9b4aa" p={[-11.5, 12, -9]} />
      {[14, 20, 24].map((y) => <Part key={y} g={cyl(2.6, 2, 0.8, 28)} m={WHITE} p={[-11.5, y, -9]} />)}
      <Part g={dome(2.1)} c="#5b544c" p={[-11.5, 24.4, -9]} />
      <mesh geometry={cyl(1.75, 1.75, 0.5, 28)} material={mats.lantern} position={[-11.5, 21.6, -9]} />
    </Site>
  )
}

/** Zero Point crossing: the big screen on its post, and shopfront billboards. */
function ZeroPoint() {
  return (
    <Site at="zero" scale={1.3}>
      <Part g={cyl(5, 5.3, 0.9, 48)} c="#d9d2c0" p={[0, 0.9, 0]} />
      <Part g={cyl(4.5, 4.5, 0.3, 48)} c="#5a8c3c" p={[0, 1.4, 0]} />
      <Part g={cyl(0.7, 0.9, 13, 20)} c="#8f959b" p={[0, 6.5, 0]} />
      <Box s={[17, 10, 1.4]} p={[0, 17, 0]} c="#d8dade" r={0.4} />
      {[1, -1].map((s) => (
        <group key={s} rotation-y={s > 0 ? 0 : Math.PI}>
          <mesh geometry={roundedBox(15.4, 8.4, 0.2, 0.09)} material={M('#17375e', { emissive: '#2a6fb8', emissiveIntensity: 0.7 })} position={[0, 17, 0.75]} />
          <mesh geometry={cyl(2.4, 2.4, 0.2, 40)} material={M('#e0a13a', { emissive: '#d98a1e', emissiveIntensity: 0.7 })} position={[4, 17.6, 0.85]} rotation-x={Math.PI / 2} />
          {[0, 1, 2].map((i) => <mesh key={i} geometry={roundedBox(6 - i * 1.3, 0.8, 0.2, 0.09)} material={M('#f2f4f7', { emissive: '#dfe8f5', emissiveIntensity: 0.6 })} position={[-3.4 - i * 0.65, 18.6 - i * 1.6, 0.85]} />)}
        </group>
      ))}
    </Site>
  )
}

const UMBRELLAS = ['#d8453e', '#f0b93a', '#2f8f6a', '#3a78c2', '#c94f94', '#ee7d31']
function Umbrella({ p, i, s = 1 }) {
  const top = cached('umb', () => createTurnedGeometry([[1.75, 0], [1.72, 0.08], [1.2, 0.42], [0.5, 0.72], [0, 0.82]], 16, 14))
  return (
    <group position={p} scale={s}>
      <Part g={cyl(0.05, 0.05, 2.5, 8)} m={WHITE} p={[0, 1.25, 0]} />
      <Part g={top} m={M(UMBRELLAS[i % 6], { side: THREE.DoubleSide })} p={[0, 2.2, 0]} />
      <Part g={cyl(0.55, 0.5, 0.75, 14)} c="#e8e4da" p={[0.7, 0.4, 0.3]} />
    </group>
  )
}

/** T-Badh: the T-shaped groyne, its memorial with the red and green ring, and tea umbrellas. */
function TBadh() {
  const half = cached('half', () => new THREE.TorusGeometry(2.1, 0.45, 16, 48, Math.PI))
  const slope = cached('slope', () => {
    const g = new THREE.CylinderGeometry(0.62, 0.95, 1, 4, 1).rotateY(Math.PI / 4)
    const flat = g.toNonIndexed()
    flat.computeVertexNormals()
    return flat
  })
  const STONE = M('#a49b8b', { roughness: 1 })
  return (
    <Site at="tbadh" scale={1}>
      <mesh geometry={slope} material={STONE} position={[0, -6, 34]} scale={[24, 15, 120]} castShadow receiveShadow />
      <mesh geometry={slope} material={STONE} position={[10, -6, 100]} scale={[170, 15, 24]} castShadow receiveShadow />
      <Box s={[17, 0.8, 128]} p={[0, 1.4, 34]} c="#c3a58a" />
      <Box s={[146, 0.8, 16]} p={[10, 1.5, 100]} c="#c3a58a" />
      <group position={[0, 1.8, 66]} scale={2.2} rotation-y={0}>
        {[0, 1, 2].map((i) => <Box key={i} s={[12 - i * 1.4, 0.5, 6 - i]} p={[0, 0.2 + i * 0.45, 0]} c="#7c3a30" />)}
        <Box s={[3.6, 9, 1]} p={[-1.8, 5.6, 0]} c="#9ba3a6" />
        <Box s={[3.6, 8.4, 1]} p={[1.8, 5.3, -0.2]} c="#8d9699" />
        <Part g={half} c="#c8283a" p={[0, 4.6, 0.55]} rotation-z={Math.PI / 2} />
        <Part g={half} c="#1f7a4d" p={[0, 4.6, 0.55]} rotation-z={-Math.PI / 2} />
      </group>
      {span(14, 10).map((x, i) => <Umbrella key={x} i={i} p={[10 + x, 1.9, 100 + (i % 2 ? 4 : -4)]} s={2} />)}
      {span(7, 15).map((z, i) => <Umbrella key={z} i={i + 2} p={[i % 2 ? 6 : -6, 1.8, 20 + z]} s={1.8} />)}
    </Site>
  )
}

/** Padma Garden: brick amphitheatre facing the water, painted walls and cafe umbrellas. */
function Garden() {
  const step = (r, h) =>
    cached(`st${r}`, () => {
      const s = new THREE.Shape()
      s.absarc(0, 0, r + 2.2, 0, Math.PI, false)
      s.absarc(0, 0, r, Math.PI, 0, true)
      return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2)
    })
  return (
    <Site at="garden" scale={1.2}>
      <Part g={cyl(9, 9, 0.5, 64)} c="#cdbf9f" p={[0, 0.25, 0]} />
      {[0, 1, 2, 3, 4].map((i) => <Part key={i} g={step(9 + i * 2.2, 0.8 + i * 0.75)} c={i % 2 ? '#3f86a8' : '#a94a3a'} p={[0, 0, 0]} />)}
      {['#e9d9b0', '#6f4a86', '#cf5a42', '#3f8f8a', '#d9a63a', '#4a6fb0'].map((c, i) => <Box key={c} s={[5.6, 3, 0.6]} p={[(i - 2.5) * 6, 5, -21.5]} c={c} />)}
      {Array.from({ length: 16 }, (_, i) => <Umbrella key={i} i={i} p={[(i % 2 ? 1 : -1) * (24 + (i % 4) * 5), 0.2, 6 - Math.floor(i / 4) * 7 + (i % 3)]} s={1.8} />)}
    </Site>
  )
}

export default function Landmarks() {
  return (
    <>
      <Interactive id="zero"><Masjid /><ZeroPoint /></Interactive>
      <Interactive id="college"><College /></Interactive>
      <Interactive id="museum"><Museum /></Interactive>
      <Interactive id="dargah"><Dargah /></Interactive>
      <Interactive id="kuthi"><Kuthi /><Garden /></Interactive>
      <Interactive id="tbadh"><TBadh /></Interactive>
      <Interactive id="novo"><Novo /></Interactive>
      <Interactive id="station"><Station /></Interactive>
    </>
  )
}
