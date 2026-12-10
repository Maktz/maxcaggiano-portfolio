import { clamp01 } from '@/lib/scrollMath';

// LA RICETTA UNICA D'INGRESSO — UN SOLO POSTO PER TUTTE LE SEZIONI.
//
// È la grammatica con cui ogni blocco entra in scena: la mazzetta che parte
// dal centro, si apre, si raddrizza e si posa. Sta qui, in `lib`, ed è l'unica
// fonte di verità di QUEL che si vede — scala di partenza, rotazione, curva di
// moto, dissolvenza a movimento ridotto. Cambiare un numero qui cambia
// insieme la Works (che la guida col suo frame loop) e le sezioni di testo
// (che la guidano con le MotionValue di `Reveal`): è il senso di «unica».
//
// Il QUANDO — la finestra di scroll in cui il moto avviene — resta di ciascun
// driver: la Works ha una fase di nascita in px, le sezioni di testo una
// finestra agganciata allo stop magnetico. Non è l'animazione, è il suo
// orologio, e i due orologi sono legittimamente diversi. La ricetta no.

/**
 * Scala da cui il blocco parte: la mazzetta è chiusa, un quarto del suo posto.
 * Arriva a 1 con `entranceScale`.
 */
export const ENTRANCE_START_SCALE = 0.25;

/** Rotazione da cui il blocco parte, in gradi (il segno lo dà `entranceRotation`). */
export const ENTRANCE_ROTATION_DEG = 4;

/**
 * Frazione della finestra di nascita che ogni elemento lascia ai precedenti,
 * come ritardo fra due consecutivi. Usato dalla Works per sfalsare l'apertura
 * delle card; non può superare 1/(n−1) o l'ultima non si aprirebbe mai.
 */
export const ENTRANCE_STAGGER_RATIO = 0.12;

/**
 * Quanta parte della corsa la dissolvenza a movimento ridotto copre: sotto
 * `prefers-reduced-motion` il moto geometrico sparisce e resta solo
 * l'opacità, che si accende lungo questa frazione invece di scattare.
 */
export const ENTRANCE_REDUCED_FADE = 0.35;

/**
 * Massimo della SFOCATURA d'ingresso, in px.
 *
 * È il canale che si aggiunge all'opacità: quando il blocco è lontano — impilato
 * al centro, all'inizio della corsia — è sfocato, e la sfocatura scende a zero
 * esattamente nel momento in cui il blocco tocca il suo posto. Non è un effetto
 * a sé: segue la STESSA curva degli altri canali, perché una lente che mette a
 * fuoco mentre l'oggetto arriva è lo stesso moto di un oggetto che arriva.
 *
 * A 0 il canale si spegne del tutto (`filter` vuota), così a riposo non resta
 * nessun layer di composizione appeso ai blocchi già entrati.
 */
export const ENTRANCE_MAX_BLUR = 14;

/**
 * La curva del moto: parte subito e si posa in fondo (ease-out cubico), così il
 * blocco si stacca dal centro e si ferma al suo posto invece di frenare. È la
 * stessa firma dell'antica `cardFanEase` della Works, promossa a ricetta.
 */
export const ENTRANCE_EASE = (t: number): number => 1 - Math.pow(1 - t, 3);

/**
 * Curva per gli ingressi LEGATI ALLO SCROLL che percorrono molta strada (il
 * ventaglio delle card Lavori). La cubica d'uscita qui sopra ha la massima
 * velocita' al primo pixel (3x la media): sul testo che sale di poco non si
 * nota, su una card che attraversa mezzo schermo si' — era lo «scatto»
 * all'arrivo sui Lavori. Smoothstep parte e arriva da ferma, con un picco di
 * 1.5x a meta': l'inerzia la mette gia' Lenis, la curva non deve aggiungerne.
 */
export const ENTRANCE_SCRUB_EASE = (t: number): number => t * t * (3 - 2 * t);

/** Scala del blocco a progressed `eased` (0 → 1). */
export const entranceScale = (eased: number): number =>
  ENTRANCE_START_SCALE + (1 - ENTRANCE_START_SCALE) * eased;

/**
 * Rotazione di partenza del blocco `index`, in gradi.
 *
 * Fissa per indice, non casuale a ogni frame: un `Math.random` farebbe tremare
 * la composizione e romperebbe il ritorno speculare. Il seed deriva
 * dall'indice, quindi lo stesso blocco ha sempre la stessa inclinazione, e il
 * segno è alternato — si legge come un mazzo che si apre, non come un treno.
 */
export const entranceRotation = (index: number): number => {
  const seed = Math.sin(index * 12.9898) * 43758.5453;
  const unit = seed - Math.floor(seed);
  return (index % 2 === 0 ? 1 : -1) * ENTRANCE_ROTATION_DEG * (0.55 + unit * 0.45);
};

/** Dissolvenza a movimento ridotto, dal progresso grezzo 0 → 1. */
export const entranceReducedFade = (progress: number): number =>
  clamp01(progress / ENTRANCE_REDUCED_FADE);

/**
 * La sfocatura a `eased` (0 → 1), in px: piena (`ENTRANCE_MAX_BLUR`) quando il
 * blocco è ancora al centro, ZERO esattamente al posto finale.
 *
 * Riceve il progresso GIÀ curvato da `ENTRANCE_EASE`, come `entranceScale`: la
 * fuoco segue lo stesso ritmo della scala e della traslazione, quindi nel primo
 * tratto (dove il moto è veloce) si stacca in fretta e nell'ultimo — la
 * coda lenta dell'ease-out — affina piano fino allo zero. È ciò che legge come
 * «l'oggetto arriva e si mette a fuoco» invece di «l'oggetto arriva e poi si
 * schiarisce».
 */
export const entranceBlur = (eased: number): number =>
  ENTRANCE_MAX_BLUR * (1 - clamp01(eased));
