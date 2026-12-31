import { Card, Stack, Text, Heading, Code } from '@sanity/ui';

// Il promemoria in cima a ogni progetto: chi carica vede le regole senza cercarle altrove.
// È un campo solo da leggere: non scrive niente nel documento.

const Rule = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Stack space={2}>
    <Text size={1} weight="semibold">{title}</Text>
    <Text size={1} muted>{children}</Text>
  </Stack>
);

export function ProjectGuide() {
  return (
    <Card padding={4} radius={2} tone="primary" border>
      <Stack space={4}>
        <Heading as="h3" size={1}>Come compilare questo progetto</Heading>
        <Rule title="Prima di tutto">
          Titolo, Ruolo, Brief, Ordine e Immagine a tutto schermo: senza questi il progetto si vede male nei lavori. Premi Publish e ricarica il sito: la modifica è già lì.
        </Rule>
        <Rule title="Racconto e Statement">
          Paragrafi brevi, separati da una riga vuota. Il grassetto solo per ciò che va evidenziato. Se compili il Racconto, la scheda usa quello al posto dello Statement.
        </Rule>
        <Rule title="Grafiche di processo">
          Carica ogni grafica nel campo “Grafiche di processo” e dalle un nome: solo minuscole, numeri e trattini, per esempio <Code size={1}>schizzo-logo</Code>. Poi scrivi nel testo <Code size={1}>[[schizzo-logo]]</Code> nel punto esatto in cui deve comparire: la scheda divide il testo lì e mette la grafica in mezzo. Un nome per grafica, ogni nome usato una volta. Fino a 30 grafiche per progetto.
        </Rule>
        <Rule title="Didascalia e tipo">
          Ogni grafica di processo ha una didascalia breve (cosa si guarda) e un tipo: Schizzo, Bozza, Griglia, Palette, Prima e dopo, Riferimento, Costruzione, Caratteri, Pittogrammi, Applicazioni, Manifesti, Copertine, Fotogrammi, Foto, Post, Brand book. Un documento di più pagine, o una serie di post o foto, si carica in “Pagine da sfogliare”. Per le foto degli altri scegli il tipo Foto e scrivi l’autore nella didascalia, per esempio “Foto di @nome, Pride 2025.”: una grafica per ogni autore.
        </Rule>
        <Rule title="Immagine a tutto schermo">
          È la foto che riempie lo schermo nei lavori, sotto il logo: una orizzontale e, se vuoi, una verticale per il telefono. Lo schermo la ritaglia, quindi sposta l’hotspot sul soggetto. Se nella foto il logo si vede già, attiva l’opzione sotto la foto.
        </Rule>
        <Rule title="Le altre immagini">
          Lato lungo di almeno 2000 px, JPG, PNG o WebP. Nella scheda il sito le mostra intere, senza ritagliarle: il margine che carichi è quello che si vede.
        </Rule>
        <Rule title="Galleria e copertina">
          La Galleria è la sfera della scheda: solo gli output finali. Le grafiche di processo vanno nel loro campo, non qui. L’immagine principale è la prima della sfera. I video in MP4, sotto i 20 MB.
        </Rule>
      </Stack>
    </Card>
  );
}
