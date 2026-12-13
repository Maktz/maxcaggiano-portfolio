# Stato — 13/12/2026
- Ultimo blocco: battito dei contatti calmo: 42 bpm, parte 1,6 s dopo che la pagina si è posata e cresce nei primi battiti (HEART_WAIT e BPM in ripples.ts).
- File: `src/lib/scene/{ripples,engine}.ts`. Prima: metodo liscio tranne il cubo, idle dei contatti con testi e centratura sulla stessa curva.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: provare dal vivo crescita/strappo delle onde in apertura, snap su Atterriamo, calma del battito (`BPM`, `HEART_WAIT` in ripples.ts, ampiezza `.065` nello shader); poi iPhone reale.
