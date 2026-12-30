// La geometria della barra in basso: i capitoli in fila, quello in cui si è aperto con le sue tappe.
// Sopra ogni nome corre la corda (wire.ts), divisa in un tratto per tappa: quelle fatte sono accese.
// Quando la si afferra diventa un righello, con la tappa di partenza sotto la mano.

export interface Stop {
  /** il nome intero, quello che sta grande nella pagina */
  name: string;
  /** come si legge nella barra: una parola */
  short: string;
}

export interface Chapter {
  label: string;
  /** vuoto per le voci che sono una pagina a sé */
  stops: Stop[];
  href?: string;
}

export interface Seat { x: number; w: number }

/** Quanto ci sta: tutti i nomi, solo quello della tappa in cui si è, solo i capitoli, oppure niente. Allora resta «Menu». */
export type Fit = 'all' | 'one' | 'none' | 'menu';

export interface Seats {
  fit: Fit;
  labels: number[];
  /** capitolo per capitolo */
  stops: Seat[][];
}

export interface Ask {
  /** quanto è largo il nome di ogni capitolo, e quello di ogni sua tappa */
  labels: number[];
  names: number[][];
  /** il capitolo aperto, e la tappa in cui si è al suo interno */
  open: number;
  at: number;
  /** la larghezza a disposizione */
  W: number;
}

/** Fra due capitoli, fra il nome del capitolo e la sua prima tappa, fra due tappe, fra i trattini di un capitolo chiuso. */
const GAP = { chapter: 22, head: 20, stop: 8, tick: 3 };
/** L'aria dopo il nome di una tappa, e il tratto più corto di una tappa senza nome. */
const PAD = 11;
const SHORTEST = 14;

const sum = (a: number[]): number => a.reduce((n, v) => n + v, 0);

/** Tratti uguali da `x`, larghi `w` in tutto. */
const even = (n: number, x: number, w: number, gap: number): Seat[] => {
  const each = (w - gap * (n - 1)) / Math.max(1, n);
  return Array.from({ length: n }, (_, i) => ({ x: x + i * (each + gap), w: each }));
};

export const seatsOf = ({ labels, names, open, at, W }: Ask): Seats => {
  const words = names[open] ?? [];
  const n = words.length;
  const base = sum(labels) + GAP.chapter * (labels.length - 1);
  // un capitolo di una sola tappa non si apre: la direbbe due volte
  const all = n > 1 ? GAP.head + sum(words) + PAD * n + GAP.stop * (n - 1) : 0;
  const one = n > 1 ? GAP.head + (words[at] ?? 0) + PAD + (SHORTEST + GAP.stop) * (n - 1) : 0;
  const fit: Fit = base + all <= W ? 'all' : base + one <= W ? 'one' : base <= W ? 'none' : 'menu';
  if (fit === 'menu') return { fit, labels: labels.map(() => 0), stops: names.map((s, c) => (c === open ? even(s.length, 0, W, 4) : s.map(() => ({ x: 0, w: 0 })))) };

  const wide = n > 1 && fit !== 'none';
  // lo spazio che avanza va alle tappe aperte; se non ce ne sono si divide fra i capitoli, che così vanno da un capo all'altro
  const gap = wide ? GAP.chapter : (W - sum(labels)) / Math.max(1, labels.length - 1);
  const spare = W - base - (fit === 'all' ? all : one);
  const width = (i: number): number => {
    if (fit === 'all') return words[i] + PAD + spare / n;
    // senza i nomi degli altri, la tappa in cui si è tiene il suo e il resto si divide in parti uguali
    return i === at ? words[i] + PAD + spare * 0.34 : SHORTEST + (spare * 0.66) / (n - 1);
  };
  let x = 0;
  const seats: Seats = { fit, labels: [], stops: [] };
  labels.forEach((w, c) => {
    if (c) x += gap;
    seats.labels.push(x);
    if (c === open && wide) {
      x += w + GAP.head;
      seats.stops.push(words.map((_, i) => {
        if (i) x += GAP.stop;
        const seat = { x, w: width(i) };
        x += seat.w;
        return seat;
      }));
      return;
    }
    seats.stops.push(even(names[c]?.length ?? 0, x, w, GAP.tick));
    x += w;
  });
  return seats;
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
