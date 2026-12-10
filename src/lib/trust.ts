/**
 * Contenuti della striscia di fiducia.
 * Placeholder: sostituire con i dati reali una volta disponibili.
 */

export interface TrustContent {
  label: string;
  clients: { name: string; logo?: string }[];
  quote: string;
  folio: string;
}

export const TRUST_CONTENT: TrustContent = {
  label: '[CLIENTI]',
  clients: [
    { name: '[CLIENTE_1]' },
    { name: '[CLIENTE_2]' },
    { name: '[CLIENTE_3]' },
    { name: '[CLIENTE_4]' },
    { name: '[CLIENTE_5]' },
    { name: '[CLIENTE_6]' },
  ],
  quote: '"[INTERVISTA_1]" — [NOME_INTERVISTATO], [RUOLO]',
  folio: '[FOLIO]',
};

/**
 * True solo quando la striscia ha contenuti veri.
 *
 * Regola del progetto: una sezione senza contenuti reali si NASCONDE, non si
 * mostra con i segnaposto. Finche' un cliente o la citazione sono ancora
 * `[TRA_PARENTESI]`, la striscia non entra nella pagina.
 */
const isPlaceholder = (value: string) => /\[[A-Z_0-9]+\]/.test(value);
export const TRUST_READY =
  !isPlaceholder(TRUST_CONTENT.quote) &&
  TRUST_CONTENT.clients.every((client) => !isPlaceholder(client.name));
