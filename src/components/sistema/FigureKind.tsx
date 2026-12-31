import type { ProcessFigure } from '@/data/projects';

/** Che cos'è una grafica di processo: uno schizzo, una griglia, un pittogramma. Sopra un video o una foto non serve dirlo. */
export default function FigureKind({ of: { label } }: { of: ProcessFigure }) {
  return label && label !== 'Video' && label !== 'Foto' ? <span className="d-fig-kind t-ui">{label}</span> : null;
}
