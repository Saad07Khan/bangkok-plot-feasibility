import type { Floor } from '../types/results'
import { ConceptDrawing } from './ConceptDrawing'
import { StatusChip } from './StatusChip'
import styles from './ConceptSwitcher.module.css'

export type ConceptOption = {
  id: string
  name: string
  fits: boolean
  note: string | null
  floors?: readonly Floor[]
  picture?: string
  stats: readonly { label: string; value: string }[]
}

type Props = {
  options: readonly ConceptOption[]
  selectedId: string | null
  onSelect: (id: string) => void
}

function ConceptCard({
  option,
  selected,
  onSelect,
}: {
  option: ConceptOption
  selected: boolean
  onSelect: (id: string) => void
}) {
  return (
    <li className={styles.card} data-selected={selected}>
      <div className={styles.header}>
        <button
          type="button"
          className={styles.name}
          aria-pressed={selected}
          onClick={() => onSelect(option.id)}
        >
          {option.name}
        </button>
        <StatusChip
          status={option.fits ? 'pass' : 'fail'}
          label={option.fits ? 'Fits' : 'Does not fit'}
        />
      </div>
      {option.picture && (
        <img
          className={styles.picture}
          src={option.picture}
          alt={`${option.name} concept picture`}
        />
      )}
      {option.floors && <ConceptDrawing floors={option.floors} />}
      <dl className={styles.stats}>
        {option.stats.map((stat) => (
          <div key={stat.label} className={styles.stat}>
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>
      {option.note && <p className={styles.note}>{option.note}</p>}
    </li>
  )
}

export function ConceptSwitcher({ options, selectedId, onSelect }: Props) {
  return (
    <ul className={styles.list}>
      {options.map((option) => (
        <ConceptCard
          key={option.id}
          option={option}
          selected={option.id === selectedId}
          onSelect={onSelect}
        />
      ))}
    </ul>
  )
}
