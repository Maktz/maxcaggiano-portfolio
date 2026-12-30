// Shader della scena. Tutto è luce calda su fondo grafite: la polvere e i titoli si sommano.
// Le foto dei lavori hanno il loro (photos.ts). Niente scie e niente bagliori a schermo intero:
// la luce sta nei punti, e la sfocatura resta grana. Il colore non è mai un dettaglio appoggiato:
// sono onde che attraversano la sfera e impulsi che rispondono alle azioni.

import { LAND_GLSL } from './land';
import { MAX_PULSES, RING } from './pulses';
import { GLOBE, MAX_BANDS, PLANET, PLANET_SHARE, ROLL } from './rings';

// grafite in tutto il sito, la stessa di --bg in sistema.css
export const BG: [number, number, number] = [0.094, 0.094, 0.106];

/** Quante stazioni hanno un titolo che si scioglie in polvere. */
export const MAX_STATIONS = 16;

/** Un numero come lo vuole GLSL: con il punto anche se è intero. */
const fl = (v: number) => v.toFixed(4);

const PULSES = MAX_PULSES;

export const POINT_VS = `#version 300 es
precision highp float;
in vec3 aA; in vec3 aB; in vec3 aCol; in float aSize; in float aGroup; in float aRand; in float aTid;
uniform mat4 uView, uProj;
uniform float uRead, uTime, uFocus, uAperture, uPx, uSurprise, uHold, uSet, uAspect, uMouseOn, uMaxPt, uRs, uRoute;
uniform vec2 uMouse; uniform vec3 uInk;
// il colore: le due tinte delle onde (del sito, o del progetto davanti) e quella del momento
uniform vec3 uWaveC[2]; uniform vec3 uAcc;
// la fase delle onde, che scorre col tempo e accelera con lo scroll, e quanto colorano
uniform float uWave, uWaveK;
// quanto la camera è in viaggio: accende la polvere di passaggio
uniform float uPass;
// il preloader: quanto la polvere si è raccolta nella sfera (0 sparsa nello spazio, 1 sfera intera)
uniform float uGather;
// forme della nebulosa per sezione: nube, anello, spirale, cubo, nodo, pianeta, territorio. Il resto del peso è la sfera
uniform float uShape[7];
// l'anello delle città: raggio, mezza larghezza, quota di granelli, quanto è accesa; e quanto ogni fascia si è aperta
uniform vec4 uBand[${MAX_BANDS}]; uniform float uBandO[${MAX_BANDS}]; uniform float uBandAny, uTilt, uRingGain, uOrbit;
uniform float uBreath;
uniform float uSpread;
// onde che scolpiscono la forma: quanto (0–1) e l'ultimo tocco (xyz punto, w età in secondi, negativa: nessuno)
uniform float uRipple; uniform vec4 uSplash;
uniform vec3 uCamR, uCamU, uCamN;
uniform float uTL[${MAX_STATIONS}];
// impulsi: xyz è il punto di partenza sulla sfera, w l'età in secondi (negativa: posto vuoto)
uniform vec4 uPulse[${PULSES}];
uniform float uPulseK[${PULSES}];
uniform vec3 uPulseC[${PULSES}];
out vec4 vCol; out float vSoft;
float ease(float t){ t = clamp(t, 0., 1.); return t*t*(3.-2.*t); }
// tre sorgenti d'onda che girano piano sulla superficie: anelli concentrici che si incrociano,
// e la forma si muove da sola anche senza scroll. h è l'altezza, g il suo gradiente (per la luce)
void ripple(vec3 n, float t, out float h, out vec3 g){
  h = 0.; g = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec3 s = normalize(vec3(cos(t * (.07 + .03 * fi) + fi * 2.1), sin(t * (.05 + .02 * fi) + fi * 1.3) * .8, sin(t * (.07 + .03 * fi) + fi * 2.1)));
    float c = clamp(dot(n, s), -.999, .999), d = acos(c);
    float k = 15. + 4. * fi, ph = k * d - t * (1.3 + .25 * fi), e = exp(-d * .55);
    h += sin(ph) * e;
    g += (k * cos(ph) - .55 * sin(ph)) * e * (-s / sqrt(1. - c * c));
  }
  h /= 3.; g /= 3.;
}
// un'onda che corre sulla superficie: un anello che si allarga e si spegne, più un lampo dove nasce.
// pc è la sua tinta: dove due onde si incrociano i colori si mescolano
float pulse(vec3 d, out vec3 pc){
  float s = 0.; pc = vec3(0.);
  for (int i = 0; i < ${PULSES}; i++) {
    float age = uPulse[i].w;
    if (age < 0.) continue;
    float ang = acos(clamp(dot(d, uPulse[i].xyz), -1., 1.));
    float ring = (ang - age * ${fl(RING.speed)}) / .16;
    float v = uPulseK[i] * (exp(-ring * ring) * exp(-age * ${fl(RING.fade)}) + exp(-ang * ang * 50.) * exp(-age * 3.5));
    s += v; pc += uPulseC[i] * v;
  }
  pc /= max(s, 1e-4);
  return s;
}
// onde di colore: bande larghe e morbide che attraversano la sfera, piegate da una seconda onda,
// come correnti in un fluido. Il colore scorre fra le due tinte del momento lungo la banda
float wave(vec3 d, out vec3 c){
  float a = dot(d, vec3(.64, .38, .67)) * 4.2 + sin(dot(d, vec3(-.47, .81, .35)) * 3.3 + uWave * .6) * 1.1 - uWave;
  c = mix(uWaveC[0], uWaveC[1], .5 + .5 * sin(a * .5 + dot(d, vec3(.2, -.5, .8)) * 2.4));
  return smoothstep(.3, .95, .5 + .5 * sin(a)) * uWaveK;
}
vec3 drift(float r, float a){ return vec3(sin(uTime*.31 + r*61.), cos(uTime*.27 + r*47.), sin(uTime*.23 + r*73.)) * a; }
// campo di flusso: somma di onde sfasate, la polvere scivola in correnti invece di tremare
vec3 flow(vec3 p){ float t = uTime;
  return vec3(sin(p.y * .9 + t * .35) + sin(p.z * .43 - t * .21),
              sin(p.z * .8 + t * .29) + sin(p.x * .51 + t * .17),
              sin(p.x * .7 - t * .33) + sin(p.y * .37 + t * .23)); }
// ogni punto della sfera ha una direzione e un caso. Le forme sono funzioni della sua longitudine e latitudine,
// così punti vicini sulla sfera restano vicini in ogni forma: nel passaggio si vede la stessa polvere che si deforma.
// Sono tutte volumi pieni, costruiti negli assi della camera della sezione, così si leggono sempre di fronte
vec3 inCam(vec3 v){ return uCamR * v.x + uCamU * v.y + uCamN * v.z; }
vec3 shapeCloud(vec3 d, float r){ return d * (1.05 + .7 * fract(r * 13.7)) + flow(d * 1.3) * .16; }
// metodo, un climax: dalla sfera all'anello (si gira intorno, si esplora), alla spirale (tutto converge in un punto),
// al cubo (si costruisce), al nodo a trifoglio (le fasi si intrecciano in una cosa sola)
vec3 shapeTorus(float lo, float la){
  float b = la * 2., R = .82, tr = .3;
  vec3 p = vec3(cos(lo) * (R + tr * cos(b)), tr * sin(b), sin(lo) * (R + tr * cos(b)));
  float k = 1.05;                                       // inclinato verso la camera: si legge come anello, non come una riga
  return inCam(vec3(p.x, p.y * cos(k) - p.z * sin(k), p.y * sin(k) + p.z * cos(k)));
}
vec3 shapeSpiral(float lo, float la, float r){
  // fisso la rotta: una spirale a due bracci che si stringe verso il centro, inclinata verso la camera.
  // Tutte le strade possibili girano intorno e finiscono in un punto solo
  float u = la / 3.1416 + .5, arm = lo < 3.1416 ? 0. : 3.1416, sp = mod(lo, 3.1416) / 3.1416;
  float a = u * 6.2832 * 1.3 + arm + (sp - .5) * .7, R = .1 + u * 1.15;
  vec3 p = vec3(cos(a) * R, (r - .5) * .14 * (1.2 - u), sin(a) * R);
  float k = 1.0;
  return inCam(vec3(p.x, p.y * cos(k) - p.z * sin(k), p.y * sin(k) + p.z * cos(k)));
}
// quanti granelli stanno sugli spigoli: sparsi solo sulle facce non facevano un cubo, facevano nebbia
bool onEdge(float rnd){ return fract(rnd * 11.7) < .4; }
vec3 shapeCube(vec3 d, float rnd){                    // la sfera proiettata sul cubo, girato perché si legga in tre dimensioni
  vec3 c = d / max(max(abs(d.x), abs(d.y)), abs(d.z));
  if (onEdge(rnd)) {                                  // dalla faccia allo spigolo più vicino, distribuiti lungo tutta la sua lunghezza
    vec3 face = step(.99999, abs(c)) * sign(c), o = c * (1. - abs(face));
    c = face + o / max(max(max(abs(o.x), abs(o.y)), abs(o.z)), 1e-4);
    c += (vec3(fract(rnd * 31.7), fract(rnd * 57.3), fract(rnd * 93.1)) - .5) * .042;   // un filo di spessore: polvere, non una linea tracciata
  }
  c *= .78;
  float a = .62, b = .42;
  c = vec3(c.x * cos(a) + c.z * sin(a), c.y, -c.x * sin(a) + c.z * cos(a));
  c = vec3(c.x, c.y * cos(b) - c.z * sin(b), c.y * sin(b) + c.z * cos(b));
  return inCam(c);
}
vec3 shapeKnot(float lo, float la){
  float t = lo, b = la * 2., k = .36, tr = .14;
  vec3 c = vec3(sin(t) + 2. * sin(2. * t), cos(t) - 2. * cos(2. * t) + .47, -sin(3. * t)) * k;   // .47: il trifoglio pende in basso, così il suo ingombro sta al centro
  vec3 T = normalize(vec3(cos(t) + 4. * cos(2. * t), -sin(t) + 4. * sin(2. * t), -3. * cos(3. * t)));
  vec3 n = normalize(vec3(-T.y, T.x, 0.) + 1e-4), bb = cross(T, n);
  return inCam(c + tr * (cos(b) * n + sin(b) * bb));
}
// chi sono: un pianeta con il suo anello. Ogni fascia è una città in cui ho un brand (rings.ts).
// lit è la luce di ogni granello: il pianeta ha il giorno e la notte, e getta la sua ombra sull'anello
float hash(float x){ return fract(sin(x) * 43758.5453); }
vec3 shapeSaturn(vec3 d, float lo, float rnd, out float lit){
  const float PL = ${fl(PLANET)}, SH = ${fl(PLANET_SHARE)};
  vec3 L = normalize(vec3(-.62, .5, .6));
  float pick = hash(rnd * 91.7);
  float ct = cos(uTilt), st = sin(uTilt);
  if (pick < SH) {
    // il globo gira sullo stesso asse delle sue fasce, e nello stesso verso: la luce resta ferma, i granelli entrano ed escono dall'ombra
    vec3 ax = vec3(-ct * ${fl(Math.sin(ROLL))}, ct * ${fl(Math.cos(ROLL))}, st), g = vec3(dot(d, uCamR), dot(d, uCamU), dot(d, uCamN));
    float an = -uOrbit * ${fl(GLOBE)}, cg = cos(an), sg = sin(an);
    g = g * cg + cross(ax, g) * sg + ax * dot(ax, g) * (1. - cg);
    float day = dot(g, L);
    lit = (.3 + 4.2 * smoothstep(-.1, 1., day)) * mix(1., .6, uBandAny) * uRingGain;
    return inCam(g * PL);
  }
  float s = (pick - SH) / (1. - SH), op = 1.; vec4 b = uBand[0];
  for (int i = 0; i < ${MAX_BANDS}; i++) { b = uBand[i]; op = uBandO[i]; if (s <= uBand[i].z) break; }
  // più denso al centro della fascia, e più svelto vicino al pianeta, come fanno gli anelli veri
  float R = mix(PL, b.x + (hash(rnd * 57.3) + hash(rnd * 133.1) - 1.) * b.y, op);
  float a = lo + uOrbit / pow(b.x, 1.5);
  vec3 p = vec3(cos(a) * R, (hash(rnd * 211.9) - .5) * .012, sin(a) * R);
  p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct);
  p = vec3(p.x * ${fl(Math.cos(ROLL))} - p.y * ${fl(Math.sin(ROLL))}, p.x * ${fl(Math.sin(ROLL))} + p.y * ${fl(Math.cos(ROLL))}, p.z);
  // archi più chiari che girano con la polvere: senza, un anello uniforme sembra fermo
  lit = op * (.75 + .85 * smoothstep(-.1, 1., sin(lo * 2. + b.x * 23.) * .6 + sin(lo * 5. - b.x * 41.) * .4));
  float t = dot(p, L);
  if (t < 0.) lit *= mix(.1, 1., smoothstep(PL * .82, PL * 1.12, length(p - L * t)));
  if (p.z < 0.) lit *= smoothstep(PL * .97, PL * 1.03, length(p.xy));   // dietro il pianeta non si vede
  lit *= mix(1., mix(.32, 2.3, b.w), uBandAny);
  lit *= uRingGain;
  return inCam(p);
}
${LAND_GLSL}
// la parte di un granello in una forma pesata w: quasi a caso, con un'onda larga che la attraversa.
// A pesi pieni sono tutti lì; in mezzo c'è chi è già partito e chi aspetta
float share(float w, float i, vec3 d){
  float r = mix(hash(aRand * 73.1 + i * 3.7), .5 + .5 * sin(dot(d, vec3(1.7, 1.1, -1.4)) + i * 2.1), .35);
  return max(w * 2. - r, 0.) + w * 1e-3;
}
void main(){
  vec3 p; vec3 col = aCol; float alpha = 1.; float wsize = .0085;
  // tint e tk: la tinta che il punto prende e quanto. Il colore arriva solo dalle onde e dalle azioni
  vec3 tint = uAcc; float tk = 0.; vec3 pc;
  // 0 sfera, 1 titoli che si sciolgono, 2 polvere di fondo, 3 rotta, 5 polvere di passaggio
  int S = int(uSet + .5);
  if (S == 2) {                                       // polvere di fondo, rada e neutra
    p = aA + flow(aA * .4) * .35 + drift(aRand, .05);
    alpha = .2 * aSize; wsize = .011;
  } else if (S == 5) {                                // polvere di passaggio: si vede solo mentre la camera si sposta
    p = aA + flow(aA * .15) * .5 + drift(aRand, .15);
    // granelli un po' più grandi della polvere: fuori fuoco restano dischi morbidi e non spariscono
    alpha = uPass * 1.2 * aSize; wsize = .03 * aSize;
  } else if (S == 3) {                                // la rotta: disegnata fin dove è arrivata la camera
    p = aA + drift(aRand, .003);
    float ahead = uRoute - aTid;
    float pl = pulse(normalize(aA), pc);
    if (aGroup > .5) {                                 // la tappa: si accende all'arrivo
      alpha = smoothstep(-.12, 0., ahead) * (1.4 + 1.6 * exp(-ahead * ahead * 30.)) * (1. + 1.5 * pl);
      wsize = .008 * aSize;
    } else {                                           // la linea, con la testa più luminosa che prende la tinta del momento
      float head = exp(-ahead * ahead * 260.);
      alpha = smoothstep(-.012, 0., ahead) * (1.2 + 3. * head) * (1. + pl);
      wsize = .0075 * aSize;
      tk = .8 * head;
    }
  } else if (S == 1) {                                // titolo che se ne va: parte dalle lettere e ricade sulla sfera
    vec3 s = aB + flow(aB) * .12 + drift(aRand, .03);
    float L = uTL[int(aTid + .5)];
    float e = 1. - ease(L * 1.4 - aRand * .4);
    p = mix(s, aA + drift(aRand, .006), e);
    alpha = .8 * smoothstep(0., .06, L) * (1. - smoothstep(.45, 1., L));
    wsize = mix(.008, .006, e) * aSize;
  } else {                                            // la sfera: un guscio di polvere che respira e gira piano
    float tt = uTime * .22;
    // la sfera non gira più da sola sotto la rotta: sfera e rotta sono un corpo unico.
    // Quando gira, gira tutto, perché è la camera a muoversi
    vec3 d0 = normalize(aA);
    float lo = atan(d0.z, d0.x) + 3.1416, la = asin(clamp(d0.y, -1., 1.));
    // quanto questo granello appartiene a ogni forma. Mescolandole tutte nella stessa misura, anello e spirale
    // si tagliavano in due lembi netti: qui ogni granello parte quando tocca a lui, e la forma si scioglie in polvere
    float ws = 0., k[7];
    for (int i = 1; i < 7; i++) ws += uShape[i];
    k[0] = share(max(0., 1. - ws), 0., d0);
    float sum = k[0], top = k[0];
    for (int i = 1; i < 7; i++) { k[i] = uShape[i] > .001 ? share(uShape[i], float(i), d0) : 0.; sum += k[i]; top = max(top, k[i]); }
    for (int i = 0; i < 7; i++) k[i] /= sum;
    vec3 q = vec3(0.); float lit = 1., lay = 1.;
    // sfera e nube sono lo stesso guscio più o meno aperto: fra loro non c'è niente da sciogliere.
    // Attorno a "Il tuo progetto qui" la nube si allarga oltre la sfera: deve ancora prendere forma
    if (k[0] > 0.) q += mix(aA, shapeCloud(d0, aRand) * (1. + uSpread * (.45 + .75 * fract(aRand * 7.31))), min(1., uShape[0] / max(uShape[0], max(1. - ws, 1e-3)))) * k[0];
    if (k[1] > 0.) q += shapeTorus(lo, la) * k[1];
    if (k[2] > 0.) q += shapeSpiral(lo, la, aRand) * k[2];
    if (k[3] > 0.) q += shapeCube(d0, aRand) * k[3];
    if (k[4] > 0.) q += shapeKnot(lo, la) * k[4];
    if (k[5] > 0.) q += shapeSaturn(d0, lo, aRand, lit) * k[5];
    if (k[6] > 0.) q += shapeLand(d0, aRand, lay) * k[6];
    // chi è in viaggio gira attorno al centro invece di tagliarlo in linea retta: una corrente, non un collasso
    float go = smoothstep(0., .5, 1. - top / sum);
    if (go > 0.) {
      float an = go * (.35 + .75 * hash(aRand * 17.3)), ca = cos(an), sa = sin(an);
      q = q * ca + cross(uCamN, q) * sa + uCamN * dot(uCamN, q) * (1. - ca);
      q = q * (1. + .22 * go) + flow(q * 1.6 + aRand * 2.) * .1 * go;
    }
    // ai contatti la sfera torna quella dell'inizio e batte: una contrazione morbida e il suo doppio più debole
    q *= 1. + .05 * uBreath;
    q *= (1. - .18 * uHold) * (1. + .1 * uSurprise);
    // le onde: la polvere sale e scende lungo la normale della forma, e una luce radente
    // accende le creste e lascia in ombra gli avvallamenti. È questo a darle il volume di un materiale
    float lum = 1., crest = 0.;
    if (aGroup < .5 && k[6] < .5 && (uRipple > .001 || uSplash.w >= 0.)) {
      vec3 n = normalize(q + 1e-4);
      float h; vec3 g;
      ripple(n, uTime, h, g);
      float A = .1 * uRipple;
      // il tocco: un anello che parte dal punto premuto, si allarga e si spegne in un paio di secondi
      if (uSplash.w >= 0.) {
        float age = uSplash.w, ds = acos(clamp(dot(n, uSplash.xyz), -1., 1.)), x = ds - age * .9;
        // f spegne il tocco per intero entro i 3 secondi: prima, a fine onda, sparivano di colpo
        // sia l'anello sia l'increspatura minima che il tocco accendeva, e la forma tornava con uno scatto
        float f = 1. - smoothstep(1.4, 3., age);
        float sh = sin(x * 22.) * exp(-x * x / .05) * exp(-age * 1.3) * f;
        float base = max(uRipple, .25);
        A = max(A, .045 * f);
        h += sh * 2.2 / base;
      }
      q += n * h * A;
      // oltre 1 le onde rompono la forma: le creste si staccano e volano fuori, la sfera si apre in nube
      float over = max(uRipple - 1., 0.);
      q += n * pow(max(h, 0.), 2.) * over * (.35 + .5 * fract(aRand * 5.3));
      vec3 gt = g - n * dot(g, n);
      vec3 nP = normalize(n - gt * A * 2.4);
      vec3 L = normalize(-.55 * uCamR + .65 * uCamU + .5 * uCamN);
      // luce radente più la cresta stessa, che si accende da qualunque lato la si guardi
      float cr = smoothstep(-.2, .7, h);
      crest = (cr - .35) * clamp(uRipple * 1.2, 0., 1.);
      lum = mix(1., (.5 + .8 * max(dot(nP, L), 0.)) * (.12 + 3.2 * cr * cr), clamp(uRipple * 1.2 + (uSplash.w >= 0. ? 1. - smoothstep(0., 2.4, uSplash.w) : 0.) * .5, 0., .9));
    }
    // gli spigoli restano accesi anche negli avvallamenti: sono loro a dire che è un cubo
    if (k[3] > 0.) lum = mix(lum, onEdge(aRand) ? max(lum, 1.) * 1.9 : lum * 1.4, k[3]);
    lum *= mix(1., lit, k[5]) * mix(1., lay, k[6]);
    // le fasce sono sottili: lo stesso tremolio delle altre forme le scioglierebbe
    q += vec3(sin(q.y * 3.1 + tt), sin(q.z * 2.7 + tt * 1.2), sin(q.x * 2.9 + tt * .8)) * .022 * (1. - .8 * k[5]) * (1. - .85 * k[6]);
    vec3 dn = normalize(q + d0 * 1e-3);
    // le onde di colore passano sul guscio; dove passa un impulso la polvere si solleva, si accende e ne prende la tinta
    float pl = aGroup > .5 ? 0. : pulse(dn, pc);
    float wv = aGroup > .5 ? 0. : wave(dn, tint);
    tk = wv;
    tint = mix(tint, pc, clamp(pl * 1.5, 0., 1.)); tk = max(tk, clamp(pl * 1.1, 0., .85));
    p = q * uRs * (1. + .02 * pl) + drift(aRand, .02) * (1. - .7 * k[6]);
    // prima che il sito sia pronto la polvere è sparsa lontano e arriva un granello dopo l'altro:
    // la sfera si forma mentre carica, ed è lei la barra di avanzamento
    float g = ease(uGather * 1.7 - aRand * .7);
    if (g < 1.) {
      vec3 far = dn * uRs * (1.45 + 2.1 * fract(aRand * 7.31)) + flow(aA * 2.) * .7;
      p = mix(far, p, g);
    }
    // nella banda la polvere si fa più densa di luce: i punti sono minuscoli, senza questo il colore non si legge
    // .5: la sfera ha tre volte i punti di prima, la luce media resta la stessa
    alpha = (aGroup > .5 ? .2 : 1.05) * lum * (1. + 2.6 * pl) * (1. + 1.8 * wv) * (1. + .18 * max(uBreath, 0.)) * (1. + .45 * uSpread);   // allargata, la nube si dirada: la luce compensa
    if (uGather < 1.) alpha *= mix(.65, 1., ease(uGather * 1.7 - aRand * .7));
    // sulle creste i punti si fanno più grandi: le onde si leggono anche di fronte, non solo sul bordo
    wsize = .011 * aSize * (1. + .45 * min(pl, 1.)) * (1. + 1.1 * crest);
  }
  // la rotta arriva a sfera fatta
  if (S == 3) alpha *= smoothstep(.85, 1., uGather);
  vec4 mv = uView * vec4(p, 1.);
  float z = -mv.z;
  vec4 clip = uProj * mv;
  float touch = 0.;
  if (uMouseOn > .5 && clip.w > 0.) {                 // il cursore scosta i punti e accende quelli che sfiora
    vec2 ndc = clip.xy / clip.w; vec2 d = (ndc - uMouse) * vec2(uAspect, 1.); float L = length(d);
    float nm = smoothstep(.22, 0., L);
    ndc += (d / max(L, 1e-4)) * nm * .05 / vec2(uAspect, 1.);
    clip.xy = ndc * clip.w;
    touch = S == 1 ? 0. : nm;
    tint = mix(tint, uAcc, touch); tk = max(tk, touch * .7);
  }
  gl_Position = clip;
  float zz = max(z, .06);
  // oltre otto unità i punti smettono di rimpicciolire: la sfera vista da lontano resta polvere, non nebbia
  float base = wsize * uPx / zz * clamp(zz / 8., 1., 3.);
  float coc = uAperture * abs(z - uFocus) / zz * uPx;  // profondità di campo
  float s2 = clamp(max(base, coc), 1., uMaxPt);
  vSoft = clamp(coc / s2, 0., 1.);
  float energy = clamp((base * base) / (s2 * s2) * 1.2, .0025, 1.);
  float near = smoothstep(.3, 1.3, z);
  // la nebbia parte da dove guarda la camera: l'emisfero lontano della sfera è più scuro, si legge la profondità
  float fog = exp(-max(z - uFocus - 3., 0.) * .05);
  // la polvere prende il bianco caldo del testo, un gradino sotto
  float lum = dot(col, vec3(.333));
  vec3 dust = uInk * .84 * lum;
  // quando c'è da leggere sfera e polvere si abbassano
  float dim = S == 1 || S == 3 || S == 5 ? 1. : 1. - (S == 2 ? .45 : .25) * uRead;
  vCol = vec4(mix(dust, tint, tk), alpha * energy * fog * near * .5 * dim * (1. + 1.2 * touch) * (1. + .4 * tk));
  gl_PointSize = s2;
}`;

export const POINT_FS = `#version 300 es
precision mediump float;
in vec4 vCol; in float vSoft; out vec4 o;
void main(){
  vec2 q = abs(gl_PointCoord - .5);
  // a fuoco un pixel quadrato, fuori fuoco un disco
  float r = mix(max(q.x, q.y), length(q), smoothstep(.1, .5, vSoft));
  float a = 1. - smoothstep(.5 - mix(.1, .05, vSoft), .5, r);
  if (a <= .002) discard;
  // luce già pesata: alfa zero, si somma
  o = vec4(vCol.rgb * min(vCol.a * a, 1.), 0.);
}`;

// i titoli sono piani nello stesso spazio della polvere, con la stessa messa a fuoco
export const PLANE_VS = `#version 300 es
precision highp float;
in vec2 aQ;
uniform mat4 uView, uProj; uniform vec3 uPos, uRight, uUp; uniform vec2 uSize;
out vec2 vUv; out float vZ;
void main(){
  // ogni piano ha il suo orientamento: sta tangente alla sfera, nel punto della sua stazione
  vec3 p = uPos + uRight * (aQ.x * uSize.x) + uUp * (aQ.y * uSize.y);
  vec4 mv = uView * vec4(p, 1.); vZ = -mv.z;
  gl_Position = uProj * mv; vUv = vec2(aQ.x + .5, .5 - aQ.y);
}`;

export const PLANE_FS = `#version 300 es
precision highp float;
in vec2 vUv; in float vZ;
uniform sampler2D uTex; uniform float uOp, uFocus, uAperture, uPx, uTexPerUnit, uBias; uniform vec3 uInk;
out vec4 o;
void main(){
  float z = max(vZ, .06);
  float coc = max(uAperture * abs(vZ - uFocus) / z * uPx - 3., 0.);   // sotto i 3 px di scarto il titolo resta nitido
  float tpp = uTexPerUnit * z / uPx;
  float soft = log2(max(coc * tpp, 1.)) + uBias;
  float lod = max(log2(max(tpp, 1e-3)), 0.) + soft;
  if (soft < .05) { o = vec4(uInk, textureLod(uTex, vUv, max(log2(max(tpp, 1e-3)) - .3, 0.)).a * uOp); return; }
  vec2 px = exp2(lod) / vec2(textureSize(uTex, 0));
  vec4 c = textureLod(uTex, vUv, lod) * .4
    + (textureLod(uTex, vUv + vec2(px.x, 0.), lod) + textureLod(uTex, vUv - vec2(px.x, 0.), lod)
     + textureLod(uTex, vUv + vec2(0., px.y), lod) + textureLod(uTex, vUv - vec2(0., px.y), lod)) * .15;
  o = vec4(uInk, c.a * uOp);
}`;
