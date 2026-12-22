# Stato — 22/12/2026
- Ultimo blocco: pagina `/cv` ("La massa"): la nebulosa si forma con le esperienze dal 2017, PDF generato dalla stessa fonte, link da menu e "Chi sono", indirizzi diretti `/#contatti` ecc.
- File: `src/data/cv.ts` (contenuti), `src/lib/cv/`, `src/components/cv/`, `cv.html`, `scripts/cv-pdf.mjs`. Dopo ogni modifica ai testi: `npm run cv:pdf`.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: 404, privacy, cookie, modulo contatti e Cal (servono email, dati del titolare, link Cal); poi CV modificabile da Sanity; dominio maxcaggiano.it (oggi porta a Framer).
