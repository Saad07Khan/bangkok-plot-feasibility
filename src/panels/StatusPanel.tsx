import { useLayoutEffect, useRef } from 'react'
import { useStore } from 'zustand'
import { appStore, selectSelectedDesign, selectShownResult, type AppStore } from '../state/store'
import { StatusChip } from '../ui/StatusChip'
import { reviewChips, statusLine, type StatusLine } from './statusLine'
import styles from './Panels.module.css'

function Line({ line }: { line: StatusLine }) {
  if (line.tone === 'error')
    return (
      <p role="alert" className={styles.error}>
        {line.text}
      </p>
    )
  if (line.tone === 'empty') return <p className={styles.note}>{line.text}</p>
  return <StatusChip status={line.tone} label={line.text} />
}

export function StatusPanel({
  store = appStore,
  onReveal,
}: {
  store?: AppStore
  onReveal?: (designId: string, checkId: string) => void
}) {
  const header = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = header.current
    const panel = element?.parentElement
    if (!element || !panel) return
    const measure = () =>
      panel.style.setProperty(
        '--checks-status-height',
        `${element.getBoundingClientRect().height}px`,
      )
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(element)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      panel.style.removeProperty('--checks-status-height')
    }
  }, [])
  const selectCheck = useStore(store, (state) => state.selectCheck)
  const pending = useStore(store, (state) => state.pending)
  const current = useStore(store, (state) => state.result?.kind === 'ok' && !state.engineError)
  const plot = useStore(store, (state) => state.plot)
  const result = useStore(store, (state) => state.result)
  const engineError = useStore(store, (state) => state.engineError)
  const design = useStore(store, selectSelectedDesign)
  const notEvaluated = useStore(
    store,
    (state) => selectShownResult(state)?.notEvaluated.length ?? 0,
  )
  const line = statusLine({ plot, result, engineError, design })
  const chips = design && line?.tone !== 'error' ? reviewChips(design, notEvaluated) : []
  return (
    <div ref={header} className={styles.statusRow} data-testid="status-row">
      {line && (
        <div className={styles.chips}>
          <Line line={line} />
          {chips.map((chip) => (
            <StatusChip key={chip.status} status={chip.status} label={chip.text} />
          ))}
        </div>
      )}
      {line?.tone === 'fail' && design && (
        <ul className={styles.failures} aria-label="Calculated failures" tabIndex={0}>
          {design.checks
            .filter((check) => check.status === 'fail' && !check.notApplicableReason)
            .map((check) => (
              <li key={check.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (!pending && current) selectCheck(check.id)
                    onReveal?.(design.id, check.id)
                  }}
                >
                  {check.label}
                  {check.failureSummary ? ` · ${check.failureSummary}` : ''}
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  )
}
