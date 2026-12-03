/**
 * I borghi vicini (opzione `borghi`): ogni signore ha tre borghi attorno al feudo, con le loro annate. Quando un
 * borgo ha l'annata cattiva chiede grano, nella fase del grano: si può vendergliene (scudi, e i figli dei borghi
 * vengono a servire nel feudo), donarlo (più gente, e tanta gratitudine) o prestarlo (torna con un quarto in più).
 * Un borgo abbandonato alla fame, a lungo andare, diventa un covo di briganti (e l'imprevisto dei briganti più
 * frequente), che ogni anno ruba dai granai finché non è di nuovo riconoscente o la milizia non lo espugna; chi è stato generoso, nelle sue carestie riceve grano dai borghi
 * riconoscenti. Dai borghi in carestia vengono i profughi (src/domain/fatti.ts), dai borghi amici
 * i mercanti di passaggio che pagano meglio (src/expansions/vie-mercanti/merci.ts). Le annate dei borghi, e da quale
 * vengono profughi e briganti, non usano i numeri a sorte del motore.
 *
 * È il contrappeso del popolo sazio (src/domain/sazieta.ts): il grano che il popolo non mangia più ha qui il suo uso.
 */
import { CYCLE_YEARS, makeCycle, PRICE_BAND } from './annate';
import { INT, natiMediPerMisura } from './economy';
import { SERVO_VALUE, winChance } from './fazioni';
import { Mulberry32 } from './rng';
import type { AnnataKind, Player } from './types';

export const BORGHI = {
  /** abitanti di ciascun borgo nel 900: piccole cittadine, che contano molto per un feudo piccolo e poco per uno grande */
  abitanti: [300, 500, 700],
  /** crescita annua dei borghi */
  crescita: 0.01,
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
  /** rifiuti in `finestra` anni con i quali il borgo diventa un covo di briganti */
  rifiuti: 3,
  finestra: 10,
  /** gratitudine per abitante oltre la quale il borgo è riconoscente (e un covo torna un borgo onesto) */
  riconoscente: 0.75,
  /** peso che ogni covo aggiunge all'imprevisto dei briganti (da solo pesa 1: il 3,3% l'anno) */
  briganti: 3,
  /** grano che un covo ruba all'inizio di ogni anno: quota del granaio e del raccolto in vendita, e al più misure per abitante del borgo */
  furto: { quota: 0.05, tetto: 3 },
  /**
   * l'assalto a un covo: briganti per abitante del borgo, e scontenti del feudo che vi si uniscono (quota dei servi); quota dei servi che marcia con la milizia; quanti nemici vale un
   * soldato (come contro le orde); se la vittoria non è piena, probabilità che la banda almeno si disperda per un anno
   */
  assalto: { banda: 0.25, scontenti: 0.03, leva: 0.1, soldato: 3, mezza: 0.4 },
  /** quota degli uomini in marcia che cade, secondo l'esito (i soldati cadono la metà) */
  caduti: { vittoria: [0.05, 0.15], mezza: [0.15, 0.3], sconfitta: [0.3, 0.5] } as Record<EsitoCovo, [number, number]>,
  /** peso dei profughi fra i fatti del reame: senza borghi in carestia, e per ciascun borgo in carestia (in media fa 1, come gli altri fatti) */
  profughi: { base: 0.25, borgo: 0.75 },
  /**
   * i mercanti dei borghi amici (dove c'è il mercato delle merci): scudi in più l'unità, merce che comprano per
   * abitante e merce che portano in vendita, per ogni merce e ogni anno
   */
  mercanti: { riconoscente: { extra: 1, compra: 0.2, porta: 10 }, devoto: { extra: 2, compra: 0.4, porta: 20 } },
  /** i volontari dei borghi amici (carta Mercenari): peso che ogni borgo aggiunge alla carta, e sconto sulla paga a testa */
  volontari: { riconoscente: { peso: 0.5, sconto: 1 }, devoto: { peso: 1, sconto: 2 } },
  /** peso che ogni covo aggiunge alle decime dell'abate: i complici sono i suoi briganti */
  decime: 2,
  /**
   * la peste: in media un anno su sei colpisce la città o almeno un borgo. Non prima dell'anno `dal`, e dopo una peste
   * passano `tregua` anni; poi ogni anno scoppia con probabilità `anno`, in un luogo a caso fra la città e i tre borghi,
   * e ciascuno degli altri la prende con probabilità `contagio`. Nei `tregua` anni dopo, chi l'ha avuta chiede più grano: la città una quota della
   * domanda, i borghi tante misure per abitante.
   */
  peste: { dal: 3, tregua: 2, anno: 0.25, contagio: 0.1, domanda: 0.25, misure: 2 },
};

/** L'ultima peste attorno a un signore: l'anno, se ha colpito la sua città e quali borghi. */
export interface Peste { q: number; casa: boolean; borghi: number[] }

/** vittoria: il covo è espugnato; mezza: la banda si disperde per un anno; sconfitta */
export type EsitoCovo = 'vittoria' | 'mezza' | 'sconfitta';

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
  /** anno dell'ultimo assalto al covo */
  assalto?: number;
  /** anno in cui la banda dispersa non ruba */
  dispersi?: number;
  /** merce che i suoi mercanti hanno già comprato nell'anno q */
  comprato?: { q: number; merci: Record<string, number> };
}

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

// ---------------------------------------------------------------- la peste

/** La peste di quest'anno (assente: nessuna): le porte della città sono chiuse. */
export const pesteOra = (p: Player, q: number) => (p.peste?.q === q ? p.peste : undefined);

/** Gli anni dopo la peste: chi l'ha avuta chiede più grano. */
const dopoPeste = (p: Player, q: number) => (p.peste && q > p.peste.q && q <= p.peste.q + BORGHI.peste.tregua ? p.peste : undefined);

/** Inizio dell'anno: la peste scoppia in città o nei borghi? `salva`: la città l'ha avuta da poco, tocca solo ai borghi. */
export function tiraPeste(p: Player, q: number, salva = false): void {
  const x = BORGHI.peste, bb = p.borghi ?? [];
  if (!bb.length || q < x.dal || (p.peste && q <= p.peste.q + x.tregua)) return;
  const r = new Mulberry32(mix(bb[0].seme, q, 0x9e57e));
  if (r.next() >= x.anno) return;
  const luoghi = [...(salva ? [] : [-1]), ...bb.keys()], primo = luoghi[INT(r.next() * luoghi.length)];
  const colpiti = luoghi.filter(i => r.next() < x.contagio || i === primo);
  p.peste = { q, casa: colpiti.includes(-1), borghi: colpiti.filter(i => i >= 0) };
}

/** Misure che la città chiede in più dopo la peste. */
export const domandaDopoPeste = (p: Player, q: number, domanda: number) => (dopoPeste(p, q)?.casa ? INT(domanda * BORGHI.peste.domanda) : 0);

/** Le richieste dei borghi del signore nell'anno q (anche un covo di briganti ha fame). Con la peste le porte sono chiuse: nessuno chiede. */
export function richiesteBorghi(p: Player, q: number, delFeudo: AnnataKind): RichiestaBorgo[] {
  const chiuse = !!pesteOra(p, q), dopo = dopoPeste(p, q)?.borghi ?? [];
  return (p.borghi ?? []).map((b, i) => {
    const annata = annataBorgo(b, q, delFeudo), abitanti = abitantiBorgo(i, q);
    const band = PRICE_BAND[annata], r = new Mulberry32(mix(b.seme, q, 0x9e37)).next();
    return { annata, abitanti, misure: chiuse ? 0 : Math.round(abitanti * (BORGHI.chiesta[annata] + (dopo.includes(i) ? BORGHI.peste.misure : 0))), prezzo: Math.round(band.min + r * (band.max - band.min)), dato: 0 };
  });
}

/** Gente che arriva dal borgo per `qty` misure date nel modo scelto. */
export const genteDalBorgo = (p: Player, qty: number, scelta: SceltaBorgo) => Math.max(0, Math.floor(qty * natiMediPerMisura(Math.max(0, p.servi)) * BORGHI.gente[scelta]));

/** Gratitudine con il tetto del borgo. */
const conTetto = (v: number, abitanti: number) => Math.max(0, Math.min(v, abitanti * BORGHI.tetto));

/** redento: il borgo era un covo di briganti, e non lo è più */
export interface EsitoBorgo { ok: true; scudi: number; gente: number; redento?: boolean }

/** Dà grano a un borgo che lo chiede: vendendolo, donandolo o prestandolo. */
export function daiAlBorgo(p: Player, b: Borgo, r: RichiestaBorgo, scelta: SceltaBorgo, qty: number, q: number): EsitoBorgo | { ok: false; reason: string } {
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
  const out: InizioBorghi = { resi: [], aiuti: [] }, chiuse = !!pesteOra(p, q); // con la peste non entra grano
  (p.borghi ?? []).forEach((b, i) => {
    const r = rr[i];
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
  return { briganti, servi, soldati, chance: winChance(servi * SERVO_VALUE + soldati * a.soldato, briganti) };
}

/** L'assalto: toglie i servi caduti e cambia il borgo; i soldati caduti li toglie l'espansione. Due numeri a sorte. */
export function assaltaCovo(p: Player, b: Borgo, f: ForzeCovo, q: number, rnd: () => number): { esito: EsitoCovo; servi: number; soldati: number } {
  const x = rnd(), esito: EsitoCovo = x < f.chance ? 'vittoria' : x < f.chance + (1 - f.chance) * BORGHI.assalto.mezza ? 'mezza' : 'sconfitta';
  const [min, max] = BORGHI.caduti[esito], quota = min + (max - min) * rnd();
  const servi = INT(f.servi * quota), soldati = INT((f.soldati * quota) / 2);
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
export const pesoProfughi = (p: Player, rr: RichiestaBorgo[], q: number) => pesteOra(p, q) ? 0 : BORGHI.profughi.base + BORGHI.profughi.borgo * rr.filter(r => r.annata === 'carestia').length;

const covi = (p: Player) => (p.borghi ?? []).filter(b => b.covo !== undefined);

/** Il covo da cui vengono i briganti (nessuno: una banda qualsiasi). */
export const covoDeiBriganti = (p: Player, q: number) => unoDi(covi(p).map(b => b.nome), p, q);

/** Peso che i covi aggiungono all'imprevisto dei briganti. */
export const pesoCovi = (p: Player) => BORGHI.briganti * covi(p).length;

/** Peso che i covi aggiungono alle decime dell'abate. */
export const pesoDecime = (p: Player) => BORGHI.decime * covi(p).length;

/** I volontari dei borghi amici: il peso che aggiungono ai mercenari, e chi verrebbe (il borgo più grato). Nessuno con la peste. */
export function volontariBorghi(p: Player, q: number): { peso: number; da?: string; sconto: number } {
  const out: { peso: number; da?: string; sconto: number } = { peso: 0, sconto: 0 };
  if (pesteOra(p, q)) return out;
  (p.borghi ?? []).forEach((b, i) => {
    const animo = animoBorgo(b, abitantiBorgo(i, q));
    if (animo !== 'riconoscente' && animo !== 'devoto') return;
    const v = BORGHI.volontari[animo];
    out.peso += v.peso;
    if (v.sconto > out.sconto) Object.assign(out, { da: b.nome, sconto: v.sconto });
  });
  return out;
}

/** Come vi guarda il borgo, a parole (il numero resta nascosto). */
export function animoBorgo(b: Borgo, abitanti: number): 'covo' | 'freddo' | 'riconoscente' | 'devoto' {
  if (b.covo !== undefined) return 'covo';
  const x = abitanti > 0 ? b.grazie / abitanti : 0;
  return x >= 3 ? 'devoto' : x >= BORGHI.riconoscente ? 'riconoscente' : 'freddo';
}

// ---------------------------------------------------------------- i mercanti dei borghi

/** Un mercante che viene da un borgo amico: paga `extra` scudi in più degli altri, per `resta` unità ancora. */
export interface MercanteBorgo { nome: string; borgo: Borgo; extra: number; resta: number; porta: number }

/** I mercanti dei borghi amici per una merce, da chi paga meglio: più il borgo vi è grato, più pagano, comprano e portano. */
export function mercantiBorghi(p: Player, q: number, merce: string): MercanteBorgo[] {
  if (p.caduto !== undefined || pesteOra(p, q)) return [];
  return (p.borghi ?? []).flatMap((borgo, i) => {
    const abitanti = abitantiBorgo(i, q), animo = animoBorgo(borgo, abitanti);
    if (animo !== 'riconoscente' && animo !== 'devoto') return [];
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
