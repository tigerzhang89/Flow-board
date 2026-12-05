import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { Status } from '../types'
import { beforeIdAt, clearInsertion, showInsertion } from '../lib/dropTarget'

const LONG_PRESS_MS = 220
const MOVE_TOLERANCE = 10
const EDGE = 48

/**
 * Touch drag-and-drop via long-press. Native HTML5 drag events don't fire on
 * most touch browsers, so this moves a floating clone under the finger and
 * resolves the drop target from `data-status` on the column under it.
 * A quick swipe before the long-press fires still scrolls the board.
 */
export function useTouchDrag(
  ref: RefObject<HTMLElement>,
  onDrop: (status: Status, beforeId: string | null) => void,
  setDragging: (v: boolean) => void,
) {
  const onDropRef = useRef(onDrop)
  onDropRef.current = onDrop
  const setDraggingRef = useRef(setDragging)
  setDraggingRef.current = setDragging

  useEffect(() => {
    const el = ref.current
    if (!el) return

    let timer: number | undefined
    let active = false
    let startX = 0
    let startY = 0
    let ghost: HTMLElement | null = null
    let offX = 0
    let offY = 0
    let lastCol: HTMLElement | null = null
    let raf = 0
    let lastX = 0
    let lastY = 0
    let moved = false

    const columnAt = (x: number, y: number) =>
      (document.elementFromPoint(x, y)?.closest('[data-status]') as HTMLElement | null) ?? null

    const highlight = (col: HTMLElement | null, y = lastY) => {
      if (col) showInsertion(col, y)
      else clearInsertion()
      if (col === lastCol) return
      lastCol?.classList.remove('drag-over')
      col?.classList.add('drag-over')
      lastCol = col
    }

    // -1 near the start edge, 1 near the end edge, 0 elsewhere
    const edge = (pos: number, size: number) => (pos < EDGE ? -1 : pos > size - EDGE ? 1 : 0)

    const autoScroll = () => {
      if (!active) return
      const board = boardEl()
      const left = board?.scrollLeft
      const top = window.scrollY
      // only after the finger has moved, so a long press near an edge doesn't scroll
      if (moved) {
        if (board) board.scrollLeft += 12 * edge(lastX, window.innerWidth)
        window.scrollBy(0, 12 * edge(lastY, window.innerHeight))
      }
      // content moved under a stationary finger: refresh the drop target
      if (board?.scrollLeft !== left || window.scrollY !== top) highlight(columnAt(lastX, lastY))
      raf = requestAnimationFrame(autoScroll)
    }

    const boardEl = () => el.closest('.board') as HTMLElement | null

    const cleanup = () => {
      if (active) boardEl()?.style.removeProperty('scroll-snap-type')
      window.clearTimeout(timer)
      cancelAnimationFrame(raf)
      ghost?.remove()
      ghost = null
      highlight(null)
      if (active) setDraggingRef.current(false)
      active = false
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onCancel)
    }

    const activate = (x: number, y: number) => {
      active = true
      moved = false
      setDraggingRef.current(true)
      // snapping would undo the programmatic edge auto-scroll
      boardEl()?.style.setProperty('scroll-snap-type', 'none')
      const rect = el.getBoundingClientRect()
      offX = x - rect.left
      offY = y - rect.top
      ghost = el.cloneNode(true) as HTMLElement
      Object.assign(ghost.style, {
        position: 'fixed',
        left: '0',
        top: '0',
        width: `${rect.width}px`,
        pointerEvents: 'none',
        zIndex: '1000',
        opacity: '0.9',
        transform: `translate(${rect.left}px, ${rect.top}px) rotate(2deg)`,
      })
      document.body.appendChild(ghost)
      navigator.vibrate?.(15)
      raf = requestAnimationFrame(autoScroll)
    }

    function onMove(e: TouchEvent) {
      const t = e.touches[0]
      if (!active) {
        // moved before long-press fired: user is scrolling, not dragging
        if (Math.hypot(t.clientX - startX, t.clientY - startY) > MOVE_TOLERANCE) cleanup()
        return
      }
      e.preventDefault()
      moved = true
      lastX = t.clientX
      lastY = t.clientY
      if (ghost) ghost.style.transform = `translate(${t.clientX - offX}px, ${t.clientY - offY}px) rotate(2deg)`
      highlight(columnAt(t.clientX, t.clientY))
    }

    function onEnd(e: TouchEvent) {
      if (active) {
        e.preventDefault() // don't let the release count as a click (would open the editor)
        const t = e.changedTouches[0]
        const col = columnAt(t.clientX, t.clientY)
        const status = col?.dataset.status as Status | undefined
        if (col && status) onDropRef.current(status, beforeIdAt(col, t.clientY))
      }
      cleanup()
    }

    function onCancel() {
      cleanup()
    }

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return
      if ((e.target as HTMLElement).closest('button')) return
      const t = e.touches[0]
      startX = lastX = t.clientX
      startY = lastY = t.clientY
      timer = window.setTimeout(() => activate(startX, startY), LONG_PRESS_MS)
      document.addEventListener('touchmove', onMove, { passive: false })
      document.addEventListener('touchend', onEnd, { passive: false })
      document.addEventListener('touchcancel', onCancel)
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onStart)
      cleanup()
    }
  }, [ref])
}
