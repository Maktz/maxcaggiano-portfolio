import { useEffect, useRef } from 'react';
import { LostScene } from '@/lib/lost/lostScene';
import { reducedMotion } from '@/lib/motionPreference';
import { viewportSize } from '@/lib/viewport';

/** La pagina che non c'è. Nel linguaggio del sito: un'idea all'inizio è polvere, e questa lo è rimasta. */
export default function LostPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const spot = spotRef.current;
    if (!canvas || !spot) return undefined;
    const scene = new LostScene(canvas, reducedMotion);
    // senza WebGL il numero resta scritto
    document.documentElement.classList.toggle('no-gl', !scene.ok);
    const measure = () => {
      const r = spot.getBoundingClientRect();
      scene.layout(...viewportSize(), { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width });
    };
    // il numero si disegna con il font dei titoli: si misura quando è arrivato
    void document.fonts.load('600 100px "MC"').then(() => document.fonts.ready).catch(() => undefined).finally(measure);
    const move = (e: PointerEvent) => scene.setMouse(e.clientX, e.clientY, true);
    const off = () => scene.setMouse(0, 0, false);
    const up = (e: PointerEvent) => { if (e.pointerType !== 'mouse') off(); };
    addEventListener('resize', measure);
    addEventListener('pointermove', move);
    addEventListener('pointerdown', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', off);
    document.addEventListener('mouseleave', off);
    return () => {
      removeEventListener('resize', measure);
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', off);
      document.removeEventListener('mouseleave', off);
      scene.dispose();
    };
  }, []);

  return (
    <div className="lost">
      <canvas ref={canvasRef} className="lost-gl" aria-hidden="true" />
      <header><a className="lost-home t-ui" href="/">Max Caggiano</a></header>
      <div ref={spotRef} className="lost-n t-display" aria-hidden="true">404</div>
      <main className="lost-text">
        <h1 className="lost-h">Questa pagina è rimasta polvere</h1>
        <p className="t-body">L’indirizzo che hai aperto non esiste, o non esiste più. Il resto dell’universo è al suo posto.</p>
        <div className="lost-act">
          <a className="send t-action" href="/#lavori">Guarda i lavori</a>
          <a className="o-open t-action" href="/">Torna all’inizio</a>
        </div>
      </main>
    </div>
  );
}
