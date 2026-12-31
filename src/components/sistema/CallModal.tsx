import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useModal } from '@/hooks/useModal';
import { LINKEDIN_URL } from '@/data/cv';
import { CAL_LINK, showCalendar } from '@/lib/booking';
import { freeSlotNow } from '@/lib/freeSlot';
import { askMonth, dayKey, dayName, gridOf, monthAdd, monthName, monthNow, timeOf, zone, type Month } from '@/lib/callDays';
import Odometer from './Odometer';

const WEEK = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
/** Quanti mesi avanti si può guardare. */
const AHEAD = 5;
/** Gli orari di una giornata piena, per le cornici che li aspettano. */
const SLOTS = 8;

/** Una cornice vuota mentre si aspetta: ognuna si accende e si spegne per conto suo. */
function Frame({ i, className = '' }: { i: number; className?: string }) {
  return <span className={`sk ${className}`.trim()} style={{ '--i': i } as CSSProperties} aria-hidden="true" />;
}

/** Il modulo di Cal.com per l'orario scelto, o il loro calendario intero se il nostro non risponde. Finché arriva, le sue cornici. */
function Cal({ slot }: { slot?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'wait' | 'ready' | 'fail'>('wait');
  useEffect(() => {
    const box = host.current;
    if (!box) return undefined;
    // un nodo nuovo a ogni apertura: Cal.com riempie quello che riceve e non lo svuota
    const at = document.createElement('div');
    box.append(at);
    let on = true;
    showCalendar(at, () => { if (on) setState('ready'); }, () => { if (on) setState('fail'); }, slot);
    return () => { on = false; at.remove(); };
  }, [slot]);
  return (
    <div className="cm-cal">
      <p className="sr" role="status">{state === 'wait' ? 'Carico il modulo.' : ''}</p>
      {state === 'wait' && (
        <div className="cm-ghost" aria-hidden="true">
          {[0, 1].map((n) => <div key={n}><Frame i={n * 2} className="line" /><Frame i={n * 2 + 1} className="field" /></div>)}
          <div><Frame i={4} className="line" /><Frame i={5} className="area" /></div>
          <div className="cm-ghost-go"><Frame i={6} className="btn" /><Frame i={7} className="btn" /></div>
        </div>
      )}
      {state === 'fail' && <p className="t-body">Il modulo non si apre. Prova da <a href={`https://cal.com/${CAL_LINK}`} target="_blank" rel="noreferrer">Cal.com</a>.</p>}
      <div ref={host} className="cm-host" data-ready={state === 'ready' || undefined} />
    </div>
  );
}

/**
 * Prenotare una call: prima il giorno e l'ora, sul calendario del sito, poi nome ed email nel modulo di Cal.com,
 * che si carica solo a quel punto. Sopra la scena come la lettera: si chiude da "Chiudi", con Esc o con un clic fuori.
 */
export default function CallModal({ onClose, leaving }: { onClose: () => void; leaving: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useModal(ref, onClose);
  const [tz] = useState(zone);
  const [first] = useState(() => monthNow());
  // il pulsante che apre questa finestra sa già qual è il primo posto libero: si comincia da quel mese
  const [month, setMonth] = useState(() => {
    const soon = freeSlotNow();
    return soon ? monthNow(new Date(soon.at)) : first;
  });
  const [got, setGot] = useState<Record<string, Month | null>>({});
  const [day, setDay] = useState<string | null>(null);
  const [at, setAt] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const days = got[month];
  const turned = useRef(false);
  // chi ha appena scelto da tastiera non deve ricominciare dall'inizio della pagina
  const focus = useRef<string | null>('.d-actions button');
  useEffect(() => {
    if (!focus.current) return;
    ref.current?.querySelector<HTMLElement>(focus.current)?.focus({ preventScroll: true });
    focus.current = null;
  });

  useEffect(() => {
    if (!CAL_LINK) return undefined;
    let on = true;
    void askMonth(month, tz).then((d) => {
      if (!on) return;
      if (!d) { setLost(true); return; }
      setGot((g) => ({ ...g, [month]: d }));
      const open = Object.keys(d).sort();
      // a fine mese può non esserci più posto: si apre già su quello dopo
      if (!open.length && !turned.current && month === first) { setMonth(monthAdd(first, 1)); return; }
      setDay((v) => (v?.startsWith(month) ? v : open[0] ?? null));
      // il mese dopo si prepara intanto
      if (month < monthAdd(first, AHEAD)) void askMonth(monthAdd(month, 1), tz);
    });
    return () => { on = false; };
  }, [month, tz, first]);

  const turn = (n: number) => { turned.current = true; setMonth((m) => monthAdd(m, n)); };
  const times = (day && days?.[day]) || null;
  const here = tz === 'Europe/Rome' ? 'Orari italiani' : `Orari nel tuo fuso, ${tz.replace(/_/g, ' ')}`;

  return (
    <div className={leaving ? 'dossier lm out' : 'dossier lm'} role="dialog" aria-modal="true" aria-labelledby="cm-t" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="d-back" onClick={onClose} aria-hidden="true" />
      <div className={CAL_LINK ? 'lm-panel cm-panel' : 'lm-panel'} ref={ref}>
        <div className="lm-bar t-ui">
          <span>Mezz’ora su Google Meet</span>
          <div className="d-actions">
            <button type="button" onClick={onClose}>Chiudi</button>
          </div>
        </div>
        <div className="cm-top">
          <h2 id="cm-t" className="d-title t-display">Prenota una call</h2>
          {CAL_LINK && !at && <p className="t-body">Mi racconti il tuo brand e vediamo da dove partire.</p>}
        </div>

        {/* finché il calendario non è collegato l'invito porta dove una risposta arriva davvero */}
        {!CAL_LINK ? (
          <div className="cm-soon">
            <p className="t-lead">Il calendario arriva fra poco. Intanto scrivimi su LinkedIn: dimmi di che brand si tratta e quando sei libero, e la fissiamo lì.</p>
            <a className="send t-action" href={LINKEDIN_URL} target="_blank" rel="noreferrer">Scrivimi su LinkedIn</a>
          </div>
        ) : lost ? (
          <Cal />
        ) : at && day ? (
          <div className="cm-form">
            <div className="cm-when">
              <p className="cm-day">{dayName(day)}</p>
              <p className="cm-hour t-display"><Odometer value={timeOf(at, tz)} /></p>
              <button type="button" className="o-open t-action" onClick={() => { setAt(null); focus.current = '.cm-grid [aria-pressed=true]'; }}>Cambia orario</button>
            </div>
            <Cal slot={at} />
          </div>
        ) : (
          <div className="cm-pick">
            <div>
              <div className="cm-head">
                <p className="cm-day" aria-live="polite">{monthName(month)}</p>
                <div>
                  <button type="button" onClick={() => turn(-1)} disabled={month <= first} aria-label="Mese precedente"><ArrowLeft aria-hidden="true" /></button>
                  <button type="button" onClick={() => turn(1)} disabled={month >= monthAdd(first, AHEAD)} aria-label="Mese successivo"><ArrowRight aria-hidden="true" /></button>
                </div>
              </div>
              <div className="cm-week t-ui" aria-hidden="true">{WEEK.map((d) => <span key={d}>{d}</span>)}</div>
              <div className="cm-grid" key={month} role="group" aria-label={`Giorni di ${monthName(month)}`} aria-busy={!days}>
                {gridOf(month).map((d, i) => {
                  if (!d) return <span key={i} />;
                  if (!days) return <span key={i}><Frame i={i} /></span>;
                  const key = dayKey(month, d), free = days[key]?.length ?? 0;
                  if (!free) return <span key={i} className="no" aria-hidden="true">{d}</span>;
                  return <button key={i} type="button" style={{ '--i': i } as CSSProperties} aria-pressed={key === day} aria-label={`${dayName(key)}, ${free === 1 ? 'un orario libero' : `${free} orari liberi`}`} onClick={() => setDay(key)}>{d}</button>;
                })}
              </div>
            </div>
            <div className="cm-times">
              <p className="cm-day" aria-live="polite">{days ? (times && day ? dayName(day) : 'Questo mese è pieno') : <Frame i={3} className="line big" />}</p>
              <div className="cm-slots" key={day}>
                {times
                  ? times.map((t, i) => <button key={t} type="button" style={{ '--i': i } as CSSProperties} onClick={() => { setAt(t); focus.current = '.cm-when button'; }}>{timeOf(t, tz)}</button>)
                  : !days && Array.from({ length: SLOTS }, (_, i) => <span key={i}><Frame i={i * 2 + 1} /></span>)}
              </div>
              <p className="t-ui cm-zone">{here}</p>
            </div>
          </div>
        )}
        {/* uscendo dal calendario col Tab si torna a "Chiudi", non alla pagina sotto */}
        <span tabIndex={0} onFocus={() => ref.current?.querySelector('button')?.focus()} aria-hidden="true" />
      </div>
    </div>
  );
}
