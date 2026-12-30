import { useFreeSlot } from '@/lib/freeSlot';

/**
 * «Prenota una call»: un foglio di calendario che pende dal bordo dello schermo. Il numero è il primo giorno libero
 * per davvero, letto da Cal.com; scendendo dice anche l'ora. Scende sotto il cursore, in idle e, con `hello`, una volta
 * all'arrivo. Senza una data (calendario pieno o muto) il foglio dice quanto dura.
 */
export default function CallButton({ onClick, hello }: { onClick: () => void; hello?: boolean }) {
  const s = useFreeSlot();
  return (
    <button
      type="button"
      className={hello ? 'hud-call hello' : 'hud-call'}
      onClick={onClick}
      aria-label={s ? `Prenota una call. Primo posto libero: ${s.day} ${s.date} ${s.month} alle ${s.time}` : 'Prenota una call di 30 minuti'}
    >
      <span className="hc-sheet" aria-hidden="true">
        <span className="hc-up">
          <span>{s ? 'Primo posto libero' : 'Sul calendario'}</span>
          <span>{s ? `${s.day}, ore ${s.time}` : 'scegli giorno e ora'}</span>
        </span>
        <span className="hc-down">
          <b>{s?.date ?? 30}</b>
          <span><span>{s?.month ?? 'minuti'}</span><strong>Prenota una call</strong></span>
        </span>
      </span>
    </button>
  );
}
