import { InfoTip } from '../ui/InfoTip'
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
import { Separated } from '../ui/Separated'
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
      {check.id.endsWith('-definition') && <span>{check.margin}</span>}
      <span className={styles.note}>Source: {sourceLink(check.source).label}</span>
    </>
  )
}

function shortRequirement(check: Check, rules: readonly AppliedRule[]): string {
  const rule = rules.find((rule) => rule.id === check.id)
  return rule?.shortValue && (check.limit === rule.value || check.id.endsWith('-definition'))
    ? rule.shortValue
    : check.limit
}

const TRAILING_QUALIFIER = /\s\(([^)]+)\)$/

// The basis in brackets repeats on every value, so it is shown once as a caption.
const qualifierOf = (check: Check) => check.actual.match(TRAILING_QUALIFIER)?.[1] ?? null

const withoutQualifier = (text: string, qualifier: string | null) =>
  qualifier ? text.split(` (${qualifier})`).join('') : text

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const summaryOf = (check: Check, rules: readonly AppliedRule[]): readonly string[] => {
  if (check.category === 'classification')
    return [...check.actual.split(' · '), `Applies: ${check.margin}`]
  const qualifier = qualifierOf(check)
  const plain = (text: string) => withoutQualifier(text, qualifier)
  const gap = check.id.endsWith('-definition') ? '' : plain(check.margin)
  return [`${plain(check.actual)} / ${plain(shortRequirement(check, rules))}`, gap].filter(Boolean)
}

const toItem = (check: Check, rules: readonly AppliedRule[]): CheckItem => {
  const qualifier = check.category === 'classification' ? null : qualifierOf(check)
  const plain = (text: string) => withoutQualifier(text, qualifier)
  return {
    id: check.id,
    summary: summaryOf(check, rules),
    label: check.label,
    status: check.status,
    info: <CheckInfo check={check} rules={rules} />,
    caption: qualifier ? capitalise(qualifier) : undefined,
    facts: [
      { label: 'Actual', value: plain(check.actual) },
      {
        label: check.category === 'classification' ? 'Applies when' : 'Required',
        value: plain(shortRequirement(check, rules)),
      },
      {
        label: check.category === 'classification' ? 'Applies' : 'Difference',
        value: check.id.endsWith('-definition') ? '' : plain(check.margin),
      },
    ],
    link: sourceLink(check.source),
    note: check.suggestion,
  }
}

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
      summary={<Separated parts={formatCounts(group.counts)} />}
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
        {design.checks.some((check) => check.notApplicableReason) && (
          <details className={styles.notApplicable} key={design.id}>
            <summary>Not applicable to this design</summary>
            <ul>
              {design.checks
                .filter((check) => check.notApplicableReason && check.category !== 'classification')
                .map((check) => (
                  <li key={check.id}>
                    <span>{check.label}</span>: {check.notApplicableReason}
                    <InfoTip label={`About ${check.label}`}>
                      <CheckInfo check={check} rules={rules} />
                    </InfoTip>
                  </li>
                ))}
            </ul>
          </details>
        )}
      </div>
    </Card>
  )
}
