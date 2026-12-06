import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)


// ==========================================
// TRAILEXPLORER SERVICE WORKER
// Production only
// ==========================================

if (
  import.meta.env.PROD &&
  'serviceWorker' in navigator
) {

  navigator.serviceWorker

    .register('/sw.js', {
      scope: '/',
      updateViaCache: 'none'
    })

    .then(registration => {

      console.info(
        'TrailExplorer Service Worker registered:',
        registration.scope
      )

    })

    .catch(error => {

      console.error(
        'Service Worker registration failed:',
        error.message
      )

    })

}
