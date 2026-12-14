# Stato — 13/12/2026
- Ultimo blocco: sistema mobile unico (journey.ts, ramo narrow): apertura e polvere col titolo nello stesso punto al centro della nebulosa; metodo, chi sono, contatti con forma piccola in alto a sinistra (cy .6) e titolo a ty .14; lavori con copertina e nome al centro; preloader 64px; scheda progetto scorrevole con barra piena.
- File: `src/lib/scene/journey.ts`, `src/styles/sistema.css`. Prima: nome dei lavori centrato, titoli ridisegnati se il font arriva tardi.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: valutare dal vivo il risveglio (forza 1.2 dell'impulso, 2,5 s fra due risvegli); eventuale battito del cerchio del cursore in idle come invito; poi iPhone reale.
