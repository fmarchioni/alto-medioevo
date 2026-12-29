/**
 * Stato di gioco. I commenti tra parentesi quadre indicano la variabile del
 * listato BASIC originale (vedi docs/fase0-variabili.md).
 */
import type { AnnateState } from './annate';
import type { Borgo, EsitoCovo, InizioBorghi, Peste, RichiestaBorgo, SceltaBorgo } from './borghi';
import type { CausaMorte, DinastiaState, Successione } from './dinastia';
import type { FactionId, FactionOption, Pact } from './fazioni';
import type { Effetto, FattiState, FattoId, FattoOutcome, Sorte } from './fatti';
import type { EsitoImpresa, Impresa, ImpresaId } from './imprese';
import type { BeneCasata } from './prestiti';
import type { Foreclosure } from './pignoramenti';
import type { SensaleHire, SensaleId } from './sensale';

/** 1 = cavaliere (titoli maschili, finale "re"), 6 = madonna (titoli femminili, finale "regina") [ll(a)] */
export type Gender = 1 | 6;

/** Tipo di annata: raccolto abbondante (grano a buon mercato), medio o carestia. */
export type AnnataKind = 'buona' | 'media' | 'carestia';

/** Livello di un signore guidato dal computer. */
export type BotLevel = 'facile' | 'medio' | 'difficile';

export interface Player {
  /** nome inserito dal giocatore [parte di n$(a)] */
  name: string;
  /** indice del feudo 0..8, assegnato in ordine di giocatore */
  feudo: number;
  /** base dei titoli [ll(a)] */
  gender: Gender;
  /** assente per i giocatori umani; livello del computer altrimenti */
  bot?: BotLevel;
  /** anno (q) in cui il signore è uscito dalla partita: feudo caduto in guerra (Spade e Castelli) o signore arrestato */
  caduto?: number;
  /** anno (q) dell'arresto per un'impresa temeraria finita male (con `caduto` allo stesso anno) */
  arrestato?: number;
  /** impresa temeraria in serbo o già compiuta (solo con `imprese`, src/domain/imprese.ts) */
  impresa?: Impresa;
  /** titolo corrente 1..10 [t(a)] */
  title: number;
  /**
   * Vista moderna (opzione `contado`): il titolo che il re ha concesso a fine anno, in attesa dell'investitura. Il rango
   * cambia all'inizio del turno seguente del signore (Game.investitura), con la cerimonia, e non mentre l'anno si chiude.
   */
  titoloNuovo?: number;
  /** scudi, può essere frazionario dopo una vendita [s(a)] */
  scudi: number;
  /** servi [ss(a)] */
  servi: number;
  /** grano posseduto [g(a)] */
  grano: number;
  /** acri [te(a)] */
  acri: number;
  /** livello mercato, parte da 1; posseduti = mercato - 1 [p1(a)] */
  mercato: number;
  /** livello opificio, parte da 1; posseduti = opificio - 1 [p2(a)] */
  opificio: number;
  /** livelli di palazzo, 0..11 [p3(a)] */
  palazzo: number;
  /** percentuale "bevere" [ac(a)] */
  rateBevere: number;
  /** percentuale "macina" [pa(a)] */
  rateMacina: number;
  /** percentuale "commerzio" [da(a)] */
  rateCommerzio: number;
  /** base di rendita dei mercati, calcolata a fine anno [n(a)] */
  baseMercati: number;
  /** base di rendita degli opifici, calcolata a fine anno [v(a)] */
  baseOpifici: number;
  /** tributo dei vassalli maturato [va(a)] */
  vassalli: number;
  /** rendita + vassalli dell'ultimo anno: limite di debito [tt(a)] */
  credito: number;
  /** umore del popolo 0..100, mosso dalla gabella sul bevere (solo con `gabelle`) */
  umore?: number;
  /** l'ira del popolo per il bevere (IRA_BEVERE in gabelle.ts): metà di quella dell'anno prima più il bevere dell'anno */
  iraBevere?: number;
  /** fiducia dei mercanti 0..100, mossa dalla gabella sul commerzio (solo con `gabelle`) */
  fiducia?: number;
  /** umore di fondo nascosto di popolo e mercanti, ±15 (solo con `gabelle`, src/domain/gabelle.ts) */
  capriccioU?: number;
  capriccioF?: number;
  /**
   * Voci di mercato dell'anno, in punti di tolleranza dei mercanti (solo con `gabelle`): contratti vinti o mancati alla
   * fiera, carovane arrivate bene o male (src/expansions/vie-mercanti/fiera.ts). Si consumano al conto di fine anno.
   */
  vociMercanti?: number;
  /** domanda di grano in più per servo, per l'abitudine a ricevere molto grano (solo con `gabelle`) */
  abitudine?: number;
  /** patti con le fazioni in vigore (solo con `fazioni`) */
  patti?: Pact[];
  /** i Saraceni gabbati con un riscatto di sacchi quasi vuoti: l'anno (q) in cui tornano di sicuro (fazioni.ts annoRitorno) */
  gabbati?: number;
  /** favore presso le fazioni, da −100 a 100 (le condotte di Spade e Castelli, src/expansions/spade-castelli/condotte.ts) */
  favore?: Partial<Record<import('./fazioni').FactionId, number>>;
  /** cigno nero: anno (q) in cui una fazione ha mandato il grande esercito (una volta sola) */
  cignoNero?: number;
  /** le ondate annunciate da una fazione amica (src/domain/ondate.ts): l'anno (q) dell'ondata, chi scende e chi ha avvisato */
  avvisiOndate?: { q: number; f: import('./fazioni').FactionId; da: import('./fazioni').FactionId }[];
  /** le ondate già arrivate a questo signore (o che l'hanno risparmiato): l'anno (q) dell'ondata */
  ondateSubite?: number[];
  /** effetti dei fatti del reame in corso (solo con `fatti`) */
  effetti?: Effetto[];
  /** anno (q) dell'ultima volta di ogni imprevisto o fatto non militare: chiave `e<id>` o `f:<fatto>` (opzione `ricorrenza`) */
  ricorrenze?: Record<string, number>;
  /** prestigio guadagnato (visita del re): conta nella ricchezza [ka] */
  prestigio?: number;
  /** valore dei beni costruiti in un'espansione (es. i vigneti): conta nella ricchezza come gli altri beni */
  beni?: number;
  /** mercati e opifici limitati dalle terre: uno ogni 100 acri (solo con `botteghe`, src/domain/investments.ts) */
  botteghe?: true;
  /** la città: addetti, contadini e spesa annua (solo con `citta`, src/domain/citta.ts) */
  citta?: true;
  /** era del signore: quante opere ha costruito, da 0 a 4 (solo con `ere`, src/domain/ere.ts) */
  era?: number;
  /** vocazione del signore: mercante o guerriero (solo nella Dinastia a vocazioni, src/domain/vocazioni.ts) */
  vocazione?: import('./vocazioni').Vocazione;
  /** anno (q) dell'ultimo cambio di vocazione: la milizia diventata esercito marcia dall'anno dopo */
  vocazioneDal?: number;
  /** granai costruiti (solo con `commercio`) */
  granai?: number;
  /** i borghi vicini (solo con `borghi`) */
  borghi?: Borgo[];
  /** servi al lavoro per un anno nei borghi vicini (solo con `borghi`) */
  uominiFuori?: import('./borghi').UominiFuori[];
  /** uomini dei borghi al lavoro in città per un anno, chiamati quando mancavano braccia (solo con `borghi`) */
  uominiDentro?: import('./borghi').UominiFuori[];
  /** i servi reclutati quest'anno con la paga (src/domain/forestieri.ts): una volta l'anno */
  recluteServi?: { q: number; n: number; paga: number };
  /** i servi attirati dai capoluoghi degli altri signori: li perdono alla fine dell'anno (src/domain/forestieri.ts) */
  serviPresi?: import('./forestieri').ServiPresi;
  /** i servi partiti per i capoluoghi di altri signori che pagavano di più, l'anno `q` in cui si legge (src/domain/forestieri.ts) */
  serviPersi?: import('./forestieri').ServiPresi;
  /** la parte di `vassalli` che viene dai borghi (solo con `borghi`) */
  vassalliBorghi?: number;
  /**
   * il contado del messere (opzione `contado`, src/domain/contado.ts): finché c'è, dei borghi si occupa il consigliere con
   * questo stile, e il signore non li tratta uno per uno; sparisce all'investitura a conte
   */
  contado?: import('./contado').StileContado;
  /** quello che il consigliere ha fatto col contado nell'ultimo anno */
  contadoAnno?: import('./contado').AnnoContado;
  /** l'anno in cui il contado si è diviso nei tre borghi (l'investitura a conte) */
  contadoDiviso?: number;
  /** le città vicine del cerchio, da conte in su (vista moderna, src/domain/vicine.ts): l'indice è quello di VICINE_DATI[feudo] */
  vicine?: import('./vicine').CittaVicina[];
  /** l'anno (q) in cui il cerchio ha aperto le ultime città vicine */
  vicineDal?: number;
  /** la forza che le città ricordano di voi (POTERE.occasione): il massimo degli ultimi anni, che cala piano; sotto, se ne approfittano */
  forzaRif?: number;
  /** quello che è successo con le città a fine anno q (tributi, ribellioni, patti rotti, richieste lasciate cadere): per le notizie */
  potereVicine?: import('./vicine').AnnoPotere & { q: number };
  /** la guerra fra la guerriera e la mercantile del cerchio, quest'anno (src/domain/vicine.ts, GUERRA.rivalita) */
  guerraVicine?: import('./vicine').GuerraFraCitta;
  /** la fama d'armi (vista moderna, src/domain/fama.ts): da 0 a 100, 50 se assente */
  fama?: number;
  /** le voci della fama dell'ultimo anno in cui è cambiata */
  famaAnno?: import('./fama').AnnoFama;
  /** l'ultimo anno (q) in cui avete pagato una fazione */
  fazionePagata?: number;
  /** il cerchio più largo raggiunto (src/domain/contado.ts): quello che si vede, anche se il titolo si perde */
  cerchio?: number;
  /** l'ultima peste in città o nei borghi (src/domain/borghi.ts) */
  peste?: Peste;
  /** il lazzaretto costruito per l'epidemia cominciata in quest'anno (q) */
  lazzaretto?: number;
  /** le risposte date a Frate Anselmo sulla peste (src/domain/dialoghi.ts) */
  rispostePeste?: import('./dialoghi').RispostePeste;
  /** cantieri della peste: quest'anno palazzo e mura costano meno */
  cantieri?: true;
  /** la semina di quest'anno, o quella da raccogliere all'inizio dell'anno (solo con `semina`, src/domain/semina.ts) */
  semina?: import('./semina').SeminaAnno;
  /** stanchezza della terra: 0 fresca, 1 stanca, 2 sfinita (solo con `semina`) */
  terra?: number;
  /** il personaggio scelto (solo con `personaggi`, src/domain/personaggi.ts) */
  personaggio?: import('./personaggi').PersonaggioId;
  /** la carta del regno: le due offerte alla soglia del trono, la carta in mano, quelle già avute (solo con `regno`, src/domain/regno.ts) */
  regno?: import('./regno').RegnoSignore;
  /** chi ha fatto cadere il feudo, conquistandolo in guerra (con `caduto`; serve alla carta del regno "abbatti il rivale") */
  cadutoPer?: number;
  /** l'usura degli altri signori incassata dal suo ultimo turno (solo col personaggio dell'usuraio): gli scudi sono già nel tesoro */
  usuraAltrui?: { da: number; scudi: number }[];
  /** i personaggi fra cui il signore deve ancora scegliere: all'inizio della partita e, nella Dinastia, quando succede l'erede */
  offerta?: import('./personaggi').PersonaggioId[];
  /** ultimo anno (q) in cui Zia Malocchia ha scacciato un imprevisto */
  scongiuro?: number;
  /** anno (q) dell'ultimo furto di Gennarone */
  furto?: number;
  /** i borghi dove Gennarone ha rubato (`signore`, nome del borgo, ultimo anno): lì, e nei borghi vicini, lo prendono più facilmente */
  furti?: { signore: number; borgo: string; q: number }[];
  /** Gennarone è nelle prigioni di un altro signore */
  cella?: import('./personaggi').Cella;
  /** anno (q) in cui Gennarone è uscito su cauzione: torna a rubare l'anno dopo */
  liberato?: number;
  /** per i signori del computer: vocazione (dare grano al popolo o commerciarlo) */
  strategia?: Strategia;
}

/** Due vie al trono: sfamare il popolo per la macina, o comprare nelle annate buone e vendere in carestia. */
export type Strategia = 'macina' | 'mercante';

/**
 * Variabili scalari del BASIC condivise fra i giocatori. Sono conservate
 * esplicitamente perché alcune formule usano il valore lasciato da una fase
 * precedente (es. `s` nella macina, `s1` negli opifici).
 */
export interface Scalars {
  /** raccolto ancora acquistabile quest'anno [VAL(r$)] */
  raccolto: number;
  /** prezzo del grano [p] */
  prezzo: number;
  /** domanda di grano [d] */
  domanda: number;
  /** usura % [us] */
  usura: number;
  /** parte dell'usura dovuta alla guerra (positiva) o alla pace (negativa), già compresa in `usura` (solo con un'espansione che la cambia) */
  usuraGuerra?: number;
  /** ultimo valore della scalare s (buy/sell/nutrimento) [s] */
  s: number;
  /** servi prima del nutrimento [s1] */
  s1: number;
  /** nati (+) o morti (-) nell'ultimo nutrimento [f] */
  natiMorti: number;
  /** ultima componente "macina" calcolata, persiste se servi < 0 [pa] */
  macina: number;
  /** annata del signore di turno (solo con `annate`) */
  annata?: AnnataKind;
  /** prezzo dell'annata prima del ricarico dei mercanti (solo con `gabelle`; `prezzo` è quello d'acquisto) */
  prezzoBase?: number;
  /** prezzo a cui si vende il grano (solo con `gabelle`; assente: `prezzo`) */
  prezzoVendita?: number;
  /** ricarico dei mercanti sfiduciati, 0..0,25 (solo con `gabelle`) */
  ricarico?: number;
  /** grano distribuito e venduto quest'anno: danno la tolleranza di servi e mercanti (solo con `gabelle`) */
  nutrito?: number;
  venduto?: number;
  /** domanda dell'anno prima del nutrimento (solo con `gabelle`) */
  domandaAnno?: number;
  /**
   * Umore e fiducia all'inizio dell'anno, e il capriccio dell'anno prima: quel che il consigliere di corte sa (solo con
   * `gabelle`). Di quel che succede nell'anno (grano dato o negato, feste, leve) non sa nulla.
   */
  inizio?: { umore: number; fiducia: number; capriccioU: number; capriccioF: number };
  /** capienza dei granai del signore di turno (solo con `granai`) */
  capienza?: number;
  /** grano dato quest'anno a un popolo già sazio, che non è servito a niente (solo con `sazieta`) */
  sprecato?: number;
  /** le richieste dei borghi vicini quest'anno (solo con `borghi`) */
  borghi?: RichiestaBorgo[];
  /** il mercato delle città vicine quest'anno (src/domain/vicine.ts) */
  vicine?: import('./vicine').MercatoVicina[];
  /** quota della rendita dei mercati che resta con la peste (assente: niente peste) */
  mercatiPeste?: number;
  /** quota della rendita di mercati e opifici che resta dopo la leva forzata di quest'anno (Spade e Castelli; assente: niente leva) */
  levaForzata?: number;
  /** grano reso e mandato in aiuto dai borghi all'inizio dell'anno (solo con `borghi`) */
  borghiInizio?: InizioBorghi;
  /** gli uomini tornati quest'anno dal servizio nei borghi (solo con `borghi`) */
  uominiTornati?: { borgo: number; n: number; morti: number }[];
  /** grano di scorta all'inizio del turno non ancora venduto (solo con `commercio`) */
  scorta?: number;
  /** grano messo da parte per il popolo nella Delibera, già uscito dal granaio: si distribuisce chiudendo l'anno (assente: non ancora deciso) */
  pane?: number;
  /** coloni già arrivati quest'anno (solo con `commercio`) */
  coloni?: number;
  /** moltiplicatore di tutte le voci della rendita (opzione `rendita`, RENDITA in economy.ts); assente: 1, come nel listato */
  rendita?: number;
  /** il bevere vero: la tassa a testa sui servi, fuori dal limite delle 180 (vista moderna, bevereVero in economy.ts) */
  bevereVero?: true;
  /** la rivolta del bevere scoppiata all'incasso di quest'anno: quanto si sono ripresi (IRA_BEVERE in gabelle.ts) */
  rivoltaBevere?: { grano: number; servi: number; scudi: number; repressa?: { soldati: number; quota: number; caduti?: number } };
  /** grano comprato quest'anno e non ancora rivenduto: si rivende senza la rendita maggiorata (solo con `rendita`) */
  comprato?: number;
  /** il raccolto della semina dell'anno scorso, arrivato nel granaio a inizio anno (solo con `semina`) */
  semina?: import('./semina').RaccoltoSemina;
  /** il presagio per l'anno prossimo e la probabilità che sia giusto (solo con `semina` e `annate`) */
  presagio?: { annata: AnnataKind; giusto: number };
  /** misure già vendute (Ambrogio) e comprate (Centovele) al prezzo di favore, quest'anno */
  favore?: { sell: number; buy: number };
  /** che cosa ha fatto il personaggio quest'anno: grano del papa ai borghi, scudi dei traffici di Ser Nessuno, l'imprevisto scacciato */
  personaggio?: { papa?: number; gente?: number; traffici?: number; scacciato?: string; /** Gennarone è evaso dalle prigioni di questo signore (null: ci ha provato) */ evaso?: number | null; usura?: { da: number; scudi: number }[] };
  /** l'usura dell'anno senza il personaggio dell'usuraio, che paga un tasso suo (assente: è quella di `usura`) */
  usuraPiena?: number;
  /** il fatto del reame aspetta che il signore scelga il suo personaggio (solo con `personaggi`) */
  dopoLaScelta?: boolean;
  /** le notizie private dei felloni per il signore di turno */
  avvisiFelloni?: import('./felloni').Avviso[];
  /** la carta d'inizio turno: il fellone appena arrivato da questo signore. `null`: è arrivato da un altro, e con più persone allo schermo la carta chiusa compare a tutte */
  felloneArrivo?: import('./felloni').FelloneId | null;
  /** borghi del signore derubati dai ladri di un altro signore; `da`: chi è stato, se si sa */
  derubati?: { nome: string; qty: number; da?: number; /** il ladro è nelle prigioni del signore */ preso?: true }[];
}

export interface Options {
  /** probabilità evento: indice estratto in 1..eventSlots [32 nel listato] */
  eventSlots: number;
  /** A1: il tributo dei vassalli viene incassato (riga 1335 resa raggiungibile) */
  vassalTributeCredited: boolean;
  /** A2: il grano deperisce una sola volta l'anno, non a ogni modifica delle gabelle */
  spoilOncePerYear: boolean;
  /** A8: i servi non scendono sotto zero dopo una battaglia */
  clampServants: boolean;
  /** ogni 30 anni 10 annate abbondanti, 10 medie e 10 di carestia per signore, mai più di 3 uguali di fila */
  annate?: boolean;
  /** riforma delle gabelle: umore del popolo, fiducia dei mercanti, abitudine al grano (src/domain/gabelle.ts) */
  gabelle?: boolean;
  /** fazioni storiche regionali al posto del tributo longobardo; città assegnate a sorte (src/domain/fazioni.ts) */
  fazioni?: boolean;
  /** granai limitati (GRANO.perAcro misure per acro), 2% di grano perduto ogni anno e solo una parte del raccolto in vendita (GRANO in src/domain/gabelle.ts) */
  granai?: boolean;
  /** fatti del reame a inizio turno: quanto il signore teme la sorte (src/domain/fatti.ts) */
  fatti?: Sorte;
  /** chi supera la soglia del trono attende la fine dell'anno: fra più signori vince il più ricco */
  tieBreakWealth?: boolean;
  /** commercio del grano: granai da costruire, e le vendite in carestia attirano coloni */
  commercio?: boolean;
  /** imprese temerarie: carte che arrivano fra gli imprevisti e si giocano quando si vuole (src/domain/imprese.ts) */
  imprese?: boolean;
  /** un mercato e un opificio ogni 100 acri, al posto dei 19 + 1 ogni 500 acri del listato */
  botteghe?: boolean;
  /** pignoramenti: a fine anno il debito oltre il credito degli usurai si salda con i beni, a metà prezzo (src/domain/pignoramenti.ts) */
  pignoramenti?: boolean;
  /** palazzo reale: il trono chiede THRONE_THRESHOLD di ricchezza e il palazzo completo; ogni piano attira servi (src/domain/rank.ts) */
  palazzoReale?: boolean;
  /** mazzo degli imprevisti: niente caselle vuote, un imprevisto con probabilità fissa, senza doppioni (src/domain/events.ts) */
  mazzo?: boolean;
  /** sensale di piazza: con la riforma delle gabelle giudica le gabelle in bozza (src/domain/sensale.ts) */
  sensale?: boolean;
  /** bancarotta: chi chiude l'anno con DEBITO_ARRESTO scudi di debito o più è arrestato ed esce dalla partita */
  bancarotta?: boolean;
  /** usura minima: gli usurai non prestano mai sotto USURA_MIN %, nemmeno nelle annate piene o in pace (src/domain/economy.ts) */
  usuraMinima?: boolean;
  /** inizio mite: nei primi anni la sorte non toglie né dà più di qualche centinaio di scudi (src/domain/events.ts, luckCap) */
  inizioMite?: boolean;
  /** ricorrenza: un imprevisto o un fatto del reame non torna dallo stesso signore prima di RICORRENZA_ANNI anni, tranne quelli militari (src/domain/events.ts) */
  ricorrenza?: boolean;
  /** obiettivo Dinastia: la partita finisce nel 962, i signori muoiono e succedono gli eredi, vince la casata con più prestigio (src/domain/dinastia.ts) */
  dinastia?: boolean;
  /** la città: addetti delle botteghe, contadini per il raccolto, spesa annua secondo l'affollamento (src/domain/citta.ts) */
  citta?: boolean;
  /** le ere: tetto di botteghe per era, un'opera per passare alla seguente e salire di rango (src/domain/ere.ts) */
  ere?: boolean;
  /** crescita certa: i nati e i servi attirati dal palazzo sono l'80% del massimo più un 20% a sorte (src/domain/economy.ts, CRESCITA_CERTA) */
  crescitaCerta?: boolean;
  /** saldo dei cittadini: a fine anno arrivano o partono fino a 100 servi secondo umore, annata, fiducia dei mercanti e guerre (src/domain/migrazioni.ts) */
  migrazioni?: boolean;
  /** condotte: con Spade e Castelli le potenze forestiere assoldano i soldati dei signori, e ne nasce il favore (src/expansions/spade-castelli/condotte.ts) */
  condotte?: boolean;
  /** battaglie animate: gli assalti delle fazioni (e le guerre di Spade e Castelli dove c'è chi gioca) si combattono sul campo (src/battaglia) */
  battaglieAnimate?: boolean;
  /** Dinastia: la legittimità del re pesa sull'elezione, la corona vale per anno di regno (src/domain/legittimita.ts) */
  legittimita?: boolean;
  /** il consigliere di corte prende il posto del sensale per i giocatori: lettera e mosse a fine anno (src/domain/consigliere.ts) */
  consigliere?: boolean;
  /** il popolo sazio: il grano dato oltre una volta e mezza la domanda conta sempre meno per nascite e macina (src/domain/sazieta.ts) */
  sazieta?: boolean;
  /** i borghi vicini: chiedono grano nelle loro carestie, lo pagano con scudi e gente, e aiutano chi è stato generoso (src/domain/borghi.ts) */
  borghi?: boolean;
  /**
   * il contado del messere (src/domain/contado.ts): da messere i borghi sono una voce sola, di cui si occupa il consigliere,
   * e dal 2026-12-23 si trattano uno per uno già da messere. Solo nella vista moderna (espansioni, Dinastia, multiplayer): la mette chi crea la partita
   */
  contado?: boolean;
  /** la semina: frumento, segale o maggese per l'anno dopo, con il presagio di Frate Anselmo e la terra che si stanca (src/domain/semina.ts) */
  semina?: boolean;
  /** i personaggi: ognuno ne sceglie uno fra quello della sua città e un sorteggiato (src/domain/personaggi.ts) */
  personaggi?: boolean;
  /** i felloni: sabotatori al servizio segreto dei signori, taccuini, Bargello e gendarmi (src/domain/felloni.ts); mai da soli */
  felloni?: boolean;
  /** la rendita maggiorata: tutte le voci della rendita (bevere, macina, mercati, opifici) per RENDITA.moltiplicatore (src/domain/economy.ts) */
  rendita?: boolean;
  /**
   * la carta del regno (src/domain/regno.ts): alla soglia del trono si sceglie una di due carte, e sale al trono chi la compie
   * per primo; ogni fallimento costa una penale. Solo nella vista moderna, non nella Dinastia (lì la grande impresa della città arriva
   * da sola alla soglia del surplus, e compiuta porta prestigio: Game.impresaDinastia)
   */
  regno?: boolean;
  /** i trucchi, per provare in fretta: in basso a destra +10.000 scudi e +500 abitanti. Solo in locale, scelti all'avvio (provvisori) */
  trucchi?: boolean;
}

/**
 * Trascrizione letterale del listato, compresi i suoi bug. Usata dal test di
 * fedeltà contro l'originale in VICE; non è offerta come modalità di gioco.
 */
export const ORIGINAL_OPTIONS: Options = {
  eventSlots: 32,
  vassalTributeCredited: false,
  spoilOncePerYear: false,
  clampServants: false,
};

/**
 * Le regole del gioco: il listato con i suoi bug corretti (tributo dei
 * vassalli incassato, grano che deperisce una volta l'anno, servi mai sotto
 * zero) e tutte le novità.
 */
export const GAME_OPTIONS: Options = {
  eventSlots: 32,
  vassalTributeCredited: true,
  spoilOncePerYear: true,
  clampServants: true,
  annate: true,
  gabelle: true,
  fazioni: true,
  granai: true,
  tieBreakWealth: true,
  commercio: true,
  imprese: true,
  botteghe: true,
  pignoramenti: true,
  palazzoReale: true,
  mazzo: true,
  sensale: true,
  bancarotta: true,
  usuraMinima: true,
  inizioMite: true,
  ricorrenza: true,
  citta: true,
  ere: true,
  crescitaCerta: true,
  migrazioni: true,
  condotte: true,
  legittimita: true,
  consigliere: true,
  sazieta: true,
  borghi: true,
  rendita: true,
  semina: true,
  personaggi: true,
  felloni: true,
};

export type Phase =
  | { kind: 'fatto'; id: FattoId; awaitingChoice: boolean; outcome?: FattoOutcome; /** la disgrazia è opera di un fellone */ fellone?: import('./felloni').FelloneId; /** il borgo vicino da cui vengono i profughi */ da?: string;
    /** l'incendio con la città: i focolai da spegnere con un clic, prima della scelta (Game.spegniIncendio) */ fiamme?: true;
    /** le cavallette con la città: gli sciami da scacciare con un clic (Game.scacciaCavallette) */ sciami?: true;
    /** il ciambellano con la città: in fuga col furto, da prendere con un clic (Game.inseguiCiambellanoFatto) */ caccia?: true;
    /** il ciambellano: quanto si porta via (fissato all'inizio della fuga) */ furto?: number;
    /** il ciambellano preso: il furto è tornato, resta la scelta */ preso?: true }
  /** esito di un'impresa temeraria; poi si torna alla fase `dopo` ('inizio': all'inizio del turno) */
  | { kind: 'impresa'; id: ImpresaId; esito: EsitoImpresa; amount: number; dopo: 'inizio' | 'commercio' | 'investimenti' }
  | { kind: 'commercio' }
  /** il signore è stato arrestato (per una carta di un'espansione, o per bancarotta a fine anno): lascia il posto al seguente */
  | { kind: 'arresto'; motivo?: 'debiti' }
  | { kind: 'esitoNutrimento' }
  /** Dinastia: all'inizio del turno il signore è morto e gli succede l'erede */
  | { kind: 'successione'; s: Successione }
  /** chiuso il mercato del grano: gli affari fra signori di un'espansione (`signori`), prima dell'imprevisto */
  | { kind: 'signori' }
  | { kind: 'evento'; eventId: number; awaitingChoice: boolean; outcome?: EventOutcome; /** la disgrazia è opera di un fellone */ fellone?: import('./felloni').FelloneId; faction?: FactionId; nemici?: number; /** cigno nero: il grande esercito */ cigno?: boolean; /** i Saraceni gabbati sono tornati */ ritorno?: true; /** la fazione della carta del regno (src/domain/regno.ts): viene ogni anno finché non la si vince */ regno?: true; /** l'ondata della partita (src/domain/ondate.ts): il suo anno, e l'alleata che l'ha intercettata per strada con gli uomini che le ha tolto */ ondata?: { q: number; intercettata?: import('./fazioni').FactionId; tolti?: number }; /** cigno nero: la leva dei Franchi */ leva?: boolean; /** i Saraceni hanno scoperto il riscatto di sacchi quasi vuoti: ora attaccano, resta solo la difesa */ scoperti?: true; /** visita chiamata da un signore con il favore della fazione: chi l'ha chiamata e il giogo che chiede */ chiamata?: { da: number; giogo: number }; /** il borgo, diventato un covo, da cui vengono i briganti */ covo?: string; /** carta di un'espansione: il borgo amico da cui vengono i volontari */ da?: string; /** il ciambellano in fuga per la città: si aspetta l'inseguimento (Game.inseguiCiambellano) */ caccia?: true;
    /** un imprevisto di abilità con la città (events.ts ABILITA): si aspettano i clic sui bersagli (Game.esitoAbilita) */ abilita?: import('./events').Abilita }
  | { kind: 'rendite'; preview: RenditePreview }
  | { kind: 'reame'; returnTo: 'investimenti' }
  | { kind: 'investimenti' }
  /** battaglie animate: a fine anno, prima delle guerre, gli scontri dove c'è chi gioca si combattono sul campo */
  | { kind: 'battaglie'; scontri: Scontro[] }
  /** winner -1: nessun vincitore (tutti i signori fuori dalla partita) */
  | { kind: 'fine'; winner: number };

/** Battaglie animate: uno scontro di guerra dell'anno, come lo vede l'anteprima (Spade e Castelli). */
export interface Scontro {
  attacker: number;
  target: number;
  /** assalto dell'assedio (1: la prima battaglia) */
  round: number;
  goal: 'bottino' | 'distruzione';
  /** l'alleato dell'attacco comune, se c'è */
  alleato?: number;
  /** chi assale ha detto solo "All'attacco": decide sul campo se dar fuoco alla città (la distruzione) */
  fuoco?: boolean;
  /** soldati di chi assale (con mercenari e alleato) e catapulte */
  n: number;
  cat: number;
  /** di chi difende: soldati in campo (con mercenari e aiuti), servi, cerchie di mura, tesoro e grano */
  difensori: number;
  servi: number;
  mura: number;
  scudi: number;
  grano: number;
  /** il rango medio dei soldati delle due parti (src/domain/ranghi.ts; assente: medi) */
  rango?: { att: number; dif: number };
}

/** L'esito di uno scontro combattuto sul campo, che vale al posto dei dadi. */
export interface EsitoScontro {
  attacker: number;
  target: number;
  round: number;
  win: boolean;
  attackerLost: number;
  defenderLost: number;
  serviLost: number;
  catLost: number;
  /** il bottino portato via */
  scudi: number;
  grano: number;
  /** mura e torri abbattute (brecce) */
  brecce: number;
  /** distruzioni in città: mercati e opifici, scudi del restauro del resto, zolle di campo bruciate */
  mercati: number;
  opifici: number;
  restauro: number;
  campi: number;
  /** chi assale ha dato fuoco alla città (Scontro.fuoco): è guerra di distruzione, e vincendo resta all'assedio */
  distruzione?: boolean;
  /** chi assale ha vinto il tutto per tutto (Prendi il feudo): il feudo cade e il suo signore esce dalla partita */
  conquista?: true;
  /** chi difende si è arreso: come paga le condizioni (src/domain/resa.ts). L'esercito torna a casa, senza assedio */
  resa?: import('./resa').PagamentoResa;
  /** l'aiuto dei borghi amici chiesto sul campo: i suoi caduti li perdono i borghi (perdeSoccorso) */
  soccorso?: CadutiSoccorso;
}

/**
 * Il soccorso dei borghi arrivato in una battaglia (soccorsoBorghi in src/domain/borghi.ts): `reclute`, i soldati mandati (sono
 * le reclute dell'anno, e non si possono più arruolare); i caduti, e quanti uomini aveva mandato ciascun borgo.
 */
export interface CadutiSoccorso {
  reclute: number;
  caduti: number;
  /** `citta`: uomini mandati da una città vicina (l'indice in Player.vicine), non da un borgo (partite di prima della 1.42) */
  da: { borgo: number; n: number; citta?: number }[];
  /** i soldati delle città vicine arrivati in battaglia (Setup.rinforzi): per città, quanti mandati e quanti caduti */
  citta?: { citta: number; mandati: number; caduti: number }[];
}

export interface RenditePreview {
  mercati: number; // l1
  opifici: number; // l2
  bevere: number; // ac
  macina: number; // pa
  commerzio: number; // da = l1 + l2
  correttivo: number; // c
  totale: number; // l
  conVassalli: number; // tt
  /** gli interessi dei prestiti dell'usuraio (personaggio), a parte dalla rendita: non pagano decime né tributi */
  usuraio?: number;
}

export interface EventOutcome {
  /** il colpo di un fellone (src/domain/felloni.ts) */
  colpo?: import('./felloni').EsitoColpo;
  scudi: number;
  servi: number;
  /** grano perso (rivolta, fazioni) */
  grano?: number;
  /** fazione e scelta, per gli attacchi delle fazioni */
  faction?: FactionId;
  option?: FactionOption;
  win?: boolean;
  /** uomini dell'orda e forze del signore, per gli attacchi delle fazioni */
  nemici?: number;
  difesa?: number;
  mercati?: number;
  opifici?: number;
  palazzo?: number;
  /** leva dei Franchi: uomini partiti (soldati e servi arruolati) */
  leva?: number;
  /** visita chiamata (condotte): chi ha chiamato la fazione e il giogo che chiede */
  chiamata?: { da: number; nome: string; giogo: number };
  pacts?: Pact[];
  /** il riscatto ai Saraceni con troppo poco grano: se ne sono andati gabbati, o l'hanno scoperto e hanno attaccato */
  gabbo?: 'riuscito' | 'scoperto';
  choice?: 'pugna' | 'riscatto';
  /** la rivolta repressa dai soldati del fortino (Spade e castelli): quanti ne sono andati e che parte hanno spento (0–1) */
  repressa?: { soldati: number; quota: number; caduti?: number };
  /** la peste ha trovato il lazzaretto pronto */
  lazzaretto?: true;
  /** la resa sul campo (battaglie animate) e le condizioni pagate */
  resa?: import('./fazioni').Resa;
  /** il ciambellano infedele: preso (true) o fuggito col tesoro (false); assente senza inseguimento */
  preso?: boolean;
  /** un imprevisto di abilità (events.ts ABILITA): quanti bersagli si sono presi nella città, su ABILITA[k].n */
  riusciti?: number;
  /** i doni (imprevisto 2) con un'espansione o la Dinastia: la fazione che li porta (fazioni.ts donatore) */
  dono?: FactionId;
}

export interface GameState {
  version: 1;
  options: Options;
  /**
   * La taratura di questa partita (pulsante Settings, "Applica"): i soli valori diversi da quelli del disco, per chiave
   * di src/impostazioni/registro.ts. Si rimettono quando si riprende la partita; assente: i valori del disco.
   */
  taratura?: Record<string, number | boolean>;
  players: Player[];
  /** anni trascorsi: anno = 900 + q [q] */
  q: number;
  /** giocatore di turno, indice 0-based [a-1] */
  current: number;
  phase: Phase;
  scalars: Scalars;
  /** grano già deperito quest'anno (solo con spoilOncePerYear) */
  spoiledThisYear: boolean;
  rngState: number[];
  /** sensale al servizio di ciascun signore (solo con `sensale`) */
  sensale?: (SensaleHire | null)[];
  /** consigliere di corte al servizio di ciascun signore (solo con `consigliere`, src/domain/consigliere.ts) */
  consiglieri?: (import('./consigliere').GradoConsigliere | null)[];
  /** signori che quest'anno hanno superato la soglia del trono (solo con `tieBreakWealth`) */
  contenders?: number[];
  /** sorte dei fatti del reame (solo con `options.fatti`) */
  fatti?: FattiState;
  /** i felloni, le tane e i taccuini (solo con `options.felloni`) */
  felloni?: import('./felloni').FelloniState;
  /** anni (q) in cui cominciano le epidemie di peste, decisi in anticipo (solo con `borghi`) */
  epidemie?: number[];
  /** le ondate delle fazioni della partita Regno, decise all'inizio (src/domain/ondate.ts) */
  ondate?: import('./ondate').Ondata[];
  /** sequenze delle annate (solo con `options.annate`) */
  annate?: AnnateState;
  log: string[];
  /** fatti dell'anno in forma strutturata, per il libro delle cronache (assente nei salvataggi vecchi) */
  chronicle?: ChronicleEntry[];
  /** espansione in gioco (assente: gioco base) */
  expansion?: string;
  /** stato proprio dell'espansione */
  ext?: unknown;
  /** casate, età e corona (solo con `options.dinastia`) */
  dinastia?: DinastiaState;
}

export type ActionResult = { ok: true } | { ok: false; reason: string };

/** Un fatto avvenuto nel turno di un signore, annotato per il libro delle cronache. */
export type ChronicleFact =
  | { t: 'buy'; qty: number; price: number }
  /**
   * la carta del regno: `offerte` (alla soglia del trono, le due carte da scegliere), `scelta`, `fallimento` (con la penale:
   * gli scudi persi, e chi li ha presi), `nuova` (la carta non si può più compiere: se ne pesca un'altra), `compiuta`
   */
  | { t: 'regno'; k: 'offerte' | 'scelta' | 'fallimento' | 'nuova' | 'compiuta' | 'atto'; id?: import('./regno').CartaRegnoId; scudi?: number; a?: number; /** atto: riuscito */ ok?: boolean; /** Dinastia: la grande impresa alla soglia del surplus, senza trono */ din?: true }
  | { t: 'sell'; qty: number; price: number; coloni?: number }
  | { t: 'feed'; qty: number; demand: number; delta: number }
  /** grano dato a un borgo vicino, o comprato dalla sua eccedenza */
  | { t: 'borgo'; nome: string; scelta: SceltaBorgo | 'compra'; qty: number; scudi: number; gente: number }
  /** i borghi all'inizio dell'anno (grano reso e aiuti) e alla fine del mercato (rifiuti e borghi diventati covi di briganti) */
  | { t: 'borghi'; resi?: { nome: string; qty: number }[]; aiuti?: { nome: string; qty: number }[]; rifiutati?: string[]; covi?: string[]; furti?: { nome: string; qty: number }[]; /** borghi dove è scoppiata la peste */ peste?: string[]; /** la peste è finita e i commerci riprendono */ ripresa?: true; /** fine anno: il vassallaggio pagato dai borghi, in tutto */ tributo?: number; /** fine anno: l'investitura a conte, il contado si divide nei tre borghi */ diviso?: true }
  | { t: 'vicine'; /** fine anno: le città che il cerchio apre (l'investitura a duca o granduca) */ nuove?: string[]; /** scudi mandati dalle città dopo una battaglia */ aiuti?: { nome: string; scudi: number }[]; /** grano scambiato o doni */ scambio?: { nome: string; vendute?: number; comprate?: number; donati?: number }; /** fine anno: tributi, ribellioni, patti rotti, richieste senza risposta */ potere?: import('./vicine').AnnoPotere; /** la risposta a una città */ risposta?: import('./vicine').EsitoRisposta; /** la città sottomessa, o col patto */ sottomessa?: string; patto?: string; /** la città che ha rifiutato il tributo chiesto */ tributoRifiutato?: string; /** la guerra mossa a una città */ guerra?: import('./vicine').EsitoGuerra }
  /** la semina dell'anno, decisa quando si nutre il popolo */
  | { t: 'semina'; tipo: import('./semina').TipoSemina; seme: number }
  /** il raccolto della semina dell'anno prima */
  | { t: 'raccolto'; tipo: import('./semina').TipoSemina; seme: number; qty: number }
  /** il personaggio scelto; l'imprevisto scacciato da Zia Malocchia; i nati in più di Fra' Cerotto */
  | { t: 'personaggio'; id: import('./personaggi').PersonaggioId; k: 'scelto' | 'scacciato' | /** Gennarone: su cauzione, o evaso */ 'liberato' | 'evaso' | /** solo nelle partite salvate prima del 2026-12-18 */ 'evasioneFallita'; evento?: string; /** Gennarone fuori di prigione: il signore che lo teneva in prigione */ signore?: number; scudi?: number }
  /** i felloni: solo ciò che sanno tutti (il padrone si scopre all'arresto) */
  | import('./felloni').NotiziaFellone
  /** Gennarone ha rubato il grano di un borgo (`vittima`, `borgo`) o di un convoglio */
  | { t: 'furto'; qty: number; scudi?: number; scoperto?: boolean; guerra?: boolean; vittima?: number; borgo?: string; /** preso e chiuso nelle prigioni della vittima */ preso?: true }
  /** un borgo del signore derubato (`da`: il ladro, se scoperto) */
  | { t: 'derubato'; nome: string; qty: number; da?: number }
  /** servi mandati a lavorare un anno in un borgo, e il loro ritorno (`scudi` assente) con i morti di peste */
  | { t: 'uomini'; nome: string; n: number; scudi?: number; morti?: number }
  /** servi reclutati con la paga (src/domain/forestieri.ts), e da dove */
  | { t: 'reclute'; n: number; scudi: number; da: { nome: string; n: number }[] }
  /** servi partiti per il capoluogo del signore `da`, che pagava di più */
  | { t: 'serviPersi'; da: number; n: number }
  /** assalto al covo di un borgo: servi e soldati caduti */
  | { t: 'covo'; nome: string; esito: EsitoCovo; servi: number; soldati: number }
  | {
      t: 'event'; id: number; scudi: number; servi: number; grano?: number; choice?: 'pugna' | 'riscatto';
      faction?: FactionId; option?: FactionOption; win?: boolean; mercati?: number; opifici?: number; palazzo?: number;
      nemici?: number; difesa?: number; cigno?: boolean; leva?: number;
      /** visita chiamata: il signore che l'ha chiamata e il giogo chiesto (scudi in tutto) */
      chiamata?: number; giogo?: number;
      /** il borgo da cui venivano i briganti */
      covo?: string;
      /** la resa sul campo e le condizioni pagate */
      resa?: import('./fazioni').Resa;
      /** il riscatto ai Saraceni con troppo poco grano */
      gabbo?: 'riuscito' | 'scoperto';
      /** i doni: la fazione che li ha portati (assente: il principe saraceno del gioco base) */
      dono?: FactionId;
    }
  /** tributo annuo pagato per un patto (protettorato bizantino) */
  | { t: 'pactTribute'; faction: FactionId; amount: number; /** il giogo del cigno nero (altrimenti il protettorato bizantino) */ giogo?: boolean; /** le clausole nascoste negli accordi saraceni */ clausole?: boolean }
  /** patti scaduti a inizio anno */
  | { t: 'pactEnd'; faction: FactionId; kind: Pact['kind'] }
  /** mercanti che chiudono (-1) o aprono (+1) un mercato, per la loro fiducia */
  | { t: 'mercanti'; delta: number }
  /** grano marcito nei granai trascurati di un tesoro in debito */
  | { t: 'spoil'; qty: number }
  /** fatto del reame accaduto al signore */
  | { t: 'fatto'; o: FattoOutcome }
  /** effetti annui dei fatti: furti del ciambellano, decima, offerte dei pellegrini */
  | { t: 'fattoAnnuo'; kind: 'furto' | 'decima' | 'pellegrini'; amount: number }
  /** grano perduto a fine anno: oltre la capienza dei granai e per ratti e muffa */
  | { t: 'granaio'; over: number; rot: number }
  | { t: 'income'; amount: number; tribute: number }
  /** la città: spesa annua pagata a fine anno (solo con `citta`) */
  | { t: 'citta'; manutenzione: number; servizi: number }
  /** saldo dei cittadini di fine anno (opzione `migrazioni`): servi arrivati (+) o partiti (−), e le voci che hanno pesato */
  | { t: 'migrazioni'; saldo: number; voci: string[] }
  /** le ere: un'opera costruita apre l'era `era` (solo con `ere`) */
  | { t: 'opera'; era: number }
  /** il lazzaretto costruito con la peste nei borghi */
  | { t: 'lazzaretto'; scudi: number }
  /** la risposta data nel dialogo sulla peste */
  | { t: 'dialogoPeste'; scelta: import('./dialoghi').SceltaPeste; riuscita?: boolean; scudi: number; citta: boolean }
  /** costruzione; servi: accorsi per un piano di palazzo (opzione `palazzoReale`) */
  | { t: 'build'; kind: 'terre' | 'mercato' | 'opificio' | 'palazzo' | 'granaio'; servi?: number }
  /** impresa temeraria: tentata, scoperta da un complice, o lasciata scadere */
  | { t: 'impresa'; id: ImpresaId; esito: EsitoImpresa | 'scaduta'; amount: number }
  /** fatto di un'espansione: la narrazione spetta alla sua vista */
  | { t: 'ext'; kind: string; data: Record<string, number> }
  /** bancarotta: arrestato a fine anno per i debiti */
  | { t: 'bancarotta'; scudi: number }
  /** Dinastia: morte del signore e successione dell'erede */
  | { t: 'successione'; morto: string; gender?: Gender; rel?: Successione['rel']; assassino?: string; ag?: Gender; causa: CausaMorte; eta: number; anni: number; erede: string; cadetti: number; scudi: number; acri: number; corona: boolean }
  /** Dinastia: re d'Italia; il primo senza voto, poi eletto alla morte del re della casata casaRe (voti: [candidato, voti]) */
  | { t: 'corona'; voti?: [number, number][]; casaRe?: number }
  /** Dinastia: fatti della famiglia (nascite, lutti, nozze, ripudi) */
  | {
      t: 'famiglia'; k: 'nascita' | 'lutto' | 'nozze' | 'ripudio' | 'ripudiato' | 'rifiuto' | 'reggenza' | 'trasferimento' | 'cadetto' | 'prestito' | 'vincolo' | 'usurpazione' | 'esilio';
      chi: string; con?: string; casa?: number; fazione?: FactionId; dote?: number; rel?: string; gender?: Gender; citta?: number; da?: number;
      /** prestiti di casata (prestiti.ts): bene, quantità, com'è andata; vincolo rotto: offeso o offensore */
      bene?: BeneCasata; qty?: number; esito?: 'concesso' | 'prestato' | 'negato' | 'reso' | 'mancato' | 'offeso' | 'offensore';
      /** nozze: il signore umano ha già visto la vignetta (src/ui/investiture.ts, nozzeNotice); resta nel salvataggio */
      vista?: true;
      /** lutto: morto di peste */
      peste?: true;
    }
  /** sensale di piazza assoldato per l'anno */
  | { t: 'sensale'; who: SensaleId; cost: number }
  /** compenso annuo del consigliere di corte */
  | { t: 'consigliere'; grado: import('./consigliere').GradoConsigliere; cost: number }
  | {
      t: 'yearEnd';
      usury: number;
      /** il signore che ha incassato l'usura (col personaggio dell'usuraio) */
      usuryA?: number;
      titleBefore: number;
      titleAfter: number;
      /** tributi riscossi da questo signore: chi ha pagato e quanto */
      tribute: { from: number; amount: number }[];
      scudi: number;
      servi: number;
      won: boolean;
      /** beni pignorati per il debito oltre il credito (assente: nessuno) */
      seized?: Foreclosure;
    };

export interface ChronicleEntry {
  year: number;
  player: number;
  fact: ChronicleFact;
}
