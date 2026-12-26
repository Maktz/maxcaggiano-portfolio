// Le versioni leggere di ogni video dei progetti, in public/video/, con i loro dati in src/data/posters.json:
//   <id>.webp     la copertina
//   <id>.mp4      l'anteprima muta di 8 secondi che gira da sola nelle schede
//   <id>-web.mp4  il video intero per il web, solo se l'originale è troppo pesante o in un formato che non tutti leggono
// Senza, aprire una scheda scaricherebbe decine di MB.
// Uso: npm run video:posters, dopo aver caricato un video nuovo su Sanity. Rifà solo quello che manca.
// Le versioni in movimento si creano solo su un Mac con gli strumenti di Xcode (scripts/video-light.swift).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const dir = new URL('../public/video/', import.meta.url);
const out = new URL('../src/data/posters.json', import.meta.url);
const projects = JSON.parse(await readFile(new URL('../src/data/projects.snapshot.json', import.meta.url), 'utf8'));
// i video della galleria e quelli dentro il racconto, una volta sola
const urls = [...new Set(projects.flatMap((p) => [
  ...(p.gallery ?? []).filter((g) => g.mimeType?.startsWith('video')).map((g) => g.url),
  ...(p.processImages ?? []).flatMap((f) => f.clips ?? []),
]))];
const idOf = (u) => u.split('/').pop().replace(/\.\w+$/, '');
const done = existsSync(out) ? JSON.parse(await readFile(out, 'utf8')) : {};
const todo = urls.filter((u) => !done[idOf(u)]);

await mkdir(dir, { recursive: true });
const browser = await puppeteer.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const work = async () => {
  // un contesto per pagina: così restano tutte in primo piano e si possono fotografare insieme.
  // Si fotografa la pagina, non si legge il video con un canvas: la CDN dei file di Sanity non lo permette
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: 560, height: 1000 });
  for (let u = todo.shift(); u; u = todo.shift()) {
    try {
      await page.setContent('<body style="margin:0"><video muted playsinline preload="auto" style="display:block;width:560px"></video>');
      const r = await page.evaluate(async (src) => {
        const v = document.querySelector('video');
        const on = (e, ms) => new Promise((ok, no) => {
          v.addEventListener(e, ok, { once: true });
          v.addEventListener('error', () => no(new Error('video illeggibile')), { once: true });
          setTimeout(() => no(new Error('troppo lento')), ms);
        });
        const meta = on('loadedmetadata', 15000);
        v.src = src;
        await meta;
        // non il primo fotogramma: spesso è nero o vuoto
        const seek = on('seeked', 25000);
        v.currentTime = v.duration * 0.3;
        await seek;
        await new Promise((ok) => setTimeout(ok, 300));
        return { ratio: Number((v.videoWidth / v.videoHeight).toFixed(4)), seconds: Math.round(v.duration) };
      }, u);
      const shot = await (await page.$('video')).screenshot({ type: 'webp', quality: 80 });
      await writeFile(new URL(`${idOf(u)}.webp`, dir), shot);
      done[idOf(u)] = r;
      console.log('ok', idOf(u).slice(0, 8), r.ratio, `${r.seconds}s`, `${Math.round(shot.length / 1024)} KB`);
    } catch (e) {
      console.warn('salto', idOf(u).slice(0, 8), e.message);
    }
  }
};
await Promise.all([work(), work(), work(), work()]);

// le versioni in movimento, una alla volta: ognuna usa già tutta la scheda video
/** Oltre questo peso, o se non è H.264, l'originale non va bene per il web. */
const HEAVY = 100e6;
const moving = urls.filter((u) => done[idOf(u)] && !existsSync(new URL(`${idOf(u)}.mp4`, dir)));
if (moving.length) {
  const tmp = await mkdtemp(join(tmpdir(), 'video-'));
  const tool = join(tmp, 'light');
  execFileSync('swiftc', ['-O', '-suppress-warnings', fileURLToPath(new URL('video-light.swift', import.meta.url)), '-o', tool]);
  for (const u of moving) {
    const id = idOf(u);
    const file = join(tmp, u.split('/').pop());
    const bytes = Buffer.from(await (await fetch(u)).arrayBuffer());
    await writeFile(file, bytes);
    const light = (name, ...args) => JSON.parse(execFileSync(tool, [file, fileURLToPath(new URL(name, dir)), ...args], { encoding: 'utf8' }));
    const { start, width, codec } = light(`${id}.mp4`, '540', '800', '8');
    const web = bytes.length > HEAVY || codec !== 'avc1';
    if (web) light(`${id}-web.mp4`, '1080', '2600', '999', 'audio');
    done[id] = { ...done[id], width, start, ...(web ? { web } : {}) };
    console.log('in movimento', id.slice(0, 8), codec, `${width}px`, web ? 'con versione per il web' : '');
    await rm(file);
  }
  await rm(tmp, { recursive: true });
}
// restano solo le copertine dei video ancora in uso
const used = Object.fromEntries(urls.map(idOf).filter((id) => done[id]).map((id) => [id, done[id]]));
await writeFile(out, `${JSON.stringify(used, null, 1)}\n`);
await browser.close();
process.exit(0);
