import { useCallback, useEffect, useRef } from 'react';
import { canLoop, dropLoop, runLoop } from '@/lib/loops';
import { altOf, posterOf } from '@/lib/mediaSphere';
import Still from './Still';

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
  const near = useRef(false);
  const poster = posterOf(url);
  const auto = !onLoop;
  // sempre la stessa funzione: con una nuova a ogni disegno il filmato risulterebbe tolto e rimesso, e quello che sta arrivando si fermerebbe
  const tell = useRef(onLoop);
  tell.current = onLoop;
  const hold = useCallback((v: HTMLVideoElement | null) => {
    if (!v && ref.current) dropLoop(ref.current);
    ref.current = v;
    tell.current?.(v);
  }, []);
  // il filmato aspetta la sua copertina, che arrivi o no: se nel frattempo è già in vista parte adesso
  const covered = () => { if (near.current && ref.current) runLoop(ref.current, true); };

  useEffect(() => {
    const v = ref.current;
    if (!v || !auto) return undefined;
    const io = new IntersectionObserver(([e]) => runLoop(v, (near.current = e.isIntersecting)), { threshold: 0.35 });
    io.observe(v);
    return () => io.disconnect();
  }, [auto, url]);

  if (!poster) return null;
  return (
    <>
      <Still
        src={poster.src}
        alt={altOf(url, '')}
        loading="lazy"
        decoding="async"
        draggable={false}
        style={auto ? { aspectRatio: String(poster.ratio) } : undefined}
        onLoad={covered}
        onError={covered}
      />
      {canLoop && (
        <video
          key={poster.loop}
          ref={hold}
          className="loop"
          data-src={poster.loop}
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
