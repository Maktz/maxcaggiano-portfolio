import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { IDENTITY } from './src/data/identity';

/** I dati strutturati nell'<head> di ogni pagina: chi legge è Google, non il visitatore. */
const identity = (): Plugin => ({
  name: 'identity-json-ld',
  transformIndexHtml: () => [
    { tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(IDENTITY), injectTo: 'head' },
  ],
});

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), identity()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // tre pagine: il sito, il CV e la 404, che non caricano la scena 3D
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        cv: fileURLToPath(new URL('./cv.html', import.meta.url)),
        lost: fileURLToPath(new URL('./404.html', import.meta.url)),
      },
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
