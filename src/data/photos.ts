// "Nasco fotografo": gli scatti della nuvola. Per aggiungerne uno: il file in public/storia (1600 px di lato lungo),
// la sua versione piccola con lo stesso nome e "-s" (760 px), e una riga qui. La nuvola si allarga da sola.
// Niente skate, BMX, opere o ritratti di Max: li ha tolti lui.

export interface Photo { src: string; /** larghezza su altezza */ ratio: number; /** dove e quando */ top: string; /** il soggetto e basta: quello che si vede lo dice già la foto */ text: string; alt: string }

const p = (src: string, ratio: number, top: string, text: string, alt: string): Photo => ({ src, ratio, top, text, alt });

/** I primi si vedono per primi: stanno davanti quando si arriva. */
export const PHOTOS: Photo[] = [
  p('cemento', 1.505, 'Potenza, settembre 2016', 'L’ex ospedale ortofrenico, un simbolo del brutalismo', 'L’ex ospedale ortofrenico di Potenza, un palazzo in cemento a vista, in bianco e nero'),
  p('fumogeno', 0.785, 'Potenza, ottobre 2015', 'Il corteo degli studenti', 'Il corteo degli studenti dietro uno striscione, in una nuvola di fumo arancione'),
  p('galleria', 1.505, 'Napoli, febbraio 2017', 'In metropolitana', 'Passanti mossi in un tunnel di Napoli, fotografato da terra'),
  p('dallalto', 0.664, 'Potenza, ottobre 2015', 'Il corteo degli studenti', 'La folla del corteo riempie una strada, vista dall’alto'),
  p('metro', 1.78, 'Napoli, aprile 2017', 'In metropolitana', 'Passeggeri mossi sulla banchina della metropolitana di Napoli'),
  p('cupola', 1.509, 'Milano, ottobre 2015', 'Galleria Vittorio Emanuele', 'La cupola di vetro della Galleria Vittorio Emanuele, vista da sotto'),
  p('piazza', 1.509, 'Napoli, novembre 2016', 'Piazza Garibaldi', 'Striscioni stesi a terra e studenti in piazza, fra il fumo viola'),
  p('corteo', 1.708, 'Potenza, ottobre 2014', 'Il corteo degli studenti', 'Un corteo in bianco e nero, dietro lo striscione “Anima forte che cerchi miglior sorte”'),
  p('palazzo', 1.509, 'Milano, ottobre 2015', 'Expo, Palazzo Italia', 'La facciata bianca e intrecciata di Palazzo Italia, sul cielo blu della sera'),
  p('genova', 0.667, 'Genova, gennaio 2015', 'Un vicolo del centro storico', 'Un vicolo di Genova pieno di gente, sotto un’insegna al neon letta al contrario'),
  p('sagrada', 0.664, 'Barcellona, gennaio 2015', 'La Sagrada Família', 'Le torri della Sagrada Família fra le gru, in bianco e nero'),
  p('duomo', 1.509, 'Milano, ottobre 2015', 'Il Duomo', 'La navata del Duomo di Milano in bianco e nero, con una sola persona in fondo'),
  p('bandiera', 0.636, 'Potenza, ottobre 2015', 'La Palestina, al corteo degli studenti', 'Una bandiera della Palestina a colori, in una foto in bianco e nero'),
  p('castello', 1.78, 'Basilicata, luglio 2023', 'Un castello nell’entroterra', 'Un castello isolato su una collina di campi gialli, ripreso dal drone'),
  p('albero', 1.35, 'Milano, ottobre 2015', 'Expo', 'Visitatori attorno a un albero di metallo intrecciato, in bianco e nero'),
  p('vicolo', 1.052, 'Potenza, ottobre 2014', 'Il centro storico', 'Un vicolo di Potenza coperto di manifesti, graffiti e adesivi'),
  p('renzi', 1.509, 'Napoli, novembre 2016', 'Il corteo per il No al referendum', 'Un corteo fra i palazzi di Napoli, dietro lo striscione “Noi diciamo No”'),
  p('galeone', 1.509, 'Genova, gennaio 2015', 'Il galeone al Porto antico', 'Un galeone in bianco e nero, con Nettuno a prua'),
  p('bambu', 1.509, 'Milano, ottobre 2015', 'Expo', 'Colonne di bambù che si aprono verso il cielo, viste dal basso'),
  p('fuoco', 1.505, 'Giugno 2016', 'Giocolieri di fuoco', 'Cerchi di fuoco nel buio, ripresi con una posa lunga'),
  p('schermi', 1.509, 'Milano, ottobre 2015', 'Expo', 'Sagome di visitatori davanti a una parete di cerchi luminosi'),
  p('cultura', 2.107, 'Potenza, ottobre 2015', 'Il corteo degli studenti', 'Gli studenti in bianco e nero dietro lo striscione “La cultura è un’arma, ci volete pacifisti”'),
  p('ponte', 1.78, 'Basilicata, luglio 2023', 'Il ponte sul lago', 'Un lungo ponte attraversa una valle fino a un lago, ripreso dal drone'),
  p('vele', 1.509, 'Milano, ottobre 2015', 'Expo', 'Quattro vele illuminate nel buio, in bianco e nero'),
  p('viale', 1.735, 'Potenza, ottobre 2015', 'Il corteo degli studenti', 'Il corteo degli studenti in un viale alberato, in bianco e nero'),
  p('costa', 1.78, 'Basilicata, luglio 2023', 'La costa', 'Una spiaggia di ciottoli e il mare verde, visti dall’alto, con due persone sulla riva'),
  p('faro', 1.509, 'Gennaio 2015', 'Un faro', 'Un faro acceso al tramonto, inquadrato in un cerchio'),
  p('fasce', 1.512, 'Genova, gennaio 2015', 'Una facciata del centro', 'Una facciata a fasce bianche e scure, fotografata dal basso'),
  p('vesuvio', 1.586, 'Napoli, gennaio 2015', 'Il Vesuvio, dal mare', 'Il Vesuvio e la città, visti dal mare'),
  p('strada', 1.333, 'Basilicata', 'Una strada ceduta', 'Una strada asfaltata spaccata a metà, fra i campi e le colline'),
];
