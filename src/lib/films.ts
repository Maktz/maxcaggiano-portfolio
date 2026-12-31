import FILMS from '@/data/films.json';

const { base, files } = FILMS as { base: string; files: Record<string, string> };

/** L'indirizzo da cui arrivano i filmati, e anche le immagini dei progetti. */
export const CDN = new URL(base).origin;

/**
 * Da dove si scarica un filmato del sito, che nel codice si chiama sempre con il suo percorso in `public/`.
 * Sta sulla CDN di Sanity, su una connessione sua: dal server del sito scendeva insieme alle foto e le bloccava.
 * Uno nuovo, finché non si lancia `npm run video:cdn`, si prende dal sito.
 */
export const filmOf = (path: string): string => (files[path] ? `${base}${files[path]}.mp4` : path);
