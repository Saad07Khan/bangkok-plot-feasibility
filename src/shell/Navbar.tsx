import { useEffect, useState } from 'react'
import { IconButton } from '../ui/IconButton'
import { DockIcon, ExitFullscreenIcon, FullscreenIcon, HelpIcon, SidePanelIcon } from '../ui/icons'
import { Logo } from '../ui/Logo'
import styles from './Navbar.module.css'

type Props = {
  dockOpen: boolean
  panelOpen: boolean
  dockId: string
  panelId: string
  onToggleDock(): void
  onTogglePanel(): void
  onHelp(): void
}

function useFullscreen() {
  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  const toggle = () => {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    void change.catch(() => setFullscreen(document.fullscreenElement !== null))
  }
  return { fullscreen, toggle }
}

export function Navbar(props: Props) {
  const { fullscreen, toggle } = useFullscreen()
  return (
    <header className={styles.navbar}>
      <Logo />
      <h1 className={styles.title}>Bangkok Plot Feasibility</h1>
      <div className={styles.actions}>
        <IconButton
          label="Bottom panel"
          icon={<DockIcon />}
          aria-expanded={props.dockOpen}
          aria-controls={props.dockId}
          onClick={props.onToggleDock}
        />
        <IconButton
          label="Regulatory assessment"
          icon={<SidePanelIcon />}
          aria-expanded={props.panelOpen}
          aria-controls={props.panelId}
          onClick={props.onTogglePanel}
        />
        <IconButton
          label={fullscreen ? 'Exit full screen' : 'Full screen'}
          icon={fullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
          onClick={toggle}
        />
        <IconButton label="How to use" icon={<HelpIcon />} onClick={props.onHelp} />
      </div>
    </header>
  )
}
