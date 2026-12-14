# Stato — 13/12/2026
- Ultimo blocco: lavori su telefono di nuovo con nome centrato (un solo nome visibile, testo sotto sul margine); titoli ridisegnati se il font arriva tardi (Safari: fonts.ready + loadingdone).
- File: `src/lib/scene/{journey,engine}.ts`, `src/components/sistema/Experience.tsx`. In produzione il display è Mona Sans: i file RG non sono nel repo.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: valutare dal vivo il risveglio (forza 1.2 dell'impulso, 2,5 s fra due risvegli); eventuale battito del cerchio del cursore in idle come invito; poi iPhone reale.
