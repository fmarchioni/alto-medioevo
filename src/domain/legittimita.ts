/**
 * La legittimità del re (Dinastia, docs/equilibrio.md, proposte E e H; opzione `legittimita`).
 *
 * - Il re ha una legittimità da 0 a 100: 60 all'incoronazione (primo re o eletto di un'altra casata), 50 se è l'erede
 *   eletto del re morto, 30 se ha preso il posto dell'erede con una congiura (usurpatore).
 * - Cala: di 1 l'anno dopo il quinto anno di regno; di 2 l'anno quando il re è almeno due volte più ricco del secondo
 *   signore; quando chiede gli aiuti dei vassalli (la carta "Non mi hai aiutato!"); quando muove guerra a un signore
 *   del regno; quando chiama una potenza straniera contro uno di loro.
 * - Cresce: con la dieta di Pavia (il re riunisce i grandi e divide fra loro un dono, al più una volta ogni tre anni) e
 *   con le nozze fra la sua casata e quella di un grande.
 * - Pesa sull'elezione (dinastia.ts): il testamento vale da nulla (legittimità 30 o meno) a pieno (70 o più); la
 *   probabilità che un grande senza legami voti l'erede va da 0 a 0,4; dopo due re di fila della stessa casata l'erede
 *   è eleggibile solo con legittimità almeno 70.
 * - Il prestigio della corona si conta per anno di regno (PRESTIGIO_RE_ANNO), non più a generazione.
 *
 * Il re vede la sua legittimità e le voci che l'hanno mossa; gli altri una parola: salda, incerta, vacillante.
 */
import { pesteCitta } from './borghi';
import { INT } from './economy';
import { LEGIT_MAX, signoreOf, type DinastiaState } from './dinastia';
import { wealthIndex } from './rank';
import type { ActionResult, GameState } from './types';

/** Dopo quanti anni di regno la legittimità comincia a calare, e di quanto l'anno. */
export const LEGIT_STANCHEZZA = { dal: 5, anno: -1 } as const;
/** Il re è troppo potente: almeno tante volte più ricco del secondo signore; quanto costa l'anno. */
export const LEGIT_POTENZA = { volte: 2, anno: -2 } as const;
/** Le voci che muovono la legittimità. */
export const LEGIT_VOCI = {
  aiuti: -3,
  guerra: -5,
  stranieri: -8,
  dieta: 15,
  nozze: 8,
} as const;
/** La dieta di Pavia: ogni quanti anni, quota del tesoro (con un minimo) divisa fra i grandi. */
export const DIETA = { ogni: 3, quota: 0.05, min: 2000 } as const;
/** Voci ricordate. */
const VOCI_MAX = 12;

export type GradoLegit = 'salda' | 'incerta' | 'vacillante';
export const gradoLegit = (v: number): GradoLegit => (v >= 60 ? 'salda' : v >= 40 ? 'incerta' : 'vacillante');

/** La legittimità è in uso: c'è un re e la partita è nata con l'opzione. */
export const conLegit = (d: DinastiaState | undefined): d is DinastiaState & { legit: number } => !!d && d.re !== null && d.legit !== undefined;

/** Muove la legittimità del re, con la sua voce. */
export function muoviLegit(d: DinastiaState, q: number, delta: number, voce: string): void {
  if (!conLegit(d) || !delta) return;
  d.legit = Math.max(0, Math.min(LEGIT_MAX, d.legit + delta));
  const v = (d.legitVoci ??= []);
  v.push({ q, delta, voce });
  while (v.length > VOCI_MAX) v.shift();
}

/** Muove la legittimità se il signore `i` è il re. */
export function seRe(state: GameState, i: number, delta: number, voce: string): void {
  const d = state.dinastia;
  if (d && d.re === i) muoviLegit(d, state.q, delta, voce);
}

/** Fine dell'anno: un anno di regno in più (per il prestigio); la stanchezza del lungo regno; il re troppo potente. */
export function annoDelRe(state: GameState): void {
  const d = state.dinastia;
  if (!conLegit(d)) return;
  const re = d.re!, sig = signoreOf(d, re), q = state.q;
  sig.anniRe = (sig.anniRe ?? 0) + 1;
  if (q - (d.reDal ?? q) >= LEGIT_STANCHEZZA.dal) muoviLegit(d, q, LEGIT_STANCHEZZA.anno, 'il lungo regno stanca i grandi');
  const altri = state.players.filter((p, j) => j !== re && p.caduto === undefined).map(p => wealthIndex(p));
  const secondo = altri.length ? Math.max(...altri) : 0;
  if (secondo > 0 && wealthIndex(state.players[re]) >= LEGIT_POTENZA.volte * secondo) muoviLegit(d, q, LEGIT_POTENZA.anno, 'il re è troppo potente');
}

/** Quanto costa la dieta al re: il 5% del tesoro, almeno 2.000 scudi. */
export const costoDieta = (state: GameState, i: number) => Math.max(DIETA.min, INT(Math.max(0, state.players[i].scudi) * DIETA.quota));

/** Perché il signore `i` non può convocare la dieta (null: può). */
export function dietaBlock(state: GameState, i: number): string | null {
  const d = state.dinastia;
  if (!conLegit(d) || d.re !== i) return 'solo il re convoca la dieta';
  if (pesteCitta(state.players[i], state.q)) return "c'è la peste nella vostra città: i grandi del regno non si muovono";
  if (d.dieta !== undefined && state.q - d.dieta < DIETA.ogni) return `la dieta si convoca una volta ogni ${DIETA.ogni} anni: la prossima nel ${900 + d.dieta + DIETA.ogni}`;
  const p = state.players[i], costo = costoDieta(state, i);
  if (p.scudi - costo < -p.credito) return `i doni della dieta costano ${costo} scudi`;
  if (d.legit >= LEGIT_MAX) return 'la vostra legittimità non potrebbe essere più salda';
  return null;
}

/** La dieta di Pavia: il re divide un dono fra i grandi del regno, e la sua legittimità sale. */
export function convocaDieta(state: GameState, i: number): ActionResult & { costo?: number; grandi?: number } {
  const block = dietaBlock(state, i);
  if (block) return { ok: false, reason: block };
  const d = state.dinastia!, costo = costoDieta(state, i);
  const grandi = state.players.map((_, j) => j).filter(j => j !== i && state.players[j].caduto === undefined);
  state.players[i].scudi -= costo;
  const parte = grandi.length ? INT(costo / grandi.length) : 0;
  for (const j of grandi) state.players[j].scudi += parte;
  d.dieta = state.q;
  muoviLegit(d, state.q, LEGIT_VOCI.dieta, 'la dieta di Pavia');
  return { ok: true, costo, grandi: grandi.length };
}
