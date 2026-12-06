import { useState } from 'react'
import { Alert } from '../Alert'
import { Button } from '../Button'
import { Card } from '../Card'
import { Checklist, type CheckItem } from '../Checklist'
import { NumberField } from '../NumberField'
import { RulesTable, type RuleRow } from '../RulesTable'
import { SegmentedControl } from '../SegmentedControl'
import { Select } from '../Select'
import { Slider } from '../Slider'
import { Stat, Stats } from '../Stat'
import { StatusChip } from '../StatusChip'
import { Switch } from '../Switch'
import {
  FloorAreaIcon,
  FloorsIcon,
  FootprintIcon,
  HeightIcon,
  OpenSpaceIcon,
  PlotIcon,
} from '../icons'
import styles from './KitPage.module.css'

const buildingTypes = [
  { value: 'house', label: 'Detached house' },
  { value: 'shophouse', label: 'Shophouse' },
  { value: 'condo', label: 'Condominium' },
] as const

const designs = [
  { value: 'tower', label: 'Tower' },
  { value: 'podium', label: 'Podium' },
  { value: 'courtyard', label: 'Courtyard' },
] as const

const sampleRules: RuleRow[] = [
  {
    id: 'far',
    rule: 'Floor area ratio',
    value: 'Awaiting source',
    source: { label: 'Rules table', url: '#kit' },
  },
  {
    id: 'osr',
    rule: 'Open space',
    value: 'Awaiting source',
    source: { label: 'Rules table', url: '#kit' },
  },
  {
    id: 'height',
    rule: 'Height from road',
    value: 'Awaiting source',
    source: { label: 'Rules table', url: '#kit' },
  },
]

const sampleChecks: CheckItem[] = [
  { id: 'far', label: 'Floor area', status: 'pass', detail: 'Inside the limit' },
  { id: 'osr', label: 'Open space', status: 'warn', detail: 'Close to the limit' },
  { id: 'height', label: 'Height', status: 'fail', detail: 'Top floor crosses the road line' },
]

export function KitPage() {
  const [roadWidth, setRoadWidth] = useState<number | null>(12)
  const [buildingType, setBuildingType] = useState<(typeof buildingTypes)[number]['value']>('condo')
  const [design, setDesign] = useState<(typeof designs)[number]['value']>('tower')
  const [floors, setFloors] = useState(8)
  const [showEnvelope, setShowEnvelope] = useState(true)

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.pageTitle}>UI kit</h1>
        <p className={styles.lede}>Every piece the app is built from.</p>
      </header>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Type</h2>
        <div className={styles.type}>
          <p className={styles.displayS}>Display small 36</p>
          <p className={styles.headlineM}>Headline medium 28</p>
          <p className={styles.headlineS}>Headline small 24</p>
          <p className={styles.titleL}>Title large 22</p>
          <p className={styles.titleM}>Title medium 16</p>
          <p className={styles.bodyL}>
            Body large 16. Draw a plot, pick the road, see what you can build.
          </p>
          <p className={styles.bodyM}>Body medium 14. Used for tables and details.</p>
          <p className={styles.bodyS}>Body small 12. Used for notes.</p>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Buttons</h2>
        <div className={styles.row}>
          <Button>Generate designs</Button>
          <Button variant="secondary">Redraw plot</Button>
          <Button disabled>Saving</Button>
          <Button variant="secondary" disabled>
            Undo
          </Button>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Cards</h2>
        <div className={styles.grid}>
          <Card
            title="Tower"
            actions={
              <span className={styles.summary} data-tone="pass">
                All checks pass
              </span>
            }
          >
            <Stats>
              <Stat icon={<FloorAreaIcon />} label="Floor area" value="4,960" unit="m²" />
              <Stat icon={<FloorsIcon />} label="Floors" value="8" />
              <Stat icon={<OpenSpaceIcon />} label="Open space" value="620" unit="m²" />
            </Stats>
            <Checklist items={sampleChecks.slice(0, 2)} />
            <Button variant="secondary">Show on map</Button>
          </Card>
          <Card
            title="Podium"
            actions={
              <span className={styles.summary} data-tone="warn">
                One check fails
              </span>
            }
          >
            <Stats>
              <Stat icon={<FloorAreaIcon />} label="Floor area" value="5,310" unit="m²" />
              <Stat icon={<FloorsIcon />} label="Floors" value="6" />
              <Stat icon={<OpenSpaceIcon />} label="Open space" value="410" unit="m²" />
            </Stats>
            <Checklist items={sampleChecks.slice(1)} />
            <Button variant="secondary">Show on map</Button>
          </Card>
          <Card title="Plain card">
            <p>Cards sit on white with a soft shadow and lift a little on hover.</p>
          </Card>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Inputs</h2>
        <div className={styles.panel}>
          <Select
            label="Building type"
            options={buildingTypes}
            value={buildingType}
            onChange={setBuildingType}
          />
          <NumberField
            label="Road width"
            unit="m"
            min={0}
            step={0.5}
            value={roadWidth}
            onChange={setRoadWidth}
            error={roadWidth === null || roadWidth <= 0 ? 'Enter a width above 0' : undefined}
          />
          <SegmentedControl label="Design" options={designs} value={design} onChange={setDesign} />
          <Slider label="Floors" min={1} max={30} value={floors} onChange={setFloors} />
          <Switch label="Show envelope" checked={showEnvelope} onChange={setShowEnvelope} />
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Status</h2>
        <div className={styles.row}>
          <StatusChip status="pass" />
          <StatusChip status="warn" />
          <StatusChip status="fail" />
        </div>
        <div className={styles.narrow}>
          <Checklist items={sampleChecks} />
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Numbers</h2>
        <Stats>
          <Stat icon={<PlotIcon />} label="Plot area" value="1,240" unit="m²" />
          <Stat icon={<FootprintIcon />} label="Buildable footprint" value="868" unit="m²" />
          <Stat
            icon={<FloorAreaIcon />}
            label="Floor area"
            value="4,960"
            unit="m²"
            note="Sum of all floors"
          />
          <Stat icon={<HeightIcon />} label="Height" value="27.5" unit="m" />
        </Stats>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Rules</h2>
        <RulesTable caption="Rules for this plot" rows={sampleRules} />
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Alerts</h2>
        <div className={styles.narrow}>
          <Alert tone="error" title="The outline crosses itself">
            Move a corner so the edges don't overlap.
          </Alert>
          <Alert tone="info" title="Pick the road edge">
            Click the side of the plot that faces the road.
          </Alert>
        </div>
      </section>
    </main>
  )
}
