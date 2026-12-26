import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const api = 'http://127.0.0.1:8000'
const proxy = { '/ask': api, '/sample': api, '/config': api }

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
})
