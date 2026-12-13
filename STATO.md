# Stato — 13/12/2026
- Ultimo blocco: regia delle onde per sezione (`src/lib/scene/ripples.ts`): crescono dal primo scroll e aprono la sfera in nube; dopo i lavori solo da fermi (cubo sempre, Atterriamo/Chi sono solo in idle); contatti con battito di cuore e idle con la sola nebulosa al centro.
- File: `src/lib/scene/{ripples,engine,journey,shaders}.ts`, `src/styles/sistema.css`. Lo snap non riporta più indietro dentro il tratto fermo di una stazione.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel (solo su richiesta).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: provare dal vivo crescita/strappo delle onde in apertura, snap su Atterriamo, intensità del battito (`BPM` in ripples.ts, `.09` nello shader); poi iPhone reale.
