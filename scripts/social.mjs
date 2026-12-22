// Crea le anteprime dei link (public/og.jpg, public/og-cv.jpg) e le icone PNG da public/icon.svg.
// Le anteprime sono il sito vero, fotografato: se cambia l'apertura si rifanno con `npm run social`.
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5198 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await puppeteer.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const page = await browser.newPage();
  // le immagini sono pubbliche: Random Grotesque non ci deve finire dentro, si usa Mona Sans (OFL)
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.url().includes('/fonts/rg/') ? r.abort() : r.continue()));
  await page.setViewport({ width: 1200, height: 630 });
  // in un'anteprima il menu non si può toccare: restano la scena, il titolo e il nome
  const clean = () => page.addStyleTag({ content: '.hud-nav,.hud-tr,.bar,.cur,.ring,.cap,.cv .hud,.cv-head .t-body,.cv-act{display:none!important}' });

  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => !document.querySelector('.pre'), { timeout: 40000 });
  await clean();
  await wait(4000);
  await page.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 88 });

  // con il movimento ridotto la sfera del CV è intera da subito
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(`${base}cv.html`, { waitUntil: 'networkidle0' });
  await clean();
  await wait(1200);
  await page.screenshot({ path: 'public/og-cv.jpg', type: 'jpeg', quality: 88 });

  const svg = `data:image/svg+xml;base64,${readFileSync('public/icon.svg').toString('base64')}`;
  // sulla schermata del telefono l'icona non può essere trasparente: prende il fondo del sito
  for (const [name, size, bg, pad] of [['icon.png', 96, 'transparent', 0], ['apple-touch-icon.png', 180, '#18181B', 30]]) {
    await page.setViewport({ width: size, height: size });
    await page.setContent(`<body style="margin:0;background:${bg}"><img src="${svg}" style="display:block;box-sizing:border-box;padding:${pad}px" width="${size}" height="${size}">`);
    await page.screenshot({ path: `public/${name}`, omitBackground: true });
  }
} finally {
  await browser.close();
  await server.close();
}
