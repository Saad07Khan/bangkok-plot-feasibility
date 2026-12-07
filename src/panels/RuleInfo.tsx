import type { ReactNode } from 'react'
import type { RuleSource } from '../types/rules'
import { sourceLink } from './format'
import { ruleExplanation } from './ruleExplanations'
import styles from './Panels.module.css'

export function RuleInfo({
  id,
  wording,
  source,
  note,
}: {
  id: string
  wording: string
  source: RuleSource
  note?: ReactNode
}) {
  return (
    <>
      <span>{ruleExplanation(id)}</span>
      <span className={styles.official}>Official wording</span>
      <span>{wording}</span>
      {note}
      <span className={styles.note}>
        Source: {sourceLink(source).label}. {source.status.toLowerCase()}.
      </span>
    </>
  )
}
