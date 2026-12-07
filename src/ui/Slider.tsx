import { formatMetres, formatAreaM2 } from '../types/format'
import { useId } from 'react'
import styles from './Slider.module.css'

type Props = {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (value: number) => void
}

export function Slider({ label, value, min, max, step = 1, unit, onChange }: Props) {
  const id = useId()
  return (
    <div className={styles.slider}>
      <div className={styles.row}>
        <label className={styles.label} htmlFor={id}>
          {label}
        </label>
        <output className={styles.value} htmlFor={id}>
          {unit === 'm'
            ? formatMetres(value)
            : unit === 'm²'
              ? formatAreaM2(value)
              : unit
                ? `${value} ${unit}`
                : value}
        </output>
      </div>
      <input
        id={id}
        className={styles.range}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}
