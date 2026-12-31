/**
 * Il racconto di un progetto arriva da Sanity come testo semplice, con i paragrafi separati da una riga vuota.
 * Qui si tiene quella struttura e se ne ricava una gerarchia di lettura: chi scorre legge le frasi d'apertura,
 * chi si ferma legge il resto. Nessun campo nuovo da compilare nello Studio.
 */

import type { ProcessFigure, StoryBlock } from '@/data/projects';
import type { SanityProcessImage, SanityStoryBlock } from '@/sanity/queries';

/** Il richiamo di una grafica di processo nel testo: [[nome]]. Stessa regola della validazione nello Studio. */
const FIG_TAG = /\[\[([a-z0-9-]+)\]\]/;

/** Il testo senza i richiami: per i riassunti e i confronti, dove una grafica non può comparire. */
export const stripTags = (value: string): string =>
  value.replace(new RegExp(FIG_TAG.source, 'g'), '').replace(/[ \t]{2,}/g, ' ').replace(/ +([.,;:])/g, '$1');

/** Le grafiche di processo dello Studio: senza immagine o senza nome non si possono richiamare. */
export const toFigures = (raw: SanityProcessImage[] | null | undefined): ProcessFigure[] =>
  (raw ?? []).flatMap((f) => {
    if (!f?.tag || !f.url) return [];
    const pages = (f.pages ?? []).filter((u): u is string => !!u);
    const clips = (f.clips ?? []).filter((u): u is string => !!u);
    const rows = (f.rows ?? []).flatMap((r) => (r?.value?.trim() && r.label?.trim() ? [{ value: r.value.trim(), label: r.label.trim(), ...(r.group?.trim() ? { group: r.group.trim() } : {}) }] : []));
    return [{
      tag: f.tag, url: f.url, caption: (f.caption ?? '').trim(), label: (f.kind ?? '').trim(), ratio: f.width && f.height ? f.width / f.height : undefined,
      // una pagina sola non si sfoglia: resta una grafica
      ...(pages.length > 1 ? { pages } : {}),
      ...(clips.length ? { clips } : {}),
      ...(rows.length ? { rows } : {}),
    }];
  });

/** Un pezzo del racconto nella scheda: un blocco di testo o una grafica di processo nel suo punto. */
export type StoryPart = StoryBlock | { kind: 'fig'; fig: ProcessFigure };

/**
 * Mette ogni grafica di processo nel punto esatto del suo [[tag]]: il blocco si divide lì,
 * il testo prima resta sopra, quello dopo riprende sotto la grafica. Un tag senza grafica sparisce e basta.
 */
export const placeFigures = (blocks: StoryBlock[], figures: ProcessFigure[]): StoryPart[] => {
  const byTag = new Map(figures.map((f) => [f.tag, f]));
  const out: StoryPart[] = [];
  for (const b of blocks) {
    let cur: StoryBlock['spans'] = [];
    const flush = () => {
      const spans = cur.filter((s) => s.text);
      if (spans.length) {
        spans[0] = { ...spans[0], text: spans[0].text.replace(/^\s+/, '') };
        const last = spans.length - 1;
        spans[last] = { ...spans[last], text: spans[last].text.replace(/\s+$/, '') };
        if (spans.some((s) => s.text)) out.push({ kind: b.kind, spans });
      }
      cur = [];
    };
    for (const s of b.spans) {
      // split con il gruppo di cattura: i pari sono testo, i dispari i nomi dei tag
      const pieces = s.text.split(new RegExp(FIG_TAG.source, 'g'));
      pieces.forEach((piece, i) => {
        if (i % 2 === 0) cur.push({ text: piece, strong: s.strong });
        else {
          flush();
          const fig = byTag.get(piece);
          if (fig) out.push({ kind: 'fig', fig });
        }
      });
    }
    flush();
  }
  return out;
};

/** Dal Portable Text dello Studio ai blocchi della scheda: si tiene solo ciò che la scheda sa mostrare. */
export const toStory = (raw: SanityStoryBlock[] | null | undefined): StoryBlock[] =>
  (raw ?? [])
    .map((b): StoryBlock => ({
      kind: b.listItem ? 'li' : b.style === 'h3' ? 'h' : b.style === 'blockquote' ? 'quote' : 'p',
      spans: (b.children ?? [])
        .map((c) => ({ text: (c.text ?? '').replace(/\s+/g, ' '), strong: !!c.marks?.includes('strong') }))
        .filter((s) => s.text),
    }))
    .filter((b) => b.spans.some((s) => s.text.trim()));

/** Spazi normalizzati dentro ogni paragrafo, paragrafi separati da una riga vuota. */
export const keepParagraphs = (value: string): string =>
  value
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');

export const paragraphs = (value: string): string[] =>
  value
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

/** Il riassunto è solo l'inizio del racconto troncato? Allora nella scheda non va ripetuto. */
export const isDerivedBrief = (brief: string, story: string): boolean => {
  const b = brief.replace(/[….\s]+$/u, '').trim();
  return b.length > 0 && story.replace(/\s+/g, ' ').startsWith(b.replace(/\s+/g, ' '));
};
