import { useEffect, useRef } from 'react';
import { mindSound, sound } from '@/lib/sound/sound';

interface Scape {
  /** il luogo dello spartito: il nome di un progetto o una parte del sito (lib/sound/score.ts), e quale delle sue tappe */
  place: string;
  step: number;
  /** la tappa del viaggio */
  stop: number;
  /** qualcosa si è aperto sopra la scena: una scheda o la lettera */
  layer: boolean;
  /** la grafica aperta in grande, con un nome che cambia dall'una all'altra */
  view: string | null;
  call: boolean;
}

/** Lega il suono a quello che succede nella pagina: ascolta gli stati, così chi scrive un'interazione non deve pensarci. */
export const useSoundscape = ({ place, step, stop, layer, view, call }: Scape): void => {
  const was = useRef({ layer, call, stop });
  useEffect(() => mindSound(), []);
  useEffect(() => {
    // la nota della partenza è già nella tonalità di dove si va
    if (stop !== was.current.stop) sound.step({ place, step }, stop);
    was.current.stop = stop;
    sound.place({ place, step });
  }, [place, step, stop]);
  useEffect(() => {
    if (layer !== was.current.layer) sound.play(layer ? 'open' : 'close');
    was.current.layer = layer;
  }, [layer]);
  useEffect(() => { if (view !== null) sound.play('photo'); }, [view]);
  useEffect(() => {
    if (call && !was.current.call) sound.play('call');
    was.current.call = call;
  }, [call]);
};
