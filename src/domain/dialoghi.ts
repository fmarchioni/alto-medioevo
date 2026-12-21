/**
 * I dialoghi a scelta, come nelle avventure: qualcuno parla, il signore risponde con una battuta fra quelle proposte, e
 * la battuta ha un effetto. Qui le regole; le battute sono in src/ui/dialoghi.ts.
 *
 * Il primo è quello di Frate Anselmo sulla peste (solo con `borghi`): si apre prima della Delibera in ogni anno di
 * epidemia, con quattro risposte. Quella scelta non torna nella stessa epidemia, e l'anno dopo ne compare una nuova. Il
 * grano si distribuisce prima che si contino i morti: la scelta vale già per l'anno in corso. Con la peste in città
 * cambia i morti, con la peste in un borgo il rischio che arrivi in città l'anno dopo; l'ultimo anno il rischio non c'è
 * più, e resta la riconoscenza del borgo. La sorte non usa i numeri del motore.
 */
import { abitantiDi, BORGHI, haLazzaretto, mix, mortiPeste, pesteOra, rischioPeste } from './borghi';
import { INT } from './economy';
import { umoreOf } from './gabelle';
import { Mulberry32 } from './rng';
import type { Player, Scalars } from './types';

export type SceltaPeste = 'soldati' | 'cantieri' | 'processione' | 'speziale' | 'rogo' | 'eredita';

/** Le risposte in due parole. */
export const NOMI_PESTE: Record<SceltaPeste, string> = {
  soldati: 'soldati al lavoro', cantieri: 'apre i cantieri', processione: 'porta il santo in processione', speziale: 'compra la triaca dello speziale', rogo: 'brucia stracci e granai infetti', eredita: 'incassa le eredità dei morti',
};

export const DIALOGO_PESTE = {
  /** l'ordine in cui le risposte compaiono, e quante se ne vedono ogni anno */
  ordine: ['soldati', 'cantieri', 'processione', 'speziale', 'rogo', 'eredita'] as SceltaPeste[],
  quante: 4,
  /** quota dei soldati che muore (senza soldati: quota dei servi della milizia), e morti in meno su cento */
  soldati: { caduti: 0.1, milizia: 0.01, morti: 10 },
  /** i cantieri affollati: rischio e morti in più, e umore perso (lo sconto è in investments.ts) */
  cantieri: { rischio: 0.1, morti: 5, umore: 10 },
  /** probabilità del miracolo, umore guadagnato o perso, offerte per servo (almeno `minimo`) */
  processione: { chance: 0.5, su: 25, giu: 15, offerte: 0.5, minimo: 500 },
  /**
   * la triaca: probabilità che funzioni (dimezza i morti, o il rischio), e il prezzo (dal 2026-12-21: prima 0,5 scudi per servo,
   * almeno 500): `salvato` scudi per ogni servo che in media salva, almeno `minimo` (costoSpeziale)
   */
  speziale: { salvato: 2.5, minimo: 100, chance: 0.5 },
  /** quota del granaio e del raccolto in vendita che va in fumo, e morti in meno su cento */
  rogo: { quota: 0.15, morti: 10 },
  /** scudi per ogni morto in città, o per ogni abitante del borgo (dal borgo al più `tettoBorgo`), e umore perso in città */
  eredita: { morto: 3, abitante: 3, tettoBorgo: 300, umore: 40 },
  /** riconoscenza del borgo aiutato l'ultimo anno, in misure per abitante */
  grazie: 1,
};

/** Le risposte già date nell'epidemia cominciata in `dal`; `morti`: quanto cambiano i morti su cento nell'anno `q`. */
export interface RispostePeste { dal: number; q: number; scelte: SceltaPeste[]; morti: number }

/** Che cosa cambia del contagio: i morti in città, il rischio dell'anno prossimo (prima e dopo), o la riconoscenza di un borgo. */
export interface Contagio { morti?: [number, number]; rischio?: [number, number]; grazie?: string }

export interface OpzionePeste {
  id: SceltaPeste;
  ok: boolean;
  /** scudi da pagare */
  costo?: number;
  contagio: Contagio;
}

export interface EsitoPeste {
  scelta: SceltaPeste;
  /** com'è andata, dove decide la sorte */
  riuscita?: boolean;
  contagio: Contagio;
  scudi: number;
  grano: number;
  /** raccolto in vendita bruciato */
  raccolto: number;
  umore: number;
  soldati: number;
  servi: number;
  /** il borgo che si è offeso */
  offeso?: string;
}

const perServo = (p: Player, x: number, minimo: number) => Math.max(minimo, Math.ceil((Math.max(0, p.servi) * x) / 100) * 100);
/**
 * Il prezzo della triaca, secondo quanto vale: i servi che in media salva (la metà delle volte dimezza i morti in città, o il
 * rischio che la peste ci arrivi dal borgo), a `salvato` scudi l'uno, in centinaia. L'ultimo anno, nel borgo, salva solo la
 * riconoscenza: il minimo.
 */
export function costoSpeziale(p: Player, q: number): number {
  const d = DIALOGO_PESTE.speziale, x = pesteOra(p, q), servi = Math.max(0, p.servi);
  const m = mortiPeste(p) / 100;
  const salvati = !x ? 0 : x.casa ? (servi * m) / 2 : (servi * m * rischioPeste(p, q)) / 2;
  return Math.max(d.minimo, Math.ceil((d.chance * salvati * d.salvato) / 100) * 100);
}

/** L'effetto sul contagio di una risposta, se riesce. */
function contagio(p: Player, q: number, id: SceltaPeste): Contagio {
  const x = pesteOra(p, q)!, d = DIALOGO_PESTE, aiuta = id === 'soldati' || id === 'speziale' || id === 'rogo';
  if (!aiuta && id !== 'cantieri') return {};
  if (x.casa) {
    const m = mortiPeste(p);
    return { morti: [m, id === 'cantieri' ? m + d.cantieri.morti : id === 'speziale' ? INT(m / 2) : Math.max(5, m - d[id as 'soldati' | 'rogo'].morti)] };
  }
  const r = rischioPeste(p, q);
  if (r) return { rischio: [r, aiuta ? r / 2 : r + d.cantieri.rischio] };
  return aiuta ? { grazie: p.borghi![x.borghi[0]].nome } : {};
}

/** Le risposte del dialogo sulla peste (null: quest'anno non c'è, o è già stato fatto). */
export function dialogoPeste(p: Player, q: number): OpzionePeste[] | null {
  const x = pesteOra(p, q), r = p.rispostePeste;
  if (!x || x.dal === undefined || !p.borghi || p.caduto !== undefined || r?.q === q) return null;
  const date = r?.dal === x.dal ? r.scelte : [];
  return DIALOGO_PESTE.ordine.filter(id => !date.includes(id)).slice(0, DIALOGO_PESTE.quante).map(id => {
    const costo = id === 'speziale' ? costoSpeziale(p, q) : undefined;
    return { id, ok: !costo || p.scudi - costo >= -p.credito, ...(costo ? { costo } : {}), contagio: contagio(p, q, id) };
  });
}

/** La risposta scelta: cambia il signore, e dice che cosa è successo. I soldati caduti li toglie l'espansione. */
export function rispondiPeste(p: Player, sc: Scalars, q: number, id: SceltaPeste, soldati: number): EsitoPeste {
  const d = DIALOGO_PESTE, x = pesteOra(p, q)!, i = x.borghi[0] ?? 0, borgo = p.borghi![i];
  const sorte = new Mulberry32(mix(p.borghi![0].seme, q, 0xd1a10)).next();
  const e: EsitoPeste = { scelta: id, contagio: contagio(p, q, id), scudi: 0, grano: 0, raccolto: 0, umore: 0, soldati: 0, servi: 0 };
  const umore = (punti: number) => {
    if (p.umore === undefined) return;
    const u = Math.max(0, Math.min(100, umoreOf(p) + punti));
    e.umore = u - p.umore;
    p.umore = u;
  };
  switch (id) {
    case 'soldati':
      if (soldati > 0) e.soldati = Math.ceil(soldati * d.soldati.caduti);
      else e.servi = Math.ceil(Math.max(0, p.servi) * d.soldati.milizia);
      break;
    case 'cantieri':
      p.cantieri = true;
      umore(-d.cantieri.umore);
      break;
    case 'processione':
      e.riuscita = sorte < d.processione.chance;
      if (e.riuscita) e.scudi = perServo(p, d.processione.offerte, d.processione.minimo);
      umore(e.riuscita ? d.processione.su : -d.processione.giu);
      break;
    case 'speziale':
      e.riuscita = sorte < d.speziale.chance;
      e.scudi = -costoSpeziale(p, q);
      if (!e.riuscita) e.contagio = {};
      break;
    case 'rogo':
      e.grano = INT(Math.max(0, p.grano) * d.rogo.quota);
      e.raccolto = INT(Math.max(0, sc.raccolto) * d.rogo.quota);
      break;
    case 'eredita':
      if (x.casa) {
        e.scudi = INT((Math.max(0, p.servi) * mortiPeste(p)) / 100) * d.eredita.morto;
        umore(-d.eredita.umore);
      } else {
        e.scudi = Math.min(d.eredita.tettoBorgo, abitantiDi(borgo, i, q) * d.eredita.abitante);
        e.offeso = borgo.nome;
        borgo.grazie = 0;
        borgo.rifiuti = [...borgo.rifiuti, q];
      }
      break;
  }
  p.scudi += e.scudi;
  p.grano -= e.grano;
  sc.raccolto -= e.raccolto;
  p.servi -= e.servi;
  const c = e.contagio, r = p.rispostePeste;
  if (c.rischio) x.rischio = c.rischio[1];
  if (c.grazie) borgo.grazie = Math.min(abitantiDi(borgo, i, q) * BORGHI.tetto, borgo.grazie + abitantiDi(borgo, i, q) * d.grazie);
  p.rispostePeste = { dal: x.dal!, q, scelte: [...(r?.dal === x.dal ? r!.scelte : []), id], morti: c.morti ? c.morti[1] - c.morti[0] : 0 };
  return e;
}

/** La risposta di un signore del computer: prima la salute, poi (a città salva) gli affari. Il facile risponde a caso. */
export function botPeste(p: Player, q: number, opzioni: OpzionePeste[], facile: boolean, rnd: () => number): SceltaPeste {
  const ok = opzioni.filter(o => o.ok).map(o => o.id);
  if (facile) return ok[INT(rnd() * ok.length)];
  const pericolo = pesteOra(p, q)!.casa || rischioPeste(p, q) > 0;
  const preferite: SceltaPeste[] = pericolo ? ['soldati', 'rogo', haLazzaretto(p) ? 'processione' : 'speziale', 'processione', 'speziale', 'cantieri'] : ['soldati', 'cantieri', 'processione', 'rogo'];
  return preferite.find(x => ok.includes(x)) ?? ok[0];
}
