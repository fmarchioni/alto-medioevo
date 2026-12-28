/** Fine anno del giocatore ("proximus"): righe 1960-2100. */
import { INT } from './economy';
import type { Options, Player, Scalars } from './types';
import { OPIFICIO_MULT, workFactor } from './gabelle';
import { COSTS, MAX_PALAZZO } from './investments';
import { foreclose, type Foreclosure } from './pignoramenti';
import { ERA_MAX, rangoMassimo, valoreOpere } from './ere';

export const TITLES_M = ['messere', 'conte', 'duca', 'granduca', 'principe'] as const;
export const TITLES_F = ['madonna', 'contessa', 'duchessa', 'granduchessa', 'principessa'] as const;
/**
 * Città dei feudi, da nord a sud: ogni fazione ha almeno una città "di casa"
 * (pesi in src/domain/fazioni.ts). Nell'originale i feudi erano Bugella, Genua,
 * Roma, Venetia, Neapolis, Florentia, Eporediae, Taurinum e Mediolanum.
 */
export const FEUDI = ['Taurinum', 'Mediolanum', 'Verona', 'Ravenna', 'Roma', 'Beneventum', 'Neapolis', 'Barium', 'Panormus'] as const;

/** Soglie di ka (righe 2020-2070) e condizione di vittoria (riga 2080). */
export const RANK_THRESHOLDS = [10000, 50000, 95000, 160000] as const;
/**
 * Le soglie della vista moderna (opzione `contado`, docs/espansione-citta.md): più basse da duca in su, perché il ducato e
 * il granducato, con le città che gravitano attorno, arrivino quando la partita ha ancora tempo. Si tarano con
 * tools/taratura/ranghi-anni.run.ts (RANGHI_SOGLIE).
 */
export const SOGLIE_MODERNE: number[] = [10000, 50000, 95000, 160000];
/**
 * Le soglie della partita Regno (vista moderna con la carta del regno, 2026-12-28): più basse, perché in 25 anni arrivi
 * all'impresa finale circa un signore su quattro. Oltre la soglia di principe si pesca la carta del regno, senza palazzo
 * completo né opere obbligatorie (tools/taratura/durata.run.ts).
 */
export const SOGLIE_REGNO: number[] = [10000, 30000, 55000, 100000];
/** La partita Regno moderna: col contado e la carta del regno, fuori dalla Dinastia. */
export const partitaRegno = (o: Options) => !!o.contado && !!o.regno && !o.dinastia;
export const soglieRango = (o: Options): readonly number[] => (partitaRegno(o) ? SOGLIE_REGNO : o.contado ? SOGLIE_MODERNE : RANK_THRESHOLDS);
export const VICTORY_THRESHOLD = 367000;
export const TRIBUTE_PER_RANK = 100;
/** Con la città: quota della rendita del vassallo che, al più, va a ciascun signore di rango più alto. */
export const TRIBUTO_QUOTA = 0.1;

/**
 * Trono con il palazzo reale (opzione `palazzoReale`): serve questa ricchezza
 * e il palazzo completo in tutti i suoi piani. Per cambiare la soglia basta questa costante.
 */
/** Bancarotta: debito, in scudi, oltre il quale a fine anno si è arrestati (opzione `bancarotta`). */
export const DEBITO_ARRESTO = 20000;
export const THRONE_THRESHOLD = 500000;
/** Servi che accorrono nel feudo per ogni piano di palazzo (opzione `palazzoReale`): minimo e massimo. */
export const PALAZZO_SERVI = [100, 1000] as const;
/** Minimo dei servi per piano: con la crescita certa (opzione `crescitaCerta`) l'80% del massimo. */
export const palazzoServiMin = (certa: boolean) => (certa ? Math.floor(PALAZZO_SERVI[1] * 0.8) : PALAZZO_SERVI[0]);
/** Servi attirati da un piano di palazzo, dato un numero a sorte `r` in [0, 1). */
export const palazzoServi = (r: number, certa: boolean) => {
  const min = palazzoServiMin(certa);
  return min + Math.floor(r * (PALAZZO_SERVI[1] - min + 1));
};

/** Condizione di vittoria della partita: soglia di ricchezza ed eventuale palazzo completo. */
export interface Victory {
  threshold: number;
  palazzo: boolean;
  /** le soglie dei ranghi (soglieRango; assenti: RANK_THRESHOLDS) */
  soglie?: readonly number[];
  /** la vista moderna: il titolo non scende e le opere non lo frenano */
  moderna?: boolean;
  /** la partita Regno: alla soglia (quella di principe) si pesca la carta del regno, senza palazzo né opere obbligatorie */
  regno?: boolean;
}
export const LISTING_VICTORY: Victory = { threshold: VICTORY_THRESHOLD, palazzo: false };
export const victoryRule = (o: Options): Victory => partitaRegno(o)
  ? { threshold: SOGLIE_REGNO[3], palazzo: false, soglie: SOGLIE_REGNO, moderna: true, regno: true }
  : {
    ...(o.palazzoReale ? { threshold: THRONE_THRESHOLD, palazzo: true } : { threshold: VICTORY_THRESHOLD, palazzo: false }),
    ...(o.contado ? { soglie: SOGLIE_MODERNE, moderna: true } : {}),
  };
/** Piani di palazzo che mancano per poter salire al trono (0 se non servono). */
export const missingFloors = (p: Player, v: Victory) => (v.palazzo ? Math.max(0, MAX_PALAZZO - p.palazzo) : 0);
/** Riga 2080, più il palazzo completo se la regola lo chiede. */
export const reachesThrone = (p: Player, ka: number, v: Victory) => ka > v.threshold && missingFloors(p, v) === 0 && (v.regno || p.era === undefined || p.era >= ERA_MAX);

export function titleName(title: number): string {
  return title > 5 ? TITLES_F[title - 6] : TITLES_M[title - 1];
}

/** Rango 1..5 indipendente dal genere (righe 2083-2085). */
export function rankOf(p: Player): number {
  return p.title > 5 ? p.title - 5 : p.title;
}

/** Riga 1960: base di rendita dei mercati. */
export function marketBase(p: Player): number {
  return INT((p.mercato - 1) * p.servi);
}

/**
 * Righe 1965-1980: base di rendita degli opifici.
 * s1 arriva come "servi prima del nutrimento"; diventa variazione + 2.
 * k = (1 - parte frazionaria di sqrt(|servi/s1|)) * segno: sempre in [-1,1].
 */
export function opificioBase(p: Player, sc: Scalars): number {
  let s1 = p.servi - sc.s1 + 2;
  if (s1 === 0) s1 = 1e-20;
  sc.s1 = s1;
  let k = p.servi / s1;
  const k1 = Math.sign(k);
  k = Math.sqrt(Math.abs(k));
  k = (1 - (k - INT(k))) * k1;
  // riforma delle gabelle: la resa dipende dall'umore degli artigiani, non dalla crescita dei servi
  if (p.umore !== undefined) return INT(OPIFICIO_MULT * (p.opificio - 1) * p.servi * workFactor(p.umore));
  return INT((3 * p.opificio - 3) * p.servi * k);
}

/** Riga 1970: interessi sul debito. */
export function applyUsury(p: Player, usura: number): void {
  if (p.scudi < 0) p.scudi = p.scudi + INT((usura / 100) * p.scudi);
}

/** Riga 2000: indice di ricchezza ka. */
export function wealthIndex(p: Player): number {
  return (p.mercato - 1) * 2000 + (p.opificio - 1) * 5000 + ((p.acri - 500) / 25) * 500 + p.palazzo * 10000 + p.scudi + (p.prestigio ?? 0) + (p.beni ?? 0) + (p.granai ?? 0) * COSTS.granaio + valoreOpere(p);
}

/**
 * Righe 2020-2070: il titolo diventa quello dell'ultima soglia superata.
 * Sotto 10000 resta invariato (quindi può anche scendere, ma non a messere).
 * Con `moderna` (la vista moderna, opzione `contado`, docs/espansione-citta.md) il titolo non scende mai, è una conquista
 * che resta come le opere, e le opere non lo frenano: segue la sola ricchezza.
 */
export function updateTitle(p: Player, ka: number, moderna = false, soglie: readonly number[] = RANK_THRESHOLDS): void {
  const prima = p.title;
  soglie.forEach((th, i) => {
    // le ere: senza l'opera dell'era il rango non sale oltre quello che l'era consente (non nella vista moderna)
    if (ka > th) p.title = Math.min(i + 2, rangoMassimo(p, moderna)) - 1 + p.gender;
  });
  if (moderna && p.title < prima) p.title = prima;
}

/**
 * Righe 2083-2090: il giocatore `a` riscuote 100 scudi per grado di
 * differenza da ogni giocatore di rango inferiore. I pagatori perdono gli
 * scudi subito; il beneficiario li accumula in `vassalli`.
 */
export function calculateVassalTribute(players: Player[], a: number, esente: (a: number, b: number) => boolean = () => false): { from: number; amount: number }[] {
  const lord = players[a];
  lord.vassalli = 0;
  const pj = rankOf(lord);
  const paid: { from: number; amount: number }[] = [];
  players.forEach((y, i) => {
    // i signori usciti dalla partita (caduti in guerra o arrestati) non pagano più
    // Dinastia: fra casate imparentate non si pagano tributi
    const dy = y.caduto === undefined && !esente(a, i) ? pj - rankOf(y) : 0;
    if (dy > 0) {
      // la città: un vassallo povero non paga più di una quota della sua rendita a ciascun signore
      const amount = y.citta ? Math.min(TRIBUTE_PER_RANK * dy, Math.floor(Math.max(0, y.credito - y.vassalli) * TRIBUTO_QUOTA)) : TRIBUTE_PER_RANK * dy;
      if (amount <= 0) return;
      lord.vassalli += amount;
      y.scudi -= amount;
      paid.push({ from: i, amount });
    }
  });
  return paid;
}

export interface YearEndResult {
  won: boolean;
  /** scudi pagati agli usurai (positivo) */
  usury: number;
  tribute: { from: number; amount: number }[];
  /** beni pignorati per un debito oltre il credito (solo con l'opzione `pignoramenti`) */
  seized?: Foreclosure;
}

/** Righe 1960-2090 in ordine; con `pignoramenti` il debito oltre il credito si salda con i beni, dopo l'usura. */
export function endOfPlayerYear(
  players: Player[], a: number, sc: Scalars, usuryScale = 1, pignoramenti = false, victory: Victory = LISTING_VICTORY, esente?: (a: number, b: number) => boolean,
): YearEndResult {
  const p = players[a];
  p.baseMercati = marketBase(p);
  // riga 1970: gli interessi si applicano fra il calcolo di k e quello di v(a), ma non lo influenzano
  const base = opificioBase(p, sc);
  const beforeUsury = p.scudi;
  applyUsury(p, sc.usura * usuryScale);
  p.baseOpifici = base;
  const usury = beforeUsury - p.scudi;
  const seized = pignoramenti ? foreclose(p) ?? undefined : undefined;
  // mercati e opifici pignorati non rendono più: le basi si riducono (quella degli opifici è proporzionale al loro numero oltre il primo)
  if (seized?.mercati) p.baseMercati = marketBase(p);
  if (seized?.opifici) p.baseOpifici = INT((base * (p.opificio - 1)) / (p.opificio - 1 + seized.opifici));
  const ka = wealthIndex(p);
  updateTitle(p, ka, !!victory.moderna, victory.soglie);
  const extra = seized ? { seized } : {};
  if (reachesThrone(p, ka, victory)) return { won: true, usury, tribute: [], ...extra };
  return { won: false, usury, tribute: calculateVassalTribute(players, a, esente), ...extra };
}
