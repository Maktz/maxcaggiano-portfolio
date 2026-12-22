import { useEffect, useRef, type MouseEvent } from 'react';
import { useModal } from '@/hooks/useModal';
import type { WorkEntry } from '@/data/sistema';

interface Props {
  works: WorkEntry[];
  /** l'indirizzo di ogni lavoro; null per il posto libero, che apre la lettera */
  paths: (string | null)[];
  current: number;
  /** il lavoro indicato: dietro l'elenco la scena va da lui, con la sua copertina e il suo mondo */
  onPoint: (i: number) => void;
  onOpen: (i: number) => void;
  onClose: () => void;
}

/**
 * L'indice dei lavori: tutti i nomi insieme, per chi ne cerca uno e non vuole attraversare gli altri.
 * Non è una pagina a parte: la scena resta viva accanto, e passando sui nomi cambia universo.
 */
export default function WorkIndex({ works, paths, current, onPoint, onOpen, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useModal(ref, onClose);
  // il fuoco parte dal lavoro da cui si arriva, non dal primo
  const from = useRef(current);
  useEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>('.wi-list a')[from.current]?.focus({ preventScroll: true });
  }, []);
  const open = (i: number) => (e: MouseEvent) => {
    // con Cmd o Ctrl il lavoro si apre in un'altra scheda, come ogni link
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onOpen(i);
  };

  return (
    <div ref={ref} className="wi" role="dialog" aria-modal="true" aria-label="Tutti i lavori" data-nohold onClick={(e) => { if (!(e.target as Element).closest('a,button')) onClose(); }}>
      <div className="wi-bar t-ui">
        <span aria-hidden="true">Tutti i lavori</span>
        <div className="d-actions">
          <button type="button" onClick={onClose}>Chiudi</button>
        </div>
      </div>
      <ul className="wi-list">
        {works.map((w, i) => (
          <li key={w.title}>
            <a href={paths[i] ?? '#'} aria-current={i === current ? 'true' : undefined} onClick={open(i)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') onPoint(i); }} onFocus={() => onPoint(i)}>
              <span className="wi-name">{w.title}</span>
              {w.role && <span className="wi-role t-ui">{w.role}</span>}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
