import { useStore } from 'zustand'
import { appStore, selectShownResult, type AppStore } from '../state/store'
import { Card } from '../ui/Card'
import { RulesTable } from '../ui/RulesTable'
import { sourceLink } from './format'
import { RuleInfo } from './RuleInfo'
import { loadRules } from '../rules/rules'

const ZONE_RULES = loadRules()

export function RulesPanel({ store = appStore }: { store?: AppStore }) {
  const result = useStore(store, selectShownResult)
  const rules = result?.rules ?? ZONE_RULES
  return (
    <Card title="Rules">
      <RulesTable
        caption={result ? 'Rules for this plot' : 'All ย.10 rules'}
        rows={rules.map((rule) => ({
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
