/**
 * Side-by-side columns of different heights leave an empty band beside the shorter one. Give every column of such a
 * layout this hook + STICKY_COLUMN[bp]: the shorter column then stays in view while the longer one scrolls.
 *
 * - A column shorter than the screen sticks just under the top bar.
 * - A column taller than the screen sticks once its bottom reaches the bottom of the screen (its `top` is negative),
 *   so none of it is ever hidden.
 * - The longest column defines the row's height, so it simply scrolls with the page.
 */
import { useLayoutEffect, useState, type CSSProperties } from 'react'

/** Sticky top bar (h-14) plus a 16 px gap. */
const TOP = 72
const GAP = 16

export const STICKY_COLUMN = {
  lg: 'lg:sticky lg:top-(--sticky-top) lg:self-start',
  xl: 'xl:sticky xl:top-(--sticky-top) xl:self-start',
  '2xl': '2xl:sticky 2xl:top-(--sticky-top) 2xl:self-start',
} as const

export function useStickyColumn<T extends HTMLElement = HTMLDivElement>() {
  // a callback ref: the column may mount after the first render (a page that shows a loading or not-found state first)
  const [el, ref] = useState<T | null>(null)
  const [top, setTop] = useState(TOP)
  useLayoutEffect(() => {
    if (!el) return
    const topbar = document.querySelector<HTMLElement>('[data-testid="topbar"]')
    const update = () => {
      const headerTop = (topbar ? Math.round(topbar.getBoundingClientRect().height) : 56) + GAP
      setTop(Math.min(headerTop, window.innerHeight - el.offsetHeight - GAP))
    }
    update()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(el)
    if (topbar) ro?.observe(topbar)
    window.addEventListener('resize', update)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [el])
  return { ref, style: { '--sticky-top': `${top}px` } as CSSProperties }
}
