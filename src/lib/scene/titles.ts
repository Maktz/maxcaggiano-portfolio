// I titoli della scena: testo disegnato su un canvas e poi usato come texture di un piano 3D.
// Misura, interlinea, crenatura e famiglia arrivano dai token CSS del ruolo "display"
// (src/styles/sistema.css): la scena e la pagina leggono la stessa definizione.

export interface DisplayTokens {
  family: string;
  weight: string;
  tracking: number;
  leading: number;
  size: number;
  sizeNarrow: number;
}

export const readDisplayTokens = (): DisplayTokens => {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(`--display-${n}`).trim();
  return {
    family: v('family') || 'sans-serif',
    weight: v('weight') || '400',
    tracking: Number(v('tracking')) || 0,
    leading: Number(v('leading')) || 1,
    // in pixel: la scena li divide per l'altezza dello schermo
    size: Number(v('size')) || 80,
    sizeNarrow: Number(v('size-narrow')) || 48,
  };
};

/** Il colore del testo, dal token --ink: la scena usa lo stesso bianco caldo della pagina. */
export const readInk = (): [number, number, number] => {
  const hex = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return [0.93, 0.9, 0.82];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
};

/** Il titolo viene disegnato al doppio di quanto serve a schermo: non viene mai ingrandito. */
export const FPX = 300;
/** Margine attorno al testo: la sfocatura della profondità di campo non deve tagliarsi sul bordo. */
export const PAD = 112;
export interface Title {
  id: string;
  wide: string[];
  narrow: string[];
  align: 'left' | 'center';
  lines: string[];
  canvas: HTMLCanvasElement;
  measured: boolean;
}

export const makeTitle = (id: string, wide: string[], narrow: string[], align: Title['align']): Title => ({
  id,
  wide,
  narrow,
  align,
  lines: wide,
  canvas: document.createElement('canvas'),
  measured: false,
});

const font = (tok: DisplayTokens) => `${tok.weight} ${FPX}px ${tok.family}`;

const setDisplay = (g: CanvasRenderingContext2D, tok: DisplayTokens) => {
  g.font = font(tok);
  // letterSpacing sul canvas manca in Safari meno recenti: lì il titolo esce senza crenatura, non rotto
  if ('letterSpacing' in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tok.tracking * FPX}px`;
};

/** Disegna il titolo sul suo canvas, in bianco: il colore lo dà lo shader, dal token --ink. */
export const drawTitle = (t: Title, tok: DisplayTokens): HTMLCanvasElement => {
  const c = t.canvas;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return c;
  setDisplay(g, tok);
  if (!t.measured) {
    const w = Math.max(...t.lines.map((l) => g.measureText(l).width));
    c.width = Math.ceil(w + PAD * 2);
    c.height = Math.ceil(t.lines.length * FPX * tok.leading + PAD * 2 + FPX * 0.12);
    t.measured = true;
    setDisplay(g, tok); // cambiare la misura del canvas azzera lo stato del contesto
  }
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  t.lines.forEach((line, i) => {
    const x = t.align === 'left' ? PAD : (c.width - g.measureText(line).width) / 2;
    g.fillText(line, x, PAD + FPX * 0.8 + i * FPX * tok.leading);
  });
  return c;
};

const scratch = document.createElement('canvas').getContext('2d');

/**
 * Spezza il titolo di un lavoro in righe che stanno in `maxPx` (pixel del canvas del titolo),
 * misurandole con il font vero. Così ogni lavoro ha la stessa misura di carattere: un titolo
 * lungo va a capo invece di rimpicciolire. Su due righe sceglie il taglio più bilanciato.
 */
export const fitLines = (text: string, maxPx: number, tok: DisplayTokens): string[] => {
  const g = scratch;
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!g) return [clean];
  setDisplay(g, tok);
  const wd = (s: string) => g.measureText(s).width;
  if (wd(clean) <= maxPx) return [clean];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && wd(next) > maxPx) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length !== 2) return lines;
  let best = lines;
  let bestW = Math.max(...lines.map(wd));
  for (let k = 1; k < words.length; k++) {
    const pair = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
    const m = Math.max(...pair.map(wd));
    if (m <= maxPx && m < bestW) {
      best = pair;
      bestW = m;
    }
  }
  return best;
};
