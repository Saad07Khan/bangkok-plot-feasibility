import { useState } from 'react'
import { useStore } from 'zustand'
import {
  appStore,
  selectSelectedDesign,
  selectShownResult,
  type AppStore,
  type AppState,
} from '../state/store'
import type { Check } from '../types/results'
import type { AppliedRule } from '../types/rules'
import { Card } from '../ui/Card'
import { Checklist, type CheckItem } from '../ui/Checklist'
import { Collapsible } from '../ui/Collapsible'
import { formatCounts, groupChecks, type CheckGroup } from './checkGroups'
import { sourceLink } from './format'
import styles from './Panels.module.css'

const NO_RULES: readonly AppliedRule[] = []
const selectRules = (state: AppState) => selectShownResult(state)?.rules ?? NO_RULES

function CheckInfo({ check, rules }: { check: Check; rules: readonly AppliedRule[] }) {
  const rule = rules.find((r) => r.id === check.id)
  return (
    <>
      <span>{rule?.value ?? check.limit}</span>
      <span className={styles.note}>
        Source: {check.source.doc} {check.source.clause}
      </span>
    </>
  )
}

const toItem = (check: Check, rules: readonly AppliedRule[]): CheckItem => ({
  id: check.id,
  label: check.label,
  status: check.status,
  info: <CheckInfo check={check} rules={rules} />,
  facts: [
    { label: 'Actual', value: check.actual },
    { label: 'Required', value: check.limit },
    { label: 'Margin', value: check.margin },
  ],
  link: sourceLink(check.source),
  note: check.suggestion,
})

function CheckGroupSection({ group, rules }: { group: CheckGroup; rules: readonly AppliedRule[] }) {
  const hasFailure = group.counts.fail > 0
  const [open, setOpen] = useState(hasFailure)
  const [hadFailure, setHadFailure] = useState(hasFailure)
  // A group that gains a failure opens; fixing it never closes the group under the user.
  if (hasFailure !== hadFailure) {
    setHadFailure(hasFailure)
    if (hasFailure) setOpen(true)
  }
  return (
    <Collapsible
      title={group.title}
      summary={formatCounts(group.counts)}
      open={open}
      onOpenChange={setOpen}
    >
      <Checklist items={group.checks.map((check) => toItem(check, rules))} />
    </Collapsible>
  )
}

export function ChecksPanel({ store = appStore }: { store?: AppStore }) {
  const design = useStore(store, selectSelectedDesign)
  const rules = useStore(store, selectRules)
  if (!design) return null
  return (
    <Card title="Checks">
      <div>
        {groupChecks(design.checks).map((group) => (
          <CheckGroupSection key={`${design.id}:${group.category}`} group={group} rules={rules} />
        ))}
      </div>
    </Card>
  )
}
