# Stato — 13/12/2026
- Ultimo blocco: onde nel metodo solo sul cubo; battito dei contatti morbido (campane, .065); idle dei contatti: testi e centratura sulla stessa curva (--solo scritta dalla scena).
- File: `src/lib/scene/{ripples,engine,shaders}.ts`, `src/styles/sistema.css`. Prima: regia delle onde per sezione in `ripples.ts`, snap che non riporta indietro dentro le stazioni.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel (solo su richiesta).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: provare dal vivo crescita/strappo delle onde in apertura, snap su Atterriamo, intensità del battito (`BPM` in ripples.ts, `.09` nello shader); poi iPhone reale.
