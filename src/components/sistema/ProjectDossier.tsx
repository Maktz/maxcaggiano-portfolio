import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import type { ProcessFigure, Project, StoryBlock } from '@/data/projects';
import { reducedMotion } from '@/lib/motionPreference';
import { isDerivedBrief, paragraphs, placeFigures, stripTags, type StoryPart } from '@/lib/storyText';
import MediaSphere from './MediaSphere';

interface Props {
  projects: Project[];
  index: number;
  onClose: () => void;
  onStep: (delta: number) => void;
}

/** Una grafica di processo nel suo punto del racconto: il tipo sopra, la didascalia sotto, clic per vederla in grande. */
function Figure({ fig, onOpen }: { fig: ProcessFigure; onOpen: (f: ProcessFigure) => void }) {
  return (
    <figure className="d-fig">
      {fig.label && <span className="d-fig-kind t-ui">{fig.label}</span>}
      <button type="button" className="d-fig-img" onClick={() => onOpen(fig)} aria-label={`Apri in grande: ${fig.caption || fig.label}`}>
        <img src={fig.url} alt={fig.caption} loading="lazy" style={fig.ratio ? { aspectRatio: String(fig.ratio) } : undefined} />
      </button>
      {fig.caption && <figcaption className="t-ui">{fig.caption}</figcaption>}
    </figure>
  );
}

/**
 * Il racconto: paragrafi tutti alla stessa misura; dove l'autore ha messo un grassetto decide lui cosa evidenziare.
 * Le voci di elenco consecutive diventano un elenco solo; le grafiche di processo stanno nel punto del loro [[tag]].
 */
function Story({ parts, onFig }: { parts: StoryPart[]; onFig: (f: ProcessFigure) => void }) {
  const out: JSX.Element[] = [];
  const spans = (b: StoryBlock) => b.spans.map((s, i) => (s.strong ? <strong key={i}>{s.text}</strong> : <span key={i}>{s.text}</span>));
  for (let i = 0; i < parts.length; i++) {
    const b = parts[i];
    if (b.kind === 'fig') out.push(<Figure key={i} fig={b.fig} onOpen={onFig} />);
    else if (b.kind === 'li') {
      const items: StoryBlock[] = [];
      for (let n = parts[i]; i < parts.length && n.kind === 'li'; n = parts[++i]) items.push(n);
      i--;
      out.push(
        <ul key={i} className="d-list t-body">
          {items.map((it, j) => <li key={j}>{spans(it)}</li>)}
        </ul>,
      );
    } else if (b.kind === 'h') out.push(<h3 key={i} className="d-sub">{spans(b)}</h3>);
    else if (b.kind === 'quote') out.push(<blockquote key={i} className="d-quote">{spans(b)}</blockquote>);
    else out.push(<p key={i} className="d-par t-body">{spans(b)}</p>);
  }
  return <>{out}</>;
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
 * A sinistra il racconto, in una colonna che scorre morbida; a destra gli output del progetto
 * disposti su una sfera, come la polvere della scena. Un elemento si apre in grande, contenuto
 * nello schermo: mai immagini a tutta pagina da scorrere.
 */
export default function ProjectDossier({ projects, index, onClose, onStep }: Props) {
  const p = projects[index];
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const many = projects.length > 1;
  // l'elemento della sfera aperto in grande
  const [view, setView] = useState<number | null>(null);
  const viewRef = useRef<number | null>(null);
  viewRef.current = view;
  // la grafica di processo aperta in grande: fuori dalla sfera, quindi senza Precedente e Successivo
  const [fig, setFig] = useState<ProcessFigure | null>(null);
  const figRef = useRef(fig);
  figRef.current = fig;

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

  // scroll morbido dentro la scheda: su desktop scorre la colonna del testo
  const lenisRef = useRef<Lenis | null>(null);
  useEffect(() => {
    // su telefono si scorre col dito, già morbido di suo: Lenis serve solo alla rotella
    if (reducedMotion || !matchMedia('(min-width: 901px)').matches) return;
    const wrapper = textRef.current;
    const content = wrapper?.firstElementChild as HTMLElement | null;
    if (!wrapper || !content) return;
    const lenis = new Lenis({ wrapper, content, lerp: 0.09, wheelMultiplier: 0.9, autoRaf: true });
    lenisRef.current = lenis;
    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // cambiando progetto il racconto riparte dall'alto e la vista in grande si chiude
  useEffect(() => {
    setView(null);
    setFig(null);
    lenisRef.current?.scrollTo(0, { immediate: true });
    textRef.current?.scrollTo({ top: 0 });
    sheetRef.current?.scrollTo({ top: 0 });
  }, [index]);

  const count = p?.galleryImages.length ?? 0;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const v = viewRef.current;
      if (figRef.current) {
        if (e.key === 'Escape') setFig(null);
        return;
      }
      // con un elemento aperto, Esc e le frecce agiscono su quello, non sulla scheda
      if (v !== null) {
        if (e.key === 'Escape') setView(null);
        else if (e.key === 'ArrowRight') setView((v + 1) % count);
        else if (e.key === 'ArrowLeft') setView((v - 1 + count) % count);
        return;
      }
      if (e.key === 'Escape') onClose();
      else if (many && e.key === 'ArrowRight') onStep(1);
      else if (many && e.key === 'ArrowLeft') onStep(-1);
      else if (e.key === 'Tab' && sheetRef.current) {
        // il fuoco resta dentro la scheda
        const f = sheetRef.current.querySelectorAll<HTMLElement>('a[href],button:not([tabindex="-1"]),video[controls]');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [many, onClose, onStep, count]);

  if (!p) return null;
  const gallery = p.galleryImages;
  // il Racconto dello Studio, altrimenti lo Statement diviso in paragrafi: le grafiche di processo valgono per entrambi
  const blocks: StoryBlock[] =
    p.story && p.story.length > 0
      ? p.story
      : p.strategy && p.strategy !== p.brief
        ? paragraphs(p.strategy).map((text) => ({ kind: 'p', spans: [{ text, strong: false }] }))
        : [];
  const parts = placeFigures(blocks, p.processFigures ?? []);

  return (
    <div className="dossier" role="dialog" aria-modal="true" aria-labelledby="dossier-title" data-nohold>
      <div className="d-back" onClick={onClose} aria-hidden="true" />
      <div className="d-sheet" ref={sheetRef}>
        <header className="d-bar t-ui">
          <span>
            {index + 1}/{projects.length}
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
          <div className="d-text" ref={textRef}>
            <div className="d-info">
              <h2 id="dossier-title" className="t-display d-title">{p.title}</h2>
              {p.brief && !isDerivedBrief(p.brief, stripTags(p.strategy)) && <p className="t-lead">{p.brief}</p>}
              <dl className="facts t-body">
                {facts(p).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {parts.length > 0 && (
                <div className="d-story">
                  {p.statementLabel && <p className="d-label t-ui">{p.statementLabel}</p>}
                  <Story parts={parts} onFig={setFig} />
                </div>
              )}
              {p.metrics.length > 0 && (
                <ul className="d-metrics t-lead">
                  {p.metrics.map((m, i) => (
                    <li key={i}>
                      {m.label && <span className="t-body">{m.label}</span>}
                      {m.value}
                    </li>
                  ))}
                </ul>
              )}
              {p.liveUrl && (
                <a className="d-link t-action" href={p.liveUrl} target="_blank" rel="noreferrer">
                  Visita il sito ↗
                </a>
              )}
            </div>
          </div>

          <MediaSphere items={gallery} title={p.title} onOpen={setView} focus={view} />
        </div>

        {fig && (
          <div className="d-view" role="group" aria-label={fig.caption || fig.label}>
            <div className="d-view-back" onClick={() => setFig(null)} aria-hidden="true" />
            <button type="button" className="send t-action d-view-close" autoFocus onClick={() => setFig(null)}>
              Torna al progetto
            </button>
            <figure className="d-view-media" onClick={(e) => { if (e.target === e.currentTarget) setFig(null); }}>
              <img src={fig.url} alt={fig.caption} />
            </figure>
            <div className="d-view-bar t-ui" onClick={(e) => { if (e.target === e.currentTarget) setFig(null); }}>
              <span>{[fig.label, fig.caption].filter(Boolean).join(' · ')}</span>
            </div>
          </div>
        )}

        {view !== null && gallery[view] && (
          <div className="d-view" role="group" aria-label={`Elemento ${view + 1} di ${gallery.length}`}>
            <div className="d-view-back" onClick={() => setView(null)} aria-hidden="true" />
            {/* l'uscita sta dove si cerca, in alto a destra, con la grafica dei pulsanti del sito */}
            <button type="button" className="send t-action d-view-close" autoFocus onClick={() => setView(null)}>
              Torna al progetto
            </button>
            {/* fuori dalla grafica un clic torna alla scheda: il riquadro attorno all'immagine conta come fuori */}
            <figure className="d-view-media" key={gallery[view].url} onClick={(e) => { if (e.target === e.currentTarget) setView(null); }}>
              {gallery[view].tipo === 'video' ? (
                <video src={gallery[view].url} controls autoPlay muted loop playsInline />
              ) : (
                <img src={gallery[view].url} alt={`${p.title}, immagine ${view + 1}`} />
              )}
            </figure>
            <div className="d-view-bar t-ui" onClick={(e) => { if (e.target === e.currentTarget) setView(null); }}>
              <span>
                {view + 1}/{gallery.length}
              </span>
              <div className="d-actions">
                <button type="button" onClick={() => setView((view - 1 + gallery.length) % gallery.length)}>Precedente</button>
                <button type="button" onClick={() => setView((view + 1) % gallery.length)}>Successivo</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
