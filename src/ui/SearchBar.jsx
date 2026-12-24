import { useEffect, useMemo, useRef, useState } from 'react'
import { search } from '../lib/places'
import { actions } from '../lib/store'

/** Search every named place and road, in Bangla or English, and fly there. */
export default function SearchBar() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const input = useRef()
  const hits = useMemo(() => search(q), [q])
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); input.current.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const go = (p) => {
    if (!p) return
    setQ(p.bn || p.name)
    setOpen(false)
    input.current.blur()
    if (p.rank === 0) actions.select(p.id)
    else actions.place({ ...p, exact: true }, true)
  }
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(hits.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') go(hits[at])
    else if (e.key === 'Escape') input.current.blur()
  }
  return (
    <div className="pointer-events-auto absolute top-20 right-4 left-4 z-30 sm:right-8 sm:left-8 lg:top-7 lg:right-auto lg:left-1/2 lg:w-[400px] lg:-translate-x-1/2" role="search">
      <div className="flex items-center gap-2 rounded-full bg-white px-4 text-slate-900 shadow-xl focus-within:ring-2 focus-within:ring-amber-400">
        <svg viewBox="0 0 24 24" className="h-5 w-5 flex-none text-slate-500" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <input
          ref={input}
          value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true) }}
          onFocus={(e) => { setOpen(true); e.target.select() }}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          placeholder="রাজশাহীর জায়গা খোঁজো"
          aria-label="রাজশাহীর জায়গা খোঁজো"
          role="combobox" aria-expanded={open && !!q} aria-controls="places" aria-autocomplete="list" aria-activedescendant={open && hits[at] ? `hit-${at}` : undefined}
          className="h-11 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-slate-500 select-text"
        />
        {q && <button onMouseDown={(e) => e.preventDefault()} onClick={() => { setQ(''); actions.place(null); input.current.focus() }} aria-label="Clear" className="text-xl leading-none text-slate-500 hover:text-slate-900">×</button>}
      </div>
      {open && q.trim() && (
        <ul id="places" role="listbox" className="mt-2 max-h-[60vh] overflow-y-auto rounded-2xl bg-white py-2 text-slate-900 shadow-xl">
          {hits.map((p, i) => (
            <li key={p.id} id={`hit-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setAt(i)} onClick={() => go(p)} className={`cursor-pointer px-4 py-2 ${i === at ? 'bg-slate-100' : ''}`}>
              <span className="block truncate text-base font-medium">{p.bn || p.name}</span>
              <span className="block truncate text-sm text-slate-600">{p.type}{p.bn ? `, ${p.name}` : ''}</span>
            </li>
          ))}
          {!hits.length && <li className="px-4 py-2 text-base text-slate-600">এই নামে কিছু পাওয়া যায়নি। অন্য বানানে চেষ্টা করো।</li>}
        </ul>
      )}
    </div>
  )
}
