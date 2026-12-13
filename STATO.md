# Stato — 13/12/2026
- Ultimo blocco: idle dopo 18 s (IDLE_MS in engine.ts); metodo con forma a sinistra e titolo+testo a destra a bandiera (come Chi sono); creste del cubo al 40%.
- File: `src/lib/scene/{engine,journey,ripples}.ts`. Prima: battito dei contatti calmo (42 bpm, parte a pagina posata).
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: decidere se in idle il puntatore smette di toccare la nebulosa (valutazione data in chat, in attesa di risposta); poi iPhone reale.
