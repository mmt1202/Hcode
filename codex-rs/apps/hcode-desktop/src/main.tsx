import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles/global.css'
import './styles/mature-accessibility.css'
import App from './features/layout/App'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
