import { kernRuns } from '@/lib/kern';

/** Un titolo con la sua crenatura: l'ultima lettera di ogni pezzo porta lo spazio in più, il resto è testo normale. */
export default function Kern({ children }: { children: string }) {
  return (
    <>
      {kernRuns(children).map(({ s, add, own }, i) => (add ? [
        s.slice(0, -1),
        <span key={i} style={{ letterSpacing: `calc(var(--track) + ${(add + own).toFixed(3)}em)` }}>{s.slice(-1)}</span>,
      ] : s))}
    </>
  );
}
