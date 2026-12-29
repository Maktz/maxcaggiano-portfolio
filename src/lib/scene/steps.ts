// Le tappe del percorso, come si leggono nella barra in basso: una per ogni punto in cui la pagina si ferma (snapStops).

export interface Step {
  /** il nome della tappa: compare al passaggio del mouse */
  name: string;
  /** dove si è: il capitolo e, se ha più tappe, a quale */
  tag: string;
  /** come si legge nella barra, quando il suo capitolo è aperto: una parola, il nome intero sta già grande nella pagina. Vuoto in apertura */
  short: string;
  /** il capitolo a cui appartiene, contando da zero */
  chapter: number;
  /** la prima di un capitolo: sul righello la sua tacca è più alta */
  first: boolean;
}

/** I nomi come si dicono a voce: interi, nella barra, si tagliavano a metà. Un lavoro nuovo tiene il suo titolo. */
const SHORT: Record<string, string> = {
  'Life Design Festival': 'LIFE', 'Potenza Basilicata Pride': 'Pride', 'BASIC Records': 'BASIC', 'Dido adv': 'Dido',
  'Tutti i lavori': 'Tutti', 'Il tuo progetto qui': 'Il tuo',
  'Mappo il territorio': 'Mappa', 'Fisso la rotta': 'Rotta', 'Costruisco poi aggiustiamo': 'Costruzione', 'Atterriamo e misuriamo': 'Misura',
  'Nasco fotografo': 'Foto', 'Scolpisco il territorio': 'Territorio', 'Progetto brand dal 2017': 'Brand', 'Davanti a un microfono': 'Interviste', 'Davanti a una platea': 'Talk',
};

/** Le tappe nell'ordine di snapStops: apertura, polvere, lavori, metodo, chi sono, le cinque di chi sono, contatti. */
export const stepsOf = (works: string[], method: string[]): Step[] => {
  const run = (label: string, chapter: number, names: string[]): Step[] =>
    names.map((name, i) => ({ name, short: SHORT[name] ?? name, tag: `${label} ${i + 1}/${names.length}`, chapter, first: i === 0 }));
  const one = (name: string, tag: string, chapter: number, first = true): Step => ({ name, short: '', tag, chapter, first });
  return [
    one('Ogni brand merita il suo universo', 'Inizio', 0),
    one("Un'idea all'inizio è polvere, il metodo le dà forma", 'Polvere', 0, false),
    ...run('Lavori', 1, works),
    ...run('Metodo', 2, method),
    ...run('Chi sono', 3, ['Nasco fotografo', 'Scolpisco il territorio', 'Progetto brand dal 2017', 'Davanti a un microfono', 'Davanti a una platea']),
    one('Avvia un progetto', 'Contatti', 4),
  ];
};

/** La tappa più vicina: `T` e le tappe sono in schermate. */
export const nearestStop = (T: number, stops: number[]): number =>
  stops.reduce((a, s, i) => (Math.abs(s - T) < Math.abs(stops[a] - T) ? i : a), 0);
