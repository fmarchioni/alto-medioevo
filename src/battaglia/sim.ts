/**
 * Prototipo dell'assalto a una città: la simulazione (pura, senza DOM, col caso seminato).
 * Coordinate di griglia della vista moderna (src/ui/citta/layout.ts); tempi in secondi, distanze in tessere.
 * Ogni omino vale `per` soldati. La pagina è tools/assalto.html, la taratura tools/assalto/taratura.test.ts.
 */
import { C, cityModel, hash, isWater, RING_2, tileKey, type CityExtra, type CityModel, type CityObject } from '../ui/citta/layout';
import type { Player } from '../domain/types';

export type Gruppo = 'arcieri' | 'fanti' | 'catapulte';

/** Soldati per omino: una battaglia ha al più 36 omini per parte (contando la milizia di chi difende), e ognuno vale almeno 5 uomini. */
export const perOmino = (soldati: number, difesa: number) => Math.max(5, Math.ceil(Math.max(soldati, difesa) / 36));

/** Gli omini di chi assale, fra fanti e arcieri (chi c'è ha almeno un omino). */
export function divisione(n: number, soldati: number, arcieri: number): { fanti: number; arcieri: number } {
  const q = (n * arcieri) / Math.max(1, soldati);
  const arc = arcieri <= 0 ? 0 : arcieri >= soldati ? n : Math.max(1, Math.min(n - 1, Math.round(q)));
  return { fanti: n - arc, arcieri: arc };
}

/** La milizia dei popolani: prende le armi solo se il feudo non ha soldati (il mercante senza milizia). */
export const miliziaDi = (difensori: number, servi: number) => (difensori > 0 ? 0 : Math.floor(servi * 0.1));

/**
 * La schiera di chi assale in una guerra fra signori, come sarà sul campo: fanti, arcieri (il 45% dei soldati) e trabucchi.
 * La usa anche la città, per far uscire dalla caserma la colonna che parte per la guerra.
 */
export function schieraGuerra(soldati: number, difensori: number, servi: number, trabucchi: number): { fanti: number; arcieri: number; trabucchi: number } {
  const per = perOmino(soldati, difensori + miliziaDi(difensori, servi));
  const n = Math.max(soldati > 0 ? 1 : 0, Math.round(soldati / per));
  return { ...divisione(n, soldati, soldati * 0.45), trabucchi };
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
  /** rango medio dei soldati di ciascuna parte (RANGHI: 0 recluta, 1 medio, 2 veterano; anche fra due); se manca, medio */
  rango?: { att?: number; dif?: number };
  /** nel gioco: la città vera del signore assalito (il suo feudo e cityExtra); se manca, una città di prova coi mercati e gli opifici pieni */
  citta?: { signore: Player; extra: CityExtra };
  /**
   * La battaglia in campo aperto (i briganti, tools/briganti.html): chi difende esce dalle mura e si schiera davanti alla porta coi
   * suoi `difensori` (una parte arcieri, `arcieri`) e `milizia` servi armati alla meglio; chi assale gli viene incontro dal bosco.
   * Niente saccheggio né resa: vince chi resta in campo.
   */
  campale?: { milizia: number; arcieri?: number };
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
  /** sceso dalle mura durante il saccheggio: va a tirare su chi saccheggia */
  sortita?: boolean;
  /** assalitore staccato dal saccheggio per dare la caccia a uno di quelli della sortita (il suo id) */
  caccia?: number;
  /** difensore uscito dalla porta sfondata contro le macchine che tirano sulle case (incursioni) */
  incursione?: boolean;
  ozio: number;
  /** a cavallo (le fazioni): più veloce e più forte, e il primo colpo è una carica */
  cavallo?: boolean;
  /** l'ariete (nel gruppo delle catapulte): batte le porte da sotto */
  ariete?: boolean;
  /** l'atlante con cui disegnarlo, se non quello del suo tipo (Setup.aspetto) */
  aspetto?: string;
  morto?: number;
  /** il suo gruppo è in rotta: scappa e non obbedisce più */
  rotta?: boolean;
  /** fuori dalla battaglia: tornato al campo, o chiuso nel palazzo */
  via?: boolean;
  slot?: [number, number];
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
}

export interface Ordine {
  tipo: 'muovi' | 'attacca';
  gx: number;
  gy: number;
  s?: Struttura;
  /** dato da solo, al via: caduta la porta, gli arcieri seguono i fanti */
  auto?: boolean;
  campo: Float32Array;
  versione: number;
}

export type Fine = 'bottino' | 'conquista' | 'rotta' | 'tramonto' | 'ritirata' | 'resa' | 'sbaragliati';
export type Evento = { tipo: 'crollo' | 'colpo' | 'scheggia' | 'incendio' | 'olio' | 'ariete' | 'campo' | 'rotta' | 'sacco' | 'ondata' | 'vita' | 'schermaglia' | 'incursione'; gx: number; gy: number; s?: Struttura; chi?: Gruppo | 'difensori'; z?: number };

export const DURATA = 300;
/** secondi da tenere la piazza del palazzo per cominciare il saccheggio */
export const PRESA = 8;
/** il saccheggio va a ondate: la parte del bottino di ciascuna, quanto dura, e la pausa prima della prossima (secondi) */
export const ONDATE = [0.4, 0.35, 0.25], ONDATA = 10, PAUSA = 35;
/**
 * La schermaglia, comandata dal difensore durante il saccheggio: escono da dietro le case `arcieri` arcieri e `fanti` soldati
 * (omini), ma la difesa del tutto per tutto ne perde `costo` (parte di quella che uscirebbe adesso, almeno `minimo` omini).
 * Una ogni `ricarica` secondi. Il computer ne usa al più `auto` della sua riserva.
 */
export const SCHERMAGLIA = { arcieri: 2, fanti: 2, costo: 0.1, minimo: 2, ricarica: 8, auto: 0.4 };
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
const POCHI = 0.6;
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
/**
 * Il rango dei soldati: un valore medio per esercito, da 0 (reclute) a 2 (veterani), che cambia il danno e la resistenza di
 * fanti e arcieri (non delle milizie né delle macchine). forzaRango dà quanto vale l'esercito: ×0,85 le reclute, ×1 i medi,
 * ×1,2 i veterani; metà va nel danno e metà nella resistenza (la radice a ciascuno), così il valore non si moltiplica due volte.
 * Alla pari i veterani vincono spesso, ma non rovesciano un esercito più numeroso (prova del 2026-12-05).
 */
export const RANGHI = ['recluta', 'medio', 'veterano'] as const;
export const forzaRango = (r: number): number => (r <= 1 ? 0.85 + 0.15 * Math.max(0, r) : 1 + 0.2 * (Math.min(2, r) - 1));
export const nomeRango = (r: number): string => RANGHI[Math.max(0, Math.min(2, Math.round(r)))];
/**
 * Come cambia il rango nel gioco. Arruolare fa la media pesata (100 veterani e 100 reclute danno un esercito medio). Dopo una
 * battaglia il guerriero sale di `sale` qualunque sia l'esito; il mercante solo se ha difeso con successo, e non oltre
 * `tettoMercante` (resta recluta o medio). Le perdite oltre `perdite` lo fanno calare di `calo` per ogni parte perduta: i
 * veterani muoiono.
 */
export const RANGO = { sale: 0.34, tettoMercante: 1, perdite: 0.4, calo: 0.8 };
export function rangoArruolando(rango: number, soldati: number, nuovi: number, rangoNuovi = 0): number {
  return soldati + nuovi > 0 ? (rango * soldati + rangoNuovi * nuovi) / (soldati + nuovi) : rangoNuovi;
}
export function rangoDopo(rango: number, vocazione: 'guerriero' | 'mercante', difesaRiuscita: boolean, perdite: number): number {
  const tetto = vocazione === 'guerriero' ? 2 : Math.max(rango, RANGO.tettoMercante);
  const sale = vocazione === 'guerriero' || difesaRiuscita ? RANGO.sale : 0;
  return Math.max(0, Math.min(tetto, rango + sale) - RANGO.calo * Math.max(0, perdite - RANGO.perdite));
}
/** gli arcieri sulle mura tirano più lontano e sono riparati dai merli */
const GITTATA_MURA = 6.4, COPERTI = 0.27, SCOPERTI = 0.45, DA_VICINO = 0.65;
/**
 * Chi difende tira anche oltre la gittata, a chiunque assalta (macchine comprese): la mira cala fino a `mira` a `gittata` tessere.
 * Le frecce fanno alle macchine `macchine` del danno (i serventi si riparano dietro il legno).
 */
const LUNGA = { gittata: 8.5, mira: 0.08, macchine: 0.5 };
/** l'arciere raggiunto dal nemico non tira più: si difende col coltello, e ogni colpo gli fa più male */
const CORPO = 0.95, COLTELLO = 1.2, INDIFESO = 1.4;
/** chi è sui merli sotto tiro si ripara: ogni freccia gli ritarda il colpo (secondi); lo scudo dei fanti para parte delle frecce */
const RIPARATI = 0.5, SCUDO = 0.6;
/** un gruppo che perde questa parte dei suoi uomini va in rotta */
export const ROTTA = { att: 0.4, dif: 0.45 };
/** con la piazza in mano si resiste di più */
const ROTTA_SACCO = 0.5;
/** la catapulta aggiusta il tiro: parte imprecisa e migliora insistendo sullo stesso bersaglio */
const MIRA = { primo: 0.35, ogni: 0.1, max: 0.75 };
/** le catapulte non entrano in città */
/** fuori dalle mura, almeno `m` tessere oltre la cerchia (le macchine ne stanno una; l'ariete va fin sotto la porta, 0) */
const fuori = (gx: number, gy: number, m = 1) => Math.max(Math.abs(gx - C), Math.abs(gy - C)) > RING_2 + m;
/** chi sta proprio sotto le mura prende anche i sassi */
const SASSI = 1.6;
const HP_MURA: Record<string, number> = { mura: 650, torre: 900, porta: 900 };

/** chi difende casa sua resiste di più: la manopola della difficoltà */
const TENACIA = 1.15;
/**
 * A cavallo: velocità, resistenza e danno in più (per fanti e arcieri), e la carica: il primo colpo in mischia vale `carica` volte.
 * L'ariete: lento, robusto, coperto (le frecce gli fanno `frecce` del danno, l'olio bollente `olio`), batte la porta da sotto
 * ogni `ogni` secondi, arrivato a `contatto` tessere dal centro della porta (contro il battente, dentro la sua tessera); la porta ha 900 punti.
 * Nella calca non si sposta: sono i fanti a fargli largo.
 */
export const CAVALLO = { vel: 1.8, hp: { fante: 1.6, arciere: 1.3 } as Record<string, number>, danno: 1.25, carica: 2.2 };
export const ARIETE = { hp: 160, vel: 0.5, danno: 70, ogni: 3, frecce: 0.15, olio: 0.5, contatto: 0.35 };
/** di quante tessere gli arcieri mandati coi fanti verso lo stesso punto si fermano dietro di loro (Assalto.dietro) */
export const DIETRO = 2.5;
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
export const RINCARO = 0.03;
/** il raccolto perso di una zolla di campo bruciata */
export const RACCOLTO = 80;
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
  unita: Unita[] = [];
  proiettili: Proiettile[] = [];
  ordini: Partial<Record<Gruppo, Ordine>> = {};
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
  /** in campo aperto: da quanti secondi nessuno di chi difende combatte più */
  private sgominati = 0;
  /** la resa chiesta, in attesa della risposta: la battaglia è ferma */
  resa: { t: number } | null = null;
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
  /** omini già tolti alla difesa finale dalle schermaglie, secondi alla prossima, e quante ce ne sono state */
  private speso = 0;
  ricarica = 0;
  schermaglie = 0;
  private campiCaccia = new Map<number, Float32Array>();
  private incursa = 0;
  private prossimo = 0;
  private olio = 2;
  private resto = 0;

  constructor(readonly setup: Setup) {
    this.seme = (setup.seme ?? 1) >>> 0;
    const p = { feudo: setup.feudo ?? 0, servi: setup.servi, acri: setup.acri ?? 500, mercato: 9, opificio: 4, palazzo: 4, granai: 2 };
    this.model = setup.citta
      ? cityModel(setup.citta.signore, { ...setup.citta.extra, stagione: 'estate', mura: setup.mura, soldati: setup.difensori })
      : cityModel(p as unknown as Parameters<typeof cityModel>[0], { stagione: 'estate', mura: setup.mura, soldati: setup.difensori });
    const giro = this.giroMura();
    for (const o of this.model.objects) {
      if (o.size < 1 || o.kind === 'vigna') continue;
      const forte = o.kind === 'mura' || o.kind === 'torre' || o.kind === 'porta';
      const max = forte ? HP_MURA[o.kind] : o.kind === 'palazzo' ? Infinity : 300;
      const s: Struttura = { o, hp: max, max, forte, giu: false, giro: o.id.startsWith('mura-1-') ? giro.indexOf(tileKey(o.gx, o.gy)) : -1, colpita: 9 };
      this.strutture.push(s);
      if (s.giro >= 0) this.cerchia[s.giro] = s;
      for (let a = 0; a < o.size; a++) for (let b = 0; b < o.size; b++) this.tiles.set(tileKey(o.gx + a, o.gy + b), s);
    }
    // i popolani prendono le armi solo se il feudo non ha soldati (il mercante senza milizia): altrimenti intralciano
    const milizia = setup.campale ? Math.max(0, Math.round(setup.campale.milizia)) : miliziaDi(setup.difensori, setup.servi);
    this.difesa = setup.difensori || milizia;
    this.per = perOmino(setup.soldati, setup.difensori + milizia);
    const n = (k: number) => Math.max(k > 0 ? 1 : 0, Math.round(k / this.per));
    this.inizio = { att: n(setup.soldati), dif: n(this.difesa) };
    this.schiera(this.inizio.att, setup.catapulte);
    this.fazione();
    if (setup.campale) this.schieraCampo(n(setup.difensori), n(milizia));
    else this.guarnigione(n(setup.difensori), n(milizia));
    this.aggiorna();
    this.coraggio = 0.8 + 0.4 * hash(this.seme, 7, 7);
    this.ardire = hash(this.seme, 9, 9);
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

  /** il rango cambia danno e resistenza dei soldati */
  private forza(parte: Parte, tipo: Tipo): number {
    return tipo === 'arciere' || tipo === 'fante' ? Math.sqrt(forzaRango(this.setup.rango?.[parte] ?? 1)) : 1;
  }

  private nuova(parte: Parte, tipo: Tipo, x: number, y: number): Unita {
    const hp = STAT[tipo].hp * (parte === 'dif' ? TENACIA : 1) * this.forza(parte, tipo);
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
    fila('fante', fan, y, 10, 0.6);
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
    // metà degli uomini sulle mura (senza mura tutti a terra), i più dal lato del nemico
    const mura = this.cerchia.length ? Math.round(n * 0.5) : 0;
    const fronte = 2 * RING_2;
    for (let i = 0; i < mura; i++) {
      const suFronte = i % 4 !== 3;
      const k = suFronte ? 1 + Math.floor(((i + 0.5) / mura) * (fronte - 1)) : fronte + Math.floor(this.rnd() * (this.cerchia.length - fronte));
      const s = this.cerchia[k];
      const u = this.nuova('dif', 'arciere', s.o.gx + 0.5, s.o.gy + 0.5);
      u.posto = k;
    }
    const libere: [number, number][] = [];
    for (let gx = 5; gx < 20; gx++) for (let gy = 14; gy < 20; gy++) if (this.libera(gx, gy)) libere.push([gx, gy]);
    if (!libere.length) libere.push([14, 18]);
    const aTerra = (tipo: Tipo) => {
      const l = libere[Math.floor(this.rnd() * libere.length)];
      this.nuova('dif', tipo, l[0] + 0.3 + this.rnd() * 0.4, l[1] + 0.3 + this.rnd() * 0.4);
    };
    for (let i = mura; i < n; i++) aTerra('fante');
    for (let i = 0; i < milizia; i++) aTerra('milizia');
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

  /** La porta ancora chiusa: chi assale la mette nel conto della strada (va sfondata). */
  private portaChiusa(gx: number, gy: number): Struttura | undefined {
    const s = this.tiles.get(tileKey(gx, gy));
    return s && s.o.kind === 'porta' && !s.giu ? s : undefined;
  }

  /** Distanza di cammino da ogni tessera alla meta più vicina. `porte`: le porte chiuse si contano sfondabili. */
  private campo(mete: number[], porte: boolean, out = new Float32Array(W * H), soloFuori: boolean | number = false): Float32Array {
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
          const j = cella(nx, ny), d = Math.round((out[i] + (dx && dy ? 1.4 : 1) + (porta ? 14 : 0)) * 10) / 10;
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
    // le vie di fuga: il campo per chi assale, il palazzo per chi difende
    if (vivi.some(u => u.rotta)) {
      this.campo(Array.from({ length: 13 }, (_, i) => cella(5 + i, Y1)), false, this.campoFuga);
      const pal = this.strutture.find(s => s.o.kind === 'palazzo');
      this.campo(pal ? Array.from({ length: pal.o.size ** 2 }, (_, i) => cella(pal.o.gx + (i % pal.o.size), pal.o.gy + Math.floor(i / pal.o.size))) : [cella(C, C)], false, this.campoRifugio);
    }
  }

  vivi(): Unita[] {
    return this.unita.filter(u => u.morto === undefined && !u.via);
  }

  di(g: Gruppo): Unita[] {
    const tipo = g === 'arcieri' ? 'arciere' : g === 'fanti' ? 'fante' : 'catapulta';
    return this.unita.filter(u => u.parte === 'att' && u.tipo === tipo && u.morto === undefined && !u.rotta);
  }

  // ------------------------------------------------------------ comandi

  /** Ordine a un gruppo: su mura, torri, porte e case si attacca, altrove si va. */
  ordina(g: Gruppo, gx: number, gy: number): boolean {
    if (!dentro(gx, gy) || isWater(gx)) return false;
    const st = this.tiles.get(tileKey(gx, gy));
    const s = st && !st.giu && st.max !== Infinity && !(g === 'fanti' && !st.forte) && !(g === 'arcieri' && !st.forte) ? st : undefined;
    const us = this.di(g);
    if (!us.length) return false;
    this.ordini[g] = { tipo: s ? 'attacca' : 'muovi', gx, gy, ...(s ? { s } : {}), campo: new Float32Array(0), versione: -1 };
    this.traccia(g);
    // fuori portata per le macchine, che non entrano in città
    if (g === 'catapulte' && !this.ordini[g]!.campo.length) {
      delete this.ordini[g];
      return false;
    }
    return true;
  }

  /** Dove si mette il gruppo (un posto a testa) e la strada per arrivarci. */
  private traccia(g: Gruppo): void {
    const o = this.ordini[g]!, us = this.di(g);
    o.versione = this.versione;
    if (!us.length) return;
    const cx = us.reduce((k, u) => k + u.x, 0) / us.length, cy = us.reduce((k, u) => k + u.y, 0) / us.length;
    // parte dall'omino più vicino al centro del gruppo: il centro può cadere dentro un edificio
    const capo = us.reduce((a, b) => (Math.hypot(a.x - cx, a.y - cy) <= Math.hypot(b.x - cx, b.y - cy) ? a : b));
    // gli arieti vanno fin sotto la porta; le altre macchine restano a una tessera dalla cerchia
    const arieti = us.some(u => u.ariete), macchine = g === 'catapulte', margine = arieti ? 0 : 1;
    const da = this.campo([cella(capo.x, capo.y)], !macchine, undefined, macchine && margine);
    const tx = o.gx + 0.5, ty = o.gy + 0.5;
    const [min, max] = o.tipo === 'muovi' ? [0, 40] : g === 'fanti' ? [0.5, 1.5] : g === 'arcieri' ? [2.6, 4.8] : arieti ? [0.6, 1.6] : [4, 7.4];
    const posti: { x: number; y: number; v: number }[] = [];
    for (let x = X0; x <= X1; x++) for (let y = Y0; y <= Y1; y++) {
      if (!this.libera(x, y) || (macchine && !fuori(x, y, margine))) continue;
      const d = Math.hypot(x + 0.5 - tx, y + 0.5 - ty), via = da[cella(x, y)];
      if (d < min || d > max || via >= LONTANO) continue;
      posti.push({ x, y, v: o.tipo === 'muovi' ? d * 10 + via * 0.01 : via + d * 0.6 });
    }
    posti.sort((a, b) => a.v - b.v);
    const aCella = g === 'catapulte' ? 1 : g === 'fanti' ? 3 : 2;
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
      if (this.ordini[g]) continue;
      if (g === 'fanti' || !porta) this.ordina(g, C + 2, C + 3);
      else if (this.ordina(g, porta.o.gx, porta.o.gy)) this.ordini[g]!.auto = true;
    }
  }

  /** Si lascia il campo. Col bottino sui carri si torna a casa ricchi, ma non mentre i difensori combattono per la vita. */
  ritirata(): void {
    if (!this.fine) this.fine = this.bottino().parte > 0 ? 'bottino' : 'ritirata';
  }

  /** Il bottino che si porterebbe via adesso. */
  bottino(): { parte: number; scudi: number; grano: number } {
    const parte = this.sacco && !this.vita ? this.sacco.parte : 0, vivi = this.setup.soldati - this.conti().caduti;
    return this.valore(parte, vivi);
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
    const dif = this.unita.filter(u => u.parte === 'dif' && u.morto === undefined).length;
    const att = this.di('fanti').length + this.di('arcieri').length * 0.5;
    return (dif - this.speso + (this.setup.difensori * ULTIMI + this.setup.servi * SERVI * 0.35) / this.per) / Math.max(1, att);
  }

  /** Gli omini che uscirebbero adesso a combattere per la vita (prima delle schermaglie): i rifugiati, gli ultimi soldati e i servi. */
  riserva(): number {
    const rifugiati = this.unita.filter(u => u.parte === 'dif' && u.morto === undefined && u.via).length;
    return rifugiati + Math.round((this.setup.difensori * ULTIMI) / this.per) + Math.round((this.setup.servi * SERVI) / this.per);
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
      if (u.parte !== 'dif' || u.morto !== undefined) continue;
      u.rotta = false;
      if (!u.via) continue;
      if (debito > 0) {
        debito--;
        continue;
      }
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
    const nuovi = (kind: 'mercato' | 'opificio') => giu.filter(s => s.o.kind === kind).reduce((n, s) => n + (NEL_LOTTO[s.o.sprite] ?? 1), 0);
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
    this.prossimo -= DT;
    if (this.prossimo <= 0) {
      this.prossimo = 0.5;
      this.aggiorna();
      this.cacciatori();
      this.incursioni();
      this.incendia();
    }
    for (const g of ['arcieri', 'fanti', 'catapulte'] as const) {
      const o = this.ordini[g];
      // bersaglio abbattuto: i fanti entrano e puntano al palazzo, gli altri aspettano un nuovo ordine
      if (o?.s?.giu) {
        if (g === 'fanti') this.ordina('fanti', C + 2, C + 3);
        else if (g === 'arcieri' && o.auto) this.ordina('arcieri', C + 2, C + 5);
        else {
          delete this.ordini[g];
          for (const u of this.di(g)) u.slot = undefined;
        }
      } else if (o && o.versione !== this.versione) this.traccia(g);
    }
    for (const s of this.strutture) s.colpita += DT;
    const vivi = this.vivi(), da = vivi.map(u => [u.x, u.y]);
    for (const u of vivi) {
      if (u.morto !== undefined) continue;
      u.cd -= DT;
      u.colpo += DT;
      u.moto = false;
      if (u.rotta) this.fuggi(u);
      else if (u.ariete) this.ariete(u);
      else if (u.tipo === 'catapulta') this.catapulta(u);
      else if (u.tipo === 'arciere') this.arciere(u, vivi);
      else this.mischia(u, vivi);
    }
    this.olioBollente(vivi);
    this.separa(vivi);
    vivi.forEach((u, i) => this.portamento(u, u.x - da[i][0], u.y - da[i][1]));
    this.vola();
    this.morale();
    this.giudica();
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
    const ok = (x: number, y: number) => this.libera(Math.floor(x), Math.floor(y)) || !this.libera(Math.floor(u.x), Math.floor(u.y));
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
    const porta = this.portaChiusa(bx, by);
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
  private obbedisci(u: Unita, g: Gruppo): { arrivato: boolean; porta?: Struttura } {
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
    if (u.morto !== undefined) return;
    u.hp -= danno;
    if (u.hp <= 0) u.morto = this.t;
  }

  /** Chi ha perso troppi uomini si sbanda: gli assalitori un gruppo alla volta, i difensori tutti insieme. */
  private morale(): void {
    const prova = (us: Unita[], soglia: number, chi: Gruppo | 'difensori') => {
      const vivi = us.filter(u => u.morto === undefined);
      if (!vivi.length || vivi.some(u => u.rotta) || us.length - vivi.length < Math.max(1, us.length * soglia)) return;
      for (const u of vivi) {
        u.rotta = true;
        u.fermo = false;
        if (u.posto !== undefined) this.scendi(u);
      }
      const g = vivi[Math.floor(vivi.length / 2)];
      this.eventi.push({ tipo: 'rotta', gx: g.x, gy: g.y, chi });
      this.aggiorna();
    };
    const att = this.unita.filter(u => u.parte === 'att'), soglia = this.sacco ? ROTTA_SACCO : ROTTA.att;
    prova(att.filter(u => u.tipo === 'fante'), soglia, 'fanti');
    prova(att.filter(u => u.tipo === 'arciere'), soglia, 'arcieri');
    // chi esce in schermaglia sa a cosa va incontro: se muore non sbanda la guarnigione
    if (!this.vita) prova(this.unita.filter(u => u.parte === 'dif' && !u.sortita), ROTTA.dif, 'difensori');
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
    const d = Math.hypot(b.x - u.x, b.y - u.y), g = u.posto !== undefined ? GITTATA_MURA : s.gittata;
    const oltre = Math.min(1, Math.max(0, (d - g) / (LUNGA.gittata - g)));
    const mira = b.posto !== undefined ? COPERTI : d < 3 ? DA_VICINO : SCOPERTI + (LUNGA.mira - SCOPERTI) * oltre;
    const a = this.rnd() < mira, sb = a ? 0.1 : 0.9 + oltre * 1.2;
    this.proiettili.push({
      tipo: 'freccia', x0: u.x, y0: u.y, z0: u.posto !== undefined ? 1 : 0, x1: b.x + (this.rnd() - 0.5) * sb, y1: b.y + (this.rnd() - 0.5) * sb, z1: b.posto !== undefined ? 1 : 0,
      t: 0, durata: 0.25 + d * 0.09, danno: s.danno * this.forza(u.parte, u.tipo) * (b.ariete ? ARIETE.frecce : b.tipo === 'catapulta' ? LUNGA.macchine : u.posto !== undefined && d < 1.9 ? SASSI : b.tipo === 'fante' ? SCUDO : 1), verso: b, ...(a ? { bersaglio: b } : {}),
    });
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
    if (u.posto !== undefined || b.posto !== undefined) return true;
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
      u.cd = 1.4;
      u.colpo = 0;
      u.colpi++;
      this.ferisci(addosso, COLTELLO * this.forza(u.parte, u.tipo));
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
      const b = this.vicino(u, vivi, STAT.arciere.gittata);
      if (b) this.scocca(u, b);
      return;
    }
    const b = this.vicino(u, vivi, u.posto !== undefined ? GITTATA_MURA : STAT.arciere.gittata);
    if (b) {
      u.ozio = 0;
      if (u.cd <= 0) this.scocca(u, b);
      return;
    }
    // nessuno a tiro: si tira lo stesso al più vicino, alla cieca, ma senza smettere di cercare un posto migliore
    const lontano = u.cd <= 0 ? this.vicino(u, vivi, LUNGA.gittata) : undefined;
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
    // la macchina è grande: la si colpisce da un po' più lontano
    // chi esce contro le macchine non si ferma a duellare per strada
    const b = this.vicino(u, vivi, st.gittata + 0.5, v => v.posto === undefined && (v.tipo === 'catapulta' || (!u.incursione && Math.hypot(v.x - u.x, v.y - u.y) <= st.gittata)));
    if (b) {
      this.verso(u, b.x, b.y);
      if (u.cd <= 0) {
        u.cd = st.ogni * (0.85 + this.rnd() * 0.3);
        u.colpo = 0;
        u.colpi++;
        this.ferisci(b, st.danno * this.forza(u.parte, u.tipo) * (0.6 + this.rnd() * 0.8) * (b.tipo === 'arciere' ? INDIFESO : 1) * (u.parte === 'dif' && this.vita ? FURIA : 1) * (u.cavallo ? CAVALLO.danno * (u.colpi === 1 ? CAVALLO.carica : 1) : 1));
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
    if (u.parte === 'dif') {
      // gli assalitori entrati si affrontano; altrimenti si sta dietro il punto minacciato
      if (this.campoAtt[i] < (this.vita ? LONTANO : 22)) this.segui(u, this.campoAtt);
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
    if (this.campoDif[i] < (this.setup.campale && !o ? LONTANO : o ? 2.5 : 4)) {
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
    const s = this.ordini.catapulte?.s;
    const x = s ? s.o.gx + s.o.size / 2 : 0, y = s ? s.o.gy + s.o.size / 2 : 0, d = s ? Math.hypot(x - u.x, y - u.y) : 99;
    // appena il bersaglio è a tiro si ferma e lancia
    if (!s || s.giu || d > STAT.catapulta.gittata || d < 2.5) {
      this.obbedisci(u, 'catapulte');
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
      const ka = a.ariete && !b.ariete ? 0 : b.ariete && !a.ariete ? 2 : 1, kb = 2 - ka;
      if (ka) this.sposta(a, -ux * k * ka, -uy * k * ka);
      if (kb) this.sposta(b, ux * k * kb, uy * k * kb);
    }
  }

  private vola(): void {
    for (const p of this.proiettili) {
      p.t += DT;
      if (p.t < p.durata) continue;
      if (p.tipo === 'freccia') {
        if (p.bersaglio) this.ferisci(p.bersaglio, p.danno);
        if (p.verso?.posto !== undefined) p.verso.cd = Math.min(p.verso.cd + RIPARATI, STAT.arciere.ogni);
        continue;
      }
      this.eventi.push({ tipo: 'colpo', gx: p.x1, gy: p.y1, z: p.struttura || this.tiles.get(tileKey(Math.floor(p.x1), Math.floor(p.y1)))?.giu === false ? p.z1 : 0 });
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
    if (this.sbandati > 4) this.fine = 'rotta';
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
    const vivi = this.vivi(), fanti = vivi.filter(u => u.parte === 'att' && u.tipo === 'fante' && !u.rotta);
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
      const pronti = vivi.filter(u => u.parte === 'dif' && u.tipo === 'fante' && u.posto === undefined && !u.rotta && !u.sortita)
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

  /** I conti della battaglia, in soldati. */
  conti(): { caduti: number; nemici: number; catapulte: number; case: number; brecce: number } {
    const att = this.unita.filter(u => u.parte === 'att' && u.tipo !== 'catapulta' && u.morto === undefined).length;
    const dif = this.unita.filter(u => u.parte === 'dif' && u.morto === undefined).length;
    return {
      caduti: Math.round(this.setup.soldati * (1 - att / Math.max(1, this.inizio.att))),
      nemici: Math.round(this.difesa * (1 - dif / Math.max(1, this.inizio.dif))),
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
    apri(a, portaVicina(a), true);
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

export function apri(a: Assalto, s: Struttura | undefined, coprono: boolean): void {
  // senza mura i difensori escono incontro: li si aspetta in ordine, con gli arcieri dietro
  if (!s && coprono && a.t < 15) return;
  const vai = (g: Gruppo, x: number, y: number) => {
    if (a.ordini[g]?.gx !== x || a.ordini[g]?.gy !== y) a.ordina(g, x, y);
  };
  const macchine = a.setup.catapulte + (a.setup.arieti ?? 0);
  if (!s || !macchine) {
    // senza macchine la porta la aprono i fanti, sotto la copertura degli arcieri
    if (s && !s.giu) for (const g of ['fanti', 'arcieri'] as const) vai(g, s.o.gx, s.o.gy);
  } else if (a.t < 0.1) vai('catapulte', s.o.gx, s.o.gy);
  if (s && !s.giu) {
    if (!macchine) return;
    vai('fanti', s.o.gx, 30);
    if (coprono && s.hp < s.max * 0.2) vai('arcieri', s.o.gx, s.o.gy);
    else vai('arcieri', s.o.gx, 31);
    return;
  }
  vai('fanti', C + 2, C + 3);
  const entrati = a.di('fanti').filter(u => u.y < C + RING_2 - 1).length >= a.di('fanti').length * 0.6;
  if (!coprono || entrati || !s) vai('arcieri', C + 2, coprono ? C + 5 : C + 3);
}

export { hash };
