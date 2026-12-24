import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { LABELS, seenFrom } from '../lib/places'
import { actions, getState, useStore } from '../lib/store'

const POOL = 44
const REACH = [420, 210, 62, 24] // how far away each rank is still named
const DOT = { mor: '#f5b43c', landmark: '#f08a4b', hospital: '#ef5350', clinic: '#ef5350', pharmacy: '#ef5350', park: '#5fbf6a', garden: '#5fbf6a', playground: '#5fbf6a', water: '#4aa8e0', restaurant: '#f08a4b', cafe: '#f08a4b', fast_food: '#f08a4b', school: '#a98be8', college: '#a98be8', university: '#a98be8', bank: '#5b9bea', place_of_worship: '#45b8ac', mosque: '#45b8ac' }
const _v = new THREE.Vector3()

/** Names on the map, thinned out so they never overlap, like a street map. */
export default function Labels() {
  const { gl, camera, size } = useThree()
  const started = useStore((s) => s.started)
  const layer = useRef(null)
  const slots = useMemo(() => Array.from({ length: POOL }, () => ({ p: null, el: null })), [])
  const last = useRef(0)

  useEffect(() => {
    const div = document.createElement('div')
    div.className = 'absolute inset-0 overflow-hidden pointer-events-none'
    for (const s of slots) {
      const b = document.createElement('button')
      b.className = 'map-label'
      b.tabIndex = -1
      b.append(document.createElement('i'), document.createElement('span'))
      b.onclick = () => s.p && (s.p.rank === 0 ? actions.select(s.p.id) : actions.place({ ...s.p, exact: true }, true))
      s.el = b
      div.append(b)
    }
    gl.domElement.parentElement.append(div)
    layer.current = div
    return () => div.remove()
  }, [gl, slots])

  useFrame(({ clock }) => {
    if (!layer.current) return
    layer.current.style.display = started ? '' : 'none'
    if (!started) return
    const { mode, selected, place } = getState()
    const project = (p) => {
      _v.set(p.x, p.y, p.z).project(camera)
      return _v.z < 1 && Math.abs(_v.x) < 0.98 && Math.abs(_v.y) < 0.96 ? [(_v.x * 0.5 + 0.5) * size.width, (0.5 - _v.y * 0.5) * size.height] : null
    }
    if (clock.elapsedTime - last.current > 0.25) {
      last.current = clock.elapsedTime
      const taken = [[0, 0, size.width, 84]]
      const keep = new Set(slots.map((s) => s.p))
      const chosen = []
      const near = []
      for (const p of LABELS) {
        const d = Math.hypot(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z)
        const reach = mode === 'walk' ? [30, 16, 9, 6][p.rank] : REACH[p.rank]
        if (d < reach && p.id !== selected && p.id !== place?.id) near.push([p.rank * 1000 + d - (keep.has(p) ? 25 : 0), p])
      }
      near.sort((a, b) => a[0] - b[0])
      for (const [, p] of near) {
        if (chosen.length === POOL) break
        const at = project(p)
        if (!at) continue
        const w = Math.min(190, (p.bn || p.name).length * 7.4 + 30) / 2
        const box = [at[0] - w, at[1] - 26, at[0] + w, at[1] + 4]
        if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue
        if (camera.position.y < 6 && !seenFrom(camera.position.toArray(), [p.x, p.y + 0.05, p.z])) continue // behind a building
        taken.push(box)
        chosen.push(p)
      }
      const set = new Set(chosen)
      for (const s of slots) if (s.p && !set.delete(s.p)) s.p = null
      for (const p of set) {
        const s = slots.find((q) => !q.p)
        s.p = p
        s.el.children[1].textContent = p.bn || p.name
        s.el.children[0].style.background = DOT[p.kind] ?? '#d8d3c4'
        s.el.dataset.rank = p.rank
      }
    }
    for (const s of slots) {
      const at = s.p && project(s.p)
      s.el.style.visibility = at ? 'visible' : 'hidden'
      if (at) s.el.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px) translate(-50%, -100%)`
    }
  })
  return <PlacePin />
}

/** Pin and card for a searched or clicked spot. */
function PlacePin() {
  const p = useStore((s) => s.place)
  const mode = useStore((s) => s.mode)
  if (!p) return null
  return (
    <Html position={[p.x, p.y, p.z]} zIndexRange={[30, 25]} style={{ pointerEvents: 'none' }}>
      <div lang="bn" className="absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center">
        <div className="pointer-events-auto relative w-max max-w-[270px] min-w-[170px] rounded-xl bg-white px-4 py-3 text-slate-900 shadow-xl select-text">
          <button onClick={() => actions.place(null)} aria-label="Close" className="absolute top-1.5 right-2 text-lg leading-none text-slate-500 hover:text-slate-900">×</button>
          <p className="pr-5 text-base leading-snug font-semibold">{p.bn || p.name}</p>
          {p.bn && p.name && <p className="text-sm text-slate-600">{p.name}</p>}
          <p className="mt-0.5 text-sm text-slate-600">{p.type}{p.area && p.area.id !== p.id ? `, ${p.area.bn || p.area.name}` : ''}</p>
          {!p.exact && p.near && <p className="mt-1 text-sm text-slate-700">কাছে: {p.near.bn || p.near.name}</p>}
          {mode === 'fly' && (
            <div className="mt-2 flex gap-2">
              <button onClick={() => actions.place(p, true)} className="rounded-full bg-slate-900 px-3 py-1 text-sm font-medium text-white hover:bg-slate-700">সামনে যাও</button>
              <button onClick={actions.walk} className="rounded-full border border-slate-400 px-3 py-1 text-sm font-medium text-slate-900 hover:bg-slate-100">এখানে হাঁটো</button>
            </div>
          )}
        </div>
        <svg viewBox="0 0 28 38" className="-mt-px h-9 w-7 drop-shadow-lg"><path d="M14 37C14 37 26 22 26 13A12 12 0 1 0 2 13C2 22 14 37 14 37Z" fill="#e23d32" stroke="#fff" strokeWidth="1.5" /><circle cx="14" cy="13" r="4.5" fill="#fff" /></svg>
      </div>
    </Html>
  )
}
