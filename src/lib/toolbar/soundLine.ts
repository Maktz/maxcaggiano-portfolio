// La riga di «Suono»: spento, barra la parola; acceso, le scende sotto e vibra con quello che si sente.

import { reducedMotion } from '@/lib/motionPreference';
import { lerp } from '@/lib/scene/math';
import { Spring } from './spring';

export class SoundLine {
  private g: CanvasRenderingContext2D;
  private low: Spring;
  private amp = new Spring(0, 90, 14);
  private raf = 0;
  private at = 0;
  private W = 0;
  private H = 0;
  private d = 1;

  constructor(private cv: HTMLCanvasElement, private on: boolean, private hear: () => number) {
    this.g = cv.getContext('2d')!;
    this.low = new Spring(on ? 1 : 0, 190, 19);
  }

  dispose(): void { cancelAnimationFrame(this.raf); }

  size(W: number, H: number): void {
    if (!W || (W === this.W && H === this.H)) return;
    this.W = W;
    this.H = H;
    this.d = Math.min(3, (devicePixelRatio || 1) * 1.2);
    this.cv.width = Math.round(W * this.d);
    this.cv.height = Math.round(H * this.d);
    this.run();
  }

  set(on: boolean): void { this.on = on; this.run(); }

  /** Gira finché suona, poi si ferma: da spento è una riga e basta. */
  private run(): void {
    cancelAnimationFrame(this.raf);
    this.at = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.at) / 1000));
      this.at = now;
      this.low.to = this.on ? 1 : 0;
      this.amp.to = this.on && !reducedMotion ? 0.4 + this.hear() * 0.6 : 0;
      this.low.step(dt);
      this.amp.step(dt);
      this.paint(now / 1000);
      const still = !this.on && Math.abs(this.low.x) < 0.002 && Math.abs(this.low.v) < 0.01 && Math.abs(this.amp.x) < 0.01;
      if (!still && !(reducedMotion && this.low.x === this.low.to)) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private paint(t: number): void {
    const { g, W, H, d } = this;
    if (!W) return;
    const y0 = H * lerp(0.53, 0.86, this.low.x), a = this.amp.x;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, W, H);
    g.beginPath();
    for (let x = 0; x <= W; x += 1.5) {
      const y = y0 + Math.sin((x / W) * Math.PI) * a * 5 * (0.62 * Math.sin(x * 0.17 - t * 7) + 0.38 * Math.sin(x * 0.31 + t * 9.3));
      if (x) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.strokeStyle = getComputedStyle(this.cv).color;
    g.stroke();
  }
}
