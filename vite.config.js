import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { flamsAccounts } from './server/accounts.js'

export default defineConfig({
  plugins: [viteSingleFile(), flamsAccounts()],
  esbuild: { jsx: 'automatic' },
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.flams-data/**'] } },
})
