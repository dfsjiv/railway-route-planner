import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  build: { emptyOutDir: false },
  preview: { host: '127.0.0.1', port: 43871, strictPort: true },
  server: {
    host: '127.0.0.1',
    port: 43873,
    strictPort: true,
    watch: {
      ignored: ['**/.local/**', '**/.playwright-cli/**', '**/output/**'],
    },
  },
})
