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

const setDisplay = (g: CanvasRenderingContext2D, tok: DisplayTokens, family = tok.family) => {
  g.font = `${tok.weight} ${FPX}px ${family}`;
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

const FLEX_URL = '/fonts/science-gothic/science-gothic-latin-wdth-wght.woff2';
/** Le larghezze da cui passa un titolo prima di arrivare a quella di lettura, 118 in sistema.css. */
const FLEX_WIDTHS = [74, 83, 92, 101, 110];
let flexReady: Promise<string[]> | null = null;

/**
 * Il font dei titoli alle larghezze di passaggio, una famiglia per larghezza: sul canvas di Safari
 * non si può chiedere un punto qualsiasi dell'asse. Il file è lo stesso dei titoli, già scaricato.
 * Si aggiungono solo dopo il caricamento, altrimenti la scena crederebbe arrivato un font nuovo e si ricostruirebbe.
 */
export const loadFlex = (): Promise<string[]> => {
  flexReady ??= Promise.all(
    FLEX_WIDTHS.map(async (w) => {
      const f = await new FontFace(`MC Display ${w}`, `url(${FLEX_URL}) format("woff2")`, { weight: '650', stretch: `${w}%` }).load();
      document.fonts.add(f);
      return `"MC Display ${w}"`;
    }),
  ).catch(() => []);
  return flexReady;
};

const widest = (g: CanvasRenderingContext2D, lines: string[]) => Math.max(...lines.map((l) => g.measureText(l).width));

const measuredFlex = new WeakMap<Title, number[]>();
/** Quanto è largo il titolo a ogni larghezza di passaggio, e infine alla sua. */
export const flexWidths = (t: Title, tok: DisplayTokens, families: string[]): number[] => {
  const hit = measuredFlex.get(t);
  if (hit || !scratch) return hit ?? [...families, ''].map(() => 1);
  const out = [...families, tok.family].map((f) => {
    setDisplay(scratch, tok, f);
    return widest(scratch, t.lines);
  });
  measuredFlex.set(t, out);
  return out;
};

/** Il titolo a una larghezza di passaggio, a metà misura, con le stesse righe e lo stesso margine del suo canvas. */
export const drawFlex = (c: HTMLCanvasElement, t: Title, tok: DisplayTokens, family: string): HTMLCanvasElement => {
  const g = c.getContext('2d');
  if (!g) return c;
  c.width = Math.ceil(t.canvas.width / 2);
  c.height = Math.ceil(t.canvas.height / 2);
  g.scale(0.5, 0.5);
  setDisplay(g, tok, family);
  g.fillStyle = '#fff';
  t.lines.forEach((line, i) => {
    const x = t.align === 'left' ? PAD : (t.canvas.width - g.measureText(line).width) / 2;
    g.fillText(line, x, PAD + FPX * 0.8 + i * FPX * tok.leading);
  });
  return c;
};
