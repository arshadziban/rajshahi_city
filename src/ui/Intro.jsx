import { actions, useStore } from '../lib/store'

/** Title card shown over the slowly orbiting city until the user enters. */
export default function Intro() {
  const ready = useStore((s) => s.ready)
  const started = useStore((s) => s.started)
  const visible = ready && !started

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-6 text-center transition-all duration-[1400ms] ${
        visible ? 'opacity-100' : 'opacity-0'
      } ${started ? 'scale-105 blur-sm' : 'scale-100'}`}
    >
      {/* soft vignette behind the title for legibility */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(10,8,30,0.62)_0%,rgba(10,8,30,0.3)_45%,rgba(10,8,30,0)_75%)]" />

      <div className="relative [text-shadow:0_1px_14px_rgba(10,8,30,0.75)]">
        <p className="mb-4 text-sm font-medium text-amber-100/90 sm:text-base">Welcome to the Silk City</p>
        <h1 className="text-glow pl-[0.1em] text-5xl leading-none font-semibold tracking-[0.1em] text-amber-50 sm:text-7xl md:text-8xl">
          RAJSHAHI
        </h1>
        <div className="mx-auto my-5 flex items-center justify-center gap-3 text-amber-200/70">
          <span className="h-px w-12 bg-gradient-to-r from-transparent to-amber-200/70 sm:w-20" />
          <span className="text-xs">✦</span>
          <span className="h-px w-12 bg-gradient-to-l from-transparent to-amber-200/70 sm:w-20" />
        </div>
        <p className="text-xl text-amber-50 sm:text-2xl">রাজশাহী, on the bank of the Padma</p>

        <button
          onClick={actions.start}
          disabled={!visible}
          className="group pointer-events-auto relative mt-10 overflow-hidden rounded-full border border-amber-100/30 bg-white/5 px-9 py-3.5 text-base font-semibold text-amber-50 shadow-[0_0_40px_rgba(255,200,120,0.15)] backdrop-blur-md transition-all duration-500 hover:border-amber-100/60 hover:bg-white/10 hover:shadow-[0_0_60px_rgba(255,200,120,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200/60"
        >
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-amber-100/15 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />
          <span className="relative">Explore city</span>
        </button>
      </div>

      <p className="absolute bottom-8 px-6 text-sm text-amber-50/90 [text-shadow:0_1px_10px_rgba(10,8,30,0.7)]">33,000 real buildings from map data © OpenStreetMap contributors</p>
    </div>
  )
}
