/**
 * Agganci delle espansioni nel motore. Un'espansione è un modulo a parte
 * (src/expansions/<nome>/) che aggiunge stato proprio (GameState.ext) e
 * interviene in punti precisi dell'anno. Senza espansione il motore si
 * comporta come il listato originale.
 */
import type { Game } from './turn';
import type { InvestmentKind } from './investments';
import type { BeniCasata } from './prestiti';
import type { VoceMigrazione } from './migrazioni';
import type { ActionResult, BotLevel, EsitoScontro, EventOutcome, GameState, Scontro } from './types';

/** Contesto delle decisioni di un signore del computer. */
export interface BotCtx {
  g: Game;
  level: BotLevel;
  rnd: () => number;
  log: string[];
}

export interface MacinaRule {
  cap: number;
  beyond: number;
}

export interface ExpansionRules {
  /** identificativo salvato nella partita */
  id: string;
  /** stato iniziale dell'espansione (deve essere serializzabile in JSON) */
  init(state: GameState): unknown;
  /** un signore nuovo (il ramo cadetto della Dinastia) entra in gioco con l'indice `i`: lo stato per signore si allunga */
  addPlayer?(state: GameState, i: number): void;
  /** dopo il mercato del grano c'è la pagina "Fra signori" (fase `signori`, prima dell'imprevisto) */
  signori?: boolean;
  /** inizio del turno di un signore, dopo raccolto, prezzo e domanda */
  onTurnStart?(g: Game): void;
  /** gabella della macina: il grano distribuito oltre `cap` conta solo per la quota `beyond` (assente: tutto) */
  macina?(g: Game): MacinaRule;
  /** mazzo dell'espansione: carte (registrate con registerEvents) che si aggiungono al mazzo comune, con il loro peso; solo con l'opzione `mazzo` */
  deck?(g: Game): { id: number; w: number }[];
  /** è uscita una carta del mazzo dell'espansione: la mette in mano al signore di turno */
  onCard?(g: Game, id: number): string | void;
  /** dopo un imprevisto: può correggere l'esito (e il signore) prima che sia annotato */
  onEvent?(g: Game, eventId: number, outcome: EventOutcome): void;
  /** prima di ogni acquisto nei dispendimenti (già verificato): può chiedere altro (merci, scudi) o rifiutarlo */
  beforeInvest?(g: Game, kind: InvestmentKind): ActionResult;
  /** dopo l'incasso delle rendite del signore di turno (amount = rendita dell'anno) */
  onIncome?(g: Game, amount: number): void;
  /** fine anno del signore di turno, prima di interessi, titoli e tributi */
  beforeYearEnd?(g: Game): void;
  /** saldo dei cittadini (opzione `migrazioni`): le voci dell'espansione per il signore di turno */
  migrazione?(g: Game): VoceMigrazione[];
  /** cigno nero: quante orde normali vale il grande esercito (assente: CIGNO_MULT, fazioni.ts) */
  cignoNero?: number;
  /**
   * cigno nero della leva dei Franchi (solo con soldati): quanti soldati ha nel fortino il signore di
   * turno, e la partenza di `n` uomini (dal fortino e dai servi arruolati), di cui una parte tornerà.
   */
  leva?: { soldati(g: Game): number; parti(g: Game, dalFortino: number, totale: number): void };
  /**
   * condotte: un signore con il favore di una fazione l'ha chiamata contro il signore di turno, che quest'anno ne riceve la
   * visita al posto dell'imprevisto: la fazione, chi l'ha chiamata, il giogo chiesto e quanto è più grande l'orda (null: nessuna)
   */
  /** la fazione combatte quell'anno una sua guerra (l'anno delle condotte): non può intercettare un'ondata (src/domain/ondate.ts) */
  fazioneInGuerra?(g: Game, f: import('./fazioni').FactionId, q: number): boolean;
  visitaChiamata?(g: Game): { faction: import('./fazioni').FactionId; da: number; giogo: number; mult: number } | null;
  /** il signore di turno ha assalito il covo di un borgo (`soldati`: caduti), o il covo non c'è più (`finito`) */
  onCovo?(g: Game, nome: string, soldati: number, finito: boolean): void;
  /** i ladri del signore `ladro` scoperti in un borgo di `vittima` (Gennarone Manolesta): gli uomini che `vittima` mette subito in marcia (0: non può o non vuole) */
  furtoScoperto?(g: Game, ladro: number, vittima: number): number;
  /** la pace o l'alleanza in vigore fra i signori i e j, e l'anno in cui è nata (null: nessuna) */
  accordo?(g: Game, i: number, j: number): { alleanza: boolean; dal: number } | null;
  /** la vittima ha scoperto il fellone mandato da chi era in pace con lei: pace e alleanza fra i due sono rotte */
  rompeAccordo?(g: Game, mandante: number, vittima: number): void;
  /** servi arruolati quest'anno dal signore di turno: gli uomini per i borghi si mandano prima del reclutamento */
  arruolati?(g: Game): number;
  /** soldati del fortino del signore di turno che muoiono (curando gli appestati) */
  perdeSoldati?(g: Game, n: number): void;
  /**
   * i soldati del fortino del signore di turno hanno combattuto (fazioni, briganti, covi): il loro rango (src/domain/ranghi.ts).
   * `caduti`: quanti ne sono morti, prima di toglierli; `vinta`: la battaglia è vinta
   */
  combatteSoldati?(g: Game, caduti: number, vinta: boolean): void;
  /** fazioni: forza dei soldati e moltiplicatore delle mura del signore di turno (assente: nessuno) */
  factionDefense?(g: Game): { soldati: number; mura: number };
  /** gli scudi che servono al signore i per finire le sue difese (mura, torri, trabucchi): per la soglia del surplus (src/domain/surplus.ts) */
  restaMilitare?(g: Game, i: number): number;
  /** tutti i soldati del signore di turno, nel fortino e lontani (assente: partita senza soldati): per la fama d'armi */
  esercito?(g: Game): number;
  /** soldati nel fortino e cerchie di mura finite del signore i, come li vede chi è in città (assente: partita senza soldati) */
  guarnigione?(g: Game, i: number): { soldati: number; mura: number };
  /** le offerte del signore i alla fiera dei mercanti ancora aperta: un fellone può spiarle (assente: niente fiere) */
  offerteFiera?(g: Game, i: number): import('./felloni').OffertaVista[];
  /** le offerte che il signore del computer i, che deve ancora giocare, farebbe alla fiera di quest'anno; e quella che gli si fa fare davvero */
  offertePreviste?(g: Game, i: number): import('./felloni').OffertaVista[];
  promettiOfferta?(g: Game, i: number, o: import('./felloni').OffertaVista): void;
  /** le ere: cerchie di mura del signore i, costruite o in costruzione, che contano per l'opera dell'era (assente: partita senza mura) */
  cerchieOpera?(g: Game, i: number): number;
  /** rincaro (o sconto, se negativo) dell'usura in punti percentuali per il signore di turno, sommato a inizio turno a quella del raccolto, mai sotto zero (assente: 0) */
  usuryExtra?(g: Game): number;
  /** moltiplicatore dell'usura per il signore di turno (assente: 1) */
  usuryScale?(g: Game): number;
  /** Dinastia: l'erede del signore i ha lasciato la città `da` ai fratelli (mura, vigneti e assedi restano là) */
  onTrasferimento?(g: Game, i: number, da: number): void;
  /** Dinastia: i signori i e j sono in guerra (nessuna nozze fra loro finché dura) */
  ostili?(g: Game, i: number, j: number): boolean;
  /** Dinastia a vocazioni: l'erede del signore di turno sceglie l'altra vocazione (nella pagina della successione) */
  cambiaVocazione?(g: Game, v: import('./vocazioni').Vocazione): void;
  /** Dinastia a vocazioni: la vocazione scelta dall'erede del computer (null: quella del padre) */
  botVocazioneErede?(g: Game): import('./vocazioni').Vocazione | null;
  /** Dinastia: i beni che casata madre e rami cadetti si prestano oltre agli scudi (assente: niente prestiti di casata) */
  prestiti?: BeniCasata;
  /** tutti i signori hanno giocato l'anno 900 + q (prima che q avanzi) */
  onYearClose?(g: Game): void;
  /**
   * Battaglie animate: gli scontri di fine anno, giocati su `copia` (una copia della partita, che si può sporcare) per vederli
   * prima; e gli esiti combattuti sul campo, che onYearClose userà al posto dei dadi.
   */
  anteprimaBattaglie?(copia: Game): Scontro[];
  esitiBattaglie?(g: Game, esiti: EsitoScontro[]): void;
  /** signori del computer: azioni dell'espansione prima della Delibera */
  botBeforeTrade?(c: BotCtx): void;
  /** signori del computer: affari fra signori, chiuso il mercato del grano (con `signori`) */
  botSignori?(c: BotCtx): void;
  /** signori del computer: azioni prima di nutrire il popolo (feed = quanto distribuiranno) */
  botBeforeFeed?(c: BotCtx, feed: number): void;
  /** signori del computer: azioni all'inizio dei dispendimenti, dopo le rendite */
  botBeforeInvest?(c: BotCtx): void;
}

/**
 * Allunga gli elenchi per signore dello stato di un'espansione fino all'indice `i` (un signore entrato a
 * partita in corso): per ogni chiave presente, il valore iniziale. Le chiavi assenti si creano quando servono.
 */
export function growPerPlayer(st: object, i: number, defaults: Record<string, () => unknown>): void {
  const o = st as Record<string, unknown>;
  for (const [k, def] of Object.entries(defaults)) {
    const a = o[k];
    if (Array.isArray(a)) while (a.length <= i) a.push(def());
  }
}
