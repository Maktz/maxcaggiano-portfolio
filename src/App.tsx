import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
} from 'framer-motion';
import Header from '@/components/Header';
import EntrySequence from '@/components/EntrySequence';
import LogoLayer from '@/components/LogoLayer';
import PreloaderScene from '@/components/PreloaderScene';
import HeroScene from '@/components/HeroScene';
import ParticleNebulaCanvas from '@/components/ParticleNebulaCanvas';
import NebulaScene from '@/components/NebulaScene';
import ProjectsScene from '@/components/ProjectsScene';
import AboutScene from '@/components/AboutScene';
import MethodScene from '@/components/MethodScene';
import ContactScene from '@/components/ContactScene';
import TrustStrip from '@/components/TrustStrip';
import ProjectModal from '@/components/ProjectModal';
import AddProjectModal from '@/components/AddProjectModal';
import ReticleCursor from '@/components/ReticleCursor';
import { useSmoothScroll } from '@/providers/smoothScrollContext';
import {
  readSceneTop,
} from '@/lib/scrollMath';
import { isSkipEntry } from '@/lib/entryState';
import { reducedMotion } from '@/lib/motionPreference';
import { onHeroReady, registerHeroNavigation, clearHeroNavigation } from '@/lib/heroEntryControl';
import { registerAddProjectModal, clearAddProjectModal, closeAddProjectModal } from '@/lib/addProjectControl';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';
import { useProjects } from '@/hooks/useProjects';
import { COORD_MILANO, COORD_POTENZA, COORD_VIA_LATTEA } from '@/lib/entryCopy';
import { OORT_RA, OORT_DEC } from '@/data/mission';
import { telemetryFor } from '@/lib/telemetry';
import {
  measureTelemetryBounds,
  checkBoundsConsistency,
  telemetryDebug,
  TelemetryBounds,
} from '@/lib/telemetryBounds';

// Telemetria, valori in gradi.
// VIA LATTEA = Sagittarius A*, il nucleo galattico. Coordinate prese da
// Wikipedia (epoch J2000, ICRS): RA 17h 45m 40.0409s e Dec -29 0' 28.118",
// convertite in gradi decimali.
// PIANETA TERRA = posizione eliocentrica della Terra all'equinozio J2000.0.
// I vecchi 0,0 erano l'ORIGINE del sistema (equinozio vernale), non la
// Terra: la conversione reale e' lambda = L + 180 = 100.4665 gradi con
// eps = 23.4392911. Terra si dichiara sui LAVORI; nella nebulosa i numeri
// scendono invece verso l'apice solare (OORT_*), soglia del Sistema Solare.
const EARTH_RA = 101.3842;
const EARTH_DEC = 23.0266;
const GALAXY_RA = 266.4168;
const GALAXY_DEC = -29.0078;
const EARTH_LABEL = 'PIANETA TERRA';
// L'etichetta di «Costruiamo». Mancava, e la sua assenza era un difetto visibile:
// i confronti sotto vanno dal fondo alla testa e senza questo ramo la sezione
// finale ereditava l'etichetta della sezione precedente («IL MIO METODO»),
// dicendo «ROTTA - 4 TAPPE» mentre la pagina chiedeva gia' un progetto. Il
// vocabolario e' quello del form, che chiama la sua azione una «TRASMISSIONE».
const CONTACT_LABEL = 'TRASMISSIONE - APERTA';

declare global {
  interface Window {
    __telemetryDebug?: (scrollYs: number[]) => Array<{ scrollY: number; label: string; ra: number; dec: number }> | null;
  }
}


// Scena attiva: l'ultima il cui bordo superiore e' gia' superato, quindi i
// confronti vanno dal fondo alla testa. readSceneTop restituisce 0 per una
// sezione assente e 0 vincerebbe il confronto, quindi la guardia serve:
// senza, una sezione mancante collasserebbe la scena attiva sull'ultima.
//
// L'ordine dei confronti e' l'ordine delle sezioni nel DOM, e deve esserlo: e'
// la stessa condizione che governa `TITLES` nell'Header, e i due elenchi
// divergerebbero al primo inserimento. Ogni sezione nuova ha quindi esattamente
// due posti in cui dichiararsi, e sono questi due.
const stageIndexAt = (scrollY: number) => {
  const contact = readSceneTop('contact');
  const method = readSceneTop('method');
  const works = readSceneTop('works');
  const about = readSceneTop('about');
  const nebula = readSceneTop('nebula');
  const hero = readSceneTop('hero');
  if (!contact || !method || !works || !about || !nebula || !hero) return 0;
  if (scrollY >= contact - 1) return 6;
  if (scrollY >= method - 1) return 5;
  if (scrollY >= works - 1) return 4;
  if (scrollY >= about - 1) return 3;
  if (scrollY >= nebula - 1) return 2;
  if (scrollY >= hero - 1) return 1;
  return 0;
};

export default function App() {
  const [activeStage, setActiveStage] = useState(0);
  const [activeProject, setActiveProject] = useState<number | null>(null);
  // I progetti arrivano da Sanity, ma l'app continua a non saperne nulla: qui
  // sotto ci sono gli stessi `Project` di prima, con la stessa forma. Finche'
  // Sanity non risponde restano i dati statici, quindi la Works si compone
  // esattamente come prima e non c'e' nessun salto di layout al primo arrivo.
  const { projects } = useProjects();
  // Sorgente unica di verità: la posizione fluida di Lenis, non il
  // window.scrollY nativo. Tutte le scene ricevono questi stessi valori.
  const { scrollY, lenis } = useSmoothScroll();
  // "LA PRIMA PAGINA E' COMPLETA", come MotionValue e non come stato React perche'
  // la consumano piu' scene e va letta a ogni frame senza provocare un render: e'
  // lo stesso tipo di dato che porta gia' `scrollY`.
  //
  // E' il ponte fra lo stato d'ingresso (un modulo, con un semplice booleano) e
  // l'opacita' delle coordinate, che ne e' una funzione. Il booleano vive in
  // `entryState` e questa MotionValue ne e' l'unica proiezione: due copie dello
  // stesso dato potrebbero divergere, e il sintomo sarebbe di nuovo coordinate
  // e avatar che non coincidono.
  const heroReady = useMotionValue(0);
  useEffect(() => onHeroReady(() => heroReady.set(1)), [heroReady]);
  // Segnale di 'posizionamento gia' fatto' per l'ingresso diretto (?skip).
  // Vive in una ref perche' deve sopravvivere al doppio montaggio di
  // StrictMode: con uno useState, il cleanup del primo effetto azzererebbe il
  // flag proprio mentre il secondo mount sta per sistemare la pagina.
  const doneRef = useRef(false);
  // La visibilita' dell'header non e' piu' qui: la fascia e' governata dallo
  // stato d'ingresso dentro Header, perche' dipende dal pulsante e non dallo
  // scroll. Qui resta solo la scena attiva, che invece e' ancora una funzione
  // della quota e vive nel RAF condiviso con le altre scene.

  // Visibilita' dell'header e scena attiva stavano nello stesso ascoltatore:
  // entrambe sono una funzione della quota, quindi due cambi della stessa
  // MotionValue avrebbero solo fatto due letture e due confronti in piu'.
  // Adesso ne resta uno solo.
  useMotionValueEvent(scrollY, 'change', (value) => {
    const nextStage = stageIndexAt(value);
    setActiveStage((current) => (current === nextStage ? current : nextStage));
  });

  // BLOCCO DELLO SCROLL FINO A FINE SEQUENZA.
  //
  // Finche' lo stato e' `preloader` lo scroll resta fermo: non si esce piu'
  // scrollando, si esce premendo il pulsante. Il blocco parte qui, al mount di
  // App, e non dentro il preloader perche' e' una condizione della pagina
  // intera e deve valere anche se il preloader non e' ancora impaginato.
  //
  // Con `?skip` non si blocca niente: lo stato e' gia' `hero` (lo mette
  // entryState all'import del modulo, vedi isSkipEntry) e si entra diretti
  // nella prima pagina. Serve in sviluppo per non attendere la sequenza a
  // ogni reload mentre si lavora a una sezione a valle.
  useEffect(() => {
    if (!isSkipEntry()) {
      lockScroll();
      // Niente cleanup: lo sblocco NON e' la fine del montaggio, e' la fine
      // della sequenza. Smontare qui lascerebbe lo scroll congelato per sempre.
      return;
    }
    // Anche in skip il preloader resta nel flusso (l'offset delle sezioni
    // successive deve restare quello di sempre), ma il suo contenuto e'
    // nascosto: senza questo l'utente si troverebbe davanti a una banda vuota
    // invece che sulla prima pagina, che e' l'unica cosa che il flag deve fare.
    //
    // La quota si rilettura sul frame successivo e non subito: quando questo
    // effetto gira React ha appena committato il DOM, ma `main` non e' ancora
    // impaginato e `readSceneTop` restituisce 0. Con 0 lo spostamento non
    // verrebbe eseguito e l'utente resterebbe davanti al preloader vuoto,
    // cioe' esattamente cio' che il flag deve evitare.
    const settle = () => {
      const heroTop = readSceneTop('hero');
      if (heroTop <= 0) return false;
      lenis.scrollTo(heroTop, { immediate: true });
      return true;
    };
    // `lenis.resize()` prima di leggere: e' lui che rimisura i limiti dello
    // scroll sul DOM appaginato, altrimenti si leggerebbe il massimo vecchio
    // (il solo preloader) e lo zero sarebbe fuori bersaglio.
    lenis.resize();
    if (settle()) return;

    // Si riprova per qualche frame e poi su un timeout: in sviluppo React
    // monta due volte (StrictMode) e i font possono arrivare dopo, quindi la
    // sezione puo' avere la sua altezza definitiva solo piu' tardi.
    //
    // Lo stato dei tentativi vive in una REF, non in una variabile del
    // montaggio. In StrictMode il primo effetto viene ripulito e il secondo
    // rimontato: con una variabile locale, il cleanup cancellerebbe i frame
    // appena schedulati e il secondo mount ripartirebbe da `done = false`
    // senza sapere che l'altro aveva gia' concluso. Con la ref il lavoro e'
    // uno solo ed e' visibile a entrambi i montaggi.
    doneRef.current = false;
    const attempt = () => {
      if (doneRef.current) return;
      doneRef.current = settle();
    };
    const frames = [
      window.requestAnimationFrame(attempt),
      window.requestAnimationFrame(attempt),
      window.setTimeout(attempt, 120),
      window.setTimeout(attempt, 400),
    ];
    // Il cleanup annulla SOLO i frame di questo montaggio, e non azzera il
    // flag: annullarli e' obbligatorio (sennon uno arriva quando il
    // componente non c'e' piu'), azzerare il flag no (perche' al rimonto la
    // pagina potrebbe essere ancora da sistemare).
    return () => {
      window.cancelAnimationFrame(frames[0]);
      window.cancelAnimationFrame(frames[1]);
      window.clearTimeout(frames[2]);
      window.clearTimeout(frames[3]);
    };
  }, [lenis]);

  const handleOpenProject = useCallback((index: number) => setActiveProject(index), []);
  const handleCloseProject = useCallback(() => setActiveProject(null), []);

  // IL MODAL «AGGIUNGI IL TUO PROGETTO».
  //
  // `origin` è il rettangolo della card al momento del click, e viene conservato
  // in uno stato invece di essere passato al momento del render: se il rect
  // arrivasse già calcolato nel JSX, al secondo render del dialog il pannello
  // ripartirebbe da una card che nel frattempo si è mossa con lo strip, e il
  // FLIP mostrerebbe uno stacco. Qui si congela il rettangolo del click e si
  // usa quello per tutta l'apertura e la chiusura.
  const [addProjectOrigin, setAddProjectOrigin] = useState<DOMRect | null>(null);
  const [isAddProjectOpen, setIsAddProjectOpen] = useState(false);
  const handleOpenAddProject = useCallback((origin: DOMRect | null) => {
    setAddProjectOrigin(origin);
    setIsAddProjectOpen(true);
  }, []);
  const handleCloseAddProject = useCallback(() => setIsAddProjectOpen(false), []);

  // La card «+» chiama una funzione globale e non conosce il modal: il ponte è
  // `addProjectControl`, ed è registrato qui perché questo è l'unico posto che
  // sa quando il dialog può esistere. Il cleanup allo smontamento evita che un
  // opener punti a un componente già smontato — condizione che su una rotta con
  // HMR si verifica ed è la ragione per cui lo stub esisteva separato.
  useEffect(() => {
    registerAddProjectModal(handleOpenAddProject);
    return () => clearAddProjectModal();
  }, [handleOpenAddProject]);

  // Il marchio dell'header, che quando e' a posto e' lo stesso ritratto dell'hero,
  // torna alla prima pagina. Lo scroll lo sa fare solo chi possiede Lenis, quindi
  // e' la pagina a pubblicarlo e l'header a chiamarlo.
  //
  // Con un DIALOG APERTO il click sul marchio deve prima richiuderlo, altrimenti
  // non torna da nessuna parte: `lockScroll('modal')` tiene Lenis fermo e
  // `lenis.scrollTo` è un no-op finché è stopped (Lenis: `isStopped → return`).
  // L'unico posto che sa dei dialog è qui (dopo che entrambi gli stati esistono),
  // quindi è qui che si chiudono — senza duplicare la logica di navigazione, che
  // resta `lenis.scrollTo` sotto.
  //
  // `unlockScroll('modal')` va chiamato in modo SINCRONO prima dello scrollTo:
  // lo smontaggio del dialog (e il suo `unlockScroll`) arriva solo a fine
  // animazione di uscita, e nel frattempo lo scroll resterebbe bloccato. È
  // idempotente, quindi il richiamo successivo del dialog è innocuo.
  useEffect(() => {
    registerHeroNavigation(() => {
      if (activeProject !== null) {
        unlockScroll('modal');
        setActiveProject(null);
      }
      if (isAddProjectOpen) {
        // Stessa logica, ma il dialog di aggiunta ha una sua animazione di
        // uscita (requestClose): qui si sblocca subito e lo scroll alla hero
        // parte mentre il pannello rientra, come nel caso ProjectModal.
        unlockScroll('modal');
        closeAddProjectModal();
      }
      lenis.scrollTo(readSceneTop('hero'), { immediate: reducedMotion });
    });
    return clearHeroNavigation;
  }, [lenis, activeProject, isAddProjectOpen, setActiveProject]);

  // Coppia geografica: entra sull'ingresso dell'Hero e resta per tutta la pagina,
  // Works e Transmission incluse: e' l'unico riferimento geografico del sito,
  // quindi non ha senso farla sparire.
  //
  // L'opacita' NON e' piu' una funzione dello scroll. Prima lo era, ancorata a
  // `heroTop - lead`, e a scroll 0 — la posizione di riposo dopo il preloader e
  // il punto in cui il magnete riporta la pagina al ritorno dalla Works — dava 0:
  // le coordinate sparivano al ritorno dalla sezione lavori mentre titolo e
  // sottotitolo restavano, perche' quelli vivono in un contenitore `fixed` e non
  // dipendono dalla posizione. Era la stessa causa dell'avatar che spariva, e
  // la correzione e' la stessa: la visibilita' la decide lo STATO dell'ingresso
  // (`heroReady`), non la quota di pagina.
  const geoOpacity = useTransform([scrollY, heroReady], ([, ready]) => ready);

  // Telemetria: un solo elemento, nessun fade. Una sola etichetta accompagna
  // tutta la discesa nella nebulosa — VIA LATTEA — mentre le cifre scorrono;
  // i cambi di etichetta stanno agli spigoli di sezione e restano secchi: due
  // span sovrapposti con opacita' complementari si leggevano come un fade.
  // Stessa sorgente del blocco geografico — lo stato dell'ingresso — per lo
  // stesso motivo e con le stesse conseguenze al ritorno dalla Works.
  const telemetryOpacity = useTransform([scrollY, heroReady], ([, ready]) => ready);
  // I numeri si interpolano scrivendo direttamente textContent: un setState per
  // frame farebbe un render di React a ogni frame dello scroll, e qui il valore
  // cambia a ogni pixel.
  const telemetryLineRef = useRef<HTMLSpanElement>(null);
  const telemetryBoundsRef = useRef<TelemetryBounds | null>(null);

  // Misura i confini delle sezioni con getBoundingClientRect, nello stesso
  // sistema di coordinate dello scroll della pagina. Ricalcola a ogni resize
  // e all'avvio, dopo che il DOM è stato committato.
  useEffect(() => {
    const measure = () => {
      const bounds = measureTelemetryBounds();
      telemetryBoundsRef.current = bounds;
      checkBoundsConsistency(bounds);
    };
    measure();
    window.addEventListener('resize', measure);
    void document.fonts?.ready.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Espone una funzione di debug in sviluppo: tabella confini + telemetria
  // per un elenco di scrollY, senza eseguire il browser.
  if (import.meta.env.DEV) {
    window.__telemetryDebug = (scrollYs: number[]) => {
      if (!telemetryBoundsRef.current) return null;
      return telemetryDebug(scrollYs, telemetryBoundsRef.current);
    };
  }
  // Si ascolta `scrollY` per avere la posizione corrente in chiaro: la fase
  // I numeri scorrono in continua progressione sulla pagina: i nodi numerici
  // (galassia, terra, Oort) stanno alle loro soglie di sezione — nebula,
  // works, metodo — e tra di essi i valori scendono a ogni pixel. Le etichette
  // restano fisse per sezione: il percorso non cambia, i dati sì. Nessun lerp
  // locale né valori ammortizzati: una funzione di `value` per tutto il tratto,
  // con le soglie determinate dai bordi delle scene.
  useMotionValueEvent(scrollY, 'change', (value) => {
    const node = telemetryLineRef.current;
    if (!node) return;

    const bounds = telemetryBoundsRef.current;
    if (!bounds) return;

    if (bounds.contactTop > 0 && value >= bounds.contactTop) {
      node.textContent = `[${CONTACT_LABEL}]`;
      return;
    }

    const result = telemetryFor(value, bounds);
    if (result.label === 'CONTACT') {
      node.textContent = `[${CONTACT_LABEL}]`;
      return;
    }
    node.textContent = `[${result.label} - ${result.ra.toFixed(4)}, ${result.dec.toFixed(4)}]`;
  });

  // Lo scroll è libero: la coda lunga è l'unica cosa che fa posare il foglio,
  // come nel riferimento (planetono.space), dove `new Lenis({ lerp: .075 })`
  // e basta, senza handler su virtual-scroll, senza rifiuto del delta, senza
  // Snap. Tutte le scene, canvas fisso incluso, leggono la stessa MotionValue
  // e vengono aggiornate dall'unico RAF del provider.

  return (
    <div className="w-full bg-canvas">
      {/* L'header della homepage. Con il modal dei progetti aperto (z-[70])
          la fascia deve restare visibile SOPRA il case study, esattamente
          come in homepage: per questo il suo z-index sale a z-[80]. Un
          secondo Header dentro il modal era stato provato ed è stato
          scartato — duplicava `data-logo-target` (la FLIP del marchio
          volante punterebbe al target sbagliato) e metteva un `position:
          fixed` dentro un container `overflow-y-auto`, dove non risponde
          più al viewport. Un solo header, un solo contesto. */}
      <Header activeSection={activeStage} overlay={activeProject !== null} />

      {/* Marchio volante e orchestratore, qui subito dopo l'header e prima di
          tutto il resto. Lo stesso posto che occupa #portrait-logo-layer: un
          nodo che attraversa la pagina non puo' vivere dentro una sezione con
          transform o overflow, perche' quelli lo trasformerebbero insieme a
          lui invece di restare fermi.

          L'ordine conta solo per la lettura del DOM: l'header e' z-50, il
          layer del marchio z-60, quindi il nome viaggia SOPRA la fascia e non
          dietro il suo sfondo opaco. */}
      <LogoLayer />
      <EntrySequence />

      <ParticleNebulaCanvas />

      <main>
        {/* Il preloader occupa ancora una viewport nel flusso, come prima: e' la
            sezione che il Passo 7 rimuoverà dal DOM a fine sequenza. Finché
            resta, il suo offset è ciò che tiene l'hero a una viewport da zero,
            e i trigger delle sezioni successive continuano a misurarlo senza
            cambiare nulla. */}
        <section
          data-scene="preloader"
          className="relative z-10 h-screen w-full overflow-hidden bg-transparent"
        >
          {/* Nessun `onEnter`: la sequenza si avvia quando lo stato passa a
              `entering`, e lo stato lo imposta il click del pulsante dentro
              PreloaderScene. Un secondo canale di avvio sarebbe una seconda
              fonte di verita' su quando la sequenza parte. */}
          <PreloaderScene />
        </section>

        {/* Il secondo viewport contiene esclusivamente l'SVG e il suo reveal pulito.
            NESSUN z-index su questa sezione, ed e' deliberato: `relative z-10`
            creerebbe uno stacking context che sigilla l'intero hero sotto
            l'header (z-50), e il ritratto che diventa marchio non potrebbe mai
            arrivare nella fascia dell'header senza finire dietro al suo sfondo
            opaco. Tolto lo z-index, i figli competono al livello radice e il
            ritratto puo' alzarsi a z-60 quando e' ormai un logo. Il contenitore
            del ritratto e' gia' `fixed inset-0` e la sezione non ha transform,
            quindi il suo `overflow-hidden` non clippa nulla. */}
        <section
          data-scene="hero"
          className="relative h-screen w-full overflow-hidden bg-transparent"
        >
          <HeroScene scrollY={scrollY} />
        </section>

        {/* Un solo viewport di esperienza: dalla sagoma stabile al Works la camera
            percorre Z e tutto il movimento dipende 1:1 dai pixel di scroll. */}
        <section
          data-scene="nebula"
          className="relative z-10 h-screen w-full overflow-hidden bg-transparent"
        >
          <NebulaScene scrollY={scrollY} />
        </section>

        <TrustStrip />

        {/* CHI SONO: la sezione che spiega chi c'è prima di mostrare i lavori.
            Vive fra la dissolvenza e la Works perche' e' l'ordine in cui si
            legge: prima la persona, poi le cose che ha fatto.

            `min-h-screen` e non `h-screen`: sotto `md` le due colonne si
            impilano e il contenuto supera una viewport, e una sezione fissa
            taglierebbe la scheda missione. La Works, che invece ha una timeline
            calcolata in px, continua a dichiarare la propria altezza.

            La sezione è l'UNICO stop magnetico attivo del sito: in
            SmoothScrollProvider, Snap la registra con `align: 'start'`, cioè
            scrollY = aboutTop — il bordo superiore della sezione sul bordo
            della viewport. È l'istante in cui la card (sticky su
            `--about-card-stick`, che è l'offset dell'h2 dentro la section) è
            esattamente al filo della «P» di «Progetto» e la sua entrata è
            appena finita: il magnete posa lì la lettura, e oltre i 240px lo
            scroll torna libero. Il blocco resta appoggiato in alto
            (`justify-start`) sotto l'header. Il py di AboutScene e' sceso a lg:
            con py-28 il blocco serviva 838px e a 720-810px di altezza reale
            sforava: sezione appoggiata in alto, ultima riga su IPERURANIO.

            `overflow-x-clip` e NON `overflow-hidden`: la scheda missione è
            `lg:sticky lg:top-24`, e un ancestor con `overflow: hidden` farebbe
            della section lo scroll container del posizionamento. Poiché la
            section stessa non scorre dentro i suoi bordi, lo sticky si
            aggancerebbe a un contenitore che non si muove mai e la card non
            resterebbe mai ferma sotto l'header. `overflow-x: clip` taglia lo
            stesso asse X (nessuna comparsa di scrollbar orizzontale se un
            paragrafo sfora) ma NON crea uno scroll container, quindi l'asse Y
            resta `visible` e lo sticky dell'antenato più vicino è il viewport.
            Il taglio di sicurezza è comunque anche su `body` in index.css.
        */}
        <section
          data-scene="about"
          className="relative z-10 flex min-h-screen w-full flex-col justify-start overflow-x-clip bg-transparent pt-24 pb-2"
        >
          <AboutScene scrollY={scrollY} />
        </section>

        {/* La Works contiene quattro fasi consecutive: la NASCITA (lo strip
            e' fermo a birthOffset e la card 1 arriva da sola al centro), la
            CORSA (lo strip avanza di uno step per ogni card che atterra, a
            velocita' costante), la SALITA (lo strip e' fermo a `travel`: le
            card salgono e NON cambiano la loro posizione orizzontale, la scena
            sale di un viewport) e lo SBLOCCO, in cui la Works esce tagliata
            dal bordo superiore e la sezione successiva sale dal basso.
            L'altezza NON e' un multiplo di viewport: e' la somma dei quattro
            tratti in px, calcolata in JS dalla striscia reale (ProjectsScene,
            RACE_SPAN_RATIO / RISE_SPAN_RATIO), perche' i tratti sono definiti
            in px e solo in px possono stare nello spazio giusto. Qui h-[300vh]
            e' solo il fallback del primo paint, prima che la misura sia
            disponibile.
            I marcatori data-snap restano posizionati in px da ProjectsScene
            (works-start è l'ingresso in Works, works-raced il punto in cui
            tutte e sei le card sono a fuoco — a birthSpan + raceSpan, non a
            raceSpan: la corsa non parte da worksTop). Entrambi leggono gli
            stessi numeri della corsa, quindi non possono divergere per
            costruzione. Oggi sono INERTI: l'unico stop registrato in
            SmoothScrollProvider è la Chi sono, e da questa sezione in avanti
            lo scroll è libero — riattivarli sarebbe un altro lavoro.
            Questa sezione non sa nulla di quella dopo: calcola solo il proprio
            offsetTop e la propria altezza, quindi aggiungere una sezione fra
            Works e Let's Build non ne cambia il comportamento. */}
        <section
          data-scene="works"
          className="relative z-10 h-[300vh] w-full overflow-hidden bg-transparent"
        >
          <div aria-hidden="true" data-snap="works-start" className="absolute left-0 top-0 h-0 w-0" />
          <div aria-hidden="true" data-snap="works-raced" className="absolute left-0 top-0 h-0 w-0" />
          <ProjectsScene
            projects={projects}
            onOpenProject={handleOpenProject}
            scrollY={scrollY}
          />
        </section>

        {/* IL MIO METODO: fra la Works e Let's Build, che è dove sta la
            promessa ("quattro tappe") e la sua prova (la sezione che la
            realizza). Anche qui nessun marker: la sezione aggancia dal bordo
            superiore, e il tracciato del razzo è governato dal suo proprio
            scroll, non da uno stop. */}
        <section
          data-scene="method"
          className="relative z-10 min-h-screen w-full overflow-x-clip bg-transparent pt-24"
        >
          <MethodScene scrollY={scrollY} />
        </section>

        <section
          data-scene="contact"
          className="relative z-10 min-h-screen w-full overflow-x-clip bg-transparent pt-24"
        >
          <ContactScene scrollY={scrollY} />
        </section>
      </main>

      {/* Unica indicazione di sezione: la coppia geografica. Niente piu'
          [00 // PRELOADER] / [01 // HERO] / [02 // NEBULA] ne contatori. */}
      <motion.div
        style={{ opacity: geoOpacity }}
        data-anchor="geo"
        className="pointer-events-none fixed right-[var(--page-gutter)] top-[112px] z-50 hidden text-right font-display text-micro font-normal leading-[1.4] tracking-widest text-ink md:block"
        aria-hidden="true"
      >
        <div data-coord="milano">{COORD_MILANO}</div>
        <div data-coord="potenza">{COORD_POTENZA}</div>
      </motion.div>
      {/* Telemetria: stessa grammatica del blocco in alto a destra, ma in basso a
          sinistra e allineata alla base degli hint (bottom-10, come loro).
          Un solo <span>: le cifre scorrono in continuo e l'etichetta si
          sostituisce una volta sola a meta' percorso, senza dissolvenze.

          `var(--page-gutter)` e non un numero: telemetria, blocco geografico e
          marchio dell'header stanno sulla stessa griglia, e solo se il valore
          e' uno solo restano allineati. Sotto md questo blocco e' hidden, ma il
          filo dichiarato in index.css vale comunque per il marchio. */}
      <motion.div
        style={{ opacity: telemetryOpacity }}
        data-anchor="telemetry"
        className="pointer-events-none fixed bottom-10 left-[var(--page-gutter)] z-50 hidden whitespace-nowrap font-display text-micro font-normal leading-[1.4] tracking-widest text-ink md:block"
        aria-hidden="true"
      >
        <span ref={telemetryLineRef} data-coord="via-lattea">{COORD_VIA_LATTEA}</span>
      </motion.div>
      <AnimatePresence>
        {/* La guardia sull'indice serve perché l'array dei progetti non è più
            una costante: se Sanity restituisce meno voci di quelle che la Works
            ha mostrato, l'indice salvato potrebbe non esistere più, e
            `projects[i]` undefined farebbe esplodere il render del modal. In
            quel caso non si apre nulla. */}
        {activeProject !== null && projects[activeProject] && (
          <ProjectModal project={projects[activeProject]} onClose={handleCloseProject} />
        )}
      </AnimatePresence>
      {/* Il modal «Aggiungi il tuo progetto». Va in un `AnimatePresence` suo e
          non dentro quello dei progetti: i due dialog non possono coesistere
          (l'uno occupa lo schermo con il form, l'altro mostra un case study),
          e metterli nello stesso contenitore farebbe uscire l'uno quando si
          apre l'altro. */}
      {/* Il modal «Aggiungi il tuo progetto». NON è dentro un
          `AnimatePresence`: la sua chiusura la guida il componente stesso, che
          si chiude con una contrazione uniforme dal centro e solo alla fine
          avvisa il genitore di potersi smontare. Se lo smontaggio fosse di
          AnimatePresence il pannello verrebbe tolto dall'albero al primo frame
          e l'uscita non si vedrebbe — ed è esattamente quello che è successo
          con `exit` più `useAnimationControls` (misurato: né ESC né il
          bottone chiudevano). */}
      {isAddProjectOpen && (
        <AddProjectModal
          origin={addProjectOrigin}
          onClose={handleCloseAddProject}
        />
      )}

      {/* IL RETICOLO. Ultimo figlio della pagina, e non per caso: il suo `z` e'
          il piu' alto e il suo `pointer-events` e' `none`, quindi non disturba
          nessuno — ma resta un fatto dichiarato: se un overlay futuro volesse
          passargli sopra, deve sapere che il reticolo e' li e non altrove. */}
      <ReticleCursor />
    </div>
  );
}
