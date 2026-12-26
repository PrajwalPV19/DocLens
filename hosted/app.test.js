import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {respond} from './worker.js'
import {queryFiles} from './src/search.js'

test('retrieval on device',async()=>{
 const q=await queryFiles([new File(['storm warnings'],'a.txt'),new File(['the sensor reports tilt'],'b.txt')],'sensor','keyword','search',new AbortController().signal)
 assert.equal(q.sources[0].file,'b.txt')
})
test('server validates, hides key, enforces daily and minute limits, checks citations',async t=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('drizzle/0000_premium_ultimates.sql','utf8'))
 const env={GROQ_API_KEY:'sample',DB:{prepare(sql){return {bind(...args){return {first:()=>db.prepare(sql).get(...args)}}}}}}
 const ask=()=>respond(new Request('https://example.org/ask',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:'what?',passages:['sample']})}),env)
 let citation=1
 t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer sample')
    return Response.json({choices:[{message:{content:'Data ['+citation+']'}}]})
 })
 assert.equal((await (await ask()).json()).answer,'Data [1]')
 citation=9
 assert.equal((await ask()).status,422)
 for(let i=0;i<3;i++)await ask()
 assert.equal((await ask()).status,429)
 db.exec("UPDATE usage_limits SET used=CASE WHEN kind='day' THEN 60 ELSE 0 END")
 assert.equal((await ask()).status,429)
 assert.deepEqual(await (await respond(new Request('https://example.org/config'),env)).json(),{groq_configured:true})
})
