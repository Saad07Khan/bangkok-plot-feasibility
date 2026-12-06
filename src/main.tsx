import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { KitPage } from './ui/kit/KitPage'
import { mountRenderHarness } from './render/harness/mount'
import { startEngine } from './engine/worker'
import { appStore } from './state/store'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

if (location.hash === '#render') mountRenderHarness(root)
else if (location.hash === '#kit')
  createRoot(root).render(
    <StrictMode>
      <KitPage />
    </StrictMode>,
  )
else {
  startEngine(appStore)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
