import { useStore } from 'zustand'
import {
  appStore,
  selectDesignOverrides,
  selectSelectedDesign,
  type AppStore,
} from '../state/store'
import { Card } from '../ui/Card'
import { IconButton } from '../ui/IconButton'
import { ResetIcon } from '../ui/icons'
import { DesignControls } from './DesignControls'

export function AdjustPanel({ store = appStore }: { store?: AppStore }) {
  const design = useStore(store, selectSelectedDesign)
  const adjusted = useStore(store, (state) =>
    design ? selectDesignOverrides(state, design.id) !== undefined : false,
  )
  if (!design) return null
  return (
    <Card
      title="Adjust building"
      actions={
        <IconButton
          label="Reset design"
          icon={<ResetIcon />}
          disabled={!adjusted}
          onClick={() => store.getState().resetDesign(design.id)}
        />
      }
    >
      <DesignControls store={store} design={design} />
    </Card>
  )
}
