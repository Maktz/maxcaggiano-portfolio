/**
 * Il racconto di un progetto arriva da Sanity come testo semplice, con i paragrafi separati da una riga vuota.
 * Qui si tiene quella struttura e se ne ricava una gerarchia di lettura: chi scorre legge le frasi d'apertura,
 * chi si ferma legge il resto. Nessun campo nuovo da compilare nello Studio.
 */

import type { StoryBlock } from '@/data/projects';
import type { SanityStoryBlock } from '@/sanity/queries';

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
