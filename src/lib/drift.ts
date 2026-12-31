// Le cose che girano da sole sullo schermo (le strisce di interviste, la nuvola di foto) hanno un passo loro.
// Sotto il puntatore rallentano e non si fermano: chi arriva con il mouse già lì sopra deve vedere che si muovono,
// altrimenti sembrano ferme e non si capisce che si scorrono. Il passo si dice anche al suono, che rallenta con loro.

/** Quanto resta del passo con il puntatore sopra: abbastanza da vederlo, abbastanza piano da prendere la mira. */
export const SLOW = 0.45;

let pace = 1;
let said = -1e9;

/** La frazione del suo passo a cui sta andando quello che si vede: 1 è pieno, 0 è fermo. Si ridice a ogni fotogramma. */
export const sayPace = (v: number): void => { pace = v; said = performance.now(); };

/** Null se sullo schermo non c'è niente che giri da solo. */
export const paceNow = (): number | null => (performance.now() - said < 160 ? pace : null);

/** Avvicina una velocità a quella voluta senza scatti: frenare è più lento che ripartire. */
export const ease = (v: number, want: number, dt: number): number => v + (want - v) * (1 - Math.exp(-dt / (Math.abs(want) < Math.abs(v) ? 0.55 : 0.32)));

/** Il resto, sempre positivo: una fila scritta più volte ricomincia senza salti anche all'indietro. */
export const wrap = (x: number, lap: number): number => (lap > 0 ? ((x % lap) + lap) % lap : 0);
