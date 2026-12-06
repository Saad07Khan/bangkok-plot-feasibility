import { useStore } from 'zustand'
import { appStore, selectShownResult, type AppStore } from '../state/store'
import { Card } from '../ui/Card'
import { RulesTable } from '../ui/RulesTable'

export function RulesPanel({ store = appStore }: { store?: AppStore }) {
  const result = useStore(store, selectShownResult)
  if (!result) return null
  return (
    <Card title="Rules">
      <RulesTable
        caption="Rules for this plot"
        rows={result.rules.map((rule) => ({
          id: rule.id,
          rule: rule.label,
          value: rule.value,
          source: {
            label: `${rule.source.doc} ${rule.source.clause} · ${rule.source.status}`,
            url: rule.source.url,
          },
        }))}
      />
    </Card>
  )
}
