import type { ReactNode } from 'react'
import { InfoTip } from './InfoTip'
import styles from './RulesTable.module.css'

export type RuleRow = {
  id: string
  rule: string
  value: string
  info?: ReactNode
  source: { label: string; url: string }
}

type Props = {
  caption: string
  rows: readonly RuleRow[]
}

export function RulesTable({ caption, rows }: Props) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <caption className={styles.caption}>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Rule</th>
            <th scope="col">Limit</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">{row.rule}</th>
              <td className={styles.value}>
                {row.value}
                {row.info && (
                  <span className={styles.info}>
                    <InfoTip label={`About ${row.rule}`}>{row.info}</InfoTip>
                  </span>
                )}
              </td>
              <td>
                <a
                  className={styles.source}
                  href={row.source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {row.source.label}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
