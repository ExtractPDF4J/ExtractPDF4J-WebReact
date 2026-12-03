import { useEffect, useRef, useState } from 'react'
import Brand from '../Brand.jsx'
import ScreenRecorder from './ScreenRecorder.jsx'
import './demo.css'

const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const endpoint = path => apiBase + path
const sampleURL = file => apiBase ? `${apiBase}/samples/${file}` : `${import.meta.env.BASE_URL}samples/${file}`
const staticPages = window.location.hostname.endsWith('.github.io') && !apiBase
const readyMessage = staticPages ? 'Sample PDF preview is available. Run the local app for live extraction.' : 'Choose an example, then extract its tables.'
const examples = [
  { id: 'scanned', name: 'Scanned statement', file: 'scanned.pdf', mode: 'OCRSTREAM', detail: '18 transactions in an image-only PDF' },
  { id: 'invoice', name: 'Multiline invoice', file: 'invoice.pdf', mode: 'LATTICE', detail: '22 items across two ruled pages' },
  { id: 'statement', name: 'Two-page statement', file: 'statement.pdf', mode: 'STREAM', detail: 'Seven fields and long descriptions' },
]

function downloadCSV(table) {
  const url = URL.createObjectURL(new Blob([table.csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = table.filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function ExtractionDemo() {
  const [selected, setSelected] = useState(examples[0])
  const [upload, setUpload] = useState(null)
  const [preview, setPreview] = useState(sampleURL('scanned.pdf'))
  const [mode, setMode] = useState('OCRSTREAM')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(readyMessage)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const input = useRef(null)
  const uploadURL = useRef(null)
  const request = useRef(null)

  useEffect(() => () => {
    request.current?.abort()
    if (uploadURL.current) URL.revokeObjectURL(uploadURL.current)
  }, [])

  function reset() { setResult(null); setError(''); setStatus(staticPages ? readyMessage : 'Ready for a fresh extraction.') }
  function choose(example) {
    if (busy) return
    if (uploadURL.current) { URL.revokeObjectURL(uploadURL.current); uploadURL.current = null }
    setSelected(example); setUpload(null); setMode(example.mode)
    setPreview(sampleURL(example.file)); input.current.value = ''; reset()
  }
  function chooseUpload(event) {
    const file = event.target.files[0]
    if (!file) return
    if (file.size > 20 * 1024 * 1024) { setError('Choose a PDF smaller than 20 MiB.'); event.target.value = ''; return }
    if (uploadURL.current) URL.revokeObjectURL(uploadURL.current)
    uploadURL.current = URL.createObjectURL(file)
    setPreview(uploadURL.current); setSelected(null); setUpload(file); reset()
  }
  async function extract() {
    if (busy) return
    setBusy(true); setError(''); setResult(null); setStatus('Running the Java extraction engine…')
    request.current = new AbortController()
    try {
      const response = await fetch(endpoint('/api/extract') + (upload ? '?mode=' + mode : ''), {
        method: 'POST', signal: request.current.signal,
        headers: { 'Content-Type': upload ? 'application/pdf' : 'application/json' },
        body: upload || JSON.stringify({ sample: selected.id, mode }),
      })
      if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('Live extraction is not connected. Start the local backend using the project README. Static GitHub Pages hosting cannot run Java.')
      }
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Extraction failed.')
      setResult(data)
      setStatus(`Fresh extraction complete · ${data.tables.length} table${data.tables.length === 1 ? '' : 's'} · ${data.seconds}s`)
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message === 'Failed to fetch' ? 'Cannot reach the extraction backend. Start it using the README.' : err.message)
    } finally { setBusy(false) }
  }
  const command = `java -jar backend/engine/extractpdf4j-cli.jar ${selected ? 'backend/samples/' + selected.file : 'your-document.pdf'} \\\n  --mode ${mode} --pages all --out result.csv${['OCRSTREAM', 'HYBRID'].includes(mode) ? ' --ocr cli' : ''}`

  return <div className="pdf-demo">
    <header className="demo-header">
      <Brand />
      <span className="demo-eyebrow">JAVA PDF EXTRACTION</span>
      <nav style={{ marginLeft: 'auto', display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 14 }}><a href="https://extractpdf4j.github.io/ExtractPDF4J/" target="_blank" rel="noreferrer">Documentation</a><a href="https://github.com/ExtractPDF4J/ExtractPDF4J" target="_blank" rel="noreferrer">Java library</a><a href="https://github.com/ExtractPDF4J/ExtractPDF4J-WebReact" target="_blank" rel="noreferrer">Web app source</a></nav>
    </header>
    {new URLSearchParams(window.location.search).has('record') && <ScreenRecorder />}
    <main className="demo-main">
      <div className="demo-eyebrow">FROM DOCUMENT TO DATA</div>
      <h1>Your table is in a PDF.<br /><span>Put it back to work.</span></h1>
      <p className="demo-intro">Choose a synthetic example. Extract its tables with Java. Download the actual CSV.</p>
      <div className="demo-samples" aria-label="Sample documents">
        {examples.map(example => <button key={example.id} disabled={busy} onClick={() => choose(example)}
          className={'demo-sample' + (selected?.id === example.id ? ' active' : '')}>
          <span className="demo-pill">{example.mode}</span><strong>{example.name}</strong><span>{example.detail}</span>
        </button>)}
      </div>
      {staticPages && <aside className="demo-status" role="note" style={{ margin: '0 0 20px', padding: '16px 20px' }}>
        <strong>PDF preview on GitHub Pages</strong><br />
        You can view the synthetic PDFs here. Live extraction runs in the local app because GitHub Pages cannot run Java.
        {' '}<a href="https://github.com/ExtractPDF4J/ExtractPDF4J-WebReact#run-the-whole-project" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>Open the setup instructions</a>.
      </aside>}
      <section className="demo-workspace">
        <div className="demo-panel">
          <div className="demo-panel-head"><h2>Source PDF</h2><a href={preview} target="_blank" rel="noreferrer">Open PDF</a></div>
          <iframe title="Selected PDF document" src={preview + (upload ? '' : '#toolbar=0&view=FitH')} />
          <div className="demo-upload"><label htmlFor="pdf-upload">Or choose your own PDF (up to 20 MiB)</label>
            <input id="pdf-upload" ref={input} type="file" accept="application/pdf" disabled={busy} onChange={chooseUpload} />
            {upload && <p>{upload.name}</p>}
          </div>
        </div>
        <div className="demo-panel">
          <div className="demo-panel-head"><h2>Extracted data</h2><span className="demo-pill">{mode}</span></div>
          <div className="demo-controls"><label htmlFor="extract-mode">Extraction mode
            <select id="extract-mode" value={mode} disabled={busy} onChange={event => { setMode(event.target.value); reset() }}>
              {['STREAM', 'LATTICE', 'OCRSTREAM', 'HYBRID'].map(value => <option key={value}>{value}</option>)}
            </select></label>
            <button className="demo-primary" disabled={busy || staticPages} onClick={extract}>{busy ? 'Extracting…' : 'Extract tables'}</button>
          </div>
          <p className={'demo-status' + (error ? ' error' : result ? ' success' : '')} role="status" aria-live="polite">{error || status}</p>
          {!result && !busy && !error && <div className="demo-empty"><h3>See what comes out.</h3><p>Run the engine to see fresh results here.</p><p>STREAM reads text. LATTICE follows borders.<br />OCRSTREAM reads image-only pages.</p></div>}
          {result?.tables.map((table, index) => <div key={table.filename}>
            <div className="demo-result-bar"><span>Table {index + 1} · {table.rows.length} rows</span><button onClick={() => downloadCSV(table)}>Download CSV</button></div>
            <div className="demo-table-wrap"><table><thead><tr>{table.columns.map((cell, i) => <th key={i}>{cell}</th>)}</tr></thead>
              <tbody>{table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>
            <p className="demo-note">{table.headerSource}</p>
          </div>)}
        </div>
      </section>
      <details className="demo-technical"><summary>Reproduce this extraction</summary><pre>{command}</pre>
        <p>Each request runs the real Java CLI. OCR uses Tesseract installed on the server. Sample results are not cached.</p></details>
      <footer className="demo-footer"><span>All included documents are synthetic.</span><span>Files are processed on the machine running the backend. Temporary extraction files are deleted afterward.</span></footer>
    </main>
  </div>
}
