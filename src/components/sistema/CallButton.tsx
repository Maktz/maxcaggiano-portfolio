import { useEffect, useRef } from 'react';
import { grainAt, inkDots, pairGrains, type Dot, type Grain } from '@/lib/callDust';
import { reducedMotion } from '@/lib/motionPreference';

/** Quanto la polvere può uscire dalla scritta, in pixel */
const PAD = 40;
const TIME = 0.95;

/** I punti di una frase, letti dal testo vero: stesso carattere, stesse posizioni, compreso l'esponente */
const read = (words: Element[], box: DOMRect, w: number, h: number): Dot[] => {
  const c = document.createElement('canvas');
  c.width = w * 2;
  c.height = h * 2;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return [];
  g.scale(2, 2);
  words.forEach((word) => {
    const s = getComputedStyle(word), r = word.getBoundingClientRect();
    g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    if ('letterSpacing' in g) g.letterSpacing = s.letterSpacing;
    const m = g.measureText('x'), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
    g.fillText(word.textContent ?? '', r.left - box.left + PAD, r.top - box.top + PAD + (r.height - up - down) / 2 + up);
  });
  return inkDots(g.getImageData(0, 0, c.width, c.height).data, c.width, 2);
};

/**
 * «Prenota una call», con la durata in esponente. Da ferma è solo carattere, senza niente che si muova;
 * sotto il cursore si sbriciola nella polvere della nebulosa e si riscrive per esteso: il 30′ diventa «30 minuti».
 */
export default function CallButton({ onClick }: { onClick: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = btn.current, c = cv.current, g = c?.getContext('2d');
    if (!el || !c || !g) return undefined;
    let raf = 0, last = 0, W = 0, H = 0, k = 0, drift = 0, over = false;
    let grains: Grain[] = [];

    // si misura quando serve: a quel punto il carattere è caricato e la scritta ha la misura giusta
    const build = () => {
      const box = el.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1);
      W = Math.ceil(box.width) + PAD * 2;
      H = Math.ceil(box.height) + PAD * 2;
      c.width = W * q;
      c.height = H * q;
      c.style.width = `${W}px`;
      c.style.height = `${H}px`;
      g.setTransform(q, 0, 0, q, 0, 0);
      const words = (sel: string) => read([...el.querySelectorAll(sel)], box, W, H);
      grains = pairGrains(words('.hc-a>*'), words('.hc-b'));
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      k = Math.min(1, Math.max(0, k + (over ? dt : -dt) / TIME));
      const set = over && k === 1;
      drift = Math.min(1, Math.max(0, drift + (set ? dt : -dt * 3) / 0.9));
      const rest = !over && k === 0;
      el.dataset.dust = rest ? '' : set ? 'on' : 'mix';
      g.clearRect(0, 0, W, H);
      if (rest) { raf = 0; return; }
      raf = requestAnimationFrame(tick);
      const css = getComputedStyle(el), tones = [css.color, css.getPropertyValue('--warm'), css.getPropertyValue('--cool')];
      tones.forEach((tone, i) => {
        g.fillStyle = tone;
        grains.forEach((d) => {
          // a frase scritta restano in aria solo i granelli che se ne staccano: le lettere sono testo vero
          if (d.tone !== i || (set && d.loose < 0.14)) return;
          const [x, y] = grainAt(d, k, drift, now / 1000);
          g.fillRect(x, y, 1.05, 1.05);
        });
      });
    };
    const go = (next: boolean) => {
      if (over === next) return;
      over = next;
      if (reducedMotion) { el.dataset.dust = next ? 'on' : ''; return; }
      if (raf) return;
      build();
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    // solo il mouse e la tastiera: al dito basta toccare
    const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') go(true); };
    const focus = () => { if (el.matches(':focus-visible')) go(true); };
    const leave = () => go(false);
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('focus', focus);
    el.addEventListener('blur', leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('focus', focus);
      el.removeEventListener('blur', leave);
    };
  }, []);

  return (
    <button type="button" className="hud-call" ref={btn} onClick={onClick} aria-label="Prenota una call di 30 minuti">
      <span className="hc-a" aria-hidden="true"><span>Prenota una call</span><sup>30′</sup></span>
      <span className="hc-b" aria-hidden="true">Bastano 30 minuti</span>
      <canvas ref={cv} aria-hidden="true" />
    </button>
  );
}
