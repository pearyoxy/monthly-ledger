import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { startup } from './db/meta'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { isStandalone } from './ui/standalone'
import './index.css'

// Seed on first launch and handle storage persistence before showing the UI,
// so screens never observe an unseeded database.
startup(isStandalone())
  .catch((e) => console.error('startup failed', e))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>,
    )
  })
