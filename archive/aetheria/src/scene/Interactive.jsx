import { useCallback } from 'react'
import { actions, getState } from '../lib/store'

/**
 * Wraps a landmark so it can be hovered and clicked. Clicking flies the
 * camera to that location. Drags (orbiting) are ignored.
 */
export default function Interactive({ id, children, ...props }) {
  const onClick = useCallback(
    (e) => {
      if (!getState().started || e.delta > 6) return
      e.stopPropagation()
      actions.select(id)
    },
    [id],
  )
  const onOver = useCallback(
    (e) => {
      if (!getState().started) return
      e.stopPropagation()
      document.body.style.cursor = 'pointer'
      actions.hover(id)
    },
    [id],
  )
  const onOut = useCallback(() => {
    document.body.style.cursor = ''
    if (getState().hovered === id) actions.hover(null)
  }, [id])

  return (
    <group onClick={onClick} onPointerOver={onOver} onPointerOut={onOut} {...props}>
      {children}
    </group>
  )
}
