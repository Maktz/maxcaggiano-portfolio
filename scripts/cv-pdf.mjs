// Crea public/max-caggiano-cv.pdf dalla pagina /cv: stessi dati, nessuna seconda versione da aggiornare.
// Uso: npm run cv:pdf (dopo ogni modifica a src/data/cv.ts).
import puppeteer from 'puppeteer';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5199 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await puppeteer.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  // il PDF è pubblico: Random Grotesque non ci deve finire dentro, si usa Mona Sans (OFL)
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.url().includes('/fonts/rg/') ? r.abort() : r.continue()));
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(`${base}cv.html`, { waitUntil: 'networkidle0' });
  await page.evaluate(async () => {
    window.dispatchEvent(new Event('beforeprint'));
    const img = document.querySelector('.paper img');
    if (!img?.src.startsWith('data:')) throw new Error('la sfera non è stata disegnata');
    await img.decode();
  });
  await page.emulateMediaType('print');
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: 'public/max-caggiano-cv.pdf', preferCSSPageSize: true, printBackground: true });
} finally {
  await browser.close();
  await server.close();
}
