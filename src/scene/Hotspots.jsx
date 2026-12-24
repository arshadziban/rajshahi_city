import { Html } from '@react-three/drei'
import { LOCATIONS } from '../data/world'
import { actions, useStore } from '../lib/store'

/** Small floating location indicators anchored above each landmark. */
export default function Hotspots() {
  const started = useStore((s) => s.started)
  const selected = useStore((s) => s.selected)
  const hovered = useStore((s) => s.hovered)
  if (!started) return null
  return LOCATIONS.map((loc) => {
    const active = selected === loc.id
    const hot = hovered === loc.id
    return (
      <Html key={loc.id} position={loc.marker} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <button
          onClick={() => actions.select(loc.id)}
          onPointerEnter={() => actions.hover(loc.id)}
          onPointerLeave={() => actions.hover(null)}
          className={`group pointer-events-auto flex flex-col items-center gap-1.5 transition-all duration-500 ${
            active ? 'opacity-0 scale-75' : 'opacity-100'
          }`}
          aria-label={`Explore ${loc.name}`}
        >
          <span
            className={`whitespace-nowrap rounded-full border border-amber-100/20 bg-slate-950/60 px-3 py-1 text-sm font-medium text-amber-50 backdrop-blur-md transition-all duration-300 ${
              hot ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 max-md:opacity-80'
            }`}
          >
            {loc.name}
          </span>
          <span className="relative flex h-4 w-4 items-center justify-center">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-200/40" />
            <span
              className={`relative h-2.5 w-2.5 rotate-45 border border-amber-100 transition-colors ${
                hot ? 'bg-amber-200' : 'bg-amber-300/30'
              } shadow-[0_0_12px_rgba(255,210,140,0.9)]`}
            />
          </span>
        </button>
      </Html>
    )
  })
}
