/**
 * I felloni (opzione `felloni`, regolamento: docs/felloni.md): sei sabotatori al servizio segreto dei signori. Il padrone li manda a
 * colpire una città, che l'anno dopo subisce la loro disgrazia; gli altri li cercano col Bargello, che non dice mai «è qui», annotano
 * nel proprio taccuino e mandano i gendarmi per la taglia. Qui lo stato, i numeri e le regole; Game (turn.ts) le espone al signore di turno.
 *
 * Segreti: chi è il padrone, dov'è la tana, gli ordini, i taccuini e gli avvisi. Pubblici: colpi, taglie, arresti, trattative.
 * La sorte ha un generatore proprio salvato nella partita: la sequenza RND del motore non cambia.
 */
import { nomeBorgo } from './borghi';
import { renditaMercati } from './economy';
import { ha, PERSONAGGI } from './personaggi';
import { FEUDI } from './rank';
import { Mulberry32 } from './rng';
import type { ActionResult, GameState, Player } from './types';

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
  bargello: { anni: 3, costo: 0.067, minimo: 20, voce: 0.5 },
  /** l'accusa sbagliata costa questa quota della taglia (come il Bargello, abbassata quando la taglia è salita di metà: gli scudi sono quelli di prima) */
  spese: 0.167,
  /** la vendita al re: dal colpo numero `colpi`, per questa quota della taglia */
  vendita: { colpi: 2, quota: 0.5 },
  /** colpire chi è in pace con voi, o vostro alleato: quante volte si scopre al primo colpo, e l'accordo si rompe. Al secondo sempre */
  scoperto: 0.5,
  /** anni di prigione */
  pena: 5,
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
}

export interface Risposta { q: number; citta: number; /** due luoghi della città (di due città, nelle partite cominciate prima): in uno c'è; assente: «non è qui» */ coppia?: [Luogo, Luogo] }
export interface Pagina {
  risposte: Risposta[];
  /** dove i gendarmi non lo hanno trovato */
  mancati: { luogo: Luogo; q: number }[];
}
export interface Taccuino { missione?: number; spedizione?: number; pagine: Partial<Record<FelloneId, Pagina>> }

/** Le notizie private per un signore, lette all'inizio del suo turno. */
export type Avviso =
  | { k: 'arrivo'; id: FelloneId }
  /** la città non ha più un signore da colpire */
  | { k: 'rinuncia'; id: FelloneId; citta: number }
  | { k: 'domande'; id: FelloneId }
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
  /** signori insediati a partita in corso: di casa loro non sanno ancora niente */
  nuovi: number[];
}

/** Una notizia pubblica per le cronache. `scudi`: danno, taglia incassata, spese o prezzo del re. */
export interface NotiziaFellone {
  t: 'fellone';
  id: FelloneId;
  k: 'colpo' | 'preso' | 'mancato' | 'trattativa' | 'venduto' | 'evaso';
  scudi: number;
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

// ---------------------------------------------------------------- domande

/** La sua disgrazia non capita più per caso: il fellone ha un padrone, o è in prigione. */
export const disgraziaSua = (st: GameState, id: FelloneId) => { const x = st.felloni?.felloni[id]; return x?.padrone !== undefined || x?.evade !== undefined; };
/** Avvistato: ha già colpito, e se ne può cercare la tana. */
export const avvistato = (f: FelloniState, id: FelloneId) => f.felloni[id].padrone !== undefined && f.felloni[id].colpi.length > 0;
export const felloneDi = (st: GameState, i: number): FelloneId | undefined => FELLONI_ID.find(id => st.felloni?.felloni[id].padrone === i);
const taccuinoDi = (f: FelloniState, i: number): Taccuino => (f.taccuini[i] ??= { pagine: {} });
const paginaDi = (t: Taccuino, id: FelloneId): Pagina => (t.pagine[id] ??= { risposte: [], mancati: [] });
const avvisa = (f: FelloniState, i: number, a: Avviso) => void (f.avvisi[i] ??= []).push(a);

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

/** Perché il fellone del signore `i` non può colpire il signore `v` (null: può). */
export function bloccoVittima(st: GameState, i: number, v: number): string | null {
  const id = felloneDi(st, i), f = st.felloni, y = st.players[v];
  if (!id || !f || v === i || !y || y.caduto !== undefined) return 'non si può';
  if (f.felloni[id].tana!.citta === y.feudo) return 'la sua tana è lì';
  if (st.q < (f.protetti[v] ?? 0)) return `ben guardata fino al ${900 + f.protetti[v]}`;
  if (id === 'baldaccio' && y.mercato <= 1) return 'non ha mercati';
  if (id === 'arringo' && y.umore !== undefined && y.umore >= FELLONI.scontento) return 'il popolo è contento';
  return null;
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
  if (!f || !avvistato(f, id)) return 'nessuno lo ha ancora visto';
  return f.felloni[id].padrone === i ? 'è al vostro servizio' : null;
}

export function bloccoBargello(st: GameState, i: number, id: FelloneId): string | null {
  const b = bloccoCaccia(st, i, id);
  if (b) return b;
  const dal = (st.felloni!.taccuini[i]?.missione ?? -99) + FELLONI.bargello.anni, costo = costoBargello(st.felloni!.felloni[id]);
  if (st.q < dal) return `il Bargello torna a disposizione nel ${900 + dal}`;
  return st.players[i].scudi < costo ? `servono ${costo} scudi` : null;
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

export interface EsitoAccusa { preso: boolean; scudi: number; padrone?: number; /** il signore disturbato per niente, che incassa le spese (assente: il re) */ a?: number }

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
    inPrigione(st, id);
    return { ok: true, esito: { preso: true, scudi, padrone } };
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

const bianche = (f: FelloniState, id: FelloneId) => { for (const t of Object.values(f.taccuini)) delete t.pagine[id]; };

function inPrigione(st: GameState, id: FelloneId): void {
  const f = st.felloni!;
  f.felloni[id] = { colpi: [], taglia: 0, evade: st.q + FELLONI.pena };
  f.attesi = f.attesi.filter(a => a.id !== id);
  bianche(f, id);
}

/** Il fellone si mette al servizio di un signore: tana nuova, taglia da capo, pagina bianca in tutti i taccuini. */
function arriva(st: GameState, id: FelloneId, i: number, q: number): void {
  const f = st.felloni!, vuote = f.luoghi.filter(c => !st.players.some(p => p.caduto === undefined && p.feudo === c));
  // ogni città ha la stessa probabilità di ospitare la tana, anche quelle senza signore
  const citta = vuote.length && sorte(f) < vuote.length / f.luoghi.length ? aCaso(f, vuote) : st.players[i].feudo;
  f.felloni[id] = { padrone: i, tana: { citta, posto: aCaso(f, posti(st)) }, colpi: [], taglia: FELLONI.taglia };
  bianche(f, id);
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
 * evasi e i nuovi arrivati trovano un padrone. Ritorna le notizie pubbliche, col signore nel cui racconto stanno (mai perché è il padrone).
 */
export function annoFelloni(st: GameState): { player: number; fact: NotiziaFellone }[] {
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
      f.felloni[id] = { colpi: [], taglia: 0 };
      f.attesi = f.attesi.filter(a => a.id !== id);
      bianche(f, id);
    } else if (x.vendita !== undefined && x.vendita < st.q) {
      const scudi = Math.floor(x.taglia * FELLONI.vendita.quota);
      st.players[x.padrone!].scudi += scudi;
      avvisa(f, x.padrone!, { k: 'venduto', id, scudi });
      notizie.push({ player: ultimaVittima(st, id), fact: { t: 'fellone', id, k: 'venduto', scudi, taglia: x.taglia } });
      inPrigione(st, id);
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
    if (id !== chi) { x.rimandato = true; continue; }
    f.attesi.push({ id, vittima: x.ordine });
    f.protetti[x.ordine] = q + FELLONI.protezione;
    senzaOrdine(x);
  }
  const senza = () => inVita.filter(i => felloneDi(st, i) === undefined);
  for (const id of FELLONI_ID) {
    const x = f.felloni[id];
    if (x.evade === undefined || x.evade > q || !senza().length) continue;
    arriva(st, id, aCaso(f, senza()), q);
    notizie.push({ player: aCaso(f, inVita), fact: { t: 'fellone', id, k: 'evaso', scudi: 0, taglia: FELLONI.taglia } });
  }
  // nell'anno d'arrivo uno a testa, tutti insieme. Poi uno l'anno, a sorte, a chi è rimasto senza
  for (let k = q < FELLONI.dal ? 0 : q === FELLONI.dal ? st.players.length : 1; k > 0; k--) {
    const liberi = FELLONI_ID.filter(id => f.felloni[id].padrone === undefined && f.felloni[id].evade === undefined), chi = senza();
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
