// Shader della scena. Tutto è luce su fondo grafite: la polvere e i titoli si sommano,
// solo le foto dei lavori coprono ciò che hanno dietro.

/** Massimo di pesi per titoli e copertine: 8 stazioni + 13 lavori + 13 copertine, con margine. */
export const MAX_WEIGHTS = 48;

export const BG: [number, number, number] = [0.059, 0.059, 0.067];

export const POINT_VS = `#version 300 es
precision highp float;
in vec3 aA; in vec3 aB; in vec3 aCol; in float aSize; in float aGroup; in float aRand; in float aTid;
uniform mat4 uView, uProj;
uniform float uRead, uTime, uMix, uFocus, uAperture, uPx, uSurprise, uHold, uSet, uAspect, uMouseOn, uMaxPt, uZone, uSwitch, uCoreS;
uniform vec2 uMouse; uniform vec3 uCoreO;
uniform float uTW[${MAX_WEIGHTS}];
out vec4 vCol; out float vSoft;
float ease(float t){ t = clamp(t, 0., 1.); return t*t*(3.-2.*t); }
vec3 drift(float r, float a){ return vec3(sin(uTime*.31 + r*61.), cos(uTime*.27 + r*47.), sin(uTime*.23 + r*73.)) * a; }
// campo di flusso: somma di onde sfasate, la polvere scivola in correnti invece di tremare
vec3 flow(vec3 p){ float t = uTime;
  return vec3(sin(p.y * .9 + t * .35) + sin(p.z * .43 - t * .21),
              sin(p.z * .8 + t * .29) + sin(p.x * .51 + t * .17),
              sin(p.x * .7 - t * .33) + sin(p.y * .37 + t * .23)); }
void main(){
  vec3 p; vec3 col = aCol; float alpha = 1.; float wsize = .0085; float keep = 0.;
  if (uSet > 1.5) {                                   // polvere lontana
    p = aA + flow(aA) * .3 + drift(aRand, .05);
    alpha = .3 * aSize; wsize = .011;
  } else if (uSet > .5) {                             // particelle che scrivono i titoli e formano le copertine
    float w = uTW[int(aTid + .5)];
    float e = ease(w * 1.45 - aRand * .45);
    vec3 s = aB + flow(aB) * .24 + drift(aRand, .04);
    p = mix(s, aA + drift(aRand, .006), e);
    if (aGroup > 1.5) {                                // copertina: la polvere si condensa nell'immagine e ne prende i colori
      col = aCol; keep = e;
      alpha = mix(.5, .95, e) * (1. - .92 * smoothstep(.86, 1., w));
      wsize = mix(.009, .0052, e) * aSize;
    } else {
      col = vec3(.93, .92, .89) * (.7 + .3 * aRand);
      alpha = mix(.32, .8, e); wsize = mix(.0075, .0058, e) * aSize;
    }
  } else {                                            // il nucleo: una nube di polvere che respira
    float tt = uTime * .28, r = length(aA);
    vec3 q = aA * (1. - .26 * uHold) * (1. + .16 * uSurprise);
    q += vec3(sin(q.y * 2.3 + tt), sin(q.z * 2.1 + tt * 1.2), sin(q.x * 1.9 + tt * .8)) * (.18 + .1 * r);
    q += vec3(sin(q.z * 4.7 - tt * 1.4), sin(q.x * 5.1 + tt), sin(q.y * 4.3 + tt * .6)) * .05;
    float ay = uTime * .06, cy = cos(ay), sy = sin(ay);
    q = vec3(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy) * vec3(1.45, 1., 1.);
    float core = exp(-r * r * 1.4);
    vec3 h = q * uCoreS + uCoreO;
    float m = clamp(uMix + uHold * .2 * aRand, 0., 1.);
    float e = ease((m - aRand * .45) / .55);
    vec3 s = aB; s.z -= uZone * 54.; s += flow(s) * .24 * e;
    p = mix(h, s, e) + drift(aRand, .03 * e + .004);
    col = mix(aCol * (.5 + .35 * core), vec3(.9, .88, .85) * (.55 + .6 * aRand), e);
    alpha = mix(.2 + .26 * core, .34, e) * mix(1., uSwitch, e);
    wsize = mix(.0068 * aSize * clamp(uCoreS, .6, 1.6), .0095 * aSize, e);
  }
  vec4 mv = uView * vec4(p, 1.);
  float z = -mv.z;
  vec4 clip = uProj * mv;
  if (uMouseOn > .5 && clip.w > 0.) {                 // il cursore scosta i punti
    vec2 ndc = clip.xy / clip.w; vec2 d = (ndc - uMouse) * vec2(uAspect, 1.); float L = length(d);
    ndc += (d / max(L, 1e-4)) * smoothstep(.22, 0., L) * .05 / vec2(uAspect, 1.);
    clip.xy = ndc * clip.w;
  }
  gl_Position = clip;
  float zz = max(z, .06);
  float base = wsize * uPx / zz;
  float coc = uAperture * abs(z - uFocus) / zz * uPx;  // profondità di campo
  float s2 = clamp(max(base, coc), 1., uMaxPt);
  vSoft = clamp(coc / s2, 0., 1.);
  float energy = clamp((base * base) / (s2 * s2) * 1.2, .0025, 1.);
  float near = smoothstep(.3, 1.3, z);
  float fog = exp(-max(z - 4., 0.) * .085);
  // bianco sporco: la polvere tiene la sua variazione di luce ma non arriva mai al bianco del testo,
  // e quando c'è un titolo da leggere si abbassa ancora
  float lum = dot(col, vec3(.333));
  vec3 dust = vec3(.79, .76, .71) * lum;
  float dim = (uSet > .5 && uSet < 1.5) ? mix(1. - .55 * uRead, 1., step(1.5, aGroup)) : 1. - .42 * uRead;
  // la polvere accompagna, non deve mai essere la prima cosa che si nota: resta sotto i testi e le copertine
  vCol = vec4(mix(dust, col, keep), alpha * energy * fog * near * .5 * dim);
  gl_PointSize = s2;
}`;

export const POINT_FS = `#version 300 es
precision mediump float;
in vec4 vCol; in float vSoft; out vec4 o;
void main(){
  vec2 q = abs(gl_PointCoord - .5);
  float r = mix(max(q.x, q.y), length(q), smoothstep(.1, .5, vSoft));   // a fuoco un pixel quadrato, fuori fuoco un disco
  float a = 1. - smoothstep(.5 - mix(.1, .05, vSoft), .5, r);
  if (a <= .002) discard;
  o = vec4(vCol.rgb, vCol.a * a);
}`;

// titoli e immagini sono piani nello stesso spazio della polvere, con la stessa messa a fuoco
export const PLANE_VS = `#version 300 es
precision highp float;
in vec2 aQ;
uniform mat4 uView, uProj; uniform vec3 uPos; uniform vec2 uSize; uniform float uRotX;
out vec2 vUv; out float vZ;
void main(){
  float c = cos(uRotX), s = sin(uRotX);
  vec3 p = vec3(aQ.x * uSize.x, aQ.y * uSize.y * c, aQ.y * uSize.y * s) + uPos;
  vec4 mv = uView * vec4(p, 1.); vZ = -mv.z;
  gl_Position = uProj * mv; vUv = vec2(aQ.x + .5, .5 - aQ.y);
}`;

export const PLANE_FS = `#version 300 es
precision highp float;
in vec2 vUv; in float vZ;
uniform sampler2D uTex; uniform float uOp, uFocus, uAperture, uPx, uTexPerUnit, uBias, uImg;
out vec4 o;
void main(){
  float z = max(vZ, .06);
  if (uImg > .5) { float l = max(log2(max(uTexPerUnit * z / uPx, 1e-3)) - .35, 0.); o = vec4(textureLod(uTex, vUv, l).rgb, uOp); return; }
  float coc = max(uAperture * abs(vZ - uFocus) / z * uPx - 3., 0.);   // sotto i 3 px di scarto il titolo resta nitido
  float tpp = uTexPerUnit * z / uPx;
  float soft = log2(max(coc * tpp, 1.)) + uBias;
  float lod = max(log2(max(tpp, 1e-3)), 0.) + soft;
  if (soft < .05) { o = vec4(vec3(.93, .92, .89), textureLod(uTex, vUv, max(log2(max(tpp, 1e-3)) - .3, 0.)).a * uOp); return; }
  vec2 px = exp2(lod) / vec2(textureSize(uTex, 0));
  vec4 c = textureLod(uTex, vUv, lod) * .4
    + (textureLod(uTex, vUv + vec2(px.x, 0.), lod) + textureLod(uTex, vUv - vec2(px.x, 0.), lod)
     + textureLod(uTex, vUv + vec2(0., px.y), lod) + textureLod(uTex, vUv - vec2(0., px.y), lod)) * .15;
  o = vec4(vec3(.93, .92, .89), c.a * uOp);
}`;

// passate a schermo intero
export const FULL_VS = `#version 300 es
in vec2 aQ; out vec2 vP;
void main(){ vP = aQ * 2.; gl_Position = vec4(aQ * 2., 0., 1.); }`;

// feedback alla TouchDesigner: il massimo fra il fotogramma nuovo e quello vecchio che si spegne verso il fondo.
// Il massimo e non la somma: la polvere ferma non si accende da sola, quella che si muove lascia una scia
export const FEEDBACK_FS = `#version 300 es
precision mediump float;
in vec2 vP; uniform sampler2D uCur, uHist; uniform float uDecay; out vec4 o;
void main(){ vec2 uv = vP * .5 + .5; vec3 bg = vec3(${BG.join(', ')});
  vec3 c = texture(uCur, uv).rgb, h = texture(uHist, uv).rgb;
  o = vec4(max(c, bg + (h - bg) * uDecay), 1.); }`;

export const COPY_FS = `#version 300 es
precision mediump float;
in vec2 vP; uniform sampler2D uTex; out vec4 o;
void main(){ o = vec4(texture(uTex, vP * .5 + .5).rgb, 1.); }`;

// flare: un punto caldo sul cursore e quattro riflessi piccoli
// sulla retta che va dal cursore al centro dell'obiettivo
export const FLARE_FS = `#version 300 es
precision mediump float;
in vec2 vP; uniform vec2 uM; uniform float uAsp, uOn; out vec4 o;
void main(){
  vec2 ax = vec2(uAsp, 1.), p = vP * ax, m = uM * ax, d = p - m;
  float r2 = dot(d, d);
  vec3 c = vec3(1., .96, .9) * (exp(-r2 * 2600.) * .5 + exp(-r2 * 70.) * .05);
  float K[4] = float[4](-.32, -.66, -1.12, .46), R[4] = float[4](.05, .12, .034, .075);
  vec3 TI[4] = vec3[4](vec3(1., .9, .78), vec3(.78, .88, 1.), vec3(1., .82, .86), vec3(.86, 1., .9));
  for (int i = 0; i < 4; i++) {
    float dl = length(p - m * K[i]), rad = R[i];
    c += TI[i] * (smoothstep(rad, rad * .72, dl) * .022 + exp(-pow((dl - rad) / (rad * .07), 2.)) * .028);
  }
  o = vec4(c * uOn, 1.);
}`;
