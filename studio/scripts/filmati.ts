// Porta i filmati leggeri del sito (quelli in public/) sulla CDN di Sanity e scrive dove sono in src/data/films.json.
// Dal server del sito scendevano tutti sulla stessa connessione delle foto, e su una linea che perde pacchetti la bloccavano per secondi.
// La CDN di Sanity usa HTTP/3, li tiene in memoria per un anno e serve già le immagini dei progetti.
// I file locali restano dove sono: se la CDN non risponde il sito usa quelli.
// Uso: npm run video:cdn, dopo npm run video:posters. Carica solo i filmati nuovi o cambiati, riconosciuti dal contenuto.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as cli from 'sanity/cli';

const client = ((cli as unknown as { default?: typeof cli }).default ?? cli).getCliClient({ apiVersion: '2024-01-01' });
// si lancia da studio/
const root = join(process.cwd(), '..');
const out = join(root, 'src/data/films.json');
const { projectId, dataset } = client.config();

const run = async () => {
  const saved: Record<string, string> = existsSync(out) ? JSON.parse(await readFile(out, 'utf8')).files : {};
  const paths = (await Promise.all(['video', 'reel', 'tutti', 'cv-media'].map(async (d) => (await readdir(join(root, 'public', d))).filter((f) => f.endsWith('.mp4')).map((f) => `/${d}/${f}`)))).flat().sort();
  const files: Record<string, string> = {};
  const todo: { path: string; id: string; film: Buffer }[] = [];
  for (const path of paths) {
    const film = await readFile(join(root, 'public', path));
    const id = createHash('sha1').update(film).digest('hex');
    if (saved[path] === id) files[path] = id;
    else todo.push({ path, id, film });
  }
  console.log(`[filmati] ${paths.length} in tutto, ${todo.length} da portare sulla CDN (${(todo.reduce((n, t) => n + t.film.length, 0) / 1e6).toFixed(1)} MB)`);
  if (process.env.DRY) return;
  const save = () => writeFile(out, `${JSON.stringify({ base: `https://cdn.sanity.io/files/${projectId}/${dataset}/`, files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) }, null, 0)}\n`);
  const work = async () => {
    for (let t = todo.shift(); t; t = todo.shift()) {
      const doc = await client.assets.upload('file', t.film, { filename: t.path.slice(1).replace('/', '-'), contentType: 'video/mp4', label: 'filmato leggero del sito' });
      if (doc.sha1hash !== t.id) throw new Error(`${t.path}: sulla CDN è arrivato un file diverso`);
      files[t.path] = t.id;
      await save();
      console.log('ok', t.path, `${Math.round(t.film.length / 1024)} KB`);
    }
  };
  await Promise.all([work(), work(), work()]);
  await save();
};

run().catch((e) => { console.error(e); process.exit(1); });
