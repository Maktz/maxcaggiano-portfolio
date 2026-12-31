// "Scolpisco il territorio": la nebulosa diventa una carta a curve di livello, e chi guarda la modella.
// Tre cime sono cose successe davvero, alte quanto le persone che sono venute (src/data/summits.ts). Il resto è collina.
// Il cursore (o il dito) alza la terra sotto di sé e lascia una traccia, che si spiana con calma.
// Se nessuno tocca niente un rilievo si muove da solo: così si capisce che la forma risponde.

import { SUMMITS } from '@/data/summits';
import { ss, type Vec3 } from './math';

/** Quante tracce restano insieme: ognuna è un rilievo in più da calcolare per ogni granello. */
const TRACES = 9;
/** Prima le cime, che non si spianano mai, poi le tracce. */
export const MAX_MARKS = SUMMITS.length + TRACES;
/** Quanto pesa la collina di fondo: bassa, perché le cime si leggano da lontano. */
const HILLS = 0.22;
/** L'altezza della cima più affollata, e quanto è larga la sua base. */
const PEAK = { high: 0.6, w: 0.2 };
const crowd = Math.max(...SUMMITS.map((s) => s.people));
/** Le cime si alzano una dopo l'altra, quando la carta è arrivata. */
export const grownAt = (t: number, i: number): number => ss(0, 1.5, t - 0.3 - i * 0.28);
/** L'inclinazione del piano verso la camera, in radianti: più alta, più si guarda da sopra. */
export const LAND_TILT = 0.62;
/** Mezza larghezza e mezza profondità del terreno, in raggi della sfera. */
export const LAND = { x: 1.3, z: 0.95, low: -0.12 };
/** Quanto è lontana dal centro la cima più a destra, con la prospettiva, e fin dove arriva la terra a sinistra: in raggi. */
const REACH = { right: 0.91, left: 1.22 };
/** Mezza larghezza del nome più lungo sopra una cima ("oltre 300 persone"), in pixel: sugli schermi grandi il carattere cresce. */
const nameHalf = (W: number): number => Math.max(62, W * 0.0365);
/**
 * Quanto è grande la carta e dove sta, in pixel: il nome della cima più a destra finisce sul margine, non oltre, e la terra
 * comincia dopo il testo (`from`). Prima contava solo l'altezza dello schermo: su quelli stretti la terza cima usciva.
 */
export const landFit = (W: number, edge: number, from: number, most: number): { x: number; R: number } => {
  const end = W - edge - nameHalf(W);
  const R = Math.min(most, (end - from) / (REACH.right + REACH.left));
  return { x: end - REACH.right * R, R };
};
/** Quanto deve spostarsi il cursore perché cominci una traccia nuova. */
const GAP = 0.17;
/** Secondi che una traccia impiega a salire e a spianarsi. */
export const RISE = 0.45;
const FADE = 7;
/** Dopo tanti secondi senza un gesto il rilievo si muove da sé. */
const ALONE = 2.4;

interface Mark { x: number; z: number; t: number; k: number }

export class LandMarks {
  private marks: Mark[] = [];
  private touched = -1e3;
  /** x, z, altezza, larghezza: come li legge lo shader */
  readonly buf = new Float32Array(MAX_MARKS * 4);

  /** Un gesto sul terreno, in coordinate del piano. `k` è la forza: un tocco alza più di un passaggio. */
  touch(x: number, z: number, now: number, k = 1): void {
    this.touched = now;
    this.add(x, z, now, k);
  }

  private add(x: number, z: number, now: number, k: number): void {
    if (Math.abs(x) > LAND.x * 1.05 || Math.abs(z) > LAND.z * 1.05) return;
    const last = this.marks[this.marks.length - 1];
    if (last && now - last.t < 1.5 && Math.hypot(x - last.x, z - last.z) < GAP) return;
    this.marks.push({ x, z, t: now, k });
    if (this.marks.length > TRACES) this.marks.shift();
  }

  /** `t` sono i secondi passati davanti alla carta: le cime crescono all'arrivo. */
  step(now: number, still: boolean, t: number): Float32Array {
    if (!still && now - this.touched > ALONE) {
      // passeggia nella valle davanti, basso: più alto sembrerebbe una quarta montagna senza nome
      this.add(Math.sin(now * 0.5) * 0.72, 0.68 + Math.sin(now * 0.31 + 1.2) * 0.14, now, 0.24);
    }
    this.marks = this.marks.filter((m) => now - m.t < FADE);
    this.buf.fill(0);
    SUMMITS.forEach((s, i) => this.buf.set([s.at[0], s.at[1], (PEAK.high * s.people * (still ? 1 : grownAt(t, i))) / crowd, PEAK.w], i * 4));
    this.marks.forEach((m, i) => {
      const age = now - m.t;
      const up = Math.min(1, age / RISE);
      const down = Math.max(0, 1 - age / FADE);
      this.buf.set([m.x, m.z, m.k * up * up * (3 - 2 * up) * down * down * 0.34, 0.24], (SUMMITS.length + i) * 4);
    });
    return this.buf;
  }

  /** Dove si trova adesso una cima, negli assi della camera e in raggi della sfera: lì si scrive il suo nome. */
  summit(i: number): Vec3 {
    const [x, z] = SUMMITS[i].at;
    let h = HILLS * hills(x, z);
    for (let k = 0; k < MAX_MARKS; k++) {
      const [mx, mz, mh, mw] = this.buf.subarray(k * 4, k * 4 + 4);
      if (mh > 0) h += mh * Math.exp(-((x - mx) ** 2 + (z - mz) ** 2) / (2 * mw * mw));
    }
    const c = Math.cos(LAND_TILT), s = Math.sin(LAND_TILT), y = h + LAND.low;
    return [x, y * c - z * s, y * s + z * c];
  }
}

/** La collina di fondo: lo stesso calcolo di landH nello shader. */
const hills = (x: number, z: number): number => {
  const r = 0.5 + 0.5 * Math.sin(x * 2.3 + 1.1 * Math.sin(z * 1.9 + 0.6));
  const s = 0.5 + 0.5 * Math.sin(z * 3.4 - x * 1.7 + 1.3 * Math.sin(x * 2.7));
  return 0.3 * r * r + 0.17 * s * s * (0.4 + 0.6 * r) + 0.03 * Math.sin(x * 9 + 2 * Math.sin(z * 7)) + 0.02 * Math.sin(z * 13 - x * 5);
};

/** Il terreno di partenza: due catene e una valle, sempre le stesse. Lo stesso calcolo per ogni granello, nella GPU. */
export const LAND_GLSL = `
uniform vec4 uMark[${MAX_MARKS}];
float landH(vec2 p){
  float r = .5 + .5 * sin(p.x * 2.3 + 1.1 * sin(p.y * 1.9 + .6));
  float s = .5 + .5 * sin(p.y * 3.4 - p.x * 1.7 + 1.3 * sin(p.x * 2.7));
  float h = ${HILLS.toFixed(2)} * (.3 * r * r + .17 * s * s * (.4 + .6 * r) + .03 * sin(p.x * 9. + 2. * sin(p.y * 7.)) + .02 * sin(p.y * 13. - p.x * 5.));
  for (int i = 0; i < ${MAX_MARKS}; i++) {
    if (uMark[i].z <= 0.) continue;
    vec2 q = p - uMark[i].xy;
    h += uMark[i].z * exp(-dot(q, q) / (2. * uMark[i].w * uMark[i].w));
  }
  return h;
}
// ogni granello parte da un punto a caso del piano e scivola fino alla curva di livello più vicina:
// la densità della polvere disegna la carta. Dove il terreno è piatto resta sparso, come sabbia
vec3 shapeLand(vec3 d, float rnd, out float lit, out float alt){
  vec2 p = vec2(fract(rnd * 57.31 + d.x * 3.1), fract(rnd * 91.77 + d.y * 5.3)) * 2. - 1.;
  p *= vec2(${LAND.x.toFixed(2)}, ${LAND.z.toFixed(2)});
  const float STEP = .046;
  const vec2 E = vec2(.012, 0.);
  float h = landH(p);
  vec2 g = vec2(landH(p + E.xy) - h, landH(p + E.yx) - h) / E.x;
  float level = (floor(h / STEP) + .5) * STEP, G = max(dot(g, g), .03);
  bool loose = fract(rnd * 23.1) < .16;                 // un po' di sabbia fra una curva e l'altra
  if (!loose) {
    p += g * (level - h) / G;
    h = landH(p);
    p += g * (level - h) / G * .8;
    h = landH(p);
  }
  float major = mod(floor(level / STEP), 4.) < .5 ? 1. : 0.;
  float raised = 0.;
  for (int i = 0; i < ${MAX_MARKS}; i++) { vec2 q = p - uMark[i].xy; raised += uMark[i].z * exp(-dot(q, q) / .115); }
  // ai bordi si dirada: è un pezzo di mappa, non un tappeto
  vec2 m = abs(p) / vec2(${LAND.x.toFixed(2)}, ${LAND.z.toFixed(2)});
  float edge = 1. - smoothstep(.72, 1.02, length(m * vec2(.92, .96)));
  lit = edge * (loose ? .35 : mix(.7, 1.75, major)) * (.65 + 1.5 * h) + edge * min(raised * 4., 1.4);
  alt = clamp(h / ${(PEAK.high * 1.12).toFixed(3)}, 0., 1.);
  // sul telefono i granelli sono piccoli e pochi: senza questo la carta quasi non si vede
  lit *= mix(1., uRingGain, .7);
  float c = cos(${LAND_TILT.toFixed(2)}), s = sin(${LAND_TILT.toFixed(2)});
  vec3 v = vec3(p.x, h + ${LAND.low.toFixed(2)}, p.y);
  return inCam(vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c));
}
`;
