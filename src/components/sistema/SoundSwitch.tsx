import { useSyncExternalStore } from 'react';
import { sound } from '@/lib/sound/sound';

/** L'angolo sinistro della barra: il suono, e com'è adesso. Acceso, la corda lì sopra si muove con lui. */
export default function SoundSwitch() {
  const on = useSyncExternalStore(sound.subscribe, sound.isOn, () => false);
  return (
    <button type="button" className="bar-snd" aria-pressed={on} aria-label="Suono" onClick={sound.toggle}>
      <span aria-hidden="true">Suono</span>
      <span aria-hidden="true">{on ? 'acceso' : 'spento'}</span>
    </button>
  );
}
