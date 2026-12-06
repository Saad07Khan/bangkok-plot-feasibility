import { appStore } from '../state/store'

type Actions = { cancel(): void; canDelete(): boolean; delete(): void }

function isTextField(target: EventTarget | null) {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]',
      ),
    )
  )
}

export function attachDrawingShortcuts(actions: Actions) {
  const keydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || isTextField(event.target)) return
    const key = event.key.toLowerCase()
    const command = event.metaKey || event.ctrlKey
    if (command && !event.altKey && (key === 'z' || (event.ctrlKey && key === 'y'))) {
      event.preventDefault()
      actions.cancel()
      if (key === 'y' || event.shiftKey) appStore.getState().redoPlot()
      else appStore.getState().undoPlot()
    } else if (!command && !event.altKey && key === 'escape') {
      actions.cancel()
    } else if (
      !command &&
      !event.altKey &&
      (key === 'delete' || key === 'backspace') &&
      actions.canDelete()
    ) {
      event.preventDefault()
      actions.delete()
    }
  }
  document.addEventListener('keydown', keydown)
  return () => document.removeEventListener('keydown', keydown)
}
