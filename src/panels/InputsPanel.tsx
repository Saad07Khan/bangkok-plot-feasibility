import { useMemo, type ReactNode } from 'react'
import { roadLetter } from '../types/roadLabel'
import { useStore } from 'zustand'
import { plotZone, type PlotZone } from '../geometry/zone-membership'
import { ZONE_LOOKUP } from '../map/zoneAreas'
import { appStore, type AppStore } from '../state/store'
import type { BuildingType } from '../types/plot'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Select } from '../ui/Select'
import { Slider } from '../ui/Slider'
import styles from './Panels.module.css'

// Slider range for the assumed right of way; widths outside it are not offered.
const ROAD_WIDTH_MIN_M = 1
const ROAD_WIDTH_MAX_M = 60
const ROAD_WIDTH_STEP_M = 0.5

const buildingTypes: readonly { value: BuildingType; label: string }[] = [
  { value: 'condo', label: 'Condo' },
  { value: 'house', label: 'House' },
]

const ZONE_ASSUMED = 'Assumed for this plot. Confirm the zone before proceeding.'

function zoneNote(zone: PlotZone | null): { text: string; warn: boolean } {
  if (!zone) return { text: ZONE_ASSUMED, warn: false }
  if (zone.kind === 'inside')
    return { text: `Inside ${zone.subzone} on the BMA land-use plan.`, warn: false }
  if (zone.kind === 'partly')
    return {
      text: `Partly inside ${zone.subzones.join(', ')} on the BMA land-use plan. ย.10 rules are applied to the whole plot.`,
      warn: true,
    }
  return {
    text: 'Outside ย.10 on the BMA land-use plan. ย.10 rules are still applied; confirm the zone before proceeding.',
    warn: true,
  }
}

export function InputsPanel({
  store = appStore,
  sample,
}: {
  store?: AppStore
  sample?: ReactNode
}) {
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
  const road = plot?.roads.find((item) => item.key === selectedRoadKey)
  const ring = plot?.ring
  const zone = useMemo(
    () => zoneNote(ring && ring.length > 0 ? plotZone(ring, ZONE_LOOKUP) : null),
    [ring],
  )
  return (
    <Card title="Inputs">
      <div className={styles.stack}>
        {sample}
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
                    label: `Road edge ${roadLetter(index)}`,
                  })) ?? []
                }
                value={road.key}
                onChange={selectRoad}
              />
            )}
            <Slider
              label="Road width"
              unit="m"
              min={ROAD_WIDTH_MIN_M}
              max={ROAD_WIDTH_MAX_M}
              step={ROAD_WIDTH_STEP_M}
              value={Number.isFinite(road.widthM) ? road.widthM : ROAD_WIDTH_MIN_M}
              onChange={(value) => setRoad(road.key, value)}
            />
            {(!Number.isFinite(road.widthM) || road.widthM <= 0) && (
              <p className={styles.error}>Enter a road width greater than zero.</p>
            )}
            <Button variant="secondary" onClick={() => removeRoad(road.key)}>
              Remove road
            </Button>
          </>
        ) : (
          !statusAsksForRoad && <p className={styles.note}>Choose a road edge on the map.</p>
        )}
        <div className={styles.stackSmall}>
          <p>Zone ย.10</p>
          <p className={zone.warn ? styles.error : styles.note}>{zone.text}</p>
          <p className={styles.note}>Floor height: 3.00 m, assumed.</p>
        </div>
      </div>
    </Card>
  )
}
