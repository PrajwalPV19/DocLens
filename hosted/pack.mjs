import fs from 'node:fs'
const html=fs.readFileSync('dist/client/index.html','utf8')
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js','const HOME_HTML='+JSON.stringify(html)+';\n'+fs.readFileSync('worker.js','utf8'))
