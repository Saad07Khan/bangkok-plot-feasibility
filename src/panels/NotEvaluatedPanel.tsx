import { useState } from 'react'
import { useStore } from 'zustand'
import { appStore, selectShownResult, type AppStore } from '../state/store'
import { Card } from '../ui/Card'
import { Checklist } from '../ui/Checklist'
import { Collapsible } from '../ui/Collapsible'
import { sourceLink } from './format'

export function NotEvaluatedPanel({ store = appStore }: { store?: AppStore }) {
  const result = useStore(store, selectShownResult)
  const [open, setOpen] = useState(false)
  if (!result || result.notEvaluated.length === 0) return null
  const count = result.notEvaluated.length
  return (
    <Card>
      <Collapsible
        title="Not evaluated"
        summary={count === 1 ? '1 rule' : `${count} rules`}
        open={open}
        onOpenChange={setOpen}
      >
        <Checklist
          items={result.notEvaluated.map((item) => ({
            id: item.id,
            label: item.label,
            status: 'not-evaluated',
            detail: item.reason,
            source: sourceLink(item.source),
          }))}
        />
      </Collapsible>
    </Card>
  )
}
