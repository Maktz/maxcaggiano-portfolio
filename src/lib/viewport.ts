/**
 * La misura dello schermo su cui si compone la scena.
 * Sui telefoni le barre del browser vanno e vengono mentre si scorre: se la scena le seguisse, titoli e testi
 * si muoverebbero da soli. Si usa quindi lo spazio più piccolo, quello con le barre in vista.
 * `100svh` da solo non basta: Chrome per iPhone ci conta anche quello che sta dietro le sue barre, circa 170 px
 * in più su un 17 Pro Max, e i titoli finivano sotto il menu. Fa fede un riquadro fisso da bordo a bordo,
 * che è lo stesso spazio in cui stanno menu e barra; di quello che si è visto si tiene il valore minore.
 */
let probe: HTMLDivElement | null = null;
/** L'altezza minore vista finora, a questa larghezza. */
let low: [number, number] | null = null;

const coarse = () => matchMedia('(pointer: coarse)').matches;

/** Sotto questa parte dello schermo non sono le barre: è la tastiera, e la scena non deve rimpicciolirsi. */
const KEYBOARD = 0.72;

// misurare forza un calcolo del layout: la misura si tiene finché non arriva un resize
let cached: [number, number] | null = null;
if (typeof window !== 'undefined') addEventListener('resize', () => (cached = null));

export const viewportSize = (): [number, number] => (cached ??= measure());

const measure = (): [number, number] => {
  const W = innerWidth;
  if (!coarse()) return [W, innerHeight];
  const p = (probe ??= setProbe());
  const small = (p.firstElementChild as HTMLElement).getBoundingClientRect().height || innerHeight;
  const h = Math.round(Math.min(p.getBoundingClientRect().height || innerHeight, small, innerHeight));
  const known = low?.[0] === W ? low[1] : 0;
  if (h < small * KEYBOARD) return [W, known || h];
  low = [W, known ? Math.min(known, h) : h];
  // la stessa misura per i CSS: finestre e schede prendono da qui la loro altezza massima
  document.documentElement.style.setProperty('--svh', `${low[1] / 100}px`);
  return low;
};

const setProbe = (): HTMLDivElement => {
  const p = document.createElement('div');
  p.style.cssText = 'position:fixed;top:0;bottom:0;left:0;width:0;visibility:hidden;pointer-events:none';
  p.appendChild(document.createElement('div')).style.height = '100svh';
  document.body.appendChild(p);
  // Chrome per iPhone sistema le sue barre dopo il primo disegno e non sempre lo dice con un resize
  new ResizeObserver(() => {
    const was = low?.join();
    cached = null;
    if (viewportSize().join() !== was) dispatchEvent(new Event('resize'));
  }).observe(p);
  return p;
};
