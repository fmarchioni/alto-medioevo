/**
 * Le condizioni della resa in una guerra fra signori (battaglie animate, Spade e Castelli).
 *
 * Quel che avrebbe fruttato un altro giro di saccheggio (Assalto.altroGiro) è il conto da pagare. Si paga in una cosa sola, a
 * scelta: servi, soldati, grano o scudi. Non si può scegliere quella di cui chi paga non ha abbastanza; gli scudi sì, anche a
 * credito: se non resta altro, si paga in scudi. Il vincitore riceve quel che l'altro perde.
 */

/** Quanti scudi vale un servo (come lo stima il computer negli assedi) e un soldato (un servo e le sue armi). */
export const RESA_GUERRA = { servo: 5, soldato: 7 };

export const VOCI_RESA = ['servi', 'soldati', 'grano', 'scudi'] as const;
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
export function condizioniGuerra(giro: { scudi: number; grano: number }, ha: { servi: number; soldati: number; grano: number }, prezzo: number): CondizioniGuerra {
  const pr = prezzo > 0 ? prezzo : 30;
  const valore = Math.max(0, Math.round(giro.scudi + (giro.grano * pr) / 1000));
  const qty: Record<VoceResa, number> = {
    servi: Math.ceil(valore / RESA_GUERRA.servo), soldati: Math.ceil(valore / RESA_GUERRA.soldato),
    grano: Math.ceil((valore * 1000) / pr), scudi: valore,
  };
  return { giro, valore, offerte: valore ? VOCI_RESA.filter(v => v === 'scudi' || ha[v] - qty[v] >= 0).map(v => ({ in: v, qty: qty[v], valore })) : [] };
}

const NOMI: Record<VoceResa, [string, string]> = { servi: ['servo', 'servi'], soldati: ['soldato', 'soldati'], grano: ['misura di grano', 'misure di grano'], scudi: ['scudo', 'scudi'] };
/** "200 servi" */
export const quantoResa = (v: VoceResa, qty: number) => `${Math.floor(qty).toLocaleString('it-IT')} ${NOMI[v][qty === 1 ? 0 : 1]}`;
