// Più immagini insieme nella colonna del racconto: qui si calcola solo come si incastrano, senza tagliarle.

/** La proporzione di un'immagine di Sanity, che la scrive nel nome del file: "…-1600x2400.jpg". */
export const ratioOfUrl = (url: string): number | undefined => {
  const m = /-(\d+)x(\d+)\.\w+(?:[?#]|$)/.exec(url);
  return m ? Number(m[1]) / Number(m[2]) : undefined;
};

/**
 * Le colonne di un gruppo di video. Due stanno affiancati alla stessa altezza; con tre il primo è alto quanto gli altri due
 * impilati, qualunque sia la loro forma: un live verticale accanto ai due post dell'artista chiude un rettangolo.
 */
export const clipColumns = (ratios: number[]): string | undefined => {
  if (ratios.length === 2) return ratios.map((r) => `${r.toFixed(4)}fr`).join(' ');
  if (ratios.length === 3) return `${(ratios[0] * (1 / ratios[1] + 1 / ratios[2])).toFixed(4)}fr 1fr`;
  return undefined;
};

/** La somma delle proporzioni di una riga comoda da guardare: due foto verticali, o una verticale e una orizzontale. */
const ROW = 1.75;

/**
 * Le righe di una parete di foto: dentro una riga hanno tutte la stessa altezza e riempiono la larghezza.
 * L'ordine non cambia; si sceglie solo dove andare a capo, così da avere righe più simili possibile.
 */
export const photoRows = (ratios: number[], want = ROW): number[][] => {
  const n = ratios.length;
  // best[i]: il modo migliore di sistemare le prime i foto, e da dove comincia la sua ultima riga
  const best: { cost: number; from: number }[] = [{ cost: 0, from: 0 }];
  for (let i = 1; i <= n; i++) {
    best[i] = { cost: Infinity, from: i - 1 };
    for (let j = i - 1; j >= 0; j--) {
      const sum = ratios.slice(j, i).reduce((a, r) => a + r, 0);
      // il logaritmo pesa allo stesso modo una riga alta il doppio e una bassa la metà
      const cost = best[j].cost + Math.log(sum / want) ** 2;
      if (cost < best[i].cost) best[i] = { cost, from: j };
    }
  }
  const rows: number[][] = [];
  for (let i = n; i > 0; i = best[i].from) rows.unshift(Array.from({ length: i - best[i].from }, (_, k) => best[i].from + k));
  return rows;
};
