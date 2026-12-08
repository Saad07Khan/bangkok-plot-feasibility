import { useStore } from 'zustand'
import { selectDesignOverrides, type AppStore } from '../state/store'
import type { Design } from '../types/results'
import type { DesignOverrides } from '../types/engine'
import { Slider } from '../ui/Slider'
import { Button } from '../ui/Button'
import styles from './DesignControls.module.css'

const CONTROL_RANGES = {
  floorCount: { min: 1, max: 100, step: 1 },
  floorHeightM: { min: 1, max: 12, step: 0.1 },
  footprintInsetM: { min: 0, max: 100, step: 0.5 },
  coverage: { min: 0, max: 100, step: 0.1 },
}

export function DesignControls({ store, design }: { store: AppStore; design: Design }) {
  const overrides = useStore(store, (state) => selectDesignOverrides(state, design.id))
  const generated = design.generated ?? {
    floorCount: design.metrics.floorCount,
    floorHeightM: design.floors[0]?.heightM ?? 3,
    footprintInsetM: 0,
    coverage: design.metrics.coverage,
  }
  const value = (field: keyof DesignOverrides) => overrides?.[field] ?? generated[field]
  const change = (field: keyof DesignOverrides, value: number) =>
    store.getState().setDesignOverride(design.id, field, value)
  return (
    <div className={styles.controls} aria-label="Design controls">
      <div className={styles.header}>
        <span className={styles.heading}>Design parameters</span>
        <Button
          variant="secondary"
          disabled={!overrides}
          onClick={() => store.getState().resetDesign(design.id)}
        >
          Reset design
        </Button>
      </div>
      <Slider
        label="Floors"
        unit="floors"
        value={value('floorCount')}
        {...CONTROL_RANGES.floorCount}
        max={Math.max(CONTROL_RANGES.floorCount.max, generated.floorCount * 2, value('floorCount'))}
        onChange={(value) => change('floorCount', value)}
      />
      <Slider
        label="Floor height"
        unit="m"
        value={value('floorHeightM')}
        {...CONTROL_RANGES.floorHeightM}
        onChange={(value) => change('floorHeightM', value)}
      />
      <Slider
        label="Footprint inset"
        unit="m"
        value={value('footprintInsetM')}
        {...CONTROL_RANGES.footprintInsetM}
        max={Math.max(
          CONTROL_RANGES.footprintInsetM.max,
          Math.sqrt(design.metrics.plotAreaM2),
          value('footprintInsetM'),
        )}
        onChange={(value) => change('footprintInsetM', value)}
      />
      <Slider
        label="Coverage"
        unit="%"
        value={Math.round(value('coverage') * 1000) / 10}
        {...CONTROL_RANGES.coverage}
        onChange={(value) => change('coverage', value / 100)}
      />
    </div>
  )
}
