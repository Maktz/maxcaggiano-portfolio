// La geometria della barra in basso. A riposo il capitolo in cui si è sta aperto, con le sue tappe larghe abbastanza
// da portare un nome, e gli altri restano trattini: il percorso intero si vede sempre. Quando la si afferra
// diventa un righello, con la tappa di partenza sotto il dito.

export interface Seat { x: number; w: number }

export interface BarSizes {
  /** larghezza di un trattino chiuso e spazio fra due trattini */
  tick: number;
  gap: number;
  /** spazio fra le tappe aperte e fra un capitolo e l'altro */
  open: number;
  split: number;
}

/** Sotto questa larghezza i trattini chiusi sono troppo fitti per toccarli: si trascina, o si usa il menu. */
export const ROOMY = 640;
/** `slim` è il telefono in verticale: restano solo le tappe del capitolo aperto, da margine a margine, perché gli altri capitoli li dice già il menu. */
export const barSizes = (W: number, slim = false): BarSizes =>
  slim ? { tick: 0, gap: 0, open: 6, split: 0 } :
  W > 1000 ? { tick: 16, gap: 8, open: 14, split: 16 } : W > 780 ? { tick: 12, gap: 6, open: 10, split: 12 } :
  // qui i nomi delle tappe ci stanno appena: i trattini degli altri capitoli cedono il posto
  W > ROOMY ? { tick: 7, gap: 5, open: 9, split: 10 } : { tick: 3, gap: 4, open: 6, split: 10 };

/**
 * Dove sta ogni tappa a riposo. `chapters` dice a quale capitolo appartiene ciascuna, `need` quanto spazio chiede
 * il suo nome: chi ha un nome lungo ha una tappa più larga, e quello che avanza si divide in parti uguali.
 */
export const barSeats = (chapters: number[], active: number, W: number, need: number[] = [], slim = false): Seat[] => {
  const s = barSizes(W, slim);
  const here = chapters[active] ?? 0;
  const between = (i: number) => (chapters[i] !== chapters[i - 1] ? s.split : chapters[i] === here ? s.open : s.gap);
  const mine = chapters.filter((c) => c === here).length;
  let used = (chapters.length - mine) * s.tick;
  for (let i = 1; i < chapters.length; i++) used += between(i);
  const room = Math.max(0, W - used);
  const asks = chapters.map((c, i) => (c === here ? need[i] ?? 0 : 0)).filter(Boolean).sort((a, b) => a - b);
  const asked = asks.reduce((a, b) => a + b, 0);
  let cap = Infinity;
  if (asked > room) {
    let left = room;
    for (let i = 0; i < asks.length; i++) {
      cap = left / (asks.length - i);
      if (asks[i] > cap) break;
      left -= asks[i];
    }
  }
  const spare = Math.max(0, room - asked) / Math.max(1, mine);
  // se i nomi non ci stanno tutti si accorciano solo i più lunghi: tagliare "Dido adv" non libera niente
  const wide = (i: number) => Math.max(s.tick, Math.min(need[i] ?? 0, cap) + spare);
  let x = 0;
  return chapters.map((c, i) => {
    if (i) x += between(i);
    const seat = { x, w: c === here ? wide(i) : s.tick };
    x += seat.w;
    return seat;
  });
};

/** La barra afferrata nel punto `x0` mentre si è alla tappa `at`: le tappe fatte a sinistra, quelle da fare a destra. */
export interface Grip { at: number; x0: number }

/** Afferrando vicino a un bordo le tappe da quella parte finirebbero una sull'altra: resta un po' di spazio. */
export const gripAt = (x: number, at: number, n: number, W: number): Grip => ({
  at,
  x0: Math.min(at < n - 1 ? W * 0.88 : W, Math.max(at > 0 ? W * 0.12 : 0, x)),
});

/** Il punto del righello dove cade la tappa `i`. */
export const gripX = (i: number, g: Grip, n: number, W: number): number =>
  i <= g.at ? (g.at ? (g.x0 * i) / g.at : g.x0) : g.x0 + ((W - g.x0) * (i - g.at)) / Math.max(1, n - 1 - g.at);

/** A che tappa si è, anche a metà fra due, dopo aver trascinato di `dx`: il righello al contrario. */
export const gripStep = (dx: number, g: Grip, n: number, W: number): number => {
  const p = dx < 0 ? g.at * (1 + dx / Math.max(1, g.x0)) : g.at + ((n - 1 - g.at) * dx) / Math.max(1, W - g.x0);
  return Math.min(n - 1, Math.max(0, p));
};
