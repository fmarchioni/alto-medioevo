/**
 * I borghi vicini (opzione `borghi`): ogni signore ha tre borghi attorno al feudo, con le loro annate. Quando un
 * borgo ha l'annata cattiva chiede grano, nella fase del grano: si può vendergliene (scudi, e i figli dei borghi
 * vengono a servire nel feudo), donarlo (più gente, e tanta gratitudine) o prestarlo (torna con un quarto in più).
 * Un borgo abbandonato alla fame, a lungo andare, diventa un covo di briganti (e l'imprevisto dei briganti più
 * frequente), che ogni anno ruba dai granai finché non è di nuovo riconoscente o la milizia non lo espugna; chi è stato generoso, nelle sue carestie riceve grano dai borghi
 * riconoscenti. Un borgo con l'annata media o abbondante ha invece grano in più (l'eccedenza), e lo vende a chi è in buoni
 * rapporti con lui. Il prezzo nei borghi sta sempre vicino a quello della città (BORGHI.scarto). Dai borghi in carestia vengono i profughi (src/domain/fatti.ts), dai borghi amici
 * i mercanti di passaggio che pagano meglio (src/expansions/vie-mercanti/merci.ts). Le annate dei borghi, e da quale
 * vengono profughi e briganti, non usano i numeri a sorte del motore.
 *
 * I borghi crescono come la città (crescitaBorghi): molto nelle annate abbondanti, poco in quelle medie, e calano con la
 * carestia e la peste; chi li sfama li fa crescere, e più sono grandi più reclute mandano. Dal rango di conte in su pagano
 * il vassallaggio (vassallaggioBorghi). Nei dispendimenti chiedono uomini per un anno (chiedonoUomini, mandaUomini).
 *
 * È il contrappeso del popolo sazio (src/domain/sazieta.ts): il grano che il popolo non mangia più ha qui il suo uso.
 */
import { ha, PERSONAGGI } from './personaggi';
import { CITTA, serviLiberi } from './citta';
import { CYCLE_YEARS, makeCycle, PRICE_BAND } from './annate';
import { INT, natiMediPerMisura } from './economy';
import { winChance } from './fazioni';
import { Mulberry32 } from './rng';
import { perdeVicina } from './vicine';
import type { ActionResult, AnnataKind, CadutiSoccorso, Player, Scalars } from './types';

export const BORGHI = {
  /** abitanti di ciascun borgo nel 900: piccole cittadine, che contano molto per un feudo piccolo e poco per uno grande */
  abitanti: [300, 500, 700],
  /** crescita annua media, solo per stimare gli abitanti dei borghi nelle partite salvate prima che crescessero da soli */
  crescita: 0.01,
  /**
   * quanto cresce (o cala) un borgo a fine anno, in quote dei suoi abitanti: secondo l'annata; nella carestia si va da
   * `carestia` (non ha avuto niente) a `sfamato` (ha avuto tutto il grano chiesto), in proporzione. `peste`: l'anno della peste.
   * `lavoro`: in più se gli avete mandato tutti gli uomini che chiedeva. Un covo di briganti non cresce mai. Gli
   * abitanti restano fra `min` e `max` volte quelli del 900.
   */
  anime: { buona: 0.05, media: 0.015, carestia: -0.06, sfamato: 0.03, peste: -0.2, lavoro: 0.01, min: 0.4, max: 6 },
  /** il vassallaggio dei borghi, dal rango di conte in su: quota di quello che pagherebbe un altro signore col rango più basso */
  vassallaggio: 0.5,
  /**
   * gli uomini chiesti per un anno, nei dispendimenti: probabilità che un borgo ne chieda e paga a testa, secondo la sua
   * annata (chi ha il raccolto ricco cerca più braccia, chi ha fame paga meno; 3 scudi come la condotta piccola); quanti, in quote dei
   * suoi abitanti (da, a): con più uomini (o più paga) mandarli diventa obbligato, perché gli scudi dei primi anni si moltiplicano
   * (tools/taratura/borghi.run.ts, politica senzaUomini: col 10-25% chi non li mandava aveva il 60% in meno al ventesimo anno);
   * gratitudine per ogni uomo, in misure; quota che non torna se nel borgo arriva la peste
   */
  lavoro: {
    chance: { buona: 0.8, media: 0.65, carestia: 0.35 } as Record<AnnataKind, number>,
    paga: { buona: 3, media: 3, carestia: 2 } as Record<AnnataKind, number>,
    uomini: [0.03, 0.08], grazie: 1, peste: 0.2,
    /** uomini che un borgo amico manda in città per un anno, quando mancano braccia: quota dei suoi abitanti (dal 2026-12-21) */
    dati: 0.05,
  },
  /** misure chieste per abitante, secondo l'annata del borgo */
  chiesta: { carestia: 8, media: 3, buona: 0.5 } as Record<AnnataKind, number>,
  /** misure in più per abitante, da vendere a chi è in buoni rapporti, secondo l'annata del borgo; chi ne ha non chiede grano */
  eccedenza: { carestia: 0, media: 1.5, buona: 4 } as Record<AnnataKind, number>,
  /** di quanto il prezzo del grano in un borgo può scostarsi, al più, da quello della città (0.3 = 30% in più o in meno) */
  scarto: 0.3,
  /** probabilità che un borgo abbia l'annata del feudo (la carestia di tutto il reame) */
  stessaAnnata: 0.4,
  /** gente che arriva per misura, in multipli dei nati per misura distribuita: vendendo e donando */
  gente: { vendi: 1, dona: 1.5, presta: 0.4 },
  /**
   * gente che un borgo può mandare in un anno, al più, in quote dei suoi abitanti (0: nessun tetto): un borgo piccolo
   * non svuota sé stesso. Senza tetto la gente cresceva con i servi del feudo, e sfamare i borghi era una scelta obbligata.
   */
  genteMax: { vendi: 0.03, dona: 0.1, presta: 0.03 },
  /** quota del grano dato ai borghi che paga la macina (0: il borgo macina ai suoi mulini; con 1 la macina dei borghi raddoppiava le rendite e rendeva obbligato sfamarli) */
  macina: 0,
  /** gratitudine per misura data */
  grazie: { vendi: 0.1, dona: 1, presta: 0.3 },
  /** quota del prestito in più che torna */
  interesse: 0.15,
  /** quota della gratitudine che resta l'anno seguente */
  memoria: 0.8,
  /** tetto della gratitudine, in misure per abitante */
  tetto: 6,
  /** gratitudine persa per un rifiuto, in quote della richiesta */
  sgarbo: 0.5,
  /** nelle carestie del feudo un borgo riconoscente manda al più tante misure per abitante */
  aiuto: 3,
  /** rifiuti in `finestra` anni con i quali il borgo diventa un covo di briganti */
  rifiuti: 3,
  finestra: 10,
  /** gratitudine per abitante oltre la quale il borgo è riconoscente (e un covo torna un borgo onesto) */
  riconoscente: 0.75,
  /** peso che ogni covo aggiunge all'imprevisto dei briganti (da solo pesa 1: il 3,3% l'anno) */
  briganti: 1.5,
  /** grano che un covo ruba all'inizio di ogni anno: quota del granaio e del raccolto in vendita, e al più misure per abitante del borgo */
  furto: { quota: 0.02, tetto: 1.5 },
  /**
   * l'assalto a un covo: briganti per abitante del borgo, e scontenti del feudo che vi si uniscono (quota dei servi); quota dei servi che marcia con la milizia; quanti nemici vale un
   * soldato (come contro le orde); se la vittoria non è piena, probabilità che la banda almeno si disperda per un anno
   */
  assalto: { banda: 0.25, scontenti: 0.03, leva: 0.1, servo: 0.5, soldato: 3, mezza: 0.4 },
  /** quota degli uomini in marcia che cade, secondo l'esito (i soldati cadono la metà) */
  caduti: { vittoria: [0.05, 0.15], mezza: [0.15, 0.3], sconfitta: [0.3, 0.5] } as Record<EsitoCovo, [number, number]>,
  /** peso dei profughi fra i fatti del reame: senza borghi in carestia, e per ciascun borgo in carestia (in media fa 1, come gli altri fatti) */
  profughi: { base: 0.25, borgo: 0.75 },
  /**
   * i mercanti dei borghi amici (dove c'è il mercato delle merci): scudi in più l'unità, merce che comprano per
   * abitante e merce che portano in vendita, per ogni merce e ogni anno
   */
  mercanti: { riconoscente: { extra: 1, compra: 0.2, porta: 10 }, devoto: { extra: 2, compra: 0.4, porta: 20 } },
  /**
   * le reclute dei borghi amici (Spade e Castelli, nel pannello dell'esercito): quota degli abitanti che ogni anno
   * accetta le armi, secondo l'animo del borgo; scudi d'ingaggio a testa (oltre alle armi); gratitudine che ogni recluta
   * consuma, in misure (mandare i figli in guerra pesa al borgo). Non tolgono servi alla città.
   */
  reclute: { riconoscente: 0.03, devoto: 0.06, ingaggio: 3, grazie: 2 },
  /**
   * l'aiuto dei borghi amici a chi difende la città (le battaglie animate, "Chiedi aiuto ai borghi"): mandano le reclute che
   * accetterebbero quest'anno (recluteBorghi) e `servi` servi armati per ognuna. Chi cade lo perdono gli abitanti del borgo.
   */
  soccorso: {
    servi: 3,
    /** la probabilità che il computer che difende chieda aiuto ai borghi, battaglia per battaglia, per livello (src/ui/battaglie.ts) */
    computer: { facile: 0.3, medio: 0.6, difficile: 1 },
  },
  /** peso che ogni covo aggiunge alle decime dell'abate: i complici sono i suoi briganti */
  decime: 2,
  /**
   * la peste: un'epidemia per partita, due in Dinastia. L'anno in cui comincia è deciso in anticipo, in una di queste
   * finestre (nel regno fra l'ottavo e il quattordicesimo anno, in Dinastia la prima mai nei primi quattro), e dura al più tre anni (tiraPeste). `citta` è la probabilità che
   * tocchi alla città nel primo, secondo e terzo anno. Nei `dopo` anni seguenti chi l'ha avuta chiede più grano: la
   * città una quota della domanda, i borghi tante misure per abitante. `mercati` è la quota della rendita dei mercati
   * che resta con la peste in città o nei borghi (in città se ne perdono ancora da 1 a `sorte` punti su cento); finita l'epidemia la fiducia dei mercanti sale a `ripresa` (0: no).
   * `grano`: il rischio che l'anno dopo passi in città se l'anno prima del contagio il signore ha dato grano al borgo appestato
   * (venduto, donato o prestato): i carri tornano col morbo. Una volta sola per epidemia (contagioGrano).
   */
  peste: { regno: [[7, 13]], dinastia: [[4, 20], [30, 50]], citta: [0.25, 0.5, 0.25], dopo: 2, domanda: 0.25, misure: 2, mercati: { citta: 0.5, borghi: 0.75, sorte: 25 }, ripresa: 100, grano: 0.9 },
  /** servi che la peste in città si porta via (su cento), senza e con il lazzaretto; il lazzaretto costa sempre `costo` scudi */
  lazzaretto: { senza: 40, con: 20, costo: 1000 },
};

/** L'ultima peste attorno a un signore: l'anno, se ha colpito la sua città o quale borgo, e l'anno in cui è cominciata l'epidemia. */
export interface Peste { q: number; casa: boolean; borghi: number[]; dal?: number; /** rischio che l'anno dopo passi in città, se il signore l'ha cambiato (src/domain/dialoghi.ts) */ rischio?: number;
  /** il grano dato ai borghi ha già portato il contagio una volta, in questa epidemia (contagioGrano) */ grano?: true }

/** vittoria: il covo è espugnato; mezza: la banda si disperde per un anno; sconfitta */
export type EsitoCovo = 'vittoria' | 'mezza' | 'sconfitta';
/** L'assalto al covo combattuto sul campo (battaglie animate): l'esito e i caduti veri, al posto dei dadi. */
export interface AssaltoCombattuto { esito: EsitoCovo; servi: number; soldati: number }

export type SceltaBorgo = 'vendi' | 'dona' | 'presta';

export interface Borgo {
  nome: string;
  /** seme delle annate del borgo */
  seme: number;
  /** gratitudine, in misure di grano */
  grazie: number;
  /** anni dei rifiuti */
  rifiuti: number[];
  /** grano prestato da rendere, e da che anno */
  prestito?: { qty: number; q: number };
  /** anno in cui il borgo è diventato un covo di briganti */
  covo?: number;
  /** il borgo l'ha preso una città vicina (l'indice in Player.vicine): il vassallaggio va a lei, finché non la sottomettete */
  presoDa?: number;
  /** anno dell'ultimo assalto al covo */
  assalto?: number;
  /** anno in cui la banda dispersa non ruba */
  dispersi?: number;
  /** anno dell'ultima peste nel borgo */
  peste?: number;
  /** anno dell'ultimo grano dato al borgo (venduto, donato o prestato): con la peste, i carri riportano il contagio */
  grano?: number;
  /** merce che i suoi mercanti hanno già comprato nell'anno q */
  comprato?: { q: number; merci: Record<string, number> };
  /** reclute già partite dal borgo nell'anno q */
  reclute?: { q: number; n: number };
  /** abitanti di adesso (assente: partita salvata prima che i borghi crescessero da soli) */
  anime?: number;
  /** derubato da Gennarone per conto di un altro signore: finché il suo signore non lo viene a sapere, all'inizio del turno */
  derubato?: import('./personaggi').Derubato;
  /** quanti abitanti ha guadagnato o perso alla fine dell'ultimo anno */
  variazione?: number;
}

/** Uomini della città al servizio di un borgo, partiti nell'anno q: tornano nei dispendimenti dell'anno dopo. */
export interface UominiFuori { borgo: number; n: number; q: number }

/** Il covo è finito: il borgo torna onesto, e i vecchi rifiuti sono dimenticati. */
export function pacificaBorgo(b: Borgo): void {
  delete b.covo;
  delete b.dispersi;
  b.rifiuti = [];
}

/** La richiesta di un borgo nell'anno, con quello che gli è già stato dato. */
export interface RichiestaBorgo {
  annata: AnnataKind;
  abitanti: number;
  /** misure chieste (0: non chiede) */
  misure: number;
  /** prezzo a cui compra o vende, per mille misure: entro BORGHI.scarto da quello della città (allineaPrezzi) */
  prezzo: number;
  /** prezzo della sua annata, prima di avvicinarlo a quello della città */
  naturale?: number;
  /** misure in più che può ancora vendere quest'anno (assente: nessuna) */
  eccedenza?: number;
  /** quest'anno ha mandato aiuti nella carestia: resta in buoni rapporti, anche se così la gratitudine è consumata */
  aiuto?: true;
  /** misure comprate quest'anno dalla sua eccedenza */
  comprato?: number;
  /** misure già date quest'anno */
  dato: number;
  /** gente già venuta quest'anno */
  gente?: number;
}

/**
 * I nomi dei borghi: dal 2026-12-22 quelli veri, attorno a ogni città, nell'ordine dei borghi (piccolo, medio, grande: BORGHI.abitanti).
 * Termini Imerese, troppo lungo, è Corleone. Le partite salvate prima tengono i nomi di fantasia, che hanno ancora il loro stemma
 * (src/ui/stemmi-borghi.ts).
 */
const NOMI: readonly (readonly [string, string, string])[] = [
  ['Collegno', 'Testona', 'Rivoli'],
  ['Vimercate', 'Castelseprio', 'Monza'],
  ['Soave', 'Legnago', 'Peschiera'],
  ['Cervia', 'Forlì', 'Faenza'],
  ['Marino', 'Albano', 'Tuscolo'],
  ['Montesarchio', "Sant'Agata de' Goti", 'Avellino'],
  ['Acerra', 'Nola', 'Pozzuoli'],
  ['Modugno', 'Giovinazzo', 'Bitonto'],
  ['Carini', 'Cefalù', 'Corleone'],
];
export const mix = (...xs: number[]) => xs.reduce((h, v) => Math.imul(h ^ v, 16777619) >>> 0, 2166136261);

/** Il nome del borgo i della città `feudo`. */
export const nomeBorgo = (feudo: number, i: number) => NOMI[((feudo % 9) + 9) % 9][i % 3];

/** I tre borghi di un signore (il nome dipende dal feudo). */
export function creaBorghi(p: Player, salt: number): Borgo[] {
  return BORGHI.abitanti.map((_, i) => ({ nome: nomeBorgo(p.feudo, i), seme: mix(salt, p.feudo, i, 0xb0261), grazie: 0, rifiuti: [] }));
}

/** Annata del borgo nell'anno q: a volte quella del feudo (la carestia del reame), altrimenti la sua. */
export function annataBorgo(b: Borgo, q: number, delFeudo: AnnataKind): AnnataKind {
  const r = new Mulberry32(mix(b.seme, q, 0x5a5a));
  if (r.next() < BORGHI.stessaAnnata) return delFeudo;
  const ciclo = Math.floor(q / CYCLE_YEARS), gen = new Mulberry32(mix(b.seme, ciclo));
  const s = makeCycle(() => gen.next());
  return ({ b: 'buona', m: 'media', c: 'carestia' } as const)[s[q % CYCLE_YEARS] as 'b' | 'm' | 'c'];
}

/** Abitanti del borgo i di un signore. */
export const abitantiDi = (b: Borgo, i: number, q: number) => b.anime ?? abitantiBorgo(i, q);

/** Abitanti stimati del borgo i nell'anno q, per chi non li ha ancora scritti (Borgo.anime). */
export const abitantiBorgo = (i: number, q: number) => Math.round(BORGHI.abitanti[i % BORGHI.abitanti.length] * (1 + BORGHI.crescita) ** q);

// ---------------------------------------------------------------- la peste

/** Gli anni (q) in cui cominciano le epidemie della partita. `ora`: un salvataggio vecchio le decide a partita in corso. */
export function creaEpidemie(dinastia: boolean, salt: number, ora: number): number[] {
  const r = new Mulberry32(mix(salt, 0x9e57e));
  return (dinastia ? BORGHI.peste.dinastia : BORGHI.peste.regno).filter(([, a]) => a >= ora).map(([da, a]) => {
    const primo = Math.max(da, ora);
    return primo + INT(r.next() * (a - primo + 1));
  });
}

/** La peste di quest'anno attorno al signore, in città o in un borgo (assente: nessuna). */
export const pesteOra = (p: Player, q: number) => (p.peste?.q === q ? p.peste : undefined);

/** La peste è in città: le porte sono chiuse, nessuno entra e nessuno esce. */
export const pesteCitta = (p: Player, q: number) => !!pesteOra(p, q)?.casa;

/** Quota della rendita dei mercati che resta quest'anno (1: niente peste). */
export function mercatiPeste(p: Player, q: number): number {
  const x = pesteOra(p, q), m = BORGHI.peste.mercati;
  if (!x) return 1;
  if (!x.casa) return m.borghi;
  const r = new Mulberry32(mix(p.borghi?.[0]?.seme ?? 0, q, 0x3e2ca));
  return (Math.round(m.citta * 100) - (m.sorte ? 1 + INT(r.next() * m.sorte) : 0)) / 100;
}

/** L'epidemia è finita l'anno scorso: si riaprono le strade, e i mercanti tornano pieni di fiducia. */
export const pesteFinita = (p: Player, q: number) => p.peste?.q === q - 1;

/** La peste è nel borgo i: con lui non si tratta. */
export const borgoMalato = (p: Player, i: number, q: number) => !!pesteOra(p, q)?.borghi.includes(i);

/** Perché i soldati non lasciano la città appestata. */
export const FORTINO_CHIUSO = 'c\'è la peste in città, e i soldati non escono dal fortino';

/** La peste è finita da poco: chi l'ha avuta chiede più grano. */
const daPoco = (anno: number | undefined, q: number) => anno !== undefined && q > anno && q <= anno + BORGHI.peste.dopo;

/**
 * Inizio dell'anno: dove arriva la peste. Il primo anno dell'epidemia tocca a un luogo a caso fra la città e i tre
 * borghi. Se tocca a un borgo, il secondo anno metà delle volte passa in città, altrimenti in un altro borgo; se la città
 * è ancora indenne, il terzo e ultimo anno tocca di nuovo a uno dei quattro luoghi. Presa la città, l'epidemia è finita.
 */
export function tiraPeste(p: Player, q: number, epidemie: number[]): void {
  const x = BORGHI.peste, bb = p.borghi ?? [], dal = epidemie.find(e => q >= e && q < e + x.citta.length);
  if (!bb.length || dal === undefined || p.peste?.q === q) return;
  // gli anni dopo il primo continuano l'epidemia solo per chi l'ha vista cominciare, e ha la città indenne
  if (q > dal && (p.peste?.dal !== dal || p.peste.casa)) return;
  const r = new Mulberry32(mix(bb[0].seme, q, 0x9e57e));
  // il signore può avere cambiato il rischio della città nel dialogo dell'anno scorso
  // il grano dato l'anno prima al borgo appestato vale una volta sola per epidemia
  const grano = q > dal && (!!p.peste!.grano || !!contagioGrano(p, q - 1));
  if (r.next() < (q > dal ? rischioPeste(p, q - 1) : x.citta[0])) {
    p.peste = { q, casa: true, borghi: [], dal, ...(grano ? { grano: true as const } : {}) };
    return;
  }
  const sani = q === dal + 1 ? [...bb.keys()].filter(i => !p.peste!.borghi.includes(i)) : [...bb.keys()];
  const i = sani[INT(r.next() * sani.length)];
  bb[i].peste = q;
  p.peste = { q, casa: false, borghi: [i], dal, ...(grano ? { grano: true as const } : {}) };
}

/**
 * Il borgo appestato a cui l'anno scorso avete dato grano (undefined: nessuno), se il contagio può ancora tornare coi carri:
 * la peste deve poter passare in città l'anno prossimo, e il grano non deve averla già portata in questa epidemia.
 */
export function contagioGrano(p: Player, q: number): string | undefined {
  const x = pesteOra(p, q);
  if (!x || x.casa || x.dal === undefined || x.grano || !BORGHI.peste.citta[q + 1 - x.dal]) return undefined;
  return x.borghi.map(i => p.borghi?.[i]).find(b => b?.grano === q - 1)?.nome;
}

/** Probabilità che l'anno prossimo la peste passi dai borghi alla città (0: l'epidemia è finita, o non c'è). */
export function rischioPeste(p: Player, q: number): number {
  const x = pesteOra(p, q);
  if (!x || x.casa || x.dal === undefined) return 0;
  const r = BORGHI.peste.citta[q + 1 - x.dal] ?? 0;
  return x.rischio ?? (r && contagioGrano(p, q) ? Math.max(r, BORGHI.peste.grano) : r);
}

/** Il lazzaretto vale per l'epidemia in corso. */
export const haLazzaretto = (p: Player) => p.lazzaretto !== undefined && p.lazzaretto === p.peste?.dal;

/** Il lazzaretto costa sempre lo stesso, grande o piccola che sia la città. */
export const costoLazzaretto = (_p?: Player) => BORGHI.lazzaretto.costo;

/** Il lazzaretto si vede in città finché dura l'epidemia per cui è stato costruito: a peste finita si smonta. */
export const lazzarettoInPiedi = (p: Player, q: number) => haLazzaretto(p) && !!pesteOra(p, q);

/** Si può costruire il lazzaretto? Solo con la peste nei borghi, prima che arrivi in città. */
export function puoLazzaretto(p: Player, q: number): { ok: true } | { ok: false; reason: string } {
  if (!rischioPeste(p, q)) return { ok: false, reason: 'la peste non minaccia la città' };
  if (haLazzaretto(p)) return { ok: false, reason: 'il lazzaretto è già pronto' };
  if (p.scudi - costoLazzaretto(p) < -p.credito) return { ok: false, reason: 'tesoro e credito insufficienti' };
  return { ok: true };
}

/** Servi su cento che la peste in città si porta via, con il lazzaretto e con la risposta data a Frate Anselmo quest'anno. */
export const mortiPeste = (p: Player) => Math.round(((haLazzaretto(p) ? BORGHI.lazzaretto.con : BORGHI.lazzaretto.senza) + (p.peste && p.rispostePeste?.q === p.peste.q ? p.rispostePeste.morti : 0))
  * (ha(p, 'cerotto') ? PERSONAGGI.cerotto.morti : 1));

/** Misure che la città chiede in più dopo la peste. */
export const domandaDopoPeste = (p: Player, q: number, domanda: number) => (p.peste?.casa && daPoco(p.peste.q, q) ? INT(domanda * BORGHI.peste.domanda) : 0);

/**
 * Le richieste dei borghi del signore nell'anno q (anche un covo di briganti ha fame). Non chiede il borgo appestato, né
 * nessuno se la peste è in città. Con l'annata media o abbondante il borgo ha un'eccedenza, e allora non chiede; non ne ha
 * un covo (i briganti si prendono tutto) né chi esce dalla peste, che chiedono grano come sempre.
 */
export function richiesteBorghi(p: Player, q: number, delFeudo: AnnataKind): RichiestaBorgo[] {
  const chiuse = pesteCitta(p, q);
  return (p.borghi ?? []).map((b, i) => {
    const annata = annataBorgo(b, q, delFeudo), abitanti = abitantiDi(b, i, q);
    const band = PRICE_BAND[annata], r = new Mulberry32(mix(b.seme, q, 0x9e37)).next();
    const fermo = chiuse || borgoMalato(p, i, q), dopoPeste = daPoco(b.peste, q);
    // derubato: non ha più niente da vendere, e chiede indietro quel che ha perso (se il ladro è stato preso, il grano è tornato)
    const eccedenza = fermo || dopoPeste || b.derubato?.qty || b.covo !== undefined ? 0 : Math.round(abitanti * BORGHI.eccedenza[annata]);
    const misure = fermo || eccedenza > 0 ? 0 : Math.round(abitanti * (BORGHI.chiesta[annata] + (dopoPeste ? BORGHI.peste.misure : 0)) + (b.derubato?.qty ?? 0));
    return { annata, abitanti, misure, prezzo: Math.round(band.min + r * (band.max - band.min)), dato: 0, ...(eccedenza > 0 ? { eccedenza } : {}) };
  });
}

/**
 * Il prezzo nei borghi resta entro BORGHI.scarto da quello della città: chi vende grano si confronta col prezzo a cui in
 * città si compra, chi ne chiede con quello a cui si vende. Si rifà quando il prezzo della città cambia nell'anno.
 */
export function allineaPrezzi(rr: RichiestaBorgo[], sc: Pick<Scalars, 'prezzo' | 'prezzoVendita'>): void {
  for (const r of rr) {
    const citta = r.eccedenza !== undefined ? sc.prezzo : sc.prezzoVendita ?? sc.prezzo;
    const naturale = (r.naturale ??= r.prezzo);
    // la correzione piccolissima evita che 0.7 × 10 = 7.000000000000001 diventi 8
    const min = Math.ceil(citta * (1 - BORGHI.scarto) - 1e-9), max = Math.floor(citta * (1 + BORGHI.scarto) + 1e-9);
    r.prezzo = Math.max(min, Math.min(max, naturale));
  }
}

/** In buoni rapporti: il borgo è riconoscente o devoto, o quest'anno ha mandato aiuti. */
export function buoniRapporti(b: Borgo, r: RichiestaBorgo): boolean {
  const animo = animoBorgo(b, r.abitanti);
  return animo !== 'covo' && (animo !== 'freddo' || !!r.aiuto);
}

/** Misure che si possono comprare dal borgo: la sua eccedenza, entro il tesoro e il credito (0 se non è in buoni rapporti). */
export function compraMax(p: Player, b: Borgo, r: RichiestaBorgo): number {
  if (!r.eccedenza || !buoniRapporti(b, r) || p.scudi < -p.credito) return 0;
  const ok = (q: number) => INT(p.scudi - (q * r.prezzo) / 1000) >= -p.credito;
  let q = Math.min(r.eccedenza, Math.floor(((p.scudi + p.credito + 1) * 1000) / r.prezzo));
  while (q > 0 && !ok(q)) q--;
  return Math.max(0, q);
}

/** Compra grano dall'eccedenza di un borgo in buoni rapporti (come buyGrain: il tesoro si tronca, il credito è il limite). */
export function compraDalBorgo(p: Player, b: Borgo, r: RichiestaBorgo, qty: number): ActionResult & { scudi?: number } {
  if (qty <= 0 || !Number.isInteger(qty)) return { ok: false, reason: 'quantità non valida' };
  if (!r.eccedenza) return { ok: false, reason: `${b.nome} non ha grano da vendere` };
  if (!buoniRapporti(b, r)) return { ok: false, reason: `${b.nome} vende il suo grano solo agli amici` };
  if (qty > r.eccedenza) return { ok: false, reason: `${b.nome} non ha tanto grano da vendere` };
  if (qty > compraMax(p, b, r)) return { ok: false, reason: 'spesa oltre il credito concesso' };
  const prima = p.scudi;
  p.scudi = INT(p.scudi - (qty * r.prezzo) / 1000);
  p.grano += qty;
  r.eccedenza -= qty;
  r.comprato = (r.comprato ?? 0) + qty;
  return { ok: true, scudi: prima - p.scudi };
}

/** Gente che arriva dal borgo per `qty` misure date nel modo scelto. */
export const genteDalBorgo = (p: Player, qty: number, scelta: SceltaBorgo) => Math.max(0, Math.floor(qty * natiMediPerMisura(Math.max(0, p.servi)) * BORGHI.gente[scelta]));

/** Gente che arriva dal borgo quest'anno per `qty` misure, entro il tetto degli abitanti del borgo. */
export function genteConTetto(p: Player, r: RichiestaBorgo, qty: number, scelta: SceltaBorgo): number {
  const g = genteDalBorgo(p, qty, scelta), max = BORGHI.genteMax[scelta];
  return max > 0 ? Math.max(0, Math.min(g, Math.floor(r.abitanti * max) - (r.gente ?? 0))) : g;
}

/** Gratitudine con il tetto del borgo. */
const conTetto = (v: number, abitanti: number) => Math.max(0, Math.min(v, abitanti * BORGHI.tetto));

/** redento: il borgo era un covo di briganti, e non lo è più */
export interface EsitoBorgo { ok: true; scudi: number; gente: number; redento?: boolean }

/** Dà grano a un borgo che lo chiede: vendendolo, donandolo o prestandolo. `maggiora`: le misure vendute con la rendita maggiorata. */
export function daiAlBorgo(
  p: Player, b: Borgo, r: RichiestaBorgo, scelta: SceltaBorgo, qty: number, q: number, maggiora: (qty: number) => number = x => x,
): EsitoBorgo | { ok: false; reason: string } {
  if (qty <= 0 || !Number.isInteger(qty)) return { ok: false, reason: 'quantità non valida' };
  if (qty > r.misure - r.dato) return { ok: false, reason: `${b.nome} non chiede tanto grano` };
  if (qty > p.grano) return { ok: false, reason: 'non possedete tanto grano' };
  if (scelta === 'presta' && b.prestito) return { ok: false, reason: `${b.nome} deve ancora rendervi il grano dell'ultimo prestito` };
  const scudi = scelta === 'vendi' ? (maggiora(qty) * r.prezzo) / 1000 : 0, gente = genteConTetto(p, r, qty, scelta);
  p.grano -= qty;
  p.scudi += scudi;
  p.servi += gente;
  r.dato += qty;
  r.gente = (r.gente ?? 0) + gente;
  b.grano = q;
  b.grazie = conTetto(b.grazie + qty * BORGHI.grazie[scelta], r.abitanti);
  if (scelta === 'presta') b.prestito = { qty: Math.round(qty * (1 + BORGHI.interesse)), q };
  if (b.covo === undefined || b.grazie < r.abitanti * BORGHI.riconoscente) return { ok: true, scudi, gente };
  pacificaBorgo(b);
  return { ok: true, scudi, gente, redento: true };
}

/** Che cosa succede all'inizio dell'anno, prima del mercato del grano. */
export interface InizioBorghi {
  /** grano reso dai prestiti, per borgo */
  resi: { borgo: number; qty: number }[];
  /** grano mandato in aiuto nella carestia del feudo, per borgo */
  aiuti: { borgo: number; qty: number }[];
  /** grano rubato dai covi di briganti, per borgo */
  furti?: { borgo: number; qty: number }[];
}

/**
 * Inizio dell'anno: la gratitudine si consuma, i prestiti tornano (se il borgo non è in carestia) e, se il feudo è
 * in carestia, i borghi riconoscenti che non lo sono mandano grano. I covi rubano dai granai e dai campi (`campi`: il
 * raccolto in vendita), in proporzione: così non basta tenere vuoto il granaio.
 */
export function inizioBorghi(p: Player, rr: RichiestaBorgo[], q: number, delFeudo: AnnataKind, campi = { raccolto: 0 }): InizioBorghi {
  const out: InizioBorghi = { resi: [], aiuti: [] };
  (p.borghi ?? []).forEach((b, i) => {
    const r = rr[i], chiuse = pesteCitta(p, q) || borgoMalato(p, i, q); // con la peste non entra grano
    b.grazie = Math.floor(b.grazie * BORGHI.memoria);
    if (b.covo !== undefined && b.dispersi !== q) {
      const granaio = Math.max(0, p.grano), tutto = granaio + campi.raccolto;
      const qty = INT(Math.min(tutto * BORGHI.furto.quota, r.abitanti * BORGHI.furto.tetto));
      if (qty > 0) {
        const dalGranaio = INT((qty * granaio) / tutto);
        p.grano -= dalGranaio;
        campi.raccolto -= qty - dalGranaio;
        (out.furti ??= []).push({ borgo: i, qty });
      }
    }
    if (!chiuse && b.prestito && b.prestito.q < q && r.annata !== 'carestia') {
      p.grano += b.prestito.qty;
      out.resi.push({ borgo: i, qty: b.prestito.qty });
      delete b.prestito;
    }
    if (!chiuse && delFeudo === 'carestia' && r.annata !== 'carestia' && b.grazie > 0) {
      const qty = Math.min(b.grazie, r.abitanti * BORGHI.aiuto);
      if (qty > 0) {
        if (buoniRapporti(b, r)) r.aiuto = true;
        p.grano += qty;
        b.grazie -= qty;
        out.aiuti.push({ borgo: i, qty });
      }
    }
  });
  return out;
}

/**
 * Fine del mercato del grano: un borgo in carestia che non ha avuto niente è un rifiuto. Con troppi rifiuti in
 * pochi anni il borgo diventa un covo di briganti. Ritorna i borghi rifiutati e i covi nuovi.
 */
export function chiudiBorghi(p: Player, rr: RichiestaBorgo[], q: number): { rifiutati: number[]; covi: number[] } {
  const rifiutati: number[] = [], covi: number[] = [];
  (p.borghi ?? []).forEach((b, i) => {
    const r = rr[i];
    if (!r || r.annata !== 'carestia' || r.misure <= 0 || r.dato > 0) return;
    rifiutati.push(i);
    b.grazie = Math.max(0, b.grazie - r.misure * BORGHI.sgarbo);
    b.rifiuti = [...b.rifiuti.filter(x => x > q - BORGHI.finestra), q];
    if (b.covo === undefined && b.rifiuti.length >= BORGHI.rifiuti) {
      b.covo = q;
      delete b.prestito;
      b.grazie = 0;
      covi.push(i);
    }
  });
  return { rifiutati, covi };
}

// ---------------------------------------------------------------- assalto al covo

/** Le forze davanti a un covo. */
export interface ForzeCovo { briganti: number; servi: number; soldati: number; /** probabilità di vittoria piena */ chance: number }

/** La milizia che marcia (un servo su dieci e i soldati del fortino) contro i briganti del borgo. */
export function forzeCovo(p: Player, abitanti: number, soldati: number): ForzeCovo {
  const a = BORGHI.assalto, briganti = Math.round(abitanti * a.banda + Math.max(0, p.servi) * a.scontenti), servi = INT(Math.max(0, p.servi) * a.leva);
  return { briganti, servi, soldati, chance: winChance(servi * a.servo + soldati * a.soldato, briganti) };
}

/** L'assalto: toglie i servi caduti e cambia il borgo; i soldati caduti li toglie l'espansione. Due numeri a sorte. */
export function assaltaCovo(p: Player, b: Borgo, f: ForzeCovo, q: number, rnd: () => number, campo?: AssaltoCombattuto): { esito: EsitoCovo; servi: number; soldati: number } {
  const x = rnd(), dadi: EsitoCovo = x < f.chance ? 'vittoria' : x < f.chance + (1 - f.chance) * BORGHI.assalto.mezza ? 'mezza' : 'sconfitta';
  const esito = campo?.esito ?? dadi;
  const [min, max] = BORGHI.caduti[esito], quota = min + (max - min) * rnd();
  const servi = campo ? Math.min(f.servi, Math.max(0, Math.round(campo.servi))) : INT(f.servi * quota);
  const soldati = campo ? Math.min(f.soldati, Math.max(0, Math.round(campo.soldati))) : INT((f.soldati * quota) / 2);
  p.servi -= servi;
  b.assalto = q;
  if (esito === 'vittoria') pacificaBorgo(b);
  else if (esito === 'mezza') b.dispersi = q + 1;
  return { esito, servi, soldati };
}

// ---------------------------------------------------------------- profughi e briganti

/** Uno dei nomi, sempre lo stesso per quel signore in quell'anno. */
const unoDi = (nomi: string[], p: Player, q: number) => (nomi.length ? nomi[mix(p.borghi?.[0]?.seme ?? 0, q, 0x70f) % nomi.length] : undefined);

/** Il borgo in carestia da cui vengono i profughi (nessuno: vengono da lontano). */
export const borgoDeiProfughi = (p: Player, rr: RichiestaBorgo[], q: number) =>
  unoDi((p.borghi ?? []).filter((_, i) => rr[i]?.annata === 'carestia').map(b => b.nome), p, q);

/** Peso dei profughi fra i fatti del reame (con la peste le porte sono chiuse). */
export const pesoProfughi = (p: Player, rr: RichiestaBorgo[], q: number) => pesteCitta(p, q) ? 0 : BORGHI.profughi.base + BORGHI.profughi.borgo * rr.filter(r => r.annata === 'carestia').length;

const covi = (p: Player) => (p.borghi ?? []).filter(b => b.covo !== undefined);

/** Il covo da cui vengono i briganti (nessuno: una banda qualsiasi). */
export const covoDeiBriganti = (p: Player, q: number) => unoDi(covi(p).map(b => b.nome), p, q);

/** Peso che i covi aggiungono all'imprevisto dei briganti. */
export const pesoCovi = (p: Player) => BORGHI.briganti * covi(p).length;

/** Peso che i covi aggiungono alle decime dell'abate. */
export const pesoDecime = (p: Player) => BORGHI.decime * covi(p).length;

/** Come vi guarda il borgo, a parole (il numero resta nascosto). */
export function animoBorgo(b: Borgo, abitanti: number): 'covo' | 'freddo' | 'riconoscente' | 'devoto' {
  if (b.covo !== undefined) return 'covo';
  const x = abitanti > 0 ? b.grazie / abitanti : 0;
  return x >= 3 ? 'devoto' : x >= BORGHI.riconoscente ? 'riconoscente' : 'freddo';
}

// ---------------------------------------------------------------- le reclute dei borghi

/** Le reclute che ciascun borgo amico può ancora mandare quest'anno, dal più grato. Nessuna da un borgo appestato, né con la peste in città. */
export function recluteBorghi(p: Player, q: number): { i: number; nome: string; animo: 'riconoscente' | 'devoto'; resta: number }[] {
  // da messere (il contado, src/domain/contado.ts) i borghi non mandano reclute né soccorso
  if (p.caduto !== undefined || p.contado || pesteCitta(p, q)) return [];
  return (p.borghi ?? []).flatMap((b, i) => {
    const abitanti = abitantiDi(b, i, q), animo = animoBorgo(b, abitanti);
    if ((animo !== 'riconoscente' && animo !== 'devoto') || borgoMalato(p, i, q)) return [];
    const gia = b.reclute?.q === q ? b.reclute.n : 0;
    // ogni recluta consuma gratitudine: non se ne prendono più di quante ne lascino il borgo almeno riconoscente
    const perGrazie = Math.floor((b.grazie - abitanti * BORGHI.riconoscente) / BORGHI.reclute.grazie);
    const resta = Math.max(0, Math.min(Math.floor(abitanti * BORGHI.reclute[animo]) - gia, perGrazie));
    return resta > 0 ? [{ i, nome: b.nome, animo, resta }] : [];
  }).sort((a, b) => p.borghi![b.i].grazie / abitantiDi(p.borghi![b.i], b.i, q) - p.borghi![a.i].grazie / abitantiDi(p.borghi![a.i], a.i, q));
}

/** Reclute che i borghi amici mandano ancora quest'anno, in tutto. */
export const recluteDisponibili = (p: Player, q: number) => recluteBorghi(p, q).reduce((a, r) => a + r.resta, 0);

/** Scudi a testa per una recluta dei borghi, con le armi che costano `armi`. */
export const costoReclutaBorgo = (armi: number) => armi + BORGHI.reclute.ingaggio;

/** Prende `n` reclute dai borghi amici, dal più grato: consuma la loro gratitudine. Ritorna quante da ciascun borgo (non tocca scudi né soldati). */
export function arruolaDaiBorghi(p: Player, q: number, n: number): { nome: string; n: number }[] {
  const out: { nome: string; n: number }[] = [];
  let manca = n;
  for (const r of recluteBorghi(p, q)) {
    const k = Math.min(manca, r.resta);
    if (k <= 0) break;
    const b = p.borghi![r.i];
    b.reclute = { q, n: (b.reclute?.q === q ? b.reclute.n : 0) + k };
    b.grazie = Math.max(0, b.grazie - k * BORGHI.reclute.grazie);
    out.push({ nome: b.nome, n: k });
    manca -= k;
  }
  return out;
}

// ---------------------------------------------------------------- l'aiuto dei borghi in battaglia

/**
 * Chi mandano i borghi amici in aiuto a chi difende la città, se il messaggero passa: le reclute di quest'anno (recluteBorghi)
 * come soldati, e BORGHI.soccorso.servi servi armati per ognuna; `da`: quanti uomini in tutto da ciascun borgo.
 * Le reclute (e la gratitudine che costano) le consuma perdeSoccorso, se il soccorso arriva.
 */
export function soccorsoBorghi(p: Player, q: number): { soldati: number; servi: number; da: { borgo: number; n: number }[] } {
  const rr = recluteBorghi(p, q), k = BORGHI.soccorso.servi;
  const soldati = rr.reduce((a, r) => a + r.resta, 0);
  return { soldati, servi: soldati * k, da: rr.map(r => ({ borgo: r.i, n: r.resta * (1 + k) })) };
}

/**
 * Dopo la battaglia, se il soccorso dei borghi è arrivato: i soldati mandati erano le reclute dell'anno (le consuma, con la
 * gratitudine, come arruolaDaiBorghi); i caduti li perdono gli abitanti di ciascun borgo, secondo quanti uomini aveva mandato.
 * Ritorna quanti abitanti ha perso ciascun borgo.
 */
export function perdeSoccorso(p: Player, q: number, s: CadutiSoccorso): { borgo: number; n: number }[] {
  if (s.reclute > 0) arruolaDaiBorghi(p, q, s.reclute);
  for (const c of s.citta ?? []) perdeVicina(p, c.citta, c.mandati, c.caduti);
  const tot = s.da.reduce((a, d) => a + d.n, 0), caduti = Math.min(Math.max(0, Math.round(s.caduti)), tot);
  let resto = caduti;
  return s.da.flatMap((d, j) => {
    const b = p.borghi?.[d.borgo];
    const k = j === s.da.length - 1 ? resto : Math.min(resto, Math.round((caduti * d.n) / Math.max(1, tot)));
    resto -= k;
    // gli uomini di una città vicina (src/domain/vicine.ts): li piange la città
    if (d.citta !== undefined) {
      perdeVicina(p, d.citta, d.n, k);
      return [];
    }
    if (!b || k <= 0) return [];
    const ora = abitantiDi(b, d.borgo, q), inizio = BORGHI.abitanti[d.borgo % BORGHI.abitanti.length];
    b.anime = Math.max(Math.round(inizio * BORGHI.anime.min), ora - k);
    return [{ borgo: d.borgo, n: ora - b.anime }];
  });
}

// ---------------------------------------------------------------- la crescita e il vassallaggio

/** Di quanto cresce quest'anno il borgo i, in quote dei suoi abitanti (negativo: cala). */
export function tassoBorgo(p: Player, i: number, r: RichiestaBorgo, q: number): number {
  const a = BORGHI.anime, b = p.borghi![i];
  if (borgoMalato(p, i, q)) return a.peste;
  const sfamato = r.misure > 0 ? Math.min(1, r.dato / r.misure) : 0;
  const base = r.annata === 'carestia' ? a.carestia + (a.sfamato - a.carestia) * sfamato : a[r.annata];
  const chiesti = chiedonoUomini(p, i, r, q)?.chiesti ?? 0;
  const tasso = base + (chiesti ? a.lavoro * Math.min(1, uominiPartiti(p, q, i) / chiesti) : 0);
  return b.covo !== undefined ? Math.min(0, tasso) : tasso;
}

/** Fine dell'anno: gli abitanti dei borghi cambiano secondo l'annata, la peste e l'aiuto avuto. */
export function crescitaBorghi(p: Player, rr: RichiestaBorgo[], q: number): void {
  (p.borghi ?? []).forEach((b, i) => {
    const r = rr[i], ora = abitantiDi(b, i, q), inizio = BORGHI.abitanti[i % BORGHI.abitanti.length];
    if (!r) return;
    const dopo = Math.round(ora * (1 + tassoBorgo(p, i, r, q)));
    b.anime = Math.max(Math.round(inizio * BORGHI.anime.min), Math.min(Math.round(inizio * BORGHI.anime.max), dopo));
    b.variazione = b.anime - ora;
  });
}

/**
 * Il vassallaggio dei borghi: da conte in su (`rango` oltre 1) ogni borgo paga la quota BORGHI.vassallaggio di quello che
 * pagherebbe un signore messere (`perGrado` scudi per grado di differenza). Non pagano i covi di briganti né il borgo appestato.
 */
export function vassallaggioBorghi(p: Player, q: number, rango: number, perGrado: number): { borgo: number; scudi: number }[] {
  const scudi = INT(Math.max(0, rango - 1) * perGrado * BORGHI.vassallaggio);
  if (scudi <= 0) return [];
  return (p.borghi ?? []).flatMap((b, borgo) => (b.covo !== undefined || b.presoDa !== undefined || borgoMalato(p, borgo, q) ? [] : [{ borgo, scudi }]));
}

// ---------------------------------------------------------------- gli uomini per i borghi

/** Uomini partiti per i borghi nell'anno q (o per il solo borgo i). */
export const uominiPartiti = (p: Player, q: number, i?: number) =>
  (p.uominiFuori ?? []).reduce((a, u) => a + (u.q === q && (i === undefined || u.borgo === i) ? u.n : 0), 0);

/**
 * Gli uomini che il borgo i chiede quest'anno: quanti in tutto, quanti ne aspetta ancora, e la paga a testa (null: non ne
 * chiede). Non chiedono i covi, il borgo appestato, né nessuno se la peste è in città. Non usa i numeri a sorte del motore.
 */
export function chiedonoUomini(p: Player, i: number, r: RichiestaBorgo, q: number): { chiesti: number; resta: number; paga: number } | null {
  const b = p.borghi?.[i], l = BORGHI.lavoro;
  if (!b || b.covo !== undefined || pesteCitta(p, q) || borgoMalato(p, i, q)) return null;
  const rnd = new Mulberry32(mix(b.seme, q, 0x1a407));
  if (rnd.next() >= l.chance[r.annata]) return null;
  const [da, a] = l.uomini, chiesti = Math.max(5, Math.round((r.abitanti * (da + rnd.next() * (a - da))) / 5) * 5);
  return { chiesti, resta: Math.max(0, chiesti - uominiPartiti(p, q, i)), paga: l.paga[r.annata] };
}

/** Servi senza lavoro, che possono partire per i borghi: né nelle botteghe né nei campi. */
export const disoccupati = (p: Player) => Math.max(0, Math.floor(serviLiberi(p)));

/** Manda `n` disoccupati al borgo i per un anno: pagano subito. */
export function mandaUomini(p: Player, i: number, r: RichiestaBorgo, n: number, q: number): ActionResult & { scudi?: number } {
  const c = chiedonoUomini(p, i, r, q);
  if (!c) return { ok: false, reason: 'quest\'anno il borgo non chiede uomini' };
  if (n <= 0 || !Number.isInteger(n)) return { ok: false, reason: 'numero non valido' };
  if (n > c.resta) return { ok: false, reason: `${p.borghi![i].nome} non chiede tanti uomini` };
  if (n > disoccupati(p)) return { ok: false, reason: 'non avete tanti servi senza lavoro' };
  const b = p.borghi![i], gia = p.uominiFuori?.find(u => u.q === q && u.borgo === i);
  if (gia) gia.n += n;
  else (p.uominiFuori ??= []).push({ borgo: i, n, q });
  p.servi -= n;
  // per un anno vivono nel borgo: ne contano gli abitanti (dal 2026-12-21)
  b.anime = abitantiDi(b, i, q) + n;
  p.scudi += n * c.paga;
  b.grazie = conTetto(b.grazie + n * BORGHI.lavoro.grazie, r.abitanti);
  return { ok: true, scudi: n * c.paga };
}

/**
 * Tornano gli uomini partiti l'anno scorso. Se la peste è in città aspettano fuori; se è nel borgo dov'erano, una parte non
 * torna. Ritorna chi è tornato, e quanti sono morti.
 */
export function tornanoUomini(p: Player, q: number): { borgo: number; n: number; morti: number }[] {
  if (!p.uominiFuori?.length || pesteCitta(p, q)) return [];
  const out = p.uominiFuori.filter(u => u.q < q).map(u => {
    const morti = borgoMalato(p, u.borgo, q) ? Math.round(u.n * BORGHI.lavoro.peste) : 0;
    return { borgo: u.borgo, n: u.n - morti, morti };
  });
  if (!out.length) return out;
  p.uominiFuori = p.uominiFuori.filter(u => u.q >= q);
  if (!p.uominiFuori.length) delete p.uominiFuori;
  p.servi += out.reduce((a, u) => a + u.n, 0);
  // lasciano il borgo (i morti di peste li ha già tolti la peste)
  for (const u of out) {
    const b = p.borghi?.[u.borgo];
    if (b) b.anime = Math.max(Math.round(BORGHI.abitanti[u.borgo % BORGHI.abitanti.length] * BORGHI.anime.min), abitantiDi(b, u.borgo, q) - u.n);
  }
  return out;
}

// ---------------------------------------------------------------- gli uomini dei borghi in città

/**
 * Quante braccia mancano in città per aprire un mercato nuovo (la bottega che ne vuole meno); null: ce ne sono abbastanza, e
 * non si chiama nessuno. Prima del 2026-12-28 si chiamava solo coi servi liberi a zero: con 200 liberi e 300 per un mercato
 * non arrivava nessuno.
 */
export function serviMancanti(p: Player): number | null {
  const l = Math.floor(serviLiberi(p));
  return l < CITTA.addettiMercato ? CITTA.addettiMercato - l : null;
}

/** Uomini chiamati dal borgo i (o da tutti) nell'anno q. */
export const uominiChiamati = (p: Player, q: number, i?: number) =>
  (p.uominiDentro ?? []).reduce((a, u) => a + (u.q === q && (i === undefined || u.borgo === i) ? u.n : 0), 0);

/**
 * Gli uomini che il borgo i può mandare in città per un anno, quando mancano braccia (servi liberi a zero o sotto): solo un
 * borgo in buoni rapporti, sano, non un covo, e non con la peste in città. Quanti: una quota dei suoi abitanti (lavoro.dati);
 * la paga a testa è quella che il borgo dà per i vostri (lavoro.paga). null: non ne manda.
 */
export function offronoUomini(p: Player, i: number, r: RichiestaBorgo, q: number): { max: number; resta: number; paga: number } | null {
  const b = p.borghi?.[i], l = BORGHI.lavoro;
  if (!b || p.contado || b.covo !== undefined || pesteCitta(p, q) || borgoMalato(p, i, q) || !buoniRapporti(b, r)) return null;
  const max = Math.max(5, Math.round((abitantiDi(b, i, q) + uominiChiamati(p, q, i)) * l.dati / 5) * 5);
  return { max, resta: Math.max(0, max - uominiChiamati(p, q, i)), paga: l.paga[r.annata] };
}

/** Si chiamano `n` uomini dal borgo i: si pagano subito, lavorano in città fino all'anno dopo, dopo il raccolto. */
export function chiamaUomini(p: Player, i: number, r: RichiestaBorgo, n: number, q: number): ActionResult & { scudi?: number } {
  const c = offronoUomini(p, i, r, q);
  if (!c) return { ok: false, reason: 'il borgo non vi manda uomini' };
  if (n <= 0 || !Number.isInteger(n)) return { ok: false, reason: 'numero non valido' };
  if (n > c.resta) return { ok: false, reason: `${p.borghi![i].nome} non ha tanti uomini da mandare` };
  const scudi = n * c.paga;
  if (p.scudi - scudi < -p.credito) return { ok: false, reason: 'tesoro e credito insufficienti' };
  const b = p.borghi![i], gia = p.uominiDentro?.find(u => u.q === q && u.borgo === i);
  if (gia) gia.n += n;
  else (p.uominiDentro ??= []).push({ borgo: i, n, q });
  p.servi += n;
  p.scudi -= scudi;
  b.anime = Math.max(0, abitantiDi(b, i, q) - n);
  return { ok: true, scudi };
}

/** Tornano a casa gli uomini dei borghi chiamati l'anno scorso (dopo il raccolto): chi è ancora in città. */
export function partonoUomini(p: Player, q: number): { borgo: number; n: number }[] {
  if (!p.uominiDentro?.length) return [];
  const via = p.uominiDentro.filter(u => u.q < q);
  if (!via.length) return [];
  p.uominiDentro = p.uominiDentro.filter(u => u.q >= q);
  if (!p.uominiDentro.length) delete p.uominiDentro;
  return via.map(u => {
    const k = Math.min(u.n, Math.max(0, Math.floor(p.servi)));
    p.servi -= k;
    const b = p.borghi?.[u.borgo];
    if (b) b.anime = abitantiDi(b, u.borgo, q) + k;
    return { borgo: u.borgo, n: k };
  });
}

// ---------------------------------------------------------------- i mercanti dei borghi

/** Un mercante che viene da un borgo amico: paga `extra` scudi in più degli altri, per `resta` unità ancora. */
export interface MercanteBorgo { nome: string; borgo: Borgo; extra: number; resta: number; porta: number }

/** I mercanti dei borghi amici per una merce, da chi paga meglio: più il borgo vi è grato, più pagano, comprano e portano. */
export function mercantiBorghi(p: Player, q: number, merce: string): MercanteBorgo[] {
  if (p.caduto !== undefined || pesteCitta(p, q)) return [];
  return (p.borghi ?? []).flatMap((borgo, i) => {
    const abitanti = abitantiDi(borgo, i, q), animo = animoBorgo(borgo, abitanti);
    if ((animo !== 'riconoscente' && animo !== 'devoto') || borgoMalato(p, i, q)) return [];
    const m = BORGHI.mercanti[animo], gia = borgo.comprato?.q === q ? borgo.comprato.merci[merce] ?? 0 : 0;
    return [{ nome: borgo.nome, borgo, extra: m.extra, resta: Math.max(0, Math.round(abitanti * m.compra) - gia), porta: m.porta }];
  }).sort((a, b) => b.extra - a.extra);
}

/** Vende `qty` unità prima ai mercanti dei borghi: ritorna gli scudi in più del prezzo comune, e quante ne hanno prese. */
export function vendiAiBorghi(p: Player, q: number, merce: string, qty: number): { extra: number; qty: number } {
  const out = { extra: 0, qty: 0 };
  for (const m of mercantiBorghi(p, q, merce)) {
    const k = Math.min(m.resta, qty - out.qty);
    if (k <= 0) continue;
    if (m.borgo.comprato?.q !== q) m.borgo.comprato = { q, merci: {} };
    const merci = m.borgo.comprato!.merci;
    merci[merce] = (merci[merce] ?? 0) + k;
    out.extra += k * m.extra;
    out.qty += k;
  }
  return out;
}

/** Voce del saldo dei cittadini: da −1 (covi di briganti) a +1 (borghi devoti). */
export function voceBorghi(p: Player, rr: RichiestaBorgo[]): { voce: string; punti: number; peso: number } | null {
  const bb = p.borghi;
  if (!bb?.length) return null;
  const punti = bb.reduce((a, b, i) => a + (b.covo !== undefined ? -1 : Math.min(1, (rr[i]?.abitanti ? b.grazie / rr[i].abitanti : 0) / 3)), 0) / bb.length;
  return { voce: 'i borghi vicini', punti: Math.round(punti * 100) / 100, peso: 1 };
}
