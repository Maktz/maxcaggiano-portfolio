# Stato — 22/12/2026
- Ultimo blocco: CV con nuovo layout (LIFE apre, numeri grandi, voci a coppie, talk a griglia; ordine per peso, uguale nel PDF), Pipistrello con i post Instagram, Halos e Biohima in una riga, scheda BASIC su Sanity con mockup nuovi (niente Street Pulse). Next Be mostra il dittico Busami (Open Day Nails e Corso acrygel), scelto da Max. Freelance: DolceLupo in video, aggiunti Consulte studentesche e BeQui (dalla raccolta Instagram "content"). Manca la foto di Noci. Il budget di Busami non va pubblicato (deciso da Max).
- File: `src/data/cv.ts` (contenuti), `src/lib/cv/`, `src/components/cv/`, `cv.html`, `scripts/cv-pdf.mjs`. Dopo ogni modifica ai testi: `npm run cv:pdf`.
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: font dei titoli (lo fornisce Max), modulo contatti non invia, anelli di Chi sono tagliati a sinistra, SEO in pausa.
- Prossimo passo: 404, privacy, cookie, modulo contatti e Cal (servono email, dati del titolare, link Cal); poi CV modificabile da Sanity; dominio maxcaggiano.it (oggi porta a Framer).
