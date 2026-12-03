import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const backendTarget = 'http://127.0.0.1:8765'
const backendProxy = () => ({
  target: backendTarget,
  changeOrigin: true,
  configure(proxy) {
    proxy.on('proxyReq', (proxyRequest, request) => {
      // Preserve the backend's same-origin check through the local dev proxy.
      // A different caller origin is left unchanged and rejected by the backend.
      if (request.headers.origin === `http://${request.headers.host}`) {
        proxyRequest.setHeader('Origin', backendTarget)
      }
    })
  },
})

export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'docs' },
  server: { proxy: { '/api': backendProxy(), '/samples': backendProxy() } },
})
