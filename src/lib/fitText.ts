/**
 * Il corpo più grande con cui un testo che va a capo da solo sta nella sua scatola: la riempie, senza uscirne.
 * Una formula sulle lettere sbaglierebbe di una riga appena cambia un nome, quindi si misura davvero.
 */
export const fitText = (el: HTMLElement, box: HTMLElement, min: number, max: number): number => {
  let lo = min;
  let hi = max;
  const fits = (px: number) => {
    el.style.fontSize = `${px}px`;
    return el.scrollHeight <= box.clientHeight && el.scrollWidth <= box.clientWidth + 1;
  };
  for (let i = 0; i < 9 && hi - lo > 0.4; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  el.style.fontSize = `${lo.toFixed(1)}px`;
  return lo;
};
