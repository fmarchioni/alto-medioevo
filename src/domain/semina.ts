/**
 * La semina (opzione `semina`): ogni anno, nella Delibera, il signore sceglie che cosa seminare per l'anno dopo, prima di
 * sapere che annata sarà. La semente esce dal granaio, quindi toglie grano al popolo, ai borghi e alla vendita; il
 * raccolto entra nel granaio all'inizio dell'anno dopo (è suo: non è il raccolto in vendita sul mercato).
 *
 * - Frumento: rende moltissimo nelle annate buone e quasi niente nelle carestie.
 * - Segale: rende poco ma sempre.
 * - Maggese: niente semente e niente raccolto, e la terra torna fresca.
 *
 * La terra si stanca: a ogni anno di semina di fila il raccolto cala (SEMINA.terra). Frate Anselmo dà un presagio
 * sull'annata che viene, giusto SEMINA.presagio volte su uno. La sorte del presagio non usa i numeri del motore.
 *
 * Perché questi numeri: con rese più basse (4/2/0,3 e 2/1,5/1,2) lasciare sempre riposare la terra era quasi la scelta
 * migliore, perché anche la semente ha il suo prezzo. Vedi docs/equilibrio.md.
 */
import { PRICE_BAND } from './annate';
import { mix } from './borghi';
import { PERSONAGGI, terraCon, type PersonaggioId } from './personaggi';
import { Mulberry32 } from './rng';
import type { AnnataKind, Player } from './types';

export type TipoSemina = 'frumento' | 'segale' | 'maggese';
export const TIPI_SEMINA: readonly TipoSemina[] = ['frumento', 'segale', 'maggese'];
export const ANNATE_TUTTE: readonly AnnataKind[] = ['buona', 'media', 'carestia'];

export const SEMINA = {
  /** semente: tante misure fisse più tante per acro (500 acri 2000, 2000 acri 5000), ma mai più di `alPiu` per acro (feudi piccolissimi) */
  base: 1000,
  perAcro: 2,
  alPiu: 5,
  /** misure raccolte per misura seminata, secondo l'annata del raccolto */
  frumento: { buona: 6, media: 3, carestia: 0.5 } as Record<AnnataKind, number>,
  segale: { buona: 2.5, media: 2, carestia: 2 } as Record<AnnataKind, number>,
  /** quota del raccolto secondo la terra: fresca, stanca (seminata l'anno prima), sfinita (da due anni o più) */
  terra: [1, 0.8, 0.6],
  /** probabilità che il presagio sia giusto; quando sbaglia dice una delle altre due annate */
  presagio: 0.6,
};

/** La semina di un anno, che si raccoglie all'inizio dell'anno q + 1. */
export interface SeminaAnno {
  q: number;
  tipo: TipoSemina;
  /** misure di semente tolte dal granaio */
  seme: number;
  /** stanchezza della terra quando si è seminato: 0, 1 o 2 */
  terra: number;
}

/** Il raccolto della semina dell'anno scorso, arrivato quest'anno. */
export interface RaccoltoSemina {
  tipo: TipoSemina;
  seme: number;
  terra: number;
  /** misure arrivate nel granaio */
  qty: number;
  /** quota dei contadini, delle devastazioni e del mulino (1: campi lavorati per intero) */
  campi: number;
  /** Mastro Zampillo ha salvato una parte del raccolto dalla carestia */
  canali?: true;
  /** raccolto perduto per le cavallette (negativo) o in più per le piogge */
  fatto?: number;
}

/** Semente che serve per i campi del signore. */
export const semeNecessario = (p: Pick<Player, 'acri'>) => {
  const a = Math.max(0, p.acri);
  return Math.ceil(Math.min(a * SEMINA.alPiu, SEMINA.base + a * SEMINA.perAcro));
};

/** La terra di quest'anno: 0 fresca, 1 stanca, 2 sfinita. */
export const terraDi = (p: Player) => Math.min(SEMINA.terra.length - 1, p.terra ?? 0);

/** Quota del raccolto secondo la terra; con Fra' Zappaterra si stanca meno. */
export const quotaTerra = (terra: number, chi?: PersonaggioId) => terraCon(chi, SEMINA.terra[terra]);

/** Misure raccolte per misura seminata, con il personaggio del signore (Bertoldo, Fra' Zappaterra, Mastro Zampillo). */
export function resaSemina(tipo: TipoSemina, annata: AnnataKind, terra: number, chi?: PersonaggioId): number {
  if (tipo === 'maggese') return 0;
  const r = SEMINA[tipo], base = chi === 'zampillo' && annata === 'carestia' ? r.carestia + Math.max(0, r.media - r.carestia) * PERSONAGGI.zampillo.media : r[annata];
  return base * quotaTerra(terra, chi) * (chi === 'bertoldo' ? 1 + PERSONAGGI.bertoldo.raccolto : 1);
}

/** Il presagio per l'annata `vera`, con `giusto` probabilità di azzeccarla. `vicina`: l'errore è sempre l'annata accanto. */
export function presagioDi(vera: AnnataKind, giusto: number, seme: number, vicina = false): AnnataKind {
  const r = new Mulberry32(seme);
  if (r.next() < giusto) return vera;
  const altre = vicina && vera !== 'media' ? (['media'] as const) : ANNATE_TUTTE.filter(a => a !== vera);
  return altre[Math.floor(r.next() * altre.length)];
}

/** Il seme del presagio di un signore in un anno. */
export const semePresagio = (p: Player, q: number, salt: number, k = 0) => mix(salt, p.feudo, q, 0x5e31a, k);

// ---------------------------------------------------------------- la strategia (bot e prove)

/** Prezzo tipico del grano di ogni annata, per mille misure. */
export const prezzoTipico = (a: AnnataKind) => (PRICE_BAND[a].min + PRICE_BAND[a].max) / 2;
/** Quanto vale l'anno prossimo rispetto a oggi: gli scudi spesi subito rendono. */
const SCONTO = 0.9;
/** Probabilità delle annate dell'anno prossimo, sapendo il presagio. */
export const probabilita = (presagio: AnnataKind | undefined, giusto = SEMINA.presagio): Record<AnnataKind, number> => {
  const f = (a: AnnataKind) => (presagio === undefined ? 1 / 3 : a === presagio ? giusto : (1 - giusto) / 2);
  return { buona: f('buona'), media: f('media'), carestia: f('carestia') };
};

/** Valore in scudi, per mille misure di semente, di trovarsi l'anno prossimo con la terra `t` (programmazione dinamica). */
const cache = new Map<string, number[]>();
function valoreTerra(chi?: PersonaggioId): number[] {
  // solo chi cambia le rese ha i suoi conti
  const suo = chi === 'bertoldo' || chi === 'zappaterra' || chi === 'zampillo' ? chi : undefined;
  const chiave = JSON.stringify([SEMINA, suo, suo && PERSONAGGI[suo]]), noto = cache.get(chiave);
  if (noto) return noto;
  let v = [0, 0, 0];
  for (let k = 0; k < 120; k++) {
    v = [0, 1, 2].map(t => {
      let tot = 0;
      for (const ora of ANNATE_TUTTE) for (const pre of ANNATE_TUTTE) tot += Math.max(...TIPI_SEMINA.map(x => valore(x, t, prezzoTipico(ora), probabilita(pre), v, suo)));
      return tot / 9;
    });
  }
  cache.set(chiave, v);
  return v;
}
function valore(tipo: TipoSemina, t: number, prezzo: number, pr: Record<AnnataKind, number>, v: number[], chi?: PersonaggioId): number {
  const atteso = (f: (a: AnnataKind) => number) => ANNATE_TUTTE.reduce((a, x) => a + pr[x] * f(x), 0);
  const dopo = SCONTO * v[tipo === 'maggese' ? 0 : Math.min(2, t + 1)];
  // la semente non seminata si vende ora, o si tiene per l'anno dopo
  if (tipo === 'maggese') return Math.max(prezzo, SCONTO * atteso(prezzoTipico)) + dopo;
  return SCONTO * atteso(a => resaSemina(tipo, a, t, chi) * prezzoTipico(a)) + dopo;
}

/** Quanto conviene ogni semina (scudi per mille misure di semente), secondo terra, prezzo del grano di oggi e presagio. */
export function valoriSemina(terra: number, prezzo: number, pr: Record<AnnataKind, number>, campi = 1, chi?: PersonaggioId): Record<TipoSemina, number> {
  const v = valoreTerra(chi);
  const f = (t: TipoSemina) => {
    const dopo = SCONTO * v[t === 'maggese' ? 0 : Math.min(2, terra + 1)], x = valore(t, terra, prezzo, pr, v, chi);
    return t === 'maggese' ? x : (x - dopo) * campi + dopo;
  };
  return { frumento: f('frumento'), segale: f('segale'), maggese: f('maggese') };
}

/** La semina migliore nel calcolo del difficile. */
export const seminaMigliore = (v: Record<TipoSemina, number>): TipoSemina => TIPI_SEMINA.reduce((a, b) => (v[b] > v[a] ? b : a));
