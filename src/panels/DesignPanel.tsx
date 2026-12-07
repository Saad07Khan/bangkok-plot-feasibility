import { useStore } from 'zustand'
import { appStore, selectSelectedDesign, type AppStore } from '../state/store'
import { Card } from '../ui/Card'
import { Stat, Stats } from '../ui/Stat'
import {
  PlotIcon,
  FloorAreaIcon,
  FloorsIcon,
  OpenSpaceIcon,
  HeightIcon,
  FootprintIcon,
  FarIcon,
  OsrIcon,
  CoverageIcon,
} from '../ui/icons'
import { DesignControls } from './DesignControls'
import { formatNumber, formatPercent, formatCount } from './format'

export function DesignPanel({ store = appStore }: { store?: AppStore }) {
  const design = useStore(store, selectSelectedDesign)
  if (!design) return null
  const metrics = design.metrics
  return (
    <Card title={design.name}>
      <Stats>
        <Stat
          label="Plot area"
          value={formatNumber(metrics.plotAreaM2)}
          unit="m²"
          icon={<PlotIcon />}
        />
        <Stat
          label="Footprint"
          value={formatNumber(metrics.footprintM2)}
          unit="m²"
          icon={<FootprintIcon />}
        />
        <Stat
          label="Gross floor area"
          value={formatNumber(metrics.gfaM2)}
          unit="m²"
          icon={<FloorAreaIcon />}
        />
        <Stat label="FAR" value={formatNumber(metrics.far)} icon={<FarIcon />} />
        <Stat
          label="Open space"
          value={formatNumber(metrics.openSpaceM2)}
          unit="m²"
          icon={<OpenSpaceIcon />}
        />
        <Stat label="OSR" value={formatPercent(metrics.osr)} icon={<OsrIcon />} />
        <Stat label="Coverage" value={formatPercent(metrics.coverage)} icon={<CoverageIcon />} />
        <Stat label="Height" value={formatNumber(metrics.heightM)} unit="m" icon={<HeightIcon />} />
        <Stat label="Floors" value={formatCount(metrics.floorCount)} icon={<FloorsIcon />} />
      </Stats>
      <DesignControls store={store} design={design} />
    </Card>
  )
}
