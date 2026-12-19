/**
 * Vista moderna: dalla fase di gioco alla scena sulla mappa (puro, senza DOM).
 *
 * La scena dice chi entra in città e da dove, che cosa brucia, dove salgono
 * le monete, se è notte o se il fiume è uscito. Non cambia nulla nello stato:
 * legge soltanto. `index.ts` la traduce in omini (walkers.ts) ed effetti
 * (effects.ts) quando la sua chiave cambia.
 */
import { pesteCitta } from '../../domain/borghi';
import { CAVALLETTE_SCIAMI, CAVALLETTE_SECONDI, fireTarget, hasEffetto, INCENDIO_FOCOLAI } from '../../domain/fatti';
import { ABILITA, type Abilita } from '../../domain/events';
import type { FactionId } from '../../domain/fazioni';
import type { EventOutcome, GameState } from '../../domain/types';
import { ID as SPADE, type SpadeState } from '../../expansions/spade-castelli/rules';
import { ID as VIE, type MercantiState } from '../../expansions/vie-mercanti/rules';
import { BANK_X, C, RING_1, RING_2, ROAD_X, ROAD_Y, type CityModel } from './layout';
import { stagioneOf } from './stato';
import { edgeOf, tilesOf, type Mode, type Pt, type Vita } from './walkers';
import { subExt } from '../../domain/vocazioni';
import { schieraGuerra } from '../../battaglia/sim';
import { graficaAoe } from './atlanti';

/** Luoghi della città a cui un copione può riferirsi; `placeOf` li traduce in tessere sulla pianta del momento. */
export type Luogo = 'nord' | 'ovest' | 'sud' | 'riva' | 'bosco' | 'palazzo' | 'piazza' | 'soglia-nord' | 'soglia-ovest' | 'soglia-sud' | 'soglia-est'
  | 'granaio' | 'mercato' | 'opificio' | 'chiesa' | 'mulino' | 'case' | 'campi'
  /** sulla strada del nord, appena fuori dalle mura esterne (le soglie stanno fra le due cerchie) */
  | 'fuori-nord'
  /** un passo oltre la porta nord più esterna: chi ci arriva è uscito dalla città */
  | 'oltre-porta-nord'
  /** la macchia dove si nascondono i briganti: oltre le mura, a nord-est della strada */
  | 'macchia'
  /**
   * l'udienza, sulla strada del nord: dove si ferma il messo e dove il signore gli sta davanti (in piazza; col palazzo chiuso dalla
   * seconda cerchia, che li nasconderebbe, fra le due cerchie), da dove viene il messo e da che lato del palazzo esce il signore
   */
  | 'udienza' | 'udienza-signore' | 'udienza-messo' | 'udienza-palazzo'
  /** la caserma di Spade e castelli (senza: il palazzo) */
  | 'caserma'
  /** il lazzaretto fuori dalle mura, se c'è (senza: la strada del sud, dove si portano i morti) */
  | 'lazzaretto'
  /** la strada che esce dalla città più vicina alla caserma (nord, ovest o sud): da lì parte l'esercito */
  | 'uscita-caserma';

export interface Gruppo {
  sprite: string;
  n: number;
  da: Luogo;
  a: Luogo;
  /** tessere al secondo */
  speed: number;
  mode: Mode;
  torce?: boolean;
  /** lascia cadere monete mentre corre (il ciambellano) */
  scia?: boolean;
  /** l'omino da prendere con un clic prima che arrivi (il ciambellano in fuga): la città avvisa chi aspetta (cacciaPreda) */
  preda?: boolean;
  /** gli omini da prendere con un clic, entro Scena.secondi (i capipopolo della rivolta): la città conta quanti (abilitaCitta) */
  bersaglio?: boolean;
  /** secondi prima di muoversi */
  attesa?: number;
  /** i soldati della colonna della guerra (uscita o ritorno): finché camminano si sente la marcia (citta/ambiente.ts) */
  marcia?: boolean;
  /** secondi per arrivare: si parte lungo la strada, a quella distanza dalla meta (la preda che deve uscire in fretta) */
  durata?: number;
  /** parte solo quando il gruppo con questo indice (prima di lui) è arrivato */
  dopo?: number;
  /** il colloquio col messo: le porte si alzano al suo passaggio, e la città avvisa quando tutti sono al loro posto (udienzaCitta) */
  udienza?: boolean;
}

/** Un incendio: dove e quanti focolai. */
export interface Fuoco {
  dove: Luogo;
  n: number;
  /** i focolai si spargono: metà sull'edificio (2×2), gli altri sulle case più vicine */
  sparsi?: boolean;
  /** si spengono con un clic, entro INCENDIO_SECONDI (l'incendio con la città: abilitaCitta) */
  spegnibili?: boolean;
}

export interface Scena {
  /** cambia quando la scena va rifatta */
  key: string;
  vita: Vita;
  gruppi: Gruppo[];
  /** incendi: luogo e quanti focolai */
  fuochi: Fuoco[];
  /** monete che salgono; `verso`: spinte in quella direzione (il riscatto va ai nemici) */
  monete?: { dove: Luogo; verso?: Luogo };
  polvere?: Luogo;
  tinta?: 'peste' | 'notte';
  alluvione?: boolean;
  /** le falle dell'argine da chiudere con un clic, entro `secondi` (l'alluvione con la città) */
  falle?: number;
  /** gli sciami di cavallette sui campi da scacciare con un clic, entro `secondi` (le cavallette con la città) */
  sciami?: number;
  /**
   * Con bersagli da cliccare (focolai spegnibili, falle, omini bersaglio): i secondi concessi, poi la città dice quanti se ne
   * sono presi (abilitaCitta). Assente: INCENDIO_SECONDI.
   */
  secondi?: number;
  /** vele sul fiume */
  barca?: boolean;
  /** croci al camposanto */
  croci?: boolean;
  festa?: boolean;
  /** dispendimenti: ciò che si costruisce compare fra la polvere di cantiere */
  cantiere?: boolean;
}

type Copione = Partial<Omit<Scena, 'key' | 'vita'>> & { folla?: number; nemici?: boolean };

const g = (sprite: string, n: number, da: Luogo, a: Luogo, speed = 2, mode: Mode = 'arriva', extra: Partial<Gruppo> = {}): Gruppo => ({ sprite, n, da, a, speed, mode, ...extra });

/** Da dove arriva ogni fazione, e con che figura. */
const FAZIONI: Record<FactionId, { sprite: string; da: Luogo; a: Luogo; speed: number; extra?: Copione }> = {
  franchi: { sprite: 'franco', da: 'nord', a: 'soglia-nord', speed: 2 },
  ungari: { sprite: 'ungaro', da: 'ovest', a: 'soglia-ovest', speed: 3.6, extra: { fuochi: [{ dove: 'campi', n: 4 }] } },
  longobardi: { sprite: 'longobardo', da: 'nord', a: 'soglia-nord', speed: 2 },
  bizantini: { sprite: 'bizantino', da: 'sud', a: 'soglia-sud', speed: 1.8 },
  saraceni: { sprite: 'saraceno', da: 'riva', a: 'soglia-est', speed: 2, extra: { barca: true } },
};
const FAZIONE_DI: Record<number, FactionId> = { 10: 'franchi', 11: 'ungari', 12: 'longobardi', 13: 'bizantini', 14: 'saraceni' };

const fazione = (f: FactionId, n = 5): Copione => {
  const k = FAZIONI[f];
  return { nemici: true, gruppi: [g(k.sprite, n, k.da, k.a, k.speed)], ...k.extra };
};

/** I doni portati da una fazione (imprevisto 2 con un'espansione o la Dinastia): i suoi uomini e l'asino carico, al palazzo. */
const doni = (f: FactionId): Copione => ({ gruppi: [g(FAZIONI[f].sprite, 3, 'nord', 'palazzo', 1.8), g('mercante-asino', 1, 'nord', 'palazzo', 1.8, 'arriva', { attesa: 2.5 })], monete: { dove: 'palazzo' } });

/** Imprevisti (src/domain/events.ts) e carte delle espansioni. */
const EVENTI: Record<number, Copione> = {
  1: { nemici: true, gruppi: [g('longobardo', 4, 'nord', 'soglia-nord')] },
  2: { gruppi: [g('saraceno', 3, 'nord', 'palazzo', 1.8), g('mercante-asino', 1, 'nord', 'palazzo', 1.8, 'arriva', { attesa: 2.5 })], monete: { dove: 'palazzo' } },
  3: { tinta: 'peste', folla: 0.2, croci: true, gruppi: [g('portatore', 1, 'piazza', 'lazzaretto', 0.7, 'va')] },
  4: { gruppi: [g('cavaliere', 1, 'nord', 'palazzo', 1.9), g('soldato', 5, 'nord', 'palazzo', 1.9, 'arriva', { attesa: 1 }), g('carretto', 1, 'nord', 'palazzo', 1.9, 'arriva', { attesa: 5 })], monete: { dove: 'palazzo' } },
  5: { alluvione: true, folla: 0.6 },
  6: { polvere: 'piazza', monete: { dove: 'piazza' }, gruppi: [g('contadino', 3, 'case', 'piazza', 1.6)] },
  7: { nemici: true, gruppi: [g('brigante', 5, 'bosco', 'soglia-nord', 2.3, 'arriva', { torce: true })] },
  8: { tinta: 'notte', folla: 0.3, gruppi: [g('signore', 1, 'palazzo', 'nord', 3.2, 'va', { scia: true, attesa: 1 })] },
  9: { folla: 0.5, gruppi: [g('contadino', 4, 'case', 'granaio', 2.2, 'arriva', { torce: true }), g('contadina', 3, 'case', 'granaio', 2.2, 'arriva', { torce: true, attesa: 1 })], fuochi: [{ dove: 'granaio', n: 3 }] },
  // i mercanti vessati lasciano la città: carri e asini carichi escono dal mercato verso sud
  17: { folla: 0.2, gruppi: [g('carretto', 1, 'mercato', 'sud', 1.1, 'va'), g('mercante-asino', 2, 'mercato', 'sud', 1.2, 'va', { attesa: 1 }), g('carretto', 1, 'mercato', 'sud', 1.1, 'va', { attesa: 3 })] },
  15: { gruppi: [g('monaco', 3, 'chiesa', 'palazzo', 1.2)] },
  16: { tinta: 'notte', folla: 0.3, gruppi: [g('mercante-asino', 2, 'nord', 'mercato', 1.6)] },
  101: { gruppi: [g('cavaliere-pesante', 1, 'nord', 'soglia-nord', 2), g('soldato', 4, 'nord', 'soglia-nord', 2, 'arriva', { attesa: 1 })] },
  102: { tinta: 'notte', folla: 0.3, gruppi: [g('brigante', 1, 'bosco', 'palazzo', 1.6)] },
  103: { gruppi: [g('monaco', 4, 'nord', 'piazza', 1.3)] },
  // Vie dei mercanti, le richieste: le nozze (corteo alla chiesa, festa), la cattedrale (i monaci e il carro dei manufatti,
  // polvere di cantiere), il legato del papa (a cavallo, con i monaci, al palazzo)
  111: { festa: true, gruppi: [g('dama', 1, 'palazzo', 'chiesa', 1), g('signore', 1, 'palazzo', 'chiesa', 1, 'arriva', { attesa: 0.8 }), g('contadina', 3, 'case', 'chiesa', 1.3, 'arriva', { attesa: 1.5 })] },
  112: { polvere: 'chiesa', gruppi: [g('monaco', 3, 'nord', 'chiesa', 1.2), g('carretto', 1, 'nord', 'chiesa', 1.1, 'arriva', { attesa: 3 })] },
  113: { gruppi: [g('cavaliere', 1, 'nord', 'palazzo', 1.6), g('monaco', 2, 'nord', 'palazzo', 1.6, 'arriva', { attesa: 1 })] },
  // le imprese mercantili: il vino annacquato (di notte, il carro dell'oste al mercato), il contrabbando (vele e muli alla
  // riva, di notte), il console comprato (le monete vanno a lui), il mercante fallito (il suo carro vuoto lascia la città)
  121: { tinta: 'notte', folla: 0.3, gruppi: [g('carretto', 1, 'case', 'mercato', 1)] },
  122: { tinta: 'notte', folla: 0.3, barca: true, gruppi: [g('mercante-asino', 2, 'riva', 'mercato', 1.4)] },
  123: { gruppi: [g('mercante-asino', 1, 'nord', 'palazzo', 1.5)], monete: { dove: 'palazzo', verso: 'nord' } },
  124: { folla: 0.6, gruppi: [g('carretto-vuoto', 1, 'mercato', 'sud', 1.1, 'va'), g('mercante-asino', 1, 'mercato', 'sud', 1.2, 'va', { attesa: 1.5 })] },
  // le vocazioni: il superiore rifiutato manda a chiedere conto (un cavaliere coi suoi armati al palazzo)
  131: { gruppi: [g('cavaliere-pesante', 1, 'nord', 'palazzo', 1.8), g('soldato', 3, 'nord', 'palazzo', 1.8, 'arriva', { attesa: 1 })] },
};
for (const [id, f] of Object.entries(FAZIONE_DI)) EVENTI[Number(id)] = fazione(f);

/**
 * La banda di briganti accampata nel feudo, sempre fuori dalle mura esterne: due si piantano sulla strada davanti alla
 * porta nord, gli altri fanno la spola fra la macchia e la strada. Non le soglie (stanno fra le due cerchie, dentro) né
 * il bosco (con una città piccola è vicino alle case), e non da una porta all'altra (il cammino passerebbe per la città).
 */
const BANDA: Gruppo[] = [
  g('brigante', 2, 'macchia', 'fuori-nord', 2, 'arriva'),
  g('brigante', 2, 'macchia', 'fuori-nord', 1.1, 'pendola', { attesa: 4 }),
];

/**
 * Spade e castelli: l'esercito partito per la guerra nell'anno `q` esce dalla caserma e lascia la città dalla porta più vicina, in fila: fanti, arcieri e
 * trabucchi, tanti omini quanti ne avrà sul campo di battaglia (schieraGuerra). Se lo scontro è già pronto (la fase delle
 * battaglie) i numeri sono i suoi; se no si stimano con i soldati che il nemico ha adesso.
 */
function colonnaGuerra(st: GameState, i: number, q: number): Gruppo[] {
  const s = subExt<SpadeState>(st, SPADE), ph = st.phase;
  if (!s) return [];
  const aoe = graficaAoe(), V = 1.3, FILA = 0.85;
  const out: Gruppo[] = [];
  let attesa = 0.8;
  for (const c of (s.campagne ?? []).filter(x => x.owner === i && x.q === q)) {
    const sc = ph.kind === 'battaglie' ? ph.scontri.find(x => x.attacker === i && x.target === c.target && x.round === 1) : undefined;
    const d = st.players[c.target];
    const k = sc ? schieraGuerra(sc.n, sc.difensori, sc.servi, sc.cat) : schieraGuerra(c.n + (c.merc ?? 0), s.soldati[c.target] ?? 0, d?.servi ?? 0, c.cat);
    // in doppia fila: ogni fila di due tiene FILA tessere
    for (const [sprite, n] of [[aoe ? 'fante' : 'soldato', k.fanti], [aoe ? 'arciere' : 'soldato', k.arcieri]] as const) {
      if (!n) continue;
      out.push(g(sprite, n, 'caserma', 'uscita-caserma', V, 'va', { attesa, marcia: true }));
      attesa += (Math.ceil(n / 2) * FILA) / V + 0.3;
    }
    // i trabucchi, ingombranti, uno dietro l'altro
    for (let t = 0; t < k.trabucchi; t++) {
      out.push(g(aoe ? 'trabucco-carro' : 'carretto', 1, 'caserma', 'uscita-caserma', V, 'va', { attesa: attesa + 0.4, marcia: true }));
      attesa += 2.2 / V;
    }
    attesa += 1;
  }
  return out;
}

/**
 * Spade e castelli: le schiere tornate a casa all'inizio del turno del signore `i` (dalle guerre, dalle condotte delle potenze,
 * dalla leva dei Franchi) entrano in città dalla porta più vicina alla caserma e vi rientrano: è la colonna della guerra al
 * contrario, con tanti omini quanti ne avrebbe sul campo una schiera di quei soldati, e i trabucchi in coda.
 */
export function ritornoSoldati(st: GameState, i: number): Gruppo[] {
  const s = subExt<SpadeState>(st, SPADE);
  if (!s || st.current !== i) return [];
  let n = 0, cat = 0;
  for (const d of s.inbox ?? []) {
    if (d.k === 'returned') {
      n += d.n;
      cat += d.cat ?? 0;
    } else if (d.k === 'condottaTornata') n += d.n;
  }
  if (!n && !cat) return [];
  const aoe = graficaAoe(), V = 1.3, FILA = 0.85;
  const k = schieraGuerra(n, 0, 0, Math.min(cat, 3));
  const out: Gruppo[] = [];
  let attesa = 0.8;
  for (const [sprite, q] of [[aoe ? 'fante' : 'soldato', k.fanti], [aoe ? 'arciere' : 'soldato', k.arcieri]] as const) {
    if (!q) continue;
    out.push(g(sprite, q, 'uscita-caserma', 'caserma', V, 'va', { attesa, marcia: true }));
    attesa += (Math.ceil(q / 2) * FILA) / V + 0.3;
  }
  for (let t = 0; t < k.trabucchi; t++) {
    out.push(g(aoe ? 'trabucco-carro' : 'carretto', 1, 'uscita-caserma', 'caserma', V, 'va', { attesa: attesa + 0.4, marcia: true }));
    attesa += 2.2 / V;
  }
  return out;
}

/** Fatti del reame (src/domain/fatti.ts) che hanno qualcosa da far vedere. */
/** Secondi per spegnere i focolai dell'incendio (Game.spegniIncendio): finito il tempo, quelli accesi bruciano. */
export const INCENDIO_SECONDI = 4;

/** L'incendio con la città: sull'edificio che brucia (fireTarget) e sulle case accanto; prima da spegnere, poi acceso o domato. */
function incendio(st: GameState, i: number, fase: 'fiamme' | 'acceso' | 'domato'): Copione {
  const p = st.players[i], t = p ? fireTarget(p) : 'grano', dove: Luogo = t === 'grano' ? 'granaio' : t;
  if (fase === 'domato') return { folla: 0.7, polvere: dove };
  return { folla: 0.5, fuochi: [{ dove, n: INCENDIO_FOCOLAI, sparsi: true, ...(fase === 'fiamme' ? { spegnibili: true } : {}) }] };
}

/**
 * Gli imprevisti di abilità (events.ts ABILITA, Game.esitoAbilita). La rivolta: fra i contadini con le torce che corrono al
 * granaio, i capipopolo incappucciati, da prendere con un clic prima che arrivino; presi tutti, i soldati li portano al palazzo
 * e la folla si sbanda; se no il granaio brucia, tanto meno quanti più capi si sono presi. L'alluvione: il fiume sale e
 * l'argine cede in più punti; ogni falla chiusa con un clic toglie la sua parte del danno.
 */
function abilita(k: Abilita, riusciti?: number): Copione {
  const { n, secondi } = ABILITA[k];
  if (k === 'rivolta') {
    if (riusciti === undefined) return {
      folla: 0.5, secondi,
      gruppi: [
        g('contadino', 4, 'case', 'granaio', 1.6, 'arriva', { torce: true, durata: secondi + 0.6 }),
        g('contadina', 3, 'case', 'granaio', 1.6, 'arriva', { torce: true, durata: secondi + 1 }),
        g('brigante', n, 'case', 'granaio', 1.6, 'arriva', { torce: true, bersaglio: true, durata: secondi }),
      ],
    };
    if (riusciti >= n) return { folla: 0.6, gruppi: [g('soldato', 2, 'granaio', 'palazzo', 1.1, 'arriva'), g('brigante', n, 'granaio', 'palazzo', 1.1, 'arriva', { attesa: 0.4 })] };
    return { ...EVENTI[9], fuochi: [{ dove: 'granaio', n: Math.max(1, 3 - riusciti) }] };
  }
  if (riusciti === undefined) return { alluvione: true, folla: 0.6, falle: n, secondi };
  return riusciti >= n ? { folla: 0.7, polvere: 'riva' } : EVENTI[5];
}

/** Secondi che ha chi gioca per cliccare il ciambellano prima che passi la porta. */
export const CACCIA_SECONDI = 2;

/**
 * Il ciambellano infedele con la città (Game.inseguiCiambellano): vestito di verde corre verso la porta nord
 * perdendo monete, e in CACCIA_SECONDI è fuori; preso, le guardie lo riportano al palazzo; fuggito, il tesoro se ne va con lui.
 */
const CACCIA: Record<'fuga' | 'preso' | 'fuggito', Copione> = {
  fuga: { gruppi: [g('ciambellano', 1, 'palazzo', 'oltre-porta-nord', 4, 'va', { preda: true, scia: true, durata: CACCIA_SECONDI })] },
  preso: { gruppi: [g('soldato', 2, 'piazza', 'palazzo', 1.1, 'arriva'), g('ciambellano', 1, 'piazza', 'palazzo', 1.1, 'arriva', { attesa: 0.4 })], monete: { dove: 'palazzo' } },
  fuggito: { folla: 0.6, monete: { dove: 'palazzo', verso: 'nord' } },
};

/**
 * Le cavallette con la città (Game.scacciaCavallette): gli sciami ronzano sui campi e i contadini scappano; scacciati tutti,
 * i contadini tornano ai campi; se no, la nube e la fuga di sempre.
 */
function cavallette(presi?: number): Copione {
  if (presi === undefined) return { folla: 0.6, sciami: CAVALLETTE_SCIAMI, secondi: CAVALLETTE_SECONDI, gruppi: [g('contadino', 3, 'campi', 'case', 2.4), g('contadina', 2, 'campi', 'case', 2.4, 'arriva', { attesa: 0.6 })] };
  if (presi >= CAVALLETTE_SCIAMI) return { folla: 0.7, gruppi: [g('contadino', 3, 'case', 'campi', 1.4), g('contadina', 2, 'case', 'campi', 1.4, 'arriva', { attesa: 0.6 })] };
  return FATTI.cavallette;
}

const FATTI: Record<string, Copione> = {
  ciambellano: EVENTI[8],
  immigrati: { gruppi: [g('contadino', 3, 'nord', 'piazza', 1.5), g('contadina', 3, 'nord', 'piazza', 1.5, 'arriva', { attesa: 1.5 })] },
  eredita: { gruppi: [g('mercante-asino', 1, 'nord', 'palazzo', 1.6)], monete: { dove: 'palazzo' } },
  incendio: { fuochi: [{ dove: 'case', n: 4 }] },
  reliquia: { gruppi: [g('monaco', 4, 'nord', 'chiesa', 1.1)] },
  visitaRe: { gruppi: [g('cavaliere-pesante', 1, 'nord', 'palazzo', 1.7), g('cavaliere', 3, 'nord', 'palazzo', 1.7, 'arriva', { attesa: 1 })] },
  decima: { gruppi: [g('monaco', 3, 'chiesa', 'palazzo', 1.2)] },
  mulino: { polvere: 'mulino' },
  mulinoGuasto: { polvere: 'mulino' },
  piogge: { alluvione: true },
  // le cavallette: una nube sui campi, e i contadini che scappano a casa
  cavallette: { polvere: 'campi', folla: 0.6, gruppi: [g('contadino', 3, 'campi', 'case', 2.4), g('contadina', 2, 'campi', 'case', 2.4, 'arriva', { attesa: 0.6 })] },
  // la muffa nei granai: il grano guasto esce sul carro, verso sud
  muffa: { polvere: 'granaio', gruppi: [g('carretto', 1, 'granaio', 'sud', 1, 'va'), g('contadino', 2, 'granaio', 'case', 1.2, 'va', { attesa: 2 })] },
};

/**
 * Vie dei mercanti: quante carovane partono dal feudo `i` in questo suo turno. Quelle spedite ora
 * alla fiera e quelle del fondaco partite quest'anno; una merce comprata al fondaco dopo il turno
 * del venditore (l'anno scorso, da chi gioca dopo di lui) parte all'inizio del suo turno seguente.
 */
function partenze(st: GameState, i: number): number {
  const s = subExt<MercantiState>(st, VIE);
  if (!s) return 0;
  const fondaco = (s.carovane ?? []).filter(c => c.seller === i && c.partita !== undefined
    && (c.partita === st.q ? c.buyer < i : c.partita === st.q - 1 && c.buyer > i)).length;
  const fiera = (s.impegni ?? []).filter(x => x.player === i && x.spedito?.q === st.q).length;
  return fondaco + fiera;
}

/**
 * Vie dei mercanti: le carovane tornate quest'anno al signore di turno (la posta dell'anno). Carico: merce comprata che arriva;
 * scarico: il carretto che ha consegnato e riporta il denaro (fondaco o fiera).
 */
function arrivi(st: GameState, i: number): { carichi: number; vuoti: number } {
  const s = subExt<MercantiState>(st, VIE);
  if (!s || st.current !== i) return { carichi: 0, vuoti: 0 };
  const posta = s.inbox ?? [];
  return { carichi: posta.filter(d => d.k === 'caravanIn').length, vuoti: posta.filter(d => d.k === 'caravanPaid' || d.k === 'fieraPagata').length };
}

/** Come è andata con i nemici, per decidere se fuggono, bruciano o incassano. */
export function esitoOf(o: EventOutcome | undefined): 'fuga' | 'sconfitta' | 'riscatto' | 'patto' | null {
  if (!o || (!o.choice && !o.option && o.win === undefined)) return null;
  if (o.option === 'matrimonio' || o.option === 'vassallo' || o.option === 'protettorato' || o.option === 'accordi') return 'patto';
  const won = o.win ?? (o.choice === 'pugna' ? o.scudi >= 0 : undefined);
  if (won === true) return 'fuga';
  if (won === false || o.option === 'saccheggio') return 'sconfitta';
  return 'riscatto';
}

/** Dopo la scelta: i nemici fuggono, se ne vanno col riscatto o lasciando le case in fiamme, oppure restano da alleati. */
function conEsito(c: Copione, esito: NonNullable<ReturnType<typeof esitoOf>>): Copione {
  const gruppi = (c.gruppi ?? []).map(x => ({ ...x, torce: x.torce && esito === 'sconfitta' }));
  const barca = c.barca;
  switch (esito) {
    case 'fuga': return { gruppi: gruppi.map(x => ({ ...x, mode: 'parte' as Mode, speed: x.speed * 2.2, attesa: 0.3 })), barca };
    case 'sconfitta': return { gruppi: gruppi.map(x => ({ ...x, mode: 'parte' as Mode, attesa: 3 })), fuochi: [...(c.fuochi ?? []), { dove: 'case', n: 3 }], folla: 0.4, barca };
    case 'riscatto': return { gruppi: gruppi.map(x => ({ ...x, mode: 'parte' as Mode, speed: x.speed * 0.8, attesa: 3.5 })), monete: { dove: 'palazzo', verso: gruppi[0]?.a }, barca };
    case 'patto': return { gruppi: gruppi.map(x => ({ ...x, mode: 'fermo' as Mode })), barca };
  }
}

/**
 * Ciò che resta di un fatto o di un imprevisto quando la sua vignetta si chiude: i rivoltosi con le
 * torce restano dove sono arrivati e gli alleati di un patto restano in città; i visitatori (il mercante
 * dell'eredità, il re, i monaci) se ne sono andati con la vignetta. I fuochi bruciano, il fiume resta
 * fuori, la peste svuota le strade. Monete, polvere e notte erano del momento e svaniscono; la vela
 * resta solo se resta anche qualcuno.
 */
function strascico(c: Copione): Copione | null {
  const gruppi = (c.gruppi ?? []).filter(x => x.mode === 'fermo' || (x.mode === 'arriva' && x.torce)).map(({ bersaglio: _, ...x }) => ({ ...x, mode: 'fermo' as Mode, attesa: 0 }));
  const s: Copione = {
    ...(gruppi.length ? { gruppi } : {}), ...(c.fuochi?.length ? { fuochi: c.fuochi } : {}), ...(c.folla !== undefined ? { folla: c.folla } : {}),
    ...(c.tinta === 'peste' ? { tinta: 'peste' as const } : {}), ...(c.alluvione ? { alluvione: true } : {}), ...(c.croci ? { croci: true } : {}),
    ...(c.barca && gruppi.length ? { barca: true } : {}),
  };
  return Object.keys(s).length ? s : null;
}

/**
 * Strascichi del turno in corso, per signore: l'ultimo fatto o imprevisto con qualcosa da lasciare sulla mappa.
 * Vivono nella vista, non nello stato di gioco: ricaricando la pagina a metà turno si perdono, e va bene così.
 */
let strascichiQ = -1;
const strascichi = new Map<string, { c: Copione; tag: string }>();

/** Due strascichi insieme (il fatto d'inizio turno e l'imprevisto): si sommano. */
const somma = (a: Copione, b: Copione): Copione => ({
  ...a, ...b, gruppi: [...(a.gruppi ?? []), ...(b.gruppi ?? [])], fuochi: [...(a.fuochi ?? []), ...(b.fuochi ?? [])],
  ...(a.folla !== undefined || b.folla !== undefined ? { folla: Math.min(a.folla ?? 1, b.folla ?? 1) } : {}),
});

/**
 * La scena per il feudo `i`. `quiet`: si guarda la città senza che vi accada
 * nulla (veduta di fine anno, feudo di un altro signore).
 */
/** `guerraQ`: nella veduta di fine anno, l'anno (q) di cui si mostra l'esercito che parte per la guerra (colonnaGuerra). */
export function sceneOf(st: GameState, i: number, quiet = false, guerraQ?: number, udienza?: Udienza | null): Scena {
  if (udienza && !quiet) return conUdienza(sceneOf(st, i), udienza);
  const p = st.players[i], ph = st.phase;
  const soldati = subExt<SpadeState>(st, SPADE)?.soldati?.[i] ?? 0;
  const vita: Vita = { servi: p?.servi ?? 0, mercati: (p?.mercato ?? 1) - 1, soldati, piani: p?.palazzo ?? 0, folla: 1, mercato: false, raccolto: stagioneOf(ph.kind) === 'raccolto' };
  if (strascichiQ !== st.q) {
    strascichiQ = st.q;
    strascichi.clear();
  }
  let c: Copione = {}, tag = '';
  if (!quiet && i === st.current) {
    // l'ultima vista della vignetta decide che cosa resta (dopo la scelta: l'esito, non l'arrivo)
    const ricorda = (k: 'fatto' | 'evento') => {
      const s = strascico(c);
      if (s) strascichi.set(`${i}|${k}`, { c: s, tag });
      else strascichi.delete(`${i}|${k}`);
    };
    if (ph.kind === 'evento') {
      // il ciambellano con la città: prima fugge fra la gente (da prendere con un clic), poi è preso o è fuggito
      const caccia = ph.eventId === 8 && (ph.caccia || ph.outcome?.preso !== undefined);
      // la rivolta e l'alluvione con la città: prima i bersagli da cliccare, poi l'esito secondo quanti se ne sono presi
      const k = ph.abilita ?? (ph.outcome?.riusciti !== undefined ? (ph.eventId === ABILITA.rivolta.evento ? 'rivolta' : ph.eventId === ABILITA.alluvione.evento ? 'alluvione' : null) : null);
      const base = k ? abilita(k, ph.awaitingChoice ? undefined : ph.outcome?.riusciti) : caccia ? CACCIA[ph.awaitingChoice ? 'fuga' : ph.outcome?.preso ? 'preso' : 'fuggito'] : ph.faction ? fazione(ph.faction, Math.max(3, Math.min(7, Math.round(3 + (ph.nemici ?? 0) / 300)))) : ph.outcome?.dono ? doni(ph.outcome.dono) : EVENTI[ph.eventId] ?? {};
      const esito = base.nemici && !ph.awaitingChoice ? esitoOf(ph.outcome) : null;
      c = esito ? conEsito(base, esito) : base;
      tag = k ? `${ph.eventId}:abilita-${ph.awaitingChoice ? 'prima' : ph.outcome?.riusciti}` : `${ph.eventId}:${ph.faction ?? ph.outcome?.dono ?? ''}:${esito ?? (caccia ? `caccia-${ph.awaitingChoice ? 'fuga' : ph.outcome?.preso ? 'preso' : 'fuggito'}` : 'arrivo')}`;
      ricorda('evento');
    } else if (ph.kind === 'fatto') {
      // l'incendio con la città: i focolai da spegnere; poi brucia (nessuno spento) o è domato
      const fuoco = ph.id === 'incendio' && (ph.fiamme || ph.outcome?.danno !== undefined || !!st.options?.citta);
      const fase = ph.fiamme && ph.awaitingChoice ? 'fiamme' : ph.outcome?.danno !== undefined ? 'domato' : 'acceso';
      // le cavallette con la città: prima gli sciami da scacciare, poi l'esito secondo quanti se ne sono scacciati
      const sciami = ph.id === 'cavallette' && (ph.sciami || ph.outcome?.presi !== undefined);
      // il ciambellano con la città: prima la fuga, poi preso (portato a palazzo) o fuggito
      const fuga = ph.id === 'ciambellano' && (ph.caccia || ph.preso || ph.outcome?.preso !== undefined);
      const stato = ph.caccia && ph.awaitingChoice ? 'fuga' : ph.preso || ph.outcome?.preso ? 'preso' : 'fuggito';
      c = fuoco ? incendio(st, i, fase) : sciami ? cavallette(ph.sciami && ph.awaitingChoice ? undefined : ph.outcome?.presi) : fuga ? CACCIA[stato] : FATTI[ph.id] ?? {};
      tag = fuoco ? `incendio-${fase}` : sciami ? `cavallette-${ph.sciami && ph.awaitingChoice ? 'prima' : ph.outcome?.presi}` : fuga ? `ciambellano-${stato}` : ph.id;
      ricorda('fatto');
    } else {
      // finita la vignetta, l'imprevisto (o il fatto) resta sulla mappa fino alla fine del turno
      const resti = ph.kind === 'fine' ? [] : [strascichi.get(`${i}|fatto`), strascichi.get(`${i}|evento`)].filter(x => !!x);
      if (resti.length) {
        c = resti.map(x => x.c).reduce(somma);
        tag = `strascico:${resti.map(x => x.tag).join('+')}`;
      }
      const proprio: Copione =
        ph.kind === 'rendite' ? { gruppi: [g('carretto', 1, 'campi', 'granaio', 1.1, 'va'), g('contadino', 2, 'campi', 'granaio', 1.1, 'va', { attesa: 2 })] }
        : ph.kind === 'fine' && ph.winner === i ? { festa: true, gruppi: [g('dama', 1, 'piazza', 'palazzo', 1, 'arriva'), g('signore', 1, 'piazza', 'palazzo', 1, 'arriva', { attesa: 1 })] }
        : {};
      c = { ...c, ...proprio, gruppi: [...(c.gruppi ?? []), ...(proprio.gruppi ?? [])] };
      // Spade e castelli: all'inizio del turno, mentre si contano le rendite, le schiere tornate entrano in città
      if (ph.kind === 'rendite') {
        const reduci = ritornoSoldati(st, i);
        if (reduci.length) {
          c.gruppi = [...(c.gruppi ?? []), ...reduci];
          tag += `:reduci${reduci.reduce((a, x) => a + x.n, 0)}`;
        }
      }
      if (ph.kind === 'commercio' || ph.kind === 'signori') {
        vita.mercato = true;
        // Vie dei mercanti: le carovane partite quest'anno escono dal mercato verso sud, in primo piano
        const n = partenze(st, i);
        if (n) {
          c.gruppi = [...(c.gruppi ?? []), ...Array.from({ length: Math.min(n, 3) }, (_, k) => g('carretto', 1, 'mercato', 'sud', 1.1, 'va', { attesa: k * 2.5 }))];
          tag += `:carovane${n}`;
        }
        // e quelle tornate: cariche di merce comprata, o scariche dopo la consegna; entrano da sud fino al mercato
        const { carichi, vuoti } = arrivi(st, i);
        const tornano = [...Array<string>(Math.min(carichi, 2)).fill('carretto'), ...Array<string>(Math.min(vuoti, 2)).fill('carretto-vuoto')];
        if (tornano.length) {
          c.gruppi = [...(c.gruppi ?? []), ...tornano.map((sp, k) => g(sp, 1, 'sud', 'mercato', 1.1, 'arriva', { attesa: 1.5 + k * 2.5 }))];
          tag += `:arrivi${carichi}-${vuoti}`;
        }
      }
    }
  }
  // la veduta di fine anno: l'esercito mandato all'attacco esce dalla caserma e lascia la città
  if (quiet && guerraQ !== undefined) {
    const col = colonnaGuerra(st, i, guerraQ);
    if (col.length) {
      c = { ...c, gruppi: [...(c.gruppi ?? []), ...col] };
      tag += `:guerra${col.reduce((a, x) => a + x.n, 0)}`;
    }
  }
  // la peste in città dura tutto l'anno, in ogni fase e anche a guardarla da fuori: strade vuote, croci e portatori
  if (p && pesteCitta(p, st.q) && ph.kind !== 'fine' && c.tinta !== 'peste') {
    // l'imprevisto o il fatto in corso si vede lo stesso; spariscono i carri e i contadini di ogni giorno
    c = { ...c, tinta: 'peste', croci: true, folla: 0.2, gruppi: ph.kind === 'evento' || ph.kind === 'fatto' ? c.gruppi : [] };
    tag += ':peste';
  }
  if (c.tinta === 'peste') {
    vita.peste = true;
    vita.mercato = false;
  }
  // Spade e castelli: finché la banda di briganti resta nel feudo, si aggira fuori dalle mura fra il bosco e le porte
  // (anche nella veduta di fine anno); scacciata o pagata, la scena si rifà senza
  if (subExt<SpadeState>(st, SPADE)?.brigands === i && !(c.gruppi ?? []).some(x => x.sprite === 'brigante')) {
    c = { ...c, gruppi: [...(c.gruppi ?? []), ...BANDA] };
    tag += ':briganti';
  }
  vita.folla = c.folla ?? 1;
  // la reliquia del santo: finché i pellegrini lasciano offerte (non con la peste: le porte sono chiuse)
  if (p && hasEffetto(p, 'reliquia') && !vita.peste) {
    vita.reliquia = true;
    tag += ':reliquia';
  }
  return {
    key: `${st.q}|${i}|${quiet ? 'quiete' : ph.kind}|${tag}`,
    vita, gruppi: c.gruppi ?? [], fuochi: c.fuochi ?? [],
    ...(c.monete ? { monete: c.monete } : {}), ...(c.polvere ? { polvere: c.polvere } : {}), ...(c.tinta ? { tinta: c.tinta } : {}),
    ...(c.alluvione ? { alluvione: true } : {}), ...(c.barca ? { barca: true } : {}), ...(c.croci ? { croci: true } : {}), ...(c.festa ? { festa: true } : {}),
    ...(c.falle ? { falle: c.falle } : {}), ...(c.sciami ? { sciami: c.sciami } : {}), ...(c.secondi ? { secondi: c.secondi } : {}),
    ...(!quiet && i === st.current && ph.kind === 'investimenti' ? { cantiere: true } : {}),
  };
}

/**
 * Il messo con una proposta di pace o d'alleanza: entra a cavallo dalla porta nord e si ferma in piazza; allora il signore esce dal
 * palazzo e gli si mette davanti. Data la risposta (`congedo`), il signore rientra e il messo riparte per dov'è venuto.
 */
export interface Udienza { key: string; congedo: boolean }
function conUdienza(s: Scena, u: Udienza): Scena {
  const mode: Mode = u.congedo ? 'parte' : 'arriva';
  const due = [
    g('cavaliere', 1, 'udienza-messo', 'udienza', 2.4, mode, { udienza: true, ...(u.congedo ? { attesa: 0.8 } : {}) }),
    g('signore', 1, 'udienza-palazzo', 'udienza-signore', 1.2, mode, { udienza: true, ...(u.congedo ? { attesa: 0.3 } : { dopo: 0 }) }),
  ];
  // mentre si parlano la strada è loro: carri e reduci si vedono dopo
  return { ...s, key: `${s.key}|udienza-${u.key}-${mode}`, gruppi: u.congedo ? [...due, ...s.gruppi] : due };
}

/** Un luogo del copione sulla pianta di questa città; `k` distingue i posti di uno stesso luogo (più case, più campi). */
export function placeOf(m: CityModel, l: Luogo, k = 0): Pt {
  const D = edgeOf(m), first = (kind: string) => m.objects.find(o => o.kind === kind);
  const at = (kind: string, fallback: Pt): Pt => {
    const o = first(kind);
    return o ? [o.gx, o.gy] : fallback;
  };
  switch (l) {
    case 'nord': return [ROAD_X, C - D];
    case 'ovest': return [C - D, ROAD_Y];
    case 'sud': return [ROAD_X, C + D];
    case 'riva': return [BANK_X - 1, ROAD_Y];
    case 'bosco': return [ROAD_X + 3, C - D + 2];
    case 'palazzo': return [C, C + 2];
    case 'piazza': return [C + 2, C - 1 + (k % 3)];
    case 'soglia-nord': return [ROAD_X, C - RING_1 - 2];
    case 'soglia-ovest': return [C - RING_1 - 2, ROAD_Y];
    case 'soglia-sud': return [ROAD_X, C + RING_1 + 2];
    case 'soglia-est': return [C + RING_1 + 2, ROAD_Y];
    case 'fuori-nord': return [ROAD_X, C - RING_2 - 3];
    case 'oltre-porta-nord': {
      const porta = m.objects.filter(o => o.kind === 'porta' && o.gx === ROAD_X && o.gy < C).sort((a, b) => a.gy - b.gy)[0];
      return porta ? [porta.gx, porta.gy - 1] : placeOf(m, 'soglia-nord');
    }
    case 'macchia': return [ROAD_X + 4, C - RING_2 - 6];
    case 'udienza': return [ROAD_X, (m.mura ?? 0) >= 2 ? C - RING_1 - 4 : C];
    case 'udienza-signore': return [ROAD_X, placeOf(m, 'udienza')[1] + 1];
    case 'udienza-messo': return [ROAD_X, C - RING_2 - ((m.mura ?? 0) >= 1 ? 6 : 1)];
    case 'udienza-palazzo': return (m.mura ?? 0) >= 2 ? [C + 1, C - 2] : [C, C + 2];
    case 'caserma': return at('caserma', [C, C + 2]);
    case 'lazzaretto': return at('lazzaretto', placeOf(m, 'sud'));
    case 'uscita-caserma': {
      const [x, y] = placeOf(m, 'caserma');
      return (['nord', 'ovest', 'sud'] as const).map(l => placeOf(m, l)).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0];
    }
    case 'granaio': return at('granaio', [C, C + 2]);
    case 'opificio': return at('opificio', at('mercato', [C + 2, C + 2]));
    case 'mercato': return at('mercato', at('fondaco', [C + 2, C + 2]));
    case 'chiesa': return at('chiesa', [C - 2, C]);
    case 'mulino': return at('mulino', [BANK_X - 1, C - 1]);
    case 'case': {
      const h = m.objects.filter(o => o.kind === 'casa');
      const o = h[(k * 7 + 3) % Math.max(1, h.length)];
      return o ? [o.gx, o.gy] : [C + 2, C + 3];
    }
    case 'campi': {
      const f = tilesOf(m, s => s.startsWith('grano') || s === 'arato');
      return f.length ? f[(k * 5 + 1) % f.length] : [C - 6, C - 6];
    }
  }
}

/** Per i test: i copioni degli imprevisti e dei fatti (ognuno deve avere il suo). */
export { EVENTI as SCENE_EVENTI, FATTI as SCENE_FATTI };
