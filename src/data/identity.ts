// Chi è Max e che rapporto ha con LIFE, detto ai motori di ricerca (schema.org, JSON-LD).
// Entra nell'<head> di tutte le pagine da scripts/head.ts, così la versione è una sola.
//
// Schema.org ha un solo campo `founder`, senza distinguere founder e cofounder: lì sta soltanto Max,
// perché l'idea è sua. Gli altri sono membri con il ruolo "Co-founder". Si aggiunge un nome solo se confermato.
//
// Gli @id sono indirizzi interi: con il solo cancelletto ogni pagina parlerebbe di un Max diverso.
export const maxId = (site: string) => ({ '@id': `${site}/#max-caggiano` });

export const identity = (site: string): object[] => {
  const MAX = maxId(site);
  const LIFE = { '@id': `${site}/#life-design-festival` };
  return [
    {
      '@type': 'Person',
      ...MAX,
      name: 'Max Caggiano',
      jobTitle: ['Creative director', 'Brand designer', 'Founder di LIFE Design Festival'],
      affiliation: LIFE,
      url: `${site}/`,
      image: `${site}/og-cv.jpg`,
      alumniOf: { '@type': 'CollegeOrUniversity', name: 'Accademia di Belle Arti di Napoli' },
      memberOf: { '@type': 'Organization', name: 'ADCI, Art Directors Club Italiano' },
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
  ];
};
