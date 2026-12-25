/**
 * La soglia del surplus (2026-12-25, tools/surplus.run.ts): il primo anno in cui il tesoro di un signore basta a costruire tutto
 * quello che gli resta. Da lì gli scudi si accumulano senza uno scopo: nella Dinastia è il momento della grande impresa della città.
 *
 * Quello che resta: terre fino al massimo, mercati e opifici fino al tetto dell'ultima era, palazzo, granai, le opere delle ere; con
 * un'espansione di guerra anche mura, torri e trabucchi (ExpansionRules.restaMilitare).
 */
import { ERE } from './ere';
import { ACRI_PER_ACQUISTO, COSTS, costoDi, MAX_ACRI, MAX_GRANAI, MAX_PALAZZO } from './investments';
import type { GameState } from './types';

/** Gli scudi che servono al signore `i` per costruire tutto quello che gli resta in città; `militare`: quello che resta di guerra. */
export function restaDaCostruire(st: GameState, i: number, militare = 0): number {
  const p = st.players[i], tetto = ERE.tetto[ERE.tetto.length - 1];
  let s = Math.max(0, Math.ceil((MAX_ACRI - p.acri) / ACRI_PER_ACQUISTO)) * COSTS.terre;
  s += Math.max(0, tetto - (p.mercato - 1)) * COSTS.mercato + Math.max(0, tetto - (p.opificio - 1)) * COSTS.opificio;
  s += Math.max(0, MAX_PALAZZO - p.palazzo) * costoDi(p, 'palazzo');
  if (st.options.granai) s += Math.max(0, MAX_GRANAI - (p.granai ?? 0)) * costoDi(p, 'granaio');
  if (p.era !== undefined) for (let e = p.era; e < ERE.scudi.length; e++) s += ERE.scudi[e];
  return s + militare;
}
