import Kern from './Kern';
import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import Lenis from 'lenis';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { GalleryItem, ProcessFigure, Project, StoryBlock } from '@/data/projects';
import { fetchAhead } from '@/lib/ahead';
import { canLoop, loopSrc } from '@/lib/loops';
import { altOf, posterOf, thumbOf } from '@/lib/mediaSphere';
import { reducedMotion } from '@/lib/motionPreference';
import { splitFigure, splitResult } from '@/lib/resultText';
import DataFigure from './DataFigure';
import FigureKind from './FigureKind';
import Odometer from './Odometer';
import { placePlates, plateRows, sameFile, type PlateRow, type StoryPiece } from '@/lib/storyPlates';
import { isDerivedBrief, paragraphs, placeFigures, stripTags } from '@/lib/storyText';
import BookFigure from './BookFigure';
import BookView from './BookView';
import ClipsFigure from './ClipsFigure';
import LoopClip from './LoopClip';
import MediaSphere from './MediaSphere';
import PhotosFigure from './PhotosFigure';
import SoundSwitch from './SoundSwitch';
import Still from './Still';

interface Props {
  projects: Project[];
  index: number;
  /** l'elemento della sfera aperto in grande, o la grafica di processo: li tiene la cronologia del browser */
  item: number | null;
  tag: string | null;
  onItem: (i: number) => void;
  onTag: (tag: string) => void;
  /** chiude l'ultima cosa aperta: la grafica in grande, altrimenti la scheda */
  onBack: () => void;
  onStep: (delta: number) => void;
  /** il progetto scelto nella barra in basso, che resta sotto la scheda */
  aim: number | null;
  onShare: () => void;
  onCall: () => void;
  /** da dove si è entrati: dalla foto o dal reel dietro la scheda c'è già il loro buio, altrimenti lo stende lei */
  from: 'photo' | 'reel' | 'image' | 'none';
  /** si sta chiudendo: il testo se ne va subito, la sfera si raccoglie nella sua grafica */
  leaving: boolean;
}

/** Il tempo di lasciare un progetto prima di mostrare il successivo. */
const TURN_MS = 220;

/** Una grafica di processo nel suo punto del racconto: il tipo sopra, la didascalia sotto, clic per vederla in grande. */
function Figure({ fig, onOpen }: { fig: ProcessFigure; onOpen: (f: ProcessFigure) => void }) {
  return (
    <figure className="d-fig">
      <FigureKind of={fig} />
      <button type="button" className="d-fig-img" onClick={() => onOpen(fig)} aria-label={`Apri in grande: ${fig.caption || fig.label}`}>
        <Still src={thumbOf(fig.url, 1400)} alt={altOf(fig.url, fig.caption)} loading="lazy" style={fig.ratio ? { aspectRatio: String(fig.ratio) } : undefined} />
      </button>
      {fig.caption && <figcaption className="t-ui">{fig.caption}</figcaption>}
    </figure>
  );
}

/** Una grafica aperta in grande arriva a 1200 px di pagina: il doppio, perché sia nitida anche su uno schermo fitto. */
const FULL = 2400;

const ratioOf = (g: GalleryItem): number | undefined => (g.tipo === 'video' ? posterOf(g.url)?.ratio : g.ratio);

/**
 * Una pausa fra due parti del racconto: le grafiche a tutta larghezza, solo sul telefono (il foglio di stile
 * le toglie altrove, e un'immagine tolta non si scarica). I video si muovono quando sono in vista; un tocco apre tutto in grande.
 */
function Plates({ rows, gallery, title, onOpen }: { rows: PlateRow[]; gallery: GalleryItem[]; title: string; onOpen: (i: number) => void }) {
  return (
    <div className="d-plates">
      {rows.map((row) => (
        <div key={row.join('-')} className="d-plate-row" style={{ gridTemplateColumns: row.map((i) => `${(ratioOf(gallery[i]) ?? 1) * 10}fr`).join(' ') }}>
          {row.map((i) => {
            const g = gallery[i];
            const light = g.tipo === 'video' && posterOf(g.url) !== null;
            const w = row.length > 1 ? 720 : 1320;
            return (
              <button key={i} type="button" className="d-plate" onClick={() => onOpen(i)} aria-label={`${g.tipo === 'video' ? 'Guarda il video' : 'Apri in grande'}: ${altOf(g.url, `${title}, ${g.tipo} ${i + 1}`)}`}>
                {light ? (
                  <LoopClip url={g.url} />
                ) : g.tipo === 'video' ? (
                  <video src={`${g.url}#t=0.1`} muted playsInline preload="none" aria-hidden="true" />
                ) : (
                  <Still src={thumbOf(g.url, w)} alt={altOf(g.url, '')} loading="lazy" decoding="async" style={{ aspectRatio: String(ratioOf(g) ?? 1) }} />
                )}
                {g.tipo === 'video' && !(light && canLoop) && <span className="d-plate-film t-ui">Guarda il video</span>}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * Il racconto: paragrafi tutti alla stessa misura; dove l'autore ha messo un grassetto decide lui cosa evidenziare.
 * Le voci di elenco consecutive diventano un elenco solo; le grafiche di processo stanno nel punto del loro [[tag]].
 */
function Story({ parts, onFig, plates }: { parts: StoryPiece[]; onFig: (f: ProcessFigure, page?: number) => void; plates: (rows: PlateRow[]) => JSX.Element }) {
  const out: JSX.Element[] = [];
  const spans = (b: StoryBlock) => b.spans.map((s, i) => {
    // i titoletti e le citazioni sono in Bold stretto: hanno bisogno della loro crenatura, il testo da leggere no
    const t = b.kind === 'h' || b.kind === 'quote' ? <Kern>{s.text}</Kern> : s.text;
    return s.strong ? <strong key={i}>{t}</strong> : <span key={i}>{t}</span>;
  });
  for (let i = 0; i < parts.length; i++) {
    const b = parts[i];
    if (b.kind === 'plates') out.push(<Fragment key={i}>{plates(b.rows)}</Fragment>);
    else if (b.kind === 'fig') {
      const { fig } = b;
      if (fig.rows) out.push(<DataFigure key={i} fig={fig} rows={fig.rows} />);
      else if (fig.clips) out.push(<ClipsFigure key={i} fig={fig} clips={fig.clips} onOpen={(at) => onFig(fig, at)} />);
      else if (fig.pages && fig.label === 'Foto') out.push(<PhotosFigure key={i} fig={fig} photos={fig.pages} onOpen={(at) => onFig(fig, at)} />);
      else if (fig.pages) out.push(<BookFigure key={i} fig={fig} pages={fig.pages} onOpen={(at) => onFig(fig, at)} />);
      else out.push(<Figure key={i} fig={fig} onOpen={onFig} />);
    }
    else if (b.kind === 'li') {
      const items: StoryBlock[] = [];
      for (let n: StoryPiece | undefined = parts[i]; n?.kind === 'li'; n = parts[++i]) items.push(n);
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

/** Quanti secondi già scaricati servono prima di mostrare l'originale: con meno si fermerebbe subito. */
const AHEAD = 3;

/**
 * Un video aperto in grande. Parte subito la sua anteprima, e l'originale prende il suo posto quando ha scaricato
 * abbastanza per non fermarsi: alcuni pesano 35 MB, e chi apre un video non deve guardare un riquadro fermo.
 * Chiudendo si stacca anche il file: altrimenti il browser continua a scaricarlo.
 */
function Film({ src, label }: { src: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const light = posterOf(src);
  const full = light?.full ?? src;
  const [ready, setReady] = useState(!light);
  const partial = (light?.start ?? 0) > 0;
  useEffect(() => {
    const v = ref.current;
    if (!v) return undefined;
    const since = performance.now();
    let shown = false;
    const check = () => {
      if (shown || v.currentTime <= 0) return;
      const ahead = v.buffered.length ? v.buffered.end(v.buffered.length - 1) - v.currentTime : 0;
      // con una linea lenta, dopo un po' si mostra comunque: è l'unico con i comandi e l'audio
      if (ahead < AHEAD && v.currentTime + ahead < v.duration - 0.2 && performance.now() - since < 10000) return;
      shown = true;
      // l'anteprima di un video lungo ne fa vedere un pezzo: l'originale comincia dall'inizio
      if (partial) v.currentTime = 0;
      setReady(true);
    };
    v.addEventListener('timeupdate', check);
    v.src = full;
    // se il browser non lo lascia partire da solo restano i comandi; se invece si è già chiuso, non c'è più niente da mostrare
    v.play().catch((e: DOMException) => { if (e.name !== 'AbortError') { shown = true; setReady(true); } });
    return () => {
      shown = true;
      v.removeEventListener('timeupdate', check);
      v.pause();
      v.removeAttribute('src');
      v.load();
    };
  }, [full, partial]);
  const film = <video ref={ref} aria-label={label} className={ready ? undefined : 'wait'} controls={ready} muted loop playsInline />;
  if (!light) return film;
  return (
    <div className="d-film" style={{ '--r': light.ratio, '--w': `${light.width}px`, backgroundImage: `url("${light.src}")` } as CSSProperties}>
      {!ready && <video src={loopSrc(light.loop)} autoPlay muted loop playsInline aria-hidden="true" tabIndex={-1} />}
      {film}
    </div>
  );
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
 * La scheda di un progetto. Non copre la scena: la grafica che si stava guardando diventa la prima della sfera,
 * e chiudendo torna al suo posto (lib/passage.ts).
 * A sinistra il racconto, in una colonna che scorre morbida; a destra gli output del progetto
 * disposti su una sfera, come la polvere della scena. Un elemento si apre in grande, contenuto
 * nello schermo: su computer mai immagini a tutta pagina da scorrere (sul telefono sì, fra una parte e l'altra).
 */
export default function ProjectDossier({ projects, index, item, tag, onItem, onTag, onBack, onStep, aim, onShare, onCall, from, leaving }: Props) {
  const p = projects[index];
  const closeRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const many = projects.length > 1;
  const count = p?.galleryImages.length ?? 0;
  const view = item !== null && item < count ? item : null;
  // la grafica di processo aperta in grande: fuori dalla sfera, quindi senza Precedente e Successivo
  const fig = tag !== null ? p?.processFigures?.find((f) => f.tag === tag) ?? null : null;
  // la pagina di un documento non entra nella cronologia: Indietro deve chiuderlo, non risfogliarlo al contrario
  const [page, setPage] = useState(0);

  // fuoco sul pulsante di chiusura, scroll della pagina bloccato. Alla chiusura il fuoco lo riporta Experience:
  // chi è arrivato da un link diretto non ha un punto da cui era partito
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      root.style.overflow = prev;
    };
  }, []);

  // da un progetto all'altro: quello di prima si ritira, poi sboccia il nuovo
  const [turning, setTurning] = useState(false);
  const turnTimer = useRef(0);
  const turn = useCallback((d: number) => {
    clearTimeout(turnTimer.current);
    if (reducedMotion) { onStep(d); return; }
    setTurning(true);
    turnTimer.current = window.setTimeout(() => { onStep(d); setTurning(false); }, TURN_MS);
  }, [onStep]);
  useEffect(() => () => clearTimeout(turnTimer.current), []);
  const at = useRef(index);
  at.current = index;
  useEffect(() => { if (aim !== null && aim !== at.current) turn(aim - at.current); }, [aim, turn]);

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
    // cambiando progetto la colonna è un'altra: legato alla prima, lo scroll morbido si perdeva
  }, [index]);
  // le immagini del racconto arrivano prima di chi legge. A scorrere è la colonna del testo su computer, tutta la scheda sul telefono
  useEffect(() => {
    const wide = matchMedia('(min-width: 901px)');
    let stop = () => {};
    const start = () => {
      stop();
      const text = textRef.current, root = wide.matches ? text : sheetRef.current;
      if (text && root) stop = fetchAhead(root, text);
    };
    start();
    wide.addEventListener('change', start);
    return () => { stop(); wide.removeEventListener('change', start); };
  }, [p]);
  // la rotella sopra la barra scorre il racconto: alzata, ne copre la fine
  useEffect(() => {
    const dial = document.querySelector('.gd-zone');
    const pass = (e: Event) => {
      const { deltaX, deltaY } = e as WheelEvent;
      if (Math.abs(deltaY) <= Math.abs(deltaX)) return;
      const lenis = lenisRef.current;
      if (lenis) lenis.scrollTo(lenis.targetScroll + deltaY);
      else for (const el of [textRef.current, sheetRef.current]) el?.scrollBy({ top: deltaY });
    };
    dial?.addEventListener('wheel', pass, { passive: true });
    return () => dial?.removeEventListener('wheel', pass);
  }, []);

  // cambiando progetto il racconto riparte dall'alto
  useEffect(() => {
    lenisRef.current?.scrollTo(0, { immediate: true });
    textRef.current?.scrollTo({ top: 0 });
    sheetRef.current?.scrollTo({ top: 0 });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onBack(); return; }
      if (fig) {
        const n = (fig.clips ?? fig.pages)?.length ?? 0;
        if (n && e.key === 'ArrowRight') setPage((v) => (v + 1) % n);
        else if (n && e.key === 'ArrowLeft') setPage((v) => (v - 1 + n) % n);
        return;
      }
      // con un elemento aperto le frecce agiscono su quello, non sulla scheda
      if (view !== null) {
        if (e.key === 'ArrowRight') onItem((view + 1) % count);
        else if (e.key === 'ArrowLeft') onItem((view - 1 + count) % count);
        return;
      }
      if (many && e.key === 'ArrowRight') turn(1);
      else if (many && e.key === 'ArrowLeft') turn(-1);
      else if (e.key === 'Tab' && sheetRef.current) {
        // il fuoco gira fra la scheda e la cornice del sito, cioè il nome e la barra, che restano in vista; il resto è nascosto
        const stops = (el: Element | null) => [...(el?.querySelectorAll<HTMLElement>('a[href],button:not([tabindex="-1"]),video[controls]') ?? [])].filter((n) => n.checkVisibility({ visibilityProperty: true }));
        const [own, frame] = [stops(sheetRef.current), [...stops(document.querySelector('.hud-tl')), ...stops(document.querySelector('.bar'))]];
        const ends = [own, frame].filter((l) => l.length).map((l) => [l[0], l[l.length - 1]]);
        const i = ends.findIndex((p) => p[e.shiftKey ? 0 : 1] === document.activeElement);
        if (i < 0) return;
        e.preventDefault();
        ends[(i + 1) % ends.length][e.shiftKey ? 1 : 0].focus();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [many, onBack, onItem, turn, count, view, fig]);

  if (!p) return null;
  const gallery = p.galleryImages;
  const clipCount = fig?.clips?.length ?? 1;
  // il Racconto dello Studio, altrimenti lo Statement diviso in paragrafi: le grafiche di processo valgono per entrambi
  const blocks: StoryBlock[] =
    p.story && p.story.length > 0
      ? p.story
      : p.strategy && p.strategy !== p.brief
        ? paragraphs(p.strategy).map((text) => ({ kind: 'p', spans: [{ text, strong: false }] }))
        : [];
  const parts = placePlates(placeFigures(blocks, p.processFigures ?? []), plateRows(gallery, ratioOf, (p.processFigures ?? []).flatMap((f) => [f.url, ...(f.pages ?? []), ...(f.clips ?? [])])));
  // una foto che sta anche nel racconto porta con sé il nome di chi l'ha scattata, da qualunque parte la si apra;
  // quelle che stanno solo nella nuvola lo portano in fondo alla loro descrizione
  const credit = (url: string) => p.processFigures?.find((f) => f.label === 'Foto' && (f.pages ?? [f.url]).some((u) => sameFile(u, url)))?.caption ?? altOf(url, '').match(/Foto di @.+$/)?.[0];

  return (
    <div className={leaving ? 'dossier out' : 'dossier'} data-from={from} role="dialog" aria-labelledby="dossier-title" data-nohold>
      <div className="d-back" onClick={onBack} aria-hidden="true" />
      <div className="d-sheet" ref={sheetRef}>
        <div className="d-bar t-ui">
          <SoundSwitch word />
          <div className="d-actions">
            {/* sul telefono le due frecce: con le parole la barra non ci sta */}
            {many && (
              <>
                <button type="button" aria-label="Precedente" onClick={() => turn(-1)}><span>Precedente</span><ChevronLeft size={22} strokeWidth={1.6} aria-hidden="true" /></button>
                <button type="button" aria-label="Successivo" onClick={() => turn(1)}><span>Successivo</span><ChevronRight size={22} strokeWidth={1.6} aria-hidden="true" /></button>
              </>
            )}
            <button type="button" ref={closeRef} onClick={onBack}>Chiudi</button>
          </div>
        </div>

        <div className={turning ? 'd-grid turn' : 'd-grid'} key={index}>
          <div className="d-text" ref={textRef}>
            <div className="d-info">
              <h2 id="dossier-title" className="t-display d-title"><Kern>{p.title}</Kern></h2>
              {p.brief && !isDerivedBrief(p.brief, stripTags(p.strategy)) && <p className="t-lead">{p.brief}</p>}
              {/* i risultati prima dei dati: chi valuta un progetto cerca quelli */}
              {p.metrics.length > 0 && (
                <ul className="d-metrics">
                  {p.metrics.map((m, i) => {
                    const { figure, words } = splitResult(m.value, m.label);
                    const { lead, number } = splitFigure(figure);
                    return (
                      <li key={i}>
                        {figure && <span className="d-lead t-ui">{lead && `${lead} `}</span>}
                        {figure && <span className="d-figure"><Odometer value={number} /> </span>}
                        {words && <span className="t-body">{words}</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
              <dl className="facts t-body">
                {facts(p).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{k === 'Anno' ? <Odometer value={v} /> : v}</dd>
                  </div>
                ))}
              </dl>
              {parts.length > 0 && (
                <div className="d-story">
                  {p.statementLabel && <p className="d-label t-ui">{p.statementLabel}</p>}
                  <Story
                    parts={parts}
                    onFig={(f, at) => { setPage(at ?? 0); onTag(f.tag); }}
                    plates={(rows) => <Plates rows={rows} gallery={gallery} title={p.title} onOpen={onItem} />}
                  />
                </div>
              )}
              <div className="d-links">
                {p.liveUrl && (
                  <a className="d-link t-action" href={p.liveUrl} target="_blank" rel="noreferrer">
                    Visita il sito ↗
                  </a>
                )}
                {p.instagramUrl && (
                  <a className="d-link t-action" href={p.instagramUrl} target="_blank" rel="noreferrer">
                    Instagram ↗
                  </a>
                )}
                <button type="button" className="d-link t-action" onClick={onShare}>Condividi</button>
              </div>
              {/* chi arriva in fondo a un progetto è il più vicino a volerne uno */}
              <div className="d-end">
                <p className="t-lead">Vuoi parlarne per il tuo brand?</p>
                {/* un link e non un pulsante pieno: quello è già nell'angolo, sempre in vista */}
                <button type="button" className="o-open t-action" onClick={onCall}>Prenota una call</button>
              </div>
            </div>
          </div>

          <MediaSphere items={gallery} title={p.title} onOpen={onItem} focus={view} />
        </div>

        {fig?.clips && (
          <div className="d-view" role="group" aria-label={`${fig.caption}, video ${page + 1} di ${fig.clips.length}`}>
            <div className="d-view-back" onClick={() => onBack()} aria-hidden="true" />
            <button type="button" className="send t-action d-view-close" autoFocus onClick={() => onBack()}>
              Torna al progetto
            </button>
            <figure className="d-view-media" key={fig.clips[page] ?? fig.clips[0]} onClick={(e) => { if (e.target === e.currentTarget) onBack(); }}>
              <Film src={fig.clips[page] ?? fig.clips[0]} label={`${fig.caption}, video ${page + 1}`} />
            </figure>
            <div className="d-view-bar t-ui" onClick={(e) => { if (e.target === e.currentTarget) onBack(); }}>
              <span aria-live="polite">
                {page + 1}/{fig.clips.length}
              </span>
              {fig.clips.length > 1 && (
                <div className="d-actions">
                  <button type="button" onClick={() => setPage((v) => (v - 1 + clipCount) % clipCount)}>Precedente</button>
                  <button type="button" onClick={() => setPage((v) => (v + 1) % clipCount)}>Successivo</button>
                </div>
              )}
            </div>
          </div>
        )}

        {fig?.pages && !fig.clips && <BookView fig={fig} pages={fig.pages} page={Math.min(page, fig.pages.length - 1)} full={FULL} onPage={setPage} onClose={onBack} />}

        {fig && !fig.pages && !fig.clips && (
          <div className="d-view" role="group" aria-label={fig.caption || fig.label}>
            <div className="d-view-back" onClick={() => onBack()} aria-hidden="true" />
            <button type="button" className="send t-action d-view-close" autoFocus onClick={() => onBack()}>
              Torna al progetto
            </button>
            <figure className="d-view-media" onClick={(e) => { if (e.target === e.currentTarget) onBack(); }}>
              <img src={thumbOf(fig.url, FULL)} alt={altOf(fig.url, fig.caption)} />
            </figure>
            <div className="d-view-bar t-ui" onClick={(e) => { if (e.target === e.currentTarget) onBack(); }}>
              <span>{[fig.label, fig.caption].filter(Boolean).join(' · ')}</span>
            </div>
          </div>
        )}

        {view !== null && gallery[view] && (
          <div className="d-view" role="group" aria-label={`Elemento ${view + 1} di ${gallery.length}`}>
            <div className="d-view-back" onClick={() => onBack()} aria-hidden="true" />
            {/* l'uscita sta dove si cerca, in alto a destra, con la grafica dei pulsanti del sito */}
            <button type="button" className="send t-action d-view-close" autoFocus onClick={() => onBack()}>
              Torna al progetto
            </button>
            {/* fuori dalla grafica un clic torna alla scheda: il riquadro attorno all'immagine conta come fuori */}
            <figure className="d-view-media" key={gallery[view].url} onClick={(e) => { if (e.target === e.currentTarget) onBack(); }}>
              {gallery[view].tipo === 'video' ? (
                <Film src={gallery[view].url} label={altOf(gallery[view].url, `${p.title}, video ${view + 1}`)} />
              ) : (
                <img src={thumbOf(gallery[view].url, FULL)} alt={altOf(gallery[view].url, `${p.title}, immagine ${view + 1}`)} />
              )}
            </figure>
            <div className="d-view-bar t-ui" onClick={(e) => { if (e.target === e.currentTarget) onBack(); }}>
              <span>
                {view + 1}/{gallery.length}{credit(gallery[view].url) && <span className="d-credit">{credit(gallery[view].url)}</span>}
              </span>
              <div className="d-actions">
                <button type="button" onClick={() => onItem((view - 1 + gallery.length) % gallery.length)}>Precedente</button>
                <button type="button" onClick={() => onItem((view + 1) % gallery.length)}>Successivo</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
