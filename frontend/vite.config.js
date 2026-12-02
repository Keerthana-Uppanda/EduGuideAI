import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev server: React on http://localhost:5173, API requests proxied to Django on 127.0.0.1:8000.
// Override the target with VITE_API_TARGET (e.g. when Django runs on another port).
const target = process.env.VITE_API_TARGET || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true, // reachable from Replit / other devices on the network
    allowedHosts: true,
    proxy: {
      '/api': { target, changeOrigin: true },
      '/admin': { target, changeOrigin: true },
      '/static': { target, changeOrigin: true },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
  },
})
