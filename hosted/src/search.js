import {unzipSync, strFromU8} from 'fflate'

const cache = new WeakMap()
async function extract(file) {
  if (cache.has(file)) return cache.get(file)
  const chunks = []
  function split(body, page=null) {
    const words = body.trim().split(/\s+/u).filter(Boolean)
    for (let i=0; i<words.length; i+=130) {
      if (chunks.length >= 2000) throw new Error('Please choose a smaller document (2,000 passages maximum).')
      chunks.push({file:file.name,page,section:chunks.length+1,text:words.slice(i,i+160).join(' ')})
      if (i+160>=words.length) break
    }
  }
  const ext = file.name.toLowerCase().split('.').pop()
  if (ext==='pdf') {
    const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs')
    const {default: worker}=await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
    pdfjs.GlobalWorkerOptions.workerSrc=worker
    const task=pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false, useSystemFonts:true})
    task.onPassword=()=>task.destroy()
    try {
      const pdf = await task.promise
      if(pdf.numPages>500) throw new Error('PDFs must have 500 pages or fewer.')
      for (let n=1;n<=pdf.numPages;n++){
        const page = await pdf.getPage(n)
        split((await page.getTextContent()).items.map(item=>item.str||'').join(' '),n)
        page.cleanup()
      }
    } finally {await task.destroy()}
  } else if (ext==='docx'){
    const bytes = new Uint8Array(await file.arrayBuffer())
    const xml=unzipSync(bytes,{filter:e=>e.name==='word/document.xml' && e.originalSize<12000000})['word/document.xml']
    if(!xml) throw new Error('Unsupported DOCX. Save it as a smaller Word document or text file.')
    const doc=new DOMParser().parseFromString(strFromU8(xml),'application/xml')
    split(Array.from(doc.getElementsByTagNameNS('*','p'),p=>p.textContent).join(' '))
  } else split(await file.text())
  if (!chunks.length) throw new Error('No readable text in '+file.name+'. Use OCR for scanned pages.')
  cache.set(file,chunks)
  return chunks
}

const stop=new Set('a an on to the for what where why when what how is in at by or can from of and that are which does who do with this there about'.split(' '))
const tokens = s=>(s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(w=>!stop.has(w))
export function rank(chunks,q){
  const terms=[...new Set(tokens(q))]
  const stats=chunks.map(chunk=>{
    const words=tokens(chunk.text)
    const counts=new Map()
    for(const word of words) counts.set(word,(counts.get(word)||0)+1)
    return {chunk,counts,n:words.length}
  })
  const avg=stats.reduce((sum,s)=>sum+s.n,0)/stats.length||1
  const idf=terms.map(term=>Math.log((chunks.length+1)/(stats.filter(s=>s.counts.has(term)).length+0.5)+1))
  return stats.map(({chunk,counts,n})=>({chunk,score:terms.reduce((score,term,i)=>{
    const freq=counts.get(term)||0
    return score+idf[i]*freq*2.2/(freq+1.2*(0.25+0.75*n/avg))
  },0)})).sort((a,b)=>b.score-a.score)
}

let model
async function semantic(ranked, question, signal) {
  const {env,pipeline}=await import('@huggingface/transformers')
  env.allowLocalModels=false
  env.backends.onnx.wasm.numThreads=1
  model ||= pipeline('feature-extraction','Xenova/all-MiniLM-L6-v2',{device:'wasm',dtype:'q8'})
  const encode=await model
  const options={pooling:'mean',normalize:true}
  const q=(await encode(question,options)).data
  const sources=[]
  for(let i=0; i<Math.min(40,ranked.length); i+=4){
    signal.throwIfAborted()
    const batch=ranked.slice(i,Math.min(i+4,40))
    const vectors=(await encode(batch.map(c=>c.chunk.text),options)).tolist()
    vectors.forEach((v,j)=>{
      const similarity=v.reduce((s,x,k)=>s+x*q[k],0)
      if (similarity>=0.22) sources.push({...batch[j].chunk,similarity})
    })
  }
  return sources.sort((a,b)=>b.similarity-a.similarity).slice(0,4)
}

export async function queryFiles(files, question, engine, provider, signal, onProgress) {
  const chunks=[]
  for (const file of files) {
    signal.throwIfAborted()
    try {chunks.push(...await extract(file))}
    catch (e) {
      throw new Error(e.message?.match(/^(Please|No readable|PDFs|Unsupported DOCX)/) ? e.message :
        'Could not read '+file.name+'. Try an unlocked, text-based document or save it as TXT.')
    }
    if (chunks.length>2000) throw new Error('Use fewer files or shorter documents (2,000 passages maximum).')
  }
  const ranked=rank(chunks,question)
  let sources=ranked.filter(x=>x.score>0).slice(0,4).map(x=>x.chunk)
  let note=''
  if (engine==='semantic') {
    onProgress('Loading MiniLM and matching passages…')
    let timer
    const semController=new AbortController()
    signal.addEventListener('abort',()=>semController.abort(),{once:true})
    try {
      sources=await Promise.race([semantic(ranked,question,semController.signal),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),35000)})])
    } catch {
      semController.abort()
      engine='keyword'
      note='Semantic search was unavailable. Used keyword search.'
    } finally { clearTimeout(timer) }
  }
  signal.throwIfAborted()
  // Short files can fit the full evidence window. Broad questions sample across the document.
  const overview=/summari[sz]|summary|overview|main ideas?|key points?|gist|briefly|outline/i.test(question)
  if ((overview || (!sources.length && provider==='groq')) && chunks.length) {
    const count=Math.min(4,chunks.length)
    sources=Array.from({length:count},(_,i)=>chunks[Math.round(i*(chunks.length-1)/Math.max(1,count-1))])
    if(chunks.length>4)note='Showing four representative excerpts across the selected documents.'
  }
  const result={engine,mode:'Search',indexed:chunks.length,sources,note,
    answer:sources.length?'Matching passages':'No matching passages. Try different wording or semantic search.'}
  if (!sources.length || provider==='search')return result
  onProgress('Generating a cited answer with Groq…')
  try{
    const response=await fetch('/ask',{method:'POST',signal,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question,passages:sources.map(s=>s.text.slice(0,1800))})})
    const data=await response.json()
    if (response.ok && data.answer) return {...result,answer:data.answer,mode:'Generated answer',provider:'groq'}
    result.answer=data.detail||'Groq did not return an answer. Review the sources below.'
  }catch{
    signal.throwIfAborted()
    result.answer='Groq is unreachable right now. You can still review the matching passages.'
  }
  return result
}
