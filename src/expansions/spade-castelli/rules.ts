/**
 * Espansione "Spade e Castelli": conflitto fra signori. Solo regole, nessuna
 * interfaccia (la vista è in view.ts).
 *
 * - Esercito: nei dispendimenti si arruolano soldati togliendoli ai servi
 *   (2 scudi d'armi ciascuno, al più un quarto della popolazione). I soldati
 *   non lavorano e a fine anno vogliono il soldo, 1 scudo a testa, anche se
 *   sono lontani. Si possono congedare (tornano servi) solo quando sono nel
 *   fortino: chi marcia, assedia o torna resta soldato fino al ritorno.
 * - Contadini reticenti: ogni anno si fa avanti al più un decimo dei servi.
 *   Quando la guerra è in vista (un esercito nemico in marcia verso il feudo,
 *   o un assedio) i volontari calano a uno su venticinque, e se il popolo è
 *   scontento si dimezzano ancora. Chi si arruola con la guerra alle porte è
 *   una leva inesperta: quell'anno in battaglia vale metà di un soldato, ed è
 *   soprattutto un bracciante tolto ai campi.
 * - Milizia: in difesa combattono anche i servi, uno ogni dieci vale un
 *   soldato. Cento soldati non prendono un feudo difeso da cento soldati e
 *   mille servi; con le mura, e senza catapulte, ancora meno.
 * - Catapulte: si costruiscono nei dispendimenti e vanno in guerra con i
 *   soldati. Ogni due catapulte aprono una breccia in una cerchia di mura:
 *   senza, le mura danno al difensore un grande vantaggio.
 * - Guerra: una volta l'anno, nei dispendimenti, si manda l'esercito contro un
 *   feudo qualsiasi. Le battaglie non si combattono subito: l'esercito marcia
 *   e tutti gli scontri si risolvono alla chiusura dell'anno, quando tutti i
 *   signori hanno giocato (così chi gioca per primo non ha vantaggio).
 *   L'esercito parte a fine turno: contro un confinante si combatte alla fine
 *   dell'anno seguente, contro un feudo lontano alla fine di quello dopo. Il
 *   difensore ha così almeno un anno intero per prepararsi, se lo sa. La battaglia è un tiro alla pari
 *   corretto dalle forze in campo: soldati mandati contro guarnigione, milizia
 *   dei servi e mura.
 *   - Per le risorse: chi vince porta via scudi e grano, poi l'esercito torna.
 *   - Per la distruzione: se vince, l'esercito resta ad assediare il feudo e
 *     ogni anno torna all'assalto. Ogni vittoria uccide servi, brucia grano e,
 *     con le catapulte, abbatte una cerchia di mura; dopo quattro vittorie (o
 *     quando restano pochi servi) il feudo cade e il suo signore esce dalla
 *     partita. L'assediante si può ritirare quando vuole; l'assediato può
 *     comprare la pace.
 *   I soldati che tornano restano in marcia: da un feudo confinante (sulla
 *   carta ciascuno confina con i due più vicini) un anno di viaggio, da uno
 *   lontano due. Intanto non difendono e non si congedano; al ritorno la
 *   malattia ne porta via fino al 5% per anno.
 * - Mura: fino a 5 cerchie, 2500 scudi ciascuna. Una cerchia si costruisce in un
 *   anno: è pronta alla chiusura dell'anno, dopo le battaglie. Rafforzano molto la difesa
 *   in guerra e un poco contro le orde, e riducono le perdite di pugna e
 *   riscatto contro Longobardi e briganti. Non contano per il rango.
 * - Torri di guardia: fino a 3 livelli. Avvistano gli eserciti nemici in
 *   marcia verso il feudo (non quanti sono): con una torre l'avviso arriva
 *   solo al momento della guerra, e solo per l'assalto di quell'anno; con due
 *   già nei dispendimenti, con tre all'inizio dell'anno, prima di spendere per
 *   il grano (dal secondo livello si vedono anche gli eserciti che arriveranno
 *   l'anno dopo, dai feudi lontani). Non contano per il rango.
 * - Spia: i soldati degli altri signori sono segreti. Una spia costa 250
 *   scudi, se ne tiene una sola e per due anni rivela gli eserciti di tutti.
 *   Senza spia si vedono solo le mura e la milizia dei servi.
 * - Briganti: una pedina sulla carta. Chi subisce l'imprevisto dei briganti
 *   la manda sul feudo di un avversario, che perde un quarto delle rendite
 *   finché non li scaccia con i soldati o non paga il riscatto (riscattoBriganti).
 *
 * Il caso delle battaglie usa un generatore proprio, salvato nello stato:
 * la sequenza RND del gioco base non cambia.
 */
import { ha, PERSONAGGI } from '../../domain/personaggi';
import { aiutoInScudi } from '../../domain/vicine';
import { cambiaFama } from '../../domain/fama';
import { FEUDI } from '../../domain/rank';
import { arruolaDaiBorghi, costoReclutaBorgo, mix, FORTINO_CHIUSO, perdeSoccorso, pesteCitta, recluteDisponibili, uominiPartiti } from '../../domain/borghi';
import { INT } from '../../domain/economy';
import { RISCHIO_BATTAGLIA } from '../../domain/dinastia';
import { legami, prudente, ripudiabili } from '../../domain/famiglia';
import { growPerPlayer, type BotCtx, type ExpansionRules } from '../../domain/expansion';
import { borders } from '../../domain/geography';
import { haOpera, prossimaOpera, RISPARMIO_DA, valoreOpere } from '../../domain/ere';
import { vietato } from '../../domain/vocazioni';
import { forzaInBattaglia, rangoArruolando, rangoDopoBattaglia } from '../../domain/ranghi';
import COMBAT from '../../battaglia/combat_config.json';
import { ACRI_PER_ACQUISTO, CANTIERI, COSTS, MAX_ACRI } from '../../domain/investments';
import { rankOf, soglieRango, wealthIndex } from '../../domain/rank';
import { Mulberry32 } from '../../domain/rng';
import type { Game } from '../../domain/turn';
import type { DispaccioCasata } from '../../domain/prestiti';
import { confessa, scontentoVisto, soldatiContati } from '../../domain/felloni';
import { livelloOf, RIOT_EVENT, sereno, umoreOf } from '../../domain/gabelle';
import type { ActionResult, EsitoScontro, EventOutcome, Player, Scontro } from '../../domain/types';
import { CAMPI_MAX, CAMPO_BRUCIATO } from '../../domain/fazioni';
import { VOCI_RESA, type PagamentoResa, type VoceResa } from '../../domain/resa';
import { LEGIT_VOCI, seRe } from '../../domain/legittimita';
import { LEVA_ANNI, tributeCost, CITY_WEIGHTS, FACTIONS, FAVORE_AMICO, factionOfEvent, oblioFavore, type FactionId } from '../../domain/fazioni';
import {
  chiudiAnnoCondotte, COMMITTENTI, condotteBlock, isCondotteYear, condotteVisibili, condottieriOf, congedaCondotte, CONDOTTA_MIN, favoreDi, NEMICO, prendiCondotta, presa, richiamaCondotta, ritorni,
  type CondottaDispatch, type CondotteCtx, type CondotteState,
} from './condotte';
import {
  annotaRendita, annotaTesoro, chiamaPotenza, chiamataBlock, CHIAMATA_DONO, donoBlock, donoCosto, donoPotenza, DONO_FAVORE, DONO_TETTO, esitoVisita, giogoDovuto, gioghiSu, pagaGioghi, potenzeAmiche, visita,
  type GiogoCtx, type GiogoDispatch, type GiogoState,
} from './giogo';
import {
  cardOf, CARTA_EVENT, CARTA_PESO, CARTE_ID, cartaOfEvent, discard, drawCard, expireCards, handOf, MERC_PAGA, mercsOf, playedThisYear, scadenzaCarta, TRADITORE_MURA, traitorsAt, truceOn, type CartaGuerra,
} from './carte';
import {
  attiva, cartaBlock, chiediBlock, chiediProtezione, chiedeProtezione, disdiciProtezione, giocaCartaProtezione, inizioTurnoProtezione, pagaProtezione, patto, propostaDi,
  proposteA, protettiDa, protezioneDi, quotaRilancio, quotaSuggerita, rispondiProtezione, ritorsione, ritorsioneBlock, rompiAssedi, sciogliProtezioni, soccorri, vendicabili, cartePro,
  PROTEZIONE_ANNI, PROTEZIONE_MIN, RITORSIONE_ANNI,
  type ProtezioneCtx, type ProtezioneDispatch, type ProtezioneState,
} from './protezione';

export const ID = 'spade-castelli';

export const MURA_COST = 2500;
/** Una cerchia di mura, con lo sconto dei cantieri della peste. */
export const costoMura = (p: Player) => (p.cantieri ? MURA_COST * CANTIERI : MURA_COST);
export const MURA_MAX = 5;
/** Costo di ciascun livello delle torri di guardia (il primo, il secondo, il terzo). */
export const TORRE_COST = [600, 900, 1200] as const;
export const TORRI_MAX = TORRE_COST.length;
/** Quanto può sbagliare la voce sugli eserciti in arrivo (stimaNemici): fino a un quinto in più o in meno. */
export const STIMA_NEMICI = 0.2;
/** armi per ogni soldato arruolato */
export const RECRUIT_COST = 2;
/** soldo annuo per soldato, pagato a fine anno */
export let SOLDO = 1;
/** l'esercito non supera questa quota di servi + soldati */
export const ARMY_MAX_SHARE = 0.25;
/** Dinastia a vocazioni: la milizia cittadina del mercante non supera questa quota di servi + soldati */
export const MILIZIA_MAX_SHARE = 0.15;
/**
 * Repressione delle rivolte: con un soldato nel fortino ogni 1/REPRESS_SHARE servi la rivolta si spegne del tutto (con meno,
 * in proporzione). Il grano e il tesoro restano al signore, ma negli scontri muore ancora metà dei servi, e il popolo, preso a
 * bastonate, si fa più scontento: l'umore cala di REPRESS_UMORE punti (con la rivolta spenta del tutto). Nella piazza cade un
 * soldato ogni 1/REPRESS_CADUTI di quelli mandati. Non c'è più l'ordine di lasciar fare: il guerriero reprime sempre.
 */
export const REPRESS_SHARE = 0.03;
export const REPRESS_SERVI = 0.5;
export const REPRESS_UMORE = 10;
export const REPRESS_CADUTI = 0.1;
export const WAR_MIN = 50;
/** costo della campagna per ogni soldato mandato */
export const CAMPAIGN_COST = 1;
/** contro le orde delle fazioni: forza di un soldato (in nemici) e difesa in più per cerchia di mura */
export let SOLDIER_VS_HORDE = 2;
export let WALL_VS_HORDE = 0.25;

/** servi che difendono il feudo come milizia: dieci servi valgono un soldato */
export let MILITIA = 0.1;
/** quota dei servi che ogni anno accetta di arruolarsi, in pace e con la guerra in vista */
export let VOLUNTEERS = 0.1;
export let VOLUNTEERS_WAR = 0.04;
/** con il popolo infelice o furioso i volontari si dimezzano */
export const VOLUNTEERS_UNHAPPY = 0.5;
/** quanto vale di più per il computer il bottino di un signore che il suo fellone sa col popolo scontento */
const PREDA_SCONTENTA = 1.2;
/** forza in battaglia di una leva arruolata con la guerra alle porte, nell'anno dell'arruolamento */
export let LEVY_STRENGTH = 0.5;
/** in guerra ogni cerchia che i trabucchi non aprono vale come 40 difensori e moltiplica la difesa: +50% per cerchia */
export let WALL_MEN = 40;
export let WALL_BONUS = 0.5;
/** catapulte: costo, manutenzione annua, quante ne servono per aprire una breccia in una cerchia */
export const CATAPULT_COST = 1200;
export const CATAPULT_UPKEEP = 60;
export const CATAPULTS_PER_RING = 2;
export const CATAPULT_MAX = MURA_MAX * CATAPULTS_PER_RING;
/** le catapulte oltre quelle che aprono le mura bombardano il feudo: fino a questa quota dei servi per ogni coppia in più, vinca o perda l'assalto */
export let BOMBARD_KILL = 0.02;
/** ogni cerchia riduce del 12% le perdite contro Longobardi e briganti */
export const WALL_EVENT_SHIELD = 0.12;
export let LOOT_SCUDI = 8;
export let LOOT_GRANO = 20;
/** assedio: servi uccisi e grano bruciato a ogni vittoria; vittorie per far cadere il feudo */
export let SIEGE_KILL = 0.2;
export let SIEGE_BURN = 0.3;
/** al più tanti assalti vinti per far cadere un feudo (quanti ne servono lo dice siegeNeed) */
export const SIEGE_FALL_WINS = 5;
/** popolo e soldati che tengono in piedi un feudo assediato: ogni soglia vale un assalto in più */
export const SIEGE_SERVI_STEPS = [1500, 3000] as const;
export const SIEGE_SOLDATI_STEP = 100;
/** le sconfitte subite negli ultimi anni nelle guerre per le risorse fiaccano il morale: una vittoria in meno ciascuna, fino a tante */
export const SIEGE_MORALE_YEARS = 3;
export const SIEGE_MORALE_MAX = 2;
/** ogni anno d'assedio la malattia nel campo porta via fino a questa quota degli assedianti */
export let SIEGE_ATTRITION = 0.08;
/** leva dei Franchi: quota degli uomini che tornano a casa (minima e massima) */
export const LEVA_RITORNO = [0.5, 0.8] as const;
/** il feudo cade anche quando gli restano meno servi di così */
export const FALL_SERVI = 300;
/** la pace si compra a tanti scudi per soldato assediante */
export const PEACE_PER_SOLDIER = 5;
/** quota dei servi del feudo caduto che passa al vincitore */
export const CONQUEST_SERVI = 0.5;
/** quota delle rendite sottratta dai briganti al feudo che li ospita */
export let BRIGAND_TAX = 0.25;
export let BRIGAND_PAY_TESTA = 2;
/** ... o questa quota del tesoro, se è di più: un quarto di quella dei Franchi (tributeCost) */
export let BRIGAND_PAY_TESORO = 0.03;
/** i briganti accampati in un feudo quando il suo signore è messere, e quanti in più a ogni grado di rango (bandaAccampata) */
export let BRIGAND_BAND = 150;
export let BRIGAND_BAND_RANGO = 75;
/** Quanti briganti si accampano nel feudo di `p`: pochi a inizio gioco, di più man mano che sale di rango. */
export const bandaAccampata = (p: Player): number => BRIGAND_BAND + BRIGAND_BAND_RANGO * (rankOf(p) - 1);
/**
 * Quanto vogliono per andarsene: cresce col loro numero e col tesoro, ma senza macchine d'assedio fanno meno paura di un
 * esercito, e non chiedono mai più dei Franchi (taratura: tools/taratura/briganti-riscatto.run.ts).
 */
export const riscattoBriganti = (p: Player): number =>
  Math.min(tributeCost(p, 'franchi'), Math.max(Math.round(bandaAccampata(p) * BRIGAND_PAY_TESTA), INT(Math.max(0, p.scudi) * BRIGAND_PAY_TESORO)));
/** imprevisti in cui le mura riducono le perdite: Longobardi e briganti del listato, e gli attacchi delle fazioni */
export const RAID_EVENTS = [1, 7, 10, 11, 12, 13, 14];
export const BRIGAND_EVENT = 7;
export const SPY_COST = 250;
/** anni di servizio della spia, compreso quello in cui la si assolda */
export const SPY_YEARS = 2;
/** bottino minimo perché il medio pensi alla guerra */
export const MEDIO_MIN_LOOT = 1200;
/** perdite per malattia al ritorno: fino al 5% per ogni anno di viaggio */
export let MARCH_SICKNESS = 0.05;
/** i signori del computer stimano meno il bottino di un feudo lontano (due anni senza soldati) */
export const FAR_LOOT_WEIGHT = 0.6;
/** il medio non muove guerra prima di questo anno (q) e lascia questi anni fra due campagne */
export const MEDIO_FIRST_WAR = 2;
export const MEDIO_WAR_REST = 3;
/** un rivale da distruggere è più ricco di almeno questo fattore */
export const RIVAL_LEAD = 1.5;
/** probabilità che il medio scelga la distruzione quando potrebbe */
export const MEDIO_DESTROY = 0.35;
/** prima di questo anno (q) non si muove guerra per la distruzione: tempo per fortificarsi */
export const DESTROY_FROM_Q = 5;
/** anni in cui un signore del computer tiene i soldati radunati per una campagna che non parte */
export const PLAN_YEARS = 4;
/** un signore del computer con tanti scudi oltre la riserva si fortifica anche senza minacce */
export const RICH_WALLS = 4 * MURA_COST;

export type WarGoal = 'bottino' | 'distruzione';

export interface WarResult {
  q: number;
  /** anni di viaggio del ritorno: 1 dai confinanti, 2 dai feudi lontani (assente nei salvataggi vecchi) */
  anni?: number;
  attacker: number;
  defender: number;
  /** 'terre' solo nei salvataggi vecchi */
  goal: WarGoal | 'terre';
  sent: number;
  win: boolean;
  attackerLost: number;
  defenderLost: number;
  serviLost: number;
  scudi: number;
  grano: number;
  acri: number;
  /** catapulte in campo e perdute */
  cat?: number;
  catLost?: number;
  /** cerchie di mura abbattute */
  rings?: number;
  /** servi uccisi dal tiro delle catapulte in più delle mura (assente nei salvataggi vecchi) */
  bombard?: number;
  /** assalto dell'assedio (1: la prima battaglia) */
  round?: number;
  /** l'esercito resta ad assediare il feudo */
  siege?: boolean;
  /** il feudo è caduto */
  fell?: boolean;
  /** mercenari in campo con l'assalitore e nel fortino del difensore */
  merc?: number;
  mercDef?: number;
  /** traditore giocato dall'assalitore: ha aperto una porta, o le porte sono rimaste chiuse (doppio gioco) */
  traditore?: 'aperte' | 'chiuse';
  /** il traditore del difensore faceva il doppio gioco e gli ha aperto le porte */
  tradito?: boolean;
  /** attacco comune: l'alleato che ha combattuto con l'assalitore, con la sua parte (i campi sopra sono dell'assalitore) */
  alleato?: { owner: number; sent: number; lost: number; scudi: number; grano: number; cat: number; catLost: number; /** la sua parte di quel che si paga per la resa */ resa?: number };
  /** soldati alleati arrivati in difesa del feudo, e quanti ne sono caduti */
  aiuto?: { n: number; lost: number };
  /** il difensore si è arreso (battaglie animate): quel che ha pagato, e gli scudi per quel che gli mancava; l'esercito torna a casa */
  resa?: { in: VoceResa; qty: number; scudi?: number };
  /** sul campo chi assale ha preso il feudo (Prendi il feudo, EsitoScontro.conquista): il feudo cade subito */
  presa?: true;
}

/** Notizie per un signore, lette all'inizio del suo turno. */
export type Dispatch =
  /** Dinastia: prestiti di casata (src/domain/prestiti.ts) */
  | { k: 'casata'; d: DispaccioCasata }
  | { k: 'attacked'; war: WarResult }
  | { k: 'siege'; war: WarResult }
  /** all'attaccante: l'esito della battaglia, combattuta alla chiusura dell'anno */
  | { k: 'battle'; war: WarResult }
  | { k: 'returned'; n: number; lost: number; anni: number; from: number; cat?: number; franchi?: boolean }
  /** salvataggi vecchi: l'assediato comprava la pace senza chiedere */
  | { k: 'peace'; by: number; scudi: number }
  /** all'assediato: l'assediante ha accettato (ok) o respinto la sua proposta di pace */
  | { k: 'peaceAnswer'; by: number; ok: boolean; scudi: number }
  | { k: 'lifted'; by: number }
  /** all'assalitore: il feudo di `by` è sotto la tregua di Dio; siege: l'assedio non ha dato l'assalto */
  | { k: 'truce'; by: number; siege: boolean }
  | { k: 'brigandsIn'; by: number }
  /** l'esercito (o l'assedio) di `di` ha trovato la peste nella città di `a`: `n` uomini tornano indietro, `lost` morti per strada */
  | { k: 'peste'; di: number; a: number; n: number; lost: number; siege: boolean }
  /** a chi ha proposto la pace: accettata (fino all'anno `fino`), respinta, o decaduta senza risposta */
  | { k: 'treatyAnswer'; by: number; ok: boolean; anni: number; dono: number; fino?: number; scaduta?: boolean }
  /** l'esercito in marcia contro il nuovo alleato torna indietro */
  | { k: 'treatyRecall'; target: number; n: number }
  /** il trattato con `with` è scaduto */
  | { k: 'treatyEnd'; with: number }
  /** a chi ha proposto l'alleanza: accettata, respinta, o decaduta senza risposta */
  | { k: 'allianceAnswer'; by: number; ok: boolean; scaduta?: boolean }
  /** l'alleato `by` ha rotto l'alleanza; tornano indietro i soldati in viaggio */
  | { k: 'allianceEnd'; by: number; tornano: number }
  /** a chi ha mandato un fellone: `by` lo ha scoperto, e la pace o l'alleanza è rotta */
  | { k: 'pattoTradito'; by: number; alleanza: boolean; tornano: number }
  /** a chi ha chiesto aiuto: mandato (soldati, o scudi da un mercante), negato, o decaduto */
  | { k: 'aidAnswer'; by: number; ok: boolean; n: number; scudi: number; arrive?: number; scaduta?: boolean }
  /** all'alleato: `to` ha chiesto aiuto e gli sono partiti `n` volontari (o `scudi`, da un mercante) */
  | { k: 'aidGiven'; to: number; n: number; scudi: number; arrive?: number }
  /** le condotte: il bando dell'anno, i soldati tornati dal servizio di una potenza */
  | CondottaDispatch
  /** la visita chiamata e il giogo */
  | GiogoDispatch
  /** la protezione del mercante (protezione.ts) */
  | ProtezioneDispatch
  /** Dinastia a vocazioni: l'alleanza con un signore diventato mercante si scioglie */
  | { k: 'allianceSciolta'; with: number };

/** Una schiera di ritorno da una campagna. */
export interface March {
  owner: number;
  n: number;
  /** catapulte che tornano con la schiera */
  cat?: number;
  /** anno (q) all'inizio del quale è di nuovo a casa */
  back: number;
  anni: number;
  /** feudo assalito */
  from: number;
  /** uomini dati in leva ai Franchi (cigno nero): tornano dalla guerra contro gli Ungari */
  franchi?: boolean;
}

/** Un esercito in marcia verso il nemico: combatterà alla chiusura dell'anno `arrive`. */
export interface Campaign {
  owner: number;
  target: number;
  n: number;
  cat: number;
  goal: WarGoal;
  /** mercenari che marciano con l'esercito */
  merc?: number;
  /** anno (q) della partenza */
  q: number;
  /** anno (q) alla cui chiusura si combatte */
  arrive: number;
  /** il protettore del feudo assalito ha già mandato il soccorso contro questo esercito */
  scortata?: boolean;
  /** la ritorsione: l'esercito del protettore marcia per conto del mercante `per` */
  per?: number;
  /**
   * chi gioca non sceglie l'obiettivo alla partenza ("All'attacco"): si decide sotto le mura. Con le battaglie animate lo
   * decide lui sul campo (dar fuoco alla città è la distruzione); coi dadi il capitano (capitanoDistrugge).
   */
  campo?: boolean;
}

/** Un esercito che assedia un feudo. */
export interface Siege {
  owner: number;
  target: number;
  n: number;
  cat: number;
  /** anno (q) dell'ultimo assalto */
  last: number;
  wins: number;
  rounds: number;
  /** proposta di pace dell'assediato, in attesa della risposta dell'assediante (assente: nessuna) */
  offerta?: { q: number; price: number };
  /** anno (q) dell'ultima proposta respinta: se ne può fare un'altra l'anno dopo */
  rifiuto?: number;
  /** mercenari arrivati con i rinforzi: combattono il prossimo assalto, poi se ne vanno */
  merc?: number;
}

export interface SpadeState extends CondotteState, GiogoState, ProtezioneState {
  /** battaglie animate: gli esiti combattuti sul campo per la chiusura di quest'anno, al posto dei dadi (poi si svuota) */
  esitiAnimati?: EsitoScontro[];
  mura: number[];
  /** soldati nel fortino, gli unici che difendono, combattono e si congedano */
  soldati: number[];
  /** il rango medio dei soldati di ciascuno, nel fortino e lontani (src/domain/ranghi.ts; assente nei salvataggi vecchi: medi) */
  rango?: number[];
  /** catapulte nel fortino (assente nei salvataggi vecchi) */
  catapulte?: number[];
  /** schiere in marcia verso casa (assente nei salvataggi vecchi) */
  marcia?: March[];
  /** assedi in corso (assente nei salvataggi vecchi) */
  assedi?: Siege[];
  /** eserciti in marcia verso il nemico (assente nei salvataggi vecchi) */
  campagne?: Campaign[];
  /** livello delle torri di guardia di ciascun signore (assente nei salvataggi vecchi) */
  torri?: number[];
  /** cerchie di mura in costruzione: pronte alla chiusura dell'anno, dopo le battaglie (assente nei salvataggi vecchi) */
  muraNuove?: number[];
  /** arruolati nell'anno q da ciascun signore: tutti (n) e quelli con la guerra in vista (leve) */
  leve?: ({ q: number; n: number; leve: number } | null)[];
  /** la leva forzata dell'anno q, per signore: quanti presi e su quanti servi si contava (src/expansions/spade-castelli/rules.ts, levaForzata) */
  levaForzata?: ({ q: number; n: number; base: number } | null)[];
  /** l'ordine di un tempo contro le rivolte (false: lasciar fare): non conta più, il guerriero reprime sempre */
  reprimere?: (boolean | null)[];
  /** l'ultima rivolta repressa, per la vignetta dell'imprevisto: anno, signore, soldati mandati, quota spenta (0–1), umore perso */
  repressa?: { q: number; i: number; soldati: number; quota: number; umore: number; caduti?: number } | null;
  /** signore sul cui feudo stanno i briganti (null: nei boschi) */
  brigands: number | null;
  /** il borgo da cui viene la banda accampata, se viene da un covo del feudo */
  covo?: string;
  /** signore che deve decidere dove mandare i briganti */
  pendingMove: number | null;
  /** anno (q) dell'ultima guerra mossa da ciascun signore */
  lastWar: number[];
  /** anno (q) dell'ultimo tentativo di scacciare i briganti */
  lastDrive: number[];
  /** ultimo anno (q) di servizio della spia di ciascun signore (-1: nessuna); assente nei salvataggi vecchi */
  spia?: number[];
  /** signori del computer: esercito che stanno radunando per una campagna, dall'anno q (assente nei salvataggi vecchi) */
  piani?: ({ q: number; n: number } | null)[];
  /** carte di guerra in mano a ciascun signore (assente nei salvataggi vecchi) */
  carte?: CartaGuerra[][];
  /** anno (q) dell'ultima carta giocata da ciascun signore */
  giocata?: number[];
  /** mercenari nel fortino di ciascun signore, fino all'anno (q) `until` */
  mercenari?: ({ n: number; until: number } | null)[];
  /** traditori giocati: apriranno le porte di `target` al prossimo assalto di `owner` */
  traditori?: { owner: number; target: number; doppio: boolean }[];
  /** traditori che fanno il doppio gioco: apriranno le porte di `owner` al primo assalto, fino all'anno `until` */
  serpi?: { owner: number; until: number }[];
  /** anno (q) della tregua di Dio di ciascun signore */
  tregue?: number[];
  /** trattati di pace fra signori e proposte in attesa di risposta (assenti nei salvataggi vecchi) */
  trattati?: Trattato[];
  proposte?: PropostaTrattato[];
  /** alleanze fra signori, proposte in attesa, richieste d'aiuto in difesa e aiuti in viaggio o sul posto (assenti nei salvataggi vecchi) */
  alleanze?: Alleanza[];
  proposteAlleanza?: PropostaAlleanza[];
  /** proposte di pace e d'alleanza fatte quest'anno (una per tipo, e non entrambe allo stesso signore); assente nei salvataggi vecchi */
  chieste?: Chiesta[];
  richieste?: RichiestaAiuto[];
  aiuti?: Aiuto[];
  wars: WarResult[];
  mail: { to: number; d: Dispatch }[];
  inbox: Dispatch[];
  /** stato del generatore delle battaglie */
  rng: number[];
}

export const ss = (g: Game): SpadeState => g.state.ext as SpadeState;

const alive = (g: Game, i: number) => g.state.players[i]?.caduto === undefined;
/** Signori ancora in gioco diversi da `me`. */
const others = (g: Game, me: number) => g.state.players.map((_, i) => i).filter(i => i !== me && alive(g, i));

/** Catapulte nel fortino del signore `i`. */
export const catapultsOf = (st: SpadeState, i: number) => st.catapulte?.[i] ?? 0;
/** Assedi posti dal signore `i`. */
export const siegesBy = (st: SpadeState, i: number) => (st.assedi ?? []).filter(s => s.owner === i);
/** Assedi che stringono il feudo del signore `i`. */
export const siegesOn = (st: SpadeState, i: number) => (st.assedi ?? []).filter(s => s.target === i);
/** Eserciti del signore `i` in marcia verso il nemico. */
export const campaignsBy = (st: SpadeState, i: number) => (st.campagne ?? []).filter(c => c.owner === i);
/** Eserciti in marcia verso il feudo del signore `i` (segreti: li vedranno le torri di guardia). */
export const campaignsOn = (st: SpadeState, i: number) => (st.campagne ?? []).filter(c => c.target === i);
/** Cerchie di mura del signore `i` in costruzione quest'anno (pronte alla chiusura dell'anno). */
export const muraNuoveOf = (st: SpadeState, i: number) => st.muraNuove?.[i] ?? 0;
/** Cerchie di mura del signore `i`, contando quelle in costruzione (per il tetto e per chi decide di costruirne). */
export const muraTotaliOf = (st: SpadeState, i: number) => st.mura[i] + muraNuoveOf(st, i);
/** Chiusura dell'anno, dopo le battaglie: le cerchie in costruzione sono pronte. */
export function completaMura(st: SpadeState): void {
  if (!st.muraNuove) return;
  st.muraNuove.forEach((k, i) => { st.mura[i] = Math.min(MURA_MAX, st.mura[i] + k); });
  st.muraNuove = st.muraNuove.map(() => 0);
}
/** Livello delle torri di guardia del signore `i`. */
export const torriOf = (st: SpadeState, i: number) => st.torri?.[i] ?? 0;
/** Eserciti in avvicinamento al feudo del signore `i`: partiti in un anno precedente (chi parte quest'anno è ancora oltre i monti). */
export const incomingOf = (g: Game, i: number) => campaignsOn(ss(g), i).filter(c => c.q < g.state.q);
/**
 * Gli eserciti nemici che arriveranno sotto le mura del signore `i` alla fine di quest'anno: lo sanno tutti dall'inizio
 * dell'anno, torri o no (i mercanti li hanno incrociati, in piazza se ne parla). Chi arriverà più tardi, da un feudo lontano,
 * ancora non si sa. Le torri di guardia non avvisano: servono in battaglia, con l'arciere di vedetta.
 */
export const nemiciInArrivo = (g: Game, i: number) => incomingOf(g, i).filter(c => c.arrive <= g.state.q);
/**
 * Quanti soldati si dice che porti l'esercito `c` (mercenari compresi): un numero indicativo, fino a STIMA_NEMICI in più o in
 * meno, a cinquantine (a decine sotto i 200). Lo stesso per tutto l'anno: la voce non cambia a ogni sguardo.
 */
export function stimaNemici(c: Campaign): number {
  const vero = Math.max(0, c.n + (c.merc ?? 0)), r = new Mulberry32(mix(c.owner, c.target, c.q, vero, 0x5717a));
  const passo = vero < 200 ? 10 : 50;
  return Math.max(passo, Math.round((vero * (1 + STIMA_NEMICI * (2 * r.next() - 1))) / passo) * passo);
}
/** Soldati del signore `i` mandati in difesa di un alleato (in viaggio o sul posto). */
export const aidAwayOf = (st: SpadeState, i: number) => (st.aiuti ?? []).filter(a => a.owner === i).reduce((k, a) => k + a.n, 0);
/** Soldati alleati in difesa del feudo `i` alla chiusura dell'anno `q` (arrivati). */
export const aidAtOf = (st: SpadeState, i: number, q: number) => (st.aiuti ?? []).filter(a => a.to === i && a.arrive <= q).reduce((k, a) => k + a.n, 0);
/** Soldati del signore `i` fuori dal fortino: verso il nemico, all'assedio, di ritorno o in aiuto a un alleato. */
export const awayOf = (st: SpadeState, i: number) =>
  (st.marcia ?? []).filter(m => m.owner === i).reduce((a, m) => a + m.n, 0) + siegesBy(st, i).reduce((a, s) => a + s.n, 0) + campaignsBy(st, i).reduce((a, c) => a + c.n, 0) + aidAwayOf(st, i) + condottieriOf(st, i);
/** Catapulte del signore `i` fuori dal fortino. */
export const catAwayOf = (st: SpadeState, i: number) =>
  (st.marcia ?? []).filter(m => m.owner === i).reduce((a, m) => a + (m.cat ?? 0), 0) + siegesBy(st, i).reduce((a, s) => a + s.cat, 0) + campaignsBy(st, i).reduce((a, c) => a + c.cat, 0);
/** Anni di viaggio del ritorno da un feudo: 1 se confina, 2 se è lontano. */
/** Anni di marcia: uno verso un confinante, due altrimenti; le ere: con strade e ponti un anno in meno (mai meno di uno). */
export const travelYears = (g: Game, from: number, to: number) =>
  Math.max(1, (neighbors(g, from).includes(to) ? 1 : 2) - (haOpera(g.state.players[from], 'strade') ? 1 : 0));

const note = (g: Game, player: number, kind: string, data: Record<string, number>) => g.note(player, { t: 'ext', kind, data });
const send = (st: SpadeState, to: number, d: Dispatch) => st.mail.push({ to, d });
const isCount = (n: number) => Number.isInteger(n) && n > 0;

function roll(st: SpadeState): () => number {
  const r = new Mulberry32(st.rng[0]);
  return () => {
    const v = r.next();
    st.rng = r.getState();
    return v;
  };
}

/** Ciò che le condotte chiedono: `subito` consegna le notizie al signore di turno in questo turno (non al prossimo). */
function condCtx(g: Game, subito = false): CondotteCtx {
  const st = ss(g);
  return {
    g, st, rnd: roll(st),
    note: (i, kind, data) => note(g, i, kind, data),
    tell: (i, d) => (subito && i === g.state.current ? st.inbox.push(d) : send(st, i, d)),
    combatte: (i, n, lost) => combatteRango(g, i, n, lost, false),
  };
}

// ---------------------------------------------------------------- condotte (condotte.ts)

/** Ciò che il giogo chiede: notizie, cronaca e chi non si può colpire (trattato, alleanza, parentela). */
function giogoCtx(g: Game): GiogoCtx {
  const st = ss(g);
  return {
    g, st,
    note: (i, kind, data) => note(g, i, kind, data),
    tell: (i, d) => send(st, i, d),
    protetto(da, a) {
      const nome = g.state.players[a].name, tr = treatyOf(g, da, a);
      if (tr) return `avete un trattato di pace con ${nome} fino al ${900 + tr.fino}`;
      if (alleati(st, da, a)) return `siete alleati di ${nome}`;
      if (g.parenti(da, a)) return `siete imparentati con ${nome}`;
      return null;
    },
  };
}

/** Perché `da` non può muovere guerra ad `a`: trattato, alleanza, parentela (null: può). */
function intoccabile(g: Game, da: number, a: number): string | null {
  const nome = g.state.players[a].name, tr = treatyOf(g, da, a);
  if (tr) return `ha un trattato di pace con ${nome} fino al ${900 + tr.fino}`;
  if (alleati(ss(g), da, a)) return `è alleato di ${nome}`;
  if (g.parenti(da, a)) return `è imparentato con ${nome}`;
  return null;
}

// ---------------------------------------------------------------- protezione (protezione.ts)

/** Ciò che la protezione chiede: notizie (subito al signore di turno), viaggi, ritorni e chi non si può colpire. */
function protCtx(g: Game, subito = false): ProtezioneCtx {
  const st = ss(g);
  return {
    g, st, rnd: roll(st),
    note: (i, kind, data) => note(g, i, kind, data),
    tell: (i, d) => (subito && i === g.state.current ? st.inbox.push(d) : send(st, i, d)),
    travelYears: (from, to) => travelYears(g, from, to),
    goHome: (owner, n, cat, from) => goHome(g, st, owner, n, cat, from),
    alive: i => alive(g, i),
    intoccabile: (da, a) => intoccabile(g, da, a),
  };
}

/** Il mercante di turno chiede protezione al guerriero `target`. */
export const askProtection = (g: Game, target: number, n: number, anni: number, quota: number) => chiediProtezione(protCtx(g), target, n, anni, quota);
export const askProtectionBlock = (g: Game, target: number) => chiediBlock(protCtx(g), target);
/** Il guerriero di turno risponde al mercante `from`: sì, no, o rilancio (indice di RILANCI). */
export const answerProtection = (g: Game, from: number, esito: 'si' | 'no' | 'rilancio', k = 0) => rispondiProtezione(protCtx(g), from, esito, k);
/** Il mercante di turno gioca la carta del rilancio del guerriero `p`. */
export const playProtectionCard = (g: Game, p: number) => giocaCartaProtezione(protCtx(g), p);
export const protectionCardBlock = (g: Game, p: number) => cartaBlock(protCtx(g), p);
/** Disdice il patto: il mercante il suo (m assente), il protettore quello con il mercante `m`. */
export const cancelProtection = (g: Game, m?: number) => disdiciProtezione(protCtx(g), m);
/** Il protetto di turno paga la ritorsione contro `target`. */
export const revenge = (g: Game, target: number) => ritorsione(protCtx(g), target);
export const revengeBlock = (g: Game, target: number) => ritorsioneBlock(protCtx(g), target);
export const revengeTargets = (g: Game) => vendicabili(protCtx(g));

/** Chiama la potenza `f` (di cui si è amici) contro il signore `target`. */
export const callPower = (g: Game, target: number, f: (typeof COMMITTENTI)[number]) => chiamaPotenza(giogoCtx(g), target, f);
/** Manda un dono alla potenza `f` (contromossa: il favore comprato con l'oro). */
export const giftPower = (g: Game, f: (typeof COMMITTENTI)[number]) => donoPotenza(giogoCtx(g), f);
export const giftPowerBlock = (g: Game, f: (typeof COMMITTENTI)[number]) => donoBlock(giogoCtx(g), f);

/** Perché non si può chiamare la potenza (null: si può). */
export const callPowerBlock = (g: Game, target: number, f: (typeof COMMITTENTI)[number]) => chiamataBlock(giogoCtx(g), target, f);

/** Manda `n` soldati dal fortino al servizio della condotta `id`. */
export const takeCondotta = (g: Game, id: number, n: number) => prendiCondotta(condCtx(g), id, n);
/** Richiama i soldati dell'ingaggio `id` prima del tempo. */
export const recallCondotta = (g: Game, id: number) => richiamaCondotta(condCtx(g), id);

/** Feudi confinanti con il signore `i` (indici dei signori ancora in gioco). */
export function neighbors(g: Game, i: number): number[] {
  const ps = g.state.players;
  const live = ps.filter((p, k) => k === i || p.caduto === undefined);
  const map = borders(live.map(p => p.feudo));
  const near = map.get(ps[i].feudo) ?? [];
  return near.map(f => ps.findIndex(p => p.feudo === f)).filter(x => x >= 0 && x !== i);
}

/** Quota della popolazione che l'esercito può raggiungere: la milizia del mercante resta più piccola. */
export const armyShare = (p: Player) => (vietato(p, 'marcia') ? MILIZIA_MAX_SHARE : ARMY_MAX_SHARE);
export const maxArmy = (p: Player, soldati: number) => Math.floor(armyShare(p) * (Math.max(0, p.servi) + soldati));

/** Soldati nel fortino che servono per spegnere del tutto una rivolta nel feudo. */
export const repressNeed = (p: Player) => Math.max(1, Math.ceil(Math.max(0, p.servi) * REPRESS_SHARE));
/** Il signore `i` manda i soldati contro le rivolte (l'ordine resta finché non lo cambia; all'inizio sì). */
/** Il guerriero reprime sempre le rivolte (la vecchia scelta di lasciar fare non c'è più). */
export const reprime = (_st: SpadeState, _i: number) => true;
/** Solo il guerriero manda i soldati contro il popolo: la milizia del mercante difende la città, non bastona i suoi (Dinastia a vocazioni). */
export const puoReprimere = (p: Player) => vietato(p, 'marcia') === null;

/** Cerchie di mura che restano in piedi davanti a tante catapulte. */
export const standingWalls = (mura: number, cat = 0) => Math.max(0, mura - cat / CATAPULTS_PER_RING);

/** Cerchie che le catapulte potrebbero aprire oltre quelle del feudo (0: le mura bastano a fermarle). */
export const bombardRings = (mura: number, cat = 0) => Math.max(0, cat / CATAPULTS_PER_RING - mura);

/** Quanto valgono di più i soldati di chi difende la sua città (Orlando Spaccamontagne). */
export const vigoreDifesa = (p: Player) => (ha(p, 'orlando') ? 1 + PERSONAGGI.orlando.difesa : 1);

/**
 * Forza difensiva media di un feudo (senza il tiro), contro un esercito con `cat` catapulte: quanti soldati servono a chi assale
 * per vincere una volta su due. Chi difende casa sua vale COMBAT.vantaggioDifesa volte (1.25: ci vuole il 25% in più), come
 * nelle battaglie animate; i servi non combattono (come sul campo). Le cerchie che i trabucchi non riescono ad aprire contano
 * di più: WALL_MEN difensori e +WALL_BONUS ciascuna.
 */
/** Quanto vale nella difesa del feudo un soldato in più (defenseOf), con le cerchie che restano in piedi davanti a `cat` catapulte. */
export const valoreSoldato = (p: Player, mura: number, cat = 0) => vigoreDifesa(p) * COMBAT.vantaggioDifesa * (1 + WALL_BONUS * standingWalls(mura, cat));

export function defenseOf(p: Player, soldati: number, mura: number, cat = 0): number {
  const m = standingWalls(mura, cat);
  // Orlando Spaccamontagne: i soldati che difendono la città valgono di più
  return (soldati * vigoreDifesa(p) * COMBAT.vantaggioDifesa + WALL_MEN * m) * (1 + WALL_BONUS * m);
}

/**
 * La guerra è in vista: un esercito nemico arriverà sotto le mura alla fine di quest'anno (in piazza se ne parla,
 * torri o no) o assedia il feudo. Chi arriverà l'anno dopo da un feudo lontano lo vedono solo le torri alte.
 */
export const warLooms = (g: Game, i: number) => incomingOf(g, i).some(c => c.arrive <= g.state.q) || siegesOn(ss(g), i).length > 0;

/** Usura di guerra: rincaro per il feudo minacciato o assediato e per chi ha l'esercito in campo; sconto in pace. */
export const USURA_MINACCIA = 10;
export const USURA_CAMPAGNA = 5;
export const USURA_PACE = -5;
export function warUsury(g: Game, i: number): number {
  const st = ss(g), inField = campaignsBy(st, i).length > 0 || siegesBy(st, i).length > 0;
  const war = (warLooms(g, i) ? USURA_MINACCIA : 0) + (inField ? USURA_CAMPAGNA : 0);
  return war || USURA_PACE;
}

/** Arruolati quest'anno dal signore `i`. */
const levyOf = (g: Game, i: number) => {
  const l = ss(g).leve?.[i];
  return l && l.q === g.state.q ? l : { q: g.state.q, n: 0, leve: 0 };
};

/** Volontari che si fanno avanti quest'anno (prima di chi si è già arruolato). */
export function volunteersOf(g: Game, i = g.state.current): number {
  const p = g.state.players[i];
  const pool = Math.max(0, p.servi) + levyOf(g, i).n;
  const unhappy = p.umore !== undefined && !sereno(livelloOf(p.umore)) && livelloOf(p.umore) !== 'normale';
  // chi è partito per i borghi quest'anno era fra quelli che si sarebbero fatti avanti: un volontario in meno ciascuno
  const fuori = uominiPartiti(p, g.state.q);
  return Math.max(0, INT((pool + fuori) * (warLooms(g, i) ? VOLUNTEERS_WAR : VOLUNTEERS) * (unhappy ? VOLUNTEERS_UNHAPPY : 1)) - fuori);
}

/** Quanti se ne possono ancora arruolare quest'anno: volontari rimasti e tetto dell'esercito. */
export function recruitRoom(g: Game, i = g.state.current): number {
  const st = ss(g), p = g.state.players[i];
  const army = st.soldati[i] + awayOf(st, i);
  return Math.max(0, Math.min(volunteersOf(g, i) - levyOf(g, i).n, maxArmy(p, army) - army));
}

/** Soldati che combattono in difesa: le leve dell'anno valgono metà. */
export function fieldSoldiers(g: Game, i: number): number {
  const s = ss(g).soldati[i], l = levyOf(g, i);
  return s - Math.min(s, l.leve) * (1 - LEVY_STRENGTH);
}

// ---------------------------------------------------------------- il rango dei soldati (src/domain/ranghi.ts)

/** Il rango medio dei soldati di `i`, nel fortino e lontani: 0 reclute, 1 medi, 2 veterani (nelle partite di prima: medi). */
export const rangoOf = (st: SpadeState, i: number): number => st.rango?.[i] ?? 1;
function fissaRango(st: SpadeState, i: number, r: number): void {
  (st.rango ??= st.soldati.map((_, j) => rangoOf(st, j)))[i] = r;
}
/** Entrano fra i soldati di `i` `n` uomini di rango `r` (le reclute: 0): la media pesata. Va chiamata prima di contarli. */
export function arruolaRango(st: SpadeState, i: number, n: number, r = 0): void {
  if (n > 0) fissaRango(st, i, rangoArruolando(rangoOf(st, i), Math.max(0, st.soldati[i] ?? 0) + awayOf(st, i), n, r));
}
/**
 * `combattenti` soldati di `i` hanno combattuto una battaglia e `caduti` sono morti; va chiamata prima di toglierli.
 * `riuscita`: chi difendeva ha tenuto (la milizia del mercante sale solo così). `contati`: i combattenti sono già fra i soldati
 * del fortino o fra i lontani (falso per l'esercito appena arrivato, che non è più fra le campagne).
 */
export function combatteRango(g: Game, i: number, combattenti: number, caduti: number, riuscita: boolean, contati = true): void {
  const st = ss(g), p = g.state.players[i];
  if (!p || combattenti <= 0) return;
  const tutti = Math.max(combattenti, Math.max(0, st.soldati[i] ?? 0) + awayOf(st, i) + (contati ? 0 : combattenti));
  fissaRango(st, i, rangoDopoBattaglia(rangoOf(st, i), tutti, combattenti, caduti, vietato(p, 'marcia') ? 'mercante' : 'guerriero', riuscita));
}
/** Il rango medio di più schiere: [uomini, rango] (i mercenari e gli aiuti contano medi). */
const rangoMedio = (...x: [number, number][]) => {
  const n = x.reduce((a, [k]) => a + Math.max(0, k), 0);
  return n > 0 ? x.reduce((a, [k, r]) => a + Math.max(0, k) * r, 0) / n : 1;
};

function canSpend(p: Player, cost: number): boolean {
  return p.scudi - cost >= -p.credito;
}

function phaseIs(g: Game, ...kinds: string[]): ActionResult | null {
  return kinds.includes(g.state.phase.kind) ? null : { ok: false, reason: kinds.includes('commercio') ? 'si può fare durante la delibera o i dispendimenti' : 'si fa durante i dispendimenti' };
}

// ---------------------------------------------------------------- spia

/** Ultimo anno (q) in cui la spia del signore è in servizio, -1 se non ne ha. */
export const spyUntil = (st: SpadeState, i: number) => st.spia?.[i] ?? -1;
export const hasSpy = (g: Game, i: number) => spyUntil(ss(g), i) >= g.state.q;

export function hireSpy(g: Game): ActionResult {
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current, p = g.player;
  if (hasSpy(g, me)) return { ok: false, reason: `avete già una spia, in servizio fino all'anno ${900 + spyUntil(st, me)}` };
  if (!canSpend(p, SPY_COST)) return { ok: false, reason: 'tesoro e credito insufficienti' };
  p.scudi -= SPY_COST;
  (st.spia ??= g.state.players.map(() => -1))[me] = g.state.q + SPY_YEARS - 1;
  // la spia è segreta: non finisce nella cronaca
  return { ok: true };
}

/** Soldati del signore `target` visti da `viewer`: noti con una spia, i propri, o quelli di un feudo che si assedia. */
export function knownSoldiers(g: Game, viewer: number, target: number): number | null {
  const st = ss(g);
  const besieging = siegesBy(st, viewer).some(s => s.target === target);
  return viewer === target || besieging || hasSpy(g, viewer) ? st.soldati[target] : null;
}

/**
 * Stima dei soldati di un vicino per chi non ha la spia: un terzo di quanti
 * ne potrebbe arruolare, o quanti ne ha mandati di recente in guerra.
 */
function guessSoldiers(g: Game, viewer: number, target: number): number {
  const known = knownSoldiers(g, viewer, target);
  if (known !== null) return known;
  // il suo fellone è tornato da quella città, e li ha contati
  const contati = soldatiContati(g.state, viewer, target);
  if (contati !== null) return contati;
  const st = ss(g);
  // le schiere in marcia si vedono passare: chi è tornato da poco si conta, chi è ancora in viaggio no
  const q = g.state.q;
  const seen = Math.max(0, ...st.wars.filter(w => w.attacker === target && !w.siege && w.q + 1 + (w.anni ?? 0) <= q && w.q + 1 + (w.anni ?? 0) >= q - 1).map(w => w.sent - w.attackerLost));
  const away = awayOf(st, target);
  const room = Math.max(0, maxArmy(g.state.players[target], away) - away);
  return Math.max(seen, Math.floor(Math.min(room, Math.max(0, g.state.players[target].servi) * armyShare(g.state.players[target])) / 3));
}

// ---------------------------------------------------------------- esercito, catapulte e mura

export function recruit(g: Game, n: number): ActionResult {
  const no = phaseIs(g, 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current, p = g.player;
  if (!isCount(n)) return { ok: false, reason: 'numero non valido' };
  const army = st.soldati[me] + awayOf(st, me);
  if (army + n > maxArmy(p, army)) return { ok: false, reason: vietato(p, 'marcia') ? `la milizia non può superare il ${Math.round(MILIZIA_MAX_SHARE * 100)}% della popolazione (${maxArmy(p, army)} uomini)` : `l'esercito non può superare un quarto della popolazione (${maxArmy(p, army)} uomini, compresi quelli lontani)` };
  const l = levyOf(g, me), vol = volunteersOf(g, me);
  if (l.n + n > vol) return { ok: false, reason: vol - l.n > 0 ? `quest'anno si fanno avanti solo ${vol - l.n} volontari` : 'quest\'anno nessun altro servo vuole imbracciare le armi' };
  if (!canSpend(p, n * RECRUIT_COST)) return { ok: false, reason: 'tesoro e credito insufficienti per le armi' };
  p.servi -= n;
  p.scudi -= n * RECRUIT_COST;
  arruolaRango(st, me, n);
  st.soldati[me] += n;
  // con la guerra alle porte le reclute sono leve inesperte
  (st.leve ??= g.state.players.map(() => null))[me] = { q: g.state.q, n: l.n + n, leve: l.leve + (warLooms(g, me) ? n : 0) };
  note(g, me, 'recruit', { n });
  return { ok: true };
}

/**
 * La leva forzata (menu Guerra, Esercito): oltre ai volontari, gli armati del signore vanno a prendere gli uomini nelle botteghe.
 * Fino a `quota` dei servi l'anno, entro il tetto dell'esercito, con le armi pagate come per i volontari; con la guerra in vista
 * sono leve inesperte come le altre. Ma i mercati e gli opifici restano senza braccia: quest'anno rendono `botteghe` volte la
 * quota dei servi presa in meno (al più `bottegheMax`), e il popolo si arrabbia: l'umore cala di `umore` punti per ogni servo
 * su cento preso.
 */
export const LEVA_FORZATA = { quota: 0.08, botteghe: 3, bottegheMax: 0.5, umore: 2 };

/** La leva forzata del signore `i` quest'anno: quanti presi e la base (i servi prima della leva). */
const levaDi = (g: Game, i: number) => {
  const l = ss(g).levaForzata?.[i];
  return l && l.q === g.state.q ? l : { q: g.state.q, n: 0, base: Math.max(0, g.state.players[i].servi) };
};

/** Quanti uomini si possono ancora prendere con la leva forzata quest'anno: la quota dei servi e il tetto dell'esercito. */
export function levaForzataRoom(g: Game, i = g.state.current): number {
  const st = ss(g), p = g.state.players[i], l = levaDi(g, i), army = st.soldati[i] + awayOf(st, i);
  if (vietato(p, 'marcia')) return 0;
  return Math.max(0, Math.min(INT(l.base * LEVA_FORZATA.quota) - l.n, maxArmy(p, army) - army, Math.max(0, p.servi)));
}

/** Quanto rendono meno mercati e opifici quest'anno, con `n` uomini presi in tutto su `base` servi (0..bottegheMax). */
export const perditaBotteghe = (n: number, base: number) => Math.min(LEVA_FORZATA.bottegheMax, (LEVA_FORZATA.botteghe * n) / Math.max(1, base));

/** Quanto cala l'umore prendendo `n` uomini su `base` servi. */
export const rabbiaLeva = (n: number, base: number) => Math.round((LEVA_FORZATA.umore * 100 * n) / Math.max(1, base));

/** La leva forzata: `n` uomini presi dalle botteghe, oltre ai volontari. */
export function levaForzata(g: Game, n: number): ActionResult {
  const no = phaseIs(g, 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current, p = g.player;
  if (!isCount(n)) return { ok: false, reason: 'numero non valido' };
  if (vietato(p, 'marcia')) return { ok: false, reason: 'la milizia del mercante non si fa con la leva forzata' };
  const room = levaForzataRoom(g, me);
  if (n > room) return { ok: false, reason: room > 0 ? `quest'anno la leva forzata può prendere ancora ${room} uomini` : 'quest\'anno la leva forzata non può prendere altri uomini' };
  if (!canSpend(p, n * RECRUIT_COST)) return { ok: false, reason: 'tesoro e credito insufficienti per le armi' };
  const l = levaDi(g, me), prima = rabbiaLeva(l.n, l.base);
  p.servi -= n;
  p.scudi -= n * RECRUIT_COST;
  arruolaRango(st, me, n);
  st.soldati[me] += n;
  const lv = levyOf(g, me);
  (st.leve ??= g.state.players.map(() => null))[me] = { q: g.state.q, n: lv.n, leve: lv.leve + (warLooms(g, me) ? n : 0) };
  (st.levaForzata ??= g.state.players.map(() => null))[me] = { q: g.state.q, n: l.n + n, base: l.base };
  // le botteghe senza braccia: la rendita di quest'anno (azzerata all'inizio del prossimo turno)
  g.state.scalars.levaForzata = 1 - perditaBotteghe(l.n + n, l.base);
  const umore = rabbiaLeva(l.n + n, l.base) - prima;
  // come la repressione: solo dove il popolo ha un umore (le gabelle)
  if (umore > 0 && p.umore !== undefined) p.umore = Math.max(0, p.umore - umore);
  note(g, me, 'levaForzata', { n, umore });
  return { ok: true };
}

/** Reclute che i borghi amici possono ancora mandare quest'anno, entro il tetto dell'esercito. */
export function recluteBorghiRoom(g: Game, i = g.state.current): number {
  const st = ss(g), p = g.state.players[i], army = st.soldati[i] + awayOf(st, i);
  return Math.max(0, Math.min(recluteDisponibili(p, g.state.q), maxArmy(p, army) - army));
}

/** Scudi a testa per una recluta dei borghi: le armi e l'ingaggio. */
export const RECLUTA_BORGO_COST = costoReclutaBorgo(RECRUIT_COST);

/**
 * Arruola reclute dai borghi amici: costano più dei servi (armi e ingaggio), consumano la gratitudine dei borghi, ma non
 * tolgono braccia alla città. Con la guerra in vista sono leve inesperte, come le altre.
 */
export function recruitBorghi(g: Game, n: number): ActionResult {
  const no = phaseIs(g, 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current, p = g.player;
  if (!isCount(n)) return { ok: false, reason: 'numero non valido' };
  const army = st.soldati[me] + awayOf(st, me);
  if (army + n > maxArmy(p, army)) return { ok: false, reason: `l'esercito non può superare ${maxArmy(p, army)} uomini, compresi quelli lontani` };
  const disp = recluteDisponibili(p, g.state.q);
  if (n > disp) return { ok: false, reason: disp > 0 ? `quest'anno i borghi amici mandano solo ${disp} reclute` : 'quest\'anno nessun borgo amico manda reclute' };
  if (!canSpend(p, n * RECLUTA_BORGO_COST)) return { ok: false, reason: 'tesoro e credito insufficienti per armi e ingaggio' };
  const da = arruolaDaiBorghi(p, g.state.q, n);
  p.scudi -= n * RECLUTA_BORGO_COST;
  arruolaRango(st, me, n);
  st.soldati[me] += n;
  const l = levyOf(g, me);
  if (warLooms(g, me)) (st.leve ??= g.state.players.map(() => null))[me] = { q: g.state.q, n: l.n, leve: l.leve + n };
  note(g, me, 'recruitBorghi', { n, borghi: da.length });
  return { ok: true };
}

/**
 * La rivolta incontra i soldati del fortino: con `repressNeed` soldati si spegne del tutto, con meno in proporzione. Il grano e
 * il tesoro saccheggiati tornano al signore per quella quota, metà dei servi caduti si salva, e l'umore cala; nella piazza cade un
 * soldato ogni dieci di quelli mandati.
 */
function repress(g: Game, outcome: EventOutcome): void {
  const st = ss(g), me = g.state.current, p = g.player, s = st.soldati[me];
  if (s <= 0 || !reprime(st, me) || !puoReprimere(p)) return;
  const need = repressNeed({ ...p, servi: p.servi - outcome.servi });
  const quota = Math.min(1, s / need);
  const grano = INT(-(outcome.grano ?? 0) * quota), scudi = INT(-outcome.scudi * quota), servi = INT(-outcome.servi * quota * (1 - REPRESS_SERVI));
  p.grano += grano;
  p.scudi += scudi;
  p.servi += servi;
  outcome.grano = (outcome.grano ?? 0) + grano;
  outcome.scudi += scudi;
  outcome.servi += servi;
  const umore = p.umore === undefined ? 0 : Math.min(umoreOf(p), Math.round(REPRESS_UMORE * quota));
  if (p.umore !== undefined) p.umore -= umore;
  const soldati = Math.min(s, need), caduti = Math.min(soldati, Math.ceil(soldati * REPRESS_CADUTI));
  st.soldati[me] -= caduti;
  st.repressa = { q: g.state.q, i: me, soldati, quota, umore, caduti };
  outcome.repressa = { soldati, quota, caduti };
  note(g, me, 'repressa', { quota: Math.round(quota * 100), caduti });
}

export function disband(g: Game, n: number): ActionResult {
  const no = phaseIs(g, 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current;
  if (!isCount(n) || n > st.soldati[me]) return { ok: false, reason: 'non avete tanti soldati nel fortino: quelli lontani si congedano solo al ritorno' };
  st.soldati[me] -= n;
  g.player.servi += n;
  return { ok: true };
}

export function buildCatapults(g: Game, n: number): ActionResult {
  const no = phaseIs(g, 'investimenti');
  if (no) return no;
  // Dinastia a vocazioni: il mercante non costruisce macchine da assedio
  const voc = vietato(g.player, 'catapulte');
  if (voc) return { ok: false, reason: voc };
  const st = ss(g), me = g.state.current, p = g.player;
  if (!isCount(n)) return { ok: false, reason: 'numero non valido' };
  const have = catapultsOf(st, me) + catAwayOf(st, me);
  if (have + n > CATAPULT_MAX) return { ok: false, reason: `non servono più di ${CATAPULT_MAX} trabucchi (ne avete ${have})` };
  if (!canSpend(p, n * CATAPULT_COST)) return { ok: false, reason: 'tesoro e credito insufficienti' };
  p.scudi -= n * CATAPULT_COST;
  (st.catapulte ??= g.state.players.map(() => 0))[me] = catapultsOf(st, me) + n;
  note(g, me, 'catapults', { n });
  return { ok: true };
}

export function buildWall(g: Game): ActionResult {
  const no = phaseIs(g, 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current, p = g.player;
  if (muraTotaliOf(st, me) >= MURA_MAX) return { ok: false, reason: muraNuoveOf(st, me) ? `con quelle in costruzione le mura avranno già ${MURA_MAX} cerchie` : `le mura hanno già ${MURA_MAX} cerchie` };
  if (!canSpend(p, costoMura(p))) return { ok: false, reason: 'tesoro e credito insufficienti' };
  p.scudi -= costoMura(p);
  // la cerchia si costruisce nell'anno: difende dalla chiusura dell'anno, dopo le battaglie
  (st.muraNuove ??= g.state.players.map(() => 0))[me] += 1;
  note(g, me, 'wall', { level: muraTotaliOf(st, me) });
  return { ok: true };
}

/** Alza di un livello le torri di guardia. */
export function buildTower(g: Game): ActionResult {
  const no = phaseIs(g, 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current, p = g.player;
  const lv = torriOf(st, me);
  if (lv >= TORRI_MAX) return { ok: false, reason: `le torri sono già al livello ${TORRI_MAX}` };
  if (!canSpend(p, TORRE_COST[lv])) return { ok: false, reason: 'tesoro e credito insufficienti' };
  p.scudi -= TORRE_COST[lv];
  (st.torri ??= g.state.players.map(() => 0))[me] = lv + 1;
  note(g, me, 'tower', { level: lv + 1 });
  return { ok: true };
}

// ---------------------------------------------------------------- cambio di vocazione (Dinastia a vocazioni)

/** Le catapulte smontate quando il guerriero diventa mercante: si recupera questa quota del costo. */
export const CATAPULTE_RIMBORSO = 0.5;

/**
 * Il guerriero diventa mercante (la vocazione è già cambiata): gli eserciti in marcia tornano indietro, gli assedi si tolgono
 * (la pace con l'assediato è automatica), le catapulte si smontano con un rimborso, e i soldati oltre il tetto della milizia
 * si congedano e tornano servi (prima quelli del fortino, poi quelli in viaggio, che si sciolgono per strada).
 */
export function smobilita(g: Game): { richiamati: number; assedi: number; catapulte: number; rimborso: number; congedati: number } {
  const st = ss(g), me = g.state.current, p = g.player, q = g.state.q;
  let richiamati = 0, catapulte = 0;
  for (const c of campaignsBy(st, me)) {
    richiamati += c.n;
    catapulte += c.cat;
    // si voltano a metà strada: a casa l'anno prossimo; i mercenari al seguito se ne vanno
    (st.marcia ??= []).push({ owner: me, n: c.n, cat: 0, back: q + 1, anni: 0, from: c.target });
  }
  st.campagne = (st.campagne ?? []).filter(c => c.owner !== me);
  const assedi = siegesBy(st, me);
  for (const s of assedi) {
    richiamati += s.n;
    catapulte += s.cat;
    goHome(g, st, me, s.n, 0, s.target);
    send(st, s.target, { k: 'lifted', by: me });
  }
  st.assedi = (st.assedi ?? []).filter(s => s.owner !== me);
  for (const m of (st.marcia ?? []).filter(m => m.owner === me)) {
    catapulte += m.cat ?? 0;
    m.cat = 0;
  }
  // al servizio delle potenze: tornano l'anno prossimo, senza il resto della paga
  richiamati += congedaCondotte(st, me, q);
  catapulte += catapultsOf(st, me);
  if (st.catapulte) st.catapulte[me] = 0;
  const rimborso = INT(catapulte * CATAPULT_COST * CATAPULTE_RIMBORSO);
  p.scudi += rimborso;
  // oltre il tetto della milizia si torna ai campi
  const tutti = st.soldati[me] + awayOf(st, me) - aidAwayOf(st, me) - condottieriOf(st, me);
  let oltre = Math.max(0, tutti - maxArmy(p, tutti)), congedati = 0;
  const dalFortino = Math.min(oltre, st.soldati[me]);
  st.soldati[me] -= dalFortino;
  oltre -= dalFortino;
  congedati += dalFortino;
  for (const m of (st.marcia ?? []).filter(m => m.owner === me)) {
    const k = Math.min(oltre, m.n);
    m.n -= k;
    oltre -= k;
    congedati += k;
  }
  st.marcia = (st.marcia ?? []).filter(m => m.n > 0 || (m.cat ?? 0) > 0);
  p.servi += congedati;
  return { richiamati, assedi: assedi.length, catapulte, rimborso, congedati };
}

// ---------------------------------------------------------------- guerra

/** Un esercito si rimette in marcia verso casa. */
function goHome(g: Game, st: SpadeState, owner: number, n: number, cat: number, from: number): void {
  if (n <= 0 && cat <= 0) return;
  const anni = travelYears(g, owner, from);
  (st.marcia ??= []).push({ owner, n: Math.max(0, n), cat, back: g.state.q + 1 + anni, anni, from });
}

/**
 * Una battaglia: `n` soldati con `cat` catapulte contro il feudo `target`.
 * Applica perdite e saccheggio; in distruzione anche strage, incendio e
 * mura abbattute. Ritorna l'esito (le schiere non si spostano qui).
 */
/** l'anteprima delle battaglie animate: ogni scontro che si combatte, mentre si gioca la chiusura dell'anno su una copia */
let spia: ((s: Scontro) => void) | null = null;

/** L'esito combattuto sul campo di uno scontro, se c'è (battaglie animate). */
const esitoAnimato = (st: SpadeState, attacker: number, target: number, round: number) => st.esitiAnimati?.find(x => x.attacker === attacker && x.target === target && x.round === round);

/** quante volte la difesa che vede deve avere il capitano, per restare all'assedio senza ordini (come il medio, bot) */
export let CAPITANO_FORZA = 1.6;

/**
 * Coi dadi, "All'attacco" lo decide il capitano: se l'esercito (con mercenari e alleato) vale almeno CAPITANO_FORZA volte la
 * difesa, mette a ferro e fuoco e resta all'assedio; se no prende il bottino e torna. L'assedio si può sempre togliere.
 */
function capitanoDistrugge(g: Game, c: Campaign, p?: Campaign): boolean {
  const st = ss(g), d = g.state.players[c.target], cat = c.cat + (p?.cat ?? 0);
  const forza = c.n + (c.merc ?? 0) + (p ? p.n + (p.merc ?? 0) : 0);
  return forza >= CAPITANO_FORZA * defenseOf(d, fieldSoldiers(g, c.target) + mercsOf(g, st, c.target) + aidAtOf(st, c.target, g.state.q), st.mura[c.target], cat);
}

/** Muove `n` servi, soldati, grano o scudi del signore `i` (negativo: li toglie). `rango`: dei soldati che arrivano. */
function muovi(g: Game, i: number, voce: Exclude<VoceResa, 'fellone'>, n: number, rango = 1): void {
  const st = ss(g);
  if (voce !== 'soldati') {
    g.state.players[i][voce] += n;
    return;
  }
  if (n > 0) arruolaRango(st, i, n, rango);
  st.soldati[i] += n;
}

/**
 * Le condizioni della resa: il difensore paga quel che si è scelto sul campo, e l'assalitore lo riceve. Se intanto (un'altra
 * battaglia dello stesso anno) gliene è rimasto di meno, il resto lo paga in scudi, anche a credito.
 */
function pagaResa(g: Game, attacker: number, target: number, r: PagamentoResa): NonNullable<WarResult['resa']> {
  // la tana del fellone: chi si arrende la dice al vincitore, che può mandarci i gendarmi (se non ha più fellone, paga in scudi)
  if (r.in === 'fellone') {
    if (confessa(g.state, attacker, target)) return { in: 'fellone', qty: 1 };
    return pagaResa(g, attacker, target, { in: 'scudi', qty: r.valore, valore: r.valore });
  }
  const d = g.state.players[target], ha = r.in === 'soldati' ? ss(g).soldati[target] : d[r.in];
  const qty = r.in === 'scudi' ? r.qty : Math.min(r.qty, INT(Math.max(0, ha)));
  const resto = r.qty > qty ? INT(r.valore * (1 - qty / r.qty)) : 0;
  const rango = rangoOf(ss(g), target);
  muovi(g, target, r.in, -qty);
  muovi(g, attacker, r.in, qty, rango);
  if (resto) {
    muovi(g, target, 'scudi', -resto);
    muovi(g, attacker, 'scudi', resto);
  }
  return { in: r.in, qty, ...(resto ? { scudi: resto } : {}) };
}

/** `fuoco`: con le battaglie animate chi assale decide sul campo se dar fuoco alla città (Scontro.fuoco) */
function fight(g: Game, attacker: number, target: number, n1: number, cat1: number, goal: WarGoal, round: number, merc1 = 0, ally?: Alleato, fuoco = false): WarResult {
  const st = ss(g), ps = g.state.players, p = ps[attacker], d = ps[target];
  const rnd = roll(st);
  // attacco comune: le forze dei due alleati si sommano in una sola battaglia
  const n = n1 + (ally?.n ?? 0), cat = cat1 + (ally?.cat ?? 0), merc = merc1 + (ally?.merc ?? 0);
  // carte di guerra: il traditore apre le porte (al nemico, o al suo padrone se fa il doppio gioco);
  // i mercenari del fortino difendono e poi se ne vanno
  const tr = traitorsAt(g, st, attacker, target);
  const mura = Math.max(0, st.mura[target] - (tr.help ? TRADITORE_MURA : 0) - (tr.betrayed ? TRADITORE_MURA : 0));
  const mercDef = mercsOf(g, st, target);
  if (st.mercenari?.[target]) st.mercenari[target] = null;
  // i soldati mandati in difesa da un alleato combattono con la guarnigione
  const aidN = aidAtOf(st, target, g.state.q);
  const destroy = goal === 'distruzione';
  // il rango: dei soldati di ciascuno, i mercenari e gli aiuti medi
  const rangoAtt = rangoMedio([n1, rangoOf(st, attacker)], [ally?.n ?? 0, ally ? rangoOf(st, ally.owner) : 1], [merc, 1]);
  const rangoDif = rangoMedio([fieldSoldiers(g, target), rangoOf(st, target)], [mercDef + aidN, 1]);
  spia?.({ attacker, target, round, goal, n: n + merc, cat, difensori: fieldSoldiers(g, target) + mercDef + aidN, rango: { att: rangoAtt, dif: rangoDif }, servi: Math.max(0, d.servi), mura, scudi: Math.max(0, d.scudi), grano: Math.max(0, d.grano), ...(ally ? { alleato: ally.owner } : {}), ...(fuoco ? { fuoco: true } : {}) });
  // battaglie animate: lo scontro combattuto sul campo decide al posto dei dadi
  const e = esitoAnimato(st, attacker, target, round);
  const attack = (n + merc) * forzaInBattaglia(rangoAtt) * (0.7 + 0.6 * rnd());
  const defense = defenseOf(d, (fieldSoldiers(g, target) + mercDef + aidN) * forzaInBattaglia(rangoDif), mura, cat) * (0.7 + 0.6 * rnd());
  const win = e ? e.win : attack > defense;
  const attackerLost = e ? Math.min(n, INT(e.attackerLost * (n / Math.max(1, n + merc)))) : INT(n * (win ? 0.05 + 0.15 * rnd() : 0.3 + 0.3 * rnd()));
  const inCampo = fieldSoldiers(g, target) + mercDef + aidN;
  const defFrac = e ? Math.min(1, e.defenderLost / Math.max(1, inCampo)) : win ? 0.3 + 0.3 * rnd() : 0.05 + 0.15 * rnd();
  const defenderLost = Math.min(Math.max(0, st.soldati[target]), INT(st.soldati[target] * defFrac));
  const aidLost = aidN ? loseAid(st, target, g.state.q, defFrac) : 0;
  // le catapulte si perdono soprattutto nelle sconfitte
  const catLost = e ? Math.min(cat, e.catLost) : cat ? Math.min(cat, Math.round(cat * (win ? 0.15 * rnd() : 0.3 + 0.4 * rnd()))) : 0;
  // anche la milizia dei servi combatte: qualcuno cade pure quando l'assalto è respinto
  const militia = INT(Math.max(0, d.servi) * MILITIA);
  const serviLost = e ? Math.min(Math.max(0, d.servi), INT(e.serviLost))
    : win ? INT(Math.max(0, d.servi) * (destroy ? SIEGE_KILL * (0.8 + 0.4 * rnd()) : 0.03 * rnd())) : INT(militia * (0.05 + 0.1 * rnd()));
  // le catapulte più forti delle mura colpiscono le case: muoiono servi comunque vada l'assalto (sul campo, sono già fra i caduti)
  const over = e ? 0 : bombardRings(mura, cat);
  const bombard = over > 0 ? INT(Math.max(0, d.servi - serviLost) * Math.min(1, BOMBARD_KILL * over) * (0.5 + 0.5 * rnd())) : 0;
  combatteRango(g, target, st.soldati[target], defenderLost, !win);
  st.soldati[target] -= defenderLost;
  d.servi -= serviLost + bombard;
  // sul campo: i mercati e gli opifici distrutti, il restauro del resto, i campi bruciati
  if (e) {
    const giu = (k: 'mercato' | 'opificio', v: number) => { d[k] -= Math.max(0, Math.min(d[k] - 1, v)); };
    giu('mercato', e.mercati);
    giu('opificio', e.opifici);
    d.scudi -= INT(e.restauro);
    if (e.campi > 0) d.grano -= INT(Math.max(0, d.grano) * Math.min(CAMPI_MAX, e.campi * CAMPO_BRUCIATO));
    // chi è venuto dai borghi in aiuto e non torna: lo piangono i borghi, non la città
    if (e.soccorso) perdeSoccorso(d, g.state.q, e.soccorso);
    // le città vicine amiche che non mandano uomini mandano scudi (src/domain/vicine.ts)
    aiutoInScudi(d, g.state.q, (e.soccorso?.citta ?? []).map(x => x.citta));
  }

  let scudi = 0, grano = 0, rings = 0, resa: WarResult['resa'];
  if (win) {
    // anche i mercenari rimasti in piedi fanno bottino per il loro signore
    const survivors = n - attackerLost + INT(merc * (n ? 1 - attackerLost / n : 0.9));
    scudi = e ? INT(Math.min(Math.max(0, d.scudi), e.scudi)) : INT(Math.min(Math.max(0, d.scudi), survivors * LOOT_SCUDI));
    grano = e ? INT(Math.min(Math.max(0, d.grano), e.grano)) : INT(Math.min(d.grano * 0.5, survivors * LOOT_GRANO));
    d.scudi -= scudi;
    d.grano -= grano;
    p.scudi += scudi;
    p.grano += grano;
    if (e?.resa) resa = pagaResa(g, attacker, target, e.resa);
    else if (destroy) {
      // l'assedio brucia i granai e, con le catapulte (o le brecce aperte sul campo), abbatte una cerchia
      if (!e) d.grano -= INT(d.grano * SIEGE_BURN);
      if ((e ? e.brecce > 0 : cat - catLost >= CATAPULTS_PER_RING) && st.mura[target] > 0) {
        st.mura[target] -= 1;
        rings = 1;
      }
    }
  }
  const w: WarResult = { q: g.state.q, anni: travelYears(g, attacker, target), attacker, defender: target, goal, sent: n, win, attackerLost, defenderLost, serviLost, scudi, grano, acri: 0, cat, catLost, rings, round, ...(bombard ? { bombard } : {}),
    ...(merc ? { merc } : {}), ...(mercDef ? { mercDef } : {}), ...(tr.played ? { traditore: tr.help ? ('aperte' as const) : ('chiuse' as const) } : {}), ...(tr.betrayed ? { tradito: true } : {}),
    ...(aidN ? { aiuto: { n: aidN, lost: aidLost } } : {}), ...(resa ? { resa } : {}), ...(win && !resa && e?.conquista ? { presa: true as const } : {}) };
  // la carta del regno "abbatti il rivale": chi perde contro il suo bersaglio paga la penale (src/domain/regno.ts)
  g.regnoGuerra(attacker, target, win);
  return ally ? splitAlly(g, w, n1, cat1, ally) : w;
}

/** Le forze di un alleato nell'attacco comune. */
export interface Alleato { owner: number; n: number; cat: number; merc: number }

/**
 * Attacco comune: perdite, catapulte perdute e bottino si dividono in proporzione ai soldati (e alle catapulte)
 * di ciascuno. Il bottino era tutto dell'assalitore: la parte dell'alleato passa a lui. I campi dell'esito
 * restano dell'assalitore; quelli dell'alleato vanno in `alleato`.
 */
function splitAlly(g: Game, w: WarResult, n1: number, cat1: number, ally: Alleato): WarResult {
  const ps = g.state.players, lead = ps[w.attacker], a = ps[ally.owner];
  const quota = (part: number, tot: number) => (tot ? part / tot : 0);
  const lost1 = INT(w.attackerLost * quota(n1, w.sent)), lost2 = w.attackerLost - lost1;
  const catLost1 = INT((w.catLost ?? 0) * quota(cat1, w.cat ?? 0)), catLost2 = (w.catLost ?? 0) - catLost1;
  // il bottino si divide fra chi è rimasto in piedi
  const vivi1 = n1 - lost1 + (w.merc ?? 0) - ally.merc, vivi2 = ally.n - lost2 + ally.merc;
  const s2 = INT(w.scudi * quota(vivi2, vivi1 + vivi2)), g2 = INT(w.grano * quota(vivi2, vivi1 + vivi2));
  lead.scudi -= s2;
  lead.grano -= g2;
  a.scudi += s2;
  a.grano += g2;
  // e così quel che si è pagato per la resa
  // (la tana del fellone non si divide: la sa chi ha dettato le condizioni)
  const r2 = w.resa && w.resa.in !== 'fellone' ? INT(w.resa.qty * quota(vivi2, vivi1 + vivi2)) : 0;
  if (w.resa && w.resa.in !== 'fellone' && r2) {
    muovi(g, w.attacker, w.resa.in, -r2);
    muovi(g, ally.owner, w.resa.in, r2, rangoOf(ss(g), w.defender));
  }
  return {
    ...w, sent: n1, attackerLost: lost1, cat: cat1, catLost: catLost1, scudi: w.scudi - s2, grano: w.grano - g2,
    ...(w.merc ? { merc: w.merc - ally.merc } : {}),
    ...(w.resa ? { resa: { ...w.resa, qty: w.resa.qty - r2 } } : {}),
    alleato: { owner: ally.owner, sent: ally.n, lost: lost2, scudi: s2, grano: g2, cat: ally.cat, catLost: catLost2, ...(w.resa ? { resa: r2 } : {}) },
  };
}

/** L'esito visto dall'alleato dell'attacco comune: i suoi numeri al posto di quelli dell'assalitore. */
export function perAlleato(w: WarResult): WarResult {
  const x = w.alleato!;
  return {
    ...w, attacker: x.owner, sent: x.sent, attackerLost: x.lost, scudi: x.scudi, grano: x.grano, cat: x.cat, catLost: x.catLost,
    ...(w.resa ? { resa: { in: w.resa.in, qty: x.resa ?? 0 } } : {}),
    anni: w.anni, alleato: { owner: w.attacker, sent: w.sent, lost: w.attackerLost, scudi: w.scudi, grano: w.grano, cat: w.cat ?? 0, catLost: w.catLost ?? 0, ...(w.resa ? { resa: w.resa.qty } : {}) },
  };
}

/** I soldati alleati in difesa del feudo `to` perdono la stessa quota della guarnigione. Ritorna i caduti. */
function loseAid(st: SpadeState, to: number, q: number, frac: number): number {
  let lost = 0;
  for (const a of (st.aiuti ?? []).filter(x => x.to === to && x.arrive <= q)) {
    const k = INT(a.n * frac);
    a.n -= k;
    lost += k;
  }
  return lost;
}

/** La resa per la cronaca, che tiene solo numeri: quanto, e la voce per posto in VOCI_RESA. */
const datiResa = (w: WarResult): Record<string, number> => (w.resa ? { resa: w.resa.qty, resaIn: VOCI_RESA.indexOf(w.resa.in) } : {});

/** Pubblica l'esito: storia, notizie e cronaca. */
function publish(g: Game, w: WarResult): void {
  const st = ss(g);
  st.wars.push(w);
  // Dinastia: i due signori rischiano la vita in battaglia (di più chi la perde)
  g.pericolo(w.attacker, 'battaglia', w.win ? RISCHIO_BATTAGLIA.vinta : RISCHIO_BATTAGLIA.persa);
  g.pericolo(w.defender, 'battaglia', w.win ? RISCHIO_BATTAGLIA.persa : RISCHIO_BATTAGLIA.vinta);
  send(st, w.defender, { k: 'attacked', war: w });
  const data = { target: w.defender, win: w.win ? 1 : 0, goal: w.goal === 'distruzione' ? 1 : 0, sent: w.sent, lost: w.attackerLost, scudi: w.scudi, grano: w.grano, acri: w.acri, round: w.round ?? 1, fell: w.fell ? 1 : 0, cat: w.cat ?? 0, ...datiResa(w) };
  note(g, w.attacker, 'war', data);
  note(g, w.defender, 'besieged', { attacker: w.attacker, held: w.win ? 0 : 1, lost: w.defenderLost, servi: w.serviLost, scudi: w.scudi, grano: w.grano, acri: w.acri, round: w.round ?? 1, rings: w.rings ?? 0, bombard: w.bombard ?? 0, ...datiResa(w), ...(w.alleato ? { ally: w.alleato.owner } : {}) });
  // attacco comune: anche l'alleato ha combattuto, con la sua parte di perdite e bottino
  const x = w.alleato;
  // la fama d'armi (vista moderna, src/domain/fama.ts): chi vince e chi perde; il difensore che regge l'assalto ne guadagna di più
  if (g.state.options.contado) {
    const ps = g.state.players, nome = (i: number) => FEUDI[ps[i].feudo];
    cambiaFama(ps[w.attacker], w.win ? 'vinta' : 'persa', w.q, nome(w.defender));
    cambiaFama(ps[w.defender], w.win ? 'assedioPerso' : 'assedioRetto', w.q, nome(w.attacker));
    if (x) cambiaFama(ps[x.owner], w.win ? 'vinta' : 'persa', w.q, nome(w.defender));
  }
  if (x) {
    g.pericolo(x.owner, 'battaglia', w.win ? RISCHIO_BATTAGLIA.vinta : RISCHIO_BATTAGLIA.persa);
    note(g, x.owner, 'war', { ...data, sent: x.sent, lost: x.lost, scudi: x.scudi, grano: x.grano, cat: x.cat, ...datiResa(perAlleato(w)), ally: w.attacker });
  }
}

/**
 * Il feudo cade: il signore esce dalla partita. Il vincitore prende le terre
 * (fino al massimo), metà dei servi rimasti e il tesoro. Gli eserciti del
 * caduto si sciolgono; chi lo assediava torna a casa.
 */
/**
 * Prendere il feudo (regola del 2026-12-28): chi lo conquista incassa quello che il caduto aveva costruito e comprato a una quota di
 * quanto è costato (`costo`, come le ipoteche del Monopoli): botteghe, terre, palazzo, granai, opere, mura e trabucchi. Il tesoro e il
 * grano passano interi, e una parte dei servi (CONQUEST_SERVI) viene a vivere nella città del vincitore.
 */
export const PRESA_FEUDO = { costo: 0.5 };

/** Quanto è costato quel che il signore `i` ha costruito e comprato, voce per voce, e quanto ne incassa chi prende il feudo. */
export function beniDelFeudo(st: SpadeState, d: Player, i: number): { voci: Record<string, number>; costo: number; incasso: number } {
  const voci: Record<string, number> = {
    mercati: Math.max(0, d.mercato - 1) * COSTS.mercato,
    opifici: Math.max(0, d.opificio - 1) * COSTS.opificio,
    terre: INT((Math.max(0, d.acri - 500) / ACRI_PER_ACQUISTO) * COSTS.terre),
    palazzo: Math.max(0, d.palazzo) * COSTS.palazzo,
    granai: (d.granai ?? 0) * COSTS.granaio,
    opere: valoreOpere(d) + (d.beni ?? 0),
    mura: Math.max(0, st.mura[i] ?? 0) * MURA_COST,
    trabucchi: catapultsOf(st, i) * CATAPULT_COST,
  };
  const costo = Object.values(voci).reduce((a, b) => a + b, 0);
  return { voci, costo, incasso: INT(costo * PRESA_FEUDO.costo) };
}

function conquer(g: Game, attacker: number, target: number, w: WarResult, socio?: { owner: number; quota: number }): void {
  const st = ss(g), ps = g.state.players, p = ps[attacker], d = ps[target];
  // prima del tesoro: il dono di una pace proposta e mai firmata torna al caduto, e va a chi lo ha vinto
  sciogliTrattati(g, target);
  // attacco comune: terre, servi e tesoro si dividono con l'alleato, in proporzione ai soldati rimasti
  const quota = socio?.quota ?? 0, s = socio ? ps[socio.owner] : null;
  // il tesoro e il grano interi, quel che ha costruito e comprato a metà del costo (beniDelFeudo), una parte dei servi
  const beni = beniDelFeudo(st, d, target).incasso;
  const serviTot = INT(Math.max(0, d.servi) * CONQUEST_SERVI), scudiTot = INT(Math.max(0, d.scudi)) + beni, granoTot = INT(Math.max(0, d.grano));
  const servi2 = INT(serviTot * quota), scudi2 = INT(scudiTot * quota), grano2 = INT(granoTot * quota), beni2 = INT(beni * quota);
  const servi = serviTot - servi2, scudi = scudiTot - scudi2, grano = granoTot - grano2;
  p.servi += servi;
  p.scudi += scudi;
  p.grano += grano;
  w.scudi += scudi;
  w.grano += grano;
  w.fell = true;
  note(g, attacker, 'conquest', { target, acri: 0, servi, scudi, grano, beni: beni - beni2 });
  if (s && w.alleato) {
    s.servi += servi2;
    s.scudi += scudi2;
    s.grano += grano2;
    w.alleato.scudi += scudi2;
    note(g, socio!.owner, 'conquest', { target, acri: 0, servi: servi2, scudi: scudi2, grano: grano2, beni: beni2 });
  }
  st.soldati[target] = 0;
  if (st.catapulte) st.catapulte[target] = 0;
  sciogliAlleanze(g, target);
  sciogliProtezioni(protCtx(g), target);
  st.marcia = (st.marcia ?? []).filter(m => m.owner !== target);
  for (const s of siegesOn(st, target).filter(s => s.owner !== attacker && s.owner !== socio?.owner)) {
    goHome(g, st, s.owner, s.n, s.cat, target);
    send(st, s.owner, { k: 'lifted', by: target });
  }
  st.assedi = (st.assedi ?? []).filter(s => s.target !== target && s.owner !== target);
  if (st.brigands === target) st.brigands = null;
  if (st.pendingMove === target) st.pendingMove = null;
  g.fall(target, attacker);
}

/**
 * Quanti assalti vinti servono per far cadere il feudo, da 1 a SIEGE_FALL_WINS (5): uno, più uno per cerchia
 * di mura ancora in piedi (fino a due), uno o due per un popolo numeroso, uno per una guarnigione;
 * meno uno per ogni sconfitta recente nelle guerre per le risorse (il morale è a terra).
 * Si ricalcola a ogni assalto: mura abbattute e servi uccisi avvicinano la caduta.
 */
export function siegeNeed(g: Game, target: number): number {
  const st = ss(g), p = g.state.players[target];
  const mura = Math.min(2, st.mura[target] ?? 0);
  const popolo = SIEGE_SERVI_STEPS.filter(x => p.servi >= x).length;
  const guarnigione = (st.soldati[target] ?? 0) >= SIEGE_SOLDATI_STEP ? 1 : 0;
  const sconfitte = st.wars.filter(w => w.defender === target && w.win && w.goal !== 'distruzione' && w.q >= g.state.q - SIEGE_MORALE_YEARS).length;
  return Math.max(1, Math.min(SIEGE_FALL_WINS, 1 + mura + popolo + guarnigione - Math.min(SIEGE_MORALE_MAX, sconfitte)));
}

/** Dopo un assalto vinto in distruzione: il feudo cade? */
const falls = (g: Game, target: number, wins: number) => wins >= siegeNeed(g, target) || g.state.players[target].servi < FALL_SERVI;

/** merc: mercenari del fortino che partono con l'esercito (anche da soli) */
export function declareWar(g: Game, target: number, sent: number, scelta: WarGoal | 'campo', cat = 0, merc = 0): ActionResult & { campaign?: Campaign; joined?: boolean } {
  // "All'attacco": l'obiettivo si decide sotto le mura (Campaign.campo); intanto si marcia come per le risorse
  const campo = scelta === 'campo' && !siegesBy(ss(g), g.state.current).some(s => s.target === target);
  // contro un feudo già assediato "All'attacco" vuol dire rinforzi
  const goal: WarGoal = scelta === 'campo' ? (campo ? 'bottino' : 'distruzione') : scelta;
  const no = phaseIs(g, 'investimenti');
  if (no) return no;
  // Dinastia a vocazioni: la milizia del mercante non lascia il feudo
  const voc = vietato(g.player, 'marcia') ?? (g.player.vocazioneDal === g.state.q ? "l'esercito è nato quest'anno dalla milizia: potrà marciare dall'anno prossimo" : null);
  if (voc) return { ok: false, reason: voc };
  const st = ss(g), me = g.state.current, p = g.player;
  if (appestata(g, me)) return { ok: false, reason: FORTINO_CHIUSO };
  if (st.lastWar[me] === g.state.q) return { ok: false, reason: 'si muove guerra una sola volta l\'anno' };
  if (target === me || !g.state.players[target] || !alive(g, target)) return { ok: false, reason: 'scegliete il feudo di un altro signore' };
  const tr = treatyOf(g, me, target);
  if (tr) return { ok: false, reason: `avete un trattato di pace con ${g.state.players[target].name} fino al ${900 + tr.fino}` };
  if (alleati(st, me, target)) return { ok: false, reason: `siete alleati di ${g.state.players[target].name}: per muovergli guerra rompete prima l'alleanza` };
  if (patto(st, me, target)) return { ok: false, reason: `avete un patto di protezione con ${g.state.players[target].name}: chi protegge non assale il protetto` };
  // Dinastia: fra casate imparentate non ci si fa guerra (prima bisogna ripudiare)
  if (g.parenti(me, target)) return { ok: false, reason: `siete imparentati con ${g.state.players[target].name}: per muovergli guerra dovete prima sciogliere il matrimonio` };
  if ((st.proposte ?? []).some(x => x.from === me && x.to === target)) return { ok: false, reason: `avete proposto la pace a ${g.state.players[target].name}: attendete la sua risposta` };
  if (!Number.isInteger(merc) || merc < 0 || merc > mercsOf(g, st, me)) return { ok: false, reason: 'non avete tanti mercenari nel fortino' };
  if (!Number.isInteger(sent) || sent < 0 || sent > st.soldati[me]) return { ok: false, reason: 'non avete tanti soldati nel fortino' };
  if (sent + merc < WAR_MIN) return { ok: false, reason: `servono almeno ${WAR_MIN} uomini` };
  if (!Number.isInteger(cat) || cat < 0 || cat > catapultsOf(st, me)) return { ok: false, reason: 'non avete tanti trabucchi nel fortino' };
  if (goal !== 'bottino' && goal !== 'distruzione') return { ok: false, reason: 'scegliete risorse o distruzione' };
  if (goal === 'distruzione' && g.state.q < DESTROY_FROM_Q) return { ok: false, reason: `per la distruzione si muove guerra solo dall'anno ${900 + DESTROY_FROM_Q}` };
  if (!canSpend(p, sent * CAMPAIGN_COST)) return { ok: false, reason: 'non potete pagare la campagna' };
  const siege = siegesBy(st, me).find(s => s.target === target);
  if (siege && goal !== 'distruzione') return { ok: false, reason: 'quel feudo è già sotto il vostro assedio: mandate rinforzi per la distruzione' };
  // chi muove guerra respinge la pace che il nemico gli aveva proposto
  for (const x of (st.proposte ?? []).filter(y => y.from === target && y.to === me)) settleTreaty(g, x, false);
  p.scudi -= sent * CAMPAIGN_COST;
  st.lastWar[me] = g.state.q;
  st.soldati[me] -= sent;
  if (cat) st.catapulte![me] -= cat;
  if (merc) {
    const m = st.mercenari![me]!;
    m.n -= merc;
    if (m.n <= 0) st.mercenari![me] = null;
  }
  // l'esercito parte a fine turno: contro un confinante combatte alla chiusura dell'anno seguente, contro un feudo lontano di quello dopo
  const arrive = g.state.q + travelYears(g, me, target);
  const c: Campaign = { owner: me, target, n: sent, cat, goal, q: g.state.q, arrive, ...(merc ? { merc } : {}), ...(campo ? { campo: true } : {}) };
  (st.campagne ??= []).push(c);
  note(g, me, siege ? 'reinforce' : 'march', { target, n: sent, cat, goal: goal === 'distruzione' ? 1 : 0, arrive: 900 + arrive, merc });
  // il re che muove guerra a un grande del regno perde legittimità (non per i rinforzi a un assedio)
  if (!siege) seRe(g.state, me, LEGIT_VOCI.guerra, 'muove guerra a un grande del regno');
  // contro un protetto: il soccorso del protettore si mette in marcia (non contro i rinforzi di un assedio)
  if (siege) c.scortata = true;
  else soccorri(protCtx(g));
  return { ok: true, campaign: c, joined: !!siege };
}

/** Quota dei soldati del fortino che il signore derubato manda contro il ladro. */
export const FURTO_SOLDATI = 0.6;

/**
 * I ladri di `ladro` scoperti in un borgo di `vittima` (Gennarone Manolesta): un signore del computer mette subito in marcia
 * parte del suo fortino, per prendersi il bottino. Non lo fa se non può (milizia, trattato, alleanza, protezione, parentela,
 * peste, troppi pochi soldati o scudi, già in guerra quest'anno); chi gioca decide da sé. Ritorna gli uomini partiti.
 */
function marciaPerFurto(g: Game, ladro: number, vittima: number): number {
  const st = ss(g), p = g.state.players[vittima], q = g.state.q;
  if (!p.bot || !alive(g, vittima) || vietato(p, 'marcia') || p.vocazioneDal === q || appestata(g, vittima) || st.lastWar[vittima] === q) return 0;
  if (treatyOf(g, ladro, vittima) || alleati(st, ladro, vittima) || patto(st, vittima, ladro) || patto(st, ladro, vittima) || g.parenti(ladro, vittima)) return 0;
  if (siegesBy(st, vittima).some(s => s.target === ladro)) return 0;
  const n = INT(st.soldati[vittima] * FURTO_SOLDATI);
  if (n < WAR_MIN || !canSpend(p, n * CAMPAIGN_COST)) return 0;
  for (const x of (st.proposte ?? []).filter(y => isPair(y.from, y.to, ladro, vittima))) settleTreaty(g, x, false);
  p.scudi -= n * CAMPAIGN_COST;
  st.lastWar[vittima] = q;
  st.soldati[vittima] -= n;
  const arrive = q + travelYears(g, vittima, ladro);
  (st.campagne ??= []).push({ owner: vittima, target: ladro, n, cat: 0, goal: 'bottino', q, arrive });
  note(g, vittima, 'march', { target: ladro, n, cat: 0, goal: 0, arrive: 900 + arrive, merc: 0 });
  return n;
}

/** Quota degli uomini che muore di peste sulla via del ritorno da una città appestata. */
export const PESTE_STRADA = [0.1, 0.25] as const;
/** La città del signore `i` è appestata: dal fortino non esce nessuno, e chi l'assale torna indietro. */
const appestata = (g: Game, i: number) => pesteCitta(g.state.players[i], g.state.q);

/** Un esercito arrivato davanti a una città appestata torna a casa senza combattere, e la peste lo segue. */
function fuggiPeste(g: Game, x: { owner: number; target: number; n: number; cat: number; per?: number }, siege: boolean): void {
  const st = ss(g), lost = INT(x.n * (PESTE_STRADA[0] + (PESTE_STRADA[1] - PESTE_STRADA[0]) * roll(st)()));
  goHome(g, st, x.owner, x.n - lost, x.cat, x.target);
  const d: Dispatch = { k: 'peste', di: x.owner, a: x.target, n: x.n - lost, lost, siege };
  for (const i of new Set([x.owner, x.target, ...(x.per === undefined ? [] : [x.per])])) if (alive(g, i)) send(st, i, d);
  note(g, x.owner, 'pesteRitorno', { target: x.target, n: x.n - lost, lost });
}

/** Una battaglia d'apertura: l'esercito arrivato assale il feudo. */
function openBattle(g: Game, c: Campaign, p?: Campaign): void {
  const st = ss(g);
  // attacco comune: l'esercito dell'alleato `p`, arrivato nello stesso anno, combatte con quello di `c`
  const ally = p ? { owner: p.owner, n: p.n, cat: p.cat, merc: p.merc ?? 0 } : undefined;
  // i mercenari combattono questa battaglia e se ne vanno: l'assedio lo tengono solo i soldati
  // "All'attacco": la distruzione si decide sotto le mura (sul campo, o coi dadi dal capitano), e non prima di DESTROY_FROM_Q
  const libero = !!c.campo && g.state.q >= DESTROY_FROM_Q, e = esitoAnimato(st, c.owner, c.target, 1);
  const goal: WarGoal = !c.campo ? c.goal : !libero ? 'bottino' : e ? (e.distruzione ? 'distruzione' : 'bottino') : spia ? 'bottino' : capitanoDistrugge(g, c, p) ? 'distruzione' : 'bottino';
  const w = fight(g, c.owner, c.target, c.n, c.cat, goal, 1, c.merc ?? 0, ally, libero && !e);
  // l'esercito arrivato non è più fra le campagne: i combattenti non sono contati
  combatteRango(g, c.owner, c.n, w.attackerLost, false, false);
  if (p) combatteRango(g, p.owner, p.n, w.alleato!.lost, false, false);
  const left = c.n - w.attackerLost, catLeft = c.cat - (w.catLost ?? 0);
  const left2 = p ? p.n - w.alleato!.lost : 0, catLeft2 = p ? p.cat - w.alleato!.catLost : 0;
  // chi si arrende paga e l'esercito torna a casa: niente assedio
  if (w.presa || (goal === 'distruzione' && w.win && !w.resa && (left + left2 >= WAR_MIN || falls(g, c.target, 1)))) {
    if (w.presa || falls(g, c.target, 1)) {
      conquer(g, c.owner, c.target, w, p ? { owner: p.owner, quota: left2 / Math.max(1, left + left2) } : undefined);
      goHome(g, st, c.owner, left, catLeft, c.target);
      if (p) goHome(g, st, p.owner, left2, catLeft2, c.target);
    } else {
      // ciascuno tiene il suo campo: gli assalti degli anni seguenti si danno insieme
      (st.assedi ??= []).push({ owner: c.owner, target: c.target, n: left, cat: catLeft, last: g.state.q, wins: 1, rounds: 1 });
      if (p && left2 > 0) st.assedi.push({ owner: p.owner, target: c.target, n: left2, cat: catLeft2, last: g.state.q, wins: 1, rounds: 1 });
      w.siege = true;
    }
  } else {
    goHome(g, st, c.owner, left, catLeft, c.target);
    if (p) goHome(g, st, p.owner, left2, catLeft2, c.target);
  }
  publish(g, w);
  send(st, c.owner, { k: 'battle', war: w });
  if (p) send(st, p.owner, { k: 'battle', war: { ...perAlleato(w), anni: travelYears(g, p.owner, c.target) } });
  // la ritorsione: il mercante che l'ha pagata sa com'è andata
  if (c.per !== undefined && alive(g, c.per)) send(st, c.per, { k: 'protVendetta', by: c.owner, target: c.target, win: w.win, scudi: w.scudi });
}

/**
 * Chiusura dell'anno: tutti hanno giocato, si combatte. Prima i rinforzi
 * raggiungono gli assedi, poi gli assedi tornano all'assalto, infine gli
 * eserciti arrivati danno battaglia, nell'ordine in cui sono partiti.
 */
/** Anni di pace che attirano gente in città (saldo dei cittadini): il primo dà un punto, il secondo due. */
export const ANNI_PACE = [5, 10] as const;

/**
 * Saldo dei cittadini (peso 2): un assalto subito alla chiusura dell'anno passato fa partire gente
 * (−2 se il feudo è caduto o saccheggiato, −1 se l'ha respinto); senza assalti da ANNI_PACE anni ne arriva.
 */
export function vocePace(st: SpadeState, me: number, q: number): { voce: string; punti: number; peso: number } {
  const subiti = st.wars.filter(w => w.defender === me);
  const ora = subiti.filter(w => w.q === q - 1);
  if (ora.length) return ora.some(w => w.win) ? { voce: 'assalto perduto', punti: -2, peso: 2 } : { voce: 'assalto respinto', punti: -1, peso: 2 };
  // anni senza assalti: dall'ultimo subito, o dall'inizio della partita
  const ultimo = subiti.reduce((a, w) => Math.max(a, w.q), -1);
  const pace = q - 1 - ultimo;
  if (pace >= ANNI_PACE[1]) return { voce: `${ANNI_PACE[1]} anni di pace`, punti: 2, peso: 2 };
  if (pace >= ANNI_PACE[0]) return { voce: `${ANNI_PACE[0]} anni di pace`, punti: 1, peso: 2 };
  return { voce: 'pace', punti: 0, peso: 2 };
}

export function resolveBattles(g: Game): void {
  const st = ss(g), q = g.state.q;
  const arrived = (st.campagne ?? []).filter(c => c.arrive <= q);
  st.campagne = (st.campagne ?? []).filter(c => c.arrive > q);
  const fresh: Campaign[] = [];
  for (const c of arrived) {
    if (!alive(g, c.owner)) continue;
    if (alive(g, c.target) && appestata(g, c.target)) {
      fuggiPeste(g, c, false);
      continue;
    }
    const siege = siegesBy(st, c.owner).find(s => s.target === c.target);
    if (siege) {
      siege.n += c.n;
      siege.cat += c.cat;
      if (c.merc) siege.merc = (siege.merc ?? 0) + c.merc;
    } else if (alive(g, c.target) && truceOn(g, st, c.target)) {
      // tregua di Dio: l'esercito si ferma un anno e combatterà alla chiusura del prossimo (e il presidio del protettore lo aspetta)
      c.arrive = q + 1;
      st.campagne.push(c);
      for (const a of (st.aiuti ?? []).filter(a => a.tutela && a.to === c.target && (a.fino ?? a.arrive) === q)) a.fino = q + 1;
      send(st, c.owner, { k: 'truce', by: c.target, siege: false });
    } else fresh.push(c);
  }
  // gli assedi a una città appestata si sciolgono
  for (const s of (st.assedi ?? []).filter(x => alive(g, x.owner) && alive(g, x.target) && appestata(g, x.target))) {
    st.assedi = st.assedi!.filter(x => x !== s);
    fuggiPeste(g, s, true);
  }
  // il soccorso del protettore arrivato sotto le mura di un protetto assediato assalta il campo dell'assedio
  rompiAssedi(protCtx(g));
  for (const s of [...(st.assedi ?? [])].filter(x => x.last < q)) {
    if (!(st.assedi ?? []).includes(s) || s.last >= q || !alive(g, s.owner) || !alive(g, s.target)) continue;
    if (truceOn(g, st, s.target)) { truceRound(g, s); continue; }
    // due alleati che assediano lo stesso feudo danno l'assalto insieme
    const s2 = (st.assedi ?? []).find(x => x !== s && x.target === s.target && x.last < q && alive(g, x.owner) && alleati(st, s.owner, x.owner));
    siegeRound(g, s, s2);
  }
  const done = new Set<Campaign>();
  for (const c of fresh) {
    if (done.has(c)) continue;
    done.add(c);
    // il feudo è già caduto: l'esercito torna indietro senza combattere
    if (!alive(g, c.target)) { goHome(g, st, c.owner, c.n, c.cat, c.target); continue; }
    // attacco comune: l'esercito di un alleato arrivato nello stesso anno contro lo stesso feudo, per lo stesso scopo
    const p = fresh.find(x => !done.has(x) && x.target === c.target && x.goal === c.goal && alive(g, x.owner) && alleati(st, c.owner, x.owner));
    if (p) done.add(p);
    openBattle(g, c, p);
  }
}

/** Chiusura dell'anno, dopo le battaglie: i soldati mandati in aiuto che hanno finito il servizio tornano a casa. */
function rimandaAiuti(g: Game): void {
  const st = ss(g), q = g.state.q, finito = (a: Aiuto) => (a.fino ?? a.arrive) <= q;
  for (const a of (st.aiuti ?? []).filter(finito)) if (alive(g, a.owner)) goHome(g, st, a.owner, a.n, 0, a.to);
  st.aiuti = (st.aiuti ?? []).filter(a => !finito(a));
}

/** Tregua di Dio sull'assedio: niente assalto, ma il campo si ammala come sempre. */
function truceRound(g: Game, s: Siege): void {
  const st = ss(g);
  s.last = g.state.q;
  s.n -= INT(s.n * SIEGE_ATTRITION * (0.5 + 0.5 * roll(st)()));
  send(st, s.owner, { k: 'truce', by: s.target, siege: true });
  if (s.n < WAR_MIN) {
    st.assedi = (st.assedi ?? []).filter(x => x !== s);
    goHome(g, st, s.owner, s.n, s.cat, s.target);
    send(st, s.target, { k: 'lifted', by: s.owner });
  }
}

/** Un nuovo assalto dell'assedio, alla chiusura dell'anno. */
function siegeRound(g: Game, s: Siege, s2?: Siege): void {
  const st = ss(g);
  // s2: l'assedio di un alleato sullo stesso feudo, che dà l'assalto insieme
  for (const x of s2 ? [s, s2] : [s]) {
    x.rounds += 1;
    x.last = g.state.q;
  }
  // il campo si ammala: l'assedio logora anche chi lo pone
  s.n -= INT(s.n * SIEGE_ATTRITION * (0.5 + 0.5 * roll(st)()));
  if (s2) s2.n -= INT(s2.n * SIEGE_ATTRITION * (0.5 + 0.5 * roll(st)()));
  const w = fight(g, s.owner, s.target, s.n, s.cat, 'distruzione', s.rounds, s.merc ?? 0, s2 ? { owner: s2.owner, n: s2.n, cat: s2.cat, merc: s2.merc ?? 0 } : undefined);
  s.merc = undefined;
  combatteRango(g, s.owner, s.n, w.attackerLost, false);
  if (s2) combatteRango(g, s2.owner, s2.n, w.alleato!.lost, false);
  s.n -= w.attackerLost;
  s.cat -= w.catLost ?? 0;
  if (s2) {
    s2.merc = undefined;
    s2.n -= w.alleato!.lost;
    s2.cat -= w.alleato!.catLost;
  }
  if (w.win) {
    s.wins += 1;
    if (s2) s2.wins += 1;
  }
  const camps = s2 ? [s, s2] : [s], tot = s.n + (s2?.n ?? 0);
  const leave = () => {
    st.assedi = (st.assedi ?? []).filter(x => !camps.includes(x));
    for (const x of camps) goHome(g, st, x.owner, x.n, x.cat, x.target);
  };
  if (w.resa) leave();
  else if (w.win && (w.presa || falls(g, s.target, Math.max(s.wins, s2?.wins ?? 0)))) {
    st.assedi = (st.assedi ?? []).filter(x => !camps.includes(x));
    conquer(g, s.owner, s.target, w, s2 ? { owner: s2.owner, quota: s2.n / Math.max(1, tot) } : undefined);
    leave();
  } else if (tot < WAR_MIN) {
    // troppo pochi per restare: si torna a casa
    leave();
  } else {
    w.siege = true;
  }
  publish(g, w);
  send(st, s.owner, { k: 'siege', war: w });
  if (s2) send(st, s2.owner, { k: 'siege', war: perAlleato(w) });
}

/** L'assediante toglie l'assedio: l'esercito si rimette in marcia. */
export function liftSiege(g: Game, target: number): ActionResult {
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current;
  const s = siegesBy(st, me).find(x => x.target === target);
  if (!s) return { ok: false, reason: 'non assediate quel feudo' };
  st.assedi = st.assedi!.filter(x => x !== s);
  goHome(g, st, me, s.n, s.cat, target);
  send(st, target, { k: 'lifted', by: me });
  note(g, me, 'lift', { target, n: s.n });
  return { ok: true };
}

/** Prezzo della pace per l'assedio posto da `owner` al feudo di `target`. */
export const peacePrice = (s: Siege) => s.n * PEACE_PER_SOLDIER;

/** Si può proporre la pace a chi ci assedia? (null: sì, altrimenti il motivo) */
export function peaceBlock(g: Game, s: Siege): string | null {
  if (s.offerta) return `la vostra proposta attende la risposta di ${g.state.players[s.owner].name}`;
  if (s.rifiuto === g.state.q) return "la vostra proposta è stata respinta: se ne potrà fare un'altra l'anno prossimo";
  return null;
}

/**
 * L'assediato propone la pace al prezzo di oggi; paga solo se l'assediante
 * accetta. Un signore del computer risponde subito, un giocatore nel suo turno.
 */
export function offerPeace(g: Game, owner: number): ActionResult & { answered?: boolean; accepted?: boolean; price?: number } {
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current, p = g.player;
  const s = siegesOn(st, me).find(x => x.owner === owner);
  if (!s) return { ok: false, reason: 'quel signore non vi assedia' };
  const block = peaceBlock(g, s);
  if (block) return { ok: false, reason: block };
  const price = peacePrice(s);
  if (!canSpend(p, price)) return { ok: false, reason: `servono ${price} scudi` };
  s.offerta = { q: g.state.q, price };
  note(g, me, 'peaceOffer', { attacker: owner, scudi: price });
  const bot = g.state.players[owner].bot;
  if (!bot) return { ok: true, answered: false, price };
  settlePeace(g, s, botAcceptsPeace(g, s, bot, roll(st)));
  return { ok: true, answered: true, accepted: !(st.assedi ?? []).includes(s), price };
}

/** L'assediante (il signore di turno) risponde alla proposta di pace di `target`. */
export function answerPeace(g: Game, target: number, accept: boolean): ActionResult & { paid?: boolean } {
  const st = ss(g), me = g.state.current;
  const s = siegesBy(st, me).find(x => x.target === target && x.offerta);
  if (!s) return { ok: false, reason: 'nessuna proposta di pace da quel feudo' };
  settlePeace(g, s, accept);
  return { ok: true, paid: !(st.assedi ?? []).includes(s) };
}

/** Pace accettata: l'assediato paga (se ancora può) e l'assedio finisce. Respinta: l'assedio continua. */
function settlePeace(g: Game, s: Siege, accept: boolean): void {
  const st = ss(g), d = g.state.players[s.target];
  const price = s.offerta!.price;
  s.offerta = undefined;
  if (accept && canSpend(d, price)) {
    d.scudi -= price;
    g.state.players[s.owner].scudi += price;
    st.assedi = (st.assedi ?? []).filter(x => x !== s);
    goHome(g, st, s.owner, s.n, s.cat, s.target);
    send(st, s.target, { k: 'peaceAnswer', by: s.owner, ok: true, scudi: price });
    note(g, s.target, 'peace', { attacker: s.owner, scudi: price });
    note(g, s.owner, 'peaceAccepted', { target: s.target, scudi: price });
    return;
  }
  // respinta, o accettata quando l'assediato non ha più di che pagare
  s.rifiuto = g.state.q;
  send(st, s.target, { k: 'peaceAnswer', by: s.owner, ok: false, scudi: price });
  note(g, s.target, 'peaceRefused', { attacker: s.owner, scudi: price });
}

// ---------------------------------------------------------------- trattati di pace

/** Durata dei trattati di pace, in anni (compreso quello in cui si firmano). */
export const TRATTATO_MIN = 2;
export const TRATTATO_MAX = 5;
/** Dono minimo che ripara un'offesa non vendicata, se il bottino è stato poco. */
export const RIPARAZIONE_MIN = 1000;

/** Un trattato di pace fra `a` e `b`, dall'anno `dal` all'anno `fino` compreso. */
export interface Trattato { a: number; b: number; dal: number; fino: number }
/** Una proposta di pace, con il dono già uscito dalle casse di chi propone. */
export interface PropostaTrattato { from: number; to: number; anni: number; dono: number; q: number }

const isPair = (x: number, y: number, i: number, j: number) => (x === i && y === j) || (x === j && y === i);
/** Il trattato in vigore fra i e j, se c'è. */
export const treatyOf = (g: Game, i: number, j: number) => (ss(g).trattati ?? []).find(t => isPair(t.a, t.b, i, j) && t.fino >= g.state.q);
/** Trattati in vigore del signore i. */
export const treatiesOf = (g: Game, i: number) => (ss(g).trattati ?? []).filter(t => (t.a === i || t.b === i) && t.fino >= g.state.q);
/** Proposte di pace in attesa fra i e j (in un senso o nell'altro). */
export const treatyOfferBetween = (st: SpadeState, i: number, j: number) => (st.proposte ?? []).find(x => isPair(x.from, x.to, i, j));
export const treatyOffersTo = (st: SpadeState, i: number) => (st.proposte ?? []).filter(x => x.to === i);
export const treatyOffersBy = (st: SpadeState, i: number) => (st.proposte ?? []).filter(x => x.from === i);

/** Assalti aperti da `a` contro `b` (un assedio conta una volta) e il bottino che ne ha portato via. */
function offese(st: SpadeState, a: number, b: number): { n: number; bottino: number } {
  // nell'attacco comune l'offesa è di tutti e due gli assalitori, ciascuno con il suo bottino
  const ws = st.wars.filter(w => w.defender === b && (w.attacker === a || w.alleato?.owner === a)).map(w => (w.attacker === a ? w : perAlleato(w)));
  return { n: ws.filter(w => (w.round ?? 1) === 1).length, bottino: ws.reduce((s, w) => s + w.scudi + INT(w.grano * 0.03), 0) };
}

/**
 * Il conto delle offese visto da `i` verso `j`: quanti assalti di `j` sono
 * rimasti senza risposta (positivo: `i` cerca vendetta; negativo: è `j` a
 * cercarla; zero: conti pari, nessuno ha assalito o il colpo è stato reso).
 * `bottino`: quanto gli assalti di `j` hanno portato via a `i`, se il conto è a suo sfavore.
 */
export function feud(g: Game, i: number, j: number): { conto: number; da: number; a: number; bottino: number } {
  const st = ss(g), da = offese(st, j, i), a = offese(st, i, j);
  // Dinastia: un ripudio subito è un'offesa in più da vendicare (e una fatta, per chi ha ripudiato)
  if (g.casusBelli(i, j)) da.n += 1;
  if (g.casusBelli(j, i)) a.n += 1;
  const conto = da.n - a.n;
  return { conto, da: da.n, a: a.n, bottino: conto > 0 ? Math.max(0, da.bottino - a.bottino) : 0 };
}

/** Dono che ripara le offese non vendicate di `j` verso `i` (0 a conti pari). */
export const reparation = (g: Game, i: number, j: number) => {
  const f = feud(g, i, j);
  return f.conto > 0 ? Math.max(RIPARAZIONE_MIN * f.conto, f.bottino) : 0;
};

/** Si può proporre la pace a `target`? (null: sì, altrimenti il motivo) */
/** Una proposta fatta nell'anno `q`: di pace o d'alleanza. */
export interface Chiesta { from: number; to: number; k: 'pace' | 'alleanza'; q: number }

/** Le proposte fatte quest'anno dal signore `me`. */
export const chiesteAnno = (g: Game, me = g.state.current) => (ss(g).chieste ?? []).filter(x => x.from === me && x.q === g.state.q);

/** Si annota la proposta dell'anno (quelle degli anni passati si dimenticano). */
function segnaChiesta(g: Game, to: number, k: Chiesta['k']): void {
  const st = ss(g), q = g.state.q;
  st.chieste = [...(st.chieste ?? []).filter(x => x.q >= q), { from: g.state.current, to, k, q }];
}

/** Una proposta di pace e una d'alleanza l'anno, e non entrambe allo stesso signore. */
function chiestaBlock(g: Game, target: number, k: Chiesta['k'], me: number): string | null {
  const ps = g.state.players, anno = chiesteAnno(g, me);
  const same = anno.find(x => x.k === k);
  if (same) return `quest'anno avete già proposto ${k === 'pace' ? 'la pace' : "l'alleanza"} a ${ps[same.to].name}: se ne propone una l'anno`;
  const other = anno.find(x => x.to === target);
  if (other) return `quest'anno avete già proposto ${other.k === 'pace' ? 'la pace' : "l'alleanza"} a ${ps[target].name}: il resto l'anno prossimo`;
  return null;
}

export function treatyBlock(g: Game, target: number): string | null {
  const st = ss(g), me = g.state.current, ps = g.state.players;
  if (target === me || !ps[target] || !alive(g, target)) return 'scegliete il feudo di un altro signore';
  const t = treatyOf(g, me, target);
  if (t) return `siete già in pace con ${ps[target].name} fino al ${900 + t.fino}`;
  if (alleati(st, me, target)) return `siete alleati di ${ps[target].name}: l'alleanza vale già come pace`;
  const x = treatyOfferBetween(st, me, target);
  if (x) return x.from === me ? `la vostra proposta attende la risposta di ${ps[target].name}` : `${ps[target].name} vi ha già proposto la pace: rispondetegli`;
  if ((st.assedi ?? []).some(s => isPair(s.owner, s.target, me, target))) return "c'è un assedio fra voi: la pace si tratta al campo dell'assedio";
  return chiestaBlock(g, target, 'pace', me);
}

/**
 * Propone a `target` un trattato di `anni` anni, con un dono in scudi che esce
 * subito dalle casse (e torna se la proposta è respinta). Chi la riceve
 * risponde nel suo turno, anche un signore del computer: la risposta arriva con un dispaccio.
 */
export function proposeTreaty(g: Game, target: number, anni: number, dono: number): ActionResult & { answered?: boolean; accepted?: boolean } {
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no) return no;
  const block = treatyBlock(g, target);
  if (block) return { ok: false, reason: block };
  if (!Number.isInteger(anni) || anni < TRATTATO_MIN || anni > TRATTATO_MAX) return { ok: false, reason: `un trattato dura da ${TRATTATO_MIN} a ${TRATTATO_MAX} anni` };
  const st = ss(g), me = g.state.current, p = g.player;
  if (!Number.isInteger(dono) || dono < 0) return { ok: false, reason: 'dono non valido' };
  if (dono > Math.max(0, p.scudi)) return { ok: false, reason: 'si dona solo il denaro che si possiede' };
  p.scudi -= dono;
  segnaChiesta(g, target, 'pace');
  const x: PropostaTrattato = { from: me, to: target, anni, dono, q: g.state.q };
  (st.proposte ??= []).push(x);
  note(g, me, 'treatyOffer', { target, anni, dono });
  // anche un signore del computer risponde nel suo turno: la risposta arriva con un dispaccio
  return { ok: true, answered: false };
}

/** Il signore di turno risponde alla proposta di pace di `from`. */
export function answerTreaty(g: Game, from: number, accept: boolean): ActionResult & { fino?: number } {
  const st = ss(g), me = g.state.current;
  const x = (st.proposte ?? []).find(y => y.from === from && y.to === me);
  if (!x) return { ok: false, reason: 'nessuna proposta di pace da quel signore' };
  settleTreaty(g, x, accept);
  const t = accept ? treatyOf(g, me, from) : undefined;
  return { ok: true, ...(t ? { fino: t.fino } : {}) };
}

/**
 * Pace accettata: il dono passa a chi l'accetta, il trattato vale per `anni`
 * anni da quest'anno, e gli eserciti in marcia fra i due tornano indietro.
 * Respinta: il dono torna a chi l'ha offerto.
 */
function settleTreaty(g: Game, x: PropostaTrattato, accept: boolean): void {
  const st = ss(g), ps = g.state.players, q = g.state.q;
  st.proposte = (st.proposte ?? []).filter(y => y !== x);
  if (!accept || !alive(g, x.to)) {
    ps[x.from].scudi += x.dono;
    send(st, x.from, { k: 'treatyAnswer', by: x.to, ok: false, anni: x.anni, dono: x.dono });
    note(g, x.from, 'treatyRefused', { target: x.to, dono: x.dono });
    return;
  }
  ps[x.to].scudi += x.dono;
  const fino = q + x.anni - 1;
  (st.trattati ??= []).push({ a: x.from, b: x.to, dal: q, fino });
  for (const c of (st.campagne ?? []).filter(k => isPair(k.owner, k.target, x.from, x.to))) {
    const anni = Math.max(1, q - c.q);
    (st.marcia ??= []).push({ owner: c.owner, n: c.n, cat: c.cat, back: q + 1 + Math.max(0, q - c.q), anni, from: c.target });
    send(st, c.owner, { k: 'treatyRecall', target: c.target, n: c.n });
  }
  st.campagne = (st.campagne ?? []).filter(k => !isPair(k.owner, k.target, x.from, x.to));
  // un traditore mandato contro il nuovo alleato non ha più nulla da fare
  st.traditori = (st.traditori ?? []).filter(t => !isPair(t.owner, t.target, x.from, x.to));
  send(st, x.from, { k: 'treatyAnswer', by: x.to, ok: true, anni: x.anni, dono: x.dono, fino });
  note(g, x.from, 'treaty', { other: x.to, fino: 900 + fino, dono: x.dono, gave: 1 });
  note(g, x.to, 'treaty', { other: x.from, fino: 900 + fino, dono: x.dono, gave: 0 });
}

/** Il feudo di `i` è caduto: i suoi trattati e le proposte di pace, sue e a lui, non valgono più; i doni tornano a chi li offriva. */
function sciogliTrattati(g: Game, i: number): void {
  const st = ss(g);
  for (const x of (st.proposte ?? []).filter(y => y.from === i || y.to === i)) g.state.players[x.from].scudi += x.dono;
  st.proposte = (st.proposte ?? []).filter(y => y.from !== i && y.to !== i);
  st.trattati = (st.trattati ?? []).filter(t => t.a !== i && t.b !== i);
}

/**
 * Risposta di un signore del computer. Chi è stato assalito senza rendere il
 * colpo vuole vendetta: accetta solo un dono che ripari. A conti pari la pace
 * piace a tutti, tanto più con chi è forte; chi ha l'esercito in marcia contro
 * chi propone torna indietro solo se il dono vale il bottino, e il capofila
 * che corre troppo avanti non si lascia in pace per poco.
 */
function botAcceptsTreaty(g: Game, x: PropostaTrattato, level: string, rnd: () => number): boolean {
  const st = ss(g), me = x.to, ps = g.state.players;
  const f = feud(g, me, x.from), loot = lootOf(g, ps[x.from]);
  if (f.conto > 0) return level === 'facile' ? x.dono > 0 && rnd() < 0.5 : x.dono >= reparation(g, me, x.from);
  if (level === 'facile') return rnd() < 0.7;
  if (campaignsBy(st, me).some(c => c.target === x.from)) return x.dono >= loot * (level === 'difficile' ? 0.8 : 0.5);
  if (wealthIndex(ps[x.from]) > wealthIndex(ps[me]) * RIVAL_LEAD) return x.dono >= loot * 0.5;
  // chi propone e ha subito un'offesa senza renderla perdona: un buon affare
  if (f.conto < 0) return true;
  const strong = guessSoldiers(g, me, x.from) >= st.soldati[me] * 0.8;
  return level === 'medio' ? strong || x.dono > 0 || rnd() < 0.6 : strong || x.dono >= loot * 0.2;
}

/**
 * Inizio del turno: le proposte rimaste senza risposta decadono (il dono
 * torna), i trattati scaduti l'anno scorso si annunciano a entrambi.
 */
function treatyTurn(g: Game): void {
  const st = ss(g), me = g.state.current, q = g.state.q;
  // nei salvataggi vecchi le proposte e i trattati dei feudi caduti restavano
  g.state.players.forEach((p, i) => { if (p.caduto !== undefined) sciogliTrattati(g, i); });
  for (const x of treatyOffersBy(st, me).filter(y => y.q < q)) {
    g.player.scudi += x.dono;
    st.proposte = (st.proposte ?? []).filter(y => y !== x);
    st.inbox.push({ k: 'treatyAnswer', by: x.to, ok: false, anni: x.anni, dono: x.dono, scaduta: true });
  }
  for (const t of (st.trattati ?? []).filter(k => (k.a === me || k.b === me) && k.fino === q - 1)) st.inbox.push({ k: 'treatyEnd', with: t.a === me ? t.b : t.a });
  st.trattati = (st.trattati ?? []).filter(t => t.fino >= q - 1);
}

/** Signori del computer: con un esercito più forte in arrivo, il medio e il difficile propongono la pace, se non cercano vendetta. */
function botTreaty(c: BotCtx): void {
  const { g, level, log } = c;
  if (level === 'facile') return;
  const st = ss(g), me = g.state.current, p = g.player;
  // solo gli eserciti che arrivano quest'anno, come per un giocatore
  for (const foe of [...new Set(nemiciInArrivo(g, me).map(k => k.owner))]) {
    if (treatyBlock(g, foe) || feud(g, me, foe).conto > 0) continue;
    // quanti soldati porta lo dice la voce, come al giocatore
    const force = nemiciInArrivo(g, me).filter(k => k.owner === foe).reduce((a, k) => a + stimaNemici(k), 0);
    if (defenseOf(p, st.soldati[me], st.mura[me]) >= force * 1.2) continue;
    const dono = Math.floor(Math.min(Math.max(0, p.scudi) * 0.4, lootOf(g, p) * 0.8) / 50) * 50;
    const r = proposeTreaty(g, foe, 3, dono);
    if (r.ok) log.push(`propone la pace a ${g.state.players[foe].name} per 3 anni${dono ? ` con un dono di ${dono} scudi` : ''}${r.answered ? (r.accepted ? ': accettata' : ': respinta') : ''}`);
  }
}

/**
 * Il signore del computer `to` risponde, con il suo giudizio, alle proposte di pace e d'alleanza che ha ricevuto
 * (lo fa a inizio turno; serve anche ai provini). Restituisce le risposte, per chi le propose.
 */
export function botRisponde(g: Game, to: number): { from: number; k: 'pace' | 'alleanza'; ok: boolean }[] {
  const st = ss(g), level = g.state.players[to].bot ?? 'medio', out: { from: number; k: 'pace' | 'alleanza'; ok: boolean }[] = [];
  for (const x of treatyOffersTo(st, to)) {
    const ok = botAcceptsTreaty(g, x, level, roll(st));
    settleTreaty(g, x, ok);
    out.push({ from: x.from, k: 'pace', ok });
  }
  for (const x of allianceOffersTo(st, to)) {
    const ok = botAcceptsAlliance(g, x, level, roll(st));
    settleAlliance(g, x, ok);
    out.push({ from: x.from, k: 'alleanza', ok });
  }
  return out;
}

/** Signori del computer: una proposta di pace ricevuta da un giocatore (rimasta in sospeso) ha subito risposta. */
function botAnswerTreaties(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  for (const x of treatyOffersTo(ss(g), g.state.current)) {
    const yes = botAcceptsTreaty(g, x, level, rnd);
    settleTreaty(g, x, yes);
    log.push(yes ? `accetta la pace di ${g.state.players[x.from].name}` : `respinge la pace di ${g.state.players[x.from].name}`);
  }
}

// ---------------------------------------------------------------- alleanze

/**
 * Alleanze fra due signori (un solo alleato per volta), finché uno dei due non la rompe, senza costi.
 * - Gli alleati non si fanno guerra (l'alleanza vale come pace).
 * - Attacco comune: gli eserciti dei due alleati che arrivano alla fine dello stesso anno contro lo stesso
 *   feudo, per lo stesso scopo, combattono insieme (resolveBattles); perdite e bottino si dividono in
 *   proporzione ai soldati. Per il morale del nemico è una sola sconfitta.
 * - Aiuto in difesa: un signore chiede all'alleato i volontari che quello può arruolare quest'anno;
 *   l'alleato li arruola e paga le armi, chi chiede paga il soldo. Arrivano subito da un confinante,
 *   l'anno dopo da un feudo lontano, difendono il feudo alla chiusura di quell'anno e poi tornano a casa.
 *   Un mercante (Dinastia a vocazioni) non manda la milizia: manda scudi.
 * - A turno: chi ha ricevuto aiuto non può chiederne ancora finché l'alleato non è stato aiutato a sua volta.
 * - Rompere l'alleanza: i soldati mandati in aiuto e gli eserciti dell'attacco comune ancora in viaggio
 *   tornano indietro.
 */
export interface Alleanza {
  a: number;
  b: number;
  /** anno (q) della firma */
  dal: number;
  /** l'ultimo dei due che ha ricevuto aiuto in difesa (assente: nessuno ancora); non può chiederne finché non tocca all'altro */
  aiutato?: number;
}
export interface PropostaAlleanza { from: number; to: number; q: number }
/** `from` chiede a `to` `n` soldati (o il loro valore in scudi, se `to` è un mercante) */
export interface RichiestaAiuto { from: number; to: number; n: number; q: number }
/**
 * soldati di `owner` in difesa del feudo `to`: arrivano alla chiusura dell'anno `arrive` e combattono le battaglie fino a
 * quella dell'anno `fino` (assente: solo quella dell'arrivo), poi tornano. `tutela`: il presidio di un protettore.
 */
export interface Aiuto { owner: number; to: number; n: number; arrive: number; fino?: number; tutela?: true }

/** Scudi che un mercante manda per ogni soldato chiesto: armi, soldo e un compenso per i mercenari. */
export const AIUTO_SCUDI = 10;

export const allianceOf = (st: SpadeState, i: number) => (st.alleanze ?? []).find(x => x.a === i || x.b === i);
/** L'alleato del signore `i`, o null. */
export const allyOf = (st: SpadeState, i: number): number | null => {
  const x = allianceOf(st, i);
  return x ? (x.a === i ? x.b : x.a) : null;
};
export const alleati = (st: SpadeState, i: number, j: number) => i !== j && allyOf(st, i) === j;
export const allianceOfferBetween = (st: SpadeState, i: number, j: number) => (st.proposteAlleanza ?? []).find(x => isPair(x.from, x.to, i, j));
export const allianceOffersTo = (st: SpadeState, i: number) => (st.proposteAlleanza ?? []).filter(x => x.to === i);
export const aidRequestsTo = (st: SpadeState, i: number) => (st.richieste ?? []).filter(x => x.to === i);
export const aidRequestBy = (st: SpadeState, i: number) => (st.richieste ?? []).find(x => x.from === i);
/** Aiuti in arrivo (o già arrivati) in difesa del feudo `i`. */
export const aidFor = (st: SpadeState, i: number) => (st.aiuti ?? []).filter(a => a.to === i);

/** Il signore manda scudi invece di soldati: la milizia di un mercante non lascia il feudo. */
const mandaScudi = (g: Game, i: number) => !!vietato(g.state.players[i], 'marcia');

/** Quanto può dare l'alleato `i` quest'anno: i volontari che può arruolare (e pagare), o il loro valore in scudi. */
export function aidRoom(g: Game, i: number): { soldati: number; scudi: number } {
  const p = g.state.players[i], room = recruitRoom(g, i);
  if (mandaScudi(g, i)) return { soldati: 0, scudi: Math.max(0, Math.min(room * AIUTO_SCUDI, Math.floor(p.scudi))) };
  if (appestata(g, i)) return { soldati: 0, scudi: 0 };
  return { soldati: Math.max(0, Math.min(room, Math.floor((p.scudi + p.credito) / RECRUIT_COST))), scudi: 0 };
}

/** Perché `me` non può chiedere aiuto ora (null: può). */
export function aidBlock(g: Game, me = g.state.current): string | null {
  const st = ss(g), x = allianceOf(st, me);
  if (!x) return 'non avete alleati';
  const ally = allyOf(st, me)!, ps = g.state.players;
  if (aidRequestBy(st, me)) return `avete già chiesto aiuto a ${ps[ally].name}: attendete la risposta`;
  if (x.aiutato === me) return `avete già ricevuto aiuto: ora tocca a ${ps[ally].name} essere aiutato, prima di poterlo chiedere di nuovo`;
  return null;
}

/** Perché `me` non può proporre l'alleanza a `target` (null: può). */
export function allianceBlock(g: Game, target: number, me = g.state.current): string | null {
  const st = ss(g), ps = g.state.players;
  if (target === me || !ps[target] || !alive(g, target)) return 'scegliete il feudo di un altro signore';
  // Dinastia a vocazioni: il mercante non stringe alleanze, chiede protezione
  const voc = vietato(ps[me], 'alleanza');
  if (voc) return voc;
  if (vietato(ps[target], 'alleanza')) return `${ps[target].name} è un signore mercante: non stringe alleanze`;
  if (alleati(st, me, target)) return `siete già alleati di ${ps[target].name}`;
  if (allyOf(st, me) !== null) return `avete già un alleato, ${ps[allyOf(st, me)!].name}: per allearvi con altri rompete prima l'alleanza`;
  if (allyOf(st, target) !== null) return `${ps[target].name} ha già un alleato`;
  const x = allianceOfferBetween(st, me, target);
  if (x) return x.from === me ? `la vostra proposta attende la risposta di ${ps[target].name}` : `${ps[target].name} vi ha già proposto l'alleanza: rispondetegli`;
  if ((st.proposteAlleanza ?? []).some(y => y.from === me)) return 'avete già proposto un\'alleanza: attendete la risposta';
  if ((st.assedi ?? []).some(s => isPair(s.owner, s.target, me, target)) || (st.campagne ?? []).some(c => isPair(c.owner, c.target, me, target))) return 'siete in guerra: prima fate la pace';
  return chiestaBlock(g, target, 'alleanza', me);
}

/** Propone l'alleanza a `target`, che risponde nel suo turno (anche un signore del computer): la risposta arriva con un dispaccio. */
export function proposeAlliance(g: Game, target: number): ActionResult & { answered?: boolean; accepted?: boolean } {
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no) return no;
  const block = allianceBlock(g, target);
  if (block) return { ok: false, reason: block };
  const st = ss(g), me = g.state.current;
  const x: PropostaAlleanza = { from: me, to: target, q: g.state.q };
  segnaChiesta(g, target, 'alleanza');
  (st.proposteAlleanza ??= []).push(x);
  // anche un signore del computer risponde nel suo turno: la risposta arriva con un dispaccio
  return { ok: true, answered: false };
}

/** Il signore di turno risponde alla proposta d'alleanza di `from`. */
export function answerAlliance(g: Game, from: number, accept: boolean): ActionResult {
  const st = ss(g), me = g.state.current;
  const x = (st.proposteAlleanza ?? []).find(y => y.from === from && y.to === me);
  if (!x) return { ok: false, reason: 'nessuna proposta d\'alleanza da quel signore' };
  if (accept && allyOf(st, me) !== null) return { ok: false, reason: 'avete già un alleato' };
  settleAlliance(g, x, accept);
  return { ok: true };
}

/** Alleanza firmata (gli eserciti in marcia fra i due tornano indietro, come per la pace) o respinta. */
function settleAlliance(g: Game, x: PropostaAlleanza, accept: boolean): void {
  const st = ss(g), q = g.state.q;
  st.proposteAlleanza = (st.proposteAlleanza ?? []).filter(y => y !== x);
  const ok = accept && alive(g, x.to) && alive(g, x.from) && allyOf(st, x.from) === null && allyOf(st, x.to) === null
    && !vietato(g.state.players[x.from], 'alleanza') && !vietato(g.state.players[x.to], 'alleanza');
  send(st, x.from, { k: 'allianceAnswer', by: x.to, ok });
  if (!ok) {
    note(g, x.from, 'allianceRefused', { target: x.to });
    return;
  }
  (st.alleanze ??= []).push({ a: x.from, b: x.to, dal: q });
  // le altre proposte d'alleanza dei due decadono
  st.proposteAlleanza = st.proposteAlleanza.filter(y => ![x.from, x.to].includes(y.from) && ![x.from, x.to].includes(y.to));
  for (const c of (st.campagne ?? []).filter(k => isPair(k.owner, k.target, x.from, x.to))) {
    (st.marcia ??= []).push({ owner: c.owner, n: c.n, cat: c.cat, back: q + 1 + Math.max(0, q - c.q), anni: Math.max(1, q - c.q), from: c.target });
    send(st, c.owner, { k: 'treatyRecall', target: c.target, n: c.n });
  }
  st.campagne = (st.campagne ?? []).filter(k => !isPair(k.owner, k.target, x.from, x.to));
  st.traditori = (st.traditori ?? []).filter(t => !isPair(t.owner, t.target, x.from, x.to));
  note(g, x.from, 'alliance', { other: x.to });
  note(g, x.to, 'alliance', { other: x.from });
}

/**
 * Rompe l'alleanza del signore di turno: si torna come prima. I soldati mandati in aiuto (in viaggio o sul
 * posto) e gli eserciti dell'attacco comune ancora in marcia tornano indietro. Ritorna quanti soldati tornano.
 */
export function breakAlliance(g: Game): ActionResult & { tornano?: number } {
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current, other = allyOf(st, me);
  if (other === null) return { ok: false, reason: 'non avete alleati' };
  const tornano = chiudiAlleanza(g, me, other);
  send(st, other, { k: 'allianceEnd', by: me, tornano });
  note(g, me, 'allianceEnd', { other, broke: 1 });
  note(g, other, 'allianceEnd', { other: me, broke: 0 });
  return { ok: true, tornano };
}

/** Un fellone scoperto: pace e alleanza fra `mandante` e `vittima` sono rotte. Le cronache non dicono il perché. */
function rompeAccordo(g: Game, mandante: number, vittima: number): void {
  const st = ss(g), alleanza = alleati(st, mandante, vittima), tornano = alleanza ? chiudiAlleanza(g, mandante, vittima) : 0;
  st.trattati = (st.trattati ?? []).filter(t => !isPair(t.a, t.b, mandante, vittima));
  send(st, mandante, { k: 'pattoTradito', by: vittima, alleanza, tornano });
  note(g, vittima, 'pattoRotto', { other: mandante, alleanza: alleanza ? 1 : 0 });
}

/** Scioglie l'alleanza fra `a` e `b`; i soldati in viaggio per l'alleanza tornano indietro. */
function chiudiAlleanza(g: Game, a: number, b: number): number {
  const st = ss(g), q = g.state.q;
  st.alleanze = (st.alleanze ?? []).filter(x => !isPair(x.a, x.b, a, b));
  st.richieste = (st.richieste ?? []).filter(x => !isPair(x.from, x.to, a, b));
  let tornano = 0;
  // gli aiuti dell'uno all'altro tornano a casa
  for (const x of (st.aiuti ?? []).filter(y => isPair(y.owner, y.to, a, b))) {
    (st.marcia ??= []).push({ owner: x.owner, n: x.n, back: q + 1, anni: 1, from: x.to });
    tornano += x.n;
  }
  st.aiuti = (st.aiuti ?? []).filter(y => !isPair(y.owner, y.to, a, b));
  // gli eserciti dell'attacco comune: i due marciano contro lo stesso feudo e arriverebbero insieme
  const comuni = (st.campagne ?? []).filter(c => (c.owner === a || c.owner === b)
    && (st.campagne ?? []).some(k => k !== c && k.owner === (c.owner === a ? b : a) && k.target === c.target && k.arrive === c.arrive));
  for (const c of comuni) {
    (st.marcia ??= []).push({ owner: c.owner, n: c.n, cat: c.cat, back: q + 1 + Math.max(0, q - c.q), anni: Math.max(1, q - c.q), from: c.target });
    if (c.owner !== g.state.current) send(st, c.owner, { k: 'treatyRecall', target: c.target, n: c.n });
    tornano += c.n;
  }
  st.campagne = (st.campagne ?? []).filter(c => !comuni.includes(c));
  return tornano;
}

/** Un feudo è caduto o il suo signore è uscito: le sue alleanze si sciolgono. */
function sciogliAlleanze(g: Game, i: number): void {
  const st = ss(g), other = allyOf(st, i);
  if (other !== null) chiudiAlleanza(g, i, other);
  st.proposteAlleanza = (st.proposteAlleanza ?? []).filter(x => x.from !== i && x.to !== i);
}

/**
 * Il signore di turno chiede aiuto in difesa all'alleato: `n` soldati (o, a un mercante, il loro valore in
 * scudi). Un signore del computer risponde subito, un giocatore nel suo turno.
 */
export function requestAid(g: Game, n: number): ActionResult & { answered?: boolean; accepted?: boolean; sent?: number; scudi?: number; arrive?: number } {
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no) return no;
  const block = aidBlock(g);
  if (block) return { ok: false, reason: block };
  if (!isCount(n)) return { ok: false, reason: 'numero non valido' };
  const st = ss(g), me = g.state.current, ally = allyOf(st, me)!;
  const room = aidRoom(g, ally);
  const max = mandaScudi(g, ally) ? Math.floor(room.scudi / AIUTO_SCUDI) : room.soldati;
  if (n > max) return { ok: false, reason: max > 0 ? `${g.state.players[ally].name} può darvi al più ${max} soldati quest'anno` : `${g.state.players[ally].name} quest'anno non ha uomini da mandarvi` };
  // l'aiuto in difesa fa parte dell'alleanza: non serve il consenso dell'alleato, arriva subito
  const r = settleAid(g, { from: me, to: ally, n, q: g.state.q }, true, true);
  return { ok: true, answered: true, accepted: r.ok, sent: r.n, scudi: r.scudi, arrive: r.arrive };
}

/** Il signore di turno risponde alla richiesta d'aiuto del suo alleato `from`. */
export function answerAid(g: Game, from: number, accept: boolean): ActionResult & { sent?: number; scudi?: number; arrive?: number } {
  const st = ss(g), me = g.state.current;
  const x = (st.richieste ?? []).find(y => y.from === from && y.to === me);
  if (!x) return { ok: false, reason: 'nessuna richiesta d\'aiuto da quel signore' };
  const r = settleAid(g, x, accept);
  return { ok: true, sent: r.n, scudi: r.scudi, arrive: r.arrive };
}

/**
 * L'alleato manda (o nega) l'aiuto. Con i suoi volontari di quest'anno, armati a sue spese: partono subito
 * e arrivano alla fine di quest'anno da un confinante, del prossimo da un feudo lontano; chi li riceve paga
 * il soldo. Un mercante manda scudi. L'aiuto dato (anche solo in parte) fa passare il turno dell'aiuto all'altro.
 */
/** `subito`: chiesto e mandato nello stesso momento (chi chiede lo sa già, all'alleato va il dispaccio). */
function settleAid(g: Game, x: RichiestaAiuto, accept: boolean, subito = false): { ok: boolean; n: number; scudi: number; arrive?: number } {
  const st = ss(g), ps = g.state.players, q = g.state.q, helper = ps[x.to], helped = ps[x.from];
  st.richieste = (st.richieste ?? []).filter(y => y !== x);
  const alliance = (st.alleanze ?? []).find(y => isPair(y.a, y.b, x.from, x.to));
  const no = () => {
    if (!subito) send(st, x.from, { k: 'aidAnswer', by: x.to, ok: false, n: x.n, scudi: 0 });
    return { ok: false, n: 0, scudi: 0 };
  };
  if (!accept || !alliance || !alive(g, x.from) || !alive(g, x.to)) return no();
  const room = aidRoom(g, x.to);
  if (mandaScudi(g, x.to)) {
    const scudi = Math.min(x.n * AIUTO_SCUDI, room.scudi);
    if (scudi <= 0) return no();
    helper.scudi -= scudi;
    helped.scudi += scudi;
    alliance.aiutato = x.from;
    if (subito) send(st, x.to, { k: 'aidGiven', to: x.from, n: 0, scudi });
    else send(st, x.from, { k: 'aidAnswer', by: x.to, ok: true, n: 0, scudi });
    note(g, x.to, 'aidSent', { other: x.from, n: 0, scudi });
    note(g, x.from, 'aidGot', { other: x.to, n: 0, scudi });
    return { ok: true, n: 0, scudi };
  }
  const k = Math.min(x.n, room.soldati);
  if (k <= 0) return no();
  // l'alleato arruola i suoi volontari dell'anno e paga le armi; chi riceve l'aiuto paga il soldo
  const l = levyOf(g, x.to);
  helper.servi -= k;
  helper.scudi -= k * RECRUIT_COST;
  (st.leve ??= ps.map(() => null))[x.to] = { q, n: l.n + k, leve: l.leve };
  helped.scudi -= k * SOLDO;
  const arrive = q + travelYears(g, x.to, x.from) - 1;
  (st.aiuti ??= []).push({ owner: x.to, to: x.from, n: k, arrive });
  alliance.aiutato = x.from;
  if (subito) send(st, x.to, { k: 'aidGiven', to: x.from, n: k, scudi: 0, arrive });
  else send(st, x.from, { k: 'aidAnswer', by: x.to, ok: true, n: k, scudi: 0, arrive });
  note(g, x.to, 'aidSent', { other: x.from, n: k, scudi: 0 });
  note(g, x.from, 'aidGot', { other: x.to, n: k, scudi: 0 });
  return { ok: true, n: k, scudi: 0, arrive };
}

/**
 * Inizio del turno: le proposte d'alleanza e le richieste d'aiuto rimaste senza risposta decadono. Dinastia a vocazioni:
 * le alleanze con un mercante (un salvataggio vecchio, o un signore che ha cambiato vocazione) si sciolgono.
 */
function allianceTurn(g: Game): void {
  const st = ss(g), me = g.state.current, q = g.state.q, ps = g.state.players;
  for (const x of [...(st.alleanze ?? [])].filter(y => vietato(ps[y.a], 'alleanza') || vietato(ps[y.b], 'alleanza'))) {
    chiudiAlleanza(g, x.a, x.b);
    for (const [i, other] of [[x.a, x.b], [x.b, x.a]]) {
      if (i === me) st.inbox.push({ k: 'allianceSciolta', with: other });
      else send(st, i, { k: 'allianceSciolta', with: other });
      note(g, i, 'allianceEnd', { other, broke: 0, mercante: 1 });
    }
  }
  st.proposteAlleanza = (st.proposteAlleanza ?? []).filter(y => !vietato(ps[y.from], 'alleanza') && !vietato(ps[y.to], 'alleanza'));
  for (const x of (st.proposteAlleanza ?? []).filter(y => y.from === me && y.q < q)) st.inbox.push({ k: 'allianceAnswer', by: x.to, ok: false, scaduta: true });
  st.proposteAlleanza = (st.proposteAlleanza ?? []).filter(y => !(y.from === me && y.q < q));
  for (const x of (st.richieste ?? []).filter(y => y.from === me && y.q < q)) st.inbox.push({ k: 'aidAnswer', by: x.to, ok: false, n: x.n, scudi: 0, scaduta: true });
  st.richieste = (st.richieste ?? []).filter(y => !(y.from === me && y.q < q));
}

/**
 * Signori del computer: accettano l'alleanza se non hanno conti aperti con chi la propone e non è un
 * capofila che corre troppo avanti; il facile spesso, il medio volentieri, il difficile se gli serve.
 */
function botAcceptsAlliance(g: Game, x: PropostaAlleanza, level: string, rnd: () => number): boolean {
  const st = ss(g), me = x.to, ps = g.state.players;
  if (allyOf(st, me) !== null) return false;
  if (feud(g, me, x.from).conto > 0) return false;
  // chi si vede scavalcato da un'alleanza altrui accetta volentieri chi gli offre la sua (non chi ne fa parte)
  const m = minacciaAlleanza(g, me, level);
  if (m && !m.coppia.includes(x.from)) return rnd() < ALLEANZA_TEMUTA[level].accetta;
  if (level === 'facile') return rnd() < 0.6;
  if (wealthIndex(ps[x.from]) > wealthIndex(ps[me]) * RIVAL_LEAD) return false;
  if (level === 'medio') return rnd() < 0.75;
  // il difficile si allea quando teme qualcuno, o con chi è forte
  const threatened = recentlyAttacked(st, me, g.state.q) > 0 || threatOf(g, me) > st.soldati[me];
  return threatened || guessSoldiers(g, me, x.from) >= st.soldati[me] * 0.7 || rnd() < 0.4;
}

/** Signori del computer: rispondono alle proposte d'alleanza e alle richieste d'aiuto rimaste in sospeso. */
function botAnswerAlliances(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, ps = g.state.players;
  for (const x of allianceOffersTo(st, me)) {
    const yes = botAcceptsAlliance(g, x, level, rnd);
    settleAlliance(g, x, yes);
    log.push(yes ? `accetta l'alleanza di ${ps[x.from].name}` : `respinge l'alleanza di ${ps[x.from].name}`);
  }
  for (const x of aidRequestsTo(st, me)) {
    // richieste rimaste in sospeso da un salvataggio vecchio: l'aiuto fa parte dell'alleanza
    const r = settleAid(g, x, true);
    log.push(r.ok ? `manda aiuto a ${ps[x.from].name}: ${r.n ? `${r.n} soldati` : `${r.scudi} scudi`}` : `nega l'aiuto a ${ps[x.from].name}`);
  }
}

/**
 * Come i signori del computer misurano la forza degli altri (e la propria, con lo stesso metro):
 * - il difficile conta i soldati, con la spia esattamente, senza a stima (guessSoldiers), più quelli lontani;
 * - il medio va a spanne dai servi: un terzo dell'esercito che potrebbero arruolare;
 * - il facile guarda la ricchezza.
 */
function forzaStimata(g: Game, viewer: number, i: number, level: string): number {
  const st = ss(g), p = g.state.players[i];
  if (level === 'difficile') return (i === viewer ? st.soldati[i] : guessSoldiers(g, viewer, i)) + awayOf(st, i);
  if (level === 'medio') return (Math.max(0, p.servi) * armyShare(p)) / 3;
  return Math.max(0, wealthIndex(p));
}

/**
 * Reazione dei signori del computer a un'alleanza altrui che li scavalca: quanto spesso se ne accorgono,
 * quanto spesso provano prima la pace con il più forte dei due, e con che voglia accettano a loro volta
 * un'alleanza. Più il signore è bravo, più se ne accorge e più cerca subito un alleato.
 */
export const ALLEANZA_TEMUTA: Record<string, { nota: number; pace: number; accetta: number }> = {
  facile: { nota: 0.35, pace: 0.6, accetta: 0.8 },
  medio: { nota: 0.65, pace: 0.35, accetta: 0.9 },
  difficile: { nota: 0.9, pace: 0, accetta: 1 },
};

/**
 * L'alleanza altrui più forte che scavalca il signore `me` (con il suo alleato, se ne ha uno), secondo il
 * suo metro (forzaStimata); null se nessuna lo supera. Il difficile non si spaventa di alleanze di
 * poche decine di soldati.
 */
export function minacciaAlleanza(g: Game, me: number, level: string): { coppia: [number, number]; forza: number; mia: number } | null {
  const st = ss(g);
  const f = (i: number) => forzaStimata(g, me, i, level);
  const ally = allyOf(st, me);
  const mia = f(me) + (ally !== null ? f(ally) : 0);
  let worst: { coppia: [number, number]; forza: number; mia: number } | null = null;
  for (const x of st.alleanze ?? []) {
    if (x.a === me || x.b === me || !alive(g, x.a) || !alive(g, x.b)) continue;
    const forza = f(x.a) + f(x.b);
    if (forza <= mia || (level === 'difficile' && forza < WAR_MIN)) continue;
    if (!worst || forza > worst.forza) worst = { coppia: [x.a, x.b], forza, mia };
  }
  return worst;
}

/**
 * Signori del computer scavalcati da un'alleanza altrui: se se ne accorgono, cercano anche loro un alleato
 * fra gli altri (il più forte, anche un capofila: la paura conta più dell'invidia). Il medio e il facile a
 * volte provano prima a chiedere la pace al più forte dei due. Vero se hanno fatto qualcosa.
 */
function botAllianceThreat(c: BotCtx): boolean {
  const { g, level, rnd, log } = c;
  const me = g.state.current, ps = g.state.players;
  const m = minacciaAlleanza(g, me, level);
  const t = ALLEANZA_TEMUTA[level] ?? ALLEANZA_TEMUTA.medio;
  if (!m || rnd() >= t.nota) return false;
  const f = (i: number) => forzaStimata(g, me, i, level);
  if (rnd() < t.pace) {
    const foe = [...m.coppia].sort((a, b) => f(b) - f(a)).find(i => !treatyBlock(g, i));
    if (foe !== undefined) {
      const r = proposeTreaty(g, foe, 3, 0);
      if (r.ok) {
        log.push(`teme l'alleanza di ${ps[m.coppia[0]].name} e ${ps[m.coppia[1]].name}: propone la pace a ${ps[foe].name}${r.answered ? (r.accepted ? ': accettata' : ': respinta') : ''}`);
        return true;
      }
    }
  }
  const pool = others(g, me).filter(i => !m.coppia.includes(i) && !allianceBlock(g, i) && feud(g, me, i).conto <= 0 && feud(g, i, me).conto <= 0);
  if (!pool.length) return false;
  const best = pool.sort((a, b) => f(b) - f(a))[0];
  const r = proposeAlliance(g, best);
  if (!r.ok) return false;
  log.push(`teme l'alleanza di ${ps[m.coppia[0]].name} e ${ps[m.coppia[1]].name}: propone l'alleanza a ${ps[best].name}${r.answered ? (r.accepted ? ': accettata' : ': respinta') : ''}`);
  return true;
}

/**
 * Signori del computer: il medio e il difficile cercano un alleato fra chi non ha conti aperti con loro,
 * preferendo il più forte (un capofila troppo avanti no); una proposta ogni tanto.
 */
function botAlliance(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, ps = g.state.players;
  if (g.state.q < 3 || allyOf(st, me) !== null || (st.proposteAlleanza ?? []).some(x => x.from === me)) return;
  if (botAllianceThreat(c) || level === 'facile') return;
  if (rnd() >= (level === 'difficile' ? 0.35 : 0.2)) return;
  const pool = others(g, me).filter(i => !allianceBlock(g, i) && feud(g, me, i).conto <= 0 && feud(g, i, me).conto <= 0
    && wealthIndex(ps[i]) <= wealthIndex(ps[me]) * RIVAL_LEAD);
  if (!pool.length) return;
  const best = pool.sort((a, b) => guessSoldiers(g, me, b) - guessSoldiers(g, me, a))[0];
  const r = proposeAlliance(g, best);
  if (r.ok) log.push(`propone l'alleanza a ${ps[best].name}${r.answered ? (r.accepted ? ': accettata' : ': respinta') : ''}`);
}

/**
 * Signori del computer: l'alleato marcia contro un feudo e il bot può arrivarci nello stesso anno: si unisce
 * all'attacco comune, con lo stesso scopo, lasciando una guarnigione.
 */
function botJoinAlly(c: BotCtx): void {
  const { g, level, log } = c;
  if (level === 'facile') return;
  const st = ss(g), me = g.state.current, ally = allyOf(st, me), q = g.state.q;
  if (ally === null || st.lastWar[me] === q || vietato(g.player, 'marcia')) return;
  const sent = Math.floor(st.soldati[me] * 0.7);
  if (sent < WAR_MIN) return;
  for (const k of campaignsBy(st, ally)) {
    if (k.arrive !== q + travelYears(g, me, k.target) || !alive(g, k.target) || k.target === me) continue;
    const goal = k.goal === 'distruzione' && q >= DESTROY_FROM_Q ? 'distruzione' : 'bottino';
    if (goal !== k.goal) continue;
    const r = declareWar(g, k.target, sent, goal);
    if (r.ok) {
      log.push(`si unisce all'attacco di ${g.state.players[ally].name} contro ${g.state.players[k.target].name} con ${sent} soldati`);
      return;
    }
  }
}

/** Signori del computer: con un esercito in arrivo più forte delle difese, chiedono aiuto all'alleato. */
function botAskAid(c: BotCtx): void {
  const { g, level, log } = c;
  if (level === 'facile') return;
  const st = ss(g), me = g.state.current, p = g.player, ally = allyOf(st, me);
  if (ally === null || aidBlock(g)) return;
  const foe = nemiciInArrivo(g, me).reduce((a, k) => a + stimaNemici(k), 0) + siegesOn(st, me).reduce((a, s) => a + s.n, 0);
  if (!foe) return;
  const def = defenseOf(p, st.soldati[me] + aidAtOf(st, me, g.state.q + 1), st.mura[me]);
  if (def >= foe * 1.1) return;
  const room = aidRoom(g, ally);
  const max = room.soldati || Math.floor(room.scudi / AIUTO_SCUDI);
  const n = Math.min(max, Math.ceil((foe * 1.1 - def) / valoreSoldato(p, st.mura[me])));
  if (n <= 0) return;
  const r = requestAid(g, n);
  if (r.ok) log.push(`chiede aiuto a ${g.state.players[ally].name}${r.answered ? (r.accepted ? `: ${r.sent ? `${r.sent} soldati` : `${r.scudi} scudi`}` : ': negato') : ''}`);
}

/** La quota che il mercante del computer spende volentieri: un decimo del tesoro l'anno. */
const quotaSostenibile = (p: Player) => Math.max(0, p.scudi) * 0.1;

/**
 * Mercanti del computer (non il facile, che ci pensa di rado): con la guerra in vista, un assalto subito o una minaccia più
 * forte della milizia chiedono protezione al guerriero più vicino senza conti aperti (a pari distanza, il più forte),
 * per i soldati che mancano alla difesa. Giocano il rilancio se la quota è sostenibile e non troppo cara; protetti e
 * assaliti, pagano a volte la ritorsione.
 */
function botProtezione(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, p = g.player, ps = g.state.players, q = g.state.q;
  if (!chiedeProtezione(p) || (level === 'facile' && rnd() < 0.7)) return;
  const mio = protezioneDi(st, me);
  if (mio) {
    if (!attiva(mio, q) || level === 'facile' || rnd() >= 0.5 || p.scudi < mio.quota * RITORSIONE_ANNI * 5) return;
    const t = revengeTargets(g).find(i => !revengeBlock(g, i));
    if (t === undefined) return;
    const r = revenge(g, t);
    if (r.ok) log.push(`paga a ${ps[mio.p].name} la ritorsione contro ${ps[t].name}`);
    return;
  }
  // il rilancio di un guerriero: si gioca se costa al più la metà in più del giusto e il tesoro lo regge
  const carta = cartePro(st, me, q).filter(k => !protectionCardBlock(g, k.p) && k.quota <= quotaSuggerita(k.n) * 1.5 && k.quota <= quotaSostenibile(p)).sort((a, b) => a.quota - b.quota)[0];
  if (carta) {
    const r = playProtectionCard(g, carta.p);
    if (r.ok) log.push(`accetta il rilancio di ${ps[carta.p].name}: ${carta.quota} scudi l'anno per la protezione`);
    return;
  }
  if (propostaDi(st, me) || q < 3) return;
  const minaccia = threatOf(g, me), def = defenseOf(p, st.soldati[me], st.mura[me]);
  const temo = recentlyAttacked(st, me, q) > 0 || nemiciInArrivo(g, me).length > 0 || minaccia > def;
  if (!temo && rnd() >= 0.08) return;
  // i soldati che mancano alla difesa, a cinquantine, entro la quota che il tesoro regge
  const voglio = Math.max(PROTEZIONE_MIN, Math.min(1000, Math.ceil(Math.max(minaccia - def * 0.5, 150) / 50) * 50));
  const posso = Math.floor(quotaSostenibile(p) / quotaSuggerita(1) / 50) * 50;
  const n = Math.min(voglio, posso);
  if (n < PROTEZIONE_MIN) return;
  const pool = others(g, me).filter(i => !askProtectionBlock(g, i) && feud(g, me, i).conto <= 0 && feud(g, i, me).conto <= 0);
  if (!pool.length) return;
  const best = pool.sort((a, b) => travelYears(g, a, me) - travelYears(g, b, me) || guessSoldiers(g, me, b) - guessSoldiers(g, me, a))[0];
  // il difficile tira sul prezzo e si lega per più anni quando ha paura
  const quota = level === 'difficile' ? Math.ceil(quotaSuggerita(n) * 0.85) : quotaSuggerita(n);
  const anni = level === 'difficile' && temo ? PROTEZIONE_ANNI[1] : PROTEZIONE_ANNI[0];
  const r = askProtection(g, best, n, anni, quota);
  if (r.ok) log.push(`chiede protezione a ${ps[best].name}: ${n} soldati per ${anni} anni, ${quota} scudi l'anno`);
}

/**
 * Guerrieri del computer: rispondono alle richieste di protezione. Respingono chi hanno nel mirino o chi li ha offesi, e
 * chi chiede più soldati di quanti ne hanno; accettano la quota giusta (il difficile a volte rilancia lo stesso), rilanciano
 * una quota un po' bassa, respingono quella troppo bassa.
 */
function botAnswerProtezione(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, ps = g.state.players;
  for (const y of proposteA(st, me)) {
    const r = y.quota / quotaSuggerita(y.n);
    const ostile = feud(g, me, y.from).conto > 0 || campaignsBy(st, me).some(k => k.target === y.from) || siegesBy(st, me).some(s => s.target === y.from);
    const forte = st.soldati[me] >= y.n * (level === 'difficile' ? 1.5 : 1);
    const esito = ostile || !forte || r < 0.6 ? 'no' : r >= 1 && !(level === 'difficile' && rnd() < 0.3) ? 'si' : 'rilancio';
    const k = r >= 0.8 ? 0 : 1;
    const x = answerProtection(g, y.from, esito, k);
    if (!x.ok) continue;
    log.push(esito === 'si' ? `accetta di proteggere ${ps[y.from].name}` : esito === 'no' ? `respinge la richiesta di protezione di ${ps[y.from].name}` : `rilancia a ${quotaRilancio(y.quota, k)} scudi la protezione di ${ps[y.from].name}`);
  }
}

// ---------------------------------------------------------------- carte di guerra (carte.ts)

/** Si può giocare la carta? (null: sì, altrimenti il motivo) */
function cardBlock(g: Game, id: CartaGuerra['id']): string | null {
  const st = ss(g), me = g.state.current;
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no && !no.ok) return no.reason;
  const c = cardOf(st, me, id);
  if (!c || g.state.q > scadenzaCarta(c)) return 'non avete questa carta';
  if (playedThisYear(g, st, me)) return "quest'anno avete già giocato una carta";
  return null;
}

const played = (g: Game, id: CartaGuerra['id']) => {
  const st = ss(g), me = g.state.current;
  discard(st, me, id);
  (st.giocata ??= g.state.players.map(() => -1))[me] = g.state.q;
};

/** Costo della compagnia di ventura in mano (0 se non c'è). */
export function mercCost(g: Game): number {
  const c = cardOf(ss(g), g.state.current, 'mercenari');
  return (c?.n ?? 0) * MERC_PAGA;
}

/** Mercenari: la compagnia si paga ora e si accampa nel fortino fino alla scadenza della carta. */
export function hireMercs(g: Game): ActionResult & { n?: number } {
  const block = cardBlock(g, 'mercenari');
  if (block) return { ok: false, reason: block };
  const st = ss(g), me = g.state.current, p = g.player;
  const c = cardOf(st, me, 'mercenari')!;
  const cost = mercCost(g);
  if (!canSpend(p, cost)) return { ok: false, reason: `la compagnia vuole ${cost} scudi` };
  p.scudi -= cost;
  (st.mercenari ??= g.state.players.map(() => null))[me] = { n: mercsOf(g, st, me) + c.n!, until: scadenzaCarta(c) };
  played(g, 'mercenari');
  note(g, me, 'mercHired', { n: c.n!, scudi: cost });
  return { ok: true, n: c.n };
}

/** Feudi dove il traditore può lavorare: quelli contro cui marcia o che assedia un esercito del signore. */
export function traitorTargets(g: Game, i = g.state.current): number[] {
  const st = ss(g);
  return [...new Set([...campaignsBy(st, i).map(c => c.target), ...siegesBy(st, i).map(s => s.target)])].filter(t => alive(g, t));
}

/** Il traditore: aprirà una porta di `target` al prossimo assalto (se non fa il doppio gioco). */
export function playTraitor(g: Game, target: number): ActionResult {
  const block = cardBlock(g, 'traditore');
  if (block) return { ok: false, reason: block };
  const st = ss(g), me = g.state.current;
  if (!traitorTargets(g).includes(target)) return { ok: false, reason: "serve un vostro esercito in marcia o all'assedio contro quel feudo" };
  const c = cardOf(st, me, 'traditore')!;
  (st.traditori ??= []).push({ owner: me, target, doppio: !!c.doppio });
  played(g, 'traditore');
  // segreto: non va nella cronaca prima dell'assalto
  return { ok: true };
}

/** Tregua di Dio: nessuno combatte contro il feudo alla chiusura di quest'anno. */
export function invokeTruce(g: Game): ActionResult {
  const block = cardBlock(g, 'tregua');
  if (block) return { ok: false, reason: block };
  const st = ss(g), me = g.state.current;
  (st.tregue ??= g.state.players.map(() => -1))[me] = g.state.q;
  played(g, 'tregua');
  note(g, me, 'truce', {});
  return { ok: true };
}

/** Carte di guerra di un signore del computer: una per turno, quando servono. */
function botCards(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, p = g.player;
  if (!handOf(st, me).length || playedThisYear(g, st, me)) return;
  const threatened = siegesOn(st, me).length > 0 || nemiciInArrivo(g, me).length > 0;
  // tregua: sotto un assedio che non si regge, o con un esercito in arrivo e poca difesa
  if (cardOf(st, me, 'tregua') && threatened) {
    const foe = Math.max(0, ...siegesOn(st, me).map(s => s.n), ...nemiciInArrivo(g, me).map(stimaNemici));
    const weak = defenseOf(p, st.soldati[me] + mercsOf(g, st, me), st.mura[me]) < foe * (level === 'difficile' ? 1.2 : 1);
    if ((weak || level === 'facile') && invokeTruce(g).ok) return void log.push('invoca la tregua di Dio');
  }
  // mercenari: contro una minaccia, o per una campagna che si prepara
  if (cardOf(st, me, 'mercenari') && (threatened || planOf(st, me, g.state.q) || rnd() < (level === 'facile' ? 0.2 : 0.05))) {
    if (p.scudi - mercCost(g) >= (level === 'difficile' ? 800 : 300)) {
      const r = hireMercs(g);
      if (r.ok) return void log.push(`assolda ${r.n} mercenari`);
    }
  }
  // traditore: sul primo feudo contro cui marcia o che assedia
  const t = traitorTargets(g)[0];
  if (cardOf(st, me, 'traditore') && t !== undefined && playTraitor(g, t).ok) log.push(`manda un traditore fra le mura di ${g.state.players[t].name}`);
}

// ---------------------------------------------------------------- briganti

export function moveBrigands(g: Game, target: number): ActionResult {
  const st = ss(g), me = g.state.current;
  if (st.pendingMove !== me) return { ok: false, reason: 'non tocca a voi muovere i briganti' };
  if (target === me || !g.state.players[target] || !alive(g, target)) return { ok: false, reason: 'scegliete il feudo di un altro signore' };
  st.brigands = target;
  delete st.covo;
  st.pendingMove = null;
  send(st, target, { k: 'brigandsIn', by: me });
  note(g, me, 'brigandsMove', { target });
  return { ok: true };
}

/** Si possono scacciare adesso i briganti? (driveBrigands; con le battaglie animate, prima di aprire il campo) */
export function canDriveBrigands(g: Game): ActionResult {
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current;
  if (st.brigands !== me) return { ok: false, reason: 'non ci sono briganti nel vostro feudo' };
  if (appestata(g, me)) return { ok: false, reason: FORTINO_CHIUSO };
  if (st.lastDrive[me] === g.state.q) return { ok: false, reason: 'ci avete già provato quest\'anno' };
  if (st.soldati[me] < WAR_MIN) return { ok: false, reason: `servono almeno ${WAR_MIN} soldati` };
  return { ok: true };
}

/**
 * Scacciare i briganti con i soldati: una volta l'anno, con almeno WAR_MIN uomini. `campo`: la battaglia combattuta sul campo
 * (battaglie animate) al posto dei dadi, con chi ha vinto e i soldati caduti; i numeri a sorte si consumano lo stesso.
 */
export function driveBrigands(g: Game, campo?: { win: boolean; caduti: number }): ActionResult & { win?: boolean; lost?: number } {
  const si = canDriveBrigands(g);
  if (!si.ok) return si;
  const st = ss(g), me = g.state.current;
  const rnd = roll(st);
  st.lastDrive[me] = g.state.q;
  const dadi = st.soldati[me] * (0.7 + 0.6 * rnd()) > bandaAccampata(g.player) * (0.7 + 0.6 * rnd()), perdite = rnd();
  const win = campo ? campo.win : dadi;
  const lost = campo
    ? Math.min(st.soldati[me], Math.max(0, Math.round(campo.caduti)))
    : INT(st.soldati[me] * (win ? 0.03 + 0.1 * perdite : 0.15 + 0.2 * perdite));
  combatteRango(g, me, st.soldati[me], lost, win);
  st.soldati[me] -= lost;
  if (win) st.brigands = null;
  note(g, me, 'brigandsDriven', { win: win ? 1 : 0, lost });
  return { ok: true, win, lost };
}

export function payBrigands(g: Game): ActionResult {
  const no = phaseIs(g, 'commercio', 'investimenti');
  if (no) return no;
  const st = ss(g), me = g.state.current, p = g.player;
  if (st.brigands !== me) return { ok: false, reason: 'non ci sono briganti nel vostro feudo' };
  const amount = riscattoBriganti(p);
  if (!canSpend(p, amount)) return { ok: false, reason: 'tesoro e credito insufficienti' };
  p.scudi -= amount;
  st.brigands = null;
  note(g, me, 'brigandsPaid', { amount });
  return { ok: true };
}

/** Dove manda i briganti un signore del computer. */
function botBrigandTarget(g: Game, level: string, rnd: () => number): number {
  const me = g.state.current;
  const all = others(g, me);
  const richest = all.reduce((a, b) => (wealthIndex(g.state.players[b]) > wealthIndex(g.state.players[a]) ? b : a), all[0]);
  if (level === 'difficile' || (level === 'medio' && rnd() < 0.7)) return richest;
  return all[Math.floor(rnd() * all.length)];
}

/** Riduce del 12% per cerchia le perdite (scudi e servi) di pugna e riscatto. */
function wallShield(p: Player, mura: number, o: EventOutcome): void {
  const k = Math.min(1, WALL_EVENT_SHIELD * mura);
  if (o.scudi < 0) {
    const back = INT(-o.scudi * k);
    p.scudi += back;
    o.scudi += back;
  }
  if (o.servi < 0) {
    const back = INT(-o.servi * k);
    p.servi += back;
    o.servi += back;
  }
}

// ---------------------------------------------------------------- signori del computer

/** Probabilità di vittoria stimata con qualche tiro (stesse formule della battaglia). */
function winChance(sent: number, defense: number, rnd: () => number): number {
  let wins = 0;
  for (let i = 0; i < 40; i++) if (sent * (0.7 + 0.6 * rnd()) > defense * (0.7 + 0.6 * rnd())) wins++;
  return wins / 40;
}

/** Attacchi subiti negli ultimi tre anni. */
const recentlyAttacked = (st: SpadeState, me: number, q: number) => st.wars.filter(w => w.defender === me && w.q >= q - 3).length;

/** Esercito che il signore sta radunando per una campagna (null: nessuno, o rinunciato dopo PLAN_YEARS anni). */
function planOf(st: SpadeState, me: number, q: number): { q: number; n: number } | null {
  const pl = st.piani?.[me];
  return pl && q - pl.q < PLAN_YEARS ? pl : null;
}

function setPlan(g: Game, me: number, pl: { q: number; n: number } | null): void {
  (ss(g).piani ??= g.state.players.map(() => null))[me] = pl;
}

/**
 * Minaccia dei vicini: i soldati che hanno e un terzo di quelli che
 * potrebbero arruolare (dopo una guerra spesso li congedano), e chi assedia.
 */
function threatOf(g: Game, me: number): number {
  const st = ss(g);
  return Math.max(0, ...others(g, me).map(i => guessSoldiers(g, me, i)), ...siegesOn(st, me).map(s => s.n));
}

/** Milizia del mercante: quota della minaccia stimata che il computer tiene sempre sotto le armi. */
export const MILIZIA_BOT: Record<string, number> = { facile: 0, medio: 0.5, difficile: 0.7 };

/**
 * Soldati che il computer vuole nel fortino anche in pace: il mercante una milizia contro la minaccia stimata (non marcia mai,
 * quindi la tiene a casa); tutti, medio e difficile, quanti ne servono a reprimere una rivolta quando il popolo è scontento.
 */
function presidio(g: Game, level: string): number {
  const st = ss(g), me = g.state.current, p = g.player;
  if (level === 'facile') return 0;
  const milizia = vietato(p, 'marcia') ? Math.ceil(threatOf(g, me) * (MILIZIA_BOT[level] ?? 0)) : 0;
  const rivolte = p.umore !== undefined && !sereno(livelloOf(p.umore)) && reprime(st, me) && puoReprimere(p) ? repressNeed(p) : 0;
  // il protettore tiene nel fortino i soldati promessi ai suoi protetti
  const promessi = protettiDa(st, me).reduce((a, c) => a + c.n, 0);
  return Math.min(maxArmy(p, st.soldati[me] + awayOf(st, me)), Math.max(milizia, rivolte, promessi));
}

function botDefend(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, p = g.player;
  const threat = threatOf(g, me);
  const hit = recentlyAttacked(st, me, g.state.q);
  const reserve = level === 'difficile' ? Math.max(800, (p.acri * 75 * 0.5 * 35) / 1000) : 1000;
  const defense = defenseOf(p, st.soldati[me], st.mura[me]);
  // con il tesoro pieno ci si fortifica comunque: il difficile fino a quattro cerchie, il medio tre, il facile una
  const rich = p.scudi - MURA_COST >= reserve + RICH_WALLS;
  // le cerchie in costruzione contano: saranno pronte a fine anno
  const muri = muraTotaliOf(st, me);
  // le ere: vicini alla soglia del rango, le cerchie che l'opera chiede (il facile non ci pensa)
  const opera = level !== 'facile' && g.state.options.ere ? prossimaOpera(p, muri) : null;
  const soglia = soglieRango(g.state.options)[p.era ?? 0];
  const perOpera = !!opera && soglia !== undefined && muri < opera.mura && wealthIndex(p) >= soglia * RISPARMIO_DA;
  const wantWalls = muraNuoveOf(st, me) === 0 && (perOpera || (
    level === 'difficile' ? defense < threat * (hit ? 1.3 : 0.9) || (rich && muri < 4)
    : level === 'medio' ? (hit > 0 && muri < 3) || (defense < threat * 0.6 && muri < 2) || (rich && muri < 3)
    : (hit > 0 ? rnd() < 0.4 : rnd() < 0.05) || (rich && muri < 1)));
  if (wantWalls && muri < MURA_MAX && p.scudi - MURA_COST >= reserve && buildWall(g).ok) log.push(`innalza la ${muraTotaliOf(st, me)}ª cerchia di mura`);
  // torri di guardia: il medio ne tiene una, il difficile due, quando il tesoro lo consente
  const wantTowers = level === 'difficile' ? 2 : level === 'medio' ? 1 : rnd() < 0.05 ? 1 : 0;
  const lv = torriOf(st, me);
  if (g.state.q >= 2 && lv < wantTowers && p.scudi - TORRE_COST[lv] >= reserve && buildTower(g).ok) log.push(`alza le torri di guardia al livello ${lv + 1}`);
  // il presidio di pace: la milizia del mercante, i soldati contro le rivolte (pochi volontari l'anno: si arriva per gradi)
  const manca = presidio(g, level) - st.soldati[me];
  if (manca > 0) {
    const k = Math.min(manca, recruitRoom(g), Math.floor(Math.max(0, p.scudi - reserve) / (RECRUIT_COST + 2 * SOLDO)));
    if (k > 0 && recruit(g, k).ok) log.push(`arruola ${k} soldati per il presidio`);
  }
  // un esercito arriva quest'anno: si arruola contro quanti soldati si dice che porti, contando le leve per quel che valgono
  const seen = nemiciInArrivo(g, me);
  if (seen.length && level !== 'facile') {
    const foe = seen.reduce((a, c) => a + stimaNemici(c), 0);
    const manca = () => foe * 1.1 - defenseOf(p, fieldSoldiers(g, me), st.mura[me]);
    const perUomo = (warLooms(g, me) ? LEVY_STRENGTH : 1) * valoreSoldato(p, st.mura[me]), uomini = () => Math.ceil(manca() / perUomo);
    const k = Math.min(recruitRoom(g), uomini(), Math.floor(Math.max(0, p.scudi - 200) / RECRUIT_COST));
    if (k > 0 && recruit(g, k).ok) log.push(`un esercito è in arrivo: arruola ${k} soldati`);
    botRecluteBorghi(c, uomini(), 200);
    // i volontari e i borghi non bastano: la leva forzata, che il medio usa solo se manca molto (un quinto dell'esercito nemico)
    if (manca() > (level === 'difficile' ? 0 : foe * 0.2)) {
      const f = Math.min(levaForzataRoom(g), uomini(), Math.floor(Math.max(0, p.scudi - 200) / RECRUIT_COST));
      if (f > 0 && levaForzata(g, f).ok) log.push(`un esercito è in arrivo: leva forzata di ${f} uomini`);
    }
  }
}

/** Con il nemico alle porte e i volontari finiti: le reclute dei borghi amici, se il tesoro le paga (il facile non ci pensa). */
function botRecluteBorghi(c: BotCtx, manca: number, riserva: number): void {
  const { g, level, log } = c;
  if (level === 'facile' || manca <= 0 || g.state.phase.kind !== 'investimenti') return;
  const k = Math.min(manca, recluteBorghiRoom(g), Math.floor(Math.max(0, g.player.scudi - riserva) / RECLUTA_BORGO_COST));
  if (k > 0 && recruitBorghi(g, k).ok) log.push(`chiama ${k} reclute dai borghi amici`);
}

/** Sotto assedio: si arruola per reggere l'assalto, o si compra la pace se non basta. */
function botUnderSiege(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, p = g.player;
  for (const s of siegesOn(st, me)) {
    const need = Math.ceil(s.n * 1.1);
    const def = () => defenseOf(p, st.soldati[me], st.mura[me], s.cat);
    if (level !== 'facile' && def() < need) {
      const army = st.soldati[me] + awayOf(st, me);
      const room = maxArmy(p, army) - army;
      // soldati che servono, al netto della moltiplicazione delle mura in piedi
      const k = Math.min(room, recruitRoom(g), Math.ceil((need - def()) / valoreSoldato(p, st.mura[me], s.cat)) + 1, Math.floor(Math.max(0, p.scudi) / RECRUIT_COST));
      if (k > 0 && recruit(g, k).ok) log.push(`arruola ${k} soldati contro l'assedio di ${g.state.players[s.owner].name}`);
      botRecluteBorghi(c, Math.ceil((need - def()) / valoreSoldato(p, st.mura[me], s.cat)) + 1, 0);
    }
    const hopeless = winChance(s.n, def(), rnd) > 0.5;
    const pay = level === 'difficile' ? hopeless : level === 'medio' ? hopeless && rnd() < 0.7 : rnd() < 0.3;
    if (!pay || p.scudi < peacePrice(s) + 300 || peaceBlock(g, s)) continue;
    const price = peacePrice(s), foe = g.state.players[s.owner].name;
    const r = offerPeace(g, s.owner);
    if (r.ok) log.push(!r.answered ? `propone la pace a ${foe} per ${price} scudi` : r.accepted ? `compra la pace da ${foe} per ${price} scudi` : `propone la pace a ${foe}, che la respinge`);
  }
}

/** Bottino stimato: scudi e grano che un esercito può portar via. */
function lootOf(g: Game, d: Player): number {
  const prezzo = g.state.scalars.prezzo || 30;
  return Math.max(0, d.scudi) + (d.grano * 0.5 * prezzo) / 1000;
}

/** Un vicino ricco merita una spia: senza, la sua difesa si indovina male. */
function tempting(g: Game, me: number): boolean {
  return others(g, me).some(i => lootOf(g, g.state.players[i]) >= MEDIO_MIN_LOOT);
}

/** Prima di pensare alla guerra si manda una spia oltre confine. */
function botSpy(c: BotCtx): void {
  const { g, level, rnd } = c;
  const me = g.state.current, p = g.player;
  if (hasSpy(g, me) || !others(g, me).length) return;
  // il medio la manda quando un vicino ha qualcosa da prendere
  const want = level === 'difficile' ? p.scudi > SPY_COST + 1000 : level === 'medio' ? p.scudi > SPY_COST + 600 && tempting(g, me) && rnd() < 0.8 : rnd() < 0.1 && p.scudi > 1000;
  if (want && hireSpy(g).ok) c.log.push('assolda una spia');
}

/** anni d'assedio che il difficile mette nel conto, e quanto vale un anno dopo l'altro (il futuro è incerto) */
const PEACE_HORIZON = 6;
const PEACE_DISCOUNT = 0.85;
/** valore di un servo conquistato, in scudi: lavora e paga gabelle */
const SERVO_VALUE = 5;

/**
 * Quanto vale, in scudi, continuare l'assedio: anno per anno, con la
 * probabilità di vincere l'assalto, il bottino di ogni vittoria e la
 * conquista quando arrivano le vittorie che mancano; meno il soldo e la
 * malattia del campo. Gli anni lontani contano meno.
 */
function siegeValue(g: Game, s: Siege, chance: number): number {
  const d = g.state.players[s.target], p = g.state.players[s.owner];
  const prezzo = g.state.scalars.prezzo || 30;
  const need = Math.max(1, siegeNeed(g, s.target) - s.wins);
  // a ogni vittoria: scudi e grano che i soldati possono portar via, finché ce ne sono
  const perWin = Math.min(Math.max(0, d.scudi), s.n * LOOT_SCUDI) + (Math.min(d.grano * 0.5, s.n * LOOT_GRANO) * prezzo) / 1000;
  const prize = Math.max(0, d.scudi) + Math.min(Math.max(0, d.acri), MAX_ACRI - p.acri) * (COSTS.terre / ACRI_PER_ACQUISTO)
    + Math.max(0, d.servi) * CONQUEST_SERVI * SERVO_VALUE;
  const upkeep = s.n * SOLDO + s.cat * CATAPULT_UPKEEP + s.n * SIEGE_ATTRITION * 0.75 * RECRUIT_COST;
  // dist[k]: probabilità di avere ancora k vittorie da ottenere (il feudo non è ancora caduto)
  let dist = new Map([[need, 1]]);
  let value = 0, w = 1, loot = 0;
  for (let y = 0; y < PEACE_HORIZON && dist.size; y++) {
    const next = new Map<number, number>();
    for (const [k, pr] of dist) {
      value -= w * pr * upkeep;
      // il bottino non supera il tesoro del feudo
      const gain = Math.min(perWin, Math.max(0, d.scudi - loot));
      value += w * pr * chance * gain;
      if (k === 1) value += w * pr * chance * prize;
      else next.set(k - 1, (next.get(k - 1) ?? 0) + pr * chance);
      next.set(k, (next.get(k) ?? 0) + pr * (1 - chance));
    }
    loot += perWin * chance;
    dist = next;
    w *= PEACE_DISCOUNT;
  }
  return value;
}

/**
 * Un signore del computer davanti a una proposta di pace. Il facile accetta
 * quasi sempre, il medio se l'assalto è incerto; il difficile fa i conti:
 * accetta se gli scudi offerti valgono più di quanto renderebbe continuare.
 */
function botAcceptsPeace(g: Game, s: Siege, level: string, rnd: () => number): boolean {
  const st = ss(g), d = g.state.players[s.target];
  const chance = winChance(s.n, defenseOf(d, st.soldati[s.target], st.mura[s.target], s.cat), rnd);
  if (level === 'facile') return rnd() < 0.7;
  if (level === 'medio') return chance < 0.6 || rnd() < 0.25;
  return s.offerta!.price >= siegeValue(g, s, chance);
}

/** L'assedio continua solo se l'assalto ha buone speranze. */
function botSiege(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current;
  // una proposta di pace rimasta in sospeso (per esempio da un salvataggio): si risponde subito
  for (const s of siegesBy(st, me).filter(x => x.offerta)) {
    const price = s.offerta!.price, foe = g.state.players[s.target].name;
    const yes = botAcceptsPeace(g, s, level, rnd);
    settlePeace(g, s, yes);
    log.push(yes ? `accetta la pace da ${foe} per ${price} scudi` : `respinge la pace offerta da ${foe}`);
  }
  for (const s of siegesBy(st, me)) {
    const d = g.state.players[s.target];
    const chance = winChance(s.n, defenseOf(d, st.soldati[s.target], st.mura[s.target], s.cat), rnd);
    if (chance < (level === 'difficile' ? 0.55 : level === 'medio' ? 0.45 : 0.3) && liftSiege(g, s.target).ok) log.push(`toglie l'assedio a ${d.name}`);
  }
}

/** Catapulte che servono per aprire tutte le mura di un feudo. */
const catNeeded = (mura: number) => Math.min(CATAPULT_MAX, Math.ceil(mura * CATAPULTS_PER_RING));

function botWar(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, p = g.player;
  if (st.lastWar[me] === g.state.q || appestata(g, me)) return;
  if (vietato(p, 'marcia') || p.vocazioneDal === g.state.q) return;
  const ps = g.state.players;
  // il bersaglio migliore: molto da prendere, poca difesa
  const live = others(g, me);
  if (!live.length) return;
  const leader = live.reduce((a, i) => (wealthIndex(ps[i]) > wealthIndex(ps[a]) ? i : a), live[0]);
  const army = st.soldati[me] + awayOf(st, me);
  const room = maxArmy(p, army) - awayOf(st, me);
  // in pace con chi ha un trattato, o con chi attende la risposta a una proposta
  const busy = new Set([...siegesBy(st, me).map(s => s.target), ...campaignsBy(st, me).map(c => c.target),
    ...live.filter(i => treatyOf(g, me, i) || treatyOfferBetween(st, me, i)?.from === me)]);
  // Dinastia: un parente si attacca solo dopo aver sciolto tutte le nozze che legano le casate, e solo se tocca a noi scioglierle
  const din = g.state.dinastia;
  const breakable = (i: number) => !!din?.persone && level !== 'facile' && legami(din, me, i).every(m => ripudiabili(din, me).includes(m));
  for (const i of live) if (g.parenti(me, i) && !breakable(i)) busy.add(i);
  // catapulte: quelle nel fortino, più quelle che si possono costruire quest'anno
  const catHome = catapultsOf(st, me);
  const catBuy = (mura: number) => level === 'facile' ? 0 : Math.max(0, Math.min(catNeeded(mura) - catHome, CATAPULT_MAX - catHome - catAwayOf(st, me)));
  // il facile guarda solo oltre il confine; gli altri anche lontano, dove però i soldati restano via due anni
  const targets = (level === 'facile' ? neighbors(g, me) : live).filter(i => !busy.has(i)).map(i => {
    const d = ps[i];
    const far = travelYears(g, me, i) > 1;
    const buy = catBuy(st.mura[i]);
    const cat = Math.min(catHome + buy, catNeeded(st.mura[i]));
    const soldiers = guessSoldiers(g, me, i);
    const defense = defenseOf(d, soldiers, st.mura[i], cat);
    // chi ci ha assalito di recente si ricorda: il medio cerca la rivincita
    const foe = st.wars.some(w => w.attacker === i && w.defender === me && w.q >= g.state.q - 3);
    return { i, loot: lootOf(g, d) * (far ? FAR_LOOT_WEIGHT : 1), defense, leader: i === leader, foe, cat, buy: Math.max(0, cat - catHome), servi: d.servi };
  });
  type T = (typeof targets)[number];
  // le catapulte costano: si tolgono dal bottino. Dove il fellone ha visto il popolo scontento si presentano metà dei volontari: preda migliore
  const net = (x: T) => x.loot * (scontentoVisto(g.state, me, x.i) ? PREDA_SCONTENTA : 1) - x.buy * CATAPULT_COST;
  // un rivale da abbattere: il capofila, o chi ci ha assalito, quando è ben più ricco di noi
  const mine = wealthIndex(p);
  // la carta del regno "abbatti il rivale": il bersaglio della carta è sempre il rivale da abbattere
  const bersaglio = p.regno?.carta?.id === 'abbatti' ? p.regno.carta.bersaglio : undefined;
  const rival = (x: T) => x.i === bersaglio || ((x.leader || x.foe) && wealthIndex(ps[x.i]) > mine * RIVAL_LEAD);
  let t: T | undefined;
  let wanted: number;
  let goal: WarGoal = 'bottino';
  if (level === 'difficile') {
    t = targets.sort((a, b) => (net(b) + (rival(b) ? 3000 : 0)) / (b.defense + 50) - (net(a) + (rival(a) ? 3000 : 0)) / (a.defense + 50))[0];
    if (!t || (net(t) < 1500 && !rival(t))) return;
    if (rival(t) && g.state.q >= DESTROY_FROM_Q && !siegesBy(st, me).length && !siegesOn(st, t.i).length) goal = 'distruzione';
    else if (net(t) < 1500) return;
    wanted = Math.max(WAR_MIN, Math.ceil(t.defense * (goal === 'distruzione' ? 1.7 : 1.5)));
  } else if (level === 'medio') {
    // il medio attacca quando gli conviene: un feudo che può battere e con qualcosa da prendere,
    // o un rivale che corre troppo avanti. Non nei primi anni, e fra una campagna e l'altra
    // lascia riposare l'esercito.
    if (g.state.q < MEDIO_FIRST_WAR || g.state.q - st.lastWar[me] < MEDIO_WAR_REST) return;
    const score = (x: T) => ((net(x) + (rival(x) ? 2000 : 0)) / (x.defense + 50)) * (x.leader ? 2 : 1) * (x.foe ? 2 : 1);
    t = targets.filter(x => (net(x) >= MEDIO_MIN_LOOT || rival(x)) && Math.ceil(x.defense * 1.3) <= room).sort((a, b) => score(b) - score(a))[0];
    if (!t) return;
    // più è facile la vittoria, più è probabile che la tenti; se sta già radunando l'esercito, va avanti
    const easy = Math.min(1, room / Math.max(1, t.defense * 1.3) - 1);
    if (!planOf(st, me, g.state.q) && rnd() > (t.leader || t.foe ? 0.35 : 0.2) + 0.3 * easy) return;
    // contro un rivale, se ha forze per un assedio lungo, punta a distruggerlo
    if (rival(t) && g.state.q >= DESTROY_FROM_Q && t.defense * 1.6 <= room && !siegesBy(st, me).length && !siegesOn(st, t.i).length && rnd() < MEDIO_DESTROY) goal = 'distruzione';
    else if (net(t) < MEDIO_MIN_LOOT) return;
    wanted = Math.max(WAR_MIN, Math.ceil(t.defense * (goal === 'distruzione' ? 1.6 : 1.3)));
  } else {
    t = targets.sort((a, b) => Number(b.leader) - Number(a.leader) || b.loot - a.loot)[0];
    if (!t || rnd() > (t.leader ? 0.2 : 0.1)) return;
    wanted = Math.max(WAR_MIN, Math.floor(p.servi * 0.08));
  }
  if (wanted > room) return;
  // un parente si attacca solo se è un rivale che corre troppo avanti: vale il ripudio
  const kin = g.parenti(me, t.i);
  if (kin && !rival(t)) return;
  // si arruola solo se la vittoria è probabile e la campagna si può pagare
  // Dinastia: un signore vecchio, o senza un erede adulto, attacca solo a vittoria quasi certa
  const careful = level !== 'facile' && prudente(g.state, me);
  if (level !== 'facile' && winChance(wanted, t.defense, rnd) < (careful ? 0.9 : level === 'difficile' ? 0.75 : 0.6)) return;
  const need = Math.max(0, wanted - st.soldati[me]);
  if (p.scudi < need * RECRUIT_COST + t.buy * CATAPULT_COST + wanted * CAMPAIGN_COST + (level === 'medio' ? 300 : 500)) return;
  if (t.buy && !buildCatapults(g, t.buy).ok) return;
  if (t.buy) log.push(`costruisce ${t.buy} trabucchi`);
  // i volontari sono pochi: un esercito grande si mette insieme in più anni, e intanto non si congeda
  if (need > recruitRoom(g)) {
    const k = recruitRoom(g);
    setPlan(g, me, { q: planOf(st, me, g.state.q)?.q ?? g.state.q, n: wanted });
    if (k > 0 && recruit(g, k).ok) log.push(`arruola ${k} soldati (pochi volontari: la campagna aspetta)`);
    return;
  }
  if (need && !recruit(g, need).ok) return;
  if (need) log.push(`arruola ${need} soldati`);
  const merc = warLooms(g, me) ? 0 : mercsOf(g, st, me);
  if (kin && din) {
    for (const m of legami(din, me, t.i)) g.ripudia(m.id);
    log.push(`ripudia le nozze con la casata di ${ps[t.i].name} per muovergli guerra`);
  }
  const r = declareWar(g, t.i, Math.min(wanted, st.soldati[me]), goal, Math.min(t.cat, catapultsOf(st, me)), merc);
  if (r.ok && r.campaign) {
    setPlan(g, me, null);
    const k = r.campaign;
    log.push(`manda ${k.n} soldati${k.cat ? ` e ${k.cat} trabucchi` : ''} contro ${ps[t.i].name} ${goal === 'distruzione' ? 'per distruggerlo' : 'per le risorse'}: battaglia alla fine del ${900 + k.arrive}`);
  }
}

/** Dopo la campagna si tiene solo la guarnigione utile: il resto torna a lavorare. */
function botGarrison(c: BotCtx): void {
  const { g, level } = c;
  const st = ss(g), me = g.state.current;
  if (level === 'facile') return;
  const threat = threatOf(g, me);
  const besieged = siegesOn(st, me).length > 0;
  const keep = Math.max(
    besieged ? Math.ceil(threat * 1.1) : recentlyAttacked(st, me, g.state.q) ? Math.ceil(threat * (level === 'difficile' ? 0.8 : 0.5)) : 0,
    // l'esercito che si sta radunando per una campagna resta sotto le armi
    planOf(st, me, g.state.q)?.n ?? 0,
    // in pace resta il presidio: la milizia del mercante, i soldati contro le rivolte
    presidio(g, level),
  );
  if (st.soldati[me] > keep) disband(g, st.soldati[me] - keep);
}

function botBrigands(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, p = g.player;
  if (st.brigands !== me) return;
  const expectedLoss = Math.max(0, p.credito) * BRIGAND_TAX;
  const tryDrive = st.soldati[me] >= (level === 'difficile' ? Math.max(WAR_MIN, Math.ceil((bandaAccampata(p) * 4) / 3)) : WAR_MIN) && st.lastDrive[me] !== g.state.q;
  if (tryDrive && (level !== 'facile' || rnd() < 0.5)) {
    const r = driveBrigands(g);
    if (r.ok) log.push(r.win ? 'scaccia i briganti dal feudo' : 'prova a scacciare i briganti, ma è respinto');
    if (st.brigands !== me) return;
  }
  const riscatto = riscattoBriganti(p);
  const pay = level === 'difficile' ? expectedLoss > riscatto : level === 'medio' ? p.scudi > 2000 : rnd() < 0.3;
  if (pay && p.scudi >= riscatto && payBrigands(g).ok) log.push(`paga ${riscatto} scudi perché i briganti se ne vadano`);
}

// ---------------------------------------------------------------- agganci

/** Quota della minaccia stimata che il computer tiene a casa quando manda soldati alle condotte. */
export const CONDOTTE_TIENI: Record<string, number> = { facile: 0.3, medio: 0.6, difficile: 0.8 };

/**
 * Il computer guerriero e le condotte: tiene a casa il presidio e una parte della minaccia stimata, arruola (medio e
 * difficile) i volontari che può pagare, e manda gli altri alla potenza che più gli conviene servire: quella di cui ha già
 * il favore, che più visita il suo feudo, e il cui nemico lo visita poco. Il facile prende solo le condotte piccole, a volte.
 */
function botCondotte(c: BotCtx): void {
  const { g, level, rnd, log } = c;
  const st = ss(g), me = g.state.current, p = g.player;
  if (condotteBlock(g, st) || siegesOn(st, me).length || incomingOf(g, me).length) return;
  if (level === 'facile' && rnd() < 0.5) return;
  const reserve = level === 'difficile' ? 800 : 1000;
  const keep = Math.max(presidio(g, level), Math.ceil(threatOf(g, me) * (CONDOTTE_TIENI[level] ?? 0.6)), planOf(st, me, g.state.q)?.n ?? 0);
  const peso = (f: (typeof FACTIONS)[number]) => (CITY_WEIGHTS[p.feudo] ?? CITY_WEIGHTS[4])[FACTIONS.indexOf(f)];
  const valore = (chi: (typeof COMMITTENTI)[number]) => favoreDi(g, me, chi) + 0.5 * peso(chi) - 0.5 * peso(NEMICO[chi]);
  const offerte = condotteVisibili(g, st, me).filter(o => !presa(st, me, o.id) && (level !== 'facile' || o.fascia === 0));
  if (!offerte.length) return;
  const chi = COMMITTENTI.filter(x => offerte.some(o => o.chi === x)).sort((a, b) => valore(b) - valore(a))[0];
  const sue = offerte.filter(o => o.chi === chi).sort((a, b) => b.fascia - a.fascia);
  // i volontari dell'anno, se il tesoro li paga: la condotta rende più dell'arruolamento
  if (level !== 'facile') {
    const voglia = sue.reduce((a, o) => a + o.qty, 0) + keep - st.soldati[me];
    const k = Math.min(voglia, recruitRoom(g), Math.floor(Math.max(0, p.scudi - reserve) / RECRUIT_COST));
    if (k > 0 && recruit(g, k).ok) log.push(`arruola ${k} soldati per le condotte`);
  }
  for (const o of sue) {
    const n = Math.min(o.qty, st.soldati[me] - keep);
    if (n < CONDOTTA_MIN) break;
    if (takeCondotta(g, o.id, n).ok) log.push(`manda ${n} soldati al servizio dei ${chi}`);
  }
}

/** Il giogo che il computer vuole almeno ottenere, in multipli del dono, per chiamare una potenza. */
export const CHIAMATA_CONVIENE = 5;
/** Il computer chiama la potenza solo contro chi è in testa, e lo supera almeno di tanto in ricchezza. */
export const CHIAMATA_DISTACCO = 1.25;

/**
 * Il computer amico di una potenza (medio e difficile) la chiama per fermare chi è in testa: solo contro il signore più
 * ricco, se è molto più ricco di lui e il giogo che pagherebbe vale molte volte il dono.
 */
function botChiamata(c: BotCtx): void {
  const { g, level, log } = c;
  if (level === 'facile' || !g.state.options.condotte) return;
  const st = ss(g), me = g.state.current, p = g.player;
  const amiche = potenzeAmiche(g, me);
  if (!amiche.length || p.scudi < CHIAMATA_DONO + (level === 'difficile' ? 800 : 1500)) return;
  const ps = g.state.players, rivali = others(g, me);
  if (!rivali.length) return;
  const t = rivali.reduce((a, b) => (wealthIndex(ps[b]) > wealthIndex(ps[a]) ? b : a));
  if (wealthIndex(ps[t]) < CHIAMATA_DISTACCO * wealthIndex(p) || giogoDovuto(st, g, t) < CHIAMATA_CONVIENE * CHIAMATA_DONO) return;
  const f = amiche.find(x => !callPowerBlock(g, t, x));
  if (f && callPower(g, t, f).ok) log.push(`chiama ${f} contro ${ps[t].name}, il più ricco`);
}

/** Favore di un rivale presso una potenza da cui il computer si sente minacciato. */
export const DONO_MINACCIA = 40;
/** Il computer dona finché non è amico della potenza, con un margine contro l'oblio; poi smette. */
export const DONO_BASTA = FAVORE_AMICO + 2;

/**
 * Le contromosse del computer (medio e difficile): chi è fra i due più ricchi, o porta un giogo, compra con l'oro
 * l'amicizia della potenza di cui un rivale è più vicino a essere amico, perché non possa chiamarla contro di lui; solo
 * quella, e solo fino all'amicizia. Fa il conto: compra l'amicizia solo se i doni che mancano costano meno del giogo che
 * la potenza gli chiederebbe oggi.
 */
function botDoni(c: BotCtx): void {
  const { g, level, log } = c;
  if (level === 'facile' || !g.state.options.condotte) return;
  const st = ss(g), me = g.state.current, ps = g.state.players;
  const rivali = others(g, me);
  const piuRicchi = [me, ...rivali].sort((a, b) => wealthIndex(ps[b]) - wealthIndex(ps[a])).slice(0, 2);
  if (!piuRicchi.includes(me) && !gioghiSu(st, me).length) return;
  const minacce = COMMITTENTI
    .map(f => ({ f, top: Math.max(0, ...rivali.filter(j => !g.parenti(me, j)).map(j => favoreDi(g, j, f))) }))
    .filter(x => x.top >= DONO_MINACCIA && favoreDi(g, me, x.f) < Math.min(DONO_TETTO, DONO_BASTA))
    .sort((a, b) => b.top - a.top)
    .slice(0, 1);
  for (const { f } of minacce) {
    const mancano = Math.ceil((DONO_BASTA - favoreDi(g, me, f)) / DONO_FAVORE);
    if (mancano * donoCosto(g) > giogoDovuto(st, g, me)) continue;
    for (let k = 0; k < 2 && favoreDi(g, me, f) < DONO_BASTA && !giftPowerBlock(g, f) && g.player.scudi > donoCosto(g) * (level === 'difficile' ? 6 : 10); k++) {
      const r = giftPower(g, f);
      if (r.ok) log.push(`manda un dono a ${f} (${r.costo} scudi)`);
    }
  }
}

export const rules: ExpansionRules = {
  id: ID,
  init: (state): SpadeState => {
    let h = 2166136261;
    for (const v of [...state.rngState, state.players.length, 0x5bade]) h = Math.imul(h ^ v, 16777619) >>> 0;
    return {
      mura: state.players.map(() => 0),
      soldati: state.players.map(() => 0),
      rango: state.players.map(() => 0),
      catapulte: state.players.map(() => 0),
      brigands: null,
      pendingMove: null,
      marcia: [],
      assedi: [],
      campagne: [],
      torri: state.players.map(() => 0),
      muraNuove: state.players.map(() => 0),
      lastWar: state.players.map(() => -1),
      lastDrive: state.players.map(() => -1),
      spia: state.players.map(() => -1),
      wars: [],
      mail: [],
      inbox: [],
      rng: [h],
    };
  },

  addPlayer(state, i) {
    growPerPlayer(state.ext as SpadeState, i, {
      mura: () => 0, muraNuove: () => 0, soldati: () => 0, catapulte: () => 0, torri: () => 0, lastWar: () => -1, lastDrive: () => -1, spia: () => -1,
      leve: () => null, giocata: () => -1, mercenari: () => null, tregue: () => -1, piani: () => null, carte: () => [],
    });
  },

  // mazzo dell'espansione: ogni carta che il signore non ha già in mano (traditore e tregua solo con altri signori)
  deck(g) {
    const st = ss(g), me = g.state.current, rivals = others(g, me).length > 0;
    return CARTE_ID.filter(id => !cardOf(st, me, id) && (id === 'mercenari' || rivals))
      .map(id => ({ id: CARTA_EVENT[id], w: CARTA_PESO }));
  },

  onCard(g, id) {
    const st = ss(g), me = g.state.current, card = cartaOfEvent(id);
    if (!card) return;
    const c = drawCard(g, st, me, card, roll(st));
    note(g, me, 'cardDrawn', { card: CARTE_ID.indexOf(card), n: c.n ?? 0 });
  },

  onTurnStart(g) {
    const st = ss(g), me = g.state.current;
    for (const id of expireCards(g, st, me)) note(g, me, 'cardLost', { card: CARTE_ID.indexOf(id) });
    st.inbox = st.mail.filter(m => m.to === me).map(m => m.d);
    st.mail = st.mail.filter(m => m.to !== me);
    treatyTurn(g);
    allianceTurn(g);
    // la protezione: richieste e carte scadute, patti finiti, e il soccorso contro gli eserciti in marcia verso un protetto
    inizioTurnoProtezione(protCtx(g, true));
    // le condotte: il favore si dimentica un poco, e tornano i soldati del servizio finito
    if (g.state.options.condotte) {
      oblioFavore(g.player);
      ritorni(condCtx(g, true));
      annotaTesoro(st, g);
    }
    // le schiere che arrivano a casa: la malattia ne ha portati via fino al 5% per anno di viaggio
    const home = (st.marcia ?? []).filter(m => m.owner === me && m.back <= g.state.q);
    if (home.length) {
      const rnd = roll(st);
      for (const m of home) {
        const lost = INT(m.n * MARCH_SICKNESS * m.anni * rnd());
        st.soldati[me] += m.n - lost;
        if (m.cat) (st.catapulte ??= g.state.players.map(() => 0))[me] = catapultsOf(st, me) + m.cat;
        st.inbox.push({ k: 'returned', n: m.n - lost, lost, anni: m.anni, from: m.from, cat: m.cat ?? 0, ...(m.franchi ? { franchi: true } : {}) });
        note(g, me, 'returned', { n: m.n - lost, lost, anni: m.anni, from: m.from, ...(m.franchi ? { franchi: 1 } : {}) });
      }
      st.marcia = st.marcia!.filter(m => !home.includes(m));
    }
  },

  // Dinastia: l'erede si trasferisce: mura e torri restano ai fratelli, e chi assediava la città vecchia torna a casa
  onTrasferimento(g, i, da) {
    const st = ss(g);
    st.mura[i] = 0;
    if (st.muraNuove) st.muraNuove[i] = 0;
    if (st.torri) st.torri[i] = 0;
    for (const s of siegesOn(st, i)) {
      goHome(g, st, s.owner, s.n, s.cat, i);
      send(st, s.owner, { k: 'lifted', by: i });
    }
    st.assedi = (st.assedi ?? []).filter(s => s.target !== i);
    void da;
  },

  // Dinastia: niente nozze fra signori in guerra (assedio, eserciti in marcia)
  ostili(g, i, j) {
    const st = ss(g);
    return (st.assedi ?? []).some(s => isPair(s.owner, s.target, i, j)) || (st.campagne ?? []).some(c => isPair(c.owner, c.target, i, j));
  },

  onEvent(g, eventId, outcome) {
    const st = ss(g), me = g.state.current, p = g.player;
    // la visita chiamata: piegarsi o perdere porta il giogo; vincere la respinge
    const ph = g.state.phase;
    if (ph.kind === 'evento' && ph.chiamata && ph.faction) {
      const opt = (outcome as { option?: string }).option;
      esitoVisita(giogoCtx(g), ph.chiamata.da, ph.faction, ph.chiamata.giogo, opt === 'sottomettersi', outcome.win);
    }
    // i mercenari del fortino hanno combattuto contro l'orda: se ne vanno
    if (factionOfEvent(eventId) && outcome.win !== undefined && st.mercenari?.[me]) st.mercenari[me] = null;
    // la rivolta del popolo: i soldati del fortino la reprimono, se il signore lo ordina
    if (eventId === RIOT_EVENT) repress(g, outcome);
    if (!RAID_EVENTS.includes(eventId)) return;
    const persa = outcome.choice === 'riscatto' || outcome.scudi < 0;
    if (st.mura[me] > 0) wallShield(p, st.mura[me], outcome);
    // i briganti di un borgo abbandonato sono di casa: se non li si batte si accampano nel feudo, e non si mandano sugli altri
    if (eventId === BRIGAND_EVENT && ph.kind === 'evento' && ph.covo) {
      if (persa) {
        st.brigands = me;
        st.covo = ph.covo;
        note(g, me, 'brigandsCovo', {});
      }
      return;
    }
    // i briganti diventano una pedina: chi li ha subiti li manda su un avversario
    if (eventId === BRIGAND_EVENT && outcome.choice && others(g, me).length) {
      if (p.bot) {
        st.pendingMove = me;
        const r = roll(st);
        moveBrigands(g, botBrigandTarget(g, p.bot, r));
      } else {
        st.pendingMove = me;
      }
    }
  },

  // contro le orde delle fazioni un soldato vale tre nemici (sei servi), ogni cerchia di mura +20% di difesa
  // in guerra il denaro costa di più
  usuryExtra: g => warUsury(g, g.state.current),

  // cigno nero: in guerra il grande esercito è enorme, perché i principi hanno soldati e mura
  cignoNero: 4,

  // cigno nero, la leva dei Franchi: gli uomini partono per la guerra contro gli Ungari; dopo LEVA_ANNI
  // anni ne torna a casa una parte (dal 50 all'80%), come una schiera che rientra da una campagna
  esercito: g => Math.max(0, ss(g).soldati[g.state.current] ?? 0) + awayOf(ss(g), g.state.current),

  leva: {
    soldati: g => ss(g).soldati[g.state.current],
    parti(g, dalFortino, totale) {
      const st = ss(g), me = g.state.current;
      st.soldati[me] -= dalFortino;
      const tornano = INT(totale * (LEVA_RITORNO[0] + (LEVA_RITORNO[1] - LEVA_RITORNO[0]) * roll(st)()));
      (st.marcia ??= []).push({ owner: me, n: tornano, back: g.state.q + LEVA_ANNI, anni: 0, from: me, franchi: true });
      note(g, me, 'leva', { n: totale, servi: totale - dalFortino });
    },
  },

  // l'assalto a un covo: i soldati caduti; finito il covo, la banda accampata che ne veniva se ne va
  furtoScoperto: marciaPerFurto,

  onCovo(g, nome, soldati, finito) {
    const st = ss(g), me = g.state.current;
    // l'assalto al covo è una battaglia: chi assale, anche vincendo, non "difende" (la milizia del mercante non sale)
    combatteRango(g, me, st.soldati[me], soldati, false);
    st.soldati[me] -= soldati;
    if (finito && st.brigands === me && st.covo === nome) {
      st.brigands = null;
      delete st.covo;
    }
  },

  arruolati: g => levyOf(g, g.state.current).n,

  perdeSoldati(g, n) {
    ss(g).soldati[g.state.current] -= n;
  },

  combatteSoldati(g, caduti, vinta) {
    const me = g.state.current;
    combatteRango(g, me, ss(g).soldati[me], caduti, vinta);
  },

  // le ere: le cerchie contano per l'opera, anche quelle che si stanno costruendo quest'anno
  cerchieOpera: (g, i) => muraTotaliOf(ss(g), i),
  guarnigione: (g, i) => ({ soldati: ss(g).soldati[i], mura: ss(g).mura[i] }),

  restaMilitare(g, i) {
    const st = ss(g), p = g.state.players[i];
    let s = Math.max(0, MURA_MAX - muraTotaliOf(st, i)) * costoMura(p);
    for (let l = torriOf(st, i); l < TORRE_COST.length; l++) s += TORRE_COST[l];
    return s + Math.max(0, CATAPULT_MAX - catapultsOf(st, i)) * CATAPULT_COST;
  },
  factionDefense(g) {
    const st = ss(g), me = g.state.current;
    return { soldati: (st.soldati[me] * forzaInBattaglia(rangoOf(st, me)) + mercsOf(g, st, me)) * SOLDIER_VS_HORDE, mura: 1 + WALL_VS_HORDE * st.mura[me] };
  },

  // la visita chiamata: arriva al posto dell'imprevisto
  // l'anno delle condotte i committenti combattono la loro guerra: non intercettano le ondate
  fazioneInGuerra: (g, f, q) => !!g.state.options.condotte && isCondotteYear(q) && (COMMITTENTI as readonly FactionId[]).includes(f),
  visitaChiamata: g => (g.state.options.condotte ? visita(giogoCtx(g)) : null),

  onIncome(g, amount) {
    const st = ss(g), me = g.state.current;
    if (g.state.options.condotte) {
      annotaRendita(st, g, amount);
      pagaGioghi(giogoCtx(g));
    }
    if (st.brigands !== me || amount <= 0) return;
    const loss = INT(amount * BRIGAND_TAX);
    g.player.scudi -= loss;
    note(g, me, 'brigandTax', { loss });
  },

  beforeYearEnd(g) {
    const st = ss(g), me = g.state.current, p = g.player;
    // una decisione rimasta in sospeso: i briganti vanno sul più ricco
    if (st.pendingMove === me) moveBrigands(g, botBrigandTarget(g, 'difficile', roll(st)));
    // il soldo spetta anche a chi è lontano (non a chi è in aiuto a un alleato: lo paga lui); le catapulte vogliono manutenzione
    const army = st.soldati[me] + awayOf(st, me) - aidAwayOf(st, me) - condottieriOf(st, me);
    const cat = catapultsOf(st, me) + catAwayOf(st, me);
    const soldo = army * SOLDO + cat * CATAPULT_UPKEEP;
    if (soldo > 0) {
      p.scudi -= soldo;
      note(g, me, 'army', { soldati: army, soldo, mura: st.mura[me], cat });
    }
    // il protetto paga la quota dell'anno al protettore
    pagaProtezione(protCtx(g));
  },

  accordo(g, i, j) {
    const a = allianceOf(ss(g), i);
    if (a && alleati(ss(g), i, j)) return { alleanza: true, dal: a.dal };
    const t = treatyOf(g, i, j);
    return t ? { alleanza: false, dal: t.dal } : null;
  },
  rompeAccordo,

  // tutte le battaglie dell'anno si combattono quando tutti hanno giocato; poi le mura nuove sono pronte
  onYearClose(g) {
    resolveBattles(g);
    ss(g).esitiAnimati = undefined;
    rimandaAiuti(g);
    completaMura(ss(g));
    chiudiAnnoCondotte(condCtx(g));
  },

  // battaglie animate: gli scontri dell'anno, visti su una copia; poi gli esiti del campo al posto dei dadi
  anteprimaBattaglie(copia) {
    const out: Scontro[] = [];
    spia = s => out.push(s);
    try {
      resolveBattles(copia);
    } finally {
      spia = null;
    }
    return out;
  },
  esitiBattaglie(g, esiti) {
    ss(g).esitiAnimati = esiti;
  },

  // saldo dei cittadini: chi subisce un assalto perde gente, la lunga pace ne attira
  migrazione: g => [vocePace(ss(g), g.state.current, g.state.q)],

  botBeforeTrade: botBrigands,

  // Dinastia: casata madre e rami cadetti si prestano soldati, al più metà di quelli nel fortino di chi presta
  prestiti: {
    beni: ['soldati'],
    ha: (g, i) => ss(g).soldati[i] ?? 0,
    limite: (g, _chi, a) => (appestata(g, a) ? 0 : Math.floor((ss(g).soldati[a] ?? 0) / 2)),
    sposta(g, da, a, _bene, qty) {
      const st = ss(g);
      st.soldati[da] -= qty;
      arruolaRango(st, a, qty, rangoOf(st, da));
      st.soldati[a] += qty;
    },
    dispaccio: (g, to, d) => send(ss(g), to, { k: 'casata', d }),
    // il computer chiede soldati quando un assedio è più forte del suo fortino
    bisogno(g, i) {
      const st = ss(g), n = siegesOn(st, i).reduce((a, s) => a + s.n, 0);
      return n > st.soldati[i] ? { bene: 'soldati', qty: n - st.soldati[i] } : null;
    },
  },

  botBeforeInvest(c) {
    botAnswerTreaties(c);
    botAnswerAlliances(c);
    botAnswerProtezione(c);
    botAlliance(c);
    botProtezione(c);
    botCards(c);
    botBrigands(c);
    botSpy(c);
    botTreaty(c);
    botUnderSiege(c);
    botDefend(c);
    botAskAid(c);
    botSiege(c);
    botJoinAlly(c);
    botWar(c);
    botCondotte(c);
    botChiamata(c);
    botDoni(c);
    botGarrison(c);
  },
};

/** Le costanti regolabili dalle Impostazioni (src/impostazioni/registro.ts): si cambiano qui sotto, senza toccare le altre. */
export const REGOLABILI = {
  get SOLDIER_VS_HORDE() { return SOLDIER_VS_HORDE; },
  set SOLDIER_VS_HORDE(v: number) { SOLDIER_VS_HORDE = v; },
  get WALL_VS_HORDE() { return WALL_VS_HORDE; },
  set WALL_VS_HORDE(v: number) { WALL_VS_HORDE = v; },
  get WALL_BONUS() { return WALL_BONUS; },
  set WALL_BONUS(v: number) { WALL_BONUS = v; },
  get WALL_MEN() { return WALL_MEN; },
  set WALL_MEN(v: number) { WALL_MEN = v; },
  get LEVY_STRENGTH() { return LEVY_STRENGTH; },
  set LEVY_STRENGTH(v: number) { LEVY_STRENGTH = v; },
  get MILITIA() { return MILITIA; },
  set MILITIA(v: number) { MILITIA = v; },
  get VOLUNTEERS() { return VOLUNTEERS; },
  set VOLUNTEERS(v: number) { VOLUNTEERS = v; },
  get VOLUNTEERS_WAR() { return VOLUNTEERS_WAR; },
  set VOLUNTEERS_WAR(v: number) { VOLUNTEERS_WAR = v; },
  get LOOT_SCUDI() { return LOOT_SCUDI; },
  set LOOT_SCUDI(v: number) { LOOT_SCUDI = v; },
  get LOOT_GRANO() { return LOOT_GRANO; },
  set LOOT_GRANO(v: number) { LOOT_GRANO = v; },
  get SIEGE_KILL() { return SIEGE_KILL; },
  set SIEGE_KILL(v: number) { SIEGE_KILL = v; },
  get SIEGE_BURN() { return SIEGE_BURN; },
  set SIEGE_BURN(v: number) { SIEGE_BURN = v; },
  get SIEGE_ATTRITION() { return SIEGE_ATTRITION; },
  set SIEGE_ATTRITION(v: number) { SIEGE_ATTRITION = v; },
  get BOMBARD_KILL() { return BOMBARD_KILL; },
  set BOMBARD_KILL(v: number) { BOMBARD_KILL = v; },
  get MARCH_SICKNESS() { return MARCH_SICKNESS; },
  set MARCH_SICKNESS(v: number) { MARCH_SICKNESS = v; },
  get CAPITANO_FORZA() { return CAPITANO_FORZA; },
  set CAPITANO_FORZA(v: number) { CAPITANO_FORZA = v; },
  get SOLDO() { return SOLDO; },
  set SOLDO(v: number) { SOLDO = v; },
  get BRIGAND_BAND() { return BRIGAND_BAND; },
  set BRIGAND_BAND(v: number) { BRIGAND_BAND = v; },
  get BRIGAND_BAND_RANGO() { return BRIGAND_BAND_RANGO; },
  set BRIGAND_BAND_RANGO(v: number) { BRIGAND_BAND_RANGO = v; },
  get BRIGAND_PAY_TESTA() { return BRIGAND_PAY_TESTA; },
  set BRIGAND_PAY_TESTA(v: number) { BRIGAND_PAY_TESTA = v; },
  get BRIGAND_PAY_TESORO() { return BRIGAND_PAY_TESORO; },
  set BRIGAND_PAY_TESORO(v: number) { BRIGAND_PAY_TESORO = v; },
  get BRIGAND_TAX() { return BRIGAND_TAX; },
  set BRIGAND_TAX(v: number) { BRIGAND_TAX = v; },
};
