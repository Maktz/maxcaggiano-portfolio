/**
 * La misura dello schermo su cui si compone la scena.
 * Sui telefoni Chrome e Safari nascondono la barra degli indirizzi mentre scorri: innerHeight cambia,
 * ma il canvas fisso resta alto quanto il viewport grande, e titoli e testi finivano sotto le barre.
 * Lì si usa il viewport piccolo (100svh), che non cambia mai: tutto quello che conta resta sempre visibile.
 */
let probe: HTMLDivElement | null = null;

const coarse = () => matchMedia('(pointer: coarse)').matches;

// misurare forza un calcolo del layout: la misura si tiene finché non arriva un resize
let cached: [number, number] | null = null;
if (typeof window !== 'undefined') addEventListener('resize', () => (cached = null));

export const viewportSize = (): [number, number] => (cached ??= measure());

const measure = (): [number, number] => {
  const W = innerWidth;
  if (!coarse()) return [W, innerHeight];
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
  }
  return [W, Math.round(probe.getBoundingClientRect().height) || innerHeight];
};
