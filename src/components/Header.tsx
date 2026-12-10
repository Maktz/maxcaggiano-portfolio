import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion';
import KineticText from './KineticText';
import { entryState, isSkipEntry } from '@/lib/entryState';
import { ENTRY_CONFIG } from '@/lib/entryConfig';
import { capTransition } from '@/lib/motionPreference';
import { CALL_URL, CALL_READY } from '@/lib/contact';
import { useSmoothScroll } from '@/providers/smoothScrollContext';
import {
  BRAND_TITLE_HEADER_CLASS,
  BRAND_TITLE_TEXT,
} from '@/lib/brandTitle';

interface HeaderProps {
  activeSection: number;
  /**
   * True quando un dialog z-[70] è aperto: la fascia deve restare visibile
   * sopra di esso, quindi il suo z-index sale a 80. Un solo Header, un solo
   * `data-logo-target` — il marchio volante fa FLIP verso un target solo.
   */
  overlay?: boolean;
}

// I titoli del banner, uno per sezione, nell'ordine in cui le sezioni si
// incontrano scorrendo. L'indice arriva da `stageIndexAt` (App.tsx), quindi
// l'elenco e quell'ordine NON possono essere due fatti separati: se una
// sezione fosse inserita fra due altre e l'elenco restasse com'era, il titolo
// mostrerebbe il nome della sezione sbagliata per tutta la visita — un errore
// invisibile nel codice e lampante a schermo.
//
// I primi tre sono il marchio: la fascia attraversa preloader, hero e nebulosa
// prima che ci sia un nome di sezione da mostrare, e il titolo del brand è
// l'unica cosa che ha senso in quelle tre. In QUELLO stato l'elemento centrale
// resta il grande marchio giallo ed è il bersaglio della FLIP: dimensioni,
// posizione e markup non cambiano.
//
// Gli ultimi quattro sono le sezioni di CONTENUTO, e lì l'etichetta centrale
// è il TITOLO della sezione — grande e giallo (text-accent), allo stesso peso
// del marchio, non un breadcrumb. Usa il token --text-header-title.
const TITLES = [
  BRAND_TITLE_TEXT,
  BRAND_TITLE_TEXT,
  BRAND_TITLE_TEXT,
  'Chi sono',
  'Lavori selezionati',
  'Il mio metodo',
  'Contatti',
];

export default function Header({ activeSection, overlay = false }: HeaderProps) {
  const title = TITLES[activeSection] ?? TITLES[0];
  const isBrand = title === BRAND_TITLE_TEXT;
  const sectionTitle = isBrand ? undefined : title;
  // La fascia e' governata dallo stato d'ingresso e NON dallo scroll.
  //
  // Prima compariva con una finestra di scroll ancorata a heroTop, cioe'
  // mentre l'utente ci arrivava. Con il pulsante non esiste piu' un arrivo da
  // misurare: la fascia deve comparire quando parte la sequenza, perche' e'
  // li' che il nome atterra, e restare su tutta la pagina. Legarla ancora
  // allo scroll la lascerebbe invisibile a scroll 0, che e' esattamente dove
  // il nome va a posarsi.
  //
  // Con `?skip` lo stato e' `hero` fin dall'inizio e la fascia e' gia' su:
  // si entra diretti nella prima pagina, che e' l'unica cosa che quel flag
  // deve fare.
  const [state, setState] = useState(() => entryState.get());
  useEffect(() => entryState.subscribe(setState), []);
  const visible = state !== 'preloader';

  // Lenis è l'istanza condivisa del provider: lo scroll del sito passa sempre
  // per qui e non tramite window, così resta aderente al smoothing/snap.
  const { lenis } = useSmoothScroll();
  const scrollToContact = useCallback(() => {
    const el = document.querySelector<HTMLElement>('[data-scene="contact"]');
    if (!el) {
      console.warn('[Header] sezione contatti non trovata');
      return;
    }
    if (lenis) {
      console.info('[Header] scroll via Lenis');
      lenis.scrollTo(el);
    } else {
      console.info('[Header] scroll via scrollIntoView (fallback)');
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [lenis]);

  // La linea si disegna una volta sola, quando la sequenza parte: ripartire da
  // zero a ogni cambio di stato la farebbe lampeggiare. E' una MotionValue e
  // non uno stato perche' il valore cambia a ogni frame durante 0.7s, e uno
  // stato farebbe un render di React per frame.
  const headerLine = useMotionValue(0);
  const linePlayedRef = useRef(false);
  useEffect(() => {
    // Con `?skip` la sequenza non parte: nessuno disegnerebbe la linea e
    // l'header resterebbe senza bordo per sempre, che e' peggio del
    // preloader. In quel caso la linea e' gia' al suo posto.
    if (isSkipEntry()) {
      headerLine.set(1);
      linePlayedRef.current = true;
      return;
    }
    if (state !== 'entering' || linePlayedRef.current) return;
    linePlayedRef.current = true;
    // Il ritardo e' l'unico accordo fra i due movimenti: senza, la linea e il
    // nome partirebbero insieme e sembrerebbero un gesto solo invece di due.
    // Con moto ridotto la linea non "si disegna": appare entro 120ms e senza
    // ritardo — `capTransition` è la stessa regola usata dalle altre
    // transizioni di componente, scritta una volta sola.
    const controls = animate(headerLine, 1, {
      ...capTransition(ENTRY_CONFIG.headerLineDuration, ENTRY_CONFIG.headerLineDelay),
      ease: ENTRY_CONFIG.headerLineEasing,
    });
    return () => controls.stop();
  }, [state, headerLine]);

  return (
    <motion.header
      initial={false}
      style={{
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? 'auto' : 'none',
      }}
      aria-hidden={!visible}
      // `pb-px` al posto di `border-b`, e un elemento dedicato sotto. Motivo: un
      // bordo CSS non e' animabile con scaleX (la sua larghezza non e'
      // trasformabile), quindi per disegnare la linea serve un nodo. Sostituito
      // il bordo con 1px di padding, l'altezza totale resta IDENTICA: `h-24`
      // e' border-box, quindi i due pixel si scambiano e il contenuto centrato
      // non si sposta nemmeno di mezzo pixel. L'elemento e' `absolute`, quindi
      // non aggiunge nulla al layout.
      className={`fixed left-0 top-0 ${overlay ? 'z-[80]' : 'z-50'} header-frost grid h-24 w-full grid-cols-[1fr_auto_1fr] items-center pb-px px-4 text-center`}
    >
      {/* La linea dell'header: si disegna da sinistra a destra mentre il nome
          vola, e parte con un ritardo rispetto al viaggio perche' i due
          gesti devono restare distinguibili. `transformOrigin: left` e'
          l'ancora del disegno: senza, la scala si aprirebbe dal centro.

          `aria-hidden`: e' un ornamento grafico. Il testo che il marchio
          annuncia e' gia' nell'header, e una riga decorativa non deve finire
          nel nome accessibile del banner. */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: headerLine, transformOrigin: 'left' }}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-swiss-pink/20"
      />
      <div className="col-start-2 flex h-full items-center justify-center">
        <AnimatePresence mode="wait">
          {/* `data-logo-target` e' l'estremo di ARRIVO della FLIP del nome.
              Come per la sorgente, sta sull'involucro e non sull'h1: e' la sua
              scatola che il viaggio deve riprodurre al pixel, ed e' l'involucro
              che resta identico fra l'ingresso e l'uscita del titolo dalla
              scena, quindi la destinazione non si sposta sotto i piedi del
              volo. */}
          <motion.div
            key={title}
            data-logo-target=""
            initial={title === BRAND_TITLE_TEXT ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ ...capTransition(0.24), ease: [0.16, 1, 0.3, 1] }}
            className="flex items-center justify-center"
          >
            {/* Due stati, UN solo contenitore: `data-logo-target` resta qui in
                entrambi, così il bersaglio della FLIP del marchio non si sposta
                mai. Nello stato sezione il contenitore mostra il titolo grande
                (non il marchio) ma tiene la stessa altezza (h-24) e lo centra:
                nessun layout shift nel passaggio. Il crossfade usa --dur-ui /
                --ease-out. */}
            {sectionTitle ? (
              <KineticText
                as="h1"
                className="font-display font-black leading-none tracking-tighter text-accent antialiased text-header-title"
              >
                {sectionTitle}
              </KineticText>
            ) : (
              <KineticText
                as="h1"
                className={BRAND_TITLE_HEADER_CLASS}
              >
                {BRAND_TITLE_TEXT}
              </KineticText>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      {visible && (
        <div className="col-start-3 flex items-center justify-end gap-2">
          <button type="button" className="btn btn--secondary" onClick={scrollToContact}>
            CONTATTAMI
          </button>
          {CALL_READY && (
            <a
              href={CALL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--secondary hidden md:inline-flex"
            >
              FISSA UNA CALL
            </a>
          )}
        </div>
      )}
    </motion.header>
  );
}
