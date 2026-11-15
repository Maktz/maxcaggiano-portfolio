import { useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import TransmissionButton from './TransmissionButton';
import { reactAvatar } from '@/lib/avatarReactions';

// IL FORM DI CONTATTO, UNICO PER TUTTA LA PAGINA.
//
// Prima viveva dentro ContactScene, che è la sezione "Let's build". La card «+»
// della Works ha bisogno esattamente delle stesse cose — stessi campi, stessa
// validazione, stesso invio, stesso stato di successo — e avercelo ricopiato
// avrebbe prodotto due form che divergono alla prima modifica. Quindi qui c'è
// il form, e sia la sezione sia il modal lo montano.
//
// I due argomenti sono `source` e `panel`. `source` è il campo nascosto che
// dichiara da dove è arrivata la richiesta: non è decorativo, è l'unico modo di
// distinguere un progetto nuovo da un contatto normale quando le due
// richieste arrivano insieme. `panel` decide se il form disegna il proprio
// pannello: la sezione lo monta così, il modal no (il pannello blu dentro il
// dialog blu scuro sarebbe una superficie dentro un'altra — vedi la prop).
//
// LA VALIDAZIONE, IN UN SOLO POSTO. `validate` gira in DUE momenti: al blur di
// ogni campo (`touched`) e all'invio (`attempted`). Ogni messaggio compare
// accanto al proprio campo e la stessa stringa finisce in una regione
// aria-live nascosta: è lei a dover annunciare l'errore a chi usa uno screen
// reader, per questo il vecchio box visivo [TUTTI I CAMPI SONO OBBLIGATORI]
// non serve più e non c'è più. All'invio invalido il focus salta sul primo
// campo in errore — dice cosa manca la live region, dice dove correggere il
// focus.
//
// L'ERRORE NON È UNA TINTA SOLA. `text-primary` e `accent-action` sono la
// stessa tinta (#DFF6B2): un errore che "diventa verde" non si vedrebbe. Qui
// lo stato ha due segnali non cromatici-affini: il filo del campo passa a
// `--color-error` (#FFCAD3, 4.99:1 su bg e 8.74:1 su surface) e il messaggio
// è un `[!]` di testo; il focus resta l'anello giallo del sistema.
interface ContactFormProps {
  /** Valore del campo nascosto `source`. */
  source: string;
  /**
   * Disegna o no il pannello del form (filo + fondo canvas).
   *
   * Nella sezione "Let's build" il form È il pannello: porta `true` (default).
   * Dentro il modal "Aggiungi il tuo progetto" lo stesso pannello sarebbe
   * blu su blu scuro — una superficie dentro un'altra — quindi il modal
   * passa `panel={false}` e il form siede sulla sola superficie del dialog.
   */
  panel?: boolean;
}

interface ContactValues {
  name: string;
  email: string;
  brief: string;
}

type ContactErrors = Partial<Record<keyof ContactValues, string>>;

const EMPTY: ContactValues = { name: '', email: '', brief: '' };

// Soglia del brief: ~40 caratteri, circa due righe. Non si contano le parole
// (una parola può valere tre righe), si conta che la richiesta abbia un corpo:
// sotto qui è un gancio vuoto, non un brief.
const BRIEF_MIN_LENGTH = 40;

// Pattern d'email volutamente permissivo: ci interessano una parte locale,
// una chiocciola e un dominio con punto. Una regex "completa" rifiuterebbe
// indirizzi reali (e qui il messaggio di errore dice già di ricontrollare
// chiocciola e dominio: è una verifica, non un controllo formale RFC).
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// L'ordine in cui l'invio visita i campi: il PRIMO invalido prende il focus.
const FIELD_ORDER = ['name', 'email', 'brief'] as const;

/**
 * L'UNICA validazione. Restituisce i messaggi da mostrare, già pronti: ogni
 * stringa comincia con `[!]`, la stessa grammatica delle etichette della
 * pagina. La copia è fissa: i quattro messaggi dicono cosa fare invece di
 * nominare il campo.
 */
const validate = (values: ContactValues): ContactErrors => {
  const errors: ContactErrors = {};
  if (!values.name.trim()) {
    errors.name = '[!] Come ti chiami? Anche un soprannome va bene.';
  }
  const email = values.email.trim();
  if (!email) {
    errors.email = "[!] Serve un'email per risponderti.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = '[!] Questo indirizzo non torna: controlla chiocciola e dominio.';
  }
  if (values.brief.trim().length < BRIEF_MIN_LENGTH) {
    errors.brief = '[!] Dimmi almeno due righe del progetto.';
  }
  return errors;
};

export default function ContactForm({ source, panel = true }: ContactFormProps) {
  const [form, setForm] = useState<ContactValues>(EMPTY);
  // Un campo si "tocca" al primo blur: senza, il form aprirebbe mostrando
  // quattro errori a un utente che non ha ancora digitato niente.
  const [touched, setTouched] = useState<Record<keyof ContactValues, boolean>>({
    name: false,
    email: false,
    brief: false,
  });
  // L'invio è arrivato a `handleSubmit`: da qui in poi tutti i campi mostrano
  // il proprio errore, anche quelli mai toccati.
  const [attempted, setAttempted] = useState(false);
  // Il primo errore dell'invio, dentro la regione aria-live nascosta. Non è
  // uno stato di rendering: esiste solo per essere ANNUNCIATO.
  const [announcement, setAnnouncement] = useState('');
  const [submitted, setSubmitted] = useState(false);
  // Stato di caricamento del submit: mentre è true il pulsante mostra
  // `[TRASMISSIONE IN CORSO…]` ed è bloccato (`.is-loading` + `disabled`),
  // quindi il doppio invio non passa. Non c'è un backend reale in questa
  // fase, quindi la "trasmissione" dura un breve intervallo e poi passa allo
  // stato di successo — la meccanica (loading → successo, invio unico) è
  // già quella definitiva.
  const [loading, setLoading] = useState(false);
  // Gli id dei campi sono generati, non scritti: lo stesso form è montato due
  // volte nella pagina (sezione e modal) e due `id` fissi sarebbero duplicati,
  // con `label for` che punta al campo sbagliato in uno dei due casi. Gli id
  // degli errori seguono la stessa regola.
  const nameId = useId();
  const emailId = useId();
  const briefId = useId();
  const nameErrId = useId();
  const emailErrId = useId();
  const briefErrId = useId();
  // I riferimenti per il focus. All'invio invalido il focus passa sul primo
  // campo in errore: senza, l'utente resta dov'era e la live region parla di
  // un campo che magari non è nemmeno in vista.
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const briefRef = useRef<HTMLTextAreaElement>(null);
  const fieldRefs = {
    name: nameRef,
    email: emailRef,
    brief: briefRef,
  } as const;

  const errors = validate(form);
  // L'errore si mostra SOLO dopo un blur o un invio fallito — mai al montaggio.
  const showError = (field: keyof ContactValues): boolean =>
    (attempted || touched[field]) && errors[field] !== undefined;

  // IL BLUR: marchia il campo toccato e l'errore può comparire. Un solo
  // handler per i tre campi: cambia solo quale chiave di `touched`.
  const handleBlur = (field: keyof ContactValues) => () => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  // I CUORI. Un trigger solo, qui dentro, e copre le DUE istanze del form — la
  // sezione "Costruiamo" e quella dentro il modal — perche' il form e' uno solo
  // e la validazione e' una sola. Metterlo anche in `AddProjectModal` avrebbe
  // duplicato la riga e lasciato il caso di un invio dal form della sezione
  // senza reazione: e' esattamente il difetto che evita `motionPreference`,
  // una domanda con due risposte in due posti.
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Un solo invio alla volta: se è già in caricamento, ignoro.
    if (loading) return;
    setAttempted(true);
    const found = validate(form);
    const firstInvalid = FIELD_ORDER.find((field) => found[field]);
    if (firstInvalid) {
      // Annuncio e focus insieme: la live region dice COSA manca, il focus
      // porta DOVE correggere. Il ramo di sotto è quello che parte.
      setAnnouncement(found[firstInvalid] as string);
      fieldRefs[firstInvalid].current?.focus();
      return;
    }
    setAnnouncement('');
    setLoading(true);
    // Dopo il blocco di validazione e non prima: la reazione deve partire
    // dall'INVIO valido, e con i campi vuoti il viso si complimenterebbe per un
    // messaggio che non e' stato spedito. Il ramo di sopra e' quello che
    // restituisce.
    reactAvatar('hearts');
    // La "trasmissione" vera e propria: un breve caricamento durante il quale
    // il pulsante è bloccato, poi lo stato di successo. Se un giorno arriva un
    // backend, è qui che la chiamata sostituisce il timeout.
    window.setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
    }, 700);
  };

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="grid-wireframe bg-dark-green p-8 md:p-12 text-center"
      >
        <div className="font-display font-black text-2xl md:text-4xl tracking-tighter text-accent mb-3">
          Trasmissione ricevuta
        </div>
        <p className="font-display font-normal text-body-lg tracking-tighter text-swiss-pink">
          Grazie, {form.name}. Rispondo entro 48 ore.
        </p>
        <button
          onClick={() => {
            setSubmitted(false);
            setForm(EMPTY);
          }}
          className="btn btn--tertiary mt-5"
        >
          [INVIA UN'ALTRA →]
        </button>
      </motion.div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      // `panel=false` toglie filo e fondo: nel modal il form siede sulla
      // sola superficie del dialog (nessun pannello dentro un altro).
      className={panel ? 'grid-wireframe bg-canvas p-6 md:p-10' : 'p-6 md:p-10'}
    >
      {/* Da dove arriva la richiesta. Nascosto e non readonly: un campo
          `hidden` non viene inviato, quindi non arriverebbe mai da nessuna
          parte — qui serve proprio il contrario. */}
      <input type="hidden" name="source" value={source} readOnly />
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 mb-5 items-center border-b border-swiss-pink/20 pb-5">
        <label htmlFor={nameId} className="md:col-span-2 text-label text-swiss-pink">
          NOME:
        </label>
        <input
          id={nameId}
          name="name"
          type="text"
          autoComplete="name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          onBlur={handleBlur('name')}
          aria-invalid={showError('name') || undefined}
          aria-describedby={showError('name') ? nameErrId : undefined}
          className="field md:col-span-10"
          placeholder="Il tuo nome"
        />
        {showError('name') && (
          <p id={nameErrId} className="md:col-span-10 md:col-start-3 text-label text-error">
            {errors.name}
          </p>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 mb-5 items-center border-b border-swiss-pink/20 pb-5">
        <label htmlFor={emailId} className="md:col-span-2 text-label text-swiss-pink">
          EMAIL:
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          onBlur={handleBlur('email')}
          aria-invalid={showError('email') || undefined}
          aria-describedby={showError('email') ? emailErrId : undefined}
          className="field md:col-span-10"
          placeholder="la-tua@email.it"
        />
        {showError('email') && (
          <p id={emailErrId} className="md:col-span-10 md:col-start-3 text-label text-error">
            {errors.email}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 mb-6 items-start">
        <label htmlFor={briefId} className="md:col-span-2 text-label text-swiss-pink pt-2">
          BRIEF DEL PROGETTO:
        </label>
        {/* La textarea usa lo STESSO `.field` degli input: underline unico,
            niente box. Il contenitore resta `items-start` perché qui la
            label vuole stare in alto. */}
        <textarea
          id={briefId}
          name="brief"
          value={form.brief}
          onChange={(e) => setForm({ ...form, brief: e.target.value })}
          onBlur={handleBlur('brief')}
          aria-invalid={showError('brief') || undefined}
          aria-describedby={showError('brief') ? briefErrId : undefined}
          rows={3}
          className="field md:col-span-10 resize-none"
          placeholder="Raccontami il tuo progetto..."
        />
        {showError('brief') && (
          <p id={briefErrId} className="md:col-span-10 md:col-start-3 text-label text-error">
            {errors.brief}
          </p>
        )}
      </div>
      {/* L'UNICO segnale d'errore che non è accanto al campo: la regione
          aria-live nascosta, che annuncia il primo errore dell'invio. Il box
          visivo [TUTTI I CAMPI SONO OBBLIGATORI] che c'era qui è stato
          tolto: il suo lavoro lo fanno i messaggi dei campi e questa regione. */}
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <div className="flex justify-end">
        {/* Stesso componente del pulsante del preloader: la classe, l'hover,
            la freccia e la scala al click sono le stesse, e il CSS del
            pulsante non esiste in due posti.

            `reaction={null}` perche' l'unica reazione giusta qui e' quella dei
            CUORI, e parte dall'invio andato a buon fine (vedi `handleSubmit`),
            non dal click su INVIA. Senza questo, un invio con i campi vuoti
            farebbe reagire il viso a un invio che non e' avvenuto.

            `loading` porta il pulsante nello stato `.is-loading` con la stringa
            `[TRASMISSIONE IN CORSO…]` e blocca il doppio invio. */}
        <TransmissionButton
          type="submit"
          label={loading ? 'TRASMISSIONE IN CORSO…' : 'INVIA TRASMISSIONE'}
          loading={loading}
          reaction={null}
        />
      </div>
    </form>
  );
}

