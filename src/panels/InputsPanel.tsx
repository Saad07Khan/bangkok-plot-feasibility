import { useStore } from 'zustand'
import { appStore, type AppStore } from '../state/store'
import type { BuildingType } from '../types/plot'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { NumberField } from '../ui/NumberField'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Select } from '../ui/Select'
import styles from './Panels.module.css'

const buildingTypes: readonly { value: BuildingType; label: string }[] = [
  { value: 'condo', label: 'Condo' },
  { value: 'house', label: 'House' },
]

export function InputsPanel({ store = appStore }: { store?: AppStore }) {
  const plot = useStore(store, (state) => state.plot)
  const buildingType = useStore(store, (state) => state.buildingType)
  const setBuildingType = useStore(store, (state) => state.setBuildingType)
  const setRoad = useStore(store, (state) => state.setRoad)
  const removeRoad = useStore(store, (state) => state.removeRoad)
  const selectedRoadKey = useStore(store, (state) => state.selectedRoadKey)
  const selectRoad = useStore(store, (state) => state.selectRoad)
  const statusAsksForRoad = useStore(
    store,
    (state) => state.result?.kind === 'invalid' && state.result.issues.includes('no-road-edge'),
  )
  const road = plot?.roads.find((item) => item.key === selectedRoadKey) ?? plot?.roads[0]
  return (
    <Card title="Inputs">
      <div className={styles.stack}>
        <SegmentedControl
          label="Building type"
          options={buildingTypes}
          value={buildingType}
          onChange={setBuildingType}
        />
        {road ? (
          <>
            {(plot?.roads.length ?? 0) > 1 && (
              <Select
                label="Road edge"
                options={
                  plot?.roads.map((item, index) => ({
                    value: item.key,
                    label: `Road edge ${String.fromCharCode(65 + index)}`,
                  })) ?? []
                }
                value={road.key}
                onChange={selectRoad}
              />
            )}
            <NumberField
              label="Road width"
              unit="m"
              value={Number.isNaN(road.widthM) ? null : road.widthM}
              onChange={(value) => setRoad(road.key, value ?? Number.NaN)}
              error={
                !Number.isFinite(road.widthM) || road.widthM <= 0
                  ? 'Enter a road width greater than zero.'
                  : undefined
              }
            />
            <Button variant="secondary" onClick={() => removeRoad(road.key)}>
              Remove road
            </Button>
          </>
        ) : (
          !statusAsksForRoad && <p className={styles.note}>Choose a road edge on the map.</p>
        )}
        <div className={styles.stackSmall}>
          <p>Zone ย.10</p>
          <p className={styles.note}>Assumed for this plot. Confirm the zone before proceeding.</p>
          <p className={styles.note}>Floor height: 3.0 m, assumed.</p>
        </div>
      </div>
    </Card>
  )
}
