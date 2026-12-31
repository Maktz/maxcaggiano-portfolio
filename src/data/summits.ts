// Le cime della carta in "Scolpisco il territorio": tre cose che ho fatto succedere in Basilicata. La quota è quante persone sono venute,
// presa dai risultati dei progetti su Sanity. Se lì cambia un numero va cambiato anche qui: decide l'altezza della montagna.

export interface Summit {
  /** il nome come lo dice chi c'è stato */
  name: string;
  people: number;
  /** quando il conteggio è per difetto */
  over?: boolean;
  /** la scheda che si apre toccando la cima */
  slug: string;
  /** dove sta sul piano, in raggi della sfera: x verso destra, z verso chi guarda */
  at: [number, number];
}

export const SUMMITS: Summit[] = [
  { name: 'Pride', people: 500, over: true, slug: 'potenza-basilicata-pride', at: [0.1, -0.4] },
  { name: 'LIFE', people: 350, slug: 'life-design-festival', at: [-0.7, 0.06] },
  { name: 'Lucus Fest', people: 300, over: true, slug: 'basic-records', at: [0.84, 0.28] },
];
