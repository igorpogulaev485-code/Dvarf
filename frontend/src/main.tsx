import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { bootstrapAccountAppearance } from './shared/theme/accountAppearance'
import { bootstrapV2Flag } from './features/v2shell/v2Flag'
import { applyV2Appearance, readV2Appearance } from './features/v2shell/v2Appearance'

// Apply cached theme before first paint of React — avoids «Листва» flash after deploy.
bootstrapAccountAppearance()
bootstrapV2Flag()
if (document.documentElement.hasAttribute('data-v2')) {
  applyV2Appearance(readV2Appearance())
}

const boot = document.getElementById('boot')
if (boot) boot.hidden = true

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
