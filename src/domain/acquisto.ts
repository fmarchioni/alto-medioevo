/**
 * Quanto grano comprare: le tre proposte della Delibera. Si compra quello che si darà via, così la scorta dei granai resta
 * com'è; e mai tanto che a fine anno ne marcisca (oltre la capienza, vedi storeGrain in gabelle.ts).
 *
 * - domanda: la domanda del popolo e il grano chiesto dai borghi che muoiono di fame;
 * - sazi: lo stesso, ma con il popolo sazio (SAZIETA.piena volte la domanda: oltre, il grano conta sempre meno);
 * - granai: lo stesso di `domanda`, più tutto quello che entra ancora nei granai.
 *
 * Conta quello che resta da dare: il grano già messo da parte per il popolo e già dato ai borghi non si ricompra. Si toglie
 * anche il grano comprato quest'anno (al mercato e dai borghi) e non ancora dato: chi preme due volte non compra due volte.
 */
import { PERSONAGGI } from './personaggi';
import { SAZIETA } from './sazieta';
import type { Player, Scalars } from './types';

/** Misure che mancano ancora: al popolo (la domanda meno il grano messo da parte) e ai borghi che muoiono di fame. */
export const mancante = (sc: Scalars) => ({ popolo: Math.max(0, Math.ceil(sc.domanda) - (sc.pane ?? 0)), borghi: fameBorghi(sc) });

export interface FabbisognoGrano {
  domanda: number;
  sazi: number;
  /** assente: i granai non hanno limite (partite senza l'opzione `granai`) */
  granai?: number;
}

/** Grano che i borghi affamati aspettano ancora. */
export const fameBorghi = (sc: Scalars): number => (sc.borghi ?? []).reduce((a, r) => a + (r.annata === 'carestia' ? Math.max(0, r.misure - r.dato) : 0), 0);

/** Grano che tutti i borghi chiedono ancora (affamati o no): quello che si può dar loro prima che marcisca. */
export const chiestoBorghi = (sc: Scalars): number => (sc.borghi ?? []).reduce((a, r) => a + Math.max(0, r.misure - r.dato), 0);

/**
 * L'eccedenza: il grano che a fine anno marcirebbe oltre la capienza dei granai, dopo aver dato al popolo la sua domanda
 * (se non è ancora messa da parte), ai borghi quello che chiedono e, se la semina non è decisa, la semente (`seme`).
 * 0 senza l'opzione `granai`.
 */
export function eccedenzaGrano(p: Player, sc: Scalars, seme = 0): number {
  if (sc.capienza === undefined) return 0;
  return Math.max(0, Math.floor(p.grano - seme - mancante(sc).popolo - chiestoBorghi(sc) - sc.capienza));
}

/**
 * Chi resterebbe affamato chiudendo l'anno adesso, pur col grano per sfamarlo ancora nei granai: il popolo, i borghi che
 * muoiono di fame, o tutti e due. `insieme`: il grano basta per tutti quelli nominati, non solo per gli uni o per gli altri.
 */
export function affamatiColGrano(p: Player, sc: Scalars): { popolo: number; borghi: number; insieme: boolean } | null {
  const m = mancante(sc), basta = (x: number) => (x > 0 && p.grano >= x ? x : 0), popolo = basta(m.popolo), borghi = basta(m.borghi);
  return popolo || borghi ? { popolo, borghi, insieme: p.grano >= popolo + borghi } : null;
}

/** Grano già uscito dai granai quest'anno: messo da parte per il popolo e dato ai borghi (senza la parte che manda il papa con Abbondanzio). */
function giaDato(sc: Scalars): number {
  const papa = (misure: number) => (sc.personaggio?.papa ? Math.floor(misure * PERSONAGGI.abbondanzio.quota) : 0);
  return (sc.pane ?? 0) + (sc.borghi ?? []).reduce((a, r) => a + Math.max(0, r.dato - papa(r.misure)), 0);
}

/** Le misure da comprare per ciascuna proposta, prima dei limiti del mercato e del tesoro. */
export function fabbisognoGrano(p: Player, sc: Scalars): FabbisognoGrano {
  const fame = fameBorghi(sc), popolo = Math.ceil(sc.domanda), pieno = Math.ceil(sc.domanda * SAZIETA.piena);
  const comprato = (sc.comprato ?? 0) + (sc.borghi ?? []).reduce((a, r) => a + (r.comprato ?? 0), 0);
  // si dà via per primo il grano comprato: quel che ne avanza serve per il resto
  const pronto = Math.max(0, comprato - giaDato(sc));
  const resta = (pane: number) => Math.max(0, pane - (sc.pane ?? 0)) + fame;
  // quanto ne entra senza che niente marcisca, dopo aver dato al popolo e ai borghi affamati
  const entra = (pane: number) => (sc.capienza === undefined ? Infinity : Math.max(0, Math.floor(sc.capienza + resta(pane) - p.grano)));
  const compra = (pane: number) => Math.min(Math.max(0, resta(pane) - pronto), entra(pane));
  return { domanda: compra(popolo), sazi: compra(pieno), ...(sc.capienza === undefined ? {} : { granai: entra(popolo) }) };
}
