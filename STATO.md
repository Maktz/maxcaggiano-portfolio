# Stato — 13/12/2026
- Ultimo blocco: risveglio dall'idle (wake in engine.ts): il primo gesto fa partire un'onda dal cursore (o dal centro della nebulosa per rotella/tastiera), la nebulosa si richiude e i testi rientrano in .9 s.
- File: `src/lib/scene/engine.ts`, `src/styles/sistema.css`. Prima: idle dopo 18 s, metodo su due colonne, cubo al 40%.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: valutare dal vivo il risveglio (forza 1.2 dell'impulso, 2,5 s fra due risvegli); eventuale battito del cerchio del cursore in idle come invito; poi iPhone reale.
