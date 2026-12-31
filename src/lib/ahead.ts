// In una colonna che scorre le immagini devono arrivare prima di chi legge.
// `loading="lazy"` qui non basta: l'anticipo che il browser si prende vale per la pagina, non per una colonna che scorre dentro
// una finestra. Lì una foto cominciava a scaricarsi quando era già davanti, e scorrendo in fretta si vedeva il vuoto.

import { askLoop, awaitStill, dropLoop } from './loops';

/** Quanto prima, in pixel: le immagini due schermate, i filmati una e mezza, che pesano dieci volte di più. */
const STILLS = 1600;
const FILMS = 1100;

/** Osserva ciò che sta in `from`, dentro la colonna `root` che scorre. Restituisce come smettere. */
export const fetchAhead = (root: HTMLElement, from: HTMLElement): (() => void) => {
  const stills = new IntersectionObserver((list) => {
    list.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      stills.unobserve(target);
      // di un documento da sfogliare bastano le prime due pagine: le altre le chiede chi comincia a girarle
      const images = target instanceof HTMLImageElement ? [target] : [...target.querySelectorAll('img')].slice(0, 2);
      images.forEach((im) => { im.loading = 'eager'; awaitStill(im); });
    });
  }, { root, rootMargin: `${STILLS}px 0px` });
  from.querySelectorAll('img[loading="lazy"]').forEach((im) => { if (!im.closest('.d-book-strip')) stills.observe(im); });
  from.querySelectorAll('.d-book-strip').forEach((el) => stills.observe(el));

  const films = new IntersectionObserver((list) => {
    list.forEach(({ isIntersecting, target }) => {
      if (isIntersecting) askLoop(target as HTMLVideoElement);
      else dropLoop(target as HTMLVideoElement);
    });
  }, { root, rootMargin: `${FILMS}px 0px` });
  from.querySelectorAll('video[data-src]').forEach((v) => films.observe(v));

  return () => { stills.disconnect(); films.disconnect(); };
};
