/**
 * Espansione "Le vie dei mercanti": economia commerciale fra signori. Solo
 * regole, nessuna interfaccia (la vista è in view.ts).
 *
 * - Banco: un signore offre un prestito (somma, interesse, durata). Chi lo
 *   accetta lo restituisce alla scadenza, a fine anno; se non può, il creditore
 *   pignora terre, mercati, opifici e piani di palazzo al loro prezzo. Se
 *   nessun signore lo prende, lo prendono i mercanti di passaggio quando
 *   l'interesse annuo non supera l'usura dell'anno: rendono alla scadenza, a
 *   inizio turno, ma qualcuno fallisce e ne rende solo la metà.
 *
 * - Merci (merci.ts): i sei beni dai campi e dalle officine, mercanti di
 *   passaggio che comprano e vendono al mercato. Il fondaco fra signori è
 *   stato tolto (1.17.0): banchi e carovane dei salvataggi vecchi si chiudono da soli.
 * - Specialità dei feudi e tempi di viaggio (geografia.ts), imprevisti delle
 *   carovane (carovane.ts).
 * - Prestigio mercantile (prestigio.ts): l'affidabilità di chi commercia.
 *
 * - Fiera triennale dei mercanti forestieri (fiera.ts): contratti a gara al
 *   ribasso, consegne con le carovane alle piazze.
 * - Imprese dell'espansione (imprese.ts): vino annacquato, contrabbando,
 *   console comprato, mercante fallito. Le imprese del gioco base non escono.
 * - Consumi di prestigio (consumi.ts): banchetti, feste per i titoli, arredi
 *   del palazzo e richieste speciali dal mazzo degli imprevisti.
 * Il sensale e i pignoramenti degli usurai sono ora nel gioco base.
 */
import { pesteCitta } from '../../domain/borghi';
import { INT } from '../../domain/economy';
import { daCento } from '../../domain/migrazioni';
import { growPerPlayer, type BotCtx, type ExpansionRules } from '../../domain/expansion';
import type { BotLevel } from '../../domain/types';
import { ANNI_LIMITE, type DispaccioCasata } from '../../domain/prestiti';
import { acriPerBotteghe, ACRI_PER_ACQUISTO, canInvest, COSTS, costoDi, MAX_ACRI, MAX_PALAZZO, roomFor } from '../../domain/investments';
import { FORECLOSURE_MIN_ACRI } from '../../domain/pignoramenti';
import { victoryRule, wealthIndex } from '../../domain/rank';
import { Game } from '../../domain/turn';
import type { ActionResult, Player } from '../../domain/types';
import {
  buyFromPassing, passingLeft, PORTE_CHIUSE, emptyCantina, yearlyOutput, PREZZO_PASSAGGIO, MERCI, maxVigneti, plantVineyard, produce, sellToPassing, settleCaravans, guasta, UNITA, VIGNETO_COST,
  sellerShare, sellUnsold, beniDi, campoDi, CLASSE_NOME, liberaDi, merciDi, NOME_MERCE, normalizzaMerci, prelevaClasse, produceIl, unitaDi, type Classe, type Merce,
} from './merci';
import { bonusOf } from './geografia';
import { altroDi, beniRotta, compraDaRotta, prezzoRotta, restaRotta, rottaBloccata, rotteDi, type RotteState } from './rotte';
import { late, type EventoViaggio } from './carovane';
import { addPrestige, marketPrestige, PRESTIGIO } from './prestigio';
import { Mulberry32 } from '../../domain/rng';
import { vietato } from '../../domain/vocazioni';
import {
  arrivals, bidOf, bribeConsole, chiudiImpegni, committed, CONSOLE_COSTO, FASCE, SPECIALE, deadlines, fairNow, fairOpen, isFairYear, joinFair as joinFairOf, makeFair, placeBid, probBeni, promised, promotoriDi, QUOTE, resolveFair, ship,
  impegniOf, visibleTo, type FairCtx, type FieraDispatch, type FieraState,
  answerSplit, divisibili, divisioniA, expireSplits, metaDi, offerSplit, type Divisione, type Impegno,
} from './fiera';
import {
  BANCHETTI, BANCHETTI_ID, banchettoFatto, drawRequest, expireRequests, festaDi, festaOf, FESTA_PRESTIGIO_MERCANTILE, fulfil, holdBanquet, holdFeast, offerFeast,
  palaceNeeds, RICHIESTA_EVENT, RICHIESTA_PESO, RICHIESTE, RICHIESTE_ID, richiestaOfEvent, richiesteOf, type Banchetto, type Bisogno, type ConsumiState, type RichiestaId,
} from './consumi';
import {
  buyBankrupt, cardOf as impresaCard, CONTRABBANDO_MAX, CONTRABBANDO_MIN, drawImpresa, expireImprese, IMPRESA_MERC_EVENT, IMPRESA_PESO, impresaMercOfEvent, impreseOf,
  IMPRESE_MERC, settleImprese, smuggle, waterWine, discard, fondacoQty, type ImpresaDispatch, type ImpreseState,
} from './imprese';

export const ID = 'vie-mercanti';

export const LOAN_MIN = 500;
export const LOAN_MAX_RATE = 60;
export const LOAN_MAX_YEARS = 3;

/** Prestito offerto al banco; q e usura: anno dell'offerta e usura di quell'anno (assenti nei salvataggi vecchi). */
export interface LoanOffer { id: number; lender: number; amount: number; rate: number; years: number; q?: number; usura?: number }
export interface Loan { id: number; lender: number; debtor: number; principal: number; due: number; dueQ: number }
/** Prestito ai mercanti di passaggio: lo rendono all'inizio del turno del prestatore nell'anno dueQ. */
export interface MerchantLoan { id: number; lender: number; principal: number; due: number; dueQ: number; years: number }

/** Probabilità, per ogni anno di prestito, che il mercante di passaggio fallisca; e quanto si recupera allora. */
export const MERCANTI_FALLIMENTO = 0.05;
export const FALLIMENTO_RESO = 0.5;
/** I mercanti di passaggio prendono il prestito se l'interesse annuo non supera l'usura dell'anno in cui è offerto. */
/** L'usura dell'anno per i mercanti di passaggio: non il tasso di favore di chi ha l'usuraio (src/domain/personaggi.ts). */
export const usuraMercanti = (g: Game) => g.state.scalars.usuraPiena ?? g.state.scalars.usura;
export const merchantsTake = (o: { rate: number; years: number; usura?: number }) => o.usura !== undefined && o.rate / o.years <= o.usura;

/** Notizie per un signore, lette all'inizio del suo turno. */
export type Dispatch =
  | { k: 'offerTaken'; debtor: number; amount: number; due: number; dueQ: number }
  /** prestito che nessuno ha preso; usura: quella dell'anno, se i mercanti di passaggio l'hanno trovato troppo caro */
  | { k: 'offerBack'; amount: number; usura?: number; yearly?: number }
  /** prestito preso dai mercanti di passaggio */
  | { k: 'offerMerchants'; amount: number; due: number; dueQ: number }
  /** prestito reso dai mercanti di passaggio (fallito: ne rendono solo una parte) */
  | { k: 'merchantsRepaid'; principal: number; amount: number; fallito: boolean }
  /** merce invenduta del fondaco presa dai mercanti di passaggio */
  | { k: 'lotPassing'; good: Merce; qty: number; gain: number }
  | { k: 'repaid'; debtor: number; amount: number }
  | { k: 'seized'; debtor: number; cash: number; acri: number; mercati: number; opifici: number; palazzo: number; unpaid: number }
  /** al debitore: prestito reso */
  | { k: 'paid'; lender: number; amount: number }
  /** al debitore: beni pignorati dal creditore */
  | { k: 'seizedFrom'; lender: number; cash: number; acri: number; mercati: number; opifici: number; palazzo: number; unpaid: number }
  /** al venditore: merce comprata al fondaco, il denaro arriva con la carovana */
  | { k: 'lotSold'; buyer: number; good: Merce; qty: number; gain: number; arrive: number }
  /** merce invenduta tornata dal fondaco */
  | { k: 'lotBack'; good: Merce; qty: number }
  /** carovane arrivate: merce ricevuta (al compratore) o denaro incassato (al venditore) */
  | { k: 'caravanIn'; from: number; good: Merce; qty: number; perse: number; refund: number; evento?: EventoViaggio }
  | { k: 'caravanPaid'; to: number; good: Merce; qty: number; gain: number; perse: number; evento?: EventoViaggio; prestigio: number }
  /** prestigio mercantile perduto per un pignoramento */
  | { k: 'disonore'; prestigio: number }
  | FieraDispatch
  | ImpresaDispatch
  /** si può celebrare il nuovo titolo */
  | { k: 'festaTitolo'; rango: number }
  /** Dinastia: prestiti di casata (src/domain/prestiti.ts) */
  | { k: 'casata'; d: DispaccioCasata };

export interface MercantiState extends FieraState, ConsumiState, ImpreseState, RotteState {
  /** i sei beni (2026-12-22): assente nei salvataggi di prima, convertiti da `ms` */
  merci6?: boolean;
  /** anno (q) dell'ultimo pignoramento degli usurai già punito nel prestigio */
  disonore?: number[];
  /** stato del generatore dell'espansione (viaggi delle carovane) */
  rng: number[];
  offers: LoanOffer[];
  loans: Loan[];
  /** prestiti ai mercanti di passaggio (assente nei salvataggi vecchi) */
  prestitiMercanti?: MerchantLoan[];
  /** notizie non ancora consegnate */
  mail: { to: number; d: Dispatch }[];
  /** notizie consegnate al signore di turno */
  inbox: Dispatch[];
  nextId: number;
}

/** Lo stato dell'espansione; i salvataggi di prima dei sei beni si convertono alla prima lettura (normalizzaMerci). */
export const ms = (g: Game): MercantiState => {
  const st = g.state.ext as MercantiState;
  if (st?.cantine && !st.merci6) {
    normalizzaMerci(st, g.state.players.map(p => p.feudo));
    const d = g.state.dinastia;
    for (const x of [...(d?.prestiti ?? []), ...(d?.richiesteCasata ?? [])]) if ((x.bene as string) === 'manufatti') x.bene = 'panni';
  }
  return st;
};

const isInt = (n: number) => Number.isInteger(n);
const note = (g: Game, player: number, kind: string, data: Record<string, number>) => g.note(player, { t: 'ext', kind, data });
const send = (st: MercantiState, to: number, d: Dispatch) => st.mail.push({ to, d });

/** Caso dell'espansione: un generatore proprio salvato nello stato (la sequenza RND del gioco non cambia). */
function roll(st: MercantiState): () => number {
  const r = new Mulberry32(st.rng[0]);
  return () => {
    const v = r.next();
    st.rng = r.getState();
    return v;
  };
}

/** Prestigio mercantile del signore `i`. */
export const prestigeOf = (g: Game, i = g.state.current) => ms(g).prestigio[i] ?? 0;
/** Varia il prestigio del signore `i` (con il bonus di Roma sui guadagni); ritorna la variazione effettiva. */
export const changePrestige = (g: Game, i: number, delta: number) => addPrestige(ms(g).prestigio, i, g.state.players[i].feudo, delta);

/** Il banco dei prestiti è aperto fra signori (chiuso il mercato del grano) e nei dispendimenti, quando le rendite sono in cassa. */
function bankGuard(g: Game): ActionResult | null {
  const k = g.state.phase.kind;
  return k === 'signori' || k === 'investimenti' ? null : { ok: false, reason: 'il banco è aperto fra signori e nei dispendimenti' };
}

export const loanDue = (amount: number, rate: number) => amount + INT((amount * rate) / 100);

// ---------------------------------------------------------------- banco

export function postLoan(g: Game, amount: number, rate: number, years: number): ActionResult {
  const no = bankGuard(g);
  if (no) return no;
  const st = ms(g), me = g.state.current, p = g.player;
  if (!isInt(amount) || amount < LOAN_MIN) return { ok: false, reason: `si prestano almeno ${LOAN_MIN} scudi` };
  if (!isInt(rate) || rate < 0 || rate > LOAN_MAX_RATE) return { ok: false, reason: `interesse fra 0 e ${LOAN_MAX_RATE}%` };
  if (!isInt(years) || years < 1 || years > LOAN_MAX_YEARS) return { ok: false, reason: `durata da 1 a ${LOAN_MAX_YEARS} anni` };
  if (p.scudi < amount) return { ok: false, reason: 'si presta solo denaro che si possiede' };
  if (st.offers.some(o => o.lender === me)) return { ok: false, reason: 'avete già un prestito offerto al banco' };
  p.scudi -= amount;
  st.offers.push({ id: st.nextId++, lender: me, amount, rate, years, q: g.state.q, usura: usuraMercanti(g) });
  note(g, me, 'loanOffer', { amount, rate, years });
  return { ok: true };
}

export function withdrawLoan(g: Game): ActionResult {
  const no = bankGuard(g);
  if (no) return no;
  const st = ms(g), me = g.state.current;
  const o = st.offers.find(x => x.lender === me);
  if (!o) return { ok: false, reason: 'non avete prestiti offerti' };
  g.player.scudi += o.amount;
  st.offers = st.offers.filter(x => x !== o);
  return { ok: true };
}

export function takeLoan(g: Game, offerId: number): ActionResult {
  const no = bankGuard(g);
  if (no) return no;
  const st = ms(g), me = g.state.current;
  const o = st.offers.find(x => x.id === offerId);
  if (!o) return { ok: false, reason: 'quel prestito non è più offerto' };
  if (o.lender === me) return { ok: false, reason: 'non si prende in prestito il proprio denaro' };
  const due = loanDue(o.amount, o.rate);
  const dueQ = g.state.q + o.years - 1;
  g.player.scudi += o.amount;
  st.offers = st.offers.filter(x => x !== o);
  st.loans.push({ id: st.nextId++, lender: o.lender, debtor: me, principal: o.amount, due, dueQ });
  send(st, o.lender, { k: 'offerTaken', debtor: me, amount: o.amount, due, dueQ });
  note(g, me, 'loanTake', { lender: o.lender, amount: o.amount, due, years: o.years });
  return { ok: true };
}

export interface Seizure { acri: number; mercati: number; opifici: number; palazzo: number; unpaid: number }

/** Beni pignorabili, in ordine: unità sottratta, valore e quanto se ne può prendere e tenere. */
const ASSETS: {
  key: Exclude<keyof Seizure, 'unpaid'>;
  unit: number;
  value: number;
  avail: (d: Player) => number;
  room: (l: Player) => number;
  add: (p: Player, units: number) => void;
}[] = [
  {
    key: 'acri', unit: ACRI_PER_ACQUISTO, value: COSTS.terre,
    // al debitore restano le terre minime e quelle che servono per i mercati e gli opifici che conserva
    avail: d => Math.floor((d.acri - Math.max(FORECLOSURE_MIN_ACRI, acriPerBotteghe(d))) / ACRI_PER_ACQUISTO),
    room: l => Math.floor((MAX_ACRI - l.acri) / ACRI_PER_ACQUISTO),
    add: (p, u) => { p.acri += u * ACRI_PER_ACQUISTO; },
  },
  { key: 'mercati', unit: 1, value: COSTS.mercato, avail: d => d.mercato - 1, room: l => roomFor(l, 'mercato'), add: (p, u) => { p.mercato += u; } },
  { key: 'opifici', unit: 1, value: COSTS.opificio, avail: d => d.opificio - 1, room: l => roomFor(l, 'opificio'), add: (p, u) => { p.opificio += u; } },
  { key: 'palazzo', unit: 1, value: COSTS.palazzo, avail: d => d.palazzo, room: l => MAX_PALAZZO - l.palazzo, add: (p, u) => { p.palazzo += u; } },
];

/**
 * Pignoramento del creditore: terre (25 acri ogni 500 scudi), poi mercati,
 * opifici e piani di palazzo al loro prezzo, finché il debito è coperto. Il
 * creditore prende solo ciò che può tenere.
 */
export function seize(debtor: Player, lender: Player, rest: number): Seizure {
  const out: Seizure = { acri: 0, mercati: 0, opifici: 0, palazzo: 0, unpaid: 0 };
  for (const a of ASSETS) {
    if (rest <= 0) break;
    const u = Math.max(0, Math.min(Math.ceil(rest / a.value), a.avail(debtor), a.room(lender)));
    a.add(debtor, -u);
    a.add(lender, u);
    out[a.key] = u * a.unit;
    rest -= u * a.value;
  }
  out.unpaid = Math.max(0, rest);
  return out;
}

/** Restituzione dei prestiti scaduti del signore di turno. */
function settleLoans(g: Game): void {
  const st = ms(g), me = g.state.current, p = g.player;
  for (const loan of st.loans.filter(l => l.debtor === me && l.dueQ <= g.state.q)) {
    const lender = g.state.players[loan.lender];
    if (p.scudi >= loan.due) {
      p.scudi -= loan.due;
      lender.scudi += loan.due;
      send(st, loan.lender, { k: 'repaid', debtor: me, amount: loan.due });
      send(st, me, { k: 'paid', lender: loan.lender, amount: loan.due });
      note(g, me, 'loanRepay', { lender: loan.lender, amount: loan.due });
      changePrestige(g, me, PRESTIGIO.prestitoReso);
    } else {
      const cash = Math.max(0, INT(p.scudi));
      p.scudi -= cash;
      lender.scudi += cash;
      const s = seize(p, lender, loan.due - cash);
      send(st, loan.lender, { k: 'seized', debtor: me, cash, ...s });
      send(st, me, { k: 'seizedFrom', lender: loan.lender, cash, ...s });
      note(g, me, 'seize', { lender: loan.lender, cash, ...s });
      changePrestige(g, me, PRESTIGIO.pignoramento);
    }
    st.loans = st.loans.filter(l => l !== loan);
  }
}

/**
 * Inizio del turno del prestatore: il prestito che nessun signore ha preso va
 * ai mercanti di passaggio, se l'interesse regge, o torna in cassa. Poi i
 * mercanti rendono i prestiti scaduti (con un anno di prestito si rende
 * subito: il denaro è uscito l'anno scorso), prima del grano e dei dispendimenti.
 */
function merchantLoans(g: Game): void {
  const st = ms(g), me = g.state.current, p = g.player, q = g.state.q, rnd = roll(st);
  // (o.q === q: nel multiplayer gli altri signori leggono l'offerta solo quest'anno, e resta al banco un anno in più)
  const scadute = st.offers.filter(x => x.lender === me && x.q !== q);
  for (const o of scadute) {
    if (merchantsTake(o)) {
      const due = loanDue(o.amount, o.rate), dueQ = (o.q ?? q - 1) + o.years;
      (st.prestitiMercanti ??= []).push({ id: st.nextId++, lender: me, principal: o.amount, due, dueQ, years: o.years });
      if (dueQ > q) st.inbox.push({ k: 'offerMerchants', amount: o.amount, due, dueQ });
      note(g, me, 'loanMerchants', { amount: o.amount, due, years: o.years });
    } else {
      p.scudi += o.amount;
      st.inbox.push({ k: 'offerBack', amount: o.amount, ...(o.usura !== undefined ? { usura: o.usura, yearly: Math.round(o.rate / o.years) } : {}) });
    }
  }
  st.offers = st.offers.filter(x => !scadute.includes(x));
  const due = (st.prestitiMercanti ?? []).filter(l => l.lender === me && l.dueQ <= q);
  for (const l of due) {
    const fallito = rnd() < MERCANTI_FALLIMENTO * l.years;
    const amount = fallito ? INT(l.principal * FALLIMENTO_RESO) : l.due;
    p.scudi += amount;
    st.inbox.push({ k: 'merchantsRepaid', principal: l.principal, amount, fallito });
    note(g, me, 'merchantsRepaid', { principal: l.principal, amount, fallito: fallito ? 1 : 0 });
  }
  st.prestitiMercanti = (st.prestitiMercanti ?? []).filter(l => !due.includes(l));
}

// ---------------------------------------------------------------- merci

export const cantinaOf = (g: Game, i = g.state.current) => ms(g).cantine[i];

/** Pianta un vigneto nei dispendimenti. */
export function plant(g: Game): ActionResult {
  const r = plantVineyard(g, cantinaOf(g));
  if (r.ok) note(g, g.state.current, 'vineyard', { n: cantinaOf(g).vigneti });
  return r;
}

/** Vende ai mercanti di passaggio. */
export function sellPassing(g: Game, good: Merce, qty: number): ActionResult & { gain?: number; borghi?: number } {
  const r = sellToPassing(g, cantinaOf(g), good, qty);
  if (r.ok) note(g, g.state.current, 'passing', { good: MERCI.indexOf(good), qty, gain: r.gain! });
  return r;
}

/**
 * I mercanti di passaggio sono concorrenti dei mercanti forestieri: non vendono a chi è entrato alla fiera
 * dell'anno (ne ha visto i contratti) né a chi ha contratti della fiera ancora da spedire. Così la merce per
 * la fiera si produce, e al più si compra "alla cieca", prima di vedere i contratti. null: vendono.
 */
export function passingBlock(g: Game, i = g.state.current): string | null {
  if (pesteCitta(g.state.players[i], g.state.q)) return PORTE_CHIUSE;
  const st = ms(g), f = fairOpen(st, g.state.q);
  if (f && (f.quote[i] ?? -1) >= 0) return "siete entrati alla fiera: i mercanti di passaggio non fanno affari con chi tratta con i forestieri";
  if (impegniOf(st, i).some(x => !x.spedito)) return 'avete contratti della fiera da spedire: i mercanti di passaggio non vi vendono la merce per i forestieri';
  return null;
}

/** Compra dai mercanti di passaggio al mercato: poca merce, subito (con la Dinastia, dopo il primo re, più cara). */
export function buyPassing(g: Game, good: Merce, qty: number): ActionResult & { cost?: number } {
  const block = passingBlock(g);
  if (block) return { ok: false, reason: block };
  const r = buyFromPassing(g, ms(g), good, qty);
  if (r.ok) note(g, g.state.current, 'passingBuy', { good: MERCI.indexOf(good), qty, cost: r.cost! });
  return r;
}

/** Compra dai mercanti della rotta di un trattato (rotte.ts). */
export function buyRoute(g: Game, j: number, good: Merce, qty: number): ActionResult & { cost?: number; pedaggio?: number } {
  const r = compraDaRotta(g, ms(g), j, good, qty);
  if (r.ok) {
    note(g, g.state.current, 'routeBuy', { con: j, good: MERCI.indexOf(good), qty, cost: r.cost! });
    note(g, j, 'routeToll', { da: g.state.current, good: MERCI.indexOf(good), qty, gain: r.pedaggio! });
  }
  return r;
}

/** I bot comprano sulle rotte, prima che dai mercanti di passaggio (costa meno): fino a `manca` unità di una classe o di un bene. */
function botRoute(g: Game, beni: Merce[], manca: number, perche: string, log: string[]): number {
  const st = ms(g), me = g.state.current, q = g.state.q;
  let preso = 0;
  for (const r of rotteDi(st, me)) {
    const j = altroDi(r, me);
    if (rottaBloccata(g, st, j)) continue;
    for (const m of beniRotta(g.state.players, r, me).filter(x => beni.includes(x))) {
      const qty = Math.min(manca - preso, restaRotta(st, me, j, m, q), Math.floor((g.player.scudi - 500) / prezzoRotta(q, m)));
      if (qty > 0 && buyRoute(g, j, m, qty).ok) {
        preso += qty;
        log.push(`compra ${unitaDi(m, qty)} sulla rotta con ${g.state.players[j].name}, ${perche}`);
      }
    }
  }
  return preso;
}

// ---------------------------------------------------------------- fiera

/** Contesto della fiera: caso, prestigio e notizie dell'espansione. */
function fairCtx(g: Game): FairCtx {
  const st = ms(g);
  return {
    g, st, rnd: roll(st),
    prestige: (i, delta) => changePrestige(g, i, delta),
    tell: (i, d) => send(st, i, d),
    note: (i, kind, data) => note(g, i, kind, data),
  };
}

export const joinFair = (g: Game, tier: number) => joinFairOf(fairCtx(g), tier);
export const bid = (g: Game, contract: number, price: number) => placeBid(fairCtx(g), contract, price);
export const shipContract = (g: Game, id: number, qty: number) => ship(fairCtx(g), id, qty);
/** Dinastia a vocazioni: il mercante diventa guerriero; la fama mercantile cala di questa quota. */
export const FAMA_PERDITA = 0.5;
/** Il mercante che diventa guerriero chiude i contratti della fiera e perde metà della fama mercantile. */
export function lasciaIlBanco(g: Game): { spediti: number; mancati: number; fama: number } {
  const st = ms(g), me = g.state.current;
  const r = chiudiImpegni(fairCtx(g));
  const prima = st.prestigio[me] ?? 0;
  st.prestigio[me] = Math.round(prima * (1 - FAMA_PERDITA) * 10) / 10;
  return { ...r, fama: prima - st.prestigio[me] };
}

/** Un parente guidato dal computer accetta metà del contratto se ha già in magazzino la merce (il facile anche a caso). */
function botAcceptsSplit(g: Game, d: Divisione, imp: Impegno): boolean {
  const bot = g.state.players[d.a].bot, have = ms(g).cantine[d.a][imp.c.good];
  if (have >= metaDi(imp.c.qty)) return true;
  return bot === 'facile' && roll(ms(g))() < 0.5;
}

/** Dinastia: il vincitore offre metà del contratto al parente `to` (null: lo tiene tutto). */
export function splitOffer(g: Game, id: number, to: number | null) {
  return offerSplit(fairCtx(g), id, to, to !== null && g.state.players[to].bot ? (d, imp) => botAcceptsSplit(g, d, imp) : undefined);
}
/** Dinastia: il parente risponde all'offerta di divisione. */
export const splitAnswer = (g: Game, impegno: number, yes: boolean) => answerSplit(fairCtx(g), impegno, yes);
export { divisibili, divisioniA };

/** Il vincitore guidato dal computer divide il contratto se da solo non ha merce per tutto, e lo tiene altrimenti. */
function botSplit(c: BotCtx): void {
  const { g, log } = c, st = ms(g), cant = cantinaOf(g);
  for (const imp of divisibili(st, g)) {
    const to = imp.divisibile![0];
    const r = splitOffer(g, imp.id, cant[imp.c.good] >= imp.c.qty ? null : to);
    if (r.ok && r.answered !== undefined) log.push(`offre di dividere il contratto con un parente${r.answered ? (r.accepted ? ': accettato' : ': rifiutato') : ''}`);
  }
}

// ---------------------------------------------------------------- consumi

export function banquet(g: Game, kind: Banchetto): ActionResult & { prestigio?: number; umore?: number } {
  const r = holdBanquet(g, ms(g), kind);
  if (r.ok) note(g, g.state.current, 'banquet', { kind: BANCHETTI_ID.indexOf(kind), tavola: BANCHETTI[kind].tavola, prestigio: r.prestigio!, umore: r.umore ?? 0 });
  return r;
}

export function feast(g: Game): ActionResult & { prestigio?: number } {
  const st = ms(g), me = g.state.current, f = festaDi(g, st, me);
  const r = holdFeast(g, st);
  if (r.ok && f) {
    const mercantile = changePrestige(g, me, FESTA_PRESTIGIO_MERCANTILE);
    note(g, me, 'feast', { rango: f.rango, ...festaOf(f.rango), prestigio: r.prestigio!, mercantile });
  }
  return r;
}

export function fulfilRequest(g: Game, id: RichiestaId): ActionResult & { prestigio?: number } {
  const me = g.state.current;
  const r = fulfil(g, ms(g), id);
  if (r.ok) {
    const x = RICHIESTE[id];
    const mercantile = x.mercantile ? changePrestige(g, me, x.mercantile) : 0;
    note(g, me, 'request', { req: RICHIESTE_ID.indexOf(id), prestigio: r.prestigio!, mercantile, umore: r.umore ?? 0 });
  }
  return r;
}

// ---------------------------------------------------------------- imprese

export function playWater(g: Game): ActionResult & { added?: number } {
  const r = waterWine(g, ms(g));
  if (r.ok) note(g, g.state.current, 'wineWatered', { added: r.added! });
  return r;
}

export function playSmuggle(g: Game, qty: number): ActionResult {
  const r = smuggle(g, ms(g), qty);
  if (r.ok) note(g, g.state.current, 'smuggleOut', { qty });
  return r;
}

/** Il console comprato: si gioca nell'anno della fiera, su un contratto che si vede. */
export function playConsole(g: Game, contract: number): ActionResult {
  const st = ms(g);
  if (!impresaCard(g, st, 'console')) return { ok: false, reason: 'non avete la carta' };
  const r = bribeConsole(fairCtx(g), contract);
  if (r.ok) {
    discard(g, st, 'console');
    note(g, g.state.current, 'consoleBought', { cost: CONSOLE_COSTO });
  }
  return r;
}

export function playBankrupt(g: Game): ActionResult & { cost?: number; arrive?: number } {
  const card = impresaCard(g, ms(g), 'fallito');
  const r = buyBankrupt(g, ms(g));
  if (r.ok && card) note(g, g.state.current, 'bankruptBuy', { qty: fondacoQty(card), cost: r.cost!, arrive: 900 + r.arrive! });
  return r;
}

// ---------------------------------------------------------------- signori del computer

const round50 = (v: number) => Math.floor(v / 50) * 50;
/** Usura da cui il signore difficile presta ai mercanti di passaggio. */
const BOT_USURA_MERCANTI = 15;

function botBorrow(c: BotCtx): void {
  const { g, level, rnd } = c;
  const st = ms(g), me = g.state.current, p = g.player, usura = g.state.scalars.usura;
  if (p.scudi >= 0) return;
  const offers = st.offers.filter(o => o.lender !== me).sort((a, b) => a.rate / a.years - b.rate / b.years);
  for (const o of offers) {
    const yearly = o.rate / o.years;
    const ok = level === 'difficile' ? yearly < usura : level === 'medio' ? yearly < usura + 5 : rnd() < 0.4;
    if (ok && o.amount <= -p.scudi + 2000 && takeLoan(g, o.id).ok) {
      c.log.push(`prende in prestito ${o.amount} scudi da ${g.state.players[o.lender].name} al ${o.rate}%`);
      return;
    }
  }
}

/** Vende le merci ai mercanti di passaggio (la merce promessa ai forestieri resta in magazzino). */
function botSell(c: BotCtx, afterFair = false): void {
  const { g, level, rnd, log } = c;
  const st = ms(g), me = g.state.current, cant = cantinaOf(g);
  const f = fairNow(g, st);
  // l'anno prima della fiera si riempiono i magazzini, se le casse lo permettono; nell'anno della fiera si vende dopo le offerte
  // vicino al trono non si accumula più per la fiera: la merce diventa prestigio, che conta nella ricchezza
  // il guerriero non va alla fiera: vende tutto ai mercanti di passaggio (piccolo commercio)
  const hoard = level !== 'facile' && !vietato(g.player, 'fiera') && g.player.scudi > 0 && !nearThrone(g) && (isFairYear(g.state.q + 1) || (!!f && !afterFair));
  botConsume(c, hoard);
  if (hoard) return;
  for (const good of MERCI) {
    // si tiene la merce promessa ai mercanti forestieri (contratti vinti e offerte alla fiera)
    const bids = f ? f.offerte.filter(o => o.player === me).reduce((a, o) => {
      const k = f.contratti.find(x => x.id === o.contract);
      return a + (k?.good === good ? k.qty : 0);
    }, 0) : 0;
    const left = cant[good] - promised(st, me, good) - bids;
    const sell = level === 'facile' ? Math.floor(left * rnd()) : left;
    if (sell > 0) {
      const r = sellPassing(g, good, sell);
      if (r.ok) log.push(`vende ${sell} ${UNITA[good][1]} di ${good} ai mercanti di passaggio per ${r.gain} scudi`);
    }
  }
}

/** Medio e difficile comprano sulle rotte la merce promessa ai mercanti forestieri che manca in magazzino. */
function botRouteFair(c: BotCtx): void {
  const { g, level, log } = c;
  if (level === 'facile') return;
  const st = ms(g), me = g.state.current, cant = cantinaOf(g);
  for (const m of MERCI) {
    const manca = promised(st, me, m) - cant[m];
    if (manca > 0) botRoute(g, [m], manca, 'per la fiera', log);
  }
}

/** Medio e difficile comprano dai mercanti di passaggio i beni d'arredo che mancano al prossimo piano del palazzo. */
function botBuyPalace(c: BotCtx): void {
  const { g, level, log } = c;
  if (level === 'facile') return;
  const st = ms(g), me = g.state.current, p = g.player;
  if (!passingBlock(g) && canInvest(p, 'palazzo').ok) {
    let manca = palaceNeeds(p, st.cantine[me], m => committed(st, me, m)).comprati;
    manca -= botRoute(g, merciDi('arredo'), manca, 'per il palazzo', log);
    for (const m of merciDi('arredo')) {
      const qty = Math.min(passingLeft(g, st, me, m), manca);
      if (qty > 0 && p.scudi > COSTS.palazzo && buyPassing(g, m, qty).ok) {
        manca -= qty;
        log.push(`compra ${unitaDi(m, qty)} dai mercanti di passaggio, per il palazzo`);
      }
    }
  }
}

/** Medio e difficile comprano dai mercanti di passaggio i beni della tavola che mancano a un banchetto, se il feudo non ne produce. */
function botBuyTable(c: BotCtx): void {
  const { g, level, log } = c;
  const st = ms(g), me = g.state.current, p = g.player, cant = cantinaOf(g);
  if (level === 'facile' || passingBlock(g) || banchettoFatto(g, st, me) || p.scudi < 3000) return;
  if (merciDi('tavola').some(m => produceIl(p.feudo, m))) return;
  let manca = BANCHETTI.piccolo.tavola - liberaDi(cant, 'tavola', m => committed(st, me, m));
  if (manca > 0) manca -= botRoute(g, merciDi('tavola'), manca, 'per la tavola', log);
  for (const m of merciDi('tavola')) {
    const qty = Math.min(passingLeft(g, st, me, m), manca);
    if (qty > 0 && buyPassing(g, m, qty).ok) {
      manca -= qty;
      log.push(`compra ${unitaDi(m, qty)} dai mercanti di passaggio, per la tavola`);
    }
  }
}

/** Merce tenuta per i mercanti forestieri: contratti vinti e offerte alla fiera. */
const reserved = (g: Game, good: Merce) => committed(ms(g), g.state.current, good);

/** Il signore è a un passo dal trono: gli manca meno di un quinto della ricchezza. */
const nearThrone = (g: Game) => wealthIndex(g.player) >= victoryRule(g.state.options).threshold * 0.8;

/** Consumi di prestigio con la merce libera: festa per il titolo, richieste, poi un banchetto. */
function botConsume(c: BotCtx, hoard: boolean): void {
  const { g, level, rnd, log } = c;
  const st = ms(g), me = g.state.current, cant = cantinaOf(g);
  if (level === 'facile' && rnd() < 0.6) return;
  const free = (k: Classe) => liberaDi(cant, k, m => reserved(g, m));
  const fits = (need: Bisogno) => free('tavola') >= need.tavola && free('arredo') >= need.arredo;
  const f = festaDi(g, st, me);
  if (f && fits(festaOf(f.rango)) && feast(g).ok) log.push('celebra il nuovo titolo con una festa');
  for (const r of [...richiesteOf(st, me)]) {
    if (fits(RICHIESTE[r.id]) && fulfilRequest(g, r.id).ok) log.push(`soddisfa la richiesta: ${r.id}`);
  }
  // i banchetti solo con la merce che non si tiene per la fiera
  if (hoard || banchettoFatto(g, st, me)) return;
  const kind = [...BANCHETTI_ID].reverse().find(k => free('tavola') >= BANCHETTI[k].tavola);
  if (kind && banquet(g, kind).ok) log.push(`dà un banchetto ${kind}`);
}

/**
 * Quota che conviene: guadagno atteso dei contratti che il signore può
 * consegnare (dalle fasce note a tutti, non dai contratti ancora nascosti),
 * meno la quota. Il difficile spera di vincerne di più.
 */
function bestQuota(g: Game, level: BotLevel): number {
  const p = g.player, cant = cantinaOf(g), out = yearlyOutput(p, cant), st = ms(g), me = g.state.current;
  const mid = (r: readonly [number, number]) => (r[0] + r[1]) / 2;
  const win = level === 'difficile' ? 0.45 : 0.3;
  const fasce = [...FASCE.flatMap((x, i) => Array.from({ length: x.n }, () => ({ ...x, i }))), { ...SPECIALE, n: 1, i: 3 }];
  // i contratti chiedono un bene ciascuno: conta solo la parte di quelli che il signore può consegnare
  const f = fairOpen(st, g.state.q) ?? fairOpen(st, g.state.q + 1);
  const pb = probBeni(f?.promotori ?? promotoriDi(g.state.q), g.state.players.filter(x => x.caduto === undefined).map(x => x.feudo));
  let best = -1, bestGain = 0, seen = 0;
  QUOTE.forEach((t, k) => {
    let gain = -t.fee;
    for (const x of fasce.slice(0, t.n)) {
      const qty = mid(x.qty), price = mid(x.base);
      const fits = MERCI.reduce((a, good) => a + (cant[good] - promised(st, me, good) + out[good] * x.tempo >= qty ? pb[good] : 0), 0);
      gain += fits * qty * (price - PREZZO_PASSAGGIO.vino.max) * win;
    }
    seen = t.n;
    if (gain > bestGain && p.scudi - t.fee >= (level === 'difficile' ? 0 : 1000)) { best = k; bestGain = gain; }
  });
  return seen ? best : -1;
}

/** Sotto questa quota del prezzo base il computer non insegue l'offerta di un altro. */
const OFFERTA_MINIMA = 0.6;

/** Fiera: entra con la quota che può onorare e offre per i contratti che può consegnare. */
function botFair(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ms(g), me = g.state.current, p = g.player, cant = cantinaOf(g);
  const f = fairNow(g, st);
  if (!f) return;
  const out = yearlyOutput(p, cant);
  const cap = MERCI.reduce((a, m) => a + out[m] + cant[m] / 2, 0);
  const promessa = f.promesse?.find(o => o.player === me), kp = f.contratti.find(k => k.id === promessa?.contract);
  // l'offerta che un fellone ha già raccontato: serve la quota che mostra quel contratto, anche se intanto le casse si sono vuotate
  const serve = kp ? QUOTE.findIndex(t => f.contratti.indexOf(kp) < t.n) : -1;
  if (f.quote[me] < 0) {
    // il facile prende a caso un banco o una bottega
    const cheap = rnd() < 0.5 ? 0 : 1;
    const voluta = level === 'facile' ? (rnd() < 0.5 && cap >= 30 && p.scudi >= QUOTE[cheap].fee ? cheap : -1) : bestQuota(g, level);
    const want = Math.max(voluta, serve);
    if (want < 0) return;
    if (!joinFair(g, want).ok) {
      if (serve < 0) return;
      if (!joinFair(g, serve).ok) f.quote[me] = serve;
    }
    log.push(`entra alla fiera con ${QUOTE[f.quote[me]].name} (${QUOTE[f.quote[me]].fee} scudi)`);
  }
  const committed = Object.fromEntries(MERCI.map(m => [m, promised(st, me, m)])) as Record<Merce, number>;
  if (kp && bid(g, kp.id, promessa!.price).ok) {
    committed[kp.good] += kp.qty;
    log.push(`offre alla fiera ${kp.qty} ${UNITA[kp.good][1]} di ${kp.good} a ${promessa!.price} scudi l'unità`);
  }
  for (const k of [...visibleTo(f, me)].sort((a, b) => b.qty * b.base - a.qty * a.base)) {
    if (bidOf(f, me, k.id)) continue;
    const avail = cant[k.good] - committed[k.good] + out[k.good] * k.tempo;
    // il difficile tiene un margine per le annate cattive
    if (k.qty > avail * (level === 'facile' ? 1.5 : level === 'medio' ? 1.1 : 0.9)) continue;
    const factor = level === 'difficile' ? 0.8 + rnd() * 0.12 : level === 'medio' ? 0.88 + rnd() * 0.12 : 0.85 + rnd() * 0.35;
    let price = Math.max(1, Math.round(k.base * factor));
    // il suo fellone ha visto l'offerta di un altro per questo contratto: si sta appena sotto, se conviene ancora
    const vista = g.offertaSpiata(k.id);
    if (vista !== undefined && vista <= price && vista - 1 >= k.base * OFFERTA_MINIMA) price = vista - 1;
    if (bid(g, k.id, price).ok) {
      committed[k.good] += k.qty;
      log.push(`offre alla fiera ${k.qty} ${UNITA[k.good][1]} di ${k.good} a ${price} scudi l'unità`);
    }
  }
}

/**
 * Imprese: il mercante fallito conviene sempre (merce a poco); il vino
 * annacquato il difficile lo usa solo vicino al trono, per i banchetti; il
 * contrabbando, che può portare all'arresto, il difficile non lo tenta mai e
 * il medio solo nei debiti o all'ultimo anno della carta.
 */
function botImprese(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ms(g), p = g.player, cant = cantinaOf(g), q = g.state.q;
  for (const card of [...impreseOf(st, g.state.current)]) {
    const last = q >= card.dal + 5;
    if (card.id === 'fallito') {
      const cost = fondacoQty(card) * 5;
      if ((level !== 'facile' || rnd() < 0.5) && p.scudi - cost >= (level === 'difficile' ? 1000 : 2000) && playBankrupt(g).ok) log.push(`compra il fondaco del mercante fallito per ${cost} scudi`);
    } else if (card.id === 'annacquato') {
      const go = level === 'difficile' ? nearThrone(g) : level === 'medio' ? rnd() < 0.4 || last : rnd() < 0.3;
      if (go && cant.vino >= 200 && playWater(g).ok) log.push('annacqua il vino');
    } else if (card.id === 'contrabbando') {
      const free = liberaDi(cant, 'arredo', m => committed(st, g.state.current, m));
      const go = level === 'facile' ? rnd() < 0.3 : level === 'medio' && (p.scudi < 0 || last) && rnd() < 0.5;
      const qty = Math.min(CONTRABBANDO_MAX, free);
      if (go && qty >= CONTRABBANDO_MIN && playSmuggle(g, qty).ok) log.push(`imbarca ${qty} beni d'arredo di contrabbando per Costantinopoli`);
    }
  }
}

/** Il console comprato, dopo le offerte: sul contratto più ricco fra quelli offerti. */
function botConsole(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ms(g), me = g.state.current, f = fairNow(g, st);
  if (!f || !impresaCard(g, st, 'console') || g.player.scudi < CONSOLE_COSTO + 1000) return;
  if (level === 'medio' && rnd() < 0.5) return;
  const mine = f.offerte.filter(o => o.player === me).map(o => f.contratti.find(k => k.id === o.contract)!).sort((a, b) => b.qty * b.base - a.qty * a.base);
  const k = level === 'facile' ? visibleTo(f, me)[Math.floor(rnd() * visibleTo(f, me).length)] : mine[0];
  // il console fisserebbe il prezzo base, e l'offerta raccontata dal fellone non varrebbe più
  if (k && !f.promesse?.some(o => o.player === me && o.contract === k.id) && playConsole(g, k.id).ok) log.push('compra il console della fiera');
}

/** Spedisce i contratti appena la merce c'è (si incassa prima). */
function botShip(c: BotCtx): void {
  const { g, log } = c;
  const st = ms(g), me = g.state.current, cant = cantinaOf(g);
  for (const imp of impegniOf(st, me).filter(x => !x.spedito && cant[x.c.good] >= x.c.qty)) {
    if (shipContract(g, imp.id, imp.c.qty).ok) log.push(`spedisce ${imp.c.qty} ${UNITA[imp.c.good][1]} di ${imp.c.good} ai mercanti forestieri`);
  }
}

/** Pianta campi: di più dove i campi sono la specialità del feudo. */
function botPlant(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const p = g.player, cant = cantinaOf(g);
  const wine = bonusOf(p.feudo, 'campi') > 1;
  const share = level === 'facile' ? (rnd() < 0.3 ? 0.2 : 0) : wine ? 0.5 : level === 'difficile' ? 0.3 : 0.2;
  const target = Math.min(maxVigneti(p), Math.floor((p.acri * share) / 25));
  const reserve = level === 'difficile' ? Math.max(800, (p.acri * 75 * 0.5 * 35) / 1000) : 1500;
  let built = 0;
  while (cant.vigneti < target && p.scudi - VIGNETO_COST >= reserve && built < 6 && plant(g).ok) built++;
  if (built) log.push(`pianta ${built} ${campoDi(p.feudo, built)}`);
  // un'officina in più l'anno per la merce della fiera, di più dove sono la specialità del feudo
  if (level === 'facile') return;
  const per = bonusOf(p.feudo, 'officine') > 1 ? 2 : 1;
  let made = 0;
  while (made < per && p.scudi - COSTS.opificio >= reserve + 1000 && g.invest('opificio').ok) made++;
  if (made) log.push(`costruisce ${made} ${made === 1 ? 'officina' : 'officine'} per ${NOME_MERCE[beniDi(p.feudo).officina]}`);
}

function botLend(c: BotCtx): void {
  const { g, level, rnd } = c;
  const st = ms(g), me = g.state.current, p = g.player;
  if (st.offers.some(o => o.lender === me)) return;
  // si presta a chi può chiedere: il difficile aspetta che qualcuno sia in rosso, o che l'usura sia alta per i mercanti di passaggio
  const others = g.state.players.filter((x, i) => i !== me && x.caduto === undefined);
  const usura = usuraMercanti(g), debtors = others.some(x => x.scudi < 0);
  if (level === 'difficile' ? !debtors && usura < BOT_USURA_MERCANTI : !others.length) return;
  let offer: { amount: number; rate: number; years: number } | null = null;
  if (level === 'difficile') {
    // presta un terzo di ciò che avanza oltre la riserva per il grano dell'anno prossimo; all'usura dell'anno lo prendono anche i mercanti
    const reserve = Math.max(800, (p.acri * 75 * 0.5 * 35) / 1000);
    const rate = usura >= BOT_USURA_MERCANTI ? usura : 15 + Math.floor(rnd() * 10);
    if (p.scudi > reserve + 2000) offer = { amount: round50(Math.min(5000, (p.scudi - reserve) / 3)), rate, years: 1 };
  } else if (level === 'medio') {
    if (p.scudi > 4000 && rnd() < 0.5) offer = { amount: round50(1000 + rnd() * 1000), rate: 25, years: 2 };
  } else if (p.scudi > 2000 && rnd() < 0.15) {
    offer = { amount: round50(500 + rnd() * 500), rate: 5 + Math.floor(rnd() * 36), years: 1 + Math.floor(rnd() * 3) };
  }
  if (offer && offer.amount >= LOAN_MIN && postLoan(g, offer.amount, offer.rate, offer.years).ok) {
    c.log.push(`offre al banco un prestito di ${offer.amount} scudi al ${offer.rate}% per ${offer.years} ${offer.years === 1 ? 'anno' : 'anni'}`);
  }
}

// ---------------------------------------------------------------- agganci

export const rules: ExpansionRules = {
  id: ID,
  // chiuso il mercato del grano, la pagina "Fra signori"
  signori: true,
  init: (state): MercantiState => {
    let h = 2166136261;
    for (const v of [...state.rngState, state.players.length, 0x7e1e]) h = Math.imul(h ^ v, 16777619) >>> 0;
    return {
      offers: [], loans: [], mail: [], inbox: [], nextId: 1, merci6: true,
      cantine: state.players.map(() => emptyCantina()), lots: [], carovane: [],
      prestigio: state.players.map(() => 0), rng: [h], impegni: [],
    };
  },

  addPlayer(state, i) {
    growPerPlayer(state.ext as MercantiState, i, {
      acquisti: () => null, cantine: emptyCantina, prestigio: () => 0, disonore: () => -1, banchetti: () => -1, feste: () => null, richieste: () => [], imprese: () => [], annacqua: () => -1,
    });
  },

  onTurnStart(g) {
    const st = ms(g), me = g.state.current, p = g.player;
    // le carovane arrivate alle piazze si fanno pagare; la fiera è aperta
    arrivals(fairCtx(g));
    // imprese: merce del mercante fallito e nave del contrabbando (che può costare l'arresto); carte scadute
    const arrested = settleImprese(g, st, roll(st), d => changePrestige(g, me, d), d => send(st, me, d), (kind, data) => note(g, me, kind, data));
    for (const id of expireImprese(g, st, me)) note(g, me, 'impresaLost', { card: IMPRESE_MERC.indexOf(id) });
    if (arrested) g.arrestCurrent();
    // il guerriero non tratta con i mercanti forestieri: niente annuncio della fiera
    if (isFairYear(g.state.q) && st.fiera && !vietato(p, 'fiera') && !pesteCitta(p, g.state.q)) send(st, me, { k: 'fieraAperta', q: g.state.q, n: st.fiera.contratti.length });
    st.inbox = st.mail.filter(m => m.to === me).map(m => m.d);
    st.mail = st.mail.filter(m => m.to !== me);
    // il denaro che nessun signore ha voluto: ai mercanti di passaggio o in cassa; i mercanti rendono i prestiti scaduti
    merchantLoans(g);
    // la merce invenduta del fondaco la prendono i mercanti di passaggio, se il prezzo regge
    for (const l of sellUnsold(st, p, me)) {
      st.inbox.push({ k: 'lotPassing', good: l.good, qty: l.qty, gain: l.qty * l.price });
      note(g, me, 'passing', { good: MERCI.indexOf(l.good), qty: l.qty, gain: l.qty * l.price });
    }
    // carovane arrivate e merce che torna dal fondaco
    const { received, cashed, back } = settleCaravans(g, st, me);
    for (const c of received) st.inbox.push({ k: 'caravanIn', from: c.seller, good: c.good, qty: c.qty, perse: c.perse, refund: c.paid - sellerShare(c), ...(c.evento ? { evento: c.evento } : {}) });
    for (const c of cashed) {
      // chi spedisce risponde della carovana: puntuale e intatta dà prestigio, ritardi e perdite lo tolgono
      const delta = c.perse ? PRESTIGIO.perdita : late(c) ? PRESTIGIO.ritardo : PRESTIGIO.consegna;
      const prestigio = changePrestige(g, me, delta);
      st.inbox.push({ k: 'caravanPaid', to: c.buyer, good: c.good, qty: c.qty, gain: sellerShare(c), perse: c.perse, prestigio, ...(c.evento ? { evento: c.evento } : {}) });
    }
    // i molti mercati fanno conoscere il signore; un pignoramento degli usurai lo disonora
    changePrestige(g, me, marketPrestige(g.player.mercato));
    const end = [...(g.state.chronicle ?? [])].reverse().find(e => e.player === me && e.fact.t === 'yearEnd')?.fact;
    // salito di rango alla fine dell'anno scorso: quest'anno si può celebrare il titolo
    const lastYear = [...(g.state.chronicle ?? [])].reverse().find(e => e.player === me && e.fact.t === 'yearEnd');
    if (lastYear?.fact.t === 'yearEnd' && lastYear.year === g.year - 1) {
      const r = offerFeast(g, st, me, lastYear.fact.titleBefore, lastYear.fact.titleAfter);
      if (r) st.inbox.push({ k: 'festaTitolo', rango: r });
    }
    for (const id of expireRequests(g, st, me)) note(g, me, 'requestLost', { req: RICHIESTE_ID.indexOf(id) });
    if (end?.t === 'yearEnd' && end.seized && st.disonore?.[me] !== g.state.q - 1) {
      (st.disonore ??= g.state.players.map(() => -1))[me] = g.state.q - 1;
      st.inbox.push({ k: 'disonore', prestigio: changePrestige(g, me, PRESTIGIO.pignoramento) });
    }
    for (const l of back) st.inbox.push({ k: 'lotBack', good: l.good, qty: l.qty });
    // vendemmia e lavoro degli opifici
    produce(g, st.cantine[me]);
  },

  // i prestiti si rendono prima di interessi e pignoramenti degli usurai; in magazzino un po' di vino si guasta
  // saldo dei cittadini: mercanti fiduciosi attirano gente in città
  migrazione(g) {
    const f = g.player.fiducia;
    return f === undefined ? [] : [{ voce: 'fiducia dei mercanti', punti: daCento(f, 2), peso: 2 }];
  },

  beforeYearEnd(g) {
    deadlines(fairCtx(g));
    settleLoans(g);
    guasta(cantinaOf(g));
  },

  // mazzo dell'espansione: le richieste che il signore non ha già in mano
  // mazzo dell'espansione: richieste e imprese che il signore non ha già in mano (una carta doppia non esce: niente imprevisto)
  deck(g) {
    const st = ms(g), me = g.state.current, hand = richiesteOf(st, me), imp = impreseOf(st, me);
    return [
      ...RICHIESTE_ID.filter(id => !hand.some(r => r.id === id)).map(id => ({ id: RICHIESTA_EVENT[id], w: RICHIESTA_PESO })),
      ...IMPRESE_MERC.filter(id => !imp.some(c => c.id === id)).map(id => ({ id: IMPRESA_MERC_EVENT[id], w: IMPRESA_PESO })),
    ];
  },

  onCard(g, id) {
    const st = ms(g), me = g.state.current;
    const req = richiestaOfEvent(id), imp = impresaMercOfEvent(id);
    if (req) {
      drawRequest(g, st, me, req);
      note(g, me, 'requestDrawn', { req: RICHIESTE_ID.indexOf(req) });
    }
    if (imp && drawImpresa(g, st, me, imp, roll(st))) note(g, me, 'impresaDrawn', { card: IMPRESE_MERC.indexOf(imp) });
  },

  // ogni piano di palazzo chiede beni d'arredo: quelli che mancano si comprano dagli artigiani
  beforeInvest(g, kind) {
    if (kind !== 'palazzo') return { ok: true };
    const st = ms(g), me = g.state.current, tieni = (m: Merce) => committed(st, me, m);
    const p = g.player, c = cantinaOf(g), need = palaceNeeds(p, c, tieni);
    if (p.scudi - costoDi(p, 'palazzo') - need.scudi < -p.credito) {
      return { ok: false, reason: `il piano chiede ${need.arredo} ${CLASSE_NOME.arredo}: ne mancano ${need.comprati}, che gli artigiani vendono per ${need.scudi} scudi` };
    }
    prelevaClasse(c, 'arredo', need.usati, tieni);
    p.scudi -= need.scudi;
    note(g, g.state.current, 'palaceGoods', { piano: p.palazzo + 1, arredo: need.arredo, comprati: need.comprati, scudi: need.scudi });
    return { ok: true };
  },

  // Dinastia: casata madre e rami cadetti si prestano i sei beni (al più due anni della produzione di chi chiede)
  prestiti: {
    beni: MERCI,
    ha: (g, i, bene) => ms(g).cantine[i]?.[bene as Merce] ?? 0,
    limite: (g, chi, _a, bene) => ANNI_LIMITE * yearlyOutput(g.state.players[chi], ms(g).cantine[chi])[bene as Merce],
    sposta(g, da, a, bene, qty) {
      const c = ms(g).cantine;
      c[da][bene as Merce] -= qty;
      c[a][bene as Merce] += qty;
    },
    dispaccio: (g, to, d) => send(ms(g), to, { k: 'casata', d }),
    // il computer chiede la merce che gli manca per i contratti della fiera (oltre a un anno di produzione)
    bisogno(g, i) {
      const st = ms(g), c = st.cantine[i], out = yearlyOutput(g.state.players[i], c);
      for (const good of MERCI) {
        const need = promised(st, i, good) - c[good] - out[good];
        if (need > 0) return { bene: good, qty: Math.ceil(need) };
      }
      return null;
    },
  },

  // Dinastia: l'erede si trasferisce: i vigneti restano ai fratelli, la merce in magazzino lo segue
  onTrasferimento(g, i) {
    const c = ms(g).cantine[i], p = g.state.players[i];
    p.beni = Math.max(0, (p.beni ?? 0) - c.vigneti * VIGNETO_COST);
    c.vigneti = 0;
  },

  // quello che un fellone vede nella città di chi ha offerto
  offerteFiera(g, i) {
    const f = fairOpen(ms(g), g.state.q);
    return (f?.offerte ?? []).filter(o => o.player === i).flatMap(o => f!.contratti.filter(k => k.id === o.contract).map(contratto => ({ prezzo: o.price, contratto })));
  },

  // su una copia: i suoi dispendimenti di quest'anno, con in cassa una rendita come l'ultima. Il caso del gioco non si tocca
  offertePreviste(g, i) {
    const st = ms(g), p = g.state.players[i];
    if (!p.bot || !fairOpen(st, g.state.q)) return [];
    const r = new Mulberry32((g.state.q * 7919 + i * 104729 + (g.state.felloni?.rng ?? 0)) >>> 0);
    const copia = new Game(structuredClone(g.state), new Mulberry32(0), rules);
    copia.state.current = i;
    copia.state.phase = { kind: 'investimenti' };
    delete copia.state.scalars.avvisiFelloni;
    copia.player.scudi += Math.max(0, p.credito);
    botFair({ g: copia, level: p.bot, rnd: () => r.next(), log: [] });
    return rules.offerteFiera!(copia, i);
  },
  promettiOfferta(g, i, o) {
    const f = fairOpen(ms(g), g.state.q);
    if (f) (f.promesse ??= []).push({ player: i, contract: o.contratto.id, price: o.prezzo });
  },

  // fine dell'anno di tutti: si chiude la fiera e si bandisce la prossima
  onYearClose(g) {
    const st = ms(g);
    // tutti insieme il parente risponde l'anno dopo
    expireSplits(st, g.state.q - (g.insieme ? 1 : 0));
    resolveFair(fairCtx(g), () => st.nextId++);
    if (isFairYear(g.state.q + 1)) st.fiera = makeFair(roll(st), g.state.q + 1, () => st.nextId++, g.state.players.length, g.state.players.filter(p => p.caduto === undefined).map(p => p.feudo));
  },

  botSignori(c) {
    botSplit(c);
    botImprese(c);
    botBorrow(c);
    botRouteFair(c);
    botShip(c);
    botBuyPalace(c);
    botBuyTable(c);
    botSell(c);
  },
  // la fiera si fa dopo le rendite, quando le casse sono piene; poi si vende quel che avanza
  botBeforeInvest(c) {
    if (fairNow(c.g, ms(c.g))) {
      botFair(c);
      botConsole(c);
      botSell(c, true);
    }
    botPlant(c);
    botLend(c);
  },
};
