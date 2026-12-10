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
