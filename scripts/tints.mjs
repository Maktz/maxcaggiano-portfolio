// Il colore medio delle immagini del sito, in src/data/tints.json: si vede al loro posto finché non arrivano.
// Schede, reel, nuvola di foto e interviste. La parete dei lavori non ne ha bisogno: lì resta l'immagine di prima.
// Gira prima di ogni build e dopo `npm run video:posters`: calcola solo quelli che mancano. Se la rete non risponde resta quello che c'è,
// e un'immagine senza colore si comporta come prima.
// Le chiavi sono le prime sei cifre del file su Sanity, o il nome per le immagini del repository. Vuoto = l'immagine è trasparente.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const out = new URL('../src/data/tints.json', import.meta.url);
const pub = fileURLToPath(new URL('../public/', import.meta.url));
const done = existsSync(out) ? JSON.parse(await readFile(out, 'utf8')) : {};

/** Il colore di un PNG di un solo pixel, a tre cifre: per una macchia di attesa bastano. */
const pixel = (png) => {
  let at = 8, type = 0, depth = 8, plte, trns;
  const data = [];
  while (at < png.length) {
    const n = png.readUInt32BE(at), k = png.toString('latin1', at + 4, at + 8), body = png.subarray(at + 8, at + 8 + n);
    if (k === 'IHDR') { depth = body[8]; type = body[9]; }
    if (k === 'PLTE') plte = body;
    if (k === 'tRNS') trns = body;
    if (k === 'IDAT') data.push(body);
    at += 12 + n;
  }
  const px = inflateSync(Buffer.concat(data)).subarray(1), step = depth === 16 ? 2 : 1, v = (i) => px[i * step];
  let rgba;
  if (type === 3) { const i = px[0] >> (8 - depth); rgba = [plte[i * 3], plte[i * 3 + 1], plte[i * 3 + 2], trns?.[i] ?? 255]; }
  else if (type === 0 || type === 4) { const g = depth < 8 ? (px[0] >> (8 - depth)) * (255 / (2 ** depth - 1)) : v(0); rgba = [g, g, g, type === 4 ? v(1) : 255]; }
  else rgba = [v(0), v(1), v(2), type === 6 ? v(3) : 255];
  return rgba[3] < 250 ? '' : rgba.slice(0, 3).map((c) => Math.round(c / 17).toString(16)).join('');
};

const projects = await readFile(new URL('../src/data/projects.snapshot.json', import.meta.url), 'utf8');
const images = [...new Set(projects.match(/https:\/\/cdn\.sanity\.io\/images\/[^"?\\ ]+/g) ?? [])];
// la copertina di un progetto arriva come riferimento, non come indirizzo
const [, id, set] = images[0]?.match(/images\/(\w+)\/(\w+)\//) ?? [];
for (const [, hash, size, ext] of projects.matchAll(/"image-([0-9a-f]+)-(\d+x\d+)-(\w+)"/g)) images.push(`https://cdn.sanity.io/images/${id}/${set}/${hash}-${size}.${ext}`);
const keyOf = (u) => u.split('/').pop().slice(0, 6);
const todo = [...new Map(images.map((u) => [keyOf(u), u]))].filter(([k]) => done[k] === undefined);
let fresh = 0;
const work = async () => {
  for (let j = todo.shift(); j; j = todo.shift()) {
    try {
      // un pixel solo: la media di tutta l'immagine la fa Sanity
      const res = await fetch(`${j[1]}?w=1&h=1&fit=crop&fm=png`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      done[j[0]] = pixel(Buffer.from(await res.arrayBuffer()));
      fresh += 1;
    } catch { /* la prossima volta */ }
  }
};
await Promise.all(Array.from({ length: 8 }, work));

// copertine dei video, tagli dei reel, foto dei lavori, foto di Max e della stampa stanno nel repository: li legge `sips`, che c'è solo sul Mac dove si preparano
if (process.platform === 'darwin') {
  const local = ['video', 'reel', 'foto', 'storia', 'cv-media'].flatMap((d) => readdirSync(join(pub, d)).filter((f) => (d === 'storia' ? /-s\.webp$/ : /\.(webp|jpg)$/).test(f)).map((f) => [d === 'video' ? f.slice(0, 6) : f.replace(/(-\d+)?\.\w+$/, ''), join(pub, d, f)]));
  const tmp = await mkdtemp(join(tmpdir(), 'tinte-'));
  for (const [k, f] of local) {
    if (done[k] !== undefined) continue;
    execFileSync('sips', ['-s', 'format', 'png', '-z', '1', '1', f, '--out', join(tmp, 'x.png')], { stdio: 'ignore' });
    done[k] = pixel(await readFile(join(tmp, 'x.png')));
    fresh += 1;
  }
  await rm(tmp, { recursive: true });
}
if (fresh) await writeFile(out, `${JSON.stringify(Object.fromEntries(Object.entries(done).sort(([a], [b]) => (a < b ? -1 : 1))))}\n`);
console.log(`[colori] ${Object.keys(done).length} immagini${fresh ? `, ${fresh} nuove` : ', nessuna novità'}`);
process.exit(0);
