/**
 * I borghi vicini (opzione `borghi`): ogni signore ha tre borghi attorno al feudo, con le loro annate. Quando un
 * borgo ha l'annata cattiva chiede grano, nella fase del grano: si può vendergliene (scudi, e i figli dei borghi
 * vengono a servire nel feudo), donarlo (più gente, e tanta gratitudine) o prestarlo (torna con un quarto in più).
 * Chi rifiuta un borgo in carestia lo perde, a lungo andare; chi è stato generoso, nelle sue carestie riceve grano
 * dai borghi riconoscenti. Le annate dei borghi non usano i numeri a sorte del motore.
 *
 * È il contrappeso del popolo sazio (src/domain/sazieta.ts): il grano che il popolo non mangia più ha qui il suo uso.
 */
import { CYCLE_YEARS, makeCycle, PRICE_BAND } from './annate';
import { natiMediPerMisura } from './economy';
import { Mulberry32 } from './rng';
import type { AnnataKind, Player } from './types';

export const BORGHI = {
  /** abitanti di ciascun borgo nel 900: piccole cittadine, che contano molto per un feudo piccolo e poco per uno grande */
  abitanti: [300, 500, 700],
  /** crescita annua dei borghi */
  crescita: 0.03,
  /** misure chieste per abitante, secondo l'annata del borgo */
  chiesta: { carestia: 8, media: 3, buona: 0.5 } as Record<AnnataKind, number>,
  /** probabilità che un borgo abbia l'annata del feudo (la carestia di tutto il reame) */
  stessaAnnata: 0.4,
  /** gente che arriva per misura, in multipli dei nati per misura distribuita: vendendo e donando */
  gente: { vendi: 1, dona: 1.5, presta: 0.4 },
  /** gratitudine per misura data */
  grazie: { vendi: 0.1, dona: 1, presta: 0.3 },
  /** quota del prestito in più che torna */
  interesse: 0.25,
  /** quota della gratitudine che resta l'anno seguente */
  memoria: 0.8,
  /** tetto della gratitudine, in misure per abitante */
  tetto: 6,
  /** gratitudine persa per un rifiuto, in quote della richiesta */
  sgarbo: 0.5,
  /** nelle carestie del feudo un borgo riconoscente manda al più tante misure per abitante */
  aiuto: 3,
  /** rifiuti in `finestra` anni oltre i quali il borgo si stacca */
  rifiuti: 3,
  finestra: 10,
};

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
  /** anno in cui il borgo si è staccato dal feudo */
  staccato?: number;
}

/** La richiesta di un borgo nell'anno, con quello che gli è già stato dato. */
export interface RichiestaBorgo {
  annata: AnnataKind;
  abitanti: number;
  /** misure chieste (0: non chiede) */
  misure: number;
  /** prezzo a cui compra, per mille misure */
  prezzo: number;
  /** misure già date quest'anno */
  dato: number;
}

const NOMI = [
  'Pieve di Sotto', 'Villanova', 'Montalto', 'Casalvecchio', 'Borgo San Michele', 'Castelnuovo', 'Fontanella', 'Rivalta', 'Campagnola',
  'Sant\'Angelo', 'Pratovecchio', 'Valdiporto', 'Colle Alto', 'Ponte di Pietra', 'Casale', 'San Vito', 'Torricella', 'Vigna Vecchia',
  'Molino del Rio', 'Selvapiana', 'Borgo dei Frati', 'Acquaviva', 'San Lorenzo', 'Poggio Rosso', 'Castagneto', 'Canneto', 'Roccabruna',
];

const mix = (...xs: number[]) => xs.reduce((h, v) => Math.imul(h ^ v, 16777619) >>> 0, 2166136261);

/** I tre borghi di un signore (il nome dipende dal feudo). */
export function creaBorghi(p: Player, salt: number): Borgo[] {
  return BORGHI.abitanti.map((_, i) => ({ nome: NOMI[(p.feudo * 3 + i) % NOMI.length], seme: mix(salt, p.feudo, i, 0xb0261), grazie: 0, rifiuti: [] }));
}

/** Annata del borgo nell'anno q: a volte quella del feudo (la carestia del reame), altrimenti la sua. */
export function annataBorgo(b: Borgo, q: number, delFeudo: AnnataKind): AnnataKind {
  const r = new Mulberry32(mix(b.seme, q, 0x5a5a));
  if (r.next() < BORGHI.stessaAnnata) return delFeudo;
  const ciclo = Math.floor(q / CYCLE_YEARS), gen = new Mulberry32(mix(b.seme, ciclo));
  const s = makeCycle(() => gen.next());
  return ({ b: 'buona', m: 'media', c: 'carestia' } as const)[s[q % CYCLE_YEARS] as 'b' | 'm' | 'c'];
}

/** Abitanti del borgo i nell'anno q. */
export const abitantiBorgo = (i: number, q: number) => Math.round(BORGHI.abitanti[i % BORGHI.abitanti.length] * (1 + BORGHI.crescita) ** q);

/** Le richieste dei borghi del signore nell'anno q (un borgo staccato non chiede più). */
export function richiesteBorghi(p: Player, q: number, delFeudo: AnnataKind): RichiestaBorgo[] {
  return (p.borghi ?? []).map((b, i) => {
    const annata = annataBorgo(b, q, delFeudo), abitanti = abitantiBorgo(i, q);
    const band = PRICE_BAND[annata], r = new Mulberry32(mix(b.seme, q, 0x9e37)).next();
    return { annata, abitanti, misure: b.staccato === undefined ? Math.round(abitanti * BORGHI.chiesta[annata]) : 0, prezzo: Math.round(band.min + r * (band.max - band.min)), dato: 0 };
  });
}

/** Gente che arriva dal borgo per `qty` misure date nel modo scelto. */
export const genteDalBorgo = (p: Player, qty: number, scelta: SceltaBorgo) => Math.max(0, Math.floor(qty * natiMediPerMisura(Math.max(0, p.servi)) * BORGHI.gente[scelta]));

/** Gratitudine con il tetto del borgo. */
const conTetto = (v: number, abitanti: number) => Math.max(0, Math.min(v, abitanti * BORGHI.tetto));

export interface EsitoBorgo { ok: true; scudi: number; gente: number }

/** Dà grano a un borgo che lo chiede: vendendolo, donandolo o prestandolo. */
export function daiAlBorgo(p: Player, b: Borgo, r: RichiestaBorgo, scelta: SceltaBorgo, qty: number, q: number): EsitoBorgo | { ok: false; reason: string } {
  if (b.staccato !== undefined) return { ok: false, reason: `${b.nome} non vuole più niente da voi` };
  if (qty <= 0 || !Number.isInteger(qty)) return { ok: false, reason: 'quantità non valida' };
  if (qty > r.misure - r.dato) return { ok: false, reason: `${b.nome} non chiede tanto grano` };
  if (qty > p.grano) return { ok: false, reason: 'non possedete tanto grano' };
  if (scelta === 'presta' && b.prestito) return { ok: false, reason: `${b.nome} deve ancora rendervi il grano dell'ultimo prestito` };
  const scudi = scelta === 'vendi' ? (qty * r.prezzo) / 1000 : 0, gente = genteDalBorgo(p, qty, scelta);
  p.grano -= qty;
  p.scudi += scudi;
  p.servi += gente;
  r.dato += qty;
  b.grazie = conTetto(b.grazie + qty * BORGHI.grazie[scelta], r.abitanti);
  if (scelta === 'presta') b.prestito = { qty: Math.round(qty * (1 + BORGHI.interesse)), q };
  return { ok: true, scudi, gente };
}

/** Che cosa succede all'inizio dell'anno, prima del mercato del grano. */
export interface InizioBorghi {
  /** grano reso dai prestiti, per borgo */
  resi: { borgo: number; qty: number }[];
  /** grano mandato in aiuto nella carestia del feudo, per borgo */
  aiuti: { borgo: number; qty: number }[];
}

/**
 * Inizio dell'anno: la gratitudine si consuma, i prestiti tornano (se il borgo non è in carestia) e, se il feudo è
 * in carestia, i borghi riconoscenti che non lo sono mandano grano.
 */
export function inizioBorghi(p: Player, rr: RichiestaBorgo[], q: number, delFeudo: AnnataKind): InizioBorghi {
  const out: InizioBorghi = { resi: [], aiuti: [] };
  (p.borghi ?? []).forEach((b, i) => {
    const r = rr[i];
    b.grazie = Math.floor(b.grazie * BORGHI.memoria);
    if (b.staccato !== undefined) return;
    if (b.prestito && b.prestito.q < q && r.annata !== 'carestia') {
      p.grano += b.prestito.qty;
      out.resi.push({ borgo: i, qty: b.prestito.qty });
      delete b.prestito;
    }
    if (delFeudo === 'carestia' && r.annata !== 'carestia' && b.grazie > 0) {
      const qty = Math.min(b.grazie, r.abitanti * BORGHI.aiuto);
      if (qty > 0) {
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
 * pochi anni il borgo si stacca. Ritorna i borghi rifiutati e quelli che si sono staccati.
 */
export function chiudiBorghi(p: Player, rr: RichiestaBorgo[], q: number): { rifiutati: number[]; staccati: number[] } {
  const rifiutati: number[] = [], staccati: number[] = [];
  (p.borghi ?? []).forEach((b, i) => {
    const r = rr[i];
    if (!r || b.staccato !== undefined || r.annata !== 'carestia' || r.misure <= 0 || r.dato > 0) return;
    rifiutati.push(i);
    b.grazie = Math.max(0, b.grazie - r.misure * BORGHI.sgarbo);
    b.rifiuti = [...b.rifiuti.filter(x => x > q - BORGHI.finestra), q];
    if (b.rifiuti.length >= BORGHI.rifiuti) {
      b.staccato = q;
      delete b.prestito;
      b.grazie = 0;
      staccati.push(i);
    }
  });
  return { rifiutati, staccati };
}

/** Come vi guarda il borgo, a parole (il numero resta nascosto). */
export function animoBorgo(b: Borgo, abitanti: number): 'ostile' | 'freddo' | 'riconoscente' | 'devoto' {
  if (b.staccato !== undefined) return 'ostile';
  const x = abitanti > 0 ? b.grazie / abitanti : 0;
  return x >= 3 ? 'devoto' : x >= 0.75 ? 'riconoscente' : 'freddo';
}

/** Voce del saldo dei cittadini: da −1 (borghi staccati) a +1 (borghi devoti). */
export function voceBorghi(p: Player, rr: RichiestaBorgo[]): { voce: string; punti: number; peso: number } | null {
  const bb = p.borghi;
  if (!bb?.length) return null;
  const punti = bb.reduce((a, b, i) => a + (b.staccato !== undefined ? -1 : Math.min(1, (rr[i]?.abitanti ? b.grazie / rr[i].abitanti : 0) / 3)), 0) / bb.length;
  return { voce: 'i borghi vicini', punti: Math.round(punti * 100) / 100, peso: 1 };
}
