import { useEffect, useState } from 'react';
import type { Project } from '@/data/projects';
import snapshot from '@/data/projects.snapshot.json';
import { sanityClient } from '@/sanity/client';
import { toProjects } from '@/sanity/mapProject';
import { PROJECTS_QUERY } from '@/sanity/queries';
import type { SanityProject } from '@/sanity/queries';

// I PROGETTI: SUBITO LA COPIA SALVATA, POI SANITY.
//
// La copia (projects.snapshot.json) contiene i lavori veri, presi da Sanity a ogni build.
// Il sito parte da lì, quindi la scena non aspetta la rete, e ci resta se Sanity non risponde.
// Prima la riserva erano sei progetti inventati: su un portfolio, peggio di niente.
// Quando Sanity risponde con qualcosa di diverso, i progetti si aggiornano.

export type ProjectsStatus = 'loading' | 'live' | 'saved';

interface ProjectsState {
  projects: Project[];
  status: ProjectsStatus;
}

const saved = snapshot as unknown as SanityProject[];
const SAVED = toProjects(saved);

// Fuori dal componente: StrictMode monta due volte, la richiesta parte una volta sola.
let request: Promise<Project[] | null> | null = null;

/** I progetti di Sanity; `SAVED` se sono identici alla copia (stesso riferimento, la scena non si ricostruisce), null se non arrivano. */
const loadProjects = (): Promise<Project[] | null> => {
  if (!sanityClient) return Promise.resolve(null);
  request ??= sanityClient
    .fetch<SanityProject[]>(PROJECTS_QUERY)
    .then((raw) => {
      if (JSON.stringify(raw) === JSON.stringify(saved)) return SAVED;
      const mapped = toProjects(raw);
      return mapped.length > 0 ? mapped : null;
    })
    .catch((error: unknown) => {
      console.warn('[sanity] progetti non caricati, uso la copia salvata:', error);
      request = null;
      return null;
    });
  return request;
};

export const useProjects = (): ProjectsState => {
  const [state, setState] = useState<ProjectsState>({ projects: SAVED, status: sanityClient ? 'loading' : 'saved' });

  useEffect(() => {
    let active = true;
    void loadProjects().then((loaded) => {
      if (active) setState({ projects: loaded ?? SAVED, status: loaded ? 'live' : 'saved' });
    });
    return () => { active = false; };
  }, []);

  return state;
};
