/**
 * Le vie dei mercanti: i sei beni (2026-12-22, prima vino e manufatti).
 *
 * - Ogni feudo produce due beni (BENI_FEUDO): uno dai campi e uno dalle officine. Ogni bene lo producono tre feudi.
 * - I campi (vigneti, uliveti, pascoli) si piantano nei dispendimenti su 25 acri del feudo, che smettono di dare grano al
 *   raccolto. Ogni anno danno il bene dei campi del feudo (vino, olio o lana), più nelle annate buone.
 * - Le officine (gli opifici di prima): oltre alla gabella sul commerzio, producono il bene delle officine del feudo
 *   (ferro, panni o sale), più se gli artigiani sono contenti.
 * - Due classi (CLASSE): i beni della tavola (vino, olio, sale) vanno ai banchetti e alle nozze, quelli d'arredo (panni,
 *   ferro, lana) al palazzo e alla cattedrale. Chi non produce una classe la compra.
 * - Vino e olio in magazzino si guastano un poco ogni anno; gli altri no.
 * - Mercanti di passaggio: ogni anno comprano qualunque quantità, pagando subito ma poco (il prezzo cambia di anno in
 *   anno e da bene a bene).
 * - Al mercato i mercanti di passaggio anche vendono: poca merce, al più FORESTIERI_MAX unità l'anno per bene, qualche
 *   scudo più cara di quanto la pagano; si paga e si riceve subito. Con la Dinastia, quando c'è un re, costano di più.
 * - Con i borghi vicini, alcuni vengono dai borghi riconoscenti: pagano di più, per una quantità limitata, e portano
 *   altra merce da vendere.
 * - Il fondaco fra signori non c'è più (1.17.0): i banchi e le carovane dei salvataggi vecchi si chiudono da soli
 *   (sellUnsold, settleCaravans).
 * - Salvataggi di prima dei sei beni: i manufatti diventano il bene delle officine del feudo, i vigneti i suoi campi
 *   (normalizzaMerci).
 */
import { mercantiBorghi, pesteCitta, vendiAiBorghi } from '../../domain/borghi';
import { INT } from '../../domain/economy';
import { livelloMid, livelloOf, umoreOf, workFactor } from '../../domain/gabelle';
import { ACRI_PER_ACQUISTO, COSTS } from '../../domain/investments';
import { Mulberry32 } from '../../domain/rng';
import type { Game } from '../../domain/turn';
import type { ActionResult, Player } from '../../domain/types';
import type { EventoViaggio } from './carovane';
import { bonusOf } from './geografia';
import { haOpera } from '../../domain/ere';

/** Le ere: una carovana viaggia più veloce se chi spedisce o chi riceve ha costruito strade e ponti. */
export const conStrade = (...ps: Player[]) => ps.some(p => haOpera(p, 'strade'));

export type Merce = 'vino' | 'panni' | 'olio' | 'lana' | 'ferro' | 'sale';
/** L'ordine conta: le note della cronaca salvano l'indice (0 vino e 1 panni, dove prima c'erano vino e manufatti). */
export const MERCI: Merce[] = ['vino', 'panni', 'olio', 'lana', 'ferro', 'sale'];
export type MerceCampo = 'vino' | 'olio' | 'lana';
export type MerceOfficina = 'ferro' | 'panni' | 'sale';
export const MERCI_CAMPO: MerceCampo[] = ['vino', 'olio', 'lana'];
export const MERCI_OFFICINA: MerceOfficina[] = ['ferro', 'panni', 'sale'];
export const daiCampi = (m: Merce): m is MerceCampo => (MERCI_CAMPO as Merce[]).includes(m);

/** I due beni di ciascun feudo, nello stesso ordine di FEUDI: uno dei campi e uno delle officine. */
export const BENI_FEUDO: readonly { campo: MerceCampo; officina: MerceOfficina }[] = [
  { campo: 'lana', officina: 'ferro' }, // Taurinum: pascoli alpini e miniere delle valli
  { campo: 'lana', officina: 'panni' }, // Mediolanum: lana della pianura, tessitori
  { campo: 'vino', officina: 'ferro' }, // Verona: Valpolicella e ferro delle Alpi
  { campo: 'vino', officina: 'sale' }, // Ravenna: vigne di Romagna e saline
  { campo: 'olio', officina: 'panni' }, // Roma: uliveti della Sabina, tessitori
  { campo: 'lana', officina: 'ferro' }, // Beneventum: greggi dell'Appennino, fabbri
  { campo: 'vino', officina: 'panni' }, // Neapolis: vigne di Campania, tessitori
  { campo: 'olio', officina: 'sale' }, // Barium: uliveti di Puglia e saline
  { campo: 'olio', officina: 'sale' }, // Panormus: uliveti di Sicilia e saline di Trapani
];
export const beniDi = (feudo: number) => BENI_FEUDO[feudo] ?? BENI_FEUDO[0];
/** Il feudo produce questo bene. */
export const produceIl = (feudo: number, m: Merce) => beniDi(feudo).campo === m || beniDi(feudo).officina === m;

/** Le due classi: la tavola (banchetti, nozze) e l'arredo (palazzo, cattedrale). */
export type Classe = 'tavola' | 'arredo';
export const CLASSI: Classe[] = ['tavola', 'arredo'];
export const CLASSE: Record<Merce, Classe> = { vino: 'tavola', olio: 'tavola', sale: 'tavola', panni: 'arredo', ferro: 'arredo', lana: 'arredo' };
export const CLASSE_NOME: Record<Classe, string> = { tavola: 'beni della tavola', arredo: "beni d'arredo" };
export const merciDi = (k: Classe) => MERCI.filter(m => CLASSE[m] === k);

export const UNITA: Record<Merce, [string, string]> = {
  vino: ['botte', 'botti'], olio: ['orcio', 'orci'], lana: ['balla', 'balle'], ferro: ['verga', 'verghe'], panni: ['pezza', 'pezze'], sale: ['sacco', 'sacchi'],
};
/** Nome del bene dopo "di": "12 botti di vino", "3 pezze di panno". */
export const NOME_MERCE: Record<Merce, string> = { vino: 'vino', olio: 'olio', lana: 'lana', ferro: 'ferro', panni: 'panno', sale: 'sale' };
/** Nome del bene da solo, per i titoli e le tabelle. */
export const TITOLO_MERCE: Record<Merce, string> = { vino: 'Vino', olio: 'Olio', lana: 'Lana', ferro: 'Ferro', panni: 'Panni', sale: 'Sale' };
/** "12 botti di vino": la quantità già scritta (con i separatori della vista). */
export const unitaDi = (m: Merce, k: number, scritto: string = String(k)) => `${scritto} ${UNITA[m][k === 1 ? 0 : 1]} di ${NOME_MERCE[m]}`;
/** I campi di ciascun bene dei campi. */
export const CAMPO: Record<MerceCampo, [string, string]> = { vino: ['vigneto', 'vigneti'], olio: ['uliveto', 'uliveti'], lana: ['pascolo', 'pascoli'] };
export const campoDi = (feudo: number, k: number) => CAMPO[beniDi(feudo).campo][k === 1 ? 0 : 1];

/** Un campo: 25 acri a vite, ulivo o pascolo, al prezzo di 25 acri di terra. */
export const VIGNETO_ACRI = ACRI_PER_ACQUISTO;
export const VIGNETO_COST = COSTS.terre;
/** Acri che restano comunque a grano. */
export const ACRI_GRANO_MIN = 250;
/** Unità del bene dei campi che un campo dà in un'annata media. */
export const RESA_CAMPO = 40;
/** Unità del bene delle officine di un'officina in un anno, con gli artigiani contenti. */
export const RESA_OFFICINA = 120;
/** Merce che si guasta in magazzino ogni anno. */
export const GUASTO: Partial<Record<Merce, number>> = { vino: 0.02, olio: 0.02 };
/** Prezzi dei mercanti di passaggio (scudi l'unità): da min a max, secondo l'anno. */
export const PREZZO_PASSAGGIO: Record<Merce, { min: number; max: number }> = Object.fromEntries(MERCI.map(m => [m, { min: 4, max: 6 }])) as Record<Merce, { min: number; max: number }>;

export type Scorte = Record<Merce, number>;
export const scorteVuote = (): Scorte => ({ vino: 0, panni: 0, olio: 0, lana: 0, ferro: 0, sale: 0 });

export interface Cantina extends Scorte {
  /** i campi del feudo (vigneti, uliveti o pascoli, secondo il suo bene dei campi): il nome resta dei salvataggi vecchi */
  vigneti: number;
  /** produzione dell'ultimo anno (per i resoconti) */
  prodotto?: { q: number } & Partial<Scorte>;
}

/** Mercanti di passaggio che vendono al mercato: al più tante unità l'anno per merce e per signore, e il ricarico sul loro prezzo d'acquisto. */
export const FORESTIERI_MAX = 50;
export const FORESTIERI_MIN = 20;
export const FORESTIERI_RICARICO = 3;
/** Con la Dinastia, dalla prima incoronazione (reDal resta anche col trono vacante), il ricarico in più dei mercanti di passaggio. */
export const RICARICO_CON_RE = 4;
/** C'è stato un re d'Italia: i mercanti di passaggio vendono ancora, ma più cari. */
export const conRe = (g: Game) => g.state.dinastia?.reDal !== undefined;

/** Merce al fondaco dei salvataggi vecchi; q: anno in cui è stata portata. */
export interface Lot { id: number; seller: number; good: Merce; qty: number; price: number; q?: number }

/** Una carovana del fondaco (salvataggi vecchi): la merce arriva al compratore, il denaro al venditore, nell'anno `arrive`. */
export interface Carovana {
  id: number;
  seller: number;
  buyer: number;
  good: Merce;
  qty: number;
  /** scudi pagati dal compratore, che il venditore incassa all'arrivo */
  paid: number;
  /** anno (q) dell'arrivo */
  arrive: number;
  /** anno (q) della partenza (assente nei salvataggi vecchi: arrive - previsti) */
  partita?: number;
  /** anni di viaggio previsti alla partenza (l'imprevisto si scopre all'arrivo) */
  previsti: number;
  /** unità perdute per strada e imprevisto del viaggio */
  perse: number;
  evento?: EventoViaggio;
  /** merce già consegnata al compratore / denaro già consegnato al venditore */
  consegnata?: boolean;
  pagata?: boolean;
}

/** Lo stato delle merci dentro lo stato dell'espansione. */
export interface MerciState {
  cantine: Cantina[];
  lots: Lot[];
  carovane: Carovana[];
  nextId: number;
  /** merce comprata quest'anno dai mercanti di passaggio, per signore (assente nei salvataggi vecchi) */
  acquisti?: (({ q: number } & Partial<Scorte>) | null)[];
}

export const emptyCantina = (): Cantina => ({ ...scorteVuote(), vigneti: 0 });

/** Campi che il feudo può avere: devono restare ACRI_GRANO_MIN acri a grano. */
export const maxVigneti = (p: Player) => Math.max(0, Math.floor((p.acri - ACRI_GRANO_MIN) / VIGNETO_ACRI));

/** Prezzi dei mercanti di passaggio nell'anno q: uguali per tutti, sorteggiati dall'anno. */
export function passingPrices(q: number): Record<Merce, number> {
  const r = new Mulberry32(((q + 1) * 2654435761) ^ 0x7e1a);
  const pick = (m: Merce) => PREZZO_PASSAGGIO[m].min + Math.floor(r.next() * (PREZZO_PASSAGGIO[m].max - PREZZO_PASSAGGIO[m].min + 1));
  // nell'ordine di MERCI: vino e panni hanno i prezzi che avevano vino e manufatti
  return Object.fromEntries(MERCI.map(m => [m, pick(m)])) as Record<Merce, number>;
}

/**
 * Merce che i mercanti di passaggio vendono al mercato nell'anno q, uguale per tutti: da FORESTIERI_MIN a
 * FORESTIERI_MAX unità per merce, a FORESTIERI_RICARICO scudi più di quanto la pagano (re: RICARICO_CON_RE in più).
 */
export function passingOffer(q: number, re = false): Record<Merce, { qty: number; price: number }> {
  const r = new Mulberry32(((q + 1) * 40503) ^ 0x51f0), buy = passingPrices(q), extra = re ? RICARICO_CON_RE : 0;
  const one = (m: Merce) => ({ qty: FORESTIERI_MIN + Math.floor(r.next() * (FORESTIERI_MAX - FORESTIERI_MIN + 1)), price: buy[m] + FORESTIERI_RICARICO + extra });
  return Object.fromEntries(MERCI.map(m => [m, one(m)])) as Record<Merce, { qty: number; price: number }>;
}

/** Quanta merce i mercanti di passaggio (e quelli dei borghi amici) vendono ancora quest'anno al signore i. */
export function passingLeft(g: Game, st: MerciState, i: number, good: Merce): number {
  const a = st.acquisti?.[i], q = g.state.q;
  const borghi = mercantiBorghi(g.state.players[i], q, good).reduce((s, m) => s + m.porta, 0);
  return Math.max(0, passingOffer(q)[good].qty + borghi - (a?.q === q ? a[good] ?? 0 : 0));
}

/** Compra dai mercanti di passaggio: si paga e si riceve subito. */
export function buyFromPassing(g: Game, st: MerciState, good: Merce, qty: number): ActionResult & { cost?: number } {
  const no = mercatoOpen(g);
  if (no) return no;
  const me = g.state.current, p = g.player, q = g.state.q, left = passingLeft(g, st, me, good);
  if (!isCount(qty)) return { ok: false, reason: 'quantità non valida' };
  if (qty > left) return { ok: false, reason: left ? `quest'anno ne hanno ancora ${left}` : `quest'anno non hanno più ${UNITA[good][1]}` };
  const cost = qty * passingOffer(q, conRe(g))[good].price;
  if (!canSpend(p, cost)) return { ok: false, reason: 'spesa oltre il credito concesso' };
  p.scudi -= cost;
  st.cantine[me][good] += qty;
  const a = (st.acquisti ??= []);
  while (a.length <= me) a.push(null);
  if (a[me]?.q !== q) a[me] = { q };
  a[me]![good] = (a[me]![good] ?? 0) + qty;
  return { ok: true, cost };
}

/** Abbondanza dell'annata per la vite: da 0,5 a 1,5 (raccolto rispetto al massimo possibile). */
export const vineYear = (raccolto: number, acri: number) => 0.5 + Math.min(1, Math.max(0, raccolto / Math.max(1, acri * 75)));

/** Unità del bene dei campi nell'anno. */
export function campiOf(p: Player, c: Cantina, abundance: number): number {
  return INT(c.vigneti * RESA_CAMPO * abundance * bonusOf(p.feudo, 'campi'));
}

/** Unità del bene delle officine nell'anno: gli artigiani scontenti lavorano meno. */
export function officineOf(p: Player): number {
  const mood = p.umore === undefined ? 1 : workFactor(livelloMid(livelloOf(umoreOf(p))));
  return INT((p.opificio - 1) * RESA_OFFICINA * mood * bonusOf(p.feudo, 'officine'));
}

/** Produzione attesa in un anno medio, per merce (zero per i beni che il feudo non produce). */
export const yearlyOutput = (p: Player, c: Cantina): Record<Merce, number> => {
  const out = scorteVuote(), b = beniDi(p.feudo);
  out[b.campo] += campiOf(p, c, 1);
  out[b.officina] += officineOf(p);
  return out;
};

/**
 * Inizio del turno: i campi tolgono grano al raccolto (e quelli di Neapolis
 * ne danno di più), poi il raccolto dei campi e il lavoro delle officine.
 * Se il feudo ha perso terre, i campi in eccesso tornano a grano.
 */
export function produce(g: Game, c: Cantina): void {
  const p = g.player, sc = g.state.scalars;
  const keep = Math.min(c.vigneti, maxVigneti(p));
  if (keep < c.vigneti) {
    p.beni = Math.max(0, (p.beni ?? 0) - (c.vigneti - keep) * VIGNETO_COST);
    c.vigneti = keep;
  }
  const abundance = vineYear(sc.raccolto, p.acri);
  const vineAcri = c.vigneti * VIGNETO_ACRI;
  sc.raccolto = INT(sc.raccolto * ((p.acri - vineAcri) / Math.max(1, p.acri)) * bonusOf(p.feudo, 'grano'));
  const b = beniDi(p.feudo), campi = campiOf(p, c, abundance), officine = officineOf(p);
  c[b.campo] += campi;
  c[b.officina] += officine;
  c.prodotto = { q: g.state.q, [b.campo]: campi, [b.officina]: officine };
}

/** Fine anno: in magazzino un po' di vino e di olio si guasta. Ritorna le unità perdute. */
export function guasta(c: Cantina): number {
  let lost = 0;
  for (const m of MERCI) {
    const k = Math.ceil(c[m] * (GUASTO[m] ?? 0));
    c[m] -= k;
    lost += k;
  }
  return lost;
}

/** Merce libera di una classe: quella in magazzino meno quella tenuta da parte (`tieni`, per bene). */
export const liberaDi = (c: Scorte, k: Classe, tieni: (m: Merce) => number = () => 0) =>
  merciDi(k).reduce((a, m) => a + Math.max(0, c[m] - tieni(m)), 0);

/** Toglie `qty` unità di una classe, prima dai beni che ne hanno di più: ritorna quante per bene (al più la merce libera). */
export function prelevaClasse(c: Scorte, k: Classe, qty: number, tieni: (m: Merce) => number = () => 0): Partial<Scorte> {
  const out: Partial<Scorte> = {};
  let resta = qty;
  while (resta > 0) {
    const m = merciDi(k).filter(x => c[x] - tieni(x) > 0).sort((a, b) => c[b] - tieni(b) - (c[a] - tieni(a)))[0];
    if (!m) break;
    const prese = Math.min(resta, c[m] - tieni(m));
    c[m] -= prese;
    out[m] = (out[m] ?? 0) + prese;
    resta -= prese;
  }
  return out;
}

/** Il bene che una vecchia nota o un vecchio salvataggio chiamava "manufatti", per il feudo. */
const daManufatti = (feudo: number): Merce => beniDi(feudo).officina;

/**
 * Salvataggi di prima dei sei beni: i manufatti in magazzino diventano il bene delle officine del feudo, i beni mancanti
 * partono da zero. Contratti, impegni e carovane di manufatti diventano di panni. Si fa una volta sola (`merci6`).
 */
export function normalizzaMerci(st: MerciState & { merci6?: boolean }, feudi: number[]): void {
  if (st.merci6) return;
  st.merci6 = true;
  st.cantine.forEach((c, i) => {
    const x = c as Cantina & { manufatti?: number };
    for (const m of MERCI) if (typeof x[m] !== 'number') x[m] = 0;
    if (typeof x.manufatti === 'number') {
      x[daManufatti(feudi[i] ?? 0)] += x.manufatti;
      delete x.manufatti;
    }
  });
  const fix = (o: { good: string }) => { if (o.good === 'manufatti') o.good = 'panni'; };
  st.lots.forEach(fix);
  st.carovane.forEach(fix);
  for (const a of st.acquisti ?? []) {
    const x = a as (Partial<Scorte> & { manufatti?: number }) | null;
    if (x && x.manufatti !== undefined) { x.panni = x.manufatti; delete x.manufatti; }
  }
}

const isCount = (n: number) => Number.isInteger(n) && n > 0;
const canSpend = (p: Player, cost: number) => p.scudi - cost >= -p.credito;

/** Pianta un campo (vigneto, uliveto o pascolo): costa come 25 acri, e i 25 acri smettono di dare grano. */
export function plantVineyard(g: Game, c: Cantina): ActionResult {
  const p = g.player;
  if (g.state.phase.kind !== 'investimenti') return { ok: false, reason: 'si pianta nei dispendimenti' };
  if (c.vigneti >= maxVigneti(p)) return { ok: false, reason: `servono più terre: ${ACRI_GRANO_MIN} acri restano a grano` };
  if (!canSpend(p, VIGNETO_COST)) return { ok: false, reason: 'tesoro e credito insufficienti' };
  p.scudi -= VIGNETO_COST;
  // il vigneto conta nella ricchezza quanto è costato, come gli altri beni
  p.beni = (p.beni ?? 0) + VIGNETO_COST;
  c.vigneti += 1;
  return { ok: true };
}

/** Con la peste in città i mercanti di passaggio non arrivano. */
export const PORTE_CHIUSE = 'c\'è la peste, e le porte della città sono chiuse';

/** Vende ai mercanti di passaggio: pagano subito, al prezzo dell'anno; quelli dei borghi amici, che si servono per primi, di più. */
export function sellToPassing(g: Game, c: Cantina, good: Merce, qty: number): ActionResult & { gain?: number; borghi?: number } {
  const k = g.state.phase.kind;
  if (k !== 'signori' && k !== 'investimenti') return { ok: false, reason: 'si vende fra signori o nei dispendimenti' };
  if (pesteCitta(g.player, g.state.q)) return { ok: false, reason: PORTE_CHIUSE };
  if (!isCount(qty)) return { ok: false, reason: 'quantità non valida' };
  if (qty > c[good]) return { ok: false, reason: `non avete tante ${UNITA[good][1]}` };
  const b = vendiAiBorghi(g.player, g.state.q, good, qty), gain = qty * passingPrices(g.state.q)[good] + b.extra;
  c[good] -= qty;
  g.player.scudi += gain;
  return { ok: true, gain, ...(b.qty ? { borghi: b.qty } : {}) };
}

// ---------------------------------------------------------------- mercato e vecchio fondaco

const mercatoOpen = (g: Game): ActionResult | null => {
  const k = g.state.phase.kind;
  return k === 'signori' || k === 'investimenti' ? null : { ok: false, reason: 'il mercato è aperto fra signori e nei dispendimenti' };
};

/** I mercanti di passaggio prendono la merce invenduta se il prezzo chiesto non supera il loro dell'anno in cui fu portata. */
export const passingTakes = (l: Lot) => l.q !== undefined && l.price <= passingPrices(l.q)[l.good];

/**
 * Salvataggi vecchi, inizio del turno del venditore: la merce rimasta al fondaco la
 * prendono i mercanti di passaggio, al prezzo chiesto, se regge (passingTakes).
 * Pagano subito; il resto torna in magazzino con settleCaravans.
 */
export function sellUnsold(st: MerciState, p: Player, i: number): Lot[] {
  const sold = st.lots.filter(l => l.seller === i && passingTakes(l));
  for (const l of sold) p.scudi += l.qty * l.price;
  st.lots = st.lots.filter(l => !sold.includes(l));
  return sold;
}

/** Scudi che il venditore incassa: solo la merce arrivata. */
export const sellerShare = (c: Carovana) => INT((c.paid * (c.qty - c.perse)) / c.qty);

/** Carovane in arrivo per il signore `i` (merce da ricevere) o da incassare. */
export const caravansTo = (st: MerciState, i: number) => st.carovane.filter(c => c.buyer === i && !c.consegnata);
export const caravansFrom = (st: MerciState, i: number) => st.carovane.filter(c => c.seller === i && !c.pagata);

/**
 * Inizio del turno del signore `i`: riceve la merce delle carovane arrivate e
 * incassa quelle vendute; la merce invenduta torna dal fondaco. Per la merce
 * perduta per strada il compratore è rimborsato e il venditore non incassa.
 */
export function settleCaravans(g: Game, st: MerciState, i: number): { received: Carovana[]; cashed: Carovana[]; back: Lot[] } {
  const q = g.state.q, p = g.state.players[i];
  const received = caravansTo(st, i).filter(c => c.arrive <= q);
  for (const c of received) {
    st.cantine[i][c.good] += c.qty - c.perse;
    p.scudi += c.paid - sellerShare(c);
    c.consegnata = true;
  }
  const cashed = caravansFrom(st, i).filter(c => c.arrive <= q);
  for (const c of cashed) {
    p.scudi += sellerShare(c);
    c.pagata = true;
  }
  st.carovane = st.carovane.filter(c => !(c.consegnata && c.pagata));
  const back = st.lots.filter(l => l.seller === i);
  for (const l of back) st.cantine[i][l.good] += l.qty;
  st.lots = st.lots.filter(l => l.seller !== i);
  return { received, cashed, back };
}
