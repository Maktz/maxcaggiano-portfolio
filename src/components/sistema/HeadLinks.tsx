import SoundSwitch from './SoundSwitch';

/** In alto a destra, di fronte al nome: quello che non è una tappa della pagina, cioè l'altra pagina e il suono. */
export default function HeadLinks({ href, label }: { href: string; label: string }) {
  return (
    <div className="hud hud-tr t-ui">
      <a href={href}>{label}</a>
      <SoundSwitch word />
    </div>
  );
}
