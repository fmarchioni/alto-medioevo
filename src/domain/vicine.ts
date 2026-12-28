/**
 * Le città vicine (vista moderna, opzione `contado`; docs/espansione-citta.md, sezioni 3 e 4): da conte la più vicina delle
 * tre città che gravitano attorno al feudo, da duca tutte e tre. Non sono signori che giocano per vincere: sono pochi
 * numeri che cambiano ogni anno con regole semplici.
 *
 * - **Gente e forza:** la gente cresce coi buoni raccolti e cala con la carestia; i soldati sono una quota della gente,
 *   secondo la vocazione (guerriera, mista, mercantile).
 * - **Animo verso di voi:** da 0 a 100 (ostile, fredda, amica, alleata). Parte da VICINE.animo.inizio, torna piano verso
 *   VICINE.animo.verso, sale commerciando (di più se le vendete grano quando ha fame) e coi doni, cala se i suoi uomini
 *   muoiono in gran numero per voi.
 * - **Il mercato:** ogni anno, secondo la sua annata, compra il vostro grano (fino ai suoi traffici, a prezzo migliore la
 *   mercantile) e vende il suo. Il viaggio costa: il prezzo perde VICINE.viaggio per km. Non compra i sei beni, che
 *   vanno alla fiera (sezione 4.6). Con un'ostile non si commercia.
 * - **L'aiuto in guerra:** quando vi assediano e mandate il messaggero (l'aiuto dei borghi, src/ui/battaglie.ts), le città
 *   amiche e alleate entro VICINE.aiuto.km mandano uomini (la guerriera, la mista la metà); quelle che non mandano uomini
 *   (la mercantile, o chi è troppo lontano) mandano scudi dopo la battaglia, una volta l'anno.
 *
 * Tutto si calcola dal seme della città e dall'anno: in multiplayer è lo stesso sui due PC. I numeri stanno in VICINE.
 */
import { CYCLE_YEARS, makeCycle, PRICE_BAND } from './annate';
import { INT } from './economy';
import { cambiaFama, FAMA, famaOf, pesoFama } from './fama';
import { winChance } from './fazioni';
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
  /**
   * La scala delle città: sulla carta una città è un po' più piccola di un capoluogo (come un borgo è più piccolo di una
   * città: capoluogo 2000, città 1500, borgo 1000). La città segue il capoluogo medio del regno (la media dei servi dei
   * signori in gioco, capoluogoMedio in src/domain/turn.ts): ne ha da `min` (le città più piccole del 900, `gente` 2000 in
   * VICINE_DATI) a `max` volte (le più grandi, 6000), e ogni anno si avvicina di `segui` della distanza. Così il capoluogo che
   * cresce come gli altri resta più grande delle sue città; quello che resta indietro (guerre con gli altri capoluoghi,
   * fazioni, carestie) se le vede sovrastare, da sole o in lega (POTERE.lega).
   */
  scala: { min: 0.65, max: 0.85, segui: 0.3 },
  /** soldati, in quote della gente */
  forza: { guerriera: 0.08, mista: 0.05, mercantile: 0.03 } as Record<VocazioneCitta, number>,
  /** grano che la città scambia in un anno normale, in misure per abitante */
  traffici: { guerriera: 0.75, mista: 1.5, mercantile: 2.25 } as Record<VocazioneCitta, number>,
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
  /** la gente, oltre la crescita della scala, secondo l'annata; resta fra `min` e `max` volte quella attesa (VICINE.scala) */
  crescita: { buona: 0.03, media: 0, carestia: -0.06, min: 0.5, max: 2 },
  /**
   * l'animo verso di voi: all'arrivo; ogni anno torna di `ritorno` verso `verso`; sale fino a `scambio` punti commerciando
   * quanto i suoi traffici (`fame` se nella sua carestia le vendete grano); i doni: `dono` punti ogni `donoPerAbitante`
   * scudi per abitante, al più `donoMax` punti l'anno; cala di `perdita` punti se cade più di `perdite` degli uomini mandati
   */
  animo: { inizio: 40, ritorno: 0.1, verso: 50, scambio: 6, fame: 12, dono: 10, donoPerAbitante: 0.15, donoMax: 20, perdite: 0.25, perdita: 15 },
  /** sotto `ostile` è ostile, sotto `fredda` fredda, sotto `amica` amica, poi alleata */
  soglie: { ostile: 20, fredda: 45, amica: 75 },
  /**
   * l'aiuto in guerra: entro `km` mandano uomini, una quota della forza secondo l'animo (la mista `mista` volte tanto, la
   * mercantile nessuno); chi non manda uomini manda scudi dopo la battaglia, per abitante secondo l'animo
   */
  /**
   * I soldati vengono a piedi, a `marcia` km all'ora, e devono arrivare entro le `ore` di luce di un giorno di battaglia (il
   * campo dura un giorno: DURATA in src/battaglia/sim.ts). Chi ha le torri di guardia (Spade e Castelli) avvisa le città coi
   * fuochi quando il nemico si vede arrivare: i loro uomini sono già per strada da `anticipo[livello delle torri]` ore. Senza
   * torri le avvisa il messaggero, che va a cavallo a `cavallo` km all'ora, e partono quando arriva lui. `km`: oltre, gli
   * uomini non arrivano mai in tempo (con le torri migliori: (12 + 12) ore a 4 km all'ora), e la città manda scudi.
   */
  aiuto: {
    uomini: { amica: 0.2, alleata: 0.4 }, mista: 0.5, scudi: { amica: 0.075, alleata: 0.15 },
    ore: 12, marcia: 4, cavallo: 15, anticipo: [0, 4, 8, 12], km: 96,
  },
};

/** Una città vicina nello stato del signore (l'indice è quello di VICINE_DATI[feudo]). */
export interface CittaVicina {
  gente: number;
  animo: number;
  seme: number;
  /** l'ultima razzia di una fazione (POTERE.razzia): l'anno, chi, la gente persa */
  razziata?: { q: number; da: string; gente: number };
  /** 1: la gente è nella scala di VICINE.scala (le città aperte prima la avevano a grandezza del 900) */
  scala?: 1;
  /** gente guadagnata o persa l'anno scorso */
  variazione?: number;
  /** l'anno (q) in cui ha mandato scudi dopo una battaglia, e quanti */
  aiutoScudi?: number;
  scudiMandati?: number;
  /** quello che la città chiede quest'anno (POTERE): un tributo, o aiuto nella sua guerra; si risponde nella Delibera */
  richiesta?: RichiestaCitta;
  /** quante volte avete rifiutato il tributo (al secondo rifiuto si prende un borgo) */
  rifiuti?: number;
  /** l'anno in cui vi si è sottomessa: paga un tributo, manda l'aiuto, ma non vi è mai più che fredda, e può ribellarsi */
  sottomessa?: number;
  /** l'anno del patto: aiuto pieno, e si commercia senza le perdite del viaggio; si rompe se l'animo scende sotto fredda */
  patto?: number;
  /** l'anno (q) in cui le avete chiesto il tributo (imponiTributo): una volta l'anno */
  tributoChiesto?: number;
  /** la ragione per farle guerra (GUERRA): quale, e fino a che anno (q) vale */
  casus?: { tipo: CasusBelli; fino: number };
  /** fino a che anno (q) vi tiene chiusi i suoi mercati */
  chiusaFino?: number;
  /** fino a che anno (q) non vi chiede tributi: ha perso l'assalto contro di voi */
  tregua?: number;
  /** l'anno (q) in cui le avete mosso guerra: una volta l'anno */
  guerra?: number;
  /** l'anno (q) in cui, vedendovi deboli, si è ribellata e vi ha chiesto il tributo (POTERE.occasione) */
  ribelle?: number;
  /** fino a che anno (q) è in allarme perché avete mosso guerra a un'altra città del cerchio (GUERRA.allarme): cerca la lega */
  allarme?: number;
}

/**
 * Le ragioni di una guerra giusta (GUERRA): `offesa` vi ha saccheggiato o preso un borgo; `alleato` ha assalito la città che
 * avete difeso; `ribellione` vi era sottomessa e s'è ribellata; `strada` vi ha chiuso i mercati perché state con la sua rivale.
 */
export type CasusBelli = 'offesa' | 'alleato' | 'ribellione' | 'strada';

/** La guerra fra la guerriera e la mercantile del cerchio (GUERRA.rivalita), nell'anno `q`; `con`: la città che avete aiutato. */
export interface GuerraFraCitta { q: number; att: number; dif: number; con?: number; /** i soldati che le avete mandato */ uomini?: number }

/** Che cosa chiede una città: un tributo (scudi), o aiuto nella sua guerra (uomini o grano). */
export interface RichiestaCitta {
  q: number; tipo: 'tributo' | 'uomini' | 'grano'; qty: number; contro?: string;
  /** la guerra è con un'altra città del cerchio (GuerraFraCitta): il suo indice */
  controCitta?: number;
  /** il tributo chiesto in lega con un'altra città del cerchio (POTERE.lega): il suo indice; rifiutato, assalgono insieme */
  con?: number;
  /** l'aiuto contro una fazione che razzia la città (POTERE.razzia): senza aiuto perde molta gente */
  razzia?: true;
  /** perché ora: `debole` le sue spie vi hanno visto deboli (POTERE.occasione), `allarme` avete mosso guerra a un'altra città */
  perche?: 'debole' | 'allarme';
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

/** Quante città vede il cerchio: da conte una, da duca tre (docs/espansione-citta.md). */
export const cittaAperte = (cerchio: number) => (cerchio >= 3 ? 3 : cerchio >= 2 ? 1 : 0);

/** Quante volte il capoluogo medio ha di solito la città (VICINE.scala): secondo la sua grandezza nel 900. */
export function rapportoCitta(d: DatiVicina): number {
  const s = VICINE.scala;
  return s.min + (s.max - s.min) * clamp((d.gente - 2000) / 4000, 0, 1);
}

/** Le anime che la città ha di solito, col capoluogo medio del regno (`capoluogo`: la media dei servi dei signori). */
export const genteAttesa = (d: DatiVicina, capoluogo: number) => Math.max(1, capoluogo) * rapportoCitta(d);

/** La città aperta prima della scala (VICINE.scala): la sua gente torna in proporzione a quella attesa. */
function inScala(p: Player, j: number, capoluogo: number): void {
  const v = p.vicine![j], d = datiVicina(p, j);
  if (v.scala) return;
  v.gente = Math.max(1, Math.round(Math.min(2, v.gente / d.gente) * genteAttesa(d, capoluogo)));
  delete v.variazione;
  v.scala = 1;
}

/** I dati della città j del signore. */
export const datiVicina = (p: Player, j: number): DatiVicina => VICINE_DATI[((p.feudo % 9) + 9) % 9][j];

/** Le città del cerchio: aggiunge quelle che il cerchio apre. Ritorna i nomi delle nuove. */
export function apriVicine(p: Player, cerchio: number, salt: number, capoluogo: number): string[] {
  const k = cittaAperte(cerchio), vv = (p.vicine ??= []), nuove: string[] = [];
  while (vv.length < k) {
    const j = vv.length, d = datiVicina(p, j);
    vv.push({ gente: Math.round(genteAttesa(d, capoluogo)), scala: 1, animo: VICINE.animo.inizio, seme: mix(salt, p.feudo, j, 0x51c1) });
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
export const trafficiVicina = (p: Player, j: number) =>
  Math.round(p.vicine![j].gente * VICINE.traffici[datiVicina(p, j).vocazione] * (p.vicine![j].sottomessa !== undefined ? GUERRA.sottomessa[datiVicina(p, j).vocazione].traffici : 1));

/** L'annata della campagna della città: a volte quella del feudo, se no il suo ciclo. */
export function annataVicina(v: CittaVicina, q: number, delFeudo: AnnataKind): AnnataKind {
  if (new Mulberry32(mix(v.seme, q, 0x5a5a)).next() < VICINE.stessaAnnata) return delFeudo;
  const gen = new Mulberry32(mix(v.seme, Math.floor(q / CYCLE_YEARS)));
  const s = makeCycle(() => gen.next());
  return ({ b: 'buona', m: 'media', c: 'carestia' } as const)[s[q % CYCLE_YEARS] as 'b' | 'm' | 'c'];
}

/** I prezzi di una città: il naturale entro VICINE.scarto dal vostro mercato, poi il premio e il viaggio. */
function prezziVicina(p: Player, j: number, m: MercatoVicina, sc: Pick<Scalars, 'prezzo' | 'prezzoVendita'>): void {
  // col patto si commercia senza le perdite del viaggio
  const d = datiVicina(p, j), via = p.vicine?.[j]?.patto !== undefined ? 0 : VICINE.viaggio * d.km, s = VICINE.scarto;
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
  if (v.chiusaFino !== undefined && q <= v.chiusaFino) return `${datiVicina(p, j).nome} vi ha chiuso i suoi mercati`;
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
  v.animo = clamp(v.animo + punti, 0, tettoAnimo(v));
  return { ok: true, punti };
}

/**
 * A fine anno: la gente cresce o cala con l'annata e si avvicina a quella attesa col capoluogo medio del regno (`capoluogo`,
 * VICINE.scala); l'animo segue i commerci e torna piano verso il mezzo.
 */
export function fineAnnoVicine(p: Player, mm: MercatoVicina[] | undefined, capoluogo: number): void {
  const a = VICINE.animo, c = VICINE.crescita;
  (p.vicine ?? []).forEach((v, j) => {
    const m = mm?.[j], d = datiVicina(p, j);
    inScala(p, j, capoluogo);
    if (m) {
      const t = Math.max(1, trafficiVicina(p, j));
      v.animo += a.scambio * Math.min(1, m.scambiato / t) + (a.fame - a.scambio) * Math.min(1, m.fame / t);
      const prima = v.gente;
      const attesa = genteAttesa(d, capoluogo), g = v.gente * (1 + c[m.annata]);
      v.gente = Math.round(clamp(g + (attesa - g) * VICINE.scala.segui, attesa * c.min, attesa * c.max));
      v.variazione = v.gente - prima;
    }
    v.animo = clamp(v.animo + (a.verso - v.animo) * a.ritorno, 0, 100);
  });
}

/**
 * Quanto aiuta in guerra una città: come un'alleata col patto, come un'amica se vi è sottomessa (deve), se no secondo l'animo.
 * Null: non aiuta.
 */
export function livelloAiuto(v: CittaVicina): 'amica' | 'alleata' | null {
  if (v.patto !== undefined) return 'alleata';
  if (v.sottomessa !== undefined) return 'amica';
  const a = animoVicina(v);
  return a === 'amica' || a === 'alleata' ? a : null;
}

/** Le ore che servono agli uomini di una città per arrivare: a piedi `km`, e prima, se non sono avvisati, il messaggero ci va. */
export function oreDiMarcia(km: number, avvisati: boolean): number {
  const x = VICINE.aiuto;
  return (avvisati ? 0 : km / x.cavallo) + km / x.marcia;
}

/** Un aiuto di uomini da una città vicina: quanti, quanti km hanno ancora da fare al via della battaglia, e se sono già in marcia. */
export interface UominiVicina { citta: number; n: number; km: number; avvisati: boolean; ore: number }

/**
 * Le città che manderebbero uomini a chi difende la città (`torri`: il livello delle sue torri di guardia, 0 senza): amiche o
 * alleate, non mercantili, e abbastanza vicine da arrivare prima del tramonto (VICINE.aiuto), se il messaggero parte subito.
 */
export function soccorsoVicine(p: Player, torri = 0): UominiVicina[] {
  const x = VICINE.aiuto, avvisati = torri > 0, anticipo = x.anticipo[Math.min(x.anticipo.length - 1, Math.max(0, Math.floor(torri)))] * x.marcia;
  return (p.vicine ?? []).flatMap((v, j) => {
    const d = datiVicina(p, j), animo = livelloAiuto(v);
    if (!animo || d.vocazione === 'mercantile') return [];
    const km = avvisati ? Math.max(0, d.km - anticipo) : d.km, ore = oreDiMarcia(km, avvisati);
    if (ore > x.ore) return [];
    const k = Math.round(forzaVicina(p, j) * x.uomini[animo] * (d.vocazione === 'mista' ? x.mista : 1));
    return k > 0 ? [{ citta: j, n: k, km, avvisati, ore }] : [];
  });
}

/**
 * Dopo una battaglia in difesa della città: le città amiche e alleate i cui uomini non sono venuti in battaglia (`venuti`: gli
 * indici di quelle arrivate; la mercantile, chi è troppo lontano o non è arrivato in tempo) mandano scudi, una volta l'anno.
 * Ritorna chi ha mandato quanto.
 */
export function aiutoInScudi(p: Player, q: number, venuti: number[] = []): { nome: string; scudi: number }[] {
  const uomini = new Set(venuti);
  return (p.vicine ?? []).flatMap((v, j) => {
    const animo = livelloAiuto(v);
    if (!animo || uomini.has(j) || v.aiutoScudi === q) return [];
    if (datiVicina(p, j).vocazione === 'mercantile' && famaOf(p) < FAMA.mercantile.scudi) return [];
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
  v.gente = Math.max(1, v.gente - caduti);
  if (caduti > mandati * VICINE.animo.perdite) v.animo = clamp(v.animo - VICINE.animo.perdita, 0, 100);
}

// ---------------------------------------------------------------- il predominio: tributi, sottomissione, patto, reciprocità

/**
 * Il potere fra voi e le città (passo 3 di docs/espansione-citta.md). Non giocano per vincere: possono togliervi grano,
 * gente, un borgo, mai la città né il titolo.
 *
 * - `ambizione`: la probabilità l'anno che una città più forte di voi vi chieda un tributo, per vocazione;
 * - `tregua`: gli anni dopo l'investitura in cui non chiede niente;
 * - `debole`: chiede il tributo se la sua forza (potenzaVicina: `armati` per abitante più i soldati, per le `mura`) è più di
 *   `debole` volte la vostra (servi armati e soldati, per le mura);
 * - `tributo`: `perAbitante` scudi per suo abitante, al più `tetto` del vostro tesoro; pagare le fa salire l'animo di `pagato`;
 * - `sacco`: chi rifiuta si vede saccheggiare un borgo (al più `grano` del suo grano, e `gente` del borgo); al secondo
 *   rifiuto il borgo passa alla città, e il suo vassallaggio con lui, finché non la sottomettete;
 * - `minaccia`: con `minaccia` volte la sua forza (potenzaVicina) la città si sottomette senza combattere;
 * - `sottomessa`: paga ogni anno `tributo` scudi per abitante, vi è al più fredda (`animoMax`), e ogni anno si ribella con
 *   probabilità ambizione × `ribellione` × (quanto la sua forza si avvicina a un terzo della vostra);
 * - `patto`: con un'amica (animo almeno `animo`), per `scudi` per suo abitante: aiuto pieno, e commercio senza le perdite
 *   del viaggio; si rompe se l'animo cala sotto fredda;
 * - `aiuto`: ogni anno una città amica, alleata o sottomessa è in guerra con probabilità `chance` e vi chiede aiuto:
 *   uomini (`uomini` dei vostri soldati; ne muore `caduti`) se la città non è mercantile e ne avete, se no grano (`grano`
 *   misure per suo abitante). Accettare fa salire l'animo di `si`, rifiutare lo fa calare di `no` (alla sottomessa: ribellione).
 */
export const POTERE = {
  ambizione: { guerriera: 0.6, mista: 0.35, mercantile: 0.15 } as Record<VocazioneCitta, number>,
  tregua: 2,
  debole: 1,
  tributo: { perAbitante: 0.12, tetto: 0.1, pagato: 4 },
  sacco: { grano: 0.1, gente: 0.1 },
  minaccia: 4,
  sottomessa: { tributo: 0.075, animoMax: 44, ribellione: 0.25 },
  patto: { animo: 60, scudi: 0.3 },
  armati: 0.18,
  mura: 1.5,
  /**
   * La lega: la città che da sola non è abbastanza forte cerca un'altra città del cerchio che non vi sia amica né legata, e
   * che non sia la sua rivale (la guerriera e la mercantile, GUERRA.rivalita): insieme chiedono il tributo (la somma dei due)
   * se insieme sono più di `debole` volte la vostra forza, con la probabilità dell'ambizione di chi la guida per `chance`.
   */
  lega: { chance: 0.7 },
  /**
   * Le fazioni razziano anche le città del cerchio: ogni anno con probabilità `chance`. La città che vi aiuta vi chiede aiuto
   * (soldati o grano): mandato, perde `aiutata` della gente; negato, `perde`. Quella che non vi aiuta la perde e basta: per
   * qualche anno è più debole, ed è l'occasione per chi la vuole sottomettere.
   */
  razzia: { chance: 0.1, perde: 0.12, aiutata: 0.03 },
  aiuto: { chance: 0.12, grano: 0.6, uomini: 0.1, caduti: 0.25, si: 15, no: 10 },
  /**
   * L'occasione: le città ricordano la vostra forza (Player.forzaRif, il massimo degli ultimi anni, che cala di `oblio` l'anno).
   * Quando la forza di oggi ne è meno di `calo` (l'esercito è lontano in guerra, o è tornato decimato da una battaglia, o la
   * peste e la fame vi hanno tolto i servi) le loro spie se ne accorgono: anche chi vi è amica (ma non alleata, legata o
   * sottomessa) può chiedervi un tributo, da sola o in lega, se è più di `debole` volte la forza che vi resta, con
   * l'ambizione per `chance` (`amica` se vi è amica). La sottomessa, se è più di `forzaRibelle` volte la forza che vi resta
   * (le basta meno: vi odia, e conosce le vostre mura), si ribella con probabilità ambizione × `ribelle` e vi chiede lei il tributo.
   */
  occasione: { calo: 0.85, oblio: 0.1, debole: 0.55, chance: 3, amica: 0.7, ribelle: 2, forzaRibelle: 0.3 },
};

/**
 * La forza della città, da confrontare con la vostra (Game.forzaSignore: servi armati e soldati, per le mura): come voi arma
 * i suoi abitanti (`armati` per abitante, come SERVO_VALUE dei servi) oltre ai soldati, e ha le sue mura (`mura`).
 */
export function potenzaVicina(p: Player, j: number): number {
  return Math.round((p.vicine![j].gente * POTERE.armati + forzaVicina(p, j)) * POTERE.mura);
}

/** Un numero fra 0 e 1, sempre lo stesso per la città, l'anno e il motivo. */
const sorte = (v: CittaVicina, q: number, k: number) => new Mulberry32(mix(v.seme, q, k)).next();

/** Le fazioni che razziano le città del cerchio (POTERE.razzia). */
const FAZIONI_RAZZIA = ['i Saraceni', 'gli Ungari', 'i Normanni'];

/** Contro chi combatte la città che chiede aiuto: i Saraceni, gli Ungari, i briganti, o un'altra città del cerchio. */
function nemicoDi(p: Player, j: number, q: number): string {
  const altre = (p.vicine ?? []).map((_, k) => k).filter(k => k !== j).map(k => datiVicina(p, k).nome);
  const tutti = ['i Saraceni', 'gli Ungari', 'i briganti dei monti', ...altre];
  return tutti[Math.floor(sorte(p.vicine![j], q, 0x7e11) * tutti.length)];
}

/** Il tributo che chiede la città, in scudi. */
export const tributoCitta = (p: Player, j: number) => Math.round(Math.min(p.vicine![j].gente * POTERE.tributo.perAbitante, Math.max(0, p.scudi) * POTERE.tributo.tetto));

/** Il tributo che paga ogni anno la città sottomessa. */
export const tributoSottomessa = (p: Player, j: number) => Math.round(p.vicine![j].gente * POTERE.sottomessa.tributo * GUERRA.sottomessa[datiVicina(p, j).vocazione].tributo);

/** Gli scudi del patto con la città. */
export const costoPatto = (p: Player, j: number) => Math.round(p.vicine![j].gente * POTERE.patto.scudi);

/**
 * All'inizio dell'anno: quello che chiedono le città (VicinaCitta.richiesta). `forza`: la vostra forza (servi armati e soldati,
 * per le mura); `soldati`: i vostri soldati (Spade e Castelli; 0 senza).
 */
export function richiesteVicine(p: Player, q: number, forza: number, soldati: number, capoluogo = p.servi): void {
  // l'occasione: la forza di oggi contro quella che le città ricordano (POTERE.occasione)
  const occ = POTERE.occasione, rif = p.forzaRif ?? forza, debole = forza < occ.calo * rif;
  p.forzaRif = Math.max(forza, Math.round(rif * (1 - occ.oblio)));
  forza = forzaVista(p, forza);
  (p.vicine ?? []).forEach((_, j) => inScala(p, j, capoluogo));
  (p.vicine ?? []).forEach(v => { if (v.richiesta && v.richiesta.q !== q) delete v.richiesta; });
  if (p.guerraVicine && p.guerraVicine.q !== q) delete p.guerraVicine;
  if (q - (p.vicineDal ?? q) >= POTERE.tregua) guerraFraCitta(p, q, soldati);
  const F = Math.max(1, forza);
  (p.vicine ?? []).forEach((v, j) => {
    if (v.richiesta?.q === q) return;
    if (q - (p.vicineDal ?? q) < POTERE.tregua) return;
    if (v.tregua !== undefined && q <= v.tregua) return;
    const d = datiVicina(p, j), animo = animoVicina(v), amb = POTERE.ambizione[d.vocazione];
    const libera = v.sottomessa === undefined && v.patto === undefined;
    const fredda = animo === 'ostile' || animo === 'fredda', allarmata = inAllarme(v, q);
    // l'occasione vale anche per chi vi è amica, a metà
    const pOcc = debole && (fredda || animo === 'amica') ? amb * occ.chance * (fredda ? 1 : occ.amica) : 0;
    const pot = potenzaVicina(p, j);
    // la sottomessa che vi vede deboli si ribella, e vi chiede lei il tributo
    if (debole && v.sottomessa !== undefined && v.sottomessa < q && pot > occ.forzaRibelle * F && sorte(v, q, 0x7b19) < amb * occ.ribelle) {
      delete v.sottomessa;
      v.casus = { tipo: 'ribellione', fino: q + GUERRA.casus };
      v.ribelle = q;
      return chiedeTributo(p, j, q, undefined, 'debole');
    }
    // il tributo da sola: chi è più forte e non vi è amica; o chi vi vede deboli
    if (libera && fredda && pot > POTERE.debole * F && sorte(v, q, 0x7b17) < amb) return chiedeTributo(p, j, q);
    if (libera && pOcc && pot > occ.debole * F && sorte(v, q, 0x7b18) < pOcc) return chiedeTributo(p, j, q, undefined, 'debole');
    // la lega: da sola non basta, con un'altra città sì
    const lega = (soglia: number, occasione: boolean) => (p.vicine ?? []).findIndex((_, k) => k !== j && puoLega(p, j, k, q, occasione) && pot + potenzaVicina(p, k) > soglia * F);
    if (libera && fredda && sorte(v, q, 0x1e9a) < amb * POTERE.lega.chance) {
      const k = lega(POTERE.debole, false);
      if (k >= 0) return chiedeTributo(p, j, q, k);
    }
    if (libera && pOcc && sorte(v, q, 0x1e9b) < pOcc * POTERE.lega.chance) {
      const k = lega(occ.debole, true);
      if (k >= 0) return chiedeTributo(p, j, q, k, 'debole');
    }
    // l'allarme: avete mosso guerra a un'altra città del cerchio, e questa cerca la lega contro di voi (anche se vi è amica)
    if (libera && allarmata && animo !== 'alleata' && sorte(v, q, 0xa1a7) < GUERRA.allarme.chance) {
      const k = (p.vicine ?? []).findIndex((w, k2) => k2 !== j && inAllarme(w, q) && puoLega(p, j, k2, q, true) && pot + potenzaVicina(p, k2) > GUERRA.allarme.debole * F);
      if (k >= 0) return chiedeTributo(p, j, q, k, 'allarme');
      if (pot > GUERRA.allarme.debole * F) return chiedeTributo(p, j, q, undefined, 'allarme');
    }
    // le fazioni razziano anche le città: chi vi aiuta vi chiede aiuto, le altre perdono gente
    if (sorte(v, q, 0x2a22) < POTERE.razzia.chance) {
      const da = FAZIONI_RAZZIA[Math.floor(sorte(v, q, 0x2a23) * FAZIONI_RAZZIA.length)];
      if (livelloAiuto(v)) {
        const uomini = d.vocazione !== 'mercantile' ? Math.round(soldati * POTERE.aiuto.uomini) : 0;
        v.richiesta = uomini >= 1 ? { q, tipo: 'uomini', qty: uomini, contro: da, razzia: true } : { q, tipo: 'grano', qty: Math.round(v.gente * POTERE.aiuto.grano), contro: da, razzia: true };
      } else {
        const gente = Math.round(v.gente * POTERE.razzia.perde);
        v.gente = Math.max(1, v.gente - gente);
        v.razziata = { q, da, gente };
      }
      return;
    }
    // l'aiuto nella sua guerra: chi vi aiuta può chiedervi aiuto
    if (livelloAiuto(v) && sorte(v, q, 0x4a1d) < POTERE.aiuto.chance) {
      const uomini = d.vocazione !== 'mercantile' ? Math.round(soldati * POTERE.aiuto.uomini) : 0;
      v.richiesta = uomini >= 1 ? { q, tipo: 'uomini', qty: uomini, contro: nemicoDi(p, j, q) } : { q, tipo: 'grano', qty: Math.round(v.gente * POTERE.aiuto.grano), contro: nemicoDi(p, j, q) };
    }
  });
}

/** In allarme per la guerra mossa a un'altra città del cerchio (GUERRA.allarme). */
const inAllarme = (v: CittaVicina, q: number) => v.allarme !== undefined && q <= v.allarme;

/** La città j vi chiede un tributo, da sola o in lega con k; `perche`: l'occasione o l'allarme (per il dispaccio). */
function chiedeTributo(p: Player, j: number, q: number, k?: number, perche?: RichiestaCitta['perche']): void {
  const qty = k === undefined ? tributoCitta(p, j) : Math.round(Math.min(tributoCitta(p, j) + tributoCitta(p, k), Math.max(0, p.scudi) * POTERE.tributo.tetto * 2));
  if (qty >= 1) p.vicine![j].richiesta = { q, tipo: 'tributo', qty, ...(k === undefined ? {} : { con: k }), ...(perche ? { perche } : {}) };
}

/**
 * La città k si lega alla j contro di voi (POTERE.lega): non vi è amica né legata, non è la rivale di j, non chiede già.
 * `occasione`: vi vede deboli, o è in allarme: basta che non vi sia alleata.
 */
function puoLega(p: Player, j: number, k: number, q: number, occasione = false): boolean {
  const w = p.vicine![k], a = animoVicina(w), vj = datiVicina(p, j).vocazione, vk = datiVicina(p, k).vocazione;
  if (w.sottomessa !== undefined || w.patto !== undefined || a === 'alleata' || (!occasione && a === 'amica')) return false;
  if (w.tregua !== undefined && q <= w.tregua) return false;
  if (w.richiesta?.q === q) return false;
  return !((vj === 'guerriera' && vk === 'mercantile') || (vj === 'mercantile' && vk === 'guerriera'));
}

/** La città legata alla j nel tributo di quest'anno (POTERE.lega), se c'è. */
export function legaDi(p: Player, j: number): number | undefined {
  const k = p.vicine?.[j]?.richiesta?.con;
  return k !== undefined && p.vicine?.[k] ? k : undefined;
}

/** Gli uomini che assalgono, con la città legata. */
export const uominiAssalto = (p: Player, j: number) => uominiVicina(p, j) + (legaDi(p, j) !== undefined ? uominiVicina(p, legaDi(p, j)!) : 0);
/** La forza che assale in campo, con la città legata. */
export const campoAssalto = (p: Player, j: number) => campoVicina(p, j) + (legaDi(p, j) !== undefined ? campoVicina(p, legaDi(p, j)!) : 0);
/** La forza di chi chiede il tributo, con la città legata. */
export const potenzaRichiesta = (p: Player, j: number) => potenzaVicina(p, j) + (legaDi(p, j) !== undefined ? potenzaVicina(p, legaDi(p, j)!) : 0);

/** La vostra forza come la vedono le città: la vera per la fama d'armi (src/domain/fama.ts), da metà a una volta e mezza. */
export const forzaVista = (p: Player, forza: number) => Math.round(forza * pesoFama(p));

/** Che cosa è successo rispondendo (o non rispondendo) a una città. */
export interface EsitoRisposta {
  citta: number;
  /** il tributo era chiesto in lega con questa città (POTERE.lega) */
  con?: number;
  tipo: RichiestaCitta['tipo'];
  si: boolean;
  qty: number;
  /** il sacco di un borgo, al rifiuto del tributo: il borgo, il grano preso, la gente persa; `preso`: il borgo passa alla città */
  sacco?: { borgo: number; grano: number; gente: number; preso: boolean };
  /** soldati morti nella guerra della città */
  caduti?: number;
  /** la città sottomessa che si ribella al rifiuto */
  ribelle?: boolean;
  /** l'aiuto negato contro una razzia (POTERE.razzia): la gente che la città ha perso */
  razziata?: number;
  /** rifiutato il tributo, vi siete difesi in battaglia: vinto o no, e i vostri caduti (al vinto il sacco non c'è) */
  difesa?: { win: boolean; servi: number; soldati: number; nemici: number };
  /** nella guerra fra le città: la rivale che vi chiude i mercati e vi dà una ragione di guerra */
  rivale?: number;
  /** il patto rotto: la città col patto assalita, e voi non l'avete aiutata */
  pattoRotto?: boolean;
}

/**
 * La risposta a quello che chiede la città j: `si` paga il tributo o manda l'aiuto. `perdeSoldati`: toglie i soldati morti
 * nella guerra della città (l'espansione che li ha). Senza risposta, a fine anno vale come un rifiuto (fineAnnoPotere).
 */
export function rispondiAllaCitta(p: Player, j: number, si: boolean, q: number, x: AttoriPotere = {}, difesa?: DifesaCitta): ActionResult & { esito?: EsitoRisposta } {
  const v = p.vicine?.[j], r = v?.richiesta;
  if (!v || !r || r.q !== q) return { ok: false, reason: 'la città non vi chiede niente' };
  if (difesa && (si || r.tipo !== 'tributo')) return { ok: false, reason: 'ci si difende solo rifiutando un tributo' };
  const esito: EsitoRisposta = { citta: j, tipo: r.tipo, si, qty: r.qty };
  if (si) {
    if (r.tipo === 'tributo' || r.tipo === 'grano') {
      const ha = r.tipo === 'tributo' ? p.scudi : p.grano;
      if (r.qty > ha) return { ok: false, reason: r.tipo === 'tributo' ? 'non avete tanti scudi' : 'non avete tanto grano' };
      if (r.tipo === 'tributo') p.scudi -= r.qty;
      else p.grano -= r.qty;
    } else {
      esito.caduti = Math.round(r.qty * POTERE.aiuto.caduti);
      x.perdeSoldati?.(esito.caduti);
    }
    if (r.razzia) {
      const gente = Math.round(v.gente * POTERE.razzia.aiutata);
      v.gente = Math.max(1, v.gente - gente);
      v.razziata = { q, da: r.contro ?? '', gente };
    }
    cambiaFama(p, r.tipo === 'tributo' ? 'tributoPagato' : 'aiutoDato', q, datiVicina(p, j).nome);
    v.animo = clamp(v.animo + (r.tipo === 'tributo' ? POTERE.tributo.pagato : POTERE.aiuto.si), 0, tettoAnimo(v));
    const lk = legaDi(p, j);
    if (lk !== undefined) p.vicine![lk].animo = clamp(p.vicine![lk].animo + POTERE.tributo.pagato, 0, tettoAnimo(p.vicine![lk]));
    // nella guerra fra le città: chi aiutate l'una, l'altra vi chiude i mercati, e non vi chiede più niente quest'anno
    if (r.controCitta !== undefined && p.vicine?.[r.controCitta]) {
      const k = r.controCitta, w = p.vicine[k], g = p.guerraVicine;
      w.animo = clamp(w.animo - GUERRA.rivalita.offesa, 0, 100);
      w.chiusaFino = q + GUERRA.rivalita.chiusa;
      w.casus = { tipo: g && g.dif === j ? 'alleato' : 'strada', fino: q + GUERRA.casus };
      if (w.richiesta?.q === q && w.richiesta.controCitta === j) delete w.richiesta;
      if (g?.q === q) {
        g.con = j;
        if (r.tipo === 'uomini') g.uomini = r.qty;
      }
      esito.rivale = k;
    }
  } else if (r.tipo === 'tributo') {
    if (r.con !== undefined) esito.con = r.con;
    if (difesa) esito.difesa = difendi(p, j, q, x, difesa);
    if (esito.difesa) cambiaFama(p, esito.difesa.win ? 'vinta' : 'persa', q, datiVicina(p, j).nome);
    if (!esito.difesa?.win) esito.sacco = saccheggia(p, j, q, x.abitanti ?? (i => p.borghi?.[i]?.anime ?? 0));
    if (esito.sacco && r.con !== undefined && p.vicine?.[r.con]) p.vicine[r.con].casus = { tipo: 'offesa', fino: q + GUERRA.casus };
    if (!esito.difesa && esito.sacco && esito.sacco.borgo >= 0) cambiaFama(p, 'saccoLasciato', q, datiVicina(p, j).nome);
  } else {
    v.animo = clamp(v.animo - POTERE.aiuto.no, 0, 100);
    cambiaFama(p, 'aiutoNegato', q, datiVicina(p, j).nome);
    if (r.razzia) {
      const gente = Math.round(v.gente * POTERE.razzia.perde);
      v.gente = Math.max(1, v.gente - gente);
      v.razziata = { q, da: r.contro ?? '', gente };
      esito.razziata = gente;
    }
    // la sottomessa lasciata sola nella sua guerra si ribella
    if (v.sottomessa !== undefined) {
      delete v.sottomessa;
      v.casus = { tipo: 'ribellione', fino: q + GUERRA.casus };
      esito.ribelle = true;
    }
    // la città col patto, assalita dalla sua rivale, lasciata sola: il patto si rompe
    if (v.patto !== undefined && p.guerraVicine?.q === q && p.guerraVicine.dif === j) {
      delete v.patto;
      esito.pattoRotto = true;
    }
  }
  delete v.richiesta;
  return { ok: true, esito };
}

/** L'animo più alto che può avere la città: la sottomessa non vi è mai più che fredda. */
export const tettoAnimo = (v: CittaVicina) => (v.sottomessa !== undefined ? POTERE.sottomessa.animoMax : 100);

/** Quello che serve dal resto del gioco: togliere soldati (l'espansione che li ha), gli abitanti di un borgo (abitantiDi). */
export interface AttoriPotere { perdeSoldati?: (n: number) => void; abitanti?: (i: number) => number }

/** Il sacco di un borgo da parte della città j (tributo rifiutato); al secondo rifiuto il borgo è suo. */
function saccheggia(p: Player, j: number, q: number, abitanti: (i: number) => number): EsitoRisposta['sacco'] {
  const v = p.vicine![j];
  v.rifiuti = (v.rifiuti ?? 0) + 1;
  v.casus = { tipo: 'offesa', fino: q + GUERRA.casus };
  const grano = Math.max(0, Math.floor(p.grano * POTERE.sacco.grano));
  p.grano -= grano;
  // il borgo più grande, che non sia già di un'altra città
  const bb = (p.borghi ?? []).map((b, i) => ({ b, i })).filter(x => x.b.presoDa === undefined);
  if (!bb.length) return { borgo: -1, grano, gente: 0, preso: false };
  const { b, i } = bb.reduce((a, x) => (abitanti(x.i) > abitanti(a.i) ? x : a));
  const prima = abitanti(i), gente = Math.round(prima * POTERE.sacco.gente);
  b.anime = prima - gente;
  const preso = v.rifiuti >= 2;
  if (preso) {
    b.presoDa = j;
    v.rifiuti = 0;
  }
  return { borgo: i, grano, gente, preso };
}

/** Ci si può sottomettere la città j con la minaccia: avete almeno POTERE.minaccia volte la sua forza. Vuoto: sì; se no il perché. */
export function perchéNonSottomessa(p: Player, j: number, forza: number): string {
  const v = p.vicine?.[j];
  if (!v) return 'la città non è nel vostro cerchio';
  if (v.sottomessa !== undefined) return 'vi è già sottomessa';
  if (v.patto !== undefined) return 'avete un patto con lei';
  const vista = forzaVista(p, forza);
  if (vista < POTERE.minaccia * potenzaVicina(p, j)) return `ci vogliono ${POTERE.minaccia} volte la sua forza (${potenzaVicina(p, j)}; la vostra, come la vede con la vostra fama d'armi, è ${vista})`;
  return '';
}

/** La città j si sottomette alla minaccia: i borghi che vi aveva preso tornano vostri. */
export function sottometti(p: Player, j: number, q: number, forza: number): ActionResult {
  const no = perchéNonSottomessa(p, j, forza);
  if (no) return { ok: false, reason: no };
  siSottomette(p, j, q);
  return { ok: true };
}

/** La città j vi si sottomette: paga il tributo ogni anno, non vi è più che fredda, vi rende i borghi presi; il patto finisce. */
function siSottomette(p: Player, j: number, q: number): void {
  const v = p.vicine![j];
  v.sottomessa = q;
  delete v.patto;
  v.animo = Math.min(v.animo, POTERE.sottomessa.animoMax);
  if (v.richiesta?.tipo === 'tributo') delete v.richiesta;
  for (const b of p.borghi ?? []) if (b.presoDa === j) delete b.presoDa;
}

/**
 * Imporre il tributo (dal 2026-12-28): a qualunque città del cerchio che non vi sia già sottomessa, una volta l'anno, con
 * qualunque forza. La città guarda la vostra forza come la vede (forzaVista: servi armati e soldati, per le mura, per la fama
 * d'armi) contro la sua (potenzaVicina): con meno di `da` volte la sua rifiuta sempre, con `certo` volte accetta sempre
 * (come la minaccia, POTERE.minaccia), in mezzo in proporzione. Se accetta vi si sottomette e vi paga ogni anno
 * tributoSottomessa; se rifiuta vi diventa al più fredda (`fredda` punti d'animo): un'amica non vi aiuta più, e il patto si rompe.
 */
export const TRIBUTO_IMPOSTO = { da: 1, certo: 4, fredda: 35 };

/** La probabilità che la città j accetti il tributo, con la vostra forza (Game.forzaSignore). */
export function chanceTributo(p: Player, j: number, forza: number): number {
  const t = TRIBUTO_IMPOSTO, r = forzaVista(p, forza) / Math.max(1, potenzaVicina(p, j));
  return clamp((r - t.da) / (t.certo - t.da), 0, 1);
}

/** Perché non si può chiedere il tributo alla città j quest'anno (vuoto: si può). */
export function perchéNoTributo(p: Player, j: number, q: number): string {
  const v = p.vicine?.[j];
  if (!v) return 'la città non è nel vostro cerchio';
  if (v.sottomessa !== undefined) return 'vi è già sottomessa';
  if (v.tributoChiesto === q) return 'gliel\'avete già chiesto quest\'anno';
  return '';
}

/** Si chiede il tributo alla città j: accetta (si sottomette) o rifiuta (vi diventa fredda). */
export function imponiTributo(p: Player, j: number, q: number, forza: number): ActionResult & { accetta?: boolean; tributo?: number } {
  const no = perchéNoTributo(p, j, q);
  if (no) return { ok: false, reason: no };
  const v = p.vicine![j], accetta = sorte(v, q, 0x7b1b) < chanceTributo(p, j, forza);
  v.tributoChiesto = q;
  if (accetta) {
    siSottomette(p, j, q);
    return { ok: true, accetta, tributo: tributoSottomessa(p, j) };
  }
  v.animo = Math.min(v.animo, TRIBUTO_IMPOSTO.fredda);
  delete v.patto;
  return { ok: true, accetta };
}

/** Il patto con la città j: un'amica, almeno POTERE.patto.animo, per costoPatto scudi. Vuoto: si può; se no il perché. */
export function perchéNoPatto(p: Player, j: number): string {
  const v = p.vicine?.[j];
  if (!v) return 'la città non è nel vostro cerchio';
  if (v.patto !== undefined) return 'il patto c\'è già';
  if (v.sottomessa !== undefined) return 'vi è sottomessa';
  if (v.animo < POTERE.patto.animo) return `deve esservi amica (almeno ${POTERE.patto.animo})`;
  if (datiVicina(p, j).vocazione === 'guerriera' && famaOf(p) < FAMA.guerriera.patto) return `una città guerriera non si lega a chi ha poca fama d'armi (almeno ${FAMA.guerriera.patto}; la vostra è ${Math.round(famaOf(p))})`;
  if (costoPatto(p, j) > p.scudi) return `servono ${costoPatto(p, j)} scudi`;
  return '';
}

export function faiPatto(p: Player, j: number, q: number): ActionResult {
  const no = perchéNoPatto(p, j);
  if (no) return { ok: false, reason: no };
  p.scudi -= costoPatto(p, j);
  p.vicine![j].patto = q;
  return { ok: true };
}

/** Che cosa è successo col potere a fine anno, per la cronaca e gli avvisi. */
export interface AnnoPotere {
  risposte: EsitoRisposta[];
  /** `protezione`: la mercantile col patto che paga il suo protettore (fama d'armi alta) */
  tributi: { citta: number; scudi: number; protezione?: true }[];
  ribelli: number[];
  pattiRotti: number[];
  /** la guerra fra le città del cerchio, finita a fine anno (GuerraFraCitta): chi ha vinto, e il bottino che vi tocca */
  guerre?: { att: number; dif: number; vince: 'att' | 'dif'; con?: number; bottino?: number }[];
}

/**
 * A fine anno: le richieste senza risposta valgono un rifiuto; le sottomesse pagano il tributo, o si ribellano; i patti con
 * chi vi è diventata fredda si rompono. `forza`: la vostra forza.
 */
export function fineAnnoPotere(p: Player, q: number, forza: number, x: AttoriPotere = {}): AnnoPotere {
  const out: AnnoPotere = { risposte: [], tributi: [], ribelli: [], pattiRotti: [] };
  const vista = forzaVista(p, forza), fama = famaOf(p);
  (p.vicine ?? []).forEach((v, j) => {
    // la guerriera bada alla fama d'armi: le piace chi combatte, disprezza chi paga (la mista la metà)
    const voc = datiVicina(p, j).vocazione;
    if (voc !== 'mercantile') {
      const dd = FAMA.guerriera.animo * ((fama - FAMA.inizio) / 50) * (voc === 'mista' ? 0.5 : 1);
      v.animo = clamp(Math.round((v.animo + dd) * 10) / 10, 0, tettoAnimo(v));
    }
    if (v.richiesta?.q === q) {
      const r = rispondiAllaCitta(p, j, false, q, x);
      if (r.esito) out.risposte.push(r.esito);
    }
    if (v.patto !== undefined && animoVicina(v) !== 'amica' && animoVicina(v) !== 'alleata') {
      delete v.patto;
      out.pattiRotti.push(j);
    }
    if (v.sottomessa !== undefined && v.sottomessa < q) {
      const d = datiVicina(p, j), vicino = Math.min(1, (POTERE.minaccia * potenzaVicina(p, j)) / Math.max(1, vista));
      if (sorte(v, q, 0x2eb1) < POTERE.ambizione[d.vocazione] * POTERE.sottomessa.ribellione * vicino) {
        delete v.sottomessa;
        v.casus = { tipo: 'ribellione', fino: q + GUERRA.casus };
        out.ribelli.push(j);
      } else {
        const scudi = tributoSottomessa(p, j);
        p.scudi += scudi;
        out.tributi.push({ citta: j, scudi });
      }
    }
    if (v.sottomessa !== undefined) v.animo = Math.min(v.animo, POTERE.sottomessa.animoMax);
    // la mercantile col patto paga chi ha fama d'armi alta: è il suo protettore
    if (v.patto !== undefined && v.patto < q && voc === 'mercantile' && fama >= FAMA.mercantile.protettore) {
      const scudi = Math.round(v.gente * FAMA.mercantile.quota);
      if (scudi > 0) {
        p.scudi += scudi;
        out.tributi.push({ citta: j, scudi, protezione: true });
      }
    }
  });
  const gg = p.guerraVicine;
  if (gg?.q === q) {
    out.guerre = [finisceGuerraFraCitta(p, gg, q)];
    delete p.guerraVicine;
  }
  return out;
}

// ---------------------------------------------------------------- la guerra (docs/espansione-citta.md, 4.3)

/**
 * La guerra con le città (docs/espansione-citta.md, sezione 4.3):
 * - `forza`: le muovete guerra se in campo avete almeno tanto la sua forza (potenzaVicina, con le sue mura); non a chi vi è
 *   sottomessa né a chi ha il patto; una volta l'anno;
 * - `casus`: per quanti anni vale una ragione di guerra (CasusBelli); senza, la guerra è ingiusta (`ingiusta`): le altre città
 *   perdono `animo` punti, la mercantile vi chiude i mercati per `chiusa` anni, i borghi perdono `grazie` della gratitudine;
 * - `tregua`: per quanti anni la città che ha perso l'assalto contro di voi non chiede tributi;
 * - in campo: la città arma `leva` dei suoi abitanti oltre ai soldati; voi `levaServi` dei servi oltre ai soldati; i caduti
 *   (`caduti`, vostri; `nemici`, suoi) sono una quota fra i due numeri degli uomini in campo, secondo chi vince;
 * - chi vince la guerra che avete mosso: la città vi si sottomette e vi paga `bottino` scudi per abitante; chi la perde vi
 *   paga un tributo di guerra di `tributo` scudi per suo abitante (al più quel che avete);
 * - `sottomessa`: quanto rende la città sottomessa, secondo la vocazione: la mercantile perde i suoi mercanti (`traffici`) e
 *   paga poco (`tributo`), la guerriera paga di più;
 * - `rivalita`: con le tre città (da duca) la guerriera muove guerra alla mercantile con probabilità `chance` per la sua ambizione; tutte e due
 *   vi chiedono aiuto, e chi aiutate l'una l'altra perde `offesa` punti e vi chiude i mercati per `chiusa` anni; a fine anno
 *   chi perde perde gente (`perde`), e se avete aiutato la guerriera vincitrice vi tocca `bottino` scudi per abitante della vinta.
 */
export const GUERRA = {
  /**
   * L'allarme: muovere guerra a una città mette in allarme le altre del cerchio che non vi sono legate (non la rivale di quella
   * assalita, che se ne rallegra): per `anni` cercano la lega contro di voi e vi chiedono un tributo insieme se insieme sono più
   * di `debole` volte la vostra forza, con probabilità `chance` l'anno.
   */
  allarme: { anni: 3, debole: 0.7, chance: 0.6 },
  casus: 3,
  tregua: 3,
  leva: 0.05,
  levaServi: 0.1,
  caduti: { vinta: [0.05, 0.12], persa: [0.15, 0.3] } as Record<'vinta' | 'persa', readonly [number, number]>,
  nemici: { vinta: [0.15, 0.3], persa: [0.05, 0.12] } as Record<'vinta' | 'persa', readonly [number, number]>,
  bottino: 0.06,
  tributo: 0.12,
  ingiusta: { animo: 25, grazie: 0.25, chiusa: 1 },
  sottomessa: {
    guerriera: { traffici: 1, tributo: 1.2 }, mista: { traffici: 1, tributo: 1 }, mercantile: { traffici: 0.4, tributo: 0.5 },
  } as Record<VocazioneCitta, { traffici: number; tributo: number }>,
  rivalita: { chance: 0.3, offesa: 20, chiusa: 1, perde: { att: 0.05, dif: 0.1 }, bottino: 0.05 },
};

/** La ragione di guerra con la città, se c'è ancora. */
export const casusDi = (v: CittaVicina, q: number) => (v.casus && q <= v.casus.fino ? v.casus : undefined);

/** Gli uomini che la città manda in campo: i soldati e i cittadini armati. */
export const uominiVicina = (p: Player, j: number) => forzaVicina(p, j) + Math.round(p.vicine![j].gente * GUERRA.leva);

/** La forza della città in campo aperto, senza le sue mura (quando è lei ad assalire). */
export const campoVicina = (p: Player, j: number) => Math.round(p.vicine![j].gente * POTERE.armati + forzaVicina(p, j));

/** I vostri uomini in campo: i soldati, e i servi della leva. */
export const levaGuerra = (p: Player, soldati: number) => ({ soldati: Math.max(0, Math.round(soldati)), servi: INT(Math.max(0, p.servi) * GUERRA.levaServi) });

/** Una battaglia combattuta sul campo (battaglie animate): chi ha vinto, i vostri caduti, i suoi. */
export interface CampoCitta { win: boolean; servi: number; soldati: number; nemici: number }

/** Che cosa serve per difendersi dalla città: la vostra forza (con le mura), i soldati; `campo`: la battaglia combattuta. */
export interface DifesaCitta { forza: number; soldati: number; campo?: CampoCitta }

/** Una quota fra i due numeri, sempre la stessa per la città, l'anno e il motivo. */
const fra = (v: CittaVicina, q: number, k: number, [a, b]: readonly [number, number]) => a + (b - a) * sorte(v, q, k);

/** I caduti di una battaglia coi dadi (o quelli del campo): toglie i servi; i soldati li toglie l'espansione. */
function caduti(p: Player, j: number, q: number, win: boolean, soldati: number, x: AttoriPotere, campo?: CampoCitta, uomini = uominiVicina(p, j)) {
  const v = p.vicine![j], leva = levaGuerra(p, soldati), esito = win ? 'vinta' : 'persa';
  const quota = fra(v, q, 0xcad, GUERRA.caduti[esito]);
  const servi = campo ? Math.min(Math.max(0, p.servi), Math.max(0, Math.round(campo.servi))) : INT(leva.servi * quota);
  const morti = campo ? Math.min(leva.soldati, Math.max(0, Math.round(campo.soldati))) : INT(leva.soldati * quota);
  const nemici = campo ? Math.max(0, Math.round(campo.nemici)) : Math.round(uomini * fra(v, q, 0x7e3, GUERRA.nemici[esito]));
  p.servi -= servi;
  if (morti) x.perdeSoldati?.(morti);
  v.gente = Math.max(1, v.gente - nemici);
  return { servi, soldati: morti, nemici };
}

/** Rifiutato il tributo, vi difendete dall'assalto della città: vinto, niente sacco e qualche anno di tregua. */
function difendi(p: Player, j: number, q: number, x: AttoriPotere, d: DifesaCitta): NonNullable<EsitoRisposta['difesa']> {
  const v = p.vicine![j], k = legaDi(p, j);
  const win = d.campo ? d.campo.win : sorte(v, q, 0xd1f) < winChance(d.forza, campoAssalto(p, j));
  // i caduti della lega: in proporzione agli uomini di ciascuna
  const uj = uominiVicina(p, j), tot = Math.max(1, uominiAssalto(p, j)), primaK = k !== undefined ? p.vicine![k].gente : 0;
  const c = caduti(p, j, q, win, d.soldati, x, d.campo, tot);
  if (k !== undefined) {
    const suoi = Math.round((c.nemici * (tot - uj)) / tot);
    v.gente += suoi;
    p.vicine![k].gente = Math.max(1, primaK - suoi);
    if (win) p.vicine![k].tregua = q + GUERRA.tregua;
  }
  if (win) v.tregua = q + GUERRA.tregua;
  return { win, ...c };
}

/** Quanto vi riesce la difesa dall'assalto della città (fra 0 e 1). */
export const chanceDifesa = (p: Player, j: number, forza: number) => winChance(forza, campoAssalto(p, j));

/** Quanto vi riesce la guerra che muovete alla città (fra 0 e 1): `attacco`, la vostra forza in campo, senza mura. */
export const chanceGuerra = (p: Player, j: number, attacco: number) => 1 - winChance(potenzaVicina(p, j), attacco);

/** Si può muovere guerra alla città j: vuoto sì, se no il perché. `attacco`: la vostra forza in campo, senza le mura. */
export function perchéNoGuerra(p: Player, j: number, q: number, attacco: number): string {
  const v = p.vicine?.[j];
  if (!v) return 'la città non è nel vostro cerchio';
  if (v.sottomessa !== undefined) return 'vi è già sottomessa';
  if (v.patto !== undefined) return 'avete un patto con lei';
  if (v.guerra === q) return 'le avete già mosso guerra quest\'anno';
  if (attacco <= 0) return 'non avete nessuno da portare in campo';
  return '';
}

/** Che cosa è successo nella guerra mossa a una città. */
export interface EsitoGuerra {
  citta: number;
  /** con una ragione (CasusBelli): se no, le città offese (`offese`) */
  giusta: boolean;
  offese: number[];
  win: boolean;
  servi: number;
  soldati: number;
  nemici: number;
  /** vinta: gli scudi del bottino e i borghi che tornano vostri; persa: il tributo di guerra pagato */
  bottino?: number;
  borghi?: number[];
  tributo?: number;
}

/**
 * Muovete guerra alla città j. `attacco`: la vostra forza in campo (servi armati e soldati, senza le mura); `soldati`: i
 * vostri soldati; `campo`: la battaglia combattuta (battaglie animate), al posto dei dadi.
 */
export function muoviGuerra(p: Player, j: number, q: number, d: { attacco: number; soldati: number; campo?: CampoCitta }, x: AttoriPotere = {}): ActionResult & { esito?: EsitoGuerra } {
  const no = perchéNoGuerra(p, j, q, d.attacco);
  if (no) return { ok: false, reason: no };
  const v = p.vicine![j], giusta = !!casusDi(v, q), offese: number[] = [];
  v.guerra = q;
  // l'allarme: le altre città non legate (non la rivale dell'assalita) cercano la lega contro di voi
  const vj = datiVicina(p, j).vocazione;
  p.vicine!.forEach((w, k) => {
    if (k === j || w.patto !== undefined || w.sottomessa !== undefined) return;
    const vk = datiVicina(p, k).vocazione;
    if ((vj === 'guerriera' && vk === 'mercantile') || (vj === 'mercantile' && vk === 'guerriera')) return;
    w.allarme = q + GUERRA.allarme.anni;
  });
  // la guerra ingiusta: le altre città vi temono, la mercantile vi chiude i mercati, i borghi vi sono meno grati
  if (!giusta) {
    p.vicine!.forEach((w, k) => {
      if (k === j) return;
      w.animo = clamp(w.animo - GUERRA.ingiusta.animo, 0, 100);
      if (datiVicina(p, k).vocazione === 'mercantile') w.chiusaFino = q + GUERRA.ingiusta.chiusa;
      offese.push(k);
    });
    for (const b of p.borghi ?? []) b.grazie = Math.floor(b.grazie * (1 - GUERRA.ingiusta.grazie));
  }
  const win = d.campo ? d.campo.win : sorte(v, q, 0x6e7) < chanceGuerra(p, j, d.attacco);
  const c = caduti(p, j, q, win, d.soldati, x, d.campo);
  const esito: EsitoGuerra = { citta: j, giusta, offese, win, ...c };
  cambiaFama(p, win ? 'vinta' : 'persa', q, datiVicina(p, j).nome);
  if (win) {
    v.sottomessa = q;
    v.animo = Math.min(v.animo, POTERE.sottomessa.animoMax);
    delete v.casus;
    if (v.richiesta?.tipo === 'tributo') delete v.richiesta;
    esito.borghi = [];
    (p.borghi ?? []).forEach((b, i) => {
      if (b.presoDa !== j) return;
      delete b.presoDa;
      esito.borghi!.push(i);
    });
    esito.bottino = Math.round(v.gente * GUERRA.bottino);
    p.scudi += esito.bottino;
  } else {
    esito.tributo = Math.max(0, Math.min(Math.floor(p.scudi), Math.round(v.gente * GUERRA.tributo)));
    p.scudi -= esito.tributo;
    v.animo = clamp(v.animo - POTERE.aiuto.no, 0, 100);
  }
  return { ok: true, esito };
}

/** Gli indici della guerriera e della mercantile del cerchio (con tutte e tre le città). */
function rivali(p: Player): { att: number; dif: number } | null {
  if ((p.vicine?.length ?? 0) < 3) return null;
  const voc = (x: VocazioneCitta) => p.vicine!.findIndex((_, k) => datiVicina(p, k).vocazione === x);
  const att = voc('guerriera'), dif = voc('mercantile');
  return att >= 0 && dif >= 0 ? { att, dif } : null;
}

/**
 * All'inizio dell'anno, con le tre città (da duca): la guerriera può muovere guerra alla mercantile (GUERRA.rivalita). Tutte e due vi chiedono
 * aiuto (soldati, o grano se non ne avete), se non vi sono ostili. La guerriera che vi è sottomessa non fa guerre sue.
 */
function guerraFraCitta(p: Player, q: number, soldati: number): void {
  const r = rivali(p);
  if (!r) return;
  const ga = p.vicine![r.att], gd = p.vicine![r.dif];
  if (ga.sottomessa !== undefined || sorte(ga, q, 0x9a2) >= POTERE.ambizione.guerriera * GUERRA.rivalita.chance) return;
  p.guerraVicine = { q, att: r.att, dif: r.dif };
  const uomini = Math.round(soldati * POTERE.aiuto.uomini);
  const chiede = (j: number, k: number): RichiestaCitta => {
    const v = p.vicine![j], contro = datiVicina(p, k).nome;
    return uomini >= 1 ? { q, tipo: 'uomini', qty: uomini, contro, controCitta: k } : { q, tipo: 'grano', qty: Math.round(v.gente * POTERE.aiuto.grano), contro, controCitta: k };
  };
  if (animoVicina(gd) !== 'ostile') gd.richiesta = chiede(r.dif, r.att);
  if (animoVicina(ga) !== 'ostile') ga.richiesta = chiede(r.att, r.dif);
}

/** A fine anno, la guerra fra le città: chi vince, chi perde gente, e il bottino se avete aiutato la guerriera vincitrice. */
function finisceGuerraFraCitta(p: Player, g: GuerraFraCitta, q: number): NonNullable<AnnoPotere['guerre']>[number] {
  const ga = p.vicine![g.att], gd = p.vicine![g.dif], R = GUERRA.rivalita;
  const att = campoVicina(p, g.att) + (g.con === g.att ? g.uomini ?? 0 : 0);
  const dif = potenzaVicina(p, g.dif) + (g.con === g.dif ? g.uomini ?? 0 : 0);
  const vince = sorte(gd, q, 0x3c1) < winChance(dif, att) ? 'dif' : 'att';
  const out: NonNullable<AnnoPotere['guerre']>[number] = { att: g.att, dif: g.dif, vince, ...(g.con !== undefined ? { con: g.con } : {}) };
  if (vince === 'att') {
    gd.gente = Math.max(1, Math.round(gd.gente * (1 - R.perde.dif)));
    if (g.con === g.att) {
      out.bottino = Math.round(gd.gente * R.bottino);
      p.scudi += out.bottino;
    }
  } else ga.gente = Math.max(1, Math.round(ga.gente * (1 - R.perde.att)));
  return out;
}
