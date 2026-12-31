import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { head } from './scripts/head';
import slot from './api/slot.mjs';
import slots from './api/slots.mjs';

/** In locale le funzioni di Vercel le serve Vite, così il pulsante e il calendario mostrano le date vere anche qui. */
const api = (): Plugin => ({
  name: 'api',
  configureServer: (s) => {
    s.middlewares.use('/api/slots', (q, r) => void slots(q, r));
    s.middlewares.use('/api/slot', (q, r) => void slot(q, r));
  },
});

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), head(), api()],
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
      // il foglio di stile ha sempre lo stesso nome: a ogni pubblicazione Vercel toglie subito i file di prima,
      // e chi apriva il sito in quel momento restava con una pagina bianca, senza stile
      output: { assetFileNames: (a) => (a.name?.endsWith('.css') ? 'assets/[name][extname]' : 'assets/[name]-[hash][extname]') },
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
