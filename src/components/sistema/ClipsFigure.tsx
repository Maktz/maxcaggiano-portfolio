import type { ProcessFigure } from '@/data/projects';
import { posterOf } from '@/lib/mediaSphere';
import LoopClip from './LoopClip';

/**
 * Più video insieme nel racconto: un corteo, o una campagna animata, non si capisce da un fotogramma.
 * Con tre video il primo è grande e gli altri due gli stanno accanto, uno sopra l'altro: così la colonna,
 * che è stretta, ne ha almeno uno da guardare davvero. Girano muti quando sono in vista; un clic apre quello con l'audio.
 */
export default function ClipsFigure({ fig, clips, onOpen }: { fig: ProcessFigure; clips: string[]; onOpen: (i: number) => void }) {
  return (
    <figure className="d-fig">
      {fig.label && <span className="d-fig-kind t-ui">{fig.label}</span>}
      <div className={clips.length === 3 ? 'd-clips lead' : 'd-clips'}>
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
