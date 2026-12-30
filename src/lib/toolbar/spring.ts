import { reducedMotion } from '@/lib/motionPreference';

/** Una molla: `k` quanto tira, `c` quanto frena. Con il moto ridotto arriva subito. */
export class Spring {
  to: number;
  v = 0;
  constructor(public x = 0, public k = 210, public c = 26) { this.to = x; }
  step(dt: number): number {
    if (reducedMotion) { this.set(this.to); return this.x; }
    // a passi piccoli: dopo un fotogramma lungo una molla tesa esploderebbe
    const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (this.k * (this.to - this.x) - this.c * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
  set(x: number): void { this.x = x; this.to = x; this.v = 0; }
}
