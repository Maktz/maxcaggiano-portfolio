import { defineField, defineType, type StringRule } from 'sanity';
import { ProjectGuide } from '../components/ProjectGuide';

// I tag delle grafiche di processo nel testo: [[nome]]. Stessa regola del sito (src/lib/storyText.ts).
const TAG = /\[\[([a-z0-9-]+)\]\]/g;
type Doc = { statement?: string; story?: { children?: { text?: string }[] }[]; processImages?: { tag?: string }[] };
const docText = (d: Doc | undefined): string =>
  [d?.statement ?? '', ...(d?.story ?? []).map((b) => (b.children ?? []).map((c) => c.text ?? '').join(''))].join('\n');
const tagsIn = (text: string): string[] => [...text.matchAll(TAG)].map((m) => m[1]);
// un tag nel testo senza la sua grafica: lo si segnala prima di pubblicare
const missingImages = (text: string, d: Doc | undefined): string | true => {
  const known = new Set((d?.processImages ?? []).map((i) => i.tag));
  const missing = tagsIn(text).filter((t) => !known.has(t));
  return missing.length ? `Nessuna grafica di processo con questo nome: ${missing.map((t) => `[[${t}]]`).join(', ')}` : true;
};

// Una foto a tutto schermo nei lavori. L'hotspot dice cosa tenere in vista quando lo schermo la ritaglia.
const stagePhoto = (name: string, title: string, description: string) =>
  defineField({
    name,
    title,
    type: 'image',
    description,
    options: { hotspot: true, accept: 'image/jpeg,image/png,image/webp' },
    fields: [
      defineField({
        name: 'named',
        title: 'Il logo si vede già nella foto',
        type: 'boolean',
        description: 'Se è attivo, sotto compare il nome del progetto invece del logo, che altrimenti si vedrebbe due volte.',
        initialValue: false,
      }),
    ],
  });

// Schema del documento "project".
//
// I nomi dei campi devono combaciare ESATTAMENTE con le proiezioni di
// src/sanity/queries.ts: quello che qui si scrive e' cio' che il sito legge.
// Se rinomini un campo qui, rinominalo anche la' (e viceversa), altrimenti il
// campo viene ignorato in silenzio dal frontend.
//
// Mapping nome-schema -> nome-UI (il rename avviene in mapProject, non qui):
//   projectCode -> projectCode, statement -> statement, keyMetrics -> keyMetrics
export const project = defineType({
  name: 'project',
  title: 'Progetto',
  type: 'document',
  fields: [
    defineField({
      name: 'guide',
      title: 'Come compilare',
      type: 'string',
      readOnly: true,
      components: { input: ProjectGuide },
    }),
    defineField({
      name: 'projectCode',
      title: 'Codice progetto',
      type: 'string',
      description: 'Interno: sul sito non si vede. Serve solo a distinguere i progetti qui.',
    }),
    defineField({
      name: 'title',
      title: 'Titolo',
      type: 'string',
      description: 'Il nome nei lavori. Fa anche l’indirizzo del progetto (/lavori/nome-del-progetto): se lo cambi, i link già condivisi non funzionano più.',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'year',
      title: 'Anno',
      type: 'string',
      description:
        'Es. 2025, 2024–25 oppure dal 2024.',
    }),
    defineField({
      name: 'client',
      title: 'Cliente',
      type: 'string',
    }),
    defineField({
      name: 'role',
      title: 'Ruolo',
      type: 'string',
      description: 'Se sono più di uno, separali con una virgola: nei lavori si vedono i primi due, nella scheda tutti.',
    }),
    defineField({
      name: 'timeline',
      title: 'Timeline',
      type: 'string',
      description: 'Es. 6 settimane, Q1 2025.',
    }),
    defineField({
      name: 'deliverables',
      title: 'Deliverable',
      type: 'array',
      of: [{ type: 'string' }],
      description: 'Es. Campaign, Art Direction, Motion, Print.',
    }),
    defineField({
      name: 'statement',
      title: 'Statement',
      type: 'text',
      description: 'Il racconto del progetto, mostrato nella scheda. Paragrafi separati da una riga vuota. Per una grafica di processo scrivi [[nome]] nel punto in cui deve comparire.',
      validation: (Rule) => Rule.custom((v, ctx) => missingImages(v ?? '', ctx.document as Doc)).warning(),
    }),
    defineField({
      name: 'story',
      title: 'Racconto',
      type: 'array',
      description:
        'Facoltativo. Il racconto del progetto con titoletti, citazioni ed elenchi: se lo compili, la scheda usa questo al posto dello Statement. Per una grafica di processo scrivi [[nome]] nel punto in cui deve comparire.',
      validation: (Rule) =>
        Rule.custom((v, ctx) => missingImages(docText({ story: v as Doc['story'] }), ctx.document as Doc)).warning(),
      of: [
        {
          type: 'block',
          styles: [
            { title: 'Paragrafo', value: 'normal' },
            { title: 'Titoletto', value: 'h3' },
            { title: 'Citazione', value: 'blockquote' },
          ],
          lists: [{ title: 'Elenco', value: 'bullet' }],
          marks: { decorators: [{ title: 'Grassetto', value: 'strong' }], annotations: [] },
        },
      ],
    }),
    defineField({
      name: 'brief',
      title: 'Brief',
      type: 'text',
      description:
        'Una o due frasi: compare in cima alla scheda. Se è vuoto esce l’inizio del testo, tagliato.',
    }),
    defineField({
      name: 'statementLabel',
      title: 'Etichetta del racconto',
      type: 'string',
      description:
        'Facoltativa: una piccola scritta sopra il racconto. Se è vuota non compare niente.',
    }),
    defineField({
      name: 'liveUrl',
      title: 'URL live',
      description: 'Il sito del progetto: in fondo alla scheda compare "Visita il sito".',
      type: 'url',
      validation: (Rule) =>
        Rule.uri({
          scheme: ['http', 'https'],
          allowRelative: false,
        }),
    }),
    defineField({
      name: 'instagramUrl',
      title: 'Instagram',
      description: 'Il profilo Instagram del progetto: compare accanto al sito. Se è vuoto non compare niente.',
      type: 'url',
      validation: (Rule) =>
        Rule.uri({
          scheme: ['http', 'https'],
          allowRelative: false,
        }),
    }),
    defineField({
      name: 'order',
      title: 'Ordine manuale',
      type: 'number',
      description:
        'La posizione nei lavori: 1 = primo. Compilalo sempre: senza, la posizione è casuale.',
      validation: (Rule) => Rule.integer().positive().custom((v) => (v === undefined ? 'Senza un ordine la posizione nei lavori è casuale.' : true)).warning(),
    }),
    stagePhoto(
      'stageWide',
      'Immagine a tutto schermo',
      'La foto che riempie lo schermo nei lavori. Orizzontale, lato lungo di almeno 2400 px. In basso a sinistra ci va il logo: meglio se lì è tranquilla. Sposta il cerchio dell’hotspot sul soggetto. Se è vuota resta quella scelta nel sito.',
    ),
    stagePhoto(
      'stageTall',
      'Immagine a tutto schermo, telefono',
      'Facoltativa: la versione verticale, lato lungo di almeno 2000 px. Se è vuota resta quella scelta nel sito, oppure si usa quella orizzontale ritagliata sull’hotspot.',
    ),
    defineField({
      name: 'mainImage',
      title: 'Immagine principale',
      type: 'image',
      description: 'La prima immagine della sfera nella scheda. Si vede intera: lato lungo di almeno 2000 px.',
    }),
    defineField({
      name: 'gallery',
      title: 'Galleria',
      type: 'array',
      description: 'La sfera della scheda: solo lavori finiti, immagini e video MP4. I video sotto i 20 MB: da telefono si aprono così come li carichi.',
      of: [
        { type: 'image' },
        { type: 'file', options: { accept: 'video/*' } },
      ],
    }),
    defineField({
      name: 'processImages',
      title: 'Grafiche di processo',
      type: 'array',
      description:
        'Grafiche che spiegano un punto preciso del racconto: schizzi, bozze, griglie, palette. Ognuna ha un nome; nel testo scrivi [[nome]] dove deve comparire. Fino a 30 per progetto.',
      validation: (Rule) =>
        Rule.max(30).custom((items: { tag?: string }[] | undefined) => {
          const tags = (items ?? []).map((i) => i.tag).filter(Boolean);
          const dup = tags.filter((t, i) => tags.indexOf(t) !== i);
          return dup.length ? `Nome usato più volte: ${[...new Set(dup)].join(', ')}` : true;
        }),
      of: [
        {
          type: 'object',
          name: 'processImage',
          title: 'Grafica di processo',
          fields: [
            defineField({
              name: 'tag',
              title: 'Nome (tag)',
              type: 'string',
              description: 'Solo minuscole, numeri e trattini. Nel testo si richiama con [[nome]].',
              validation: (Rule: StringRule) =>
                Rule.required()
                  .regex(/^[a-z0-9-]+$/, { name: 'minuscole, numeri e trattini' })
                  .custom((tag, ctx) => {
                    if (!tag) return true;
                    return tagsIn(docText(ctx.document as Doc)).includes(tag) ? true : `Nel testo manca [[${tag}]]: la grafica non comparirà.`;
                  })
                  .warning(),
            }),
            defineField({ name: 'image', title: 'Immagine', type: 'image', validation: (Rule) => Rule.required() }),
            defineField({
              name: 'caption',
              title: 'Didascalia',
              type: 'string',
              description: 'Breve: cosa si guarda. Massimo 120 caratteri.',
              validation: (Rule) => Rule.required().max(120),
            }),
            defineField({
              name: 'kind',
              title: 'Tipo',
              type: 'string',
              options: { list: ['Schizzo', 'Bozza', 'Griglia', 'Palette', 'Prima e dopo', 'Riferimento', 'Costruzione', 'Caratteri', 'Pittogrammi', 'Applicazioni', 'Manifesti', 'Copertine', 'Fotogrammi', 'Foto', 'Post', 'Storie', 'Dati', 'Presentazione', 'Planimetria', 'Brand book', 'Video', 'Backstage', 'Laboratori', 'Partner', 'Archivio'], layout: 'radio', direction: 'horizontal' },
              validation: (Rule) => Rule.required(),
            }),
            defineField({
              name: 'pages',
              title: 'Pagine da sfogliare',
              type: 'array',
              description: 'Per un documento o una serie. Con il tipo Foto si vedono tutte insieme, anche di formati diversi: nella didascalia scrivi chi le ha scattate. Con gli altri tipi si sfogliano, per esempio un brand book o dei post: caricale in ordine e tutte della stessa misura. Lascia vuoto per una grafica normale.',
              of: [{ type: 'image', options: { accept: 'image/jpeg,image/png,image/webp' } }],
              options: { layout: 'grid' },
              validation: (Rule) => Rule.max(60),
            }),
            defineField({
              name: 'clips',
              title: 'Video',
              type: 'array',
              description: 'Più video insieme, per esempio il live di un artista e il post che lo annunciava: MP4. Due o tre possono avere forme diverse, e con tre il primo si vede grande; da quattro in su, tutti della stessa forma. L’immagine qui sopra resta obbligatoria: usa un fotogramma.',
              of: [{ type: 'file', options: { accept: 'video/mp4,video/quicktime' } }],
              validation: (Rule) => Rule.max(6),
            }),
            defineField({
              name: 'rows',
              title: 'Dati che girano',
              type: 'array',
              description: 'Per i risultati: scritti qui, nella scheda i numeri girano e le barre crescono, al posto dell’immagine. Una riga senza titolo è una cifra grande; le righe con lo stesso titolo diventano barre sotto quel titolo.',
              of: [
                {
                  type: 'object',
                  name: 'dataRow',
                  title: 'Dato',
                  fields: [
                    defineField({ name: 'value', title: 'Valore', type: 'string', description: 'Es. 107.000, 6,5%, +31%.', validation: (Rule) => Rule.required() }),
                    defineField({ name: 'label', title: 'Etichetta', type: 'string', description: 'Es. Aprile, Potenza, visite alla pagina dei biglietti.', validation: (Rule) => Rule.required() }),
                    defineField({ name: 'group', title: 'Titolo delle barre', type: 'string', description: 'Es. Mese per mese. Vuoto per una cifra grande.' }),
                  ],
                  preview: { select: { title: 'value', label: 'label', group: 'group' }, prepare: ({ title, label, group }) => ({ title: `${title} ${label ?? ''}`, subtitle: group }) },
                },
              ],
              validation: (Rule) => Rule.max(20),
            }),
          ],
          preview: { select: { title: 'tag', subtitle: 'kind', media: 'image' } },
        },
      ],
    }),
    defineField({
      name: 'keyMetrics',
      title: 'Key metrics',
      type: 'array',
      of: [
        {
          type: 'object',
          name: 'keyMetric',
          title: 'Key metric',
          fields: [
            defineField({
              name: 'value',
              title: 'Valore',
              type: 'string',
              description: 'Es. +180%, 2.4M.',
            }),
            defineField({
              name: 'label',
              title: 'Etichetta',
              type: 'string',
              description: 'Es. engagement, reach.',
            }),
          ],
          preview: {
            select: { title: 'value', subtitle: 'label' },
          },
        },
      ],
    }),
  ],

  orderings: [
    { title: 'Come sul sito', name: 'orderAsc', by: [{ field: 'order', direction: 'asc' }] },
    {
      title: 'Anno (decrescente), poi codice',
      name: 'yearDescProjectCodeAsc',
      by: [
        { field: 'year', direction: 'desc' },
        { field: 'projectCode', direction: 'asc' },
      ],
    },
  ],

  preview: {
    select: {
      title: 'title',
      subtitle: 'projectCode',
      media: 'mainImage',
    },
  },
});
