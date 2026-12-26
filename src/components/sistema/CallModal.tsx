import { useEffect, useRef, useState } from 'react';
import { useModal } from '@/hooks/useModal';
import { CAL_LINK, showCalendar } from '@/lib/booking';

/** Il calendario delle call, sopra la scena come la lettera: si chiude da "Chiudi", con Esc o con un clic fuori. */
export default function CallModal({ onClose, leaving }: { onClose: () => void; leaving: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'wait' | 'ready' | 'fail'>('wait');
  useModal(ref, onClose);
  const first = () => ref.current?.querySelector('button')?.focus();
  useEffect(() => {
    const box = host.current;
    if (!box) return;
    // un nodo nuovo a ogni apertura: Cal.com riempie quello che riceve e non lo svuota
    const at = document.createElement('div');
    box.append(at);
    let on = true;
    showCalendar(at, () => { if (on) setState('ready'); }, () => { if (on) setState('fail'); });
    first();
    return () => { on = false; at.remove(); };
  }, []);

  return (
    <div className={leaving ? 'dossier lm out' : 'dossier lm'} role="dialog" aria-modal="true" aria-labelledby="cm-t" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="d-back" onClick={onClose} aria-hidden="true" />
      <div className="lm-panel cm-panel" ref={ref}>
        <div className="lm-bar t-ui">
          <h2 id="cm-t">Prenota una call</h2>
          <div className="d-actions">
            <button type="button" onClick={onClose}>Chiudi</button>
          </div>
        </div>
        {state !== 'ready' && (
          <p className="t-body cm-note" role="status">
            {state === 'wait' ? 'Apro il calendario.' : <>Il calendario non si apre. Prova da <a href={`https://cal.com/${CAL_LINK}`} target="_blank" rel="noreferrer">Cal.com</a>.</>}
          </p>
        )}
        <div ref={host} className="cm-cal" data-ready={state === 'ready' || undefined} />
        {/* uscendo dal calendario col Tab si torna a "Chiudi", non alla pagina sotto */}
        <span tabIndex={0} onFocus={first} aria-hidden="true" />
      </div>
    </div>
  );
}
