// "Nasco fotografo": gli scatti della nuvola. Per aggiungerne uno: il file in public/storia (1600 px di lato lungo),
// la sua versione piccola con lo stesso nome e "-s" (760 px), e una riga qui. La nuvola si allarga da sola.
// Niente skate, BMX, opere o ritratti di Max: li ha tolti lui.

export interface Photo { src: string; /** larghezza su altezza */ ratio: number; /** dove e quando */ top: string; text: string; alt: string }

const p = (src: string, ratio: number, top: string, text: string, alt: string): Photo => ({ src, ratio, top, text, alt });

/** I primi si vedono per primi: stanno davanti quando si arriva. */
export const PHOTOS: Photo[] = [
  p('cemento', 1.505, 'Potenza, settembre 2016', 'L’ex ospedale ortofrenico, un simbolo del brutalismo', 'L’ex ospedale ortofrenico di Potenza, un palazzo in cemento a vista, in bianco e nero'),
  p('galleria', 1.505, 'Napoli, febbraio 2017', 'In metropolitana, dall’altezza delle scarpe', 'Passanti mossi in un tunnel di Napoli, fotografato da terra'),
  p('corteo', 1.708, 'Potenza, ottobre 2014', 'Il corteo degli studenti', 'Un corteo in bianco e nero, dietro lo striscione “Anima forte che cerchi miglior sorte”'),
  p('metro', 1.78, 'Napoli, aprile 2017', 'La banchina della metropolitana', 'Passeggeri mossi sulla banchina della metropolitana di Napoli'),
  p('genova', 0.667, 'Genova, gennaio 2015', 'La trattoria, vista da dietro', 'Un vicolo di Genova pieno di gente, sotto un’insegna al neon letta al contrario'),
  p('castello', 1.78, 'Basilicata, luglio 2023', 'Un castello in cima al grano', 'Un castello isolato su una collina di campi gialli, ripreso dal drone'),
  p('vicolo', 1.052, 'Potenza, ottobre 2014', 'Un vicolo del centro', 'Un vicolo di Potenza coperto di manifesti, graffiti e adesivi'),
  p('ponte', 1.78, 'Basilicata, luglio 2023', 'Il ponte sul lago', 'Un lungo ponte attraversa una valle fino a un lago, ripreso dal drone'),
  p('fuoco', 1.505, 'Giugno 2016', 'Giocolieri di fuoco, a tempi lunghi', 'Cerchi di fuoco nel buio, ripresi con una posa lunga'),
  p('costa', 1.78, 'Basilicata, luglio 2023', 'Due persone e il mare', 'Una spiaggia di ciottoli e il mare verde, visti dall’alto, con due persone sulla riva'),
  p('strada', 1.333, 'Basilicata', 'Una strada ceduta, fra i campi', 'Una strada asfaltata spaccata a metà, fra i campi e le colline'),
  p('protesta', 0.667, 'Potenza, dicembre 2014', 'Il corteo contro lo Sblocca Italia', 'La folla di spalle riempie un viale di Potenza, sotto un cielo di nuvole'),
];
