/**
 * Fatti del reame: ogni anno, all'inizio del turno, in una delle città accade
 * un fatto notevole (piogge, cavallette, un'eredità, la visita del re...).
 * Si aggiunge agli imprevisti del listato, che restano tutti: il ciambellano
 * infedele è sempre l'imprevisto (il fatto del ciambellano non si sorteggia più).
 *
 * Quanti fatti per anno dipende da quanto il signore "teme la sorte": chi la
 * sfida ne vede di più.
 * - poco: due fatti l'anno (a signori diversi);
 * - normale: un fatto l'anno;
 * - molto: un anno su due, un fatto.
 * Chi ha avuto un fatto l'anno prima ha un terzo della probabilità di riaverlo.
 * La sorte dei fatti ha un generatore proprio salvato nella partita: la
 * sequenza RND del motore non cambia.
 */
import { PRICE_BAND } from './annate';
import { disgraziaSua } from './felloni';
import { pesoProfughi, pesteCitta } from './borghi';
import { INT } from './economy';
import { sorteMite } from './mite';
import { fattoKey, inPausa } from './ricorrenza';
import { fiduciaPrezzi, grainPrices } from './gabelle';
import { ACRI_PER_ACQUISTO, COSTS, MAX_ACRI, roomFor } from './investments';
import { wealthIndex } from './rank';
import { Mulberry32 } from './rng';
import type { AnnataKind, GameState, Player } from './types';

export type Sorte = 'poco' | 'normale' | 'molto';

export type FattoId =
  | 'piogge' | 'mulino' | 'immigrati' | 'eredita' | 'incendio' | 'cavallette'
  | 'ciambellano' | 'reliquia' | 'visitaRe' | 'mulinoGuasto' | 'muffa' | 'decima'
  // solo per mano di Baldaccio il Falsadenari (felloni.ts): non si sorteggia
  | 'moneteFalse';

export const FATTI: FattoId[] = [
  'piogge', 'mulino', 'immigrati', 'eredita', 'reliquia', 'visitaRe',
  'incendio', 'cavallette', 'ciambellano', 'mulinoGuasto', 'muffa', 'decima',
];

/** Scelte dei fatti che ne hanno; gli altri hanno effetto immediato. */
export const FATTO_OPTIONS: Partial<Record<FattoId, readonly string[]>> = {
  mulino: ['finanziare', 'rifiutare'],
  immigrati: ['accogliere', 'respingere'],
  incendio: ['ricostruire', 'attendere'],
  ciambellano: ['processare', 'occhio'],
  visitaRe: ['sontuosa', 'modesta'],
};

/** Fatti solo avversi, o con una scelta fra due mali: con l'inizio mite non arrivano nei primi anni. */
export const FATTI_AVVERSI: readonly FattoId[] = ['incendio', 'cavallette', 'mulinoGuasto', 'muffa', 'decima'];

/** Effetti che durano alcuni anni. */
export type EffettoKind = 'mulino' | 'reliquia' | 'ciambellano' | 'sdegno' | 'mulinoGuasto' | 'decima';
export interface Effetto {
  kind: EffettoKind;
  /** ultimo anno (q) in cui vale */
  until: number;
}

// ---------------------------------------------------------------- numeri

export let PIOGGE_BONUS = 0.2;
export let CAVALLETTE_LOSS = 0.2;
export let CAVALLETTE_PRICE = 0.2;
export let MULINO_BONUS = 0.1;
export let MULINO_YEARS = 5;
export let IMMIGRANT_FOOD = 3;
export let IMMIGRANT_SICK = 0.1;
export let RELIQUIA_YEARS = 5;
export let RELIQUIA_MOOD = 10;
export let CIAMBELLANO_BONUS = 0.05;
export let CIAMBELLANO_THEFT_CHANCE = 0.2;
export let CIAMBELLANO_YEARS = 10;
export let PROCESSO_COST = 500;
export let SDEGNO_MALUS = 0.05;
export let SDEGNO_YEARS = 5;
export let DECIMA = 0.05;
export let MUFFA = 0.2;
/**
 * L'incendio con la città (Game.spegniIncendio): INCENDIO_FOCOLAI focolai da spegnere con un clic. Ognuno spento toglie la sua parte
 * del danno, ma ne resta almeno INCENDIO_MIN. I bot li spengono tutti una volta su INCENDIO_BOT, le altre nessuno.
 */
export let INCENDIO_FOCOLAI = 4, INCENDIO_MIN = 0.2, INCENDIO_BOT = 3;

/**
 * Le cavallette con la città (Game.scacciaCavallette): CAVALLETTE_SCIAMI sciami sui campi da scacciare con un clic entro
 * CAVALLETTE_SECONDI. Come l'incendio: ognuno scacciato toglie la sua parte del danno (raccolto perso e rincaro), ne resta
 * almeno INCENDIO_MIN; i bot li scacciano tutti una volta su INCENDIO_BOT.
 */
export let CAVALLETTE_SCIAMI = 4, CAVALLETTE_SECONDI = 5;
export const dannoCavallette = (presi: number) => Math.max(INCENDIO_MIN, 1 - presi / CAVALLETTE_SCIAMI);
/**
 * Il ciambellano dei fatti del reame con la città (Game.inseguiCiambellanoFatto): fugge col denaro per la città come quello
 * dell'imprevisto. Preso, il denaro torna e resta la scelta (processarlo o chiudere un occhio); fuggito, il denaro è perduto e
 * lui non torna (nessuna scelta). I bot lo prendono una volta su CIAMBELLANO_FATTO_BOT.
 */
export let CIAMBELLANO_FATTO_BOT = 3;

/** La parte del danno che resta con `spenti` focolai spenti. */
export const dannoIncendio = (spenti: number) => Math.max(INCENDIO_MIN, 1 - spenti / INCENDIO_FOCOLAI);

/**
 * L'incendio ridotto: con dei focolai spenti l'edificio resta in piedi e si ripara (la parte `danno` della ricostruzione), o
 * brucia quella parte del grano che il fuoco si sarebbe preso.
 */
export function incendioRidotto(p: Player, spenti: number): FattoOutcome {
  const danno = dannoIncendio(spenti), out: FattoOutcome = { id: 'incendio', scudi: 0, servi: 0, grano: 0, danno, spenti };
  if (fireTarget(p) === 'grano') {
    const v = -INT(p.grano * MUFFA * danno);
    p.grano += v;
    out.grano = v;
  } else {
    const v = -INT(rebuildCost(p) * danno);
    p.scudi += v;
    out.scudi = v;
  }
  return out;
}

const share = (scudi: number, pct: number, min: number) => Math.max(min, INT(Math.max(0, scudi) * pct));
export const mulinoCost = (p: Player) => share(p.scudi, 0.1, 1000);
export const immigrantCount = (p: Player, r: number) => Math.max(1, INT(p.servi * (0.03 + 0.07 * r)));
export const visitCost = (p: Player) => share(p.scudi, 0.15, 1000);
export const theftAmount = (p: Player, r: number) => (p.scudi > 0 ? INT(p.scudi * (0.05 + 0.05 * r)) : 0);

/** Cosa brucia nell'incendio: un mercato, se ce n'è, altrimenti un opificio, altrimenti il grano. */
export const fireTarget = (p: Player): 'mercato' | 'opificio' | 'grano' => (p.mercato > 1 ? 'mercato' : p.opificio > 1 ? 'opificio' : 'grano');
export const rebuildCost = (p: Player) => {
  const t = fireTarget(p);
  return t === 'grano' ? 0 : COSTS[t] / 2;
};

// ---------------------------------------------------------------- stato

export interface FattiState {
  sorte: Sorte;
  /** stato del generatore dei fatti */
  rng: number;
  /** anno (q) a cui si riferiscono i bersagli */
  q: number;
  /** signori colpiti quest'anno, con il fatto che li attende (null: già avvenuto) */
  targets: number[];
  /** signori colpiti l'anno prima */
  last: number[];
}

export function initFatti(state: GameState, sorte: Sorte): FattiState {
  let h = 2166136261;
  for (const v of [...state.rngState, state.players.length, 0xfa77]) h = Math.imul(h ^ v, 16777619) >>> 0;
  return { sorte, rng: h, q: -1, targets: [], last: [] };
}

/** Sceglie i signori colpiti nell'anno q (una volta per anno). */
export function rollTargets(st: GameState, f: FattiState): void {
  if (f.q === st.q) return;
  const r = new Mulberry32(f.rng);
  f.last = f.q === st.q - 1 ? f.targets : [];
  const n = st.players.length;
  const count = f.sorte === 'molto' ? (r.next() < 0.5 ? 1 : 0) : f.sorte === 'normale' ? 1 : 2;
  const pool = [...Array(n).keys()];
  const targets: number[] = [];
  for (let k = 0; k < Math.min(count, n); k++) {
    const w = pool.map(i => (targets.includes(i) || st.players[i].caduto !== undefined ? 0 : f.last.includes(i) ? 1 / 3 : 1));
    let x = r.next() * w.reduce((a, b) => a + b, 0);
    const pick = pool.find(i => (x -= w[i]) < 0) ?? pool.find(i => w[i] > 0)!;
    targets.push(pick);
  }
  f.targets = targets;
  f.q = st.q;
  f.rng = r.getState()[0];
}

/**
 * Sceglie il fatto per il signore `who`: la decima colpisce più spesso chi è in testa. Con la ricorrenza
 * un fatto capitato a quel signore da meno di RICORRENZA_ANNI anni non torna; se non ne resta nessuno, null.
 */
export function pickFatto(st: GameState, f: FattiState, who: number): FattoId | null {
  const r = new Mulberry32(f.rng);
  const ps = st.players;
  const leader = ps.reduce((a, _, i) => (wealthIndex(ps[i]) > wealthIndex(ps[a]) ? i : a), 0);
  // il ciambellano resta solo fra gli imprevisti (il ciambellano infedele): niente doppione fra i fatti, col mazzo o senza (dal
  // 2026-12-11; prima, senza il mazzo, era un fatto con una scelta). Il suo peso è zero: il sorteggio consuma lo stesso numero
  const pausa = (id: FattoId) => !!st.options.ricorrenza && inPausa(ps[who], fattoKey(id), st.q);
  // il re d'Italia (Dinastia) non riceve la visita del re: il re è lui. Con la peste in città le porte sono chiuse: non entrano il re,
  // i pellegrini del santo e il mastro del mulino nuovo
  const chiuse = pesteCitta(ps[who], st.q);
  const escluso = (id: FattoId) => id === 'ciambellano' || (id === 'visitaRe' && st.dinastia?.re === who) || (chiuse && (id === 'visitaRe' || id === 'reliquia' || id === 'mulino'))
    || (sorteMite(st.options, st.q) && FATTI_AVVERSI.includes(id))
    // finché il suo fellone è in giro, la disgrazia non capita per caso
    || (id === 'incendio' && disgraziaSua(st, 'tizzone')) || (id === 'mulinoGuasto' && disgraziaSua(st, 'sabotto'));
  // i profughi vengono dai borghi in carestia (le richieste sono quelle del signore di turno)
  const borghi = who === st.current ? st.scalars.borghi : undefined;
  const w = FATTI.map((id): number => (pausa(id) || escluso(id) ? 0 : id === 'immigrati' && borghi ? pesoProfughi(ps[who], borghi, st.q) : id === 'decima' && ps.length > 1 && who === leader ? 3 : 1));
  const total = w.reduce((a, b) => a + b, 0);
  let x = r.next() * total;
  f.rng = r.getState()[0];
  if (!total) return null;
  return FATTI.find((_, i) => (x -= w[i]) < 0) ?? FATTI.filter((_, i) => w[i] > 0).slice(-1)[0];
}

/** Numero casuale dal generatore dei fatti (per l'entità degli effetti). */
export function fattiRandom(f: FattiState): number {
  const r = new Mulberry32(f.rng);
  const v = r.next();
  f.rng = r.getState()[0];
  return v;
}

// ---------------------------------------------------------------- effetti

export const effettiOf = (p: Player): Effetto[] => p.effetti ?? [];
export const hasEffetto = (p: Player, kind: EffettoKind) => effettiOf(p).some(e => e.kind === kind);

export function addEffetto(p: Player, kind: EffettoKind, until: number): void {
  p.effetti = [...effettiOf(p).filter(e => e.kind !== kind), { kind, until }];
}

export function expireEffetti(p: Player, q: number): void {
  if (p.effetti?.some(e => e.until < q)) p.effetti = p.effetti.filter(e => e.until >= q);
}

/** Moltiplicatore del raccolto per gli effetti in corso (mulino nuovo). */
export const fattiHarvestFactor = (p: Player) => (hasEffetto(p, 'mulino') ? 1 + MULINO_BONUS : 1);

/** Moltiplicatore della macina (mulino guasto quest'anno). */
export const fattiMacinaFactor = (p: Player) => (hasEffetto(p, 'mulinoGuasto') ? 0.5 : 1);

/** Moltiplicatore della rendita totale: ciambellano abile, sdegno del re. */
export function fattiIncomeFactor(p: Player): number {
  let k = 1;
  if (hasEffetto(p, 'ciambellano')) k += CIAMBELLANO_BONUS;
  if (hasEffetto(p, 'sdegno')) k -= SDEGNO_MALUS;
  return k;
}

/** Entrate dei pellegrini (reliquia): 1 scudo ogni 10 servi, niente con la peste in città. */
export const pilgrimIncome = (p: Player, q: number) => (hasEffetto(p, 'reliquia') && !pesteCitta(p, q) ? INT(p.servi / 10) : 0);

// ---------------------------------------------------------------- esito

export interface FattoOutcome {
  id: FattoId;
  /** il colpo di un fellone (src/domain/felloni.ts) */
  colpo?: import('./felloni').EsitoColpo;
  option?: string;
  /** il borgo vicino da cui vengono i profughi */
  da?: string;
  scudi: number;
  servi: number;
  grano: number;
  acri?: number;
  mercati?: number;
  opifici?: number;
  /** variazione del raccolto in vendita quest'anno */
  raccolto?: number;
  /** le piogge hanno fatto dell'anno un'annata abbondante */
  annata?: 'buona';
  prezzo?: number;
  umore?: number;
  prestigio?: number;
  effetto?: EffettoKind;
  /** il ciambellano ha rubato */
  furto?: number;
  /** l'incendio con la città, con dei focolai spenti: la parte del danno pieno che resta (INCENDIO_MIN..1) */
  danno?: number;
  /** e quanti focolai si sono spenti, su INCENDIO_FOCOLAI */
  spenti?: number;
  /** le cavallette con la città: quanti sciami si sono scacciati, su CAVALLETTE_SCIAMI (il danno ridotto sta in `danno`) */
  presi?: number;
  /** il ciambellano con la città: preso (il furto è tornato) o fuggito col denaro */
  preso?: boolean;
}

/** Un fatto può avere opzioni non praticabili (mancano scudi o grano). */
export function fattoOptionOk(p: Player, id: FattoId, opt: string): boolean {
  if (id === 'mulino' && opt === 'finanziare') return p.scudi - mulinoCost(p) >= -p.credito;
  if (id === 'immigrati' && opt === 'accogliere') return p.grano >= IMMIGRANT_FOOD * immigrantCount(p, 1);
  if (id === 'incendio' && opt === 'ricostruire') return p.scudi - rebuildCost(p) >= -p.credito;
  if (id === 'visitaRe' && opt === 'sontuosa') return p.scudi >= visitCost(p);
  return true;
}

/**
 * Piogge abbondanti: un anno medio o di carestia diventa di abbondanza. Il prezzo scende nella fascia
 * dell'annata buona, alla stessa altezza a cui stava nella sua (un anno medio caro diventa un'abbondanza
 * cara), e il raccolto in vendita cresce come se l'anno fosse nato così (righe 120-180: prezzo =
 * INT(scarsità × 60) + 1, raccolto = (1 − scarsità) × acri × 75). Con le gabelle i prezzi d'acquisto e
 * di vendita si rifanno sul prezzo nuovo. Restituisce vero se l'anno è cambiato.
 */
export function rendiAbbondante(
  p: Player, sc: { raccolto: number; prezzo: number; prezzoVendita?: number; prezzoBase?: number; annata?: AnnataKind },
): boolean {
  const base = sc.prezzoBase ?? sc.prezzo;
  const from = sc.annata ?? (base <= PRICE_BAND.buona.max ? 'buona' : base <= PRICE_BAND.media.max ? 'media' : 'carestia');
  if (from === 'buona') return false;
  const a = PRICE_BAND[from], b = PRICE_BAND.buona;
  const alto = Math.min(1, Math.max(0, (base - a.min + 0.5) / (a.max - a.min + 1)));
  const prima = Math.min(0.999, (base - 0.5) / 60), dopo = (b.min - 1) / 60 + alto * ((b.max - b.min + 1) / 60);
  const nuovo = Math.min(b.max, Math.max(b.min, INT(dopo * 60) + 1));
  // in proporzione: ciò che altri effetti hanno già aggiunto al raccolto (il mulino) resta
  sc.raccolto = Math.max(sc.raccolto, INT((sc.raccolto * (1 - dopo)) / (1 - prima)));
  if (sc.prezzoBase !== undefined && p.fiducia !== undefined) {
    const { compra, vendi } = grainPrices(nuovo, fiduciaPrezzi(p));
    sc.prezzoBase = nuovo;
    sc.prezzo = compra;
    sc.prezzoVendita = vendi;
  } else {
    sc.prezzo = nuovo;
    if (sc.prezzoBase !== undefined) sc.prezzoBase = nuovo;
    if (sc.prezzoVendita !== undefined) sc.prezzoVendita = nuovo;
  }
  if (sc.annata !== undefined) sc.annata = 'buona';
  return true;
}

/**
 * Applica il fatto (e la scelta, se ce n'è una). `sc` è lo stato del turno:
 * piogge e cavallette cambiano il raccolto in vendita e il prezzo di quest'anno.
 */
export function resolveFatto(
  p: Player, sc: { raccolto: number; prezzo: number; prezzoVendita?: number; prezzoBase?: number; annata?: AnnataKind },
  id: FattoId, opt: string | undefined, q: number, rnd: () => number,
  /** inizio mite: scudi massimi che la sorte sposta (l'eredità, il furto); le spese scelte restano intere */
  cap = Infinity,
  /** la parte del danno che resta (le cavallette scacciate nella città, dannoCavallette); 1 è il danno pieno */
  fattore = 1,
): FattoOutcome {
  const out: FattoOutcome = { id, ...(opt ? { option: opt } : {}), scudi: 0, servi: 0, grano: 0 };
  const scudi = (v: number) => { v = INT(v); p.scudi += v; out.scudi += v; };
  const grano = (v: number) => { v = INT(v); p.grano += v; out.grano += v; };
  const effetto = (kind: EffettoKind, years: number) => { addEffetto(p, kind, q + years - 1); out.effetto = kind; };
  switch (id) {
    case 'piogge': {
      // con le piogge abbondanti non c'è carestia: l'anno diventa di abbondanza, poi il raccolto cresce ancora
      const before = { raccolto: sc.raccolto, prezzo: sc.prezzo };
      if (rendiAbbondante(p, sc)) out.annata = 'buona';
      sc.raccolto += INT(sc.raccolto * PIOGGE_BONUS);
      out.raccolto = sc.raccolto - before.raccolto;
      if (sc.prezzo !== before.prezzo) out.prezzo = sc.prezzo - before.prezzo;
      break;
    }
    case 'cavallette': {
      const lost = INT(sc.raccolto * CAVALLETTE_LOSS * fattore);
      sc.raccolto -= lost;
      out.raccolto = -lost;
      if (fattore < 1) out.danno = fattore;
      const up = (v: number) => Math.round(v * (1 + CAVALLETTE_PRICE * fattore));
      const before = sc.prezzo;
      sc.prezzo = up(sc.prezzo);
      if (sc.prezzoVendita !== undefined) sc.prezzoVendita = up(sc.prezzoVendita);
      if (sc.prezzoBase !== undefined) sc.prezzoBase = up(sc.prezzoBase);
      out.prezzo = sc.prezzo - before;
      break;
    }
    case 'mulino':
      if (opt === 'finanziare') {
        scudi(-mulinoCost(p));
        effetto('mulino', MULINO_YEARS);
        const extra = INT(sc.raccolto * MULINO_BONUS);
        sc.raccolto += extra;
        out.raccolto = extra;
      }
      break;
    case 'immigrati':
      if (opt === 'accogliere') {
        const k = immigrantCount(p, rnd());
        grano(-IMMIGRANT_FOOD * k);
        p.servi += k;
        out.servi += k;
        // a volte con i profughi arriva una malattia
        if (rnd() < IMMIGRANT_SICK) {
          const sick = INT(p.servi * 0.05);
          p.servi -= sick;
          out.servi -= sick;
        }
      }
      break;
    case 'eredita': {
      const r = rnd();
      const canM = roomFor(p, 'mercato') > 0, canO = roomFor(p, 'opificio') > 0;
      if (r < 0.25 && p.acri < MAX_ACRI) {
        p.acri = Math.min(MAX_ACRI, p.acri + ACRI_PER_ACQUISTO);
        out.acri = ACRI_PER_ACQUISTO;
      } else if (r < 0.5 && canM) {
        p.mercato += 1;
        out.mercati = 1;
      } else if (r < 0.75 && canO) {
        p.opificio += 1;
        out.opifici = 1;
      } else {
        scudi(Math.min(cap, share(p.scudi, 0.1, 500)));
      }
      break;
    }
    case 'incendio': {
      const t = fireTarget(p);
      if (t === 'grano') grano(-p.grano * MUFFA);
      else if (opt === 'ricostruire') scudi(-rebuildCost(p));
      else if (t === 'mercato') {
        p.mercato -= 1;
        out.mercati = -1;
      } else {
        p.opificio -= 1;
        out.opifici = -1;
      }
      break;
    }
    case 'ciambellano': {
      const stolen = Math.min(cap, theftAmount(p, rnd()));
      scudi(-stolen);
      out.furto = stolen;
      if (opt === 'processare') {
        scudi(-PROCESSO_COST);
        p.effetti = effettiOf(p).filter(e => e.kind !== 'ciambellano');
      } else {
        effetto('ciambellano', CIAMBELLANO_YEARS);
      }
      break;
    }
    case 'reliquia':
      effetto('reliquia', RELIQUIA_YEARS);
      if (p.umore !== undefined) {
        const u = Math.min(100, p.umore + RELIQUIA_MOOD);
        out.umore = u - p.umore;
        p.umore = u;
      }
      break;
    case 'visitaRe':
      if (opt === 'sontuosa') {
        const cost = visitCost(p);
        scudi(-cost);
        p.prestigio = (p.prestigio ?? 0) + 2 * cost;
        out.prestigio = 2 * cost;
      } else {
        effetto('sdegno', SDEGNO_YEARS);
      }
      break;
    case 'mulinoGuasto':
      effetto('mulinoGuasto', 1);
      break;
    case 'muffa':
      grano(-p.grano * MUFFA);
      break;
    case 'decima':
      effetto('decima', 1);
      break;
  }
  return out;
}

/** Le scelte del fatto per questo signore (nessuna se l'effetto è immediato). */
export function fattoOptions(p: Player, id: FattoId): readonly string[] {
  if (id === 'incendio' && fireTarget(p) === 'grano') return [];
  return FATTO_OPTIONS[id] ?? [];
}

/** Le costanti regolabili dalle Impostazioni (src/impostazioni/registro.ts): si cambiano qui sotto, senza toccare le altre. */
export const REGOLABILI = {
  get PIOGGE_BONUS() { return PIOGGE_BONUS; },
  set PIOGGE_BONUS(v: number) { PIOGGE_BONUS = v; },
  get CAVALLETTE_LOSS() { return CAVALLETTE_LOSS; },
  set CAVALLETTE_LOSS(v: number) { CAVALLETTE_LOSS = v; },
  get CAVALLETTE_PRICE() { return CAVALLETTE_PRICE; },
  set CAVALLETTE_PRICE(v: number) { CAVALLETTE_PRICE = v; },
  get MULINO_BONUS() { return MULINO_BONUS; },
  set MULINO_BONUS(v: number) { MULINO_BONUS = v; },
  get MULINO_YEARS() { return MULINO_YEARS; },
  set MULINO_YEARS(v: number) { MULINO_YEARS = v; },
  get IMMIGRANT_FOOD() { return IMMIGRANT_FOOD; },
  set IMMIGRANT_FOOD(v: number) { IMMIGRANT_FOOD = v; },
  get IMMIGRANT_SICK() { return IMMIGRANT_SICK; },
  set IMMIGRANT_SICK(v: number) { IMMIGRANT_SICK = v; },
  get RELIQUIA_YEARS() { return RELIQUIA_YEARS; },
  set RELIQUIA_YEARS(v: number) { RELIQUIA_YEARS = v; },
  get RELIQUIA_MOOD() { return RELIQUIA_MOOD; },
  set RELIQUIA_MOOD(v: number) { RELIQUIA_MOOD = v; },
  get CIAMBELLANO_BONUS() { return CIAMBELLANO_BONUS; },
  set CIAMBELLANO_BONUS(v: number) { CIAMBELLANO_BONUS = v; },
  get CIAMBELLANO_THEFT_CHANCE() { return CIAMBELLANO_THEFT_CHANCE; },
  set CIAMBELLANO_THEFT_CHANCE(v: number) { CIAMBELLANO_THEFT_CHANCE = v; },
  get CIAMBELLANO_YEARS() { return CIAMBELLANO_YEARS; },
  set CIAMBELLANO_YEARS(v: number) { CIAMBELLANO_YEARS = v; },
  get PROCESSO_COST() { return PROCESSO_COST; },
  set PROCESSO_COST(v: number) { PROCESSO_COST = v; },
  get SDEGNO_MALUS() { return SDEGNO_MALUS; },
  set SDEGNO_MALUS(v: number) { SDEGNO_MALUS = v; },
  get SDEGNO_YEARS() { return SDEGNO_YEARS; },
  set SDEGNO_YEARS(v: number) { SDEGNO_YEARS = v; },
  get DECIMA() { return DECIMA; },
  set DECIMA(v: number) { DECIMA = v; },
  get MUFFA() { return MUFFA; },
  set MUFFA(v: number) { MUFFA = v; },
  get INCENDIO_FOCOLAI() { return INCENDIO_FOCOLAI; },
  set INCENDIO_FOCOLAI(v: number) { INCENDIO_FOCOLAI = v; },
  get INCENDIO_MIN() { return INCENDIO_MIN; },
  set INCENDIO_MIN(v: number) { INCENDIO_MIN = v; },
  get INCENDIO_BOT() { return INCENDIO_BOT; },
  set INCENDIO_BOT(v: number) { INCENDIO_BOT = v; },
  get CAVALLETTE_SCIAMI() { return CAVALLETTE_SCIAMI; },
  set CAVALLETTE_SCIAMI(v: number) { CAVALLETTE_SCIAMI = v; },
  get CAVALLETTE_SECONDI() { return CAVALLETTE_SECONDI; },
  set CAVALLETTE_SECONDI(v: number) { CAVALLETTE_SECONDI = v; },
  get CIAMBELLANO_FATTO_BOT() { return CIAMBELLANO_FATTO_BOT; },
  set CIAMBELLANO_FATTO_BOT(v: number) { CIAMBELLANO_FATTO_BOT = v; },
};
