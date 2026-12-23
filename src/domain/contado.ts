/**
 * Il cerchio e il contado del messere (docs/espansione-citta.md, opzione `contado`).
 *
 * Il cerchio dice quanto è largo il mondo del signore: 1 da messere (la città e i tre borghi), 2 da conte (la città vicina più
 * prossima, coi suoi borghi), 3 da duca in su (le tre città e l'orizzonte). Lo 0 (la città sola, col contado di Frate
 * Anselmo) resta per le partite salvate prima del 2026-12-23: all'anno dopo il contado si divide nei tre borghi.
 * Frate Anselmo resta come consigliere: nel pannello dei borghi dice che cosa farebbe con ognuno dei tre stili
 * (Game.previsioneContado), ma la scelta è del signore. Si allarga col titolo e non
 * si restringe: con l'opzione `contado` il titolo non scende più (updateTitle), e Player.cerchio tiene il più largo raggiunto.
 *
 * Da messere i tre borghi ci sono già, ma sono una voce sola, il contado: del grano col contado si occupa il consigliere,
 * con lo stile che il signore sceglie (prudente, mercante, largo), e a fine anno manda ai borghi che cercano braccia i servi
 * senza lavoro (Game.uominiDelContado). Il messere non ha le richieste dei borghi una per una, gli uomini che i borghi mandano
 * in città, le reclute, il soccorso in battaglia; i covi di briganti invece si assaltano anche da messere.
 * All'investitura a conte il contado si divide nei tre borghi, e da lì si trattano uno per uno.
 */
import { abitantiDi, BORGHI, buoniRapporti, compraMax, type SceltaBorgo } from './borghi';
import { rankOf } from './rank';
import type { Player, Scalars } from './types';

export type StileContado = 'prudente' | 'mercante' | 'largo';
export const STILI_CONTADO: readonly StileContado[] = ['prudente', 'mercante', 'largo'];

export const CONTADO = {
  /**
   * grano che il consigliere lascia nel granaio oltre al pane del popolo, in quote della domanda: il prudente un anno intero,
   * il largo mezzo, il mercante un quarto. Con meno, il consigliere vendeva la scorta che il signore teneva per la carestia
   */
  riserva: { prudente: 1, mercante: 0.25, largo: 0.5 } as Record<StileContado, number>,
  /** quota del tesoro che il consigliere spende al più in un anno per comprare grano da rivendere (mercante) o donare (largo) */
  tesoro: { prudente: 0, mercante: 0.5, largo: 0.33 } as Record<StileContado, number>,
  /** il mercante fa scorta dell'eccedenza dei borghi quando costa al più questa quota del prezzo a cui il grano si vende in città */
  affare: 0.8,
  /**
   * All'investitura a conte: gratitudine per abitante verso cui lo stile del consigliere porta i borghi (il riconoscente
   * comincia da BORGHI.riconoscente, 0.75). Ogni borgo parte da questa, per un fattore a sorte fra 1 - caso e 1 + caso, o
   * da quella che il consigliere gli ha guadagnato, se è di più: il largo li consegna quasi sempre riconoscenti, il
   * prudente di rado, il mercante freddi.
   */
  investitura: { prudente: 0.6, mercante: 0.3, largo: 1 } as Record<StileContado, number>,
  caso: 0.3,
};

/**
 * Il cerchio di un rango (rankOf: 1 messere, 2 conte, 3 duca, 4 granduca, 5 principe): 1 messere (i tre borghi), 2 conte (la
 * prima città), 3 duca in su (le tre città). Fino al 2026-12-23 era un rango dopo (i borghi da conte, la prima città da duca):
 * le città arrivavano verso l'anno 13-22 e contavano solo nell'ultimo terzo della partita (docs/espansione-citta.md, 4.4d).
 */
export const cerchioDi = (rango: number) => Math.max(0, Math.min(3, rango));

/** Il cerchio del signore: il più largo fra quello raggiunto e quello del titolo di adesso. */
export const cerchio = (p: Player) => Math.max(p.cerchio ?? 0, cerchioDi(rankOf(p)));

/** Un numero in [0, 1) dal seme del borgo e dall'anno: non tocca il generatore della partita. */
function sorteBorgo(seme: number, q: number): number {
  let h = Math.imul(seme ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(q, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * L'investitura a conte: il contado si divide nei tre borghi, e ciascuno parte con la gratitudine che lo stile del
 * consigliere gli ha lasciato (CONTADO.investitura), un po' a sorte. I covi restano covi.
 */
export function animoAllInvestitura(p: Player, stile: StileContado, q: number): void {
  (p.borghi ?? []).forEach((b, i) => {
    if (b.covo !== undefined) return;
    const abitanti = abitantiDi(b, i, q);
    if (abitanti <= 0) return;
    const x = CONTADO.investitura[stile] * (1 - CONTADO.caso + 2 * CONTADO.caso * sorteBorgo(b.seme, q));
    b.grazie = Math.max(b.grazie, Math.min(BORGHI.tetto, x) * abitanti);
  });
}

/** Lo stile con cui parte il consigliere: per chi gioca il prudente; per il computer secondo la strategia e il livello. */
export function stileIniziale(p: Player): StileContado {
  if (!p.bot) return 'prudente';
  if (p.strategia === 'mercante') return 'mercante';
  return p.bot === 'difficile' ? 'largo' : 'prudente';
}

/** Quello che il consigliere ha fatto col contado in un anno. */
export interface AnnoContado {
  q: number;
  stile: StileContado;
  /** misure comprate dall'eccedenza dei borghi, e scudi spesi */
  comprato: number;
  spesi: number;
  /** misure comprate al mercato della città per i borghi, e scudi spesi */
  mercato: number;
  spesiMercato: number;
  /** misure vendute ai borghi, e scudi incassati */
  venduto: number;
  incassati: number;
  /** misure donate ai borghi in carestia */
  donato: number;
  /** gente venuta dai borghi */
  gente: number;
  /** servi senza lavoro mandati per un anno ai borghi che cercavano braccia, a fine anno, e scudi che hanno pagato */
  uomini?: number;
  scudiUomini?: number;
}

/** Le mosse che il consigliere può fare: quelle del signore, senza i controlli della Delibera. */
export interface MosseContado {
  compraBorgo(i: number, qty: number): boolean;
  compraMercato(qty: number): boolean;
  dai(i: number, scelta: SceltaBorgo, qty: number): { gente: number } | null;
}

/**
 * Il consigliere tratta il grano col contado, alla chiusura della Delibera (`pane`: il grano che va al popolo, che non si tocca).
 *
 * - Dai borghi amici che hanno grano in più compra, se costa meno che in città, quanto manca a una scorta di un anno; il
 *   mercante anche oltre, quando è un affare da rivendere.
 * - Ai borghi che chiedono grano, prima a chi muore di fame (sempre oltre la scorta CONTADO.riserva): il prudente vende solo quel che avanza; il
 *   mercante vende se il borgo paga almeno quanto il grano si vende in città, e compra al mercato quel che manca se il borgo lo
 *   paga di più; il largo dona a chi muore di fame, comprando al mercato se serve, e vende agli altri quel che avanza.
 * - Non presta mai, e non compra oltre la capienza dei granai.
 */
export function consigliereContado(p: Player, sc: Scalars, q: number, pane: number, m: MosseContado): AnnoContado | null {
  const stile = p.contado, rr = sc.borghi, bb = p.borghi;
  if (!stile || !rr || !bb) return null;
  const out: AnnoContado = { q, stile, comprato: 0, spesi: 0, mercato: 0, spesiMercato: 0, venduto: 0, incassati: 0, donato: 0, gente: 0 };
  const riserva = pane + sc.domanda * CONTADO.riserva[stile];
  const libero = () => Math.max(0, Math.floor(p.grano - riserva));
  const spazio = () => (sc.capienza === undefined ? Infinity : Math.max(0, Math.floor(sc.capienza - (p.grano - pane))));
  const vendita = sc.prezzoVendita ?? sc.prezzo;
  let borsa = Math.max(0, p.scudi) * CONTADO.tesoro[stile];
  // 1. l'eccedenza dei borghi amici
  rr.forEach((r, i) => {
    const b = bb[i];
    if (!b || !r.eccedenza || !buoniRapporti(b, r)) return;
    let want = r.prezzo < sc.prezzo ? Math.max(0, Math.ceil(sc.domanda - (p.grano - pane))) : 0;
    if (stile === 'mercante' && r.prezzo <= vendita * CONTADO.affare) want = Math.max(want, Math.floor((borsa * 1000) / r.prezzo));
    const qty = Math.min(want, r.eccedenza, compraMax(p, b, r), spazio());
    const prima = p.scudi;
    if (qty > 0 && m.compraBorgo(i, qty)) {
      out.comprato += qty;
      out.spesi += prima - p.scudi;
      if (stile === 'mercante') borsa = Math.max(0, borsa - (prima - p.scudi));
    }
  });
  // 2. i borghi che chiedono grano: prima chi muore di fame
  const chiedono = rr.map((_, i) => i).filter(i => rr[i].misure - rr[i].dato > 0 && bb[i]);
  chiedono.sort((a, b) => Number(rr[b].annata === 'carestia') - Number(rr[a].annata === 'carestia'));
  for (const i of chiedono) {
    const r = rr[i], want = r.misure - r.dato, fame = r.annata === 'carestia';
    if (stile === 'mercante' && r.prezzo < vendita) continue;
    const scelta: SceltaBorgo = stile === 'largo' && fame ? 'dona' : 'vendi';
    const compra = stile === 'mercante' ? r.prezzo > sc.prezzo : stile === 'largo' && fame;
    if (compra && libero() < want && borsa > 0) {
      // quel che manca, anche sotto la scorta: il grano della scorta non si tocca
      const k = Math.min(Math.ceil(riserva + want - p.grano), Math.floor((borsa * 1000) / Math.max(1, sc.prezzo)));
      const prima = p.scudi;
      if (k > 0 && m.compraMercato(k)) {
        out.mercato += k;
        out.spesiMercato += prima - p.scudi;
        borsa = Math.max(0, borsa - (prima - p.scudi));
      }
    }
    const qty = Math.min(want, libero());
    if (qty <= 0) continue;
    const prima = p.scudi, e = m.dai(i, scelta, qty);
    if (!e) continue;
    if (scelta === 'dona') out.donato += qty;
    else {
      out.venduto += qty;
      out.incassati += p.scudi - prima;
    }
    out.gente += e.gente;
  }
  return out;
}
