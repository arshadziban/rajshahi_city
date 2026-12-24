import { useRef, useState } from 'react'
import { LOOKS } from '../lib/people'
import { actions, useStore, world } from '../lib/store'

const RIDES = [['walk', 'পায়ে হেঁটে'], ['bicycle', 'সাইকেল'], ['motorbike', 'বাইক'], ['rickshaw', 'রিকশা'], ['easybike', 'অটো']]
const COLORS = ['#f2f0e8', '#2f6fb0', '#b3262b', '#1f7a4d', '#e0a13a', '#6a3f8c', '#d86f8a', '#20242c']

const Chip = ({ on, children, ...p }) => (
  <button {...p} aria-pressed={on} className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${on ? 'bg-amber-100/90 text-slate-900' : 'bg-white/8 text-amber-50/90 hover:bg-white/15'}`}>{children}</button>
)
const Swatches = ({ label, value, onPick }) => (
  <div>
    <p className="mb-2 text-sm text-amber-50/75">{label}</p>
    <div className="flex gap-2">
      {COLORS.map((c) => (
        <button key={c} aria-label={`${label} ${c}`} aria-pressed={value === c} onClick={() => onPick(c)} style={{ background: c }} className={`h-7 w-7 rounded-full border transition ${value === c ? 'border-amber-100 ring-2 ring-amber-200/70' : 'border-white/25 hover:scale-110'}`} />
      ))}
    </div>
  </div>
)

/** Choose who you are before stepping into the street. */
export default function CharacterPanel() {
  const open = useStore((s) => s.editing)
  const me = useStore((s) => s.character)
  const walking = useStore((s) => s.mode === 'walk')
  if (!open) return null
  return (
    <section lang="bn" aria-label="চরিত্র" className="pointer-events-auto absolute top-36 left-4 z-10 max-h-[calc(100%-13rem)] w-[min(350px,calc(100%-2rem))] space-y-4 overflow-y-auto rounded-2xl border border-amber-50/15 bg-slate-950/80 p-5 text-amber-50 backdrop-blur-xl sm:left-8 lg:top-24">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">তোমার চরিত্র</h2>
        <button onClick={() => actions.edit(false)} aria-label="Close" className="px-2 text-xl text-amber-50/70 hover:text-amber-50">×</button>
      </div>
      <label className="block text-sm text-amber-50/75">
        নাম
        <input value={me.name} maxLength={24} onChange={(e) => actions.character({ name: e.target.value })} className="mt-1.5 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-base text-amber-50 outline-none focus:border-amber-200/60" />
      </label>
      <div>
        <p className="mb-2 text-sm text-amber-50/75">পোশাক</p>
        <div className="flex flex-wrap gap-1.5">{LOOKS.map((l) => <Chip key={l.id} on={me.look === l.id} onClick={() => actions.character({ look: l.id })}>{l.name}</Chip>)}</div>
      </div>
      <Swatches label="উপরের রং" value={me.top} onPick={(top) => actions.character({ top })} />
      <Swatches label="নিচের রং" value={me.bottom} onPick={(bottom) => actions.character({ bottom })} />
      <div>
        <p className="mb-2 text-sm text-amber-50/75">কীভাবে ঘুরবে</p>
        <div className="flex flex-wrap gap-1.5">{RIDES.map(([id, n]) => <Chip key={id} on={me.ride === id} onClick={() => actions.character({ ride: id })}>{n}</Chip>)}</div>
      </div>
      <button onClick={walking ? () => actions.edit(false) : actions.walk} className="w-full rounded-full bg-amber-100 py-2.5 text-base font-semibold text-slate-900 transition hover:bg-white">{walking ? 'ঠিক আছে' : 'রাস্তায় নামো'}</button>
    </section>
  )
}

/** Thumb stick for touch screens. */
export function Joystick() {
  const base = useRef()
  const [pos, setPos] = useState([0, 0])
  const set = (x, y) => { setPos([x, y]); world.stick.x = x; world.stick.y = y }
  const drag = (e) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const b = base.current.getBoundingClientRect()
    const x = (e.clientX - b.left - b.width / 2) / (b.width / 2), y = (e.clientY - b.top - b.height / 2) / (b.height / 2)
    const l = Math.max(1, Math.hypot(x, y))
    set(x / l, y / l)
  }
  return (
    <div
      ref={base}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e) }}
      onPointerMove={drag}
      onPointerUp={() => set(0, 0)}
      onPointerCancel={() => set(0, 0)}
      className="pointer-events-auto absolute bottom-24 left-6 hidden h-28 w-28 touch-none rounded-full border border-amber-50/25 bg-slate-950/40 pointer-coarse:block"
    >
      <span className="absolute top-1/2 left-1/2 h-11 w-11 rounded-full bg-amber-100/80" style={{ transform: `translate(calc(-50% + ${pos[0] * 34}px), calc(-50% + ${pos[1] * 34}px))` }} />
    </div>
  )
}
