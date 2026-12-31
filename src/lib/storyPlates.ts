// Le tavole: le grafiche del progetto a tutta larghezza fra una parte e l'altra del racconto, solo sul telefono.
// La sfera le mostra tutte insieme ma piccole; qui se ne vedono alcune come meritano, e il testo respira.
// Stanno sempre fra due sezioni, mai dentro un paragrafo: quel posto è delle grafiche di processo,
// che spiegano un punto preciso del testo e le mette l'autore con il suo [[tag]].

import type { GalleryItem } from '@/data/projects';
import type { StoryPart } from './storyText';

/** Una riga: una grafica sola, o due verticali affiancate. I numeri sono i posti nella galleria. */
export type PlateRow = number[];
export type StoryPiece = StoryPart | { kind: 'plates'; rows: PlateRow[] };

/** Sotto questo rapporto una grafica da sola occuperebbe tutto lo schermo: si affianca a un'altra. */
const TALL = 0.7;
/** Quante righe al massimo in una pausa, e quante alla fine del racconto. */
const PER_BREAK = 2;
const AT_END = 3;

const fileOf = (url: string): string => url.split(/[?#]/)[0].split('/').pop() ?? url;
/** Lo stesso file, anche se arriva con misure diverse in coda all'indirizzo. */
export const sameFile = (a: string, b: string): boolean => fileOf(a) === fileOf(b);

/**
 * Le righe possibili, nell'ordine dello Studio. La prima grafica è la copertina, che il visitatore ha appena visto;
 * quelle in `used` stanno già nel racconto come grafiche di processo, e due volte la stessa immagine sembra un errore.
 */
export const plateRows = (gallery: GalleryItem[], ratioOf: (g: GalleryItem) => number | undefined, used: string[] = []): PlateRow[] => {
  // si confronta il file, non l'indirizzo: la stessa immagine può arrivare con misure diverse in coda
  const shown = new Set(used.map(fileOf));
  const rows: PlateRow[] = [];
  let alone: PlateRow | null = null;
  gallery.forEach((g, i) => {
    if (i === 0 || shown.has(fileOf(g.url))) return;
    if ((ratioOf(g) ?? 1) >= TALL) rows.push([i]);
    else if (alone) { alone.push(i); alone = null; }
    else rows.push((alone = [i]));
  });
  // una verticale rimasta sola si lascia alla sfera, a meno che non ci sia altro
  return rows.length > 1 && alone ? rows.filter((r) => r !== alone) : rows;
};

/** `n` righe prese a distanza regolare: di una galleria lunga si vede un po' di tutto, non solo l'inizio. */
const spread = (rows: PlateRow[], n: number): PlateRow[] =>
  rows.length <= n ? rows : Array.from({ length: n }, (_, k) => rows[Math.round((k * (rows.length - 1)) / Math.max(1, n - 1))]);

/** Mette le tavole fra le parti del racconto: prima di ogni titoletto o, se non ce ne sono, ogni due paragrafi. */
export const placePlates = (parts: StoryPart[], rows: PlateRow[]): StoryPiece[] => {
  if (!rows.length) return parts;
  const titled = parts.some((p) => p.kind === 'h');
  const breaks: number[] = [];
  let since = 0;
  parts.forEach((p, i) => {
    if (i > 0 && since > 0 && (titled ? p.kind === 'h' : since >= 2 && p.kind !== 'fig')) { breaks.push(i); since = 0; }
    since = p.kind === 'fig' ? 0 : since + 1;
  });
  const each = Math.min(PER_BREAK, Math.max(1, Math.floor(rows.length / (breaks.length + 1))));
  const chosen = spread(rows, breaks.length * each + AT_END);
  const out: StoryPiece[] = [];
  parts.forEach((p, i) => {
    if (breaks.includes(i)) {
      const here = chosen.splice(0, each);
      if (here.length) out.push({ kind: 'plates', rows: here });
    }
    out.push(p);
  });
  if (chosen.length) out.push({ kind: 'plates', rows: chosen });
  return out;
};
