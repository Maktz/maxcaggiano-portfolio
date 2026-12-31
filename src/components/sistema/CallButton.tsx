import { askMonth, monthOpen, zone } from '@/lib/callDays';
import { useFreeSlot } from '@/lib/freeSlot';
import Odometer from './Odometer';

/**
 * «Prenota una call»: un foglio di calendario che spunta dall'angolo in basso a destra, fermo lì in ogni pagina.
 * Il numero è il primo giorno libero per davvero, letto da Cal.com; il foglio sale e dice anche l'ora, sotto il cursore,
 * in idle e, con `hello`, una volta all'arrivo. La scritta non si sposta: chi sta per premerla la ritrova dov'era.
 * Il numero gira come in una slot machine e si ferma sul giorno. Senza una data (calendario pieno o muto) il foglio dice quanto dura.
 * `small` è quello del telefono, largo la metà: accanto ci devono stare le parole del menu.
 */
export default function CallButton({ onClick, hello, small }: { onClick: () => void; hello?: boolean; small?: boolean }) {
  const s = useFreeSlot();
  // gli orari si chiedono appena il cursore o il dito ci arriva: quando la finestra si apre spesso ci sono già
  const warm = () => void askMonth(monthOpen(s), zone());
  return (
    <button
      type="button"
      className={['bar-call', small ? 'small' : '', hello ? 'hello' : ''].join(' ').trim()}
      onClick={onClick}
      onPointerEnter={warm}
      onFocus={warm}
      aria-label={s ? `Prenota una call. Primo posto libero: ${s.day} ${s.date} ${s.month} alle ${s.time}` : 'Prenota una call di 30 minuti'}
    >
      <span className="bc-sheet" aria-hidden="true" />
      {small ? (
        <>
          <span className="bc-up" aria-hidden="true">
            <span>{s ? 'Primo posto' : 'Scegli tu'}</span>
            <span>{s ? s.day : 'il giorno'}</span>
            <span>{s ? `ore ${s.time}` : 'e l’ora'}</span>
          </span>
          <span className="bc-day" aria-hidden="true">
            <b><Odometer value={s?.date ?? '30′'} /></b>
            <strong>Prenota<br />una call</strong>
          </span>
        </>
      ) : (
        <>
          <span className="bc-up" aria-hidden="true">
            <span>{s ? 'Primo posto libero' : 'Sul calendario'}</span>
            <span>{s ? `${s.day}, ore ${s.time}` : 'scegli giorno e ora'}</span>
          </span>
          <span className="bc-day" aria-hidden="true">
            <b><Odometer value={s?.date ?? '30'} /></b>
            <span><span>{s?.month ?? 'minuti'}</span><strong>Prenota una call</strong></span>
          </span>
        </>
      )}
    </button>
  );
}
