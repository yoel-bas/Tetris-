import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The client is a Single Page Application. In dev, Vite serves the client with HMR
// on port 5173 and proxies the socket.io transport to the Node server on port 3000.
// In production, `vite build` emits `dist/` which the Node server serves directly.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
