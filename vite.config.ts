import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@core': here('./src/core'),
      '@server': here('./src/server'),
      '@ui': here('./src/ui'),
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8788',
      '/mcp': 'http://localhost:8788',
    },
  },
})
