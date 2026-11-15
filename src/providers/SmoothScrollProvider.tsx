import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Lenis from 'lenis';
import Snap from 'lenis/snap';
import { motionValue } from 'framer-motion';
import 'lenis/dist/lenis.css';
import { SCROLL_GAIN } from '@/lib/scrollMath';
import { SCROLL_DURATION_S, SNAP_DISTANCE_PX, SNAP_DEBOUNCE_MS } from '@/lib/scrollBudget';
import { reducedMotion } from '@/lib/motionPreference';
import { registerLenis } from '@/lib/scrollLock';
import { SmoothScrollContext, type SmoothScrollContextValue } from './smoothScrollContext';

// LA CURVA DELLO SCROLL. Modalità duration, come il riferimento
// (michelearleo.fiii.co, Lenis 1.3.x): ogni gesto di rotellina anima verso il
// proprio bersaglio in 1.05s con easeOutQuart.
//
// Prima c'era la modalità lerp (coda esponenziale a lerp 0.035): partiva pigra
// — il primo frame copriva il 3.5% della distanza — e la posa arrivava a ~3.8s.
// Misurato, era la causa dello scroll percepito come "ritardato": non la
// durata totale ma la FORMA della curva. easeOutQuart scatta subito (85% del
// percorso a ~300ms) e poi si posa: risposta istantanea, arrivo morbido.
//
// `duration` + `easing` insieme fanno vincere il ramo temporale del motore
// (prima del ramo lerp), ed è quello voluto. Il commento precedente
// dichiarava il contrario — duration era stato provato e scartato come "eco
// da 1.2s che rincorreva il dito" — ma era una prova con una curva diversa:
// con easeOutQuart a 1.05s l'eco non c'è, e il riferimento fa esattamente
// questo.
//
// La posa NON supera la destinazione: easeOutQuart è monotona e termina a 1,
// quindi l'overshoot che produceva il "torna indietro come la molla" resta
// escluso per costruzione.
//
// Tempi ANALITICI della curva (inversa di easeOutQuart × 1.05s, un gesto
// singolo; con colpi multipli il bersaglio si accumula e l'arrivo reale è
// ancora più rapido perché la curva riparte già avanti):
//
//   50% del percorso     0.17s      (prima: ~0.35s)
//   85%                  0.40s
//   90%                  0.46s      (prima: ~1.1s analitico, 1.5s misurato)
//   95%                  0.55s      (prima: ~1.4s analitico, 1.9s misurato)
//   99%                  0.72s
//   poso                 1.05s      (prima: ~3.8s misurato)
//
// Se la modalità duration dovesse risultare troppo "eco" in provina, la
// seconda opzione è tornare al lerp con un valore alto (0.1–0.12, posa ~0.5s):
// un compromiso senza duration. I tempi delle due alternative vanno MISURATI
// (Chrome headless, colpi di rotellina da 120px) prima di dichiararli.
// (Il valore è in @/lib/scrollBudget — motivazione qui sopra, numero invariato.)
const scrollEasing = (t: number) => 1 - Math.pow(1 - t, 4);

// EFFETTO MAGNETICO: UNO SOLTANTO, sulla sezione Chi sono (richiesta
// esplicita: lo scroll deve posare dove la card si allinea alla «P» di
// «Progetto», così si legge, e poi proseguire). 'proximity' (e non
// 'mandatory') è la differenza chiave: il magnete agisce solo entro la soglia,
// mentre 'mandatory' è lo snap rigido che spezza l'inerzia. Fuori dalla soglia
// lo scroll resta libero — Works, Metodo e Contatti non hanno stop (i marker
// data-snap della Works restano nel DOM, misurati da ProjectsScene, ma qui non
// vengono registrati da nessuno).
//
// DOVE ATTERRA L'AGGANCIO: `align: 'start'` sul section, cioè scrollY =
// aboutTop. In quel punto tre cose coincidono per costruzione:
//   1. la card missione ha top naturale = offset dell'h2 «Progetto» dentro la
//      sezione (--about-card-mt) e sticky top = lo stesso offset
//      (--about-card-stick): a scrollY = aboutTop il bordo superiore della
//      card cade ESATTAMENTE sul filo della «P» e lo sticky scatta, tenendola
//      ferma lì mentre il resto della sezione sale;
//   2. la banda di entrata Reveal della scena finisce su aboutTop, quindi lì
//      la card ha appena finito di comparire;
//   3. è il punto in cui il lettore incontra titolo e scheda.
// Fermarsi entro la soglia da quell'istante richiama la pagina sul bersaglio:
// è lo stop che fa posare la lettura prima di proseguire.
//
// Il richiamo NON passa `duration`: Snap chiama `lenis.scrollTo` senza
// duration, e il default è quella dell'istanza (1.05s easeOutQuart), quindi
// la posa sul bersaglio ha lo stesso carattere dello scroll che la precede.
// (Il valore è in @/lib/scrollBudget — motivazione qui sopra, numero invariato.)
// Il debounce è il silenzio dopo l'ultimo colpo di rotellina prima che Snap
// valuti: Snap proietta `lenis.scroll + ultimo delta` (delta già moltiplicato
// per SCROLL_GAIN dal motore) e richiama solo se la proiezione cade entro
// SNAP_DISTANCE_PX. La proiezione sbaglia di `progresso × delta` — quanto la
// coda duration ha già percorso del colpo — e l'errore è ASIMMETRICO nel
// senso giusto: chi si ferma CORTO viene proiettato più vicino al bersaglio
// (il magnete prende), chi parte oltre viene proiettato più lontano (il
// magnete non combatte). 257ms ≈ 25% della posa di 1.05s: abbastanza dopo da
// distinguere un colpo da un burst (ogni colpo riarma il timer), abbastanza
// prima che la valutazione cada dentro la banda mentre la coda è ancora in
// corsa.
// (Il valore è in @/lib/scrollBudget — motivazione qui sopra, numero invariato.)

export default function SmoothScrollProvider({ children }: { children: ReactNode }) {
  // L'istanza nasce durante il render (useState initializer) e non dentro un
  // effetto: gli effetti dei figli girano PRIMA di quelli del padre, quindi se
  // Lenis fosse creato nell'effetto del provider i consumer (canvas incluso)
  // lo troverebbero null al primo montaggio.
  //
  // Viene anche mantenuta viva per tutta la sessione invece di essere distrutta
  // nel cleanup: con StrictMode l'effecto viene smontato e rimontato, e
  // un destroy + ricreazione lascerebbe i consumer agganciati a un'istanza
  // diversa da quella in uso. La sola cosa smontata è il RAF, che è privato.
  // Ripristino scroll disattivato: al refresh il browser riporta a metra pagina e
  // il preloader (scroll 0) non verrebbe mai mostrato. Si riparte sempre da capo.
  if (typeof history !== "undefined") history.scrollRestoration = "manual";

  const [lenis] = useState(() => new Lenis({
    // autoRaf disattivato: il RAF è gestito qui, così canvas e Lenis condividono
    // lo stesso frame e la MotionValue è aggiornata prima del disegno.
    autoRaf: false,
    // Modalità duration: vedi la nota su SCROLL_DURATION_S. Passare anche
    // `lerp` sarebbe inerte — il ramo temporale vince — quindi non viene
    // passato affinché la fonte resti una sola.
    //
    // Con `prefers-reduced-motion` la posa scende a 0.15s: la curva resta
    // IDENTICA (la stessa easeOutQuart, la stessa forma), cambia solo la sua
    // lunghezza. Una posa di oltre un decimo di secondo è moto, e il moto che
    // si chiede ridotto è soprattutto quello che aspetta.
    duration: reducedMotion ? 0.15 : SCROLL_DURATION_S,
    easing: scrollEasing,
    // Guadagno sotto 1: ogni gesto vale 0.85 di quanto valeva. E' la leva del
    // "feedback", cioe' di quanti pixel di pagina si percorre per un colpo. Va
    // letto da scrollMath perche' il motore applica il moltiplicatore PRIMA di
    // emettere `virtual-scroll`: senza la fonte unica, abbassarlo renderebbe
    // silenziosamente piu' rigido il pavimento di gesto della calamita.
    wheelMultiplier: SCROLL_GAIN,
    smoothWheel: true,
    // Il touch resta nativo: syncTouch attivo rovinerebbe i gesti su mobile.
    syncTouch: false,
    autoResize: true,
    anchors: false,
  }));

  // L'istanza viene pubblicata SUBITO, durante il render e non in un effetto:
  // il blocco dello scroll parte al mount di App, che è un figlio e quindi ha
  // già eseguito i propri effetti quando il padre li esegue. Registrandola
  // dentro l'effetto qui, `lockScroll()` troverebbe `null` e bloccherebbe solo
  // l'overflow nativo, lasciando Lenis libero di muovere la pagina al primo
  // colpo di rotella.
  registerLenis(lenis);

  // Solo in sviluppo: espone l'istanza sulla finestra così le verifiche
  // headless (CDP) possono pilotare lo scroll in modo deterministico. In
  // produzione il ramo sparisce e la build non contiene l'assegnazione.
  if (import.meta.env.DEV) {
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
  }

  const scrollY = useMemo(() => motionValue(lenis.scroll), [lenis]);
  // Non esiste un progress globale: ogni finestra e' ancorata alla sezione che
  // governa (heroTop, worksTop, i tratti della Works in px). Un progress
  // sull'intero documento legava ogni sogola alla lunghezza della pagina, che
  // cambia con la Works: e' la ragione per cui l'handoff finiva dopo lo stop
  // magnetico dell'hero.
  // I callback del frame vivono in una ref: il provider non deve ricreare il
  // contesto a ogni render, altrimenti ogni consumer si risoscriverbe.
  const frameCallbacksRef = useRef(new Set<(time: number) => void>());
  // Il reset iniziale dello scroll e' una volta sola per istanza Lenis: vedi
  // la nota nell'effetto qui sotto.
  const didResetScroll = useRef(false);

  useEffect(() => {
    // Reset esplicito a 0: senza questo, se il browser ha già riportato il
    // documento a metra pagina prima che Lenis si inizializzasse, l istanza
    // partirebbe da li e il preloader (scroll 0) non verrebbe mai visto.
    // Reset esplicito a 0, una volta sola per istanza. Senza questo, se il
    // browser ha gia' riportato il documento a meta' pagina prima che Lenis
    // si inizializzasse, l'istanza partirebbe da li' e il preloader (scroll 0)
    // non verrebbe mai visto.
    //
    // Il flag serve perche' in StrictMode questo effetto gira due volte, e la
    // seconda trova il documento gia' posizionato: senza flag il rimontaggio
    // rimetteva a zero anche una posizione LEGITTIMA, come quella di ?skip,
    // che porta l'utente diretti sulla prima pagina. Il flag distingue
    // "l'utente ha scrollato per conto suo" (da azzerare) da "qualcuno ha gia'
    // posizionato la pagina di proposito" (da lasciare stare).
    if (!didResetScroll.current && window.scrollY !== 0) {
      lenis.scrollTo(0, { immediate: true });
    }
    didResetScroll.current = true;

    const publish = () => {
      scrollY.set(lenis.scroll);
    };

    const unsubscribeScroll = lenis.on('scroll', publish);
    // L'istanza viene creata nel useState initializer, quindi PRIMA che React
    // committi il DOM: al quel momento il documento non e' ancora impaginato e
    // il limite di scroll di Lenis e' sbagliato (0 o negativo). Il primo publish
    // legge quindi un progress corrotto e le scene partono gia' oltre la
    // finestra di handoff (il preloader risulta invisibile a scroll 0).
    // resize() ril misura sul DOM reale, e un secondo publish sul frame
    // successivo cattura anche il layout dei font.
    lenis.resize();
    publish();
    const settleId = window.requestAnimationFrame(() => {
      lenis.resize();
      publish();
    });

    // Set letto una volta sola: il cleanup non lo svuota (i consumer si
    // disiscrivono da soli), quindi non serve nemmeno la copia locale.
    const frameCallbacks = frameCallbacksRef.current;

    let frameId = 0;
    const frame = (time: number) => {
      frameId = window.requestAnimationFrame(frame);
      // Lenis avanza PRIMA dei consumer: nel frame corrente il canvas vede già
      // la posizione fluida, non quella del frame precedente.
      lenis.raf(time);
      frameCallbacks.forEach((callback) => callback(time));
    };
    frameId = window.requestAnimationFrame(frame);

    return () => {
      // I consumer si disiscrivono da soli nel proprio cleanup: qui si cancella
      // solo il RAF. Svuotare il set dal provider sarebbe fragile: l'ordine dei
      // cleanup in StrictMode potrebbe desregistrare i consumer già montati.
      window.cancelAnimationFrame(frameId);
      window.cancelAnimationFrame(settleId);
      unsubscribeScroll();
    };
  }, [lenis, scrollY]);

  // LO STOP DELLA CHI SONO, l'unico del sito (vedi SNAP_DISTANCE_PX).
  // `align: 'start'` aggancia il bordo superiore del section: scrollY =
  // aboutTop, l'istante in cui la card è al filo della «P» di «Progetto» e la
  // sua entrata è appena finita.
  //
  // addElements misura il rect al mount e lo rivalida su ogni resize del body
  // (ResizeObserver su document.body, debounced 500ms) e del section. La top
  // della Chi sono dipende dalle tre sezioni che la precedono (tutte
  // h-screen), quindi resta vera anche quando la Works dichiara la propria
  // altezza in px a primo paint — e se una delle sezioni a monte cambiasse,
  // il resize del body rileggerebbe il rect.
  useEffect(() => {
    const about = document.querySelector<HTMLElement>(
      'main > section[data-scene="about"]',
    );
    if (!about) return;

    const snap = new Snap(lenis, {
      type: 'proximity',
      distanceThreshold: SNAP_DISTANCE_PX,
      debounce: SNAP_DEBOUNCE_MS,
    });
    const removeAbout = snap.addElements([about], { align: 'start' });

    return () => {
      removeAbout();
      snap.destroy();
    };
  }, [lenis]);

  const value = useMemo<SmoothScrollContextValue>(() => ({
    lenis,
    scrollY,
    subscribeFrame: (callback) => {
      frameCallbacksRef.current.add(callback);
      return () => {
        frameCallbacksRef.current.delete(callback);
      };
    },
  }), [lenis, scrollY]);

  return (
    <SmoothScrollContext.Provider value={value}>
      {children}
    </SmoothScrollContext.Provider>
  );
}
