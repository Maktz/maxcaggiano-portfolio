import { useEffect, useRef, useSyncExternalStore } from 'react';
import { reducedMotion } from '@/lib/motionPreference';
import { sound } from '@/lib/sound/sound';

const W = 34, H = 22;

/**
 * Un altoparlante, che si riconosce ovunque: da spento ha la croce, da acceso ne esce l'onda di quello che si sente.
 * Accanto, da acceso, la parola diventa la tonalità del posto in cui si è: ogni progetto ha la sua, come ha i suoi colori.
 */
export default function SoundSwitch({ word }: { word?: boolean }) {
  const on = useSyncExternalStore(sound.subscribe, sound.isOn, () => false);
  const key = useSyncExternalStore(sound.subscribe, sound.key, () => '');
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(on);
  live.current = on;

  useEffect(() => {
    const c = canvas.current, g = c?.getContext('2d');
    if (!c || !g) return undefined;
    const d = Math.min(3, devicePixelRatio || 1), css = getComputedStyle(c);
    c.width = W * d;
    c.height = H * d;
    let raf = 0, a = 0, drawn = '';
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      a += ((live.current ? 0.42 + Math.min(1, (sound.hear()?.v ?? 0) * 1.3) * 0.58 : 0) - a) * 0.14;
      // spento è un disegno fermo: si rifà solo se cambia il colore, sulle copertine chiare
      const ink = css.color, still = a < 0.004;
      if (still && drawn === ink) return;
      drawn = still ? ink : '';
      const t = reducedMotion ? 0 : now / 1000;
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, W, H);
      g.lineWidth = 2;
      g.lineCap = g.lineJoin = 'round';
      g.strokeStyle = g.fillStyle = ink;
      g.beginPath();
      for (const [x, y] of [[1.5, 8], [5, 8], [10, 3.5], [10, 18.5], [5, 14], [1.5, 14]]) g.lineTo(x, y);
      g.closePath();
      g.fill();
      g.stroke();
      const x0 = 15, r = 4 * Math.max(0, 1 - a * 5), cx = x0 + 5, span = W - 1 - x0;
      g.beginPath();
      if (r > 0) { g.moveTo(cx - r, 11 - r); g.lineTo(cx + r, 11 + r); g.moveTo(cx + r, 11 - r); g.lineTo(cx - r, 11 + r); }
      if (a > 0.02) {
        g.moveTo(x0, H / 2);
        for (let x = 0.75; x <= span; x += 0.75) g.lineTo(x0 + x, H / 2 + Math.sin((x / span) * Math.PI) * a * 9 * (0.75 * Math.sin(x * 0.72 - t * 6) + 0.25 * Math.sin(x * 1.2 + t * 8)));
      }
      g.stroke();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <button type="button" className="snd" aria-pressed={on} aria-label={key ? `Suono, ${key.replace('#', ' diesis')}` : 'Suono'} onClick={sound.toggle}>
      {word && <span className={on ? 'snd-w on' : 'snd-w'} aria-hidden="true"><span key={key}>{key || 'Suono'}</span></span>}
      <canvas ref={canvas} aria-hidden="true" />
    </button>
  );
}
