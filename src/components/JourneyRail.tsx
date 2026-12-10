import { useEffect, useState } from 'react';
import { motion, type MotionValue } from 'framer-motion';
import { useSmoothScroll } from '@/providers/smoothScrollContext';
import { readSceneTop } from '@/lib/scrollMath';
import { reducedMotion } from '@/lib/motionPreference';
import {
  JOURNEY_STOPS,
  isJumping,
  markVisited,
  setJumping,
  onVisitedChange,
  readVisited,
  stopIndexForStage,
  type JourneyStop,
} from '@/lib/journey';

interface JourneyRailProps {
  /** La scena attiva, lo stesso indice che riceve l'Header. */
  activeStage: number;
  /** 0 → 1 a fine ingresso: la barra compare insieme alle coordinate. */
  opacity: MotionValue<number> | MotionValue<unknown>;
}

// LA BARRA DEL VIAGGIO.
//
// Prende il posto che nel riferimento estetico avevano le cornici a squadra:
// invece di decorare il bordo dello schermo, lo usa per dire dove si e'. Una
// linea verticale, cinque tappe, la tappa attuale accesa e quelle gia' viste
// piene. Ogni tappa e' un pulsante: la barra e' anche una navigazione, e
// «salta il viaggio» e' la sua scorciatoia per chi ha fretta (un recruiter
// che vuole i lavori, non la nebulosa).
//
// Solo da `md` in su: sotto, lo spazio laterale non c'e' e la barra
// coprirebbe il testo. Su mobile il viaggio resta raccontato dalla
// telemetria.
export default function JourneyRail({ activeStage, opacity }: JourneyRailProps) {
  const { lenis } = useSmoothScroll();
  const [visited, setVisited] = useState(readVisited);
  const current = stopIndexForStage(activeStage);

  useEffect(() => onVisitedChange((next) => setVisited(new Set(next))), []);

  // La tappa si segna quando la si RAGGIUNGE, non quando la si clicca: il
  // clic sposta la pagina, e la pagina arrivata segna la tappa. Cosi' saltare
  // il viaggio non regala le tappe intermedie. Il preloader (stage 0) non
  // conta: la prima tappa si guadagna a ingresso finito.
  useEffect(() => {
    if (activeStage < 1 || isJumping()) return;
    markVisited(JOURNEY_STOPS[current].id);
  }, [activeStage, current]);

  // Il punto d'arrivo di ogni tappa. Per i Lavori non e' il bordo della
  // sezione ma il marker `works-born` (la prima card atterrata): il bordo e'
  // l'inizio della nascita, con lo schermo ancora vuoto.
  const targetFor = (scene: JourneyStop['scene']): number => {
    const top = readSceneTop(scene);
    if (scene !== 'works') return top;
    const born = document.querySelector<HTMLElement>('[data-snap="works-born"]');
    return top + (born?.offsetTop ?? 0);
  };

  const goTo = (stop: JourneyStop) => {
    const top = targetFor(stop.scene);
    if (!top && stop.scene !== 'hero') return;
    setJumping(true);
    const land = () => {
      setJumping(false);
      markVisited(stop.id);
    };
    lenis.scrollTo(top, { immediate: reducedMotion, onComplete: land });
    // Con `immediate` Lenis puo' non chiamare onComplete: si chiude a mano.
    if (reducedMotion) land();
    // Se l'utente interrompe il salto con la rotella, onComplete non arriva:
    // la sospensione non deve restare accesa per sempre.
    else window.setTimeout(() => setJumping(false), 4000);
  };

  // La linea si riempie fino alla tappa attuale: 0 sulla prima, 1 sull'ultima.
  const fill = current / (JOURNEY_STOPS.length - 1);
  const showSkip = activeStage >= 1 && activeStage <= 2;

  return (
    <motion.nav
      style={{ opacity }}
      aria-label="Il viaggio"
      className="journey-rail fixed right-5 top-[28vh] z-50 hidden h-[44vh] w-[18px] md:block"
    >
      <div aria-hidden="true" className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-muted/40" />
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-0 w-px -translate-x-1/2 bg-accent transition-[height] duration-[var(--dur-scene)] ease-[var(--ease-in-out)]"
        style={{ height: `${fill * 100}%` }}
      />
      <ol className="absolute inset-0 m-0 list-none p-0">
        {JOURNEY_STOPS.map((stop, index) => {
          const isCurrent = index === current;
          const isVisited = visited.has(stop.id);
          const state = isCurrent ? 'is-current' : isVisited ? 'is-visited' : '';
          return (
            <li
              key={stop.id}
              className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ top: `${(index / (JOURNEY_STOPS.length - 1)) * 100}%` }}
            >
              <button
                type="button"
                onClick={() => goTo(stop)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`${stop.label}${isVisited ? ', tappa visitata' : ''}`}
                data-reticle-label="VAI"
                className={`journey-stop ${state}`}
              >
                <span aria-hidden="true" className="journey-dot" />
                <span aria-hidden="true" className="journey-label text-micro">
                  {stop.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {showSkip && (
        <button
          type="button"
          onClick={() => goTo(JOURNEY_STOPS[3])}
          className="journey-skip text-micro"
        >
          salta il viaggio →
        </button>
      )}
    </motion.nav>
  );
}
