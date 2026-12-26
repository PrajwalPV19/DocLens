export const historyKey = 'doclens-v2'

export function fileKey(file) {
  return JSON.stringify([file.name, file.size, file.lastModified])
}

export function addFiles(current, incoming) {
  const files = new Map(current.map(f => [fileKey(f), f]))
  for (const file of incoming) {
    if (!/\.(pdf|docx|txt)$/i.test(file.name)) {
      throw new Error('Choose a PDF, DOCX or TXT file.')
    }
    if (!file.size) throw new Error(file.name + ' is empty. Select a file with text.')
    if (file.size > 5_000_000) throw new Error(file.name + ' exceeds 5 MB.')
    files.set(fileKey(file), file)
    if (files.size > 5) throw new Error('Attach up to five documents at a time.')
  }
  return [...files.values()]
}

export function makeRequest(files, question, engine, provider) {
  const data = new FormData()
  files.forEach(file => data.append('files', file))
  data.set('question', question.trim())
  data.set('engine', engine)
  data.set('use_model', String(provider !== 'search'))
  if (provider !== 'search') data.set('provider', provider)
  return data
}

export function loadHistory() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(historyKey))
    return Array.isArray(saved) ? saved.filter(item =>
      typeof item?.q === 'string' && Array.isArray(item.files) && Array.isArray(item.r?.sources)
    ).slice(0, 15) : []
  } catch {
    return []
  }
}
