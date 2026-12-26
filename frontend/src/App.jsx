import { useEffect, useRef, useState } from 'react'
import {
  ArrowUp, ArrowUpRight, ChevronDown, FileText, History, LoaderCircle, Paperclip,
  Plus, Settings2, Square, UploadCloud, X,
} from 'lucide-react'
import { addFiles, fileKey, historyKey, loadHistory, makeRequest } from './documents'
import { Panel, Result } from './Panels'
import Landscape from './Landscape'
import logo from './book.svg'

export default function App() {
  const [files, setFiles] = useState([])
  const [question, setQuestion] = useState('')
  const [engine, setEngine] = useState('semantic')
  const [provider, setProvider] = useState('search')
  const [groqReady, setGroqReady] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/config', { signal: controller.signal, cache: 'no-store' })
      .then(response => response.json())
      .then(config => setGroqReady(config.groq_configured === true))
      .catch(() => {}) // Search and Ollama remain available without cloud configuration.
    return () => controller.abort()
  }, [])
  const [history, setHistory] = useState(loadHistory)
  const [turn, setTurn] = useState(null)
  const [panel, setPanel] = useState('')
  const [drag, setDrag] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const input = useRef(null)
  const questionBox = useRef(null)
  const pending = useRef(null)
  const result = useRef(null)
  const starter = !files.length && !turn
  const focusQuestion = () => requestAnimationFrame(() => questionBox.current?.focus())

  function attach(selected) {
    if (busy || !selected.length) return
    try {
      setFiles(addFiles(files, selected))
      setError('')
      setTurn(null)
      focusQuestion()
    } catch (e) {
      setError(e.message)
    }
  }

  function reset() {
    setTurn(null)
    setFiles([])
    setQuestion('')
    setError('')
    focusQuestion()
  }

  async function sample() {
    setBusy('sample')
    setError('')
    try {
      const response = await fetch('/sample')
      if (!response.ok) throw new Error()
      const blob = await response.blob()
      setFiles([new File([blob], 'sample.txt', { type: 'text/plain' })])
      setQuestion('What does the MPU-6050 sensor measure?')
    } catch {
      setError('Could not load the sample. Check that FastAPI is running.')
    } finally {
      setBusy('')
      focusQuestion()
    }
  }

  function save(items) {
    setHistory(items)
    try {
      if (items.length) sessionStorage.setItem(historyKey, JSON.stringify(items))
      else sessionStorage.removeItem(historyKey)
    } catch {
      setError('Browser storage unavailable. History changes will only last until refresh.')
    }
  }

  function show(item) {
    setTurn(item)
    setPanel('')
    requestAnimationFrame(() => result.current?.focus({ preventScroll: true }))
    requestAnimationFrame(() => result.current?.scrollIntoView({ block: 'nearest' }))
  }

  async function ask(e) {
    e.preventDefault()
    if (busy) return
    if (!files.length) {
      setError('Attach a document or try the sample to start.')
      return
    }
    if (!question.trim()) {
      setError('Enter a question about your files.')
      focusQuestion()
      return
    }
    const controller = new AbortController()
    pending.current = controller
    setTurn(null)
    setError('')
    setBusy('search')
    try {
      const response = await fetch('/ask', {
        method: 'POST', body: makeRequest(files, question, engine, provider), signal: controller.signal,
      })
      const r = await response.json()
      if (!response.ok) {
        setError(typeof r.detail === 'string' ? r.detail : 'Check your question and attachments.')
        return
      }
      const item = { q: question.trim(), r, files: files.map(file => file.name), id: Date.now() }
      save([item, ...history].slice(0, 15))
      setQuestion('')
      show(item)
    } catch (e) {
      if (e.name !== 'AbortError') setError('Could not reach DocLens. Check the FastAPI server and try again.')
    } finally {
      pending.current = null
      setBusy('')
    }
  }

  return (
    <div className={'app' + (turn ? ' with-result' : '')}
      onDragOver={e => { e.preventDefault(); if (!busy && !panel && e.dataTransfer.types.includes('Files')) setDrag(true) }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false) }}
      onDrop={e => {
        e.preventDefault()
        setDrag(false)
        if (!panel) attach(e.dataTransfer.files)
      }}>
      <Landscape />
      <header className="topbar row">
        <div className="brand row"><img src={logo} alt="" width="37" height="37" />DocLens</div>
        <nav className="row" aria-label="Workspace">
          {!starter && <button className="new row" onClick={reset} disabled={!!busy} aria-label="New question">
            <Plus size={18} /><span>New question</span>
          </button>}
          <button className="history row" disabled={!!busy} onClick={() => setPanel('history')} aria-label="History">
            <History size={19} /><span>History</span>
          </button>
          <button className="icon settings" title="Settings" aria-label="Settings" disabled={!!busy}
            onClick={() => setPanel('settings')}><Settings2 size={20} /></button>
        </nav>
      </header>
      <main>
        <div className="intro">
          <h1>Ask your <em>documents</em></h1>
          <p>Get answers with sources from your PDF, DOCX and TXT files.</p>
        </div>
        <form onSubmit={ask} className="composer">
          <input type="file" multiple accept=".pdf,.docx,.txt" hidden ref={input}
            onChange={e => { attach(e.target.files); e.target.value = '' }} />
          {files.length > 0 && <div className="files">
            {files.map(file => <div className="file row" key={fileKey(file)}>
              <FileText size={17} /><span title={file.name}>{file.name}</span>
              <button type="button" disabled={!!busy} aria-label={'Remove ' + file.name}
                onClick={() => { setFiles(files.filter(f => f !== file)); setTurn(null); setError('') }}>
                <X size={15} />
              </button>
            </div>)}
          </div>}
          {provider === 'groq' && <button type="button" className="cloud-note"
            onClick={() => setPanel('settings')} disabled={!!busy}>
            <strong>Groq</strong> Your question and matching passages will be sent to Groq.
          </button>}
          <textarea ref={questionBox} aria-label="Your question" rows="2" maxLength="500"
            placeholder="What would you like to know?" value={question} disabled={!!busy}
            onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); attach(e.clipboardData.files) } }}
            onChange={e => { setQuestion(e.target.value); setError('') }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                e.currentTarget.form.requestSubmit()
              }
            }} />
          <div className="actions row">
            <button type="button" className="attach row" disabled={!!busy || files.length >= 5}
              title="Up to 5 files, 5 MB each" onClick={() => input.current.click()}>
              <Paperclip size={17} /> Attach files
            </button>
            <label className="engine row">
              <select value={engine} onChange={e => setEngine(e.target.value)} aria-label="Search method" disabled={!!busy}>
                <option value="semantic">Semantic</option>
                <option value="keyword">Keyword</option>
              </select>
              <ChevronDown size={16} />
            </label>
            {question.length > 449 && <span className="limit">{question.length}/500</span>}
            {busy === 'search' ? <button type="button" className="send" aria-label="Stop search"
              onClick={() => pending.current?.abort()}><Square size={15} fill="currentColor" /></button>
              : <button type="submit" className="send" disabled={!!busy} title="Ask (Enter)" aria-label="Ask">
                <ArrowUp size={23} strokeWidth={2.2} />
              </button>}
          </div>
        </form>
        {error && <div className="error" role="alert">{error}</div>}
        <div aria-live="polite" className="under">
          {busy ? <span className="row"><LoaderCircle size={17} className="spin" />{busy === 'search' ? 'Searching your documents…' : 'Loading sample…'}</span>
            : starter ? <button className="sample row" onClick={sample}>
              <FileText size={16} />Try a sample document<ArrowUpRight size={15} /></button>
            : !turn && <span>{files.length} of 5 files attached · 5 MB per file</span>}
        </div>
        {turn && <section tabIndex={-1} ref={result} aria-label="Latest result">
          <Result key={turn.id || turn.q} turn={turn} dismiss={() => { setTurn(null); focusQuestion() }} />
        </section>}
      </main>
      {drag && <div className="drop"><UploadCloud size={42} />Drop files here</div>}
      {panel && <Panel kind={panel} close={() => setPanel('')} provider={provider}
        setProvider={setProvider} groqReady={groqReady} history={history} onSelect={show}
        clear={() => { save([]); setTurn(null); setPanel('') }} />}
    </div>
  )
}
