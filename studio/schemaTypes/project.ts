import { defineField, defineType } from 'sanity';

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
      description: 'Dichiarazione d’art direction, mostrata nel modal.',
    }),
    defineField({
      name: 'story',
      title: 'Racconto',
      type: 'array',
      description:
        'Facoltativo. Il racconto del progetto con titoletti, citazioni ed elenchi: se lo compili, la scheda usa questo al posto dello Statement. Nella scheda ogni paragrafo apre con la sua prima frase in grande, quindi scrivi la prima frase perché si capisca da sola.',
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
