import { defineField, defineType, type StringRule } from 'sanity';
import { ProjectGuide } from '../components/ProjectGuide';

// I tag delle grafiche di processo nel testo: [[nome]]. Stessa regola del sito (src/lib/storyText.ts).
const TAG = /\[\[([a-z0-9-]+)\]\]/g;
type Doc = { statement?: string; rationale?: string; story?: { children?: { text?: string }[] }[]; processImages?: { tag?: string }[] };
const docText = (d: Doc | undefined): string =>
  [d?.statement ?? '', d?.rationale ?? '', ...(d?.story ?? []).map((b) => (b.children ?? []).map((c) => c.text ?? '').join(''))].join('\n');
const tagsIn = (text: string): string[] => [...text.matchAll(TAG)].map((m) => m[1]);
// un tag nel testo senza la sua grafica: lo si segnala prima di pubblicare
const missingImages = (text: string, d: Doc | undefined): string | true => {
  const known = new Set((d?.processImages ?? []).map((i) => i.tag));
  const missing = tagsIn(text).filter((t) => !known.has(t));
  return missing.length ? `Nessuna grafica di processo con questo nome: ${missing.map((t) => `[[${t}]]`).join(', ')}` : true;
};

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
      description: 'Es. EXP_01, PRJ_02. Usato come ordinamento secondario.',
    }),
    defineField({
      name: 'title',
      title: 'Titolo',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'year',
      title: 'Anno',
      type: 'string',
      description:
        'Es. 2025 oppure 2024–25. Stringa e non numero: un intervallo non e’ un numero.',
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
      name: 'rationale',
      title: 'Rationale (alias di Statement)',
      type: 'text',
      description:
        'Usato solo se “Statement” e’ vuoto (la query fa coalesce(statement, rationale)).',
    }),
    defineField({
      name: 'brief',
      title: 'Brief',
      type: 'text',
      description:
        'Se assente, il sito lo deriva dallo statement troncato. Compilalo per controllare l’anteprima in card.',
    }),
    defineField({
      name: 'statementLabel',
      title: 'Etichetta dichiarazione',
      type: 'string',
      description:
        'Etichetta personalizzata per la dichiarazione di direzione artistica. Se vuota, nel modal compare "Dichiarazione di direzione artistica". Usato solo per progetti specifici.',
    }),
    defineField({
      name: 'tags',
      title: 'Tag',
      type: 'array',
      of: [{ type: 'string' }],
      options: { layout: 'tags' },
    }),
    defineField({
      name: 'kpi',
      title: 'KPI',
      type: 'string',
      description: 'Se assente, il sito lo deriva dalla prima key metric.',
    }),
    defineField({
      name: 'liveUrl',
      title: 'URL live',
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
        'Ordine esplicito nella Works (1 = primo). I progetti senza valore seguono quelli ordinati.',
      validation: (Rule) => Rule.integer(),
    }),
    defineField({
      name: 'mainImage',
      title: 'Immagine principale',
      type: 'image',
      options: { hotspot: true },
    }),
    defineField({
      name: 'gallery',
      title: 'Galleria',
      type: 'array',
      of: [
        { type: 'image', options: { hotspot: true } },
        { type: 'file', options: { accept: 'video/*' } },
      ],
    }),
    defineField({
      name: 'processImages',
      title: 'Grafiche di processo',
      type: 'array',
      description:
        'Grafiche che spiegano un punto preciso del racconto: schizzi, bozze, griglie, palette. Ognuna ha un nome; nel testo scrivi [[nome]] dove deve comparire. Da 0 a 12 per progetto.',
      validation: (Rule) =>
        Rule.max(12).custom((items: { tag?: string }[] | undefined) => {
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
            defineField({ name: 'image', title: 'Immagine', type: 'image', options: { hotspot: true }, validation: (Rule) => Rule.required() }),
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
              options: { list: ['Schizzo', 'Bozza', 'Griglia', 'Palette', 'Prima e dopo', 'Riferimento'], layout: 'radio', direction: 'horizontal' },
              validation: (Rule) => Rule.required(),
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
