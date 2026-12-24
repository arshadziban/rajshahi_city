import { useSyncExternalStore } from 'react'

/**
 * Tiny global store (no extra deps). UI state lives here; per-frame
 * animated values live on the mutable `world` object so React never
 * re-renders on every frame.
 */
let state = {
  ready: false, // scene compiled & first frames rendered
  started: false, // user pressed "Explore City"
  night: false, // day / night target
  selected: null, // id of the focused location
  hovered: null, // id of the hovered building
  resetNonce: 0, // bump to fly back to the overview
  selectNonce: 0, // bump on every selection (re-selecting re-flies)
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
}

export const actions = {
  start: () => setState({ started: true }),
  toggleNight: () => setState((s) => ({ night: !s.night })),
  select: (id) => setState((s) => ({ selected: id, selectNonce: s.selectNonce + 1 })),
  reset: () => setState((s) => ({ selected: null, resetNonce: s.resetNonce + 1 })),
  hover: (id) => setState({ hovered: id }),
}
