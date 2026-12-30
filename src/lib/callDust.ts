/** La polvere di «Prenota una call»: i granelli di una frase che vanno a scrivere l'altra. Solo conti, niente DOM. */
export type Dot = readonly [x: number, y: number];

export interface Grain {
  from: Dot;
  to: Dot;
  /** quando parte: le parole si riscrivono da sinistra a destra, non tutte insieme */
  late: number;
  spin: number;
  /** quanto si allontana dalla sua strada a metà viaggio, in pixel */
  far: number;
  /** quanto si stacca dalla frase già scritta: zero per quasi tutti, qualcosa per gli ultimi a destra */
  loose: number;
  up: number;
  phase: number;
  /** 0 il colore della scritta, 1 e 2 i due colori della nebulosa */
  tone: 0 | 1 | 2;
}

const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const span = (dots: readonly Dot[], x: number) => {
  const a = dots[0][0], b = dots[dots.length - 1][0];
  return b > a ? (x - a) / (b - a) : 0;
};

/** I punti pieni di un'immagine, ordinati da sinistra a destra. `scale` è quanti pixel dell'immagine fanno un pixel di pagina. */
export const inkDots = (rgba: Uint8ClampedArray, width: number, scale: number): Dot[] => {
  const out: Dot[] = [], height = rgba.length / 4 / width;
  for (let x = 0; x < width; x += scale) {
    for (let y = 0; y < height; y += scale) if (rgba[(y * width + x) * 4 + 3] > 120) out.push([x / scale, y / scale]);
  }
  return out;
};

/** Ogni granello va verso la parte della frase nuova che gli sta davanti, così nessuno attraversa tutta la scritta. */
export const pairGrains = (a: readonly Dot[], b: readonly Dot[], rnd: () => number = Math.random): Grain[] => {
  if (!a.length || !b.length) return [];
  const n = Math.max(a.length, b.length);
  return Array.from({ length: n }, (_, i) => {
    const from = a[Math.floor((i / n) * a.length)], to = b[Math.floor((i / n) * b.length)];
    const tint = rnd();
    return {
      from,
      to,
      late: 0.27 * span(a, from[0]) + rnd() * 0.13,
      spin: rnd() * 2 - 1,
      far: 8 + rnd() * 20,
      loose: Math.max(0, (span(b, to[0]) - 0.6) / 0.4) ** 1.6 * rnd() ** 2.6,
      up: rnd() - 0.6,
      phase: rnd() * 6.3,
      tone: tint < 0.06 ? 1 : tint < 0.12 ? 2 : 0,
    };
  });
};

/** Dov'è un granello: `k` 0 la prima frase, 1 la seconda; `drift` 0–1 quanto soffia il vento su quella già scritta. */
export const grainAt = (d: Grain, k: number, drift: number, t: number): Dot => {
  const v = ease((k - d.late) / 0.58), away = Math.sin(v * Math.PI) * d.far, turn = d.spin * 2.6 + v * 2;
  const w = d.loose * drift * (0.75 + 0.25 * Math.sin(t * 0.9 + d.phase));
  return [
    d.from[0] + (d.to[0] - d.from[0]) * v + Math.cos(turn) * away + w * 44,
    d.from[1] + (d.to[1] - d.from[1]) * v + Math.sin(turn) * away + w * d.up * 40,
  ];
};
