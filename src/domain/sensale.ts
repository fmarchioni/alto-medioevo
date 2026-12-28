/**
 * Il sensale di piazza (opzione `sensale`, con la riforma delle gabelle):
 * ogni anno si presenta al signore uno di tre esperti, sorteggiato. Assoldato
 * alle rendite per un compenso che raddoppia a ogni rango, alle rendite
 * dice se le gabelle in bozza sono basse, eque o inique per il popolo (bevere
 * e macina) e per i mercanti (commerzio). Il più caro sbaglia di meno.
 */
import {
  fiduciaOf, fiduciaTarget, LIVELLO_MIN, umoreOf, MOOD_DRIFT, nextFiducia, nextUmore, tolleranzaMercanti, tolleranzaServi, umoreTarget,
} from './gabelle';
import { bevereSicuro } from './gabelle';
import { INT } from './economy';
import { ha, PERSONAGGI } from './personaggi';
import { rankOf } from './rank';
import { RATE_SUM_CAP, yieldPerPoint, type Rates } from './strategy';
import { Mulberry32 } from './rng';
import type { Game } from './turn';
import type { ActionResult, Player } from './types';

export type SensaleId = 'baldo' | 'cecco' | 'taddeo';
export const SENSALI: Record<SensaleId, { name: string; err: number; cost: number }> = {
  baldo: { name: 'Baldo Orecchiofine', err: 5, cost: 100 },
  cecco: { name: 'Cecco il Mormoratore', err: 7, cost: 75 },
  taddeo: { name: 'Taddeo Linguasciolta', err: 10, cost: 50 },
};
export const SENSALE_IDS = Object.keys(SENSALI) as SensaleId[];
/**
 * Moltiplicatore del compenso per rango (messere, conte, duca, granduca, principe):
 * il compenso raddoppia a ogni passaggio di rango, non cresce con gli anni.
 */
export const SENSALE_RANK = [1, 2, 4, 8, 16] as const;

/** Donna Lusinga è amica di tutti i consiglieri: costano meno. */
export const scontoConsiglieri = (p?: Player) => (ha(p, 'lusinga') ? 1 - PERSONAGGI.lusinga.sconto : 1);

/** Sensale al servizio di un signore per l'anno q, con lo scarto (fisso per l'anno) delle sue stime. */
export interface SensaleHire {
  q: number;
  who: SensaleId;
  errU: number;
  errF: number;
  /**
   * Il giudizio lo dà il consigliere di corte (src/domain/consigliere.ts), che sta a palazzo e non in piazza: sa come
   * stavano popolo e mercanti a inizio anno, non che cosa è successo durante l'anno. 'anno': sente anche gli umori di
   * piazza di quest'anno (il capriccio, Ser Liutprando); 'passato': solo quelli dell'anno scorso (Maestro Gerberto).
   */
  palazzo?: 'anno' | 'passato';
}

/** Il sensale serve solo con la riforma delle gabelle (umore e fiducia nascosti) e con l'opzione. */
export const sensaleUseful = (g: Game, p: Player = g.player) => !!g.state.options.sensale && p.fiducia !== undefined;

/** Hash della partita per i sorteggi del sensale: ricaricando non cambiano. */
function seed(g: Game, ...salt: number[]): number {
  let h = 2166136261;
  for (const v of [...g.state.players.map(p => p.feudo * 31 + p.name.length), ...salt]) h = Math.imul(h ^ v, 16777619) >>> 0;
  return h;
}

/** Il sensale che si presenta quest'anno al signore `i`. */
export function sensaleOfTurn(g: Game, i = g.state.current): SensaleId {
  return SENSALE_IDS[Math.floor(new Mulberry32(seed(g, g.state.q, i, 0x5e75a1e)).next() * SENSALE_IDS.length)];
}

export const sensaleCost = (p: Player, who: SensaleId) => INT(SENSALI[who].cost * SENSALE_RANK[rankOf(p) - 1] * scontoConsiglieri(p));
const hireOf = (g: Game, i: number) => {
  const s = g.state.sensale?.[i];
  return s && s.q === g.state.q ? s : null;
};
export const hasSensale = (g: Game, i = g.state.current) => hireOf(g, i) !== null;
/** Il sensale di quest'anno: quello assoldato o quello che si presenta. */
export const sensaleNow = (g: Game, i = g.state.current): SensaleId => hireOf(g, i)?.who ?? sensaleOfTurn(g, i);

/** Si assolda per l'anno in corso, alle rendite, mentre si fissano le gabelle: il compenso si paga subito. */
export function hireSensale(g: Game): ActionResult {
  const p = g.player, me = g.state.current;
  if (g.state.phase.kind !== 'rendite') return { ok: false, reason: 'il sensale si assolda alle rendite' };
  if (!sensaleUseful(g)) return { ok: false, reason: "senza la riforma delle gabelle non c'è nulla da indovinare" };
  if (hasSensale(g)) return { ok: false, reason: "il sensale è già al vostro servizio quest'anno" };
  const who = sensaleOfTurn(g), cost = sensaleCost(p, who);
  if (p.scudi - cost < -p.credito) return { ok: false, reason: 'tesoro e credito insufficienti' };
  p.scudi -= cost;
  // lo scarto della stima è fisso per l'anno: muovendo i cursori non cambia idea
  const r = new Mulberry32(seed(g, g.state.q, me, 0x5a1e5));
  const err = () => Math.round((r.next() * 2 - 1) * SENSALI[who].err);
  (g.state.sensale ??= g.state.players.map(() => null))[me] = { q: g.state.q, who, errU: err(), errF: err() };
  g.note(me, { t: 'sensale', who, cost });
  return { ok: true };
}

export type Giudizio = 'bassa' | 'equa' | 'iniqua';

/**
 * Margine oltre il quale le gabelle sono "basse": anche se il sensale sbaglia
 * per eccesso del massimo e la deriva casuale dell'anno va tutta in peggio,
 * popolo e mercanti restano almeno contenti. Rivolte e fughe sono impossibili.
 * (Vale per il sensale di piazza; il consigliere, che non sa l'anno, può sbagliare di più.)
 */
export const sensaleSafe = (who: SensaleId) => SENSALI[who].err + MOOD_DRIFT;

/** Il giudizio sulle gabelle di un gruppo e l'avviso che l'anno prossimo sarà ancora scontento. */
export interface Verdetto {
  popolo: Giudizio;
  mercanti: Giudizio;
  /** l'umore del popolo resterà basso l'anno prossimo anche con queste gabelle (risale piano) */
  popoloAncora: boolean;
  mercantiAncora: boolean;
}

/**
 * Quel che chi giudica crede di sapere su popolo e mercanti, scarto compreso: dove tendono con certe gabelle (meta) e
 * dove saranno l'anno prossimo.
 *
 * - Il sensale di piazza sa tutto: umore di oggi, capriccio dell'anno, grano dato e venduto quest'anno.
 * - Il consigliere di corte conosce popolo e mercanti come erano a inizio anno, e non tiene conto di quel che è successo
 *   poi (grano dato o negato, feste, reliquie, leve): quello lo deve stimare il signore. Ser Liutprando sente il
 *   capriccio di quest'anno; Maestro Gerberto quello dell'anno scorso.
 */
interface Stima {
  u0: number;
  f0: number;
  metaU: (b: number, m: number) => number;
  metaF: (c: number) => number;
  nextU: (b: number, m: number) => number;
  nextF: (c: number) => number;
}
function stima(g: Game, s: SensaleHire): Stima {
  const p = g.player, sc = g.state.scalars;
  const domanda = sc.domandaAnno ?? sc.domanda;
  const ini = s.palazzo ? sc.inizio : undefined;
  const tu = ini ? 0 : tolleranzaServi(sc.nutrito ?? 0, domanda), tf = ini ? 0 : tolleranzaMercanti(sc.venduto ?? 0, domanda, p.vociMercanti);
  const u0 = ini ? ini.umore : umoreOf(p), f0 = ini ? ini.fiducia : fiduciaOf(p);
  const capU = ini && s.palazzo === 'passato' ? ini.capriccioU : (p.capriccioU ?? 0);
  const capF = ini && s.palazzo === 'passato' ? ini.capriccioF : (p.capriccioF ?? 0);
  const q = { ...p, umore: u0, fiducia: f0 };
  return {
    u0,
    f0,
    metaU: (b, m) => Math.round(umoreTarget(b, m, tu, q) + capU + s.errU),
    metaF: c => Math.round(fiduciaTarget(c, tf, q) + capF + s.errF),
    nextU: (b, m) => nextUmore({ ...q, rateBevere: b, rateMacina: m, capriccioU: capU }, tu) + s.errU,
    nextF: c => nextFiducia({ ...q, rateCommerzio: c, capriccioF: capF }, tf) + s.errF,
  };
}

/**
 * Giudizio sulle gabelle in bozza: guarda dove porteranno popolo
 * (bevere e macina) e mercanti (commerzio) se restano così, non dove saranno
 * l'anno prossimo. Umore e fiducia si muovono piano verso quel punto: con il
 * popolo infuriato nemmeno le gabelle a zero lo rendono contento in un anno, e
 * giudicarle "inique" non avrebbe senso.
 *
 * - iniqua: a lungo andare popolo o mercanti scenderanno sotto "buono";
 * - equa: resteranno contenti, ma con la stima sbagliata può ancora andar male;
 * - bassa: resteranno contenti comunque.
 *
 * A parte, l'avviso "ancora": secondo la sua stima l'anno prossimo saranno
 * ancora vicini o sotto "buono" (rivolte e fughe possibili), qualunque sia il
 * giudizio. Il sensale tiene conto del grano dato e venduto quest'anno; il consigliere no.
 */
export function sensaleVerdict(g: Game, r: { bevere: number; macina: number; commerzio: number }): Verdetto | null {
  const s = hireOf(g, g.state.current);
  if (!s || !sensaleUseful(g)) return null;
  const e = stima(g, s);
  const safe = sensaleSafe(s.who), buono = LIVELLO_MIN.buono;
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  const judge = (v: number): Giudizio => (v >= buono + safe ? 'bassa' : v >= buono ? 'equa' : 'iniqua');
  return {
    popolo: judge(clamp(e.metaU(r.bevere, r.macina))),
    mercanti: judge(clamp(e.metaF(r.commerzio))),
    popoloAncora: e.nextU(r.bevere, r.macina) < buono + safe,
    mercantiAncora: e.nextF(r.commerzio) < buono + safe,
  };
}

// ---------------------------------------------------------------- il consiglio

/**
 * I tre consigli sulle gabelle:
 * - mantenere: popolo e mercanti restano dove sono (al loro livello se contenti; se scontenti, non peggiorano);
 * - ideali: più rendita entro i limiti: a lungo andare restano almeno "buono" (se un gruppo è già scontento, per
 *   lui non si va oltre il mantenere);
 * - rapide: per migliorare l'umore: i contenti salgono a "ottimo", gli scontenti tornano a "buono" già l'anno prossimo
 *   (o tutto a zero se nemmeno così basta). Null se sono già tutti "ottimo";
 * - massimo: spremere il massimo al limite dell'iniquo: le gabelle più alte con cui l'anno prossimo popolo e mercanti
 *   sono ancora contenti (niente rivolte né fughe), anche se a lungo andare scontenterebbero; agli scontenti non si
 *   chiede di più (per loro vale il mantenere).
 * Il signore ci aggiunge del suo, se sa che l'anno è andato meglio o peggio di quel che il consigliere crede.
 */
export interface Consiglio {
  mantenere: Rates;
  ideali: Rates;
  rapide: Rates | null;
  massimo: Rates;
  /** chi è scontento (sotto "buono"): il popolo, i mercanti o entrambi */
  popolo: boolean;
  mercanti: boolean;
}

export function sensaleConsiglio(g: Game): Consiglio | null {
  const s = hireOf(g, g.state.current);
  const p = g.player, sc = g.state.scalars;
  if (!s || !sensaleUseful(g)) return null;
  const e = stima(g, s);
  const buono = LIVELLO_MIN.buono, ottimo = LIVELLO_MIN.ottimo;
  const y = yieldPerPoint(p, sc);
  /** bevere e macina più fruttuosi che rispettano `ok` (l'umore cala con entrambi: per ogni bevere, la macina più alta) */
  const popolo = (ok: (b: number, m: number) => boolean) => {
    let best = { bevere: 0, macina: 0 }, top = -1;
    for (let b = 0; b <= 99; b++) {
      if (!ok(b, 0)) break;
      // il bevere vero: il sensale non consiglia mai quello che rischia la rivolta all'incasso
      if (sc.bevereVero && b > bevereSicuro(p)) break;
      let m = 99;
      while (m > 0 && !ok(b, m)) m--;
      const v = y.bevere * b + y.macina * m;
      if (v > top + 1e-9 || (Math.abs(v - top) <= 1e-9 && b + m < best.bevere + best.macina)) (top = v), (best = { bevere: b, macina: m });
    }
    return best;
  };
  const commerzio = (ok: (c: number) => boolean) => {
    let c = 99;
    while (c > 0 && !ok(c)) c--;
    return c;
  };
  const cap = (r: Rates): Rates => {
    const over = r.bevere + r.macina + r.commerzio - RATE_SUM_CAP;
    return over > 0 ? { ...r, macina: Math.max(0, r.macina - over) } : r;
  };
  const tristeU = e.u0 < buono, tristeF = e.f0 < buono;
  // mantenere: i contenti al loro livello, gli scontenti senza peggiorare
  const soglia = (v: number) => (v >= ottimo ? ottimo : v >= buono ? buono : v);
  const pMant = popolo((b, m) => e.metaU(b, m) >= soglia(e.u0));
  const cMant = commerzio(c => e.metaF(c) >= soglia(e.f0));
  // più rendita: almeno "buono" a lungo andare; agli scontenti non si chiede di più
  const pRend = tristeU ? pMant : popolo((b, m) => e.metaU(b, m) >= buono);
  const cRend = tristeF ? cMant : commerzio(c => e.metaF(c) >= buono);
  // migliorare: gli scontenti contenti già l'anno prossimo, i contenti fino a "ottimo"
  const pMigl = tristeU
    ? popolo((b, m) => e.nextU(b, m) >= buono && e.metaU(b, m) >= buono)
    : e.u0 >= ottimo ? null : popolo((b, m) => e.metaU(b, m) >= ottimo);
  const cMigl = tristeF
    ? commerzio(c => e.nextF(c) >= buono && e.metaF(c) >= buono)
    : e.f0 >= ottimo ? null : commerzio(c => e.metaF(c) >= ottimo);
  // spremere: contenti ancora per un anno, al limite
  const pMax = tristeU ? pMant : popolo((b, m) => e.nextU(b, m) >= buono);
  const cMax = tristeF ? cMant : commerzio(c => e.nextF(c) >= buono);
  return {
    mantenere: cap({ ...pMant, commerzio: cMant }),
    massimo: cap({ ...pMax, commerzio: cMax }),
    ideali: cap({ ...pRend, commerzio: cRend }),
    rapide: pMigl || cMigl !== null ? cap({ ...(pMigl ?? pMant), commerzio: cMigl ?? cMant }) : null,
    popolo: tristeU,
    mercanti: tristeF,
  };
}
