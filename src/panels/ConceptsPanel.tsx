import { useStore } from 'zustand'
import { appStore, type AppStore } from '../state/store'
import type { Design } from '../types/results'
import { Card } from '../ui/Card'
import { ConceptSwitcher, type ConceptOption } from '../ui/ConceptSwitcher'
import { designFits } from './checkGroups'
import { formatAreaM2, formatMetres, formatNumber } from './format'
import styles from './Panels.module.css'

const toOption = (design: Design): ConceptOption => ({
  id: design.id,
  name: design.name,
  fits: designFits(design),
  note: design.note,
  stats: [
    { label: 'GFA', value: formatAreaM2(design.metrics.gfaM2) },
    { label: 'FAR', value: formatNumber(design.metrics.far) },
    { label: 'Height', value: formatMetres(design.metrics.heightM) },
    { label: 'Floors', value: formatNumber(design.metrics.floorCount) },
    { label: 'Footprint', value: formatAreaM2(design.metrics.footprintM2) },
  ],
})

export function ConceptsPanel({ store = appStore }: { store?: AppStore }) {
  const result = useStore(store, (state) => state.result)
  const selectedId = useStore(store, (state) => state.selectedDesignId)
  const selectDesign = useStore(store, (state) => state.selectDesign)
  if (result?.kind !== 'ok') return null
  const options = result.designs.map(toOption)
  return (
    <Card title="Concepts">
      <div className={styles.stackSmall}>
        {!options.some((option) => option.fits) && (
          <p className={styles.note}>No concept fits this plot.</p>
        )}
        {options.length > 0 && (
          <ConceptSwitcher options={options} selectedId={selectedId} onSelect={selectDesign} />
        )}
      </div>
    </Card>
  )
}
