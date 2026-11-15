import { telemetryFor } from './telemetry';

export type TelemetryBounds = {
  nebulaTop: number;
  aboutTop: number;
  worksTop: number;
  contactTop: number;
};

/**
 * Misura il bordo superiore di ogni sezione `main > section[data-scene]`
 * con getBoundingClientRect().top + window.scrollY, nello stesso sistema di
 * coordinate della posizione di scroll del layout. Non legge offsetTop.
 */
export const measureTelemetryBounds = (): TelemetryBounds => {
  const getTop = (scene: string): number => {
    const el = document.querySelector<HTMLElement>(`main > section[data-scene="${scene}"]`);
    if (!el) return 0;
    return el.getBoundingClientRect().top + window.scrollY;
  };
  // Nuovo: misura worksTop dal primo .works-card-shell nella sezione works,
  // non dal top della sezione (che coincide con methodTop = 3361).
  let worksTopFromCard = 0;
  const worksSection = document.querySelector<HTMLElement>(`main > section[data-scene="works"]`);
  if (worksSection) {
    const firstCard = worksSection.querySelector<HTMLElement>('.works-card-shell:first-child');
    if (firstCard) {
      const cardRect = firstCard.getBoundingClientRect();
      worksTopFromCard = cardRect.top + window.scrollY;
    }
  }

  return {
    nebulaTop: getTop('nebula'),
    aboutTop: getTop('about'),
    worksTop: worksTopFromCard,
    contactTop: getTop('contact'),
  };
};

/**
 * Controllo di coerenza: se due confini consecutivi sono in ordine invertito
 * (nebula >= about, about >= works, works >= contact) scrive un avviso in
 * console con i valori. Chiamato all'avvio e a ogni resize.
 */
export const checkBoundsConsistency = (bounds: TelemetryBounds): void => {
  const { nebulaTop, aboutTop, worksTop, contactTop } = bounds;
  const issues: string[] = [];
  if (nebulaTop > 0 && aboutTop > 0 && nebulaTop >= aboutTop) {
    issues.push(`nebulaTop(${nebulaTop}) >= aboutTop(${aboutTop})`);
  }
  if (aboutTop > 0 && worksTop > 0 && aboutTop >= worksTop) {
    issues.push(`aboutTop(${aboutTop}) >= worksTop(${worksTop})`);
  }
  if (worksTop > 0 && contactTop > 0 && worksTop >= contactTop) {
    issues.push(`worksTop(${worksTop}) >= contactTop(${contactTop})`);
  }
  if (issues.length > 0) {
    console.warn('[telemetry] confini in ordine invertito: ' + issues.join(', '));
  }

  // Nuova riga: stampa i quattro valori al resize
  console.log('[telemetry] confini:', { nebulaTop, aboutTop, worksTop, contactTop });
};

/**
 * Funzione di debug: restituisce la tabella dei confini e della telemetria
 * per un elenco di scrollY, senza eseguire il browser. Esposta su
 * window.__telemetryDebug solo in sviluppo.
 */
export const telemetryDebug = (
  scrollYs: number[],
  bounds: TelemetryBounds
): Array<{ scrollY: number; label: string; ra: number; dec: number }> => {
  return scrollYs.map((y) => {
    const r = telemetryFor(y, bounds);
    return { scrollY: y, label: r.label, ra: r.ra, dec: r.dec };
  });
};
