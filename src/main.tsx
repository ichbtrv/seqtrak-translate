import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './globals.css'
import Translator from '@/components/translator/translator'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Translator />
  </StrictMode>,
)
