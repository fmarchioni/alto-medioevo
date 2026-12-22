/**
 * Le vie dei mercanti: le rotte dei trattati (2026-12-22, docs/espansione-citta.md, sezione 4.7).
 *
 * La fiera arriva già fatta, con le sue richieste; le rotte invece si costruiscono con la diplomazia. Un trattato di pace
 * (o un'alleanza) fra due signori apre una rotta fra i loro feudi, finché dura:
 * - ciascuno può comprare dai mercanti della rotta i due beni del feudo dell'altro, fino a ROTTE.quota unità l'anno per
 *   bene, al prezzo dei mercanti di passaggio più ROTTE.ricarico (meno di quanto vendono i mercanti di passaggio, e in
 *   quantità maggiore);
 * - l'altro signore incassa ROTTE.pedaggio scudi per ogni unità che passa: la rotta rende a tutti e due, così anche il
 *   computer ha un motivo per volere la pace;
 * - con le vocazioni il guerriero non compra sulle rotte (vietato 'rotte'), ma ne incassa il pedaggio;
 * - la guerra chiude le strade: se un terzo signore è in guerra (assedio o campagna) con uno dei due, e il suo feudo sta
 *   fra i due (le zone del regno), la rotta è chiusa finché dura la guerra.
 *
 * Le rotte esistono dove ci sono insieme i trattati e le merci, cioè nella Dinastia a vocazioni: le calcola lo strato delle
 * vocazioni a ogni inizio di turno (aggiornaRotte), che vede gli stati delle due espansioni; qui stanno lo stato nelle Vie
 * dei mercanti e gli acquisti.
 */
import { pesteCitta } from '../../domain/borghi';
import type { Game } from '../../domain/turn';
import type { ActionResult, Player } from '../../domain/types';
import { vietato } from '../../domain/vocazioni';
import { ZONA_FEUDO, ZONE } from './geografia';
import { beniDi, passingPrices, type Merce, type MerciState } from './merci';

export const ROTTE = {
  /** unità l'anno, per bene, che i mercanti della rotta portano a ciascuno dei due signori */
  quota: 120,
  /** scudi l'unità sopra il prezzo a cui i mercanti di passaggio comprano */
  ricarico: 1,
  /** scudi l'unità all'altro signore della rotta */
  pedaggio: 1,
};

/** Una rotta fra i signori `a` e `b`, aperta finché dura il loro trattato (`fino`, compreso). */
export interface Rotta {
  a: number;
  b: number;
  fino: number;
  alleanza?: boolean;
  /** chiusa quest'anno dalla guerra del signore `da` */
  chiusa?: { da: number };
}

export interface RotteState extends MerciState {
  rotte?: Rotta[];
  /** merce comprata sulle rotte quest'anno, per signore: chiave `${altro}:${merce}` */
  comprati?: ({ q: number; merci: Record<string, number> } | null)[];
}

const coppia = (r: Rotta, i: number, j: number) => (r.a === i && r.b === j) || (r.a === j && r.b === i);
export const altroDi = (r: Rotta, i: number) => (r.a === i ? r.b : r.a);
export const rotteDi = (st: RotteState, i: number) => (st.rotte ?? []).filter(r => r.a === i || r.b === i);
export const rottaFra = (st: RotteState, i: number, j: number) => (st.rotte ?? []).find(r => coppia(r, i, j));
/** I beni che la rotta porta al signore i: quelli del feudo dell'altro. */
export const beniRotta = (players: Player[], r: Rotta, i: number): Merce[] => {
  const b = beniDi(players[altroDi(r, i)].feudo);
  return [b.campo, b.officina];
};
export const prezzoRotta = (q: number, m: Merce) => passingPrices(q)[m] + ROTTE.ricarico;

/** Quanta merce `m` i mercanti della rotta con `j` portano ancora quest'anno al signore `i`. */
export function restaRotta(st: RotteState, i: number, j: number, m: Merce, q: number): number {
  const x = st.comprati?.[i];
  return Math.max(0, ROTTE.quota - (x?.q === q ? x.merci[`${j}:${m}`] ?? 0 : 0));
}

/** Perché il signore di turno non compra sulla rotta con `j` (null: può). */
export function rottaBloccata(g: Game, st: RotteState, j: number): string | null {
  const me = g.state.current, r = rottaFra(st, me, j), p = g.player;
  if (!r) return 'non c\'è una rotta con quel signore: la apre un trattato di pace';
  const no = vietato(p, 'rotte');
  if (no) return no;
  if (r.chiusa) return `la rotta è chiusa: ${g.state.players[r.chiusa.da]?.name ?? 'un signore'} è in guerra e le strade non sono sicure`;
  if (pesteCitta(p, g.state.q) || pesteCitta(g.state.players[j], g.state.q)) return 'c\'è la peste, e i mercanti della rotta non passano';
  const k = g.state.phase.kind;
  if (k !== 'signori' && k !== 'investimenti') return 'si compra fra signori o nei dispendimenti';
  return null;
}

/** Compra dai mercanti della rotta con `j`: si paga e si riceve subito; `j` incassa il pedaggio. */
export function compraDaRotta(g: Game, st: RotteState, j: number, m: Merce, qty: number): ActionResult & { cost?: number; pedaggio?: number } {
  const no = rottaBloccata(g, st, j);
  if (no) return { ok: false, reason: no };
  const me = g.state.current, p = g.player, q = g.state.q, r = rottaFra(st, me, j)!;
  if (!beniRotta(g.state.players, r, me).includes(m)) return { ok: false, reason: 'su questa rotta quel bene non passa' };
  if (!Number.isInteger(qty) || qty <= 0) return { ok: false, reason: 'quantità non valida' };
  const resta = restaRotta(st, me, j, m, q);
  if (qty > resta) return { ok: false, reason: resta ? `quest'anno ne portano ancora ${resta}` : "quest'anno non ne portano più" };
  const cost = qty * prezzoRotta(q, m);
  if (p.scudi - cost < -p.credito) return { ok: false, reason: 'spesa oltre il credito concesso' };
  p.scudi -= cost;
  st.cantine[me][m] += qty;
  const pedaggio = qty * ROTTE.pedaggio;
  g.state.players[j].scudi += pedaggio;
  const c = (st.comprati ??= []);
  while (c.length <= me) c.push(null);
  if (c[me]?.q !== q) c[me] = { q, merci: {} };
  const k = `${j}:${m}`;
  c[me]!.merci[k] = (c[me]!.merci[k] ?? 0) + qty;
  return { ok: true, cost, pedaggio };
}

/** Il feudo `k` sta fra i feudi `a` e `b` (zone del regno, estremi compresi): le sue guerre tagliano la strada. */
const fra = (fa: number, fb: number, fk: number) => {
  const za = ZONE.indexOf(ZONA_FEUDO[fa]), zb = ZONE.indexOf(ZONA_FEUDO[fb]), zk = ZONE.indexOf(ZONA_FEUDO[fk]);
  return zk >= Math.min(za, zb) && zk <= Math.max(za, zb);
};

/**
 * Le rotte dell'anno `q`, dai trattati di pace e dalle alleanze (le coppie `patti`, con l'ultimo anno), e le guerre in
 * corso (`guerre`, coppie di nemici). Ritorna le rotte appena aperte (per la cronaca).
 */
export function aggiornaRotte(st: RotteState, players: Player[], q: number, patti: { a: number; b: number; fino: number; alleanza?: boolean }[], guerre: [number, number][]): Rotta[] {
  const vive = (i: number) => players[i] && players[i].caduto === undefined;
  const prima = st.rotte ?? [];
  const nuove: Rotta[] = [];
  for (const t of patti) {
    if (t.fino < q || !vive(t.a) || !vive(t.b) || nuove.some(r => coppia(r, t.a, t.b))) continue;
    const r: Rotta = { a: t.a, b: t.b, fino: t.fino, ...(t.alleanza ? { alleanza: true } : {}) };
    const g = guerre.find(([x, y]) => {
      const k = x === t.a || x === t.b ? y : y === t.a || y === t.b ? x : -1;
      return k >= 0 && k !== t.a && k !== t.b && vive(k) && fra(players[t.a].feudo, players[t.b].feudo, players[k].feudo);
    });
    if (g) r.chiusa = { da: g[0] === t.a || g[0] === t.b ? g[1] : g[0] };
    nuove.push(r);
  }
  st.rotte = nuove;
  return nuove.filter(r => !prima.some(x => coppia(x, r.a, r.b)));
}

/** Scudi che il signore i incassa di pedaggio, al più, in un anno: per i bot e le stime. */
export const pedaggioMassimo = (st: RotteState, i: number) => rotteDi(st, i).filter(r => !r.chiusa).length * 2 * ROTTE.quota * ROTTE.pedaggio;

