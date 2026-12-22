// Un mondo per ogni progetto. Nei lavori la polvere della nebulosa non è più un cielo uguale per tutti:
// prende la forma dell'idea che sta dietro al progetto, e parte sempre dalla sua copertina.
// Non ci sono punti in più: sono gli stessi della sfera, che trovano un altro posto dove stare.
//
// Qui si calcola solo la geometria, una volta sola; il movimento di ogni mondo sta nello shader (WORLD in shaders.ts).
// Le misure sono in mezze altezze dello schermo, con l'origine al centro della copertina:
// così un mondo riempie la pagina allo stesso modo su un telefono e su un monitor.
//
// Formato di un punto, 8 float: x y z ordine | tinta faseA faseB luce
// L'ordine (0–1) dice quando il punto prende posto: è lì che ogni mondo nasce a modo suo.
//
// Al centro di ogni mondo c'è il marchio del progetto (marks.ts), fatto con più di metà dei granelli:
// il mondo è quello che gli cresce intorno. Un granello del marchio si riconosce dalla tinta, che parte da 2;
// le sue coordinate sono in mezze altezze del marchio e le due fasi sono la normale.

import { buildMark, type Mark } from './marks';
import { clamp, makeRandom, ss, type Vec3 } from './math';

export const WORLD_STRIDE = 8;

/** Il numero è quello che legge lo shader. 0 è la polvere: il posto libero non ha ancora un mondo. */
export const WORLDS = { dust: 0, mycelium: 1, bodies: 2, sound: 3, liquid: 4, modules: 5, bloom: 6 } as const;
export type World = keyof typeof WORLDS;

/**
 * Il mondo di ogni progetto, scelto dalla sua idea e non dal suo settore, con i colori della sua identità.
 * Dalla copertina non si ricavano sempre: in una foto ambientata il muro pesa più del marchio.
 * La prima tinta è quella che comanda; se ne contano fino a quattro. `mark` sono le due del marchio,
 * dai file originali: sul fondo scuro si usa la versione chiara. Il verde di rossi e aranci è più basso del vero,
 * perché i granelli si sommano: col valore esatto dove si addensano diventerebbero gialli.
 */
const CHOSEN: Record<string, { world: World; tints: Vec3[]; mark: [Vec3, Vec3] }> = {
  // "come le ife del micelio colonizzano il substrato"
  'life-design-festival': { world: 'mycelium', tints: [[0.89, 0.35, 0.22], [1, 0.46, 0.75], [0.46, 0.47, 0.96]], mark: [[0.52, 0.53, 1], [1, 0.46, 0.75]] },
  // le body-shapes dei manifesti, che si sovrappongono
  'potenza-basilicata-pride': { world: 'bodies', tints: [[0.93, 0.15, 0.41], [0.56, 0.26, 0.96], [0.42, 0.91, 0.94], [0.14, 0.72, 0.4]], mark: [[0.93, 0.15, 0.41], [0.93, 0.15, 0.41]] },
  // gli archi che si irradiano dai quattro lati della "o"
  'nucleo-sonoro': { world: 'sound', tints: [[0.96, 0.31, 0.2], [0.96, 0.31, 0.2], [0.96, 0.72, 0.2]], mark: [[0.96, 0.31, 0.2], [0.96, 0.31, 0.2]] },
  // cambia la materia: un liquido blu, con il rame di Synapse
  'basic-records': { world: 'liquid', tints: [[0.16, 0.5, 1], [0.24, 0.8, 1], [0.2, 0.42, 0.98], [0.94, 0.56, 0.34]], mark: [[0.97, 0.97, 0.97], [0.6, 0.8, 0.16]] },
  // un sistema modulare che cresce di scala
  'dido-adv': { world: 'modules', tints: [[0.99, 0.35, 0.09], [1, 0.62, 0.42]], mark: [[0.99, 0.35, 0.09], [0.99, 0.35, 0.09]] },
  // una lettera che diventa fiore: avorio, con un'ombra di rosa all'attacco dei petali
  magnolia: { world: 'bloom', tints: [[0.98, 0.56, 0.58], [0.98, 0.78, 0.72], [0.96, 0.93, 0.86]], mark: [[0.98, 0.94, 0.88], [0.98, 0.7, 0.68]] },
};
const POOL: World[] = ['mycelium', 'sound', 'liquid', 'modules', 'bodies', 'bloom'];

/**
 * Un progetto nuovo su Sanity ha subito un mondo: il primo che non è quello dei suoi vicini,
 * partendo da un punto che dipende dal nome, così non cambia da una visita all'altra.
 */
export const tintsOf = (slug: string): Vec3[] | null => CHOSEN[slug]?.tints ?? null;
export const markTints = (slug: string): [Vec3, Vec3] | null => CHOSEN[slug]?.mark ?? null;

export const worldsFor = (slugs: (string | null)[]): World[] => {
  const out = slugs.map((s) => (s === null ? 'dust' : CHOSEN[s]?.world ?? null)) as (World | null)[];
  return out.map((w, i) => {
    if (w) return w;
    const start = [...(slugs[i] ?? '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
    const near = [out[i - 1], out[i + 1]];
    for (let k = 0; k < POOL.length; k++) {
      const c = POOL[(start + k) % POOL.length];
      if (!near.includes(c)) return (out[i] = c);
    }
    return (out[i] = POOL[start % POOL.length]);
  });
};

/**
 * La pagina vista dal centro del mondo: bordi dello schermo e mezze misure di ciò che sta in mezzo,
 * il marchio o, se il progetto non ne ha uno, la copertina. `rim` sono punti sul bordo del marchio.
 */
export interface WorldBox { l: number; r: number; t: number; b: number; cw: number; ch: number; rim?: Vec3[] }

/** Quanti granelli formano il marchio; gli altri fanno il mondo intorno. */
const MARK_SHARE = 0.64;

type Rand = ReturnType<typeof makeRandom>;
type Put = (p: Vec3, order: number, tone: number, a: number, b: number, light: number) => void;

/* ---------------------------------------------------------------- LIFE: il micelio */

/**
 * Le ife crescono davvero: un algoritmo di colonizzazione dello spazio, lo stesso che descrive
 * radici e venature. Partono dal bordo della locandina e cercano il terreno libero.
 */
const mycelium = (n: number, box: WorldBox, r: Rand, put: Put): void => {
  const m = 0.18;
  const W = box.r - box.l + 2 * m, H = box.t - box.b + 2 * m;
  const food: { p: Vec3; near: number; d: number }[] = [];
  const nFood = Math.round(clamp(W * H * 150, 420, 1300));
  for (let k = 0; k < nFood; k++) {
    const p: Vec3 = [box.l - m + r.rnd() * W, box.b - m + r.rnd() * H, -0.5 + r.rnd() * 0.75];
    if (Math.abs(p[0]) < box.cw * 0.9 && Math.abs(p[1]) < box.ch * 0.9) continue;
    food.push({ p, near: -1, d: 9 });
  }
  const pos: Vec3[] = [];
  const parent: number[] = [];
  const len: number[] = [];
  const root: number[] = [];
  const add = (p: Vec3, from: number, rt: number) => {
    const i = pos.length;
    pos.push(p);
    parent.push(from);
    root.push(rt);
    len.push(from < 0 ? 0 : len[from] + Math.hypot(p[0] - pos[from][0], p[1] - pos[from][1], p[2] - pos[from][2]));
    for (const f of food) {
      const d = Math.hypot(f.p[0] - p[0], f.p[1] - p[1], f.p[2] - p[2]);
      if (d < f.d) { f.d = d; f.near = i; }
    }
  };
  const roots = 11;
  for (let k = 0; k < roots; k++) {
    // punti lungo il bordo della copertina, a distanza irregolare
    const s = ((k + r.rnd() * 0.7) / roots) * 4;
    const side = Math.floor(s), f = (s - side) * 2 - 1;
    // dal marchio le ife partono dalle lettere, ovunque ci sia un bordo
    const p: Vec3 = box.rim?.length ? box.rim[Math.floor(((k + r.rnd() * 0.7) / roots) * box.rim.length)] : side === 0 ? [f * box.cw, box.ch, 0] : side === 1 ? [box.cw, f * box.ch, 0] : side === 2 ? [-f * box.cw, -box.ch, 0] : [-box.cw, -f * box.ch, 0];
    add(p, -1, k);
  }
  const STEP = 0.036, REACH = 0.75, KILL = 0.075;
  for (let it = 0; it < 150 && food.length && pos.length < 5200; it++) {
    const pull = new Map<number, Vec3>();
    for (const f of food) {
      if (f.d > REACH) continue;
      const q = pos[f.near];
      const v = pull.get(f.near) ?? [0, 0, 0];
      for (let c = 0; c < 3; c++) v[c] += (f.p[c] - q[c]) / f.d;
      pull.set(f.near, v);
    }
    if (!pull.size) break;
    for (const [i, v] of pull) {
      // un poco di erranza: le ife non vanno mai dritte
      const d = v.map((x) => x + r.gauss() * 0.5) as Vec3;
      const l = Math.hypot(...d) || 1;
      add([pos[i][0] + (d[0] / l) * STEP, pos[i][1] + (d[1] / l) * STEP, pos[i][2] + (d[2] / l) * STEP], i, root[i]);
    }
    for (let k = food.length - 1; k >= 0; k--) if (food[k].d < KILL) food.splice(k, 1);
  }
  // quanto passa in ogni tratto: i rami che ne nutrono molti altri sono più grossi
  const load = new Float32Array(pos.length).fill(1);
  const kids = new Uint8Array(pos.length);
  for (let i = pos.length - 1; i >= 0; i--) if (parent[i] >= 0) { load[parent[i]] += load[i]; kids[parent[i]]++; }
  const cum: number[] = [];
  const seg: number[] = [];
  let tot = 0;
  let far = 0;
  const knots: number[] = [];
  for (let i = 0; i < pos.length; i++) {
    far = Math.max(far, len[i]);
    if (kids[i] > 1) knots.push(i);
    if (parent[i] < 0) continue;
    tot += 1 + 0.55 * Math.log2(load[i]);
    cum.push(tot);
    seg.push(i);
  }
  for (let k = 0; k < n; k++) {
    const kind = r.rnd();
    if (kind < 0.1 && knots.length) {
      // i nodi, dove la rete si divide: piccoli addensamenti, come i punti d'incontro del festival
      const i = knots[(r.rnd() * knots.length) | 0];
      const s = 0.006 + 0.004 * Math.log2(load[i]);
      put([pos[i][0] + r.gauss() * s, pos[i][1] + r.gauss() * s, pos[i][2] + r.gauss() * s], len[i] / far, (root[i] % 3) / 3, len[i], root[i], 1.5);
      continue;
    }
    const x = r.rnd() * tot;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const c = (lo + hi) >> 1; if (cum[c] < x) lo = c + 1; else hi = c; }
    const i = seg[lo], j = parent[i], f = r.rnd();
    const spore = kind > 0.9;
    const s = spore ? 0.05 : 0.0016 + 0.0016 * Math.sqrt(load[i]) * 0.6;
    put(
      [0, 1, 2].map((c) => pos[j][c] + (pos[i][c] - pos[j][c]) * f + r.gauss() * s) as Vec3,
      (len[j] + (len[i] - len[j]) * f) / far,
      (root[i] % 3) / 3, len[i], root[i],
      spore ? 0.35 : 0.75 + 0.12 * Math.log2(load[i]),
    );
  }
};

/* ---------------------------------------------------------------- Pride: le forme dei corpi */

type Body = 'round' | 'flower' | 'diamond' | 'pill';

/** Il bordo di una body-shape nella direzione `a`: le stesse quattro forme dei manifesti. */
const bodyEdge = (kind: Body, a: number): number => {
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  if (kind === 'flower') return 0.74 + 0.26 * Math.pow(Math.abs(Math.cos(a * 4)), 0.8); // otto lobi tondi
  if (kind === 'diamond') return 1 / (c + s) / 0.86;
  if (kind === 'pill') {
    // una capsula alta 1 e larga 0.36
    const w = 0.36, h = 1 - w;
    if (s / Math.max(c, 1e-4) < h / w) return w / Math.max(c, 1e-4);
    const B = h * s;
    return B + Math.sqrt(Math.max(0, B * B - (h * h - w * w)));
  }
  return 1;
};

const bodies = (n: number, box: WorldBox, r: Rand, put: Put): void => {
  const W = box.r - box.l, H = box.t - box.b;
  const k = clamp(Math.sqrt(W / 3.2), 0.62, 1.15);
  // la composizione è in frazioni di pagina: x da sinistra, y dal basso. Le forme si toccano e si sovrappongono
  const set: [Body, number, number, number, number, number][] = [
    // forma, x, y, raggio, profondità, tinta
    ['flower', 0.09, 0.14, 0.5, -0.2, 0],
    ['round', 0.2, 0.05, 0.3, 0.05, 2],
    ['diamond', 0.47, 0.9, 0.36, 0, 1],
    ['round', 0.55, 0.97, 0.34, -0.15, 0],
    ['pill', 0.39, 0.98, 0.36, 0.1, 3],
    ['round', 0.64, 0.1, 0.42, -0.2, 1],
    ['flower', 0.74, 0.17, 0.3, 0.1, 2],
    ['diamond', 0.56, 0.02, 0.3, 0.1, 0],
    ['flower', 0.95, 0.82, 0.48, -0.15, 3],
    ['round', 0.85, 0.93, 0.27, 0.1, 0],
    ['pill', 0.93, 0.25, 0.46, 0.05, 0],
    ['diamond', 1, 0.12, 0.32, -0.1, 2],
    ['round', 0.01, 0.86, 0.36, -0.1, 1],
    ['pill', 0.075, 0.95, 0.3, 0.1, 2],
  ];
  const area = set.map((s) => Math.pow(s[3], 1.5));
  const tot = area.reduce((a, b) => a + b);
  for (let q = 0; q < n; q++) {
    let x = r.rnd() * tot, i = 0;
    while (i < set.length - 1 && x > area[i]) x -= area[i++];
    const [kind, fx, fy, R0, z, tone] = set[i];
    const R = R0 * k, cx = box.l + fx * W, cy = box.b + fy * H;
    const a = r.rnd() * Math.PI * 2;
    // bordo netto e pelle che si dirada verso il centro: attraverso una forma si vede quella dietro,
    // e dove si incrociano i colori si sommano
    const u = r.rnd();
    const rho = u < 0.34 ? 1 - Math.abs(r.gauss()) * 0.02 : u < 0.7 ? 1 - Math.pow(r.rnd(), 1.6) * 0.5 : Math.sqrt(r.rnd());
    const e = bodyEdge(kind, a) * R * rho;
    const dome = Math.sqrt(Math.max(0, 1 - rho * rho)) * 0.3 * R * (r.rnd() < 0.5 ? -1 : 1);
    put([cx + Math.cos(a) * e, cy + Math.sin(a) * e, z + dome], (i + rho * 0.8) / set.length, tone / 3, cx, cy, u < 0.34 ? 1.3 : 0.8);
  }
};

/* ---------------------------------------------------------------- Nucleo Sonoro: il suono */

/**
 * Il segno di Nucleo portato a scala di stanza: archi che si irradiano dai quattro lati della "o"
 * ruotata di 45 gradi. Lo shader li muove come si muove l'aria: avanti e indietro lungo il raggio,
 * addensandosi e diradandosi. È un'onda sonora, non un'onda d'acqua.
 */
const sound = (n: number, box: WorldBox, r: Rand, put: Put): void => {
  const far = Math.max(Math.hypot(box.l, box.t), Math.hypot(box.r, box.t), Math.hypot(box.l, box.b), Math.hypot(box.r, box.b));
  // gli archi cominciano dove finisce il marchio: è lui che suona
  const first = box.rim ? Math.max(box.cw, box.ch) * 1.32 : 0.34, gap = 0.235, band = 0.115;
  const N = Math.ceil((far - first) / gap);
  let got = 0;
  for (let tries = 0; got < n && tries < n * 14; tries++) {
    // più archi vicino alla sorgente, che si spengono lontano
    const i = Math.floor(Math.pow(r.rnd(), 0.8) * N);
    const u = r.rnd();
    // ogni arco è una fascia piena, con i due bordi più netti
    const across = u < 0.5 ? (r.rnd() < 0.5 ? 0 : 1) + r.gauss() * 0.03 : r.rnd();
    const rad = first + i * gap + across * band;
    const span = 0.62;
    const f = r.rnd() * 2 - 1;
    // le punte dell'arco sono tonde, come nel marchio
    const cap = 1 - Math.pow(Math.abs(across - 0.5) * 2, 4) * (0.03 / rad);
    const a = Math.PI / 4 + (Math.floor(r.rnd() * 4) * Math.PI) / 2 + f * span * cap;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (x < box.l - 0.1 || x > box.r + 0.1 || y < box.b - 0.1 || y > box.t + 0.1) continue;
    put([x, y, -0.12 * rad + r.gauss() * 0.01], rad / far, i % 3 === 2 ? 2 / 3 : 0, rad, a, (u < 0.5 ? 1.2 : 0.8) * (1.15 - (0.7 * rad) / far));
    got++;
  }
  while (got++ < n) put([box.l + r.rnd() * (box.r - box.l), box.b + r.rnd() * (box.t - box.b), -0.6], 1, 0, 9, 0, 0.25);
};

/* ---------------------------------------------------------------- BASIC: il liquido */

/** Rumore a gradiente su due dimensioni, ripetibile. */
const makeNoise = (r: Rand) => {
  const g = Array.from({ length: 256 }, () => { const a = r.rnd() * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; });
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (r.rnd() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  const at = (ix: number, iy: number, fx: number, fy: number) => { const v = g[p[(ix + p[iy & 255]) & 255]]; return v[0] * fx + v[1] * fy; };
  return (x: number, y: number): number => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = at(ix, iy, fx, fy), b = at(ix + 1, iy, fx - 1, fy), c = at(ix, iy + 1, fx, fy - 1), d = at(ix + 1, iy + 1, fx - 1, fy - 1);
    return (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v) * 1.42;
  };
};

/**
 * Un liquido denso, come quello di Synapse: rumore piegato due volte su sé stesso. La polvere si raccoglie
 * dove la superficie è tesa, come la luce sul fondo di una piscina, e lascia vuoti neri e lisci in mezzo.
 */
const liquid = (n: number, box: WorldBox, r: Rand, put: Put): void => {
  const noise = makeNoise(r);
  const m = 0.15;
  const W = box.r - box.l + 2 * m, H = box.t - box.b + 2 * m;
  const far = Math.hypot(Math.max(-box.l, box.r), Math.max(box.t, -box.b));
  let got = 0;
  for (let tries = 0; got < n && tries < n * 60; tries++) {
    const x = box.l - m + r.rnd() * W, y = box.b - m + r.rnd() * H;
    // il flusso scende di traverso: le pieghe sono più lunghe che larghe
    const u = (x * 0.8 + y * 0.45) * 1.25, v = (y * 0.8 - x * 0.45) * 1.9;
    const ax = u + 0.85 * noise(u * 0.8 + 3.1, v * 0.8), ay = v + 0.85 * noise(u * 0.8, v * 0.8 + 7.7);
    const bx = ax + 0.42 * noise(ax * 1.6 + 1.7, ay * 1.6), by = ay + 0.42 * noise(ax * 1.6, ay * 1.6 + 4.2);
    const h = noise(bx * 0.95, by * 0.95);
    const ridge = 1 - Math.min(1, Math.abs(h) * 2.4);
    const second = 1 - Math.min(1, Math.abs(noise(bx * 1.9 + 11, by * 1.9)) * 3.2);
    const pdf = Math.pow(ridge, 8) + 0.5 * Math.pow(second, 9) * (0.35 + 0.65 * ridge) + 0.012;
    if (r.rnd() > pdf) continue;
    put([x, y, -0.25 + h * 0.5 + 0.12 * ridge], Math.hypot(x, y) / far, Math.floor(clamp(0.42 + 0.75 * noise(ax * 0.7 + 20, ay * 0.7), 0, 0.99) * 4) / 3, bx, by, 0.45 + 1.0 * Math.pow(ridge, 5));
    got++;
  }
};

/* ---------------------------------------------------------------- Dido adv: i moduli */

/**
 * L'esagono del marchio come unità di misura: una struttura che si monta pezzo per pezzo,
 * con lo stesso modulo in grande, in medio e in piccolo. Ogni cella sta a una sua profondità.
 */
const modules = (n: number, box: WorldBox, r: Rand, put: Put): void => {
  const R = clamp((box.r - box.l) * 0.16, 0.29, 0.44);
  const dx = R * Math.sqrt(3), dy = R * 1.5;
  const far = Math.hypot(Math.max(-box.l, box.r), Math.max(box.t, -box.b));
  const cells: { x: number; y: number; z: number; id: number; o: number; rings: number[]; lit: boolean }[] = [];
  for (let j = Math.floor(box.b / dy) - 1; j <= Math.ceil(box.t / dy) + 1; j++) {
    for (let i = Math.floor(box.l / dx) - 1; i <= Math.ceil(box.r / dx) + 1; i++) {
      const x = (i + (j & 1 ? 0.5 : 0)) * dx, y = j * dy;
      if (r.rnd() < 0.2) continue; // i vuoti fanno leggere la struttura
      const q = r.rnd();
      cells.push({
        x, y,
        z: -0.75 + Math.floor(r.rnd() * 4) * 0.25,
        id: r.rnd(),
        o: clamp(Math.hypot(x, y) / far + (r.rnd() - 0.5) * 0.16),
        rings: q < 0.5 ? [0.94] : q < 0.8 ? [0.94, 0.47] : [0.94, 0.62, 0.31],
        lit: r.rnd() < 0.26,
      });
    }
  }
  const w = cells.map((c) => c.rings.reduce((a, b) => a + b, c.lit ? 2.6 : 0.8));
  const tot = w.reduce((a, b) => a + b, 0);
  const cum: number[] = [];
  w.reduce((a, b, i) => (cum[i] = a + b), 0);
  const corner = (k: number): [number, number] => [Math.sin((k * Math.PI) / 3), Math.cos((k * Math.PI) / 3)];
  for (let k = 0; k < n; k++) {
    const x = r.rnd() * tot;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const c = (lo + hi) >> 1; if (cum[c] < x) lo = c + 1; else hi = c; }
    const c = cells[lo];
    const s = Math.floor(r.rnd() * 6), [ax, ay] = corner(s), [bx, by] = corner(s + 1);
    const u = r.rnd();
    let p: Vec3;
    let light = 1;
    if (c.lit && u < 0.5) {
      // una cella su quattro è accesa: un cassone luminoso, come l'insegna in copertina
      const e = 0.9 * Math.sqrt(r.rnd()), f = r.rnd();
      p = [c.x + (ax + (bx - ax) * f) * R * e, c.y + (ay + (by - ay) * f) * R * e, c.z];
      light = 0.62;
    } else if (u < 0.62 && r.rnd() < 0.2) {
      // gli spigoli che vanno in profondità: fanno del contorno un pezzo da costruzione
      const d = r.rnd();
      p = [c.x + ax * R * 0.94, c.y + ay * R * 0.94, c.z - d * 0.34];
      light = 0.85 * (1 - 0.6 * d);
    } else {
      const ring = c.rings[Math.floor(r.rnd() * c.rings.length)];
      const f = r.rnd();
      const back = u > 0.88 && ring === 0.94;
      p = [c.x + (ax + (bx - ax) * f) * R * ring, c.y + (ay + (by - ay) * f) * R * ring, c.z - (back ? 0.34 : 0)];
      light = back ? 0.45 : 1.1;
    }
    const j = 0.0014;
    put([p[0] + r.gauss() * j, p[1] + r.gauss() * j, p[2] + r.gauss() * j], c.o, c.rings.length > 2 ? 1 / 3 : 0, c.id, c.o, light);
  }
};

/* ---------------------------------------------------------------- Magnolia: la fioritura */

/** Tre giri di petali larghi e carnosi, con le venature. La copertina sta dove nel fiore ci sono gli stami. */
const bloom = (n: number, box: WorldBox, r: Rand, put: Put): void => {
  const reach = clamp(Math.max(box.r, -box.b, box.t, -box.l) * 1.02, 1.3, 2.4);
  const rings: { count: number; L: number; w: number; lift: number; turn: number; share: number }[] = [
    { count: 3, L: 0.5, w: 0.5, lift: 0.5, turn: 0.35, share: 0.18 },
    { count: 5, L: 0.76, w: 0.42, lift: 0.3, turn: 0.95, share: 0.36 },
    { count: 6, L: 1.08, w: 0.36, lift: 0.06, turn: 0.1, share: 0.46 },
  ];
  for (let k = 0; k < n; k++) {
    let u = r.rnd(), g = 0;
    while (g < 2 && u > rings[g].share) u -= rings[g++].share;
    const R = rings[g];
    const i = Math.floor(r.rnd() * R.count);
    const seed = Math.sin((g * 7 + i) * 12.9898) * 43758.5453;
    const j = seed - Math.floor(seed) - 0.5;
    const phi = R.turn + ((i + j * 0.22) / R.count) * Math.PI * 2;
    const L = R.L * reach * (1 + j * 0.14);
    const kind = r.rnd();
    const s = Math.pow(r.rnd(), 0.7);
    // la lamina: stretta all'attacco, piena oltre la metà, punta morbida
    const half = R.w * Math.pow(Math.sin(Math.PI * Math.pow(s, 1.35)), 0.72) * (1 - 0.12 * s);
    let q: number;
    let light: number;
    if (kind < 0.32) { q = (r.rnd() < 0.5 ? -1 : 1) * (1 - Math.abs(r.gauss()) * 0.018); light = 1.3; } // il bordo
    else if (kind < 0.76) {
      // venature: partono unite e si aprono a ventaglio verso il margine
      const v = Math.round((r.rnd() * 2 - 1) * 7) / 7;
      q = v * (0.55 + 0.45 * s) + r.gauss() * 0.006;
      light = 0.85 * (1 - 0.35 * Math.abs(v));
    } else { q = r.rnd() * 2 - 1; light = 0.95 - 0.55 * s; } // la polpa, più densa dove il petalo si attacca
    const x = s * L, y = q * half * L;
    // il petalo è una coppa: i bordi si alzano, la punta ricade
    const z = L * (R.lift * s * s + 0.16 * q * q * Math.sin(Math.PI * s) - 0.12 * s * s * s) - 0.35 + g * -0.12;
    put([Math.cos(phi) * x - Math.sin(phi) * y, Math.sin(phi) * x + Math.cos(phi) * y, z], clamp(0.22 * g + 0.56 * s), Math.round(clamp(s * 1.25 + (r.rnd() - 0.5) * 0.5, 0, 1) * 2) / 3, s, phi, light);
  }
};

const BUILD: Partial<Record<World, (n: number, box: WorldBox, r: Rand, put: Put) => void>> = { mycelium, bodies, sound, liquid, modules, bloom };

/** Intreccia i bit di x e y: punti vicini sulla pagina hanno numeri vicini. */
const morton = (x: number, y: number): number => {
  const sp = (v: number) => {
    let a = clamp(Math.round((v + 4) * 128), 0, 1023);
    a = (a | (a << 8)) & 0x00ff00ff;
    a = (a | (a << 4)) & 0x0f0f0f0f;
    a = (a | (a << 2)) & 0x33333333;
    return (a | (a << 1)) & 0x55555555;
  };
  return sp(x) + sp(y) * 2;
};

/**
 * I punti di un mondo, in un ordine comune a tutti: il granello numero k sta più o meno nello stesso posto
 * della pagina in ogni mondo. Passando da un progetto all'altro la polvere si riorganizza, non si rimescola:
 * i granelli di un marchio diventano il marchio dopo, e il mondo diventa l'altro mondo.
 */
export const buildWorld = (world: World, n: number, box: WorldBox, mark: Mark | null = null): Float32Array | null => {
  const make = BUILD[world];
  if (!make) return null;
  const raw = new Float32Array(n * WORLD_STRIDE);
  const r = makeRandom(401 + WORLDS[world] * 97);
  const split = Math.round(n * MARK_SHARE);
  let k = 0;
  const put: Put = (p, order, tone, a, b, light) => {
    if (k >= n) return;
    raw.set([p[0], p[1], p[2], clamp(order), tone, a, b, light], k++ * WORLD_STRIDE);
  };
  if (mark) {
    while (k < split) {
      const g = mark.grain(r);
      // si scrive da sinistra a destra, ma non in riga: la polvere arriva a folate
      put(g.p, 0.12 + 0.38 * (g.p[0] / mark.aspect + 1) + (r.rnd() - 0.5) * 0.24, 2 + g.second, g.nx, g.ny, g.light);
    }
    // vicino al marchio il mondo si spegne: si deve leggere prima lui
    make(n - split, box, r, (p, order, tone, a, b, light) => {
      const d = Math.hypot(Math.max(0, Math.abs(p[0]) - box.cw), Math.max(0, Math.abs(p[1]) - box.ch));
      put(p, order, tone, a, b, light * (0.05 + 1.1 * ss(0, 0.32, d)));
    });
  } else make(n, box, r, put);
  const out = new Float32Array(raw.length);
  // i due gruppi si ordinano ciascuno per conto suo. Il marchio si misura su sé stesso: la sua sinistra va sulla sinistra dell'altro
  for (const [from, to] of [[0, split], [split, n]]) {
    const own = mark && from === 0 ? 1.6 / mark.aspect : 1;
    const keys = new Float64Array(to - from);
    for (let i = from; i < to; i++) keys[i - from] = morton(raw[i * WORLD_STRIDE] * own, raw[i * WORLD_STRIDE + 1]) * 65536 + i;
    keys.sort();
    for (let i = from; i < to; i++) {
      const j = keys[i - from] % 65536;
      out.set(raw.subarray(j * WORLD_STRIDE, (j + 1) * WORLD_STRIDE), i * WORLD_STRIDE);
    }
  }
  return out;
};

export const markFor = (slug: string | null): Mark | null => (slug ? buildMark(slug) : null);
