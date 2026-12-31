// Le copertine della barra in fondo, in public/tappe/: un quadrato per tappa, ritagliato dal sito vero e, per il CV, dalle sue foto.
// Si rifanno con `npm run covers` quando cambia l'immagine di un lavoro o la forma di una sezione; `npm run covers -- dido` ne rifà una.
// pride.webp non si rifà: è un fotogramma della costruzione del logo, scelto a mano.
// Un lavoro nuovo va aggiunto qui e in COVERED (src/lib/scene/steps.ts): finché non c'è, la barra usa la sua foto.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import puppeteer from 'puppeteer';
import { createServer } from 'vite';

const SIDE = 264;
/** Da quale tappa, il centro del quadrato e il suo lato, in parti della larghezza e dell'altezza dello schermo. */
const STOPS = {
  universo: ['Contatti', 0.745, 0.51, 0.37], polvere: ['Polvere', 0.75, 0.5, 0.4],
  life: ['LIFE', 0.4, 0.288, 0.3], 'nucleo-sonoro': ['Nucleo Sonoro', 0.497, 0.41, 0.23],
  basic: ['BASIC', 0.49, 0.35, 0.33], dido: ['Dido', 0.497, 0.45, 0.26], magnolia: ['Magnolia', 0.606, 0.385, 0.27],
  tutti: ['Tutti', 0.697, 0.438, 0.33], 'il-tuo': ['Il tuo', 0.2, 0.42, 0.3],
  segnali: ['Segnali', 0.29, 0.457, 0.36], rotta: ['Rotta', 0.29, 0.463, 0.35], costruzione: ['Costruzione', 0.2935, 0.475, 0.38], misura: ['Misura', 0.284, 0.432, 0.37],
  foto: ['Foto', 0.516, 0.56, 0.24], territorio: ['Territorio', 0.752, 0.46, 0.3], brand: ['Brand', 0.303, 0.5, 0.36],
  interviste: ['Interviste', 0.268, 0.568, 0.21], talk: ['Talk', 0.755, 0.568, 0.18], contatti: ['Contatti', 0.745, 0.51, 0.37],
};
/** La polvere è fatta per tutto lo schermo: a 98 pixel, senza schiarirla, resta un quadrato nero. */
const DUST = ['universo', 'polvere', 'segnali', 'rotta', 'costruzione', 'misura', 'territorio', 'brand', 'contatti', 'cv-profilo'];
/** Il CV: la sfera della pagina, e le foto delle sue voci. */
const CV = {
  'cv-profilo': [null, 0.2, 0.52, 0.32], 'cv-esperienze': ['cv-media/life.jpg', 0.52, 0.28, 0.42], 'cv-talk': ['cv-media/bari.jpg', 0.62, 0.36, 0.72],
  'cv-studi': ['tutti/aba-napoli-segreteria-vicino.jpg', 0.75, 0.42, 0.46], 'cv-in-breve': ['cv-media/noci.jpg', 0.62, 0.36, 0.62], 'cv-satelliti': ['cv-media/satellite-palco.jpg', 0.52, 0.3, 0.86],
};
const SCREEN = { width: 1512, height: 790 };

/** Quanto si aspetta ogni schermata, in millisecondi. La polvere dopo un po' prende forma: serve prima. */
const WAIT = { Polvere: 1300 };

const only = process.argv.slice(2), wanted = (n) => !only.length || only.includes(n);
const out = process.env.OUT ?? 'public/tappe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await mkdir(out, { recursive: true });
const server = await createServer({ server: { port: 5197 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
// Sanity risponde solo agli indirizzi autorizzati, e questa porta non lo è: senza, qualche foto manca
const browser = await puppeteer.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-web-security'] });

/** Ritaglia il quadrato in una pagina vuota, che non ha regole sulle immagini. */
const cut = async (name, image, [x, y, side]) => {
  const data = await cutter.evaluate(async (src, S, x, y, side, filter) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    const c = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = c.getContext('2d'), l = side * im.naturalWidth;
    g.imageSmoothingQuality = 'high';
    g.filter = filter;
    g.drawImage(im, x * im.naturalWidth - l / 2, y * im.naturalHeight - l / 2, l, l, 0, 0, S, S);
    return c.toDataURL('image/webp', 0.82).split(',')[1];
  }, `data:image/${image.type};base64,${image.data}`, SIDE, x, y, side, DUST.includes(name) ? 'brightness(2.1) contrast(1.12)' : 'none');
  await writeFile(`${out}/${name}.webp`, Buffer.from(data, 'base64'));
};
const cutter = await browser.newPage();
const shoot = async (page) => ({ type: 'png', data: await page.screenshot({ encoding: 'base64' }) });
const HIDE = '.bar,.hud,.cur,.ring,.cities,.peaks{opacity:0!important}';

try {
  const mine = Object.entries(STOPS).filter(([n]) => wanted(n));
  if (mine.length) {
    const page = await browser.newPage();
    await page.setViewport(SCREEN);
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForFunction(() => !document.querySelector('.pre'), { timeout: 40000 });
    await page.addStyleTag({ content: HIDE });
    const go = (stop) => page.evaluate((s) => [...document.querySelectorAll('.gd-c')].find((b) => b.textContent === s)?.click(), stop);
    // le foto dei lavori si scaricano la prima volta che ci si arriva
    await go('LIFE');
    await wait(1500);
    await page.waitForNetworkIdle({ idleTime: 1500, timeout: 20000 }).catch(() => {});
    let at = '', shot = null;
    // le tappe che usano la stessa schermata, una dopo l'altra
    for (const [name, [stop, ...square]] of mine.sort((a, b) => a[1][0].localeCompare(b[1][0]))) {
      if (stop !== at) {
        await go(stop);
        await wait(WAIT[stop] ?? 2300);
        at = stop;
        shot = await shoot(page);
      }
      await cut(name, shot, square);
    }
    await page.close();
  }
  for (const [name, [file, ...square]] of Object.entries(CV).filter(([n]) => wanted(n))) {
    let image = file && { type: 'jpeg', data: (await readFile(`public/${file}`)).toString('base64') };
    if (!image) {
      const page = await browser.newPage();
      await page.setViewport(SCREEN);
      // con il movimento ridotto la sfera del CV è intera da subito
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.goto(`${base}cv.html`, { waitUntil: 'load' });
      await page.addStyleTag({ content: `${HIDE}.cv-main{opacity:0!important}` });
      await wait(2500);
      image = await shoot(page);
    }
    await cut(name, image, square);
  }
} finally {
  await browser.close();
}
// il server di prova resterebbe ad aspettare le connessioni aperte dal sito
process.exit(0);
