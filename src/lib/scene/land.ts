// "Scolpisco il territorio": la nebulosa diventa una carta a curve di livello, e chi guarda la modella.
// Il cursore (o il dito) alza la terra sotto di sé e lascia una traccia, che si spiana con calma.
// Se nessuno tocca niente un rilievo si muove da solo: così si capisce che la forma risponde.

/** Quante tracce restano insieme: ognuna è un rilievo in più da calcolare per ogni granello. */
export const MAX_MARKS = 10;
/** L'inclinazione del piano verso la camera, in radianti: più alta, più si guarda da sopra. */
export const LAND_TILT = 0.62;
/** Mezza larghezza e mezza profondità del terreno, in raggi della sfera. */
export const LAND = { x: 1.3, z: 0.95, low: -0.12 };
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
    if (this.marks.length > MAX_MARKS) this.marks.shift();
  }

  step(now: number, still: boolean): Float32Array {
    if (!still && now - this.touched > ALONE) {
      this.add(Math.sin(now * 0.43) * LAND.x * 0.7, Math.sin(now * 0.31 + 1.2) * LAND.z * 0.6, now, 0.75);
    }
    this.marks = this.marks.filter((m) => now - m.t < FADE);
    this.buf.fill(0);
    this.marks.forEach((m, i) => {
      const age = now - m.t;
      const up = Math.min(1, age / RISE);
      const down = Math.max(0, 1 - age / FADE);
      this.buf.set([m.x, m.z, m.k * up * up * (3 - 2 * up) * down * down * 0.34, 0.24], i * 4);
    });
    return this.buf;
  }
}

/** Il terreno di partenza: due catene e una valle, sempre le stesse. Lo stesso calcolo per ogni granello, nella GPU. */
export const LAND_GLSL = `
uniform vec4 uMark[${MAX_MARKS}];
float landH(vec2 p){
  float r = .5 + .5 * sin(p.x * 2.3 + 1.1 * sin(p.y * 1.9 + .6));
  float s = .5 + .5 * sin(p.y * 3.4 - p.x * 1.7 + 1.3 * sin(p.x * 2.7));
  float h = .3 * r * r + .17 * s * s * (.4 + .6 * r) + .03 * sin(p.x * 9. + 2. * sin(p.y * 7.)) + .02 * sin(p.y * 13. - p.x * 5.);
  for (int i = 0; i < ${MAX_MARKS}; i++) {
    if (uMark[i].z <= 0.) continue;
    vec2 q = p - uMark[i].xy;
    h += uMark[i].z * exp(-dot(q, q) / (2. * uMark[i].w * uMark[i].w));
  }
  return h;
}
// ogni granello parte da un punto a caso del piano e scivola fino alla curva di livello più vicina:
// la densità della polvere disegna la carta. Dove il terreno è piatto resta sparso, come sabbia
vec3 shapeLand(vec3 d, float rnd, out float lit){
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
  lit = edge * (loose ? .35 : mix(.7, 1.75, major)) * (.65 + 1.5 * h) + edge * min(raised * 7., 1.8);
  // sul telefono i granelli sono piccoli e pochi: senza questo la carta quasi non si vede
  lit *= mix(1., uRingGain, .7);
  float c = cos(${LAND_TILT.toFixed(2)}), s = sin(${LAND_TILT.toFixed(2)});
  vec3 v = vec3(p.x, h + ${LAND.low.toFixed(2)}, p.y);
  return inCam(vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c));
}
`;
