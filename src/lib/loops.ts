// Le anteprime dei video che girano da sole: mute, brevi e leggere (meno di 1 MB l'una).
// Gli originali pesano fino a 320 MB: farli partire tutti insieme bloccherebbe la scheda appena aperta.
//
// Si scaricano da qui e non dal lettore. Lasciati al lettore, venti filmati tenevano occupata la rete tutti insieme e a goccia:
// le foto accanto, che pesano dieci volte meno, arrivavano anche cinque secondi dopo. Ora ognuno si scarica intero, pochi alla volta,
// quando le immagini attorno ci sono già e solo finché serve. Nel tag il percorso sta in `data-src`: da dove si prende lo dice lib/films.ts.

import { CDN, filmOf } from './films';
import { reducedMotion } from './motionPreference';

const saving = typeof navigator !== 'undefined' && (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Falso per chi ha chiesto meno movimento o meno dati: resta la copertina, il video parte aprendolo. */
export const canLoop = !reducedMotion && !saving;

/** Quanti filmati scendono insieme. Lo dice la linea: se il primo è stato lento ne scende uno solo, se è volato tre. */
let most = 2;
const SLOW_LINE = 250;
const FAST_LINE = 1200;
/** Un'immagine che non arriva non blocca i filmati: dopo questo tempo passano. */
const PATIENCE = 5000;

interface Job { url: string; rank: number; order: number; who: Set<HTMLVideoElement>; stop?: AbortController }

/** I filmati già arrivati: riaprendo una scheda non si riscaricano. */
const kept = new Map<string, string>();
const jobs = new Map<string, Job>();
const wanted = new WeakSet<HTMLVideoElement>();
/** I filmati in vista che aspettano ancora la copertina. */
const held = new WeakMap<HTMLVideoElement, number>();
let running = 0;
let count = 0;

/** Diventa vero se un browser non sa leggere un filmato già in memoria: da lì in poi se li scarica lui. */
let plain = false;

const give = (v: HTMLVideoElement, url: string): void => {
  if (v.src) return;
  const file = v.dataset.src && filmOf(v.dataset.src);
  v.src = url;
  if (file && url !== file) {
    v.addEventListener('error', () => {
      if (v.src !== url) return;
      plain = true;
      v.src = file;
      if (wanted.has(v)) v.play().catch(() => {});
    }, { once: true });
  }
  if (wanted.has(v)) v.play().catch(() => {});
};

/** Falso dove la CDN non si lascia leggere (un'anteprima del sito su un altro indirizzo): da lì in poi si prendono i file del sito. */
let far = true;

const bring = async (from: string, signal: AbortSignal): Promise<Blob | null> => {
  const since = performance.now();
  try {
    const res = await fetch(from, { signal, priority: 'low' } as RequestInit);
    if (!res.ok) return null;
    const film = await res.blob();
    const pace = film.size / Math.max(1, performance.now() - since);
    most = pace < SLOW_LINE ? 1 : pace > FAST_LINE ? 3 : 2;
    return film;
  } catch { return null; /* interrotto perché non serviva più, o la rete è caduta */ }
};

const carry = async (job: Job): Promise<void> => {
  running += 1;
  job.stop = new AbortController();
  const { signal } = job.stop;
  const away = filmOf(job.url);
  let film = far || away === job.url ? await bring(away, signal) : null;
  if (!film && away !== job.url && !signal.aborted) {
    film = await bring(job.url, signal);
    if (film) far = false;
  }
  const url = film ? URL.createObjectURL(film) : '';
  running -= 1;
  jobs.delete(job.url);
  if (url) kept.set(job.url, url);
  // se non è arrivato ma qualcuno lo aspetta ancora, ci prova il lettore da solo
  job.who.forEach((v) => give(v, url || away));
  next();
};

/** Le immagini che stanno arrivando nella scheda: passano prima loro. */
const stills = new Set<HTMLImageElement>();

/**
 * Un'immagine appena chiesta: finché non c'è, non parte nessun filmato nuovo.
 * Conta solo se arriva dallo stesso posto dei filmati. Le copertine le manda il server del sito: pesano poco,
 * e un suo intoppo non deve tenere fermi tutti gli altri.
 */
export const awaitStill = (im: HTMLImageElement): void => {
  if (im.complete || stills.has(im) || !im.src.startsWith(CDN)) return;
  stills.add(im);
  const done = () => {
    clearTimeout(timer);
    if (stills.delete(im)) next();
  };
  const timer = window.setTimeout(done, PATIENCE);
  im.addEventListener('load', done, { once: true });
  im.addEventListener('error', done, { once: true });
};

const next = (): void => {
  while (running < most && !stills.size) {
    // fra quelli in vista l'ultimo arrivato, che ci resterà di più; fra quelli in arrivo il più vicino, che è stato chiesto per primo
    const job = [...jobs.values()].filter((j) => !j.stop).sort((a, b) => a.rank - b.rank || (a.rank ? a.order - b.order : b.order - a.order))[0];
    if (!job) return;
    void carry(job);
  }
};

/** Chiede un filmato senza farlo partire. Vince il numero più basso: 0 è in vista adesso, gli altri lo saranno. Si può chiamare a ogni fotogramma. */
export const askLoop = (v: HTMLVideoElement, rank = 1): void => {
  const url = v.dataset.src;
  if (!url || v.src || !canLoop) return;
  if (plain) { if (rank === 0) give(v, filmOf(url)); return; }
  const here = kept.get(url);
  if (here) { give(v, here); return; }
  const old = jobs.get(url);
  if (old) {
    old.who.add(v);
    if (rank < old.rank) Object.assign(old, { rank, order: (count += 1) });
    return;
  }
  jobs.set(url, { url, rank, order: (count += 1), who: new Set([v]) });
  next();
};

/** L'indirizzo di un'anteprima per un lettore qualunque: quella già in memoria, se c'è. */
export const loopSrc = (path: string): string => kept.get(path) ?? filmOf(path);

/** Non serve più: se è in fila esce, se sta arrivando si ferma e lascia la rete agli altri. */
export const dropLoop = (v: HTMLVideoElement): void => {
  wanted.delete(v);
  clearTimeout(held.get(v));
  held.delete(v);
  const job = jobs.get(v.dataset.src ?? '');
  if (!job?.who.delete(v) || job.who.size) return;
  if (job.stop) job.stop.abort();
  else jobs.delete(job.url);
};

/** Quanto un filmato in vista aspetta la sua copertina. Di solito c'è già; se tarda, sotto c'è il suo colore e il filmato parte lo stesso. */
const COVER_MS = 400;

const tried = new WeakMap<HTMLVideoElement, number>();
const RETRY = 1500;

/**
 * Tiene in moto o in pausa un'anteprima. Si può chiamare a ogni fotogramma.
 * Il browser può rifiutare la partenza (iPhone in risparmio energetico): si riprova ogni tanto, e intanto si vede la copertina.
 */
export const runLoop = (v: HTMLVideoElement, on: boolean): void => {
  if (!on) {
    if (!v.paused) v.pause();
    dropLoop(v);
    return;
  }
  wanted.add(v);
  if (!v.src) {
    // prima la copertina: è quella che si vede
    const cover = v.previousElementSibling;
    if (!(cover instanceof HTMLImageElement) || cover.complete) askLoop(v, 0);
    else if (!held.has(v)) held.set(v, window.setTimeout(() => { if (wanted.has(v)) askLoop(v, 0); }, COVER_MS));
    return;
  }
  if (!v.paused) return;
  const now = performance.now();
  if (now - (tried.get(v) ?? -RETRY) < RETRY) return;
  tried.set(v, now);
  v.play().catch(() => {});
};
