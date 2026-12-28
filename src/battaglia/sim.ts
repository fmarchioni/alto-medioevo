/**
 * Prototipo dell'assalto a una città: la simulazione (pura, senza DOM, col caso seminato).
 * Coordinate di griglia della vista moderna (src/ui/citta/layout.ts); tempi in secondi, distanze in tessere.
 * Ogni omino vale `per` soldati. La pagina è tools/assalto.html, la taratura tools/assalto/taratura.test.ts.
 */
import { C, cityModel, hash, isWater, RING_2, tileKey, type CityExtra, type CityModel, type CityObject, type Smontata } from '../ui/citta/layout';
import type { PagamentoResa } from '../domain/resa';
import type { Player } from '../domain/types';
import COMBATTIMENTO from './combat_config.json';
import { Regista } from './regista';

export type Gruppo = 'arcieri' | 'fanti' | 'catapulte' | 'cavalieri';
/** I gruppi che si muovono a ordini: quelli di chi comanda, e il trabucco che il computer manda da solo contro le torri (suTorri). */
type Mossa = Gruppo | 'staccato';

/**
 * Soldati per omino: una battaglia ha al più COMBAT.scala.omini omini per parte (contando la milizia di chi difende), e ognuno vale
 * almeno 5 uomini.
 */
export const perOmino = (soldati: number, difesa: number) => Math.max(5, Math.ceil(Math.max(soldati, difesa) / COMBATTIMENTO.scala.omini));

/** Gli omini di chi assale, fra fanti e arcieri (chi c'è ha almeno un omino). */
export function divisione(n: number, soldati: number, arcieri: number): { fanti: number; arcieri: number } {
  const q = (n * arcieri) / Math.max(1, soldati);
  const arc = arcieri <= 0 ? 0 : arcieri >= soldati ? n : Math.max(1, Math.min(n - 1, Math.round(q)));
  return { fanti: n - arc, arcieri: arc };
}

/** La milizia dei popolani: prende le armi solo se il feudo non ha soldati (il mercante senza milizia). */
export const miliziaDi = (difensori: number, servi: number) => (difensori > 0 ? 0 : Math.floor(servi * 0.1));

/** La parte di arcieri in una schiera di guerra (chi assale; chi difende in campo aperto). */
export let ARCIERI_GUERRA = 0.45;

/**
 * La schiera di chi assale in una guerra fra signori, come sarà sul campo: fanti, arcieri (il 45% dei soldati) e trabucchi.
 * La usa anche la città, per far uscire dalla caserma la colonna che parte per la guerra.
 */
export function schieraGuerra(soldati: number, difensori: number, servi: number, trabucchi: number): { fanti: number; arcieri: number; trabucchi: number } {
  const per = perOmino(soldati, difensori + miliziaDi(difensori, servi));
  const n = Math.max(soldati > 0 ? 1 : 0, Math.round(soldati / per));
  return { ...divisione(n, soldati, soldati * ARCIERI_GUERRA), trabucchi };
}
export type Parte = 'att' | 'dif';
export type Tipo = 'arciere' | 'fante' | 'milizia' | 'catapulta';

export interface Setup {
  /** esercito mandato: soldati (arcieri e fanti) e catapulte */
  soldati: number;
  /** quanti dei soldati sono arcieri (se manca, 45 su cento) */
  arcieri?: number;
  catapulte: number;
  /** il feudo assalito */
  difensori: number;
  servi: number;
  mura: number;
  feudo?: number;
  acri?: number;
  seme?: number;
  /** il tesoro e i granai del feudo assalito */
  scudi?: number;
  grano?: number;
  /**
   * Le fazioni (tools/fazioni.html). `cavalli`: quanti fanti e quanti arcieri vanno a cavallo (da 0 a 1); `arieti`: macchine che
   * battono le porte da sotto, al posto delle catapulte (stanno nello stesso gruppo: un esercito ha le une o gli altri);
   * `aspetto`: l'atlante di AoE di ciascun tipo, a piedi e a cavallo (solo per il disegno; più atlanti separati da virgole si alternano); `incendio`: chi è entrato dà fuoco
   * alle case (la distruzione totale).
   */
  cavalli?: { fanti?: number; arcieri?: number };
  arieti?: number;
  aspetto?: Partial<Record<'fante' | 'arciere' | 'cavaliere' | 'arciereACavallo' | 'ariete', string>>;
  incendio?: boolean;
  /** il modo di combattere di chi assale (Strategia): per la fazione, i briganti o il signore guidati dal computer */
  strategia?: Strategia;
  /**
   * il modo di combattere di chi difende: la formazione dei fanti, quando carica la cavalleria e, senza mura, dove stanno gli
   * arcieri (senza mura metà della guarnigione combatte a terra con l'arco, come sulle mura); il trabucco non conta
   */
  strategiaDif?: Strategia;
  /** rango medio dei soldati di ciascuna parte (RANGHI: 0 recluta, 1 medio, 2 veterano; anche fra due); se manca, medio */
  rango?: { att?: number; dif?: number };
  /** quanto valgono di più i soldati di chi difende (Orlando Spaccamontagne); se manca, 1 */
  vigore?: number;
  /** nel gioco: la città vera del signore assalito (il suo feudo e cityExtra); se manca, una città di prova coi mercati e gli opifici pieni */
  citta?: { signore: Player; extra: CityExtra };
  /**
   * La battaglia in campo aperto (i briganti, tools/briganti.html): chi difende esce dalle mura e si schiera davanti alla porta coi
   * suoi `difensori` (una parte arcieri, `arcieri`) e `milizia` servi armati alla meglio; chi assale gli viene incontro dal bosco.
   * Niente saccheggio né resa: vince chi resta in campo.
   */
  campale?: { milizia: number; arcieri?: number };
  /**
   * I servi che prendono le armi accanto ai `difensori` (le fazioni, miliziaOrde): `uomini` in tutto, di cui `arcieri` con
   * l'arco da caccia; `merli`: la parte dei soldati che sale sulle mura (se manca metà). Se manca, la regola di sempre (miliziaDi).
   */
  popolo?: { uomini: number; arcieri: number; merli?: number };
  /** la cavalleria di ciascuna parte (uomini, presi dai fanti): vedi CAVALLERIA */
  cavalleria?: { att?: number; dif?: number };
  /**
   * Una guerra fra signori o con una città vicina (non le fazioni né i briganti): dietro le mura chi difende ha la tenacia e la
   * porta di COMBAT.fraSignori, tarate perché chi assale con COMBAT.vantaggioDifesa volte i soldati vinca una volta su due.
   */
  fraSignori?: boolean;
  /** la battaglia a tabella (regista.ts): senza mura, chi cade e la rotta li decide la tabella (prova, 2026-12-10) */
  tabella?: boolean;
  /** l'aiuto che i borghi amici manderebbero a chi difende, se il messaggero passa (SOCCORSO): soldati e servi armati */
  soccorso?: {
    soldati: number; servi: number;
    /** a chi si chiede aiuto, se non solo ai borghi: per esempio "ai borghi e a Capua" (le città vicine, src/domain/vicine.ts) */
    amici?: string;
    /** chi difende è il computer e chiede aiuto da sé (aiutoDelComputer): quando il nemico entra, o ha perso SOCCORSO.disperati dei suoi */
    computer?: true;
  };
  /**
   * I soldati delle città vicine amiche (src/domain/vicine.ts), che marciano verso la città (RINFORZI): `km` quanti ne hanno
   * ancora da fare quando la battaglia comincia; `avvisati` se sono partiti all'allarme delle torri di guardia (sono già per
   * strada), se no partono quando il messaggero passa e arriva da loro.
   */
  rinforzi?: { citta: number; nome: string; soldati: number; km: number; avvisati: boolean }[];
}

export interface Unita {
  id: number;
  parte: Parte;
  tipo: Tipo;
  x: number;
  y: number;
  /** direzione in cui guarda (griglia) */
  dx: number;
  dy: number;
  hp: number;
  max: number;
  /** quando ha parato l'ultimo colpo in mischia (la scintilla dello scudo) */
  parato?: number;
  /** secondi al prossimo colpo */
  cd: number;
  /** secondi dall'ultimo colpo dato (per l'animazione) */
  colpo: number;
  /** colpi dati finora */
  colpi: number;
  moto: boolean;
  passo: number;
  /** tessera di mura su cui sta (arcieri della guarnigione) */
  posto?: number;
  /** un servo in armi, non un soldato (Setup.popolo) */
  popolano?: true;
  /** sceso dalle mura durante il saccheggio: va a tirare su chi saccheggia */
  sortita?: boolean;
  /** assalitore staccato dal saccheggio per dare la caccia a uno di quelli della sortita (il suo id) */
  caccia?: number;
  /** difensore uscito dalla porta sfondata contro le macchine che tirano sulle case (incursioni) */
  incursione?: boolean;
  /** il messaggero ai borghi (chiediAiuto): non combatte, corre */
  messo?: true;
  /** l'arciere di vedetta in cima a una torre di guardia (Assalto.vedette): ci resta finché la torre non crolla */
  vedetta?: Struttura;
  /** venuto dai borghi (SOCCORSO) o da una città vicina (RINFORZI): non è del feudo, e i suoi caduti li contano loro */
  soccorso?: true;
  /** venuto da una città vicina: l'indice in Setup.rinforzi (rinforziPersi) */
  rinforzo?: number;
  ozio: number;
  /** a cavallo (le fazioni): più veloce e più forte, e il primo colpo è una carica */
  cavallo?: boolean;
  /** l'ariete (nel gruppo delle catapulte): batte le porte da sotto */
  ariete?: boolean;
  /** il trabucco che il computer che assale manda da solo contro le torri di guardia (suTorri): fuori dal gruppo delle catapulte */
  staccato?: boolean;
  /** l'atlante con cui disegnarlo, se non quello del suo tipo (Setup.aspetto) */
  aspetto?: string;
  /** di chi difende, agli ordini di chi gioca (Assalto.esci, vai: USCITE): le porte chiuse gli si aprono */
  fuori?: true;
  /** di chi assale: agli ordini di chi gioca con la pulsantiera semplice (Assalto.attacca, manda) */
  comandato?: true;
  morto?: number;
  /** il suo gruppo è in rotta: scappa e non obbedisce più */
  rotta?: boolean;
  /** fuori dalla battaglia: tornato al campo, o chiuso nel palazzo */
  via?: boolean;
  slot?: [number, number];
  /** con gli arcieri ai fianchi (Assalto.schema), il fianco: ognuno va in rotta per conto suo */
  blocco?: number;
  /** della cavalleria (Setup.cavalleria): un fante a cavallo che aspetta la carica (Assalto.caricaCavalleria) */
  squadrone?: boolean;
  /** in campo aperto: il suo posto nella schiera di chi difende */
  linea?: [number, number];
  /** arrivato al posto: ci resta anche se lo spingono un poco */
  fermo?: boolean;
  /** direzione e andatura da disegnare, senza i sussulti della calca */
  fx: number;
  fy: number;
  va: boolean;
  vx: number;
  vy: number;
}

export interface Struttura {
  o: CityObject;
  hp: number;
  max: number;
  forte: boolean;
  /** abbattuta: ci si passa sopra */
  giu: boolean;
  /** posizione lungo la cerchia esterna, -1 se non ne fa parte */
  giro: number;
  colpita: number;
  /** px di mondo tolti all'altezza dei tratti (le torri un po' di più): le mura più basse dei primi livelli, nella città */
  bassa?: number;
  /** solo disegno: quanto è alzata la grata della porta (0 chiusa, 1 aperta), per chi ci passa (campo.ts, Cancelli) */
  aperta?: number;
}

export interface Proiettile {
  tipo: 'freccia' | 'pietra';
  x0: number; y0: number; z0: number;
  x1: number; y1: number; z1: number;
  t: number;
  durata: number;
  bersaglio?: Unita;
  /** a chi era diretta, anche se lo manca */
  verso?: Unita;
  danno: number;
  struttura?: Struttura;
  /** la pietra del trabucco tirata agli uomini (Mirino 'unita'): ferisce chi le cade vicino */
  uomini?: boolean;
}

export interface Ordine {
  tipo: 'muovi' | 'attacca';
  gx: number;
  gy: number;
  s?: Struttura;
  /** dato da solo, al via: caduta la porta, gli arcieri seguono i fanti */
  auto?: boolean;
  /** i trabucchi che puntano gli uomini (Mirino 'unita') si portano a tiro di questo punto */
  uomini?: boolean;
  /** messo dagli schemi (Assalto.schema): si ricalcola seguendo i fanti, non con traccia */
  schema?: boolean;
  campo: Float32Array;
  versione: number;
}

export type Fine = 'bottino' | 'conquista' | 'rotta' | 'tramonto' | 'ritirata' | 'resa' | 'sbaragliati';
export type Evento = { tipo: 'crollo' | 'colpo' | 'scheggia' | 'incendio' | 'olio' | 'ariete' | 'campo' | 'rotta' | 'sacco' | 'ondata' | 'vita' | 'schermaglia' | 'incursione' | 'carica' | 'aiuto' | 'rinforzi'; gx: number; gy: number; s?: Struttura; chi?: Gruppo | 'difensori'; z?: number; aiuto?: StatoAiuto; r?: number };
/** Il messaggero ai borghi: corre, l'hanno preso, è passato, il soccorso è arrivato. */
export type StatoAiuto = 'corre' | 'preso' | 'passato' | 'arrivato';

export let DURATA = 300;
/** secondi da tenere la piazza del palazzo per cominciare il saccheggio */
export let PRESA = 8;
/** il saccheggio va a ondate: la parte del bottino di ciascuna, quanto dura, e la pausa prima della prossima (secondi) */
export const ONDATE = [0.4, 0.35, 0.25];
export let ONDATA = 10, PAUSA = 35;
/**
 * La schermaglia, comandata dal difensore durante il saccheggio: escono da dietro le case `arcieri` arcieri e `fanti` soldati
 * (omini), ma la difesa del tutto per tutto ne perde `costo` (parte di quella che uscirebbe adesso, almeno `minimo` omini).
 * Una ogni `ricarica` secondi. Il computer ne usa al più `auto` della sua riserva.
 */
export const SCHERMAGLIA = { arcieri: 2, fanti: 2, costo: 0.1, minimo: 2, ricarica: 8, auto: 0.4 };
/**
 * L'aiuto dei borghi (Setup.soccorso, Assalto.chiediAiuto): chi difende manda un messaggero a cavallo. Esce da una casa vicino
 * alla porta con meno nemici attorno e corre al bordo del campo. Gli assalitori fuori dalle mura lo inseguono se passa entro
 * `vista` tessere (al più `inseguitori` fanti), la loro cavalleria entro `vistaCav`; gli arcieri gli tirano come a tutti; chi è
 * dentro la città non lo insegue. `vita`: la sua vita rispetto a un cavaliere. Passato, dopo `ritardo` secondi il soccorso entra
 * dal punto in cui è uscito e va addosso al nemico da solo, come le schermaglie. `campagna`: le tessere di campo aperto che
 * deve avere almeno davanti alla porta (a est la città tocca il bordo, e da lì non si va). Finché il nemico non è entrato in
 * città (Assalto.entrato) prende una porta a sorte, e lo si insegue; entrato il nemico, esce dalla porta con meno nemici
 * attorno e nessuno gli va dietro (provato il 2026-12-21: scegliendo sempre la più sgombra nessuno lo prendeva mai).
 * `passo`: la sua velocità rispetto ai cavalieri; `frecce`: il danno delle frecce su di lui.
 * Il computer che difende lo manda quando il nemico entra in città, o prima, quando ha perso `disperati` dei suoi; se lo
 * chiede o no, battaglia per battaglia, lo decide BORGHI.soccorso.computer (src/domain/borghi.ts).
 */
export const SOCCORSO = {
  vista: 8, vistaCav: 16, inseguitori: 4, vita: 0.5, ritardo: 20, campagna: 5, passo: 0.85, frecce: 0.3,
  disperati: 0.4,
};
/**
 * I soldati delle città vicine (Setup.rinforzi) vengono a piedi: `ore` le ore di luce di un giorno di battaglia (DURATA), `marcia`
 * i km all'ora a piedi, `cavallo` quelli del messaggero. Chi è avvisato dai fuochi delle torri è già per strada; gli altri
 * partono quando il messaggero arriva da loro (km / cavallo ore dopo che è passato). Chi arriva dopo il tramonto non arriva.
 */
export const RINFORZI = { ore: 12, marcia: 4, cavallo: 15 };
/** In quanti secondi di battaglia si fanno `km` a piedi (RINFORZI). */
export const secondiDiMarcia = (km: number, cavallo = 0): number => ((cavallo ? km / RINFORZI.cavallo : 0) + km / RINFORZI.marcia) * (DURATA / RINFORZI.ore);
/** quanti fanti al più si staccano dal saccheggio per inseguire chi esce allo scoperto, e da quanto lontano dalla piazza */
const CACCIA = { max: 2, oltre: 3, restano: 3 };
/**
 * Sfondata una porta, se le macchine tirano sulle case (non sulle mura) escono `uomini` soldati (uno o due) a dar loro addosso,
 * al più una volta ogni `ogni` secondi; tornano dentro quando le macchine smettono o sono distrutte.
 */
const INCURSIONE = { uomini: [1, 2], ogni: 25 };
/** "Combatti per la vita": quanti soldati in più (parte della guarnigione) e quanti servi escono dal palazzo, e quando cedono */
const ULTIMI = 0.1, SERVI = 0.1, CEDONO = 0.7;
/** chi combatte per la vita non ha più niente da perdere: il morale è al massimo e colpisce più forte */
const FURIA = 1.3;
/** il computer manda i suoi in schermaglia solo se gli assalitori sono pochi (disperazione oltre questa soglia), altrimenti li tiene per l'ultima difesa */
export let POCHI = 0.6;
/** chi assalta il fortino trova i difensori al riparo: quanto resistono di più */
const FORTINO = 1.4;
/** bottino di ciascun superstite, come nelle regole del gioco (LOOT_SCUDI e LOOT_GRANO) */
const SCUDI_TESTA = 8, GRANO_TESTA = 20;
const DT = 0.05;

// griglia di cammino: la mappa più il campo di battaglia davanti (gy alto)
const X0 = -4, X1 = 21, Y0 = -4, Y1 = 31, W = X1 - X0 + 1, H = Y1 - Y0 + 1;
const cella = (x: number, y: number) => (Math.floor(x) - X0) * H + (Math.floor(y) - Y0);
const dentro = (gx: number, gy: number) => gx >= X0 && gx <= X1 && gy >= Y0 && gy <= Y1;
const LONTANO = 1e9;

const STAT: Record<Tipo, { hp: number; vel: number; gittata: number; danno: number; ogni: number }> = {
  arciere: { hp: 10, vel: 0.95, gittata: 5.6, danno: 4, ogni: 2.6 },
  fante: { hp: 26, vel: 1, gittata: 0.8, danno: 3.2, ogni: 1.2 },
  milizia: { hp: 9, vel: 0.95, gittata: 0.8, danno: 1.5, ogni: 1.3 },
  catapulta: { hp: 70, vel: 0.6, gittata: 8, danno: 80, ogni: 6 },
};
/** Il rango dei soldati (src/domain/ranghi.ts): cambia il danno e la resistenza di fanti e arcieri, non delle milizie né delle macchine. */
import { forzaRango } from '../domain/ranghi';
export { forzaRango, nomeRango, RANGHI, RANGO, rangoArruolando, rangoDopo } from '../domain/ranghi';
/** gli arcieri sulle mura tirano più lontano e sono riparati dai merli */
const GITTATA_MURA = 6.4, COPERTI = 0.27, SCOPERTI = 0.45, DA_VICINO = 0.65;
/**
 * Chi difende tira anche oltre la gittata, a chiunque assalta (macchine comprese): la mira cala fino a `mira` a `gittata` tessere.
 * Le frecce fanno alle macchine `macchine` del danno (i serventi si riparano dietro il legno).
 */
const LUNGA = { gittata: 8.5, mira: 0.08, macchine: 0.5 };
/**
 * La mira delle vedette per livello delle torri di guardia (lo sprite torre-guardia-N): la parte dei tiri sbagliati che
 * resta (1 al primo livello; al secondo un terzo in meno, al terzo più della metà), e di tanto si stringe la rosa.
 */
export const MIRA_VEDETTA = [1, 1, 0.65, 0.4];
const livelloTorre = (s: Struttura) => Number(/torre-guardia-(\d)/.exec(s.o.sprite)?.[1] ?? 1);
/** l'arciere raggiunto dal nemico non tira più: si difende col coltello (a `CORPO` tessere), un colpo ogni `COLTELLO` secondi */
const CORPO = 0.95, COLTELLO = 1.4;
/** chi è sui merli sotto tiro si ripara: ogni freccia gli ritarda il colpo (secondi); lo scudo dei fanti para parte delle frecce */
const RIPARATI = 0.5, SCUDO = 0.6;
/** la catapulta aggiusta il tiro: parte imprecisa e migliora insistendo sullo stesso bersaglio */
const MIRA = { primo: 0.35, ogni: 0.1, max: 0.75 };
/** le catapulte non entrano in città */
/** fuori dalle mura, almeno `m` tessere oltre la cerchia (le macchine ne stanno una; l'ariete va fin sotto la porta, 0) */
/** il centro di un gruppo */
const centro = (us: Unita[]) => ({ x: us.reduce((k, u) => k + u.x, 0) / us.length, y: us.reduce((k, u) => k + u.y, 0) / us.length });
/** la direzione verso il centro della città, da (x, y) */
function versoCitta(x: number, y: number): [number, number] {
  const dx = C + 0.5 - x, dy = C + 0.5 - y, d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d];
}
const fuori = (gx: number, gy: number, m = 1) => Math.max(Math.abs(gx - C), Math.abs(gy - C)) > RING_2 + m;
/** chi sta proprio sotto le mura prende anche i sassi */
const SASSI = 1.6;
/**
 * I punti vita dei pezzi della cerchia (COMBAT.mura.hp: mura, torre, porta). Fra signori (Setup.fraSignori) la porta è quella di
 * COMBAT.fraSignori, più debole: con la tenacia tiene il vantaggio di chi difende a COMBAT.vantaggioDifesa.
 */
const HP_MURA = (k: string, fraSignori?: boolean) => (fraSignori && k === 'porta' ? COMBAT.fraSignori.porta : (COMBAT.mura.hp as Record<string, number>)[k]);

/**
 * Il vantaggio di chi difende casa sua nella guerra fra signori: COMBAT.vantaggioDifesa dice quante volte i soldati di chi difende
 * servono a chi assale per vincere una volta su due (1.25: il 25% in più), con le mura o senza. Il motore lo traduce nella
 * resistenza dei difensori con la retta misurata da tools/taratura/torri.run.ts: a vantaggioDifesa = rif la tenacia è
 * tenaciaMura (dietro le mura) o tenaciaCampo (la città senza mura); ogni 0.1 in più di vantaggio aggiunge 0.1 × pendenza.
 */
export function tenaciaFraSignori(mura: boolean): number {
  const f = COMBAT.fraSignori, dv = COMBAT.vantaggioDifesa - f.rif;
  return Math.max(0.3, mura ? f.tenaciaMura + f.pendenzaMura * dv : f.tenaciaCampo + f.pendenzaCampo * dv);
}
/** chi difende casa sua resiste di più, dietro le mura: la manopola della difficoltà degli assedi (COMBAT.mura.tenacia; fra signori vantaggioDifesa) */
const tenacia = (fraSignori?: boolean) => (fraSignori ? tenaciaFraSignori(true) : COMBAT.mura.tenacia);
/**
 * A cavallo: velocità, resistenza e danno in più (per fanti e arcieri), e la carica: il primo colpo in mischia vale `carica` volte.
 * L'ariete: lento, robusto, coperto (le frecce gli fanno `frecce` del danno, l'olio bollente `olio`), batte la porta da sotto
 * ogni `ogni` secondi, arrivato a `contatto` tessere dal centro della porta (contro il battente, dentro la sua tessera); la porta ha 900 punti.
 * Nella calca non si sposta: sono i fanti a fargli largo.
 */
export const CAVALLO = { vel: 1.8, hp: { fante: 1.6, arciere: 1.3 } as Record<string, number>, danno: 1.25, carica: 2.2 };
export const ARIETE = { hp: 160, vel: 0.5, danno: 70, ogni: 3, frecce: 0.15, olio: 0.5, contatto: 0.35 };
/** di quante tessere gli arcieri mandati coi fanti verso lo stesso punto si fermano dietro di loro (Assalto.dietro) */
export let DIETRO = 2.5;
/**
 * Gli schemi di chi assale guidato dal giocatore (Assalto.schema). Gli arcieri "dietro" (le retrovie del motore) stanno a
 * `distanza` tessere alle spalle dei fanti e non entrano in città (si fermano a `fuori` tessere dal centro). "Avanti", a destra
 * o a sinistra (i fianchi del motore) si mettono ai fianchi dei fanti, a `lato` tessere oltre l'ultimo, e li seguono ovunque.
 * Mira ed esposizione le dà il motore (COMBAT.arcieri).
 */
export const SCHIERE = {
  dietro: { distanza: 3, fuori: RING_2 + 2.5 },
  avanti: { lato: 1 },
};
/**
 * La formazione dei fanti (la fanteria del motore: lunga = in linea, compatta = in quadrato). Lunga: larghi, le frecce ne
 * prendono meno (`frecce`). Compatta: stretti al centro, un bersaglio facile per frecce e trabucchi. Chi batte chi lo dice la
 * matrice del motore (COMBAT.matrice). `aCella`: fanti per tessera quando vanno al posto; `largo`: fanti per fila nello
 * schieramento.
 */
export const FORMAZIONI = {
  lunga: { frecce: 0.8, aCella: 2, largo: 18, passo: 0.55 },
  compatta: { frecce: 1.25, aCella: 4, largo: 6, passo: 0.5 },
};
export type Formazione = keyof typeof FORMAZIONI;
/** il trabucco tira alle mura (e alle case) che gli si indicano, o da sé agli uomini: quelli a terra, e quelli sui merli */
export type Mirino = 'mura' | 'unita';
/**
 * Le perdite minime a battaglia finita: un omino vale molti uomini e conta solo se cade, così chi era in netto vantaggio
 * risultava senza un morto. Per ogni nemico ucciso si perdono almeno `scambio` uomini (i caduti fra gli omini rimasti in piedi e
 * i morti per le ferite), più o meno `sorte`, fino a `tetto` degli uomini. Vale per chi assale, e per chi difende senza mura.
 */
export const PERDITE = { scambio: 0.2, sorte: 0.25, tetto: 0.5 };
/** il trabucco contro gli uomini: il danno a chi è entro `raggio` dal punto di caduta, la probabilità di cadere giusto */
export const PIETRE = { raggio: 0.85, danno: 34, centro: 0.5, /** quota del danno a chi sta sui merli, al riparo */ merli: 0.15 };
/**
 * Con le mura chi assale con gli schemi si schiera al riparo: i trabucchi davanti (alla riga `trabucchi`, fuori dal tiro mirato
 * delle mura), gli uomini dietro dalla riga `y` (fuori anche dal tiro alla cieca), con le file strette (`fila`).
 */
export const RIPARO = { y: 29, fila: 0.55, trabucchi: 27.4 };
/** il tiro fortunato: dalle mura gli arcieri tirano anche al trabucco lontano, fino a `gittata`; di rado prendono i serventi */
/** il bersaglio degli arcieri di chi difende (Assalto.miraDif) */
/**
 * 'dasé' (la difesa semplice, USCITE): il trabucco o l'ariete se è a tiro; se no gli arcieri a tiro, che tirano ai merli; se no il
 * più vicino a tiro; e solo con nessuno a tiro, alla cieca, il trabucco lontano (FORTUNA).
 */
export type MiraDif = 'trabucchi' | 'arieti' | 'arcieri' | 'fanti' | 'cavalieri' | 'vicino' | 'dasé';
const MIRA_DIF: Record<Exclude<MiraDif, 'vicino' | 'dasé'>, (v: Unita) => boolean> = {
  trabucchi: v => v.tipo === 'catapulta' && !v.ariete,
  // le fazioni che vengono con gli arieti e non coi trabucchi (campo.ts, mireDif)
  arieti: v => !!v.ariete,
  arcieri: v => v.tipo === 'arciere',
  fanti: v => v.tipo === 'fante' && !v.squadrone,
  cavalieri: v => !!v.squadrone,
};

export const FORTUNA = { gittata: 11, mira: 0.08, danno: 4 };
/**
 * Quando carica la cavalleria guidata dal computer: subito (appena il nemico è a tiro di carica), quando i fanti sono nella
 * mischia, o in risposta alla cavalleria nemica (CAVALLERIA.dopo secondi dopo, per il colpo doppio).
 */
export type TempoCavalleria = 'subito' | 'mischia' | 'risposta';
/**
 * Il modo di combattere di chi assale: lo schieramento degli arcieri, la formazione dei fanti, il momento della carica e il
 * mirino del trabucco. Ogni fazione (e i briganti, e i signori) ha il suo (Setup.strategia); chi gioca parte da quello dei
 * signori e lo cambia dalla pulsantiera.
 */
export interface Strategia { arcieri: Exclude<SchemaArcieri, 'assalto'>; formazione: Formazione; cavalleria: TempoCavalleria; trabucco: Mirino }
/** la strategia dei signori nelle guerre fra loro (e da qui parte chi gioca) */
export const STRATEGIA_SIGNORI: Strategia = { arcieri: 'dietro', formazione: 'compatta', cavalleria: 'mischia', trabucco: 'mura' };
/**
 * La cavalleria (Setup.cavalleria): uomini a cavallo presi dai fanti. Aspetta ferma, e si difende solo se la toccano, finché non
 * riceve l'ordine di carica (il computer la lancia da sé quando il nemico è a `vicino` tessere di strada): una volta sola. Gira
 * largo, a `largo` tessere sul fianco del nemico più vicino (al più per `giro` secondi), poi gli piomba addosso di lato (la carica
 * laterale del motore); in risposta alla cavalleria nemica partita da almeno `dopo` secondi, o senza un fianco libero, carica
 * dritta (la carica frontale). Per `slancio` secondi ogni colpo vale il moltiplicatore della carica (COMBAT.carica). Poi resta in
 * mischia fino alla fine; chi assale, se non ha nessuno addosso, va a prendersi la piazza del palazzo.
 */
export const CAVALLERIA = { largo: 4, giro: 9, slancio: 5, dopo: 5, vicino: 9 };

/**
 * Gli ordini di chi difende sul campo (prova del 2026-12-27, campo.ts): chi gioca sceglie i cavalieri o i soldati a terra e clicca
 * un'unità nemica, e le vanno addosso; o clicca un punto, dentro o fuori dalle mura, e ci vanno. Le porte chiuse si aprono solo
 * per loro (Unita.fuori). Caduto il bersaglio prendono il nemico più vicino entro `cerca` tessere; fermi, vanno addosso a chi passa
 * entro `guardia` tessere. Da allora restano agli ordini di chi gioca.
 * La `reazione` del computer che assale: i suoi fanti vanno addosso a chi è uscito dalle mura entro `fanti` tessere di strada, la
 * sua cavalleria carica entro `cavalieri`.
 */
export type Uscente = 'cavalieri' | 'fanti';
export const USCITE = {
  cerca: 5, guardia: 2.5, reazione: { fanti: 8, cavalieri: 14 },
  /** i posti attorno alla tessera dell'ordine: quanti per fila e a che passo, in fila lunga e a ranghi serrati */
  fila: { lunga: { largo: 6, passo: 0.5 }, compatta: { largo: 3, passo: 0.35 } } as Record<Formazione, { largo: number; passo: number }>,
  /** il reparto fuori dalle mura ha la peggio (Assalto.sottoPressione): nella mischia, coi nemici entro `raggio` tessere forti `rapporto` volte i suoi */
  pressione: { raggio: 4, rapporto: 1.5 },
  /**
   * il peso sul morale della guarnigione di chi cade fuori dalle mura ai suoi ordini (Unita.fuori), e del reparto distrutto là
   * fuori: chi sta sulle mura non vede morire chi è uscito come chi gli cade accanto, e una sortita fallita non fa crollare tutti
   */
  morale: 0.15,
  /**
   * La superiorità per uscire: chi difende ha in campo almeno `superiori` volte le truppe di chi assale (Assalto.superiori). Allora
   * la cavalleria che esce carica: per CAVALLERIA.slancio secondi dal primo contatto ogni colpo vale la carica frontale del motore
   * (moltCarica). Pari o in meno, niente carica, e chi è fuori dalle mura perde il vantaggio di chi difende (la tenacia): quello
   * resta a chi sta dentro, e uscire non conviene mai.
   */
  superiori: 1.1,
};
/**
 * Il computer che assale si ritira quando non può più far niente (COMANDANTI.nemico, le fazioni): perse tutte le macchine con la
 * cerchia ancora intera, dopo `senzaMacchine` secondi; o quando, con le mura, da `quiete` secondi nessuno ha ferito nessuno né
 * colpito le mura (mai prima di `dopo` secondi di battaglia).
 */
/** la tessera è dentro la cerchia esterna */
const dentroMura = (x: number, y: number) => Math.max(Math.abs(Math.floor(x) - C), Math.abs(Math.floor(y) - C)) < RING_2;
export const STALLO = { senzaMacchine: 4, quiete: 20, dopo: 30 };

/**
 * Il motore matematico del combattimento (combat-engine.md): i valori stanno in combat_config.json. Le statistiche delle unità
 * sono quelle del documento, riportate alla scala del campo con `scala` (il fante del documento vale il fante di prima: 26 di
 * vita, 3,2 di danno dopo la difesa). Mura, macchine, olio e milizia restano fuori dal motore.
 */
export const COMBAT = COMBATTIMENTO;
/** Le quattro formazioni del motore: la fanteria in linea (lunga) o in quadrato (compatta), gli arcieri sui fianchi o dietro. */
export type FormazioneMotore = 'A' | 'B' | 'C' | 'D';
const FORMAZIONE_MOTORE = { linea: { fianchi: 'A', retrovie: 'C' }, quadrato: { fianchi: 'B', retrovie: 'D' } } as const;
/** CohesionFactor = 0,65 + 0,35 · coesione / 100 */
export const fattoreCoesione = (c: number): number => 0.65 + 0.35 * (Math.max(0, Math.min(100, c)) / 100);
/** La probabilità di rotta a un controllo (ogni COMBAT.morale.controllo secondi), interpolata sulla tabella; sotto la soglia, certa. */
export function probabilitaRotta(morale: number): number {
  const m = COMBAT.morale, t = m.rotta;
  if (morale < m.fugaObbligatoria) return 1;
  if (morale > t[0].morale) return 0;
  for (let i = 1; i < t.length; i++) if (morale >= t[i].morale) return t[i].p + ((t[i - 1].p - t[i].p) * (morale - t[i].morale)) / (t[i - 1].morale - t[i].morale);
  return t[t.length - 1].p;
}
/**
 * L'animo di una parte (il motore): coesione e morale da 0 a 100, la coesione della cavalleria; la forza ponderata di partenza
 * e quella persa dall'ultimo conto; l'ultimo colpo preso; fino a quando dura il cambio di formazione; i reparti ancora in piedi.
 */
export interface Animo {
  coesione: number;
  morale: number;
  coesioneCav: number;
  rotto: boolean;
  potenza0: number;
  perso: number;
  colpito: number;
  cambio: number;
  reparti: Record<'fanti' | 'arcieri' | 'cavalieri', boolean>;
}
/** gli arcieri dietro i fanti, ai fianchi, o da soli alla piazza del palazzo (quando i fanti non ci sono più) */
export type SchemaArcieri = 'dietro' | 'avanti' | 'destra' | 'sinistra' | 'assalto';
/** i fanti aspettano l'ordine (fermi), caricano verso il palazzo, o tornano davanti agli arcieri a coprirli */
export type SchemaFanti = 'fermi' | 'carica' | 'arretra';
/** le tessere di campo che bruciano */
const CAMPO = new Set(['grano-verde', 'grano-maturo', 'arato', 'maggese', 'legumi']);
/** la distruzione totale: chi è entrato dà fuoco a una casa vicina ogni `ogni` secondi */
const INCENDIO = { ogni: 3, raggio: 1.8, danno: 400 };

/**
 * La resa. Chi difende la chiede (il giocatore col pulsante, il computer quando la città è invasa e le sue forze per l'ultima
 * difesa, pesate col coraggio, scendono sotto `cede`); la battaglia si ferma finché chi assale risponde. Rifiutata, non si
 * chiede di nuovo prima di `ancora` secondi. Il computer che assale ci pensa `pensa` secondi (nella pagina) e decide con
 * accettaResa.
 */
export const RESA = { ancora: 40, pensa: 2, cede: 0.55, rifiuta: 0.9 };

/**
 * Il conto delle distruzioni, in scudi. Mercati e opifici si ricostruiscono al prezzo pieno del gioco (COSTS in
 * src/domain/investments.ts: 2000 e 5000), per quanti ne stavano nel lotto (mercato-bott-2 è uno, mercato-2 cinque; opificio-1
 * uno, opificio-2 cinque). Gli altri edifici si restaurano: ciascuno costa `RESTAURO`, e ogni edificio in più da restaurare
 * rincara del `rincaro` (mancano le braccia e la pietra), così il conto cresce più che col numero.
 */
export const RICOSTRUZIONE = { mercato: 2000, opificio: 5000 };
export const RESTAURO: Record<string, number> = { casa: 150, caserma: 1500, chiesa: 1500, cattedrale: 4000, granaio: 500, fondaco: 1000, banco: 1000, scriptorium: 1000, mulino: 800, mura: 120, torre: 300, porta: 400, altro: 300 };
export let RINCARO = 0.03;
/** il raccolto perso di una zolla di campo bruciata */
export let RACCOLTO = 80;
const NEL_LOTTO: Record<string, number> = { 'mercato-bott-2': 1, 'mercato-bott-3': 2, 'mercato-bott-4': 3, 'mercato-1': 4, 'mercato-2': 5, 'opificio-1': 1, 'opificio-2': 5 };

/** Il campo davanti alla città, sgombro dal bosco. */
/**
 * Il campo aperto: la schiera di chi difende sta a `fronte` tessere fuori dalle mura (la porta a sud), gli arcieri `dietro` più
 * indietro, i servi in `servi`, al più `fila` per fila; in linea si muove contro chi arriva a `addosso` tessere. Se arcieri non è dato, `arcieri` su cento.
 * Chi assale parte dalla riga `bosco`, al margine del bosco.
 */
export const CAMPALE = { fronte: 2, dietro: 1.4, servi: 0.8, addosso: 4, arcieri: 0.3, largo: 14, fila: 10, bosco: 28.6 };
export type Postura = 'linea' | 'carica';

export const sgombro = (gx: number, gy: number) => gx >= -1 && gx <= 21 && gy >= 20 && gy <= 31;

export class Assalto {
  model: CityModel;
  strutture: Struttura[] = [];
  /** la piazza del mercato (PIANTA.piazza): le botteghe chiuse per la guerra, ognuna smontata in una casa; se la casa crolla è perduta */
  smontate: (Smontata & { casa: Struttura })[] = [];
  unita: Unita[] = [];
  /**
   * Gli arcieri di vedetta, uno in cima a ogni torre di guardia (Spade e Castelli, le torri del livello): tirano a chi passa a
   * tiro come quelli dei merli, anche quando la guarnigione non ha più arcieri, e non li si colpisce né li si conta fra i
   * difensori (non sono in `unita`). Muoiono solo col crollo della loro torre.
   */
  vedette: Unita[] = [];
  proiettili: Proiettile[] = [];
  ordini: Partial<Record<Mossa, Ordine>> = {};
  eventi: Evento[] = [];
  t = 0;
  presa = 0;
  /** il saccheggio del palazzo: quanto bottino è già sui carri (0-1), l'ondata in corso e i secondi alla prossima */
  sacco: { parte: number; ondata: number; attesa: number; tiene: boolean } | null = null;
  /** i difensori combattono per la vita: quanti erano all'uscita */
  vita = 0;
  /** il difensore lo guida il computer */
  difesaAuto = true;
  private coraggio = 1;
  /** il carattere di chi assale, quando lo guida il computer (COMANDANTI.nemico): 0 timoroso, 1 ardito */
  ardire = 0.5;
  fine: Fine | null = null;
  /** in campo aperto (Setup.campale): chi difende tiene la linea o carica */
  postura: Postura = 'linea';
  /**
   * Gli schemi di chi assale, quando lo guida il giocatore (null: il computer e le prove automatiche, coi vecchi ordini). Con lo
   * schema gli arcieri seguono i fanti (seguiFanti), al via i fanti aspettano la carica, e quando i difensori vanno in rotta
   * tutti corrono al palazzo da soli.
   */
  schema: { arcieri: SchemaArcieri; fanti: SchemaFanti; formazione?: Formazione } | null = null;
  /** dove tira il trabucco di chi assale quando non ha un bersaglio fra le mura (Mirino) */
  mirino: Mirino = 'mura';
  /**
   * Contro le mura, gli arcieri di chi assale tirano agli arcieri dei merli (controArcieri), a sostegno dei trabucchi: si
   * avvicinano al pezzo di cerchia battuto dai trabucchi, e gli arcieri delle mura dividono i tiri a metà fra loro e i trabucchi.
   */
  tiroArcieri = false;
  /** quanto più indietro aspetta la cavalleria di chi assale, fuori tiro dei merli: tanto più lontano può partire la carica */
  private indietroCav = 0;
  /**
   * Su chi tirano gli arcieri di chi difende, quando li guida chi gioca (campo.ts; il computer: undefined, come sempre): un
   * reparto del nemico (se nessuno è a tiro, il più vicino), o 'vicino', a caso fra quelli a tiro, per spargere i colpi.
   */
  miraDif?: MiraDif;
  /**
   * Il pilota: chi assale con gli schemi lo guida il computer, con la sua strategia (le prove, la taratura): i fanti caricano
   * quando comincia la mischia (con le mura quando cade un pezzo di cerchia), e la cavalleria parte da sé.
   */
  pilota = false;
  /** dove sono stati mandati gli arcieri l'ultima volta (per non ricalcolare la strada se i fanti non si sono mossi) */
  private dove = '';
  /** la carica della cavalleria di ciascuna parte: pronta, mentre aggira il nemico, addosso (da `t`) */
  cavalleria: Partial<Record<Parte, {
    fase: 'pronta' | 'aggira' | 'addosso'; t: number; campo?: Float32Array; partita?: number;
    /** la carica del motore: di lato se ha aggirato il nemico, dritta se no */
    tipo?: 'frontale' | 'laterale';
    /** intercettata dalla cavalleria nemica in riserva: niente moltiplicatore */
    intercettata?: boolean;
    /** l'urto è arrivato (la coesione nemica è già scesa), il quadrato ha già risposto, l'urto è già stato contato nel morale */
    urto?: boolean;
    contraccolpo?: boolean;
    contata?: boolean;
    /** la forza ponderata uccisa durante lo slancio */
    uccisi?: number;
  }>> = {};
  /** coesione e morale delle due parti (il motore, COMBAT) */
  animo: Record<Parte, Animo> = { att: this.animoNuovo(), dif: this.animoNuovo() };
  private controllo = 0;
  /** la strada per la piazza del palazzo (per la cavalleria di chi assale, a carica finita) */
  private campoPiazza: Float32Array = new Float32Array(0);
  /** in campo aperto: da quanti secondi nessuno di chi difende combatte più */
  private sgominati = 0;
  /** la resa chiesta, in attesa della risposta: la battaglia è ferma */
  resa: { t: number } | null = null;
  /** la resa accettata fra signori: come si paga (src/domain/resa.ts), scelto alla fine */
  condizioni: PagamentoResa | null = null;
  /** quando è stata rifiutata l'ultima volta, e quante volte */
  private rifiutata = -Infinity;
  rifiuti = 0;
  /** soldati per omino */
  per: number;
  inizio: { att: number; dif: number };
  /** uomini che difendono la città: i soldati o, se non ce ne sono, i popolani */
  difesa: number;
  private tiles = new Map<number, Struttura>();
  private cerchia: Struttura[] = [];
  private versione = 0;
  private seme: number;
  private campoAtt = new Float32Array(W * H);
  private campoDif = new Float32Array(W * H);
  private campoRaduno = new Float32Array(W * H);
  private campoFuga = new Float32Array(W * H);
  private campoRifugio = new Float32Array(W * H);
  private mira = new Map<number, { s: Struttura; k: number }>();
  private sbandati = 0;
  /** i fanti in piedi di ciascuna parte rispetto a quelli nemici, rifatto ogni mezzo secondo (animi); 1 a pari */
  /** i fanti in piedi di ciascuna parte rispetto a quelli nemici (animi): lo legge anche il consigliere */
  rapporto: Record<Parte, number> = { att: 1, dif: 1 };
  /** la formazione dei fanti di chi difende, se il computer la cambia durante la battaglia (adatta); se no quella della strategia */
  private formDif?: Formazione;
  /** quando il computer ha cambiato formazione l'ultima volta, per parte (adatta) */
  private adattata: Record<Parte, number> = { att: -99, dif: -99 };
  /** gli arcieri di chi difende spostati dal computer (adatta), e i fanti di chi difende che arretrano: da quando */
  private arcDif?: SchemaArcieri;
  arretraDif?: number;
  /** quando i fanti di ciascuna parte sono ripartiti dall'ultimo arretramento */
  private ripartiti: Record<Parte, number> = { att: -99, dif: -99 };
  private arretrati: Record<Parte, number | undefined> = { att: undefined, dif: undefined };
  private quanteArretra: Record<Parte, number> = { att: 0, dif: 0 };
  /** gli uomini di chi assale caduti mentre si sganciava: nella ritirata (COMBAT.sganciarsi) o inseguiti nella rotta */
  sganciati = 0;
  /** omini già tolti alla difesa finale dalle schermaglie, secondi alla prossima, e quante ce ne sono state */
  private speso = 0;
  ricarica = 0;
  schermaglie = 0;
  private campiCaccia = new Map<number, Float32Array>();
  /**
   * L'aiuto dei borghi chiesto (chiediAiuto): a che punto è il messaggero (il suo id, la strada e la tessera a cui è), dove esce
   * dal campo, quando arriva il soccorso e quanti omini ne sono arrivati.
   */
  aiuto?: { stato: StatoAiuto; messo: number; strada: [number, number][]; passo: number; uscita: [number, number]; arriva?: number; arrivati?: { fanti: number; milizia: number } };
  private campoSoccorso = new Float32Array(W * H);
  /** verso chi di chi difende è fuori dalle mura (USCITE.reazione), e se ce n'è qualcuno */
  private campoUsciti = new Float32Array(W * H);
  private usciti = false;
  /** l'unità nemica su cui chi gioca ha fatto tirare gli arcieri (USCITE), finché è in piedi */
  miraUnita?: number;
  /** gli arcieri di chi difende scesi dalle mura coi fanti, dietro o ai lati (arcieriSchema); undefined: sulle mura */
  arcieriFuori?: 'dietro' | 'avanti';
  /**
   * Gli ordini di chi gioca e assale con la pulsantiera semplice (campo.ts): i fanti o i cavalieri contro un'unità nemica
   * (`bersaglio`) o verso una tessera (`base`), come le uscite di chi difende; la cavalleria carica dal primo contatto (`carica`).
   */
  comandi: Partial<Record<Uscente, { bersaglio?: number; base?: [number, number]; campo: Float32Array; carica?: number }>> = {};
  /** l'unità nemica su cui chi gioca e assale fa tirare i suoi arcieri (miraArcieriAtt), finché è in piedi */
  miraAtt?: number;
  /** gli arcieri di chi assale mandati da chi gioca a un punto o contro un bersaglio: non seguono più i fanti (seguiFanti) */
  arcieriLiberi = false;
  /** per reparto di chi difende: l'ultimo caduto era fuori dalle mura ai suoi ordini (USCITE.morale) */
  private cadutoFuori: Record<'fanti' | 'arcieri' | 'cavalieri', boolean> = { fanti: false, arcieri: false, cavalieri: false };
  /** la strada degli arcieri scesi verso i loro posti accanto ai fanti, o di quelli che tornano sulle mura */
  private campoArcieri: Float32Array = new Float32Array(0);
  /**
   * Le città vicine che mandano soldati (Setup.rinforzi): quando arrivano (secondi di battaglia; undefined: non sono ancora partiti,
   * aspettano il messaggero), e quanti omini sono arrivati.
   */
  rinforzi: { arriva?: number; arrivati?: number }[] = [];
  private annunciati = false;
  private incursa = 0;
  private prossimo = 0;
  private olio = 2;
  private resto = 0;
  /** la battaglia a tabella sul campo (Setup.tabella) */
  regista?: Regista;
  /** gli ordini di chi difende (USCITE): contro chi (id) o dove si va, e la strada (con le porte aperte) */
  uscite: Partial<Record<Uscente, { bersaglio?: number; base?: [number, number]; campo: Float32Array; /** il primo contatto fuori dalle mura, e se c'era la superiorità (USCITE.superiori) */ carica?: { t: number; si: boolean } }>> = {};
  /** secondi da quando qualcuno ha ferito qualcuno o colpito una struttura (STALLO) */
  quiete = 0;
  /** da quando chi assale ha perso tutte le macchine con la cerchia intera (STALLO) */
  private inermeDa?: number;

  constructor(readonly setup: Setup) {
    this.seme = (setup.seme ?? 1) >>> 0;
    this.mirino = setup.strategia?.trabucco ?? 'mura';
    const p = { feudo: setup.feudo ?? 0, servi: setup.servi, acri: setup.acri ?? 500, mercato: 9, opificio: 4, palazzo: 4, granai: 2 };
    this.model = setup.citta
      ? cityModel(setup.citta.signore, { ...setup.citta.extra, stagione: 'estate', mura: setup.mura, soldati: setup.difensori, guerra: true })
      : cityModel(p as unknown as Parameters<typeof cityModel>[0], { stagione: 'estate', mura: setup.mura, soldati: setup.difensori, guerra: true });
    const giro = this.giroMura();
    for (const o of this.model.objects) {
      if (o.size < 1 || o.kind === 'vigna') continue;
      const forte = o.kind === 'mura' || o.kind === 'torre' || o.kind === 'porta';
      const max = forte ? HP_MURA(o.kind, setup.fraSignori) : o.kind === 'palazzo' ? Infinity : 300;
      const s: Struttura = { o, hp: max, max, forte, giu: false, giro: o.id.startsWith('mura-1-') ? giro.indexOf(tileKey(o.gx, o.gy)) : -1, colpita: 9 };
      this.strutture.push(s);
      if (s.giro >= 0) this.cerchia[s.giro] = s;
      for (let a = 0; a < o.size; a++) for (let b = 0; b < o.size; b++) this.tiles.set(tileKey(o.gx + a, o.gy + b), s);
    }
    // le botteghe della piazza chiuse per la guerra: ognuna nascosta in una casa a sorte (sempre la stessa, col seme)
    const case_ = this.strutture.filter(s => s.o.kind === 'casa');
    if (case_.length) (this.model.smontate ?? []).forEach((b, k) => this.smontate.push({ ...b, casa: case_[Math.floor(hash(this.seme, k, case_.length, 11) * case_.length)] }));
    // i popolani prendono le armi solo se il feudo non ha soldati (il mercante senza milizia): altrimenti intralciano
    const milizia = setup.campale ? Math.max(0, Math.round(setup.campale.milizia)) : setup.popolo ? Math.max(0, Math.round(setup.popolo.uomini)) : miliziaDi(setup.difensori, setup.servi);
    // in campo aperto i servi armati possono uscire insieme ai soldati (l'assalto al covo dei borghi): contano tutti
    this.difesa = setup.campale || setup.popolo ? setup.difensori + milizia : setup.difensori || milizia;
    this.per = perOmino(setup.soldati, setup.difensori + milizia);
    const n = (k: number) => Math.max(k > 0 ? 1 : 0, Math.round(k / this.per));
    this.inizio = { att: n(setup.soldati), dif: n(this.difesa) };
    this.schiera(this.inizio.att, setup.catapulte);
    this.fazione();
    if (setup.campale) this.schieraCampo(n(setup.difensori), n(milizia));
    else this.guarnigione(n(setup.difensori), n(milizia));
    this.vedetteSulleTorri();
    // le città avvisate dalle torri sono già in marcia; con la battaglia a tabella o in campo aperto non vengono
    if (!setup.campale && !setup.tabella) this.rinforzi = (setup.rinforzi ?? []).map(r => (r.avvisati ? { arriva: Math.max(2, secondiDiMarcia(r.km)) } : {}));
    this.aggiorna();
    this.coraggio = 0.8 + 0.4 * hash(this.seme, 7, 7);
    this.ardire = hash(this.seme, 9, 9);
    for (const q of ['att', 'dif'] as const) this.animo[q].potenza0 = this.potenzaViva(q);
    if (setup.tabella && !this.cerchia.length && !setup.campale) this.regista = new Regista(this);
  }

  // ------------------------------------------------------------ il motore (COMBAT)

  private animoNuovo(): Animo {
    return { coesione: 100, morale: 100, coesioneCav: 100, rotto: false, potenza0: 0, perso: 0, colpito: -9, cambio: 0, reparti: { fanti: true, arcieri: true, cavalieri: true } };
  }

  /** Quanto vale un uomo nella forza ponderata (ArmyPower): fante 1, arciere 0,7, cavaliere 1,5; la milizia, le macchine nulla. */
  private forzaMotore(u: Unita): number {
    const k = COMBAT.unita;
    return u.squadrone ? k.cavaliere.forza : u.tipo === 'arciere' ? k.arciere.forza : u.tipo === 'fante' ? k.fante.forza : u.tipo === 'milizia' ? k.milizia.forza : 0;
  }

  /** La forza ponderata di chi combatte ancora per la parte `p` (vivo, non in rotta, non fuori). */
  potenzaViva(p: Parte): number {
    let k = 0;
    for (const u of this.unita) if (u.parte === p && u.morto === undefined && !u.rotta && !u.via) k += this.forzaMotore(u);
    return k;
  }

  /** La fanteria della parte nel motore: lunga in linea, compatta in quadrato (se ha una formazione). */
  private fanteriaMotore(p: Parte): 'linea' | 'quadrato' | undefined {
    const f = this.formazioneDi(p);
    return f ? (f === FORMAZIONI.compatta ? 'quadrato' : 'linea') : undefined;
  }

  /** Gli arcieri a terra della parte nel motore: dietro nelle retrovie, gli altri schieramenti sui fianchi. */
  private arcieriMotore(p: Parte): 'fianchi' | 'retrovie' | undefined {
    const a = this.arcieriDi(p);
    return a ? (a === 'dietro' ? 'retrovie' : 'fianchi') : undefined;
  }

  /** La formazione del motore (A-D), quando la parte ha sia la formazione dei fanti sia lo schieramento degli arcieri. */
  formazioneMotore(p: Parte): FormazioneMotore | undefined {
    const f = this.fanteriaMotore(p), a = this.arcieriMotore(p);
    return f && a ? FORMAZIONE_MOTORE[f][a] : undefined;
  }

  /** TacticalMultiplier = 1 + punteggio · 0,15 (la matrice), e la penalità mentre si cambia formazione. */
  tattico(p: Parte): number {
    const a = this.formazioneMotore(p), b = this.formazioneMotore(p === 'att' ? 'dif' : 'att');
    const m = a && b ? 1 + COMBAT.matrice[a][b] * COMBAT.passoTattico : 1;
    return m * (this.t < this.animo[p].cambio ? COMBAT.cambioFormazione.attacco : 1);
  }

  /** Gli effetti del morale (le soglie): l'attacco e la difesa. */
  private soglia(p: Parte): { attacco: number; difesa: number } {
    const m = this.animo[p].morale;
    return COMBAT.morale.soglie.find(s => m < s.sotto) ?? { attacco: 1, difesa: 1 };
  }

  /** ArcherProtection = base · (0,5 + 0,5 · coesione / 100): gli arcieri dietro una fanteria sbandata sono meno protetti. */
  private protezione(p: Parte): number {
    const a = this.arcieriMotore(p);
    return a ? COMBAT.arcieri[a].protezione * (0.5 + 0.5 * this.animo[p].coesione / 100) : 1;
  }

  /**
   * La difesa del bersaglio: FinalDamage = Raw · 100 / (100 + Defense). Gli arcieri esposti prendono di più; quelli sui fianchi
   * ancora di più quando il colpo viene da vicino (`distanza` tessere: la mischia, o una freccia tirata da sotto
   * COMBAT.arcieri.*.vicino), perché nessuno li copre.
   */
  private subito(b: Unita, raw: number, distanza = 0): number {
    if (b.tipo === 'catapulta') return raw;
    // fuori dalle mura senza la superiorità chi difende perde la sua tenacia (USCITE.superiori): i colpi gli pesano di tanto di più
    if (b.parte === 'dif' && b.fuori && this.cerchia.length && !dentroMura(b.x, b.y) && this.uscite[b.squadrone ? 'cavalieri' : 'fanti']) {
      const c = this.uscite[b.squadrone ? 'cavalieri' : 'fanti']!.carica;
      if (c ? !c.si : !this.superiori()) raw *= this.tenacia();
    }
    const k = COMBAT.unita, d = b.squadrone ? k.cavaliere.difesa : b.tipo === 'milizia' ? k.milizia.difesa : k[b.tipo].difesa;
    const pa = b.tipo === 'arciere' && b.posto === undefined ? this.arcieriMotore(b.parte) : undefined;
    const esposto = pa ? (1 / this.protezione(b.parte)) * (distanza < COMBAT.arcieri[pa].vicino ? COMBAT.arcieri[pa].danniVicino : 1) : 1;
    return (raw * esposto * 100) / (100 + d * this.soglia(b.parte).difesa);
  }

  /** Il moltiplicatore della carica sul bersaglio (6.1), col quadrato che sotto la soglia di coesione cede, e lo sfondamento. */
  private moltCarica(b: Unita, tipo: 'frontale' | 'laterale'): number {
    const c = COMBAT.carica, m = c.moltiplicatori[tipo], a = this.animo[b.parte];
    let k: number;
    if (b.squadrone) k = m.cavalieri;
    else if (b.tipo === 'arciere') k = m[this.arcieriMotore(b.parte) ?? 'fianchi'];
    else if (this.fanteriaMotore(b.parte) !== 'quadrato') k = m.linea;
    else {
      const s = c.quadrato.sogliaCoesione;
      k = a.coesione >= s ? m.quadrato : m.quadrato + (m.linea - m.quadrato) * (1 - a.coesione / s);
    }
    return a.coesione < COMBAT.coesione.rottura ? k * c.sfondamento : k;
  }

  /**
   * Il colpo corpo a corpo di `u` su `b`, col motore: attacco del documento (alla scala del campo, per colpo ogni `ogni`
   * secondi), rango, caso, matrice, coesione, morale, la carica della cavalleria; poi la difesa di `b`.
   */
  private colpoMischia(u: Unita, b: Unita, attacco: number, ogni: number): number {
    const a = this.animo[u.parte], c = this.cavalleria[u.parte], st = STAT[u.tipo];
    if (b.tipo === 'catapulta') return st.danno * this.forza(u.parte, u.tipo) * (0.6 + this.rnd() * 0.8);
    let raw = attacco * COMBAT.scala.danno * (ogni / STAT.fante.ogni) * this.forza(u.parte, u.tipo) * (0.6 + this.rnd() * 0.8);
    if (this.para(b)) return 0;
    raw *= this.tattico(u.parte) * this.soglia(u.parte).attacco * (u.parte === 'dif' && this.vita ? FURIA : 1);
    if (u.squadrone) {
      raw *= fattoreCoesione(a.coesioneCav);
      if (c?.fase === 'addosso' && this.t - c.t < CAVALLERIA.slancio && !c.intercettata) raw *= this.moltCarica(b, c.tipo ?? 'frontale');
    } else {
      raw *= fattoreCoesione(a.coesione) * (a.coesione < COMBAT.coesione.rottura && u.tipo === 'fante' ? COMBAT.coesione.penalitaFanteria : 1);
      // la linea lunga avvolge chi è in meno, ed è avvolta quando è lei in meno (COMBAT.numero)
      if (u.tipo === 'fante' && this.fanteriaMotore(u.parte) === 'linea') {
        const n = this.numero(u.parte);
        raw *= 1 + COMBAT.numero.lineaAvvolge * n.piu - COMBAT.numero.lineaAvvolta * n.meno;
      }
      if (u.cavallo) raw *= CAVALLO.danno * (u.colpi === 1 ? CAVALLO.carica : 1);
    }
    return this.subito(b, raw);
  }

  /**
   * La parata (COMBAT.parata): il fante o il cavaliere colpito in mischia ferma il colpo con lo scudo, tanto più spesso quanto
   * più la sua parte tiene la coesione; i fanti in quadrato, spalla a spalla, di più.
   */
  private para(b: Unita): boolean {
    const p = this.parata(b);
    if (p <= 0 || this.rnd() >= p) return false;
    b.parato = this.t;
    return true;
  }

  /** La probabilità che `b` (fante o cavaliere) pari un colpo in mischia: la base, il quadrato, la coesione della sua parte. */
  private parata(b: Unita): number {
    // solo in campo aperto: con le mura l'assedio resta com'era (le formazioni non contano)
    if (this.cerchia.length) return 0;
    const k = COMBAT.parata, quadrato = !b.squadrone && b.tipo === 'fante' && this.fanteriaMotore(b.parte) === 'quadrato';
    const base = b.squadrone ? k.cavaliere : b.tipo === 'fante' ? k.fante + (quadrato ? k.compatta + COMBAT.numero.compattaParata * this.numero(b.parte).meno : 0) : 0;
    if (base <= 0) return 0;
    const a = this.animo[b.parte], c = b.squadrone ? a.coesioneCav : a.coesione;
    return Math.min(COMBAT.numero.parataMax, base * (1 - k.coesione * (1 - Math.max(0, Math.min(100, c)) / 100)));
  }

  /**
   * Quanto la parte `p` è in meno (meno) o in più (piu) di fanti, da 0 a 1 (1 da COMBAT.numero.pieno di scarto in su). Solo in
   * campo aperto: con le mura le formazioni non contano.
   */
  numero(p: Parte): { meno: number; piu: number } {
    if (this.cerchia.length) return { meno: 0, piu: 0 };
    const r = this.rapporto[p], k = COMBAT.numero.pieno;
    return { meno: Math.max(0, Math.min(1, (1 - r) / k)), piu: Math.max(0, Math.min(1, (r - 1) / k)) };
  }

  /**
   * Senza mura si arretra davvero: COMBAT.recupero.arretraPassi tessere all'indietro, lontano dai fanti nemici (gli arcieri dietro
   * seguono da sé). False se non c'è dove andare.
   */
  private arretraInCampo(): boolean {
    const fan = this.di('fanti'), nem = this.vivi().filter(u => u.parte === 'dif' && !u.rotta && u.posto === undefined && u.tipo !== 'catapulta');
    if (!fan.length || !nem.length) return false;
    const m = centro(fan), e = centro(nem), d = Math.hypot(m.x - e.x, m.y - e.y) || 1, k = COMBAT.recupero.arretraPassi;
    for (const f of [1, 0.75, 0.5]) if (this.ordina('fanti', Math.floor(m.x + ((m.x - e.x) / d) * k * f), Math.floor(m.y + ((m.y - e.y) / d) * k * f))) return true;
    return false;
  }

  /** Il fante `u` sta arretrando e non è ancora arrivato al suo posto (solo senza mura)? */
  private arretra(u: Unita): boolean {
    // arrivati si resta: una spinta della mischia non li rimette in marcia (fino a 1,6 dal posto)
    return u.tipo === 'fante' && !u.squadrone && this.inArretra(u.parte) && !!u.slot && Math.hypot(u.slot[0] - u.x, u.slot[1] - u.y) > (u.fermo ? 1.6 : 0.9);
  }

  /** I fanti di `p` stanno arretrando in campo aperto? Chi assale per ordine (schemaFanti), chi difende per scelta del computer. */
  inArretra(p: Parte): boolean {
    return !this.cerchia.length && (p === 'att' ? this.schema?.fanti === 'arretra' : this.arretraDif !== undefined);
  }

  /**
   * Il recupero in campo aperto (COMBAT.recupero), ogni mezzo secondo. I fanti di chi assale che arretrano e non sono più a
   * contatto col nemico riprendono coesione in fretta e un po' di morale, in proporzione a quanti si sono staccati. Gli arcieri
   * dietro i fanti, finché i fanti tengono (coesione), ridanno morale, in proporzione a quanti ne restano. Il morale torna al più
   * fino a moraleMax. La forza (punti vita) torna a chi si è staccato (arretraVita) e agli arcieri dietro fuori dalla mischia
   * (arcieriVita), fino a vitaMax.
   */
  private recupera(p: Parte, dt: number): void {
    if (this.cerchia.length) return;
    const k = COMBAT.recupero, a = this.animo[p], n = p === 'att' ? 'dif' : 'att';
    let morale = 0;
    if (this.inArretra(p)) {
      const fan = this.unita.filter(u => u.parte === p && u.tipo === 'fante' && !u.squadrone && u.morto === undefined && !u.rotta && !u.via);
      const staccati = fan.filter(u => !this.avvinghiato(u, n)), liberi = fan.length ? staccati.length / fan.length : 0;
      // chi si è staccato si rifiata e si fascia le ferite: la forza torna (fino a vitaMax)
      for (const u of staccati) this.rifiata(u, k.arretraVita * dt);
      a.coesione += k.arretraCoesione * liberi * dt;
      morale += k.arretraMorale * liberi * dt;
    }
    if (this.arcieriDi(p) === 'dietro' && a.coesione >= k.tengono) {
      const arc = this.unita.filter(u => u.parte === p && u.tipo === 'arciere');
      const vivi = arc.filter(u => u.morto === undefined && !u.rotta && !u.via);
      if (arc.length) morale += k.arcieriDietro * (vivi.length / arc.length) * dt;
    }
    // gli arcieri dietro i fanti, fuori dalla mischia, riprendono forza anche loro
    if (this.arcieriDi(p) === 'dietro') for (const u of this.unita) if (u.parte === p && u.tipo === 'arciere' && u.morto === undefined && !u.rotta && !u.via && !this.avvinghiato(u, n)) this.rifiata(u, k.arcieriVita * dt);
    if (morale > 0 && a.morale < k.moraleMax) a.morale = Math.min(k.moraleMax, a.morale + morale);
  }

  /** `u` riprende la parte `quota` della sua forza intera, al più fino a COMBAT.recupero.vitaMax. */
  private rifiata(u: Unita, quota: number): void {
    const tetto = u.max * COMBAT.recupero.vitaMax;
    if (u.hp < tetto) u.hp = Math.min(tetto, u.hp + u.max * quota);
  }

  /** I fanti in piedi (a terra, non in fuga) di `p`. */
  private fantiInPiedi(p: Parte): number {
    return this.unita.filter(u => u.parte === p && u.tipo === 'fante' && !u.squadrone && u.morto === undefined && !u.rotta && !u.via && u.posto === undefined).length;
  }

  /**
   * Il computer adatta la formazione dei fanti al numero (COMBAT.numero): compatta quando è in meno, lunga quando è in più, al
   * più ogni adattaOgni secondi e solo a mischia cominciata. Chi difende se la difesa è automatica; chi assale se lo guida il pilota.
   */
  private adatta(): void {
    if (this.cerchia.length || this.fine || this.regista?.attiva) return;
    const k = COMBAT.numero, c = COMBAT.correzioni;
    for (const p of ['att', 'dif'] as const) {
      if (p === 'att' ? !this.pilota || !this.schema : !this.difesaAuto || !this.setup.strategiaDif) continue;
      const n = p === 'att' ? 'dif' : 'att', an = this.animo[p];
      // senza più fanti, e senza più un esercito nemico in campo, gli arcieri di chi assale vanno loro all'assalto della città
      if (p === 'att' && !this.di('fanti').length && this.schema!.arcieri !== 'assalto' && this.di('arcieri').length
        && !this.unita.some(u => u.parte === 'dif' && u.morto === undefined && !u.rotta && !u.via && u.posto === undefined && u.tipo !== 'catapulta')) {
        this.schemaArcieri('assalto');
        continue;
      }
      // arretrati: si riparte col fiato ripreso, o dopo un po' (anche se la mischia, staccandosi, si è fermata)
      const da = this.arretrati[p], r = this.rapporto[p];
      if (da !== undefined) {
        if (an.coesione >= c.ripresa || this.t - da >= c.fiato || this.sacco) this.riparti(p);
        continue;
      }
      // la cavalleria nemica carica: gli arcieri ai lati sono la sua preda, si portano dietro i fanti (cacciaArcieri)
      const cav = this.cavalleria[n];
      // (a battaglia decisa no: chi è in rotta non ascolta, e dopo la rotta nemica gli arcieri vanno ai fianchi per il sacco)
      const decisa = this.sacco || this.unita.some(u => u.rotta && u.tipo === 'fante' && !u.squadrone);
      if (c.arcieri && !decisa && this.arcieriDi(p) === 'avanti' && cav && cav.fase !== 'pronta' && this.squadrone(n).length) {
        if (p === 'att') this.schemaArcieri('dietro');
        else {
          this.arcDif = 'dietro';
          this.cambiaFormazione('dif');
        }
        continue;
      }
      if (!this.mischiaInCorso() || this.sacco) continue;
      // sfiniti e in meno: un passo indietro, sotto le frecce dei propri arcieri
      const carica = p === 'att' ? this.schema!.fanti === 'carica' : true;
      if (c.arretra && carica && this.quanteArretra[p] < c.volte && r < c.arretraSotto && an.coesione < c.sfiniti && this.t - this.ripartiti[p] >= c.pausa
        && !this.unita.some(u => u.parte === p && u.tipo === 'fante' && u.rotta)) {
        this.arretrati[p] = this.t;
        this.quanteArretra[p]++;
        if (p === 'att') this.schemaFanti('arretra');
        else this.arretraDifesa();
        continue;
      }
      // la formazione secondo il numero: compatta in meno, lunga in più
      if (this.t - this.adattata[p] < k.adattaOgni || this.t < an.cambio) continue;
      const ora = p === 'att' ? this.schema!.formazione : this.formDif ?? this.setup.strategiaDif!.formazione;
      const vuole: Formazione | undefined = r < k.adattaSotto ? 'compatta' : c.lunga && r > k.adattaSopra ? 'lunga' : undefined;
      if (!vuole || vuole === ora) continue;
      this.adattata[p] = this.t;
      if (p === 'att') this.schemaFormazione(vuole);
      else {
        this.formDif = vuole;
        this.cambiaFormazione('dif');
      }
    }
  }

  /** Il computer rimanda all'attacco i fanti di `p` arretrati (adatta). */
  private riparti(p: Parte): void {
    this.arretrati[p] = undefined;
    this.ripartiti[p] = this.t;
    if (p === 'att') this.schemaFanti('carica');
    else {
      this.arretraDif = undefined;
      for (const u of this.unita) if (u.parte === 'dif' && u.tipo === 'fante' && !u.squadrone) u.slot = undefined;
    }
  }

  /** I fanti di chi difende arretrano di COMBAT.recupero.arretraPassi, lontano dal nemico: ciascuno ha il suo posto. */
  private arretraDifesa(): void {
    const fan = this.unita.filter(u => u.parte === 'dif' && u.tipo === 'fante' && !u.squadrone && u.morto === undefined && !u.rotta && !u.via && u.posto === undefined);
    const nem = this.vivi().filter(u => u.parte === 'att' && !u.rotta && u.tipo !== 'catapulta');
    if (!fan.length || !nem.length) return;
    const m = centro(fan), e = centro(nem), d = Math.hypot(m.x - e.x, m.y - e.y) || 1, k = COMBAT.recupero.arretraPassi;
    const [ux, uy] = [(m.x - e.x) / d, (m.y - e.y) / d];
    this.arretraDif = this.t;
    for (const u of fan) {
      // fuori dalla mappa o dentro un edificio no: si arretra di meno
      const f = [1, 0.75, 0.5, 0].find(f => this.libera(Math.floor(u.x + ux * k * f), Math.floor(u.y + uy * k * f))) ?? 0;
      u.slot = [u.x + ux * k * f, u.y + uy * k * f];
    }
  }

  /** Il quadrato integro risponde alla carica: il cavaliere prende il contraccolpo, la cavalleria perde coesione (6.3). */
  private quadratoRisponde(u: Unita, b: Unita): void {
    const c = this.cavalleria[u.parte];
    if (!c || c.fase !== 'addosso' || this.t - c.t >= CAVALLERIA.slancio || b.squadrone || b.tipo !== 'fante' || this.fanteriaMotore(b.parte) !== 'quadrato') return;
    const q = COMBAT.carica.quadrato, d = this.animo[b.parte];
    const forza = Math.max(0, Math.min(1, d.coesione / q.sogliaCoesione)) * (c.tipo === 'laterale' ? q.laterale : 1);
    if (forza <= 0) return;
    const raw = COMBAT.unita.fante.attacco * COMBAT.scala.danno * q.contraccolpo * fattoreCoesione(d.coesione) * forza * this.forza(b.parte, 'fante');
    this.ferisci(u, this.subito(u, raw));
    if (!c.contraccolpo) {
      c.contraccolpo = true;
      const a = this.animo[u.parte];
      a.coesioneCav = Math.max(0, a.coesioneCav - q.coesioneCavalleria * forza);
    }
  }

  /** L'urto della carica arriva sulla parte `p` (il primo colpo): la coesione cala, il morale anche (ChargeShock). */
  private urto(p: Parte, tipo: 'frontale' | 'laterale'): void {
    const a = this.animo[p], u = COMBAT.carica.urto;
    a.coesione = Math.max(0, a.coesione - u.coesione[tipo]);
    a.morale = Math.max(0, a.morale - u.morale);
  }

  /**
   * Ogni mezzo secondo: coesione e morale delle due parti (8, 9, 11). Calano con le perdite (in forza ponderata), coi reparti
   * distrutti, con la mischia che dura e con la pressione del numero (attenuata o aggravata dalla matrice); la coesione torna
   * piano quando non si è colpiti. Ogni COMBAT.morale.controllo secondi si tira la rotta.
   */
  private animi(dt: number): void {
    const cfg = COMBAT, mischia = this.mischiaInCorso(), pot = { att: this.potenzaViva('att'), dif: this.potenzaViva('dif') };
    const fa_ = this.fantiInPiedi('att'), fd_ = this.fantiInPiedi('dif');
    this.rapporto = { att: fd_ ? fa_ / fd_ : fa_ ? 2 : 1, dif: fa_ ? fd_ / fa_ : fd_ ? 2 : 1 };
    for (const p of ['att', 'dif'] as const) {
      const a = this.animo[p], n = p === 'att' ? 'dif' : 'att', o = this.animo[n];
      const persa = a.perso / Math.max(1, a.potenza0);
      a.perso = 0;
      // in campo aperto le perdite pesano meno (le mischie lunghe); con le mura come prima, finché la cerchia regge: aperta una
      // breccia (o sfondata la porta) si combatte in città, e le perdite pesano quasi come in campo aperto (COMBAT.morale.perditeBreccia)
      const peso = !this.cerchia.length ? cfg.morale.perditeCampo : this.cerchia.some(c => c?.giu) ? cfg.morale.perditeBreccia : cfg.morale.perdite;
      a.morale -= peso * persa * 100;
      a.coesione -= cfg.coesione.perdite * persa * 100;
      // un reparto distrutto (non quelli in rotta: quelli li conta la rotta)
      const reparti = { fanti: false, arcieri: false, cavalieri: false };
      for (const u of this.unita) {
        if (u.parte !== p || u.morto !== undefined || u.via || u.tipo === 'catapulta') continue;
        reparti[u.squadrone ? 'cavalieri' : u.tipo === 'arciere' ? 'arcieri' : 'fanti'] = true;
      }
      for (const r of ['fanti', 'arcieri', 'cavalieri'] as const) {
        if (a.reparti[r] && !reparti[r]) {
          // distrutto fuori dalle mura in una sortita: pesa meno (USCITE.morale)
          const k = p === 'dif' && this.cadutoFuori[r] ? USCITE.morale : 1;
          a.morale -= cfg.morale.repartoDistrutto * k;
          o.morale += (cfg.morale.repartoDistrutto / 2) * k;
        }
        a.reparti[r] = reparti[r];
      }
      if (mischia) {
        a.coesione -= cfg.coesione.prolungato * dt;
        // la pressione del numero: il rapporto di forza di adesso
        const r = Math.max(0.5, Math.min(1.5, pot[p] / Math.max(1e-9, pot[n])));
        let k = cfg.pressione.fasce.find(f => r < f.sotto)!.valore;
        const fa = this.formazioneMotore(p), fb = this.formazioneMotore(n);
        if (k < 0 && fa && fb) k *= Math.max(0.2, 1 - cfg.pressione.formazione * cfg.matrice[fa][fb]);
        // in quadrato, spalla a spalla, il numero pesa meno a chi è in meno (COMBAT.numero)
        if (k < 0 && this.fanteriaMotore(p) === 'quadrato') k *= 1 - cfg.numero.compattaPressione * this.numero(p).meno;
        a.morale += k * dt;
        if (k < 0) a.coesione += k * cfg.coesione.pressione * dt;
      } else if (this.t - a.colpito > 1) a.coesione += cfg.coesione.recupero * dt;
      if (this.cavalleria[p]?.fase !== 'addosso') a.coesioneCav = Math.min(100, a.coesioneCav + cfg.coesione.recupero * dt);
      this.recupera(p, dt);
    }
    for (const a of [this.animo.att, this.animo.dif]) {
      a.morale = Math.max(0, Math.min(100, a.morale));
      a.coesione = Math.max(0, Math.min(100, a.coesione));
      // la formazione rotta
      if (!a.rotto && a.coesione <= 0) {
        a.rotto = true;
        a.morale = Math.max(0, a.morale - cfg.coesione.moraleRotta);
      }
    }
  }

  rnd(): number {
    this.seme = (this.seme + 0x6d2b79f5) >>> 0;
    let t = this.seme;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ------------------------------------------------------------ preparazione

  /** Le tessere della prima cerchia, in fila lungo il perimetro. */
  private giroMura(): number[] {
    const lo = C - RING_2, hi = C + RING_2, out: number[] = [];
    for (let i = lo; i < hi; i++) out.push(tileKey(i, hi));
    for (let i = hi; i > lo; i--) out.push(tileKey(hi, i));
    for (let i = hi; i > lo; i--) out.push(tileKey(i, lo));
    for (let i = lo; i < hi; i++) out.push(tileKey(lo, i));
    return out;
  }

  /** Lo schieramento degli arcieri di chi assale: quello scelto da chi gioca, o quello della sua strategia. */
  private arcieriAtt(): SchemaArcieri | undefined {
    return this.schema?.arcieri ?? this.setup.strategia?.arcieri;
  }

  /** La formazione dei fanti di chi assale (FORMAZIONI), se ne ha una. */
  private formazione(): (typeof FORMAZIONI)[Formazione] | undefined {
    const f = this.schema?.formazione ?? this.setup.strategia?.formazione;
    return f ? FORMAZIONI[f] : undefined;
  }

  /** La formazione dei fanti di una parte (FORMAZIONI), se ne ha una. */
  private formazioneDi(p: Parte): (typeof FORMAZIONI)[Formazione] | undefined {
    if (p === 'att') return this.formazione();
    const f = this.formDif ?? this.setup.strategiaDif?.formazione;
    return f ? FORMAZIONI[f] : undefined;
  }

  /** Lo schieramento degli arcieri a terra di una parte (chi difende ne ha solo senza mura). */
  private arcieriDi(p: Parte): SchemaArcieri | undefined {
    return p === 'att' ? this.arcieriAtt() : this.arcieriFuori ?? (this.arcieriATerra() ? this.arcDif ?? this.setup.strategiaDif?.arcieri : undefined);
  }

  /** Chi difende combatte anche con l'arco a terra: senza mura, con una strategia (Setup.strategiaDif). */
  private arcieriATerra(): boolean {
    return (!!this.arcieriFuori || (!!this.setup.strategiaDif && !this.cerchia.length)) && !this.setup.campale;
  }

  /** La resistenza in più di chi difende: dietro le mura TENACIA; senza mura COMBAT.campoAperto.tenacia (a pari forze, pari), fra signori vantaggioDifesa. */
  private tenacia(): number {
    return this.cerchia.length ? tenacia(this.setup.fraSignori) : this.setup.fraSignori ? tenaciaFraSignori(false) : COMBAT.campoAperto.tenacia;
  }

  /** il rango cambia danno e resistenza dei soldati */
  private forza(parte: Parte, tipo: Tipo): number {
    return tipo === 'arciere' || tipo === 'fante' ? Math.sqrt(forzaRango(this.setup.rango?.[parte] ?? 1) * (parte === 'dif' ? this.setup.vigore ?? 1 : 1)) : 1;
  }

  private nuova(parte: Parte, tipo: Tipo, x: number, y: number): Unita {
    // l'arciere ha la vita del motore (65 contro i 100 del fante); quello sulle mura la sua di prima (guarnigione)
    const vita = tipo === 'arciere' ? COMBAT.unita.arciere.hp * COMBAT.scala.hp : STAT[tipo].hp;
    const hp = vita * (parte === 'dif' ? this.tenacia() : 1) * this.forza(parte, tipo);
    const u: Unita = {
      id: this.unita.length, parte, tipo, x, y, dx: 0, dy: parte === 'att' ? -1 : 1, hp, max: hp,
      cd: this.rnd() * STAT[tipo].ogni, colpo: 9, colpi: 0, moto: false, passo: this.rnd() * 3, ozio: 0,
      fx: 0, fy: parte === 'att' ? -1 : 1, va: false, vx: 0, vy: 0,
    };
    this.unita.push(u);
    return u;
  }

  private schiera(n: number, cat: number): void {
    const { soldati, arcieri = soldati * 0.45 } = this.setup, { fanti: fan, arcieri: arc } = divisione(n, soldati, arcieri);
    const fila = (tipo: Tipo, k: number, y: number, largo: number, passo: number) => {
      for (let i = 0; i < k; i++) {
        const r = Math.floor(i / largo), inFila = Math.min(largo, k - r * largo);
        this.nuova('att', tipo, 11 + ((i % largo) - (inFila - 1) / 2) * passo, y + r * 0.7);
      }
    };
    // in campo aperto si parte dal bordo del bosco: fuori tiro dalla schiera di chi difende
    const y = this.setup.campale ? CAMPALE.bosco : 26;
    // la cavalleria, presa dai fanti, aspetta sull'ala sinistra
    const cav = Math.max(0, Math.min(fan - 1, Math.round((this.setup.cavalleria?.att ?? 0) / this.per)));
    const fz = this.formazione();
    fila('fante', fan - cav, y, fz?.largo ?? 10, fz?.passo ?? 0.6);
    // con le mura aspetta più indietro, fuori dal tiro lungo dei merli (LUNGA): ferma lì, le frecce la decimerebbero
    const yc = this.cerchia.length && !this.setup.campale ? Math.max(y + 0.4, C + RING_2 + LUNGA.gittata + 1) : y + 0.4;
    for (let i = 0; i < cav; i++) this.cavaliere('att', 5 + (i % 4) * 0.7, yc + Math.floor(i / 4) * 0.7);
    this.indietroCav = yc - (y + 0.4);
    fila('arciere', arc, y + 1.6, 10, 0.6);
    fila('catapulta', cat, 29.4, 6, 1.5);
  }

  /** Le fazioni: cavalli, arieti e l'aspetto di ciascuno (Setup.cavalli, arieti, aspetto). */
  private fazione(): void {
    const { cavalli, arieti = 0, aspetto } = this.setup;
    for (const tipo of ['fante', 'arciere'] as const) {
      const us = this.unita.filter(u => u.parte === 'att' && u.tipo === tipo), k = Math.round(us.length * Math.min(1, cavalli?.[tipo === 'fante' ? 'fanti' : 'arcieri'] ?? 0));
      // i cavalieri davanti (le ultime file sono le prime create): si sceglie dal fondo della fila, ma si scambiano i posti
      us.forEach((u, i) => {
        if (i < k) {
          u.cavallo = true;
          u.hp = u.max = u.max * CAVALLO.hp[tipo];
        }
        const a = u.cavallo ? aspetto?.[tipo === 'fante' ? 'cavaliere' : 'arciereACavallo'] : aspetto?.[tipo];
        // più atlanti separati da virgole: si alternano, uno a testa
        if (a) u.aspetto = a.split(',')[i % a.split(',').length];
      });
    }
    for (let i = 0; i < arieti; i++) {
      const u = this.nuova('att', 'catapulta', 11 + (i - (arieti - 1) / 2) * 1.5, 29.4);
      u.ariete = true;
      u.hp = u.max = ARIETE.hp;
      u.aspetto = aspetto?.ariete ?? 'ariete';
    }
  }

  /** La velocità dell'unità: quella del suo tipo, a cavallo o sull'ariete. */
  private vel(u: Unita): number {
    return STAT[u.tipo].vel * (u.cavallo ? CAVALLO.vel : 1) * (u.ariete ? ARIETE.vel / STAT.catapulta.vel : 1);
  }

  private guarnigione(n: number, milizia: number): void {
    // metà degli uomini sulle mura (senza mura tutti a terra), i più dal lato del nemico; a terra gli arcieri sono quanti ne ha
    // chi assale (schieraGuerra: il 45%), così in campo aperto a pari forze le due schiere sono uguali
    const mura = this.cerchia.length ? Math.round(n * (this.setup.popolo?.merli ?? 0.5)) : 0, aTerraArco = this.arcieriATerra() ? Math.round(n * ARCIERI_GUERRA) : 0;
    const fronte = 2 * RING_2;
    for (let i = 0; i < mura; i++) {
      const suFronte = i % 4 !== 3;
      const k = suFronte ? 1 + Math.floor(((i + 0.5) / mura) * (fronte - 1)) : fronte + Math.floor(this.rnd() * (this.cerchia.length - fronte));
      const s = this.cerchia[k];
      const u = this.nuova('dif', 'arciere', s.o.gx + 0.5, s.o.gy + 0.5);
      u.posto = k;
      // le mura restano fuori dal motore: chi ci sta sopra ha la vita di prima
      u.hp = u.max = STAT.arciere.hp * tenacia(this.setup.fraSignori) * this.forza('dif', 'arciere');
    }
    const libere: [number, number][] = [];
    for (let gx = 5; gx < 20; gx++) for (let gy = 14; gy < 20; gy++) if (this.libera(gx, gy)) libere.push([gx, gy]);
    if (!libere.length) libere.push([14, 18]);
    const aTerra = (tipo: Tipo) => {
      const l = libere[Math.floor(this.rnd() * libere.length)];
      return this.nuova('dif', tipo, l[0] + 0.3 + this.rnd() * 0.4, l[1] + 0.3 + this.rnd() * 0.4);
    };
    // la cavalleria, presa dai soldati a terra, aspetta in riserva dietro la porta più minacciata (a sud)
    const cav = Math.max(0, Math.min(n - mura - aTerraArco, Math.round((this.setup.cavalleria?.dif ?? 0) / this.per)));
    const riserva = [...libere].sort((p, q) => Math.hypot(p[0] - C, p[1] - C - 4) - Math.hypot(q[0] - C, q[1] - C - 4));
    for (let i = 0; i < cav; i++) {
      const l = riserva[Math.floor(i / 3) % riserva.length];
      this.cavaliere('dif', l[0] + 0.25 + (i % 3) * 0.25, l[1] + 0.3 + this.rnd() * 0.4);
    }
    for (let i = 0; i < aTerraArco; i++) aTerra('arciere');
    for (let i = mura + cav + aTerraArco; i < n; i++) aTerra('fante');
    const archi = this.setup.popolo ? Math.round((milizia * this.setup.popolo.arcieri) / Math.max(1, this.setup.popolo.uomini)) : 0;
    for (let i = 0; i < milizia; i++) {
      const u = aTerra(i < archi ? 'arciere' : 'milizia');
      if (this.setup.popolo) u.popolano = true;
    }
  }

  /** In campo aperto: i soldati in prima fila davanti alla porta, i servi armati dietro e ai lati, gli arcieri in fondo. */
  private schieraCampo(n: number, milizia: number): void {
    const q = this.setup.campale?.arcieri ?? CAMPALE.arcieri, arc = n <= 1 ? 0 : Math.round(n * Math.min(1, Math.max(0, q))), fan = n - arc;
    const y0 = C + RING_2 + CAMPALE.fronte, porta = portaVicina(this)?.o.gx ?? C, cx = Math.max(CAMPALE.largo / 2 - 1, Math.min(21 - CAMPALE.largo / 2, porta + 0.5));
    // le file vanno indietro, verso le mura: ogni schiera comincia dietro l'ultima fila di quella davanti
    let y = y0 + 0.6;
    const fila = (tipo: Tipo, k: number, passo: number, stacco: number) => {
      if (!k) return;
      const largo = Math.max(1, Math.min(CAMPALE.fila, Math.floor(CAMPALE.largo / passo)));
      for (let i = 0; i < k; i++) {
        const r = Math.floor(i / largo), inFila = Math.min(largo, k - r * largo);
        const x = cx + ((i % largo) - (inFila - 1) / 2) * passo, yy = Math.max(C + RING_2 + 1.2, y - r * 0.6);
        const u = this.nuova('dif', tipo, x, yy);
        u.linea = [x, yy];
        u.dy = u.fy = 1;
      }
      y -= Math.ceil(k / largo) * 0.6 + stacco;
    };
    fila('fante', fan, 0.6, CAMPALE.servi - 0.6);
    fila('milizia', milizia, 0.5, CAMPALE.dietro - 0.6);
    fila('arciere', arc, 0.6, 0);
  }

  /** In campo aperto chi difende tiene la linea (aspetta, e gli arcieri tirano) o carica. */
  posta(p: Postura): void {
    if (this.setup.campale && !this.fine) this.postura = p;
  }

  // ------------------------------------------------------------ terreno e percorsi

  strutturaA(gx: number, gy: number): Struttura | undefined {
    return this.tiles.get(tileKey(gx, gy));
  }

  private libera(gx: number, gy: number): boolean {
    if (!dentro(gx, gy) || isWater(gx)) return false;
    const s = this.tiles.get(tileKey(gx, gy));
    return !s || s.giu;
  }

  /** Libera per `u`: chi difende ed è uscito (Unita.fuori) passa anche dalle porte chiuse, che gli si aprono. */
  private liberaPer(u: Unita, gx: number, gy: number): boolean {
    return this.libera(gx, gy) || (!!u.fuori && !!this.portaChiusa(gx, gy));
  }

  /** Ci si cammina (né mura in piedi, né acqua, né fuori dal campo). */
  percorribile(gx: number, gy: number): boolean {
    return this.libera(Math.floor(gx), Math.floor(gy));
  }

  /**
   * La strada, tessera per tessera (i centri), da (x0, y0) a (x1, y1) passando anche dalle porte chiuse: per chi ci passa senza
   * combattere, e la porta gli si apre (il messaggero di una fazione, campo.ts). Vuota se non si arriva.
   */
  strada(x0: number, y0: number, x1: number, y1: number): [number, number][] {
    const d = this.campo([cella(x1, y1)], true), out: [number, number][] = [];
    let gx = Math.floor(x0), gy = Math.floor(y0);
    if (!dentro(gx, gy) || d[cella(gx, gy)] >= LONTANO) return out;
    for (let n = 0; n < 300 && d[cella(gx, gy)] > 0; n++) {
      let best: [number, number] | null = null, bd = d[cella(gx, gy)];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const nx = gx + dx, ny = gy + dy;
        if ((dx || dy) && dentro(nx, ny) && d[cella(nx, ny)] < bd) [best, bd] = [[nx, ny], d[cella(nx, ny)]];
      }
      if (!best) break;
      [gx, gy] = best;
      out.push([gx + 0.5, gy + 0.5]);
    }
    return out;
  }

  /** La porta ancora chiusa: chi assale la mette nel conto della strada (va sfondata). */
  private portaChiusa(gx: number, gy: number): Struttura | undefined {
    const s = this.tiles.get(tileKey(gx, gy));
    return s && s.o.kind === 'porta' && !s.giu ? s : undefined;
  }

  /** Distanza di cammino da ogni tessera alla meta più vicina. `porte`: le porte chiuse si contano sfondabili ('aperte': si passano, per chi difende ed esce). */
  private campo(mete: number[], porte: boolean | 'aperte', out = new Float32Array(W * H), soloFuori: boolean | number = false): Float32Array {
    out.fill(LONTANO);
    const secchi: number[][] = [];
    const metti = (d: number, i: number) => (secchi[Math.round(d * 10)] ??= []).push(i);
    for (const i of mete) {
      out[i] = 0;
      metti(0, i);
    }
    for (let b = 0; b < secchi.length; b++) {
      const s = secchi[b];
      if (!s) continue;
      for (let k = 0; k < s.length; k++) {
        const i = s[k];
        if (Math.round(out[i] * 10) !== b) continue;
        const gx = Math.floor(i / H) + X0, gy = (i % H) + Y0;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          if (!dx && !dy) continue;
          const nx = gx + dx, ny = gy + dy, porta = porte && this.portaChiusa(nx, ny);
          if (!this.libera(nx, ny) && !porta) continue;
          if (soloFuori !== false && !fuori(nx, ny, soloFuori === true ? 1 : soloFuori)) continue;
          if (dx && dy && (!this.libera(gx + dx, gy) || !this.libera(gx, gy + dy))) continue;
          const j = cella(nx, ny), d = Math.round((out[i] + (dx && dy ? 1.4 : 1) + (porta && porte !== 'aperte' ? 14 : 0)) * 10) / 10;
          if (d < out[j] - 0.01) {
            out[j] = d;
            metti(d, j);
          }
        }
      }
    }
    return out;
  }

  /** I campi comuni: verso gli assalitori entrati, verso i difensori a terra, verso il punto minacciato. */
  private aggiorna(): void {
    const vivi = this.vivi();
    // la strada per la piazza si rifà quando serve (le porte cadono)
    if (this.campoPiazza.length) this.campoPiazza = new Float32Array(0);
    const inCitta = (u: Unita) => Math.max(Math.abs(u.x - C - 0.5), Math.abs(u.y - C - 0.5)) <= RING_2 + 1.3;
    const a = vivi.filter(u => u.parte === 'att' && (inCitta(u) || !this.cerchia.length || this.vita > 0 || !!this.setup.campale));
    this.campo(a.map(u => cella(u.x, u.y)), false, this.campoAtt);
    this.campo(vivi.filter(u => u.parte === 'dif' && u.posto === undefined).map(u => cella(u.x, u.y)), false, this.campoDif);
    // il raduno: dietro il tratto di cerchia già colpito o più vicino ai fanti nemici
    const fanti = vivi.filter(u => u.parte === 'att' && u.tipo !== 'arciere');
    let best: Struttura | undefined, voto = -LONTANO;
    for (const s of this.cerchia) {
      if (!s) continue;
      const d = Math.min(20, ...fanti.map(u => Math.hypot(u.x - s.o.gx - 0.5, u.y - s.o.gy - 0.5)));
      const v = (s.giu ? 14 : (1 - s.hp / s.max) * 9 + (s.o.kind === 'porta' ? 2 : 0)) - d;
      if (v > voto) [best, voto] = [s, v];
    }
    const meta: [number, number] = best ? [best.o.gx + Math.sign(C - best.o.gx) * (Math.abs(best.o.gx - C) === RING_2 ? 2 : 0), best.o.gy + Math.sign(C - best.o.gy) * (Math.abs(best.o.gy - C) === RING_2 ? 2 : 0)] : [C + 2, C + 4];
    const mete: number[] = [];
    for (let r = 0; r < 4 && !mete.length; r++) for (let x = meta[0] - r; x <= meta[0] + r; x++) for (let y = meta[1] - r; y <= meta[1] + r; y++) {
      if (this.libera(x, y) && Math.max(Math.abs(x - C), Math.abs(y - C)) < RING_2) mete.push(cella(x, y));
    }
    this.campo(mete, false, this.campoRaduno);
    // il soccorso dei borghi: verso tutti gli assalitori in piedi, anche quelli ancora fuori dalle mura
    if (this.aiuto?.stato === 'arrivato' || this.rinforzi.some(r => r.arrivati)) this.campo(vivi.filter(u => u.parte === 'att' && !u.rotta).map(u => cella(u.x, u.y)), false, this.campoSoccorso);
    // chi difende ed è fuori dalle mura (le uscite, le incursioni): il computer che assale gli va addosso (USCITE.reazione)
    const usciti = vivi.filter(u => u.parte === 'dif' && !u.rotta && !u.messo && u.posto === undefined && fuori(Math.floor(u.x), Math.floor(u.y), 0));
    this.usciti = usciti.length > 0 && this.cerchia.length > 0 && !this.setup.campale;
    if (this.usciti) this.campo(usciti.map(u => cella(u.x, u.y)), false, this.campoUsciti);
    // le vie di fuga: il campo per chi assale, il palazzo per chi difende
    if (vivi.some(u => u.rotta)) {
      this.campo(Array.from({ length: 13 }, (_, i) => cella(5 + i, Y1)), false, this.campoFuga);
      const pal = this.strutture.find(s => s.o.kind === 'palazzo');
      this.campo(pal ? Array.from({ length: pal.o.size ** 2 }, (_, i) => cella(pal.o.gx + (i % pal.o.size), pal.o.gy + Math.floor(i / pal.o.size))) : [cella(C, C)], 'aperte', this.campoRifugio);
    }
  }

  vivi(): Unita[] {
    return this.unita.filter(u => u.morto === undefined && !u.via);
  }

  di(g: Mossa): Unita[] {
    const tipo = g === 'arcieri' ? 'arciere' : g === 'catapulte' || g === 'staccato' ? 'catapulta' : 'fante';
    return this.unita.filter(u => u.parte === 'att' && u.tipo === tipo && !!u.squadrone === (g === 'cavalieri') && !!u.staccato === (g === 'staccato') && u.morto === undefined && !u.rotta);
  }

  // ------------------------------------------------------------ comandi

  /** Ordine a un gruppo: su mura, torri, porte e case si attacca, altrove si va. */
  ordina(g: Mossa, gx: number, gy: number): boolean {
    if (!dentro(gx, gy) || isWater(gx)) return false;
    const st = this.tiles.get(tileKey(gx, gy));
    const s = st && !st.giu && st.max !== Infinity && !(g === 'fanti' && !st.forte) && !(g === 'arcieri' && !st.forte) ? st : undefined;
    const us = this.di(g);
    if (!us.length) return false;
    this.ordini[g] = { tipo: s ? 'attacca' : 'muovi', gx, gy, ...(s ? { s } : {}), campo: new Float32Array(0), versione: -1 };
    this.traccia(g);
    // fuori portata per le macchine, che non entrano in città
    if ((g === 'catapulte' || g === 'staccato') && !this.ordini[g]!.campo.length) {
      delete this.ordini[g];
      return false;
    }
    return true;
  }

  /** Dove si mette il gruppo (un posto a testa) e la strada per arrivarci. */
  private traccia(g: Mossa): void {
    const o = this.ordini[g]!, us = this.di(g);
    o.versione = this.versione;
    if (!us.length) return;
    const cx = us.reduce((k, u) => k + u.x, 0) / us.length, cy = us.reduce((k, u) => k + u.y, 0) / us.length;
    // parte dall'omino più vicino al centro del gruppo: il centro può cadere dentro un edificio
    const capo = us.reduce((a, b) => (Math.hypot(a.x - cx, a.y - cy) <= Math.hypot(b.x - cx, b.y - cy) ? a : b));
    // gli arieti vanno fin sotto la porta; le altre macchine restano a una tessera dalla cerchia
    const arieti = us.some(u => u.ariete), macchine = g === 'catapulte' || g === 'staccato', margine = arieti ? 0 : 1;
    const da = this.campo([cella(capo.x, capo.y)], !macchine, undefined, macchine && margine);
    const tx = o.gx + 0.5, ty = o.gy + 0.5;
    const [min, max] = o.uomini ? [4, 7.4] : o.tipo === 'muovi' ? [0, 40] : g === 'fanti' ? [0.5, 1.5] : g === 'arcieri' ? [2.6, 4.8] : arieti ? [0.6, 1.6] : [4, 7.4];
    const posti: { x: number; y: number; v: number }[] = [];
    for (let x = X0; x <= X1; x++) for (let y = Y0; y <= Y1; y++) {
      if (!this.libera(x, y) || (macchine && !fuori(x, y, margine))) continue;
      const d = Math.hypot(x + 0.5 - tx, y + 0.5 - ty), via = da[cella(x, y)];
      if (d < min || d > max || via >= LONTANO) continue;
      posti.push({ x, y, v: o.tipo === 'muovi' && !o.uomini ? d * 10 + via * 0.01 : via + d * 0.6 });
    }
    posti.sort((a, b) => a.v - b.v);
    const aCella = macchine ? 1 : g === 'fanti' ? this.formazione()?.aCella ?? 3 : 2;
    const scelti = posti.slice(0, Math.max(1, Math.ceil(us.length / aCella)));
    if (!scelti.length) return;
    const ordinati = [...us].sort((a, b) => a.x - b.x), pp = [...scelti].sort((a, b) => a.x - b.x || a.y - b.y);
    ordinati.forEach((u, i) => {
      const p = pp[Math.floor(i / aCella) % pp.length], k = i % aCella;
      u.slot = [p.x + (aCella === 1 ? 0.5 : 0.25 + k * (0.5 / (aCella - 1))), p.y + (aCella === 1 ? 0.5 : 0.35 + (k % 2) * 0.3)];
    });
    o.campo = this.campo(scelti.map(p => cella(p.x, p.y)), !macchine, undefined, macchine && margine);
  }

  /**
   * Il punto DIETRO di qualche tessera rispetto a (gx, gy), dalla parte opposta alla città: dove si fermano gli arcieri mandati
   * insieme ai fanti, che così stanno davanti a fare da scudo. null se cade fuori dal campo o nell'acqua.
   */
  dietro(gx: number, gy: number): [number, number] | null {
    const dx = gx + 0.5 - (C + 0.5), dy = gy + 0.5 - (C + 0.5), d = Math.hypot(dx, dy);
    if (d < 0.5) return null;
    const x = Math.round(gx + (dx / d) * DIETRO), y = Math.round(gy + (dy / d) * DIETRO);
    return dentro(x, y) && !isWater(x) ? [x, y] : null;
  }

  /** Al via, chi non ha ordini non resta a guardare: i fanti vanno al palazzo (sfondando la porta), gli altri battono la porta. */
  assaltoGenerale(): void {
    const porta = this.cerchia.filter(s => s?.o.kind === 'porta' && !s.giu).sort((p, r) => r.o.gy - p.o.gy)[0];
    for (const g of ['fanti', 'arcieri', 'catapulte'] as const) {
      // con gli schemi i fanti aspettano la carica e gli arcieri li seguono: va da sé solo il trabucco
      if (this.ordini[g] || (this.schema && g !== 'catapulte')) continue;
      // senza mura il trabucco non tira da sé: resta fermo e al riparo finché non gli si dà un bersaglio
      if (g === 'catapulte' && this.schema && (!porta || this.mirino === 'unita')) continue;
      if (g === 'fanti' || !porta) this.ordina(g, C + 2, C + 3);
      else if (this.ordina(g, porta.o.gx, porta.o.gy)) this.ordini[g]!.auto = true;
    }
  }

  /** Un cavaliere della cavalleria (Setup.cavalleria): un fante a cavallo, più forte e più veloce. */
  private cavaliere(parte: Parte, x: number, y: number): void {
    const u = this.nuova(parte, 'fante', x, y);
    u.cavallo = u.squadrone = true;
    u.hp = u.max = COMBAT.unita.cavaliere.hp * COMBAT.scala.hp * (parte === 'dif' ? this.tenacia() : 1) * this.forza(parte, 'fante');
    u.aspetto = 'cav-cavaliere';
    this.cavalleria[parte] = { fase: 'pronta', t: 0 };
  }

  /** La cavalleria della parte `p`, viva e non in rotta. */
  squadrone(p: Parte): Unita[] {
    return this.unita.filter(u => u.parte === p && u.squadrone && u.morto === undefined && !u.rotta && !u.via);
  }

  /** La cavalleria di `p` può caricare adesso? È pronta e c'è un nemico in piedi da raggiungere (come caricaCavalleria). */
  puoCaricare(p: Parte): boolean {
    const c = this.cavalleria[p], us = this.squadrone(p);
    if (!c || c.fase !== 'pronta' || !us.length || this.fine || this.resa || this.chiusaDentro(p)) return false;
    const da = this.campo(us.map(u => cella(u.x, u.y)), false);
    return this.vivi().some(v => v.parte !== p && v.posto === undefined && !v.rotta && da[cella(v.x, v.y)] < LONTANO);
  }

  /**
   * "Carica cavalleria": gira sul fianco del nemico più vicino che si può raggiungere, e poi gli piomba addosso (CAVALLERIA).
   * Una volta sola; false se non è pronta o non c'è nessuno a portata.
   */
  caricaCavalleria(p: Parte): boolean {
    const c = this.cavalleria[p], us = this.squadrone(p);
    if (!c || c.fase !== 'pronta' || !us.length || this.fine || this.resa || this.chiusaDentro(p)) return false;
    const m = centro(us), da = this.campo(us.map(u => cella(u.x, u.y)), false);
    const nemici = this.vivi().filter(v => v.parte !== p && v.posto === undefined && !v.rotta && da[cella(v.x, v.y)] < LONTANO);
    if (!nemici.length) return false;
    // in campo aperto si punta agli arcieri, se ce ne sono da raggiungere: sono loro che fanno strage dei fanti (COMBAT.carica.arcieri)
    const arc = this.cacciaArcieri(p) > 0 ? nemici.filter(v => v.tipo === 'arciere') : [];
    const scelti = arc.length ? arc : nemici;
    const primo = scelti.reduce((a, b) => (da[cella(a.x, a.y)] <= da[cella(b.x, b.y)] ? a : b));
    const t = centro(scelti.filter(v => Math.hypot(v.x - primo.x, v.y - primo.y) < 3));
    // di lato: la perpendicolare alla strada da qui al nemico, dalla parte più vicina
    const dx = t.x - m.x, dy = t.y - m.y, d = Math.hypot(dx, dy) || 1, l = CAVALLERIA.largo;
    const lati = [1, -1].map(k => this.vicinoLibero(t.x - (dy / d) * l * k, t.y + (dx / d) * l * k, da)).filter((x): x is [number, number] => !!x);
    c.t = c.partita = this.t;
    const altra = this.cavalleria[p === 'att' ? 'dif' : 'att'];
    const risposta = altra?.partita !== undefined && this.t - altra.partita >= CAVALLERIA.dopo;
    // la carica costa coesione alla cavalleria
    this.animo[p].coesioneCav = Math.max(0, this.animo[p].coesioneCav - COMBAT.carica.costoCoesione);
    // in risposta non si gira sul fianco: la cavalleria nemica è già nella mischia, le si piomba addosso dritti (frontale)
    if (!lati.length || risposta) this.addosso(p, 'frontale');
    else {
      const [gx, gy] = lati.reduce((a, b) => (da[cella(a[0], a[1])] <= da[cella(b[0], b[1])] ? a : b));
      c.fase = 'aggira';
      c.tipo = 'laterale';
      c.campo = this.campo([cella(gx, gy)], false);
    }
    this.eventi.push({ tipo: 'carica', gx: m.x, gy: m.y, chi: p === 'att' ? 'cavalieri' : 'difensori' });
    this.regista?.lanciata(p);
    return true;
  }

  /**
   * La cavalleria di `p` piomba addosso al nemico (carica frontale o laterale). Se la cavalleria nemica è ancora in riserva può
   * intercettarla (6.2): le va incontro dritta, e la carica perde il suo moltiplicatore e un po' di coesione.
   */
  private addosso(p: Parte, tipo: 'frontale' | 'laterale', intercettabile = true): void {
    const c = this.cavalleria[p];
    if (!c) return;
    Object.assign(c, { fase: 'addosso', t: this.t, tipo, intercettata: false, urto: false, contraccolpo: false, contata: false, uccisi: 0 });
    const o = p === 'att' ? 'dif' : 'att', k = this.cavalleria[o], mie = this.squadrone(p).length, sue = this.squadrone(o).length;
    // con la tabella (regista.ts) niente intercettazione automatica: la cavalleria ferma risponde solo se glielo si ordina
    if (!intercettabile || this.regista?.attiva || k?.fase !== 'pronta' || !sue || !mie) return;
    const it = COMBAT.carica.intercettazione;
    if (this.rnd() >= Math.min(it.max, (it.base + it.perRapporto * Math.min(1, sue / mie)) * it[tipo])) return;
    c.intercettata = true;
    this.animo[p].coesioneCav = Math.max(0, this.animo[p].coesioneCav - it.coesione);
    if (this.caricaCavalleria(o) && this.cavalleria[o]!.fase === 'aggira') this.addosso(o, 'frontale', false);
  }

  /** La tessera libera e raggiungibile (da) più vicina a (x, y), entro due tessere. */
  private vicinoLibero(x: number, y: number, da: Float32Array): [number, number] | undefined {
    let best: [number, number] | undefined, bd = 2.5;
    for (let gx = Math.floor(x) - 2; gx <= Math.floor(x) + 2; gx++) for (let gy = Math.floor(y) - 2; gy <= Math.floor(y) + 2; gy++) {
      const d = Math.hypot(gx + 0.5 - x, gy + 0.5 - y);
      if (d < bd && this.libera(gx, gy) && da[cella(gx, gy)] < LONTANO) [best, bd] = [[gx, gy], d];
    }
    return best;
  }

  /**
   * Senza mura gli arcieri di chi difende (Setup.strategiaDif) stanno coi fanti secondo la strategia: dietro, ai lati, su un
   * fianco; guardando il nemico, come quelli di chi assale (seguiFanti). Ognuno ha il suo posto (slot), rifatto ogni mezzo secondo.
   */
  private arcieriDifesa(): void {
    this.arcieriSullaCerchia();
    if (!this.arcieriATerra() || this.vita) return;
    // scesi per ordine di chi gioca: chi è ancora sulle mura scende appena la strada dietro è libera
    if (this.arcieriFuori) for (const u of this.unita) if (u.parte === 'dif' && u.tipo === 'arciere' && u.posto !== undefined && u.morto === undefined && !u.rotta && this.scendi(u)) u.fuori = true;
    const vivi = this.vivi().filter(u => !u.rotta && u.posto === undefined && !u.sortita);
    const arc = vivi.filter(u => u.parte === 'dif' && u.tipo === 'arciere'), fan = vivi.filter(u => u.parte === 'dif' && u.tipo === 'fante' && !u.squadrone);
    const nem = vivi.filter(u => u.parte === 'att' && u.tipo !== 'catapulta');
    if (!arc.length || !fan.length || !nem.length) {
      for (const u of arc) u.slot = undefined;
      return;
    }
    const m = centro(fan), e = centro(nem), d = Math.hypot(e.x - m.x, e.y - m.y) || 1, ux = (e.x - m.x) / d, uy = (e.y - m.y) / d;
    // la destra guardando il nemico è (-uy, ux); larghi quanto i fanti, più un passo
    const l = Math.max(...fan.map(u => Math.abs((u.x - m.x) * -uy + (u.y - m.y) * ux))) + SCHIERE.avanti.lato + 0.6;
    const sa = this.arcieriDi('dif')!, dietro = SCHIERE.dietro.distanza;
    const punti: [number, number][] = sa === 'dietro' ? [[m.x - ux * dietro, m.y - uy * dietro]]
      : sa === 'destra' ? [[m.x - uy * l, m.y + ux * l]] : sa === 'sinistra' ? [[m.x + uy * l, m.y - ux * l]]
      : [[m.x + uy * l, m.y - ux * l], [m.x - uy * l, m.y + ux * l]];
    const per = Math.ceil(arc.length / punti.length);
    // in fila di traverso rispetto al nemico, quattro per fila
    [...arc].sort((a, b) => a.id - b.id).forEach((u, i) => {
      const [px, py] = punti[Math.min(punti.length - 1, Math.floor(i / per))], j = i % per, fila = Math.floor(j / 4), k = (j % 4) - 1.5;
      u.slot = [px - uy * k * 0.5 - ux * fila * 0.5, py + ux * k * 0.5 - uy * fila * 0.5];
      u.blocco = punti.length > 1 ? Math.floor(i / per) : undefined;
    });
    if (this.arcieriFuori) this.campoArcieri = this.campo(arc.map(u => cella(u.slot![0], u.slot![1])), 'aperte');
  }

  /** Il pilota (Assalto.pilota): i fanti di chi assale caricano quando la battaglia lo chiede. */
  private pilotaAssalto(): void {
    if (!this.pilota || !this.schema || this.schema.fanti !== 'fermi' || this.fine) return;
    const breccia = this.cerchia.some(s => s?.giu);
    if (this.cerchia.length ? breccia || this.t > 150 : this.mischiaInCorso() || this.t > 25) this.schemaFanti('carica');
  }

  /** Ogni mezzo secondo: la cavalleria che ha finito di aggirare carica; quella del computer parte quando il nemico è vicino. */
  private cavalcate(): void {
    for (const p of ['att', 'dif'] as const) {
      const c = this.cavalleria[p], us = this.squadrone(p);
      if (!c || !us.length) continue;
      // finito il giro (o a metà strada dal fianco), o presi addosso mentre si gira: si carica da lì
      const toccati = c.fase === 'aggira' && us.some(u => this.vicino(u, this.vivi(), 1.5, v => v.parte !== p && v.posto === undefined));
      if (c.fase === 'aggira' && (toccati || this.t - c.t > CAVALLERIA.giro || us.filter(u => c.campo![cella(u.x, u.y)] <= 1.5).length >= us.length / 2)) this.addosso(p, 'laterale');
      // finito lo slancio: lo choc della carica sul morale nemico, e il premio se è stata efficace
      if (c.fase === 'addosso' && !c.contata && this.t - c.t >= (c.urto ? CAVALLERIA.slancio : CAVALLERIA.giro)) {
        c.contata = true;
        const n = this.animo[p === 'att' ? 'dif' : 'att'], u = COMBAT.carica.urto, persa = (c.uccisi ?? 0) / Math.max(1, n.potenza0);
        if (c.urto) n.morale = Math.max(0, n.morale - (this.cerchia.length ? u.moralePerdite : u.moralePerditeCampo) * persa * 100);
        if (persa >= u.efficace) this.animo[p].morale = Math.min(100, this.animo[p].morale + u.moraleEfficace);
      }
      // il computer: chi assale se non lo guida il giocatore (senza schemi), chi difende se la difesa è automatica
      const auto = p === 'att' ? this.attaccoAuto : this.difesaAuto;
      // chi difende esce dalle mura: la cavalleria del computer che assale gli carica addosso (USCITE.reazione)
      const usciti = p === 'att' && this.usciti && us.some(u => this.campoUsciti[cella(u.x, u.y)] < USCITE.reazione.cavalieri);
      // (non la cavalleria che chi gioca e difende ha mandato da qualche parte: USCITE)
      if (c.fase === 'pronta' && auto && !(p === 'dif' && this.uscite.cavalieri) && !this.regista?.attiva && (usciti || this.momentoCarica(p))) this.caricaCavalleria(p);
    }
  }

  /**
   * È il momento di caricare per la cavalleria di `p`, col tempo della sua strategia (o `tempo`)? Così la lancia il computer
   * (cavalcate), e così la consiglia il consigliere di guerra a chi gioca (consigliere.ts).
   */
  momentoCarica(p: Parte, tempo?: TempoCavalleria): boolean {
    const c = this.cavalleria[p], us = this.squadrone(p);
    if (!c || c.fase !== 'pronta' || !us.length || this.chiusaDentro(p)) return false;
    const campo = p === 'att' ? this.campoDif : this.campoAtt, altra = this.cavalleria[p === 'att' ? 'dif' : 'att'];
    // il momento giusto: il nemico è vicino e i fanti sono già nella mischia, o il palazzo è assalito, o il nemico è entrato
    // in città (il campo di chi assale conta solo chi è dentro), o la cavalleria nemica ha caricato da un po' (la risposta)
    const dentro_ = p === 'dif' && this.cerchia.length > 0 && !this.setup.campale;
    const risposta = altra?.partita !== undefined && this.t - altra.partita >= CAVALLERIA.dopo;
    // la distanza dal cavaliere più vicino al nemico (il centro dello squadrone può cadere su una tessera chiusa)
    tempo ??= (p === 'att' ? this.setup.strategia : this.setup.strategiaDif)?.cavalleria ?? 'mischia';
    const d = Math.min(...us.map(u => campo[cella(u.x, u.y)]));
    // i propri fanti cedono (o sono già in rotta): la cavalleria ancora ferma carica per salvarli, non resta a guardare
    const aTerra = this.unita.filter(u => u.parte === p && !u.squadrone && u.tipo !== 'catapulta' && u.posto === undefined);
    const vivi_ = aTerra.filter(u => u.morto === undefined && !u.via);
    const cedono = aTerra.length > 0 && (vivi_.some(u => u.rotta) || this.animo[p].morale < 50);
    // subito: appena il nemico è a tiro di carica; in risposta: si aspetta la cavalleria nemica, se ne ha ancora una pronta
    const aspetta = tempo === 'risposta' && this.t < 90 && altra?.fase === 'pronta' && this.squadrone(p === 'att' ? 'dif' : 'att').length > 0;
    // la cavalleria nemica è partita da poco: si aspetta il colpo doppio, poi le si risponde ovunque sia
    const attesa = altra?.partita !== undefined && !risposta && tempo !== 'subito';
    const vicino = CAVALLERIA.vicino + (p === 'att' ? this.indietroCav : 0);
    return risposta || cedono ? d < LONTANO : tempo === 'subito' ? d < vicino * 1.5 : d < vicino && !aspetta && !attesa && (!!this.sacco || dentro_ || this.mischiaInCorso());
  }

  /**
   * La cavalleria di chi difende resta dentro le mura finché la cerchia regge: davanti alla porta chiusa non serve a niente
   * (si ammassava contro il battente). Esce solo a porta sfondata o con una breccia nelle mura.
   */
  chiusaDentro(p: Parte): boolean {
    return p === 'dif' && this.cerchia.length > 0 && !this.setup.campale && !this.cerchia.some(c => c?.giu);
  }

  // ------------------------------------------------------------ le uscite di chi difende (USCITE)

  /** Chi assale lo guida il computer (senza schemi, o col pilota)? */
  private get attaccoAuto(): boolean {
    return !this.schema || this.pilota;
  }

  /** Chi del gruppo `g` può uscire: i cavalieri, o i soldati a terra (non gli arcieri, i servi, chi è in schermaglia o venuto in aiuto). */
  uscenti(g: Uscente): Unita[] {
    return this.unita.filter(u => u.parte === 'dif' && u.morto === undefined && !u.via && !u.rotta && u.posto === undefined && !u.messo && !u.soccorso && !u.sortita
      && (g === 'cavalieri' ? !!u.squadrone : u.tipo === 'fante' && !u.squadrone));
  }

  /** Il gruppo `g` esce contro l'unità nemica `b`. false se non c'è nessuno da mandare, o il bersaglio non va. */
  esci(g: Uscente, b: Unita): boolean {
    const us = this.uscenti(g);
    if (this.fine || this.resa || this.setup.campale || this.regista?.attiva || !us.length || b.parte !== 'att' || b.morto !== undefined || b.via) return false;
    for (const u of us) {
      u.fuori = true;
      u.fermo = false;
      u.incursione = false;
      u.caccia = undefined;
    }
    this.uscite[g] = { bersaglio: b.id, campo: new Float32Array(0) };
    this.tracciaUscita(g);
    return true;
  }

  /** Il gruppo `g` va alla tessera (gx, gy), dentro o fuori dalle mura. false se non c'è nessuno, o non ci si arriva. */
  vai(g: Uscente, gx: number, gy: number): boolean {
    const us = this.uscenti(g);
    if (this.fine || this.resa || this.setup.campale || this.regista?.attiva || !us.length || !this.libera(gx, gy)) return false;
    const campo = this.campo([cella(gx, gy)], 'aperte');
    if (!us.some(u => campo[cella(u.x, u.y)] < LONTANO)) return false;
    for (const u of us) {
      u.fuori = true;
      u.fermo = false;
      u.incursione = false;
      u.caccia = undefined;
    }
    this.uscite[g] = { base: [gx, gy], campo };
    this.postiOrdine(g);
    return true;
  }

  /** Ognuno il suo posto attorno alla tessera dell'ordine: i fanti secondo la formazione (USCITE.fila), i cavalieri a ranghi serrati. */
  private postiOrdine(g: Uscente): void {
    const b = this.uscite[g]?.base;
    if (!b) return;
    const us = this.uscenti(g).filter(u => u.fuori).sort((p, q) => p.id - q.id);
    const { largo, passo } = USCITE.fila[g === 'fanti' ? this.formazioneDif ?? 'compatta' : 'compatta'], file = Math.ceil(us.length / largo);
    us.forEach((u, i) => {
      const fila = Math.floor(i / largo), inFila = Math.min(largo, us.length - fila * largo), k = (i % largo) - (inFila - 1) / 2;
      u.slot = [b[0] + 0.5 + k * passo, b[1] + 0.5 + (fila - (file - 1) / 2) * passo];
    });
  }

  /** La formazione dei fanti di chi difende, se ne hanno una. */
  get formazioneDif(): Formazione | undefined {
    return this.formDif ?? this.setup.strategiaDif?.formazione;
  }

  /** Chi gioca allarga la fila o serra i ranghi dei suoi fanti: cambia il motore (la matrice) e i posti dell'ordine. */
  formazioneFanti(f: Formazione): void {
    if (this.fine) return;
    this.formazioneDifesa(f);
    this.postiOrdine('fanti');
  }

  /**
   * Gli arcieri di chi difende: sulle mura (come sempre), o giù coi fanti, dietro di loro o ai lati (lo schieramento del motore).
   * Scendendo passano dalle porte come chi esce (Unita.fuori); risalendo, ognuno torna su un pezzo di cerchia libero.
   */
  arcieriSchema(s: 'mura' | 'dietro' | 'avanti'): void {
    if (this.fine || this.setup.campale) return;
    if (s !== 'mura' && this.arcieriFuori !== s) this.cambiaFormazione('dif');
    this.arcieriFuori = s === 'mura' ? undefined : s;
    if (s === 'mura') for (const u of this.unita) if (u.parte === 'dif' && u.tipo === 'arciere') u.slot = undefined;
    this.arcieriDifesa();
  }

  /** Gli arcieri scesi che tornano sulle mura: la strada verso le tessere dietro i pezzi di cerchia liberi (ogni mezzo secondo). */
  private arcieriSullaCerchia(): void {
    if (this.arcieriFuori || !this.cerchia.length || !this.unita.some(u => u.parte === 'dif' && u.tipo === 'arciere' && u.fuori && u.morto === undefined)) return;
    const mete = this.saliteLibere().map(([x, y]) => cella(x, y));
    this.campoArcieri = mete.length ? this.campo(mete, 'aperte') : new Float32Array(0);
  }

  /** Le tessere dietro i pezzi di cerchia in piedi con meno di due arcieri (da dove si sale: scendi al contrario), col pezzo. */
  private saliteLibere(): [number, number, number][] {
    const out: [number, number, number][] = [];
    this.cerchia.forEach((s, k) => {
      if (!s || s.giu || s.o.kind === 'porta' || this.unita.filter(u => u.posto === k && u.morto === undefined).length >= 2) return;
      const { gx, gy } = s.o, x = gx + Math.sign(C - gx) * (Math.abs(gx - C) === RING_2 ? 1 : 0), y = gy + Math.sign(C - gy) * (Math.abs(gy - C) === RING_2 ? 1 : 0);
      if (this.libera(x, y)) out.push([x, y, k]);
    });
    return out;
  }

  /** Ogni mezzo secondo: la strada di ogni uscita, verso il bersaglio che si muove (o il prossimo) o verso la tessera del rientro. */
  private uscendo(): void {
    for (const g of ['cavalieri', 'fanti'] as const) if (this.uscite[g]) this.tracciaUscita(g);
  }

  private tracciaUscita(g: Uscente): void {
    const o = this.uscite[g]!, us = this.uscenti(g).filter(u => u.fuori);
    if (!us.length) {
      delete this.uscite[g];
      return;
    }
    if (o.base) {
      o.campo = this.campo([cella(o.base[0], o.base[1])], 'aperte');
      return;
    }
    let b = o.bersaglio === undefined ? undefined : this.unita[o.bersaglio];
    if (!b || b.morto !== undefined || b.via || b.rotta) {
      // caduto (o in fuga): il nemico più vicino lì attorno, se c'è
      const m = centro(us), d = (v: Unita) => Math.hypot(v.x - m.x, v.y - m.y);
      b = this.unita.filter(v => v.parte === 'att' && v.morto === undefined && !v.via && !v.rotta && d(v) < USCITE.cerca).sort((p, q) => d(p) - d(q))[0];
      o.bersaglio = b?.id;
    }
    o.campo = b ? this.campo([cella(b.x, b.y)], 'aperte') : new Float32Array(0);
  }

  /** Agli ordini di chi gioca: colpisce chi gli è addosso, se no va verso il bersaglio o al suo posto; fermo, va addosso a chi passa vicino. */
  private fuoriMura(u: Unita, vivi: Unita[]): void {
    const o = this.uscite[u.squadrone ? 'cavalieri' : 'fanti']!, i = cella(u.x, u.y);
    const st = STAT.fante, b = this.vicino(u, vivi, st.gittata + 0.5, v => v.posto === undefined);
    if (b) {
      this.verso(u, b.x, b.y);
      // il primo contatto fuori dalle mura: con la superiorità la cavalleria carica (USCITE.superiori)
      if (!o.carica && !dentroMura(u.x, u.y)) o.carica = { t: this.t, si: this.superiori() };
      if (u.cd <= 0) {
        u.cd = st.ogni * (0.85 + this.rnd() * 0.3);
        u.colpo = 0;
        u.colpi++;
        const carica = u.squadrone && o.carica?.si && this.t - o.carica.t < CAVALLERIA.slancio ? this.moltCarica(b, 'frontale') : 1;
        this.ferisci(b, this.colpoMischia(u, b, u.squadrone ? COMBAT.unita.cavaliere.attacco : COMBAT.unita.fante.attacco, st.ogni) * carica);
      }
      return;
    }
    const t = o.bersaglio === undefined ? undefined : this.unita[o.bersaglio];
    if (t && o.campo.length) {
      if (o.campo[i] <= 1.5) this.cammina(u, t.x, t.y);
      else this.segui(u, o.campo);
      return;
    }
    // fermo (arrivato, o senza più nemici attorno): chi passa a due passi lo si affronta
    const n = this.vicino(u, vivi, USCITE.guardia, v => v.posto === undefined && v.tipo !== 'catapulta');
    if (n) return this.cammina(u, n.x, n.y);
    if (!o.base || !o.campo.length) return;
    if (o.campo[i] > 1.5) this.segui(u, o.campo);
    else if (u.slot && Math.hypot(u.slot[0] - u.x, u.slot[1] - u.y) > 0.2) this.cammina(u, u.slot[0], u.slot[1]);
  }

  // ------------------------------------------------------------ la pulsantiera semplice di chi assale

  /** I fanti o i cavalieri di chi assale che si possono comandare. */
  comandabili(g: Uscente): Unita[] {
    return this.di(g).filter(u => !u.via);
  }

  /** Il gruppo `g` di chi assale contro l'unità nemica `b`. false se non c'è nessuno, o il bersaglio non va. */
  attacca(g: Uscente, b: Unita): boolean {
    const us = this.comandabili(g);
    if (this.fine || this.resa || this.regista?.attiva || !us.length || b.parte !== 'dif' || b.morto !== undefined || b.via || b.posto !== undefined) return false;
    for (const u of us) [u.comandato, u.fermo, u.caccia] = [true, false, undefined];
    this.comandi[g] = { bersaglio: b.id, campo: new Float32Array(0) };
    this.tracciaComando(g);
    return true;
  }

  /** Il gruppo `g` di chi assale va alla tessera (gx, gy), sfondando le porte chiuse che trova. false se non ci si arriva. */
  manda(g: Uscente, gx: number, gy: number): boolean {
    const us = this.comandabili(g);
    if (this.fine || this.resa || this.regista?.attiva || !us.length || !this.libera(gx, gy)) return false;
    const campo = this.campo([cella(gx, gy)], true);
    if (!us.some(u => campo[cella(u.x, u.y)] < LONTANO)) return false;
    for (const u of us) [u.comandato, u.fermo, u.caccia] = [true, false, undefined];
    this.comandi[g] = { base: [gx, gy], campo };
    this.postiComando(g);
    return true;
  }

  /** Il gruppo `g` torna a fare da sé (gli ordini di gruppo di sempre: Assalto.ordina, gli schemi). */
  lasciaComando(g: Uscente): void {
    delete this.comandi[g];
    for (const u of this.comandabili(g)) u.comandato = undefined;
  }

  /** I posti attorno alla tessera dell'ordine: i fanti secondo la formazione (USCITE.fila), i cavalieri a ranghi serrati. */
  private postiComando(g: Uscente): void {
    const b = this.comandi[g]?.base;
    if (!b) return;
    const us = this.comandabili(g).filter(u => u.comandato).sort((p, q) => p.id - q.id);
    const { largo, passo } = USCITE.fila[g === 'fanti' ? this.schema?.formazione ?? 'compatta' : 'compatta'], file = Math.ceil(us.length / largo);
    us.forEach((u, i) => {
      const fila = Math.floor(i / largo), inFila = Math.min(largo, us.length - fila * largo), k = (i % largo) - (inFila - 1) / 2;
      u.slot = [b[0] + 0.5 + k * passo, b[1] + 0.5 + (fila - (file - 1) / 2) * passo];
    });
  }

  /** Ogni mezzo secondo: la strada di ogni comando, verso il bersaglio che si muove (o il prossimo lì attorno); gli arcieri dietro al loro. */
  private comandando(): void {
    for (const g of ['cavalieri', 'fanti'] as const) if (this.comandi[g]) this.tracciaComando(g);
    // gli arcieri mandati contro un bersaglio a terra: gli si avvicinano finché non è a tiro
    const m = this.miraAtt === undefined ? undefined : this.unita[this.miraAtt], arc = this.di('arcieri');
    if (!m || m.morto !== undefined || m.via || m.rotta) {
      this.miraAtt = undefined;
      return;
    }
    if (this.arcieriLiberi && arc.length && m.posto === undefined) {
      const c = centro(arc), d = Math.hypot(m.x - c.x, m.y - c.y);
      if (d > STAT.arciere.gittata - 0.8) {
        const k = Math.max(0, d - (STAT.arciere.gittata - 1.5)) / d;
        const gx = Math.floor(c.x + (m.x - c.x) * k), gy = Math.floor(c.y + (m.y - c.y) * k), o = this.ordini.arcieri;
        if (!o || Math.hypot(o.gx - gx, o.gy - gy) > 1.5) this.ordina('arcieri', gx, gy);
      }
    }
  }

  private tracciaComando(g: Uscente): void {
    const o = this.comandi[g]!, us = this.comandabili(g).filter(u => u.comandato);
    if (!us.length) {
      delete this.comandi[g];
      return;
    }
    if (o.base) {
      o.campo = this.campo([cella(o.base[0], o.base[1])], true);
      return;
    }
    let b = o.bersaglio === undefined ? undefined : this.unita[o.bersaglio];
    if (!b || b.morto !== undefined || b.via || b.rotta) {
      const m = centro(us), d = (v: Unita) => Math.hypot(v.x - m.x, v.y - m.y);
      b = this.unita.filter(v => v.parte === 'dif' && v.morto === undefined && !v.via && !v.rotta && v.posto === undefined && d(v) < USCITE.cerca).sort((p, q) => d(p) - d(q))[0];
      o.bersaglio = b?.id;
    }
    o.campo = b ? this.campo([cella(b.x, b.y)], true) : new Float32Array(0);
  }

  /**
   * Agli ordini di chi gioca e assale: colpisce chi gli è addosso (i cavalieri con la carica, per CAVALLERIA.slancio secondi
   * dal primo contatto), se no va verso il bersaglio o al suo posto, sfondando la porta chiusa che sbarra la strada; fermo, va
   * addosso a chi passa vicino.
   */
  private alComando(u: Unita, vivi: Unita[]): void {
    const o = this.comandi[u.squadrone ? 'cavalieri' : 'fanti']!, i = cella(u.x, u.y), st = STAT.fante;
    const b = this.vicino(u, vivi, st.gittata + 0.5, v => v.posto === undefined);
    if (b) {
      this.verso(u, b.x, b.y);
      o.carica ??= this.t;
      if (u.cd <= 0) {
        u.cd = st.ogni * (0.85 + this.rnd() * 0.3);
        u.colpo = 0;
        u.colpi++;
        const carica = u.squadrone && this.t - o.carica < CAVALLERIA.slancio ? this.moltCarica(b, 'frontale') : 1;
        this.ferisci(b, this.colpoMischia(u, b, u.squadrone ? COMBAT.unita.cavaliere.attacco : COMBAT.unita.fante.attacco, st.ogni) * carica);
      }
      return;
    }
    const va = (campo: Float32Array) => {
      const porta = this.segui(u, campo);
      if (porta && u.cd <= 0 && Math.hypot(porta.o.gx + 0.5 - u.x, porta.o.gy + 0.5 - u.y) < 1.3) {
        u.cd = st.ogni;
        u.colpo = 0;
        u.colpi++;
        this.danneggia(porta, st.danno * (u.squadrone ? 0.6 : 0.4));
      }
    };
    const t = o.bersaglio === undefined ? undefined : this.unita[o.bersaglio];
    if (t && o.campo.length) {
      if (o.campo[i] <= 1.5) this.cammina(u, t.x, t.y);
      else va(o.campo);
      return;
    }
    const n = this.vicino(u, vivi, USCITE.guardia, v => v.posto === undefined && v.tipo !== 'catapulta');
    if (n) return this.cammina(u, n.x, n.y);
    if (!o.base || !o.campo.length) return;
    if (o.campo[i] > 1.5) va(o.campo);
    else if (u.slot && Math.hypot(u.slot[0] - u.x, u.slot[1] - u.y) > 0.2) this.cammina(u, u.slot[0], u.slot[1]);
  }

  /** I comandati del gruppo `g` di chi assale hanno la peggio: nella mischia, coi nemici attorno forti USCITE.pressione.rapporto volte. */
  private premuti(g: Uscente): boolean {
    if (!this.comandi[g] || this.fine) return false;
    const us = this.comandabili(g).filter(u => u.comandato);
    if (!us.length) return false;
    const m = centro(us), k = USCITE.pressione;
    const loro = this.vivi().filter(v => v.parte === 'dif' && !v.rotta && v.posto === undefined && v.tipo !== 'catapulta' && Math.hypot(v.x - m.x, v.y - m.y) < k.raggio);
    const forza = (xs: Unita[]) => xs.reduce((t, u) => t + (u.tipo === 'fante' || u.tipo === 'arciere' ? this.forzaMotore(u) || 1 : 1), 0);
    return loro.some(v => us.some(u => Math.hypot(v.x - u.x, v.y - u.y) < 1.5)) && forza(loro) >= forza(us) * k.rapporto;
  }

  /**
   * Gli arcieri di chi assale tirano a `b`: a quelli sui merli dal pezzo di mura battuto (controArcieri); a chi è a terra gli
   * vanno incontro finché è a tiro (comandando). false se non è un nemico in piedi.
   */
  miraArcieriAtt(b: Unita): boolean {
    if (this.fine || b.parte !== 'dif' || b.morto !== undefined || b.via || !this.di('arcieri').length) return false;
    this.miraAtt = b.id;
    if (b.posto !== undefined && this.cerchia.length) {
      this.arcieriLiberi = false;
      this.controArcieri(true);
    } else {
      this.tiroArcieri = false;
      this.arcieriLiberi = true;
    }
    return true;
  }

  /** Gli arcieri di chi assale vanno alla tessera (gx, gy) e lì tirano a chi è a tiro. */
  mandaArcieri(gx: number, gy: number): boolean {
    if (this.fine || !this.di('arcieri').length) return false;
    this.tiroArcieri = false;
    this.miraAtt = undefined;
    if (!this.ordina('arcieri', gx, gy)) return false;
    this.arcieriLiberi = true;
    return true;
  }

  /** Chi difende ha in campo almeno USCITE.superiori volte gli uomini di chi assale (soldati, non macchine né vedette). */
  superiori(): boolean {
    const n = (p: Parte) => this.unita.filter(u => u.parte === p && u.morto === undefined && !u.via && !u.rotta && u.tipo !== 'catapulta' && !u.vedetta && !u.messo).length;
    return n('dif') >= n('att') * USCITE.superiori;
  }

  /** Gli arcieri di chi difende tirano a `b` (USCITE). false se non è un nemico in piedi. */
  miraArcieri(b: Unita): boolean {
    if (this.fine || b.parte !== 'att' || b.morto !== undefined || b.via) return false;
    this.miraUnita = b.id;
    return true;
  }

  /** L'unità scelta da chi gioca per i suoi arcieri, se è in piedi e `u` la vede entro `r` tessere. */
  private miraScelta(u: Unita, r: number): Unita | undefined {
    const b = this.miraUnita === undefined ? undefined : this.unita[this.miraUnita];
    if (!b || b.morto !== undefined || b.via) {
      this.miraUnita = undefined;
      return undefined;
    }
    return Math.hypot(b.x - u.x, b.y - u.y) <= r && this.vede(u, b) ? b : undefined;
  }

  /**
   * Il reparto `g` è fuori dalle mura e ha la peggio (USCITE.pressione): è nella mischia, e i nemici lì attorno valgono almeno
   * `rapporto` volte i suoi. Il consigliere di chi difende grida di richiamarlo (consigliere.ts). Non se sta già rientrando.
   */
  sottoPressione(g: Uscente, p: Parte = 'dif'): boolean {
    if (p === 'att') return this.premuti(g);
    const o = this.uscite[g];
    if (!o || this.fine || (o.base && dentroMura(o.base[0] + 0.5, o.base[1] + 0.5))) return false;
    const us = this.uscenti(g).filter(u => u.fuori && !dentroMura(u.x, u.y));
    if (!us.length) return false;
    const m = centro(us), k = USCITE.pressione;
    const loro = this.vivi().filter(v => v.parte === 'att' && !v.rotta && v.tipo !== 'catapulta' && Math.hypot(v.x - m.x, v.y - m.y) < k.raggio);
    const forza = (xs: Unita[]) => xs.reduce((t, u) => t + (u.tipo === 'fante' || u.tipo === 'arciere' ? this.forzaMotore(u) || 1 : 1), 0);
    return loro.some(v => us.some(u => Math.hypot(v.x - u.x, v.y - u.y) < 1.5)) && forza(loro) >= forza(us) * k.rapporto;
  }

  /** Ogni mezzo secondo: chi assale ha ancora macchine, o un varco? (STALLO) */
  private guardaStallo(): void {
    const mezzi = this.setup.catapulte + (this.setup.arieti ?? 0);
    const inerme = mezzi > 0 && !this.di('catapulte').length && !this.di('staccato').length && this.cerchia.length > 0 && !this.setup.campale && !this.sacco && !this.strutture.some(s => s.forte && s.giu);
    this.inermeDa = inerme ? this.inermeDa ?? this.t : undefined;
  }

  /** Chi assale non può più far niente (STALLO): il computer se ne va, senza aspettare il tramonto. */
  get stallo(): boolean {
    if (this.fine || this.sacco || this.vita) return false;
    if (this.inermeDa !== undefined && this.t - this.inermeDa >= STALLO.senzaMacchine) return true;
    return this.cerchia.length > 0 && !this.setup.campale && !this.regista?.attiva && this.t >= STALLO.dopo && this.quiete >= STALLO.quiete;
  }

  /** Si combatte corpo a corpo da qualche parte (a terra, fuori dalla cavalleria)? */
  mischiaInCorso(): boolean {
    const a = this.vivi().filter(u => u.posto === undefined && !u.squadrone && !u.rotta && u.tipo !== 'catapulta');
    const att = a.filter(u => u.parte === 'att'), dif = a.filter(u => u.parte === 'dif');
    return att.some(u => dif.some(v => Math.abs(u.x - v.x) < 1.2 && Math.abs(u.y - v.y) < 1.2));
  }

  /** Il cavaliere: ferma finché non carica (si difende solo se lo toccano); mentre aggira non si ferma; poi addosso. */
  /** Fin dove la cavalleria di `p` va a cercare gli arcieri nemici dopo l'urto (0: non li cerca): solo in campo aperto, e solo
   * se gli arcieri nemici sono scoperti (ai lati, su un fianco), non dietro i fanti. */
  private cacciaArcieri(p: Parte): number {
    const k = COMBAT.carica as { arcieri: number; arcieriDif?: number };
    // gli arcieri dietro i fanti sono al riparo: per arrivarci bisogna passare sui fanti
    if (this.cerchia.length || this.arcieriDi(p === 'att' ? 'dif' : 'att') === 'dietro') return 0;
    return p === 'dif' && k.arcieriDif !== undefined ? k.arcieriDif : k.arcieri;
  }

  private aCavallo(u: Unita, vivi: Unita[]): void {
    // con la tabella la cavalleria lanciata va dritta sul suo bersaglio (regista.ts), e lì mena colpi che non feriscono
    const mira = this.regista?.bersaglioCavalleria(u.parte);
    if (mira) {
      const b = this.vicino(u, vivi, 99, v => v.posto === undefined && !v.rotta && mira(v));
      if (b) {
        if (Math.hypot(b.x - u.x, b.y - u.y) > STAT.fante.gittata + 0.5) this.cammina(u, b.x, b.y);
        else {
          this.verso(u, b.x, b.y);
          if (u.cd <= 0) {
            u.cd = STAT.fante.ogni * (0.85 + this.rnd() * 0.3);
            u.colpo = 0;
            u.colpi++;
          }
        }
        return;
      }
    }
    const c = this.cavalleria[u.parte], st = STAT.fante;
    // a caccia del messaggero ai borghi (inseguiMesso): gli si taglia la strada, puntando un poco avanti a lui
    const m = u.caccia !== undefined && u.caccia === this.aiuto?.messo && this.aiuto.stato === 'corre' ? this.unita[u.caccia] : undefined;
    if (m && Math.hypot(m.x - u.x, m.y - u.y) > st.gittata + 0.3) {
      const d = Math.hypot(m.x - u.x, m.y - u.y), avanti = Math.min(3, d / 2);
      this.cammina(u, m.x + m.fx * avanti, m.y + m.fy * avanti);
      return;
    }
    const r = st.gittata + 0.5, ka = this.cacciaArcieri(u.parte), suArc = ka > 0;
    // a caccia di arcieri si passa oltre i fanti: ci si ferma a colpire solo se la strada è sbarrata
    const preda = suArc && c?.fase === 'addosso' ? this.vicino(u, vivi, ka, v => v.posto === undefined && v.tipo === 'arciere' && !v.rotta) : undefined;
    if (preda && Math.hypot(preda.x - u.x, preda.y - u.y) > r) {
      this.cammina(u, preda.x, preda.y);
      if (u.moto) return;
    }
    const b = c?.fase === 'aggira' ? undefined
      : (suArc ? this.vicino(u, vivi, r, v => v.posto === undefined && v.tipo === 'arciere') : undefined) ?? this.vicino(u, vivi, r, v => v.posto === undefined);
    if (b) {
      this.verso(u, b.x, b.y);
      if (u.cd > 0) return;
      u.cd = st.ogni * (0.85 + this.rnd() * 0.3);
      u.colpo = 0;
      u.colpi++;
      // il primo colpo della carica è l'urto: la coesione e il morale del nemico calano, e lo slancio comincia da qui
      if (c?.fase === 'addosso' && !c.urto && !c.intercettata && this.t - c.t < CAVALLERIA.giro) {
        c.urto = true;
        c.t = this.t;
        this.urto(b.parte, c.tipo ?? 'frontale');
      }
      this.ferisci(b, this.colpoMischia(u, b, COMBAT.unita.cavaliere.attacco, st.ogni));
      this.quadratoRisponde(u, b);
      return;
    }
    if (!c || c.fase === 'pronta') return;
    if (c.fase === 'aggira') {
      if (c.campo![cella(u.x, u.y)] > 0.5) this.segui(u, c.campo!);
      return;
    }
    // dopo l'urto si cercano gli arcieri lì attorno (COMBAT.carica.arcieri), poi chiunque sia vicino
    const arc = ka > 0 ? this.vicino(u, vivi, ka, v => v.posto === undefined && v.tipo === 'arciere' && !v.rotta) : undefined;
    const n = arc ?? this.vicino(u, vivi, 4, v => v.posto === undefined);
    if (n) this.cammina(u, n.x, n.y);
    else if (u.parte === 'att' && this.usciti && this.attaccoAuto && this.campoUsciti[cella(u.x, u.y)] < USCITE.reazione.cavalieri) this.segui(u, this.campoUsciti);
    // senza mura, finché l'esercito nemico è in piedi lì attorno (COMBAT.campoAperto.ingaggio), si combatte lui e non si va al palazzo
    else if (u.parte === 'att' && !this.setup.campale && !(!this.cerchia.length && this.campoDif[cella(u.x, u.y)] < COMBAT.campoAperto.ingaggio) && (this.t - c.t >= CAVALLERIA.slancio || this.campoDif[cella(u.x, u.y)] >= LONTANO)) {
      // finita la carica, chi assale va a prendersi la piazza del palazzo (sfondando la porta, se serve)
      if (this.campoPiazza.length !== W * H) this.campoPiazza = this.campo([cella(C + 2, C + 3)], true);
      const porta = this.segui(u, this.campoPiazza);
      if (porta && u.cd <= 0 && Math.hypot(porta.o.gx + 0.5 - u.x, porta.o.gy + 0.5 - u.y) < 1.3) {
        u.cd = st.ogni;
        u.colpo = 0;
        u.colpi++;
        this.danneggia(porta, st.danno * 0.6);
      }
    } else this.segui(u, u.parte === 'att' ? this.campoDif : this.campoAtt);
  }

  /** Cambiare formazione a battaglia iniziata costa tempo (l'attacco cala) e coesione (16); prima del via è gratis. */
  private cambiaFormazione(p: Parte = 'att'): void {
    if (this.t === 0) return;
    const a = this.animo[p], k = COMBAT.cambioFormazione;
    a.coesione = Math.max(0, a.coesione - k.coesione);
    a.cambio = this.t + k.durata;
  }

  /** Lo schema degli arcieri; prima del via si schierano subito al loro posto. */
  schemaArcieri(s: SchemaArcieri): void {
    if (!this.schema || this.fine) return;
    if (this.schema.arcieri !== s) this.cambiaFormazione();
    this.schema.arcieri = s;
    this.tiroArcieri = false;
    this.arcieriLiberi = false;
    this.miraAtt = undefined;
    this.dove = '';
    this.seguiFanti(this.t === 0);
  }

  /** Contro le mura: gli arcieri tirano agli arcieri dei merli (tiroArcieri), o tornano allo schema. */
  controArcieri(si: boolean): void {
    if (!this.schema || this.fine || !this.cerchia.length) return;
    this.tiroArcieri = si;
    this.dove = '';
    if (!si) delete this.ordini.arcieri;
    this.seguiFanti(this.t === 0);
  }

  /**
   * Il pezzo di cerchia dove tirano gli arcieri mandati contro i merli: quello battuto dai trabucchi, se no il più vicino a loro.
   */
  private muraDaBattere(): Struttura | undefined {
    const s = this.ordini.catapulte?.s;
    if (s && s.giro >= 0 && !s.giu) return s;
    const arc = this.di('arcieri');
    if (!arc.length) return undefined;
    const m = centro(arc);
    return this.cerchia.filter(x => x && !x.giu).sort((p, q) => Math.hypot(p.o.gx - m.x, p.o.gy - m.y) - Math.hypot(q.o.gx - m.x, q.o.gy - m.y))[0];
  }

  /**
   * Gli arcieri delle mura, quando quelli di chi assale li prendono di mira (tiroArcieri): il duello con gli arcieri e il tiro ai
   * trabucchi si dividono a metà, un colpo all'uno e uno all'altro. Chi ha davanti un fante o un cavaliere tira a lui.
   */
  /**
   * Il bersaglio scelto da chi gioca e difende (miraDif) fra quelli entro `r`: il reparto scelto, se c'è (dalle mura i trabucchi
   * anche lontani, col tiro fortunato: FORTUNA), se no il più vicino; con 'vicino' uno a caso fra quelli a tiro.
   * `lontano`: nessuno a tiro, si tira alla cieca (dalle mura anche al trabucco lontano, come sempre).
   */
  /** Gli arcieri di chi assale sono sotto le mura: a tiro di un arciere dei merli ancora vivo. */
  arcieriSottoMura(): boolean {
    const merli = this.unita.filter(u => u.parte === 'dif' && u.posto !== undefined && u.morto === undefined);
    return this.unita.some(v => v.parte === 'att' && v.tipo === 'arciere' && v.morto === undefined && !v.via
      && merli.some(u => Math.hypot(v.x - u.x, v.y - u.y) < GITTATA_MURA));
  }

  private bersaglioScelto(u: Unita, vivi: Unita[], r: number, lontano = false): Unita | undefined {
    const m = this.miraDif!;
    const fortuna = () => (u.posto !== undefined ? this.vicino(u, vivi, FORTUNA.gittata, MIRA_DIF.trabucchi) : undefined);
    if (m === 'vicino') {
      const a = vivi.filter(v => v.parte !== u.parte && v.morto === undefined && !v.via && Math.hypot(v.x - u.x, v.y - u.y) < r && this.vede(u, v));
      return a.length ? a[Math.floor(this.rnd() * a.length)] : lontano ? fortuna() : undefined;
    }
    if (m === 'dasé') {
      const macchina = this.vicino(u, vivi, r, v => v.tipo === 'catapulta');
      return macchina ?? this.vicino(u, vivi, r, MIRA_DIF.arcieri) ?? this.vicino(u, vivi, r) ?? (lontano ? fortuna() : undefined);
    }
    const scelto = this.vicino(u, vivi, r, MIRA_DIF[m]) ?? (m === 'trabucchi' ? fortuna() : undefined);
    return scelto ?? this.vicino(u, vivi, r) ?? (lontano ? fortuna() : undefined);
  }

  private bersaglioMura(u: Unita, vivi: Unita[], b: Unita | undefined): Unita | undefined {
    if (!b || !this.tiroArcieri || u.posto === undefined || (b.tipo !== 'arciere' && b.tipo !== 'catapulta')) return b;
    const trabucco = u.colpi % 2 === 0;
    const altro = trabucco ? this.vicino(u, vivi, FORTUNA.gittata, v => v.tipo === 'catapulta' && !v.ariete) : this.vicino(u, vivi, LUNGA.gittata, v => v.tipo === 'arciere');
    return altro ?? b;
  }

  /** La formazione dei fanti: prima del via si rischierano; dopo vale dal prossimo ordine (e subito, se ne hanno uno). */
  schemaFormazione(f: Formazione): void {
    if (!this.schema || this.fine) return;
    if (this.schema.formazione !== f) this.cambiaFormazione();
    this.schema.formazione = f;
    this.regista?.formazione(f);
    const fz = FORMAZIONI[f];
    if (this.t === 0) {
      // con le mura al riparo: i trabucchi davanti, gli uomini dietro fuori tiro (RIPARO)
      const mura = this.cerchia.length > 0 && !this.setup.campale, fila = mura ? RIPARO.fila : 0.7;
      const fan = this.di('fanti').sort((p, q) => p.id - q.id), y = mura ? RIPARO.y : Math.min(...fan.map(u => u.y));
      fan.forEach((u, i) => {
        const r = Math.floor(i / fz.largo), inFila = Math.min(fz.largo, fan.length - r * fz.largo);
        [u.x, u.y] = [11 + ((i % fz.largo) - (inFila - 1) / 2) * fz.passo, y + r * fila];
      });
      if (mura) {
        const cat = this.di('catapulte').filter(u => !u.ariete), cav = this.di('cavalieri');
        cat.forEach((u, i) => [u.x, u.y] = [11 + (i - (cat.length - 1) / 2) * 1.5, RIPARO.trabucchi]);
        cav.forEach((u, i) => [u.x, u.y] = [5.6 + (i % 4) * 0.6, y + 0.2 + Math.floor(i / 4) * fila]);
      }
      this.dove = '';
      this.seguiFanti(true);
    } else if (this.ordini.fanti && !this.ordini.fanti.schema) this.traccia('fanti');
  }

  /** La formazione dei fanti di chi difende, decisa da fuori (il comandante della tabella, regista.ts). */
  formazioneDifesa(f: Formazione): void {
    if (this.formDif === f) return;
    this.formDif = f;
    this.cambiaFormazione('dif');
  }

  /** La parte `p` va in rotta tutta insieme (la decide la tabella, regista.ts; come morale()). */
  rottaDi(p: Parte): void {
    const us = this.unita.filter(u => u.parte === p && u.tipo !== 'catapulta' && u.morto === undefined && !u.via && !u.rotta && !u.sortita);
    if (!us.length) return;
    for (const u of us) {
      u.rotta = true;
      u.fermo = false;
      if (u.posto !== undefined) this.scendi(u);
    }
    const g = us[Math.floor(us.length / 2)];
    this.eventi.push({ tipo: 'rotta', gx: g.x, gy: g.y, chi: p === 'att' ? 'fanti' : 'difensori' });
    this.aggiorna();
    if (p === 'dif' && this.schema) {
      this.schema.arcieri = this.di('fanti').length ? 'avanti' : 'assalto';
      this.dove = '';
      this.schemaFanti('carica');
    }
  }

  /** Il mirino del trabucco: 'unita' lascia il bersaglio fra le mura e tira da sé ai nemici (tiraAgliUomini). */
  puntaTrabucco(m: Mirino): void {
    this.mirino = m;
    if (m === 'unita') {
      delete this.ordini.catapulte;
      for (const u of this.di('catapulte')) u.slot = undefined;
    }
  }

  /**
   * Contro le mura: i fanti arretrano al riparo dietro i trabucchi (DIETRO tessere più lontano dalla città), fuori dal tiro lungo
   * delle mura. false se non ci sono trabucchi o non c'è posto.
   */
  private dietroTrabucchi(): boolean {
    const tr = this.di('catapulte').filter(u => !u.ariete);
    if (!tr.length) return false;
    const m = centro(tr), [ux, uy] = versoCitta(m.x, m.y);
    const ok = [DIETRO, DIETRO + 1.5, DIETRO - 1].some(k => this.ordina('fanti', Math.floor(m.x - ux * k), Math.floor(m.y - uy * k)));
    // gli arcieri si rimettono dietro i fanti, nel posto nuovo
    if (ok) this.dove = '';
    return ok;
  }

  /** Lo schema dei fanti: alla carica verso il palazzo (sfondando la porta), o indietro davanti agli arcieri. */
  schemaFanti(s: SchemaFanti): void {
    if (!this.schema || this.fine) return;
    this.schema.fanti = s;
    if (s === 'carica') this.regista?.avanza();
    if (s === 'carica') this.ordina('fanti', C + 2, C + 3);
    else if (s === 'arretra' && !this.cerchia.length && this.arretraInCampo()) return;
    else if (s === 'arretra' && this.cerchia.length && this.dietroTrabucchi()) return;
    else if (s === 'arretra') {
      // davanti agli arcieri, dalla parte della città: la meta si sceglie adesso e non si sposta più
      const arc = this.di('arcieri'), m = arc.length ? centro(arc) : { x: 11.5, y: 26.5 }, [ux, uy] = versoCitta(m.x, m.y);
      const k = arc.length ? 1.5 : 0;
      if (!this.ordina('fanti', Math.floor(m.x + ux * k), Math.floor(m.y + uy * k))) this.ordina('fanti', 11, 26);
    } else {
      delete this.ordini.fanti;
      for (const u of this.di('fanti')) u.slot = undefined;
    }
    this.dove = '';
  }

  /**
   * Gli arcieri seguono i fanti secondo lo schema: dietro (fuori dalle mura) o ai fianchi. `subito`: prima del via, si mettono
   * al posto senza camminare.
   */
  private seguiFanti(subito = false): void {
    const s = this.schema, arc = this.di('arcieri'), fan = this.di('fanti');
    if (!s || !arc.length || (this.arcieriLiberi && !this.tiroArcieri)) return;
    if (s.arcieri === 'assalto') {
      // da soli alla piazza del palazzo: ci restano a tirare
      if (this.dove === 'assalto') return;
      this.dove = 'assalto';
      for (const u of arc) u.blocco = undefined;
      this.ordina('arcieri', C + 2, C + 3);
      return;
    }
    // contro i merli: a tiro del pezzo di cerchia battuto dai trabucchi
    if (this.tiroArcieri && this.cerchia.length) {
      const s = this.muraDaBattere();
      if (!s) return;
      const chiave = `merli${s.giro}`;
      if (chiave === this.dove && this.ordini.arcieri) return;
      if (this.ordina('arcieri', s.o.gx, s.o.gy)) this.dove = chiave;
      return;
    }
    if (!fan.length) return;
    const m = centro(fan), [ux, uy] = versoCitta(m.x, m.y);
    let punti: [number, number][];
    if (s.arcieri === 'dietro') {
      const x = SCHIERE.dietro, px = m.x - ux * x.distanza - C - 0.5, py = m.y - uy * x.distanza - C - 0.5;
      // non in città: si fermano fuori dalle mura, sulla stessa linea
      const k = Math.max(1, x.fuori / Math.max(0.01, Math.abs(px), Math.abs(py)));
      punti = [[C + 0.5 + px * k, C + 0.5 + py * k]];
    } else {
      // larghi quanto la fila dei fanti (al più dieci per fila, 0,6 l'uno dall'altro); guardando la città, la destra è (-uy, ux)
      const largo = this.formazione()?.largo ?? 10, l = 0.3 * Math.min(largo, fan.length) + SCHIERE.avanti.lato;
      const sinistra: [number, number] = [m.x + uy * l, m.y - ux * l], destra: [number, number] = [m.x - uy * l, m.y + ux * l];
      punti = s.arcieri === 'destra' ? [destra] : s.arcieri === 'sinistra' ? [sinistra] : [sinistra, destra];
    }
    const chiave = s.arcieri + punti.map(p => `${Math.floor(p[0])},${Math.floor(p[1])}`).join(';');
    if (chiave === this.dove && !subito) return;
    this.dove = chiave;
    this.posti('arcieri', punti, subito);
  }

  /** L'ordine di andare intorno a più punti (i fianchi): ognuno ne prende una parte, da sinistra a destra. */
  private posti(g: Gruppo, punti: [number, number][], subito: boolean): void {
    const us = this.di(g);
    if (!us.length) return;
    const capo = us[0], da = this.campo([cella(capo.x, capo.y)], true);
    const aCella = 2, per = Math.ceil(us.length / punti.length);
    const gruppi = punti.map(([px, py]) => {
      const c: { x: number; y: number; v: number }[] = [];
      for (let x = Math.floor(px) - 4; x <= Math.floor(px) + 4; x++) for (let y = Math.floor(py) - 4; y <= Math.floor(py) + 4; y++) {
        if (!this.libera(x, y) || da[cella(x, y)] >= LONTANO) continue;
        c.push({ x, y, v: Math.hypot(x + 0.5 - px, y + 0.5 - py) });
      }
      return c.sort((a, b) => a.v - b.v).slice(0, Math.ceil(per / aCella)).sort((a, b) => a.x - b.x || a.y - b.y);
    });
    const ok = gruppi.filter(c => c.length);
    if (!ok.length) return;
    ok.sort((a, b) => a[0].x - b[0].x);
    const ordinati = [...us].sort((a, b) => a.x - b.x), quanti = Math.ceil(us.length / ok.length);
    ordinati.forEach((u, i) => {
      const c = ok[Math.min(ok.length - 1, Math.floor(i / quanti))], j = i % quanti, p = c[Math.floor(j / aCella) % c.length], k = j % aCella;
      u.slot = [p.x + 0.25 + k * 0.5, p.y + 0.35 + (k % 2) * 0.3];
      if (subito) [u.x, u.y] = u.slot;
      u.blocco = ok.length > 1 ? Math.min(ok.length - 1, Math.floor(i / quanti)) : undefined;
    });
    const primo = ok[0][0];
    this.ordini[g] = { tipo: 'muovi', gx: primo.x, gy: primo.y, schema: true, campo: this.campo(ok.flat().map(p => cella(p.x, p.y)), true), versione: this.versione };
  }

  /** Si lascia il campo. Col bottino sui carri si torna a casa ricchi, ma non mentre i difensori combattono per la vita. */
  ritirata(): void {
    if (this.fine) return;
    this.fine = this.bottino().parte > 0 ? 'bottino' : 'ritirata';
    this.sganciati = this.sganciarsi(false);
  }

  /**
   * Il prezzo di lasciare il campo (COMBAT.sganciarsi). Nella ritirata in ordine cade una parte di chi è ancora avvinghiato al
   * nemico (ingaggiati); nella rotta una parte di tutti i fuggiaschi (rotta). In tutte e due la cavalleria nemica ancora in sella
   * insegue: in più tanti quanto è grande rispetto a chi scappa (cavalleria; nella ritirata in ordine, che tiene le file, solo
   * inOrdine di quelli). Quanti uomini (non omini) sono caduti così.
   */
  private sganciarsi(rotta: boolean): number {
    const k = COMBAT.sganciarsi;
    const miei = this.unita.filter(u => u.parte === 'att' && u.tipo !== 'catapulta' && u.morto === undefined && !u.via && u.posto === undefined && (rotta || !u.rotta));
    // la rotta inseguita solo in campo aperto: dalle mura nessuno esce a dar la caccia ai fuggiaschi
    if (!miei.length || this.t === 0 || (rotta && this.cerchia.length)) return 0;
    const cav = this.squadrone('dif').length, insegue = k.cavalleria * Math.min(1, cav / miei.length) * (rotta ? 1 : k.inOrdine);
    let n = 0;
    for (const u of miei) {
      const p = (rotta ? k.rotta : this.avvinghiato(u, 'dif') ? k.ingaggiati : 0) + insegue;
      if (p > 0 && this.rnd() < p) {
        this.ferisci(u, u.hp + 1);
        n++;
      }
    }
    return Math.round((n * this.setup.soldati) / Math.max(1, this.inizio.att));
  }

  /** Il bottino che si porterebbe via adesso. */
  bottino(): { parte: number; scudi: number; grano: number } {
    const parte = this.sacco && !this.vita ? this.sacco.parte : 0, vivi = this.setup.soldati - this.conti().caduti;
    return this.valore(parte, vivi);
  }

  /**
   * Quanto frutterebbe un altro giro di saccheggio: l'ondata che viene (se non è cominciato, la prima; prese tutte, una come
   * l'ultima), e mai più di quel che resta in città.
   */
  altroGiro(): { scudi: number; grano: number } {
    const b = this.bottino(), v = this.valore(ONDATE[Math.min(this.sacco?.ondata ?? 0, ONDATE.length - 1)], this.setup.soldati - this.conti().caduti);
    return { scudi: Math.max(0, Math.min(v.scudi, (this.setup.scudi ?? 3000) - b.scudi)), grano: Math.max(0, Math.min(v.grano, (this.setup.grano ?? 8000) - b.grano)) };
  }

  private valore(parte: number, vivi: number): { parte: number; scudi: number; grano: number } {
    return { parte, scudi: Math.floor(Math.min(this.setup.scudi ?? 3000, vivi * SCUDI_TESTA) * parte), grano: Math.floor(Math.min((this.setup.grano ?? 8000) * 0.5, vivi * GRANO_TESTA) * parte) };
  }

  /** Preso tutto il bottino, si può assaltare il fortino: i difensori non hanno più scelta. */
  get assaltabile(): boolean {
    return !this.fine && !this.vita && !!this.sacco && this.sacco.ondata >= ONDATE.length;
  }

  /** Le forze di un'ultima difesa contro chi ha invaso la città: oltre 1 il difensore è favorito. */
  disperazione(): number {
    const vivi = this.unita.filter(u => u.parte === 'dif' && u.morto === undefined);
    const dif = vivi.filter(u => !u.via).length + vivi.filter(u => u.via).length * this.tornano();
    const att = this.di('fanti').length + this.di('arcieri').length * 0.5;
    return (dif - this.speso + (this.setup.difensori * ULTIMI + this.setup.servi * SERVI * 0.35) / this.per) / Math.max(1, att);
  }

  /** Quanti dei fuggiaschi tornano a combattere per la vita: tutti dietro le mura, una parte senza (COMBAT.campoAperto.tornano). */
  private tornano(): number {
    return this.cerchia.length ? 1 : COMBAT.campoAperto.tornano;
  }

  /** Gli omini che uscirebbero adesso a combattere per la vita (prima delle schermaglie): i rifugiati, gli ultimi soldati e i servi. */
  riserva(): number {
    const rifugiati = this.unita.filter(u => u.parte === 'dif' && u.morto === undefined && u.via && !u.messo).length * this.tornano();
    return Math.round(rifugiati) + Math.round((this.setup.difensori * ULTIMI) / this.per) + Math.round((this.setup.servi * SERVI) / this.per);
  }

  /** Quanti omini costa una schermaglia alla difesa finale. */
  costoSchermaglia(): number {
    return Math.max(SCHERMAGLIA.minimo, Math.round(SCHERMAGLIA.costo * this.riserva()));
  }

  /** Quanti ne restano per il tutto per tutto. */
  restanti(): number {
    return Math.max(0, this.riserva() - this.speso);
  }

  /** La schermaglia si può fare: durante il saccheggio, a ricarica finita, se resta di che pagarla. */
  get schermagliaPronta(): boolean {
    return !this.fine && !this.vita && !!this.sacco && this.sacco.ondata < ONDATE.length && this.ricarica <= 0 && this.restanti() >= this.costoSchermaglia();
  }

  /** Il difensore manda fuori i suoi da dietro le case, a spese dell'ultima difesa. */
  schermaglia(): boolean {
    if (!this.schermagliaPronta) return false;
    this.speso += this.costoSchermaglia();
    this.ricarica = SCHERMAGLIA.ricarica;
    this.schermaglie++;
    this.sortite();
    return true;
  }

  // ---------------------------------------------------------------- l'aiuto dei borghi

  /** L'aiuto dei borghi si può chiedere: ci sono borghi amici (Setup.soccorso), non lo si è già chiesto, e si combatte (non con la tabella). */
  get aiutoPossibile(): boolean {
    const s = this.setup.soccorso;
    return !!s && (s.soldati + s.servi > 0 || this.rinforzi.some(r => r.arriva === undefined)) && !this.aiuto && !this.fine && !this.vita && !this.setup.campale && !this.regista?.attiva && this.t > 0;
  }

  /** Chi difende manda il messaggero ai borghi (SOCCORSO): esce a cavallo da una casa vicino alla porta. */
  chiediAiuto(): boolean {
    if (!this.aiutoPossibile) return false;
    const via = this.viaDelMesso();
    if (!via) return false;
    const u = this.nuova('dif', 'fante', via.da[0], via.da[1]);
    u.messo = true;
    u.cavallo = true;
    u.hp = u.max = COMBAT.unita.cavaliere.hp * COMBAT.scala.hp * SOCCORSO.vita;
    u.aspetto = 'cav-cavaliere';
    this.aiuto = { stato: 'corre', messo: u.id, strada: via.strada, passo: 0, uscita: via.uscita };
    this.eventi.push({ tipo: 'aiuto', aiuto: 'corre', gx: u.x, gy: u.y });
    return true;
  }

  /**
   * Il computer che difende manda il messaggero da sé (Setup.soccorso.computer): quando il nemico è entrato in città (allora passa
   * di sicuro), o prima se ha già perso SOCCORSO.disperati dei suoi.
   */
  private aiutoDelComputer(): void {
    if (!this.difesaAuto || !this.setup.soccorso?.computer || !this.aiutoPossibile) return;
    if (this.entrato || this.conti().nemici >= this.difesa * SOCCORSO.disperati) this.chiediAiuto();
  }

  /** Il nemico è entrato in città: saccheggia, o i suoi fanti sono dentro le mura. */
  get entrato(): boolean {
    return !!this.sacco || this.unita.some(u => u.parte === 'att' && u.tipo === 'fante' && !u.squadrone && u.morto === undefined && !u.via && !u.rotta && !fuori(Math.floor(u.x), Math.floor(u.y), -1));
  }

  /** La tessera libera più vicina a (x, y), entro `r` tessere. */
  private liberaVicino(x: number, y: number, r = 4): [number, number] | undefined {
    for (let k = 0; k <= r; k++) {
      let best: [number, number] | undefined, bd = Infinity;
      for (let gx = x - k; gx <= x + k; gx++) for (let gy = y - k; gy <= y + k; gy++) {
        if (Math.max(Math.abs(gx - x), Math.abs(gy - y)) !== k || !this.libera(gx, gy)) continue;
        const d = Math.hypot(gx - x, gy - y);
        if (d < bd) [best, bd] = [[gx, gy], d];
      }
      if (best) return best;
    }
    return undefined;
  }

  /**
   * La strada del messaggero: per ogni porta (senza mura, per ogni lato della città) dalla casa più vicina fino al bordo del
   * campo di fronte; si sceglie quella con meno nemici a meno di 5 tessere dal tratto fuori città, poi la più corta.
   */
  private viaDelMesso(): { da: [number, number]; strada: [number, number][]; uscita: [number, number] } | undefined {
    // la tessera libera del bordo, lungo lo stesso lato
    const bordo = (x: number, y: number): [number, number] | undefined => {
      for (let k = 0; k < 10; k++) for (const s of [1, -1]) {
        const [bx, by] = x === X0 || x === X1 ? [x, y + s * k] : [x + s * k, y];
        if (this.libera(bx, by)) return [bx, by];
      }
      return undefined;
    };
    const porte = this.strutture.filter(s => s.o.kind === 'porta');
    const mete = porte.length
      ? porte.map(s => {
        const { gx, gy } = s.o, dx = gx - C, dy = gy - C;
        return { px: gx, py: gy, fine: Math.abs(dx) >= Math.abs(dy) ? bordo(dx > 0 ? X1 : X0, gy) : bordo(gx, dy > 0 ? Y1 : Y0) };
      })
      : ([[C, Y0], [C, Y1], [X0, C], [X1, C]] as const).map(([x, y]) => ({ px: C + Math.sign(x - C) * RING_2, py: C + Math.sign(y - C) * RING_2, fine: bordo(x, y) }));
    const nemici = this.vivi().filter(u => u.parte === 'att' && !u.rotta && u.tipo !== 'catapulta');
    const case_ = this.strutture.filter(s => !s.forte && !s.giu && s.o.kind !== 'palazzo' && Math.max(Math.abs(s.o.gx - C), Math.abs(s.o.gy - C)) < RING_2);
    const vie: { da: [number, number]; strada: [number, number][]; uscita: [number, number]; vicini: number }[] = [];
    for (const m of mete) {
      // dal lato dove il campo finisce subito dopo le mura (a est) non si va: i borghi sono oltre la campagna aperta
      if (!m.fine || Math.max(Math.abs(m.fine[0] - m.px), Math.abs(m.fine[1] - m.py)) < SOCCORSO.campagna) continue;
      const lontano = (s: Struttura) => Math.hypot(s.o.gx - m.px, s.o.gy - m.py);
      const casa = case_.reduce<Struttura | undefined>((p, s) => (!p || lontano(s) < lontano(p) ? s : p), undefined);
      // accanto alla casa, dal lato della porta; senza case, dalla strada più vicina alla porta
      let da: [number, number] | undefined;
      if (casa) {
        const { gx, gy, size } = casa.o, intorno: [number, number][] = [];
        for (let x = gx - 1; x <= gx + size; x++) for (let y = gy - 1; y <= gy + size; y++) {
          if ((x < gx || x >= gx + size || y < gy || y >= gy + size) && this.libera(x, y) && !fuori(x, y, -1)) intorno.push([x, y]);
        }
        da = intorno.sort((p, q) => Math.hypot(p[0] - m.px, p[1] - m.py) - Math.hypot(q[0] - m.px, q[1] - m.py))[0];
      }
      da ??= this.liberaVicino(m.px - Math.sign(m.px - C), m.py - Math.sign(m.py - C));
      if (!da) continue;
      const strada = this.strada(da[0] + 0.5, da[1] + 0.5, m.fine[0], m.fine[1]);
      if (!strada.length) continue;
      const fuoriCitta = strada.filter(([x, y]) => fuori(Math.floor(x), Math.floor(y), 0));
      const vicini = nemici.filter(u => fuoriCitta.some(([x, y]) => Math.hypot(u.x - x, u.y - y) < 5)).length * this.per;
      vie.push({ da: [da[0] + 0.5, da[1] + 0.5], strada, uscita: m.fine, vicini });
    }
    // entrato il nemico, si vede dove non c'è nessuno: la strada più sgombra, poi la più corta
    if (this.entrato) return vie.sort((p, q) => p.vicini - q.vicini || p.strada.length - q.strada.length)[0];
    // prima, con l'esercito tutt'attorno, una strada a sorte: può finirgli addosso
    return vie[Math.floor(this.rnd() * vie.length)];
  }

  /** Il messaggero corre per la sua strada (le porte gli si aprono): non si ferma a combattere. Arrivato al bordo, è passato. */
  private cavalcaMesso(u: Unita): void {
    const k = this.aiuto;
    if (!k || k.stato !== 'corre') return;
    const meta = k.strada[k.passo];
    if (!meta) {
      u.via = true;
      k.stato = 'passato';
      k.arriva = this.t + SOCCORSO.ritardo;
      // e corre anche alle città vicine che non hanno visto i fuochi delle torri
      (this.setup.rinforzi ?? []).forEach((r, i) => {
        const x = this.rinforzi[i];
        if (x && x.arriva === undefined) {
          x.arriva = this.t + secondiDiMarcia(r.km, 1);
          this.eventi.push({ tipo: 'rinforzi', aiuto: 'passato', gx: u.x, gy: u.y, r: i });
        }
      });
      this.eventi.push({ tipo: 'aiuto', aiuto: 'passato', gx: u.x, gy: u.y });
      return;
    }
    this.verso(u, meta[0], meta[1]);
    const v = Math.min(this.vel(u) * SOCCORSO.passo * DT, Math.hypot(meta[0] - u.x, meta[1] - u.y));
    u.x += u.dx * v;
    u.y += u.dy * v;
    u.passo += v;
    u.moto = true;
    if (Math.hypot(meta[0] - u.x, meta[1] - u.y) < 0.05) k.passo++;
  }

  /**
   * Gli assalitori fuori dalla città danno la caccia al messaggero: i fanti più vicini (al più SOCCORSO.inseguitori, entro
   * `vista`) e la cavalleria entro `vistaCav`, se non è già addosso al nemico. Chi è dentro le mura lo lascia andare.
   */
  private inseguiMesso(): void {
    const k = this.aiuto, m = k?.stato === 'corre' ? this.unita[k.messo] : undefined;
    const att = this.vivi().filter(u => u.parte === 'att' && u.tipo === 'fante' && !u.rotta);
    if (!k) return;
    if (!m || m.morto !== undefined) {
      for (const u of att) if (u.caccia === k.messo) u.caccia = undefined;
      return;
    }
    // entrato il nemico in città, nessuno gli va dietro: chi è rimasto fuori tiene il campo
    if (this.entrato) {
      for (const u of att) if (u.caccia === m.id) u.caccia = undefined;
      return;
    }
    const fuoriCitta = (u: Unita) => fuori(Math.floor(u.x), Math.floor(u.y), 0), d = (u: Unita) => Math.hypot(u.x - m.x, u.y - m.y);
    const gia = att.filter(u => !u.squadrone && u.caccia === m.id).length;
    const fanti = att.filter(u => !u.squadrone && u.caccia === undefined && fuoriCitta(u) && d(u) < SOCCORSO.vista).sort((p, q) => d(p) - d(q));
    for (const u of fanti.slice(0, Math.max(0, SOCCORSO.inseguitori - gia))) {
      u.caccia = m.id;
      u.fermo = false;
    }
    if (this.cavalleria.att?.fase !== 'addosso') for (const u of att) if (u.squadrone && u.caccia === undefined && fuoriCitta(u) && d(u) < SOCCORSO.vistaCav) u.caccia = m.id;
    // chi lo insegue a piedi prende la strada più corta fino a lui
    const campo = this.campo([cella(m.x, m.y)], false);
    for (const u of att) if (!u.squadrone && u.caccia === m.id) this.campiCaccia.set(u.id, campo);
  }

  /** Il messaggero preso, o il soccorso che arriva: escono dal punto in cui è passato lui, e vanno da soli addosso al nemico. */
  private soccorre(): void {
    this.rinforzano();
    const k = this.aiuto, s = this.setup.soccorso;
    if (!k || !s) return;
    const m = this.unita[k.messo];
    if (k.stato === 'corre' && m.morto !== undefined) {
      k.stato = 'preso';
      for (const u of this.unita) if (u.caccia === m.id) u.caccia = undefined;
      this.eventi.push({ tipo: 'aiuto', aiuto: 'preso', gx: m.x, gy: m.y });
      return;
    }
    if (k.stato !== 'passato' || this.t < (k.arriva ?? 0)) return;
    const fanti = s.soldati > 0 ? Math.max(1, Math.round(s.soldati / this.per)) : 0, milizia = s.servi > 0 ? Math.max(1, Math.round(s.servi / this.per)) : 0;
    const [ux, uy] = k.uscita, posti: [number, number][] = [];
    for (let x = ux - 5; x <= ux + 5; x++) for (let y = uy - 5; y <= uy + 5; y++) if (this.libera(x, y) && fuori(x, y, 1)) posti.push([x, y]);
    posti.sort((p, q) => Math.hypot(p[0] - ux, p[1] - uy) - Math.hypot(q[0] - ux, q[1] - uy));
    if (!posti.length) posti.push([ux, uy]);
    for (let i = 0; i < fanti + milizia; i++) {
      const [x, y] = posti[i % Math.min(posti.length, 24)];
      const u = this.nuova('dif', i < fanti ? 'fante' : 'milizia', x + 0.2 + this.rnd() * 0.6, y + 0.2 + this.rnd() * 0.6);
      u.soccorso = true;
    }
    k.stato = 'arrivato';
    k.arrivati = { fanti, milizia };
    this.aggiorna();
    this.eventi.push({ tipo: 'aiuto', aiuto: 'arrivato', gx: ux + 0.5, gy: uy + 0.5 });
  }

  /**
   * I soldati delle città vicine arrivano (RINFORZI): entrano dal bordo del campo, dalla parte dove è uscito il messaggero o,
   * se non è uscito, da una strada a sorte, e vanno addosso al nemico come il soccorso dei borghi.
   */
  private rinforzano(): void {
    const rr = this.setup.rinforzi ?? [];
    // al via, chi è già in marcia: l'avviso dice quanto è lontano
    if (!this.annunciati && this.t > 0) {
      this.annunciati = true;
      this.rinforzi.forEach((x, i) => {
        if (x.arriva !== undefined) this.eventi.push({ tipo: 'rinforzi', aiuto: 'corre', gx: C, gy: C, r: i });
      });
    }
    this.rinforzi.forEach((x, i) => {
      const r = rr[i];
      if (!r || x.arrivati !== undefined || x.arriva === undefined || this.t < x.arriva || this.fine) return;
      const [ux, uy] = this.aiuto?.uscita ?? this.viaDelMesso()?.uscita ?? [X0, C], posti: [number, number][] = [];
      for (let gx = ux - 5; gx <= ux + 5; gx++) for (let gy = uy - 5; gy <= uy + 5; gy++) if (this.libera(gx, gy) && fuori(gx, gy, 1)) posti.push([gx, gy]);
      posti.sort((p, q) => Math.hypot(p[0] - ux, p[1] - uy) - Math.hypot(q[0] - ux, q[1] - uy));
      if (!posti.length) posti.push([ux, uy]);
      const fanti = r.soldati > 0 ? Math.max(1, Math.round(r.soldati / this.per)) : 0;
      for (let k = 0; k < fanti; k++) {
        const [gx, gy] = posti[k % Math.min(posti.length, 24)];
        const u = this.nuova('dif', 'fante', gx + 0.2 + this.rnd() * 0.6, gy + 0.2 + this.rnd() * 0.6);
        u.soccorso = true;
        u.rinforzo = i;
      }
      x.arrivati = fanti;
      this.aggiorna();
      this.eventi.push({ tipo: 'rinforzi', aiuto: 'arrivato', gx: ux + 0.5, gy: uy + 0.5, r: i });
    });
  }

  /** I caduti dei soldati delle città vicine arrivati in battaglia (Setup.rinforzi): per città, mandati e caduti. */
  rinforziPersi(): { citta: number; mandati: number; caduti: number }[] {
    const rr = this.setup.rinforzi ?? [];
    return this.rinforzi.flatMap((x, i) => {
      const r = rr[i];
      if (!r || !x.arrivati) return [];
      const vivi = this.unita.filter(u => u.rinforzo === i && u.morto === undefined).length;
      return [{ citta: r.citta, mandati: r.soldati, caduti: Math.round(r.soldati * (1 - vivi / x.arrivati)) }];
    });
  }

  /** I caduti del soccorso dei borghi, soldati e servi (Setup.soccorso), nella parte degli omini caduti. */
  soccorsoPerso(): { soldati: number; servi: number } {
    const s = this.setup.soccorso, n = this.aiuto?.arrivati;
    if (!s || !n) return { soldati: 0, servi: 0 };
    const vivi = (t: Tipo) => this.unita.filter(u => u.soccorso && u.rinforzo === undefined && u.tipo === t && u.morto === undefined).length;
    return {
      soldati: n.fanti ? Math.round(s.soldati * (1 - vivi('fante') / n.fanti)) : 0,
      servi: n.milizia ? Math.round(s.servi * (1 - vivi('milizia') / n.milizia)) : 0,
    };
  }

  /** "Combatti per la vita": escono i rifugiati, gli ultimi soldati e i servi. Chi perde, perde tutto. */
  combatti(assaltati = false): boolean {
    if (this.fine || this.vita || !this.sacco) return false;
    const posti: [number, number][] = [];
    for (let x = C - 5; x <= C + 5; x++) for (let y = C - 5; y <= C + 3; y++) {
      const d = Math.max(Math.abs(x - C), Math.abs(y - C));
      if (d >= 2 && d <= 4 && this.libera(x, y)) posti.push([x, y]);
    }
    // dalla parte del palazzo opposta a chi lo assedia
    const att = this.vivi().filter(u => u.parte === 'att' && !u.rotta && u.tipo !== 'catapulta');
    const ax = att.reduce((k, u) => k + u.x, 0) / Math.max(1, att.length), ay = att.reduce((k, u) => k + u.y, 0) / Math.max(1, att.length);
    posti.sort((p, q) => Math.hypot(q[0] - ax, q[1] - ay) - Math.hypot(p[0] - ax, p[1] - ay));
    let i = 0;
    const metti = (u: Unita) => {
      const p = posti[i++ % Math.max(1, Math.min(posti.length, 14))] ?? [C + 2, C + 2];
      [u.x, u.y] = [p[0] + 0.25 + this.rnd() * 0.5, p[1] + 0.25 + this.rnd() * 0.5];
    };
    // le schermaglie si pagano qui: mancano prima gli ultimi soldati, poi i servi, poi i rifugiati (restano nel palazzo)
    let debito = this.speso;
    const nuoviServi = Math.round((this.setup.servi * SERVI) / this.per), nuoviSoldati = Math.round((this.setup.difensori * ULTIMI) / this.per);
    const soldati = Math.max(0, nuoviSoldati - debito);
    debito = Math.max(0, debito - nuoviSoldati);
    const servi = Math.max(0, nuoviServi - debito);
    debito = Math.max(0, debito - nuoviServi);
    for (const u of this.unita) {
      // il messaggero passato è dai borghi, non nel palazzo
      if (u.parte !== 'dif' || u.morto !== undefined || u.messo) continue;
      u.rotta = false;
      if (!u.via) continue;
      if (debito > 0) {
        debito--;
        continue;
      }
      // senza mura chi è fuggito s'è sparso per la campagna: ne torna solo una parte (COMBAT.campoAperto.tornano)
      if (!this.cerchia.length && this.rnd() >= COMBAT.campoAperto.tornano) continue;
      u.via = false;
      if (u.tipo === 'arciere') {
        u.tipo = 'fante';
        u.max = STAT.fante.hp * this.forza('dif', 'fante');
      }
      u.hp = Math.max(u.hp, u.max * 0.7);
      metti(u);
    }
    for (let k = 0; k < soldati + servi; k++) metti(this.nuova('dif', k < soldati ? 'fante' : 'milizia', C, C));
    // assaltati nel fortino, si difendono al riparo
    if (assaltati) for (const u of this.unita) if (u.parte === 'dif' && u.morto === undefined) {
      u.hp *= FORTINO;
      u.max *= FORTINO;
    }
    this.inizio.dif += soldati + servi;
    this.difesa += (soldati + servi) * this.per;
    this.vita = this.unita.filter(u => u.parte === 'dif' && u.morto === undefined && !u.via).length;
    // nessuno più a difendere il palazzo: la città capitola
    if (!this.vita) {
      this.fine = 'conquista';
      return true;
    }
    this.eventi.push({ tipo: 'vita', gx: C + 0.5, gy: C + 0.5 });
    this.aggiorna();
    return true;
  }

  // ------------------------------------------------------------ svolgimento

  /** Si può chiedere la resa: a battaglia cominciata, non già chiesta, e non appena rifiutata. */
  get resaPossibile(): boolean {
    return !this.setup.campale && !this.fine && !this.resa && this.t > 0 && this.t - this.rifiutata >= RESA.ancora;
  }

  /** Chi difende chiede la resa: la battaglia si ferma. */
  chiediResa(): boolean {
    if (!this.resaPossibile) return false;
    this.resa = { t: this.t };
    return true;
  }

  /** Chi assale risponde: accettata, la battaglia finisce; rifiutata, si riprende a combattere. */
  rispondiResa(accetta: boolean): void {
    if (!this.resa) return;
    this.resa = null;
    if (accetta) this.fine = 'resa';
    else {
      this.rifiutata = this.t;
      this.rifiuti++;
    }
  }

  /** Il computer che difende vuole arrendersi: la città è invasa e per l'ultima difesa non ha più forze. */
  vuoleArrendersi(): boolean {
    return this.resaPossibile && !this.vita && !!this.sacco && this.disperazione() * this.coraggio < RESA.cede;
  }

  /**
   * Il computer che assale accetta la resa? La rifiuta se ha voglia di prendersi tutto: tanta più quanto è ardito e quanto
   * più debole è la difesa finale (disperazione sotto 1), meno quanti più uomini ha perduto e quanto più bottino ha già sui
   * carri. Contro una difesa forte la accetta sempre: è una vittoria senza combattere.
   */
  accettaResa(): boolean {
    const perdite = this.conti().caduti / Math.max(1, this.setup.soldati);
    return this.ardire + (1 - this.disperazione()) - 1.5 * perdite - 0.3 * this.bottino().parte <= RESA.rifiuta;
  }

  /** Il conto delle distruzioni: quanto costa rimettere in piedi la città, per voce. */
  danni(): { voce: string; quanti: number; scudi: number }[] {
    const giu = this.strutture.filter(s => s.giu);
    const nuovi = (kind: 'mercato' | 'opificio') => giu.filter(s => s.o.kind === kind).reduce((n, s) => n + (NEL_LOTTO[s.o.sprite] ?? 1), 0)
      + this.smontate.filter(b => b.kind === kind && b.casa.giu).reduce((n, b) => n + (NEL_LOTTO[b.sprite] ?? 1), 0);
    const out: { voce: string; quanti: number; scudi: number }[] = [];
    for (const kind of ['mercato', 'opificio'] as const) {
      const n = nuovi(kind);
      if (n) out.push({ voce: kind === 'mercato' ? 'Mercati da ricostruire' : 'Opifici da ricostruire', quanti: n, scudi: n * RICOSTRUZIONE[kind] });
    }
    const resto = giu.filter(s => s.o.kind !== 'mercato' && s.o.kind !== 'opificio');
    let k = 0, scudi = 0;
    for (const s of resto) scudi += (RESTAURO[s.o.kind === 'chiesa' && s.o.sprite === 'cattedrale' ? 'cattedrale' : s.o.kind] ?? RESTAURO.altro) * (1 + RINCARO * k++);
    if (resto.length) out.push({ voce: 'Edifici e mura da restaurare', quanti: resto.length, scudi: Math.round(scudi) });
    // il raccolto perso di un campo bruciato (un quarto di campo, 25 acri)
    if (this.campiBruciati) out.push({ voce: 'Campi bruciati (zolle)', quanti: this.campiBruciati, scudi: this.campiBruciati * RACCOLTO });
    return out;
  }

  avanza(dt: number): void {
    if (this.resa) return;
    this.resto += dt;
    while (this.resto >= DT && !this.fine) {
      this.resto -= DT;
      this.passo();
    }
  }

  private passo(): void {
    this.t += DT;
    this.quiete += DT;
    this.prossimo -= DT;
    if (this.prossimo <= 0) {
      this.prossimo = 0.5;
      this.aggiorna();
      this.cacciatori();
      this.inseguiMesso();
      this.aiutoDelComputer();
      this.incursioni();
      this.incendia();
      this.seguiFanti();
      this.arcieriDifesa();
      this.pilotaAssalto();
      this.cavalcate();
      this.animi(0.5);
      this.adatta();
      this.uscendo();
      this.comandando();
      this.guardaStallo();
    }
    for (const g of ['arcieri', 'fanti', 'catapulte', 'staccato'] as const) {
      const o = this.ordini[g];
      // bersaglio abbattuto: i fanti entrano e puntano al palazzo, gli altri aspettano un nuovo ordine
      if (o?.s?.giu) {
        if (g === 'fanti') this.ordina('fanti', C + 2, C + 3);
        else if (g === 'arcieri' && o.auto) this.ordina('arcieri', C + 2, C + 5);
        else {
          delete this.ordini[g];
          for (const u of this.di(g)) u.slot = undefined;
        }
      } else if (o?.schema && o.versione !== this.versione) {
        o.versione = this.versione;
        this.dove = '';
        this.seguiFanti();
      } else if (o && o.versione !== this.versione) this.traccia(g);
    }
    for (const s of this.strutture) s.colpita += DT;
    const vivi = this.vivi(), da = vivi.map(u => [u.x, u.y]);
    for (const u of vivi) {
      if (u.morto !== undefined) continue;
      u.cd -= DT;
      u.colpo += DT;
      u.moto = false;
      if (u.messo) this.cavalcaMesso(u);
      else if (u.rotta) this.fuggi(u);
      else if (u.ariete) this.ariete(u);
      else if (u.tipo === 'catapulta') this.catapulta(u);
      else if (u.tipo === 'arciere') this.arciere(u, vivi);
      else if (u.fuori && this.uscite[u.squadrone ? 'cavalieri' : 'fanti']) this.fuoriMura(u, vivi);
      else if (u.comandato && this.comandi[u.squadrone ? 'cavalieri' : 'fanti']) this.alComando(u, vivi);
      else if (u.squadrone) this.aCavallo(u, vivi);
      else this.mischia(u, vivi);
    }
    for (const u of this.vedette) this.vedetta(u, vivi);
    this.olioBollente(vivi);
    this.separa(vivi);
    vivi.forEach((u, i) => this.portamento(u, u.x - da[i][0], u.y - da[i][1]));
    this.vola();
    this.morale();
    this.regista?.passo(DT);
    this.soccorre();
    this.giudica();
  }

  /** Un arciere di vedetta in cima a ogni torre di guardia (vedette): fuori da `unita`, con un id negativo. */
  private vedetteSulleTorri(): void {
    for (const s of this.strutture) {
      if (!s.o.sprite.startsWith('torre-guardia') || s.giu) continue;
      const u = this.nuova('dif', 'arciere', s.o.gx + 0.5, s.o.gy + 0.5);
      this.unita.pop();
      u.id = -1 - this.vedette.length;
      u.vedetta = s;
      this.vedette.push(u);
    }
  }

  /** L'arciere di vedetta: tira al nemico più vicino a tiro (GITTATA_MURA); crollata la torre, cade con lei. */
  private vedetta(u: Unita, vivi: Unita[]): void {
    if (u.morto !== undefined) return;
    if (u.vedetta!.giu) {
      u.morto = this.t;
      return;
    }
    u.cd -= DT;
    u.colpo += DT;
    if (u.cd > 0) return;
    const b = this.vicino(u, vivi, GITTATA_MURA);
    if (b) this.scocca(u, b);
  }

  /** Andatura e direzione da disegnare: contano lo spostamento vero e la direzione tenuta, non i sussulti di un istante. */
  private portamento(u: Unita, dx: number, dy: number): void {
    const k = DT / 0.25, v = this.vel(u);
    u.vx += (dx / DT - u.vx) * k;
    u.vy += (dy / DT - u.vy) * k;
    const vel = Math.hypot(u.vx, u.vy);
    u.va = vel > v * (u.va ? 0.25 : 0.5);
    u.fx += (u.dx - u.fx) * k;
    u.fy += (u.dy - u.fy) * k;
  }

  private verso(u: Unita, x: number, y: number): void {
    const d = Math.hypot(x - u.x, y - u.y);
    if (d > 0.01) [u.dx, u.dy] = [(x - u.x) / d, (y - u.y) / d];
  }

  private sposta(u: Unita, dx: number, dy: number): boolean {
    const nx = u.x + dx, ny = u.y + dy;
    // chi si trova già in una tessera occupata (una casa crollata e rifatta) può sempre uscirne
    const ok = (x: number, y: number) => this.liberaPer(u, Math.floor(x), Math.floor(y)) || !this.liberaPer(u, Math.floor(u.x), Math.floor(u.y));
    if (ok(nx, ny)) [u.x, u.y] = [nx, ny];
    else if (ok(nx, u.y)) u.x = nx;
    else if (ok(u.x, ny)) u.y = ny;
    else return false;
    return true;
  }

  private cammina(u: Unita, x: number, y: number): void {
    this.verso(u, x, y);
    const v = Math.min(this.vel(u) * (u.rotta ? 1.4 : 1) * DT, Math.hypot(x - u.x, y - u.y));
    if (v < 0.002) return;
    u.moto = this.sposta(u, u.dx * v, u.dy * v);
    if (u.moto) u.passo += v;
  }

  /** Un passo lungo il campo. Ritorna la porta chiusa che sbarra la strada, se c'è. */
  private segui(u: Unita, campo: Float32Array): Struttura | undefined {
    const gx = Math.floor(u.x), gy = Math.floor(u.y);
    let best = campo[cella(u.x, u.y)], bx = gx, by = gy;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const nx = gx + dx, ny = gy + dy;
      if ((!dx && !dy) || !dentro(nx, ny)) continue;
      if (dx && dy && (!this.libera(nx, gy) || !this.libera(gx, ny))) continue;
      const d = campo[cella(nx, ny)];
      if (d < best) [best, bx, by] = [d, nx, ny];
    }
    if (bx === gx && by === gy) return undefined;
    const porta = u.fuori ? undefined : this.portaChiusa(bx, by);
    if (porta) {
      this.verso(u, bx + 0.5, by + 0.5);
      return porta;
    }
    // un po' di scarto fisso, per non camminare tutti in fila indiana
    const k = ((u.id * 7) % 5) / 5 - 0.4;
    this.cammina(u, bx + 0.5 + k * 0.5, by + 0.5 - k * 0.5);
    return undefined;
  }

  /** Segue l'ordine del gruppo. Ritorna true se è arrivato al suo posto. */
  private obbedisci(u: Unita, g: Mossa): { arrivato: boolean; porta?: Struttura } {
    const o = this.ordini[g];
    if (!o || !o.campo.length || !u.slot) return { arrivato: true };
    const d = Math.hypot(u.slot[0] - u.x, u.slot[1] - u.y);
    u.fermo = d < (u.fermo ? 0.9 : 0.3);
    if (u.fermo) return { arrivato: true };
    if (o.campo[cella(u.x, u.y)] <= 1.5 && d < 4) {
      const px = u.x, py = u.y;
      this.cammina(u, u.slot[0], u.slot[1]);
      // se è bloccato contro qualcosa si accontenta
      return { arrivato: Math.hypot(u.x - px, u.y - py) < 0.005 };
    }
    return { arrivato: false, porta: this.segui(u, o.campo) };
  }

  private ferisci(u: Unita, danno: number): void {
    // con la tabella chi cade lo decide lei (regista.ts)
    if (u.morto !== undefined || this.regista?.attiva) return;
    u.hp -= danno;
    const a = this.animo[u.parte];
    if (danno > 0) {
      a.colpito = this.t;
      this.quiete = 0;
    }
    if (u.hp <= 0) {
      u.morto = this.t;
      // le perdite che pesano su coesione e morale (non chi era già in fuga)
      // in campo aperto gli arcieri pesano meno: non tengono la linea (COMBAT.morale.arcieriCampo); contro le mura, quelli caduti
      // nel duello fra gli arcieri di chi assale e quelli dei merli (tiroArcieri) ancora meno, da tutte e due le parti: i fanti,
      // al riparo o dietro le mura, non vanno in rotta per un duello di arcieri
      // (e così quelli dei merli presi dalle pietre dei trabucchi che chi gioca punta sugli uomini)
      const duello = (this.tiroArcieri && (u.parte === 'att' || u.posto !== undefined)) || (!!this.schema && this.mirino === 'unita' && u.parte === 'dif' && u.posto !== undefined);
      const arc = u.tipo !== 'arciere' ? 1 : !this.cerchia.length ? COMBAT.morale.arcieriCampo : duello ? COMBAT.morale.arcieriMerli : 1;
      // fuori dalle mura, mandato da chi gioca e difende (USCITE.morale); dell'ultimo caduto del reparto si ricorda dove
      const fuori = !!u.fuori && u.parte === 'dif' && this.cerchia.length > 0 && !dentroMura(u.x, u.y);
      if (u.parte === 'dif') this.cadutoFuori[u.squadrone ? 'cavalieri' : u.tipo === 'arciere' ? 'arcieri' : 'fanti'] = fuori;
      if (!u.rotta) a.perso += this.forzaMotore(u) * arc * (fuori ? USCITE.morale : 1);
      // gli uccisi dalla carica (ChargeShock)
      const c = this.cavalleria[u.parte === 'att' ? 'dif' : 'att'];
      if (c?.fase === 'addosso' && this.t - c.t < CAVALLERIA.slancio) c.uccisi = (c.uccisi ?? 0) + this.forzaMotore(u);
    }
  }

  /**
   * La rotta (9.2): ogni COMBAT.morale.controllo secondi, per ciascuna parte, si tira la probabilità di rotta dal morale; chi
   * cede fugge tutto insieme (le macchine restano). Chi difende combattendo per la vita non fugge; chi esce in schermaglia sa a
   * cosa va incontro.
   */
  private morale(): void {
    if (this.regista?.attiva) return;
    const prova = (us: Unita[], chi: Gruppo | 'difensori') => {
      const vivi = us.filter(u => u.morto === undefined && !u.via);
      if (!vivi.length || vivi.every(u => u.rotta)) return;
      for (const u of vivi) {
        u.rotta = true;
        u.fermo = false;
        if (u.posto !== undefined) this.scendi(u);
      }
      const g = vivi[Math.floor(vivi.length / 2)];
      this.eventi.push({ tipo: 'rotta', gx: g.x, gy: g.y, chi });
      this.aggiorna();
      // il nemico fugge: chi assale guidato dagli schemi corre da sé al centro della città, gli arcieri ai fianchi
      if (chi === 'difensori' && this.schema) {
        this.schema.arcieri = this.di('fanti').length ? 'avanti' : 'assalto';
        this.dove = '';
        this.schemaFanti('carica');
      }
    };
    this.controllo += DT;
    if (this.controllo < COMBAT.morale.controllo - 1e-9) return;
    this.controllo -= COMBAT.morale.controllo;
    const pa = probabilitaRotta(this.animo.att.morale), pd = this.vita ? 0 : probabilitaRotta(this.animo.dif.morale);
    if (pa > 0 && this.rnd() < pa) prova(this.unita.filter(u => u.parte === 'att' && u.tipo !== 'catapulta'), 'fanti');
    // il messaggero corre per conto suo, e il soccorso dei borghi non fugge con la guarnigione
    if (pd > 0 && this.rnd() < pd) prova(this.unita.filter(u => u.parte === 'dif' && !u.sortita && !u.messo && !u.soccorso), 'difensori');
  }

  private fuggi(u: Unita): void {
    const campo = u.parte === 'att' ? this.campoFuga : this.campoRifugio;
    if (campo[cella(u.x, u.y)] <= 1.5) u.via = true;
    else this.segui(u, campo);
  }

  /** Dal camminamento alla strada dietro le mura. */
  private scendi(u: Unita): boolean {
    const { gx, gy } = this.cerchia[u.posto!].o;
    const x = gx + Math.sign(C - gx) * (Math.abs(gx - C) === RING_2 ? 1 : 0), y = gy + Math.sign(C - gy) * (Math.abs(gy - C) === RING_2 ? 1 : 0);
    if (!this.libera(x, y) && !u.rotta) return false;
    [u.x, u.y, u.posto] = [x + 0.5, y + 0.5, undefined];
    return true;
  }

  private danneggia(s: Struttura, danno: number): void {
    if (s.giu || s.max === Infinity) return;
    // le porte abbandonate cedono subito
    s.hp -= danno * (s.o.kind === 'porta' && !this.unita.some(u => u.parte === 'dif' && u.morto === undefined && !u.rotta) ? 8 : 1);
    s.colpita = 0;
    this.quiete = 0;
    if (s.hp > 0) return;
    s.giu = true;
    this.versione++;
    this.eventi.push({ tipo: s.forte ? 'crollo' : 'incendio', gx: s.o.gx + s.o.size / 2, gy: s.o.gy + s.o.size / 2, s });
    // chi stava su quel tratto di mura precipita
    for (const u of this.unita) if (u.posto !== undefined && u.posto === s.giro && u.morto === undefined) {
      u.posto = undefined;
      if (this.rnd() < 0.4) u.morto = this.t;
    }
    this.aggiorna();
  }

  private scocca(u: Unita, b: Unita): void {
    const s = STAT.arciere;
    u.cd = s.ogni * (0.85 + this.rnd() * 0.3);
    u.colpo = 0;
    u.colpi++;
    this.verso(u, b.x, b.y);
    // dall'alto (i merli, la torre di guardia) si tira lontano, e da vicino si buttano giù sassi
    const alto = u.posto !== undefined || !!u.vedetta;
    const d = Math.hypot(b.x - u.x, b.y - u.y), g = alto ? GITTATA_MURA : s.gittata;
    const oltre = Math.min(1, Math.max(0, (d - g) / (LUNGA.gittata - g)));
    const fortunato = d > LUNGA.gittata && b.tipo === 'catapulta';
    const base = fortunato ? FORTUNA.mira : b.posto !== undefined ? COPERTI : d < 3 ? DA_VICINO : SCOPERTI + (LUNGA.mira - SCOPERTI) * oltre;
    const fb = b.tipo === 'fante' && !b.squadrone && b.posto === undefined ? this.formazioneDi(b.parte) : undefined;
    // il tiro in campo (da terra a chi sta a terra, non alle macchine) segue il motore; dalle mura e alle mura, come prima
    const motore = !fortunato && !alto && b.posto === undefined && b.tipo !== 'catapulta';
    let mira = base, danno: number;
    if (motore) {
      // EffectiveAccuracy = precisione (fianchi, retrovie) · coesione · matrice, al più 1; oltre la gittata cala come prima
      const an = this.animo[u.parte], pa = this.arcieriMotore(u.parte), cf = fattoreCoesione(an.coesione);
      const prec = pa ? COMBAT.arcieri[pa].precisione : COMBAT.unita.arciere.precisione;
      mira = Math.min(1, prec * cf * this.tattico(u.parte)) * (an.coesione < COMBAT.coesione.rottura ? COMBAT.coesione.penalitaArcieri : 1) * (base / (d < 3 ? DA_VICINO : SCOPERTI));
      // ArcherDamage = attacco a distanza · coesione (+10% sulla fanteria dai fianchi), alla scala del campo: un colpo ogni `ogni`
      const fanteria = b.tipo === 'fante' && !b.squadrone && pa ? 1 + COMBAT.arcieri[pa].bonusFanteria : 1;
      const raw = COMBAT.unita.arciere.distanza * COMBAT.scala.danno * (s.ogni / STAT.fante.ogni) * this.forza(u.parte, u.tipo) * cf * fanteria * (fb?.frecce ?? 1);
      // chi è nella mischia, avvinghiato ai nostri, si tira a fatica: si rischia di colpire i propri (COMBAT.nellaMischia)
      // lo scudo ferma anche le frecce (COMBAT.parata.frecce: la parte della parata in mischia), in media: niente caso in più
      const scudo = COMBAT.parata.frecce > 0 && b.tipo === 'fante' ? 1 - this.parata(b) * COMBAT.parata.frecce : 1;
      danno = this.subito(b, raw * scudo * (COMBAT.nellaMischia.frecce < 1 && !this.cerchia.length && this.avvinghiato(b, u.parte) ? COMBAT.nellaMischia.frecce : 1), d);
    } else {
      danno = fortunato ? FORTUNA.danno : s.danno * this.forza(u.parte, u.tipo) * (b.ariete ? ARIETE.frecce : b.tipo === 'catapulta' ? LUNGA.macchine : alto && d < 1.9 ? SASSI : b.tipo === 'fante' ? SCUDO : 1) * (fb?.frecce ?? 1);
    }
    // le vedette delle torri alte mirano meglio (MIRA_VEDETTA)
    const fv = u.vedetta ? MIRA_VEDETTA[Math.min(3, livelloTorre(u.vedetta))] : 1;
    if (fv < 1) mira = 1 - (1 - mira) * fv;
    const a = this.rnd() < mira, sb = (a ? 0.1 : 0.9 + oltre * 1.2) * fv;
    this.proiettili.push({
      tipo: 'freccia', x0: u.x, y0: u.y, z0: u.vedetta ? 1.4 : u.posto !== undefined ? 1 : 0, x1: b.x + (this.rnd() - 0.5) * sb, y1: b.y + (this.rnd() - 0.5) * sb, z1: b.posto !== undefined ? 1 : 0,
      t: 0, durata: 0.25 + d * 0.09, danno, verso: b, ...(a ? { bersaglio: b } : {}),
    });
  }

  /** `b` è nella mischia coi fanti o coi cavalieri di `p` (a COMBAT.nellaMischia.raggio tessere)? */
  private avvinghiato(b: Unita, p: Parte): boolean {
    const r = COMBAT.nellaMischia.raggio;
    return this.unita.some(v => v.parte === p && v.morto === undefined && !v.rotta && !v.via && (v.tipo === 'fante' || v.squadrone) && v.posto === undefined && Math.abs(v.x - b.x) < r && Math.abs(v.y - b.y) < r && Math.hypot(v.x - b.x, v.y - b.y) < r);
  }

  private vicino(u: Unita, vivi: Unita[], max: number, ok?: (b: Unita) => boolean): Unita | undefined {
    let best: Unita | undefined, bd = max;
    for (const b of vivi) {
      if (b.parte === u.parte || b.morto !== undefined || b.via || (ok && !ok(b))) continue;
      // le macchine si tirano solo se non c'è di meglio
      const d = Math.hypot(b.x - u.x, b.y - u.y) + (b.tipo === 'catapulta' && u.parte === 'att' ? 1.5 : 0);
      if (d < bd && this.vede(u, b)) [best, bd] = [b, d];
    }
    return best;
  }

  /** Fra chi è a terra, le mura in piedi fermano le frecce; chi sta sui merli vede e si vede. */
  private vede(u: Unita, b: Unita): boolean {
    if (u.posto !== undefined || u.vedetta || b.posto !== undefined) return true;
    const n = Math.ceil(Math.hypot(b.x - u.x, b.y - u.y) / 0.4);
    for (let i = 1; i < n; i++) {
      const s = this.tiles.get(tileKey(Math.floor(u.x + ((b.x - u.x) * i) / n), Math.floor(u.y + ((b.y - u.y) * i) / n)));
      if (s?.forte && !s.giu) return false;
    }
    return true;
  }

  private arciere(u: Unita, vivi: Unita[]): void {
    const addosso = u.posto === undefined ? this.vicino(u, vivi, CORPO, v => v.posto === undefined && v.tipo !== 'arciere' && v.tipo !== 'catapulta') : undefined;
    if (addosso) {
      this.verso(u, addosso.x, addosso.y);
      if (u.cd > 0) return;
      u.cd = COLTELLO;
      u.colpo = 0;
      u.colpi++;
      this.ferisci(addosso, this.colpoMischia(u, addosso, COMBAT.unita.arciere.attacco, COLTELLO));
      return;
    }
    if (this.setup.campale && (u.parte === 'dif' || !this.ordini.arcieri)) return this.arciereInCampo(u, vivi);
    if (u.parte === 'att') {
      const { arrivato, porta } = this.obbedisci(u, 'arcieri');
      if (porta && u.cd <= 0 && !vivi.some(v => v.parte === 'dif' && !v.rotta)) {
        // nessuno la difende più: la buttano giù anche loro
        u.cd = 1.4;
        this.danneggia(porta, 6);
        return;
      }
      if (u.cd > 0 || (!arrivato && u.moto)) return;
      const m = this.miraAtt === undefined ? undefined : this.unita[this.miraAtt];
      const scelto = m && m.morto === undefined && !m.via && Math.hypot(m.x - u.x, m.y - u.y) < STAT.arciere.gittata && this.vede(u, m) ? m : undefined;
      const merli = this.tiroArcieri ? this.vicino(u, vivi, STAT.arciere.gittata, v => v.tipo === 'arciere' && v.posto !== undefined) : undefined;
      const b = scelto ?? merli ?? this.vicino(u, vivi, STAT.arciere.gittata);
      if (b) this.scocca(u, b);
      return;
    }
    const tiro = u.posto !== undefined ? GITTATA_MURA : STAT.arciere.gittata;
    const b = this.miraScelta(u, tiro) ?? (this.miraDif ? this.bersaglioScelto(u, vivi, tiro) : this.bersaglioMura(u, vivi, this.vicino(u, vivi, tiro)));
    if (b) {
      u.ozio = 0;
      if (u.cd <= 0) this.scocca(u, b);
      return;
    }
    // scesi dalle mura e richiamati: si torna su dal primo pezzo di cerchia libero
    if (u.fuori && !this.arcieriFuori && u.posto === undefined) {
      const qui = this.saliteLibere().find(([x, y]) => x === Math.floor(u.x) && y === Math.floor(u.y));
      if (qui) {
        const s = this.cerchia[qui[2]];
        [u.posto, u.x, u.y, u.fuori, u.slot] = [qui[2], s.o.gx + 0.5, s.o.gy + 0.5, undefined, undefined];
      } else if (this.campoArcieri.length) this.segui(u, this.campoArcieri);
      return;
    }
    // senza mura, con la strategia, o scesi coi fanti: al suo posto accanto a loro (arcieriDifesa)
    if (u.posto === undefined && u.slot && !u.sortita && this.arcieriATerra() && !this.vita) {
      const i = cella(u.x, u.y);
      if (u.fuori && this.campoArcieri.length && this.campoArcieri[i] > 1.5) this.segui(u, this.campoArcieri);
      else if (Math.hypot(u.slot[0] - u.x, u.slot[1] - u.y) > 0.25) this.cammina(u, u.slot[0], u.slot[1]);
      return;
    }
    // nessuno a tiro: si tira lo stesso al più vicino, alla cieca, ma senza smettere di cercare un posto migliore; dalle mura
    // anche al trabucco lontano, sperando nel tiro fortunato (FORTUNA)
    const lontano = u.cd <= 0 && this.miraDif ? this.bersaglioScelto(u, vivi, LUNGA.gittata, true) : u.cd <= 0 ? this.bersaglioMura(u, vivi, this.vicino(u, vivi, LUNGA.gittata) ?? (u.posto !== undefined ? this.vicino(u, vivi, FORTUNA.gittata, v => v.tipo === 'catapulta' && !v.ariete) : undefined)) : undefined;
    if (lontano) this.scocca(u, lontano);
    u.ozio += DT;
    if (u.posto === undefined) {
      this.segui(u, u.sortita ? this.campoAtt : this.campoRaduno);
      return;
    }
    // nessuno a tiro: si sposta lungo il camminamento verso il nemico più vicino
    const n = this.vicino(u, vivi, 99), k = this.cerchia.length;
    const qui = this.cerchia[u.posto];
    const tx = qui.o.gx + 0.5, ty = qui.o.gy + 0.5;
    if (Math.hypot(tx - u.x, ty - u.y) > 0.05) {
      this.verso(u, tx, ty);
      const v = Math.min(DT * 1.1, Math.hypot(tx - u.x, ty - u.y));
      u.x += u.dx * v;
      u.y += u.dy * v;
      u.passo += v;
      u.moto = true;
      return;
    }
    // il nemico è dentro e da qui non lo si vede: si scende a difendere il palazzo
    if (u.ozio > 2.5 && vivi.some(v => v.parte === 'att' && Math.max(Math.abs(v.x - C - 0.5), Math.abs(v.y - C - 0.5)) < RING_2 - 0.5)) {
      if (this.scendi(u)) {
        u.tipo = 'fante';
        u.hp = Math.min(u.hp * 2, 20);
        u.max = 20;
        return;
      }
    }
    if (!n || u.ozio < 1.5) return;
    let meta = u.posto, bd = Math.hypot(tx - n.x, ty - n.y) - 0.1;
    for (const j of [(u.posto + 1) % k, (u.posto + k - 1) % k]) {
      const s = this.cerchia[j];
      if (!s || s.giu || vivi.filter(v => v.posto === j).length >= 2) continue;
      const d = Math.hypot(s.o.gx + 0.5 - n.x, s.o.gy + 0.5 - n.y);
      if (d < bd) [meta, bd] = [j, d];
    }
    u.posto = meta;
  }

  /**
   * L'arciere in campo aperto: tira a chi è a tiro; se no chi assale avanza verso la schiera, chi difende torna al suo posto (in
   * linea) o va incontro al nemico (alla carica).
   */
  private arciereInCampo(u: Unita, vivi: Unita[]): void {
    const b = this.vicino(u, vivi, STAT.arciere.gittata);
    if (b) {
      if (u.cd <= 0) this.scocca(u, b);
      else this.verso(u, b.x, b.y);
      return;
    }
    if (u.parte === 'att') this.segui(u, this.campoDif);
    else if (this.postura === 'carica') this.segui(u, this.campoAtt);
    else this.inLinea(u);
  }

  /** Torna al suo posto nella schiera (in campo aperto). */
  private inLinea(u: Unita): void {
    if (!u.linea) return;
    const d = Math.hypot(u.linea[0] - u.x, u.linea[1] - u.y);
    u.fermo = d < (u.fermo ? 0.5 : 0.15);
    if (!u.fermo) this.cammina(u, u.linea[0], u.linea[1]);
    else [u.dx, u.dy] = [0, 1];
  }

  /** La porta chiusa, a pochi passi, che i fanti devono sfondare: per ordine o perché la strada ci passa. */
  private portaDavanti(u: Unita): Struttura | undefined {
    const o = this.ordini.fanti;
    if (!o?.campo.length) return undefined;
    return this.strutture.find(s => {
      if (s.o.kind !== 'porta' || s.giu) return false;
      const dx = Math.abs(s.o.gx + 0.5 - u.x), dy = Math.abs(s.o.gy + 0.5 - u.y);
      if (Math.hypot(dx, dy) > 2.6) return false;
      if (o.s === s) return true;
      const gx = Math.abs(s.o.gx - Math.floor(u.x)), gy = Math.abs(s.o.gy - Math.floor(u.y));
      return o.campo[cella(u.x, u.y)] >= o.campo[cella(s.o.gx, s.o.gy)] + Math.max(gx, gy) - 0.1;
    });
  }

  private mischia(u: Unita, vivi: Unita[]): void {
    const st = STAT[u.tipo];
    // senza mura, chi arretra si stacca davvero: non si ferma a combattere finché non è al suo posto (COMBAT.recupero)
    if (this.arretra(u)) {
      if (u.parte === 'att') this.obbedisci(u, 'fanti');
      else this.cammina(u, u.slot![0], u.slot![1]);
      return;
    }
    // la macchina è grande: la si colpisce da un po' più lontano
    // chi esce contro le macchine non si ferma a duellare per strada
    const b = this.vicino(u, vivi, st.gittata + 0.5, v => v.posto === undefined && (v.tipo === 'catapulta' || (!u.incursione && Math.hypot(v.x - u.x, v.y - u.y) <= st.gittata)));
    if (b) {
      this.verso(u, b.x, b.y);
      if (u.cd <= 0) {
        u.cd = st.ogni * (0.85 + this.rnd() * 0.3);
        u.colpo = 0;
        u.colpi++;
        // la milizia resta fuori dal motore: il suo danno di prima (passato per la difesa: 1,5 contro chi non ne ha)
        const attacco = u.tipo === 'milizia' ? st.danno / COMBAT.scala.danno : COMBAT.unita.fante.attacco;
        this.ferisci(b, this.colpoMischia(u, b, attacco, st.ogni));
      }
      return;
    }
    const i = cella(u.x, u.y);
    if (u.parte === 'dif' && u.incursione && u.caccia !== undefined) {
      const m = this.unita[u.caccia], campo = this.campiCaccia.get(u.id);
      if (m && m.morto === undefined && campo) {
        u.fermo = false;
        if (campo[i] <= 1.5) this.cammina(u, m.x, m.y);
        else this.segui(u, campo);
        return;
      }
    }
    if (u.parte === 'dif' && this.setup.campale) {
      // in linea si va solo contro chi arriva addosso; alla carica contro tutti
      if (this.postura === 'carica' || this.campoAtt[i] < CAMPALE.addosso) this.segui(u, this.campoAtt);
      else this.inLinea(u);
      return;
    }
    if (u.parte === 'dif' && u.soccorso) {
      // il soccorso dei borghi va da solo addosso al nemico più vicino, dentro o fuori dalle mura
      this.segui(u, this.campoSoccorso);
      return;
    }
    if (u.parte === 'dif') {
      // gli assalitori entrati si affrontano; altrimenti si sta dietro il punto minacciato. Senza mura, chi arretra si lascia andare:
      // non lo si insegue fin sotto i suoi arcieri, si combatte solo chi resta addosso
      if (this.arretraDif !== undefined && !u.squadrone && u.tipo === 'fante') {
        // arretrati dal computer: si combatte solo chi resta addosso, poi si torna al proprio posto
        if (this.campoAtt[i] < 1.2) this.segui(u, this.campoAtt);
        else if (u.slot && Math.hypot(u.slot[0] - u.x, u.slot[1] - u.y) > 0.3) this.cammina(u, u.slot[0], u.slot[1]);
        return;
      }
      const lascia = !this.cerchia.length && !this.vita && this.schema?.fanti === 'arretra';
      if (this.campoAtt[i] < (this.vita ? LONTANO : lascia ? 1.2 : 22)) this.segui(u, this.campoAtt);
      else if (this.campoRaduno[i] > 1) this.segui(u, this.campoRaduno);
      return;
    }
    if (u.caccia !== undefined) {
      const b = this.unita[u.caccia], campo = this.campiCaccia.get(u.id);
      if (b && b.morto === undefined && campo) {
        u.fermo = false;
        if (campo[i] <= 1.5) this.cammina(u, b.x, b.y);
        else this.segui(u, campo);
        return;
      }
    }
    const o = this.ordini.fanti;
    const batti = (s: Struttura, k: number) => {
      if (u.cd > 0) return;
      u.cd = st.ogni;
      u.colpo = 0;
      u.colpi++;
      this.danneggia(s, st.danno * k);
      const d = Math.hypot(s.o.gx + 0.5 - u.x, s.o.gy + 0.5 - u.y) || 1;
      this.eventi.push({ tipo: 'scheggia', gx: u.x + ((s.o.gx + 0.5 - u.x) / d) * 0.4, gy: u.y + ((s.o.gy + 0.5 - u.y) / d) * 0.4, s });
    };
    // senza mura, all'attacco, si affronta l'esercito nemico che si ha attorno (COMBAT.campoAperto.ingaggio), non solo chi sbarra la strada
    // chi ha arretrato resta al suo posto: combatte solo chi gli viene addosso
    const ingaggio = !this.cerchia.length && this.schema?.fanti !== 'arretra' ? COMBAT.campoAperto.ingaggio : 2.5;
    // chi difende è uscito dalle mura: il computer gli manda addosso i fanti che ha vicino (USCITE.reazione)
    if (this.usciti && this.attaccoAuto && !this.sacco && this.campoUsciti[i] < USCITE.reazione.fanti) {
      this.segui(u, this.campoUsciti);
      return;
    }
    // chi difende ha arretrato a riprendere fiato (adatta): come fa lui con noi, non lo si insegue sotto i suoi arcieri
    if (o && !this.cerchia.length && !this.sacco && this.arretraDif !== undefined && this.campoDif[i] >= 1.2) return;
    if (this.campoDif[i] < (this.setup.campale && !o ? LONTANO : o ? ingaggio : 4)) {
      this.segui(u, this.campoDif);
      return;
    }
    const p = this.portaDavanti(u);
    if (p) {
      // al portone si sta fermi a dar di spada; chi è dietro aspetta il suo turno
      const px = p.o.gx + 0.5, py = p.o.gy + 0.5, d = Math.hypot(px - u.x, py - u.y), davanti = u.fermo ? 0.55 : 0.42;
      this.verso(u, px, py);
      u.fermo = d < (u.fermo ? 0.85 : 0.6) || vivi.some(v => v !== u && v.parte === 'att' && v.morto === undefined && Math.hypot(v.x - u.x, v.y - u.y) < davanti 
        && (v.x - u.x) * u.dx + (v.y - u.y) * u.dy > 0.85 * Math.hypot(v.x - u.x, v.y - u.y));
      if (!u.fermo) this.cammina(u, px, py);
      else if (d < 1.25) batti(p, 0.4);
      return;
    }
    const r = this.obbedisci(u, 'fanti');
    // le asce sfondano la porta; contro la pietra fanno poco
    if (r.porta) {
      // solo chi arriva al portone lo batte: gli altri aspettano dietro
      if (Math.hypot(r.porta.o.gx + 0.5 - u.x, r.porta.o.gy + 0.5 - u.y) < 1.15) batti(r.porta, 0.6);
      else this.cammina(u, r.porta.o.gx + 0.5, r.porta.o.gy + 0.5);
    }
    else if (r.arrivato && o?.s && Math.hypot(o.s.o.gx + 0.5 - u.x, o.s.o.gy + 0.5 - u.y) < 2) {
      this.verso(u, o.s.o.gx + 0.5, o.s.o.gy + 0.5);
      batti(o.s, o.s.o.kind === 'porta' ? 0.6 : 0.05);
    }
  }

  /** L'ariete va sotto la porta che gli è stata data e la batte; altrimenti segue l'ordine del gruppo. */
  private ariete(u: Unita): void {
    const s = this.ordini.catapulte?.s;
    const d = s ? Math.hypot(s.o.gx + 0.5 - u.x, s.o.gy + 0.5 - u.y) : 99;
    if (!s || s.giu || s.o.kind !== 'porta' || d > 1.7) {
      this.obbedisci(u, 'catapulte');
      return;
    }
    this.verso(u, s.o.gx + 0.5, s.o.gy + 0.5);
    // la porta è larga una tessera: batte un ariete alla volta, gli altri aspettano in coda e prendono il posto di chi cade
    const primo = this.unita.find(v => v !== u && v.ariete && v.parte === u.parte && v.morto === undefined && !v.rotta && Math.hypot(s.o.gx + 0.5 - v.x, s.o.gy + 0.5 - v.y) < Math.min(d, ARIETE.contatto + 0.6));
    if (primo) return;
    // fin contro il battente: avanza finché ci arriva, col muso dentro la tessera della porta (le torri lo fermano prima)
    if (d > ARIETE.contatto) {
      const v = this.vel(u) * DT, nx = u.x + u.dx * v, ny = u.y + u.dy * v;
      if (Math.floor(nx) === s.o.gx && Math.floor(ny) === s.o.gy) {
        [u.x, u.y] = [nx, ny];
        u.moto = true;
      } else if (this.sposta(u, u.dx * v, u.dy * v)) u.moto = true;
      if (u.moto && d > ARIETE.contatto + 0.6) return;
    }
    if (u.cd > 0) return;
    u.cd = ARIETE.ogni * (0.9 + this.rnd() * 0.2);
    u.colpo = 0;
    u.colpi++;
    this.danneggia(s, ARIETE.danno);
    this.eventi.push({ tipo: 'ariete', gx: (u.x + s.o.gx + 0.5) / 2, gy: (u.y + s.o.gy + 0.5) / 2, s });
  }

  /** Le tessere di campo coltivato fuori dalle mura, ancora da bruciare. */
  campi(): [number, number][] {
    const out: [number, number][] = [];
    for (const [k, g] of this.model.ground) {
      if (!CAMPO.has(g.sprite)) continue;
      const gx = Math.floor(k / 256) - 64, gy = (k % 256) - 64;
      if (fuori(gx, gy, 0) && this.libera(gx, gy)) out.push([gx, gy]);
    }
    return out;
  }

  /** Dà fuoco a una tessera di campo (la ritorsione di chi se ne va a mani vuote). */
  campiBruciati = 0;
  brucia(gx: number, gy: number): void {
    const k = tileKey(gx, gy), g = this.model.ground.get(k);
    if (!g || !CAMPO.has(g.sprite)) return;
    this.model.ground.set(k, { sprite: 'bruciato' });
    this.campiBruciati++;
    this.eventi.push({ tipo: 'campo', gx: gx + 0.5, gy: gy + 0.5 });
  }

  /** La distruzione totale (Setup.incendio): chi è entrato in città dà fuoco alle case che ha vicino, una alla volta. */
  private bruciato = 0;
  private incendia(): void {
    if (!this.setup.incendio || (this.bruciato -= 0.5) > 0) return;
    const dentro = this.vivi().filter(u => u.parte === 'att' && u.tipo === 'fante' && Math.max(Math.abs(u.x - C - 0.5), Math.abs(u.y - C - 0.5)) < RING_2);
    for (const u of dentro) {
      const s = this.strutture.find(x => !x.forte && !x.giu && x.max !== Infinity && Math.hypot(x.o.gx + x.o.size / 2 - u.x, x.o.gy + x.o.size / 2 - u.y) < INCENDIO.raggio + x.o.size / 2);
      if (!s) continue;
      this.danneggia(s, INCENDIO.danno);
      this.bruciato = INCENDIO.ogni;
      return;
    }
  }

  private catapulta(u: Unita): void {
    const gruppo = u.staccato ? 'staccato' : 'catapulte', s = this.ordini[gruppo]?.s;
    if (u.parte === 'att' && !u.ariete && this.mirino === 'unita' && (!s || s.giu)) return this.tiraAgliUomini(u);
    const x = s ? s.o.gx + s.o.size / 2 : 0, y = s ? s.o.gy + s.o.size / 2 : 0, d = s ? Math.hypot(x - u.x, y - u.y) : 99;
    // appena il bersaglio è a tiro si ferma e lancia
    if (!s || s.giu || d > STAT.catapulta.gittata || d < 2.5) {
      this.obbedisci(u, gruppo);
      return;
    }
    this.verso(u, x, y);
    if (u.cd > 0) return;
    u.cd = STAT.catapulta.ogni * (0.9 + this.rnd() * 0.2);
    u.colpo = 0;
    u.colpi++;
    const m = this.mira.get(u.id), k = m?.s === s ? m.k + 1 : 0;
    this.mira.set(u.id, { s, k });
    // il tiro sbagliato cade una o due tessere più in là, e può prendere qualcos'altro
    const centro = this.rnd() < Math.min(MIRA.max, MIRA.primo + MIRA.ogni * k), g = this.rnd() * 6.283, l = centro ? this.rnd() * 0.2 : s.o.size / 2 + 0.6 + this.rnd() * 1.2;
    this.proiettili.push({
      tipo: 'pietra', x0: u.x, y0: u.y, z0: 0.6, x1: x + Math.cos(g) * l, y1: y + Math.sin(g) * l, z1: s.forte ? 0.6 : 0.3,
      t: 0, durata: 1.5, danno: STAT.catapulta.danno, ...(centro ? { struttura: s } : {}),
    });
  }

  /**
   * Il trabucco tira agli uomini (Mirino 'unita'): al nemico a terra più vicino fra 2,5 tessere e la gittata, se no a chi sta
   * sui merli. Senza nessuno a tiro, contro le mura si avvicina (avvicinaTrabucchi); in campo aperto aspetta fermo.
   * La pietra cade giusta con probabilità PIETRE.centro, altrimenti una tessera o poco più in là; ferisce chi è entro il raggio.
   */
  private tiraAgliUomini(u: Unita): void {
    const g = STAT.catapulta.gittata;
    let b: Unita | undefined, bd = g, m: Unita | undefined, md = g;
    for (const v of this.unita) {
      if (v.parte === u.parte || v.morto !== undefined || v.via || v.rotta) continue;
      const d = Math.hypot(v.x - u.x, v.y - u.y);
      if (d < 2.5) continue;
      if (v.posto === undefined) { if (d < bd) [b, bd] = [v, d]; }
      else if (d < md) [m, md] = [v, d];
    }
    b ??= m;
    if (!b) return this.avvicinaTrabucchi(u);
    this.verso(u, b.x, b.y);
    if (u.cd > 0) return;
    u.cd = STAT.catapulta.ogni * (0.9 + this.rnd() * 0.2);
    u.colpo = 0;
    u.colpi++;
    const giusto = this.rnd() < PIETRE.centro, a = this.rnd() * 6.283, l = giusto ? this.rnd() * 0.3 : 0.8 + this.rnd() * 0.9;
    this.proiettili.push({ tipo: 'pietra', x0: u.x, y0: u.y, z0: 0.6, x1: b.x + Math.cos(a) * l, y1: b.y + Math.sin(a) * l, z1: b.posto !== undefined ? 0.6 : 0, t: 0, durata: 1.5, danno: PIETRE.danno, uomini: true });
  }

  /** Nessun nemico a tiro: guidati da chi gioca, contro le mura, i trabucchi vanno a tiro del nemico più vicino. */
  private avvicinaTrabucchi(u: Unita): void {
    if (!this.schema || !this.cerchia.length || this.setup.campale) return;
    if (this.ordini.catapulte && !this.obbedisci(u, 'catapulte').arrivato) return;
    // arrivato, e ancora nessuno a tiro: si cerca un altro nemico (non a ogni passo)
    if (this.t < this.cercaUomini) return;
    this.cercaUomini = this.t + 2;
    let b: Unita | undefined, bd = Infinity;
    for (const v of this.unita) {
      if (v.parte === u.parte || v.morto !== undefined || v.via || v.rotta) continue;
      const d = Math.hypot(v.x - u.x, v.y - u.y);
      if (d < bd) [b, bd] = [v, d];
    }
    if (!b) return;
    this.ordini.catapulte = { tipo: 'muovi', gx: Math.floor(b.x), gy: Math.floor(b.y), uomini: true, campo: new Float32Array(0), versione: -1 };
    this.traccia('catapulte');
    if (!this.ordini.catapulte.campo.length) delete this.ordini.catapulte;
  }
  /** quando i trabucchi senza nessuno a tiro cercano di nuovo (avvicinaTrabucchi) */
  private cercaUomini = 0;

  /** Dalla porta chiusa si versa olio bollente su chi la batte, finché c'è qualcuno sulle mura lì accanto. */
  private olioBollente(vivi: Unita[]): void {
    this.olio -= DT;
    if (this.olio > 0) return;
    this.olio = 3.5;
    for (const s of this.strutture) {
      if (s.o.kind !== 'porta' || s.giu) continue;
      const x = s.o.gx + 0.5, y = s.o.gy + 0.5;
      const sotto = vivi.filter(u => u.parte === 'att' && u.morto === undefined && Math.hypot(u.x - x, u.y - y) < 1.5).slice(0, 2);
      if (!sotto.length || !vivi.some(u => u.posto !== undefined && u.morto === undefined && Math.hypot(u.x - x, u.y - y) < 5)) continue;
      for (const u of sotto) this.ferisci(u, 7 * (u.ariete ? ARIETE.olio : 1));
      this.eventi.push({ tipo: 'olio', gx: sotto[0].x, gy: sotto[0].y, s });
    }
  }

  /** Gli omini della stessa parte non si sovrappongono. */
  private separa(vivi: Unita[]): void {
    const us = vivi.filter(u => u.posto === undefined && u.morto === undefined);
    for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) {
      const a = us[i], b = us[j], r = a.tipo === 'catapulta' && b.tipo === 'catapulta' ? 1.1 : a.tipo === 'catapulta' || b.tipo === 'catapulta' ? 0.7 : 0.34;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= r) continue;
      const k = ((r - d) / 2) * 0.35, ux = d > 0.001 ? dx / d : Math.cos(i), uy = d > 0.001 ? dy / d : Math.sin(i);
      // l'ariete non si lascia spostare: chi gli sta accanto prende tutta la spinta
      // (e così il trabucco fermo, senza ordini: chi gli passa accanto non lo sposta)
      const fa = !!a.ariete || (a.tipo === 'catapulta' && !this.ordini.catapulte), fb = !!b.ariete || (b.tipo === 'catapulta' && !this.ordini.catapulte);
      const ka = fa && !fb ? 0 : fb && !fa ? 2 : 1, kb = 2 - ka;
      if (ka) this.sposta(a, -ux * k * ka, -uy * k * ka);
      if (kb) this.sposta(b, ux * k * kb, uy * k * kb);
    }
  }

  private vola(): void {
    for (const p of this.proiettili) {
      p.t += DT;
      if (p.t < p.durata) continue;
      if (p.tipo === 'freccia') {
        // il messaggero al galoppo è un bersaglio difficile (SOCCORSO.frecce)
        if (p.bersaglio) this.ferisci(p.bersaglio, p.danno * (p.bersaglio.messo ? SOCCORSO.frecce : 1));
        if (p.verso?.posto !== undefined) p.verso.cd = Math.min(p.verso.cd + RIPARATI, STAT.arciere.ogni);
        continue;
      }
      this.eventi.push({ tipo: 'colpo', gx: p.x1, gy: p.y1, z: p.struttura || this.tiles.get(tileKey(Math.floor(p.x1), Math.floor(p.y1)))?.giu === false ? p.z1 : 0 });
      if (p.uomini) {
        // la pietra fra gli uomini: più sono stretti, più ne prende
        for (const v of this.unita) {
          if (v.parte === 'att' || v.morto !== undefined || v.via || Math.hypot(v.x - p.x1, v.y - p.y1) > PIETRE.raggio) continue;
          this.ferisci(v, p.danno * (v.posto !== undefined ? PIETRE.merli : 1) * (0.7 + this.rnd() * 0.6));
        }
        continue;
      }
      const s = p.struttura ?? this.tiles.get(tileKey(Math.floor(p.x1), Math.floor(p.y1)));
      if (s) this.danneggia(s, p.danno * (0.8 + this.rnd() * 0.4));
    }
    this.proiettili = this.proiettili.filter(p => p.t < p.durata);
  }

  private giudica(): void {
    const vivi = this.vivi().filter(u => !u.rotta), att = vivi.filter(u => u.parte === 'att' && u.tipo !== 'catapulta');
    this.sbandati = att.length ? 0 : this.sbandati + DT;
    const inPiazza = (u: Unita) => Math.max(Math.abs(u.x - C - 0.5), Math.abs(u.y - C - 0.5)) <= 3.2 && u.posto === undefined;
    const mia = att.filter(inPiazza).length, sua = vivi.filter(u => u.parte === 'dif' && inPiazza(u)).length;
    const tiene = mia >= 2 && mia > sua * 1.5;
    if (this.setup.campale) {
      // in campo aperto non si saccheggia: chi difende è sbaragliato quando nessuno dei suoi resta a combattere
      this.sgominati = vivi.some(u => u.parte === 'dif') ? 0 : this.sgominati + DT;
      if (this.sgominati > 2) this.fine = 'sbaragliati';
    } else if (this.vita) {
      const restano = vivi.filter(u => u.parte === 'dif').length;
      if (restano <= this.vita * (1 - CEDONO)) this.fine = 'conquista';
    } else if (this.sacco) this.saccheggia(tiene);
    else {
      this.presa = tiene ? this.presa + DT : Math.max(0, this.presa - DT);
      if (this.presa >= PRESA) {
        this.sacco = { parte: 0, ondata: 0, attesa: 0, tiene };
        this.eventi.push({ tipo: 'sacco', gx: C + 0.5, gy: C + 0.5 });
      }
    }
    if (this.fine) return;
    if (this.sbandati > 4) {
      this.fine = 'rotta';
      this.sganciati = this.sganciarsi(true);
    }
    else if (this.t >= DURATA) this.fine = this.bottino().parte > 0 ? 'bottino' : 'tramonto';
  }

  /**
   * La schermaglia: gli arcieri escono da dietro una casa verso le mura e vengono a tirare su chi saccheggia; i servi escono da
   * dietro un'altra e gli si buttano addosso. Sono uomini in più della guarnigione, presi alla difesa finale (schermaglia).
   */
  private sortite(): void {
    const att = this.vivi().filter(u => u.parte === 'att');
    const lontano = (x: number, y: number) => att.every(u => Math.hypot(u.x - x - 0.5, u.y - y - 0.5) > 3.5);
    // dietro la casa: le tessere libere dal suo lato lontano da chi guarda (gx o gy più piccoli), dove la casa le copre
    const dietro = (s: Struttura): [number, number][] => {
      const { gx, gy, size } = s.o, out: [number, number][] = [];
      for (let k = 0; k < size; k++) out.push([gx - 1, gy + k], [gx + k, gy - 1]);
      return out.filter(([x, y]) => this.libera(x, y) && Math.max(Math.abs(x - C), Math.abs(y - C)) < RING_2 && lontano(x, y));
    };
    const case_ = this.strutture.filter(s => !s.forte && !s.giu && s.o.kind !== 'palazzo' && Math.max(Math.abs(s.o.gx - C), Math.abs(s.o.gy - C)) < RING_2);
    const nascondigli = case_.map(s => ({ s, p: dietro(s) })).filter(n => n.p.length);
    // gli arcieri dalle case verso le mura (più lontane dalla piazza), i servi da qualunque casa
    const lontane = nascondigli.filter(n => Math.max(Math.abs(n.s.o.gx - C), Math.abs(n.s.o.gy - C)) >= 3);
    let n = 0;
    const esce = (tipo: Tipo, da: typeof nascondigli) => {
      if (!da.length) return;
      const { p } = da[Math.floor(this.rnd() * da.length)];
      for (let k = tipo === 'arciere' ? SCHERMAGLIA.arcieri : SCHERMAGLIA.fanti; k > 0; k--) {
        const [x, y] = p[Math.floor(this.rnd() * p.length)];
        const u = this.nuova('dif', tipo, x + 0.3 + this.rnd() * 0.4, y + 0.3 + this.rnd() * 0.4);
        u.sortita = true;
        n++;
      }
    };
    esce('arciere', lontane.length ? lontane : nascondigli);
    esce('fante', nascondigli);
    this.inizio.dif += n;
    this.difesa += n * this.per;
    if (n) this.eventi.push({ tipo: 'schermaglia', gx: C + 0.5, gy: C + 0.5 });
  }

  /**
   * Chi esce allo scoperto lontano dalla piazza non lo si lascia fare: 1-2 fanti, i più vicini, si staccano dal saccheggio e gli
   * danno la caccia, poi tornano al loro posto. Gli altri restano a tenere la piazza.
   */
  private cacciatori(): void {
    this.campiCaccia.clear();
    const vivi = this.vivi(), fanti = vivi.filter(u => u.parte === 'att' && u.tipo === 'fante' && !u.squadrone && !u.rotta);
    for (const u of fanti) {
      const b = u.caccia === undefined ? undefined : this.unita[u.caccia];
      if (b && (b.morto !== undefined || b.via || !this.sacco || this.vita)) u.caccia = undefined;
    }
    if (this.sacco && !this.vita) {
      const prede = vivi.filter(b => b.parte === 'dif' && b.sortita && !b.rotta && Math.max(Math.abs(b.x - C - 0.5), Math.abs(b.y - C - 0.5)) > CACCIA.oltre)
        .sort((a, b) => (a.tipo === 'arciere' ? 0 : 1) - (b.tipo === 'arciere' ? 0 : 1));
      for (const b of prede) {
        const liberi = fanti.filter(u => u.caccia === undefined);
        if (fanti.length - liberi.length >= CACCIA.max || liberi.length <= CACCIA.restano) break;
        if (fanti.some(u => u.caccia === b.id)) continue;
        const u = liberi.reduce((p, q) => (Math.hypot(p.x - b.x, p.y - b.y) <= Math.hypot(q.x - b.x, q.y - b.y) ? p : q));
        u.caccia = b.id;
        u.fermo = false;
      }
    }
    for (const u of fanti) if (u.caccia !== undefined) {
      const b = this.unita[u.caccia];
      this.campiCaccia.set(u.id, this.campo([cella(b.x, b.y)], false));
    }
  }

  /**
   * Le incursioni contro le macchine: a porta sfondata, se le catapulte tirano sulle case della città, 1-2 soldati della
   * guarnigione (i più vicini alla porta) escono a dar loro addosso. Chi guida le macchine contro le mura non rischia niente.
   */
  private incursioni(): void {
    const vivi = this.vivi(), macchine = vivi.filter(u => u.parte === 'att' && u.tipo === 'catapulta');
    const bersaglio = this.ordini.catapulte?.s, sullecase = !!bersaglio && !bersaglio.forte && !bersaglio.giu && macchine.length > 0;
    const usciti = vivi.filter(u => u.parte === 'dif' && u.incursione);
    if (!sullecase || this.vita) {
      for (const u of usciti) u.incursione = false;
      return;
    }
    this.incursa -= 0.5;
    const porte = this.strutture.filter(s => s.o.kind === 'porta' && s.giu);
    if (!usciti.length && porte.length && this.incursa <= 0) {
      const p = porte[0], px = p.o.gx + 0.5, py = p.o.gy + 0.5;
      const pronti = vivi.filter(u => u.parte === 'dif' && u.tipo === 'fante' && !u.squadrone && u.posto === undefined && !u.rotta && !u.sortita)
        .sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
      const n = INCURSIONE.uomini[0] + Math.floor(this.rnd() * (INCURSIONE.uomini[1] - INCURSIONE.uomini[0] + 1));
      for (const u of pronti.slice(0, n)) {
        u.incursione = true;
        u.fermo = false;
        usciti.push(u);
      }
      if (usciti.length) {
        this.incursa = INCURSIONE.ogni;
        this.eventi.push({ tipo: 'incursione', gx: px, gy: py });
      }
    }
    // la strada verso la macchina più vicina (a ciascuno la sua)
    for (const u of usciti) {
      const m = macchine.reduce((a, b) => (Math.hypot(a.x - u.x, a.y - u.y) <= Math.hypot(b.x - u.x, b.y - u.y) ? a : b));
      u.caccia = m.id;
      this.campiCaccia.set(u.id, this.campo([cella(m.x, m.y)], false));
    }
  }

  /** Le ondate del saccheggio: si prende solo finché la piazza è in mano. */
  private saccheggia(tiene: boolean): void {
    const k = this.sacco!;
    k.tiene = tiene;
    // il difensore guidato dal computer ci pensa durante la pausa, a seconda del coraggio e di quanto è debole chi saccheggia
    if (this.difesaAuto && k.ondata > 0 && k.ondata < ONDATE.length && k.attesa > 0 && k.attesa < PAUSA - 12 && this.disperazione() * this.coraggio > 1) {
      this.combatti();
      return;
    }
    if (k.ondata >= ONDATE.length) return;
    this.ricarica = Math.max(0, this.ricarica - DT);
    // il computer manda fuori i suoi ogni tanto, se gli assalitori sono pochi e finché non ha speso troppo della difesa finale;
    // contro tanti li tiene per il tutto per tutto, dove combattono con più furia
    if (this.difesaAuto && this.schermagliaPronta && this.disperazione() > POCHI && this.speso + this.costoSchermaglia() <= this.riserva() * SCHERMAGLIA.auto * this.coraggio && this.rnd() < (DT / 6) * this.coraggio) this.schermaglia();
    if (k.attesa > 0) {
      k.attesa -= DT;
      return;
    }
    if (!tiene) return;
    const meta = ONDATE.slice(0, k.ondata + 1).reduce((x, y) => x + y, 0);
    k.parte = Math.min(meta, k.parte + (ONDATE[k.ondata] / ONDATA) * DT);
    if (k.parte < meta - 1e-9) return;
    k.ondata++;
    k.attesa = k.ondata < ONDATE.length ? PAUSA : 0;
    this.eventi.push({ tipo: 'ondata', gx: C + 0.5, gy: C + 0.5 });
  }

  get vinta(): boolean {
    return this.fine === 'bottino' || this.fine === 'conquista' || this.fine === 'resa';
  }

  /** Il bottino portato a casa, a battaglia finita. */
  preso(): { parte: number; scudi: number; grano: number } {
    const vivi = this.setup.soldati - this.conti().caduti;
    return this.valore(this.fine === 'conquista' ? 1 : this.fine === 'bottino' || this.fine === 'resa' ? (this.sacco?.parte ?? 0) : 0, vivi);
  }

  /** Le perdite di una parte, a battaglia finita almeno quelle di PERDITE. */
  private almeno(caduti: number, uccisi: number, uomini: number, sale: number): number {
    if (!this.fine) return caduti;
    // la sorte dipende dal seme, senza consumare numeri: i conti si chiedono più volte
    const x = Math.sin(((this.setup.seme ?? 1) % 100003) * 12.9898 + sale) * 43758.5453, k = 1 + PERDITE.sorte * (2 * (x - Math.floor(x)) - 1);
    return Math.max(caduti, Math.min(Math.floor(uomini * PERDITE.tetto), Math.round(uccisi * PERDITE.scambio * k)));
  }

  /** I conti della battaglia, in soldati. */
  /** La parte dei caduti di chi difende che erano servi in armi (Setup.popolo), da 0 a 1. */
  quotaPopolani(): number {
    const morti = this.unita.filter(u => u.parte === 'dif' && u.morto !== undefined && !u.messo && !u.soccorso);
    return morti.length ? morti.filter(u => u.popolano).length / morti.length : 0;
  }

  conti(): { caduti: number; nemici: number; catapulte: number; case: number; brecce: number } {
    const att = this.unita.filter(u => u.parte === 'att' && u.tipo !== 'catapulta' && u.morto === undefined).length;
    // il messaggero e il soccorso dei borghi non sono del feudo: i loro caduti li conta soccorsoPerso
    const dif = this.unita.filter(u => u.parte === 'dif' && u.morto === undefined && !u.messo && !u.soccorso).length;
    const caduti = Math.round(this.setup.soldati * (1 - att / Math.max(1, this.inizio.att)));
    const nemici = Math.round(this.difesa * (1 - dif / Math.max(1, this.inizio.dif)));
    return {
      caduti: this.almeno(caduti, nemici, this.setup.soldati, 1),
      nemici: this.cerchia.length ? nemici : this.almeno(nemici, caduti, this.difesa, 2),
      catapulte: this.setup.catapulte + (this.setup.arieti ?? 0) - this.di('catapulte').length,
      case: this.strutture.filter(s => s.giu && !s.forte).length,
      brecce: this.strutture.filter(s => s.giu && s.forte).length,
    };
  }
}

/** Probabilità di vittoria secondo le regole di oggi (spade-castelli/rules.ts: defenseOf e fight). */
export function probabilitaRegole(s: Setup): number {
  const m = Math.max(0, s.mura - s.catapulte / 2);
  const dif = (s.difensori + Math.floor(s.servi * 0.1) + 40 * m) * (1 + 0.5 * m);
  let k = 0;
  for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) if (s.soldati * (0.7 + (0.6 * (i + 0.5)) / 60) > dif * (0.7 + (0.6 * (j + 0.5)) / 60)) k++;
  return k / 3600;
}

/** Comandanti automatici, per la taratura e le schermate. */
export const COMANDANTI: Record<string, (a: Assalto) => void> = {
  /**
   * Il nemico di chi difende: come l'accorto, ma col suo carattere (ardire). Il timoroso se ne va appena la difesa si fa sentire,
   * l'ardito resta fino in fondo e poi assalta il fortino; le schermaglie lo spaventano, perché crescono i difensori in campo.
   */
  nemico(a) {
    // senza più macchine, o fermo senza che succeda niente: se ne va (STALLO)
    if (a.stallo) return a.ritirata();
    apri(a, portaVicina(a), true, true);
    const k = a.sacco;
    if (!k || a.vita || a.fine) return;
    if (a.assaltabile) {
      if (a.disperazione() < 0.5 + a.ardire * 0.5) a.combatti(true);
      else a.ritirata();
    } else if (k.ondata > 0 && a.disperazione() > 0.45 + a.ardire * 0.6) a.ritirata();
  },
  /** come l'accorto, ma resta finché non ha preso tutto, e poi assalta il fortino */
  avido(a) {
    apri(a, portaVicina(a), true);
    if (a.assaltabile) a.combatti(true);
  },
  /** preme solo "All'assalto!" */
  pigro(a) {
    if (a.t < 0.1) a.assaltoGenerale();
    parti(a);
  },
  /** tutti al palazzo, subito */
  avventato(a) {
    if (a.t < 0.1) for (const g of ['fanti', 'arcieri', 'catapulte'] as const) a.ordina(g, C + 2, C + 3);
  },
  /** la porta con le catapulte, tutti fuori tiro ad aspettare; poi dentro tutti insieme */
  paziente(a) {
    apri(a, portaVicina(a), false);
    parti(a);
  },
  /** lo stesso, ma gli arcieri coprono l'entrata dei fanti e li seguono solo dopo */
  accorto(a) {
    apri(a, portaVicina(a), true);
    parti(a);
  },
  /** come l'accorto, da una breccia nel muro a destra della porta */
  breccia(a) {
    apri(a, a.strutturaA(16, C + RING_2), true);
    parti(a);
  },
};

/** Presa un'ondata, chi non è abbastanza forte torna a casa prima che il difensore tenti il tutto per tutto. */
function parti(a: Assalto): void {
  const k = a.sacco;
  if (k && !a.vita && k.ondata > 0 && (k.ondata >= ONDATE.length || a.disperazione() > 0.75)) a.ritirata();
}

export const portaVicina = (a: Assalto) => a.strutture.filter(s => s.o.kind === 'porta').sort((x, y) => y.o.gy - x.o.gy)[0] as Struttura | undefined;

/**
 * `merli` (il nemico di chi gioca e difende): con le macchine, gli arcieri non aspettano fuori tiro ma vanno sotto il pezzo
 * di mura battuto, a tirare sugli arcieri dei merli (Assalto.tiroArcieri), a sostegno delle macchine.
 */
export function apri(a: Assalto, s: Struttura | undefined, coprono: boolean, merli = false): void {
  const torri = suTorri(a, s);
  // senza mura i difensori escono incontro: li si aspetta in ordine, con gli arcieri dietro
  if (!s && coprono && a.t < 15) return;
  const vai = (g: Gruppo, x: number, y: number) => {
    if (a.ordini[g]?.gx !== x || a.ordini[g]?.gy !== y) a.ordina(g, x, y);
  };
  const macchine = a.setup.catapulte + (a.setup.arieti ?? 0);
  if (!s || !macchine) {
    // senza macchine la porta la aprono i fanti, sotto la copertura degli arcieri
    if (s && !s.giu) for (const g of ['fanti', 'arcieri'] as const) vai(g, s.o.gx, s.o.gy);
  } else if (a.t < 0.1 && !torri) vai('catapulte', s.o.gx, s.o.gy);
  if (s && !s.giu) {
    if (!macchine) return;
    vai('fanti', s.o.gx, 30);
    if (merli && a.strutture.some(x => x.giro >= 0)) {
      a.tiroArcieri = true;
      vai('arcieri', s.o.gx, s.o.gy);
    } else if (coprono && s.hp < s.max * 0.2) vai('arcieri', s.o.gx, s.o.gy);
    else vai('arcieri', s.o.gx, 31);
    return;
  }
  vai('fanti', C + 2, C + 3);
  const entrati = a.di('fanti').filter(u => u.y < C + RING_2 - 1).length >= a.di('fanti').length * 0.6;
  if (!coprono || entrati || !s) vai('arcieri', C + 2, coprono ? C + 5 : C + 3);
}

/** Le torri di guardia che il trabucco non raggiunge (suTorri), per battaglia: non si riprova a ogni passo. */
const lontane = new WeakMap<Assalto, Set<Struttura>>();
/** Per battaglia: se il computer che assale manda un trabucco da solo contro le torri di guardia (staccaTrabucco). */
const staccare = new WeakMap<Assalto, boolean>();
/** Le battaglie in cui un trabucco è già stato staccato: se torna col gruppo, o cade, non se ne stacca un altro. */
const tornati = new WeakSet<Assalto>();

/**
 * Con quanti mezzi d'assedio (trabucchi e arieti) il computer che assale stacca un trabucco contro le torri di guardia, prima
 * della porta: con tre o più sempre, con due una volta su due (`meta`), con uno mai: tutto va sulla porta.
 */
export const STACCO_TORRI = { sempre: 3, meta: 2 };

/** Il computer che assale stacca un trabucco contro le torri? Deciso una volta per battaglia, dal seme (non tocca la sorte). */
function staccaTrabucco(a: Assalto): boolean {
  const gia = staccare.get(a);
  if (gia !== undefined) return gia;
  const mezzi = a.setup.catapulte + (a.setup.arieti ?? 0);
  const si = a.vedette.length > 0 && a.setup.catapulte > 0
    && (mezzi >= STACCO_TORRI.sempre || (mezzi >= STACCO_TORRI.meta && hash(a.setup.seme ?? 1, 41, 7, 3) < 0.5));
  staccare.set(a, si);
  return si;
}

/**
 * Il trabucco del computer che assale e le torri di guardia (con la loro vedetta: Assalto.vedette). Finché la porta `s` è in
 * piedi il grosso dei trabucchi la batte, e contro le torri va al più un trabucco staccato (staccaTrabucco, Unita.staccato),
 * dalla torre più vicina, finché ce ne sono; poi torna col gruppo. Caduta la porta (o senza porta da battere) tutti i trabucchi
 * buttano giù le torri rimaste, una alla volta, dalla più vicina. true finché il gruppo mira a una torre.
 * (Provato il 2026-12-21: abbattendole tutte prima della porta, con tre torri la porta non cadeva più prima del tramonto.)
 * (2026-12-23, chi gioca: con più di un mezzo d'assedio uno contro le torri, al 50% con due, sempre con tre.)
 */
function suTorri(a: Assalto, s: Struttura | undefined): boolean {
  const no = lontane.get(a) ?? new Set<Struttura>();
  lontane.set(a, no);
  const guardia = (x?: Struttura) => !!x?.o.sprite.startsWith('torre-guardia');
  const inPiedi = () => a.vedette.map(u => u.vedetta!).filter(t => !t.giu && !no.has(t));
  const vicine = (us: Unita[]) => {
    const cx = us.reduce((k, u) => k + u.x, 0) / us.length, cy = us.reduce((k, u) => k + u.y, 0) / us.length;
    return inPiedi().sort((p, q) => Math.hypot(p.o.gx - cx, p.o.gy - cy) - Math.hypot(q.o.gx - cx, q.o.gy - cy));
  };
  const libero = !s || s.giu;
  // il trabucco staccato: sceglie chi va (il più vicino alle torri), poi una torre dopo l'altra; finite, torna col gruppo
  if (!libero && staccaTrabucco(a)) {
    let solo = a.di('staccato');
    const grosso = a.di('catapulte').filter(u => !u.ariete);
    if (!solo.length && grosso.length && a.di('catapulte').length > 1 && !tornati.has(a)) {
      const t = vicine(grosso)[0];
      if (t) {
        const u = grosso.reduce((p, q) => (Math.hypot(p.x - t.o.gx, p.y - t.o.gy) <= Math.hypot(q.x - t.o.gx, q.y - t.o.gy) ? p : q));
        u.staccato = true;
        tornati.add(a);
        u.slot = undefined;
        solo = [u];
        // il gruppo perde un trabucco: si ricalcolano i posti
        if (a.ordini.catapulte) a.ordina('catapulte', a.ordini.catapulte.gx, a.ordini.catapulte.gy);
      }
    }
    if (solo.length) {
      const ora = a.ordini.staccato?.s;
      if (!(ora && !ora.giu && guardia(ora))) {
        let preso = false;
        for (const t of vicine(solo)) {
          if ((preso = a.ordina('staccato', t.o.gx, t.o.gy))) break;
          no.add(t);
        }
        if (!preso) {
          // nessuna torre (più) a tiro: torna col gruppo, sulla porta
          for (const u of solo) [u.staccato, u.slot] = [undefined, undefined];
          delete a.ordini.staccato;
          if (s && a.t >= 0.1) a.ordina('catapulte', s.o.gx, s.o.gy);
        }
      }
    }
    return false;
  }
  // caduta la porta: lo staccato torna col gruppo, e il gruppo va sulle torri rimaste
  for (const u of a.di('staccato')) [u.staccato, u.slot] = [undefined, undefined];
  delete a.ordini.staccato;
  if (!libero) return false;
  const cat = a.di('catapulte').filter(u => !u.ariete);
  if (!cat.length) return false;
  const ora = a.ordini.catapulte?.s;
  if (ora && !ora.giu && guardia(ora)) return true;
  for (const t of vicine(cat)) {
    if (a.ordina('catapulte', t.o.gx, t.o.gy)) return true;
    no.add(t);
  }
  return false;
}

export { hash };

/** Le costanti regolabili dalle Impostazioni (src/impostazioni/registro.ts): si cambiano qui sotto, senza toccare le altre. */
export const REGOLABILI = {
  get DURATA() { return DURATA; },
  set DURATA(v: number) { DURATA = v; },
  get PRESA() { return PRESA; },
  set PRESA(v: number) { PRESA = v; },
  get ONDATA() { return ONDATA; },
  set ONDATA(v: number) { ONDATA = v; },
  get PAUSA() { return PAUSA; },
  set PAUSA(v: number) { PAUSA = v; },
  get ARCIERI_GUERRA() { return ARCIERI_GUERRA; },
  set ARCIERI_GUERRA(v: number) { ARCIERI_GUERRA = v; },
  get POCHI() { return POCHI; },
  set POCHI(v: number) { POCHI = v; },
  get DIETRO() { return DIETRO; },
  set DIETRO(v: number) { DIETRO = v; },
  get RINCARO() { return RINCARO; },
  set RINCARO(v: number) { RINCARO = v; },
  get RACCOLTO() { return RACCOLTO; },
  set RACCOLTO(v: number) { RACCOLTO = v; },
};
