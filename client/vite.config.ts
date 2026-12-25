import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const SERVER = 'http://127.0.0.1:8300';
const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root,
  base: '/',
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    target: 'es2023',
    sourcemap: false,
    chunkSizeWarningLimit: 3000,
  },
  server: {
    host: '127.0.0.1',
    port: 5180,
    proxy: {
      // The server accepts only its own origin, so the development origin is rewritten on the way.
      '/api': { target: SERVER, changeOrigin: true, headers: { origin: SERVER } },
      '/ws': { target: SERVER, changeOrigin: true, ws: true, headers: { origin: SERVER } },
      '/live': { target: SERVER, changeOrigin: true, ws: true, headers: { origin: SERVER } },
    },
  },
});
