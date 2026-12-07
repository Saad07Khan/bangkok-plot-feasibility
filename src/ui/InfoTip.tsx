import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { InfoIcon } from './icons'
import styles from './InfoTip.module.css'

const CLOSE_DELAY_MS = 120

export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const tip = useRef<HTMLSpanElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [open, setOpen] = useState(false)
  const cancelClose = () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
  }
  const show = () => {
    cancelClose()
    setOpen(true)
  }
  const close = () => {
    cancelClose()
    setOpen(false)
  }
  const deferClose = () => {
    if (document.activeElement === button.current) return
    cancelClose()
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS)
  }
  useEffect(
    () => () => {
      if (closeTimer.current !== null) clearTimeout(closeTimer.current)
    },
    [],
  )
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const anchor = button.current,
        bubble = tip.current
      if (!anchor || !bubble) return
      const bounds = anchor.getBoundingClientRect()
      const size = bubble.getBoundingClientRect()
      const gap = Number.parseFloat(getComputedStyle(bubble).getPropertyValue('--space-2')) || 8
      const left = Math.max(gap, Math.min(bounds.left, window.innerWidth - size.width - gap))
      const below = bounds.bottom + gap
      const top =
        below + size.height <= window.innerHeight - gap
          ? below
          : Math.max(gap, bounds.top - size.height - gap)
      bubble.style.left = `${left}px`
      bubble.style.top = `${top}px`
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    document.addEventListener('keydown', escape)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    if (tip.current) observer?.observe(tip.current)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      document.removeEventListener('keydown', escape)
      observer?.disconnect()
    }
  }, [open])
  return (
    <span className={styles.root}>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-label={label}
        aria-describedby={id}
        onMouseEnter={show}
        onMouseLeave={deferClose}
        onFocus={show}
        onBlur={close}
        onClick={() => {
          if (!open) show()
        }}
      >
        <InfoIcon />
      </button>
      {createPortal(
        <span
          ref={tip}
          role="tooltip"
          id={id}
          className={styles.tip}
          hidden={!open}
          onMouseEnter={show}
          onMouseLeave={deferClose}
        >
          {children}
        </span>,
        document.body,
      )}
    </span>
  )
}
