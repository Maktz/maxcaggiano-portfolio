import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { reducedMotion } from '@/lib/motionPreference';

// Video della galleria: riempie tutta la cella, parte da solo, muto, in loop.
// - Icona audio discreta in basso a destra: un quadrato navy da 28px visibile,
//   dentro un'area toccabile invisibile da 44px (accessibilità mobile).
// - Un solo audio alla volta: attivare un video muta gli altri.
// - Pausa fuori schermo, ripresa al rientro.
// - Zoom sul fotogramma al passaggio del mouse, come le foto.
// - Con "riduci movimento" non parte da solo: compare anche un'icona di play.

interface Props {
  src: string;
  onLoadedMetadata?: (width: number, height: number) => void;
}

const AUDIO_EVENT = 'portfolio:audio-on';

const SpeakerIcon = ({ on }: { on: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M11 5L6 9H2v6h4l5 4V5z" />
    {on ? (
      <>
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M19 5a10 10 0 0 1 0 14" />
      </>
    ) : (
      <path d="M22 9l-6 6M16 9l6 6" />
    )}
  </svg>
);

const PlayIcon = ({ playing }: { playing: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {playing ? (
      <>
        <rect x="6" y="5" width="4" height="14" />
        <rect x="14" y="5" width="4" height="14" />
      </>
    ) : (
      <path d="M7 5v14l12-7z" />
    )}
  </svg>
);

/**
 * Pulsante a icona: area toccabile di 44px (accessibilità mobile), disegno
 * visibile di 28px centrato al suo interno (design). Lo stile del quadrato è
 * inline e non usa la classe .btn, che imporrebbe altezza e padding propri.
 */
function IconButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      className="flex h-11 w-11 items-center justify-center bg-transparent p-0 border-0"
    >
      <span
        aria-hidden="true"
        className="flex h-7 w-7 items-center justify-center"
        style={{
          background: 'rgb(var(--color-surface))',
          border: '1px solid rgb(var(--color-text-primary))',
          color: 'rgb(var(--color-text-primary))',
        }}
      >
        {children}
      </span>
    </button>
  );
}

export default function VideoPlayer({ src, onLoadedMetadata }: Props) {
  const id = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  // Desktop con mouse: i controlli compaiono al passaggio sul video.
  // Touch (telefono, tablet): sempre visibili, perché non esiste l'hover.
  const [canHover] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches,
  );

  // Quando un altro video attiva l'audio, questo si muta.
  useEffect(() => {
    const onOther = (event: Event) => {
      if ((event as CustomEvent<string>).detail === id) return;
      const v = videoRef.current;
      if (v) v.muted = true;
      setAudioOn(false);
    };
    window.addEventListener(AUDIO_EVENT, onOther);
    return () => window.removeEventListener(AUDIO_EVENT, onOther);
  }, [id]);

  // Pausa fuori schermo, ripresa al rientro (solo se il movimento è consentito).
  useEffect(() => {
    const wrap = wrapRef.current;
    const v = videoRef.current;
    if (!wrap || !v || reducedMotion) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.25 },
    );
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  };

  const toggleAudio = () => {
    const v = videoRef.current;
    if (!v) return;
    const turnOn = v.muted;
    v.muted = !turnOn;
    setAudioOn(turnOn);
    if (turnOn) window.dispatchEvent(new CustomEvent(AUDIO_EVENT, { detail: id }));
  };

  return (
    <div ref={wrapRef} className="group relative h-full w-full overflow-hidden">
      <video
        ref={videoRef}
        src={src}
        muted
        loop
        playsInline
        autoPlay={!reducedMotion}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(e) =>
          onLoadedMetadata?.(e.currentTarget.videoWidth, e.currentTarget.videoHeight)
        }
        className="block h-full w-full object-cover transition duration-[800ms] ease-out origin-center group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />

      {/* Angolo in basso a destra: il disegno da 28px sta a 8px dal bordo, l'area toccabile da 44px. */}
      <div
        className={`absolute bottom-0 right-0 z-10 flex items-center transition-opacity duration-200 focus-within:opacity-100 motion-reduce:transition-none ${
          canHover && !audioOn ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
        }`}
      >
        {reducedMotion && (
          <IconButton label={playing ? 'Pausa' : 'Riproduci'} onClick={togglePlay}>
            <PlayIcon playing={playing} />
          </IconButton>
        )}
        <IconButton label={audioOn ? 'Disattiva audio' : 'Attiva audio'} onClick={toggleAudio} pressed={audioOn}>
          <SpeakerIcon on={audioOn} />
        </IconButton>
      </div>
    </div>
  );
}
