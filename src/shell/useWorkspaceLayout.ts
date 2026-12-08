import { useEffect, useState } from 'react'
import { appStore, type AppStore } from '../state/store'
import type { AssessmentTab } from '../panels/AssessmentPanel'
import type { InspectorReveal } from '../panels/ChecksPanel'

export function useWorkspaceLayout(store: AppStore = appStore) {
  const [dockOpen, setDockOpen] = useState(true)
  const [panelOpen, setPanelOpen] = useState(true)
  const [tab, setTab] = useState<AssessmentTab>(() => (store.getState().plot ? 'checks' : 'help'))
  const [reveal, setReveal] = useState<InspectorReveal>()
  useEffect(
    () =>
      store.subscribe((state, previous) => {
        if (previous.plot && !state.plot) setTab('help')
        if (!previous.plot && state.plot) setTab('checks')
      }),
    [store],
  )
  const showTab = (next: AssessmentTab) => {
    setPanelOpen(true)
    setTab(next)
  }
  return {
    dockOpen,
    panelOpen,
    tab,
    reveal,
    setTab,
    toggleDock: () => setDockOpen((open) => !open),
    togglePanel: () => setPanelOpen((open) => !open),
    showHelp: () => showTab('help'),
    revealCheck: (designId: string, checkId: string) => {
      showTab('checks')
      setReveal((previous) => ({ designId, checkId, request: (previous?.request ?? 0) + 1 }))
    },
  }
}
