# Stato — 13/12/2026
- Ultimo blocco: menu con salto immediato (Scene.jump: dissolvenza 0,2 s, scroll istantaneo, forme posate); "Il tuo progetto qui" apre la lettera in un modal (Letter.tsx), chiusura con Chiudi/Esc/clic fuori; vista grande della scheda chiusa da clic fuori dalla grafica.
- File: `src/lib/scene/engine.ts`, `src/components/sistema/{Experience,Letter,ProjectDossier}.tsx`, `src/styles/sistema.css`.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: valutare dal vivo il risveglio (forza 1.2 dell'impulso, 2,5 s fra due risvegli); eventuale battito del cerchio del cursore in idle come invito; poi iPhone reale.
