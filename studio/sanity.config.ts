import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { visionTool } from '@sanity/vision';
import { schemaTypes } from './schemaTypes';

// Configurazione dello Studio.
//
// projectId e dataset combaciano con quelli che il sito legge in sola lettura
// (src/sanity/client.ts + .env.local). Qui pero' lo Studio e' in SCRITTURA:
// projectId e dataset sono pubblici per costruzione, quindi metterli in chiaro
// non espone nulla. L'autenticazione avviene via browser login al primo avvio.
export default defineConfig({
  name: 'default',
  title: 'Max Caggiano Portfolio',

  projectId: 'iu3awpfi',
  dataset: 'production',

  plugins: [
    structureTool(),
    // Vision: console GROQ integrata, utile per testare le stesse query del sito.
    visionTool(),
  ],

  schema: {
    types: schemaTypes,
  },
});
