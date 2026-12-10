import { motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Project } from '@/data/projects';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';
import { capTransition, reducedMotion } from '@/lib/motionPreference';
import KineticText from './KineticText';
import ProjectGallery from './ProjectGallery';

interface ProjectModalProps {
  project: Project;
  onClose: () => void;
}

// UN CAMPO CHE MANCA NON LASCIA ORFANI. La riga (etichetta + valore) esiste
// solo se il valore c'è: una riga con la sola etichetta è rumore, e i
// progetti arrivano da Sanity dove un campo può non essere scritto. Vale per
// le righe della scheda, per la dichiarazione, per i tag, per il kpi e per
// l'intero blocco galleria/metriche.
const has = (value: unknown): boolean => {
  if (Array.isArray(value)) return value.length > 0;
  if (value === null || value === undefined) return false;
  return String(value).trim() !== '';
};

// La dichiarazione è testo lungo: i doppi a capo (\n\n) diventano paragrafi e
// nessun paragrafo supera la misura di lettura (65ch). Un singolo a capo
// dentro un paragrafo è testo e resta com'è.
const paragraphs = (text: string): string[] =>
  text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

// Contatore della galleria: `01 / 03`, due cifre come i codici dei progetti.
const pad2 = (value: number) => String(value).padStart(2, '0');

export default function ProjectModal({ project, onClose }: ProjectModalProps) {
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  // IL BLOCCO DELLO SCROLL. Con il case study aperto la pagina sotto deve
  // restare ferma: senza, Lenis continua a muovere lo sfondo e la barra
  // sticky (`top-24`) perde il suo riferimento — il contenuto modale e la
  // pagina di sotto scrollerebbero su due assi diversi. Stesso meccanismo
  // di `AddProjectModal`: maschera overflow del body + compensazione
  // scrollbar, così lo scroll interno del container è l'unico asse.
  useEffect(() => {
    lockScroll('modal');
    return () => unlockScroll('modal');
  }, []);

  // LA GALLERIA «A SCROLL»: contatore e frecce scrollano il contenitore che
  // C'È, quello del case study. Nessuno stato ricostruisce la griglia: le
  // immagini sono le stesse in ogni render, con lo stesso markup. `galleryIndex`
  // serve solo al testo del contatore e all'abilitazione dei pulsanti.
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRefs = useRef<Array<HTMLDivElement | null>>([]);
  // Passo di scorrimento = riga. Le immagini sulla stessa riga condividono il
  // bordo superiore, quindi si scorre e si conta per riga, non per immagine.
  const [galleryRows, setGalleryRows] = useState<number[]>([0]);
  const [galleryStep, setGalleryStep] = useState(0);
  const [galleryVisible, setGalleryVisible] = useState(false);
  const galleryWrapRef = useRef<HTMLDivElement>(null);
  const galleryTotal = project.galleryImages.length;

  // Quale immagine è «in testa»: quella il cui bordo superiore è più vicino a
  // quello del container. Letta su rAF allo scroll, e scritta in stato SOLO se
  // è cambiata — un contatore che non cambia non deve ri-renderizzare nulla.
  // La misura va rifatta OGNI volta che la galleria viene disposta (onLayout
  // di ProjectGallery), non solo al mount: al mount le celle non esistono ancora.
  const measureGallery = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const containerTop = container.getBoundingClientRect().top;
    const tops = imageRefs.current.map((el) =>
      el ? Math.round(el.getBoundingClientRect().top) : null,
    );
    // Inizio di ogni riga: primo elemento con un bordo superiore diverso dal precedente.
    const starts: number[] = [];
    let lastTop: number | null = null;
    tops.forEach((top, index) => {
      if (top === null) return;
      if (lastTop === null || Math.abs(top - lastTop) > 2) {
        starts.push(index);
        lastTop = top;
      }
    });
    if (starts.length === 0) return;
    let best = 0;
    let bestDistance = Infinity;
    starts.forEach((index, row) => {
      const distance = Math.abs((tops[index] ?? 0) - containerTop);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = row;
      }
    });
    setGalleryRows((prev) =>
      prev.length === starts.length && prev.every((v, i) => v === starts[i]) ? prev : starts,
    );
    setGalleryStep(best);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let frame = 0;
    const run = () => {
      frame = 0;
      measureGallery();
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(run);
    };
    container.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [measureGallery]);

  // I controlli della galleria hanno senso solo mentre la galleria è in vista.
  useEffect(() => {
    const wrap = galleryWrapRef.current;
    const root = containerRef.current;
    if (!wrap || !root) return;
    const observer = new IntersectionObserver(
      ([entry]) => setGalleryVisible(entry.isIntersecting),
      { root, threshold: 0 },
    );
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [galleryTotal]);

  // Un passo = una riga. Il bersaglio è il primo elemento della riga successiva
  // (o precedente), portato in testa al container.
  const stepGallery = (direction: 1 | -1) => {
    const target = direction === 1 ? galleryRows[galleryStep + 1] : galleryRows[galleryStep - 1];
    if (target === undefined) return;
    scrollToImage(target);
  };

  // Le frecce portano l'immagine bersaglio al bordo del container. Con
  // reduced motion lo spostamento è istantaneo: anche uno scorrimento morbido
  // è un moto, e qui l'informazione è DOVE siamo, non come ci arriviamo.
  const scrollToImage = (index: number) => {
    const image = imageRefs.current[index];
    if (!image) return;
    image.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  // FRECCE DA TASTIERA SULLA GALLERIA. Le frecce chiamano lo stesso
  // scrollToImage delle frecce a schermo: fuori range è inoffensivo
  // (scrollToImage ritorna se imageRefs.current[index] non esiste), e il
  // clamp evita comunque di invocarlo con indici fuori dalla galleria.
  // Il listener è su window SOLO col modal aperto (questo componente è
  // montato solo quando c'è un case study aperto).
  //
  // Il listener legge stepGallery da un ref: la funzione cambia a ogni render
  // (dipende dalla riga corrente), e metterla fra le dipendenze staccava e
  // riattaccava il listener a ogni passo della galleria.
  const stepGalleryRef = useRef(stepGallery);
  stepGalleryRef.current = stepGallery;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      // Non rubare le scorciatoie del browser (Cmd/Ctrl+Freccia = word jump).
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      stepGalleryRef.current(delta > 0 ? 1 : -1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={capTransition(0.4)}
      // data-lenis-prevent: lo scroll interno della scheda resta nativo e non
      // viene né intercettato da Lenis né impaginato dal paging.
      data-lenis-prevent
      // `pt-24`: l'header della homepage (z-[80], fixed, h-24) resta visibile
      // SOPRA questo modal (z-[70]) — vedi `overlay` in App.tsx. Il padding
      // lascia la fascia libera sotto di esso.
      //
      // LA BARRA NON È STICKY. Prima era `sticky top-24` dentro un container
      // con `pt-24`, ma lo sticky si aggancia rispetto al bordo del CONTENUTO
      // (sotto il padding) e non al bordo del container: la barra finiva a
      // 96+96=192px, con 96px di fascia vuota fra l'header e il pulsante
      // (misurato in Chrome: top:96 → 192px, top:0 → 96px). E un elemento
      // sticky con padding del genitore cambia comportamento fra i browser.
      // Qui la barra è un FRATELLO fisso del blocco scrollabile: occupa il
      // suo posto per costruzione, sotto l'header e sopra il contenuto, senza
      // che nessuno scroll possa spostarlo o scoprirlo.
      //
      // `bg-dark-green`: lo sfondo del case study è il viola scuro (#640E46)
      // dei pulsanti e delle card, non il magenta del canvas.
      className="fixed inset-0 z-[70] bg-dark-green pt-24 flex flex-col"
    >
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={capTransition(0.4, 0.1)}
        className="shrink-0 bg-dark-green px-4 md:px-8 py-4 flex items-center justify-between"
      >
        {/* Pulsante SECONDARIO del sistema `.btn`: ghost con parentesi, testo
            text-primary, bordo strong, hover a feedback verde (accent-action).
            Stessa grammatica `[label ←]` perché è un'uscita. È L'UNICA uscita
            visiva: la X è stata tolta (due pulsanti per la stessa azione, uno
            dei quali minuscolo e senza testo). `.btn` porta già
            min-height 44px. */}
        <button
          onClick={onClose}
          className="btn btn--secondary group gap-2 px-4"
        >
          <ArrowLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
          [TORNA AI PROGETTI]
        </button>

        {/* Navigazione della galleria nella barra superiore: sempre visibile,
            fuori dall'area che scorre, quindi non lascia nulla sotto. */}
        {galleryRows.length > 1 && galleryVisible && (
          <div className="flex items-center gap-3">
            <span className="text-label text-swiss-pink hidden md:inline">[GALLERIA]</span>
            <span className="text-label text-swiss-pink tabular-nums">
              {pad2(galleryStep + 1)} / {pad2(galleryRows.length)}
            </span>
            <button
              type="button"
              onClick={() => stepGallery(-1)}
              disabled={galleryStep <= 0}
              aria-label="Riga precedente"
              className="btn btn--secondary px-3"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => stepGallery(1)}
              disabled={galleryStep >= galleryRows.length - 1}
              aria-label="Riga successiva"
              className="btn btn--secondary px-3"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </motion.div>

      {/* L'unico blocco scrollabile: la barra sopra non si muove, il
          contenuto scorre sotto di essa. `data-lenis-prevent` vive qui perché
          è la superficie che riceve i wheel event — senza, Lenis
          intercetterebbe lo scroll del case study. */}
      <div ref={containerRef} data-lenis-prevent className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 md:px-8 py-8 md:py-16">
        <div className="grid-master mb-8 md:mb-12">
          <div className="col-span-4 md:col-span-12 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <div className="text-label text-swiss-pink mb-2">
                {project.year}
              </div>
              <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={capTransition(0.6, 0.15)}>
                <KineticText as="h1" className="text-modal-title font-display font-black leading-[0.85] tracking-tighter text-accent cursor-pointer">
                  {project.title}
                </KineticText>
              </motion.div>
            </div>
            {/* Il kpi è opzionale: senza testo non c'è la scatola (nessun
                rettangolo vuoto con dentro niente). */}
            {has(project.kpi) && (
              <div className="bg-canvas px-5 py-4 inline-block self-start md:self-end">
                <span className="font-display text-body font-bold tracking-wider text-swiss-pink">{project.kpi}</span>
              </div>
            )}
          </div>
        </div>

        <div className="grid-master mb-12 md:mb-16">
          {[
            { label: 'CLIENTE', value: project.client },
            { label: 'RUOLO', value: project.role },
            { label: 'TEMPISTICA', value: project.timeline },
            { label: 'CONSEGNE', value: project.deliverables.join(', ') },
          ]
            // Il campo mancante non produce riga: nessun orfano con la sola
            // etichetta (vedi `has`).
            .filter((row) => has(row.value))
            .map((row, i) => (
            <motion.div key={row.label} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={capTransition(0.5, 0.2 + i * 0.08)}
              className="col-span-4 md:col-span-12 grid grid-cols-2 md:grid-cols-12 gap-4 border-b border-swiss-pink/20 py-4">
              <span className="col-span-1 md:col-span-2 text-label text-swiss-pink">{row.label}:</span>
              <span className="col-span-1 md:col-span-10 font-display text-body text-swiss-pink [overflow-wrap:anywhere]">{row.value}</span>
            </motion.div>
          ))}
        </div>

        {/* LA DICHIARAZIONE È UNA RIGA DELLA TABELLA, non una colonna a sé
            accanto ai tag. Stessa griglia 2/10 delle righe sopra (etichetta in
            due colonne, contenuto in dieci), perché è la stessa grammatica: chi
            ha letto CLIENTE: sa dove mettere l'occhio anche qui. La misura del
            testo si ferma a 65ch e i doppi a capo diventano paragrafi. */}
        <div className="grid-master mb-12 md:mb-16">
          {has(project.strategy) && (
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={capTransition(0.6, 0.3)}
              className="col-span-4 md:col-span-12 grid grid-cols-2 md:grid-cols-12 gap-4 border-b border-swiss-pink/20 py-4">
              <span className="col-span-1 md:col-span-2 text-label text-swiss-pink">
{project.statementLabel || "DICHIARAZIONE DI DIREZIONE ARTISTICA"}
</span>
              <div className="col-span-1 md:col-span-10 max-w-[65ch]">
                {paragraphs(project.strategy).map((paragraph, i) => (
                  <p
                    key={i}
                    className={`font-display text-body-lg leading-relaxed text-swiss-pink [overflow-wrap:anywhere]${i > 0 ? ' mt-4' : ''}`}
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </motion.div>
          )}
          {has(project.tags) && (
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={capTransition(0.6, 0.4)}
              className="col-span-4 md:col-span-12 grid grid-cols-2 md:grid-cols-12 gap-4 border-b border-swiss-pink/20 py-4">
              <span className="col-span-1 md:col-span-2 text-label text-swiss-pink">[TAG]</span>
              <div className="col-span-1 md:col-span-10 flex flex-wrap gap-2">
                {project.tags.map((tag) => (
                  <span key={tag} className="text-micro border border-swiss-pink/40 px-2 py-1 text-swiss-pink">[{tag}]</span>
                ))}
              </div>
            </motion.div>
          )}
        </div>


        {/* LA GALLERIA: il contenuto NON cambia. L'unica aggiunta è la riga
            d'intestazione con contatore `NN / TT` e le due frecce, che
            scrollano il container esistente (scrollIntoView sull'immagine
            bersaglio). Nessun indice governa il render delle immagini — è lo
            stato che controlla SOLO il testo del contatore. */}
        {galleryTotal > 0 && (
          <div className="grid-master mb-12 md:mb-16">
            <div ref={galleryWrapRef} className="col-span-4 md:col-span-12">
              <ProjectGallery items={project.galleryImages} title={project.title} imageRefs={imageRefs} onLayout={measureGallery} />
            </div>
          </div>
        )}


        {/* LE METRICHE. Griglia a colonne auto (auto-fit, min 180px): il
            numero di colonne segue lo spazio disponibile invece di un
            breakpoint, così due o quattro valori lunghi non escono dalla
            loro cella. Il valore è un clamp INLINEO della sola metrica —
            ~96px a 1440px con leading stretto (0.9), proporzionale alla
            larghezza così a 1280px le colonne reggono — e usa lo stesso
            sistema del titolo del modal (font-display black, tracking-tighter,
            giallo). `hyphenate-it` (hyphens: auto + lang="it") spezza le
            parole lunghe col trattino invece di sforare la cella. */}
        {has(project.metrics) && (
          <div className="grid-master mb-12 md:mb-16">
            <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={capTransition(0.6, 0.5)} className="col-span-4 md:col-span-12 bg-canvas p-6 md:p-10">
              <div className="text-label text-swiss-pink mb-6 md:mb-8">[METRICHE]</div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-[var(--sp-8)]">
                {project.metrics.map((m, i) => (
                  <div key={i}>
                    <div className="font-display font-black leading-[0.9] tracking-tighter text-accent hyphenate-it [font-size:clamp(28px,2.8vw,40px)]">{m.value}</div>
                    <div className="text-micro text-swiss-pink mt-3">{m.label}</div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}

        {has(project.liveUrl) && (
        <div className="grid-master">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={capTransition(0.5, 0.6)} className="col-span-4 md:col-span-12 flex justify-center">
            <a href={project.liveUrl} target="_blank" rel="noopener noreferrer"
              className="btn btn--primary group gap-3 px-8 md:px-12 py-4 md:py-5">
              [APRI L'ESPERIENZA LIVE
              <ArrowUpRight className="w-5 h-5 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              ]
            </a>
          </motion.div>
        </div>
        )}
      </div>
    </motion.div>
  );
}

