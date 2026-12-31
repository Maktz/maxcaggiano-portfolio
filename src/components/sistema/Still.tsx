import type { ImgHTMLAttributes } from 'react';
import { tintOf } from '@/lib/tints';

/**
 * Un'immagine che, prima di arrivare, è già una campitura del suo colore: su una linea lenta chi scorre vede la pagina
 * che prende forma e non dei riquadri vuoti. Arrivata, il colore si toglie: dove l'immagine non riempie il suo spazio resterebbe ai bordi.
 */
export default function Still({ style, onLoad, ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <img
      {...rest}
      style={{ ...style, backgroundColor: tintOf(rest.src) }}
      onLoad={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; onLoad?.(e); }}
    />
  );
}
