import test from 'node:test'
import assert from 'node:assert/strict'
import { addFiles, makeRequest, loadHistory } from './src/documents.js'

const doc = name => new File(['text'], name, { lastModified: 123 })

test('keeps unique attachments in order and accepts mixed-case extensions', () => {
  const first = doc('notes.PDF')
  const second = doc('plan.docx')
  assert.deepEqual(addFiles([first], [doc('notes.PDF'), second]), [first, second])
})

test('rejects oversized, empty and unsupported files', () => {
  assert.throws(() => addFiles([], [{ name: 'huge.txt', size: 5_000_001 }]), /5 MB/)
  assert.throws(() => addFiles([], [new File([], 'empty.txt')]), /empty/)
  assert.throws(() => addFiles([], [doc('image.png')]), /PDF/)
})

test('enforces the five-file limit across multiple selections', () => {
  const files = Array.from({ length: 5 }, (_, i) => doc(i + '.txt'))
  assert.throws(() => addFiles(files, [doc('extra.txt')]), /five/)
  assert.equal(files.length, 5)
})

test('sends repeated files and explicit retrieval options to FastAPI', () => {
  const data = makeRequest([doc('a.pdf'), doc('b.txt')], '  Which sensor?  ', 'keyword', 'search')
  assert.deepEqual(data.getAll('files').map(f => f.name), ['a.pdf', 'b.txt'])
  assert.equal(data.get('engine'), 'keyword')
  assert.equal(data.get('use_model'), 'false')
  assert.equal(data.get('question'), 'Which sensor?')
  assert.equal(data.has('provider'), false)
})

test('loads previous DocLens turns, caps history and tolerates malformed data', t => {
  const old = { q: 'Test?', r: { sources: [] }, files: ['a.txt'] }
  let stored = JSON.stringify(Array(16).fill(old))
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { getItem: () => stored } })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original)
    else delete globalThis.sessionStorage
  })
  assert.equal(loadHistory().length, 15)
  stored = 'invalid'
  assert.deepEqual(loadHistory(), [])
})

test('provider selection sends a name and never needs a client-side API key', () => {
  for (const provider of ['groq', 'ollama']) {
    const data = makeRequest([doc('a.txt')], 'How?', 'semantic', provider)
    assert.equal(data.get('provider'), provider)
    assert.equal(data.get('use_model'), 'true')
    assert.deepEqual([...data.keys()], ['files','question','engine','use_model','provider'])
  }
})
