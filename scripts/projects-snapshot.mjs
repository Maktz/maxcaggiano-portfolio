// Salva i progetti pubblicati su Sanity in src/data/projects.snapshot.json: è la riserva del sito.
// Se Sanity non risponde (rete, limite del piano, un dominio nuovo senza CORS) si vedono i lavori veri
// dell'ultima build. Gira da solo prima di ogni build; se qui Sanity non risponde, resta la copia nel repo.
import { readFile, writeFile } from 'node:fs/promises';
import { loadEnv } from 'vite';

const out = new URL('../src/data/projects.snapshot.json', import.meta.url);
try {
  const { PROJECTS_QUERY } = await import('../src/sanity/queries.ts');
  const env = loadEnv('production', process.cwd());
  // api e non apicdn: la cache può restare indietro di qualche minuto, e qui si salva appena dopo una modifica
  const url = new URL(`https://${env.VITE_SANITY_PROJECT_ID}.api.sanity.io/v2024-01-01/data/query/${env.VITE_SANITY_DATASET}`);
  url.searchParams.set('query', PROJECTS_QUERY);
  url.searchParams.set('perspective', 'published');
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Sanity risponde ${res.status}`);
  const { result } = await res.json();
  if (!Array.isArray(result) || !result.length) throw new Error('nessun progetto pubblicato');
  const next = `${JSON.stringify(result, null, 1)}\n`;
  const prev = await readFile(out, 'utf8').catch(() => '');
  if (next !== prev) await writeFile(out, next);
  console.log(`[progetti] ${result.length} salvati${next === prev ? ', nessuna novità' : ''}`);
} catch (e) {
  console.warn('[progetti] resta la copia già salvata:', e.message);
}
