// Shader della scena. Tutto è luce calda su fondo grafite: la polvere e i titoli si sommano,
// solo le foto dei lavori coprono ciò che hanno dietro. Niente scie e niente bagliori a schermo intero:
// la luce sta nei punti, e la sfocatura resta grana. Il colore non è mai un dettaglio appoggiato:
// sono onde che attraversano la sfera e impulsi che rispondono alle azioni.

import { MAX_BANDS, PLANET, PLANET_SHARE, ROLL } from './rings';

/** Massimo di pesi per titoli e copertine: 8 stazioni + 13 lavori + 13 copertine, con margine. */
export const MAX_WEIGHTS = 48;

// grafite in tutto il sito, la stessa di --bg in sistema.css
export const BG: [number, number, number] = [0.094, 0.094, 0.106];

/** Quante stazioni hanno un titolo che si scioglie in polvere. */
export const MAX_STATIONS = 16;

/** Quante lune al massimo: una per lavoro, posto libero compreso. */
export const MAX_MOONS = 16;

/** Un numero come lo vuole GLSL: con il punto anche se è intero. */
const fl = (v: number) => v.toFixed(4);

/** Stesso valore di MAX_PULSES in pulses.ts. */
const PULSES = 6;

export const POINT_VS = `#version 300 es
precision highp float;
in vec3 aA; in vec3 aB; in vec3 aCol; in float aSize; in float aGroup; in float aRand; in float aTid;
// i due mondi fra cui si passa nei lavori, uno per progetto (worlds.ts): posizione e ordine, tinta fasi e luce
in vec4 aWA; in vec4 aWA2; in vec4 aWB; in vec4 aWB2;
uniform mat4 uView, uProj;
uniform float uRead, uTime, uFocus, uAperture, uPx, uSurprise, uHold, uSet, uAspect, uMouseOn, uMaxPt, uRs, uRoute;
uniform vec2 uMouse; uniform vec3 uInk;
// il colore: le due tinte delle onde (del sito, o del progetto davanti) e quella del momento
uniform vec3 uWaveC[2]; uniform vec3 uAcc;
// la fase delle onde, che scorre col tempo e accelera con lo scroll, e quanto colorano
uniform float uWave, uWaveK;
// misura dei punti quando formano una copertina: resta la stessa a ogni distanza della camera
uniform float uCoverW;
// le lune: centro e scala di ognuna (calcolati a ogni fotogramma), le sue due tinte, il raggio,
// l'indice del primo peso delle copertine e quanto si è formato il posto libero
uniform vec4 uMoon[${MAX_MOONS}];
uniform vec3 uMoonC[${MAX_MOONS * 2}];
uniform float uMoonR, uCoverBase, uForm;
// quanto la camera è in viaggio: accende la polvere di passaggio
uniform float uPass;
// il preloader: quanto la polvere si è raccolta nella sfera (0 sparsa nello spazio, 1 sfera intera)
uniform float uGather;
// forme della nebulosa per sezione: nube, anello, spirale, cubo, nodo, pianeta. Il resto del peso è la sfera
uniform float uShape[6];
// l'anello delle città: raggio, mezza larghezza, quota di granelli, quanto è accesa; e quanto ogni fascia si è aperta
uniform vec4 uBand[${MAX_BANDS}]; uniform float uBandO[${MAX_BANDS}]; uniform float uBandAny, uTilt, uRingGain;
uniform float uBreath;
uniform float uSpread;
// onde che scolpiscono la forma: quanto (0–1) e l'ultimo tocco (xyz punto, w età in secondi, negativa: nessuno)
uniform float uRipple; uniform vec4 uSplash;
uniform vec3 uCamR, uCamU, uCamN, uGatherP;
// i mondi dei lavori: quale e quale, a che punto è il passaggio, quanto sono presenti, quanto sono già nati
uniform int uWA, uWB; uniform float uWM, uWK, uWIdle, uWGain; uniform vec2 uWBorn;
// l'origine è il centro del mondo, gli assi quelli della stazione, l'unità è mezza altezza di schermo
uniform vec3 uWO[2], uWX, uWY, uWZ; uniform float uWS;
// sei tinte per mondo: quattro sue e due del marchio
uniform vec3 uWC[12];
// il marchio di ognuno dei due mondi: dove sta rispetto all'origine, mezza altezza, e quanto ha già lasciato posto alla copertina.
// Più di quanto è girato: segue il cursore e dondola da solo, così si vede che è un oggetto
uniform vec4 uMark[2]; uniform vec2 uSway; uniform float uMGain;
// dove si legge: centro e mezze misure sullo schermo. Lì il mondo si abbassa e lascia parlare il testo
uniform vec4 uQuiet;
// le fasce del menu, in alto e in basso: fin dove arrivano, in coordinate dello schermo
uniform vec2 uBars;
uniform float uTW[${MAX_WEIGHTS}];
uniform float uTL[${MAX_STATIONS}];
// impulsi: xyz è il punto di partenza sulla sfera, w l'età in secondi (negativa: posto vuoto)
uniform vec4 uPulse[${PULSES}];
uniform float uPulseK[${PULSES}];
uniform vec3 uPulseC[${PULSES}];
out vec4 vCol; out float vSoft; out float vSolid;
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
    float ring = (ang - age * 1.35) / .16;
    float v = uPulseK[i] * (exp(-ring * ring) * exp(-age * .9) + exp(-ang * ang * 50.) * exp(-age * 3.5));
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
  vec3 c = vec3(sin(t) + 2. * sin(2. * t), cos(t) - 2. * cos(2. * t), -sin(3. * t)) * k;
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
  if (pick < SH) {
    float day = dot(vec3(dot(d, uCamR), dot(d, uCamU), dot(d, uCamN)), L);
    lit = (.3 + 4.2 * smoothstep(-.1, 1., day)) * mix(1., .6, uBandAny) * uRingGain;
    return d * PL;
  }
  float s = (pick - SH) / (1. - SH), op = 1.; vec4 b = uBand[0];
  for (int i = 0; i < ${MAX_BANDS}; i++) { b = uBand[i]; op = uBandO[i]; if (s <= uBand[i].z) break; }
  // più denso al centro della fascia, e più svelto vicino al pianeta, come fanno gli anelli veri
  float R = mix(PL, b.x + (hash(rnd * 57.3) + hash(rnd * 133.1) - 1.) * b.y, op);
  float a = lo + uTime * .13 / pow(b.x, 1.5);
  vec3 p = vec3(cos(a) * R, (hash(rnd * 211.9) - .5) * .012, sin(a) * R);
  float ct = cos(uTilt), st = sin(uTilt);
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
// il movimento di ogni mondo. g: posizione e ordine; h: tinta, fase a, fase b, luce. Tutti lenti: sono luoghi, non effetti
// il marchio: la sua polvere, il movimento che gli dà il suo mondo e la luce che gli scorre sopra
vec3 mark(int s, int k, vec4 g, vec4 h, out float lum, out float two){
  vec3 p = g.xyz, n = vec3(h.yz, sqrt(max(0., 1. - dot(h.yz, h.yz))));
  float t = uTime, glow = 0.; two = h.x - 2.;
  if (k == 1) {                                       // LIFE: il nutrimento corre dentro le lettere, e ne porta il secondo colore
    float s = fract(p.x * .27 + p.y * .06 - t * .09);
    glow = exp(-pow((s - .5) / .07, 2.));
    two = smoothstep(.35, .8, .5 + .5 * sin(p.x * 1.5 + p.y * .7 - t * .42));
  } else if (k == 2) {                                // Pride: la torre balla sul posto, ferma ai piedi
    float up = (p.y + 1.) * .5;
    p.x += sin(t * .9 - up * 1.4) * .05 * up; p.z += sin(up * 5. - t * 1.2) * .05 * up;
    glow = .5 * smoothstep(.6, 1., sin(up * 5. - t * 1.2));
  } else if (k == 3) {                                // Nucleo: la membrana al centro spinge, gli archi si allontanano uno dopo l'altro
    float r = length(p.xy), w = sin(r * 6.5 - t * 2.1);
    p.xy *= 1. + .045 * w * smoothstep(.5, .8, r); p.z += .07 * w * (1. - smoothstep(.4, .62, r));
    glow = .8 * smoothstep(.2, 1., w);
  } else if (k == 4) {                                // BASIC: lettere liquide, tenute insieme dalla tensione
    p.xy += vec2(sin(p.y * 2.6 + t * .8), cos(p.x * 1.9 - t * .7)) * .016;
    p.z += .05 * sin(p.x * 1.7 - t * .9);
    glow = .7 * smoothstep(.75, 1., sin(p.x * 1.7 - t * .9));
  } else if (k == 5) {                                // Dido: l'insegna si accende di lato in lato
    glow = 1.1 * exp(-pow((fract((p.x + p.y * .4) * .22 - t * .1) - .5) / .08, 2.));
  } else if (k == 6) {                                // Magnolia: la lettera respira e il fiore, in fondo alla "g", si apre di più
    float f = smoothstep(.1, 1.2, p.x);
    p.z += .12 * f * sin(t * .6 + p.y * 1.5); p.xy *= 1. + .02 * f * sin(t * .6);
    glow = .5 * f * smoothstep(.3, 1., sin(t * .6 + p.y * 1.5));
  }
  float cy = cos(uSway.x), sy = sin(uSway.x), cx = cos(uSway.y), sx = sin(uSway.y);
  mat3 R = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  p = R * p; n = R * n;
  // la luce gira piano: i riflessi scorrono sul rilievo anche quando non si tocca niente
  float d = max(dot(n, normalize(vec3(-.6 + .5 * sin(t * .27), .7, .5))), 0.);
  lum = h.w * uMGain * (.62 + 1.35 * d * d + .9 * glow);
  return uWO[s] + (uWX * (uMark[s].x + p.x * uMark[s].z) + uWY * (uMark[s].y + p.y * uMark[s].z) + uWZ * p.z * uMark[s].z) * uWS;
}
vec3 world(int s, int k, vec4 g, vec4 h, out float lum, out float size, out float two){
  two = 0.; size = 1.;
  if (h.x > 1.5) return mark(s, k, g, h, lum, two);
  vec3 p = g.xyz; float t = uTime, m = 1. + .8 * uWIdle; lum = h.w;
  if (k == 1) {                                       // micelio: ondeggia appena, e lungo le ife corre il nutrimento
    p += vec3(sin(p.y * 1.7 + t * .5), cos(p.x * 1.9 - t * .43), sin(p.x * 1.3 + p.y + t * .37)) * .016 * m;
    float s = fract(h.y * .62 - t * .085 + h.z * .37);
    lum *= .7 + 2.4 * exp(-pow((s - .5) / .075, 2.));
  } else if (k == 2) {                                // body-shapes: ogni forma dondola sul suo centro e respira, come chi balla sul posto
    vec2 c = h.yz, d = p.xy - c;
    float id = fract(c.x * 3.7 + c.y * 5.3), a = sin(t * (.13 + .06 * id) + id * 21.) * .55 * m;
    float b = 1. + .05 * m * sin(t * .55 + id * 17.);
    p.xy = c + mat2(cos(a), sin(a), -sin(a), cos(a)) * d * b + vec2(sin(t * .23 + id * 9.), cos(t * .19 + id * 13.)) * .035 * m;
    lum *= .85 + .3 * sin(t * .55 + id * 17.);
  } else if (k == 3) {                                // suono: l'aria va avanti e indietro lungo il raggio
    float w = h.y * 5.2 - t * 1.5, s = sin(w), r = max(length(p.xy), 1e-3);
    float A = exp(-h.y * .35) * m;
    p.xy *= 1. + .05 * A * s / r;
    p.z += .1 * A * cos(w);
    lum *= .55 + 1.1 * smoothstep(-.2, 1., cos(w));
  } else if (k == 4) {                                // liquido: la superficie scorre e si piega, la luce la attraversa
    p.xy += vec2(sin(h.z * 2.1 + t * .42), cos(h.y * 1.8 - t * .36)) * .06 * m + vec2(sin(h.y * 4.3 - t * .6), sin(h.z * 3.9 + t * .52)) * .02 * m;
    p.z += .14 * m * sin(h.y * 1.6 + h.z * 1.2 - t * .5);
    lum *= .6 + 1.3 * smoothstep(.1, 1., sin(h.y * 1.9 - h.z * 1.1 - t * .55));
  } else if (k == 5) {                                // moduli: una cella alla volta viene avanti, si ferma, torna al suo posto
    float s = fract(t * .07 + h.y), f = smoothstep(0., .07, s) * (1. - smoothstep(.22, .32, s));
    p.z += .3 * f * m;
    lum *= .7 + 1.7 * f;
  } else if (k == 6) {                                // fioritura: i petali si aprono e si richiudono, come un fiore fra giorno e notte
    float o = sin(t * .38 - h.y * 1.1 + h.x * .8);
    p.xy *= 1. + .045 * m * o * h.y;
    p.z += .16 * m * o * h.y * h.y;
    lum *= .8 + .5 * smoothstep(.2, 1., sin(h.y * 3.2 - t * .5 + h.z));
  }
  // le forme piene spargono i punti, i filamenti li raccolgono: ognuna ha la luce e la grana che le servono
  if (k > 1) lum *= 1.9;
  if (k > 4) { lum *= k == 5 ? 1.35 : 1.1; size = 1.3; }
  // finché il marchio è solo il mondo aspetta: gli cresce intorno quando arriva la copertina
  lum *= uWGain * mix(.4, 1., uMark[s].w);
  return uWO[s] + (uWX * p.x + uWY * p.y + uWZ * p.z) * uWS * (1. + .06 * uWIdle);
}
void main(){
  vec3 p; vec3 col = aCol; float alpha = 1.; float wsize = .0085; float keep = 0.; float cover = 0.; float inW = 0.;
  // tint e tk: la tinta che il punto prende e quanto. Il colore arriva solo dalle onde e dalle azioni
  vec3 tint = uAcc; float tk = 0.; vec3 pc;
  // 0 sfera, 1 titoli che si sciolgono, 2 polvere di fondo, 3 rotta, 4 lune, 5 polvere di passaggio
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
  } else if (S == 4) {                                // una luna: palla di polvere in orbita che si apre nella copertina
    int mi = int(aTid - uCoverBase + .5);
    vec4 m = uMoon[mi];
    float w = uTW[int(aTid + .5)];
    cover = ease(w * 1.45 - aRand * .45);
    // ogni luna ruota su sé stessa con il suo passo; il posto libero è un disco ancora largo e rado
    float sp = uTime * (.3 + .07 * float(mi)), cs = cos(sp), sn = sin(sp);
    vec3 o = vec3(aA.x * cs + aA.z * sn, aA.y, -aA.x * sn + aA.z * cs);
    float open = step(.5, aGroup);
    // niente più lune in orbita: a riposo i punti della copertina sono polvere sparsa dentro la nebulosa,
    // invisibili. Quando il progetto arriva si accendono e volano a formare l'immagine
    vec3 rest = normalize(aA + vec3(fract(aRand * 3.1), fract(aRand * 5.7), fract(aRand * 9.3)) - .5) * uRs * (.75 + .35 * fract(aRand * 7.7)) + drift(aRand, .015);
    p = mix(rest, aB + drift(aRand, .006), cover);
    keep = cover;
    // a riposo la luna porta le due tinte del suo progetto; nella copertina prende quelle dei pixel
    tint = aRand < .5 ? uMoonC[mi * 2] : uMoonC[mi * 2 + 1];
    tk = .7 * (1. - cover);
    // a riposo si vede solo una parte dei punti: la luna è polvere rada, non una palla piena.
    // Gli altri compaiono mentre si apre nella copertina; il posto libero si accende un punto dopo l'altro mentre scrivi
    float rest0 = mix(.22, mix(.08, .5, uForm), open);
    float shown = smoothstep(aRand - .06, aRand, mix(rest0, 1., cover));
    // la polvere lascia il posto alla foto vera; il posto libero non ha foto, quindi la sua cornice resta accesa
    alpha = .95 * (1. - .92 * smoothstep(.86, 1., w) * (1. - open)) * (1. + .6 * open) * smoothstep(0., .25, cover) * shown;
    wsize = mix(.0085 * aSize, uCoverW * aSize, cover);
  } else {                                            // la sfera: un guscio di polvere che respira e gira piano
    float tt = uTime * .22;
    // la sfera non gira più da sola sotto la rotta: sfera, rotta e lune sono un corpo unico.
    // Quando gira, gira tutto, perché è la camera a muoversi
    vec3 d0 = normalize(aA);
    float ws = 0.;
    for (int i = 0; i < 6; i++) ws += uShape[i];
    float lo = atan(d0.z, d0.x) + 3.1416, la = asin(clamp(d0.y, -1., 1.));
    vec3 q = aA * max(0., 1. - ws)
           // nei lavori la nube si allarga fino a riempire tutta la pagina, attorno alle copertine
           + shapeCloud(d0, aRand) * (1. + uSpread * (.45 + .75 * fract(aRand * 7.31))) * uShape[0] + shapeTorus(lo, la) * uShape[1]
           + shapeSpiral(lo, la, aRand) * uShape[2] + shapeCube(d0, aRand) * uShape[3]
           + shapeKnot(lo, la) * uShape[4];
    float lit = 1.;
    if (uShape[5] > .001) q += shapeSaturn(d0, lo, aRand, lit) * uShape[5];
    // ai contatti la sfera torna quella dell'inizio e batte: una contrazione morbida e il suo doppio più debole
    q *= 1. + .05 * uBreath;
    q *= (1. - .18 * uHold) * (1. + .1 * uSurprise);
    // le onde: la polvere sale e scende lungo la normale della forma, e una luce radente
    // accende le creste e lascia in ombra gli avvallamenti. È questo a darle il volume di un materiale
    float lum = 1., crest = 0.;
    if (aGroup < .5 && (uRipple > .001 || uSplash.w >= 0.)) {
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
    if (uShape[3] > .001) lum = mix(lum, onEdge(aRand) ? max(lum, 1.) * 1.9 : lum * 1.4, uShape[3]);
    lum *= mix(1., lit, uShape[5]);
    // le fasce sono sottili: lo stesso tremolio delle altre forme le scioglierebbe
    q += vec3(sin(q.y * 3.1 + tt), sin(q.z * 2.7 + tt * 1.2), sin(q.x * 2.9 + tt * .8)) * .022 * (1. - .8 * uShape[5]);
    vec3 dn = normalize(q + d0 * 1e-3);
    // le onde di colore passano sul guscio; dove passa un impulso la polvere si solleva, si accende e ne prende la tinta
    float pl = aGroup > .5 ? 0. : pulse(dn, pc);
    float wv = aGroup > .5 ? 0. : wave(dn, tint);
    tk = wv;
    tint = mix(tint, pc, clamp(pl * 1.5, 0., 1.)); tk = max(tk, clamp(pl * 1.1, 0., .85));
    p = q * uRs * (1. + .02 * pl) + drift(aRand, .02);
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
    // nei lavori la polvere trova il mondo del progetto. Un punto su otto resta sciolto: è il cielo intorno
    if (uWK > .001 && aGroup < .5) {
      float la = 1., lb = 1., sa = 1., sb = 1., ta = 0., tb = 0.;
      vec3 a = p, b = p;
      float ia = 0., ib = 0.;
      if (uWA > 0) { ia = ease(uWBorn.x * 1.7 - aWA.w * .7); a = mix(p, world(0, uWA, aWA, aWA2, la, sa, ta), ia); }
      if (uWB > 0) { ib = ease(uWBorn.y * 1.7 - aWB.w * .7); b = mix(p, world(1, uWB, aWB, aWB2, lb, sb, tb), ib); }
      float ob = uWB > 0 ? aWB.w : aRand, oa = uWA > 0 ? aWA.w : aRand;
      // ognuno prende posto quando tocca a lui: il micelio cresce dalle radici, i moduli si montano, il fiore si apre
      float e = ease(uWM * 1.8 - ob * .8);
      float k = ease(uWK * 1.7 - mix(oa, ob, step(.5, uWM)) * .7);
      float loose = sin(3.1416 * e);
      p = mix(p, mix(a, b, e) + flow(aA * 2.3) * .09 * uWS * loose, k);
      inW = mix(ia, ib, e) * k;
      vec3 ca = aWA2.x > 1.5 ? mix(uWC[4], uWC[5], ta) : uWC[int(aWA2.x * 3. + .5)];
      vec3 cb = aWB2.x > 1.5 ? mix(uWC[10], uWC[11], tb) : uWC[6 + int(aWB2.x * 3. + .5)];
      tint = mix(tint, mix(ca, cb, e), inW);
      tk = mix(tk, mix(.85, .97, step(1.5, mix(aWA2.x, aWB2.x, step(.5, e)))), inW);
      alpha = mix(alpha, .95 * mix(la, lb, e) * (1. + .5 * loose), inW);
      wsize = mix(wsize, .0105 * aSize * mix(sa, sb, e), inW);
    }
  }
  // rotta e lune arrivano a sfera fatta
  if (S == 3 || S == 4) alpha *= smoothstep(.85, 1., uGather);
  vec4 mv = uView * vec4(p, 1.);
  float z = -mv.z;
  vec4 clip = uProj * mv;
  float touch = 0.;
  if (uMouseOn > .5 && clip.w > 0.) {                 // il cursore scosta i punti e accende quelli che sfiora
    vec2 ndc = clip.xy / clip.w; vec2 d = (ndc - uMouse) * vec2(uAspect, 1.); float L = length(d);
    float nm = smoothstep(.22, 0., L);
    ndc += (d / max(L, 1e-4)) * nm * .05 / vec2(uAspect, 1.);
    clip.xy = ndc * clip.w;
    touch = S == 1 ? 0. : nm * (1. - cover);
    tint = mix(tint, uAcc, touch); tk = max(tk, touch * .7);
  }
  if (inW > 0. && clip.w > 0.) {
    vec2 n = clip.xy / clip.w, q = max(abs(n - uQuiet.xy) - uQuiet.zw, 0.) * vec2(uAspect, 1.);
    float calm = uQuiet.z > 0. ? mix(.28 / uWGain, 1., smoothstep(0., .3 * min(1., uAspect * 1.1), length(q))) : 1.;
    calm = min(calm, mix(.22, 1., 1. - max(smoothstep(uBars.x - .1, uBars.x, n.y), smoothstep(uBars.y - .1, uBars.y, -n.y))));
    alpha *= mix(1., calm, inW);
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
  // la polvere prende il bianco caldo del testo, un gradino sotto; le lune a riposo hanno il tono
  // della sfera, non quello dei pixel della loro copertina
  float lum = S == 4 ? .9 : dot(col, vec3(.333));
  vec3 dust = uInk * .84 * lum;
  // quando c'è da leggere sfera, polvere e lune si abbassano; la copertina che prende forma no
  float dim = S == 1 || S == 3 || S == 5 ? 1. : mix(1. - (S == 2 ? .45 : .25) * uRead, 1., cover);
  vCol = vec4(mix(mix(dust, col, keep), tint, tk), alpha * energy * fog * near * .5 * dim * (1. + 1.2 * touch) * (1. + .4 * tk));
  gl_PointSize = s2;
  // i granelli di un logo si coprono invece di sommarsi: sommato, un arancio pieno diventa giallo e il marchio perde il suo colore
  vSolid = inW * mix(step(1.5, aWA2.x), step(1.5, aWB2.x), uWM);
}`;

export const POINT_FS = `#version 300 es
precision mediump float;
in vec4 vCol; in float vSoft; in float vSolid; out vec4 o;
void main(){
  vec2 q = abs(gl_PointCoord - .5);
  float r = mix(max(q.x, q.y), length(q), smoothstep(.1, .5, vSoft));   // a fuoco un pixel quadrato, fuori fuoco un disco
  float a = 1. - smoothstep(.5 - mix(.1, .05, vSoft), .5, r);
  if (a <= .002) discard;
  // luce già pesata: alfa zero si somma come polvere, alfa piena copre come pigmento
  float l = min(vCol.a * a, 1.);
  o = vec4(vCol.rgb * l, l * vSolid);
}`;

// titoli e immagini sono piani nello stesso spazio della polvere, con la stessa messa a fuoco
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
uniform sampler2D uTex; uniform float uOp, uFocus, uAperture, uPx, uTexPerUnit, uBias, uImg; uniform vec3 uInk;
out vec4 o;
void main(){
  float z = max(vZ, .06);
  if (uImg > .5) { float l = max(log2(max(uTexPerUnit * z / uPx, 1e-3)) - .35, 0.); o = vec4(textureLod(uTex, vUv, l).rgb, uOp); return; }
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
