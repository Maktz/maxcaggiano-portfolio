import Kern from './Kern';
import { forwardRef, useLayoutEffect, useRef, type FormEvent } from 'react';
import { fitText } from '@/lib/fitText';
import type { SheetArt } from '@/lib/scene/titles';
import { sound } from '@/lib/sound/sound';

interface Props {
  name: string;
  tall: boolean;
  onName: (v: string) => void;
  onStart: () => void;
  /** sugli schermi larghi la scritta la disegna la scena, dentro il foglio: qui la si misura e basta */
  onLay?: (art: SheetArt) => void;
}

const FREE = 'Spazio libero';
/** Fin qui il nome sta su una riga sola, da un margine all'altro: più lungo andrebbe a capo, e a capo è più grande. */
const ONE_LINE = 16;

/**
 * L'ultimo posto fra i lavori in evidenza è in affitto: un cartellone vuoto, con la scritta che ci si trova sopra per strada.
 * Sotto, dove gli altri lavori hanno il nome, c'è un campo: chi scrive vede il suo brand prendere il posto della scritta
 * e il foglio la sua tinta, come se la copertina fosse già la sua. Il pulsante porta quel nome dentro la lettera.
 */
const YourBrand = forwardRef<HTMLInputElement, Props>(({ name, tall, onName, onStart, onLay }, ref) => {
  const box = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLParagraphElement>(null);
  const lay = useRef(onLay);
  lay.current = onLay;
  const text = name.trim() || FREE;
  useLayoutEffect(() => {
    const b = box.current;
    const t = big.current;
    if (!b || !t) return undefined;
    let on = true;
    const g = document.createElement('canvas').getContext('2d');
    const look = () => {
      if (!on || !b.clientHeight) return;
      const px = fitText(t, b, 32, 460);
      if (!lay.current || !g) return;
      const cs = getComputedStyle(t);
      g.font = `${cs.fontWeight} ${px}px ${cs.fontFamily}`;
      const up = g.measureText('S').fontBoundingBoxAscent;
      lay.current({ px, words: [...t.children].map((w) => { const r = w.getBoundingClientRect(); return { text: w.textContent ?? '', x: r.left, y: r.top + up }; }) });
    };
    look();
    const see = new ResizeObserver(look);
    see.observe(b);
    void document.fonts.ready.then(look);
    return () => { on = false; see.disconnect(); };
  }, [text, tall]);
  const submit = (e: FormEvent) => { e.preventDefault(); onStart(); };
  return (
    <form className="yb" onSubmit={submit}>
      <div ref={box} className="yb-box">
        <p ref={big} className={!tall && text.length <= ONE_LINE ? 'yb-big t-display one' : 'yb-big t-display'}>
          {text.split(/\s+/).map((w, i, all) => [<span key={i}><Kern>{w}</Kern></span>, i < all.length - 1 ? ' ' : ''])}
        </p>
      </div>
      <div className="yb-row">
        {/* la copia invisibile dà al campo la larghezza esatta di quello che c'è scritto */}
        <span className={name ? 'yb-name w-name t-display' : 'yb-name w-name t-display empty'} data-text={name || 'Il tuo brand'}>
          <input
            ref={ref}
            aria-label="Il nome del tuo brand"
            placeholder="Il tuo brand"
            value={name}
            maxLength={32}
            size={1}
            autoComplete="organization"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(e) => { sound.type(e.target.value, name); onName(e.target.value); }}
          />
        </span>
        <button type="submit" className="send t-action">Avvia il progetto</button>
      </div>
      <p className="t-body">Il prossimo lavoro in evidenza lo facciamo insieme.</p>
    </form>
  );
});
YourBrand.displayName = 'YourBrand';
export default YourBrand;
