// L'indirizzo di ogni progetto: /lavori/life-design-festival. Nasce dal titolo, senza un campo in più in Sanity.
import type { Project } from '@/data/projects';

export const slugOf = (title: string): string =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const pathOf = (p: Project): string => `/lavori/${slugOf(p.title)}`;

/** Il progetto chiesto da un indirizzo, o null se l'indirizzo non è quello di un progetto. */
export const slugIn = (pathname: string): string | null => pathname.match(/^\/lavori\/([^/]+)\/?$/)?.[1] ?? null;

/** Il progetto di un brand, se è fra i lavori: "Magnolia Italian Hostings" porta a Magnolia. */
export const projectOf = (brand: string, projects: Project[]): Project | null =>
  projects.find((p) => `${slugOf(brand)}-`.startsWith(`${slugOf(p.title)}-`)) ?? null;
