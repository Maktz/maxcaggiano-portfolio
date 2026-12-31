import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { reducedMotion } from '@/lib/motionPreference';

/** Quanti giri interi fa un rullo prima di fermarsi. */
const TURNS = 2;
/** Un rullo: le dieci cifre, tante volte quanti sono i giri più l'ultimo. */
const ROLL = Array.from({ length: (TURNS + 1) * 10 }, (_, i) => i % 10).join('\n');

/**
 * Un dato che gira come in una slot machine: quando entra in vista ogni cifra scorre nel suo rullo e si ferma, da sinistra
 * a destra. Succede una volta sola; se poi il valore cambia, girano solo le cifre diverse. Le parole attorno stanno ferme.
 * La cifra vera resta sotto, trasparente: tiene la larghezza e la riga, e chi usa un lettore di schermo sente solo il dato.
 */
export default function Odometer({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [go, setGo] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setGo(true); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  if (reducedMotion || !/\d/.test(value)) return <>{value}</>;
  const chars = [...value];
  const all = chars.filter((c) => /\d/.test(c)).length;
  let k = -1;
  return (
    <span ref={ref} className="od">
      <span className="sr">{value}</span>
      <span aria-hidden="true">
        {chars.map((c, i) => {
          if (!/\d/.test(c)) return <span key={`c${i}`}>{c}</span>;
          k += 1;
          // le cifre si contano da destra: se il numero si allunga, le unità restano le unità
          return (
            <span key={`d${all - k}`} className="od-d" style={{ '--n': go ? TURNS * 10 + Number(c) : (k * 3 + 4) % 10, '--k': k } as CSSProperties}>
              <span>{c}</span>
              <span className="od-w"><span>{ROLL}</span></span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
