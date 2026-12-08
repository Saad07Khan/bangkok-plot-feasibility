import { plotFixtures, type PlotFixture } from '../fixtures/plots'
import { useStore } from 'zustand'
import { appStore, type AppStore } from '../state/store'
import { Select } from '../ui/Select'
import { Card } from '../ui/Card'
import styles from './HowToPanel.module.css'

const steps = [
  {
    title: 'Draw your plot',
    text: 'Pick a shape in the toolbar and click on the map to place its corners.',
  },
  { title: 'Mark the road', text: 'Click the plot edge that faces the road, then set its width.' },
  {
    title: 'Choose a building type',
    text: 'Condo or house. The rules and concepts update right away.',
  },
  {
    title: 'Compare concepts',
    text: 'Pick a concept to see it in 3D with its checks and sources.',
  },
] as const

export function HowToSteps() {
  return (
    <Card title="How to use">
      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li key={step.title} className={styles.step}>
            <span className={styles.number} data-step aria-hidden="true">
              {index + 1}
            </span>
            <span className={styles.text}>
              <span className={styles.title}>{step.title}</span>
              <span className={styles.detail}>{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  )
}

export function SampleSelect({
  onSample,
  store = appStore,
}: {
  onSample?: (fixture: PlotFixture) => void
  store?: AppStore
}) {
  const sampleId = useStore(store, (state) => state.sampleId)
  return (
    <Select
      label="Try a sample"
      value={sampleId ?? ''}
      options={[
        { value: '', label: 'Choose a plot' },
        ...plotFixtures.map((f) => ({ value: f.id, label: `${f.id}: ${f.name}` })),
      ]}
      onChange={(id) => {
        const fixture = plotFixtures.find((f) => f.id === id)
        if (fixture) onSample?.(fixture)
      }}
    />
  )
}
