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
  const cover = project.galleryImages.find((item) => item.tipo === 'immagine')?.url;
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
      className="works-card grid-wireframe bg-dark-green p-3 md:p-4 flex flex-col gap-3 cursor-pointer hover:bg-dark-green transition-colors h-full overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 text-micro text-muted shrink-0">
        {/* Il cliente e' gia' detto dal titolo e dalla copertina: in testa va
            il TIPO di lavoro (il primo tag), che e' la cosa che la card non
            dice altrove. Prima il campo cliente di Sanity finiva troncato. */}
        <span className="truncate">{project.tags[0] ?? project.code}</span>
        <span className="shrink-0">{project.year}</span>
      </div>

      {/* LA COPERTINA PRIMA DI TUTTO. In un portfolio il lavoro e' l'immagine,
          e la copertina e' il primo elemento della galleria (in Sanity:
          `mainImage`, messa in testa da mapProject).

          Prende lo spazio che RESTA (flex-1, min-h-0), non una proporzione
          fissa. L'altezza della card la decide ProjectsScene dalla banda
          libera fra gli HUD, quindi e' un vincolo: con una proporzione fissa un
          titolo su due righe spingeva il pulsante fuori dalla card (misurato:
          632px di contenuto in 584 di card). Cosi' e' l'immagine ad
          accorciarsi, con object-cover che ritaglia senza deformare. */}
      <div className="relative w-full min-h-0 flex-1 overflow-hidden bg-canvas">
        {cover ? (
          <img
            src={cover}
            alt={`Copertina del progetto ${project.title}`}
            loading="lazy"
            decoding="async"
            className="works-card-cover absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-micro text-muted">
            [{project.code}]
          </span>
        )}
      </div>

      {/* KineticText con `wrap` spezza il titolo sulle spazie, mai dentro una
          parola: il titolo lungo va su due righe invece di essere ritagliato. */}
      <KineticText
        as="h3"
        wrap
        className="works-card-title shrink-0 font-display font-black leading-[0.95] tracking-tighter text-ink cursor-pointer"
      >
        {project.title}
      </KineticText>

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
        className="btn btn--tertiary group/btn gap-1 self-start shrink-0"
      >
        [ESPLORA IL CASO
        <ArrowUpRight className="w-3 h-3 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
        ]
      </button>
    </div>
  );
}
