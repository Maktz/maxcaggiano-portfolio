import type { MotionValue } from 'framer-motion';
import KineticText from './KineticText';
import ContactForm from './ContactForm';
import Reveal from './Reveal';
import { openAddProjectModal } from '@/lib/addProjectControl';

// LA SEZIONE "LET'S BUILD".
//
// Il form non è qui: è in `ContactForm`, lo stesso che monta il modal aperto
// dalla card «+» della Works. I due posti chiedono le stesse cose e devono
// restare identici — stessi campi, stessa validazione, stesso invio, stesso
// stato di successo — quindi il modulo sta in un componente solo e questa
// sezione ne decide solo il contorno: il titolo, il richiamo sopra il form e la
// riga di crediti in fondo.
//
// `source` distingue le due provenienze: da qui arriva un contatto, dal modal
// una proposta di progetto. È l'unica differenza, ed è voluta.
//
// L'INGRESSO È QUELLO DI TUTTE LE SEZIONI: titolo, form e crediti entrano con
// la ricetta condivisa di `Reveal` (il ventaglio dal centro delle card Works),
// scrubbato sullo scroll della sezione — non più la dissolvenza a orologio di
// prima. Così «tutte le sezioni entrano allo stesso modo» vale anche per
// l'ultima, e cambiare la ricetta in `entranceMath` la cambia ovunque.
export default function ContactScene({ scrollY }: { scrollY: MotionValue<number> }) {
  return (
    <div className="min-h-screen w-full bg-transparent relative overflow-hidden flex flex-col items-center justify-center px-4 pt-16">
      <div className="relative z-10 w-full max-w-3xl">
        <Reveal scrollY={scrollY} scene="contact" index={0} className="text-center mb-8 md:mb-10">
          {/* intensity 0.4: a 5vw la stessa intensità del titolo (0.8) stirava le
              lettere fino a 2.06x, facendole sbattere contro l'etichetta sopra e il form
              sotto. Con 0.4 lo stiramento scende a 1.48x e il sollevamento a 7.2px. */}
          <KineticText
            as="h2"
            intensity={0.4}
            // Il titolo apre il modal «Aggiungi il tuo progetto», come la card
            // «+» della Works: il rettangolo del titolo è l'origine del FLIP,
            // quindi il pannello CRESCE da qui invece di apparire al centro.
            // Stesso contratto di `AddProjectCard` — chi apre passa il proprio
            // rettangolo, il modal non sa nulla di chi lo ha aperto.
            onClick={(event) => openAddProjectModal(event.currentTarget.getBoundingClientRect())}
            className="font-display font-black text-[10vw] md:text-[5vw] leading-[0.85] tracking-tighter text-accent cursor-pointer"
          >
            Avvia un progetto
          </KineticText>
        </Reveal>

        <Reveal scrollY={scrollY} scene="contact" index={1}>
          <ContactForm source="contact-section" />
        </Reveal>

        <Reveal scrollY={scrollY} scene="contact" index={2} className="mt-8 text-center font-display text-[10px] tracking-widest text-swiss-pink">
          [Max Caggiano // ART DIRECTION // © 2026]
        </Reveal>
      </div>
    </div>
  );
}
