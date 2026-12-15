import { defineCliConfig } from 'sanity/cli';

// Configurazione della CLI di Sanity (usata da `sanity deploy`, `sanity login`,
// `sanity manage`, ecc.).
//
// È SEPARATA da sanity.config.ts, che governa invece lo Studio (la UI). La CLI
// ha bisogno dei soli identificativi di progetto/dataset per sapere DOVE
// pubblicare: senza questo file comandi come `sanity deploy` falliscono con
// "no such file" o "no project configured".
//
// projectId e dataset combaciano con quelli del sito e dello Studio, e sono
// pubblici per costruzione (li vedi nell'URL di ogni immagine e chiamata API).
// Nessun token va qui: l'autenticazione resta a carico di `sanity login`.
export default defineCliConfig({
  api: {
    projectId: 'iu3awpfi',
    dataset: 'production',
  },
  // l'indirizzo già in uso (maxcaggianocms.sanity.studio): così `sanity deploy` non chiede ogni volta dove pubblicare
  studioHost: 'maxcaggianocms',
});
