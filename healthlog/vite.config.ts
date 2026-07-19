import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Served from https://wesleych3n.github.io/apps/healthlog/
  base: '/apps/healthlog/',
  plugins: [react()],
})
