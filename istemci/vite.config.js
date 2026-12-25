import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const proxy = { '/api': { target: 'http://127.0.0.1:8010', rewrite: (path) => path.replace(/^\/api/, '') } }

export default defineConfig({
  plugins: [viteSingleFile()],
  esbuild: { jsx: 'automatic' },
  server: { port: 5861, strictPort: true, proxy },
  preview: { proxy },
})
