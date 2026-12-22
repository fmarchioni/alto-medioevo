/**
 * Le vie dei mercanti: la fiera triennale dei mercanti forestieri.
 *
 * - Ogni tre anni (902, 905, …) i mercanti delle piazze (Venezia, Genova,
 *   Pisa, Amalfi, Messina, Costantinopoli) cercano i sei beni. I
 *   contratti sono uguali per tutti; chi investe di più alla fiera ne vede di
 *   più: 300 scudi il primo, 850 i primi 3, 3.000 i primi 6, 10.000 tutti
 *   e 10. Le quote alte mostrano i contratti più ricchi: quelli della loggia
 *   pagano molto di più l'unità, i grandi e lo speciale del palazzo ancora di più.
 * - Gara al ribasso, a buste chiuse: ogni signore offre un prezzo l'unità.
 *   Conta per il 90% la convenienza del prezzo e per il 10% il prestigio
 *   mercantile. Al prezzo base l'offerta è sempre accettata; sopra il prezzo
 *   base i mercanti accettano di rado, e mai oltre la metà in più. A parità
 *   di prezzo e di prestigio la commessa si divide in parti uguali (arrotondate
 *   per eccesso) fra i signori che i mercanti accettano.
 * - Il vincitore spedisce la merce entro uno o due anni (alla fine dell'anno
 *   di scadenza la carovana parte da sola con quello che c'è in magazzino).
 *   Si incassa all'arrivo: chi arriva in ritardo è pagato un decimo in meno,
 *   la merce perduta non si paga, e chi non consegna paga una penale.
 * - Dinastia: un contratto conteso solo fra parenti si può dividere. Il
 *   vincitore, nel suo primo turno dopo la fiera, può offrire metà della
 *   commessa a un parente che l'aveva chiesta; l'offerta vale solo se il
 *   parente gioca dopo di lui (così fa in tempo a spedire), e va accettata.
 *   Nel multiplayer, tutti insieme (`Game.insieme`), l'offerta va a ogni parente che l'aveva chiesto e la risposta arriva
 *   l'anno dopo; il vincitore la legge quello dopo ancora: il termine per spedire si allunga fino a quell'anno.
 */
import { pesteCitta } from '../../domain/borghi';
import { INT } from '../../domain/economy';
import { Mulberry32 } from '../../domain/rng';
import type { Game } from '../../domain/turn';
import type { ActionResult, GameState } from '../../domain/types';
import { vietato } from '../../domain/vocazioni';
import { late, rollJourney, type EventoViaggio } from './carovane';
import { PEDAGGIO, PIAZZE, STRADA_DI, travelYears, type PiazzaId } from './geografia';
import { campioneDi, FAVORE_AMICO, type FactionId } from '../../domain/fazioni';
import { beniDi, conStrade, daiCampi, MERCI, merciDi, type Classe, type Merce, type MerciState } from './merci';

/** La prima fiera e ogni quanti anni si tiene. */
export const FIERA_DAL = 2;
export const FIERA_OGNI = 3;
export const isFairYear = (q: number) => q >= FIERA_DAL && (q - FIERA_DAL) % FIERA_OGNI === 0;
export const nextFair = (q: number) => (q < FIERA_DAL ? FIERA_DAL : q + ((FIERA_OGNI - ((q - FIERA_DAL) % FIERA_OGNI)) % FIERA_OGNI));

/** Quote d'ingresso alla fiera: quanto costa e quanti contratti si vedono (le quote alte mostrano i contratti più ricchi). */
export const QUOTE = [
  { fee: 300, n: 1, name: 'un banco' },
  { fee: 850, n: 3, name: 'una bottega' },
  { fee: 3000, n: 6, name: 'una loggia' },
  { fee: 10000, n: 10, name: 'un palazzo' },
] as const;

/** Le tre fasce di contratti: quantità, prezzo base l'unità e anni per spedire. */
export const FASCE = [
  { n: 3, qty: [80, 240], base: [32, 41], tempo: 1 },
  { n: 3, qty: [240, 600], base: [50, 60], tempo: 1 },
  { n: 3, qty: [600, 1300], base: [68, 80], tempo: 2 },
] as const;
/** Il contratto speciale (l'ultimo, solo per chi prende un palazzo alla fiera). */
export const SPECIALE = { qty: [1200, 2200], base: [95, 110], tempo: 2 } as const;
/** I beni delle officine si pagano più di quelli dei campi. */
export const PREZZO_MERCE: Record<Merce, number> = Object.fromEntries(MERCI.map(m => [m, daiCampi(m) ? 1 : 1.15])) as Record<Merce, number>;

/** Peso del prezzo e del prestigio nel punteggio delle offerte. */
export const PESO_PREZZO = 0.9;
export const PESO_PRESTIGIO = 0.1;
/** Prezzo massimo che si può offrire, rispetto al prezzo base. */
export const OFFERTA_MAX = 1.5;
/** Probabilità che un'offerta appena sopra il prezzo base sia accettata (cala fino a 0 a OFFERTA_MAX). */
export const SOPRA_BASE = 0.3;
/** Pagamento di una consegna in ritardo, penale sulla merce non consegnata. */
export const PAGA_RITARDO = 0.9;
export const PENALE = 0.2;

/** Prestigio mercantile dei contratti. */
export const PRESTIGIO_FIERA = {
  /** consegna intera e puntuale, per fascia (l'ultimo è lo speciale) */
  consegna: [3, 5, 8, 12],
  ritardo: -3,
  perdita: -2,
  /** consegnata solo una parte */
  parziale: -6,
  /** nulla consegnato */
  mancato: -15,
  /** vino annacquato scoperto */
  annacquato: -30,
  /** console comprato, e si è saputo */
  console: -40,
} as const;

/** Vino annacquato: probabilità che un mercante se ne accorga a ogni consegna, e multa (multiplo del valore). */
export const ANNACQUATO_SCOPERTO = 1 / 3;
export const ANNACQUATO_MULTA = 2;
/** Console comprato: quanto costa, probabilità che si sappia, fiere da cui si è esclusi. */
export const CONSOLE_COSTO = 2000;
export const CONSOLE_SCANDALO = 0.25;
export const CONSOLE_ESCLUSO = 2;

export interface Contratto {
  id: number;
  /** posizione nella fiera: le quote mostrano i primi n */
  idx: number;
  fascia: 0 | 1 | 2;
  speciale?: boolean;
  good: Merce;
  qty: number;
  piazza: PiazzaId;
  /** prezzo base l'unità */
  base: number;
  /** anni per spedire dopo la fiera */
  tempo: number;
  /** quale dei committenti della piazza (per i testi) */
  chi: number;
}

export interface Offerta { player: number; contract: number; price: number }

export interface Fiera {
  /** anno (q) della fiera */
  q: number;
  contratti: Contratto[];
  /** quota pagata da ciascun signore (-1: nessuna) */
  quote: number[];
  /** offerte a buste chiuse */
  offerte: Offerta[];
  /** offerte che i signori del computer faranno di sicuro al loro turno: un fellone le ha già raccontate al suo padrone */
  promesse?: Offerta[];
  /** consoli comprati: il signore vince quel contratto al prezzo base, se non si scopre */
  console?: { player: number; contract: number }[];
  /** chi ha bandito la fiera (indice di PROMOTORI; assente nei salvataggi vecchi) */
  promotori?: number;
}

/** Un contratto vinto: la merce da spedire, poi la carovana verso la piazza. */
export interface Impegno {
  id: number;
  player: number;
  c: Contratto;
  /** prezzo pattuito l'unità */
  price: number;
  /** ultimo anno (q) per spedire */
  entro: number;
  /** Dinastia: parenti (che giocano dopo il vincitore) con cui si può dividere il contratto, finché il vincitore non decide */
  divisibile?: number[];
  /** la carovana partita */
  spedito?: {
    q: number; qty: number; arrive: number; previsti: number; perse: number; evento?: EventoViaggio; annacquato?: boolean;
    /** tutti insieme: la penale e il prestigio (la variazione vera) pagati per la merce mancante, da rendere se il parente accetta la divisione */
    multa?: { penale: number; prestigio: number };
  };
}

export interface FieraState extends MerciState {
  prestigio: number[];
  fiera?: Fiera;
  impegni: Impegno[];
  /** vino annacquato: ultimo anno (q) in cui le spedizioni di vino del signore sono a rischio */
  annacqua?: number[];
  /** escluso dalle fiere fino all'anno (q) compreso */
  esclusi?: number[];
  /** Dinastia: divisioni offerte a un parente, in attesa della risposta (valgono fino alla fine dell'anno) */
  divisioni?: Divisione[];
}

/** Il vincitore `da` offre al parente `a` metà del contratto `impegno`. */
export interface Divisione { impegno: number; da: number; a: number; q: number }

/**
 * Voci di mercato (con la riforma delle gabelle): i mercanti della città seguono gli affari del signore con le piazze, e
 * ne tengono conto quando pagano il commerzio. Punti di tolleranza che si sommano a quelli del grano venduto, per
 * l'anno: positivi rendono le stesse gabelle più leggere, negativi più pesanti. Il consigliere di corte non li conosce.
 */
export const VOCI_MERCANTI = {
  /** il primo contratto vinto alla fiera, e ciascuno dei seguenti */
  vinto: 10,
  vintoAltro: 5,
  vintoMax: 20,
  /** alla fiera (con la quota pagata) senza vincere nulla */
  nulla: -10,
  /** carovana arrivata intera e puntuale; in ritardo o con merce perduta */
  consegna: 10,
  incidente: -5,
  /** merce promessa e non spedita (penale) */
  mancato: -10,
  /** vino annacquato o console comprato, scoperti */
  scandalo: -15,
} as const;

/** Aggiunge una voce di mercato per il signore i (solo con la riforma delle gabelle). */
export function voceMercanti(g: Game, i: number, punti: number): void {
  const p = g.state.players[i];
  if (p.fiducia === undefined || !punti) return;
  p.vociMercanti = (p.vociMercanti ?? 0) + punti;
}

/** Il signore è escluso dalla fiera dell'anno q. */
export const excluded = (st: FieraState, i: number, q: number) => (st.esclusi?.[i] ?? -1) >= q;
const exclude = (st: FieraState, players: number, i: number, until: number) => {
  (st.esclusi ??= Array.from({ length: players }, () => -1))[i] = Math.max(st.esclusi[i] ?? -1, until);
};

/** Notizie della fiera per un signore. */
export type FieraDispatch =
  | { k: 'fieraAperta'; q: number; n: number }
  /** soci: gli altri signori con cui si divide la commessa (stesso prezzo e stesso prestigio) */
  | { k: 'fieraVinta'; c: Contratto; price: number; entro: number; rivali: number; soci?: number[] }
  | { k: 'fieraPersa'; c: Contratto; price: number; winner: number; soci?: number[]; winPrice: number }
  | { k: 'fieraRifiutata'; c: Contratto; price: number }
  | { k: 'fieraSpedita'; c: Contratto; qty: number; arrive: number }
  | { k: 'fieraPagata'; c: Contratto; qty: number; perse: number; gain: number; ritardo: boolean; evento?: EventoViaggio; prestigio: number; pedaggio?: { a: number; f: FactionId; scudi: number } }
  /** al campione di una potenza: il pedaggio di una carovana passata per le sue strade */
  | { k: 'pedaggioRiscosso'; da: number; f: FactionId; scudi: number; piazza: PiazzaId }
  | { k: 'fieraMancata'; c: Contratto; manca: number; penale: number; prestigio: number }
  /** il vino annacquato è stato scoperto alla consegna */
  | { k: 'vinoScoperto'; c: Contratto; multa: number; prestigio: number; fino: number }
  /** il console comprato: si è saputo, o ha fatto il suo lavoro */
  | { k: 'consoleScoperto'; c: Contratto; prestigio: number; fino: number }
  | { k: 'consoleFatto'; c: Contratto }
  /** Dinastia: un parente offre di dividere il contratto; la divisione accettata o rifiutata */
  | { k: 'divisioneOfferta'; c: Contratto; da: number; qty: number }
  | { k: 'divisioneFatta'; c: Contratto; con: number; qty: number; entro: number; rimborso?: number }
  | { k: 'divisioneRifiutata'; c: Contratto; da: number };

/** Ciò che la fiera chiede alle regole dell'espansione. */
export interface FairCtx {
  g: Game;
  st: FieraState;
  rnd: () => number;
  /** varia il prestigio del signore i; ritorna la variazione effettiva */
  prestige(i: number, delta: number): number;
  tell(i: number, d: FieraDispatch): void;
  note(i: number, kind: string, data: Record<string, number>): void;
}

/**
 * Chi bandisce la fiera. Dal committente si intuisce che cosa chiederà: `tavola` è la probabilità che un
 * contratto sia di un bene della tavola (vino, olio, sale; gli altri sono d'arredo: panni, ferro, lana). Il testo non lo
 * dice: lo lascia capire.
 */
export const PROMOTORI: readonly { chi: string; perche: string; tavola: number }[] = [
  { chi: 'i mercanti di Palermo e di Messina', perche: "che riempiono di botti e di orci le navi in partenza per l'Africa", tavola: 0.75 },
  { chi: 'gli abati di Montecassino', perche: 'per i monasteri che dipendono da loro, da Capua alla Marsica, e per le mense dei pellegrini', tavola: 0.7 },
  { chi: 'gli osti e i vinai della via Francigena', perche: 'che a ogni tappa sfamano e dissetano i pellegrini diretti a Roma', tavola: 0.8 },
  { chi: 'i consoli di Genova e di Pisa', perche: 'che caricano le loro navi di ogni mercanzia', tavola: 0.5 },
  { chi: 'i mercanti di Venezia', perche: 'che comprano di tutto per rivenderlo oltremare', tavola: 0.5 },
  { chi: 'i maestri comacini', perche: 'che innalzano cattedrali e palazzi in tutto il regno', tavola: 0.25 },
  { chi: 'gli armaioli e i tessitori di Pavia', perche: 'che vestono e armano la corte del re', tavola: 0.2 },
  { chi: "i mercanti del Corno d'Oro", perche: "venuti da Costantinopoli in cerca di panni, di ferro e di lana", tavola: 0.3 },
];

/**
 * Il bene di un contratto, fra quelli di una classe (o fra i beni dei campi, `campi`): ognuno pesa quanti signori in
 * gioco lo producono (`feudi`), così i mercanti chiedono quello che il regno fa. Senza feudi, o se nessuno produce la
 * classe, tutti i beni pesano uguale.
 */
export function beneDelContratto(r: number, scelta: Classe | 'campi', feudi?: readonly number[]): Merce {
  const tra = scelta === 'campi' ? MERCI.filter(daiCampi) : merciDi(scelta);
  const peso = (m: Merce) => (feudi ?? []).filter(f => beniDi(f).campo === m || beniDi(f).officina === m).length;
  const tot = tra.reduce((a, m) => a + peso(m), 0);
  const w = (m: Merce) => (tot ? peso(m) : 1), somma = tot || tra.length;
  let x = r * somma;
  for (const m of tra) {
    x -= w(m);
    if (x < 0) return m;
  }
  return tra[tra.length - 1];
}
/** Chi bandisce la fiera dell'anno q: fisso per l'anno (non tocca il caso dell'espansione). */
export function promotoriDi(q: number): number {
  return Math.floor(new Mulberry32(((q + 1) * 2246822519) ^ 0xf1e7).next() * PROMOTORI.length);
}

const between = (rnd: () => number, [a, b]: readonly [number, number], step = 1) => a + step * Math.floor((rnd() * (b - a + step)) / step);

/** Probabilità che un contratto della fiera sia di ciascun bene, sapendo chi l'ha bandita e i feudi in gioco (come makeFair, senza la prima fiera). */
export function probBeni(promotori: number, feudi?: readonly number[]): Record<Merce, number> {
  const out = Object.fromEntries(MERCI.map(m => [m, 0])) as Record<Merce, number>, share = PROMOTORI[promotori].tavola;
  for (const [k, pk] of [['tavola', share], ['arredo', 1 - share]] as const) {
    // beneDelContratto pesa i beni della classe: si campiona il suo intervallo a passi fitti
    const passi = 60;
    for (let i = 0; i < passi; i++) out[beneDelContratto((i + 0.5) / passi, k, feudi)] += pk / passi;
  }
  return out;
}

/**
 * I dieci contratti di una fiera, sorteggiati con il caso dell'espansione.
 * Alla prima fiera i contratti in posizione pari sono di un bene dei campi:
 * ogni quota ne vede almeno la metà, perché i beni delle officine chiedono
 * officine che all'inizio quasi nessuno ha. `feudi`: i feudi dei signori in
 * gioco, che decidono quali beni si chiedono (beneDelContratto).
 */
export function makeFair(rnd: () => number, q: number, nextId: () => number, players: number, feudi?: readonly number[]): Fiera {
  const contratti: Contratto[] = [], promotori = promotoriDi(q), share = PROMOTORI[promotori].tavola;
  const add = (fascia: 0 | 1 | 2, f: { qty: readonly [number, number]; base: readonly [number, number]; tempo: number }, speciale = false) => {
    const piazza = speciale && rnd() < 0.5 ? 'costantinopoli' : PIAZZE[Math.floor(rnd() * PIAZZE.length)].id;
    // tavola o arredo, secondo chi ha bandito la fiera; poi il bene, secondo chi lo produce
    const classe: Classe = rnd() < share ? 'tavola' : 'arredo', r = rnd();
    // alla prima fiera quasi nessuno ha officine: un contratto su due (in ogni quota) è di un bene dei campi
    const good: Merce = beneDelContratto(r, q === FIERA_DAL && contratti.length % 2 === 0 ? 'campi' : classe, feudi);
    contratti.push({
      id: nextId(), idx: contratti.length, fascia, ...(speciale ? { speciale } : {}),
      good, qty: between(rnd, f.qty, 10), piazza,
      base: Math.round(between(rnd, f.base) * PREZZO_MERCE[good]), tempo: f.tempo, chi: Math.floor(rnd() * 2),
    });
  };
  FASCE.forEach((f, i) => { for (let k = 0; k < f.n; k++) add(i as 0 | 1 | 2, f); });
  add(2, SPECIALE, true);
  return { q, contratti, quote: Array.from({ length: players }, () => -1), offerte: [], promotori };
}

/** Valore medio (al prezzo base) dei contratti che una quota fa vedere: si conosce prima di pagare. */
export function quotaValue(tier: number): number {
  const mid = (r: readonly [number, number]) => (r[0] + r[1]) / 2;
  const all = [...FASCE.flatMap(x => Array.from({ length: x.n }, () => x)), SPECIALE];
  return Math.round(all.slice(0, QUOTE[tier].n).reduce((a, x) => a + mid(x.qty) * mid(x.base), 0));
}

export const fairOpen = (st: FieraState, q: number) => (st.fiera?.q === q ? st.fiera : null);
/** Contratti che il signore i vede alla fiera dell'anno. */
/** La fiera dell'anno per il signore di turno: annullata se ha la peste in città. */
export const fairNow = (g: Game, st: FieraState) => (pesteCitta(g.player, g.state.q) ? null : fairOpen(st, g.state.q));

export function visibleTo(f: Fiera, i: number): Contratto[] {
  const t = f.quote[i] ?? -1;
  return t < 0 ? [] : f.contratti.slice(0, QUOTE[t].n);
}
export const bidOf = (f: Fiera, i: number, contract: number) => f.offerte.find(o => o.player === i && o.contract === contract);

const fairPhase = (g: Game): ActionResult | null => {
  const k = g.state.phase.kind;
  return k === 'signori' || k === 'investimenti' ? null : { ok: false, reason: 'la fiera è aperta fra signori e nei dispendimenti' };
};

const FIERA_ANNULLATA = 'c\'è la peste in città, e la fiera è annullata';
const fieraChiusa = (g: Game): ActionResult | null => fairPhase(g) ?? (pesteCitta(g.player, g.state.q) ? { ok: false, reason: FIERA_ANNULLATA } : null);

/** Entra alla fiera con la quota `tier` (o sale a una quota più alta pagando la differenza). */
export function joinFair(c: FairCtx, tier: number): ActionResult & { fee?: number } {
  const { g, st } = c, me = g.state.current, p = g.player;
  const no = vietato(p, 'fiera') ? { ok: false as const, reason: vietato(p, 'fiera')! } : fieraChiusa(g);
  if (no) return no;
  const f = fairOpen(st, g.state.q);
  if (!f) return { ok: false, reason: `la prossima fiera si tiene nel ${900 + nextFair(g.state.q)}` };
  if (excluded(st, me, f.q)) return { ok: false, reason: `i mercanti forestieri non vi vogliono alla fiera fino al ${900 + st.esclusi![me]}` };
  if (!Number.isInteger(tier) || tier < 0 || tier >= QUOTE.length) return { ok: false, reason: 'quota non valida' };
  const had = f.quote[me] ?? -1;
  if (tier <= had) return { ok: false, reason: 'avete già questa quota' };
  const fee = QUOTE[tier].fee - (had >= 0 ? QUOTE[had].fee : 0);
  if (p.scudi - fee < -p.credito) return { ok: false, reason: 'tesoro e credito insufficienti' };
  p.scudi -= fee;
  f.quote[me] = tier;
  c.note(me, 'fairJoin', { tier, fee });
  return { ok: true, fee };
}

/** Offre (o cambia l'offerta) per un contratto; prezzo 0 ritira l'offerta. */
export function placeBid(c: FairCtx, contract: number, price: number): ActionResult {
  const { g, st } = c, me = g.state.current;
  const no = vietato(g.player, 'fiera') ? { ok: false as const, reason: vietato(g.player, 'fiera')! } : fieraChiusa(g);
  if (no) return no;
  const f = fairOpen(st, g.state.q);
  if (!f) return { ok: false, reason: 'non è anno di fiera' };
  const k = visibleTo(f, me).find(x => x.id === contract);
  if (!k) return { ok: false, reason: 'contratto non disponibile alla vostra quota' };
  f.offerte = f.offerte.filter(o => !(o.player === me && o.contract === contract));
  if (price === 0) return { ok: true };
  const max = Math.floor(k.base * OFFERTA_MAX);
  if (!Number.isInteger(price) || price < 1 || price > max) return { ok: false, reason: `prezzo fra 1 e ${max} scudi l'unità` };
  f.offerte.push({ player: me, contract, price });
  return { ok: true };
}

/** Compra il console per un contratto visibile: lo si vince al prezzo base, a meno che si sappia. */
export function bribeConsole(c: FairCtx, contract: number): ActionResult {
  const { g, st } = c, me = g.state.current, p = g.player;
  const no = fieraChiusa(g);
  if (no) return no;
  const f = fairOpen(st, g.state.q);
  if (!f) return { ok: false, reason: 'si compra il console nell\'anno della fiera' };
  const k = visibleTo(f, me).find(x => x.id === contract);
  if (!k) return { ok: false, reason: 'scegliete un contratto che vedete alla fiera' };
  if (f.console?.some(x => x.contract === contract)) return { ok: false, reason: 'per quel contratto il console è già stato comprato da altri' };
  if (p.scudi - CONSOLE_COSTO < -p.credito) return { ok: false, reason: 'tesoro e credito insufficienti' };
  p.scudi -= CONSOLE_COSTO;
  (f.console ??= []).push({ player: me, contract });
  return { ok: true };
}

/** Punteggio di un'offerta: 90% convenienza del prezzo (rispetto all'offerta più bassa), 10% prestigio. */
export const bidScore = (price: number, minPrice: number, prestigio: number) => PESO_PREZZO * (minPrice / price) + PESO_PRESTIGIO * (prestigio / 100);
/** Probabilità che i mercanti accettino un prezzo sopra il base. */
export const acceptAbove = (price: number, base: number) => (price <= base ? 1 : Math.max(0, SOPRA_BASE * (1 - (price - base) / (base * (OFFERTA_MAX - 1)))));

/**
 * Chiusura della fiera, alla fine dell'anno: ogni contratto va all'offerta con
 * il punteggio più alto che i mercanti accettano. Ritorna gli impegni nuovi.
 */
export function resolveFair(c: FairCtx, nextId: () => number): Impegno[] {
  const { g, st, rnd } = c, f = st.fiera;
  if (!f || f.q !== g.state.q) return [];
  const ps = g.state.players, out: Impegno[] = [];
  for (const k of f.contratti) {
    let bids = f.offerte.filter(o => o.contract === k.id && ps[o.player].caduto === undefined);
    // il console comprato: si sa (escluso dalla gara e dalle fiere seguenti), o il contratto è suo al prezzo base
    let fixed: Offerta | null = null;
    const bribe = f.console?.find(x => x.contract === k.id && ps[x.player].caduto === undefined);
    if (bribe) {
      if (rnd() < CONSOLE_SCANDALO) {
        const fino = f.q + CONSOLE_ESCLUSO * FIERA_OGNI;
        exclude(st, ps.length, bribe.player, fino);
        c.tell(bribe.player, { k: 'consoleScoperto', c: k, prestigio: c.prestige(bribe.player, PRESTIGIO_FIERA.console), fino });
        c.note(bribe.player, 'consoleCaught', { fino: 900 + fino });
        voceMercanti(g, bribe.player, VOCI_MERCANTI.scandalo);
        bids = bids.filter(b => b.player !== bribe.player);
      } else {
        fixed = { player: bribe.player, contract: k.id, price: k.base };
        bids = [fixed, ...bids.filter(b => b.player !== bribe.player)];
        c.tell(bribe.player, { k: 'consoleFatto', c: k });
      }
    }
    if (!bids.length) continue;
    const min = Math.min(...bids.map(b => b.price));
    const pr = (b: Offerta) => st.prestigio[b.player] ?? 0;
    const ranked = bids.map(b => ({ b, s: bidScore(b.price, min, pr(b)), t: rnd() })).sort((a, b) => b.s - a.s || a.t - b.t);
    // a parità di prezzo e di prestigio la commessa si divide fra quelli che i mercanti accettano
    let wins: Offerta[] = fixed ? [fixed] : [];
    const refused = new Set<Offerta>();
    for (let i = 0; i < ranked.length && !wins.length;) {
      const head = ranked[i].b;
      const tied = ranked.slice(i).map(x => x.b).filter(b => b.price === head.price && pr(b) === pr(head));
      i += tied.length;
      for (const b of tied) {
        if (rnd() < acceptAbove(b.price, k.base)) wins.push(b);
        else { refused.add(b); c.tell(b.player, { k: 'fieraRifiutata', c: k, price: b.price }); }
      }
    }
    if (!wins.length) continue;
    const share: Contratto = wins.length > 1 ? { ...k, qty: Math.ceil(k.qty / wins.length) } : k;
    const soci = wins.map(w => w.player);
    // Dinastia: conteso solo fra parenti, il contratto si potrà dividere con chi gioca dopo il vincitore
    const others = bids.filter(b => !wins.includes(b)).map(b => b.player);
    const kin = wins.length === 1 && others.length && others.every(j => g.parenti(wins[0].player, j)) ? [...new Set(others.filter(j => g.insieme || j > wins[0].player))] : [];
    for (const win of wins) {
      const imp: Impegno = { id: nextId(), player: win.player, c: share === k ? k : { ...share }, price: win.price, entro: f.q + k.tempo, ...(kin.length ? { divisibile: kin } : {}) };
      out.push(imp);
      c.tell(win.player, { k: 'fieraVinta', c: share, price: win.price, entro: imp.entro, rivali: bids.length - wins.length, soci: soci.filter(x => x !== win.player) });
      c.note(win.player, 'fairWin', { good: MERCI.indexOf(k.good), qty: share.qty, price: win.price, piazza: PIAZZE.findIndex(x => x.id === k.piazza), speciale: k.speciale ? 1 : 0, diviso: wins.length });
    }
    for (const b of bids) if (!wins.includes(b) && !refused.has(b)) c.tell(b.player, { k: 'fieraPersa', c: k, price: b.price, winner: wins[0].player, soci: soci.slice(1), winPrice: wins[0].price });
  }
  st.impegni.push(...out);
  // le voci della fiera: chi ha vinto qualcosa e chi, entrato alla fiera, torna a mani vuote
  f.quote.forEach((quota, i) => {
    if (quota < 0 || ps[i].caduto !== undefined) return;
    const vinti = out.filter(x => x.player === i).length;
    voceMercanti(g, i, vinti ? Math.min(VOCI_MERCANTI.vintoMax, VOCI_MERCANTI.vinto + (vinti - 1) * VOCI_MERCANTI.vintoAltro) : VOCI_MERCANTI.nulla);
  });
  st.fiera = undefined;
  return out;
}

export const impegniOf = (st: FieraState, i: number) => st.impegni.filter(x => x.player === i);
/** Merce promessa e non ancora spedita, per merce. */
export const promised = (st: FieraState, i: number, good: Merce) => impegniOf(st, i).filter(x => !x.spedito && x.c.good === good).reduce((a, x) => a + x.c.qty, 0);

/** Merce impegnata con i mercanti forestieri: promessa nei contratti vinti e offerta alla fiera aperta. */
export function committed(st: FieraState, i: number, good: Merce): number {
  const f = st.fiera;
  const bids = f ? f.offerte.filter(o => o.player === i).reduce((a, o) => {
    const k = f.contratti.find(x => x.id === o.contract);
    return a + (k?.good === good ? k.qty : 0);
  }, 0) : 0;
  return promised(st, i, good) + bids;
}

/** Spedisce la merce di un contratto verso la piazza (una carovana sola: quello che parte è la consegna). */
export function ship(c: FairCtx, id: number, qty: number, auto = false): ActionResult {
  const { g, st, rnd } = c, me = g.state.current;
  if (!auto) {
    const no = fairPhase(g);
    if (no) return no;
  }
  const imp = st.impegni.find(x => x.id === id && x.player === me);
  if (!imp) return { ok: false, reason: 'contratto inesistente' };
  if (imp.spedito) return { ok: false, reason: 'la carovana è già partita' };
  const cant = st.cantine[me];
  if (!Number.isInteger(qty) || qty < 1 || qty > imp.c.qty) return { ok: false, reason: `si spediscono da 1 a ${imp.c.qty} unità` };
  if (qty > cant[imp.c.good]) return { ok: false, reason: 'non avete tanta merce in magazzino' };
  cant[imp.c.good] -= qty;
  // spedito tutto da sé: niente più divisione con il parente
  delete imp.divisibile;
  const previsti = travelYears(g.player.feudo, { piazza: imp.c.piazza }, conStrade(g.player));
  const v = rollJourney(rnd, previsti, qty);
  const watered = imp.c.good === 'vino' && (st.annacqua?.[me] ?? -1) >= g.state.q;
  imp.spedito = { q: g.state.q, qty, arrive: g.state.q + v.anni, previsti, perse: v.perse, ...(v.evento ? { evento: v.evento } : {}), ...(watered ? { annacquato: true } : {}) };
  if (auto) c.tell(me, { k: 'fieraSpedita', c: imp.c, qty, arrive: imp.spedito.arrive });
  c.note(me, 'fairShip', { good: MERCI.indexOf(imp.c.good), qty, piazza: PIAZZE.findIndex(x => x.id === imp.c.piazza), arrive: 900 + imp.spedito.arrive });
  if (qty < imp.c.qty) {
    const multa = shortfall(c, imp, imp.c.qty - qty, PRESTIGIO_FIERA.parziale);
    if (g.insieme) imp.spedito.multa = multa;
  }
  return { ok: true };
}

// ---------------------------------------------------------------- Dinastia: divisione fra parenti

/** Contratti del signore di turno che può ancora offrire di dividere (solo nel primo anno dopo la fiera). */
export const divisibili = (st: FieraState, g: Game) =>
  impegniOf(st, g.state.current).filter(x => x.divisibile?.length && !x.spedito && g.state.q === x.entro - x.c.tempo + 1);
/** Divisioni offerte al signore i. */
export const divisioniA = (st: FieraState, i: number) => (st.divisioni ?? []).filter(x => x.a === i);
/** Parte di ciascuno: metà, arrotondata per eccesso come nelle parità. */
export const metaDi = (qty: number) => Math.ceil(qty / 2);

/**
 * Il vincitore offre metà del contratto al parente `to` (o lo tiene, con to = null).
 * `accetta` decide per un parente guidato dal computer; per un giocatore l'offerta attende il suo turno.
 */
export function offerSplit(c: FairCtx, id: number, to: number | null, accetta?: (d: Divisione, imp: Impegno) => boolean): ActionResult & { answered?: boolean; accepted?: boolean } {
  const { g, st } = c, me = g.state.current;
  const imp = divisibili(st, g).find(x => x.id === id);
  if (!imp) return { ok: false, reason: 'nessun contratto da dividere' };
  if (to === null) {
    delete imp.divisibile;
    return { ok: true };
  }
  if (!imp.divisibile!.includes(to) || g.state.players[to].caduto !== undefined || !g.parenti(me, to)) return { ok: false, reason: 'si divide solo con un parente che aveva chiesto il contratto' };
  delete imp.divisibile;
  const d: Divisione = { impegno: imp.id, da: me, a: to, q: g.state.q };
  // tutti insieme: il parente risponde l'anno dopo, il vincitore lo legge l'anno dopo ancora e spedisce allora
  if (g.insieme && !accetta) imp.entro = Math.max(imp.entro, g.state.q + 2);
  if (accetta) {
    settleSplit(c, d, accetta(d, imp));
    return { ok: true, answered: true, accepted: st.impegni.some(x => x.player === to && x.c.id === imp.c.id) };
  }
  (st.divisioni ??= []).push(d);
  c.tell(to, { k: 'divisioneOfferta', c: imp.c, da: me, qty: metaDi(imp.c.qty) });
  return { ok: true, answered: false };
}

/** Il parente risponde all'offerta di divisione. */
export function answerSplit(c: FairCtx, impegno: number, yes: boolean): ActionResult {
  const { g, st } = c, me = g.state.current;
  const d = divisioniA(st, me).find(x => x.impegno === impegno);
  if (!d) return { ok: false, reason: 'nessuna offerta di divisione' };
  settleSplit(c, d, yes);
  return { ok: true };
}

function settleSplit(c: FairCtx, d: Divisione, yes: boolean): void {
  const { g, st } = c;
  st.divisioni = (st.divisioni ?? []).filter(x => x !== d);
  const imp = st.impegni.find(x => x.id === d.impegno);
  // la carovana del vincitore è già partita, o l'anno è finito (tutti insieme: quello dopo): non c'è più nulla da dividere.
  // Tutti insieme il vincitore, in attesa della risposta, può aver già spedito la sua metà: si divide quel che resta
  const mezza = !!g.insieme && !!imp?.spedito && imp.spedito.qty <= metaDi(imp.c.qty);
  if (!imp || (imp.spedito && !mezza) || (g.state.q !== d.q && !(g.insieme && g.state.q === d.q + 1))) return;
  if (!yes) {
    c.tell(d.da, { k: 'divisioneRifiutata', c: imp.c, da: d.a });
    return;
  }
  const qty = metaDi(imp.c.qty);
  imp.c = { ...imp.c, qty };
  // la penale pagata per la metà che ora spedisce il parente torna al vincitore
  const rimborso = rimborsaDivisione(g.state.players, st.prestigio, imp);
  // tutti insieme le copie numerano ciascuna per conto suo (nextId è già scostato per ogni copia)
  const mine: Impegno = { id: g.insieme ? st.nextId++ : Math.max(0, ...st.impegni.map(x => x.id)) + 1, player: d.a, c: { ...imp.c }, price: imp.price, entro: imp.entro };
  st.impegni.push(mine);
  c.tell(d.da, { k: 'divisioneFatta', c: imp.c, con: d.a, qty, entro: imp.entro, ...(rimborso ? { rimborso } : {}) });
  c.tell(d.a, { k: 'divisioneFatta', c: mine.c, con: d.da, qty, entro: mine.entro });
  c.note(d.da, 'fairSplit', { qty, other: d.a, gave: 1 });
  c.note(d.a, 'fairSplit', { qty, other: d.da, gave: 0 });
}

/** Fine dell'anno: le offerte di divisione senza risposta decadono. */
export const expireSplits = (st: FieraState, q: number) => {
  if (st.divisioni) st.divisioni = st.divisioni.filter(x => x.q > q);
};

/** Prestigio di una consegna intera e puntuale. */
export const deliveryPrestige = (k: Contratto) => PRESTIGIO_FIERA.consegna[k.speciale ? 3 : k.fascia];

/** Penale per la merce non spedita. */
export const penaltyOf = (imp: Impegno, manca: number) => INT(manca * imp.price * PENALE);
/**
 * Tutti insieme: il vincitore aveva già spedito una parte, pagando la penale sul resto (`spedito.multa`); diviso il contratto
 * (`imp.c.qty` è ormai la sua metà) gli torna la penale della merce che spedisce il parente, e con la sua metà intera il
 * prestigio perduto e la voce dei mercanti. Ritorna gli scudi resi.
 */
export function rimborsaDivisione(ps: GameState['players'], prestigio: number[], imp: Impegno): number {
  const s = imp.spedito, m = s?.multa;
  if (!s || !m) return 0;
  delete s.multa;
  const resta = Math.max(0, imp.c.qty - s.qty), scudi = Math.max(0, m.penale - penaltyOf(imp, resta)), p = ps[imp.player];
  p.scudi += scudi;
  if (!resta) {
    prestigio[imp.player] = Math.round(((prestigio[imp.player] ?? 0) - m.prestigio) * 10) / 10;
    if (p.fiducia !== undefined) p.vociMercanti = (p.vociMercanti ?? 0) - VOCI_MERCANTI.mancato;
  }
  return scudi;
}

/** Merce promessa e non spedita: penale e prestigio perduto. */
function shortfall(c: FairCtx, imp: Impegno, manca: number, delta: number): { penale: number; prestigio: number } {
  const me = imp.player, penale = penaltyOf(imp, manca);
  c.g.state.players[me].scudi -= penale;
  const prestigio = c.prestige(me, delta);
  c.tell(me, { k: 'fieraMancata', c: imp.c, manca, penale, prestigio });
  c.note(me, 'fairFail', { good: MERCI.indexOf(imp.c.good), manca, penale });
  voceMercanti(c.g, me, VOCI_MERCANTI.mancato);
  return { penale, prestigio };
}

/**
 * Fine anno del signore di turno: alla scadenza parte da sola la carovana con
 * quello che c'è in magazzino; chi non ha nulla paga la penale. La merce non
 * spedita costa la penale anche a chi ne spedisce solo una parte.
 */
export function deadlines(c: FairCtx): void {
  const { g, st } = c, me = g.state.current;
  for (const imp of impegniOf(st, me).filter(x => !x.spedito && x.entro <= g.state.q)) {
    const have = Math.min(imp.c.qty, st.cantine[me][imp.c.good]);
    if (have > 0) ship(c, imp.id, have, true);
    else {
      shortfall(c, imp, imp.c.qty, PRESTIGIO_FIERA.mancato);
      st.impegni = st.impegni.filter(x => x !== imp);
    }
  }
}

/**
 * Il mercante diventa guerriero: i contratti ancora da spedire partono subito con quello che c'è in magazzino, gli altri pagano
 * la penale; le offerte alla fiera aperta si ritirano. Ritorna quanti contratti sono partiti e quanti mancati.
 */
export function chiudiImpegni(c: FairCtx): { spediti: number; mancati: number } {
  const { g, st } = c, me = g.state.current;
  let spediti = 0, mancati = 0;
  for (const imp of impegniOf(st, me).filter(x => !x.spedito)) {
    const have = Math.min(imp.c.qty, st.cantine[me][imp.c.good]);
    if (have > 0) {
      ship(c, imp.id, have, true);
      spediti++;
    } else {
      shortfall(c, imp, imp.c.qty, PRESTIGIO_FIERA.mancato);
      st.impegni = st.impegni.filter(x => x !== imp);
      mancati++;
    }
  }
  if (st.fiera) st.fiera.offerte = st.fiera.offerte.filter(o => o.player !== me);
  return { spediti, mancati };
}

/**
 * Il pedaggio (con le condotte): la carovana è passata per le strade di una potenza, e il suo campione (il signore che
 * ne ha il favore più alto, almeno amico) ne prende una parte. Non paga chi è amico della stessa potenza.
 */
function pedaggioDi(c: FairCtx, gain: number, piazza: PiazzaId): { a: number; f: FactionId; scudi: number } | null {
  const { g } = c, me = g.state.current, ps = g.state.players;
  if (!g.state.options.condotte || gain <= 0) return null;
  const f = STRADA_DI[piazza];
  if ((ps[me].favore?.[f] ?? 0) >= FAVORE_AMICO) return null;
  const a = campioneDi(ps, f, me);
  if (a === null) return null;
  const scudi = INT(gain * PEDAGGIO);
  if (scudi <= 0) return null;
  ps[me].scudi -= scudi;
  ps[a].scudi += scudi;
  c.tell(a, { k: 'pedaggioRiscosso', da: me, f, scudi, piazza });
  c.note(me, 'pedaggioPagato', { a, scudi });
  c.note(a, 'pedaggioRiscosso', { da: me, scudi });
  return { a, f, scudi };
}

/** Inizio del turno: le carovane arrivate alle piazze si fanno pagare. */
export function arrivals(c: FairCtx): void {
  const { g, st } = c, me = g.state.current, p = g.player;
  for (const imp of impegniOf(st, me).filter(x => x.spedito && x.spedito.arrive <= g.state.q)) {
    const s = imp.spedito!;
    st.impegni = st.impegni.filter(x => x !== imp);
    // vino annacquato: un mercante assaggia; niente pagamento, multa, prestigio perduto e fuori dalla fiera seguente
    if (s.annacquato && c.rnd() < ANNACQUATO_SCOPERTO) {
      const multa = INT((s.qty - s.perse) * imp.price * ANNACQUATO_MULTA);
      p.scudi -= multa;
      const fino = nextFair(g.state.q);
      exclude(st, g.state.players.length, me, fino);
      c.tell(me, { k: 'vinoScoperto', c: imp.c, multa, prestigio: c.prestige(me, PRESTIGIO_FIERA.annacquato), fino });
      c.note(me, 'wineCaught', { multa, fino: 900 + fino });
      voceMercanti(g, me, VOCI_MERCANTI.scandalo);
      continue;
    }
    const arrived = s.qty - s.perse, ritardo = late(s);
    const gain = INT(arrived * imp.price * (ritardo ? PAGA_RITARDO : 1));
    p.scudi += gain;
    const pedaggio = pedaggioDi(c, gain, imp.c.piazza);
    // consegna intera e puntuale: prestigio della fascia; ritardi e perdite lo tolgono (la consegna parziale l'ha già tolto)
    const delta = s.perse ? PRESTIGIO_FIERA.perdita : ritardo ? PRESTIGIO_FIERA.ritardo : s.qty === imp.c.qty ? deliveryPrestige(imp.c) : 0;
    const prestigio = delta ? c.prestige(me, delta) : 0;
    c.tell(me, { k: 'fieraPagata', c: imp.c, qty: s.qty, perse: s.perse, gain, ritardo, ...(s.evento ? { evento: s.evento } : {}), prestigio, ...(pedaggio ? { pedaggio } : {}) });
    c.note(me, 'fairPaid', { good: MERCI.indexOf(imp.c.good), qty: arrived, gain, piazza: PIAZZE.findIndex(x => x.id === imp.c.piazza) });
    // il contratto chiuso: bene se è arrivato tutto e in tempo, male se la carovana ha avuto qualche guaio
    voceMercanti(g, me, s.perse || ritardo ? VOCI_MERCANTI.incidente : VOCI_MERCANTI.consegna);
  }
}
