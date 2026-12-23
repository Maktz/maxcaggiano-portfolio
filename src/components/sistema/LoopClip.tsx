import { useEffect, useRef } from 'react';
import { canLoop, runLoop } from '@/lib/loops';
import { altOf, posterOf } from '@/lib/mediaSphere';

interface Props {
  url: string;
  /** chi lo riceve decide quando farlo girare (la sfera, che sa cosa è davanti); altrimenti gira quando è in vista */
  onLoop?: (v: HTMLVideoElement | null) => void;
}

/**
 * Un video in piccolo: la copertina subito, sopra la sua anteprima muta che parte da sola.
 * Finché l'anteprima non gira davvero si vede la copertina, quindi non c'è mai un riquadro nero.
 */
export default function LoopClip({ url, onLoop }: Props) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const poster = posterOf(url);
  const auto = !onLoop;

  useEffect(() => {
    const v = ref.current;
    if (!v || !auto) return undefined;
    const io = new IntersectionObserver(([e]) => runLoop(v, e.isIntersecting), { threshold: 0.35 });
    io.observe(v);
    return () => io.disconnect();
  }, [auto, url]);

  if (!poster) return null;
  return (
    <>
      <img src={poster.src} alt={altOf(url, '')} loading="lazy" decoding="async" draggable={false} style={auto ? { aspectRatio: String(poster.ratio) } : undefined} />
      {canLoop && (
        <video
          ref={(v) => { ref.current = v; onLoop?.(v); }}
          className="loop"
          src={poster.loop}
          muted
          loop
          playsInline
          preload="none"
          tabIndex={-1}
          aria-hidden="true"
          onPlaying={(e) => e.currentTarget.classList.add('on')}
        />
      )}
    </>
  );
}
