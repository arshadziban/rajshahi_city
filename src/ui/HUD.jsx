import { useEffect, useState } from 'react'
import CharacterPanel, { Joystick } from './CharacterPanel'
import SearchBar from './SearchBar'
import { LOCATIONS, locationById } from '../data/world'
import { actions, useStore } from '../lib/store'

const glass =
  'border border-amber-50/15 bg-slate-950/55 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.25)]'

function IconButton({ label, onClick, children, active }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`${glass} flex h-9 w-9 items-center sm:h-10 sm:w-10 justify-center rounded-full text-amber-50/85 transition-all duration-300 hover:border-amber-100/40 hover:text-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 ${
        active ? 'border-amber-100/40' : ''
      }`}
    >
      {children}
    </button>
  )
}

const SunIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="12" cy="12" r="4" />
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2
      return <line key={i} x1={12 + Math.cos(a) * 7} y1={12 + Math.sin(a) * 7} x2={12 + Math.cos(a) * 9.5} y2={12 + Math.sin(a) * 9.5} strokeLinecap="round" />
    })}
  </svg>
)
const MoonIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" strokeLinejoin="round" />
  </svg>
)
const HomeIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 6.5 14 12l-2 5.5L10 12z" strokeLinejoin="round" />
  </svg>
)
const InfoIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 8h.01" strokeLinecap="round" />
  </svg>
)

const HandIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 12.5V6.2a1.4 1.4 0 0 1 2.8 0V11m0-5.8a1.4 1.4 0 0 1 2.8 0V11m0-4.6a1.4 1.4 0 0 1 2.8 0V12m0-3.2a1.4 1.4 0 0 1 2.8 0v5.4c0 3.6-2.4 6.3-6 6.3-2.9 0-4.4-1.2-5.8-3.5L5 13.4a1.4 1.4 0 0 1 2.4-1.5l.6.9" />
  </svg>
)
const PersonIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="5" r="2.2" /><path d="M12 8.5v6m0 0-3 6m3-6 3 6M7.5 12l4.5-2.5 4.5 2.5" />
  </svg>
)

/** Lore card for the selected landmark (side card on desktop, bottom sheet on mobile). */
function InfoPanel() {
  const selected = useStore((s) => s.selected)
  const [shown, setShown] = useState(null)
  useEffect(() => {
    if (selected) setShown(selected)
  }, [selected])
  const loc = shown && locationById(shown)
  const list = LOCATIONS.filter((l) => l.kind === loc?.kind)
  const at = list.indexOf(loc)
  const go = (d) => actions.select(list[(at + d + list.length) % list.length].id)

  return (
    <aside
      className={`${glass} pointer-events-auto absolute right-4 bottom-8 left-4 rounded-2xl p-5 transition-all duration-700 sm:left-auto sm:top-1/2 sm:bottom-auto sm:w-[340px] sm:-translate-y-1/2 sm:p-6 ${
        selected ? 'translate-x-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0 sm:translate-x-8 sm:translate-y-[-50%]'
      }`}
      aria-hidden={!selected}
    >
      {loc && (
        <>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-[0.12em] text-amber-200/90 uppercase">{loc.epithet}</p>
              <h2 className="mt-1.5 text-2xl leading-tight font-semibold text-balance text-amber-50 sm:text-[28px]">{loc.name}</h2>
              <p className="mt-1 text-base text-amber-100/90" lang="bn">{loc.bn}</p>
            </div>
            <button
              onClick={() => actions.select(null)}
              className="-mt-1 -mr-1 rounded-full p-1.5 text-amber-50/60 transition hover:text-amber-50"
              aria-label="Close"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="my-4 h-px w-full bg-gradient-to-r from-amber-200/40 via-amber-100/10 to-transparent" />
          <p className="text-base leading-relaxed text-amber-50/90 max-sm:line-clamp-4 max-sm:text-[15px]">{loc.lore}</p>
          <div className="mt-5 flex items-center justify-between text-sm font-medium text-amber-100/90">
            <button onClick={() => go(-1)} className="transition hover:text-amber-50">← Previous</button>
            <span className="text-amber-100/70 tabular-nums">
              {at + 1} / {list.length}
            </span>
            <button onClick={() => go(1)} className="transition hover:text-amber-50">Next →</button>
          </div>
        </>
      )}
    </aside>
  )
}

/** Minimal immersive HUD shown after entering the city. */
export default function HUD() {
  const started = useStore((s) => s.started)
  const night = useStore((s) => s.night)
  const [help, setHelp] = useState(true)
  const mode = useStore((s) => s.mode)
  const hand = useStore((s) => s.hand)
  const editing = useStore((s) => s.editing)
  const walking = mode === 'walk'

  useEffect(() => {
    if (!started) return
    const t = setTimeout(() => setHelp(false), 9000)
    return () => clearTimeout(t)
  }, [started])

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-20 transition-opacity delay-700 duration-[1500ms] ${
        started ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {started && (
        <>
          {/* soft scrim keeps the brand legible over a bright sky */}
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#0a1a3a]/40 to-transparent" />

          {/* brand */}
          <header className="absolute top-5 left-5 sm:top-7 sm:left-8">
            <h1 className="text-glow text-base font-semibold tracking-[0.06em] sm:tracking-[0.18em] text-amber-50 sm:text-xl">RAJSHAHI</h1>
            <p className="mt-0.5 text-sm text-amber-50/90 max-sm:max-w-24 max-sm:text-xs [text-shadow:0_1px_8px_rgba(10,8,30,0.6)]">রাজশাহী, the Silk City</p>
          </header>

          {/* controls */}
          <div className="pointer-events-auto absolute top-5 right-4 flex gap-1 sm:gap-2 sm:top-7 sm:right-8">
            <IconButton label={walking ? 'Change character' : 'Walk as a character (C)'} onClick={() => actions.edit()} active={editing || walking}>
              <PersonIcon />
            </IconButton>
            {!walking && (
              <IconButton label="Hand: drag to move the map (hold Space)" onClick={() => actions.hand()} active={hand}>
                <HandIcon />
              </IconButton>
            )}
            <IconButton label={night ? 'Switch to day (N)' : 'Switch to night (N)'} onClick={actions.toggleNight} active={night}>
              {night ? <SunIcon /> : <MoonIcon />}
            </IconButton>
            <IconButton label="Overview (Esc)" onClick={actions.reset}>
              <HomeIcon />
            </IconButton>
            <IconButton label="Controls" onClick={() => setHelp((h) => !h)} active={help}>
              <InfoIcon />
            </IconButton>
          </div>

          {/* controls help */}
          <div
            className={`${glass} absolute top-36 right-5 lg:top-24 rounded-xl px-4 py-3 text-sm text-amber-50/90 transition-all duration-500 sm:right-8 ${
              help ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
            }`}
          >
            <ul className="space-y-1">
              {(walking
                ? [['W A S D', 'walk'], ['Shift', 'run / go faster'], ['Space', 'jump'], ['Drag', 'look around'], ['Scroll', 'zoom'], ['C / Esc', 'back to the sky']]
                : [['Space + drag', 'pull the map by hand'], ['Drag', 'look around'], ['Scroll / pinch', 'zoom to street level'], ['W A S D, Q E', 'glide'], ['Click', 'name of any spot'], ['/', 'search'], ['C', 'walk as a character'], ['N', 'day / night']]
              ).map(([key, what]) => (
                <li key={key}><span className="text-amber-200/90">{key}</span>: {what}</li>
              ))}
            </ul>
          </div>

          <InfoPanel />
          <CharacterPanel />
          {walking && <Joystick />}

          {/* map credit (required by the OpenStreetMap licence) */}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="pointer-events-auto absolute right-3 bottom-1 text-[11px] text-amber-50/80 [text-shadow:0_1px_6px_rgba(10,8,30,0.8)] hover:text-amber-50"
          >
            © OpenStreetMap contributors · heights: Google Open Buildings (CC BY 4.0)
          </a>

          <SearchBar />
          {walking && (
            <button onClick={actions.fly} className={`${glass} pointer-events-auto absolute bottom-7 left-1/2 -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-medium text-amber-50 hover:border-amber-100/40`}>
              Back to the sky (C)
            </button>
          )}
        </>
      )}
    </div>
  )
}
