import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { reducedMotion } from '@/lib/motionPreference';
import { sound } from '@/lib/sound/sound';

/** Quanti giri interi fa un rullo prima di fermarsi. */
const TURNS = 2;
/** Fra quanti secondi si vede ferma la cifra `k`: la frenata è lunga, e l'occhio la dà per arrivata a due terzi (`.od-w` in sistema.css). */
const landAt = (k: number): number => (1.25 + k * 0.17) * 0.68;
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
  const chars = [...value];
  const all = chars.filter((c) => /\d/.test(c)).length;
  const digits = useRef(all);
  digits.current = all;
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setGo(true);
      io.disconnect();
      sound.reel(Array.from({ length: digits.current }, (_, k) => landAt(k)));
    }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  if (reducedMotion || !all) return <>{value}</>;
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
