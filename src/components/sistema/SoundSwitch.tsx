import { useEffect, useRef, useSyncExternalStore } from 'react';
import { sound } from '@/lib/sound/sound';
import { SoundLine } from '@/lib/toolbar/soundLine';

/** L'angolo sinistro della barra. Spento, la parola è barrata; acceso, la riga le scende sotto e vibra con quello che si sente. */
export default function SoundSwitch() {
  const on = useSyncExternalStore(sound.subscribe, sound.isOn, () => false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const line = useRef<SoundLine | null>(null);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv?.parentElement) return undefined;
    const l = new SoundLine(cv, sound.isOn(), () => sound.hear()?.v ?? 0);
    line.current = l;
    const see = new ResizeObserver(() => l.size(cv.offsetWidth, cv.offsetHeight));
    see.observe(cv.parentElement);
    return () => { see.disconnect(); l.dispose(); line.current = null; };
  }, []);
  useEffect(() => line.current?.set(on), [on]);

  return (
    <button type="button" className="bar-snd" aria-pressed={on} aria-label="Suono" onClick={sound.toggle}>
      <span aria-hidden="true">Suono</span>
      <canvas ref={canvas} aria-hidden="true" />
    </button>
  );
}
