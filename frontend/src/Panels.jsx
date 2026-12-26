import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, Clock3, FileText, History, Settings2, Trash2, X } from 'lucide-react'

export function Panel({ kind, close, provider, setProvider, groqReady, history, onSelect, clear }) {
  const dialog = useRef(null)
  const [confirm, setConfirm] = useState(false)
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])

  return (
    <dialog ref={dialog} aria-labelledby="panel-title" onCancel={close}
      onClick={e => { if (e.target === e.currentTarget) close() }}>
      <div className="panel">
        <div className="row panel-top">
          {kind === 'history' ? <History /> : <Settings2 />}
          <h2 id="panel-title">{kind === 'history' ? 'History' : 'Settings'}</h2>
          <button className="icon" aria-label="Close" onClick={close}><X /></button>
        </div>
        {kind === 'settings' ? <>
          <label className="setting row">Answer mode
            <select value={provider} onChange={e => setProvider(e.target.value)}>
              <option value="search">Search only</option>
              <option value="groq" disabled={!groqReady}>Groq · Cloud</option>
              <option value="ollama">Ollama · Local</option>
            </select>
          </label>
          <p>{provider === 'groq'
            ? 'Groq receives the current question and up to four matching passages. These may contain sensitive text. Choose Search only to keep the passages on this server.'
            : provider === 'ollama'
              ? 'The local Ollama service generates a cited answer from matching passages.'
              : 'Show matching passages without calling a language model.'}</p>
          {!groqReady && <p className="setup">To enable Groq, set GROQ_API_KEY on the backend, restart it and refresh this page.</p>}
          <h3>Document limits</h3>
          <p>Up to 5 text-based PDF, DOCX or TXT files, 5 MB each. Run OCR on scanned pages first.</p>
          <h3>What stays in this tab?</h3>
          <p>Your last 15 questions, answers and excerpts. Each search is independent. The server caches the two latest semantic indexes in memory.</p>
        </> : <>
          <p>Last 15 questions in this tab. Reattach files after a refresh to ask another question.</p>
          {history.length === 0 ? <div className="empty"><Clock3 />No questions yet</div> :
            <div className="history-list">
              {history.map(({ q, files }, i) =>
                <button className="history-item row" key={i} onClick={() => onSelect(history[i])}>
                  <span>{q}<small>{files.join(', ')}</small></span><ArrowUpRight size={17} />
                </button>)}
            </div>}
          {history.length > 0 && (confirm ?
            <div className="row confirm"><span>Clear this tab’s history?</span>
              <button onClick={() => setConfirm(false)}>Cancel</button>
              <button className="danger" onClick={clear}>Clear</button>
            </div> :
            <button className="danger row" onClick={() => setConfirm(true)}>
              <Trash2 size={16} /> Clear history
            </button>)}
        </>}
      </div>
    </dialog>
  )
}

function Source({ number, source, expanded, toggle }) {
  const { file, section, page, text, similarity } = source
  return (
    <div className="source" id={'source-' + number}>
      <button className="row" aria-expanded={expanded} onClick={toggle}>
        <span className="number">{number}</span>
        <span className="source-name">{file}
          <small>{page && 'Page ' + page + ' · '}Passage {section}
            {similarity != null && ' · Cosine ' + similarity.toFixed(3)}</small>
        </span>
        <ChevronDown size={17} className={expanded ? 'up' : ''} />
      </button>
      {expanded && <p>{text}</p>}
    </div>
  )
}

export function Result({ turn, dismiss }) {
  const { q, r, files } = turn
  const generated = r.mode === 'Generated answer'
  const [expanded, setExpanded] = useState(generated ? [] : [1])
  function reveal(n) {
    setExpanded(prev => [...new Set([...prev, n])])
    requestAnimationFrame(() => document.getElementById('source-' + n)?.scrollIntoView({ block: 'nearest' }))
  }
  return (
    <article className="result">
      <div className="row result-top">
        <span className="kind">{generated ? <Check size={16} /> : <FileText size={16} />}
          {generated ? 'Generated answer' : 'Search results'}
          {generated && r.provider && (r.provider === 'groq' ? ' · Groq' : ' · Ollama')}</span>
        <button className="icon" aria-label="Dismiss result" onClick={dismiss}><X size={18} /></button>
      </div>
      <h2>{q}</h2>
      <small>{r.engine === 'semantic' ? 'Semantic' : 'Keyword'} · {r.indexed} {r.indexed === 1 ? 'passage' : 'passages'} indexed · {files.join(', ')}</small>
      {r.answer !== 'Matching passages' && <p className={generated ? 'answer' : 'notice'}>
        {generated ? r.answer.split(/(\[\d+\])/g).map((part, i) => {
          const number = Number(part.slice(1, -1))
          return /^\[\d+\]$/.test(part) && r.sources[number - 1]
            ? <button key={i} className="cite" aria-label={'View source ' + number}
              onClick={() => reveal(number)}>{part}</button> : part
        }) : r.answer}
      </p>}
      {!!r.sources.length && <h3>Sources ({r.sources.length})</h3>}
      {r.sources.map((source, i) => {
        const n = i + 1
        const open = expanded.includes(n)
        return <Source key={n} number={n} source={source} expanded={open}
          toggle={() => setExpanded(open ? expanded.filter(x => x !== n) : [...expanded, n])} />
      })}
    </article>
  )
}
