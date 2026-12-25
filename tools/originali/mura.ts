// Le mura originali: il tratto merlato, la porta ad arco con la grata, e il loro crollo. Stessi conci e stesso crollo delle torri
// (torri.ts). Tutto è costruito per il lato x della cerchia (il muro corre lungo A, che scende verso destra: "-no"); il lato y
// ("-ne") è lo stesso muro allo specchio, illuminato per conto suo. Assi e misure come in torri.ts: una tessera è lunga 2,83 m.
import { SQUADRA, VUOTO, lungo, meno, per, piu, verso, type Materia, type Solido, type V } from './render.ts';
import { PANNA, morbido, rgb, tubo } from './mattoni.ts';
import { A, B, DRAPPO, caso, crollo, cubo, gira, pietra, type Pezzo } from './torri.ts';

/** mezza tessera lungo il muro, mezzo spessore del muro */
const L = Math.SQRT2, D = 0.78;
/** di quanto, a corsi alterni, i conci entrano nel tratto accanto: senza, a ogni tessera si vedrebbe una fuga dritta */
const DENTE = 0.2;
const specchio = (l: Solido[]): Solido[] => { const g = (v: V): V => [-v[0], v[1], v[2]]; return l.map((s) => ({ ...s, c: g(s.c), X: g(s.X), Y: g(s.Y), Z: g(s.Z) })); };
export type Lato = 'no' | 'ne';
const volta = (l: Solido[], lato: Lato) => (lato === 'ne' ? specchio(l) : l);

/** Una fila di conci lungo il muro, da u0 a u1, col centro a `v` dalla mezzeria. */
function fila(l: Pezzo[], u0: number, u1: number, v: number, sp: number, y0: number, y1: number, seme0: number, largo: number, base?: string): void {
  const n = Math.max(1, Math.round((u1 - u0) / largo)), passo = (u1 - u0) / n, t = [u0];
  for (let i = 1; i < n; i++) t.push(u0 + i * passo + (caso(seme0, i, 5) - 0.5) * passo * 0.42);
  t.push(u1);
  for (let i = 0; i < n; i++) { const s = seme0 * 13 + i, m: V = [(t[i + 1] - t[i]) / 2, (y1 - y0) / 2, sp / 2]; l.push({ s: cubo(A, B, [(t[i] + t[i + 1]) / 2, (y0 + y1) / 2, v + Math.sign(v) * (caso(s, 9) - 0.4) * 0.035], m, pietra(m, s, base)) }); }
}
/** Un corso del tratto: le due facce e la testata di destra (quella di sinistra non si vede mai). */
function giro(l: Pezzo[], fuori: number, sp: number, y0: number, y1: number, riga: number, largo: number, base?: string, testata = true): void {
  const da = -L - (riga % 2 ? DENTE : 0);
  for (const s of [1, -1]) fila(l, da, testata ? L - (riga % 2 ? sp : 0) : L, s * (fuori - sp / 2), sp, y0, y1, 100 + riga * 7 + s, largo, base);
  if (testata) { const w = riga % 2 ? fuori : fuori - sp, n = Math.max(2, Math.round((2 * w) / largo)); for (let i = 0; i < n; i++) { const m: V = [sp / 2, (y1 - y0) / 2, w / n], k = 5000 + riga * 11 + i; l.push({ s: cubo(A, B, [L - sp / 2, (y0 + y1) / 2, -w + (2 * i + 1) * (w / n)], m, pietra(m, k, base)) }); } }
}

const CORSI = 4, ALTO = 0.35, CORNICE = 0.66 + CORSI * ALTO, PARAPETTO = CORNICE + 0.24, MERLO = PARAPETTO + 0.32, CIMA = MERLO + 0.5;
function trattoIntero(): Pezzo[] {
  const l: Pezzo[] = [];
  giro(l, D + 0.09, 0.3, 0, 0.13, 1, 0.7, '#7f796e');
  // la fascia del colore della città: alla stessa altezza di quella delle torri
  giro(l, D, 0.3, 0.13, 0.62, 2, 0.6);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) l.push({ s: cubo(A, B, [-L - 0.02 + (i + 0.5) * (L / 2 + 0.005), 0.36, s * (D + 0.035)], [L / 4 + 0.005, 0.19, 0.035], DRAPPO(i + s)) });
  for (const s of [-0.5, 0.5]) l.push({ s: cubo(A, B, [L + 0.03, 0.36, s * D], [0.035, 0.19, D / 2], DRAPPO(s)) });
  giro(l, D + 0.06, 0.3, 0.56, 0.66, 3, 0.7, '#8d877b');
  for (let r = 0; r < CORSI; r++) giro(l, D, 0.32, 0.66 + r * ALTO, 0.66 + (r + 1) * ALTO, 4 + r, 0.52);
  // la cornice, il parapetto, i merli con la feritoia: tre per tessera, sempre alla stessa distanza anche fra un tratto e l'altro
  giro(l, D + 0.08, 0.3, CORNICE, CORNICE + 0.11, 20, 0.8, '#958f83');
  giro(l, D + 0.17, 0.4, CORNICE + 0.11, PARAPETTO, 21, 0.75, '#b9b2a4');
  giro(l, D + 0.1, 0.26, PARAPETTO, MERLO, 23, 0.55, undefined, false);
  for (const s of [-1, 1]) for (let i = -1; i < 2; i++) {
    const u = (i * 2 * L) / 3, v = s * (D - 0.03), k = 900 + i * 3 + s, m: V = [0.28, 0.2, 0.13], n: V = [0.31, 0.05, 0.16];
    l.push({ s: cubo(A, B, [u, MERLO + 0.2, v], m, pietra(m, k, '#aaa396', true)) }, { s: cubo(A, B, [u, MERLO + 0.45, v], n, pietra(n, k + 40, '#c6bfb1')) });
  }
  // il camminamento lastricato
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const m: V = [L / 5, 0.05, 0.29]; l.push({ s: cubo(A, B, [-L + (2 * i + 1) * (L / 5), CORNICE + 0.17, (j - 0.5) * 0.58], m, pietra(m, 1200 + i * 5 + j, '#b3ac9e')) }); }
  return l;
}
/** Il riempimento fra le due facce (muratura a sacco): si vede solo quando il muro si apre. */
function sacco(): Pezzo[] {
  const l: Pezzo[] = [];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 6; k++) {
    const n = 7000 + i * 40 + j * 9 + k, m: V = [0.17 + 0.05 * caso(n, 1), 0.17 + 0.05 * caso(n, 2), 0.17 + 0.06 * caso(n, 3)];
    l.push({ s: gira(cubo(A, B, [0, 0, 0], m, pietra(m, n, '#857a68')), n, 0.05, piu(piu(per(A, -L + 0.2 + i * 0.28), [0, 0.2 + k * 0.33, 0]), per(B, (j - 1) * 0.33)), 1) });
  }
  return l;
}
/** Il tratto accanto, dietro: non si disegna, ma toglie il bordo scuro dove il muro continua. */
function accanto(danno: number): Solido[] {
  const m: Materia = { colore: VUOTO }, alto = danno > 1 ? 1.4 : PARAPETTO, g = (u: number, y0: number, y1: number, d: number, v = 0) => cubo(A, B, [u - 0.6, (y0 + y1) / 2, v], [0.6, (y1 - y0) / 2, d], m);
  const l = [g(-L - DENTE, 0, alto, D), g(-L, 0, 0.66, D + 0.07)];
  for (let r = 0; r < CORSI && danno < 2; r += 2) l.push(g(-L, 0.66 + r * ALTO, 0.66 + (r + 1) * ALTO, D));
  if (danno < 2) l.push(g(-L, CORNICE, PARAPETTO, D + 0.17), ...[-1, 1].map((s) => g(-L - DENTE, PARAPETTO, MERLO, 0.13, s * (D - 0.03))));
  return l;
}
function trattoRotto(danno: number): Pezzo[] {
  if (!danno) return trattoIntero();
  /** fin dove arriva il muro: uno squarcio a V che si allarga, le spalle restano su accanto ai tratti vicini */
  const resta = (s: Solido): number => {
    const u = s.c[0] * A[0] + s.c[2] * A[2], v = s.c[0] * B[0] + s.c[2] * B[2], salto = caso(Math.floor(u * 3.2), v > 0 ? 1 : 0, danno) - 0.5, x = Math.abs(u + 0.12) / L;
    return danno === 2 ? 1.5 + 1.0 * x ** 1.2 + 0.45 * salto - 0.12 * v : 0.62 + 1.55 * x ** 1.25 + 0.4 * salto - 0.18 * v;
  };
  const l = [...trattoIntero(), ...(danno > 1 ? sacco() : [])].filter(({ s }, i) => {
    const y = s.c[1];
    if (danno === 1) return y > MERLO ? caso(Math.round(s.c[0] * 9), Math.round(s.c[2] * 9), 3) > 0.5 : y > PARAPETTO ? caso(i, 77) > 0.22 : y < 0.7 || caso(i, 77) > 0.06;
    // squarciato, il camminamento non c'è più: le lastre resterebbero in bilico
    if (y > CORNICE && (danno === 3 || lungo(s.Y) < 0.06)) return false;
    return y + 0.5 * lungo(s.Y) < resta(s) && (y < 0.7 || caso(i, 78) > 0.05);
  });
  for (let i = 0; i < [0, 12, 26, 40][danno]; i++) {
    const g = 0.09 + 0.09 * caso(i, 3), su = i % 3 === 0 && danno === 1, u = (caso(i, 1) - 0.5) * 2 * L * (danno > 1 ? 0.75 : 0.95), v = su ? (caso(i, 2) - 0.5) * 0.9 : (i % 4 ? 1 : -1) * (D + 0.18 + 0.42 * caso(i, 2) ** 1.6), m: V = [g, g * 0.75, g];
    l.push({ s: gira(cubo(A, B, [0, 0, 0], m, pietra(m, 2000 + i)), i, 1, piu(piu(per(A, u), [0, su ? CORNICE + 0.28 : g * 0.7, 0]), per(B, v)), 1) });
  }
  return l;
}
/** Il tratto coi danni 0..3 (integro, un quarto, metà, tre quarti). */
export const tratto = (lato: Lato, danno: number): Solido[] => volta([...trattoRotto(danno).map((p) => p.s), ...accanto(danno)], lato);
/** Il crollo comincia dal muro già squarciato, così com'era un istante prima. */
export const crolloTratto = (lato: Lato, t: number): Solido[] => volta(crollo(trattoRotto(3), t, { largo: 2.15, alto: 0.95, cima: 2.3 }), lato);

// ---- La porta -----------------------------------------------------------------------
/** L'arco: mezza luce, imposta, freccia, spessore dell'anello; il muro: mezza lunghezza (fino alle torri), mezzo spessore. */
const LUCE = 2.42, IMPOSTA = 2.3, FRECCIA = 2.0, ANELLO = 0.36, GL = 2.96, GD = 0.44, GC = 4.86, GP = GC + 0.24, GM = GP + 0.34;
const ellisse = (u: number, y: number, r: number) => (y < IMPOSTA ? (Math.abs(u) < LUCE + r ? 0 : 2) : (u / (LUCE + r)) ** 2 + ((y - IMPOSTA) / (FRECCIA + r)) ** 2);
function arcoIntero(): Pezzo[] {
  const l: Pezzo[] = [];
  // i piedritti e il muro sopra l'arco, con i conci tagliati sulla curva
  const H = 0.354, righe = Math.round(GC / H), h = GC / righe;
  for (let r = 0; r < righe; r++) {
    // i piedritti non arrivano a terra: poggiano sulle due torri, come in AoE (il piede sporgerebbe sotto quella di dietro)
    if (r < 3) continue;
    const y0 = r * h, n = 11, passo = (2 * GL) / n;
    if (y0 + h <= IMPOSTA + 0.2) { for (const s of [-1, 1]) { const m: V = [(GL - LUCE) / 2, h / 2, GD], k = 8000 + r * 5 + s; l.push({ s: cubo(A, B, [s * (GL + LUCE) / 2, y0 + h / 2, 0], m, pietra(m, k)) }); } continue; }
    const t = [-GL];
    for (let i = r % 2 ? 0.5 : 1; i < n; i++) t.push(-GL + i * passo + (caso(r, i, 6) - 0.5) * 0.16);
    t.push(GL);
    for (let i = 0; i < t.length - 1; i++) {
      const u = (t[i] + t[i + 1]) / 2, m: V = [(t[i + 1] - t[i]) / 2, h / 2, GD], y = y0 + h / 2, lontano = Math.max(Math.abs(t[i]), Math.abs(t[i + 1]));
      if (ellisse(lontano, y0 + h, 0.2) < 1) continue;
      const s = cubo(A, B, [u, y, 0], m, pietra(m, 8200 + r * 17 + i));
      s.taglio = (a, b) => ellisse(u + a * m[0], y + b * m[1], 0.2) > 1;
      l.push({ s });
    }
  }
  // i cunei dell'arco, chiari e scuri, con la chiave
  const N = 17, sul = (a: number, r: number): V => piu(per(A, (LUCE + r) * Math.cos(a)), [0, IMPOSTA + (FRECCIA + r) * Math.sin(a), 0]);
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI, a1 = ((i + 1) / N) * Math.PI, am = (a0 + a1) / 2, d = meno(sul(a1, ANELLO / 2), sul(a0, ANELLO / 2)), T = verso(d), R: V = [-T[1] * A[0], T[0] * A[0] + T[2] * A[2], -T[1] * A[2]], chiave = i === N >> 1, m: V = [lungo(d) / 2 + 0.012, ANELLO / 2 + (chiave ? 0.06 : 0), GD + (chiave ? 0.1 : 0.05)];
    l.push({ s: { forma: 'scatola', c: sul(am, ANELLO / 2 + (chiave ? 0.04 : 0)), X: per(T, m[0]), Y: per(R, m[1]), Z: per(B, m[2]), k: 1, m: pietra(m, 8700 + i, i % 2 ? '#b9b1a1' : '#9b9384') } });
  }
  // la cornice, il parapetto, cinque merli
  for (const [y0, y1, d, c] of [[GC, GC + 0.11, GD + 0.08, '#958f83'], [GC + 0.11, GP, GD + 0.17, '#b9b2a4']] as const) for (const s of [-1, 1]) fila(l, -GL, GL, s * (d / 2), d, y0, y1, 600 + Math.round(y0 * 9) + s, 0.75, c);
  for (const s of [-1, 1]) {
    fila(l, -GL, GL, s * (GD + 0.02), 0.2, GP, GM, 640 + s, 0.6);
    for (let i = -2; i < 3; i++) { const u = i * 1.27, v = s * (GD + 0.02), k = 660 + i * 3 + s, m: V = [0.32, 0.21, 0.1], n: V = [0.35, 0.05, 0.13]; l.push({ s: cubo(A, B, [u, GM + 0.21, v], m, pietra(m, k, '#aaa396', true)) }, { s: cubo(A, B, [u, GM + 0.47, v], n, pietra(n, k + 30, '#c6bfb1')) }); }
  }
  // lo scudo della città sopra la chiave
  const scudo = (k: number) => (x: number, y: number) => y > -0.1 ? Math.abs(x) < k : Math.abs(x) < k * Math.sqrt(Math.max(0, 1 - ((y + 0.1) / 0.9) ** 2));
  for (const [w, v, colore] of [[0.36, 0.2, per(PANNA, 0.95)], [0.29, 0.25, SQUADRA]] as [number, number, V][]) { const s = cubo(A, B, [0, 4.98, GD + v], [w, w * 1.22, 0.03], { colore }); s.taglio = scudo(1); l.push({ s }); }
  return l;
}
const FERRI: Materia = { colore: rgb('#4c6470'), lucido: 0.35, trama: (_x, y, _z, b) => per(b, 0.92 + 0.12 * Math.sin(y * 23)) };
/** La grata: sbarre a punta e traverse. `meta`: solo la parte di sinistra (-1) o di destra (1), per il crollo. */
function grata(meta = 0): Solido[] {
  const l: Solido[] = [], p = (u: number, y: number, v = 0): V => piu(piu(per(A, u), [0, y, 0]), per(B, v)), alto = (u: number) => IMPOSTA + FRECCIA * Math.sqrt(Math.max(0, 1 - (u / (LUCE + 0.02)) ** 2)) + 0.12;
  for (let i = 0; i < 10; i++) { const u = -2.295 + i * 0.51; if (meta && Math.sign(u) !== meta) continue; l.push(tubo(p(u, 0.3), p(u, alto(u)), 0.048, 0.048, FERRI), tubo(p(u, 0.3), p(u, 0.18), 0.05, 0.085, FERRI), tubo(p(u, 0.18), p(u, 0.02), 0.085, 0.01, FERRI)); }
  for (let k = 0; k < 6; k++) { const y = 0.5 + k * 0.7, x = y < IMPOSTA ? LUCE : LUCE * Math.sqrt(Math.max(0, 1 - ((y - IMPOSTA) / (FRECCIA + 0.1)) ** 2)), a = meta > 0 ? 0.08 : -x, b = meta < 0 ? -0.08 : x, r = k ? 0.042 : 0.065; l.push(tubo(p(a, y, 0.05), p(b, y, 0.05), r, r, FERRI)); }
  return l;
}
/** La lastra che riempie la luce dell'arco: dove si vede, si vede la grata (il varco). */
export function varco(lato: Lato): Solido[] {
  const s = cubo(A, B, [0, (IMPOSTA + FRECCIA) / 2, 0], [LUCE + 0.05, (IMPOSTA + FRECCIA) / 2, 0.02], { colore: SQUADRA });
  return volta([...arcoIntero().map((p) => ({ ...p.s, m: { colore: [90, 90, 90] as V } })), s], lato);
}
export const arco = (lato: Lato): Solido[] => volta(arcoIntero().map((p) => p.s), lato);
export const soloGrata = (lato: Lato): Solido[] => volta(grata(), lato);
export const porta = (lato: Lato): Solido[] => volta([...arcoIntero().map((p) => p.s), ...grata()], lato);

/** Una metà della grata che si schianta: cade tutta d'un pezzo, una verso chi guarda, l'altra all'indietro, e resta sul mucchio. */
function grataCade(meta: number, t: number): Solido[] {
  const u = morbido(meta < 0 ? 0.3 : 0.38, meta < 0 ? 0.68 : 0.8, t) ** 1.6, a = u * (meta < 0 ? -1.32 : 1.36), g = meta * 0.42 * u, co = Math.cos(a), si = Math.sin(a), cg = Math.cos(g), sg = Math.sin(g), giu = 0.1 * morbido(0.2, 0.4, t), rim = u > 0 && u < 1 ? 0 : 0.05 * Math.sin(Math.max(0, t - 0.8) * 60) * Math.max(0, 1 - (t - 0.8) * 9) * (t > 0.8 ? 1 : 0);
  // nelle coordinate del muro: gira attorno al piede (asse A), poi sul posto (asse y)
  const gi = (v: V): V => { const x = v[0] * A[0] + v[2] * A[2], z = v[0] * B[0] + v[2] * B[2], y = v[1] * co - z * si, w = v[1] * si + z * co, X = x * cg - w * sg, W = x * sg + w * cg; return piu(piu(per(A, X), [0, y, 0]), per(B, W)); };
  const sp: V = piu(piu(per(A, meta * 0.35 * u), [0, 0.62 * u - giu * (1 - u) + rim, 0]), per(B, (meta < 0 ? -0.5 : 0.5) * u * -1));
  return grata(meta).map((s) => ({ ...s, c: piu(gi(s.c), sp), X: gi(s.X), Y: gi(s.Y), Z: gi(s.Z) }));
}
let mem: Pezzo[] | undefined;
export const crolloPorta = (lato: Lato, t: number): Solido[] => volta([...crollo((mem ??= arcoIntero()), t, { largo: 2.9, alto: 1.15, cima: CIMA + 2.9 }), ...grataCade(-1, t), ...grataCade(1, t)], lato);
