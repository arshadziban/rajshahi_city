import { useEffect, useState } from 'react'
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
      className={`${glass} flex h-10 w-10 items-center justify-center rounded-full text-amber-50/85 transition-all duration-300 hover:border-amber-100/40 hover:text-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60 ${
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

/** Lore card for the selected landmark (side card on desktop, bottom sheet on mobile). */
function InfoPanel() {
  const selected = useStore((s) => s.selected)
  const [shown, setShown] = useState(null)
  useEffect(() => {
    if (selected) setShown(selected)
  }, [selected])
  const loc = shown && locationById(shown)
  const idx = LOCATIONS.findIndex((l) => l.id === shown)
  const go = (d) => actions.select(LOCATIONS[(idx + d + LOCATIONS.length) % LOCATIONS.length].id)

  return (
    <aside
      className={`${glass} pointer-events-auto absolute right-4 bottom-24 left-4 rounded-2xl p-5 transition-all duration-700 sm:left-auto sm:top-1/2 sm:bottom-auto sm:w-[340px] sm:-translate-y-1/2 sm:p-6 ${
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
              {idx + 1} / {LOCATIONS.length}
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
  const selected = useStore((s) => s.selected)
  const [help, setHelp] = useState(true)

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
            <h1 className="text-glow text-lg font-semibold tracking-[0.18em] text-amber-50 sm:text-xl">RAJSHAHI</h1>
            <p className="mt-0.5 text-sm text-amber-50/90 [text-shadow:0_1px_8px_rgba(10,8,30,0.6)]">রাজশাহী, the Silk City</p>
          </header>

          {/* controls */}
          <div className="pointer-events-auto absolute top-5 right-5 flex gap-2 sm:top-7 sm:right-8">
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
            className={`${glass} absolute top-20 right-5 rounded-xl px-4 py-3 text-sm text-amber-50/90 transition-all duration-500 sm:top-24 sm:right-8 ${
              help ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
            }`}
          >
            <ul className="space-y-1">
              <li><span className="text-amber-200/90">Drag</span> — look around</li>
              <li><span className="text-amber-200/90">Scroll / pinch</span> — zoom</li>
              <li><span className="text-amber-200/90">Right-drag / two fingers</span> — pan</li>
              <li className="max-sm:hidden"><span className="text-amber-200/90">W A S D · Q E</span> — glide</li>
              <li><span className="text-amber-200/90">Click a landmark</span> — visit</li>
              <li className="max-sm:hidden"><span className="text-amber-200/90">N</span> — day / night</li>
            </ul>
          </div>

          <InfoPanel />

          {/* map credit (required by the OpenStreetMap licence) */}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="pointer-events-auto absolute right-3 bottom-1 text-[11px] text-amber-50/80 [text-shadow:0_1px_6px_rgba(10,8,30,0.8)] hover:text-amber-50"
          >
            © OpenStreetMap contributors
          </a>

          {/* location navigation */}
          <nav className="pointer-events-auto absolute right-0 bottom-5 left-0 flex justify-center px-4 sm:bottom-7">
            <ul className={`${glass} no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-full p-1.5 lg:max-w-4xl lg:flex-wrap lg:justify-center lg:rounded-3xl`}>
              {LOCATIONS.map((loc) => (
                <li key={loc.id} ref={(el) => {
                  // keep the chosen place in view when the list scrolls (small screens)
                  const ul = el?.parentElement
                  if (ul && selected === loc.id) ul.scrollTo({ left: el.offsetLeft - ul.offsetLeft - (ul.clientWidth - el.clientWidth) / 2, behavior: 'smooth' })
                }}>
                  <button
                    onClick={() => actions.select(loc.id)}
                    onPointerEnter={() => actions.hover(loc.id)}
                    onPointerLeave={() => actions.hover(null)}
                    className={`rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-all duration-300 sm:px-4 ${
                      selected === loc.id ? 'bg-amber-100/90 text-slate-900' : 'text-amber-50/90 hover:bg-white/10 hover:text-amber-50'
                    }`}
                  >
                    {loc.short ?? loc.name}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </div>
  )
}
