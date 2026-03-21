import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  publicDir: 'public',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './client/src'),
      '@shared': path.resolve(__dirname, './client/src/shared'),
      '@assets': path.resolve(__dirname, './attached_assets'),
      '@sandbox': path.resolve(__dirname, './sandbox'),
    },
  },
  server: {
    host: true,           // listen on all interfaces
    port: 5000,
    strictPort: true,
    allowedHosts: true,   // allow replit preview hosts
    hmr: {
      protocol: 'wss',    // Replit preview runs behind HTTPS
      clientPort: 443,    // force WS to 443 so it connects in preview
    },
    watch: {
      usePolling: true,
      interval: 300,      // avoid ENOSPC (watcher limit)
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/ws': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
