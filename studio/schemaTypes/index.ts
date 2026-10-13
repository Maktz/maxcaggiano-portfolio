import { type SchemaTypeDefinition } from 'sanity';
import { project } from './project';

// Unico tipo di documento dello Studio. Se in futuro servisse altro
// (impostazioni del sito, pagine, ecc.) si aggiunge qui.
export const schemaTypes: SchemaTypeDefinition[] = [project];
