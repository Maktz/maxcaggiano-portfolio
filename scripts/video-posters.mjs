// Una copertina leggera per ogni video dei progetti: public/video/<id>.webp e src/data/posters.json.
// Nella sfera di una scheda si vede la copertina, il video si apre solo in grande: senza, il browser
// scarica decine di MB solo per mostrare il primo fotogramma.
// Uso: npm run video:posters, dopo aver caricato un video nuovo su Sanity. Rifà solo quelle che mancano.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import puppeteer from 'puppeteer';

const dir = new URL('../public/video/', import.meta.url);
const out = new URL('../src/data/posters.json', import.meta.url);
const projects = JSON.parse(await readFile(new URL('../src/data/projects.snapshot.json', import.meta.url), 'utf8'));
const urls = projects.flatMap((p) => p.gallery ?? []).filter((g) => g.mimeType?.startsWith('video')).map((g) => g.url);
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
// restano solo le copertine dei video ancora in uso
const used = Object.fromEntries(urls.map(idOf).filter((id) => done[id]).map((id) => [id, done[id]]));
await writeFile(out, `${JSON.stringify(used, null, 1)}\n`);
await browser.close();
process.exit(0);
