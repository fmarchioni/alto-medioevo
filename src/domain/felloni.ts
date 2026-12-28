/**
 * I felloni (opzione `felloni`, regolamento: docs/felloni.md): sei sabotatori al servizio segreto dei signori. Il padrone li manda a
 * colpire una città, che l'anno dopo subisce la loro disgrazia; gli altri li cercano col Bargello, che non dice mai «è qui», annotano
 * nel proprio taccuino e mandano i gendarmi per la taglia. Qui lo stato, i numeri e le regole; Game (turn.ts) le espone al signore di turno.
 *
 * Segreti: chi è il padrone, dov'è la tana, gli ordini, i taccuini e gli avvisi. Pubblici: colpi, taglie, arresti, trattative.
 * La sorte ha un generatore proprio salvato nella partita: la sequenza RND del motore non cambia.
 */
import { nomeBorgo, pesteCitta } from './borghi';
import { renditaMercati } from './economy';
import { ha, PERSONAGGI } from './personaggi';
import { FEUDI } from './rank';
import { Mulberry32 } from './rng';
import type { ActionResult, GameState, Player } from './types';
import { vietato } from './vocazioni';
import type { Contratto } from '../expansions/vie-mercanti/fiera';

export type FelloneId = 'tizzone' | 'baldaccio' | 'chiusa' | 'sgraffigna' | 'sabotto' | 'arringo';
export const FELLONI_ID: readonly FelloneId[] = ['tizzone', 'baldaccio', 'chiusa', 'sgraffigna', 'sabotto', 'arringo'];
export const NOME_FELLONE: Record<FelloneId, string> = {
  tizzone: 'Mastro Tizzone', baldaccio: 'Baldaccio il Falsadenari', chiusa: 'Mastro Chiusa', sgraffigna: 'Sgraffigna', sabotto: 'Sabotto', arringo: 'Arringo',
};
/** La disgrazia di ognuno: un fatto del reame (a inizio turno) o un imprevisto (dopo il nutrimento, col suo numero in events.ts). */
export const DISGRAZIA: Record<FelloneId, { fatto: 'incendio' | 'moneteFalse' | 'mulinoGuasto' } | { evento: 5 | 8 | 9 }> = {
  tizzone: { fatto: 'incendio' }, baldaccio: { fatto: 'moneteFalse' }, sabotto: { fatto: 'mulinoGuasto' },
  chiusa: { evento: 5 }, sgraffigna: { evento: 8 }, arringo: { evento: 9 },
};

export const FELLONI = {
  /** in quest'anno ne arriva uno a ogni signore, tutti insieme: un ordine d'arrivo direbbe di chi è il primo che colpisce */
  dal: 4,
  /** città da controllare, almeno: con meno signori si aggiungono città senza signore */
  citta: 6,
  /** danno di un colpo, in quote della rendita della vittima, e mai sotto `minimo` scudi */
  danno: 0.3,
  minimo: 100,
  /**
   * Baldaccio non fa il danno degli altri: scambia monete false ai mercati, e quello che toglie alla vittima va al suo padrone. È una
   * quota della rendita dei mercati pari alla gabella del commerzio, per questo numero: con 1 e la gabella al 40%, il 40%
   */
  monete: 1,
  /** la parte del danno che resta anche a chi clicca tutti i bersagli nella città */
  resta: 0.2,
  /** anni di pace della città colpita */
  protezione: 2,
  /** il popolo ascolta Arringo solo se l'umore è sotto questo */
  scontento: 50,
  /** la taglia parte da qui, e a ogni colpo cresce di tante volte il danno */
  taglia: 150,
  crescita: 1.5,
  /**
   * il Bargello: una missione ogni tanti `anni`; costa una quota della taglia, e mai sotto `minimo` scudi. `voce`: quante
   * volte, nella città giusta, il padrone lo viene a sapere
   */
  bargello: { anni: 2, costo: 0.067, minimo: 20, voce: 0.5 },
  /** l'accusa sbagliata costa questa quota della taglia (come il Bargello, abbassata quando la taglia è salita di metà: gli scudi sono quelli di prima) */
  spese: 0.167,
  /** la vendita al re: dal colpo numero `colpi`, per questa quota della taglia */
  vendita: { colpi: 2, quota: 0.5 },
  /** colpire chi è in pace con voi, o vostro alleato: quante volte si scopre al primo colpo, e l'accordo si rompe. Al secondo sempre */
  scoperto: 0.5,
  /**
   * chi torna senza aver colpito porta una notizia tante volte su uno (`quota`). Quello che ha visto lui è sempre vero, le voci su un
   * altro fellone solo tante volte su uno (`vera`)
   */
  notizie: { quota: 0.6, vera: 0.7 },
  /** anni di prigione, e anni in cui chi lo ha venduto resta senza un altro fellone */
  pena: 5,
  /** i felloni che un signore riceve in tutta la partita: finiti questi resta senza, e pensa al suo ducato */
  perSignore: 2,
  /** alla cattura numero tanti (presi dai gendarmi o venduti al re) il fellone è condannato a vita: non evade più */
  catture: 2,
  /** chi se lo è visto catturare ne riceve un altro dopo un numero di anni a sorte, da `min` a `max` */
  attesa: { min: 1, max: 3 },
};

/** Un luogo dove può stare la tana: la città (indice del feudo) e 0 per la città stessa, 1-3 per i suoi borghi. */
export interface Luogo { citta: number; posto: number }
export const chiave = (l: Luogo) => `${l.citta}.${l.posto}`;
export const nomeLuogo = (l: Luogo): string => (l.posto ? nomeBorgo(l.citta, l.posto - 1) : FEUDI[l.citta]);

export interface Fellone {
  /** il signore che lo ospita in segreto (assente: non è in gioco) */
  padrone?: number;
  tana?: Luogo;
  /** i colpi per questo padrone: pubblici. `citta`: il feudo colpito */
  colpi: { q: number; citta: number; danno: number }[];
  taglia: number;
  /** il signore da colpire: vale finché non tocca a lui, o il padrone non cambia idea. Intanto il fellone resta nella tana */
  ordine?: number;
  /** a fine anno il sorteggio del colpo è andato a un altro: aspetta ancora l'occasione */
  rimandato?: true;
  /** anno in cui il padrone lo ha venduto al re, che lo fa prendere alla fine dell'anno dopo */
  vendita?: number;
  /** anno in cui evade di prigione */
  evade?: number;
  /** quante volte è finito in prigione, in tutta la partita */
  catture?: number;
  /** condannato a vita: resta in prigione per sempre (ne esce solo nella grande impresa, dove va ripreso) */
  vita?: true;
}

export interface Risposta { q: number; citta: number; /** due luoghi della città (di due città, nelle partite cominciate prima): in uno c'è; assente: «non è qui» */ coppia?: [Luogo, Luogo] }
export interface Pagina {
  risposte: Risposta[];
  /** dove i gendarmi non lo hanno trovato */
  mancati: { luogo: Luogo; q: number }[];
  /** il suo padrone, arrendendosi in guerra, ha confessato dove sta la tana (src/domain/resa.ts): da allora i gendarmi possono cercarlo */
  confessata?: { luogo: Luogo; q: number; da: number };
}
export interface Taccuino { missione?: number; spedizione?: number; pagine: Partial<Record<FelloneId, Pagina>> }

/** Perché il fellone ha dovuto soprassedere. */
export type Ostacolo = 'guardie' | 'peste' | 'mercati' | 'contenti';

/**
 * Che cosa ha visto o sentito nella città chi non ha potuto colpire. `guarnigione` (arrotondata alla cinquantina) e `umore`: coi suoi
 * occhi. `voce`: in un borgo di quella città si nasconderebbe un altro fellone; non si sa quale, ma solo di che `tipo`. `offerta`: il
 * signore della città offre quel prezzo l'unità per un contratto della fiera; `aperta`: la fiera non è ancora chiusa.
 */
export type Tipo = 'mani' | 'lingua';
/** I felloni di ogni tipo: chi lavora con le mani, e chi con le parole. */
export const TIPI: Record<Tipo, readonly FelloneId[]> = { mani: ['tizzone', 'chiusa', 'sabotto'], lingua: ['baldaccio', 'sgraffigna', 'arringo'] };
export interface OffertaVista { prezzo: number; contratto: Contratto }
export type Nota = { t: 'guarnigione'; soldati: number; mura: number } | { t: 'umore'; contento: boolean } | { t: 'voce'; tipo?: Tipo }
  | ({ t: 'offerta'; signore: number; aperta: boolean; /** non l'ha ancora fatta, ma la farà: il computer gioca dopo */ prevista?: true } & OffertaVista);
/** I soldati nel fortino e le cerchie di mura del signore `i` (undefined: partita senza soldati). */
export type Guarnigione = (i: number) => { soldati: number; mura: number } | undefined;
/** Quello che un fellone vede nella città del signore `i` alla fine dell'anno: la guarnigione, e le sue offerte alla fiera appena chiusa. */
export interface Occhi { guarnigione?: Guarnigione; offerte?: (i: number) => OffertaVista[] | undefined }
/** Una voce già tirata per un signore e una città. `detta`: gliel'hanno raccontata; `su`: i felloni di cui poteva parlare. */
export interface Voce { q: number; citta: number; detta: boolean; su: FelloneId[]; tipo?: Tipo }

/** Le notizie private per un signore, lette all'inizio del suo turno. */
export type Avviso =
  | { k: 'arrivo'; id: FelloneId }
  /** la città non ha più un signore da colpire */
  | { k: 'rinuncia'; id: FelloneId; citta: number }
  | { k: 'domande'; id: FelloneId }
  /** il colpo è riuscito (dopo il turno della vittima) */
  | { k: 'fatto'; id: FelloneId; citta: number }
  /** aveva un ordine, ma quest'anno non ha colpito: il sorteggio è andato a un altro, o la vittima non si può toccare */
  | { k: 'soprasseduto'; id: FelloneId; citta: number; perche: Ostacolo; nota?: Nota }
  | { k: 'preso'; id: FelloneId; da: number }
  | { k: 'venduto'; id: FelloneId; scudi: number }
  | { k: 'monete'; id: FelloneId; citta: number; scudi: number }
  | { k: 'perquisito'; id: FelloneId; da: number; luogo: Luogo; scudi: number };

export interface FelloniState {
  rng: number;
  /** le città da controllare (indici dei feudi) */
  luoghi: number[];
  felloni: Record<FelloneId, Fellone>;
  /** i colpi decisi, che la vittima non ha ancora subito */
  attesi: { id: FelloneId; vittima: number }[];
  /** per signore: da che anno gli si può mandare di nuovo un fellone */
  protetti: Record<number, number>;
  taccuini: Record<number, Taccuino>;
  avvisi: Record<number, Avviso[]>;
  /** l'ultimo anno in cui un fellone si è messo al servizio di qualcuno */
  arrivo?: number;
  /** il bottino di Baldaccio, che il suo padrone incassa alla fine dell'anno. Segreto */
  bottini?: { padrone: number; id: FelloneId; citta: number; scudi: number }[];
  /** gli accordi di pace o d'alleanza già traditi una volta: «mandante.vittima» e l'anno in cui l'accordo è nato */
  sgarri?: Record<string, number>;
  /** per signore: il suo fellone è stato preso o venduto, e fino a quest'anno (escluso) non ne riceve un altro */
  digiuni?: Record<number, number>;
  /** per signore: quanti felloni ha ricevuto in tutta la partita (al massimo FELLONI.perSignore) */
  avuti?: Record<number, number>;
  /** per signore: le voci sui felloni sentite in giro, anche quelle taciute: tornando nella stessa città non si tirano di nuovo */
  voci?: Record<number, Voce[]>;
  /** per signore: quello che il suo fellone ha visto per ultimo coi suoi occhi, nell'anno `q`, nella città di `signore`: i soldati, o se il popolo è contento */
  visti?: Record<number, { q: number; signore: number; soldati?: number; contento?: boolean }>;
  /** signori insediati a partita in corso: di casa loro non sanno ancora niente */
  nuovi: number[];
}

/** Una notizia pubblica per le cronache. `scudi`: danno, taglia incassata, spese o prezzo del re. */
export interface NotiziaFellone {
  t: 'fellone';
  id: FelloneId;
  k: 'colpo' | 'preso' | 'mancato' | 'trattativa' | 'venduto' | 'evaso';
  scudi: number;
  /** preso o venduto: era la seconda volta, e il re lo ha condannato a vita */
  vita?: true;
  taglia: number;
  /** preso: chi era il padrone, e dov'era la tana */
  padrone?: number;
  tana?: Luogo;
}

// ---------------------------------------------------------------- sorte e luoghi

const sorte = (f: FelloniState): number => {
  const r = new Mulberry32(f.rng), v = r.next();
  f.rng = r.getState()[0];
  return v;
};
const aCaso = <T>(f: FelloniState, xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(sorte(f) * xs.length))];

const vivi = (st: GameState) => st.players.map((_, i) => i).filter(i => st.players[i].caduto === undefined);
/** I posti di ogni città: lei e, coi borghi, i suoi tre. */
export const posti = (st: GameState) => (st.options.borghi ? [0, 1, 2, 3] : [0]);
export const luoghiDi = (st: GameState, citta: number): Luogo[] => posti(st).map(posto => ({ citta, posto }));

export function creaFelloni(st: GameState): FelloniState {
  let h = 2166136261;
  for (const v of [...st.rngState, st.players.length, 0xfe110]) h = Math.imul(h ^ v, 16777619) >>> 0;
  const f: FelloniState = {
    rng: h, luoghi: [], attesi: [], protetti: {}, taccuini: {}, avvisi: {}, nuovi: [],
    felloni: Object.fromEntries(FELLONI_ID.map(id => [id, { colpi: [], taglia: 0 }])) as unknown as Record<FelloneId, Fellone>,
  };
  f.luoghi = [...new Set(vivi(st).map(i => st.players[i].feudo))];
  const altre = FEUDI.map((_, i) => i).filter(i => !f.luoghi.includes(i));
  while (f.luoghi.length < FELLONI.citta && altre.length) f.luoghi.push(altre.splice(Math.floor(sorte(f) * altre.length), 1)[0]);
  f.luoghi.sort((a, b) => a - b);
  return f;
}

/** Un signore si è insediato in una città a partita in corso (ramo cadetto, erede che si trasferisce). */
export function nuovoSignore(st: GameState, i: number): void {
  const f = st.felloni;
  if (!f) return;
  if (!f.nuovi.includes(i)) f.nuovi.push(i);
  const c = st.players[i].feudo;
  if (!f.luoghi.includes(c)) f.luoghi = [...f.luoghi, c].sort((a, b) => a - b);
}

/**
 * Il signore `i` si è trasferito dalla città `da` (nuovoSignore) col colpo già deciso in viaggio. Se la tana del fellone è proprio nella
 * città nuova, il colpo salta: nessuno colpisce dove si nasconde, e i taccuini ci contano (cittaEsclusa).
 */
export function traslocato(st: GameState, i: number, da: number): void {
  const f = st.felloni;
  if (!f) return;
  for (const { id } of f.attesi.filter(a => a.vittima === i && f.felloni[a.id].tana?.citta === st.players[i].feudo)) {
    f.attesi = f.attesi.filter(a => a.id !== id);
    delete f.protetti[i];
    avvisa(f, f.felloni[id].padrone!, { k: 'rinuncia', id, citta: da });
  }
}

// ---------------------------------------------------------------- domande

/** La sua disgrazia non capita più per caso: il fellone ha un padrone, o è in prigione. */
export const disgraziaSua = (st: GameState, id: FelloneId) => { const x = st.felloni?.felloni[id]; return x?.padrone !== undefined || x?.evade !== undefined || !!x?.vita; };
/** Senza padrone e fuori di prigione: può mettersi al servizio di qualcuno. */
const libero = (x: Fellone) => x.padrone === undefined && x.evade === undefined && !x.vita;
/** I felloni che il signore `i` può ancora ricevere in questa partita. */
export const ancoraFelloni = (st: GameState, i: number) => Math.max(0, FELLONI.perSignore - (st.felloni?.avuti?.[i] ?? 0));
/** Avvistato: ha già colpito, e se ne può cercare la tana. */
export const avvistato = (f: FelloniState, id: FelloneId) => f.felloni[id].padrone !== undefined && f.felloni[id].colpi.length > 0;
export const felloneDi = (st: GameState, i: number): FelloneId | undefined => FELLONI_ID.find(id => st.felloni?.felloni[id].padrone === i);
const taccuinoDi = (f: FelloniState, i: number): Taccuino => (f.taccuini[i] ??= { pagine: {} });
const paginaDi = (t: Taccuino, id: FelloneId): Pagina => (t.pagine[id] ??= { risposte: [], mancati: [] });
const avvisa = (f: FelloniState, i: number, a: Avviso) => void (f.avvisi[i] ??= []).push(a);

/** L'anno (q) fino al quale il signore `i` resta senza, perché il suo fellone è in prigione (undefined: può riceverne uno). */
export const senzaFino = (st: GameState, i: number): number | undefined => { const a = st.felloni?.digiuni?.[i]; return a !== undefined && a > st.q ? a : undefined; };

/** La tana che il padrone di `id` ha confessato al signore `i`, arrendendosi (assente: nessuna confessione, o il fellone ha cambiato padrone). */
export function confessata(st: GameState, i: number, id: FelloneId): { luogo: Luogo; q: number; da: number } | undefined {
  const c = st.felloni?.taccuini[i]?.pagine[id]?.confessata, x = st.felloni?.felloni[id];
  return c && x?.padrone === c.da ? c : undefined;
}

/** Il fellone che il signore `da` può confessare al signore `i` nella resa: il suo, se ne ha uno libero, e non glielo ha già detto. */
export function felloneDaConfessare(st: GameState, i: number, da: number): FelloneId | undefined {
  const id = felloneDi(st, da), x = id && st.felloni!.felloni[id];
  return id && x && x.tana && x.vendita === undefined && !confessata(st, i, id) ? id : undefined;
}

/** La resa: il signore `da` dice al vincitore `i` dove sta la tana del suo fellone, che finisce nel taccuino del vincitore. */
export function confessa(st: GameState, i: number, da: number): FelloneId | undefined {
  const id = felloneDaConfessare(st, i, da);
  if (!id) return undefined;
  paginaDi(taccuinoDi(st.felloni!, i), id).confessata = { luogo: { ...st.felloni!.felloni[id].tana! }, q: st.q, da };
  return id;
}

export const costoBargello = (x: Fellone) => Math.max(FELLONI.bargello.minimo, Math.floor(x.taglia * FELLONI.bargello.costo));
export const speseLegali = (x: Fellone) => Math.floor(x.taglia * FELLONI.spese);

export type Esclusione = 'colpita' | 'casa' | 'bargello' | 'gendarmi';
/** Perché tutta la città è esclusa nel taccuino del signore `i` (null: può essere lì). */
export function cittaEsclusa(st: GameState, i: number, id: FelloneId, citta: number): Esclusione | null {
  const f = st.felloni!, x = f.felloni[id];
  // nessuno colpisce casa propria
  if (x.colpi.some(c => c.citta === citta)) return 'colpita';
  if (st.players[i].feudo === citta && x.padrone !== i && !f.nuovi.includes(i)) return 'casa';
  // trovata la città, tutte le altre sono escluse: la tana non cambia mai
  return f.taccuini[i]?.pagine[id]?.risposte.some(r => (r.coppia ? r.coppia.every(l => l.citta !== citta) : r.citta === citta)) ? 'bargello' : null;
}
/** Come cittaEsclusa, per un luogo: conta anche dove i gendarmi non lo hanno trovato. */
export const escluso = (st: GameState, i: number, id: FelloneId, l: Luogo): Esclusione | null =>
  cittaEsclusa(st, i, id, l.citta) ?? (st.felloni!.taccuini[i]?.pagine[id]?.mancati.some(m => chiave(m.luogo) === chiave(l)) ? 'gendarmi' : null);

/**
 * I luoghi ancora possibili, col ragionamento completo: le città non escluse, e se il Bargello ha parlato solo i luoghi che ha nominato
 * ogni volta. Nelle partite cominciate quando la tana si poteva spostare può non restarne nessuno: allora vale tutta la città.
 */
export function sospetti(st: GameState, i: number, id: FelloneId): Luogo[] {
  const f = st.felloni!, coppie = (f.taccuini[i]?.pagine[id]?.risposte ?? []).flatMap(r => (r.coppia ? [r.coppia] : []));
  const tutti = f.luoghi.filter(c => !cittaEsclusa(st, i, id, c) && coppie.every(k => k.some(l => l.citta === c))).flatMap(c => luoghiDi(st, c));
  const liberi = tutti.filter(l => !escluso(st, i, id, l)), precisi = liberi.filter(l => coppie.every(k => k.some(y => chiave(y) === chiave(l))));
  return precisi.length ? precisi : liberi.length ? liberi : tutti;
}

// ---------------------------------------------------------------- gli ordini del padrone

const no = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });
const mioDi = (st: GameState, i: number): Fellone | undefined => { const id = felloneDi(st, i); return id && st.felloni!.felloni[id]; };

/** Perché il signore `i` non può mandare adesso il suo fellone (null: può). */
export function bloccoOrdine(st: GameState, i: number): string | null {
  const x = mioDi(st, i);
  if (!x) return 'non avete nessun fellone';
  return x.vendita !== undefined ? 'lo avete venduto al re' : null;
}

/** Perché il fellone del signore `i` non può colpire il signore `v` (null: può). Con la peste nella città del padrone non parte: l'ordine già dato aspetta. */
export function bloccoVittima(st: GameState, i: number, v: number): string | null {
  const id = felloneDi(st, i), f = st.felloni, y = st.players[v];
  if (!id || !f || v === i || !y || y.caduto !== undefined) return 'non si può';
  if (pesteCitta(st.players[i], st.q)) return 'porte chiuse per la peste';
  if (f.felloni[id].tana!.citta === y.feudo) return 'la sua tana è lì';
  if (st.q < (f.protetti[v] ?? 0)) return `ben guardata fino al ${900 + f.protetti[v]}`;
  if (id === 'baldaccio' && y.mercato <= 1) return 'non ha mercati';
  if (id === 'arringo' && y.umore !== undefined && y.umore >= FELLONI.scontento) return 'il popolo è contento';
  return null;
}

/** Che cosa ha fermato il fellone del signore `i` davanti al signore `v`, come lo racconta lui (bloccoVittima). */
function ostacolo(st: GameState, i: number, v: number): Ostacolo {
  const id = felloneDi(st, i), y = st.players[v];
  if (pesteCitta(st.players[i], st.q)) return 'peste';
  if (st.q < (st.felloni!.protetti[v] ?? 0)) return 'guardie';
  if (id === 'baldaccio' && y.mercato <= 1) return 'mercati';
  return id === 'arringo' && y.umore !== undefined && y.umore >= FELLONI.scontento ? 'contenti' : 'guardie';
}

/** Le voci del taccuino del signore `i` che possono riguardare il fellone `id`. */
export const vociSu = (f: FelloniState, i: number, id: FelloneId): Voce[] => (f.voci?.[i] ?? []).filter(v => v.detta && v.su.includes(id) && (!v.tipo || TIPI[v.tipo].includes(id)));

/**
 * In un borgo della città `citta` si nasconderebbe un altro fellone già avvistato: il signore `i` lo sente dire? Le città senza tane sono
 * molte di più: tirando solo vero o falso, quasi tutte le voci sarebbero false. Le false escono quindi più di rado, secondo quanto è
 * probabile una tana lì per chi ha il suo taccuino: così, fra le voci sentite, `vera` su uno sono vere. Decisa una volta, la
 * risposta resta quella; si tira di nuovo solo per i felloni di cui non si è ancora parlato. La voce dice il tipo del fellone, scelto
 * prima di guardare dove sono le tane: così resta vera le stesse volte.
 */
function sentita(st: GameState, i: number, citta: number): Voce | undefined {
  const f = st.felloni!, voci = ((f.voci ??= {})[i] ??= []), gia = voci.find(v => v.citta === citta);
  if (gia?.detta) return gia;
  const nuovi = FELLONI_ID.filter(id => avvistato(f, id) && f.felloni[id].padrone !== i && !gia?.su.includes(id));
  if (!nuovi.length) return undefined;
  const tipo = aCaso(f, (Object.keys(TIPI) as Tipo[]).filter(t => TIPI[t].some(id => nuovi.includes(id)))), su = nuovi.filter(id => TIPI[tipo].includes(id));
  const qui = (l: Luogo) => l.citta === citta && l.posto > 0;
  const p = 1 - su.reduce((a, id) => { const s = sospetti(st, i, id); return a * (1 - s.filter(qui).length / Math.max(1, s.length)); }, 1);
  if (p <= 0) return undefined;
  const V = FELLONI.notizie.vera, rapporto = (p * (1 - V)) / Math.max(1e-9, (1 - p) * V);
  const detta = sorte(f) < (su.some(id => qui(f.felloni[id].tana!)) ? 1 / Math.max(1, rapporto) : rapporto);
  const v: Voce = { q: st.q, citta, detta, su: [...(gia?.su ?? []), ...su], tipo };
  if (gia) voci.splice(voci.indexOf(gia), 1);
  voci.push(v);
  return detta ? v : undefined;
}

/** Quello che il fellone del signore `i` riporta dalla città del signore `v`, dove non ha potuto colpire (undefined: torna a mani vuote). */
function notizia(st: GameState, i: number, v: number, perche: Ostacolo, occhi: Occhi): Nota | undefined {
  const f = st.felloni!, y = st.players[v], g = occhi.guarnigione?.(v), offerte = vietato(st.players[i], 'fiera') ? [] : occhi.offerte?.(v) ?? [];
  // con la peste in casa non è partito
  if (perche === 'peste' || sorte(f) >= FELLONI.notizie.quota) return undefined;
  const viste: Nota[] = [];
  if (g) viste.push({ t: 'guarnigione', soldati: g.soldati > 0 ? Math.max(50, Math.round(g.soldati / 50) * 50) : 0, mura: g.mura });
  // che il popolo è contento lo ha già detto, se è per quello che non ha colpito
  if (y.umore !== undefined && perche !== 'contenti') viste.push({ t: 'umore', contento: y.umore >= FELLONI.scontento });
  // l'offerta alla fiera appena chiusa: non serve più a batterla, ma dice quanto chiede quel signore
  if (offerte.length) viste.push({ t: 'offerta', signore: v, aperta: false, ...aCaso(f, offerte) });
  const tutte: Nota[] = st.options.borghi ? [...viste, { t: 'voce' }] : viste;
  if (!tutte.length) return undefined;
  let nota: Nota | undefined = aCaso(f, tutte);
  if (nota.t === 'voce') {
    const x = sentita(st, i, y.feudo);
    nota = x ? { t: 'voce', ...(x.tipo ? { tipo: x.tipo } : {}) } : viste.length ? aCaso(f, viste) : undefined;
  }
  if (nota?.t === 'guarnigione') (f.visti ??= {})[i] = { q: st.q, signore: v, soldati: nota.soldati };
  if (nota?.t === 'umore') (f.visti ??= {})[i] = { q: st.q, signore: v, contento: nota.contento };
  return nota;
}

/**
 * Il fellone che non ha colpito è ancora sulle tracce della vittima quando comincia il turno del suo padrone. Se quel signore, che ha
 * giocato prima, ha già fatto le sue offerte alla fiera di quest'anno, la notizia da riportare diventa quella: la fiera è ancora aperta,
 * e il padrone può offrire meno. Se invece la vittima è un signore del computer che gioca dopo una persona, la sua offerta si calcola
 * adesso (`previste`) e gliela si fa fare davvero al suo turno (`promette`). Non è una notizia in più: prende il posto di quella dell'anno scorso, che nessuno ha ancora letto.
 */
export function spiaFiera(st: GameState, i: number, offerteDi: (v: number) => OffertaVista[], previste?: (v: number) => OffertaVista[], promette?: (v: number, o: OffertaVista) => void): void {
  const f = st.felloni, a = f?.avvisi[i]?.find(x => x.k === 'soprasseduto');
  if (!f || a?.k !== 'soprasseduto' || !a.nota || vietato(st.players[i], 'fiera')) return;
  const v = st.players.findIndex(p => p.feudo === a.citta && p.caduto === undefined), dopo = v > i && !st.players[i].bot && !!st.players[v].bot;
  const offerte = v < 0 ? [] : dopo ? previste?.(v) ?? [] : offerteDi(v);
  if (!offerte.length) return;
  if (a.nota.t === 'voce' && f.voci?.[i]) f.voci[i] = f.voci[i].filter(x => !(x.citta === a.citta && x.q === st.q - 1));
  if (f.visti?.[i]?.q === st.q - 1) delete f.visti[i];
  const o = aCaso(f, offerte);
  if (dopo) promette?.(v, o);
  a.nota = { t: 'offerta', signore: v, aperta: true, ...(dopo ? { prevista: true as const } : {}), ...o };
}

const visto = (st: GameState, i: number, v: number) => { const c = st.felloni?.visti?.[i]; return c && c.signore === v && c.q >= st.q - 1 ? c : undefined; };
/** Il popolo del signore `v` era scontento alla chiusura dell'anno scorso, e il signore `i` lo sa dal suo fellone. */
export const scontentoVisto = (st: GameState, i: number, v: number) => visto(st, i, v)?.contento === false;
/** I soldati del signore `v` contati dal fellone del signore `i` alla chiusura dell'anno scorso (null: nessuno li ha contati). */
export function soldatiContati(st: GameState, i: number, v: number): number | null {
  return visto(st, i, v)?.soldati ?? null;
}

const senzaOrdine = (x: Fellone) => { delete x.ordine; delete x.rimandato; };

export function ordina(st: GameState, i: number, v: number | null): ActionResult {
  const b = bloccoOrdine(st, i) ?? (v === null ? null : bloccoVittima(st, i, v));
  if (b) return no(b);
  const x = mioDi(st, i)!;
  if (v !== x.ordine) senzaOrdine(x);
  if (v !== null) x.ordine = v;
  return { ok: true };
}

export function bloccoVendita(st: GameState, i: number): string | null {
  const x = mioDi(st, i);
  if (!x) return 'non avete nessun fellone';
  if (x.vendita !== undefined) return 'lo avete già venduto';
  return x.colpi.length < FELLONI.vendita.colpi ? `il re tratta solo dopo ${FELLONI.vendita.colpi} colpi` : null;
}

export function vendi(st: GameState, i: number): ActionResult {
  const b = bloccoVendita(st, i);
  if (b) return no(b);
  const x = mioDi(st, i)!;
  x.vendita = st.q;
  senzaOrdine(x);
  return { ok: true };
}

// ---------------------------------------------------------------- la caccia

function bloccoCaccia(st: GameState, i: number, id: FelloneId): string | null {
  const f = st.felloni;
  if (!f || (!avvistato(f, id) && !confessata(st, i, id))) return 'nessuno lo ha ancora visto';
  return f.felloni[id].padrone === i ? 'è al vostro servizio' : null;
}

export function bloccoBargello(st: GameState, i: number, id: FelloneId): string | null {
  const b = bloccoCaccia(st, i, id);
  if (b) return b;
  const dal = (st.felloni!.taccuini[i]?.missione ?? -99) + FELLONI.bargello.anni, costo = costoBargello(st.felloni!.felloni[id]);
  if (st.q < dal) return `il Bargello torna a disposizione nel ${900 + dal}`;
  return st.players[i].scudi + st.players[i].credito < costo ? `servono ${costo} scudi (anche a debito, entro il credito degli usurai)` : null;
}

/** Il Bargello cerca nella città e nei suoi borghi: «non è qui», o due luoghi della stessa città, e in uno c'è. Non mente mai. */
export function indaga(st: GameState, i: number, id: FelloneId, citta: number): ActionResult & { risposta?: Risposta } {
  const b = bloccoBargello(st, i, id);
  if (b) return no(b);
  const f = st.felloni!, x = f.felloni[id], tana = x.tana!, t = taccuinoDi(f, i), B = FELLONI.bargello;
  if (!f.luoghi.includes(citta) || cittaEsclusa(st, i, id, citta)) return no('lì non serve cercare');
  st.players[i].scudi -= costoBargello(x);
  t.missione = st.q;
  const giusta = tana.citta === citta, r: Risposta = { q: st.q, citta };
  if (giusta) {
    // il luogo falso è nella stessa città, fra quelli non ancora esclusi finché ce ne sono (senza borghi, in un'altra città)
    const qui = luoghiDi(st, citta).filter(l => l.posto !== tana.posto), altri = qui.length ? qui : f.luoghi.filter(c => c !== citta).flatMap(c => luoghiDi(st, c));
    const buoni = altri.filter(l => !escluso(st, i, id, l)), falso = aCaso(f, buoni.length ? buoni : altri);
    r.coppia = sorte(f) < 0.5 ? [{ ...tana }, { ...falso }] : [{ ...falso }, { ...tana }];
  }
  paginaDi(t, id).risposte.push(r);
  if (giusta && sorte(f) < B.voce) avvisa(f, x.padrone!, { k: 'domande', id });
  return { ok: true, risposta: r };
}

export function bloccoGendarmi(st: GameState, i: number, id: FelloneId): string | null {
  const b = bloccoCaccia(st, i, id);
  if (b) return b;
  if (st.felloni!.taccuini[i]?.spedizione === st.q) return "quest'anno i gendarmi sono già usciti";
  const spese = speseLegali(st.felloni!.felloni[id]);
  return st.players[i].scudi < spese ? `per le spese, se vi sbagliate, servono ${spese} scudi` : null;
}

export interface EsitoAccusa { preso: boolean; scudi: number; padrone?: number; /** era la seconda volta: condannato a vita */ vita?: true; /** il signore disturbato per niente, che incassa le spese (assente: il re) */ a?: number }

/** I gendarmi perquisiscono un luogo: la taglia, o le spese. */
export function accusa(st: GameState, i: number, id: FelloneId, l: Luogo): ActionResult & { esito?: EsitoAccusa } {
  const b = bloccoGendarmi(st, i, id);
  if (b) return no(b);
  const f = st.felloni!, x = f.felloni[id], t = taccuinoDi(f, i);
  if (!f.luoghi.includes(l.citta) || !posti(st).includes(l.posto)) return no('lì non serve cercare');
  t.spedizione = st.q;
  if (chiave(x.tana!) === chiave(l)) {
    const padrone = x.padrone!, scudi = x.taglia;
    st.players[i].scudi += scudi;
    avvisa(f, padrone, { k: 'preso', id, da: i });
    const vita = inPrigione(st, id, FELLONI.attesa.min + Math.floor(sorte(f) * (FELLONI.attesa.max - FELLONI.attesa.min + 1)));
    return { ok: true, esito: { preso: true, scudi, padrone, ...(vita ? { vita } : {}) } };
  }
  const scudi = speseLegali(x), a = st.players.findIndex((p, j) => j !== i && p.feudo === l.citta && p.caduto === undefined);
  st.players[i].scudi -= scudi;
  if (a >= 0) {
    st.players[a].scudi += scudi;
    avvisa(f, a, { k: 'perquisito', id, da: i, luogo: { ...l }, scudi });
  }
  paginaDi(t, id).mancati.push({ luogo: { ...l }, q: st.q });
  return { ok: true, esito: { preso: false, scudi, ...(a >= 0 ? { a } : {}) } };
}

// ---------------------------------------------------------------- il colpo

/** Il colpo che aspetta il signore `i`, del tipo dei fatti d'inizio turno o degli imprevisti. */
export const colpoAtteso = (st: GameState, i: number, tipo: 'fatto' | 'evento'): FelloneId | undefined =>
  st.felloni?.attesi.find(a => a.vittima === i && tipo in DISGRAZIA[a.id])?.id;

/** Il danno pieno di un colpo, in scudi: una quota della rendita della vittima. */
export const dannoPieno = (p: Player) => Math.floor(Math.max(FELLONI.minimo, p.credito * FELLONI.danno));

/** Quello che Baldaccio porta via: più è alta la gabella sui mercati, più i mercanti chiudono un occhio sulle sue monete. */
export const bottinoMonete = (p: Player, sc: GameState['scalars']) => Math.floor(renditaMercati(p, sc) * (sc.rendita ?? 1) * Math.min(1, (p.rateCommerzio / 100) * FELLONI.monete));

export interface EsitoColpo { fellone: FelloneId; /** Baldaccio: la gabella sui mercati che gli ha aperto la strada */ gabella?: number; /** la vittima ha scoperto il mandante `da`, e la pace o l'alleanza con lui è rotta */ rotto?: { da: number; alleanza: boolean }; scudi: number; servi: number; grano: number; /** il danno in scudi, che si aggiunge alla taglia */ valore: number; taglia: number }

/**
 * La vittima subisce il colpo. Il danno è una quota della sua rendita, uguale per chi comincia e per chi è avviato; `fattore`: la parte
 * che resta coi bersagli presi nella città. La rivolta si prende prima il grano, al prezzo dell'anno (al più metà del granaio),
 * l'alluvione affoga anche qualche servo; il resto è in scudi. Baldaccio fa eccezione: il suo bottino (bottinoMonete) passa al padrone.
 */
export function colpisci(st: GameState, i: number, id: FelloneId, fattore: number, prezzo: number): EsitoColpo {
  const f = st.felloni!, x = f.felloni[id], p = st.players[i], quota = Math.max(FELLONI.resta, Math.min(1, fattore));
  f.attesi = f.attesi.filter(a => a.id !== id);
  const danno = id === 'baldaccio' ? bottinoMonete(p, st.scalars) : Math.floor(dannoPieno(p) * quota * (id === 'arringo' && ha(p, 'peppone') ? PERSONAGGI.peppone.danni : 1));
  const grano = id === 'arringo' ? Math.floor(Math.min(Math.max(0, p.grano) / 2, (danno * 1000) / Math.max(1, prezzo))) : 0;
  const servi = id === 'chiusa' ? Math.floor(Math.max(0, p.servi) * 0.02 * quota) : 0;
  const scudi = Math.max(0, danno - Math.round((grano * prezzo) / 1000));
  p.grano -= grano;
  p.servi -= servi;
  p.scudi -= scudi;
  if (id === 'baldaccio' && x.padrone !== undefined) {
    // si paga a fine anno: adesso la ricchezza del padrone salirebbe proprio di quanto perde la vittima, e tutti capirebbero
    (f.bottini ??= []).push({ padrone: x.padrone, id, citta: p.feudo, scudi });
  }
  if (x.padrone !== undefined) avvisa(f, x.padrone, { k: 'fatto', id, citta: p.feudo });
  x.colpi.push({ q: st.q, citta: p.feudo, danno });
  x.taglia += Math.floor(danno * FELLONI.crescita);
  return { fellone: id, scudi: -scudi, servi: -servi, grano: -grano, valore: danno, taglia: x.taglia, ...(id === 'baldaccio' ? { gabella: p.rateCommerzio } : {}) };
}

/** Il colpo contro chi è in pace o alleato dall'anno `dal`: si scopre chi lo ha mandato? Al primo a sorte, al secondo sempre. */
export function siScopre(st: GameState, mandante: number, vittima: number, dal: number): boolean {
  const f = st.felloni!, k = `${mandante}.${vittima}`, gia = f.sgarri?.[k] === dal, si = gia || sorte(f) < FELLONI.scoperto;
  (f.sgarri ??= {})[k] = dal;
  return si;
}
/** Quante volte su uno si scoprirebbe il prossimo colpo. */
export const rischioAccordo = (st: GameState, mandante: number, vittima: number, dal: number) => (st.felloni?.sgarri?.[`${mandante}.${vittima}`] === dal ? 1 : FELLONI.scoperto);

// ---------------------------------------------------------------- la fine dell'anno

/** Uscito di scena un fellone (lo sanno tutti), le voci che potevano parlare di lui non valgono più; su quelle taciute si dimentica solo lui. */
function zittisci(f: FelloniState, id: FelloneId): void {
  for (const [i, vv] of Object.entries(f.voci ?? {})) {
    f.voci![Number(i)] = vv.filter(v => !(v.detta && v.su.includes(id) && (!v.tipo || TIPI[v.tipo].includes(id)))).map(v => ({ ...v, su: v.su.filter(x => x !== id) }));
  }
}
const bianche = (f: FelloniState, id: FelloneId) => { for (const t of Object.values(f.taccuini)) delete t.pagine[id]; };

/** In prigione; chi era il padrone resta senza per `senza` anni. Ritorna true se è la cattura che lo condanna a vita. */
function inPrigione(st: GameState, id: FelloneId, senza: number): true | undefined {
  const f = st.felloni!, padrone = f.felloni[id].padrone, catture = (f.felloni[id].catture ?? 0) + 1, vita = catture >= FELLONI.catture || undefined;
  if (padrone !== undefined) (f.digiuni ??= {})[padrone] = st.q + senza;
  f.felloni[id] = vita ? { colpi: [], taglia: 0, catture, vita } : { colpi: [], taglia: 0, evade: st.q + FELLONI.pena, catture };
  f.attesi = f.attesi.filter(a => a.id !== id);
  bianche(f, id);
  zittisci(f, id);
  return vita;
}

/** Il fellone si mette al servizio di un signore: tana nuova, taglia da capo, pagina bianca in tutti i taccuini. */
function arriva(st: GameState, id: FelloneId, i: number, q: number): void {
  const f = st.felloni!, vuote = f.luoghi.filter(c => !st.players.some(p => p.caduto === undefined && p.feudo === c));
  // ogni città ha la stessa probabilità di ospitare la tana, anche quelle senza signore
  const citta = vuote.length && sorte(f) < vuote.length / f.luoghi.length ? aCaso(f, vuote) : st.players[i].feudo;
  const catture = f.felloni[id].catture;
  f.felloni[id] = { padrone: i, tana: { citta, posto: aCaso(f, posti(st)) }, colpi: [], taglia: FELLONI.taglia, ...(catture ? { catture } : {}) };
  bianche(f, id);
  delete f.digiuni?.[i];
  (f.avuti ??= {})[i] = (f.avuti[i] ?? 0) + 1;
  f.arrivo = q;
  avvisa(f, i, { k: 'arrivo', id });
}

/** Il sorteggio del colpo dell'anno: chi ne ha fatti meno pesa 1, con un colpo in più 1/2, con due 1/3… */
function chiColpisce(f: FelloniState, ids: readonly FelloneId[]): FelloneId {
  const fatti = ids.map(id => f.felloni[id].colpi.length), min = Math.min(...fatti), pesi = fatti.map(k => 1 / (1 + k - min));
  let r = sorte(f) * pesi.reduce((a, b) => a + b, 0);
  return ids.find((_, k) => (r -= pesi[k]) < 0) ?? ids[ids.length - 1];
}

/**
 * Alla chiusura dell'anno st.q, dopo l'ultimo signore: il re ritira chi gli è stato venduto, gli ordini si risolvono tutti insieme, gli
 * evasi e i nuovi arrivati trovano un padrone. `occhi`: quello che si vede in una città, se la partita ce l'ha. Ritorna le notizie pubbliche, col signore nel cui racconto stanno (mai perché è il padrone).
 */
export function annoFelloni(st: GameState, occhi: Occhi = {}): { player: number; fact: NotiziaFellone }[] {
  const inVita = vivi(st), notizie: { player: number; fact: NotiziaFellone }[] = [];
  if (!st.options.felloni || inVita.length < 2) return [];
  const f = (st.felloni ??= creaFelloni(st)), q = st.q + 1;
  for (const { padrone, id, citta, scudi } of f.bottini ?? []) {
    if (st.players[padrone].caduto !== undefined) continue;
    st.players[padrone].scudi += scudi;
    avvisa(f, padrone, { k: 'monete', id, citta, scudi });
  }
  delete f.bottini;
  for (const id of FELLONI_ID) {
    const x = f.felloni[id];
    if (x.padrone !== undefined && st.players[x.padrone].caduto !== undefined) {
      // il padrone è uscito dalla partita: il fellone resta senza casa
      f.felloni[id] = { colpi: [], taglia: 0, ...(x.catture ? { catture: x.catture } : {}) };
      f.attesi = f.attesi.filter(a => a.id !== id);
      bianche(f, id);
      zittisci(f, id);
    } else if (x.vendita !== undefined && x.vendita < st.q) {
      const scudi = Math.floor(x.taglia * FELLONI.vendita.quota);
      st.players[x.padrone!].scudi += scudi;
      avvisa(f, x.padrone!, { k: 'venduto', id, scudi });
      const p = ultimaVittima(st, id), vita = inPrigione(st, id, FELLONI.pena);
      notizie.push({ player: p, fact: { t: 'fellone', id, k: 'venduto', scudi, taglia: x.taglia, ...(vita ? { vita } : {}) } });
    }
  }
  f.attesi = f.attesi.filter(a => st.players[a.vittima].caduto === undefined);
  // gli ordini: in tutto il reame un colpo solo, più facilmente di chi ne ha fatti meno. Parte solo lui, la notte del colpo: gli altri non
  // lasciano la tana (se no i gendarmi non ce li troverebbero), e l'ordine vale anche per l'anno dopo
  const ordini = FELLONI_ID.filter(id => f.felloni[id].ordine !== undefined);
  for (const id of ordini) {
    const x = f.felloni[id], v = x.ordine!;
    if (st.players[v].caduto === undefined) continue;
    avvisa(f, x.padrone!, { k: 'rinuncia', id, citta: st.players[v].feudo });
    senzaOrdine(x);
  }
  const pronti = ordini.filter(id => f.felloni[id].ordine !== undefined && bloccoVittima(st, f.felloni[id].padrone!, f.felloni[id].ordine!) === null);
  const chi = pronti.length ? chiColpisce(f, pronti) : undefined;
  for (const id of ordini) {
    const x = f.felloni[id];
    if (x.ordine === undefined) continue;
    if (id !== chi) {
      x.rimandato = true;
      const perche = ostacolo(st, x.padrone!, x.ordine), nota = notizia(st, x.padrone!, x.ordine, perche, occhi);
      avvisa(f, x.padrone!, { k: 'soprasseduto', id, citta: st.players[x.ordine].feudo, perche, ...(nota ? { nota } : {}) });
      continue;
    }
    f.attesi.push({ id, vittima: x.ordine });
    f.protetti[x.ordine] = q + FELLONI.protezione;
    senzaOrdine(x);
  }
  const senza = () => inVita.filter(i => felloneDi(st, i) === undefined && q >= (f.digiuni?.[i] ?? 0) && ancoraFelloni(st, i) > 0);
  for (const id of FELLONI_ID) {
    const x = f.felloni[id];
    if (x.evade === undefined || x.evade > q || !senza().length) continue;
    arriva(st, id, aCaso(f, senza()), q);
    notizie.push({ player: aCaso(f, inVita), fact: { t: 'fellone', id, k: 'evaso', scudi: 0, taglia: FELLONI.taglia } });
  }
  // chi ha finito di aspettare (arresto o vendita) ne riceve subito un altro, se ce n'è uno libero
  const attesi = senza().filter(i => f.digiuni?.[i] !== undefined);
  for (const i of attesi) {
    const liberi = FELLONI_ID.filter(id => libero(f.felloni[id]));
    if (liberi.length) arriva(st, aCaso(f, liberi), i, q);
  }
  // nell'anno d'arrivo uno a testa, tutti insieme. Poi uno l'anno, a sorte, a chi è rimasto senza
  for (let k = q < FELLONI.dal ? 0 : q === FELLONI.dal ? st.players.length : attesi.length ? 0 : 1; k > 0; k--) {
    const liberi = FELLONI_ID.filter(id => libero(f.felloni[id])), chi = senza();
    if (!liberi.length || !chi.length) break;
    arriva(st, aCaso(f, liberi), aCaso(f, chi), q);
  }
  return notizie;
}

/** Il signore della città colpita per ultima: nel suo racconto stanno le voci che non devono tradire il padrone. */
export function ultimaVittima(st: GameState, id: FelloneId): number {
  const c = st.felloni!.felloni[id].colpi.slice(-1)[0]?.citta, i = st.players.findIndex(p => p.feudo === c && p.caduto === undefined);
  return i >= 0 ? i : vivi(st)[0] ?? 0;
}
