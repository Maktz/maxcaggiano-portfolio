// General Sans (Indian Type Foundry) è gratuito e si può tenere sul proprio sito, ma la licenza vieta di
// ridistribuirlo, e il repository è pubblico: il file sta in .gitignore e arriva da Fontshare a ogni build.
// https://www.fontshare.com/licenses/itf-ffl — va usato com'è, senza toglierne i caratteri né convertirlo.
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';

const FILE = new URL('../public/fonts/general-sans/general-sans-variable.woff2', import.meta.url);
// "@1" è la versione variabile: tutti i pesi, da 200 a 700, in un file solo
const CSS = 'https://api.fontshare.com/v2/css?f[]=general-sans@1&display=block';

const download = async () => {
  const css = await (await fetch(CSS)).text();
  const src = css.match(/url\('(?:https:)?(\/\/cdn\.fontshare\.com\/[^']+\.woff2)'\)/)?.[1];
  if (!src) throw new Error('indirizzo del font non trovato');
  const res = await fetch(`https:${src}`);
  const data = Buffer.from(await res.arrayBuffer());
  if (!res.ok || data.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error(`risposta non valida (${res.status})`);
  await mkdir(new URL('.', FILE), { recursive: true });
  await writeFile(FILE, data);
  console.log(`[font] General Sans scaricato, ${Math.round(data.length / 1024)} KB`);
};

if (!existsSync(FILE)) {
  for (let i = 1; ; i++) {
    try {
      await download();
      break;
    } catch (e) {
      // meglio fermare la pubblicazione, e lasciare online la versione di prima, che uscire con un altro carattere
      if (i === 4) throw new Error(`[font] General Sans non scaricato: ${e.message}`);
      await new Promise((r) => setTimeout(r, i * 2000));
    }
  }
}
