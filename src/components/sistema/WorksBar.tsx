interface Props {
  works: string[];
  active: number;
  onGo: (i: number) => void;
}

/**
 * I lavori, tutti in vista in fondo allo schermo mentre se ne guarda uno: da qui si va dritti a quello che si cerca.
 * Prende il posto del percorso, che torna negli altri capitoli. Sul telefono i nomi non ci stanno: restano i trattini.
 */
export default function WorksBar({ works, active, onGo }: Props) {
  return (
    <nav className="works t-ui" aria-label="Lavori">
      {works.map((name, i) => (
        <button key={name} type="button" aria-current={i === active ? 'true' : undefined} onClick={() => onGo(i)}>
          <span>{name}</span>
        </button>
      ))}
    </nav>
  );
}
