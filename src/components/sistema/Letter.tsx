import Kern from './Kern';
import { useEffect, useRef, type FormEvent } from 'react';
import { useModal } from '@/hooks/useModal';

interface LetterProps {
  /** prefisso degli id dei campi: la lettera compare due volte, nei contatti e nel modal */
  id: string;
  note: string;
  onSubmit: (e: FormEvent) => void;
  onInput: (e: FormEvent<HTMLFormElement>) => void;
  /** il nome già scritto in "Spazio libero" */
  project?: string;
  /** apre il calendario; manca finché non c'è un calendario da aprire */
  onCall?: () => void;
}

/** Il modulo è una lettera da completare: tre spazi bianchi dentro una frase, invece di tre caselle. */
export function Letter({ id, note, onSubmit, onInput, onCall, project }: LetterProps) {
  return (
    <form onSubmit={onSubmit} onInput={onInput}>
      <p className="t-lead letter">
        Ciao Max, sono{' '}
        <span><input id={`${id}-n`} aria-label="Nome" placeholder="nome e cognome" autoComplete="name" size={15} />.</span> Ti&nbsp;scrivo per{' '}
        <span><input id={`${id}-p`} aria-label="Il progetto" placeholder="il progetto, in due parole" defaultValue={project} size={24} />.</span> Rispondimi a{' '}
        <span><input id={`${id}-e`} aria-label="Email" placeholder="la tua email" type="email" autoComplete="email" size={18} />.</span>
      </p>
      <div className="l-go">
        <button className="send t-action" type="submit">
          Invia
        </button>
        {onCall && <button className="o-open t-action" type="button" onClick={onCall}>Prenota una call</button>}
      </div>
      <p className="t-body note" role="status">
        {note}
      </p>
    </form>
  );
}

interface ModalProps extends Omit<LetterProps, 'id'> {
  onClose: () => void;
  leaving: boolean;
}

/**
 * "Spazio libero" apre la lettera in un modal sopra la scena, invece di portare ai contatti
 * attraversando tutto il sito. Si chiude da "Chiudi", con Esc o con un clic fuori dal pannello.
 */
export default function LetterModal({ onClose, leaving, ...letter }: ModalProps) {
  const firstRef = useRef<HTMLDivElement>(null);
  useModal(firstRef, onClose);
  useEffect(() => {
    firstRef.current?.querySelector('input')?.focus();
  }, []);

  return (
    <div className={leaving ? 'dossier lm out' : 'dossier lm'} role="dialog" aria-modal="true" aria-labelledby="lm-t" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="d-back" onClick={onClose} aria-hidden="true" />
      <div className="lm-panel" ref={firstRef}>
        <div className="lm-bar t-ui">
          <span>Il tuo progetto</span>
          <div className="d-actions">
            <button type="button" onClick={onClose}>Chiudi</button>
          </div>
        </div>
        <h2 id="lm-t" className="d-title t-display"><Kern>{'Avvia un progetto'}</Kern></h2>
        <Letter id="lm" {...letter} />
      </div>
    </div>
  );
}
