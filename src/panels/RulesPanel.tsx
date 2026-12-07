import { useStore } from 'zustand'
import { appStore, selectShownResult, type AppStore } from '../state/store'
import { Card } from '../ui/Card'
import { RulesTable } from '../ui/RulesTable'
import { sourceLink } from './format'
import { RuleInfo } from './RuleInfo'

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
          value: rule.shortValue ?? rule.value,
          info: <RuleInfo id={rule.id} wording={rule.value} source={rule.source} />,
          source: sourceLink(rule.source),
        }))}
      />
    </Card>
  )
}
