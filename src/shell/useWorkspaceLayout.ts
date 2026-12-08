import { useState } from 'react'
import type { InspectorReveal } from '../panels/ChecksPanel'

export type AssessmentTab = 'checks' | 'review' | 'rules' | 'help'

export function useWorkspaceLayout() {
  const [dockOpen, setDockOpen] = useState(true)
  const [panelOpen, setPanelOpen] = useState(true)
  const [tab, setTab] = useState<AssessmentTab>('checks')
  const [reveal, setReveal] = useState<InspectorReveal>()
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
