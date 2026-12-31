// La crenatura dei titoli. Stretti come li vogliamo, le lettere tonde e quelle con la traversa arrivano a toccarsi prima delle
// dritte: alle tonde pensa la spaziatura (--display-tracking), qui ci sono le poche coppie che General Sans Bold tiene
// già così vicine che si fondono comunque. Misurate sui pixel, a spaziatura zero.

/** Per ogni coppia, in millesimi di corpo: quanto allargarla, e quanto la muove già da sé il carattere. */
const PAIRS: Record<string, [add: number, own: number]> = {
  vv: [36, 10], vw: [24, 10], yw: [24, 10], ww: [22, 0],
  ty: [18, 0], yt: [20, 20], ry: [18, 10], rv: [18, 10], rw: [18, 0], tw: [8, 0],
  TV: [22, 0], AA: [28, 0], xt: [10, 0], st: [9, -15], kg: [12, -20], Ty: [30, -10], lì: [38, 0],
};

/** Il testo diviso dove serve più spazio: ogni pezzo, e quanto gliene va dopo. `own` serve a chi, dividendo, perde la crenatura del carattere. */
export const kernRuns = (text: string): { s: string; add: number; own: number }[] => {
  const out: { s: string; add: number; own: number }[] = [];
  let from = 0;
  for (let i = 1; i < text.length; i++) {
    const p = PAIRS[text.slice(i - 1, i + 1)];
    if (!p) continue;
    out.push({ s: text.slice(from, i), add: p[0] / 1000, own: p[1] / 1000 });
    from = i;
  }
  out.push({ s: text.slice(from), add: 0, own: 0 });
  return out;
};

/** Quanto è larga una riga con la sua crenatura. Il contesto ha già carattere e spaziatura, `px` è il corpo. */
export const kernWidth = (g: CanvasRenderingContext2D, text: string, px: number): number =>
  g.measureText(text).width + kernRuns(text).reduce((w, r) => w + r.add * px, 0);

/** Scrive una riga con la sua crenatura. Ogni pezzo parte da dove cadrebbe nella riga intera, più lo spazio aggiunto prima di lui. */
export const kernText = (g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number): void => {
  let done = '';
  let extra = 0;
  for (const { s, add } of kernRuns(text)) {
    // misurato insieme alla sua prima lettera: così resta la distanza che il carattere ha per quella coppia
    const at = done ? g.measureText(done + s[0]).width - g.measureText(s[0]).width : 0;
    g.fillText(s, x + at + extra, y);
    done += s;
    extra += add * px;
  }
};
