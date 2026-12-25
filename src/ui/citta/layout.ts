/**
 * Vista moderna: dallo stato del signore al modello della città (puro, senza DOM).
 *
 * La pianta è fissa e seminata dal feudo, come la veduta di realm.ts: ogni
 * cosa ha il suo posto in un elenco ordinato, così un edificio nuovo occupa il
 * primo posto libero e gli altri non si spostano fra un anno e l'altro.
 *
 * Griglia: gx cresce verso il basso a destra dello schermo, gy verso il basso
 * a sinistra. Il palazzo sta al centro con la piazza intorno; due strade si
 * incrociano alla piazza; l'abitato sta fra la prima e la seconda cerchia di
 * mura, i campi fuori; il fiume scorre lungo il lato di gx alto.
 */
import type { AnnataKind, Player } from '../../domain/types';
import { realmCounts } from '../realm';
import { CASERME_DISEGNATE } from './assets';
import type { Contado } from './contado';

/** lato della mappa in tessere */
export const N = 24;
/** tessera centrale (centro del palazzo) */
export const C = 12;
/** le due strade: una lungo gy (gx fisso), una lungo gx (gy fisso) */
export const ROAD_X = 14;
export const ROAD_Y = 14;
/** riva del fiume (gx); l'acqua occupa le colonne seguenti */
export const BANK_X = 21;
export const RIVER_W = 3;
/** distanza dal centro delle due cerchie di mura: RING_2 è il perimetro dell'abitato al massimo della sua espansione */
export const RING_1 = 3;
export const RING_2 = 8;

export type Stagione = 'primavera' | 'estate' | 'raccolto' | 'autunno';

/** Quanto viene dalle espansioni e dalla fase di gioco (vedi stato.ts). */
export interface CityExtra {
  stagione?: Stagione;
  annata?: AnnataKind;
  /** Spade e castelli: cerchie di mura (0..5), livello delle torri di guardia (0..3), esercito in campo (i trabucchi non si disegnano) */
  mura?: number;
  torri?: number;
  /** soldati del feudo: la caserma, più grande con l'esercito */
  soldati?: number;
  accampamento?: boolean;
  /** il feudo è assediato: una breccia nella prima cerchia di mura */
  breccia?: boolean;
  /** Vie dei mercanti */
  /** anno di fiera: i padiglioni dei mercanti forestieri */
  fiera?: boolean;
  fondaco?: boolean;
  banco?: boolean;
  vigneti?: number;
  porto?: boolean;
  /** la peste nei borghi: il lazzaretto costruito per l'epidemia, fuori dalle mura */
  lazzaretto?: boolean;
  /** la guerra alle porte (un assedio, un esercito che arriva quest'anno, una fazione): le grate delle porte restano chiuse */
  guerra?: boolean;
}

/** una bottega della piazza smontata per la guerra: il tipo e lo sprite che aveva (per contarne i mercati, come NEL_LOTTO di sim.ts) */
export interface Smontata { kind: 'mercato' | 'opificio'; sprite: string }

export type CityKind = 'palazzo' | 'casa' | 'mercato' | 'opificio' | 'mulino' | 'granaio' | 'chiesa' | 'fondaco' | 'banco' | 'porto' | 'scriptorium' | 'ponte'
  | 'cantina' | 'torchio' | 'fiera'
  | 'mura' | 'porta' | 'torre' | 'caserma' | 'assedio' | 'accampamento' | 'lazzaretto' | 'sfollati' | 'covone' | 'vigna' | 'natura';

export interface CityObject {
  /** posto occupato: stabile fra un modello e il successivo (serve a riconoscere ciò che è nuovo) */
  id: string;
  kind: CityKind;
  sprite: string;
  gx: number;
  gy: number;
  /** impronta in tessere (lato); 0 = oggetto di contorno al centro della tessera */
  size: number;
  flip?: boolean;
}

export interface Ground { sprite: string; flip?: boolean }

export interface CityModel {
  seed: number;
  /** terreno delle tessere che non sono quelle di base (campi, piazza) */
  ground: Map<number, Ground>;
  /** oggetti in ordine di profondità (dal fondo verso chi guarda) */
  objects: CityObject[];
  /** tessere di strada dentro la mappa, per gli omini */
  roads: [number, number][];
  /** distanza dal centro (in tessere) di ciò che è costruito o coltivato */
  extent: number;
  /** distanza dal centro dell'abitato (case, botteghe, mura): l'inquadratura di partenza si stringe su questo */
  core: number;
  /** impronta del modello: cambia solo se cambia ciò che si disegna */
  key: string;
  /** di chi è la città (l'ordine di FEUDI): il colore delle fasce e delle bandiere sulle torri */
  feudo?: number;
  /** livello delle mura (0..5): con la grafica di AoE, più sono basse più il livello è basso */
  mura?: number;
  /** la guerra alle porte (CityExtra.guerra): senza, le grate delle porte stanno alzate e la gente passa */
  guerra?: boolean;
  /** la piazza del mercato con la guerra alle porte (PIANTA.piazza): le botteghe chiuse, smontate nelle case (i trabucchi le colpiscono lì) */
  smontate?: Smontata[];
  /** la veduta del reame: i borghi da mostrare attorno alla città (contado.ts) */
  contado?: Contado;
  /** tessere fuori dalla mappa dove il bosco non cresce (attorno ai borghi) */
  radura?: Set<number>;
}

export const tileKey = (gx: number, gy: number) => (gx + 64) * 256 + (gy + 64);

/** Caso stabile per tessera, in [0, 1). */
export function hash(seed: number, gx: number, gy: number, salt = 0): number {
  let h = (seed ^ Math.imul(gx + 101, 0x9e3779b1) ^ Math.imul(gy + 211, 0x85ebca6b) ^ Math.imul(salt + 7, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const dist = (gx: number, gy: number) => Math.max(Math.abs(gx - C), Math.abs(gy - C));
/**
 * La piazza del mercato (dal 2026-12-24; ?piazza=0 in qualunque pagina torna alla pianta di prima). Fra la porta di sud e la cerchia del
 * palazzo, dove si combatte quando cade la porta, stanno i mercati, il banco e la fiera (granai e caserma vanno a nord) e le
 * case, sparse per tutta la città invece che strette attorno al palazzo. Con la guerra alle porte (CityExtra.guerra) la città
 * si ridisegna: le botteghe della piazza chiudono, smontate nelle case (CityModel.smontate), e le sue case si spostano negli
 * altri posti liberi; lo spiazzo resta libero per la battaglia. L'anno dopo tutto torna com'era. Solo l'aspetto: le rendite no.
 */
export const PIANTA = { piazza: typeof location === 'undefined' || new URLSearchParams(location.search).get('piazza') !== '0' };
const inPiazza = (gy: number) => PIANTA.piazza && gy > C + RING_1 && gy < C + RING_2;
const PIAZZA_LOTTI = {
  mercati: [[11, 16], [15, 16], [9, 16], [17, 16], [9, 18]] as Lot[],
  granai: [[17, 6], [18, 10], [8, 6], [6, 8]] as Lot[],
  fondaco: [5, 5] as Lot,
  banco: [11, 18] as Lot,
  fiera: [5, 17] as Lot,
};
/** i lotti della pianta in uso: quella di sempre, o quella con la piazza del mercato */
const lotti = () => (PIANTA.piazza ? PIAZZA_LOTTI : { mercati: MARKET_LOTS, granai: BARN_LOTS, fondaco: FONDACO_LOT, banco: BANCO_LOT, fiera: FIERA_LOT });
const inMap = (gx: number, gy: number) => gx >= 0 && gy >= 0 && gx < N && gy < N;
export const isWater = (gx: number) => gx > BANK_X && gx <= BANK_X + RIVER_W;
export const isRoad = (gx: number, gy: number) => gx < BANK_X && (gx === ROAD_X || gy === ROAD_Y);
/** la strada continua oltre il fiume (fuori dalla mappa): lì arriva il ponte */
const farRoad = (gx: number, gy: number) => gy === ROAD_Y && gx > BANK_X + RIVER_W;

/** Terreno di base di una tessera qualsiasi, anche fuori dalla mappa (il mondo continua oltre il bordo). */
export function baseGround(seed: number, gx: number, gy: number): Ground {
  if (isWater(gx)) return { sprite: 'acqua' };
  if (gx === BANK_X) return { sprite: 'riva-erba', flip: true };
  if (isRoad(gx, gy) || farRoad(gx, gy)) return { sprite: 'sassoso' };
  return { sprite: hash(seed, gx, gy) < 0.05 ? 'erba-fiori' : 'erba' };
}

export function groundAt(m: CityModel, gx: number, gy: number): Ground {
  return m.ground.get(tileKey(gx, gy)) ?? baseGround(m.seed, gx, gy);
}

const TREES = ['quercia-1', 'quercia-2', 'cipresso-1', 'cipresso-2', 'cipresso-3', 'ulivo-1', 'ulivo-2'];

/** Bosco e sassi fuori dalla mappa: fitto, perché lì non si costruisce. */
export function wildAt(seed: number, gx: number, gy: number): string | null {
  // oltre il fiume la strada continua in una radura: lì arriva il ponte (strade e ponti)
  if (inMap(gx, gy) || gx >= BANK_X && gx <= BANK_X + RIVER_W || isRoad(gx, gy) || farRoad(gx, gy)) return null;
  if (gx > BANK_X + RIVER_W && gx <= BANK_X + RIVER_W + 3 && Math.abs(gy - ROAD_Y) <= 1) return null;
  const r = hash(seed, gx, gy, 1);
  if (r < 0.42) return TREES[Math.floor(hash(seed, gx, gy, 2) * 4)]; // querce e cipressi
  if (r < 0.52) return hash(seed, gx, gy, 2) < 0.5 ? 'cespuglio-1' : 'cespuglio-2';
  if (r < 0.55) return 'sassi';
  return null;
}

// ---------------------------------------------------------------- pianta

type Lot = [number, number];
/**
 * lotti di 2×2 tessere, in ordine di costruzione. Mercati e opifici stanno in due quartieri, alternati: uno a sud-ovest e a est,
 * l'altro a nord (in alto sullo schermo), così un assedio che ne brucia uno non spegne tutta l'industria. Il primo mercato sta a
 * nord-est (17,6), lontano dalle porte e dalla strada.
 */
const MARKET_LOTS: Lot[] = [[17, 6], [8, 6], [10, 16], [6, 8], [8, 16]];
const WORKSHOP_LOTS: Lot[] = [[16, 12], [12, 6], [18, 12], [10, 6], [16, 10]];
const BARN_LOTS: Lot[] = [[16, 16], [18, 16], [16, 18], [18, 18]];
const FONDACO_LOT: Lot = [6, 16];
/** caserma (Spade e castelli): lo stesso lotto del fondaco, perché le espansioni non stanno mai insieme */
const CASERMA_LOT: Lot = FONDACO_LOT;
/**
 * Dinastia a vocazioni: il fondaco e la caserma ci sono tutti e due. La caserma va allora a nord del palazzo, al posto delle
 * case di quel lotto (che non è riservato nella pianta, così le città delle altre partite non cambiano).
 */
const CASERMA_CON_FONDACO: Lot = [10, 8];
const BANCO_LOT: Lot = [8, 18];
/** la fiera dei mercanti forestieri (Vie dei mercanti, negli anni di fiera), accanto al banco: un lotto di 3×3, i padiglioni sono grandi */
const FIERA_LOT: Lot = [5, 18];
const CHURCH_LOT: Lot = [7, 12];
/** lo scriptorium (quarta opera delle ere), accanto alla chiesa */
const SCRIPTORIUM_LOT: Lot = [7, 10];
/** il ponte di strade e ponti: dalla riva (BANK_X) alla riva lontana, sulla strada che attraversa il fiume; si ancora alla testata lontana */
const BRIDGE_AT: Lot = [BANK_X + RIVER_W + 1, ROAD_Y];
const MILL_AT: Lot = [BANK_X, 11];
const PORT_AT: Lot = [BANK_X, ROAD_Y];
/**
 * torri di guardia appena fuori dalle mura dell'abitato. La prima sta accanto alla porta di sud, quella che gli assalitori
 * sfondano (sim.ts, portaVicina), alla sua destra e non davanti: la vedetta tira con gli arcieri delle mura a chi attacca la porta.
 * Le altre accanto alle strade di nord e di ovest. Restano tutte nell'inquadratura.
 */
const WATCH: Lot[] = [[ROAD_X + 3, C + RING_2 + 1], [ROAD_X + 1, C - RING_2 - 1], [C - RING_2 - 1, ROAD_Y + 1]];
const CAMP_AT: Lot = [12, 23];
/** le tende degli sfollati (piazza del mercato in guerra): fuori dalla porta di nord, ai lati della strada, al posto di un campo */
const SFOLLATI_LOTS: Lot[] = [[12, 0], [16, 0], [10, 0]];
/** il lazzaretto, lontano dalle case: oltre le mura del sud, fra la strada e il fiume (un lotto di campo che si ara di rado) */
const LAZZARETTO_LOT: Lot = [18, 21];
/** campi riservati al grano; i successivi nell'elenco sono dei vigneti */
export const MAX_CAMPI = 24;
/** acri per tessera di campo: quanti ne porta un acquisto di terre */
const ACRI_PER_ZOLLA = 25;
/** in che ordine si arano le quattro tessere di un campo */
const ZOLLE: [number, number][] = [[0, 0], [1, 0], [0, 1], [1, 1]];
const FIELD_SPRITES = new Set(['grano-verde', 'grano-maturo', 'arato']);
export const MAX_VIGNE = 8;
export const MAX_CASE_CITTA = 70;

interface Plan {
  houses: Lot[];
  fields: Lot[];
  /** tessere dell'abitato lasciate libere: alberi e cespugli */
  green: { at: Lot; sprite: string }[];
  /** gli orti e gli alberi dentro le mura: con la piazza del mercato, in guerra, ci vanno le case sfollate dalla piazza */
  orti: Lot[];
}

const plans = new Map<number, Plan>();

function planFor(seed: number): Plan {
  const chiave = seed * 2 + (PIANTA.piazza ? 1 : 0), hit = plans.get(chiave);
  if (hit) return hit;
  const taken = new Set<number>();
  const take = (gx: number, gy: number, n = 1) => {
    for (let x = gx; x < gx + n; x++) for (let y = gy; y < gy + n; y++) taken.add(tileKey(x, y));
  };
  const lt = lotti();
  for (const l of [...lt.mercati, ...WORKSHOP_LOTS, ...lt.granai, lt.fondaco, lt.banco, CHURCH_LOT, SCRIPTORIUM_LOT]) take(l[0], l[1], 2);
  take(lt.fiera[0], lt.fiera[1], 3);
  take(LAZZARETTO_LOT[0], LAZZARETTO_LOT[1], 2);
  for (const l of [...WATCH, CAMP_AT]) take(l[0], l[1]);

  // case: nell'abitato, fra le due cerchie, dal centro verso fuori
  const houses: (Lot & { d?: number })[] = [];
  const green: Plan['green'] = [];
  const orti: Lot[] = [];
  for (let gx = C - RING_2 + 1; gx < C + RING_2; gx++) for (let gy = C - RING_2 + 1; gy < C + RING_2; gy++) {
    if (dist(gx, gy) <= RING_1 || isRoad(gx, gy) || taken.has(tileKey(gx, gy))) continue;
    if (hash(seed, gx, gy, 3) < 0.16) {
      orti.push([gx, gy]);
      const r = hash(seed, gx, gy, 4);
      if (r < 0.75) green.push({ at: [gx, gy], sprite: r < 0.3 ? TREES[5 + Math.floor(r * 6.6)] : r < 0.55 ? 'cespuglio-1' : 'cespuglio-2' });
      continue;
    }
    houses.push([gx, gy]);
  }
  // con la piazza del mercato le case si spargono per tutta la città (appena un po' più fitte verso il palazzo)
  const hd = PIANTA.piazza ? (l: Lot) => Math.hypot(l[0] - C, l[1] - C) * 0.35 + hash(seed, l[0], l[1], 5) * 4 : (l: Lot) => Math.hypot(l[0] - C, l[1] - C) + hash(seed, l[0], l[1], 5) * 2.2;
  houses.sort((a, b) => hd(a) - hd(b));
  orti.sort((a, b) => hd(a) - hd(b));

  // campi di 2×2 fuori dalla seconda cerchia: due fasce in alto, due a sinistra, una in basso
  const fields: Lot[] = [];
  const add = (x: number, y: number) => {
    for (let i = x; i < x + 2; i++) for (let j = y; j < y + 2; j++) if (!inMap(i, j) || isRoad(i, j) || i >= BANK_X || taken.has(tileKey(i, j))) return;
    fields.push([x, y]);
  };
  for (const y of [2, 0]) for (let x = 0; x <= 18; x += 2) add(x, y);
  for (const x of [2, 0]) for (let y = 4; y <= 20; y += 2) add(x, y);
  for (let x = 4; x <= 18; x += 2) add(x, 21);
  const fd = (l: Lot) => Math.hypot(l[0] + 0.5 - C, l[1] + 0.5 - C) + hash(seed, l[0], l[1], 6) * 2.5;
  fields.sort((a, b) => fd(a) - fd(b));
  // alberi sparsi fra i campi, dove non si coltiva
  const inField = new Set<number>();
  for (const f of fields) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) inField.add(tileKey(f[0] + i, f[1] + j));
  for (let gx = 0; gx < BANK_X; gx++) for (let gy = 0; gy < N; gy++) {
    if (dist(gx, gy) <= RING_2 || isRoad(gx, gy) || taken.has(tileKey(gx, gy)) || inField.has(tileKey(gx, gy))) continue;
    const r = hash(seed, gx, gy, 4);
    if (r < 0.5) green.push({ at: [gx, gy], sprite: r < 0.3 ? TREES[Math.floor(r * 23)] : r < 0.42 ? 'cespuglio-1' : 'sassi' });
  }
  const plan = { houses, fields, green, orti };
  plans.set(chiave, plan);
  return plan;
}

// ---------------------------------------------------------------- quantità

/** Palazzo: sei aspetti per undici piani. */
export function palaceSprite(piani: number): string {
  return `palazzo-${piani <= 0 ? 1 : piani <= 2 ? 2 : piani <= 4 ? 3 : piani <= 6 ? 4 : piani <= 8 ? 5 : 6}`;
}

/** Caserma: piccola fino a 100 soldati, media fino a 1000, grande oltre. */
export function casermaSprite(soldati: number): string {
  return CASERME_DISEGNATE ? `caserma-${soldati <= 100 ? 1 : soldati <= 1000 ? 2 : 3}` : 'caserma-tende';
}

/** Case sulla mappa: una per casa del reame fino a 30, poi sempre più rade (ogni casa "vale" di più). */
export function housesShown(caseReame: number): number {
  if (caseReame <= 30) return Math.max(0, caseReame);
  return Math.min(MAX_CASE_CITTA, 30 + Math.round(Math.sqrt(caseReame - 30) * 1.7));
}

/**
 * Il mercato cresce nel suo lotto: col primo mercato due botteghe, poi tre, quattro, la piazza piena (mercato-1) e, al quinto,
 * il mercato grande (mercato-2); il sesto apre il lotto seguente. Uno sprite per lotto, al più `max` lotti.
 */
export const MERCATI = ['mercato-bott-2', 'mercato-bott-3', 'mercato-bott-4', 'mercato-1', 'mercato-2'];
export function marketLots(n: number, max: number): string[] {
  const lots: string[] = [];
  for (let r = Math.max(0, n); r > 0 && lots.length < max; r -= MERCATI.length) lots.push(MERCATI[Math.min(r, MERCATI.length) - 1]);
  return lots;
}

/** Botteghe da disegnare (gli opifici): ogni cinque una grande (true), le altre piccole; al più `max`, le grandi per prime. */
export function shops(n: number, max: number): boolean[] {
  const big = Math.floor(Math.max(0, n) / 5), small = Math.max(0, n) % 5;
  return [...Array<boolean>(big).fill(true), ...Array<boolean>(small).fill(false)].slice(0, max);
}

const HOUSE_SPRITES = ['casa-paglia', 'casa-paglia', 'casa-orto', 'casa-pozzo'];

// ---------------------------------------------------------------- modello

export function cityModel(p: Player, x: CityExtra = {}): CityModel {
  const seed = p.feudo * 7919 + 17;
  const plan = planFor(seed);
  const k = realmCounts(p);
  const ground = new Map<number, Ground>();
  const objects: CityObject[] = [];
  const put = (kind: CityKind, id: string, sprite: string, at: Lot, size: number, flip?: boolean) =>
    objects.push({ id, kind, sprite, gx: at[0], gy: at[1], size, ...(flip ? { flip } : {}) });

  // palazzo e piazza lastricata
  for (let gx = C - 2; gx <= C + 2; gx++) for (let gy = C - 2; gy <= C + 2; gy++) ground.set(tileKey(gx, gy), { sprite: 'lastricato' });
  put('palazzo', 'palazzo', palaceSprite(k.piani), [C - 1, C - 1], 3);

  // case (con le vocazioni, non nel lotto della caserma)
  const caserma: Lot | null = (x.soldati ?? 0) > 0 ? (x.fondaco ? CASERMA_CON_FONDACO : (PIANTA.piazza ? PIAZZA_LOTTI.fondaco : CASERMA_LOT)) : null;
  // la guerra alle porte sgombra la piazza del mercato: le botteghe chiudono, si combatte lì
  const chiusa = (l: Lot) => !!x.guerra && inPiazza(l[1]);
  const lt = lotti();
  // con la guerra alle porte le case della piazza vanno negli altri posti liberi (gli stessi id per quelle che restano)
  const sfollate = x.guerra && PIANTA.piazza ? plan.orti.map((at, j) => ({ at, i: plan.houses.length + j })) : [];
  const libere = [...plan.houses.map((at, i) => ({ at, i })), ...sfollate].filter(({ at }) => !chiusa(at)).filter(({ at }) => !(x.fondaco && caserma && at[0] >= caserma[0] && at[0] < caserma[0] + 2 && at[1] >= caserma[1] && at[1] < caserma[1] + 2));
  const nCase = Math.min(housesShown(k.case), libere.length);
  // gli sfollati: le case della piazza in pace, con la guerra alle porte; uno, due o tre mucchi di tende fuori dalla porta di nord
  const sfollati = x.guerra && PIANTA.piazza ? plan.houses.slice(0, housesShown(k.case)).filter(at => inPiazza(at[1])).length : 0;
  const tende = sfollati ? SFOLLATI_LOTS.slice(0, Math.min(SFOLLATI_LOTS.length, 1 + Math.floor(sfollati / 8))) : [];
  for (const { at, i } of libere.slice(0, nCase)) {
    put('casa', `casa-${i}`, HOUSE_SPRITES[Math.floor(hash(seed, at[0], at[1], 7) * HOUSE_SPRITES.length)], at, 1, hash(seed, at[0], at[1], 8) < 0.5);
  }
  // con le ere le opere si vedono (src/domain/ere.ts): 1 mulino ad acqua, 2 rotazione, 3 strade e ponti, 4 scriptorium
  const ere = p.era !== undefined, era = p.era ?? 0;
  const chiesa = nCase >= 60 ? 'cattedrale' : nCase >= 6 ? 'chiesa' : '';
  if (chiesa) put('chiesa', 'chiesa', chiesa, CHURCH_LOT, 2);
  if (ere && era >= 4) put('scriptorium', 'scriptorium', 'scriptorium', SCRIPTORIUM_LOT, 2);

  // mercati, opifici, granai; il mulino sul fiume è la prima opera (senza le ere: il primo opificio)
  const smontate: Smontata[] = [];
  marketLots(k.mercati, lt.mercati.length).forEach((sprite, i) => (chiusa(lt.mercati[i]) ? smontate.push({ kind: 'mercato', sprite }) : put('mercato', `mercato-${i}`, sprite, lt.mercati[i], 2)));
  if (ere ? era >= 1 : k.opifici >= 1) put('mulino', 'mulino', 'mulino', MILL_AT, 1);
  shops(ere ? k.opifici : k.opifici - 1, WORKSHOP_LOTS.length).forEach((big, i) => (chiusa(WORKSHOP_LOTS[i]) ? smontate.push({ kind: 'opificio', sprite: big ? 'opificio-2' : 'opificio-1' }) : put('opificio', `opificio-${i}`, big ? 'opificio-2' : 'opificio-1', WORKSHOP_LOTS[i], 2)));
  // strade e ponti: le strade della mappa lastricate e il ponte sul fiume
  if (ere && era >= 3) {
    for (let i = 0; i < N; i++) {
      if (dist(ROAD_X, i) > 2) ground.set(tileKey(ROAD_X, i), { sprite: 'lastricato' });
      if (i < BANK_X && dist(i, ROAD_Y) > 2) ground.set(tileKey(i, ROAD_Y), { sprite: 'lastricato' });
    }
    put('ponte', 'ponte', 'ponte', BRIDGE_AT, 1);
  }
  // senza granai da costruire (regole originali) si vedono i magazzini del grano
  const granai = p.granai !== undefined ? k.granai : Math.ceil(k.magazzini / 2);
  const nGranai = granai <= 3 ? granai : granai < 10 ? 3 : lt.granai.length;
  for (let i = 0; i < nGranai; i++) put('granaio', `granaio-${i}`, 'granaio', lt.granai[i], 2);

  // Vie dei mercanti
  if (x.fondaco) put('fondaco', 'fondaco', 'fondaco', lt.fondaco, 2);
  if (x.banco && !chiusa(lt.banco)) put('banco', 'banco', 'banco', lt.banco, 2);
  if (x.porto) put('porto', 'porto', 'porto', PORT_AT, 1);
  if (x.fiera && !chiusa(lt.fiera)) put('fiera', 'fiera', 'fiera', lt.fiera, 3);

  // campi: l'aspetto segue la stagione; in carestia una parte resta incolta
  const st = x.stagione ?? 'primavera';
  // un campo di 2×2 tessere sono 100 acri: ogni acquisto di terre (25 acri) ara una tessera in più del campo seguente
  const zolle = Math.min(MAX_CAMPI * 4, plan.fields.length * 4, Math.max(0, Math.floor(p.acri / ACRI_PER_ZOLLA)));
  const nCampi = Math.ceil(zolle / 4);
  for (let i = 0; i < nCampi; i++) {
    const [fx, fy] = plan.fields[i];
    if (tende.some(t => t[0] === fx && t[1] === fy)) continue;
    const r = hash(seed, fx, fy, 9);
    const barren = x.annata === 'carestia' && r < 0.4;
    const mown = st === 'autunno' || (st === 'raccolto' && r >= 0.5);
    const sprite = barren ? 'arato' : mown ? 'arato' : st === 'primavera' ? 'grano-verde' : 'grano-maturo';
    const tiles = ZOLLE.slice(0, Math.min(4, zolle - i * 4));
    // rotazione delle colture (tre campi): in ogni campo intero una zolla a maggese, dove pascolano le pecore, e una a legumi
    const rot = ere && era >= 2 && !barren && tiles.length === 4 ? Math.floor(hash(seed, fx, fy, 10) * 4) : -1;
    const zolla = (z: number) => (rot < 0 ? sprite : z === rot ? 'maggese' : z === (rot + 1) % 4 ? 'legumi' : sprite);
    tiles.forEach(([a, b], z) => ground.set(tileKey(fx + a, fy + b), { sprite: zolla(z) }));
    if (rot >= 0) {
      const [a, b] = ZOLLE[rot], r2 = hash(seed, fx, fy, 11);
      const bestie = i === 0 ? 'pastore' : r2 < 0.45 ? 'pecore' : r2 < 0.7 ? 'pecora' : '';
      if (bestie) put('natura', `gregge-${i}`, bestie, [fx + a, fy + b], 0, hash(seed, fx, fy, 12) < 0.5);
    }
    if (!barren && st === 'raccolto' && mown) {
      if (tiles.length > 2 && zolla(2) === sprite) put('covone', `covone-${i}a`, 'covone', [fx, fy + 1], 0);
      if (tiles.length > 1 && zolla(1) === sprite) put('covone', `covone-${i}b`, 'covone', [fx + 1, fy], 0);
    }
  }
  const nVigne = Math.min(x.vigneti ?? 0, MAX_VIGNE, Math.max(0, plan.fields.length - MAX_CAMPI));
  // vigneti: l'uva matura dall'estate al raccolto; nel primo vigneto la cantina, nel secondo il torchio
  const uva = st === 'estate' || st === 'raccolto';
  for (let i = 0; i < nVigne; i++) {
    const [fx, fy] = plan.fields[MAX_CAMPI + i];
    ZOLLE.forEach(([a, b], z) => {
      ground.set(tileKey(fx + a, fy + b), { sprite: 'arato' });
      const at: Lot = [fx + a, fy + b];
      if (z === 3 && i === 0) put('cantina', 'cantina', 'cantina', at, 1);
      else if (z === 3 && i === 1) put('torchio', 'torchio', 'torchio', at, 1);
      else put('vigna', `vigna-${i}-${a}${b}`, uva ? 'vigneto-uva' : 'vigneto', at, 1);
    });
  }

  // Spade e castelli: la prima cerchia chiude tutto l'abitato (case, botteghe, granai), la seconda il palazzo; dalla terza si aggiungono torrioni
  const mura = Math.max(0, Math.min(5, Math.floor(x.mura ?? 0)));
  const ring = (r: number, d: number, bastions: number[]) => {
    const lo = C - d, hi = C + d;
    for (let i = lo; i <= hi; i++) for (const [gx, gy, side] of [[i, lo, 'x'], [i, hi, 'x'], [lo, i, 'y'], [hi, i, 'y']] as [number, number, string][]) {
      const corner = (gx === lo || gx === hi) && (gy === lo || gy === hi);
      if (corner && side === 'y') continue; // gli angoli una volta sola
      if (gx >= BANK_X) continue;
      const id = `mura-${r}-${gx}-${gy}`;
      if (corner) put('torre', id, gx === hi && gy === hi ? 'mura-angolo' : 'torre', [gx, gy], 1);
      else if (side === 'x' && gx === ROAD_X) put('porta', id, 'porta', [gx, gy], 1);
      else if (side === 'y' && gy === ROAD_Y) put('porta', id, 'porta', [gx, gy], 1, true);
      else if (bastions.includes(Math.abs((side === 'x' ? gx : gy) - C))) put('torre', id, 'torre', [gx, gy], 1);
      else put('mura', id, side === 'x' ? 'mura-no' : 'mura-ne', [gx, gy], 1);
    }
  };
  if (mura >= 1) ring(1, RING_2, mura >= 4 ? [5, 0] : mura >= 3 ? [5] : []);
  if (mura >= 2) ring(2, RING_1, mura >= 5 ? [0] : []);
  // assedio: un tratto della prima cerchia, sul lato davanti a chi guarda, diventa una breccia
  if (mura >= 1 && x.breccia) {
    const o = objects.find(o => o.id === `mura-1-${C - 3}-${C + RING_2}`);
    if (o) o.sprite = 'mura-breccia';
  }
  // torri di guardia: tante quanti i livelli, tutte dell'aspetto del livello
  const torri = Math.max(0, Math.min(3, Math.floor(x.torri ?? 0)));
  for (let i = 0; i < Math.min(WATCH.length, torri); i++) put('torre', `guardia-${i}`, `torre-guardia-${torri}`, WATCH[i], 1);
  if (caserma) put('caserma', 'caserma', casermaSprite(x.soldati ?? 0), caserma, 2);
  if (x.accampamento) put('accampamento', 'accampamento', 'accampamento', CAMP_AT, 1);
  if (x.lazzaretto) put('lazzaretto', 'lazzaretto', 'lazzaretto', LAZZARETTO_LOT, 2);
  tende.forEach((l, i) => put('sfollati', `sfollati-${i}`, `sfollati-${(i % 2) + 1}`, l, 2));

  // verde: solo dove nulla è stato costruito o coltivato
  const used = new Set<number>(ground.keys());
  for (const o of objects) for (let a = 0; a < Math.max(1, o.size); a++) for (let b = 0; b < Math.max(1, o.size); b++) used.add(tileKey(o.gx + a, o.gy + b));
  for (const g of plan.green) if (!used.has(tileKey(g.at[0], g.at[1]))) put('natura', `verde-${g.at[0]}-${g.at[1]}`, g.sprite, g.at, 0);

  // profondità: il centro dell'impronta, dal fondo verso chi guarda
  const depth = (o: CityObject) => o.gx + o.gy + Math.max(1, o.size);
  objects.sort((a, b) => depth(a) - depth(b) || a.gx - b.gx);

  const roads: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    roads.push([ROAD_X, i]);
    if (i !== ROAD_X && i < BANK_X) roads.push([i, ROAD_Y]);
  }

  let extent = RING_1 + 2, core = RING_1 + 1;
  for (const o of objects) {
    // il ponte sta oltre il fiume, fuori dalla mappa: non allarga l'inquadratura
    if (o.kind === 'natura' || o.kind === 'ponte') continue;
    const d = Math.max(dist(o.gx, o.gy), dist(o.gx + Math.max(1, o.size) - 1, o.gy + Math.max(1, o.size) - 1));
    extent = Math.max(extent, d);
    if (o.kind !== 'covone' && o.kind !== 'vigna' && o.kind !== 'accampamento' && o.kind !== 'lazzaretto' && o.kind !== 'sfollati') core = Math.max(core, d);
  }
  for (let i = 0; i < nCampi; i++) extent = Math.max(extent, dist(plan.fields[i][0], plan.fields[i][1]), dist(plan.fields[i][0] + 1, plan.fields[i][1] + 1));

  const key = objects.map(o => `${o.id}:${o.sprite}`).join(',') + '|' + [...ground].map(([t, g]) => `${t}:${g.sprite}`).join(',');
  return { seed, ground, objects, roads, extent, core, key, mura, feudo: p.feudo, ...(x.guerra ? { guerra: true } : {}), ...(smontate.length ? { smontate } : {}) };
}

/** Ciò che c'è in `next` e non c'era (o era diverso) in `prev`: i "momenti" da mostrare. */
export function added(prev: CityModel | null, next: CityModel): CityObject[] {
  if (!prev || prev.seed !== next.seed) return [];
  const old = new Map(prev.objects.map(o => [o.id, o.sprite]));
  // l'uva che matura non è un vigneto nuovo
  return next.objects.filter(o => o.kind !== 'natura' && old.get(o.id) !== o.sprite && !(o.kind === 'vigna' && old.has(o.id)));
}

/** Tessere di campo appena arate (terre comprate): le loro coordinate. */
export function addedFields(prev: CityModel | null, next: CityModel): [number, number][] {
  if (!prev || prev.seed !== next.seed) return [];
  const out: [number, number][] = [];
  for (const [t, g] of next.ground) {
    if (!FIELD_SPRITES.has(g.sprite) || FIELD_SPRITES.has(prev.ground.get(t)?.sprite ?? '')) continue;
    out.push([Math.floor(t / 256) - 64, (t % 256) - 64]);
  }
  return out;
}
