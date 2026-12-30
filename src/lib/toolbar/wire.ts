// La corda: il filo in cima alla barra, che della barra è anche il bordo. Divisa in un tratto per tappa, dice a che punto si è.
// È un'onda vera su una fila di punti: il cursore che la attraversa la pizzica, il viaggio da una tappa all'altra
// la fa correre, la mano che la afferra la solleva, il suono la fa respirare. Ferma, non costa niente: il ciclo si spegne.

import { clamp, lerp, ss } from '../scene/math';

/** Quanto la tela sta sopra la barra e quanto le entra dentro: il fondo della barra comincia sotto. */
export const OVER = 64;
export const UNDER = 20;

/** Fra due punti, in pixel. */
const DX = 6;
/** La corda: quanto corre un'onda (px/s), quanto vuole tornare dritta (rad/s), quanto si smorza (1/s) e quanto è morbida. */
const SPEED = 820, PULL = 15, LOSS = 3.6, SOFT = 1100;
const STEP = 1 / 240;
/** I tratti stanno un filo dentro il bordo: chiari come sono, sopra una foto chiara sembrerebbero buchi. */
const INSET = 3;
/** Il cursore se la porta dietro fino a qui, poi gli scappa. */
const REACH = { up: 20, down: 15 };

/** Un tratto della corda. `on` va da 0, ancora da fare, a 1; `ghost` è una voce senza tappe: si vede solo sotto il cursore. */
export interface Span { x: number; w: number; on: number; ghost?: boolean }

/** Il passo della barra e quello dei nomi, che lo prendono dal foglio di stile, sono lo stesso: cubic-bezier(.5,0,.2,1). */
const ease = (x: number): number => {
  if (x <= 0 || x >= 1) return clamp(x);
  let a = 0, b = 1, t = x;
  for (let i = 0; i < 14; i++) {
    t = (a + b) / 2;
    if (3 * (1 - t) ** 2 * t * 0.5 + 3 * (1 - t) * t * t * 0.2 + t ** 3 < x) a = t; else b = t;
  }
  return 3 * (1 - t) * t * t + t ** 3;
};

export interface Heard { v: number; hz: number }

export class Wire {
  private g: CanvasRenderingContext2D | null;
  private W = 0;
  private dpr = 1;
  private n = 0;
  private u = new Float32Array(0);
  private v = new Float32Array(0);
  private from: Span[] = [];
  private to: Span[] = [];
  private now: Span[] = [];
  private t0 = 0;
  private ms = 1;
  /** la tappa in cui si è, e quanto è pieno il suo tratto */
  private at = 0;
  private full = 1;
  private head = { x: -1, v: 0 };
  /** il cursore che la tiene, e la mano che la solleva */
  private pin: { x: number; y: number } | null = null;
  private seen: { x: number; y: number; t: number } | null = null;
  private lift = { x: 0, w: 0, h: 0, aim: 0 };
  private air = { v: 0, hz: 200, a: 0, b: 0 };
  private raf = 0;
  private last = 0;
  private body = '#18181B';
  private ink = '#ECE4CF';

  constructor(private canvas: HTMLCanvasElement, private still: boolean, private hear: () => Heard | null) {
    this.g = canvas.getContext('2d');
    const css = getComputedStyle(document.documentElement);
    this.body = css.getPropertyValue('--bg').trim() || this.body;
    this.ink = css.getPropertyValue('--ink').trim() || this.ink;
  }

  size(W: number): void {
    const dpr = Math.min(3, devicePixelRatio || 1);
    if (W === this.W && dpr === this.dpr) return;
    Object.assign(this, { W, dpr, n: Math.ceil(W / DX) + 1 });
    this.u = new Float32Array(this.n);
    this.v = new Float32Array(this.n);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round((OVER + UNDER) * dpr);
    this.canvas.style.width = `${W}px`;
    this.wake();
  }

  /** Dove devono stare i tratti, e in quanto tempo arrivarci. */
  aim(spans: Span[], at: number, ms: number): void {
    const first = !this.to.length;
    this.from = this.now.length === spans.length ? this.now.map((s) => ({ ...s })) : spans;
    this.to = spans;
    this.at = at;
    this.t0 = performance.now();
    this.ms = first || this.still ? 1 : ms;
    this.wake();
  }

  /** Quanto è pieno il tratto in cui si è: nei reel cresce con il filmato. */
  fill(v: number): void {
    if (Math.abs(v - this.full) < 0.002) return;
    this.full = v;
    this.wake();
  }

  /** Un colpo in un punto: `k` in pixel al secondo, verso l'alto se positivo. */
  kick(x: number, k: number, wide = 26): void {
    if (this.still) return;
    for (let i = 1; i < this.n - 1; i++) this.v[i] += k * Math.exp(-(((i * DX - x) / wide) ** 2));
    this.wake();
  }

  /**
   * Il cursore, in pixel dalla sinistra della barra e dalla corda in su. Se la attraversa se la porta dietro, come un dito
   * su una chitarra; oltre un certo punto la lascia. Restituisce quanto forte l'ha pizzicata, o zero.
   */
  touch(x: number, y: number, t: number): number {
    const was = this.seen;
    this.seen = { x, y, t };
    if (this.still || !was || this.lift.aim) return 0;
    const inside = x > 0 && x < this.W;
    const fast = Math.abs(y - was.y) / Math.max(8, t - was.t);
    if (!this.pin) {
      // conta solo se la attraversa: chi scorre sopra i nomi non la tocca
      if (!inside || Math.sign(y) === Math.sign(was.y) || Math.abs(x - was.x) > 260) return 0;
      this.pin = { x, y: 0 };
    }
    if (inside && y < REACH.up && y > -REACH.down) {
      this.pin = { x, y };
      this.wake();
      return 0;
    }
    this.pin = null;
    this.kick(x, -Math.sign(y) * Math.min(330, 150 + fast * 160), 22);
    return clamp(0.35 + fast * 0.5);
  }

  /** Il cursore se n'è andato dalla finestra. */
  away(): void { this.pin = null; this.seen = null; }

  /** La mano la solleva in `x`, con un piano largo `w` in cui sta scritto dove si è. Null quando la lascia. */
  raise(x: number | null, w = 0, h = 0): void {
    if (x === null) this.lift.aim = 0;
    else Object.assign(this.lift, { x, w, aim: h });
    this.pin = null;
    this.wake();
  }

  wake(): void {
    if (this.raf || !this.g) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  dispose(): void { cancelAnimationFrame(this.raf); this.raf = 0; this.g = null; }

  /** La forma a cui la corda tende: dritta, con la cresta che accompagna un viaggio e il piano sollevato dalla mano. */
  private rest(x: number): number {
    const { head, lift } = this;
    let y = 0;
    const s = Math.abs(head.v);
    if (s > 20) y += Math.min(13, s * 0.016) * Math.exp(-(((x - head.x) / 46) ** 2));
    if (lift.h > 0.2) y = Math.max(y, lift.h * (1 - ss(lift.w / 2, lift.w / 2 + 54, Math.abs(x - lift.x))));
    return y;
  }

  private tick = (now: number): void => {
    this.raf = 0;
    const dt = Math.min(1 / 20, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const k = ease((now - this.t0) / this.ms);
    this.now = this.to.map((s, i) => ({ x: lerp(this.from[i].x, s.x, k), w: lerp(this.from[i].w, s.w, k), on: lerp(this.from[i].on, s.on, k), ghost: s.ghost }));
    const here = this.now[this.at];
    const x = here ? here.x + here.w / 2 : 0;
    const { head, lift } = this;
    head.v = head.x < 0 || !dt ? 0 : lerp(head.v, (x - head.x) / dt, 0.4);
    head.x = x;
    lift.h += (lift.aim - lift.h) * (this.still ? 1 : 1 - Math.exp(-dt * 16));
    if (this.still) for (let i = 0; i < this.n; i++) this.u[i] = this.rest(i * DX);
    else this.swing(dt);
    const loud = this.listen(dt);
    this.draw();
    let busy = loud || k < 1 || !!this.pin || lift.aim > 0 || lift.h > 0.2 || Math.abs(head.v) > 20;
    for (let i = 0; !busy && i < this.n; i++) busy = Math.abs(this.u[i]) > 0.06 || Math.abs(this.v[i]) > 1.2;
    if (busy) this.wake();
    else { this.u.fill(0); this.v.fill(0); this.draw(); }
  };

  private swing(dt: number): void {
    const { u, v, n, pin } = this;
    const c = (SPEED / DX) ** 2, soft = SOFT / DX ** 2;
    const rest = Array.from({ length: n }, (_, i) => this.rest(i * DX));
    for (let left = dt; left > 1e-5; left -= STEP) {
      const h = Math.min(STEP, left);
      const damp = Math.exp(-2 * LOSS * h);
      let slow = v[0];
      for (let i = 1; i < n - 1; i++) {
        const sp = v[i];
        // i vicini tirano verso di loro, la tensione riporta tutto alla forma di riposo
        const bend = u[i - 1] - 2 * u[i] + u[i + 1] - (rest[i - 1] - 2 * rest[i] + rest[i + 1]);
        v[i] = (sp + (c * bend + soft * (slow - 2 * sp + v[i + 1]) - PULL * PULL * (u[i] - rest[i])) * h) * damp;
        slow = sp;
      }
      for (let i = 1; i < n - 1; i++) u[i] = clamp(u[i] + v[i] * h, -UNDER + 3, OVER - 4);
      if (pin) {
        for (let i = 1; i < n - 1; i++) {
          const near = Math.exp(-(((i * DX - pin.x) / 16) ** 2));
          if (near < 0.02) continue;
          u[i] = lerp(u[i], pin.y, near * 0.7);
          v[i] *= 1 - near;
        }
      }
    }
  }

  /** Il suono: forte la alza, acuto la increspa più fitta. */
  private listen(dt: number): boolean {
    const a = this.air;
    const h = this.still ? null : this.hear();
    a.v += ((h?.v ?? 0) - a.v) * (1 - Math.exp(-dt * ((h?.v ?? 0) > a.v ? 26 : 5)));
    a.hz += ((h?.hz ?? 200) - a.hz) * (1 - Math.exp(-dt * 7));
    a.a += dt * (1.5 + a.v * 9);
    a.b += dt * (1.1 + a.v * 6);
    return !!h || a.v > 0.004;
  }

  /** L'altezza della corda in un punto, con il suono sopra. */
  private y(x: number): number {
    const { u, air, W } = this;
    const p = clamp(x / DX, 0, this.n - 1.001);
    const i = Math.floor(p);
    let y = lerp(u[i], u[i + 1] ?? u[i], p - i);
    if (air.v > 0.004) {
      const long = lerp(460, 130, clamp((air.hz - 150) / 1300));
      const ends = Math.min(1, x / 90, (W - x) / 90);
      y += air.v * 9 * ends * (0.62 * Math.sin((x / long) * 6.283 - air.a) + 0.38 * Math.sin((x / long) * 10.4 + air.b));
    }
    return y;
  }

  private draw(): void {
    const { g, W, dpr } = this;
    if (!g || !W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, OVER + UNDER);
    const path = (a: number, b: number, off: number) => {
      g.moveTo(a, OVER + off - this.y(a));
      for (let x = Math.ceil((a + 0.01) / DX) * DX; x < b; x += DX) g.lineTo(x, OVER + off - this.y(x));
      g.lineTo(b, OVER + off - this.y(b));
    };
    g.beginPath();
    path(0, W, 0);
    g.lineTo(W, OVER + UNDER);
    g.lineTo(0, OVER + UNDER);
    g.closePath();
    g.fillStyle = this.body;
    g.fill();
    g.strokeStyle = this.ink;
    const line = (a: number, b: number, alpha: number, thick: number) => {
      if (b - a < 0.4 || alpha < 0.01) return;
      g.globalAlpha = alpha;
      g.lineWidth = thick;
      g.beginPath();
      path(a, b, INSET + thick / 2);
      g.stroke();
    };
    line(0, W, 0.16, 1);
    this.now.forEach((s, i) => {
      if (!s.ghost) line(s.x, s.x + s.w, 0.3, 2);
      line(s.x, s.x + s.w * (i === this.at ? this.full : 1), s.on, 2);
    });
    g.globalAlpha = 1;
  }
}
