/**
 * Le battaglie animate (opzione iniziale "Battaglie animate"): il ponte fra il gioco e il campo di battaglia (src/battaglia).
 * Qui si prepara l'esercito di chi assale e la città vera di chi difende, e l'esito del campo si traduce nei conti del dominio.
 */
import type { Config } from '../battaglia/campo';
import { graficaAoe } from './citta/atlanti';
import { cityExtra } from './citta/stato';
import type { Assalto, Fine } from '../battaglia/sim';
import type { VignettaGioco } from '../battaglia/fazioni';
import { BATTLE_OPTIONS, type Combattuta, condizioniResa, type FactionId, type FactionOption } from '../domain/fazioni';
import type { Game } from '../domain/turn';
import type { EsitoScontro, Scontro } from '../domain/types';

/** Il campo di battaglia, caricato solo alla prima battaglia (è un pezzo a sé del pacchetto, con la sua grafica). */
async function apriBattaglia(cfg: Config): Promise<Assalto> {
  const { apriBattaglia: apri } = await import('../battaglia/campo');
  return apri(cfg);
}

/** chi difende ha vinto: il nemico è fuggito, s'è ritirato o è calata la notte */
export const vinceDifesa = (f: Fine | null): boolean => f === 'ritirata' || f === 'rotta' || f === 'tramonto';

/** Quanti di chi difende sono caduti: prima i soldati del fortino, poi la milizia dei servi. */
function caduti(a: Assalto, soldati: number): { soldati: number; servi: number } {
  const morti = a.conti().nemici;
  const s = Math.min(soldati, morti);
  return { soldati: s, servi: Math.max(0, morti - s) };
}

/** Le distruzioni del campo, per voce di danni(). */
function rovine(a: Assalto): { mercati: number; opifici: number; restauro: number } {
  const d = a.danni(), voce = (v: string) => d.find(x => x.voce === v);
  return {
    mercati: voce('Mercati da ricostruire')?.quanti ?? 0,
    opifici: voce('Opifici da ricostruire')?.quanti ?? 0,
    restauro: voce('Edifici e mura da restaurare')?.scudi ?? 0,
  };
}

/**
 * La fazione arriva alle porte del signore di turno: il campo si apre già schierato, con la vignetta dell'imprevisto a destra
 * (`vignetta`, le scelte vere del gioco). Si sceglie lì: la battaglia si combatte sul campo (chi gioca difende) e torna
 * l'esito per Game.chooseFaction; le altre scelte chiudono il campo e tornano senza esito.
 */
export async function battagliaFazione(g: Game, f: FactionId, nemici: number, vignetta: Omit<VignettaGioco, 'soldati'>): Promise<{ opt: FactionOption; esito?: Combattuta }> {
  const p = g.player, i = g.state.current;
  const extra = { ...cityExtra(g.state, i, 'estate'), breccia: false, accampamento: false };
  const soldati = Math.max(0, extra.soldati ?? 0), mura = Math.max(0, extra.mura ?? 0);
  const q = new URLSearchParams({ fazione: f, soldati: String(Math.max(20, Math.round(nemici))), acri: String(Math.max(0, p.acri)) });
  const { modo } = await import('../battaglia/fazioni');
  const FAZ = modo(q);
  FAZ.gioco = { ...vignetta, soldati };
  // le condizioni della resa, a battaglia in corso: sul signore di prima della battaglia e su quel che hanno già caricato
  const sc = g.state.scalars, prezzo = sc.prezzoBase ?? sc.prezzo, giogo = g.state.phase.kind === 'evento' && (!!g.state.phase.cigno || !!g.state.phase.chiamata);
  FAZ.condizioni = x => {
    const b = x.bottino();
    return condizioniResa(p, f, { scudi: b.scudi, grano: b.grano }, x.conti().caduti, prezzo, giogo);
  };
  const a = await apriBattaglia({
    setup: {
      difensori: soldati, servi: Math.max(0, p.servi), mura, feudo: p.feudo,
      seme: (g.state.q * 7919 + p.feudo * 104729 + Math.round(nemici)) >>> 0,
      scudi: Math.max(0, p.scudi), grano: Math.max(0, p.grano),
      citta: { signore: p, extra },
      ...FAZ.setup(q),
    },
    ruolo: 'difesa', fazione: FAZ,
    tinte: { aoe: true, feudo: p.feudo, fazione: FAZ.colore },
    titolo: `${p.name}: l'assalto`,
  });
  const opt = FAZ.scelta ?? vignetta.scelte.find(x => BATTLE_OPTIONS.includes(x.id))!.id;
  if (!BATTLE_OPTIONS.includes(opt)) return { opt };
  const win = vinceDifesa(a.fine), preso = a.preso(), morti = caduti(a, soldati), r = rovine(a);
  return { opt, esito: {
    win,
    scudi: win ? 0 : Math.round(preso.scudi),
    grano: win ? 0 : Math.round(preso.grano),
    servi: morti.servi, soldati: morti.soldati,
    mercati: r.mercati, opifici: r.opifici,
    restauro: r.restauro, campi: a.campiBruciati,
    ...(a.fine === 'resa' ? { resa: true, caduti: a.conti().caduti } : {}),
  } };
}

/**
 * Uno scontro di guerra fra signori (Spade e Castelli): chi gioca assale, o difende se ad assalire è il computer.
 * La grafica è quella scelta per la città (?grafica=aoe).
 */
export async function battagliaGuerra(g: Game, s: Scontro): Promise<EsitoScontro> {
  const ps = g.state.players, d = ps[s.target], att = ps[s.attacker];
  const ruolo = !att.bot || (s.alleato !== undefined && !ps[s.alleato].bot) ? 'attacco' : 'difesa';
  const extra = { ...cityExtra(g.state, s.target, 'estate'), breccia: false, accampamento: false };
  const difensori = Math.max(0, Math.round(s.difensori));
  const a = await apriBattaglia({
    setup: {
      soldati: Math.max(1, Math.round(s.n)), catapulte: s.cat, difensori, servi: s.servi, mura: s.mura, feudo: d.feudo,
      seme: (g.state.q * 7919 + s.attacker * 131 + s.target * 17 + s.round) >>> 0,
      scudi: s.scudi, grano: s.grano, acri: Math.max(0, d.acri),
      citta: { signore: d, extra },
      ...(s.goal === 'distruzione' ? { incendio: true } : {}),
    },
    ruolo, subito: true,
    // "All'attacco": chi gioca e assale decide sul campo se dar fuoco alla città
    ...(s.fuoco && ruolo === 'attacco' ? { fuoco: true } : {}),
    tinte: { aoe: graficaAoe(), feudo: d.feudo },
    titolo: `${att.name} ${s.round > 1 ? `assedia ${d.name}: ${s.round}° assalto` : `assale ${d.name}`}`,
  });
  const preso = a.preso(), c = a.conti(), morti = caduti(a, difensori), r = rovine(a);
  return {
    attacker: s.attacker, target: s.target, round: s.round,
    win: !vinceDifesa(a.fine),
    attackerLost: c.caduti, defenderLost: morti.soldati, serviLost: morti.servi, catLost: Math.max(0, c.catapulte),
    scudi: Math.round(preso.scudi), grano: Math.round(preso.grano), brecce: c.brecce,
    ...r, campi: a.campiBruciati,
    ...(s.fuoco && a.setup.incendio ? { distruzione: true } : {}),
  };
}

/** Tutte le battaglie animate dell'anno, una dopo l'altra. */
export async function giocaBattaglie(g: Game, scontri: Scontro[]): Promise<EsitoScontro[]> {
  const out: EsitoScontro[] = [];
  for (const s of scontri) out.push(await battagliaGuerra(g, s));
  return out;
}

/**
 * L'opzione "Battaglie animate" della pagina d'avvio, ricordata da una partita all'altra: accesa, finché non la si spegne (dalla
 * 1.20.1). Nei test parte spenta, così le partite dei test non si fermano sul campo di battaglia.
 */
// chiave nuova dalla 1.20.1: il "no" ricordato quando l'opzione partiva spenta non vale più
const SCELTA = 'alto-medioevo/battaglie-animate';
export function battaglieScelte(): boolean {
  const prima = import.meta.env?.MODE !== 'test';
  try {
    const v = localStorage.getItem(SCELTA);
    return v === null ? prima : v === 'si';
  } catch {
    return prima;
  }
}
export function ricordaBattaglie(on: boolean): void {
  try {
    localStorage.setItem(SCELTA, on ? 'si' : 'no');
  } catch {
    // senza memoria del browser vale per questa volta
  }
}
