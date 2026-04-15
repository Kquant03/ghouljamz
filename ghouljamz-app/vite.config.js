import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/ws':      { target: 'ws://localhost:8000',   ws: true },
      '/analyze': { target: 'http://localhost:8000', changeOrigin: true },
      '/archive': { target: 'http://localhost:8000', changeOrigin: true },
      '/health':  { target: 'http://localhost:8000', changeOrigin: true },
    },
  },
  build: {
    target:     'esnext',
    sourcemap:  true,
    rollupOptions: {
      output: { manualChunks: { vendor: ['react','react-dom'] } }
    }
  }
});
