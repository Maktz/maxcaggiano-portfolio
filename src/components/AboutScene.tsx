import type { MotionValue } from 'framer-motion';
import { motion, useTransform } from 'framer-motion';
import { Fragment, useLayoutEffect, useRef } from 'react';
import TransmissionButton from './TransmissionButton';
import Reveal from './Reveal';
import {
  MISSION_CARD_LABEL,
  MISSION_HEADLINE,
  MISSION_LABEL,
  MISSION_PARAGRAPHS,
  MISSION_ROWS,
} from '@/data/mission';
import { useSmoothScroll } from '@/providers/smoothScrollContext';
import { phase, readSceneTop, smoothstep } from '@/lib/scrollMath';
import { reducedMotion } from '@/lib/motionPreference';
import { offsetTopWithin, revealSettledScroll } from '@/lib/revealMath';

// ─────────────────────────────────────────────────────────────────────────────
// IL FRONTE DI COLORE, LETTERA PER LETTERA.
//
// I paragrafi non cambiano colore come blocco: un fronte li attraversa da
// sinistra a destra, e ogni lettera passa dal grigio dello scramble
// (`--color-pink / 0.55`) al pieno `--color-ink` DI SCATTO al passaggio del
// fronte — nessuna dissolvenza fra i due stati: la lettera è accesa o non
// accesa, come l'inchiostro che scende mentre si legge. È lo stesso
// principio di `KineticText` (una lettera = un nodo con la propria
// `useTransform`), applicato al colore invece che al transform.
//
// La costruzione è spezzata per PAROLE come in `KineticText` con `wrap`:
// ogni parola resta un blocco `whitespace-nowrap` e fra una parola e l'altra
// resta un normale spazio testuale, che è l'unico punto in cui il browser
// può andare a capo. Le lettere sono `<span>` inline semplici — non
// `inline-block` — perche' qui non si muove niente: il colore non tocca il
// layout, e gli span inline non rompono kernatura né disegazione.
//
// Gli spazi NON contano nel totale: sono invisibili e il fronte non deve
// mai fermarsi su di essi. L'indice di ogni lettera è quindi la posizione
// fra i soli caratteri visibili, CONTINUO fra i due paragrafi — il fronte
// finisce il primo e riparte dall'inizio del secondo come se fosse un testo
// solo.
// ─────────────────────────────────────────────────────────────────────────────

/** Lettere visibili dei due paragrafi, spazi esclusi. */
const INK_TOTAL_LETTERS = MISSION_PARAGRAPHS.reduce(
  (sum, paragraph) => sum + paragraph.replace(/\s+/g, '').length,
  0,
);

/**
 * Cadenza di ogni paragrafo nel conteggio globale: il primo parte da 0, il
 * secondo da quante lettere visibili ne precedono. Il fronte attraversa il
 * testo in ordine di lettura, senza ricominciare.
 */
const INK_PARAGRAPH_OFFSETS = MISSION_PARAGRAPHS.map((_, index) =>
  MISSION_PARAGRAPHS.slice(0, index).reduce(
    (sum, paragraph) => sum + paragraph.replace(/\s+/g, '').length,
    0,
  ),
);

/**
 * Frazione di viewport, misurata dal BASSO della finestra, in cui il fondo
 * del blocco testo deve arrivare perché la corsa sia finita: `to` della banda
 * è il momento in cui l'ultima riga sale al 40% dall'alto della viewport.
 *
 * È la ZONA DI LETTURA: ogni lettera si accende mentre è ancora davanti
 * all'occhio. Se la corsa finisse più in basso le ultime lettere si
 * accenderebbero su testo già letto; più in alto si interromperebbe con testo
 * ancora da leggere.
 */
const INK_READ_ZONE_SHARE = 0.4;

/**
 * Corsa minima della banda, in frazione di viewport. Vale solo per layout
 * strettissimi, in cui la fine in zona di lettura cadrebbe troppo vicina
 * all'inizio: meglio allungare la corsa di un quarto di viewport che
 * accorciarla a un lampo che nessuno vede.
 */
const INK_MIN_TRAVEL_SHARE = 0.25;

/**
 * Alpha della lettera `index` a fronte `value` (0..1, già eased dal chiamante).
 *
 * NETTO, NON SFUMATO: la lettera resta ferma al grigio dello scramble (0.55)
 * finché il fronte non arriva sulla sua posizione, e al passaggio del fronte
 * sale AL PIENO in una volta — nessuna dissolvenza intermedia fra i due
 * stati. La gradualità sta nel FRONTE che attraversa il testo lettera per
 * lettera, non dentro la singola lettera: è ciò che accompagna la lettura.
 *
 * La soglia è `(index + 1) / totale`: la prima lettera si accende subito
 * dopo l'inizio della corsa, l'ultima ESATTAMENTE a `value = 1`, cioè a
 * `to`. Prima della corsa (value 0) tutto è ancora grigio.
 */
const inkLetterAlpha = (value: number, index: number): number =>
  value >= (index + 1) / Math.max(1, INK_TOTAL_LETTERS) ? 1 : 0.55;

/** Una lettera: il suo colore è una funzione SCRUBBATA del fronte. */
function InkLetter({
  char,
  index,
  progress,
}: {
  char: string;
  index: number;
  progress: MotionValue<number>;
}) {
  // Una sola stringa motore per lettera: le lettere già arrivate (e quelle
  // non ancora raggiunte) producono lo STESSO string (uguaglianza stretta) e
  // non riscrivono il DOM, quindi a ogni frame tocca davvero solo le lettere
  // che il fronte sta attraversando in quel momento — pochi nodi.
  const color = useTransform(progress, (value) =>
    `rgb(var(--color-ink) / ${inkLetterAlpha(value, index)})`,
  );

  return <motion.span style={{ color }}>{char}</motion.span>;
}

/** Un paragrafo intero, spezzato per parole e composto di `InkLetter`. */
function InkParagraph({
  text,
  offset,
  progress,
  className,
}: {
  text: string;
  offset: number;
  progress: MotionValue<number>;
  className?: string;
}) {
  const words = text.split(' ');
  let letterCursor = offset;

  return (
    <p className={className}>
      {words.map((word, wordIndex) => {
        // L'indice della lettera continua dentro la parola: il fronte non
        // deve sapere dove finisce una parola e ne comincia un'altra.
        const wordStart = letterCursor;
        letterCursor += word.length;
        return (
          <Fragment key={`${word}-${wordIndex}`}>
            <span className="whitespace-nowrap">
              {word.split('').map((char, charIndex) => (
                <InkLetter
                  key={`${char}-${wordStart + charIndex}`}
                  char={char}
                  index={wordStart + charIndex}
                  progress={progress}
                />
              ))}
            </span>
            {wordIndex < words.length - 1 ? ' ' : null}
          </Fragment>
        );
      })}
    </p>
  );
}

// LA SEZIONE «CHI SONO».
//
// Due colonne su schermo largo, impilate sotto `md` con il testo PRIMA e la
// scheda dopo: su 360px la griglia a due colonne darebbe due righe di 150px, e
// il testo in mono a quella larghezza diventerebbe un muro. L'ordine inverso
// (scheda prima) metterebbe una tabella prima di sapere di chi si parla.
//
// La scheda è `bg-dark-green` con `grid-wireframe`, cioè lo stesso fondale e lo
// stesso bordo delle card lavori: è un riquadro chiuso dello stesso genere, e
// un'altra resa renderebbe la pagina meno coerente di quanto sembri.
//
// IL TITOLO NON USA `KineticText`, e la ragione sta nel componente: ogni
// lettera è un `inline-block` dentro un `whitespace-nowrap`, quindi il titolo
// resterebbe su UNA riga sola e su 360px uscirebbe dal riquadro. Works e
// Let's Build hanno titoli corti e possono permetterselo; qui il titolo è una
// frase e deve andare a capo. Il resto della grammatica — slab, black,
// giallo, `tracking-tighter` — è identica.
//
// Il bottone in fondo è `TransmissionButton`, lo stesso componente del preloader
// e del form: il testo passa come `PARLIAMONE` e il componente aggiunge le
// parentesi e la freccia, quindi qui non può esserci un refuso.
export default function AboutScene({ scrollY }: { scrollY: MotionValue<number> }) {
  const { lenis } = useSmoothScroll();

  // Il bottone scorre la pagina fino a COSTRUIAMO con LENIS e non con
  // `window.scrollTo`: il moto lo governa l'istanza unica del provider, e un
  // scroll nativo taglierebbe la coda a metà e lascerebbe la pagina indietro di
  // qualche decina di pixel rispetto a dove Lenis crede di essere.
  const scrollToContact = () => {
    const contactTop = readSceneTop('contact');
    if (contactTop > 0) lenis.scrollTo(contactTop);
  };

  // IL CONTENITORE DEI PARAGRAFI, misurato per la corsa del fronte.
  //
  // In un ref e non nello stato: ricalcolare la misura a ogni scroll farebbe
  // un render per frame, e qui il colore deve restare appeso alle MotionValue.
  const parasRef = useRef<HTMLDivElement>(null);

  // I TRE ANCORAGGI DELLA CARD MISSIONE. La card non si misura da sé: la sua
  // posizione di partenza è un PUNTO della colonna di testo (il top del
  // titolo h2, dove inizia il «P» di «Progetto») e il margine che la porta
  // lì è la differenza fra quel punto e la top naturale della card. Tre ref,
  // due sottrazioni, in `measure`.
  //   - `rowRef`: il flex riga, host delle due CSS vars che la card legge;
  //   - `leftColRef`: la colonna di testo, dove la card siede senza margine;
  //   - `h2Ref`: il titolo h2, dove l'arrivo della card dovrebbe scendere
  //     (top del primo carattere «P» di «Progetto»), non quello del primo
  //     paragrafo.
  const rowRef = useRef<HTMLDivElement>(null);
  const leftColRef = useRef<HTMLDivElement>(null);
  const h2Ref = useRef<HTMLHeadingElement>(null);
  const pMarkerRef = useRef<HTMLSpanElement>(null);

  // LA FINESTRA DEL COLORE: DOPO l'entrata, IN ZONA DI LETTURA.
  //
  // I due paragrafi partono dal grigio dello scramble dell'header
  // (`.scramble-symbol` in index.css: `rgb(var(--color-pink) / 0.55)`, il
  // colore dei caratteri fuori dal claim) e ogni lettera si schiarisce fino
  // al pieno `text-ink` con un fronte che attraversa il testo da sinistra a
  // destra come se lo stesse scrivendo. `--color-ink` e `--color-pink` sono
  // lo stesso valore RGB, quindi la transizione è solo ALPHA (0.55 → 1).
  //
  // LA FINESTRA COMINCIA DOPO L'INGRESSO, non insieme: `from` è lo scroll in
  // cui l'ultimo dei due paragrafi ha FINITO di entrare, preso da
  // `revealSettledScroll` — la stessa formula di `Reveal`, importata da lì
  // perché le due finestre non possano divergere. Prima di quel punto tutta la
  // colonna resta al grigio. È la correzione del difetto per cui il testo
  // appariva già saturo appena l'entrata finiva: la banda vecchia coincideva
  // con quella di `Reveal` (`aboutTop - viewport → aboutTop`) e il colore si
  // consumava dentro l'animazione di entrata, nascosto dall'opacità che stava
  // ancora salendo.
  //
  // LA FINESTRA FINISCE IN ZONA DI LETTURA: `to` è il momento in cui il fondo
  // del blocco testo arriva al 40% dall'alto della viewport
  // (`INK_READ_ZONE_SHARE`), così l'ultima lettera si accende mentre è ancora
  // davanti all'occhio. Una guardia impone almeno `INK_MIN_TRAVEL_SHARE` di
  // corsa anche su layout strettissimi, dove la fine in lettura cadrebbe
  // troppo vicina all'inizio.
  //
  // L'easing è `smoothstep`, lo stesso di `Reveal` e delle card: posizione e
  // velocità continue, nessun gradino e piena reversibilità riscorrendo
  // indietro. Con `prefers-reduced-motion` le lettere sono subito al pieno:
  // non c'è un «prima» grigio da attraversare.
  const colorBandRef = useRef({ from: 0, to: 0 });

  useLayoutEffect(() => {
    const measure = () => {
      const section = document.querySelector<HTMLElement>('section[data-scene="about"]');
      const container = parasRef.current;
      // LA GEOMETRIA DELLA CARD: allineamento e sticky insieme, perché sono lo
      // stesso numero.
      //   `--about-card-mt` (requisito: all'inizio è al filo del titolo h2):
      //     quanto la card scende dal bordo superiore della colonna finché la
      //     sua top non tocca il top del titolo h2 (il «P» di «Progetto»).
      //   `--about-card-stick` (requisito: sticky nella posizione di partenza):
      //     lo `top` dello sticky, cioè la posizione che la card occupa dentro
      //     la section allo STOP MAGNETICO della section stessa (top a 0,
      //     `align: 'start'` in SmoothScrollProvider). Prima dello stop la card
      //     scorre con la section — incollata al TOP del titolo h2 («P» di
      //     «Progetto»), il riferimento richiesto — allo stop raggiunge
      //     esattamente `stick` e si ferma. Da lì non risale MAI verso l'header:
      //     con `pt-24` (96px) sulla section, `h2Top` è per costruzione sempre
      //     maggiore dell'altezza dell'header (`h-24` = 96px). Alla fine della
      //     colonna lo sticky rilascia (contenitore = flex riga) e la card esce
      //     verso l'alto insieme alla section.
      // Fallback = il vecchio comportamento (`top-24`, nessun margine).
      const row = rowRef.current;
      const leftCol = leftColRef.current;
      const h2 = h2Ref.current;
      if (section && row && leftCol && h2) {
        const h2Top = offsetTopWithin(h2, section);
        const colTop = offsetTopWithin(leftCol, section);
        if (h2Top !== null && colTop !== null) {
          row.style.setProperty('--about-card-mt', `${h2Top - colTop}px`);
          row.style.setProperty('--about-card-stick', `${h2Top}px`);
        } else {
          row.style.setProperty('--about-card-mt', '0px');
          row.style.setProperty('--about-card-stick', '6rem');
        }
      }
      // IL FALLBACK È IL COLORE PIENO: una banda degenera rende `phase` una
      // costante 1, quindi il testo si legge tutto al pieno `text-ink`. Se la
      // misura non arriva per un motivo qualunque, un effetto mancato è
      // preferibile a un testo sbagliato — la stessa filosofia di `Reveal`
      // (un elemento che non si vede è un difetto; uno che non si muove no).
      if (!section || !container || container.children.length === 0) {
        colorBandRef.current = { from: 0, to: 0 };
        return;
      }
      const viewport = window.innerHeight;
      // `section.offsetTop` letto qui e non da `readSceneTopPx`: la cache di
      // scrollScene si invalida solo con viewport e versione, e la Works
      // dichiara la propria altezza in px dopo il primo paint senza che né l'una
      // né l'altra cambino. Qui la misura deve essere VERA a ogni rilettura.
      const sceneTop = section.offsetTop;
      // La banda di `Reveal`, replica: `revealSettledScroll` la usa come tetto,
      // quindi deve essere identica a quella che ogni `Reveal` della sezione si
      // misura da solo, altrimenti l'inizio del colore diverge dalla fine
      // dell'entrata.
      const band = { from: sceneTop - viewport, to: sceneTop };
      const containerTop = offsetTopWithin(container, section);
      if (containerTop === null) {
        colorBandRef.current = { from: 0, to: 0 };
        return;
      }
      // L'inizio è il MASSIMO dei settle: il fronte aspetta che abbia finito
      // di entrare il paragrafo che ci mette di più, non solo il primo.
      const blocks = container.children;
      let settle = Number.NEGATIVE_INFINITY;
      for (let index = 0; index < blocks.length; index += 1) {
        const relative = offsetTopWithin(blocks[index] as HTMLElement, section);
        if (relative === null) {
          colorBandRef.current = { from: 0, to: 0 };
          return;
        }
        // Gli indici 1 e 2 sono quelli che `Reveal` riceve per i due paragrafi
        // (etichetta e titolo 0, scheda 1): stesso stagger, stesso traguardo.
        settle = Math.max(settle, revealSettledScroll(sceneTop + relative, band, index + 1));
      }
      // `offsetHeight` è altezza di LAYOUT: i transform dei `Reveal` figli non
      // la toccano, quindi il fondo resta vero anche a ingresso a metà.
      const bottom = sceneTop + containerTop + container.offsetHeight;
      const to = Math.max(
        bottom - viewport * INK_READ_ZONE_SHARE,
        settle + viewport * INK_MIN_TRAVEL_SHARE,
      );
      colorBandRef.current = { from: settle, to };
    };
    measure();
    // Stessa disciplina di `Reveal`: la colonna si muove con la viewport, con
    // i font (l'altezza delle righe cambia) e con il corpo della pagina — la
    // Works dichiara la propria altezza in px dopo il primo paint e con quella
    // sposta il bordo superiore di tutto ciò che viene dopo.
    const observer = new ResizeObserver(measure);
    if (parasRef.current) observer.observe(parasRef.current);
    const sectionEl = document.querySelector<HTMLElement>('section[data-scene="about"]');
    if (sectionEl) observer.observe(sectionEl);
    // Anche la riga: con `justify-center` sulla section, la card che cambia
    // altezza fa rialzare la riga al centro SENZA che cambino né l'altezza
    // della section né quella del contenitore dei paragrafi — i due RO
    // precedenti non sparerebbero e il margine della card resterebbe vecchio.
    if (rowRef.current) observer.observe(rowRef.current);
    observer.observe(document.body);
    window.addEventListener('resize', measure);
    void document.fonts?.ready.then(measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const inkProgress = useTransform(scrollY, (value) => {
    const { from, to } = colorBandRef.current;
    // Banda degenera = misura mancata: colore pieno, il testo si legge.
    if (to <= from) return 1;
    if (reducedMotion) return 1;
    return smoothstep(phase(value, from, to));
  });

  return (
    // `lg:items-start`: la scheda siede al BORDO SUPERIORE della colonna —
    // allineata all'etichetta — invece di cadere a metà altezza come con
    // `items-center`. Il colpo preciso sulla P del titolo NON è qui: lo dà il
    // margine `--about-card-mt` (messo da `measure`), perché l'etichetta sta
    // sopra all'h2 e l'allineamento richiesto è con la baseline della P, non
    // con la top della colonna. Il div è anche l'host delle due CSS vars.
    <div ref={rowRef} className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-[var(--page-gutter)] py-20 md:py-14 lg:py-8 lg:flex-row lg:items-start lg:gap-16">
      {/* COLONNA DI TESTO. `lg:flex-1` e non una griglia con `1fr 1fr`: il testo
          è l'elemento che non deve mai essere stretto, e con due colonne
          uguali la scheda — che ha una riga lunga in DISCIPLINE — finirebbe
          per deciderla lei. */}
      <div ref={leftColRef} className="flex min-w-0 flex-1 flex-col gap-6">
        {/* L'H2 ENTRA PRIMO. L'etichetta e il titolo condividono l'indice 0: è
            l'intestazione, entra come un pezzo unico, prima dei paragrafi e
            della scheda. I paragrafi prendono 1 e 2, la scheda 1 — così il
            fronte di colore, che comincia dove finisce l'ingresso dell'ULTIMO
            paragrafo, parte davvero dopo che tutto è a posto. */}
        <Reveal scrollY={scrollY} scene="about" index={0}>
          <span className="font-display text-[10px] tracking-widest text-swiss-pink/70">
            {MISSION_LABEL}
          </span>
        </Reveal>

        <Reveal scrollY={scrollY} scene="about" index={0}>
          {/* `clamp` e non una vw: il titolo sta su due righe in desktop e su
              tre a 360px, e una vw sola farebbe o un titolo minuscolo o un
              titolo che sfora dagli schermi. I due estremi sono i viewport
              reali del progetto, non dei numeri arrotondati. */}
          {/* IL MARKER DELLA BASELINE. Span vuoto, zero larghezza: il suo
              bordo inferiore cade sulla baseline della prima riga e, sotto la
              P maiuscola, ne tocca il fondo. È l'ancora dell'allineamento e
              dello sticky della card (le due vars in `measure`): `aria-hidden`
              perché è ornamento di misura, il titolo dichiarato resta intatto
              e la zero-larghezza non tocca né shaping né wrapping. */}
          <h2 ref={h2Ref} className="text-left font-display font-black leading-none tracking-tighter text-accent antialiased [font-size:clamp(1.92rem,6.912vw,4.224rem)]">
            <span ref={pMarkerRef} aria-hidden="true" className="inline-block w-0" />
            {MISSION_HEADLINE}
          </h2>
        </Reveal>

        {/* IL CONTENITORE MISURABILE dei paragrafi: la sua top/bottom danno
            la corsa del fronte di colore (vedi `measure`). `flex flex-col
            gap-6` ripete il gap della colonna — il wrapper è un figlio in
            più, ma lo spazio fra h2 e primo paragrafo e fra un paragrafo e
            l'altro resta identico a prima. */}
        <div ref={parasRef} className="flex flex-col gap-6">
          {MISSION_PARAGRAPHS.map((paragraph, index) => (
            <Reveal key={paragraph} scrollY={scrollY} scene="about" index={index + 1}>
              {/* I paragrafi sono il corpo della sezione: 28px/31.5px è +34,6%
                  sui 20.8/23.4 precedenti (centro della forbice 30-40% chiesta
                  dal brief). `leading-[1.6]` resta: raddoppiare l'interlinea col
                  font è l'errore che rende illeggibile un testo grande.
                  `max-w-[54ch]` è in `ch` e scala col font, quindi la misura di
                  lettura resta ~54 caratteri. Se su una larghezza stretta il
                  testo sfora a destra lo taglia `overflow-x: clip` della
                  section: non si rimpicciolisce il font per farlo stare.

                  Il testo NON è un `<p>` con una stringa: è `InkParagraph`,
                  cioè un nodo per lettera, perché il colore deve accendersi
                  LETTERA PER LETTERA col fronte di scroll (vedi
                  `inkLetterAlpha`). L'indice passa a `INK_PARAGRAPH_OFFSETS`:
                  il fronte continua dal primo al secondo paragrafo senza
                  ricominciare. */}
              <InkParagraph
                text={paragraph}
                offset={INK_PARAGRAPH_OFFSETS[index]}
                progress={inkProgress}
                className="max-w-[54ch] font-display font-normal text-[28px] leading-[1.6] tracking-tighter md:text-[31.5px]"
              />
            </Reveal>
          ))}
        </div>
      </div>

      {/* LA SCHEDA MISSIONE. `lg:w-[22rem] lg:shrink-0`: larghezza fissa in
          desktop, così le righe chiave/valore hanno sempre la stessa lunghezza
          e la scheda non respira a ogni parola. Sotto `lg` è larga quanto
          il contenitore.

          STICKY NELLA POSIZIONE DI PARTENZA. `lg:sticky` con `top` preso dalla
          CSS var `--about-card-stick` = l'offset della card dentro la section
          misurato alla baseline della P (vedi `measure`). Conseguenza: la card
          si ferma ESATTAMENTE dove si trovava quando la section è arrivata al
          suo stop magnetico, allineata alla P, e fin lì resta — non risale più
          sotto l'header come con `lg:top-24` (96px = h-24: la card finiva
          incollata al marchio). Prima dello stop scorre con la section; alla
          fine lo sticky rilascia da solo (contenitore = flex riga) e la card
          esce verso l'alto insieme alla section.
          Sotto `lg` le colonne sono impilate: nessun sticky, nessun margine.
          NOTA: richiede `overflow-x: clip` (non `hidden`) sulla section in
          App.tsx, altrimenti la section diventa lo scroll container e lo
          sticky non si aggancia mai. */}
      <Reveal
        scrollY={scrollY}
        scene="about"
        index={1}
        pin={false}
        className="w-full lg:sticky lg:top-[var(--about-card-stick,6rem)] lg:mt-[var(--about-card-mt,0px)] lg:w-[22rem] lg:shrink-0"
      >
        <div className="grid-wireframe flex flex-col bg-dark-green">
          <span className="shrink-0 border-b border-swiss-pink/20 px-5 py-3 font-display text-[9px] tracking-widest text-swiss-pink/70 md:px-6">
            {MISSION_CARD_LABEL}
          </span>

          {/* Le righe: chiave sopra, valore sotto, separate da un filetto. Il
              filetto è `border-b` e non una riga disegnata, perché su una
              scheda che cambia larghezza è il bordo a restare fermo mentre il
              testo va a capo. `last:` lo toglie dall'ultima riga: una riga
              finale con un filetto sotto chiuderebbe la scheda due volte. */}
          <dl className="flex flex-col">
            {MISSION_ROWS.map((row, index) => (
              <div
                key={row.key}
                className={`flex flex-col gap-1.5 px-5 py-4 md:px-6 ${
                  index === MISSION_ROWS.length - 1 ? '' : 'border-b border-swiss-pink/15'
                }`}
              >
                <dt className="font-display text-[9px] tracking-widest text-swiss-pink/60">
                  {row.key}
                </dt>
                <dd className="font-display font-normal text-xs leading-[1.5] tracking-tighter text-swiss-pink md:text-sm">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="flex justify-start border-t border-swiss-pink/20 px-5 py-5 md:px-6">
            {/* Le varianti `max-sm:` e NON le classi semplici: il bottone porta
                già `px-8 py-4 text-sm` nella sua stringa, e due utility dello
                stesso gruppo nella stessa stringa si risolvono nell'ordine in
                cui sono state generate, non in quello in cui sono scritte.
                Le varianti con media query sono regole a sé e vincono. */}
            <TransmissionButton
              label="PARLIAMONE"
              onClick={scrollToContact}
              className="max-sm:gap-2 max-sm:px-5 max-sm:py-3 max-sm:text-[11px]"
            />
          </div>
        </div>
      </Reveal>
    </div>
  );
}
