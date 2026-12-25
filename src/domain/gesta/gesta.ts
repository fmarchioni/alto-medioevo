/**
 * Il motore delle grandi imprese (la carta del regno "impresa", docs/proposta-carta-del-regno.md §4): tre atti, uno all'anno,
 * ciascuno una scena del copione (copione.ts) che finisce riuscita o fallita. Riuscito l'ultimo atto, la carta è compiuta e il
 * signore sale al trono a fine anno. Un atto fallito costa la penale della carta (regno.ts) e si rifà dopo l'anno di attesa,
 * con la borsa ricostituita dal tesoro.
 *
 * Le risorse dell'impresa: la borsa (scudi stanziati alla scelta della carta, tolti dal tesoro), il favore delle potenze, gli
 * alleati convinti (che in battaglia portano uomini). Il seguito è l'esercito del signore quando si combatte.
 *
 * Qui solo dati e funzioni pure; gli agganci sono in Game (turn.ts: scenaGesta, rispondiGesta, assaltoGesta).
 */
import { hordeSize, uominiInCampo, winChance, type FactionId } from '../fazioni';
import { FEUDI } from '../rank';
import { Mulberry32 } from '../rng';
import { campoMinato, type Atto, type Copione, type Nodo, type StatoCopione } from './copione';
import { BARI } from './bari';
import { BENEVENTO } from './benevento';
import { MILANO } from './milano';
import { PALERMO } from './palermo';
import { VERONA } from './verona';
import { NAPOLI } from './napoli';
import { RAVENNA } from './ravenna';
import { ROMA } from './roma';
import { TORINO } from './torino';

export const GESTA = {
  /**
   * la borsa: questa parte del tesoro alla scelta della carta, almeno `borsaMin` scudi (se ci sono). A ogni atto chiuso il tesoro la
   * riporta piena, e se il tesoro è cresciuto la borsa cresce con lui (rinnova): l'impresa è dove finiscono gli scudi di troppo
   */
  borsa: 0.25,
  borsaMin: 2000,
  /** la guarnigione del nemico: questa parte di un'orda dell'anno, dietro mura che valgono `mura` volte (come il vantaggio di chi difende) */
  guarnigione: 0.6,
  mura: 1.25,
  /** i caduti di chi assale coi dadi: parte del suo esercito, vincendo o perdendo */
  perdite: { vinta: 0.15, persa: 0.4 },
  /**
   * Il computer, quando gioca l'impresa (un signore guidato dal computer): nelle battaglie conta questa parte della sua forza
   * (alleati compresi), e in ogni dialogo sbaglia battuta (una a caso fra quelle alla sua portata) con questa probabilità. Prima
   * della battaglia assolda mercenari finché la sua probabilità di vincere è sotto `sicura`, e manda il Bargello dietro al fellone
   * evaso con probabilità `caccia`.
   */
  bot: { forza: 0.5, errore: 0.3, sicura: 0, caccia: 1 },
  /**
   * Il tranello (Atto.tranello): a ogni tentativo di un atto c'è una mina con probabilità `presente`, sotto una battuta presa a
   * caso (campoMinato). Detta, scoppia con probabilità `scoppio` e l'atto fallisce; mai se era l'unica battuta che si poteva dire.
   */
  mina: { presente: 0.6, scoppio: 1 },
  /**
   * La caccia al fellone evaso (Caccia): a ogni tentativo di un atto con una battaglia, con probabilità `presente`, un fellone è
   * evaso e guida i nemici. Prenderlo al posto della battaglia costa `costo` della borsa iniziale; il Bargello dice due posti, e
   * uno è quello giusto. Se lo si manca, scappa e avverte i nemici: la battaglia si fa lo stesso, coi nemici per `nemici`.
   */
  caccia: { presente: 0.5, costo: 0.25, nemici: 1.25 },
  /** I mercenari prima di una battaglia: ogni volta costano `costo` della borsa iniziale e portano `uomini` (parte dell'esercito nemico), fino a `volte` volte */
  mercenari: { costo: 0.2, uomini: 0.15, volte: 2 },
  /**
   * I nemici crescono con la forza del signore: le battaglie sono tarate su un signore di forza `forzaRif` all'anno `annoRif`
   * (negli anni dopo, la stessa forza cresce come le orde). Un signore più forte trova nemici e alleati più numerosi, nella
   * proporzione (forza / riferimento) ^ `esponente`: un esercito più grande aiuta ancora, ma poco.
   */
  scala: { forzaRif: 250, annoRif: 15, esponente: 0.9 },
} as const;

/** Le imprese scritte, per città (FEUDI). */
export const COPIONI: Record<string, Copione> = { napoli: NAPOLI, bari: BARI, torino: TORINO, roma: ROMA, benevento: BENEVENTO, ravenna: RAVENNA, milano: MILANO, palermo: PALERMO, verona: VERONA };
const DI_FEUDO: Partial<Record<(typeof FEUDI)[number], string>> = { Neapolis: 'napoli', Barium: 'bari', Taurinum: 'torino', Roma: 'roma', Beneventum: 'benevento', Ravenna: 'ravenna', Mediolanum: 'milano', Panormus: 'palermo', Verona: 'verona' };

/** L'impresa della città `feudo` (indice in FEUDI), se è già scritta. */
export const copioneDi = (feudo: number): Copione | undefined => {
  const id = DI_FEUDO[FEUDI[feudo]];
  return id ? COPIONI[id] : undefined;
};

/** Lo stato dell'impresa in corso (CartaRegno.gesta). */
export interface StatoGesta extends StatoCopione {
  /** il copione (COPIONI) */
  id: string;
  /** l'atto in corso (da 0); uguale al numero degli atti: compiuta */
  atto: number;
  /** il nodo a cui si è arrivati nella scena dell'atto */
  nodo: string;
  /** l'anno (q) in cui si è giocato l'ultimo atto: uno all'anno */
  giocato?: number;
  /** la forza del nemico della battaglia dell'atto, moltiplicata dalle battute (l'assedio per fame, i patti rotti) */
  nemici: number;
  /** gli atti falliti */
  falliti?: number;
  /** la caccia al fellone dell'atto in corso (null: quest'atto non ce l'ha; si decide quando la scena arriva alla battaglia) */
  caccia?: Caccia | null;
  /** quante volte si sono assoldati i mercenari per la battaglia che viene (alleati.mercenari) */
  mercenari?: number;
  /** la mina dell'atto in corso (`nodo/battuta`, '' se quest'atto non ce l'ha: piazzaMina): si piazza alla prima battuta, e si toglie quando l'atto si chiude */
  mina?: string;
}

/** Il fellone evaso che guida i nemici dell'atto: dove può essere (due posti), in quale dei due è, e com'è finita la caccia. */
export interface Caccia {
  fellone: string;
  luoghi: [string, string];
  tana: 0 | 1;
  esito?: 'preso' | 'scappato';
}

/** I posti dove il Bargello dice che si nasconde il fellone evaso. */
export const LUOGHI_CACCIA = [
  'la locanda del ponte', 'il mulino vecchio', 'la grangia dei monaci', 'la torre diroccata', 'il bosco dei carbonai', 'la cava di pietra',
  'la palude delle anguille', 'il porto dei pescatori', "l'ospizio dei pellegrini", 'la fornace dei mattoni',
] as const;

/** «alla locanda del ponte», «al mulino vecchio», «all'ospizio dei pellegrini»: a + il posto. */
export const aLuogo = (l: string) => l.replace(/^la /, 'alla ').replace(/^il /, 'al ').replace(/^l'/, "all'");

/** La battaglia dell'atto ammette la caccia: vinta, l'atto è compiuto (la caccia ne prende il posto). */
export function cacciaPossibile(a: Atto, n: Nodo): boolean {
  if (n.tipo !== 'battaglia') return false;
  const v = a.nodi.find(x => x.id === n.vinta);
  return v?.tipo === 'fine' && v.riuscito;
}

/**
 * Decide la caccia dell'atto, se non è ancora decisa, quando la scena arriva alla battaglia `n`: con `presente` delle volte c'è.
 * `r`: la sorte; `fellone`: chi è evaso (Game lo sceglie fra quelli in prigione).
 */
export function piazzaCaccia(g: StatoGesta, n: Nodo, r: () => number, fellone: string): Caccia | undefined {
  const a = attoDi(g);
  if (g.caccia === undefined && a && n.tipo === 'battaglia') {
    if (!cacciaPossibile(a, n) || r() >= GESTA.caccia.presente) g.caccia = null;
    else {
      const i = Math.floor(r() * LUOGHI_CACCIA.length), j = (i + 1 + Math.floor(r() * (LUOGHI_CACCIA.length - 1))) % LUOGHI_CACCIA.length;
      g.caccia = { fellone, luoghi: [LUOGHI_CACCIA[i], LUOGHI_CACCIA[j]], tana: r() < 0.5 ? 0 : 1 };
    }
  }
  return g.caccia ?? undefined;
}

/** Quanto costa una caccia e una leva di mercenari, in scudi della borsa. */
export const costoCaccia = (g: StatoGesta) => Math.ceil(g.borsa0 * GESTA.caccia.costo);
export const costoMercenari = (g: StatoGesta) => Math.ceil(g.borsa0 * GESTA.mercenari.costo);

/** Si possono ancora assoldare mercenari (null) o perché no. */
export function bloccoMercenari(g: StatoGesta): string | null {
  if ((g.mercenari ?? 0) >= GESTA.mercenari.volte) return 'non se ne trovano altri';
  return g.borsa < costoMercenari(g) ? "la borsa dell'impresa non basta" : null;
}

/** I mercenari se ne vanno dopo la battaglia. */
export function congedaMercenari(g: StatoGesta): void {
  delete g.alleati.mercenari;
  delete g.mercenari;
}

export const copione = (g: StatoGesta): Copione => COPIONI[g.id];
export const attoDi = (g: StatoGesta): Atto | undefined => copione(g).atti[g.atto];

/** La borsa da stanziare con `scudi` nel tesoro. */
export const borsaPer = (scudi: number) => Math.max(0, Math.min(Math.floor(scudi), Math.max(GESTA.borsaMin, Math.floor(scudi * GESTA.borsa))));

/** Comincia l'impresa: la borsa (gli scudi da togliere al tesoro li dice `borsa`), il favore iniziale delle potenze, il primo atto. */
export function nuovaGesta(c: Copione, scudi: number): StatoGesta {
  const borsa = borsaPer(scudi);
  return { id: c.id, atto: 0, nodo: c.atti[0].inizio, nemici: 1, borsa, borsa0: borsa, favore: { ...c.potenze }, alleati: {}, segni: [] };
}

/** Quanto è avanti, da 0 a 1. */
export const avanzamentoGesta = (g: StatoGesta) => Math.min(1, g.atto / copione(g).atti.length);

/** L'atto di quest'anno è da giocare (uno all'anno). */
export const attoDaGiocare = (g: StatoGesta, q: number) => g.atto < copione(g).atti.length && g.giocato !== q;

/** Il nodo a cui si è. */
export function nodoDi(g: StatoGesta): Nodo | undefined {
  const a = attoDi(g);
  return a?.nodi.find(n => n.id === g.nodo);
}

/**
 * L'atto finisce: riuscito si passa al seguente (o l'impresa è compiuta), fallito si ricomincia l'atto dopo l'attesa. Con
 * `alleati` l'atto riesce solo con abbastanza alleati. Ritorna come è andata e, fallito, il testo che lo dice.
 */
export function chiudiAtto(g: StatoGesta, riuscito: boolean, q: number): { esito: 'avanti' | 'compiuta' | 'fallito'; testo?: string } {
  const c = copione(g), a = c.atti[g.atto];
  g.giocato = q;
  delete g.mina;
  delete g.caccia;
  congedaMercenari(g);
  if (riuscito && a.alleati && Object.keys(g.alleati).length < a.alleati[0]) return fallito(g, a.alleati[1]);
  if (!riuscito) return fallito(g);
  g.atto++;
  g.nemici = 1;
  if (g.atto >= c.atti.length) return { esito: 'compiuta' };
  g.nodo = c.atti[g.atto].inizio;
  return { esito: 'avanti' };
}

function fallito(g: StatoGesta, testo?: string): { esito: 'fallito'; testo?: string } {
  const a = copione(g).atti[g.atto];
  g.falliti = (g.falliti ?? 0) + 1;
  g.nodo = a.inizio;
  g.nemici = 1;
  // la lega del primo atto si rifà da capo
  if (g.atto === 0) {
    g.alleati = {};
    g.segni = [];
  }
  return { esito: 'fallito', ...(testo ? { testo } : {}) };
}

/** Piazza la mina dell'atto, se non è ancora deciso: con la sorte `r` in [0,1), nessuna o una delle battute del campo minato. */
export function piazzaMina(g: StatoGesta, r: number): string | undefined {
  const a = attoDi(g);
  if (g.mina === undefined && a) {
    const campo = campoMinato(a), p = GESTA.mina.presente;
    g.mina = campo.length && r < p ? campo[Math.min(campo.length - 1, Math.floor((r / p) * campo.length))] : '';
  }
  return g.mina || undefined;
}

/**
 * Riempie la borsa a ogni atto chiuso, riuscito o fallito, col tesoro (`scudi`): fino alla borsa iniziale, che cresce se il tesoro è
 * cresciuto (borsaPer). Ritorna gli scudi presi.
 */
export function ricostituisci(g: StatoGesta, scudi: number): number {
  g.borsa0 = Math.max(g.borsa0, borsaPer(scudi + g.borsa));
  const presi = Math.max(0, Math.min(Math.floor(scudi), g.borsa0 - g.borsa));
  g.borsa += presi;
  return presi;
}

/** Le forze della battaglia dell'atto, per il dado (uomini del conto delle orde) e per il campo animato (uomini veri). */
export interface ForzeGesta {
  fazione: FactionId;
  /** dado: la forza del nemico dietro le mura, e quella degli alleati */
  nemici: number;
  alleati: { id: string; forza: number }[];
  /** campo: i nemici e gli uomini di ogni alleato */
  campoNemici: number;
  campoAlleati: { id: string; uomini: number }[];
  mura: number;
  /** il nemico assale la città del signore (Nodo.difesa) */
  difesa: boolean;
}

/** Quanto crescono nemici e alleati per un signore di forza `forza` (GESTA.scala): almeno 1. */
export function scalaGesta(fazione: FactionId, q: number, forza: number): number {
  const { forzaRif, annoRif, esponente } = GESTA.scala;
  const rif = forzaRif * hordeSize(fazione, q, 0.5) / Math.max(1, hordeSize(fazione, annoRif, 0.5));
  return Math.max(1, Math.pow(Math.max(0, forza) / rif, esponente));
}

/** Nemici e alleati della battaglia dell'atto; `forza`: quella del signore che combatte (assente: come il riferimento). */
export function forzeGesta(g: StatoGesta, n: Extract<Nodo, { tipo: 'battaglia' }>, q: number, forza = 0): ForzeGesta {
  const sc = scalaGesta(n.fazione, q, forza), orda = hordeSize(n.fazione, q, 0.5) * sc, campo = uominiInCampo(n.fazione, hordeSize(n.fazione, q, 0.5), q) * sc;
  const k = GESTA.guarnigione * n.nemici * g.nemici, difesa = !!n.difesa;
  return {
    fazione: n.fazione,
    nemici: Math.round(orda * k * (!difesa && n.mura > 0 ? GESTA.mura : 1)),
    alleati: Object.entries(g.alleati).map(([id, x]) => ({ id, forza: Math.round(orda * x) })),
    campoNemici: Math.max(20, Math.round(campo * k)),
    campoAlleati: Object.entries(g.alleati).map(([id, x]) => ({ id, uomini: Math.round(campo * x) })),
    mura: difesa ? 0 : n.mura,
    difesa,
  };
}

/**
 * La probabilità di vincere la battaglia dell'atto coi dadi: `forza` quella del signore (all'assalto servi e soldati, come contro
 * le città; in difesa con le sue mura, Game.forzaSignore), e gli alleati con lui, dietro le stesse mura (`mura`) se difende.
 */
export const chanceGesta = (f: ForzeGesta, forza: number, mura = 1) => winChance(forza + f.alleati.reduce((s, a) => s + a.forza, 0) * mura, f.nemici);

/** I nomi degli alleati, per i testi. */
export const NOME_ALLEATO: Record<string, string> = {
  papato: 'le milizie del Papa', bisanzio: 'i Bizantini dello stratego', capua: 'i cavalieri di Capua', gaeta: 'gli uomini di Gaeta',
  tagmata: "i tagmata dell'imperatore", puglia: 'le milizie di Puglia',
  montanari: 'i montanari di Orso', vescovo: 'le milizie del vescovo',
  rioni: 'i rioni di Roma', guardie: 'le guardie comprate', nobili: 'gli uomini di Crescenzio',
  imperiali: "i cavalieri dell'imperatore", mercenari: 'i mercenari assoldati',
  milizie: 'le milizie di Ravenna', classe: "i vassalli dell'abbazia di Classe", veneziani: 'i Veneziani di Pietro',
  capitanei: "i capitanei dell'arcivescovo", bergamo: 'gli uomini del conte di Bergamo', berengario: 'i cavalieri di Berengario',
  jund: 'il jund di Palermo', girgenti: 'i Berberi di Girgenti', flotta: 'i rais della flotta', clero: 'il clero di Raterio', milone: 'i vassalli del conte Milone', bavaresi: 'i cavalieri di Arnolfo',
};

/** La sorte di un passo dell'impresa: un seme proprio dallo stato (anno, signore, atto, nodo), che non tocca la sequenza RND del C64. */
export function sorteGesta(q: number, i: number, rngState: number[], g: StatoGesta, chiave: string): Mulberry32 {
  let h = 0x811c9dc5;
  for (const ch of `${g.id}/${g.atto}/${g.falliti ?? 0}/${chiave}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return new Mulberry32(((q * 7919) ^ (i * 104729) ^ rngState.reduce((a, v) => (a ^ v) >>> 0, 0) ^ h) >>> 0);
}

/** Come si è chiuso un atto, per la scena: avanti, compiuta o fallito; chi lo dice e che cosa; la borsa ricostituita dal tesoro. */
export interface FineAtto {
  esito: 'avanti' | 'compiuta' | 'fallito';
  testo: string;
  chi: string;
  atto: string;
  borsa?: number;
}
