import { useStore } from 'zustand'
import { appStore, selectSelectedDesign, type AppStore } from '../state/store'
import { Tabs } from '../ui/Tabs'
import { ChecksPanel, type InspectorReveal } from './ChecksPanel'
import { countStatuses } from './checkGroups'
import { HowToSteps } from './HowToPanel'
import { NotEvaluatedPanel } from './NotEvaluatedPanel'
import { RulesPanel } from './RulesPanel'
import { StatusPanel } from './StatusPanel'
import { UnassessedPanel } from './UnassessedPanel'
import styles from './Panels.module.css'

export type AssessmentTab = 'checks' | 'review' | 'rules' | 'help'

type Props = {
  store?: AppStore
  tab: AssessmentTab
  onTabChange(tab: AssessmentTab): void
  reveal?: InspectorReveal
  onReveal(designId: string, checkId: string): void
}

const isTab = (id: string): id is AssessmentTab =>
  id === 'checks' || id === 'review' || id === 'rules' || id === 'help'

export function AssessmentPanel({ store = appStore, tab, onTabChange, reveal, onReveal }: Props) {
  const design = useStore(store, selectSelectedDesign)
  const review = design ? countStatuses(design.checks).warn : 0
  return (
    <div className={styles.assessment}>
      <Tabs
        label="Regulatory assessment"
        active={tab}
        onChange={(id) => {
          if (isTab(id)) onTabChange(id)
        }}
        header={<StatusPanel store={store} onReveal={onReveal} />}
        tabs={[
          { id: 'checks', label: 'Checks', content: <ChecksPanel store={store} reveal={reveal} /> },
          {
            id: 'review',
            label: review > 0 ? `Review (${review})` : 'Review',
            content: (
              <>
                <UnassessedPanel store={store} />
                <NotEvaluatedPanel store={store} />
              </>
            ),
          },
          { id: 'rules', label: 'Rules', content: <RulesPanel store={store} /> },
          { id: 'help', label: 'How to use', content: <HowToSteps /> },
        ]}
      />
    </div>
  )
}
