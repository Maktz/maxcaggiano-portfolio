import { useEffect, type RefObject } from 'react';

const STOPS = 'a[href],button:not([tabindex="-1"]),input,video[controls],iframe';

/** Ciò che ogni finestra sopra la scena deve fare: fermare la pagina, chiudersi con Esc, tenere il Tab al suo interno. */
export const useModal = (ref: RefObject<HTMLElement>, onClose: () => void): void => {
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      const f = ref.current.querySelectorAll<HTMLElement>(STOPS);
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      root.style.overflow = prev;
    };
  }, [ref, onClose]);
};
