import type { MotionValue } from 'framer-motion';
import { motion, useTransform } from 'framer-motion';
import type { ReactNode } from 'react';
import { useCallback, useLayoutEffect, useRef } from 'react';
import { phase } from '@/lib/scrollMath';
import { reducedMotion } from '@/lib/motionPreference';
import { offsetLeftWithin, offsetTopWithin, revealStartSettled } from '@/lib/revealMath';
import type { SceneBand } from '@/lib/revealMath';
import {
  ENTRANCE_EASE,
  entranceBlur,
  entranceReducedFade,
  entranceRotation,
  entranceScale,
} from '@/lib/entranceMath';

// L'INGRESSO DELLE SEZIONI DI TESTO — LA STESSA RICETTA DELLE CARD LAVORI.
//
// Non è un'animazione a orologio: è SCRUBBATA, come quella delle card lavori.
// Il moto è una funzione diretta dei pixel di scroll, quindi è reversibile e non
// ha stato accumulato — riscorrendo indietro la sezione si riapre esattamente al
// contrario, e con `prefers-reduced-motion` non resta che spegnerla.
//
// LA RICETTA È UNA SOLA, IN `@/lib/entranceMath`. Il blocco entra DAL CENTRO
// della sezione — scala da un quarto, trasla dall'asse mediano, si raddrizza —
// esattamente come le card della Works si aprono a ventaglio. I numeri (scala,
// rotazione, curva) stanno là, non qui: cambiarli là li cambia in tutte le
// sezioni insieme, che è il senso di «unica». Qui resta solo L'OROLOGIO — la
// finestra di scroll in cui il moto avviene — che è legittimamente diverso da
// quello della Works: le sezioni di testo sono agganciate allo stop magnetico,
// la Works ha una fase di nascita in px.
//
// La rotazione è alternata secondo la posizione del blocco nella sezione, come
// il ventaglio della Works: due blocchi consecutivi che si raddrizzano nella
// stessa direzione sembrerebbero un treno, non una serie.
//
// LA PROMESSA DI FINE SCROLL: quando l'utente si ferma sullo stop magnetico
// della sezione, ogni blocco INQUADRATO è al 100% — opacità piena, nessuna
// traslazione, nessuna rotazione, scala 1. Non è una scelta estetica ma una
// condizione verificabile: una card «quasi entrata» a scroll fermo sembra un
// difetto, non un effetto.
//
// La finestra di ogni blocco è quindi CHIUSA DA SOPRA dallo stop della sezione
// (`band.to`), non dal blocco stesso: vedi `revealProgress`. Il ritmo fra un
// blocco e l'altro può stringere la corsia e ritardare l'inizio, ma non mai
// spingere la FINE oltre lo stop.

// La larghezza della corsia di ingresso (`REVEAL_SPAN_SHARE`) e il suo
// restringersi con l'indice (`REVEAL_SPAN_TIGHTENING`) non stanno più qui: sono
// in `@/lib/revealMath`, dentro `revealStartSettled`, che è la finestra unica
// condivisa col PIN verticale. Tenerle in due posti farebbe divergere apertura
// e pin al primo ritocco.

interface RevealProps {
  /** La sorgente unica di posizione: la MotionValue di Lenis. */
  scrollY: MotionValue<number>;
  /** Nome della sezione che contiene il blocco: `data-scene`. */
  scene?: string;
  /** Indice del blocco nella sezione: ritmo della sequenza e segno della rotazione. */
  index?: number;
  /**
   * Se il blocco resta FERMO al suo posto di stop durante l'ingresso (il PIN
   * verticale che lo fa aprire a ventaglio DAL CENTRO come le card Works,
   * invece di salire dal bordo). `true` per i blocchi normali. Va messo a
   * `false` su un blocco `position: sticky` (la scheda missione di About): lì
   * la posizione verticale la governa lo sticky, e sovrapporre il pin farebbe
   * saltare il blocco nel momento in cui si aggancia.
   */
  pin?: boolean;
  className?: string;
  children: ReactNode;
}

/** Dove si trova il blocco, in px di pagina, se la misura c'è già. */
interface BlockAnchor {
  /** Bordo superiore del blocco, in px di pagina. */
  top: number;
  /** La banda di scorrimento della sezione che lo contiene. */
  band: SceneBand;
  /**
   * Distanza orizzontale del centro del blocco dall'asse mediano della
   * sezione, in px di layout: quanta strada il blocco fa DAL CENTRO per
   * arrivare al suo posto (il gemello orizzontale del fan delle card).
   */
  dx: number;
}

export default function Reveal({
  scrollY,
  scene,
  index = 0,
  pin = true,
  className = '',
  children,
}: RevealProps) {
  const blockRef = useRef<HTMLDivElement>(null);
  // La misura sta in un ref e non nello stato: ricalcolarla a ogni scroll
  // farebbe un render per frame, e qui il moto deve restare al solo motore
  // delle MotionValue. Le trasformazioni leggono il ref al momento del frame,
  // quindi vedono sempre la misura più recente senza alcun render.
  // Il valore iniziale è una banda già satura: se la misura non arrivasse per
  // un motivo qualunque, il blocco si mostra già al posto invece di restare
  // invisibile per tutta la visita. Un elemento che non si vede è un difetto;
  // uno che non si muove è solo un effetto che non parte.
  const anchorRef = useRef<BlockAnchor>({ top: 0, band: { from: 0, to: 0 }, dx: 0 });

  const measure = useCallback(() => {
    const block = blockRef.current;
    // Quando scene non è passato, cerchiamo la sezione genitore tramite il ref
    let section: HTMLElement | null;
    if (scene) {
      section = document.querySelector<HTMLElement>(`section[data-scene="${scene}"]`);
    } else {
      const result = block?.closest('section');
      section = result instanceof HTMLElement ? result : null;
    }
    if (!block || !section) return;
    const viewport = window.innerHeight;
    // `getBoundingClientRect` segue i TRASFORMA: un blocco già entrato a metà
    // si misurerebbe spostato. Il layout vero si legge dagli offset, che i
    // transform non toccano mai.
    //
    // Se la catena degli `offsetParent` non risalisse fino alla sezione, il
    // ricorso è la misura a schermo: meno precisa, ma sempre nel segno giusto,
    // che è ciò che serve alla finestra.
    const relative = offsetTopWithin(block, section);
    const top =
      relative === null
        ? section.getBoundingClientRect().top + window.scrollY + block.offsetTop
        : section.offsetTop + relative;
    // LA DISTANZA DAL CENTRO, misurata in layout: il centro del blocco rispetto
    // all'asse mediano della sezione. `offsetLeft` ignora i transform, quindi è
    // vera anche a ingresso a metà. Se la catena si spezza, `dx = 0`: il blocco
    // entra sul posto (nessuna traslazione orizzontale) invece di inventare una
    // distanza — una traslazione sbagliata è peggio di nessuna traslazione.
    const relativeLeft = offsetLeftWithin(block, section);
    const dx =
      relativeLeft === null
        ? 0
        : section.offsetWidth / 2 - (relativeLeft + block.offsetWidth / 2);
    const sceneTop = section.offsetTop;
    // La banda è l'ultimo viewport di scroll PRIMA dello stop magnetico.
    //
    // Lo stop è il bordo superiore della sezione: `SmoothScrollProvider` aggancia
    // ogni sezione senza marker con `align: 'start'`, quindi l'utente si ferma
    // esattamente a `sceneTop`. È l'unico riferimento che conta, ed è anche
    // l'ultimo punto in cui la sezione si può fermare: da lì in poi si entra
    // nella sezione successiva.
    //
    // Non si usa «la sezione è tutta inquadrata» (`sceneTop + height - viewport`)
    // perché su una sezione più alta di una viewport quel numero non esiste:
    // cadrebbe oltre lo stop, e i blocchi in fondo — le card 03 e 04, la riga di
    // chiusura e il bottone — avrebbero la fine DOPO il fermo. A scroll fermo
    // sarebbero ancora accese a metà e ruotate, cioè invisibili: è il difetto
    // segnalato. Ancorando al fermo, l'ultimo blocco è a posto esattamente lì.
    anchorRef.current = {
      top,
      dx,
      band: {
        from: sceneTop - viewport,
        to: sceneTop,
      },
    };
  }, [scene]);

  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    if (blockRef.current) observer.observe(blockRef.current);
    // Quando scene non è passato, cerchiamo la sezione genitore tramite il ref
    let section: HTMLElement | null;
    if (scene) {
      section = document.querySelector<HTMLElement>(`section[data-scene="${scene}"]`);
    } else {
      const result = blockRef.current?.closest('section');
      section = result instanceof HTMLElement ? result : null;
    }
    if (section) observer.observe(section);
    // Anche il BODY, e non solo la sezione: la Works dichiara la propria
    // altezza in px DOPO il primo paint, e con quella sposta il bordo superiore
    // della Method che viene dopo senza cambiarne la dimensione. Un
    // ResizeObserver sulla sola sezione non si accorgerebbe di nulla e la banda
    // resterebbe ancorata a uno `offsetTop` vecchio di centinaia di pixel.
    observer.observe(document.body);
    window.addEventListener('resize', measure);
    // I font display cambiano l'altezza delle righe: senza questa attesa la
    // misura sarebbe quella del fallback e la finestra starebbe nel posto
    // sbagliato per tutta la visita.
    void document.fonts?.ready.then(measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure, scene]);

  // I canali derivano dallo STESSO progresso: letture di layout e
  // trasformazioni che valutano posizioni diverse dentro lo stesso frame
  // staccherebbero il blocco da sé. Il progresso grezzo passa per la curva
  // della ricetta (`ENTRANCE_EASE`), e da lì escono i quattro canali — la stessa
  // firma del fan delle card, non una scaletta verticale.
  const opacity = useTransform(scrollY, (y) => {
    if (reducedMotion) return entranceReducedFade(revealProgress(y, anchorRef.current, index));
    return revealProgress(y, anchorRef.current, index);
  });
  const x = useTransform(scrollY, (y) => {
    if (reducedMotion) return 0;
    const eased = ENTRANCE_EASE(revealProgress(y, anchorRef.current, index));
    return (1 - eased) * anchorRef.current.dx;
  });
  const scale = useTransform(scrollY, (y) => {
    if (reducedMotion) return 1;
    return entranceScale(ENTRANCE_EASE(revealProgress(y, anchorRef.current, index)));
  });
  // IL CANALE DELLA SFOCATURA — la lente che si mette a fuoco mentre il blocco
  // arriva. Legge lo STESSO progresso e la STESSA curva degli altri canali: al
  // centro, lontano dal posto, è a `ENTRANCE_MAX_BLUR` px; al tocco dello stop
  // è 0. Con `prefers-reduced-motion` resta spenta — là non c'è moto da
  // raccontare, solo l'accensione dell'opacità.
  //
  // A riposo il canale restituisce la stringa VUOTA e non `blur(0px)`: una
  // `filter` presente anche a zero costringerebbe il browser a tenere il blocco
  // su un layer di rasterizzazione proprio per tutta la visita, per un effetto
  // che non c'è più.
  const filter = useTransform(scrollY, (y) => {
    if (reducedMotion) return '';
    const eased = ENTRANCE_EASE(revealProgress(y, anchorRef.current, index));
    const blur = entranceBlur(eased);
    return blur < 0.05 ? '' : `blur(${blur.toFixed(2)}px)`;
  });
  const rotate = useTransform(scrollY, (y) => {
    if (reducedMotion) return 0;
    const eased = ENTRANCE_EASE(revealProgress(y, anchorRef.current, index));
    return (1 - eased) * entranceRotation(index);
  });
  // IL CANALE VERTICALE — SOLO il pin, nessun moto verticale proprio: il fan è
  // ORIZZONTALE come le card Works (`translate3d(fanDx, 0, 0)`, Y sempre 0).
  //
  // IL PIN (`pinOffset`) annulla la risalita naturale della pagina lungo la
  // corsia di ingresso, così il blocco resta FERMO alla propria altezza — non
  // si muove in verticale di un pixel mentre si apre. È il principio di
  // `sceneShift` della Works applicato al singolo blocco: la scena Works è
  // pinnata e le card hanno Y=0 nella propria transform; qui il pin è sul
  // blocco e la sua transform verticale è esattamente 0 (nessuna `dy`).
  //
  // Così i blocchi scivolano dal centro-X restando alla propria altezza e
  // fanano in orizzontale — convergono su `centro-X` ma ognuno alla sua Y, che
  // per del testo impilato forma una colonna al centro: è voluto, ed è ciò che
  // le card Works fanno in una riga sola.
  //
  // Nessun antenato trasformato, quindi lo sticky della scheda missione non si
  // rompe (e comunque quella ha `pin={false}`, e lì la Y resta 0 del tutto).
  const blockY = useTransform(scrollY, (scroll) => {
    if (reducedMotion || !pin) return 0;
    return pinOffset(scroll, anchorRef.current, index);
  });

  return (
    <motion.div ref={blockRef} style={{ opacity, x, y: blockY, scale, rotate, filter }} className={className}>
      {children}
    </motion.div>
  );
}

/**
 * Progresso GREZZO di ingresso di un blocco, 0 → 1, in funzione dei pixel di
 * scroll — la posizione nella finestra, prima di ogni curva.
 *
 * La curva (`ENTRANCE_EASE`) la applica il chiamante su questo valore: qui resta
 * solo L'OROLOGIO, il quando. La FINE del blocco viene da `revealSettledScroll`
 * (`@/lib/revealMath`) — stessa formula, un punto solo, perché anche il fronte
 * di colore di `AboutScene` deve cominciare esattamente lì. Qui si aggiunge
 * DOVE COMINCIA: la corsia, misurata dalla fine EFFETTIVA.
 */
const revealProgress = (y: number, anchor: BlockAnchor, index: number): number => {
  const { top, band } = anchor;
  const { start, settled } = revealStartSettled(top, band, index);
  // Una corsia non positiva non è un ingresso: il blocco entra a schermo solo
  // quando ha già finito, e il giusto è mostrarlo subito al suo posto.
  if (settled <= start) return 1;
  return phase(y, start, settled);
};

/**
 * Lo scarto verticale del PIN durante l'ingresso, in px.
 *
 * È la traslazione che ANNULLA la risalita naturale della pagina lungo la
 * corsia `[start, settled]`, così il blocco resta fermo al posto che avrà allo
 * stop e si apre a ventaglio DAL CENTRO (la firma delle card Works) invece di
 * salire dal bordo. Fuori dalla corsia è 0: prima il blocco è invisibile
 * (opacità 0) e scorre naturale, dopo è già al suo posto. Ai due estremi il
 * valore è continuo (0 → negativo → 0), e il salto all'inizio della corsia è
 * coperto dall'opacità che è ancora 0 lì.
 *
 * La corsia è la STESSA di `revealProgress` (`revealStartSettled`): se i due
 * moti usassero finestre diverse, il blocco si fermerebbe fuori posto.
 */
const pinOffset = (y: number, anchor: BlockAnchor, index: number): number => {
  const { top, band } = anchor;
  const { start, settled } = revealStartSettled(top, band, index);
  if (settled <= start) return 0;
  if (y <= start || y >= settled) return 0;
  return y - settled;
};
