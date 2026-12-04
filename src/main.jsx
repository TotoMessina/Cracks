import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { initPwaListeners, registerPwaServiceWorker } from './utils/pwa.js'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

initPwaListeners();

// Offline cache: only in the production build (in dev it would cache stale code)
if (import.meta.env.PROD) {
  registerPwaServiceWorker();
}
