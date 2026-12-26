import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { respond } from './worker.js'
export default defineConfig({
  plugins: [react(), {name:'local-search',configureServer(server){
    server.middlewares.use('/config',async(_,res)=>{
      const response=await respond(new Request('http://localhost/config'),{})
      res.setHeader('content-type','application/json')
      res.end(await response.text())
    })
  }}],
  build:{outDir:'dist/client',target:'es2022',emptyOutDir:true},
  server:{allowedHosts:['terminal.local']}
})
