import { useEffect, useRef } from 'react';
import { fibonacciDirs, rotate, stepSpring, type Spring } from '@/lib/mediaSphere';
import { reducedMotion } from '@/lib/motionPreference';

const DOTS = fibonacciDirs(84);
/** Un puntino su quattro prende il colore della nebulosa: caldo da una parte, freddo dall'altra. */
const tint = (i: number) => (i % 4 ? null : i % 2 ? '#F0643C' : '#8080FF');

/**
 * «Prenota una call»: la stessa nebulosa del sito, in quaranta pixel. A riposo gira nel suo riquadro di buio;
 * sotto il cursore il buio si apre e la polvere attraversa tutto il pulsante, mentre la scritta dice quanto dura.
 */
export default function CallButton({ onClick }: { onClick: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = btn.current, c = cv.current, g = c?.getContext('2d');
    if (!el || !c || !g) return undefined;
    let raf = 0, last = performance.now(), W = 0, H = 0, turn = 0, n = 0, ink = '', over = false;
    const open: Spring = { x: 0, v: 0 };
    const draw = () => {
      if (n++ % 12 === 0) ink = getComputedStyle(c).color;
      g.clearRect(0, 0, W, H);
      const k = open.x;
      const x0 = W - H / 2, y0 = H / 2, r = H * 0.36;
      DOTS.forEach((d, i) => {
        const v = rotate(d, turn, 0.35);
        const t = (v[2] + 1) / 2;
        // aperta, ogni puntino vola verso un suo posto lungo il pulsante
        const far = ((i * 37) % 84) / 84;
        const x = x0 + v[0] * r + (far * W - x0) * k;
        const y = y0 - v[1] * r * (1 + 0.45 * k);
        g.globalAlpha = (0.16 + 0.84 * t) * (1 - 0.62 * k * Number(far * W < W - H));
        g.fillStyle = tint(i) ?? ink;
        const s = 0.75 + 0.95 * t;
        g.fillRect(x - s / 2, y - s / 2, s, s);
      });
    };
    const size = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      const q = Math.min(3, devicePixelRatio || 1);
      c.width = W * q;
      c.height = H * q;
      g.setTransform(q, 0, 0, q, 0, 0);
      draw();
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      stepSpring(open, over ? 1 : 0, 7, dt);
      turn += dt * (0.5 + 1.4 * open.x);
      draw();
    };
    const on = () => { over = true; }, off = () => { over = false; };
    const ro = new ResizeObserver(size);
    ro.observe(el);
    size();
    if (!reducedMotion) raf = requestAnimationFrame(tick);
    // solo il mouse e la tastiera: al dito basta toccare
    const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') on(); };
    const focus = () => { if (el.matches(':focus-visible')) on(); };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', off);
    el.addEventListener('focus', focus);
    el.addEventListener('blur', off);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', off);
      el.removeEventListener('focus', focus);
      el.removeEventListener('blur', off);
    };
  }, []);

  return (
    <button type="button" className="hud-call" ref={btn} onClick={onClick}>
      <canvas ref={cv} aria-hidden="true" />
      <span className="hc-label"><span>Prenota una call</span><span aria-hidden="true">Bastano 30 minuti</span></span>
    </button>
  );
}
