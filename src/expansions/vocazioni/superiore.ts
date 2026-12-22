/**
 * Il superiore (Dinastia a vocazioni, docs/vocazioni.md, fase 5).
 *
 * - Chi è: dal rango di duca, il signore in partita con il rango più basso fra quelli sopra il vostro (a parità, il più
 *   ricco). Se nessuno vi sta sopra, è il marchese, un signore fuori partita. Il re d'Italia è il superiore di tutti i grandi,
 *   ma non di se stesso.
 * - La proposta: a inizio anno, con una probabilità che cresce con la milizia (per il mercante: "le vostre spade mi
 *   servono") o con la merce in magazzino (per il guerriero: "le vostre botti valgono più delle vostre lance"). Al più una ogni
 *   PROPOSTA_OGNI anni per signore. Accettare cambia subito la vocazione; rifiutare non costa nulla subito, ma per
 *   RANCORE_ANNI anni nel mazzo entra la carta "Non mi hai aiutato!".
 * - La carta: il superiore chiede un aiuto, in scudi al mercante (una quota della rendita) e in soldati al guerriero (una
 *   quota del fortino). Chi paga chiude il rancore; chi non paga perde SPREGIO_MALUS della rendita per SPREGIO_ANNI anni.
 *   Se il superiore è in partita riceve l'aiuto. Senza l'opzione `mazzo` la carta arriva come un imprevisto, con
 *   probabilità RANCORE_CHANCE l'anno.
 *
 * Lo stato sta nello stato dell'espansione composta (chiave `superiore`), con un generatore suo: la sequenza RND del motore
 * non cambia.
 */
import { registerEvents } from '../../domain/events';
import { rankOf, wealthIndex } from '../../domain/rank';
import { Mulberry32 } from '../../domain/rng';
import type { Game } from '../../domain/turn';
import type { ActionResult, GameState } from '../../domain/types';
import { SPADE_ID, subExt, VIE_ID, type Vocazione, type VocazioniExt } from '../../domain/vocazioni';
import { arruolaRango, maxArmy, rangoOf, type SpadeState } from '../spade-castelli/rules';
import type { MercantiState } from '../vie-mercanti/rules';
import { MERCI } from '../vie-mercanti/merci';
import { converti, type Conversione } from './conversione';
import { botAccetta, botPaga, botVocazioneErede } from './bot';
import { LEGIT_VOCI, seRe } from '../../domain/legittimita';

/** Rango dal quale si ha un superiore (duca). */
export const SUPERIORE_DAL = 3;
/** Anni fra due proposte allo stesso signore. */
export const PROPOSTA_OGNI = 5;
/** Probabilità annua della proposta: dalla base (milizia vuota, magazzino vuoto) al massimo (milizia al tetto, magazzino pieno). */
export const PROPOSTA_BASE = 0.04;
export const PROPOSTA_MAX = 0.3;
/** Merce in magazzino (i sei beni insieme) che porta la proposta al guerriero al massimo. */
export const MERCE_PIENA = 1000;
/** Anni in cui il superiore rifiutato serba rancore. */
export const RANCORE_ANNI = 10;
/** Peso della carta nel mazzo (un imprevisto semplice pesa 1) e probabilità annua senza mazzo. */
export const RANCORE_PESO = 3;
export const RANCORE_CHANCE = 0.15;
/** L'aiuto chiesto: quota della rendita dell'ultimo anno (scudi, con un minimo) o quota dei soldati del fortino (con un minimo). */
export const AIUTO_QUOTA = 0.25;
export const AIUTO_SCUDI_MIN = 200;
export const AIUTO_SOLDATI = 0.25;
export const AIUTO_SOLDATI_MIN = 20;
/** Chi nega l'aiuto: rendita ridotta di questa quota per tanti anni. */
export const SPREGIO_MALUS = 0.15;
export const SPREGIO_ANNI = 5;
/** Il computer accetta la proposta con questa probabilità, se la spinta è almeno a metà. */

/**
 * Identificativo d'imprevisto della carta (dopo le carte delle due espansioni: Spade e Castelli 101-103, Vie dei mercanti
 * 111-113 e 121-124). Era 121 fino al 2026-12-08, lo stesso del vino annacquato: il mercante che pescava quella carta
 * riceveva invece la richiesta del superiore.
 */
export const RANCORE_EVENT = 131;
registerEvents([{ id: RANCORE_EVENT, title: 'Non mi hai aiutato!', description: 'Il vostro superiore non ha dimenticato il vostro rifiuto.', effect: { kind: 'carta' } }]);

/** Il superiore fuori partita. */
export const MARCHESE = -1;

export interface Proposta {
  q: number;
  /** chi propone (MARCHESE: il marchese) */
  da: number;
  /** la vocazione proposta */
  verso: Vocazione;
}
export interface Richiesta {
  q: number;
  da: number;
  /** aiuto chiesto: scudi (al mercante) o soldati (al guerriero) */
  scudi?: number;
  soldati?: number;
  /** la risposta, una volta data */
  esito?: 'pagato' | 'negato';
}
export interface SuperioreState {
  rng: number[];
  /** anno (q) dell'ultima proposta a ciascun signore */
  ultima: number[];
  /** rendita dell'ultimo anno di ciascun signore */
  rendita: number[];
  proposta: (Proposta | null)[];
  rancore: ({ da: number; fino: number } | null)[];
  richiesta: (Richiesta | null)[];
  /** ultimo anno (q) di rendita ridotta per l'aiuto negato (-1: nessuno) */
  spregio: number[];
}

type ConSuperiore = VocazioniExt & { superiore?: SuperioreState };

/** Lo stato del superiore nella partita (creato al primo uso, anche nelle partite salvate prima). */
export function sup(st: GameState): SuperioreState {
  const x = st.ext as ConSuperiore;
  if (!x.superiore) {
    let h = 2166136261;
    for (const v of [...st.rngState, st.players.length, 0x5afe]) h = Math.imul(h ^ v, 16777619) >>> 0;
    x.superiore = { rng: [h], ultima: [], rendita: [], proposta: [], rancore: [], richiesta: [], spregio: [] };
  }
  return x.superiore;
}

function roll(s: SuperioreState): number {
  const r = new Mulberry32(s.rng[0]);
  const v = r.next();
  s.rng = r.getState();
  return v;
}

const spadeOf = (st: GameState) => subExt<SpadeState>(st, SPADE_ID)!;
const vieOf = (st: GameState) => subExt<MercantiState>(st, VIE_ID)!;
const vivo = (st: GameState, i: number) => i >= 0 && !!st.players[i] && st.players[i].caduto === undefined;

/** Il superiore del signore i (MARCHESE se nessuno in partita gli sta sopra; null sotto il rango di duca). */
export function superioreDi(st: GameState, i: number): number | null {
  const p = st.players[i], r = rankOf(p);
  if (r < SUPERIORE_DAL) return null;
  const re = st.dinastia?.re ?? null;
  if (re !== null && re !== i && vivo(st, re)) return re;
  const sopra = st.players.map((x, j) => ({ x, j })).filter(({ x, j }) => j !== i && vivo(st, j) && j !== re && rankOf(x) > r);
  if (!sopra.length) return MARCHESE;
  sopra.sort((a, b) => rankOf(a.x) - rankOf(b.x) || wealthIndex(b.x) - wealthIndex(a.x));
  return sopra[0].j;
}

/** Merce in magazzino del signore i. */
export const merceOf = (st: GameState, i: number) => {
  const c = vieOf(st).cantine[i];
  // i sei beni, e i manufatti dei salvataggi di prima non ancora convertiti
  return c ? MERCI.reduce((a, m) => a + (c[m] ?? 0), 0) + ((c as { manufatti?: number }).manufatti ?? 0) : 0;
};

/** Quanto spinge la proposta (0–1): la milizia rispetto al suo tetto, o la merce rispetto a MERCE_PIENA. */
export function spinta(st: GameState, i: number): number {
  const p = st.players[i];
  if (p.vocazione === 'mercante') {
    const s = spadeOf(st).soldati[i] ?? 0, max = maxArmy(p, s);
    return max > 0 ? Math.min(1, s / max) : 0;
  }
  return Math.min(1, merceOf(st, i) / MERCE_PIENA);
}

export const probProposta = (st: GameState, i: number) => PROPOSTA_BASE + (PROPOSTA_MAX - PROPOSTA_BASE) * spinta(st, i);

/** Il rancore del superiore per il signore i, se dura ancora. */
export const rancoreOf = (st: GameState, i: number) => {
  const r = sup(st).rancore[i];
  return r && r.fino >= st.q ? r : null;
};
export const propostaOf = (st: GameState, i: number) => {
  const x = sup(st).proposta[i];
  return x && x.q === st.q ? x : null;
};
export const richiestaOf = (st: GameState, i: number) => {
  const x = sup(st).richiesta[i];
  return x && x.q === st.q ? x : null;
};
export const spregiato = (st: GameState, i: number) => (sup(st).spregio[i] ?? -1) >= st.q;

const note = (g: Game, i: number, kind: string, data: Record<string, number>) => g.note(i, { t: 'ext', kind, data });

/** Inizio del turno del signore di turno: la carta senza mazzo, la proposta, e le risposte del computer. */
export function inizioTurno(g: Game): void {
  const st = g.state, i = st.current, p = g.player, s = sup(st), q = st.q;
  const da = superioreDi(st, i);
  // senza mazzo il rancore si fa sentire come un imprevisto
  if (!st.options.mazzo && rancoreOf(st, i) && !richiestaOf(st, i) && roll(s) < RANCORE_CHANCE) chiediAiuto(g);
  if (da !== null && !rancoreOf(st, i) && q - (s.ultima[i] ?? -99) >= PROPOSTA_OGNI) {
    if (roll(s) < probProposta(st, i)) {
      s.ultima[i] = q;
      s.proposta[i] = { q, da, verso: p.vocazione === 'mercante' ? 'guerriero' : 'mercante' };
    }
  }
  if (p.bot) rispondeIlComputer(g);
}

/** Il computer risponde subito: accetta la proposta se la spinge davvero, paga l'aiuto se può permetterselo. */
export function rispondeIlComputer(g: Game): void {
  const st = g.state, i = st.current, s = sup(st);
  if (propostaOf(st, i)) rispondiProposta(g, botAccetta(st, i, roll(s)));
  const r = richiestaOf(st, i);
  if (r && !r.esito) rispondiRichiesta(g, botPaga(g, r, roll(s)));
}

/** La vocazione dell'erede del computer, con il generatore del superiore (null: quella del padre). */
export const ereditaVocazione = (g: Game) => botVocazioneErede(g, roll(sup(g.state)));

/** Il superiore manda il conto: l'aiuto chiesto secondo la vocazione. */
export function chiediAiuto(g: Game): void {
  const st = g.state, i = st.current, p = g.player, r = rancoreOf(st, i);
  if (!r) return;
  const base = { q: st.q, da: r.da };
  // il re che pretende gli aiuti dai vassalli perde legittimità
  seRe(st, r.da, LEGIT_VOCI.aiuti, 'pretende gli aiuti dai vassalli');
  sup(st).richiesta[i] = p.vocazione === 'mercante'
    ? { ...base, scudi: Math.max(AIUTO_SCUDI_MIN, Math.round((sup(st).rendita[i] ?? 0) * AIUTO_QUOTA)) }
    : { ...base, soldati: Math.max(AIUTO_SOLDATI_MIN, Math.round((spadeOf(st).soldati[i] ?? 0) * AIUTO_SOLDATI)) };
}

export function puoPagare(g: Game, r: Richiesta): boolean {
  const i = g.state.current;
  return r.scudi !== undefined ? g.player.scudi >= r.scudi : (spadeOf(g.state).soldati[i] ?? 0) >= (r.soldati ?? 0);
}

/** Accettare o rifiutare la proposta del superiore. */
export function rispondiProposta(g: Game, si: boolean): ActionResult & { conversione?: Conversione | null } {
  const st = g.state, i = st.current, s = sup(st), x = propostaOf(st, i);
  if (!x) return { ok: false, reason: 'nessuna proposta in attesa' };
  s.proposta[i] = null;
  if (si) {
    note(g, i, 'supAccetta', { da: x.da, guerriero: x.verso === 'guerriero' ? 1 : 0 });
    return { ok: true, conversione: converti(g, x.verso) };
  }
  s.rancore[i] = { da: x.da, fino: st.q + RANCORE_ANNI };
  note(g, i, 'supRifiuta', { da: x.da });
  return { ok: true };
}

/** Pagare o negare l'aiuto chiesto dalla carta "Non mi hai aiutato!". */
export function rispondiRichiesta(g: Game, paga: boolean): ActionResult {
  const st = g.state, i = st.current, p = g.player, s = sup(st), r = richiestaOf(st, i);
  if (!r || r.esito) return { ok: false, reason: 'nessuna richiesta in attesa' };
  if (paga && !puoPagare(g, r)) return { ok: false, reason: r.scudi !== undefined ? 'non avete tanti scudi in contanti' : 'non avete tanti soldati nel fortino' };
  const riceve = vivo(st, r.da) ? r.da : MARCHESE;
  if (paga) {
    if (r.scudi !== undefined) {
      p.scudi -= r.scudi;
      if (riceve !== MARCHESE) st.players[riceve].scudi += r.scudi;
    } else {
      const sp = spadeOf(st);
      sp.soldati[i] -= r.soldati!;
      if (riceve !== MARCHESE) {
        arruolaRango(sp, riceve, r.soldati!, rangoOf(sp, i));
        sp.soldati[riceve] = (sp.soldati[riceve] ?? 0) + r.soldati!;
      }
    }
    r.esito = 'pagato';
    s.rancore[i] = null;
    note(g, i, 'supPaga', { da: r.da, scudi: r.scudi ?? 0, soldati: r.soldati ?? 0 });
  } else {
    r.esito = 'negato';
    s.rancore[i] = null;
    s.spregio[i] = st.q + SPREGIO_ANNI;
    note(g, i, 'supNega', { da: r.da });
  }
  return { ok: true };
}

/** Dopo l'incasso: si ricorda la rendita (per l'aiuto da chiedere) e, se l'aiuto fu negato, il superiore se ne prende una parte. */
export function dopoRendite(g: Game, amount: number): void {
  const st = g.state, i = st.current, s = sup(st);
  s.rendita[i] = amount;
  if (amount > 0 && spregiato(st, i)) {
    const via = Math.round(amount * SPREGIO_MALUS);
    g.player.scudi -= via;
    note(g, i, 'supSpregio', { via });
  }
}
