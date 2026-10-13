import type { Project } from '@/data/projects';
import { ArrowUpRight } from 'lucide-react';
import KineticText from './KineticText';
import { reactAvatar } from '@/lib/avatarReactions';

interface ProjectCardProps {
  project: Project;
  index: number;
  onOpen: () => void;
}

// Card presentabili, in formato VERTICALE 3:4 (larghezza guida l'altezza via
// aspect-ratio impostato dal wrapper in ProjectsScene). L'entrata è
// scroll-driven e gestita dal wrapper genitore: qui vivono solo i contenuti.
export default function ProjectCard({ project, onOpen }: ProjectCardProps) {
  return (
    <div
      // `data-reticle-label`: la micro-label del cursore su questa card. Vive
      // qui e non in un foglio di stile perche' e' contenuto, non stile — e il
      // reticolo la legge con `closest`, quindi dichiararla sull'elemento che
      // si clicca e' l'unico modo che resti vero anche se la card cambia
      // aspetto. `[ESPLORA]` e non `[VAI]`: la card non porta da nessuna
      // parte, apre il case study, ed e' quello che il testo dice gia' in
      // fondo.
      data-reticle-label="ESPLORA"
      // `data-reticle-plain`: la card resta un bersaglio per il reticolo ma non
      // viene incorniciata. Con sei card in fila, la cornice cadrebbe attorno al
      // riquadro intero invece che attorno al punto, e su un bordo che c'e' gia'
      // il segnale «qui puoi premere» diventa rumore. La label `[ESPLORA]` segue
      // la stessa sorte: ripeterebbe la cornice a parole.
      data-reticle-plain=""
      // Le STELLINE stanno sul click della card intera, non solo sul bottone in
      // fondo: la card e' cliccabile per tutta la sua superficie, e reagire solo
      // al bottone direbbe che il resto non e' un bersaglio mentre lo e'. Il
      // bottone chiama `onOpen` e ferma la propagazione, quindi senza questa
      // riga reagirebbe due volte — e con la regola del timer, due volte vuol
      // dire un allungamento invece di una reazione sola.
      onClick={() => {
        reactAvatar('stars');
        onOpen();
      }}
      // `works-card`: il bordo giallo qui e' il solo `:hover`, in `index.css`.
      // La classe `is-lit` che `ProjectsScene` mette all'atterraggio resta
      // solo per le card del metodo: su sei card in fila l'accensione
      // d'arrivata, sommata sei volte, diventerebbe uno stato permanente e il
      // giallo smetterebbe di dire «questa e' interattiva».
      className="works-card grid-wireframe bg-dark-green p-4 md:p-5 flex flex-col gap-2.5 cursor-pointer hover:bg-dark-green transition-colors h-full overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 font-display text-[9px] tracking-widest text-swiss-pink shrink-0">
        <span>[{project.code}]</span>
        <span className="truncate">[{project.year}]</span>
      </div>

      {/* KineticText con `wrap` spezza il titolo sulle SPAZIE, mai dentro una
          parola: la riga più lunga diventa la parola più lunga (CHROMATIC,
          ~5.9em) e il titolo lungo finisce su due righe invece di essere
          ritagliato ai bordi. Il min-content del titolo è quindi la parola,
          non l'intera riga, e l'overflow-hidden resta solo come rete di
          sicurezza per la parola sola che non ci sta mai.
          La misura è la classe .works-card-title, che legge la LARGHEZZA DELLA
          CARD invece di un breakpoint dello schermo, così il rapporto fra
          titolo e card è costante a ogni viewport. Il fattore è 0.1296
          (×1.5 sul 0.0864 precedente, richiesta del 10/2026): a 300px di card
          ne fa 38.9px e il titolo più lungo occupa due righe (~70px con
          leading 0.9) entro i ~258px utili. La riga in più la assorbe il
          brief, che ha flex-1 e min-h-0. */}
      <KineticText
        as="h3"
        wrap
        className="works-card-title font-display font-black leading-[0.9] tracking-tighter text-accent cursor-pointer"
      >
        {project.title}
      </KineticText>

      {/* In card verticale il respiro verticale è la risorsa scarsa: i tag
          scendono a una riga sola e il brief accorcia, così la gerarchia resta
          leggibile senza far crescere la card oltre il suo aspect. */}
      <div className="flex flex-wrap gap-1 shrink-0">
        {project.tags.map((tag) => (
          <span key={tag} className="font-display text-[9px] border border-swiss-pink/40 px-1.5 py-0.5 text-swiss-pink">
            [{tag}]
          </span>
        ))}
      </div>

      <div className="bg-dark-green px-3 py-2 inline-block self-start shrink-0">
        <span className="font-display text-sm font-bold tracking-wider text-swiss-pink">
          {project.kpi}
        </span>
      </div>

      <p className="font-display font-normal text-[15.6px] leading-[1.5] tracking-tighter text-swiss-pink md:text-[18.2px] flex-1 min-h-0 overflow-hidden">
        {project.brief}
      </p>

      {/* `stopPropagation` ferma l'evento prima che arrivi alla card, e quindi
          anche la sua reazione: il click sul bottone non deve far reagire il
          viso due volte. Lo stesso gesto arriva al bus una volta sola, dal
          bottone. */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          reactAvatar('stars');
          onOpen();
        }}
        className="group/btn flex items-center gap-1 font-display text-[10px] tracking-widest text-swiss-pink hover:bg-swiss-pink hover:text-dark-green transition-colors self-start shrink-0"
      >
        [ESPLORA IL CASO
        <ArrowUpRight className="w-3 h-3 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
        ]
      </button>
    </div>
  );
}
