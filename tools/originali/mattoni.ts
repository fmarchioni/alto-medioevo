// I mattoni comuni a uomini e bestie: materiali, solidi già orientati, snodi, passi.
import { croce, dot, lungo, meno, per, piu, tra, verso, type Materia, type Solido, type V } from './render.ts';

export type AzioneId = 'walk' | 'attack' | 'idle' | 'death';

// ---- Materiali --------------------------------------------------------------------
export const rgb = (h: string): V => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)) as V;
export const misto = (a: V, b: V, u: number): V => tra(a, b, u);
export const PELLE: Materia = { colore: rgb('#d79a72') };
export const CUOIO: Materia = { colore: rgb('#6a4222') };
export const STIVALE: Materia = { colore: rgb('#4a2e1a') };
export const FERRO: Materia = { colore: rgb('#8f98a5'), lucido: 0.55 };
export const LAMA: Materia = { colore: rgb('#dfe5ec'), lucido: 1 };
export const OTTONE: Materia = { colore: rgb('#cf9a30'), lucido: 0.55 };
export const LEGNO: Materia = { colore: rgb('#8a6236') };
export const LINO: Materia = { colore: rgb('#e8dcbc') };
export const maglia: Materia = { colore: rgb('#8d949e'), lucido: 0.45, trama: (x, y, z, b) => per(b, (Math.floor(Math.atan2(z, x) * 9) + Math.floor(y * 9)) & 1 ? 1.12 : 0.74) };
export const squame: Materia = { colore: rgb('#c08a3e'), lucido: 0.5, trama: (x, y, z, b) => { const r = Math.floor(y * 6), f = y * 6 - r; return per(b, f < 0.28 ? 0.62 : ((Math.floor(Math.atan2(z, x) * 5 + r * 0.5) & 1) ? 1.12 : 0.96)); } };
export const fasce: Materia = { colore: rgb('#cdb88c'), trama: (_x, y, _z, b) => (Math.abs((y * 3.5) % 1) < 0.28 ? per(b, 0.66) : b) };
export const stoffa = (c: V): Materia => ({ colore: c, trama: (x, _y, z, b) => per(b, 0.9 + 0.13 * Math.cos(Math.atan2(z, x) * 9)) });
/** Tunica con l'orlo ricamato in basso (y = -1 è l'orlo). */
export const tunica = (c: V, orlo: V): Materia => ({ colore: c, trama: (x, y, z, b) => (y < -0.72 ? orlo : per(b, 0.88 + 0.16 * Math.cos(Math.atan2(z, x) * 8))) });
export const ORO = rgb('#e6b84a'), PANNA = rgb('#efe3c4');
/** Pelo arruffato: pellicce, lana, barbe. */
export const pelo = (c: V): Materia => ({ colore: c, trama: (x, y, z, b) => per(b, 0.86 + 0.2 * Math.sin(Math.atan2(z, x) * 13 + Math.sin(y * 9) * 2) * Math.cos(y * 11)) });

/** Come è fatto un soldato. */
export interface Stile {
  colore: V;
  orlo?: V;
  petto: Materia;
  /** cappuccio di maglia sotto l'elmo */
  camaglio?: boolean;
  /** copricapo: elmo a cresta o a punta, berretti, oppure la testa nuda */
  capo: 'cresta' | 'punta' | 'nudo' | 'turbante' | 'frigio' | 'pelliccia' | 'tiara' | 'cappuccio' | 'nasale' | 'corona' | 'paglia' | 'scuffia' | 'velo' | 'cuffia' | 'diadema' | 'tonsura' | 'cappello';
  elmo: Materia;
  cresta?: Materia;
  pennacchio?: Materia;
  pelle?: V;
  capelli?: V;
  taglio?: 'corti' | 'lunghi' | 'nodo' | 'irti' | 'caschetto';
  barba?: 'corta' | 'lunga' | 'baffi' | 'no';
  coloreBarba?: V;
  /** pitture sul viso */
  pittura?: V;
  gambe?: Materia;
  polpacci?: Materia;
  piedi?: Materia;
  manica?: Materia;
  avambraccio?: Materia;
  /** a torso nudo: solo calzoni, niente sottana */
  calzoni?: boolean;
  collo?: Materia;
  scudo?: { largo: number; alto: number; m: Materia; taglio?: Solido['taglio']; umbone?: Materia };
  arma: 'spatha' | 'lancia' | 'arco' | 'clava' | 'ascia' | 'fionda' | 'forca' | 'asciona' | 'martello' | 'scettro' | 'nessuna';
  mantello?: Materia;
  mantelloCorto?: boolean;
  faretra?: boolean;
  borsa?: boolean;
  sottanaLunga?: boolean;
  monta?: 'cavallo' | 'cammello' | 'carro' | 'elefante';
  /** gente di città (citta.ts): veste lunga fino ai piedi, larga `r` in fondo; corpo di donna; attrezzo a due mani; cose in mano */
  gonna?: { r: number; m: Materia };
  donna?: boolean;
  dueMani?: boolean;
  attrezzo?: (c: Corpo) => Solido[];
  cavallo?: { manto: V; crine: V; balza: boolean; barda?: Materia; nudo?: boolean; tiro?: boolean };
}

/** Dove sono mani, bacino e spalle, e gli assi del busto (avanti, su, destra): per attaccarci gli attrezzi. */
export interface Corpo { md: V; ms: V; B: V; spalle: V; f: V; u: V; r: V; d: V; nel: (o: V, v: V) => V }

// ---- Solidi -----------------------------------------------------------------------
export const perpendicolare = (y: V, vicino: V): V => { const d = meno(vicino, per(y, dot(vicino, y))); return lungo(d) > 1e-4 ? verso(d) : verso(croce(y, [0.3, 0.1, 1])); };
export const sfera = (c: V, X: V, Y: V, Z: V, m: Materia, taglio?: Solido['taglio']): Solido => ({ forma: 'sfera', c, X, Y, Z, k: 1, m, taglio });
export const palla = (c: V, r: number, m: Materia): Solido => sfera(c, [r, 0, 0], [0, r, 0], [0, 0, r], m);
/** Tronco di cono da `a` a `b`; `rz` lo schiaccia nella direzione di `lato`. */
export function tubo(a: V, b: V, ra: number, rb: number, m: Materia, lato: V = [1, 0, 0], schiaccia = 1): Solido {
  const Y = per(meno(b, a), 0.5), y = verso(Y), X = perpendicolare(y, lato), Z = croce(X, y);
  return { forma: 'tronco', c: tra(a, b, 0.5), X: per(X, ra * schiaccia), Y, Z: per(Z, ra), k: rb / ra, m };
}
/** Gomito o ginocchio: due ossa da `a` a `b`, piegate verso `piega`. Se è troppo lontano, `b` si avvicina. */
export function piegato(a: V, b: V, l1: number, l2: number, piega: V): [V, V] {
  const d = meno(b, a), l = Math.min(lungo(d), (l1 + l2) * 0.998), y = verso(d), x = (l1 * l1 - l2 * l2 + l * l) / (2 * l || 1);
  return [piu(piu(a, per(y, x)), per(perpendicolare(y, piega), Math.sqrt(Math.max(0, l1 * l1 - x * x)))), piu(a, per(y, l))];
}
export const ruotaY = (v: V, a: number): V => [v[0] * Math.cos(a) - v[2] * Math.sin(a), v[1], v[0] * Math.sin(a) + v[2] * Math.cos(a)];

// ---- Movimento --------------------------------------------------------------------
export const TAU = Math.PI * 2;
/** Un piede che cammina: metà del ciclo a terra (va indietro col suolo), metà per aria. */
export function piede(q: number, mezzo: number, alza: number, z: number): { p: V; punta: number } {
  const u = ((q % 1) + 1) % 1;
  if (u < 0.5) return { p: [mezzo * (1 - 4 * u), 0, z], punta: Math.max(0, (u - 0.32) / 0.18) * 0.8 };
  const v = (u - 0.5) * 2, w = v * v * (3 - 2 * v);
  return { p: [mezzo * (2 * w - 1), alza * Math.sin(Math.PI * v), z], punta: (1 - v) * 0.8 };
}
export const ROTOLA = (l: Solido[], perno: V, asse: 'x' | 'z', a: number, sposta: V): Solido[] => {
  const c = Math.cos(a), s = Math.sin(a), g = (v: V): V => (asse === 'z' ? [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]] : [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]);
  return l.map((o) => ({ ...o, c: piu(piu(g(meno(o.c, perno)), perno), sposta), X: g(o.X), Y: g(o.Y), Z: g(o.Z) }));
};
export const morbido = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
