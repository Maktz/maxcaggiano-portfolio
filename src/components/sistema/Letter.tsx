import { useEffect, useRef, type FormEvent } from 'react';

interface LetterProps {
  /** prefisso degli id dei campi: la lettera compare due volte, nei contatti e nel modal */
  id: string;
  note: string;
  onSubmit: (e: FormEvent) => void;
  onInput: (e: FormEvent<HTMLFormElement>) => void;
}

/** Il modulo è una lettera da completare: tre spazi bianchi dentro una frase, invece di tre caselle. */
export function Letter({ id, note, onSubmit, onInput }: LetterProps) {
  return (
    <form onSubmit={onSubmit} onInput={onInput}>
      <p className="t-lead letter">
        Ciao Max, sono{' '}
        <input id={`${id}-n`} aria-label="Nome" placeholder="nome e cognome" autoComplete="name" size={15} />. Ti scrivo per{' '}
        <input id={`${id}-p`} aria-label="Il progetto" placeholder="il progetto, in due parole" size={24} />. Rispondimi a{' '}
        <input id={`${id}-e`} aria-label="Email" placeholder="la tua email" type="email" autoComplete="email" size={18} />.
      </p>
      <button className="send t-action" type="submit">
        Invia
      </button>
      <p className="t-body note" role="status">
        {note}
      </p>
    </form>
  );
}

interface ModalProps extends Omit<LetterProps, 'id'> {
  onClose: () => void;
}

/**
 * "Il tuo progetto qui" apre la lettera in un modal sopra la scena, invece di portare ai contatti
 * attraversando tutto il sito. Si chiude da "Chiudi", con Esc o con un clic fuori dal pannello.
 */
export default function LetterModal({ onClose, ...letter }: ModalProps) {
  const firstRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    firstRef.current?.querySelector('input')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      root.style.overflow = prev;
      before?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="dossier lm" role="dialog" aria-modal="true" aria-labelledby="lm-t" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="d-back" onClick={onClose} aria-hidden="true" />
      <div className="lm-panel" ref={firstRef}>
        <div className="lm-bar t-ui">
          <span>Il tuo progetto</span>
          <div className="d-actions">
            <button type="button" onClick={onClose}>Chiudi</button>
          </div>
        </div>
        <h2 id="lm-t" className="d-title t-display">Avvia un progetto</h2>
        <Letter id="lm" {...letter} />
      </div>
    </div>
  );
}
