import { useEffect, useState } from 'react'
import { useProgress } from '@react-three/drei'
import { useStore } from '../lib/store'
import Sigil from './Sigil'

const PHRASES = [
  'Gathering the clouds',
  'Raising the islands',
  'Weaving the skybridges',
  'Kindling the lanterns',
  'Waking the Elder Tree',
  'Tuning the Crystal Spire',
]

/** Atmospheric loading screen. Progress follows real asset loading and scene readiness. */
export default function LoadingScreen() {
  const ready = useStore((s) => s.ready)
  const { progress: assetProgress } = useProgress()
  const [shown, setShown] = useState(0)
  const [phrase, setPhrase] = useState(0)
  const [gone, setGone] = useState(false)
  const [minTimeDone, setMinTimeDone] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setMinTimeDone(true), 2200)
    const p = setInterval(() => setPhrase((i) => (i + 1) % PHRASES.length), 1100)
    return () => {
      clearTimeout(t)
      clearInterval(p)
    }
  }, [])

  // Ease the displayed progress toward the real target (caps at 92% until ready).
  useEffect(() => {
    let raf
    const loop = () => {
      setShown((s) => {
        const target = ready && minTimeDone ? 100 : Math.min(92, 35 + assetProgress * 0.4 + s * 0.02 + 6)
        return s + (target - s) * 0.06
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [ready, minTimeDone, assetProgress])

  const done = ready && minTimeDone && shown > 99.2
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => setGone(true), 1600)
    return () => clearTimeout(t)
  }, [done])

  if (gone) return null

  return (
    <div
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,#1e1745_0%,#0b0a22_55%,#05040f_100%)] transition-opacity duration-[1500ms] ${
        done ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-live="polite"
    >
      {/* drifting motes */}
      <div className="pointer-events-none absolute inset-0">
        {Array.from({ length: 28 }, (_, i) => (
          <span
            key={i}
            className="absolute h-1 w-1 animate-shimmer rounded-full bg-amber-200/70 shadow-[0_0_8px_rgba(255,220,160,0.9)]"
            style={{
              left: `${(i * 37) % 100}%`,
              top: `${(i * 53) % 100}%`,
              animationDelay: `${(i % 7) * 0.4}s`,
              transform: `scale(${0.5 + (i % 4) * 0.3})`,
            }}
          />
        ))}
      </div>

      <Sigil className="h-36 w-36 sm:h-44 sm:w-44" />

      <h1 className="text-glow mt-10 pl-[0.14em] text-4xl font-semibold tracking-[0.14em] text-amber-50 sm:text-5xl">
        AETHERIA
      </h1>
      <p className="mt-3 h-6 text-base text-amber-100/80 sm:text-lg">
        {PHRASES[phrase]}…
      </p>

      <div className="mt-8 w-56 sm:w-72">
        <div className="relative h-px w-full overflow-hidden bg-amber-100/10">
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-violet-300/60 via-amber-200 to-amber-50 shadow-[0_0_10px_rgba(255,220,160,0.9)]"
            style={{ width: `${shown}%` }}
          />
        </div>
        <div className="mt-3 flex justify-between text-sm text-amber-100/70 tabular-nums">
          <span>Loading</span>
          <span>{Math.round(shown)}%</span>
        </div>
      </div>
    </div>
  )
}
