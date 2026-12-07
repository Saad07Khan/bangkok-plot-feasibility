import { createAppStore } from '../state/store'
import type { Design } from '../types/results'
import { fixtureResult } from './fixtureResult'

export function fixtureStore(designs: readonly Design[] = fixtureResult.designs) {
  const store = createAppStore()
  store.setState({
    plot: {
      ring: [],
      roads: [
        { key: 'south', widthM: 12 },
        { key: 'west', widthM: 20 },
      ],
    },
    selectedRoadKey: 'south',
    result: { ...fixtureResult, designs },
    selectedDesignId: designs[0]?.id ?? null,
  })
  return store
}

export function fixtureDesign(index: number): Design {
  const design = fixtureResult.designs[index]
  if (!design) throw new Error(`Missing fixture design ${index}`)
  return design
}
