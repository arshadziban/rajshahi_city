import { useSyncExternalStore } from 'react'

/**
 * Tiny global store (no extra deps). UI state lives here; per-frame
 * animated values live on the mutable `world` object so React never
 * re-renders on every frame.
 */
const DEFAULT_CHARACTER = { name: 'আমি', look: 'shirt', top: '#2f6fb0', bottom: '#20242c', ride: 'walk' }
function loadCharacter() {
  try { return { ...DEFAULT_CHARACTER, ...JSON.parse(localStorage.getItem('rajshahi-character')) } } catch { return DEFAULT_CHARACTER }
}

let state = {
  ready: false, // scene compiled & first frames rendered
  started: false, // user pressed "Explore City"
  night: false, // day / night target
  selected: null, // id of the focused location
  hovered: null, // id of the hovered building
  resetNonce: 0, // bump to fly back to the overview
  selectNonce: 0, // bump on every selection (re-selecting re-flies)
  place: null, // searched or clicked spot, shown with a pin
  placeNonce: 0, // bump to fly to the spot
  mode: 'fly', // 'fly' = free camera, 'walk' = you are a person in the street
  hand: false, // hand tool: dragging moves the map (Space, or the button)
  editing: false, // character panel open
  character: loadCharacter(),
}

const listeners = new Set()

export function getState() {
  return state
}

export function setState(partial) {
  const next = typeof partial === 'function' ? partial(state) : partial
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useStore(selector) {
  return useSyncExternalStore(subscribe, () => selector(state))
}

/** Values animated every frame (read inside useFrame). */
export const world = {
  night: 0, // 0 = day, 1 = night (smoothed)
  player: { active: false, x: 0, z: 0, y: 0, a: 0 }, // your character, read by traffic and camera
  stick: { x: 0, y: 0 }, // on-screen joystick
}

export const actions = {
  start: () => setState({ started: true }),
  toggleNight: () => setState((s) => ({ night: !s.night })),
  select: (id) => setState((s) => ({ selected: id, place: null, mode: id ? 'fly' : s.mode, editing: false, selectNonce: s.selectNonce + 1 })),
  reset: () => setState((s) => ({ selected: null, place: null, mode: 'fly', editing: false, resetNonce: s.resetNonce + 1 })),
  place: (place, fly = false) => setState((s) => ({ place, selected: null, ...(fly && { mode: 'fly', editing: false, placeNonce: s.placeNonce + 1 }) })),
  walk: () => setState({ mode: 'walk', selected: null, editing: false, hand: false }),
  fly: () => setState({ mode: 'fly' }),
  edit: (on) => setState((s) => ({ editing: on ?? !s.editing, selected: null })),
  hand: (on) => setState((s) => ({ hand: on ?? !s.hand })),
  character: (c) => setState((s) => {
    const character = { ...s.character, ...c }
    try { localStorage.setItem('rajshahi-character', JSON.stringify(character)) } catch { /* private mode */ }
    return { character }
  }),
  hover: (id) => setState({ hovered: id }),
}
