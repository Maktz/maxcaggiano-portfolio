// Funzioni pure della scena: interpolazioni, numeri casuali ripetibili, matrici della camera.
// Nessuna dipendenza: la scena è scritta in WebGL2 nudo, e una libreria di matrici
// porterebbe centinaia di funzioni per usarne quattro.

export type Vec3 = [number, number, number];
export type Mat4 = number[];

export const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
/** Smoothstep: parte e arriva da fermo, così nessuna transizione dello scroll scatta. */
export const ss = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mod = (a: number, n: number): number => ((a % n) + n) % n;

/**
 * Generatore ripetibile (Park-Miller). Ogni insieme di particelle riparte dallo stesso seme,
 * così la nebulosa ha la stessa forma a ogni visita e dopo ogni ridimensionamento.
 */
export const makeRandom = (seed: number) => {
  let s = seed;
  const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  // somma di quattro uniformi: una campana senza code lunghe, basta per la densità della polvere
  const gauss = (): number => {
    let u = 0;
    for (let i = 0; i < 4; i++) u += rnd();
    return u / 2 - 1;
  };
  return { rnd, gauss };
};

/* vettori: i contenuti stanno su una sfera, ogni stazione ha il suo orientamento */
export const madd = (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const scale3 = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const norm3 = (a: Vec3): Vec3 => scale3(a, 1 / (Math.hypot(...a) || 1));
export const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export const perspective = (fov: number, asp: number, n: number, f: number): Mat4 => {
  const t = 1 / Math.tan(fov / 2);
  return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
};

export const lookAt = (e: Vec3, c: Vec3, up: Vec3): Mat4 => {
  let z: Vec3 = [e[0] - c[0], e[1] - c[1], e[2] - c[2]];
  let l = Math.hypot(...z);
  z = [z[0] / l, z[1] / l, z[2] / l];
  let x: Vec3 = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]];
  l = Math.hypot(...x);
  x = [x[0] / l, x[1] / l, x[2] / l];
  const y: Vec3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return [
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]),
    -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]),
    -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]),
    1,
  ];
};

/** Prodotto di matrici 4×4 in colonne, come le vuole WebGL. */
export const multiply = (a: Mat4, b: Mat4): Mat4 => {
  const o = new Array<number>(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};

export interface ScreenRect { x: number; y: number; w: number; h: number }

/**
 * Rettangolo sullo schermo, in pixel CSS, che contiene un piano della scena.
 * Serve a mettere un pulsante HTML vero sopra una copertina o un titolo disegnati in WebGL.
 */
export const screenRect = (
  vp: Mat4, center: Vec3, size: [number, number], W: number, H: number,
  r: Vec3 = [1, 0, 0], u: Vec3 = [0, 1, 0],
): ScreenRect | null => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [sx, sy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
    const p = madd(madd(center, r, sx * size[0]), u, sy * size[1]);
    const cw = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
    if (cw <= 0) return null; // dietro la camera
    const cx = (vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / cw;
    const cy = (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / cw;
    const X = ((cx + 1) / 2) * W;
    const Y = ((1 - cy) / 2) * H;
    x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};
