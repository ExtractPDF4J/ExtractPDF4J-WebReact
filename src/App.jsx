import { useEffect, useState } from 'react'
import ExtractPDF4JLanding from './components/ExtractPDF4JLanding.jsx'
import ExtractionDemo from './demo/ExtractionDemo.jsx'

export default function App() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const update = () => setHash(window.location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return hash.startsWith('#demo') ? <ExtractionDemo /> : <ExtractPDF4JLanding />
}
