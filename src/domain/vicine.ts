/**
 * Le città vicine (vista moderna, opzione `contado`; docs/espansione-citta.md, sezioni 3 e 4): da duca la più vicina delle
 * tre città che gravitano attorno al feudo, da granduca tutte e tre. Non sono signori che giocano per vincere: sono pochi
 * numeri che cambiano ogni anno con regole semplici.
 *
 * - **Gente e forza:** la gente cresce coi buoni raccolti e cala con la carestia; i soldati sono una quota della gente,
 *   secondo la vocazione (guerriera, mista, mercantile).
 * - **Animo verso di voi:** da 0 a 100 (ostile, fredda, amica, alleata). Parte da VICINE.animo.inizio, torna piano verso
 *   VICINE.animo.verso, sale commerciando (di più se le vendete grano quando ha fame) e coi doni, cala se i suoi uomini
 *   muoiono in gran numero per voi.
 * - **Il mercato:** ogni anno, secondo la sua annata, compra il vostro grano (fino ai suoi traffici, a prezzo migliore la
 *   mercantile) e vende il suo. Il viaggio costa: il prezzo perde VICINE.viaggio per km. Non compra vino né manufatti, che
 *   vanno alla fiera (sezione 4.6). Con un'ostile non si commercia.
 * - **L'aiuto in guerra:** quando vi assediano e mandate il messaggero (l'aiuto dei borghi, src/ui/battaglie.ts), le città
 *   amiche e alleate entro VICINE.aiuto.km mandano uomini (la guerriera, la mista la metà); quelle che non mandano uomini
 *   (la mercantile, o chi è troppo lontano) mandano scudi dopo la battaglia, una volta l'anno.
 *
 * Tutto si calcola dal seme della città e dall'anno: in multiplayer è lo stesso sui due PC. I numeri stanno in VICINE.
 */
import { CYCLE_YEARS, makeCycle, PRICE_BAND } from './annate';
import { INT } from './economy';
import { Mulberry32 } from './rng';
import type { ActionResult, AnnataKind, Player, Scalars } from './types';

export type VocazioneCitta = 'guerriera' | 'mercantile' | 'mista';
export type AnimoCitta = 'ostile' | 'fredda' | 'amica' | 'alleata';

/** Una città vicina: nome, distanza dal feudo, vocazione e abitanti nel 900. */
export interface DatiVicina { nome: string; km: number; vocazione: VocazioneCitta; gente: number }

/** Le tre città di ogni feudo (nell'ordine dei feudi), dalla più vicina: la prima è quella del ducato. */
export const VICINE_DATI: readonly (readonly DatiVicina[])[] = [
  // Torino
  [{ nome: 'Asti', km: 45, vocazione: 'mista', gente: 3000 }, { nome: 'Ivrea', km: 47, vocazione: 'guerriera', gente: 2500 }, { nome: 'Susa', km: 51, vocazione: 'mercantile', gente: 2000 }],
  // Milano
  [{ nome: 'Pavia', km: 30, vocazione: 'guerriera', gente: 6000 }, { nome: 'Como', km: 39, vocazione: 'mercantile', gente: 3000 }, { nome: 'Bergamo', km: 46, vocazione: 'mista', gente: 3500 }],
  // Verona
  [{ nome: 'Mantova', km: 35, vocazione: 'mercantile', gente: 3500 }, { nome: 'Vicenza', km: 45, vocazione: 'mista', gente: 3000 }, { nome: 'Trento', km: 70, vocazione: 'guerriera', gente: 2500 }],
  // Ravenna
  [{ nome: 'Comacchio', km: 30, vocazione: 'mercantile', gente: 2500 }, { nome: 'Rimini', km: 50, vocazione: 'mista', gente: 3000 }, { nome: 'Bologna', km: 69, vocazione: 'guerriera', gente: 4000 }],
  // Roma
  [{ nome: 'Viterbo', km: 66, vocazione: 'mista', gente: 2500 }, { nome: 'Terracina', km: 92, vocazione: 'mercantile', gente: 2000 }, { nome: 'Spoleto', km: 94, vocazione: 'guerriera', gente: 3500 }],
  // Benevento
  [{ nome: 'Salerno', km: 50, vocazione: 'mercantile', gente: 5000 }, { nome: 'Conza', km: 55, vocazione: 'mista', gente: 2000 }, { nome: 'Lucera', km: 62, vocazione: 'guerriera', gente: 2500 }],
  // Napoli
  [{ nome: 'Capua', km: 29, vocazione: 'guerriera', gente: 5000 }, { nome: 'Amalfi', km: 37, vocazione: 'mercantile', gente: 4500 }, { nome: 'Gaeta', km: 71, vocazione: 'mista', gente: 3500 }],
  // Bari
  [{ nome: 'Trani', km: 42, vocazione: 'mercantile', gente: 3000 }, { nome: 'Brindisi', km: 105, vocazione: 'mista', gente: 2500 }, { nome: 'Otranto', km: 174, vocazione: 'guerriera', gente: 3000 }],
  // Palermo
  [{ nome: 'Trapani', km: 75, vocazione: 'mista', gente: 3000 }, { nome: 'Mazara del Vallo', km: 85, vocazione: 'mercantile', gente: 3000 }, { nome: 'Messina', km: 192, vocazione: 'guerriera', gente: 4500 }],
];

export const VICINE = {
  /** soldati, in quote della gente */
  forza: { guerriera: 0.08, mista: 0.05, mercantile: 0.03 } as Record<VocazioneCitta, number>,
  /** grano che la città scambia in un anno normale, in misure per abitante */
  traffici: { guerriera: 0.5, mista: 1, mercantile: 1.5 } as Record<VocazioneCitta, number>,
  /** quanto paga il vostro grano più della città (prima del viaggio) */
  premio: { guerriera: 0, mista: 0.1, mercantile: 0.2 } as Record<VocazioneCitta, number>,
  /** quota del prezzo che si perde per ogni km di viaggio (0.001: il 2% ogni 20 km), a vendere e a comprare */
  viaggio: 0.001,
  /** di quanto il prezzo naturale della città può scostarsi, al più, da quello del vostro mercato */
  scarto: 0.3,
  /** grano che la città compra e che vende, in multipli dei suoi traffici, secondo la sua annata */
  compra: { carestia: 1.5, media: 1, buona: 0.3 } as Record<AnnataKind, number>,
  vende: { carestia: 0, media: 0.7, buona: 1.5 } as Record<AnnataKind, number>,
  /** probabilità che la città abbia l'annata del feudo */
  stessaAnnata: 0.4,
  /** crescita annua della gente, secondo l'annata; la gente resta fra `min` e `max` volte quella del 900 */
  crescita: { buona: 0.015, media: 0.01, carestia: -0.02, min: 0.5, max: 3 },
  /**
   * l'animo verso di voi: all'arrivo; ogni anno torna di `ritorno` verso `verso`; sale fino a `scambio` punti commerciando
   * quanto i suoi traffici (`fame` se nella sua carestia le vendete grano); i doni: `dono` punti ogni `donoPerAbitante`
   * scudi per abitante, al più `donoMax` punti l'anno; cala di `perdita` punti se cade più di `perdite` degli uomini mandati
   */
  animo: { inizio: 40, ritorno: 0.1, verso: 50, scambio: 6, fame: 12, dono: 10, donoPerAbitante: 0.1, donoMax: 20, perdite: 0.25, perdita: 15 },
  /** sotto `ostile` è ostile, sotto `fredda` fredda, sotto `amica` amica, poi alleata */
  soglie: { ostile: 20, fredda: 45, amica: 75 },
  /**
   * l'aiuto in guerra: entro `km` mandano uomini, una quota della forza secondo l'animo (la mista `mista` volte tanto, la
   * mercantile nessuno); chi non manda uomini manda scudi dopo la battaglia, per abitante secondo l'animo
   */
  aiuto: { km: 80, uomini: { amica: 0.2, alleata: 0.4 }, mista: 0.5, scudi: { amica: 0.05, alleata: 0.1 } },
};

/** Una città vicina nello stato del signore (l'indice è quello di VICINE_DATI[feudo]). */
export interface CittaVicina {
  gente: number;
  animo: number;
  seme: number;
  /** gente guadagnata o persa l'anno scorso */
  variazione?: number;
  /** l'anno (q) in cui ha mandato scudi dopo una battaglia, e quanti */
  aiutoScudi?: number;
  scudiMandati?: number;
}

/** Il mercato di una città vicina in quest'anno (Scalars.vicine). */
export interface MercatoVicina {
  annata: AnnataKind;
  /** misure che compra ancora, e a quanto ogni mille (viaggio compreso) */
  compra: number;
  prezzoCompra: number;
  /** misure che vende ancora, e a quanto ogni mille (viaggio compreso) */
  vende: number;
  prezzoVende: number;
  /** il prezzo naturale della città, prima dello scarto dal vostro mercato */
  naturale: number;
  /** misure scambiate quest'anno, e quante vendute alla città nella sua carestia */
  scambiato: number;
  fame: number;
  /** scudi donati quest'anno, e punti d'animo guadagnati coi doni */
  donato: number;
  puntiDono: number;
}

const mix = (...xs: number[]) => xs.reduce((h, v) => Math.imul(h ^ v, 16777619) >>> 0, 2166136261);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Quante città vede il cerchio: da duca una, da granduca tre (docs/espansione-citta.md). */
export const cittaAperte = (cerchio: number) => (cerchio >= 3 ? 3 : cerchio >= 2 ? 1 : 0);

/** I dati della città j del signore. */
export const datiVicina = (p: Player, j: number): DatiVicina => VICINE_DATI[((p.feudo % 9) + 9) % 9][j];

/** Le città del cerchio: aggiunge quelle che il cerchio apre. Ritorna i nomi delle nuove. */
export function apriVicine(p: Player, cerchio: number, salt: number): string[] {
  const k = cittaAperte(cerchio), vv = (p.vicine ??= []), nuove: string[] = [];
  while (vv.length < k) {
    const j = vv.length, d = datiVicina(p, j);
    vv.push({ gente: d.gente, animo: VICINE.animo.inizio, seme: mix(salt, p.feudo, j, 0x51c1) });
    nuove.push(d.nome);
  }
  return nuove;
}

/** L'animo della città, a parole. */
export function animoVicina(v: CittaVicina): AnimoCitta {
  const s = VICINE.soglie;
  return v.animo < s.ostile ? 'ostile' : v.animo < s.fredda ? 'fredda' : v.animo < s.amica ? 'amica' : 'alleata';
}

/** I soldati della città. */
export const forzaVicina = (p: Player, j: number) => Math.round(p.vicine![j].gente * VICINE.forza[datiVicina(p, j).vocazione]);

/** Il grano che la città scambia in un anno normale. */
export const trafficiVicina = (p: Player, j: number) => Math.round(p.vicine![j].gente * VICINE.traffici[datiVicina(p, j).vocazione]);

/** L'annata della campagna della città: a volte quella del feudo, se no il suo ciclo. */
export function annataVicina(v: CittaVicina, q: number, delFeudo: AnnataKind): AnnataKind {
  if (new Mulberry32(mix(v.seme, q, 0x5a5a)).next() < VICINE.stessaAnnata) return delFeudo;
  const gen = new Mulberry32(mix(v.seme, Math.floor(q / CYCLE_YEARS)));
  const s = makeCycle(() => gen.next());
  return ({ b: 'buona', m: 'media', c: 'carestia' } as const)[s[q % CYCLE_YEARS] as 'b' | 'm' | 'c'];
}

/** I prezzi di una città: il naturale entro VICINE.scarto dal vostro mercato, poi il premio e il viaggio. */
function prezziVicina(p: Player, j: number, m: MercatoVicina, sc: Pick<Scalars, 'prezzo' | 'prezzoVendita'>): void {
  const d = datiVicina(p, j), via = VICINE.viaggio * d.km, s = VICINE.scarto;
  const vendita = sc.prezzoVendita ?? sc.prezzo;
  const suo = (rif: number) => clamp(m.naturale, rif * (1 - s), rif * (1 + s));
  m.prezzoCompra = Math.max(1, Math.round(suo(vendita) * (1 + VICINE.premio[d.vocazione]) * (1 - via)));
  m.prezzoVende = Math.max(1, Math.round(suo(sc.prezzo) * (1 + via)));
}

/** Il mercato delle città del cerchio per quest'anno. */
export function mercatiVicine(p: Player, q: number, delFeudo: AnnataKind, sc: Pick<Scalars, 'prezzo' | 'prezzoVendita'>): MercatoVicina[] {
  return (p.vicine ?? []).map((v, j) => {
    const annata = annataVicina(v, q, delFeudo), band = PRICE_BAND[annata], t = trafficiVicina(p, j);
    const r = new Mulberry32(mix(v.seme, q, 0x9e37)).next();
    const m: MercatoVicina = {
      annata, naturale: Math.round(band.min + r * (band.max - band.min)),
      compra: Math.round(t * VICINE.compra[annata]), vende: Math.round(t * VICINE.vende[annata]),
      prezzoCompra: 0, prezzoVende: 0, scambiato: 0, fame: 0, donato: 0, puntiDono: 0,
    };
    prezziVicina(p, j, m, sc);
    return m;
  });
}

/** Quando il prezzo del vostro mercato cambia nell'anno, cambiano anche quelli delle città. */
export function allineaVicine(p: Player, mm: MercatoVicina[], sc: Pick<Scalars, 'prezzo' | 'prezzoVendita'>): void {
  mm.forEach((m, j) => prezziVicina(p, j, m, sc));
}

/** Perché con la città non si commercia (vuoto: si può). */
export function chiusaVicina(p: Player, j: number, q: number): string {
  const v = p.vicine?.[j];
  if (!v) return 'la città non è nel vostro cerchio';
  if (p.peste?.q === q && p.peste.casa) return 'c\'è la peste in città: le porte sono chiuse';
  if (animoVicina(v) === 'ostile') return `${datiVicina(p, j).nome} vi è ostile, e non commercia con voi`;
  return '';
}

/** Vende grano alla città. `maggiora`: le misure vendute con la rendita maggiorata (granoMaggiorato). */
export function vendiAllaCitta(p: Player, j: number, m: MercatoVicina, qty: number, q: number, maggiora: (qty: number) => number = x => x): ActionResult & { scudi?: number } {
  if (qty <= 0 || !Number.isInteger(qty)) return { ok: false, reason: 'quantità non valida' };
  const no = chiusaVicina(p, j, q);
  if (no) return { ok: false, reason: no };
  if (qty > m.compra) return { ok: false, reason: `${datiVicina(p, j).nome} non compra tanto grano` };
  if (qty > p.grano) return { ok: false, reason: 'non possedete tanto grano' };
  const scudi = (maggiora(qty) * m.prezzoCompra) / 1000;
  p.grano -= qty;
  p.scudi += scudi;
  m.compra -= qty;
  m.scambiato += qty;
  if (m.annata === 'carestia') m.fame += qty;
  return { ok: true, scudi };
}

/** Misure che si possono comprare dalla città: quelle che vende, entro il tesoro e il credito. */
export function compraMaxCitta(p: Player, j: number, m: MercatoVicina, q: number): number {
  if (chiusaVicina(p, j, q) || !m.vende || p.scudi < -p.credito) return 0;
  const ok = (k: number) => INT(p.scudi - (k * m.prezzoVende) / 1000) >= -p.credito;
  let k = Math.min(m.vende, Math.floor(((p.scudi + p.credito + 1) * 1000) / m.prezzoVende));
  while (k > 0 && !ok(k)) k--;
  return Math.max(0, k);
}

/** Compra grano dalla città (come buyGrain: il tesoro si tronca, il credito è il limite). */
export function compraDallaCitta(p: Player, j: number, m: MercatoVicina, qty: number, q: number): ActionResult & { scudi?: number } {
  if (qty <= 0 || !Number.isInteger(qty)) return { ok: false, reason: 'quantità non valida' };
  const no = chiusaVicina(p, j, q);
  if (no) return { ok: false, reason: no };
  if (!m.vende) return { ok: false, reason: `${datiVicina(p, j).nome} non ha grano da vendere` };
  if (qty > m.vende) return { ok: false, reason: `${datiVicina(p, j).nome} non ha tanto grano da vendere` };
  if (qty > compraMaxCitta(p, j, m, q)) return { ok: false, reason: 'spesa oltre il credito concesso' };
  const prima = p.scudi;
  p.scudi = INT(p.scudi - (qty * m.prezzoVende) / 1000);
  p.grano += qty;
  m.vende -= qty;
  m.scambiato += qty;
  return { ok: true, scudi: prima - p.scudi };
}

/** Scudi da donare alla città per un punto d'animo. */
export const scudiPerPunto = (p: Player, j: number) => (p.vicine![j].gente * VICINE.animo.donoPerAbitante) / VICINE.animo.dono;

/** Scudi che si possono ancora donare quest'anno con frutto (oltre VICINE.animo.donoMax punti, il dono non conta più). */
export function donoMax(p: Player, j: number, m: MercatoVicina): number {
  const resta = Math.max(0, VICINE.animo.donoMax - m.puntiDono);
  return Math.min(Math.max(0, INT(p.scudi)), Math.ceil(resta * scudiPerPunto(p, j)));
}

/** Doni ai notabili della città: l'animo sale subito. */
export function donaAllaCitta(p: Player, j: number, m: MercatoVicina, scudi: number, q: number): ActionResult & { punti?: number } {
  if (scudi <= 0 || !Number.isInteger(scudi)) return { ok: false, reason: 'somma non valida' };
  if (p.peste?.q === q && p.peste.casa) return { ok: false, reason: 'c\'è la peste in città: le porte sono chiuse' };
  if (scudi > Math.max(0, p.scudi)) return { ok: false, reason: 'non avete tanti scudi' };
  if (scudi > donoMax(p, j, m)) return { ok: false, reason: `quest'anno ${datiVicina(p, j).nome} non si lascia comprare di più` };
  const v = p.vicine![j], punti = Math.min(VICINE.animo.donoMax - m.puntiDono, scudi / scudiPerPunto(p, j));
  p.scudi -= scudi;
  m.donato += scudi;
  m.puntiDono += punti;
  v.animo = clamp(v.animo + punti, 0, 100);
  return { ok: true, punti };
}

/** A fine anno: la gente cresce o cala con l'annata, l'animo segue i commerci e torna piano verso il mezzo. */
export function fineAnnoVicine(p: Player, mm: MercatoVicina[] | undefined): void {
  const a = VICINE.animo, c = VICINE.crescita;
  (p.vicine ?? []).forEach((v, j) => {
    const m = mm?.[j], d = datiVicina(p, j);
    if (m) {
      const t = Math.max(1, trafficiVicina(p, j));
      v.animo += a.scambio * Math.min(1, m.scambiato / t) + (a.fame - a.scambio) * Math.min(1, m.fame / t);
      const prima = v.gente;
      v.gente = Math.round(clamp(v.gente * (1 + c[m.annata]), d.gente * c.min, d.gente * c.max));
      v.variazione = v.gente - prima;
    }
    v.animo = clamp(v.animo + (a.verso - v.animo) * a.ritorno, 0, 100);
  });
}

/** Le città che manderebbero uomini a chi difende la città, se il messaggero passa: amiche o alleate, entro VICINE.aiuto.km. */
export function soccorsoVicine(p: Player): { citta: number; n: number }[] {
  const x = VICINE.aiuto;
  return (p.vicine ?? []).flatMap((v, j) => {
    const d = datiVicina(p, j), animo = animoVicina(v);
    if ((animo !== 'amica' && animo !== 'alleata') || d.km > x.km || d.vocazione === 'mercantile') return [];
    const k = Math.round(forzaVicina(p, j) * x.uomini[animo] * (d.vocazione === 'mista' ? x.mista : 1));
    return k > 0 ? [{ citta: j, n: k }] : [];
  });
}

/**
 * Dopo una battaglia in difesa della città: le città amiche e alleate che non mandano uomini (la mercantile, o chi è troppo
 * lontano) mandano scudi, una volta l'anno. Ritorna chi ha mandato quanto.
 */
export function aiutoInScudi(p: Player, q: number): { nome: string; scudi: number }[] {
  const uomini = new Set(soccorsoVicine(p).map(x => x.citta));
  return (p.vicine ?? []).flatMap((v, j) => {
    const animo = animoVicina(v);
    if ((animo !== 'amica' && animo !== 'alleata') || uomini.has(j) || v.aiutoScudi === q) return [];
    const scudi = Math.round(v.gente * VICINE.aiuto.scudi[animo]);
    if (scudi <= 0) return [];
    v.aiutoScudi = q;
    v.scudiMandati = scudi;
    p.scudi += scudi;
    return [{ nome: datiVicina(p, j).nome, scudi }];
  });
}

/** Le città che quest'anno hanno mandato scudi dopo una battaglia. */
export const scudiDalleVicine = (p: Player, q: number) =>
  (p.vicine ?? []).flatMap((v, j) => (v.aiutoScudi === q && v.scudiMandati ? [{ nome: datiVicina(p, j).nome, scudi: v.scudiMandati }] : []));

/** I caduti fra gli uomini mandati da una città: li perde la sua gente, e se sono troppi l'animo cala. */
export function perdeVicina(p: Player, j: number, mandati: number, caduti: number): void {
  const v = p.vicine?.[j];
  if (!v || caduti <= 0) return;
  v.gente = Math.max(Math.round(datiVicina(p, j).gente * VICINE.crescita.min), v.gente - caduti);
  if (caduti > mandati * VICINE.animo.perdite) v.animo = clamp(v.animo - VICINE.animo.perdita, 0, 100);
}
