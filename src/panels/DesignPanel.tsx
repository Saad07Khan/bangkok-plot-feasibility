import { useStore } from 'zustand'
import { appStore, selectSelectedDesign, type AppStore } from '../state/store'
import { Card } from '../ui/Card'
import { Checklist } from '../ui/Checklist'
import { Stat, Stats } from '../ui/Stat'
import {
  PlotIcon,
  FloorAreaIcon,
  FloorsIcon,
  OpenSpaceIcon,
  HeightIcon,
  FootprintIcon,
} from '../ui/icons'
import type { AppState } from '../state/store'
import type { Check } from '../types/results'
import type { AppliedRule } from '../types/rules'
import styles from './Panels.module.css'

const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 })
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 2 })

const NO_RULES: readonly AppliedRule[] = []
const selectRules = (state: AppState) =>
  state.result?.kind === 'ok' ? state.result.rules : NO_RULES

function CheckInfo({ check, rules }: { check: Check; rules: readonly AppliedRule[] }) {
  const rule = rules.find((r) => r.id === check.id)
  return (
    <>
      <span>{rule?.value ?? check.limit}</span>
      <span className={styles.note}>
        Source: {check.source.doc} {check.source.clause}
      </span>
    </>
  )
}

export function DesignPanel({ store = appStore }: { store?: AppStore }) {
  const design = useStore(store, selectSelectedDesign)
  const rules = useStore(store, selectRules)
  if (!design) return null
  const metrics = design.metrics
  return (
    <Card title={design.name}>
      <div className={styles.stack}>
        <Stats>
          <Stat
            label="Plot area"
            value={number.format(metrics.plotAreaM2)}
            unit="m²"
            icon={<PlotIcon />}
          />
          <Stat
            label="Footprint"
            value={number.format(metrics.footprintM2)}
            unit="m²"
            icon={<FootprintIcon />}
          />
          <Stat
            label="Gross floor area"
            value={number.format(metrics.gfaM2)}
            unit="m²"
            icon={<FloorAreaIcon />}
          />
          <Stat label="FAR" value={number.format(metrics.far)} icon={<FloorAreaIcon />} />
          <Stat
            label="Open space"
            value={number.format(metrics.openSpaceM2)}
            unit="m²"
            icon={<OpenSpaceIcon />}
          />
          <Stat label="OSR" value={percent.format(metrics.osr)} icon={<OpenSpaceIcon />} />
          <Stat
            label="Coverage"
            value={percent.format(metrics.coverage)}
            icon={<FootprintIcon />}
          />
          <Stat
            label="Height"
            value={number.format(metrics.heightM)}
            unit="m"
            icon={<HeightIcon />}
          />
          <Stat label="Floors" value={number.format(metrics.floorCount)} icon={<FloorsIcon />} />
        </Stats>
        <Checklist
          items={design.checks.map((check) => ({
            id: check.id,
            label: check.label,
            status: check.status,
            detail: check.margin,
            info: <CheckInfo check={check} rules={rules} />,
          }))}
        />
      </div>
    </Card>
  )
}
