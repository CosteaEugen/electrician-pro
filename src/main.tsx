import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import { Providers } from './lib/i18n'
import App from './App'
import './index.css'

registerSW({ immediate: true })
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Providers><HashRouter><App /></HashRouter></Providers>
  </React.StrictMode>,
)
