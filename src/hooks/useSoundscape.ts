import { useEffect, useRef } from 'react';
import { mindSound, sound } from '@/lib/sound/sound';

interface Scape {
  /** il progetto davanti o aperto, −1 altrove */
  project: number;
  /** la tappa del viaggio */
  stop: number;
  /** qualcosa si è aperto sopra la scena: una scheda o la lettera */
  layer: boolean;
  /** la grafica aperta in grande, con un nome che cambia dall'una all'altra */
  view: string | null;
  city: number | null;
  call: boolean;
}

/** Lega il suono a quello che succede nella pagina: ascolta gli stati, così chi scrive un'interazione non deve pensarci. */
export const useSoundscape = ({ project, stop, layer, view, city, call }: Scape): void => {
  const was = useRef({ layer, call });
  useEffect(() => mindSound(), []);
  useEffect(() => { sound.place(project); }, [project]);
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) sound.step(stop);
    first.current = false;
  }, [stop]);
  useEffect(() => {
    if (layer !== was.current.layer) sound.play(layer ? 'open' : 'close');
    was.current.layer = layer;
  }, [layer]);
  useEffect(() => { if (view !== null) sound.play('photo'); }, [view]);
  useEffect(() => { if (city !== null) sound.city(city); }, [city]);
  useEffect(() => {
    if (call && !was.current.call) sound.play('call');
    was.current.call = call;
  }, [call]);
};
