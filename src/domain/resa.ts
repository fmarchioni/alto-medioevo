/**
 * Le condizioni della resa in una guerra fra signori (battaglie animate, Spade e Castelli).
 *
 * Quel che avrebbe fruttato un altro giro di saccheggio (Assalto.altroGiro) è il conto da pagare. Si paga in una cosa sola, a
 * scelta: servi, soldati, grano o scudi. Non si può scegliere quella di cui chi paga non ha abbastanza; gli scudi sì, anche a
 * credito: se non resta altro, si paga in scudi. Il vincitore riceve quel che l'altro perde.
 */

/** Quanti scudi vale un servo (come lo stima il computer negli assedi) e un soldato (un servo e le sue armi). */
export const RESA_GUERRA = { servo: 5, soldato: 7 };

/** 'fellone': chi si arrende dice dove sta la tana del suo fellone (felloni.ts, confessa), invece di pagare */
export const VOCI_RESA = ['servi', 'soldati', 'grano', 'scudi', 'fellone'] as const;
export type VoceResa = (typeof VOCI_RESA)[number];
/** Come si paga la resa: `qty` di `in`, che valgono `valore` scudi. */
export interface PagamentoResa { in: VoceResa; qty: number; valore: number }

export interface CondizioniGuerra {
  /** un altro giro di saccheggio */
  giro: { scudi: number; grano: number };
  /** quanto vale, in scudi */
  valore: number;
  /** come si può pagare; vuoto se non c'era più niente da prendere */
  offerte: PagamentoResa[];
}

/** `ha`: quel che resta a chi paga dopo la battaglia e il bottino; `prezzo`: il grano dell'anno, scudi ogni mille misure. */
/** `fellone`: chi si arrende ha un fellone, e chi detta le condizioni può chiedergli dov'è la tana (al posto del pagamento) */
export function condizioniGuerra(giro: { scudi: number; grano: number }, ha: { servi: number; soldati: number; grano: number }, prezzo: number, fellone = false): CondizioniGuerra {
  const pr = prezzo > 0 ? prezzo : 30;
  const valore = Math.max(0, Math.round(giro.scudi + (giro.grano * pr) / 1000));
  const qty: Record<VoceResa, number> = {
    servi: Math.ceil(valore / RESA_GUERRA.servo), soldati: Math.ceil(valore / RESA_GUERRA.soldato),
    grano: Math.ceil((valore * 1000) / pr), scudi: valore, fellone: 1,
  };
  const paga = (v: VoceResa) => v === 'scudi' || (v === 'fellone' ? fellone : ha[v] - qty[v] >= 0);
  return { giro, valore, offerte: valore ? VOCI_RESA.filter(paga).map(v => ({ in: v, qty: qty[v], valore })) : [] };
}

const NOMI: Record<Exclude<VoceResa, 'fellone'>, [string, string]> = { servi: ['servo', 'servi'], soldati: ['soldato', 'soldati'], grano: ['misura di grano', 'misure di grano'], scudi: ['scudo', 'scudi'] };
/** "200 servi"; per il fellone, "la tana del fellone" */
export const quantoResa = (v: VoceResa, qty: number) => (v === 'fellone' ? 'la tana del fellone' : `${Math.floor(qty).toLocaleString('it-IT')} ${NOMI[v][qty === 1 ? 0 : 1]}`);
