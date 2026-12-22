import { useEffect, useRef, type PointerEvent } from 'react';
import { CV_ENTRIES, CV_INTRO, CV_PDF, CV_SECTIONS, LINKEDIN_URL, PRESS, PRESS_QUOTES, SATELLITES, type CvEntry, type CvMedia } from '@/data/cv';
import { arrival, readingIndex, shares } from '@/lib/cv/mass';
import { MassScene, type Placement } from '@/lib/cv/massScene';
import { ss } from '@/lib/scene/math';
import { edgeMargin } from '@/lib/scene/journey';
import { reducedMotion } from '@/lib/motionPreference';
import CvPaper from './CvPaper';

const NAV = [
  ['Lavori', '/#lavori'],
  ['Metodo', '/#metodo'],
  ['Chi sono', '/#chi-sono'],
  ['CV', '/cv'],
  ['Contatti', '/#contatti'],
];

/** L'anteprima segue il cursore in altezza e resta a sinistra della colonna, sopra la sfera: i nomi non si coprono mai. */
function follow(e: PointerEvent<HTMLDivElement>) {
  const img = e.currentTarget.querySelector<HTMLElement>('.cv-peek');
  if (!img || e.pointerType !== 'mouse') return;
  const { offsetWidth: w, offsetHeight: h } = img;
  const x = Math.max(16, e.currentTarget.getBoundingClientRect().left - w - 28);
  const y = Math.min(window.innerHeight - h - 16, Math.max(16, e.clientY - h / 2));
  img.style.transform = `translate(${x}px, ${y}px)`;
}

/** Il lavoro in anteprima. Un video parte con la sua riga: al passaggio del mouse, o quando è in vista dove si tocca. */
function Peek({ m }: { m: CvMedia }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    const row = v?.closest('.cv-has');
    // con il moto ridotto resta la copertina
    if (!v || !row || reducedMotion) return;
    // se il browser rifiuta l'avvio, resta la copertina
    const play = () => { v.play().catch(() => {}); };
    const stop = () => v.pause();
    if (window.matchMedia('(hover:hover) and (pointer:fine)').matches) {
      row.addEventListener('pointerenter', play);
      row.addEventListener('pointerleave', stop);
      return () => {
        row.removeEventListener('pointerenter', play);
        row.removeEventListener('pointerleave', stop);
      };
    }
    const io = new IntersectionObserver(([i]) => (i.isIntersecting ? play() : stop()), { threshold: 0.5 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  if (!m.video) return <img className="cv-peek" src={m.src} alt={m.alt} width={900} height={600} loading="lazy" />;
  return <video ref={ref} className={m.tall ? 'cv-peek cv-tall' : 'cv-peek'} src={m.video} poster={m.src} aria-label={m.alt} width={m.tall ? 540 : 1080} height={m.tall ? 960 : 608} muted loop playsInline preload="none" />;
}

function Entry({ e }: { e: CvEntry }) {
  return (
    <article className={e.half ? 'cv-entry cv-half' : 'cv-entry'} data-entry>
      <p className="cv-when t-ui"><span>{e.period}</span>{e.place && <span>{e.place}</span>}</p>
      <h3 className="t-display cv-org">{e.org}</h3>
      {e.media && <img className="cv-media" src={e.media.src} alt={e.media.alt} width={1240} height={827} loading="lazy" />}
      {e.stats && (
        <dl className="cv-stats">
          {e.stats.map(([n, what]) => <div key={what}><dt className="t-body">{what}</dt><dd className="t-display">{n}</dd></div>)}
        </dl>
      )}
      <div className="cv-text">
        <p className="t-lead">{e.role}</p>
        <p className="t-body">{e.body}</p>
      </div>
      {e.points && <ul className="lines t-body">{e.points.map((p) => <li key={p}>{p}</li>)}</ul>}
      {e.clients && (
        <dl className="cv-rows t-body">
          {e.clients.map(([who, what, m]) => (
            <div key={who} className={m && 'cv-has'} onPointerMove={m && follow}>
              <dt>{who}</dt>
              <dd>
                {what}
                {m && <Peek m={m} />}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

/**
 * Il CV: la nebulosa si forma con la carriera. A sinistra la sfera, a destra le esperienze, dalla più importante;
 * ognuna porta la sua polvere quando la si legge. I testi ci sono da subito, l'animazione non li trattiene.
 */
export default function CvPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const satRef = useRef<HTMLElement>(null);
  const endRef = useRef<HTMLElement>(null);
  const paperRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const list = listRef.current;
    if (!canvas || !list) return undefined;
    const scene = new MassScene(canvas, shares(CV_ENTRIES, new Date()), reducedMotion);
    if (!scene.ok) {
      document.documentElement.classList.add('no-gl');
      return () => { scene.dispose(); document.documentElement.classList.remove('no-gl'); };
    }
    const entries = Array.from(list.querySelectorAll<HTMLElement>('[data-entry]'));
    let mouse: [number, number] | null = null;
    let wide = true;
    let [w, h] = [0, 0];

    /**
     * Sul telefono la sfera apre la pagina in grande, poi mentre si legge si raccoglie in un piccolo pianeta
     * nella barra, fra il nome e "Scarica il CV"; torna grande quando le escono i satelliti.
     * Prima restava grande sempre, e un terzo dello schermo non si poteva leggere.
     */
    const spot = (): Placement => {
      const m = edgeMargin(w, h);
      if (wide) {
        const r = Math.min((w * 0.36 - m) * 0.45, h * 0.34);
        return { x: m + r * 1.04, y: h * 0.52, r };
      }
      const big = Math.min(w * 0.26, h * 0.115);
      const sat = satRef.current?.getBoundingClientRect().top ?? Infinity;
      const small = ss(0, h * 0.34, window.scrollY) * (1 - ss(h * 0.95, h * 0.5, sat));
      const mix = (a: number, b: number) => a + (b - a) * small;
      if (veilRef.current) veilRef.current.style.setProperty('--veil', `${Math.round(mix(h * 0.36, 108))}px`);
      return { x: mix(m + big * 1.1, w / 2), y: mix(h * 0.2, 46), r: mix(big, Math.min(34, w * 0.09)) };
    };

    const read = () => {
      const H = window.innerHeight;
      if (!wide) scene.move(spot());
      const rects = entries.map((el) => el.getBoundingClientRect());
      scene.setArrivals(rects.map((r) => arrival(r.top, H)));
      // con il mouse si accende la voce sotto il cursore; sul telefono quella che si sta leggendo
      // la voce si cerca a ogni scroll: la pagina si muove sotto un cursore fermo
      const [mx, my] = mouse ?? [-1, -1];
      const under = rects.findIndex((r) => mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom);
      scene.setFocus(wide ? under : readingIndex(rects, H * 0.5));
      // il satellite della scheda sotto il cursore si accende; sul telefono restano uguali
      const sat = satRef.current;
      const cards = sat ? Array.from(sat.querySelectorAll('[data-sat]'), (el) => el.getBoundingClientRect()) : [];
      scene.setSatellites(
        !!sat && sat.getBoundingClientRect().top < H * 0.7,
        cards.findIndex((r) => mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom),
      );
      const end = endRef.current?.getBoundingClientRect();
      scene.setBeat(!!end && end.top < H * 0.75);
    };
    const place = () => {
      w = document.documentElement.clientWidth;
      h = window.innerHeight;
      wide = w > h && w > 900;
      if (wide) veilRef.current?.style.removeProperty('--veil');
      scene.layout(w, h, spot());
      read();
    };
    const over = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mouse = [e.clientX, e.clientY];
      scene.setMouse(...mouse);
      read();
    };
    const leave = () => { mouse = null; scene.setMouse(-1e4, -1e4); read(); };
    // la stampa e il PDF ricevono la sfera finita, ferma, in inchiostro
    const print = () => { if (paperRef.current) paperRef.current.src = scene.paper(900); };

    place();
    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', place);
    addEventListener('pointermove', over, { passive: true });
    document.addEventListener('pointerleave', leave);
    addEventListener('beforeprint', print);
    return () => {
      removeEventListener('scroll', read);
      removeEventListener('resize', place);
      removeEventListener('pointermove', over);
      document.removeEventListener('pointerleave', leave);
      removeEventListener('beforeprint', print);
      scene.dispose();
    };
  }, []);

  return (
    <>
      <div className="cv">
        <div ref={veilRef} className="cv-veil" aria-hidden="true" />
        <canvas ref={canvasRef} className="cv-gl" aria-hidden="true" />
        <div className="vig" aria-hidden="true" />
        <div className="grain" aria-hidden="true" />
        <header>
        <div className="hud hud-tl t-ui"><a href="/">Max Caggiano</a></div>
        <nav className="hud hud-nav t-ui" aria-label="Sezioni">
          {NAV.map(([label, href]) => (
            <a key={href} href={href} className={href === '/cv' ? 'on' : undefined} aria-current={href === '/cv' ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
        <div className="hud hud-tr t-ui"><a href={CV_PDF} download>Scarica il CV</a></div>
        </header>

        <main className="cv-main">
          <header className="cv-head">
            <h1 className="t-display cv-h1">{CV_INTRO.name}</h1>
            <p className="t-lead">{CV_INTRO.role}</p>
            <p className="t-body">{CV_INTRO.body}</p>
            <p className="cv-act">
              <a className="send t-action" href={CV_PDF} download>Scarica il CV</a>
              <a className="o-open t-action" href={LINKEDIN_URL} target="_blank" rel="noreferrer">LinkedIn</a>
            </p>
          </header>
          <section aria-label="Esperienze">
            <h2 className="sr">Esperienze</h2>
            <div ref={listRef} className="cv-list">{CV_ENTRIES.map((e) => <Entry key={e.id} e={e} />)}</div>
          </section>
          <section id="dicono-di-me" className="cv-sec cv-press">
            <h2 className="t-display cv-h1">Dicono di me</h2>
            <div className="cv-quotes">
              {PRESS_QUOTES.map((q) => (
                <figure key={q.source}>
                  <blockquote className="t-lead" cite={q.href}>«{q.text}»</blockquote>
                  <figcaption className="t-body"><a href={q.href} target="_blank" rel="noreferrer">{q.source}</a>, {q.about}</figcaption>
                </figure>
              ))}
            </div>
            <ul className="cv-cards">
              {PRESS.map((p) => (
                <li key={p.media.src}>
                  <a href={p.media.href} target="_blank" rel="noreferrer">
                    <img className="cv-media" src={p.media.src} alt={p.media.alt} width={960} height={540} loading="lazy" />
                    <span className="t-ui cv-when"><span>{p.outlet}</span><span>{p.when}</span></span>
                    <span className="t-body">{p.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
          <div className="cv-secs">
            {CV_SECTIONS.map((s) => (s.rows.some((r) => r[2]) ? (
              <section key={s.title} className="cv-sec cv-wide">
                <h2 className="t-display cv-org">{s.title}</h2>
                <ul className="cv-cards">
                  {s.rows.map(([when, what, m]) => (
                    <li key={when + what}>
                      {m && (
                        <a href={m.href} target="_blank" rel="noreferrer">
                          <img className="cv-media" src={m.src} alt={m.alt} width={480} height={600} loading="lazy" />
                        </a>
                      )}
                      <p className="t-ui">{when}</p>
                      <p className="t-body">{what}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : (
              <section key={s.title} className={s.rows.length > 2 ? 'cv-sec cv-wide' : 'cv-sec'}>
                <h2 className="t-display cv-org">{s.title}</h2>
                <dl className="cv-rows cv-rows-s t-body">
                  {s.rows.map(([k, v]) => <div key={k + v}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
              </section>
            )))}
          </div>
          <section ref={satRef} id="satelliti" className="cv-sec cv-press">
            <h2 className="t-display cv-h1">Ogni pianeta ha anche i suoi satelliti</h2>
            <ul className="cv-sats">
              {SATELLITES.map((s) => (
                <li key={s.title} data-sat>
                  <img className="cv-media" src={s.media.src} alt={s.media.alt} width={720} height={900} loading="lazy" />
                  <p className="t-ui">{s.credit}</p>
                  <h3 className="t-display cv-org">{s.title}</h3>
                  <p className="t-body">{s.body}</p>
                  {s.link && <a className="o-open t-action" href={s.link.href} target="_blank" rel="noreferrer">{s.link.label}</a>}
                </li>
              ))}
            </ul>
          </section>
          <section ref={endRef} className="cv-end">
            <h2 className="t-display cv-h1">Avvia un progetto</h2>
            <a className="send t-action" href="/#contatti">Scrivimi</a>
          </section>
        </main>
      </div>
      <CvPaper imageRef={paperRef} />
    </>
  );
}
