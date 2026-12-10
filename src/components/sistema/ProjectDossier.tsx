import { useEffect, useRef, type CSSProperties } from 'react';
import type { Project } from '@/data/projects';

interface Props {
  projects: Project[];
  index: number;
  /** le due tinte prese dalla copertina: colorano i dettagli della scheda */
  palette: [string, string] | null;
  onClose: () => void;
  onStep: (delta: number) => void;
}

const facts = (p: Project): [string, string][] =>
  (
    [
      ['Cliente', p.client],
      ['Anno', p.year],
      ['Ruolo', p.role],
      ['Tempi', p.timeline],
      ['Deliverable', p.deliverables.join(', ')],
    ] as [string, string][]
  ).filter(([, v]) => v.trim());

/**
 * La scheda di un progetto. Si apre sopra la scena, che resta viva e sfocata dietro un vetro:
 * il visitatore non lascia lo spazio, lo guarda attraverso.
 * A sinistra i dati, fermi; a destra la galleria, che scorre.
 */
export default function ProjectDossier({ projects, index, palette, onClose, onStep }: Props) {
  const p = projects[index];
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const many = projects.length > 1;

  // fuoco sul pulsante di chiusura, scroll della pagina bloccato, fuoco restituito alla chiusura
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      root.style.overflow = prev;
      before?.focus?.();
    };
  }, []);

  // cambiando progetto la galleria riparte dall'alto
  useEffect(() => {
    sheetRef.current?.scrollTo({ top: 0 });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (many && e.key === 'ArrowRight') onStep(1);
      else if (many && e.key === 'ArrowLeft') onStep(-1);
      else if (e.key === 'Tab' && sheetRef.current) {
        // il fuoco resta dentro la scheda
        const f = sheetRef.current.querySelectorAll<HTMLElement>('a[href],button,video[controls]');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [many, onClose, onStep]);

  if (!p) return null;
  const gallery = p.galleryImages;

  return (
    <div className="dossier" role="dialog" aria-modal="true" aria-labelledby="dossier-title" data-nohold style={palette ? ({ '--acc': palette[0] } as CSSProperties) : undefined}>
      <div className="d-back" onClick={onClose} aria-hidden="true" />
      <div className="d-sheet" ref={sheetRef}>
        <header className="d-bar t-ui">
          <span className="dim">
            Lavoro {index + 1} di {projects.length}
          </span>
          <div className="d-actions">
            {many && (
              <>
                <button type="button" onClick={() => onStep(-1)}>Precedente</button>
                <button type="button" onClick={() => onStep(1)}>Successivo</button>
              </>
            )}
            <button type="button" ref={closeRef} onClick={onClose}>Chiudi</button>
          </div>
        </header>

        <div className="d-grid" key={index}>
          <aside className="d-info">
            <h2 id="dossier-title" className="t-display d-title">{p.title}</h2>
            {p.brief && <p className="t-lead">{p.brief}</p>}
            <dl className="facts t-ui">
              {facts(p).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
              {palette && (
                <div>
                  <dt>Colori</dt>
                  <dd className="sw" aria-label="I due colori principali della copertina">
                    {palette.map((c) => <i key={c} style={{ background: c }} />)}
                  </dd>
                </div>
              )}
            </dl>
            {p.metrics.length > 0 && (
              <ul className="d-metrics t-lead">
                {p.metrics.map((m, i) => (
                  <li key={i}>
                    {m.label && <span className="t-ui dim">{m.label}</span>}
                    {m.value}
                  </li>
                ))}
              </ul>
            )}
            {p.liveUrl && (
              <a className="d-link t-ui" href={p.liveUrl} target="_blank" rel="noreferrer">
                Visita il sito ↗
              </a>
            )}
          </aside>

          <div className="d-gallery">
            {/* il racconto lungo apre la colonna delle immagini: la colonna dei dati resta corta e può stare ferma */}
            {p.strategy && p.strategy !== p.brief && (
              <div className="d-story">
                {p.statementLabel && <p className="t-ui dim">{p.statementLabel}</p>}
                <p className="t-body">{p.strategy}</p>
              </div>
            )}
            {gallery.map((g, i) =>
              g.tipo === 'video' ? (
                <video key={g.url} src={g.url} controls muted loop playsInline preload="metadata" />
              ) : (
                <img
                  key={g.url}
                  src={g.url}
                  alt={i === 0 ? `${p.title}, immagine principale` : `${p.title}, immagine ${i + 1}`}
                  loading={i < 2 ? 'eager' : 'lazy'}
                  decoding="async"
                  style={g.ratio ? { aspectRatio: String(g.ratio) } : undefined}
                />
              ),
            )}
            {!gallery.length && <p className="t-body dim">Le immagini di questo progetto arrivano presto.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
