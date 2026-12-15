# Stato — 15/12/2026
- Ultimo blocco: grafiche di processo. Campo `processImages` in Sanity (tag, immagine, didascalia, tipo), richiamo `[[tag]]` nel testo → la scheda divide il testo lì e mostra la grafica; riquadro "Come compilare" in cima a ogni progetto.
- File: `studio/schemaTypes/project.ts`, `studio/components/ProjectGuide.tsx`, `src/lib/storyText.ts` (placeFigures), `src/sanity/*`, `ProjectDossier.tsx`, `sistema.css`.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: Max valida su Life Design Festival ([[storia-instagram]], Studio già pubblicato su maxcaggianocms.sanity.studio); se va bene, aggiungere grafiche di processo agli altri progetti.
