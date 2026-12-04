/**
 * Spade e Castelli, Dinastia a vocazioni: la protezione. Il mercante non stringe alleanze (vocazioni.ts): al loro posto
 * chiede a un guerriero di proteggerlo, pagando una quota l'anno.
 *
 * - La proposta: il mercante sceglie il guerriero, quanti soldati gli promette (almeno PROTEZIONE_MIN), la durata
 *   (5 o 10 anni) e la quota annua; quella suggerita è PROTEZIONE_SCUDI scudi per soldato promesso.
 * - La risposta, nel turno del guerriero: accetta (la protezione comincia l'anno dopo), respinge, o rilancia con una
 *   quota più alta. Il rilancio è una carta "protezione" in mano al mercante: la può giocare entro CARTA_PROTEZIONE_ANNI
 *   anni, e il guerriero è vincolato alla sua offerta; poi la carta scade e il guerriero non è più tenuto a nulla.
 * - Il patto: il protettore non può muovere guerra al protetto (gli eserciti in marcia fra i due tornano indietro).
 *   Il mercante paga la quota alla fine di ogni anno di protezione; se non può pagarla, il patto decade.
 * - La difesa: quando un esercito marcia contro il protetto, i soldati promessi partono da soli dal fortino del
 *   protettore. Da un feudo vicino arrivano in tempo e combattono con la guarnigione; da lontano possono arrivare tardi:
 *   allora, se il protetto è assediato, assaltano il campo dell'assedio per toglierlo, altrimenti tornano a casa.
 *   Il mercante saggio sceglie un protettore vicino.
 * - Chi non mantiene la parola: il protettore che al momento del bisogno non ha nel fortino i soldati promessi, o che
 *   disdice il patto, risarcisce il mercante (RISARCIMENTO_ANNI anni di quota, in proporzione ai soldati mancati) e la
 *   sua casata perde prestigio (ONORE_MANCATO). Non c'è colpa se il protettore è a sua volta assediato.
 * - La ritorsione: il protetto assalito negli ultimi RITORSIONE_FINESTRA anni può pagare al protettore un altro anno di
 *   quota perché marci contro l'assalitore, per le risorse, con i soldati promessi. Il bottino è del protettore.
 *
 * Solo stato e regole; la vista è in view.ts, i bot in rules.ts.
 */
import type { Game } from '../../domain/turn';
import type { ActionResult } from '../../domain/types';
import { LEGIT_VOCI, seRe } from '../../domain/legittimita';
import { pesteCitta } from '../../domain/borghi';
import { INT } from '../../domain/economy';
import { RISCHIO_BATTAGLIA } from '../../domain/dinastia';
import type { Campaign, SpadeState } from './rules';

/** Durate possibili del patto, in anni. */
export const PROTEZIONE_ANNI = [5, 10] as const;
/** Quota suggerita: scudi l'anno per ogni soldato promesso. */
export const PROTEZIONE_SCUDI = 2;
/** Soldati promessi: almeno tanti, e quanti se ne propongono all'inizio. */
export const PROTEZIONE_MIN = 50;
export const PROTEZIONE_SOLDATI = 200;
/** Anni, dopo quello del rilancio, in cui il mercante può giocare la carta protezione. */
export const CARTA_PROTEZIONE_ANNI = 3;
/** I rilanci del guerriero: la quota proposta per tanto. */
export const RILANCI = [1.25, 1.5] as const;
/** Il protettore che manca alla parola: anni di quota di risarcimento e prestigio perduto (per una mancanza intera). */
export const RISARCIMENTO_ANNI = 2;
export const ONORE_MANCATO = 30;
/** La ritorsione costa tanti anni di quota, e vendica un assalto di al più tanti anni prima. */
export const RITORSIONE_ANNI = 1;
export const RITORSIONE_FINESTRA = 2;

/** Il patto fra il mercante `m` e il protettore `p`: `n` soldati promessi, `quota` scudi l'anno, dall'anno `dal` al `fino`. */
export interface Protezione {
  m: number;
  p: number;
  n: number;
  quota: number;
  /** anno (q) della firma */
  firma: number;
  dal: number;
  fino: number;
  /** anno (q) dell'ultima ritorsione pagata */
  ritorsione?: number;
}
export interface PropostaProtezione { from: number; to: number; n: number; quota: number; anni: number; q: number }
/** Il rilancio del guerriero `p`, in mano al mercante `m`: giocabile fino all'anno `dal` + CARTA_PROTEZIONE_ANNI. */
export interface CartaProtezione { m: number; p: number; n: number; quota: number; anni: number; dal: number }

export interface ProtezioneState {
  protezioni?: Protezione[];
  proposteProtezione?: PropostaProtezione[];
  cartaProtezione?: CartaProtezione[];
}

export type FineProtezione = 'scaduta' | 'insolvente' | 'disdetta' | 'vocazione' | 'caduto';

/** Notizie della protezione, lette all'inizio del turno. */
export type ProtezioneDispatch =
  /** al mercante: il guerriero ha accettato (dal), respinto, rilanciato (quota della carta), o non ha risposto */
  | { k: 'protRisposta'; by: number; esito: 'si' | 'no' | 'rilancio' | 'scaduta'; n: number; quota: number; anni: number; dal?: number }
  /** al guerriero: il mercante ha giocato la carta del suo rilancio */
  | { k: 'protCarta'; by: number; n: number; quota: number; anni: number; dal: number }
  /** al protettore: i soldati partono in difesa del protetto `to`, contro `contro` */
  | { k: 'protParte'; to: number; contro: number; n: number; arrive: number; battaglia: number; manca: number; risarcimento: number; assediato?: boolean }
  /** al protetto: arriva il soccorso del protettore `by` contro `contro` */
  | { k: 'protArriva'; by: number; contro: number; n: number; arrive: number; battaglia: number; manca: number; risarcimento: number }
  /** a tutti e tre: il soccorso ha assaltato il campo dell'assedio di `assediante` sotto le mura di `m` */
  | { k: 'protAssedio'; p: number; m: number; assediante: number; win: boolean; n: number; lost: number; nemici: number; caduti: number }
  /** il patto è finito: perché, e chi l'ha disdetto (risarcimento: pagato dal protettore al mercante) */
  | { k: 'protFine'; with: number; motivo: FineProtezione; by?: number; risarcimento?: number }
  /** al protettore: il protetto paga la ritorsione contro `target` */
  | { k: 'protRitorsione'; per: number; target: number; n: number; arrive: number; scudi: number }
  /** al protetto: com'è andata la ritorsione contro `target` */
  | { k: 'protVendetta'; by: number; target: number; win: boolean; scudi: number };

/** Ciò che la protezione chiede alle regole: notizie, cronaca, viaggi e chi non si può colpire. */
export interface ProtezioneCtx {
  g: Game;
  st: SpadeState;
  rnd: () => number;
  note(i: number, kind: string, data: Record<string, number>): void;
  tell(i: number, d: ProtezioneDispatch): void;
  travelYears(from: number, to: number): number;
  goHome(owner: number, n: number, cat: number, from: number): void;
  alive(i: number): boolean;
  /** perché `da` non può muovere guerra ad `a` (trattato, alleanza, parentela); null: può */
  intoccabile(da: number, a: number): string | null;
}

const isPair = (a: number, b: number, i: number, j: number) => (a === i && b === j) || (a === j && b === i);

/** Chi chiede protezione: il mercante. Chi la dà: il guerriero (la milizia del mercante non lascia il feudo). */
export const chiedeProtezione = (p: { vocazione?: string } | undefined) => p?.vocazione === 'mercante';
export const daProtezione = (p: { vocazione?: string } | undefined) => p?.vocazione === 'guerriero';

/** Quota suggerita per `n` soldati promessi. */
export const quotaSuggerita = (n: number) => Math.max(1, Math.round(n)) * PROTEZIONE_SCUDI;
/** La quota del rilancio `k` (0: il primo). */
export const quotaRilancio = (quota: number, k: number) => Math.ceil(quota * RILANCI[k]);

/** Il patto del mercante `m` (firmato, anche se non ancora cominciato). */
export const protezioneDi = (st: ProtezioneState, m: number) => (st.protezioni ?? []).find(c => c.m === m);
/** I patti in cui `p` protegge qualcuno. */
export const protettiDa = (st: ProtezioneState, p: number) => (st.protezioni ?? []).filter(c => c.p === p);
/** Il patto è in vigore nell'anno `q`. */
export const attiva = (c: Protezione, q: number) => c.dal <= q && q <= c.fino;
/** Fra `i` e `j` c'è un patto di protezione (firmato). */
export const patto = (st: ProtezioneState, i: number, j: number) => (st.protezioni ?? []).find(c => isPair(c.m, c.p, i, j));
export const propostaDi = (st: ProtezioneState, m: number) => (st.proposteProtezione ?? []).find(x => x.from === m);
export const proposteA = (st: ProtezioneState, p: number) => (st.proposteProtezione ?? []).filter(x => x.to === p);
/** Ultimo anno (q) in cui si gioca la carta. */
export const scadenzaCartaProtezione = (c: CartaProtezione) => c.dal + CARTA_PROTEZIONE_ANNI;
/** Le carte protezione ancora buone in mano al mercante `m`. */
export const cartePro = (st: ProtezioneState, m: number, q: number) => (st.cartaProtezione ?? []).filter(c => c.m === m && q <= scadenzaCartaProtezione(c));

/** Soldati del protettore `p` già in viaggio o sul posto per il protetto `m`. */
const impegnati = (st: SpadeState, p: number, m: number) => (st.aiuti ?? []).filter(a => a.tutela && a.owner === p && a.to === m).reduce((k, a) => k + a.n, 0);

const fase = (g: Game): ActionResult | null => {
  const k = g.state.phase.kind;
  return k === 'commercio' || k === 'investimenti' ? null : { ok: false, reason: 'si tratta nella Delibera o nei dispendimenti' };
};

/** Perché il mercante `me` non può chiedere protezione a `target` (null: può). */
export function chiediBlock(x: ProtezioneCtx, target: number, me = x.g.state.current): string | null {
  const { g, st } = x, ps = g.state.players;
  if (!chiedeProtezione(ps[me])) return 'la protezione la chiede un signore mercante';
  if (target === me || !ps[target] || !x.alive(target)) return 'scegliete il feudo di un altro signore';
  if (!daProtezione(ps[target])) return `${ps[target].name} è un mercante: la sua milizia non lascia il feudo, e non può proteggervi`;
  const c = protezioneDi(st, me);
  if (c) return `vi protegge già ${ps[c.p].name}, fino al ${900 + c.fino}: per cambiare protettore disdite prima il patto`;
  const y = propostaDi(st, me);
  if (y) return `avete già chiesto protezione a ${ps[y.to].name}: attendete la sua risposta`;
  if ((st.assedi ?? []).some(s => isPair(s.owner, s.target, me, target)) || (st.campagne ?? []).some(k => isPair(k.owner, k.target, me, target))) return `${ps[target].name} vi muove guerra: chiedete protezione a un altro`;
  return null;
}

/** Il mercante di turno chiede protezione a `target`: `n` soldati per `anni` anni, a `quota` scudi l'anno. */
export function chiediProtezione(x: ProtezioneCtx, target: number, n: number, anni: number, quota: number): ActionResult {
  const no = fase(x.g);
  if (no) return no;
  const block = chiediBlock(x, target);
  if (block) return { ok: false, reason: block };
  if (!Number.isInteger(n) || n < PROTEZIONE_MIN) return { ok: false, reason: `chiedete almeno ${PROTEZIONE_MIN} soldati` };
  if (!(PROTEZIONE_ANNI as readonly number[]).includes(anni)) return { ok: false, reason: `il patto dura ${PROTEZIONE_ANNI.join(' o ')} anni` };
  if (!Number.isInteger(quota) || quota < 1) return { ok: false, reason: 'offrite una quota in scudi' };
  const me = x.g.state.current;
  (x.st.proposteProtezione ??= []).push({ from: me, to: target, n, quota, anni, q: x.g.state.q });
  x.note(me, 'protChiesta', { other: target, n, quota, anni });
  return { ok: true };
}

/** Firma il patto: comincia l'anno dopo. Gli eserciti in marcia fra i due tornano indietro. */
function firma(x: ProtezioneCtx, m: number, p: number, n: number, quota: number, anni: number): Protezione {
  const { g, st } = x, q = g.state.q;
  const c: Protezione = { m, p, n, quota, firma: q, dal: q + 1, fino: q + anni };
  (st.protezioni ??= []).push(c);
  st.proposteProtezione = (st.proposteProtezione ?? []).filter(y => y.from !== m);
  st.cartaProtezione = (st.cartaProtezione ?? []).filter(k => k.m !== m);
  for (const k of (st.campagne ?? []).filter(k => isPair(k.owner, k.target, m, p))) {
    (st.marcia ??= []).push({ owner: k.owner, n: k.n, cat: k.cat, back: q + 1 + Math.max(0, q - k.q), anni: Math.max(1, q - k.q), from: k.target });
    if (k.owner !== g.state.current) st.mail.push({ to: k.owner, d: { k: 'treatyRecall', target: k.target, n: k.n } });
  }
  st.campagne = (st.campagne ?? []).filter(k => !isPair(k.owner, k.target, m, p));
  x.note(m, 'protFirmata', { other: p, n, quota, dal: 900 + c.dal, fino: 900 + c.fino, protettore: 0 });
  x.note(p, 'protFirmata', { other: m, n, quota, dal: 900 + c.dal, fino: 900 + c.fino, protettore: 1 });
  return c;
}

/**
 * Il guerriero di turno risponde alla richiesta del mercante `from`: accetta, respinge, o rilancia (`rilancio`: 0 o 1,
 * l'indice di RILANCI). Ritorna il patto firmato o la carta data al mercante.
 */
export function rispondiProtezione(x: ProtezioneCtx, from: number, esito: 'si' | 'no' | 'rilancio', rilancio = 0): ActionResult & { patto?: Protezione; carta?: CartaProtezione } {
  const { g, st } = x, me = g.state.current, q = g.state.q;
  const y = (st.proposteProtezione ?? []).find(z => z.from === from && z.to === me);
  if (!y) return { ok: false, reason: 'nessuna richiesta di protezione da quel signore' };
  st.proposteProtezione = (st.proposteProtezione ?? []).filter(z => z !== y);
  const ok = x.alive(from) && chiedeProtezione(g.state.players[from]) && daProtezione(g.state.players[me]) && !protezioneDi(st, from);
  if (esito === 'si' && ok) {
    const c = firma(x, from, me, y.n, y.quota, y.anni);
    x.tell(from, { k: 'protRisposta', by: me, esito: 'si', n: y.n, quota: y.quota, anni: y.anni, dal: c.dal });
    return { ok: true, patto: c };
  }
  if (esito === 'rilancio' && ok) {
    const k = Math.max(0, Math.min(RILANCI.length - 1, Math.floor(rilancio)));
    const carta: CartaProtezione = { m: from, p: me, n: y.n, quota: quotaRilancio(y.quota, k), anni: y.anni, dal: q };
    st.cartaProtezione = [...(st.cartaProtezione ?? []).filter(c => !(c.m === from && c.p === me)), carta];
    x.tell(from, { k: 'protRisposta', by: me, esito: 'rilancio', n: y.n, quota: carta.quota, anni: y.anni });
    x.note(me, 'protRilancio', { other: from, quota: carta.quota });
    return { ok: true, carta };
  }
  x.tell(from, { k: 'protRisposta', by: me, esito: 'no', n: y.n, quota: y.quota, anni: y.anni });
  x.note(from, 'protRespinta', { other: me });
  return { ok: true };
}

/** Perché il mercante di turno non può giocare la carta del guerriero `p` (null: può). */
export function cartaBlock(x: ProtezioneCtx, p: number): string | null {
  const { g, st } = x, me = g.state.current, ps = g.state.players;
  const c = cartePro(st, me, g.state.q).find(k => k.p === p);
  if (!c) return 'non avete un rilancio di quel signore';
  const pr = protezioneDi(st, me);
  if (pr) return `vi protegge già ${ps[pr.p].name}: la carta si gioca senza un altro patto`;
  if (!x.alive(p) || !daProtezione(ps[p])) return `${ps[p].name} non può più proteggervi`;
  return null;
}

/** Il mercante di turno gioca la carta: accetta il rilancio del guerriero `p`, che è vincolato alla sua offerta. */
export function giocaCartaProtezione(x: ProtezioneCtx, p: number): ActionResult & { patto?: Protezione } {
  const no = fase(x.g) ?? (cartaBlock(x, p) ? { ok: false as const, reason: cartaBlock(x, p)! } : null);
  if (no) return no;
  const { st, g } = x, me = g.state.current;
  const c = cartePro(st, me, g.state.q).find(k => k.p === p)!;
  const pr = firma(x, me, p, c.n, c.quota, c.anni);
  x.tell(p, { k: 'protCarta', by: me, n: c.n, quota: c.quota, anni: c.anni, dal: pr.dal });
  return { ok: true, patto: pr };
}

/** I soldati di un patto finito tornano a casa. */
function richiama(x: ProtezioneCtx, c: Protezione): void {
  const { st } = x;
  for (const a of (st.aiuti ?? []).filter(a => a.tutela && a.owner === c.p && a.to === c.m)) if (x.alive(a.owner)) x.goHome(a.owner, a.n, 0, a.to);
  st.aiuti = (st.aiuti ?? []).filter(a => !(a.tutela && a.owner === c.p && a.to === c.m));
}

/** Chiude il patto (senza colpe) e avvisa i due; `subito`: il signore di turno lo sa già. */
function chiudi(x: ProtezioneCtx, c: Protezione, motivo: FineProtezione, by?: number, risarcimento?: number): void {
  x.st.protezioni = (x.st.protezioni ?? []).filter(k => k !== c);
  richiama(x, c);
  const extra = { ...(by !== undefined ? { by } : {}), ...(risarcimento ? { risarcimento } : {}) };
  for (const [i, other] of [[c.m, c.p], [c.p, c.m]] as const) {
    if (i === by || !x.alive(i)) continue;
    x.tell(i, { k: 'protFine', with: other, motivo, ...extra });
  }
  x.note(c.m, 'protFine', { other: c.p, motivo: MOTIVI.indexOf(motivo), protettore: 0, ...(risarcimento ? { risarcimento } : {}) });
  x.note(c.p, 'protFine', { other: c.m, motivo: MOTIVI.indexOf(motivo), protettore: 1, ...(risarcimento ? { risarcimento } : {}) });
}
export const MOTIVI: FineProtezione[] = ['scaduta', 'insolvente', 'disdetta', 'vocazione', 'caduto'];

/**
 * Il protettore manca alla parola per la quota `frazione` (0..1) dei soldati promessi: risarcisce il mercante e la sua
 * casata perde prestigio. Ritorna il risarcimento.
 */
function mancanza(x: ProtezioneCtx, c: Protezione, frazione: number): number {
  const ps = x.g.state.players, f = Math.max(0, Math.min(1, frazione));
  if (f <= 0) return 0;
  const risarcimento = Math.round(RISARCIMENTO_ANNI * c.quota * f);
  ps[c.p].scudi -= risarcimento;
  ps[c.m].scudi += risarcimento;
  const casa = x.g.state.dinastia?.casate[c.p];
  const onore = Math.round(ONORE_MANCATO * f);
  if (casa) casa.onore = (casa.onore ?? 0) - onore;
  x.note(c.p, 'protMancata', { other: c.m, risarcimento, onore });
  return risarcimento;
}

/** Il risarcimento che costerebbe al protettore disdire il patto `c`. */
export const risarcimentoDisdetta = (c: Protezione) => RISARCIMENTO_ANNI * c.quota;

/**
 * Disdire il patto. Il mercante di turno lo disdice senza colpa (la quota pagata resta al protettore); il protettore di
 * turno disdice quello con il mercante `m` e manca alla parola: risarcisce e perde prestigio.
 */
export function disdiciProtezione(x: ProtezioneCtx, m?: number): ActionResult & { risarcimento?: number } {
  const no = fase(x.g);
  if (no) return no;
  const { st, g } = x, me = g.state.current;
  const mio = protezioneDi(st, me);
  if (m === undefined || m === me) {
    if (!mio) return { ok: false, reason: 'nessuno vi protegge' };
    chiudi(x, mio, 'disdetta', me);
    return { ok: true };
  }
  const c = protettiDa(st, me).find(k => k.m === m);
  if (!c) return { ok: false, reason: 'non proteggete quel signore' };
  const risarcimento = mancanza(x, c, 1);
  chiudi(x, c, 'disdetta', me, risarcimento);
  return { ok: true, risarcimento };
}

/**
 * Gli eserciti in marcia contro un protetto: i soldati promessi partono dal fortino del protettore (una volta per
 * esercito). Arrivano in tempo da un feudo vicino; tardi, da lontano, servono solo a togliere l'assedio.
 */
export function soccorri(x: ProtezioneCtx): void {
  const { g, st } = x, q = g.state.q;
  for (const c of [...(st.protezioni ?? [])]) {
    if (!attiva(c, q) || !x.alive(c.p) || !x.alive(c.m)) continue;
    for (const k of (st.campagne ?? []).filter(k => k.target === c.m && k.owner !== c.p && !k.scortata)) {
      k.scortata = true;
      // chi è già in viaggio o sul posto resta per questa battaglia
      for (const a of (st.aiuti ?? []).filter(a => a.tutela && a.owner === c.p && a.to === c.m)) a.fino = Math.max(a.fino ?? a.arrive, k.arrive);
      const need = Math.max(0, c.n - impegnati(st, c.p, c.m));
      // con la peste in città i soldati non escono dal fortino: la parola è mancata, ma senza colpa
      const peste = pesteCitta(g.state.players[c.p], q);
      const sent = peste ? 0 : Math.min(need, Math.max(0, st.soldati[c.p]));
      const arrive = q + x.travelYears(c.p, c.m);
      if (sent > 0) {
        st.soldati[c.p] -= sent;
        (st.aiuti ??= []).push({ owner: c.p, to: c.m, n: sent, arrive, fino: Math.max(arrive, k.arrive), tutela: true });
      }
      // la parola mancata: non c'è colpa per chi è a sua volta assediato
      const assediato = (st.assedi ?? []).some(s => s.target === c.p);
      const manca = need - sent, risarcimento = manca > 0 && !assediato && !peste ? mancanza(x, c, manca / c.n) : 0;
      const tot = impegnati(st, c.p, c.m);
      x.tell(c.p, { k: 'protParte', to: c.m, contro: k.owner, n: sent, arrive, battaglia: k.arrive, manca, risarcimento, ...(assediato ? { assediato: true } : {}) });
      x.tell(c.m, { k: 'protArriva', by: c.p, contro: k.owner, n: tot, arrive, battaglia: k.arrive, manca, risarcimento });
      x.note(c.p, 'protParte', { other: c.m, contro: k.owner, n: sent, tardi: arrive > k.arrive ? 1 : 0 });
    }
  }
}

/**
 * Chiusura dell'anno, prima degli assalti: il soccorso arrivato sotto le mura di un protetto assediato assalta il campo
 * dell'assedio. Se vince, l'assedio è tolto e l'assediante torna a casa con chi resta.
 */
export function rompiAssedi(x: ProtezioneCtx): void {
  const { g, st } = x, q = g.state.q;
  const presenti = (st.aiuti ?? []).filter(a => a.tutela && a.arrive <= q && a.n > 0 && x.alive(a.owner));
  const coppie = [...new Set(presenti.map(a => `${a.owner}:${a.to}`))].map(s => s.split(':').map(Number) as [number, number]);
  for (const [p, m] of coppie) {
    for (const s of (st.assedi ?? []).filter(s => s.target === m && s.owner !== p && s.last < q)) {
      const mine = (st.aiuti ?? []).filter(a => a.tutela && a.owner === p && a.to === m && a.arrive <= q);
      const n = mine.reduce((k, a) => k + a.n, 0);
      if (n <= 0) break;
      const nemici = s.n + (s.merc ?? 0);
      const win = n * (0.7 + 0.6 * x.rnd()) > nemici * (0.7 + 0.6 * x.rnd());
      const fracP = win ? 0.05 + 0.15 * x.rnd() : 0.3 + 0.3 * x.rnd();
      const fracS = win ? 0.3 + 0.3 * x.rnd() : 0.05 + 0.15 * x.rnd();
      let lost = 0;
      for (const a of mine) {
        const k = INT(a.n * fracP);
        a.n -= k;
        lost += k;
      }
      const caduti = INT(s.n * fracS);
      s.n -= caduti;
      g.pericolo(p, 'battaglia', win ? RISCHIO_BATTAGLIA.vinta : RISCHIO_BATTAGLIA.persa);
      g.pericolo(s.owner, 'battaglia', win ? RISCHIO_BATTAGLIA.persa : RISCHIO_BATTAGLIA.vinta);
      if (win) {
        st.assedi = (st.assedi ?? []).filter(y => y !== s);
        s.merc = undefined;
        x.goHome(s.owner, s.n, s.cat, m);
      }
      const d: ProtezioneDispatch = { k: 'protAssedio', p, m, assediante: s.owner, win, n, lost, nemici, caduti };
      for (const i of [p, m, s.owner]) x.tell(i, d);
      x.note(p, 'protAssedio', { other: m, contro: s.owner, win: win ? 1 : 0, n, lost });
      x.note(m, 'protAssedioTolto', { other: p, contro: s.owner, win: win ? 1 : 0 });
    }
  }
}

/** Chi il protetto `m` può far vendicare: chi l'ha assalito negli ultimi RITORSIONE_FINESTRA anni. */
export function vendicabili(x: ProtezioneCtx, m = x.g.state.current): number[] {
  const { g, st } = x, q = g.state.q;
  const da = st.wars.filter(w => w.defender === m && w.q >= q - RITORSIONE_FINESTRA).map(w => w.attacker);
  const assedianti = (st.assedi ?? []).filter(s => s.target === m).map(s => s.owner);
  return [...new Set([...da, ...assedianti])].filter(i => i !== m && x.alive(i));
}

/** Perché il protetto di turno non può pagare la ritorsione contro `target` (null: può). */
export function ritorsioneBlock(x: ProtezioneCtx, target: number): string | null {
  const { g, st } = x, me = g.state.current, q = g.state.q, ps = g.state.players;
  const c = protezioneDi(st, me);
  if (!c || !attiva(c, q)) return 'serve un protettore, con il patto in vigore';
  if (!vendicabili(x).includes(target)) return `${ps[target]?.name ?? 'quel signore'} non vi ha assalito negli ultimi ${RITORSIONE_FINESTRA} anni`;
  if (target === c.p) return 'il vostro protettore non marcia contro sé stesso';
  if (c.ritorsione === q) return "quest'anno avete già pagato una ritorsione";
  const no = x.intoccabile(c.p, target);
  if (no) return `${ps[c.p].name} non può: ${no}`;
  if (pesteCitta(ps[c.p], q)) return `${ps[c.p].name} ha la peste in città, e i suoi soldati non escono dal fortino`;
  if (st.soldati[c.p] < PROTEZIONE_MIN) return `${ps[c.p].name} non ha soldati nel fortino da mandare`;
  if (ps[me].scudi < c.quota * RITORSIONE_ANNI) return `la ritorsione costa ${c.quota * RITORSIONE_ANNI} scudi, e non li avete`;
  return null;
}

/** Il protetto di turno paga la ritorsione: il protettore marcia contro `target`, per le risorse, con i soldati promessi. */
export function ritorsione(x: ProtezioneCtx, target: number): ActionResult & { campagna?: Campaign; scudi?: number } {
  const no = fase(x.g);
  if (no) return no;
  const block = ritorsioneBlock(x, target);
  if (block) return { ok: false, reason: block };
  const { g, st } = x, me = g.state.current, q = g.state.q, ps = g.state.players;
  const c = protezioneDi(st, me)!;
  const scudi = c.quota * RITORSIONE_ANNI;
  ps[me].scudi -= scudi;
  ps[c.p].scudi += scudi;
  c.ritorsione = q;
  const n = Math.min(c.n, st.soldati[c.p]);
  st.soldati[c.p] -= n;
  const arrive = q + x.travelYears(c.p, target);
  const k: Campaign = { owner: c.p, target, n, cat: 0, goal: 'bottino', q, arrive, per: me };
  (st.campagne ??= []).push(k);
  seRe(g.state, c.p, LEGIT_VOCI.guerra, 'muove guerra a un grande del regno');
  x.tell(c.p, { k: 'protRitorsione', per: me, target, n, arrive, scudi });
  x.note(me, 'protVendetta', { other: c.p, target, scudi });
  x.note(c.p, 'march', { target, n, cat: 0, goal: 0, arrive: 900 + arrive, merc: 0, per: me });
  return { ok: true, campagna: k, scudi };
}

/**
 * Inizio del turno del signore `me`: le sue richieste senza risposta decadono, le sue carte scadute si perdono, i patti
 * finiti si chiudono (anche quelli che la vocazione cambiata o il feudo caduto hanno reso impossibili), e chi marcia
 * contro un protetto trova il soccorso in strada.
 */
export function inizioTurnoProtezione(x: ProtezioneCtx): void {
  const { g, st } = x, me = g.state.current, q = g.state.q, ps = g.state.players;
  for (const y of (st.proposteProtezione ?? []).filter(y => y.from === me && y.q < q)) x.tell(me, { k: 'protRisposta', by: y.to, esito: 'scaduta', n: y.n, quota: y.quota, anni: y.anni });
  st.proposteProtezione = (st.proposteProtezione ?? []).filter(y => !(y.from === me && y.q < q) && x.alive(y.to) && x.alive(y.from));
  for (const c of (st.cartaProtezione ?? []).filter(c => c.m === me && q > scadenzaCartaProtezione(c))) x.note(me, 'protCartaPersa', { other: c.p });
  st.cartaProtezione = (st.cartaProtezione ?? []).filter(c => !(c.m === me && q > scadenzaCartaProtezione(c)) && x.alive(c.p));
  for (const c of [...(st.protezioni ?? [])]) {
    if (!x.alive(c.m) || !x.alive(c.p)) chiudi(x, c, 'caduto');
    else if (!chiedeProtezione(ps[c.m]) || !daProtezione(ps[c.p])) chiudi(x, c, 'vocazione');
    else if (q > c.fino) chiudi(x, c, 'scaduta');
  }
  soccorri(x);
}

/** Fine dell'anno del mercante di turno: paga la quota al protettore; se non può, il patto decade. */
export function pagaProtezione(x: ProtezioneCtx): void {
  const { g, st } = x, me = g.state.current, q = g.state.q, ps = g.state.players;
  const c = protezioneDi(st, me);
  if (!c || !attiva(c, q)) return;
  if (ps[me].scudi < c.quota) {
    chiudi(x, c, 'insolvente');
    return;
  }
  ps[me].scudi -= c.quota;
  ps[c.p].scudi += c.quota;
  x.note(me, 'protQuota', { other: c.p, scudi: c.quota, protettore: 0 });
  x.note(c.p, 'protQuota', { other: me, scudi: c.quota, protettore: 1 });
}

/** Il feudo di `i` è caduto: i suoi patti finiscono, i suoi soldati di presidio si sciolgono. */
export function sciogliProtezioni(x: ProtezioneCtx, i: number): void {
  const { st } = x;
  for (const c of (st.protezioni ?? []).filter(c => c.m === i || c.p === i)) chiudi(x, c, 'caduto');
  st.aiuti = (st.aiuti ?? []).filter(a => !(a.tutela && a.owner === i));
  st.proposteProtezione = (st.proposteProtezione ?? []).filter(y => y.from !== i && y.to !== i);
  st.cartaProtezione = (st.cartaProtezione ?? []).filter(c => c.m !== i && c.p !== i);
}
