// Dove stanno i brand con cui ho lavorato. Solo committenti: i talk (Bari, Noci) stanno nel CV.
// Le città vengono dalle voci di src/data/cv.ts; un brand senza città confermata da Max non si mette.

export interface City {
  name: string;
  /** Come si legge quando la città è scelta, se il nome da solo non basta a collocarla. */
  full?: string;
  /** Distanza in linea d'aria da Potenza: decide quanto è lontana la sua fascia. */
  km: number;
  /** I brand: quanti sono decide quanta polvere ha la fascia. */
  brands: string[];
}

/** Dalla più vicina alla più lontana. */
export const CITIES: City[] = [
  {
    name: 'Potenza',
    km: 0,
    brands: ['LIFE Design Festival', 'Potenza Basilicata Pride', 'Dido ADV', 'Nucleo Sonoro', 'Next Be', 'Cosmico', 'Consulte studentesche', 'Studio Legale De Bonis', 'Luci e Forme', 'Pipistrello Pub', 'Glove'],
  },
  { name: 'Tito', full: 'Tito, in Basilicata', km: 10, brands: ['DolceLupo'] },
  { name: 'Bologna', km: 560, brands: ['Magnolia Italian Hostings'] },
  { name: 'Milano', km: 760, brands: ['Halos', 'Biohima'] },
  { name: 'Volketswil', full: 'Volketswil, in Svizzera', km: 940, brands: ['Taste of Italy'] },
];
