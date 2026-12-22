# Stato — 22/12/2026
- Ultimo blocco: un mondo per ogni progetto nei lavori (`src/lib/scene/worlds.ts` geometria e colori, `WORLD` in `shaders.ts` movimento, `buildWorlds`/`quiet` in `engine.ts`): LIFE micelio, Pride body-shapes, Nucleo onde sonore, BASIC liquido, Dido moduli, Magnolia fioritura; il posto libero resta polvere. Un progetto nuovo riceve un mondo da solo.
- CV: contenuti in `src/data/cv.ts`, codice in `src/lib/cv/` e `src/components/cv/`; dopo ogni modifica ai testi `npm run cv:pdf`. Manca la foto di Noci. Il budget di Busami non va pubblicato (deciso da Max).
- Scena WebGL in `src/lib/scene/`; UI in `src/components/sistema/Experience.tsx`; testi `src/data/sistema.ts`.
- Flusso: commit su `design/sistema-unico` → ff-merge in `main` → push → Vercel, sempre dopo ogni commit (Max verifica solo sul sito).
- Aperti: anteprime in movimento per la sfera (decide Max: servono versioni leggere dei 17 video), font dei titoli (lo fornisce Max), modulo contatti non invia, SEO in pausa tranne founder. Sanity sistemato il 22/12 (testi LIFE e Pride, ordine, campi e note dello Studio, dominio maxcaggiano.it autorizzato); manca solo una copertina di Dido più grande di 1023×582, da Max.
- Prossimo passo: parere di Max sui mondi, poi blocco 3 dell'audit (in memoria) e 404, privacy, cookie, modulo e Cal (servono email, dati del titolare, link Cal).
