import { useStore } from 'zustand'
import { appStore, selectSelectedDesign, type AppStore } from '../state/store'
import { Card } from '../ui/Card'
import { sourceLink } from './format'
import styles from './Panels.module.css'

const evidence: Readonly<Record<string, { missing: string; obtain: string }>> = {
  zone: {
    missing: 'The actual zoning of this plot has not been established.',
    obtain: 'Check the BMA zoning map and obtain a formal zoning determination for this parcel.',
  },
  'road-continuation': {
    missing:
      'The drawing does not establish a public road connection or its width along the route.',
    obtain:
      'Obtain official road and right-of-way records, and a survey of the route to the connecting public road.',
  },
  'road-access': {
    missing: 'The entered road width does not establish the legal public right of way.',
    obtain: 'Obtain official public-road and right-of-way records and a boundary survey.',
  },
  permeable: {
    missing:
      'No surface or planting design establishes how much open land lets water soak through.',
    obtain: 'Use a landscape and drainage plan that identifies permeable surfaces and their areas.',
  },
  'fire-road': {
    missing: 'The drawing does not establish a usable fire-engine route around the building.',
    obtain: 'Have an architect or fire professional check a dimensioned site plan for fire access.',
  },
  'corner-height': {
    missing: 'The corner-road height interpretation cannot be settled from this drawing.',
    obtain:
      'Obtain a road and boundary survey, then have a qualified professional review the cited corner-road provision.',
  },
}

export function UnassessedPanel({ store = appStore }: { store?: AppStore }) {
  const design = useStore(store, selectSelectedDesign)
  const checks =
    design?.checks.filter((check) => check.status === 'warn' && !check.notApplicableReason) ?? []
  if (!checks.length) return null
  return (
    <Card title="Cannot assess with current inputs">
      <ul className={styles.evidenceList}>
        {checks.map((check) => {
          const guidance = evidence[check.id === 'road-continuity' ? 'road-continuation' : check.id]
          const source = sourceLink(check.source)
          return (
            <li key={check.id}>
              <h4>{check.label}</h4>
              <p>{guidance?.missing ?? check.actual}</p>
              <p>{guidance?.obtain ?? check.margin}</p>
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {source.label}
              </a>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
