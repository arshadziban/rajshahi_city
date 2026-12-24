import { useEffect } from 'react'
import Experience from './scene/Experience'
import LoadingScreen from './ui/LoadingScreen'
import Intro from './ui/Intro'
import HUD from './ui/HUD'
import { actions, getState } from './lib/store'

export default function App() {
  // Global shortcuts: N = day/night, Esc = back to overview
  useEffect(() => {
    const onKey = (e) => {
      if (!getState().started || e.target instanceof HTMLInputElement) return
      if (e.code === 'KeyN') actions.toggleNight()
      if (e.code === 'KeyC') getState().mode === 'walk' ? actions.fly() : actions.edit()
      if (e.code === 'Escape') getState().mode === 'walk' ? actions.fly() : actions.reset()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#07061a] font-sans text-amber-50">
      <div className="absolute inset-0">
        <Experience />
      </div>
      <HUD />
      <Intro />
      <LoadingScreen />
    </main>
  )
}
