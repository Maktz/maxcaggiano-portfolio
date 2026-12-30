import { useSyncExternalStore } from 'react';
import { sound } from '@/lib/sound/sound';

/** «Suono»: un'onda quasi piatta quando il sito tace, che si alza e scorre quando si accende. */
export default function SoundSwitch() {
  const on = useSyncExternalStore(sound.subscribe, sound.isOn, () => false);
  return (
    <button type="button" className="bar-snd" aria-pressed={on} aria-label="Suono" onClick={sound.toggle}>
      <span aria-hidden="true">Suono</span>
      <svg viewBox="0 0 28 14" width="28" height="14" aria-hidden="true">
        <g><path d="M-14 7q3.5-11 7 0t7 0t7 0t7 0t7 0t7 0t7 0" /></g>
      </svg>
    </button>
  );
}
