/**
 * La carta del regno (opzione `regno`, vista moderna; proposta in docs/proposta-carta-del-regno.md, 2026-12-24).
 *
 * Chi arriva alla soglia del trono non vince subito: gli si offrono due carte e ne sceglie una. Sale al trono chi compie la
 * propria per primo; non c'è termine. Ogni tentativo fallito costa una penale (REGNO.penale): un decimo del tesoro a chi lo
 * ha vinto (se c'è), umore in meno e un anno in cui i tentativi non contano. Ogni carta mette in moto il suo obiettivo (l'orda
 * arriva, il bersaglio da abbattere è segnato), così si gioca e non si aspetta.
 *
 * Si pescano solo carte possibili e non già (quasi) compiute. Primo passo: quattro carte del mazzo (abbatti il signore X,
 * respingi due orde, il dominio del cerchio, il popolo in festa); le grandi imprese delle città verranno dopo, una delle due
 * carte offerte sarà sempre quella della città.
 *
 * Qui solo dati e funzioni pure; gli agganci sono in Game (turn.ts), nella guerra fra signori (spade-castelli) e nei bot.
 */
import { FACTIONS, pickFaction, type FactionId } from './fazioni';
import { avanzamentoGesta, copioneDi, type StatoGesta } from './gesta/gesta';
import { fiduciaOf, umoreOf } from './gabelle';
import { Mulberry32 } from './rng';
import type { GameState, Player } from './types';

export type CartaRegnoId = 'abbatti' | 'orde' | 'cerchio' | 'popolo' | 'impresa';
/** il mazzo; la grande impresa della città (src/domain/gesta) è sempre una delle due offerte, quando è scritta */
export const CARTE_REGNO: readonly CartaRegnoId[] = ['abbatti', 'orde', 'cerchio', 'popolo'];

/** Una carta del regno, pescata o in mano. */
export interface CartaRegno {
  id: CartaRegnoId;
  /** l'anno (q) della pesca */
  q: number;
  /** abbatti: il signore da far cadere */
  bersaglio?: number;
  /** orde: la fazione da respingere */
  fazione?: FactionId;
  /** orde: le vittorie sul campo dopo la pesca */
  vinte?: number;
  /** popolo: gli anni di fila con umore e fiducia alti */
  anni?: number;
  /** impresa: lo stato della grande impresa (atti, borsa, favore, alleati), dalla scelta della carta */
  gesta?: StatoGesta;
  /** i tentativi falliti (ognuno con la sua penale) */
  fallimenti?: number;
  /** fino a quest'anno (q, compreso) i tentativi non contano: l'anno di attesa dopo un fallimento */
  attesa?: number;
}

/** Lo stato della carta di un signore (Player.regno). */
export interface RegnoSignore {
  /** le due carte fra cui scegliere (alla soglia del trono): chi gioca sceglie all'inizio del turno seguente */
  offerte?: CartaRegno[];
  /** la carta in mano */
  carta?: CartaRegno;
  /** le carte già avute (una carta non torna) */
  avute?: CartaRegnoId[];
  /** l'anno (q) in cui la carta è stata compiuta */
  compiuta?: number;
}

export const REGNO = {
  /** la penale a ogni fallimento: quota del tesoro (a chi ha vinto, se c'è), umore perso, anni di attesa */
  penale: { tesoro: 0.1, umore: 10, attesa: 1 },
  /** una carta avanzata oltre questa quota alla pesca non esce: sarebbe già quasi compiuta */
  quasi: 0.8,
  /** orde: le vittorie sul campo che servono; dopo la prima la fazione torna più forte di tanto */
  orde: { vittorie: 2, piuForte: 1.25 },
  /** popolo: umore e fiducia almeno a tanto, per tanti anni di fila, senza rivolte */
  popolo: { soglia: 75, anni: 3 },
} as const;

export const NOME_CARTA: Record<CartaRegnoId, string> = {
  abbatti: 'Abbatti il rivale',
  orde: 'Respingi le orde',
  cerchio: 'Il dominio del cerchio',
  popolo: 'Il popolo in festa',
  impresa: 'La grande impresa',
};

const NOME_FAZIONE: Record<FactionId, string> = { franchi: 'Franchi', ungari: 'Ungari', longobardi: 'Longobardi', bizantini: 'Bizantini', saraceni: 'Saraceni' };
export const nomeFazione = (f: FactionId) => NOME_FAZIONE[f];

/** Quel che le regole della partita permettono, per sapere quali carte possono uscire. */
export interface ContestoRegno {
  /** c'è la guerra fra signori (Spade e Castelli) */
  guerra: boolean;
  /** le fazioni vengono (opzione `fazioni`) */
  fazioni: boolean;
  /** umore e fiducia ci sono (opzione `gabelle`) */
  gabelle: boolean;
}

const vivi = (st: GameState, i: number) => st.players.map((_, j) => j).filter(j => j !== i && st.players[j].caduto === undefined);

/** Le città del cerchio tenute: alleate col patto, o sottomesse. */
export const cittaTenute = (p: Player) => (p.vicine ?? []).filter(v => v.patto !== undefined || v.sottomessa !== undefined).length;

/** La carta si può giocare: il bersaglio è ancora in partita, il cerchio è aperto, la fazione viene. */
export function possibile(st: GameState, i: number, c: Pick<CartaRegno, 'id' | 'bersaglio' | 'fazione'>, k: ContestoRegno): boolean {
  const p = st.players[i];
  switch (c.id) {
    case 'abbatti': return k.guerra && c.bersaglio !== undefined && st.players[c.bersaglio]?.caduto === undefined && c.bersaglio !== i;
    case 'orde': return k.fazioni && !!p.patti && c.fazione !== undefined;
    case 'cerchio': return (p.vicine?.length ?? 0) > 0;
    case 'popolo': return k.gabelle && p.umore !== undefined;
    case 'impresa': return copioneDi(p.feudo) !== undefined;
  }
}

/** Quanto la carta è avanti, da 0 a 1. */
export function avanzamento(st: GameState, i: number, c: CartaRegno): number {
  const p = st.players[i];
  switch (c.id) {
    case 'abbatti': return c.bersaglio !== undefined && st.players[c.bersaglio]?.cadutoPer === i ? 1 : 0;
    case 'orde': return Math.min(1, (c.vinte ?? 0) / REGNO.orde.vittorie);
    case 'cerchio': return p.vicine?.length ? cittaTenute(p) / p.vicine.length : 0;
    case 'popolo': return Math.min(1, (c.anni ?? 0) / REGNO.popolo.anni);
    case 'impresa': return c.gesta ? avanzamentoGesta(c.gesta) : 0;
  }
}

/** La carta è compiuta: a fine anno il signore sale al trono. abbatti: il bersaglio è caduto per mano sua (Player.cadutoPer). */
export const compiuta = (st: GameState, i: number, c: CartaRegno): boolean => avanzamento(st, i, c) >= 1;

/** La sorte della pesca: un seme proprio, dallo stato, che non tocca la sequenza RND del C64. */
const sorte = (st: GameState, i: number, salt: number) => new Mulberry32(((st.q * 7919) ^ (i * 104729) ^ st.rngState.reduce((a, v) => (a ^ v) >>> 0, 0) ^ salt) >>> 0);

/**
 * Le due carte offerte alla soglia del trono: possibili, non già avute e non già quasi compiute. Meno di due se il mazzo
 * non ne ha abbastanza; nessuna, e la soglia basta per salire al trono come prima.
 */
export function offerteRegno(st: GameState, i: number, k: ContestoRegno): CartaRegno[] {
  const p = st.players[i], r = sorte(st, i, 0x7e6e0), avute = new Set(p.regno?.avute ?? []);
  const rivali = vivi(st, i);
  const carte: CartaRegno[] = [];
  for (const id of CARTE_REGNO) {
    if (avute.has(id)) continue;
    const c: CartaRegno = { id, q: st.q };
    if (id === 'abbatti') {
      if (!rivali.length) continue;
      c.bersaglio = rivali[Math.floor(r.next() * rivali.length)];
    }
    if (id === 'orde') {
      const f = p.patti ? pickFaction(p, r.next()) ?? FACTIONS[Math.floor(r.next() * FACTIONS.length)] : undefined;
      if (!f) continue;
      c.fazione = f;
    }
    if (!possibile(st, i, c, k) || avanzamento(st, i, c) > REGNO.quasi) continue;
    carte.push(c);
  }
  // due a sorte, nell'ordine del mazzo; la grande impresa della città, se c'è, è sempre la prima
  const impresa: CartaRegno = { id: 'impresa', q: st.q };
  const conImpresa = !avute.has('impresa') && possibile(st, i, impresa, k);
  while (carte.length > (conImpresa ? 1 : 2)) carte.splice(Math.floor(r.next() * carte.length), 1);
  return conImpresa ? [impresa, ...carte] : carte;
}

/** I tentativi contano (non si è nell'anno di attesa dopo un fallimento). */
export const contaOra = (c: CartaRegno, q: number) => c.attesa === undefined || q > c.attesa;

/**
 * La penale di un fallimento: un decimo del tesoro (a `vincitore`, se c'è), umore in meno, un anno di attesa. Ritorna gli
 * scudi persi.
 */
export function penale(st: GameState, i: number, vincitore?: number): number {
  const p = st.players[i], c = p.regno?.carta;
  if (!c) return 0;
  const scudi = Math.floor(Math.max(0, p.scudi) * REGNO.penale.tesoro);
  p.scudi -= scudi;
  if (vincitore !== undefined && st.players[vincitore]) st.players[vincitore].scudi += scudi;
  if (p.umore !== undefined) p.umore = Math.max(0, p.umore - REGNO.penale.umore);
  c.fallimenti = (c.fallimenti ?? 0) + 1;
  c.attesa = st.q + REGNO.penale.attesa;
  if (c.id === 'popolo') c.anni = 0;
  return scudi;
}

/**
 * Fine anno del popolo in festa: un anno buono in più, o il fallimento se la festa si rompe dopo almeno un anno buono.
 * Ritorna 'fallita' quando va applicata la penale.
 */
export function annoDelPopolo(p: Player, c: CartaRegno, q: number, rivolta: boolean): 'buono' | 'fallita' | 'niente' {
  if (!contaOra(c, q)) return 'niente';
  const s = REGNO.popolo.soglia, buono = !rivolta && umoreOf(p) >= s && fiduciaOf(p) >= s;
  if (buono) {
    c.anni = (c.anni ?? 0) + 1;
    return 'buono';
  }
  if ((c.anni ?? 0) > 0) return 'fallita';
  return 'niente';
}

/** Una riga che dice cosa chiede la carta (per la scelta e per la colonna). */
export function testoCarta(st: GameState, c: CartaRegno): string {
  switch (c.id) {
    case 'abbatti': return `Fate cadere il feudo di ${st.players[c.bersaglio ?? 0]?.name ?? '?'}: conquistatelo in guerra.`;
    case 'orde': return `Respingete i ${nomeFazione(c.fazione ?? 'franchi')} in battaglia ${REGNO.orde.vittorie} volte: pagare non conta. Verranno ogni anno, finché non li avrete vinti.`;
    case 'cerchio': return 'Tutte le città del vostro cerchio vi siano alleate col patto o sottomesse.';
    case 'popolo': return `Umore del popolo e fiducia dei mercanti almeno a ${REGNO.popolo.soglia} per ${REGNO.popolo.anni} anni di fila, senza rivolte.`;
    case 'impresa': {
      const g = copioneDi(st.players[st.current]?.feudo ?? -1);
      return g ? `${g.titolo}. ${g.sottotitolo} Tre atti, uno all'anno, con una borsa presa dal tesoro.` : 'La grande impresa della città.';
    }
  }
}

/** Il punto a cui è la carta, a parole. */
export function puntoCarta(st: GameState, i: number, c: CartaRegno): string {
  const p = st.players[i];
  switch (c.id) {
    case 'abbatti': return st.players[c.bersaglio ?? 0]?.caduto === undefined ? 'Il feudo è ancora in piedi.' : 'Il feudo è caduto.';
    case 'orde': return `Vittorie: ${c.vinte ?? 0} su ${REGNO.orde.vittorie}.`;
    case 'cerchio': return `Città tenute: ${cittaTenute(p)} su ${p.vicine?.length ?? 0}.`;
    case 'popolo': return `Anni di festa: ${c.anni ?? 0} su ${REGNO.popolo.anni}.`;
    case 'impresa': return `Atti compiuti: ${c.gesta?.atto ?? 0} su ${copioneDi(p.feudo)?.atti.length ?? 3}.${c.gesta ? ` Borsa: ${Math.max(0, c.gesta.borsa).toLocaleString('it-IT')} scudi.` : ''}`;
  }
}
