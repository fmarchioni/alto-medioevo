/**
 * Recluta servi (dal 2026-12-28): con gli scudi si comprano braccia, quando in città mancano per una bottega nuova.
 *
 * - Alla paga normale (RECLUTA_SERVI.paga, scudi a servo) vengono solo dai borghi amici (riconoscenti o devoti) e dalle città
 *   amiche del cerchio (amiche, alleate o col patto), che si svuotano di altrettanti abitanti.
 * - Sopra la paga normale vengono anche da fuori: dai borghi freddi, dalle città non amiche (fredde, ostili, sottomesse) e dai
 *   capoluoghi degli altri signori, che li perdono alla fine dell'anno. Così chi non ha amici trova braccia pagando di più, e
 *   chi paga molto svuota le città dei rivali.
 * - Si recluta una volta l'anno, nei dispendimenti. I servi restano per sempre: mangiano, lavorano e pagano le gabelle come gli
 *   altri.
 *
 * Quanti ne vengono: una quota degli abitanti di ogni luogo, che cresce con la paga, dalla normale alla più alta (`pagaMax`).
 * Niente numeri a sorte: tutto si vede prima di pagare.
 */
import { abitantiDi, animoBorgo, borgoMalato, pesteCitta } from './borghi';
import { animoVicina, datiVicina } from './vicine';
import type { ActionResult, Player } from './types';

export const RECLUTA_SERVI = {
  /** la paga normale, in scudi a servo: a questa vengono solo gli amici */
  paga: 5,
  /** la paga più alta che si può offrire */
  pagaMax: 15,
  /** quota degli abitanti dei borghi amici che viene, alla paga normale e alla più alta */
  borghi: [0.04, 0.08] as const,
  /** quota della gente delle città amiche che viene, alla paga normale e alla più alta */
  citta: [0.02, 0.04] as const,
  /** da fuori, solo sopra la paga normale (piena alla paga più alta): quota dei borghi freddi e delle città non amiche */
  fuori: 0.03,
  /** quota dei servi dei capoluoghi rivali, alla paga più alta */
  rivali: 0.02,
};

/** Da dove vengono i servi: un borgo, una città del cerchio, il capoluogo di un altro signore. */
export interface FonteServi { tipo: 'borgo' | 'citta' | 'rivale'; i: number; nome: string; amica: boolean; n: number }

/** Un altro signore, visto da chi recluta: il suo indice, il nome del suo capoluogo, i suoi servi. */
export interface Rivale { i: number; nome: string; servi: number }

/** I servi presi a un altro signore: li perde alla fine dell'anno. */
export interface ServiPresi { q: number; da: { i: number; n: number }[] }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (ab: readonly [number, number], f: number) => ab[0] + (ab[1] - ab[0]) * f;

/** La paga offerta, entro i limiti, in scudi interi. */
export const pagaServi = (paga: number) => clamp(Math.round(Number.isFinite(paga) ? paga : RECLUTA_SERVI.paga), RECLUTA_SERVI.paga, RECLUTA_SERVI.pagaMax);

/** Quanto la paga supera la normale: 0 alla normale, 1 alla più alta. */
const sopra = (paga: number) => (pagaServi(paga) - RECLUTA_SERVI.paga) / (RECLUTA_SERVI.pagaMax - RECLUTA_SERVI.paga);

/** Perché quest'anno non si può reclutare (vuoto: si può). */
export function perchéNoServi(p: Player, q: number): string {
  if (p.caduto !== undefined) return 'il feudo è caduto';
  if (pesteCitta(p, q)) return 'la peste è in città: nessuno vuole venirci';
  if (p.recluteServi?.q === q) return `quest'anno avete già reclutato ${p.recluteServi.n} servi`;
  return '';
}

/** Da dove vengono i servi a questa paga, e quanti da ciascun luogo (solo i luoghi che ne mandano almeno uno). */
export function fontiServi(p: Player, q: number, paga: number, rivali: Rivale[]): FonteServi[] {
  if (perchéNoServi(p, q)) return [];
  const f = sopra(paga), R = RECLUTA_SERVI, out: FonteServi[] = [];
  (p.borghi ?? []).forEach((b, i) => {
    if (b.covo !== undefined || b.presoDa !== undefined || borgoMalato(p, i, q)) return;
    const abitanti = abitantiDi(b, i, q), animo = animoBorgo(b, abitanti), amica = animo === 'riconoscente' || animo === 'devoto';
    out.push({ tipo: 'borgo', i, nome: b.nome, amica, n: Math.floor(abitanti * (amica ? lerp(R.borghi, f) : R.fuori * f)) });
  });
  (p.vicine ?? []).forEach((v, j) => {
    const animo = animoVicina(v), amica = v.sottomessa === undefined && (v.patto !== undefined || animo === 'amica' || animo === 'alleata');
    out.push({ tipo: 'citta', i: j, nome: datiVicina(p, j).nome, amica, n: Math.floor(v.gente * (amica ? lerp(R.citta, f) : R.fuori * f)) });
  });
  for (const r of rivali) out.push({ tipo: 'rivale', i: r.i, nome: r.nome, amica: false, n: Math.floor(Math.max(0, r.servi) * R.rivali * f) });
  return out.filter(x => x.n > 0);
}

/** Quanti servi vengono in tutto a questa paga. */
export const serviDisponibili = (fonti: FonteServi[]) => fonti.reduce((a, x) => a + x.n, 0);

/**
 * Si reclutano `n` servi alla paga data: si pagano subito, e vengono da ogni luogo in proporzione a quanti ne manda. Borghi e
 * città perdono gli abitanti adesso; i capoluoghi dei rivali alla fine dell'anno (`p.serviPresi`).
 */
export function recluta(p: Player, q: number, paga: number, n: number, rivali: Rivale[]): ActionResult & { scudi?: number; presi?: FonteServi[] } {
  const no = perchéNoServi(p, q);
  if (no) return { ok: false, reason: no };
  if (!Number.isInteger(n) || n <= 0) return { ok: false, reason: 'numero non valido' };
  const k = pagaServi(paga), fonti = fontiServi(p, q, k, rivali), tot = serviDisponibili(fonti);
  if (!tot) return { ok: false, reason: k > RECLUTA_SERVI.paga ? 'nessuno vuole venire, nemmeno a questa paga' : 'nessun amico vi manda servi: offrite di più, e verranno da fuori' };
  if (n > tot) return { ok: false, reason: `a ${k} scudi ne vengono al più ${tot}` };
  const scudi = n * k;
  if (p.scudi - scudi < -p.credito) return { ok: false, reason: 'tesoro e credito insufficienti' };
  // in proporzione, arrotondando per difetto; il resto dai luoghi più grandi
  const presi = fonti.map(x => ({ ...x, n: Math.floor((x.n * n) / tot) }));
  let resto = n - presi.reduce((a, x) => a + x.n, 0);
  for (const x of [...presi].sort((a, b) => b.n - a.n)) {
    if (resto <= 0) break;
    if (x.n < fonti.find(y => y.tipo === x.tipo && y.i === x.i)!.n) {
      x.n += 1;
      resto -= 1;
    }
  }
  const dati = presi.filter(x => x.n > 0);
  for (const x of dati) {
    if (x.tipo === 'borgo') {
      const b = p.borghi![x.i];
      b.anime = Math.max(0, abitantiDi(b, x.i, q) - x.n);
    } else if (x.tipo === 'citta') p.vicine![x.i].gente = Math.max(1, p.vicine![x.i].gente - x.n);
  }
  const daRivali = dati.filter(x => x.tipo === 'rivale').map(x => ({ i: x.i, n: x.n }));
  if (daRivali.length) p.serviPresi = { q, da: daRivali };
  p.servi += n;
  p.scudi -= scudi;
  p.recluteServi = { q, n, paga: k };
  return { ok: true, scudi, presi: dati };
}

/**
 * Alla fine dell'anno: i capoluoghi dei signori perdono i servi che altri hanno attirato con la paga. Ritorna, per ogni
 * signore che ne ha persi, chi li ha presi e quanti.
 */
export function partonoPerRivali(players: Player[], q: number): { vittima: number; da: number; n: number }[] {
  const out: { vittima: number; da: number; n: number }[] = [];
  players.forEach((p, i) => {
    if (p.serviPresi?.q !== q) return;
    for (const x of p.serviPresi.da) {
      const v = players[x.i];
      if (!v || v.caduto !== undefined) continue;
      const k = Math.min(x.n, Math.max(0, Math.floor(v.servi)));
      if (k <= 0) continue;
      v.servi -= k;
      // lo leggono nei dispacci dell'anno dopo
      if (v.serviPersi?.q !== q + 1) v.serviPersi = { q: q + 1, da: [] };
      v.serviPersi.da.push({ i, n: k });
      out.push({ vittima: x.i, da: i, n: k });
    }
  });
  for (const p of players) if (p.serviPresi && p.serviPresi.q <= q) delete p.serviPresi;
  return out;
}
