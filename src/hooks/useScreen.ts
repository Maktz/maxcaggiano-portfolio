import { useEffect, useState } from 'react';
import { isShort } from '@/lib/scene/journey';
import { viewportSize } from '@/lib/viewport';

/** La misura dello schermo, con le due forme del telefono: in piedi (`tall`) e girato (`short`). Le stesse soglie di barHeight() e dei CSS. */
export const useScreen = () => {
  const [[W, H], set] = useState(viewportSize);
  useEffect(() => {
    const read = () => set(viewportSize());
    addEventListener('resize', read);
    return () => removeEventListener('resize', read);
  }, []);
  return { W, H, tall: W <= 900 && H >= W, short: isShort(W, H) };
};
