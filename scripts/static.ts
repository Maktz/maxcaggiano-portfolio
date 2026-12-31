// I testi del sito già scritti nella pagina, prima che il codice parta.
// Quasi nessun crawler delle AI esegue JavaScript, e senza questi testi troverebbe una pagina vuota.
// Sono gli stessi dati che poi usa React, che al primo disegno prende il loro posto: due versioni non esistono.
// Chi ha JavaScript non li vede mai (.st in sistema.css); chi non lo ha legge un sito di solo testo.
import { CV_ENTRIES, CV_INTRO, CV_PDF, CV_SECTIONS, LINKEDIN_URL, SATELLITES } from '../src/data/cv';
import { PHOTOS } from '../src/data/photos';
import { PRESS, PRESS_QUOTES, TALKS } from '../src/data/press';
import { OTHER_WORKS } from '../src/data/allWorks';
import { CITIES } from '../src/data/cities';
import { SUMMITS } from '../src/data/summits';
import { ABOUT_FACTS, METHOD_COPY, OPENING, SIDE, STATIONS } from '../src/data/sistema';
import { slugOf } from '../src/lib/projectPath';
import { keepParagraphs, paragraphs, stripTags, toStory } from '../src/lib/storyText';
import type { SanityStoryBlock } from '../src/sanity/queries';

export interface Saved {
  title: string;
  brief?: string | null;
  client?: string | null;
  year?: string | number | null;
  role?: string | null;
  deliverables?: string[] | null;
  statement?: string | null;
  story?: SanityStoryBlock[] | null;
  keyMetrics?: { label?: string | null; value?: string | null }[] | null;
  liveUrl?: string | null;
  instagramUrl?: string | null;
  mainImage?: { asset?: { _ref?: string }; crop?: { top?: number; bottom?: number; left?: number; right?: number } | null } | null;
}

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const p = (s?: string | null) => (s?.trim() ? `<p>${esc(s.trim())}</p>` : '');
const li = (rows: string[]) => (rows.length ? `<ul>${rows.map((r) => `<li>${r}</li>`).join('')}</ul>` : '');
const a = (href: string, label: string) => `<a href="${esc(href)}">${esc(label)}</a>`;
const join = (...parts: (string | null | undefined)[]) => parts.map((x) => x?.trim()).filter(Boolean).join(', ');
const titleOf = (id: string) => STATIONS.find((s) => s.id === id)!.wide.join(' ');

const wrap = (main: string) =>
  `<div class="st"><header><nav>${li([a('/', 'Max Caggiano'), a('/cv', 'CV'), a(LINKEDIN_URL, 'LinkedIn')])}</nav></header><main>${main}</main></div>`;

const workLinks = (all: Saved[]) =>
  li(all.map((w) => `${a(`/lavori/${slugOf(w.title)}`, w.title)}. ${esc(join(w.role, String(w.year ?? '')))}. ${esc(w.brief?.trim() ?? '')}`));

export const homeText = (all: Saved[]): string =>
  wrap(
    [
      `<h1>${esc(titleOf('hero'))}</h1>`,
      p(`${OPENING.role}. ${OPENING.claim.join(' ')}. ${OPENING.tools}. ${OPENING.where.join(' e ')}. ${OPENING.member}.`),
      `<section><h2>Lavori</h2>${workLinks(all)}<h3>Tutti gli altri</h3>${li(OTHER_WORKS.map((w) => `${esc(w.name)}: ${esc(w.what)}${w.more ? `. ${esc(w.more)}` : ''}`))}</section>`,
      `<section><h2>Metodo</h2><p>${esc(titleOf('man'))}, ${esc(titleOf('form'))}.</p>${['s0', 's1', 's2', 's3'].map((id, i) => `<h3>${esc(titleOf(id))}</h3>${p(METHOD_COPY[i])}`).join('')}</section>`,
      `<section><h2>${esc(titleOf('born'))}</h2>${p(SIDE.born.body)}${li(PHOTOS.map((o) => `${esc(o.top)}: ${esc(o.text)}`))}</section>`,
      `<section><h2>${esc(titleOf('about'))}</h2>${p(SIDE.about.body)}${li(ABOUT_FACTS.map(esc))}<h3>Dove sono i brand con cui ho lavorato</h3>${li(CITIES.map((c) => `${esc(c.full ?? c.name)}: ${esc(c.brands.join(', '))}`))}</section>`,
      `<section><h2>Installazioni relazionali e new media: ${esc(titleOf('land').toLowerCase())}</h2>${p(SIDE.land.body)}${li(SUMMITS.map((m) => `${esc(m.name)}: ${m.over ? 'oltre ' : ''}${m.people} persone`))}</section>`,
      `<section><h2>Interviste: ${esc(titleOf('press').toLowerCase())}</h2>${PRESS_QUOTES.map((q) => `<blockquote>${esc(q.text)}</blockquote><p>${a(q.href, q.source)}, ${esc(q.about)}</p>`).join('')}${li(PRESS.map((i) => `${a(i.media.href, i.title)}. ${esc(i.outlet)}, ${esc(i.when)}`))}</section>`,
      `<section><h2>Docenze e talk: ${esc(titleOf('talks').toLowerCase())}</h2>${li(TALKS.map((t) => `${esc(t.when)}: ${esc(t.what)}`))}</section>`,
      `<section><h2>${esc(titleOf('contact'))}</h2>${p(SIDE.contact.lead)}</section>`,
    ].join(''),
  );

export const projectText = (w: Saved, all: Saved[]): string => {
  const told = toStory(w.story);
  const story = told.length
    ? told
        .map((b) => {
          const t = esc(stripTags(b.spans.map((s) => s.text).join('')).trim());
          if (!t) return '';
          return b.kind === 'h' ? `<h2>${t}</h2>` : b.kind === 'quote' ? `<blockquote>${t}</blockquote>` : `<p>${t}</p>`;
        })
        .join('')
    : paragraphs(keepParagraphs(stripTags(w.statement ?? ''))).map(p).join('');
  const facts = [
    ['Cliente', w.client],
    ['Anno', w.year ? String(w.year) : ''],
    ['Ruolo di Max Caggiano', w.role],
    ['Cosa ho fatto', w.deliverables?.join(', ')],
  ].filter((r): r is [string, string] => !!r[1]?.trim());
  const metrics = (w.keyMetrics ?? []).map((m) => esc(join(m.value, m.label))).filter(Boolean);
  return wrap(
    [
      `<article><h1>${esc(w.title)}</h1>`,
      p(w.brief),
      li(facts.map(([k, v]) => `${k}: ${esc(v.trim())}`)),
      metrics.length ? `<h2>Risultati</h2>${li(metrics)}` : '',
      story,
      w.liveUrl ? `<p>${a(w.liveUrl, `Vai al sito di ${w.title}`)}</p>` : '',
      w.instagramUrl ? `<p>${a(w.instagramUrl, `${w.title} su Instagram`)}</p>` : '',
      '</article>',
      `<section><h2>Altri lavori</h2>${workLinks(all.filter((o) => o !== w))}</section>`,
    ].join(''),
  );
};

export const cvText = (): string =>
  wrap(
    [
      `<h1>${esc(CV_INTRO.name)}</h1>`,
      p(CV_INTRO.role),
      p(CV_INTRO.body),
      `<p>${a(CV_PDF, 'Scarica il CV in PDF')}</p>`,
      '<section><h2>Esperienze</h2>',
      ...CV_ENTRIES.map((e) =>
        [
          `<h3>${esc(e.org)}</h3>`,
          p(join(e.role, e.period, e.place)),
          p(e.body),
          li((e.stats ?? []).map(([n, what]) => `${esc(n)} ${esc(what)}`)),
          li((e.points ?? []).map(esc)),
          li((e.clients ?? []).map(([name, what]) => `${esc(name)}: ${esc(what)}`)),
        ].join(''),
      ),
      '</section>',
      ...CV_SECTIONS.map((s) => `<section><h2>${esc(s.title)}</h2>${li(s.rows.map(([k, v]) => `${esc(k)}: ${esc(v)}`))}</section>`),
      `<section><h2>Ogni pianeta ha anche i suoi satelliti</h2>${SATELLITES.map((s) => `<h3>${esc(s.title)}</h3>${p(s.body)}`).join('')}</section>`,
    ].join(''),
  );
