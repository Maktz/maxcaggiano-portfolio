import type { RefObject } from 'react';
import { CV_ENTRIES, CV_INTRO, CV_SECTIONS, LINKEDIN_URL } from '@/data/cv';

/**
 * Lo stesso CV su carta: compare solo in stampa e nel PDF. Stessi dati della pagina, ma dal più recente,
 * come lo legge chi seleziona. Sta in una pagina: dei committenti c'è il nome, i lavori si guardano sul sito.
 */
export default function CvPaper({ imageRef }: { imageRef: RefObject<HTMLImageElement> }) {
  return (
    <div className="paper">
      <header className="paper-head">
        <div>
          <h1>{CV_INTRO.name}</h1>
          <p className="paper-role">{CV_INTRO.role}</p>
          <p>{CV_INTRO.body}</p>
          <p className="paper-links"><a href="https://maxcaggiano.it">maxcaggiano.it</a><a href={LINKEDIN_URL}>LinkedIn</a></p>
        </div>
        <img ref={imageRef} alt="" />
      </header>
      <h2>Esperienze</h2>
      {CV_ENTRIES.map((e) => (
        <article key={e.id}>
          <p className="paper-when">{e.period}</p>
          <div>
            <h3>{e.org} <span>{e.role}{e.place && `, ${e.place}`}</span></h3>
            <p>
              {e.body}{e.clients && ` ${e.clients.map(([who]) => who).join(', ')}.`}
              {(e.stats || e.points) && ` ${[e.stats?.map((s) => s.join(' ')).join(', '), ...(e.points ?? [])].filter(Boolean).join('. ')}.`}
            </p>
          </div>
        </article>
      ))}
      <div className="paper-secs">
        {CV_SECTIONS.map((s) => (
          <section key={s.title}>
            <h2>{s.title}</h2>
            {s.rows.map(([k, v]) => <div className="paper-row" key={k + v}><span>{k}</span><span>{v}</span></div>)}
          </section>
        ))}
      </div>
    </div>
  );
}
