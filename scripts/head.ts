// Quello che le altre app leggono dall'<head>: icona, dati strutturati e anteprima dei link.
// Una pagina statica per ogni progetto, perché WhatsApp, LinkedIn e gli altri non eseguono il codice del sito:
// senza, un link a LIFE mostrerebbe l'anteprima della home.
// Qui nascono anche i testi già scritti nella pagina (static.ts), gli indirizzi canonici, la sitemap e robots.txt.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import { identity, maxId } from '../src/data/identity';
import { slugOf } from '../src/lib/projectPath';
import { cvText, esc, homeText, projectText, type Saved } from './static';

// il dominio lo dice Vercel: quando maxcaggiano.it sarà collegato, le anteprime lo useranno da sole
const SITE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'maxcaggiano-portfolio.vercel.app'}`;
const SNAPSHOT = 'src/data/projects.snapshot.json';

interface Card { title: string; description: string; image: string; alt: string; path: string }

const saved = (): Saved[] => (JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as Saved[]).filter((p) => slugOf(p.title));
const graph = (nodes: object[]) => JSON.stringify({ '@context': 'https://schema.org', '@graph': [...identity(SITE), ...nodes] }).replace(/</g, '\\u003c');
const ROOT = '<div id="root"></div>';
const fill = (html: string, text: string) => html.replace(ROOT, () => `<div id="root">${text}</div>`);
const short = (s: string): string => (s.length <= 200 ? s : `${s.slice(0, 197).replace(/\s+\S*$/, '')}…`);

const entries = (c: Card): [string, string, string][] => [
  ['property', 'og:type', 'website'],
  ['property', 'og:locale', 'it_IT'],
  ['property', 'og:site_name', 'Max Caggiano'],
  ['property', 'og:title', c.title],
  ['property', 'og:description', c.description],
  ['property', 'og:url', SITE + c.path],
  ['property', 'og:image', c.image],
  ['property', 'og:image:width', '1200'],
  ['property', 'og:image:height', '630'],
  ['property', 'og:image:alt', c.alt],
  ['name', 'twitter:card', 'summary_large_image'],
];

const textIn = (html: string, re: RegExp): string => html.match(re)?.[1] ?? '';
const titleOf = (html: string) => textIn(html, /<title>([^<]*)<\/title>/);
const descriptionOf = (html: string) => textIn(html, /<meta name="description" content="([^"]*)"/);

/** La copertina di Sanity nel formato delle anteprime: ritagliata, o intera sul fondo del sito se è verticale. */
const coverOf = (p: Saved): string | null => {
  const m = p.mainImage?.asset?._ref?.match(/^image-([0-9a-f]+)-(\d+)x(\d+)-(\w+)$/);
  // il ritaglio scelto nello Studio vale anche qui
  const { top = 0, bottom = 0, left = 0, right = 0 } = p.mainImage?.crop ?? {};
  const [W, H] = [Number(m?.[2]), Number(m?.[3])];
  const box = [left * W, top * H, (1 - left - right) * W, (1 - top - bottom) * H].map(Math.round);
  const rect = m && (top || bottom || left || right) ? `rect=${box.join(',')}&` : '';
  // una locandina ritagliata in orizzontale perderebbe il titolo
  const fit = box[2] / box[3] < 1.2 ? 'fit=fill&bg=18181B' : 'fit=crop';
  return m
    ? `https://cdn.sanity.io/images/${process.env.VITE_SANITY_PROJECT_ID ?? 'iu3awpfi'}/${process.env.VITE_SANITY_DATASET ?? 'production'}/${m[1]}-${m[2]}x${m[3]}.${m[4]}?${rect}w=1200&h=630&${fit}&fm=jpg&q=82`
    : null;
};

export const head = (): Plugin => ({
  name: 'head',
  transformIndexHtml(html, ctx) {
    const tags: HtmlTagDescriptor[] = [
      { tag: 'link', attrs: { rel: 'icon', href: '/icon.png', sizes: '96x96', type: 'image/png' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }, injectTo: 'head' },
    ];
    // la 404 non si condivide e non si cerca
    if (ctx.path.includes('404')) return [...tags, { tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' }];
    const cv = ctx.path.includes('cv');
    const about = cv
      ? { '@type': 'ProfilePage', '@id': `${SITE}/cv`, name: titleOf(html), inLanguage: 'it', mainEntity: maxId(SITE) }
      : { '@type': 'WebSite', '@id': `${SITE}/#sito`, url: `${SITE}/`, name: 'Max Caggiano', inLanguage: 'it', author: maxId(SITE) };
    tags.push(
      { tag: 'script', attrs: { type: 'application/ld+json' }, children: graph([about]), injectTo: 'head' },
      // prima di tutto il resto: i testi già pronti non devono mai lampeggiare sotto la scena
      { tag: 'script', children: "document.documentElement.classList.add('js')", injectTo: 'head-prepend' },
      { tag: 'link', attrs: { rel: 'canonical', href: SITE + (cv ? '/cv' : '/') }, injectTo: 'head' },
    );
    const card: Card = {
      title: titleOf(html),
      description: descriptionOf(html),
      image: `${SITE}/${cv ? 'og-cv.jpg' : 'og.jpg'}`,
      alt: cv ? 'La nebulosa del CV di Max Caggiano, completa' : 'Una nebulosa di polvere e il titolo «Ogni brand merita il suo universo»',
      path: cv ? '/cv' : '/',
    };
    return {
      html: ctx.server ? html : fill(html, cv ? cvText() : homeText(saved())),
      tags: [...tags, ...entries(card).map(([k, name, content]) => ({ tag: 'meta', attrs: { [k]: name, content }, injectTo: 'head' as const }))],
    };
  },
  // le pagine dei progetti: la home, con i testi, il titolo e l'anteprima del progetto
  closeBundle() {
    if (!existsSync('dist/index.html')) return;
    const home = readFileSync('dist/index.html', 'utf8');
    mkdirSync('dist/lavori', { recursive: true });
    const all = saved();
    const homeTitle = titleOf(home);
    const swap = (h: string, re: RegExp, to: string) => {
      if (!re.test(h)) throw new Error(`head: nella home manca ${re}`);
      return h.replace(re, () => to);
    };
    for (const p of all) {
      const path = `/lavori/${slugOf(p.title)}`;
      const image = coverOf(p) ?? `${SITE}/og.jpg`;
      const description = short(p.brief?.trim() || descriptionOf(home));
      const title = `${p.title}, Max Caggiano`;
      const card: Card = { title, description, image, alt: `Copertina di ${p.title}`, path };
      const year = String(p.year ?? '').match(/\d{4}/)?.[0];
      const work = {
        '@type': 'CreativeWork', '@id': SITE + path, url: SITE + path, name: p.title, description, image, inLanguage: 'it',
        creator: maxId(SITE), ...(year && { dateCreated: year }), ...(p.deliverables?.length && { keywords: p.deliverables.join(', ') }),
      };
      let html = entries(card).reduce((h, [k, name, content]) => swap(h, new RegExp(`<meta ${k}="${name}" content="[^"]*"`), `<meta ${k}="${name}" content="${esc(content)}"`), home);
      html = swap(html, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
      html = swap(html, /<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(description)}"`);
      html = swap(html, /<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${SITE}${path}"`);
      html = swap(html, /<script type="application\/ld\+json">[^<]*<\/script>/, `<script type="application/ld+json">${graph([work])}</script>`);
      // chiusa la scheda si torna alla home, e con lei al suo titolo (Experience)
      html = swap(html, /<html lang="it"/, `<html lang="it" data-title="${esc(homeTitle)}"`);
      html = swap(html, /<div class="st">[\s\S]*<\/main><\/div>/, projectText(p, all));
      writeFileSync(`dist${path}.html`, html);
    }
    const urls = ['/', '/cv', ...all.map((p) => `/lavori/${slugOf(p.title)}`)];
    writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
    writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  },
});
