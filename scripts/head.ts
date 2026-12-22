// Quello che le altre app leggono dall'<head>: icona, dati strutturati e anteprima dei link.
// Una pagina statica per ogni progetto, perché WhatsApp, LinkedIn e gli altri non eseguono il codice del sito:
// senza, un link a LIFE mostrerebbe l'anteprima della home.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import { IDENTITY } from '../src/data/identity';
import { slugOf } from '../src/lib/projectPath';

// il dominio lo dice Vercel: quando maxcaggiano.it sarà collegato, le anteprime lo useranno da sole
const SITE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'maxcaggiano-portfolio.vercel.app'}`;
const SNAPSHOT = 'src/data/projects.snapshot.json';

interface Card { title: string; description: string; image: string; alt: string; path: string }
interface Saved { title: string; brief?: string | null; mainImage?: { asset?: { _ref?: string } } | null }

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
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
  // una locandina ritagliata in orizzontale perderebbe il titolo
  const fit = m && Number(m[2]) / Number(m[3]) < 1.2 ? 'fit=fill&bg=18181B' : 'fit=crop';
  return m
    ? `https://cdn.sanity.io/images/${process.env.VITE_SANITY_PROJECT_ID ?? 'iu3awpfi'}/${process.env.VITE_SANITY_DATASET ?? 'production'}/${m[1]}-${m[2]}x${m[3]}.${m[4]}?w=1200&h=630&${fit}&fm=jpg&q=82`
    : null;
};

export const head = (): Plugin => ({
  name: 'head',
  transformIndexHtml(html, ctx) {
    const tags: HtmlTagDescriptor[] = [
      { tag: 'link', attrs: { rel: 'icon', href: '/icon.png', sizes: '96x96', type: 'image/png' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }, injectTo: 'head' },
      { tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(IDENTITY), injectTo: 'head' },
    ];
    // la 404 non si condivide
    if (ctx.path.includes('404')) return tags;
    const cv = ctx.path.includes('cv');
    const card: Card = {
      title: titleOf(html),
      description: descriptionOf(html),
      image: `${SITE}/${cv ? 'og-cv.jpg' : 'og.jpg'}`,
      alt: cv ? 'La nebulosa del CV di Max Caggiano, completa' : 'Una nebulosa di polvere e il titolo «Ogni brand merita il suo universo»',
      path: cv ? '/cv' : '/',
    };
    return [...tags, ...entries(card).map(([k, name, content]) => ({ tag: 'meta', attrs: { [k]: name, content }, injectTo: 'head' as const }))];
  },
  // le pagine dei progetti: la home, con l'anteprima del progetto
  closeBundle() {
    if (!existsSync('dist/index.html')) return;
    const home = readFileSync('dist/index.html', 'utf8');
    mkdirSync('dist/lavori', { recursive: true });
    for (const p of JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as Saved[]) {
      const image = coverOf(p);
      const slug = slugOf(p.title);
      if (!image || !slug) continue;
      const card: Card = { title: `${p.title}, Max Caggiano`, description: short(p.brief?.trim() || descriptionOf(home)), image, alt: `Copertina di ${p.title}`, path: `/lavori/${slug}` };
      const html = entries(card).reduce(
        (h: string, [k, name, content]: [string, string, string]) => h.replace(new RegExp(`(<meta ${k}="${name}" content=")[^"]*"`), (_, a: string) => `${a}${esc(content)}"`),
        home,
      );
      writeFileSync(`dist/lavori/${slug}.html`, html);
    }
  },
});

/**
 * Random Grotesque sta solo sul Mac di Max, finché la licenza non è verificata. Dove manca, il suo indirizzo
 * esce dal foglio di stile: il sito online chiedeva quattro font inesistenti prima di passare a Mona Sans.
 */
export const localFonts = (): Plugin => ({
  name: 'local-fonts',
  enforce: 'pre',
  transform(code, id) {
    if (!id.split('?')[0].endsWith('.css') || existsSync('public/fonts/rg')) return null;
    return { code: code.replace(/url\(\/fonts\/rg\/[^)]*\)\s*format\("opentype"\),\s*/g, ''), map: null };
  },
});
