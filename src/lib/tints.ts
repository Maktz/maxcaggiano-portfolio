import TINTS from '@/data/tints.json';

/**
 * Il colore medio di un'immagine, da mettere al suo posto finché non arriva (scripts/tints.mjs).
 * Su Sanity e per le copertine dei video la chiave sono le prime sei cifre del file, per le altre immagini del sito il nome.
 */
export const tintOf = (url: string | undefined): string | undefined => {
  const name = url?.split(/[?#]/)[0].split('/').pop()?.replace(/(-\d+)?\.\w+$/, '') ?? '';
  const all = TINTS as Record<string, string>;
  const c = all[name] ?? all[name.slice(0, 6)];
  return c ? `#${c}` : undefined;
};
