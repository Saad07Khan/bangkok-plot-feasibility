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

export function HowToPanel() {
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
