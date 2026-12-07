import { useStore } from 'zustand'
import { appStore, selectShownResult, type AppStore } from '../state/store'
import type { BuildingType } from '../types/plot'
import type { Design } from '../types/results'
import { Card } from '../ui/Card'
import { ConceptSwitcher, type ConceptOption } from '../ui/ConceptSwitcher'
import { designFits } from './checkGroups'
import { formatAreaM2, formatMetres, formatRatio, formatCount } from './format'
import styles from './Panels.module.css'

const toOption = (design: Design, buildingType: BuildingType): ConceptOption => ({
  id: design.id,
  name: design.name,
  fits: designFits(design),
  note: designFits(design) ? null : design.note,
  floors: design.floors,
  picture: `/concepts/${buildingType}-${design.concept}.webp`,
  stats: [
    { label: 'GFA', value: formatAreaM2(design.metrics.gfaM2) },
    { label: 'FAR', value: formatRatio(design.metrics.far) },
    { label: 'Height', value: formatMetres(design.metrics.heightM) },
    { label: 'Floors', value: formatCount(design.metrics.floorCount) },
    { label: 'Footprint', value: formatAreaM2(design.metrics.footprintM2) },
  ],
})

export function ConceptsPanel({ store = appStore }: { store?: AppStore }) {
  const result = useStore(store, selectShownResult)
  const selectedId = useStore(store, (state) => state.selectedDesignId)
  const selectDesign = useStore(store, (state) => state.selectDesign)
  const buildingType = useStore(store, (state) => state.buildingType)
  if (!result) return null
  const options = result.designs.map((design) => toOption(design, buildingType))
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
