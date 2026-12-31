// I mattoni: le scatole del browser che servono a tutti gli strumenti, già collegate a quello che viene dopo.

export interface Kit {
  gain: (v: number, to?: AudioNode | AudioParam) => GainNode;
  filter: (type: BiquadFilterType, f: number, q: number, to?: AudioNode) => BiquadFilterNode;
  /** un posto fra i due orecchi, da −1 a 1 */
  side: (v: number, to: AudioNode) => StereoPannerNode;
}

export const kitOf = (ctx: BaseAudioContext): Kit => ({
  gain: (v, to) => {
    const g = ctx.createGain();
    g.gain.value = v;
    if (to instanceof AudioParam) g.connect(to);
    else if (to) g.connect(to);
    return g;
  },
  filter: (type, f, q, to) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    if (to) b.connect(to);
    return b;
  },
  side: (v, to) => {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, v));
    p.connect(to);
    return p;
  },
});
