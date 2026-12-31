import type { ProcessFigure } from '@/data/projects';
import { posterOf } from '@/lib/mediaSphere';
import { clipColumns } from '@/lib/mosaic';
import FigureKind from './FigureKind';
import LoopClip from './LoopClip';

/**
 * Più video insieme nel racconto: un corteo, o una campagna animata, non si capisce da un fotogramma.
 * Con tre video il primo è grande e gli altri due gli stanno accanto, uno sopra l'altro: così la colonna,
 * che è stretta, ne ha almeno uno da guardare davvero. Un artista è così: il suo live, e accanto i due post che lo hanno
 * annunciato. Una campagna intera, da quattro in su, sta in una griglia. Girano muti quando sono in vista; un clic apre quello con l'audio.
 */
export default function ClipsFigure({ fig, clips, onOpen }: { fig: ProcessFigure; clips: string[]; onOpen: (i: number) => void }) {
  const columns = clipColumns(clips.map((u) => posterOf(u)?.ratio ?? fig.ratio ?? 9 / 16));
  return (
    <figure className="d-fig">
      <FigureKind of={fig} />
      <div className={clips.length === 3 ? 'd-clips lead' : clips.length > 3 ? 'd-clips many' : 'd-clips'} style={columns ? { gridTemplateColumns: columns } : undefined}>
        {clips.map((url, i) => (
          <button key={url} type="button" className="d-clip" onClick={() => onOpen(i)} aria-label={`Guarda il video ${i + 1} di ${clips.length}: ${fig.caption}`}>
            {/* un video appena caricato non ha ancora l'anteprima leggera: se ne mostra il primo fotogramma */}
            {posterOf(url) ? <LoopClip url={url} /> : <video src={`${url}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" />}
          </button>
        ))}
      </div>
      {fig.caption && <figcaption className="t-ui">{fig.caption}</figcaption>}
    </figure>
  );
}
