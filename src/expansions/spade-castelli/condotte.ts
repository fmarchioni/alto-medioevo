/**
 * Spade e Castelli: le condotte (docs/equilibrio.md, proposte A e A bis; opzione `condotte`).
 *
 * - Ogni tre anni, nell'anno dopo la fiera (903, 906, …), le potenze fuori dalla partita chiedono soldati per
 *   le loro guerre: i Franchi contro gli Ungari, i Bizantini contro i Saraceni, i Longobardi di Benevento e
 *   Salerno contro i Bizantini. Ogni potenza offre tre condotte (piccola, media, grande) e una speciale, che
 *   vede solo chi ha già il suo favore.
 * - Ogni condotta chiede fino a un certo numero di soldati, per un certo numero di anni, a ciascun signore:
 *   le potenze hanno borse profonde, e ogni signore tratta per sé. Si mandano soldati dal fortino, nei
 *   dispendimenti dell'anno delle condotte; partono subito e non difendono più il feudo.
 * - La paga, per soldato e per anno, la versa il committente: un terzo alla partenza, il resto al ritorno.
 *   Intanto il soldo lo paga lui. Le condotte più ricche sono le più rischiose: ogni anno ne muore una parte.
 * - Il rischio (dal 2026-12-21): delle tre condotte di ogni potenza una è a rischio basso, una medio, una alto, a caso
 *   (RISCHI_CONDOTTA). La media è quella di sempre; la bassa ha meno morti e meno paga, l'alta più morti e più paga.
 * - Il favore: al ritorno la potenza ricorda chi l'ha servita, in proporzione ai soldati mandati rispetto a
 *   quelli chiesti. Il favore vale più della paga: una potenza amica visita meno il feudo, una alleata non lo
 *   visita più (vedi `favoreMod` in src/domain/fazioni.ts). Chi combatte per una potenza perde il favore del
 *   nemico contro cui combatte.
 * - Il richiamo: i soldati si possono richiamare prima del tempo. Tornano a casa all'inizio dell'anno dopo, la
 *   paga che restava è perduta e la potenza se ne ricorda.
 *
 * Il caso usa il generatore di Spade e Castelli: la sequenza RND del gioco non cambia.
 */
import { FORTINO_CHIUSO, pesteCitta } from '../../domain/borghi';
import { INT } from '../../domain/economy';
import { addFavore, type FactionId } from '../../domain/fazioni';
import type { Game } from '../../domain/turn';
import type { ActionResult } from '../../domain/types';
import { vietato } from '../../domain/vocazioni';

/** Le potenze che assoldano, e il nemico contro cui combattono. */
export type Committente = 'franchi' | 'bizantini' | 'longobardi';
export const COMMITTENTI: readonly Committente[] = ['franchi', 'bizantini', 'longobardi'];
export const NEMICO: Record<Committente, FactionId> = { franchi: 'ungari', bizantini: 'saraceni', longobardi: 'bizantini' };

/** La prima condotta e ogni quanti anni: l'anno dopo la fiera (fiere nel 902, 905, …). */
export const CONDOTTE_DAL = 3;
export const CONDOTTE_OGNI = 3;
export const isCondotteYear = (q: number) => q >= CONDOTTE_DAL && (q - CONDOTTE_DAL) % CONDOTTE_OGNI === 0;
export const nextCondotte = (q: number) => (q < CONDOTTE_DAL ? CONDOTTE_DAL : q + ((CONDOTTE_OGNI - ((q - CONDOTTE_DAL) % CONDOTTE_OGNI)) % CONDOTTE_OGNI));

export interface Fascia {
  nome: string;
  /** soldati chiesti (prima della crescita con gli anni) */
  qty: readonly [number, number];
  /** scudi per soldato e per anno */
  paga: number;
  anni: number;
  /** quota dei soldati che muore ogni anno, in media */
  rischio: number;
  /** favore guadagnato mandando tutti i soldati chiesti */
  favore: number;
}

/** Le tre fasce, più la speciale (l'ultima), che vede solo chi ha il favore del committente. */
export const FASCE_CONDOTTA: readonly Fascia[] = [
  { nome: 'piccola', qty: [60, 160], paga: 3, anni: 1, rischio: 0.04, favore: 8 },
  { nome: 'media', qty: [160, 400], paga: 4, anni: 2, rischio: 0.07, favore: 16 },
  { nome: 'grande', qty: [400, 900], paga: 5, anni: 2, rischio: 0.1, favore: 25 },
  { nome: 'speciale', qty: [800, 1600], paga: 7, anni: 3, rischio: 0.13, favore: 35 },
];
export const SPECIALE_CONDOTTA = 3;
/** I tre rischi: quanto si moltiplicano i morti e la paga della fascia (1: la media, quella di prima). */
export const RISCHI_CONDOTTA = [
  { nome: 'basso', morti: 0.5, paga: 0.7 },
  { nome: 'medio', morti: 1, paga: 1 },
  { nome: 'alto', morti: 1.7, paga: 1.5 },
] as const;
export type RischioCondotta = 0 | 1 | 2;
/** Favore col committente che apre la condotta speciale. */
export const FAVORE_SPECIALE = 50;
/** I soldati chiesti crescono con gli anni, come le città: +1/30 l'anno, al più il triplo. */
export const crescitaCondotte = (q: number) => Math.min(3, 1 + q / 30);
/** Quota della paga versata alla partenza. */
export const ANTICIPO = 1 / 3;
/** Soldati minimi per una condotta. */
export const CONDOTTA_MIN = 20;
/** Richiamo prima del tempo: favore perduto col committente. */
export const FAVORE_RICHIAMO = -10;
/** Il nemico del committente si ricorda di chi l'ha combattuto: questa quota del favore guadagnato, in meno. */
export const FAVORE_NEMICO = 0.5;

export interface OffertaCondotta {
  id: number;
  chi: Committente;
  fascia: number;
  qty: number;
  paga: number;
  anni: number;
  rischio: number;
  favore: number;
  /** basso, medio, alto (RISCHI_CONDOTTA); assente nei salvataggi vecchi: medio */
  livello?: RischioCondotta;
}

/** Il bando dell'anno delle condotte. */
export interface BandoCondotte {
  q: number;
  offerte: OffertaCondotta[];
}

/** Soldati di un signore al servizio di una potenza. */
export interface Ingaggio {
  id: number;
  owner: number;
  o: OffertaCondotta;
  n: number;
  /** anno (q) della partenza */
  q: number;
  /** anno (q) all'inizio del quale tornano a casa */
  back: number;
  /** paga ancora da ricevere al ritorno */
  resto: number;
  /** richiamati prima del tempo */
  richiamo?: boolean;
}

export interface CondotteState {
  bandoCondotte?: BandoCondotte | null;
  ingaggi?: Ingaggio[];
  /** contatore degli identificativi di offerte e ingaggi */
  condotteId?: number;
}

/** Notizie delle condotte per un signore. */
export type CondottaDispatch =
  | { k: 'condotteAperte'; q: number }
  | { k: 'condottaTornata'; chi: Committente; n: number; lost: number; scudi: number; favore: number; nemico: number; richiamo: boolean };

/** Ciò che le condotte chiedono a Spade e Castelli. */
export interface CondotteCtx {
  g: Game;
  st: CondotteState & { soldati: number[] };
  rnd: () => number;
  note(i: number, kind: string, data: Record<string, number>): void;
  tell(i: number, d: CondottaDispatch): void;
  /** il rango dei soldati di `i` dopo il servizio: `n` hanno combattuto, `lost` sono caduti (prima di contarli) */
  combatte?(i: number, n: number, lost: number): void;
}

const nextId = (st: CondotteState) => (st.condotteId = (st.condotteId ?? 0) + 1);
const between = (rnd: () => number, [a, b]: readonly [number, number], step = 10) => a + step * Math.floor((rnd() * (b - a + step)) / step);

/** Le condotte dell'anno q: per ogni potenza una per fascia, più la speciale. */
export function makeBando(rnd: () => number, q: number, st: CondotteState): BandoCondotte {
  const k = crescitaCondotte(q), offerte: OffertaCondotta[] = [];
  for (const chi of COMMITTENTI) {
    // le tre fasce si spartiscono i tre rischi, a caso; la speciale resta media
    const livelli: RischioCondotta[] = [0, 1, 2];
    for (let i = livelli.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [livelli[i], livelli[j]] = [livelli[j], livelli[i]];
    }
    FASCE_CONDOTTA.forEach((f, fascia) => {
      const livello = fascia === SPECIALE_CONDOTTA ? 1 : livelli[fascia], r = RISCHI_CONDOTTA[livello];
      offerte.push({ id: nextId(st), chi, fascia, qty: Math.round((between(rnd, f.qty) * k) / 10) * 10, paga: Math.round(f.paga * r.paga * 10) / 10, anni: f.anni, rischio: Math.round(f.rischio * r.morti * 1000) / 1000, favore: f.favore, livello });
    });
  }
  return { q, offerte };
}

export const bandoAperto = (st: CondotteState, q: number) => (st.bandoCondotte?.q === q ? st.bandoCondotte : null);
export const ingaggiOf = (st: CondotteState, i: number) => (st.ingaggi ?? []).filter(x => x.owner === i);
/** Soldati del signore `i` al servizio delle potenze. */
export const condottieriOf = (st: CondotteState, i: number) => ingaggiOf(st, i).reduce((a, x) => a + x.n, 0);

/** Il favore del signore presso la potenza (da −100 a 100). */
export const favoreDi = (g: Game, i: number, f: FactionId) => g.state.players[i]?.favore?.[f] ?? 0;

/** Le condotte che il signore `i` vede quest'anno: la speciale solo con il favore del committente. */
export function condotteVisibili(g: Game, st: CondotteState, i: number): OffertaCondotta[] {
  const b = bandoAperto(st, g.state.q);
  if (!b) return [];
  return b.offerte.filter(o => o.fascia !== SPECIALE_CONDOTTA || favoreDi(g, i, o.chi) >= FAVORE_SPECIALE);
}

/** La condotta `id` già presa quest'anno dal signore. */
export const presa = (st: CondotteState, i: number, id: number) => ingaggiOf(st, i).some(x => x.o.id === id);

/**
 * Il signore di turno chiude i dispendimenti senza aver mandato soldati alla fiera di guerra: il bando è aperto, potrebbe
 * prendere una condotta (ha almeno CONDOTTA_MIN soldati nel fortino) e quest'anno non ne ha presa nessuna. Per l'avviso del
 * consigliere al "Fine anno".
 */
export function condotteMancate(g: Game, st: CondotteState & { soldati: number[] }): boolean {
  const me = g.state.current;
  if (condotteBlock(g, st) || !condotteVisibili(g, st, me).length) return false;
  if (st.soldati[me] < CONDOTTA_MIN) return false;
  return !ingaggiOf(st, me).some(x => x.q === g.state.q);
}

/** Che cosa impedisce al signore di turno di prendere condotte (null: niente). */
export function condotteBlock(g: Game, st: CondotteState): string | null {
  if (!g.state.options.condotte) return 'le condotte non sono in uso in questa partita';
  const voc = vietato(g.player, 'condotte');
  if (voc) return voc;
  if (g.state.phase.kind !== 'investimenti') return 'le condotte si prendono nei dispendimenti';
  if (!bandoAperto(st, g.state.q)) return `le potenze cercheranno soldati nel ${900 + nextCondotte(g.state.q + 1)}`;
  if (pesteCitta(g.player, g.state.q)) return FORTINO_CHIUSO;
  return null;
}

/** Paga di una condotta per `n` soldati: tutta, e l'anticipo alla partenza. */
export const pagaDi = (o: OffertaCondotta, n: number) => INT(n * o.paga * o.anni);
export const anticipoDi = (o: OffertaCondotta, n: number) => INT(pagaDi(o, n) * ANTICIPO);

/** Manda `n` soldati dal fortino al servizio della condotta `id`. */
export function prendiCondotta(c: CondotteCtx, id: number, n: number): ActionResult & { anticipo?: number } {
  const { g, st } = c, me = g.state.current;
  const block = condotteBlock(g, st);
  if (block) return { ok: false, reason: block };
  const o = condotteVisibili(g, st, me).find(x => x.id === id);
  if (!o) return { ok: false, reason: 'condotta non disponibile' };
  if (presa(st, me, id)) return { ok: false, reason: 'questa condotta l\'avete già presa' };
  if (!Number.isInteger(n) || n < CONDOTTA_MIN || n > o.qty) return { ok: false, reason: `si mandano da ${CONDOTTA_MIN} a ${o.qty} soldati` };
  if (n > st.soldati[me]) return { ok: false, reason: 'non avete tanti soldati nel fortino' };
  st.soldati[me] -= n;
  const anticipo = anticipoDi(o, n);
  g.player.scudi += anticipo;
  (st.ingaggi ??= []).push({ id: nextId(st), owner: me, o, n, q: g.state.q, back: g.state.q + o.anni, resto: pagaDi(o, n) - anticipo });
  c.note(me, 'condottaPartita', { chi: COMMITTENTI.indexOf(o.chi), n, scudi: anticipo, anni: o.anni, fascia: o.fascia });
  return { ok: true, anticipo };
}

/** Richiama prima del tempo i soldati dell'ingaggio `id`: a casa l'anno prossimo, senza il resto della paga. */
export function richiamaCondotta(c: CondotteCtx, id: number): ActionResult & { back?: number } {
  const { g, st } = c, me = g.state.current;
  const x = ingaggiOf(st, me).find(y => y.id === id);
  if (!x) return { ok: false, reason: 'nessuna condotta da richiamare' };
  if (x.richiamo) return { ok: false, reason: 'i soldati sono già sulla via del ritorno' };
  if (x.back <= g.state.q + 1) return { ok: false, reason: 'tornano comunque l\'anno prossimo' };
  x.richiamo = true;
  x.back = g.state.q + 1;
  x.resto = 0;
  addFavore(g.player, x.o.chi, FAVORE_RICHIAMO);
  c.note(me, 'condottaRichiamata', { chi: COMMITTENTI.indexOf(x.o.chi), n: x.n, favore: FAVORE_RICHIAMO });
  return { ok: true, back: x.back };
}

/** Soldati morti al servizio di una potenza in `anni` anni (in media `rischio` l'anno, fra metà e una volta e mezzo). */
function caduti(rnd: () => number, n: number, rischio: number, anni: number): number {
  let vivi = n;
  for (let k = 0; k < anni; k++) vivi -= INT(vivi * rischio * (0.5 + rnd()));
  return n - Math.max(0, vivi);
}

/** Favore guadagnato al ritorno: in proporzione ai soldati mandati rispetto a quelli chiesti (almeno 1). */
export const favoreGuadagnato = (o: OffertaCondotta, n: number) => Math.max(1, Math.round((o.favore * n) / o.qty));

/** Inizio del turno: tornano i soldati delle condotte finite (o richiamate), con la paga e il favore. */
export function ritorni(c: CondotteCtx): void {
  const { g, st, rnd } = c, me = g.state.current, p = g.player;
  const home = ingaggiOf(st, me).filter(x => x.back <= g.state.q);
  if (!home.length) return;
  for (const x of home) {
    const anni = Math.max(1, x.back - x.q);
    const lost = caduti(rnd, x.n, x.o.rischio, anni);
    // al servizio di una potenza si combatte: il rango sale come dopo una battaglia (richiamati prima del tempo, no)
    if (!x.richiamo) c.combatte?.(me, x.n, lost);
    st.soldati[me] += x.n - lost;
    p.scudi += x.resto;
    const favore = x.richiamo ? 0 : favoreGuadagnato(x.o, x.n);
    const nemico = x.richiamo ? 0 : -Math.round(favore * FAVORE_NEMICO);
    if (favore) addFavore(p, x.o.chi, favore);
    if (nemico) addFavore(p, NEMICO[x.o.chi], nemico);
    c.tell(me, { k: 'condottaTornata', chi: x.o.chi, n: x.n - lost, lost, scudi: x.resto, favore, nemico, richiamo: !!x.richiamo });
    c.note(me, 'condottaTornata', { chi: COMMITTENTI.indexOf(x.o.chi), n: x.n - lost, lost, scudi: x.resto, favore, richiamo: x.richiamo ? 1 : 0 });
  }
  st.ingaggi = (st.ingaggi ?? []).filter(x => !home.includes(x));
}

/** Chiusura dell'anno: il bando dell'anno è chiuso; l'anno prima delle condotte si apre il nuovo. */
export function chiudiAnnoCondotte(c: CondotteCtx): void {
  const { g, st } = c;
  if (st.bandoCondotte && st.bandoCondotte.q <= g.state.q) st.bandoCondotte = null;
  if (g.state.options.condotte && isCondotteYear(g.state.q + 1)) {
    st.bandoCondotte = makeBando(c.rnd, g.state.q + 1, st);
    g.state.players.forEach((p, i) => {
      if (p.caduto === undefined && !vietato(p, 'condotte')) c.tell(i, { k: 'condotteAperte', q: g.state.q + 1 });
    });
  }
}

/** Il signore è caduto: le sue condotte finiscono (i soldati non hanno più una casa). */
export function sciogliCondotte(st: CondotteState, i: number): void {
  if (st.ingaggi) st.ingaggi = st.ingaggi.filter(x => x.owner !== i);
}

/** Il guerriero diventa mercante: i soldati tornano l'anno prossimo, senza il resto della paga e senza offesa. */
export function congedaCondotte(st: CondotteState, i: number, q: number): number {
  let n = 0;
  for (const x of ingaggiOf(st, i)) {
    if (x.back > q + 1) {
      x.back = q + 1;
      x.resto = 0;
      x.richiamo = true;
    }
    n += x.n;
  }
  return n;
}
