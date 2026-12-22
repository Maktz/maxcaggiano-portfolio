// Chi è Max e che rapporto ha con LIFE, detto ai motori di ricerca (schema.org, JSON-LD).
// Entra nell'<head> di tutte le pagine da scripts/head.ts, così la versione è una sola.
//
// Schema.org ha un solo campo `founder`, senza distinguere founder e cofounder: lì sta soltanto Max,
// perché l'idea è sua. Gli altri sono membri con il ruolo "Co-founder". Si aggiunge un nome solo se confermato.
const MAX = { '@id': '#max-caggiano' };
const LIFE = { '@id': '#life-design-festival' };

export const IDENTITY = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Person',
      ...MAX,
      name: 'Max Caggiano',
      jobTitle: ['Creative director', 'Brand designer', 'Founder di LIFE Design Festival'],
      affiliation: LIFE,
      sameAs: ['https://www.linkedin.com/in/max-caggiano-8572911a0/'],
    },
    {
      '@type': 'Organization',
      ...LIFE,
      name: 'LIFE Design Festival',
      description: 'Il primo festival di design della comunicazione in Basilicata, nato da un’idea di Max Caggiano.',
      url: 'https://www.lifedesignfestival.it/',
      foundingDate: '2024',
      foundingLocation: { '@type': 'Place', name: 'Potenza' },
      founder: MAX,
      member: {
        '@type': 'OrganizationRole',
        roleName: 'Co-founder',
        member: { '@type': 'Person', name: 'Michele Arleo' },
      },
    },
  ],
};
