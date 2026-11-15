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
