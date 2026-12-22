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
          Titolo, Brief, Ordine e Immagine principale: senza questi il progetto si vede male nei lavori. Premi Publish e ricarica il sito: la modifica è già lì.
        </Rule>
        <Rule title="Racconto e Statement">
          Paragrafi brevi, separati da una riga vuota. Il grassetto solo per ciò che va evidenziato. Se compili il Racconto, la scheda usa quello al posto dello Statement.
        </Rule>
        <Rule title="Grafiche di processo">
          Carica ogni grafica nel campo “Grafiche di processo” e dalle un nome: solo minuscole, numeri e trattini, per esempio <Code size={1}>schizzo-logo</Code>. Poi scrivi nel testo <Code size={1}>[[schizzo-logo]]</Code> nel punto esatto in cui deve comparire: la scheda divide il testo lì e mette la grafica in mezzo. Un nome per grafica, ogni nome usato una volta. Da 0 a 12 grafiche per progetto.
        </Rule>
        <Rule title="Didascalia e tipo">
          Ogni grafica di processo ha una didascalia breve (cosa si guarda) e un tipo: Schizzo, Bozza, Griglia, Palette, Prima e dopo, Riferimento.
        </Rule>
        <Rule title="Immagini">
          Lato lungo di almeno 2000 px, JPG, PNG o WebP. Il sito le mostra intere, senza ritagliarle: il margine che carichi è quello che si vede.
        </Rule>
        <Rule title="Galleria e copertina">
          La Galleria è la sfera della scheda: solo gli output finali. Le grafiche di processo vanno nel loro campo, non qui. L’immagine principale è la copertina che si forma dalla polvere nei lavori. I video in MP4, sotto i 20 MB.
        </Rule>
      </Stack>
    </Card>
  );
}
