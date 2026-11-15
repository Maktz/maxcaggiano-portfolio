import { clamp01 } from './scrollMath';

// Larghezza fissa in pixel dello "slide" da OORT a EARTH,
// dal top di About fino a dove compare la sezione Lavori.
// Va regolato a occhio se il layout cambia.
const WORKS_TRANSITION_PX = 960;

export type TelemetryLayout = {
  nebulaTop: number;
  aboutTop: number;
  // worksTop non usato più per l'interpolazione: la transizione è fissa a aboutTop + 960
  contactTop: number;
};

export type TelemetryResult = {
  label: string;
  ra: number;
  dec: number;
};

const GALAXY_RA = 266.4168;
const GALAXY_DEC = -29.0078;
const OORT_RA = 270.9621;
const OORT_DEC = 30.66;
const EARTH_RA = 101.3842;
const EARTH_DEC = 23.0266;

export function telemetryFor(scrollY: number, layout: TelemetryLayout): TelemetryResult {
  const { nebulaTop, aboutTop, contactTop } = layout;
  const transitionEnd = aboutTop + WORKS_TRANSITION_PX; // aboutTop + 960

  if (contactTop > 0 && scrollY >= contactTop) {
    return { label: 'CONTACT', ra: EARTH_RA, dec: EARTH_DEC };
  }
  if (scrollY >= transitionEnd) {
    // Da aboutTop + 960 in poi: PIANETA TERRA (EARTH fisso)
    return { label: 'PIANETA TERRA', ra: EARTH_RA, dec: EARTH_DEC };
  }
  if (aboutTop > 0 && scrollY >= aboutTop && scrollY < transitionEnd) {
    // Interpolazione continua da OORT a EARTH mentre si passa da aboutTop a aboutTop+960.
    // t=0 all'inizio (aboutTop) → OORT, t=1 alla fine (aboutTop+960) → EARTH
    const t = clamp01((scrollY - aboutTop) / WORKS_TRANSITION_PX);
    const ra = OORT_RA + (EARTH_RA - OORT_RA) * t;
    const dec = OORT_DEC + (EARTH_DEC - OORT_DEC) * t;
    return { label: 'IPERURANIO', ra, dec };
  }
  if (aboutTop > 0 && scrollY >= aboutTop) {
    // Inizio interpolazione ma scroll non raggiunge transitionEnd: già IPERURANIO con OORT
    return { label: 'IPERURANIO', ra: OORT_RA, dec: OORT_DEC };
  }
  if (nebulaTop > 0 && scrollY >= nebulaTop) {
    const denom = aboutTop - nebulaTop;
    const t = denom > 0 ? clamp01((scrollY - nebulaTop) / denom) : 0;
    const ra = GALAXY_RA + (OORT_RA - GALAXY_RA) * t;
    const dec = GALAXY_DEC + (OORT_DEC - GALAXY_DEC) * t;
    return { label: 'VIA LATTEA', ra, dec };
  }
  return { label: 'VIA LATTEA', ra: GALAXY_RA, dec: GALAXY_DEC };
}