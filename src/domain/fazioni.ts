/**
 * Fazioni storiche regionali: Franchi, Ungari, Longobardi, Bizantini e
 * Saraceni prendono il posto dell'unico tributo longobardo del listato.
 *
 * Ogni anno, fra gli imprevisti, c'è una probabilità di attacco (di base 4
 * caselle su 32, circa 12%). La fazione che attacca si sceglie con pesi
 * geografici: dipende dalla città del signore. Ogni fazione colpisce una
 * parte diversa dell'economia e offre scelte proprie; alcune scelte lasciano
 * un patto che dura da 3 a 8 anni e cambia rendite, raccolto e probabilità di
 * nuovi attacchi (un tributo li richiama, un protettorato li allontana).
 */
import { INT } from './economy';
import { Mulberry32 } from './rng';
import { MAX_PALAZZO } from './investments';
import type { Rng } from './rng';
import type { EventOutcome, Player } from './types';

export type FactionId = 'franchi' | 'ungari' | 'longobardi' | 'bizantini' | 'saraceni';
export const FACTIONS: FactionId[] = ['franchi', 'ungari', 'longobardi', 'bizantini', 'saraceni'];

/** Identificativo d'imprevisto di ciascuna fazione (dopo gli 8 del listato e la rivolta). */
export const FACTION_EVENT: Record<FactionId, number> = { franchi: 10, ungari: 11, longobardi: 12, bizantini: 13, saraceni: 14 };
export const factionOfEvent = (id: number): FactionId | undefined => FACTIONS.find(f => FACTION_EVENT[f] === id);

/**
 * Pesi geografici (in ordine FACTIONS) per città, nello stesso ordine di FEUDI:
 * Taurinum, Mediolanum, Verona, Ravenna, Roma, Beneventum, Neapolis, Barium, Panormus.
 */
export const CITY_WEIGHTS: readonly (readonly number[])[] = [
  [55, 20, 10, 5, 10], // Taurinum: Franchi, e i Saraceni di Frassineto dalle Alpi
  [50, 30, 10, 5, 5], // Mediolanum
  [35, 45, 10, 5, 5], // Verona
  [15, 40, 15, 20, 10], // Ravenna: Ungari dalla pianura, Bizantini dall'esarcato
  [20, 15, 25, 15, 25], // Roma: un po' di tutti
  [5, 5, 55, 20, 15], // Beneventum
  [5, 5, 25, 25, 40], // Neapolis
  [5, 5, 10, 50, 30], // Barium
  [5, 0, 5, 30, 60], // Panormus
];

/** Scelte di ciascuna fazione, nell'ordine in cui si presentano. */
export const FACTION_OPTIONS = {
  franchi: ['combattere', 'tributo', 'matrimonio'],
  ungari: ['affrontare', 'mura', 'passaggio'],
  longobardi: ['combattere', 'tributo', 'vassallo'],
  bizantini: ['rifiutare', 'protettorato', 'corrompere'],
  saraceni: ['difendere', 'riscatto', 'saccheggio', 'accordi'],
} as const satisfies Record<FactionId, readonly string[]>;
/** Cigno nero: davanti al grande esercito si resiste o ci si sottomette. */
export const CIGNO_OPTIONS = ['resistere', 'sottomettersi'] as const;
/** La leva dei Franchi (secondo cigno nero, solo con un'espansione di guerra): dare gli uomini o la guerra. */
export const LEVA_OPTIONS = ['concedere', 'resistere'] as const;
export type FactionOption = (typeof FACTION_OPTIONS)[FactionId][number] | (typeof CIGNO_OPTIONS)[number] | (typeof LEVA_OPTIONS)[number];

/** Scelte che portano alla battaglia. */
export const BATTLE_OPTIONS: readonly FactionOption[] = ['combattere', 'affrontare', 'rifiutare', 'difendere', 'resistere'];

// ---------------------------------------------------------------- cigno nero

/**
 * Cigno nero: quando un signore arriva a un passo dal trono (principe), una fazione si sente
 * minacciata dalla sua ascesa e gli manda contro un grande esercito, una volta sola nella partita.
 * O si resiste, o per tre anni le si dà metà delle rendite (il giogo). Chi resiste e perde subisce
 * il saccheggio della fazione e il giogo insieme; chi vince prende un bottino triplo.
 */
export const CIGNO_RANK = 5;
/** probabilità, a ogni anno da principe, che arrivi il grande esercito (finché non è arrivato) */
export let CIGNO_CHANCE = 0.4;
/** quante volte un'orda normale dello stesso anno: le espansioni possono alzarlo (Spade e castelli) */
export let CIGNO_MULT = 1.5;
export let CIGNO_LOOT = 3;
/** il giogo: quota delle rendite alla fazione, per tre incassi (l'anno dell'esercito e i due seguenti) */
export const GIOGO_QUOTA = 0.5;
export const GIOGO_ANNI = 3;
/**
 * La leva dei Franchi: con un'espansione di guerra (ExpansionRules.leva) metà dei cigni neri sono il re
 * dei Franchi che, in guerra con gli Ungari, pretende LEVA_SOLDATI soldati. Se il fortino non basta si
 * arruolano a forza i servi, e il popolo va su tutte le furie (umore LEVA_UMORE); se non bastano
 * nemmeno i servi, è guerra. Dopo LEVA_ANNI anni torna a casa una parte degli uomini.
 */
export const LEVA_QUOTA = 0.5;
export const LEVA_SOLDATI = 1000;
export const LEVA_UMORE = 10;
export const LEVA_ANNI = 2;

// ---------------------------------------------------------------- orde e difesa

/**
 * Uomini di un'orda: crescono del 16% l'anno, così da tenere il passo con
 * i feudi che crescono. Ogni fazione ha la sua forza (gli Ungari arrivano in
 * massa, i Saraceni con poche navi), e ogni orda varia del ±20%.
 */
export let HORDE_BASE = 450;
export let HORDE_GROWTH = 1.16;
/** Gli Ungari vengono per il grano: un feudo che ne ha meno di queste misure non lo assalgono, e si sorteggia un'altra carta. */
export let UNGARI_GRANO_MIN = 1000;
/** Carte che si possono scartare così nello stesso anno, prima di lasciarlo senza imprevisto. */
export const UNGARI_TENTATIVI = 5;

export const FACTION_STRENGTH: Record<FactionId, number> = { franchi: 1.1, ungari: 1.25, longobardi: 1, bizantini: 1.05, saraceni: 0.9 };
/** un servo armato alla meglio vale mezzo soldato nemico */
export let SERVO_VALUE = 0.5;
/** probabilità di vittoria mai sotto il 5% né sopra il 95%: la fortuna conta sempre un poco */
export let MIN_WIN = 0.05;
export let MAX_WIN = 0.95;

/** Uomini dell'orda di `f` nell'anno 900 + q (r: numero casuale in [0,1)). */
export const hordeSize = (f: FactionId, q: number, r: number) =>
  Math.max(50, Math.round(HORDE_BASE * HORDE_GROWTH ** q * FACTION_STRENGTH[f] * (0.8 + 0.4 * r)));

/** Forze del signore: i servi (mezzo nemico ciascuno), più soldati e mura delle espansioni. */
export interface Defense {
  /** forza dei servi */
  servi: number;
  /** forza dei soldati (espansioni) */
  soldati: number;
  /** moltiplicatore delle mura (1: nessuna) */
  mura: number;
  /** forza totale */
  total: number;
}

export function defenseFrom(p: Player, soldati = 0, mura = 1): Defense {
  const servi = INT(Math.max(0, p.servi) * SERVO_VALUE);
  return { servi, soldati, mura, total: INT((servi + soldati) * mura) };
}

/**
 * Probabilità di vittoria: D² / (D² + A²). Alla pari 50%, con forze doppie
 * 80%, con metà forze 20%.
 */
export function winChance(defense: number, horde: number): number {
  const d = defense ** 2, a = horde ** 2;
  return Math.min(MAX_WIN, Math.max(MIN_WIN, d + a > 0 ? d / (d + a) : 0.5));
}

// ---------------------------------------------------------------- patti

export type PactKind =
  | 'respinti' // vittoria: la fazione torna meno spesso
  | 'tributari' // tributo pagato: la fazione torna più spesso, e gli attacchi in genere
  | 'matrimonio' // Franchi: nessun attacco franco
  | 'vassallo' // Longobardi: nessun attacco longobardo, meno attacchi, ma tassa sul raccolto
  | 'protettorato' // Bizantini: quasi nessun attacco, commercio più ricco, tributo annuo
  | 'corrotti' // Bizantini: il governatore chiude un occhio
  | 'accordi' // Saraceni: mercati più ricchi, ma più incursioni saracene
  | 'clausole' // Saraceni: clausole nascoste negli accordi, una parte della rendita ai loro mercanti
  | 'devastati' // Ungari: campi devastati, raccolto ridotto
  | 'parentela' // Dinastia: nozze con una casata della fazione, che non attacca più; le sue rivali vengono più spesso
  | 'vendetta' // Dinastia: la fazione si vendica di un ripudio
  | 'giogo'; // cigno nero: metà delle rendite alla fazione, che intanto non attacca

export interface Pact {
  faction: FactionId;
  kind: PactKind;
  /** ultimo anno (q) in cui vale */
  until: number;
}

export const PACT_YEARS: Record<PactKind, number> = {
  respinti: 6, tributari: 5, matrimonio: 8, vassallo: 8, protettorato: 8, corrotti: 4, accordi: 8, clausole: 8, devastati: 3, parentela: 999, vendetta: 7, giogo: GIOGO_ANNI - 1,
};

/** Dinastia: le rivali di una fazione imparentata con il signore, che vengono più spesso, e di quanto. */
export const RIVALI: Partial<Record<FactionId, FactionId[]>> = { franchi: ['ungari'], longobardi: ['bizantini'], bizantini: ['saraceni', 'longobardi'] };
export const RIVALI_PESO = 1.5;
/** vendetta per un ripudio: peso della fazione e caselle d'attacco in più */
export const VENDETTA_PESO = 3;
export const VENDETTA_SLOTS = 2;

/** Effetto dei patti sul peso della fazione nella scelta di chi attacca. */
const WEIGHT_MOD: Record<PactKind, number> = {
  respinti: 0.4, tributari: 1.6, matrimonio: 0, vassallo: 0, protettorato: 0, corrotti: 0.3, accordi: 2, clausole: 1, devastati: 1, parentela: 0, vendetta: VENDETTA_PESO, giogo: 0,
};

export let BASE_ATTACK_SLOTS = 4;
export let MAX_ATTACK_SLOTS = 13;
/** il protettorato bizantino tiene lontane quasi tutte le fazioni, il vassallaggio longobardo metà */
export const PROTETTORATO_SHIELD = 0.25;
export const VASSALLO_SHIELD = 0.5;

/** Tassa del duca longobardo sul raccolto, e raccolto perduto nei campi devastati dagli Ungari. */
export let VASSALLO_HARVEST_TAX = 0.15;
export let DEVASTATION_HARVEST_LOSS = 0.3;
/** Protettorato: tributo sulla rendita e bonus del commercio (mercati e opifici). */
export let PROTETTORATO_TRIBUTE = 0.1;
export const PROTETTORATO_TRADE_BONUS = 0.25;
/** Accordi saraceni: bonus dei mercati. */
export const ACCORDI_MARKET_BONUS = 0.3;
/**
 * Clausole nascoste: negli accordi saraceni, una volta su CLAUSOLE_CHANCE, i mercanti hanno scritto in
 * piccolo che una parte della rendita (CLAUSOLE_QUOTA) va a loro finché durano gli accordi. Ci si accorge
 * solo dopo aver firmato.
 */
export let CLAUSOLE_CHANCE = 0.3;
export let CLAUSOLE_QUOTA = 0.15;
/**
 * Le clausole ci sono? Un tiro a parte, fisso per anno, feudo e tesoro: la sequenza RND del gioco non
 * cambia (le scelte senza battaglia non ne consumano).
 */
export function clausoleNascoste(p: Player, q: number): boolean {
  const seed = (Math.imul(q + 1, 2654435761) ^ Math.imul(p.feudo + 1, 40503) ^ INT(Math.abs(p.scudi))) >>> 0;
  return new Mulberry32(seed).next() < CLAUSOLE_CHANCE;
}

/**
 * Il riscatto ai Saraceni, senza scudi, si paga in grano. Con meno di GABBO_GRANO_MIN misure i sacchi sono quasi vuoti: con
 * probabilità GABBO_SCOPERTO se ne accorgono e attaccano (Game.chooseFaction: resta solo la difesa), altrimenti se ne vanno
 * gabbati, e tornano di sicuro entro GABBO_RITORNO anni (Player.gabbati).
 */
export let GABBO_GRANO_MIN = 2000;
export let GABBO_SCOPERTO = 0.5;
/** Gabbati, tornano di sicuro: al più tardi dopo tanti anni (Game.ritornoGabbati). */
export const GABBO_RITORNO = 2;
/** L'anno (q) in cui i Saraceni gabbati nell'anno `q` tornano: uno dei GABBO_RITORNO seguenti, con un tiro a parte come gli altri. */
export function annoRitorno(p: Player, q: number): number {
  const seed = (Math.imul(q + 1, 1597334677) ^ Math.imul(p.feudo + 1, 3812015801) ^ INT(Math.abs(p.grano))) >>> 0;
  return q + 1 + Math.floor(new Mulberry32(seed).next() * GABBO_RITORNO);
}
/** Il riscatto del signore sarebbe in grano, e di grano non ne ha abbastanza. */
export const riscattoMagro = (p: Player): boolean => p.scudi < tributeCost(p, 'saraceni') && p.grano < GABBO_GRANO_MIN;
/** Se ne accorgono? Un tiro a parte, fisso per anno, feudo e grano, come clausoleNascoste: la sequenza RND non cambia. */
export function gabboScoperto(p: Player, q: number): boolean {
  const seed = (Math.imul(q + 1, 2246822519) ^ Math.imul(p.feudo + 1, 3266489917) ^ INT(Math.abs(p.grano)) ^ Math.imul(INT(Math.abs(p.scudi)), 31)) >>> 0;
  return new Mulberry32(seed).next() < GABBO_SCOPERTO;
}

export const pactsOf = (p: Player): Pact[] => p.patti ?? [];
export const hasPact = (p: Player, kind: PactKind, faction?: FactionId) =>
  pactsOf(p).some(x => x.kind === kind && (!faction || x.faction === faction));

/** Aggiunge un patto (o ne rinnova la durata). */
export function addPact(p: Player, faction: FactionId, kind: PactKind, q: number): Pact {
  const pact: Pact = { faction, kind, until: q + PACT_YEARS[kind] };
  p.patti = [...pactsOf(p).filter(x => !(x.faction === faction && x.kind === kind)), pact];
  return pact;
}

/** Toglie i patti scaduti prima dell'anno q. */
export function expirePacts(p: Player, q: number): Pact[] {
  const gone = pactsOf(p).filter(x => x.until < q);
  if (gone.length) p.patti = pactsOf(p).filter(x => x.until >= q);
  return gone;
}

/** Caselle (su 32) che diventano un attacco: dipendono dai patti in vigore. */
export function attackSlots(p: Player): number {
  const ps = pactsOf(p);
  const extra = Math.min(2, ps.filter(x => x.kind === 'tributari').length) + (hasPact(p, 'accordi') ? 1 : 0) + (hasPact(p, 'vendetta') ? VENDETTA_SLOTS : 0);
  let scale = 1;
  if (hasPact(p, 'protettorato')) scale *= PROTETTORATO_SHIELD;
  if (hasPact(p, 'vassallo')) scale *= VASSALLO_SHIELD;
  // il favore: ogni fazione viene per conto suo, quindi un'amica toglie la sua parte di visite, una ostile ne aggiunge
  if (p.favore) scale *= favoreScale(p);
  return Math.max(0, Math.min(MAX_ATTACK_SLOTS, Math.round((BASE_ATTACK_SLOTS + extra) * scale)));
}

/** Quanto il favore cambia le visite in tutto: i pesi della città corretti dal favore, sui pesi della città. */
function favoreScale(p: Player): number {
  const base = CITY_WEIGHTS[p.feudo] ?? CITY_WEIGHTS[4];
  const tot = base.reduce((a, x) => a + x, 0);
  return tot > 0 ? FACTIONS.reduce((a, f, i) => a + base[i] * favoreMod(p.favore?.[f] ?? 0), 0) / tot : 1;
}

// ---------------------------------------------------------------- favore (le condotte di Spade e Castelli)

/** Gradini del favore presso una fazione. */
export const FAVORE_CONOSCIUTO = 25;
export const FAVORE_AMICO = 50;
export const FAVORE_ALLEATO = 75;
export const FAVORE_MAX = 100;
/** Il favore cala ogni anno di tanto, verso lo zero. */
export const FAVORE_OBLIO = 1;

/** Peso delle visite di una fazione secondo il favore: un'amica non visita più, una ostile visita di più. */
export function favoreMod(v: number): number {
  if (v >= FAVORE_AMICO) return 0;
  if (v >= FAVORE_CONOSCIUTO) return 0.5;
  if (v <= -FAVORE_AMICO) return 2;
  if (v <= -FAVORE_CONOSCIUTO) return 1.5;
  return 1;
}

export type GradoFavore = 'ostile' | 'diffidente' | 'neutrale' | 'conosciuto' | 'amico' | 'alleato';
export function gradoFavore(v: number): GradoFavore {
  if (v >= FAVORE_ALLEATO) return 'alleato';
  if (v >= FAVORE_AMICO) return 'amico';
  if (v >= FAVORE_CONOSCIUTO) return 'conosciuto';
  if (v <= -FAVORE_AMICO) return 'ostile';
  if (v <= -FAVORE_CONOSCIUTO) return 'diffidente';
  return 'neutrale';
}

/** Varia il favore del signore presso la fazione, fra −100 e 100; ritorna il nuovo valore. */
export function addFavore(p: Player, f: FactionId, delta: number): number {
  const fav = (p.favore ??= {});
  const v = Math.max(-FAVORE_MAX, Math.min(FAVORE_MAX, (fav[f] ?? 0) + delta));
  fav[f] = v;
  return v;
}

/**
 * Il campione di una potenza: il signore in gioco con il favore più alto, almeno amico (a pari favore nessuno). Il
 * pedaggio delle sue strade va a lui; `escluso` (chi paga) non conta.
 */
export function campioneDi(players: readonly Player[], f: FactionId, escluso = -1): number | null {
  let best: number | null = null, top = FAVORE_AMICO - 1, pari = false;
  players.forEach((p, i) => {
    if (i === escluso || p.caduto !== undefined) return;
    const v = p.favore?.[f] ?? 0;
    if (v > top) { best = i; top = v; pari = false; } else if (v === top && best !== null) pari = true;
  });
  return pari ? null : best;
}

/** Inizio dell'anno: il favore si dimentica un poco, verso lo zero. */
export function oblioFavore(p: Player): void {
  if (!p.favore) return;
  for (const f of FACTIONS) {
    const v = p.favore[f];
    if (v) p.favore[f] = v > 0 ? Math.max(0, v - FAVORE_OBLIO) : Math.min(0, v + FAVORE_OBLIO);
  }
}

/** Peso di ogni fazione per il feudo del signore, corretto dai patti. */
export function factionWeights(p: Player): Record<FactionId, number> {
  const base = CITY_WEIGHTS[p.feudo] ?? CITY_WEIGHTS[4];
  const w = Object.fromEntries(FACTIONS.map((f, i) => [f, base[i]])) as Record<FactionId, number>;
  for (const x of pactsOf(p)) w[x.faction] *= WEIGHT_MOD[x.kind];
  for (const x of pactsOf(p).filter(y => y.kind === 'parentela')) for (const r of RIVALI[x.faction] ?? []) w[r] *= RIVALI_PESO;
  if (p.favore) for (const f of FACTIONS) w[f] *= favoreMod(p.favore[f] ?? 0);
  return w;
}

/** Sceglie la fazione che attacca (null se nessuna può). Consuma 1 RND. */
export function pickFaction(p: Player, r: number): FactionId | null {
  const w = factionWeights(p);
  const tot = FACTIONS.reduce((a, f) => a + w[f], 0);
  if (tot <= 0) return null;
  let x = r * tot;
  for (const f of FACTIONS) {
    x -= w[f];
    if (x < 0) return f;
  }
  return FACTIONS.filter(f => w[f] > 0).pop()!;
}

// ---------------------------------------------------------------- costi delle scelte

const share = (scudi: number, pct: number, min: number) => Math.max(min, INT(Math.max(0, scudi) * pct));

/** Dote del matrimonio dinastico con una casata franca. */
export const marriageCost = (p: Player) => share(p.scudi, 0.2, 5000);
export const tributeCost = (p: Player, f: FactionId) => share(p.scudi, f === 'franchi' ? 0.12 : 0.1, f === 'longobardi' ? 300 : 400);
export const bribeCost = (p: Player) => share(p.scudi, 0.25, 1500);
/**
 * Il passaggio degli Ungari: la parte del grano che si prendono, da messere; per ogni grado più su (conte, duca, granduca,
 * principe) PASSAGGIO_RANGO in più, fino a PASSAGGIO_MAX. Il grano vale poco al prezzo dell'anno: con un quarto solo,
 * pagare costava a fine partita fino a 60 volte meno che combattere (tools/taratura/fazioni.run.ts, 2026-12-11).
 */
export const PASSAGGIO_GRANO = 0.25;
export const PASSAGGIO_RANGO = 0.1;
export const PASSAGGIO_MAX = 0.65;
/** Col grano, gli Ungari si portano via anche questa parte dei servi: senza, pagare costava ancora 30 volte meno che combattere. */
export const PASSAGGIO_SERVI = 0.08;
/** La parte del grano del passaggio per il signore `p`, secondo il suo grado. */
export function quotaPassaggio(p: Player): number {
  const rango = p.title > 5 ? p.title - 5 : p.title;
  return Math.min(PASSAGGIO_MAX, PASSAGGIO_GRANO + PASSAGGIO_RANGO * Math.max(0, rango - 1));
}
/**
 * Sconfitti dal dado, la parte degli scudi che la fazione porta via, come ha sempre fatto coi Franchi: così il danno cresce
 * col tesoro, come la richiesta per non combattere (tributo, riscatto, corruzione). Senza, a fine partita la richiesta valeva
 * da 4 a 20 volte il danno della sconfitta (tools/taratura/fazioni.run.ts, 2026-12-11). Gli Ungari prendono il grano.
 */
export const SACCO_SCUDI: Record<Exclude<FactionId, 'ungari'>, number> = { franchi: 0.15, longobardi: 0.12, bizantini: 0.25, saraceni: 0.12 };

/** Una scelta può essere preclusa (la dote si paga in contanti). */
export function optionAvailable(p: Player, opt: FactionOption): boolean {
  if (opt === 'matrimonio') return p.scudi >= marriageCost(p);
  return true;
}

// ---------------------------------------------------------------- esito

export interface FactionOutcome extends EventOutcome {
  faction: FactionId;
  option: FactionOption;
  /** esito della battaglia, se c'è stata */
  win?: boolean;
  mercati?: number;
  opifici?: number;
  palazzo?: number;
  /** patti nati dalla scelta */
  pacts?: Pact[];
}

/**
 * La battaglia combattuta sul campo (opzione battaglieAnimate, src/battaglia): decide lei la vittoria e i danni, al posto del
 * dado. `scudi` e `grano`: quel che il nemico ha caricato sui carri; `servi` e `soldati`: i caduti della milizia e del fortino;
 * `mercati` e `opifici` distrutti; `restauro`: gli scudi per rifare case, mura e torri; `campi`: le zolle bruciate.
 */
export interface Combattuta {
  win: boolean;
  scudi: number;
  grano: number;
  servi: number;
  soldati: number;
  mercati: number;
  opifici: number;
  restauro: number;
  campi: number;
  /** il signore s'è arreso, e la fazione ha accettato: si pagano le condizioni (condizioniResa) */
  resa?: boolean;
  /** i soldati caduti della fazione: tanti servi ne chiede a risarcimento, con la resa */
  caduti?: number;
  /** il prezzo del grano dell'anno, per pesare scudi e grano nella resa (lo mette Game.chooseFaction) */
  prezzo?: number;
}
/** il grano perduto per ogni zolla di campo bruciata (sul grano del signore), fino a CAMPI_MAX */
export const CAMPO_BRUCIATO = 0.03, CAMPI_MAX = 0.3;

// ---------------------------------------------------------------- resa

/**
 * La resa sul campo (battaglie animate). La fazione vuole quel che aveva chiesto prima della battaglia (`richiestaResa`: il
 * tributo, la corruzione dei Bizantini, il grano del passaggio degli Ungari) più RESA_SOVRAPPIU; quel che ha già caricato sui
 * carri, scudi e grano al prezzo dell'anno, ne va in conto, e si paga solo la differenza (mai meno di zero). In più, a
 * risarcimento, un servo per ogni soldato caduto della fazione. Si paga come ogni spesa: gli scudi anche a credito, e chi non
 * regge il debito ne risponde a fine anno (usurai, pignoramenti, bancarotta). Al grande esercito (e alla visita chiamata) si
 * deve il giogo, che la sconfitta porta già: con la resa si aggiungono solo i servi.
 */
export let RESA_SOVRAPPIU = 0.2;

/** Quel che la fazione aveva chiesto prima della battaglia: in grano gli Ungari, in scudi le altre. */
export function richiestaResa(p: Player, f: FactionId): { in: 'scudi' | 'grano'; qty: number } {
  if (f === 'ungari') return { in: 'grano', qty: INT(Math.max(0, p.grano) * quotaPassaggio(p)) };
  return { in: 'scudi', qty: f === 'bizantini' ? bribeCost(p) : tributeCost(p, f) };
}

/** quanti scudi vale il grano: il prezzo dell'anno è per mille misure */
const valoreGrano = (grano: number, prezzo: number) => (grano * Math.max(1, prezzo)) / 1000;

export interface Resa {
  /** in che cosa chiedevano */
  in: 'scudi' | 'grano';
  /** la richiesta di prima della battaglia, e quella della resa (col sovrappiù) */
  richiesta: number;
  dovuto: number;
  /** il saccheggio già sui carri, nella moneta della richiesta */
  preso: number;
  /** quel che si paga ancora: scudi e grano (agli Ungari il grano, e se non basta il resto in scudi) */
  scudi: number;
  grano: number;
  /** i servi del risarcimento, uno per ogni loro caduto */
  servi: number;
  /** si deve il giogo (grande esercito, visita chiamata): niente richiesta in denaro */
  giogo?: true;
}

/**
 * Le condizioni della resa. `p`: il signore prima della battaglia; `presi`: scudi e grano già portati via; `caduti`: i soldati
 * persi dalla fazione; `prezzo`: il prezzo del grano dell'anno.
 */
export function condizioniResa(p: Player, f: FactionId, presi: { scudi: number; grano: number }, caduti: number, prezzo: number, giogo = false): Resa {
  const servi = Math.max(0, Math.round(caduti));
  if (giogo) return { in: 'scudi', richiesta: 0, dovuto: 0, preso: 0, scudi: 0, grano: 0, servi, giogo: true };
  const r = richiestaResa(p, f);
  const dovuto = Math.round(r.qty * (1 + RESA_SOVRAPPIU));
  const preso = Math.round(r.in === 'scudi' ? presi.scudi + valoreGrano(presi.grano, prezzo) : presi.grano + (presi.scudi * 1000) / Math.max(1, prezzo));
  const manca = Math.max(0, dovuto - preso);
  if (r.in === 'scudi') return { in: 'scudi', richiesta: r.qty, dovuto, preso, scudi: manca, grano: 0, servi };
  const grano = Math.min(manca, Math.max(0, INT(p.grano - presi.grano)));
  return { in: 'grano', richiesta: r.qty, dovuto, preso, scudi: Math.ceil(valoreGrano(manca - grano, prezzo)), grano, servi };
}

interface Conti {
  scudi(v: number): void;
  grano(pct: number): void;
  lose(k: 'mercato' | 'opificio' | 'palazzo'): boolean;
  pact(kind: PactKind): void;
}
/**
 * L'esito della battaglia combattuta. Respinti, il bottino della vittoria è quello di sempre (con `m`, il secondo RND); i danni
 * vengono dal campo, vinta o persa: i caduti, le botteghe bruciate, il restauro, i campi; persa, anche quel che hanno portato via.
 */
function combattutaSul(p: Player, f: FactionId, out: FactionOutcome, m: number, c: Combattuta, cigno: boolean, chiamata: boolean, k: Conti): FactionOutcome {
  out.win = c.win;
  // la resa si conta sul signore di prima della battaglia, con quel che il nemico ha davvero portato via
  const presi = { scudi: Math.min(Math.max(0, p.scudi), c.scudi), grano: Math.min(Math.max(0, p.grano), c.grano) };
  const resa = c.resa && !c.win ? condizioniResa(p, f, presi, c.caduti ?? 0, c.prezzo ?? 1, cigno || chiamata) : undefined;
  if (c.win) {
    const loot = { franchi: [400, 1200], ungari: [600, 1500], longobardi: [300, 1000], bizantini: [500, 1200], saraceni: [400, 1200] }[f];
    k.scudi((loot[0] + (loot[1] - loot[0]) * m) * (cigno ? CIGNO_LOOT : 1));
    k.pact('respinti');
  } else {
    if (cigno) k.pact('giogo');
    k.scudi(-Math.min(Math.max(0, p.scudi), c.scudi));
    if (c.grano > 0 && p.grano > 0) k.grano(Math.min(1, c.grano / p.grano));
  }
  // le botteghe bruciate sul campo, vinta o persa
  for (let i = 0; i < c.mercati; i++) k.lose('mercato');
  for (let i = 0; i < c.opifici; i++) k.lose('opificio');
  const servi = Math.min(Math.max(0, p.servi), INT(c.servi));
  p.servi -= servi;
  out.servi -= servi;
  if (c.restauro > 0) k.scudi(-c.restauro);
  if (c.campi > 0) k.grano(Math.min(CAMPI_MAX, c.campi * CAMPO_BRUCIATO));
  if (resa) {
    // le condizioni: la differenza (gli scudi anche a credito) e i servi che restano, fino a quanti ne chiedono
    // il grano che i campi bruciati si sono portati via manca anche alla resa: si paga in scudi
    const manca = resa.grano - Math.min(resa.grano, Math.max(0, p.grano));
    if (manca) {
      resa.grano -= manca;
      resa.scudi += Math.ceil(valoreGrano(manca, c.prezzo ?? 1));
    }
    p.grano -= resa.grano;
    if (resa.grano) out.grano = (out.grano ?? 0) - resa.grano;
    if (resa.scudi) k.scudi(-resa.scudi);
    resa.servi = Math.min(resa.servi, Math.max(0, p.servi));
    p.servi -= resa.servi;
    out.servi -= resa.servi;
    // chi si è arreso una volta pagherà ancora: tornano più spesso, come dopo un tributo
    if (!resa.giogo) k.pact('tributari');
    out.resa = resa;
  }
  return out;
}

/**
 * Applica la scelta. Le battaglie consumano 2 RND (esito ed entità), le altre
 * scelte nessuno. `chance` è la probabilità di vittoria (da winChance).
 * `combattuta`: la battaglia giocata sul campo, che decide al posto del dado (consuma gli stessi 2 RND).
 */
export function resolveFaction(p: Player, f: FactionId, opt: FactionOption, rng: Rng, q: number, chance = 0.5, cigno = false, chiamata = false, combattuta?: Combattuta): FactionOutcome {
  const out: FactionOutcome = { faction: f, option: opt, scudi: 0, servi: 0 };
  const scudi = (v: number) => { v = INT(v); p.scudi += v; out.scudi += v; };
  const servi = (pct: number) => {
    const v = Math.min(p.servi, INT(p.servi * pct));
    p.servi -= v;
    out.servi -= v;
  };
  const grano = (pct: number) => {
    const v = INT(p.grano * pct);
    p.grano -= v;
    out.grano = (out.grano ?? 0) - v;
  };
  const lose = (k: 'mercato' | 'opificio' | 'palazzo') => {
    const floor = k === 'palazzo' ? 0 : 1;
    if (p[k] <= floor) return false;
    p[k] -= 1;
    const key = k === 'mercato' ? 'mercati' : k === 'opificio' ? 'opifici' : 'palazzo';
    out[key] = (out[key] ?? 0) - 1;
    return true;
  };
  const pact = (kind: PactKind) => (out.pacts ??= []).push(addPact(p, f, kind, q));

  if (BATTLE_OPTIONS.includes(opt)) {
    out.choice = 'pugna';
    out.win = rng.next() < chance;
    const m = rng.next();
    if (combattuta) return combattutaSul(p, f, out, m, combattuta, cigno, chiamata, { scudi, grano, lose, pact });
    if (out.win) {
      const loot = { franchi: [400, 1200], ungari: [600, 1500], longobardi: [300, 1000], bizantini: [500, 1200], saraceni: [400, 1200] }[f];
      scudi((loot[0] + (loot[1] - loot[0]) * m) * (cigno ? CIGNO_LOOT : 1));
      servi(0.01 + 0.02 * m);
      pact('respinti');
      return out;
    }
    // il grande esercito vincitore saccheggia come sempre, e impone anche il giogo
    if (cigno) pact('giogo');
    if (f === 'franchi') {
      scudi(-share(p.scudi, SACCO_SCUDI.franchi, 300));
      servi(0.03 + 0.03 * m);
      lose('palazzo');
    } else if (f === 'ungari') {
      servi(0.08 + 0.06 * m);
      grano(0.3);
      pact('devastati');
    } else if (f === 'longobardi') {
      scudi(-Math.max(300 + 500 * m, INT(Math.max(0, p.scudi) * SACCO_SCUDI.longobardi)));
      servi(0.02 + 0.03 * m);
    } else if (f === 'bizantini') {
      lose('mercato');
      lose('opificio');
      scudi(-share(p.scudi, SACCO_SCUDI.bizantini, 0));
      servi(0.02 + 0.02 * m);
    } else {
      // i Saraceni portano via i servi come schiavi
      servi(0.05 + 0.05 * m);
      lose('mercato');
      scudi(-share(p.scudi, SACCO_SCUDI.saraceni, 0));
    }
    return out;
  }

  switch (opt) {
    case 'tributo':
      scudi(-tributeCost(p, f));
      pact('tributari');
      break;
    case 'matrimonio':
      scudi(-marriageCost(p));
      if (p.palazzo < MAX_PALAZZO) {
        p.palazzo += 1;
        out.palazzo = 1;
      }
      pact('matrimonio');
      break;
    case 'mura':
      grano(0.4);
      pact('devastati');
      break;
    case 'passaggio':
      grano(quotaPassaggio(p));
      servi(PASSAGGIO_SERVI);
      pact('tributari');
      break;
    case 'vassallo':
      pact('vassallo');
      break;
    case 'protettorato':
      pact('protettorato');
      break;
    case 'corrompere':
      scudi(-bribeCost(p));
      pact('corrotti');
      break;
    case 'riscatto': {
      // si paga in denaro se il tesoro basta, altrimenti in grano
      const cost = tributeCost(p, f);
      if (riscattoMagro(p)) {
        out.gabbo = 'riuscito';
        p.gabbati = annoRitorno(p, q);
      }
      if (p.scudi >= cost) scudi(-cost);
      else grano(0.25);
      pact('tributari');
      break;
    }
    case 'saccheggio': {
      const a = lose('mercato'), b = lose('opificio');
      if (!a && !b) grano(0.3);
      break;
    }
    case 'accordi':
      pact('accordi');
      // a volte, scritte in piccolo, le clausole: una parte della rendita ai mercanti saraceni
      if (clausoleNascoste(p, q)) pact('clausole');
      break;
    case 'sottomettersi':
      // la visita chiamata: il giogo lo chiede chi ha chiamato la fazione (condotte, Spade e Castelli)
      if (!chiamata) pact('giogo');
      break;
  }
  return out;
}

// ---------------------------------------------------------------- effetti dei patti

/** Quota del raccolto che resta dopo tassa longobarda e devastazioni. */
export function harvestFactor(p: Player): number {
  let k = 1;
  if (hasPact(p, 'vassallo')) k *= 1 - VASSALLO_HARVEST_TAX;
  if (hasPact(p, 'devastati')) k *= 1 - DEVASTATION_HARVEST_LOSS;
  return k;
}

/** Moltiplicatori della rendita di mercati e opifici dovuti ai patti. */
export function tradeFactors(p: Player): { mercati: number; opifici: number } {
  let m = 1, o = 1;
  if (hasPact(p, 'protettorato')) {
    m += PROTETTORATO_TRADE_BONUS;
    o += PROTETTORATO_TRADE_BONUS;
  }
  if (hasPact(p, 'accordi')) m += ACCORDI_MARKET_BONUS;
  return { mercati: m, opifici: o };
}

// ---------------------------------------------------------------- il dono di una fazione (imprevisto 2)

/** L'imprevisto 2, "Doni saraceni" nel gioco base: con un'espansione o la Dinastia il dono viene da una fazione. */
export const DONI = 2;
/**
 * Chi porta il dono. Con `perFavore` (Spade e Castelli, la Dinastia) la fazione di cui il signore ha l'amicizia (favore almeno
 * FAVORE_AMICO; con più d'una, quella col favore più alto); senza amiche, o senza `perFavore` (Le vie dei mercanti), una a
 * sorte: `seme` sceglie senza consumare RND.
 */
export function donatore(p: Player, seme: number, perFavore: boolean): FactionId {
  if (perFavore) {
    let best: FactionId | null = null, top = FAVORE_AMICO - 1;
    for (const f of FACTIONS) {
      const v = p.favore?.[f] ?? 0;
      if (v > top) { best = f; top = v; }
    }
    if (best) return best;
  }
  return FACTIONS[((seme % FACTIONS.length) + FACTIONS.length) % FACTIONS.length];
}

/** Le costanti regolabili dalle Impostazioni (src/impostazioni/registro.ts): si cambiano qui sotto, senza toccare le altre. */
export const REGOLABILI = {
  get CIGNO_CHANCE() { return CIGNO_CHANCE; },
  set CIGNO_CHANCE(v: number) { CIGNO_CHANCE = v; },
  get CIGNO_MULT() { return CIGNO_MULT; },
  set CIGNO_MULT(v: number) { CIGNO_MULT = v; },
  get CIGNO_LOOT() { return CIGNO_LOOT; },
  set CIGNO_LOOT(v: number) { CIGNO_LOOT = v; },
  get HORDE_BASE() { return HORDE_BASE; },
  set HORDE_BASE(v: number) { HORDE_BASE = v; },
  get HORDE_GROWTH() { return HORDE_GROWTH; },
  set HORDE_GROWTH(v: number) { HORDE_GROWTH = v; },
  get SERVO_VALUE() { return SERVO_VALUE; },
  set SERVO_VALUE(v: number) { SERVO_VALUE = v; },
  get MIN_WIN() { return MIN_WIN; },
  set MIN_WIN(v: number) { MIN_WIN = v; },
  get MAX_WIN() { return MAX_WIN; },
  set MAX_WIN(v: number) { MAX_WIN = v; },
  get BASE_ATTACK_SLOTS() { return BASE_ATTACK_SLOTS; },
  set BASE_ATTACK_SLOTS(v: number) { BASE_ATTACK_SLOTS = v; },
  get MAX_ATTACK_SLOTS() { return MAX_ATTACK_SLOTS; },
  set MAX_ATTACK_SLOTS(v: number) { MAX_ATTACK_SLOTS = v; },
  get VASSALLO_HARVEST_TAX() { return VASSALLO_HARVEST_TAX; },
  set VASSALLO_HARVEST_TAX(v: number) { VASSALLO_HARVEST_TAX = v; },
  get DEVASTATION_HARVEST_LOSS() { return DEVASTATION_HARVEST_LOSS; },
  set DEVASTATION_HARVEST_LOSS(v: number) { DEVASTATION_HARVEST_LOSS = v; },
  get PROTETTORATO_TRIBUTE() { return PROTETTORATO_TRIBUTE; },
  set PROTETTORATO_TRIBUTE(v: number) { PROTETTORATO_TRIBUTE = v; },
  get CLAUSOLE_CHANCE() { return CLAUSOLE_CHANCE; },
  set CLAUSOLE_CHANCE(v: number) { CLAUSOLE_CHANCE = v; },
  get CLAUSOLE_QUOTA() { return CLAUSOLE_QUOTA; },
  set CLAUSOLE_QUOTA(v: number) { CLAUSOLE_QUOTA = v; },
  get UNGARI_GRANO_MIN() { return UNGARI_GRANO_MIN; },
  set UNGARI_GRANO_MIN(v: number) { UNGARI_GRANO_MIN = v; },
  get GABBO_GRANO_MIN() { return GABBO_GRANO_MIN; },
  set GABBO_GRANO_MIN(v: number) { GABBO_GRANO_MIN = v; },
  get GABBO_SCOPERTO() { return GABBO_SCOPERTO; },
  set GABBO_SCOPERTO(v: number) { GABBO_SCOPERTO = v; },
  get RESA_SOVRAPPIU() { return RESA_SOVRAPPIU; },
  set RESA_SOVRAPPIU(v: number) { RESA_SOVRAPPIU = v; },
};
