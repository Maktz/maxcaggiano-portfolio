import { forwardRef, type CSSProperties, type FormEvent } from 'react';

interface Props {
  name: string;
  onName: (v: string) => void;
  onStart: () => void;
}

/** Oltre queste lettere il nome non starebbe nella riga: si rimpicciolisce tutta la frase. */
const FITS = 15;

/**
 * L'ultimo posto fra i lavori è di chi guarda. È la frase dell'apertura con il soggetto da scrivere:
 * il nome colora la nebulosa mentre lo si scrive, e il pulsante lo porta già dentro la lettera.
 */
const YourBrand = forwardRef<HTMLInputElement, Props>(({ name, onName, onStart }, ref) => {
  const submit = (e: FormEvent) => { e.preventDefault(); onStart(); };
  return (
    <form className="yb" onSubmit={submit}>
      <p className="yb-t t-display" style={{ '--fit': Math.min(1, FITS / Math.max(FITS, name.length)) } as CSSProperties}>
        {/* la copia invisibile dà al campo la larghezza esatta di quello che c'è scritto */}
        <span className={name ? 'yb-name' : 'yb-name empty'} data-text={name || 'Il tuo brand'}>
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
            onChange={(e) => onName(e.target.value)}
          />
        </span>
        <span>merita il suo universo</span>
      </p>
      <p className="yb-p t-body">Questo posto è libero. Scrivi il nome, poi raccontami chi vuoi portarci dentro. Il world building comincia da lì, che si tratti di un marchio, un sito o un festival.</p>
      <button type="submit" className="send t-action">Avvia il progetto</button>
    </form>
  );
});
YourBrand.displayName = 'YourBrand';
export default YourBrand;
