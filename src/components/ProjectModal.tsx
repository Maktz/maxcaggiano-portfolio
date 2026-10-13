import { motion } from 'framer-motion';
import { useEffect } from 'react';
import type { Project } from '@/data/projects';
import { ArrowLeft, ArrowUpRight, X } from 'lucide-react';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';
import KineticText from './KineticText';

interface ProjectModalProps {
  project: Project;
  onClose: () => void;
}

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

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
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
      // che nessuno scroll possa spostarla o scoprirlo.
      //
      // `bg-dark-green`: lo sfondo del case study è il viola scuro (#640E46)
      // dei pulsanti e delle card, non il magenta del canvas.
      className="fixed inset-0 z-[70] bg-dark-green pt-24 flex flex-col"
    >
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="shrink-0 bg-dark-green px-4 md:px-8 py-4 flex items-center justify-between"
      >
        {/* Pulsante SECONDARIO in stile `TransmissionButton` a colori
            INVERTITI rispetto al fondo viola scuro: dove `TransmissionButton`
            è scuro su chiaro (bg-dark-green + hover:bg-swiss-pink), qui è
            chiaro su scuro (bg-swiss-pink + hover:bg-dark-green). Stessa
            grammatica — mono, tracking largo, bordo swiss-pink, `[label ←]` —
            perché è un'uscita e deve sembrare della stessa famiglia. */}
        <button
          onClick={onClose}
          className="group flex items-center gap-2 bg-swiss-pink text-dark-green font-display text-[10px] md:text-[11px] tracking-widest px-3 py-1.5 hover:bg-dark-green hover:text-swiss-pink border border-swiss-pink transition-colors"
        >
          <ArrowLeft className="w-3 h-3 group-hover:-translate-x-1 transition-transform" />
          [TORNA AI PROGETTI]
        </button>
        <button onClick={onClose} className="text-swiss-pink hover:text-swiss-pink transition-colors">
          <X className="w-5 h-5" />
        </button>
      </motion.div>

      {/* L'unico blocco scrollabile: la barra sopra non si muove, il
          contenuto scorre sotto di essa. `data-lenis-prevent` vive qui perché
          è la superficie che riceve i wheel event — senza, Lenis
          intercetterebbe lo scroll del case study. */}
      <div data-lenis-prevent className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 md:px-8 py-8 md:py-16">
        <div className="grid-master mb-8 md:mb-12">
          <div className="col-span-4 md:col-span-12 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <div className="font-display text-[11px] tracking-widest text-swiss-pink mb-2">
                [{project.code} // {project.year} // {project.client}]
              </div>
              <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6 }}>
                <KineticText as="h1" className="font-display font-black text-5xl md:text-7xl lg:text-8xl leading-[0.85] tracking-tighter text-accent cursor-pointer">
                  {project.title}
                </KineticText>
              </motion.div>
            </div>
            <div className="bg-canvas px-5 py-4 inline-block self-start md:self-end">
              <span className="font-display text-base md:text-lg font-bold tracking-wider text-swiss-pink">{project.kpi}</span>
            </div>
          </div>
        </div>

        <div className="grid-master mb-12 md:mb-16">
          {[
            { label: 'CLIENTE', value: project.client },
            { label: 'RUOLO', value: project.role },
            { label: 'TEMPISTICA', value: project.timeline },
            { label: 'CONSEGNE', value: project.deliverables.join(', ') },
          ].map((row, i) => (
            <motion.div key={row.label} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.08, duration: 0.5 }}
              className="col-span-4 md:col-span-12 grid grid-cols-2 md:grid-cols-12 gap-4 border-b border-swiss-pink/20 py-4">
              <span className="col-span-1 md:col-span-2 font-display text-[10px] md:text-[11px] tracking-widest text-swiss-pink">{row.label}:</span>
              <span className="col-span-1 md:col-span-10 font-display text-xs md:text-sm text-swiss-pink font-bold">{row.value}</span>
            </motion.div>
          ))}
        </div>

        <div className="grid-master mb-12 md:mb-16">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.6 }} className="col-span-4 md:col-span-8">
            <div className="font-display text-[11px] tracking-widest text-swiss-pink mb-4">[DICHIARAZIONE DI DIREZIONE ARTISTICA]</div>
            <p className="font-display text-[26px] md:text-[31.2px] leading-relaxed text-accent">{project.strategy}</p>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.6 }} className="col-span-4 md:col-span-4 md:col-start-9">
            <div className="font-display text-[11px] tracking-widest text-swiss-pink mb-4">[TAG]</div>
            <div className="flex flex-wrap gap-2">
              {project.tags.map((tag) => (
                <span key={tag} className="font-display text-[10px] tracking-widest border border-swiss-pink/40 px-2 py-1 text-swiss-pink">[{tag}]</span>
              ))}
            </div>
          </motion.div>
        </div>

        <div className="grid-master mb-12 md:mb-16">
          <div className="col-span-4 md:col-span-12 font-display text-[11px] tracking-widest text-swiss-pink mb-6">[GALLERIA]</div>
          {project.galleryImages.map((img, i) => (
            <motion.div key={i} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4 + i * 0.15, duration: 0.6 }}
              className={`col-span-4 ${i === 0 ? 'md:col-span-8' : i === 1 ? 'md:col-span-4' : 'md:col-span-12'} grid-wireframe overflow-hidden bg-canvas/30`}>
              <img src={img} alt={`${project.title} visual ${i + 1}`} loading="lazy" className="w-full h-full object-cover aspect-[16/10] md:aspect-auto" />
            </motion.div>
          ))}
        </div>

        <div className="grid-master mb-12 md:mb-16">
          <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.6 }} className="col-span-4 md:col-span-12 bg-canvas p-8 md:p-16">
            <div className="font-display text-[11px] tracking-widest text-swiss-pink mb-6 md:mb-8">[METRICHE]</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
              {project.metrics.map((m, i) => (
                <div key={i}>
                  <div className="font-display font-black text-5xl md:text-7xl lg:text-8xl leading-none tracking-tighter text-accent">{m.value}</div>
                  <div className="font-display text-[10px] md:text-[11px] tracking-widest text-swiss-pink mt-3">{m.label}</div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        <div className="grid-master">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.5 }} className="col-span-4 md:col-span-12 flex justify-center">
            <a href={project.liveUrl} target="_blank" rel="noopener noreferrer"
              className="group flex items-center gap-3 bg-canvas text-swiss-pink font-display text-sm md:text-base tracking-widest px-8 md:px-12 py-4 md:py-5 hover:bg-swiss-pink hover:text-dark-green border border-swiss-pink transition-colors">
              [APRI L'ESPERIENZA LIVE
              <ArrowUpRight className="w-5 h-5 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              ]
            </a>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
