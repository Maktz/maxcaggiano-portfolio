import { useEffect, useMemo, useRef, useState } from 'react';
import type { Project } from '@/data/projects';
import type { Shot } from '@/data/stage';
import { useModal } from '@/hooks/useModal';
import { canSend, canStory, copyLink, sendLink, sendStory, storyOf } from '@/lib/share';

interface Props {
  project: Project;
  role: string;
  cover: Shot | undefined;
  onClose: () => void;
  leaving: boolean;
}

/**
 * Il pannello per condividere un lavoro: sul telefono sale dal basso, come nei social. A sinistra si vede già
 * la storia che partirà; a destra le azioni, dalla più ricca alla più semplice.
 */
export default function ShareSheet({ project, role, cover, onClose, leaving }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState('');
  useModal(ref, onClose);
  useEffect(() => { ref.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); }, []);
  // l'immagine si prepara all'apertura: il pannello del telefono si apre solo nello stesso istante del tocco
  useEffect(() => {
    let on = true;
    storyOf(project, role, cover).then((f) => { if (on) setFile(f); }, () => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [project, role, cover]);
  const src = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file]);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  const tell = (ok: string) => (done: boolean) => { if (done) setNote(ok); };
  const oops = () => setNote('Non sono riuscito ad aprire la condivisione. Copia il link.');
  const story = file !== null && canStory(file);

  return (
    <div className={leaving ? 'dossier lm sh out' : 'dossier lm sh'} role="dialog" aria-modal="true" aria-labelledby="sh-t" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="d-back" onClick={onClose} aria-hidden="true" />
      <div className="lm-panel sh-panel" ref={ref}>
        <div className="lm-bar t-ui">
          <h2 id="sh-t">Condividi {project.title}</h2>
          <div className="d-actions">
            <button type="button" onClick={onClose}>Chiudi</button>
          </div>
        </div>
        <div className="sh-body">
          {!failed && <div className="sh-card">{src && <img src={src} alt={`La storia pronta: ${project.title}, ${role}`} />}</div>}
          <div className="sh-go">
            {!failed && (story || !file
              ? <button type="button" className="send t-action" disabled={!file} onClick={() => { if (file) sendStory(project, file).then(tell('Il link è negli appunti: incollalo nello sticker della storia.'), oops); }}>Metti nella storia</button>
              : <a className="send t-action" href={src} download={file.name} onClick={() => { void copyLink(project).then(tell('Immagine scaricata, e il link è negli appunti.')); }}>Scarica la storia</a>)}
            {canSend && <button type="button" className="send plain t-action" onClick={() => { sendLink(project).catch(oops); }}>Invia a qualcuno</button>}
            <button type="button" className="send plain t-action" onClick={() => { void copyLink(project).then((ok) => setNote(ok ? 'Link copiato.' : 'Il browser non mi lascia copiare: il link è nella barra dell’indirizzo.')); }}>Copia il link</button>
            <p className="t-ui sh-note" role="status">{note}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
