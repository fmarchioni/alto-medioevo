/**
 * Spade e Castelli: la visita chiamata e il giogo (docs/equilibrio.md, proposta A bis; con l'opzione `condotte`).
 *
 * - Chi ha l'amicizia di una potenza (favore almeno 50, guadagnato con le condotte) può chiamarla contro un altro
 *   signore, una volta l'anno, nei dispendimenti: costa un dono e 15 punti di favore. La potenza arriva l'anno dopo,
 *   al posto dell'imprevisto, con un'orda più grande del solito. Non marcia contro un suo amico, né contro chi
 *   porta già un giogo o la aspetta.
 * - Il giogo si misura sulla crescita, non sulla rendita: la potenza chiede quanto il tesoro del signore è cresciuto
 *   negli ultimi tre anni (almeno il 10% della rendita per tre anni), in tre rate annue. Il mercante che corre resta
 *   fermo tre anni, e gli altri recuperano. Una rata non supera un quarto del tesoro del momento: il giogo frena,
 *   non manda in rovina.
 * - La vittima sceglie: piegarsi (il giogo, nessun danno) o resistere. Se resiste e vince, la potenza se ne va e chi
 *   l'ha chiamata perde altro favore; se perde, subisce il saccheggio della fazione e il giogo.
 * - Delle rate un terzo va a chi ha chiamato la potenza, il resto alla potenza: chi chiama guadagna, ma non diventa il
 *   nuovo dominatore.
 * - Le contromosse. I doni: chiunque, anche il mercante, può comprare il favore di una potenza con l'oro, due volte
 *   l'anno; ogni dono costa il 3% del tesoro (almeno 1.000 scudi) e vale 5 punti, ma l'oro non va oltre 60: compra
 *   l'amicizia, che basta perché la potenza non marci contro di lui, non l'alleanza. La protezione: chi è amico di
 *   un'altra potenza ne riceve rinforzi, e l'orda chiamata arriva con metà degli uomini.
 *
 * Il caso usa il generatore di Spade e Castelli; l'orda della visita usa il generatore del gioco, solo quando arriva.
 */
import { INT } from '../../domain/economy';
import { addFavore, FAVORE_AMICO, type FactionId } from '../../domain/fazioni';
import type { Game } from '../../domain/turn';
import type { ActionResult } from '../../domain/types';
import { vietato } from '../../domain/vocazioni';
import { LEGIT_VOCI, seRe } from '../../domain/legittimita';
import { COMMITTENTI, favoreDi, type Committente } from './condotte';

/** Dono alla potenza per chiamarla, e favore che si consuma. */
export const CHIAMATA_DONO = 1000;
export const CHIAMATA_FAVORE = -15;
/** La potenza chiamata viene con un'orda più grande del solito. */
export const CHIAMATA_ORDA = 1.5;
/** Favore perduto da chi l'ha chiamata, se la vittima la respinge. */
export const CHIAMATA_RESPINTA = -10;
/** Rinforzi di una potenza amica della vittima: l'orda chiamata si riduce a questa quota. */
export const CHIAMATA_PROTETTA = 0.5;
/** Doni alle potenze: per dono, quota del tesoro e minimo in scudi, favore, doni l'anno, favore massimo che l'oro compra. */
export const DONO_QUOTA = 0.03;
export const DONO_MIN = 1000;
export const DONO_FAVORE = 5;
export const DONI_ANNO = 2;
export const DONO_TETTO = 60;
/** Il giogo: anni (rate), minimo come quota della rendita annua, tetto di una rata sul tesoro, quota di chi chiama. */
export const GIOGO_RATE = 3;
export const GIOGO_MIN_RENDITA = 0.1;
export const GIOGO_TETTO = 0.25;
export const GIOGO_A_CHI_CHIAMA = 1 / 3;
/** Anni di crescita misurati. */
export const GIOGO_ANNI_MISURA = 3;

export interface Chiamata { da: number; a: number; f: Committente; /** anno (q) della visita */ q: number }
export interface Giogo { da: number; a: number; f: FactionId; totale: number; rata: number; rimaste: number; pagato: number; dal: number }

export interface GiogoState {
  chiamate?: Chiamata[];
  gioghi?: Giogo[];
  /** tesoro di ciascun signore all'inizio dei suoi ultimi turni (il più vecchio per primo, al più GIOGO_ANNI_MISURA + 1) */
  tesori?: number[][];
  /** rendita dell'ultimo anno di ciascun signore */
  renditeUltime?: number[];
  /** anno (q) dell'ultima chiamata di ciascun signore */
  chiamato?: number[];
  /** doni alle potenze dell'anno, per signore */
  doni?: ({ q: number; n: number } | null)[];
}

export type GiogoDispatch =
  /** a chi ha chiamato: la vittima si è piegata o ha perso (giogo), o ha respinto la potenza */
  | { k: 'chiamataEsito'; a: number; f: FactionId; giogo: number; respinta: boolean }
  /** a chi ha chiamato: una rata del giogo, con la sua parte */
  | { k: 'giogoRata'; a: number; f: FactionId; parte: number; rimaste: number };

export interface GiogoCtx {
  g: Game;
  st: GiogoState;
  note(i: number, kind: string, data: Record<string, number>): void;
  tell(i: number, d: GiogoDispatch): void;
  /** i due signori non si possono colpire (trattato, alleanza, parentela): il motivo, o null */
  protetto(da: number, a: number): string | null;
}

const alive = (g: Game, i: number) => g.state.players[i]?.caduto === undefined;

/** Inizio del turno: si annota il tesoro, per misurare la crescita. */
export function annotaTesoro(st: GiogoState, g: Game): void {
  const me = g.state.current, all = (st.tesori ??= []);
  while (all.length <= me) all.push([]);
  const h = all[me];
  h.push(Math.max(0, INT(g.player.scudi)));
  while (h.length > GIOGO_ANNI_MISURA + 1) h.shift();
}

/** Rendite: si annota la rendita dell'anno (per il minimo del giogo). */
export function annotaRendita(st: GiogoState, g: Game, amount: number): void {
  const all = (st.renditeUltime ??= []);
  while (all.length <= g.state.current) all.push(0);
  all[g.state.current] = Math.max(0, INT(amount));
}

/** Il giogo che la potenza chiederebbe oggi al signore `i`: la crescita del tesoro negli ultimi anni, con il minimo. */
export function giogoDovuto(st: GiogoState, g: Game, i: number): number {
  const h = st.tesori?.[i] ?? [], ora = Math.max(0, INT(g.state.players[i].scudi));
  const crescita = h.length ? ora - h[0] : 0;
  const minimo = INT(GIOGO_RATE * GIOGO_MIN_RENDITA * (st.renditeUltime?.[i] ?? 0));
  return Math.max(crescita, minimo, 0);
}

export const chiamataSu = (st: GiogoState, a: number) => (st.chiamate ?? []).find(c => c.a === a);
export const gioghiSu = (st: GiogoState, a: number) => (st.gioghi ?? []).filter(x => x.a === a && x.rimaste > 0);
export const gioghiDi = (st: GiogoState, da: number) => (st.gioghi ?? []).filter(x => x.da === da && x.rimaste > 0);
export const chiamateDi = (st: GiogoState, da: number) => (st.chiamate ?? []).filter(c => c.da === da);

/** Le potenze che il signore `i` può chiamare: quelle di cui è amico. */
export const potenzeAmiche = (g: Game, i: number) => COMMITTENTI.filter(f => favoreDi(g, i, f) >= FAVORE_AMICO);

/** Perché il signore di turno non può chiamare la potenza `f` contro `target` (null: può). */
export function chiamataBlock(c: GiogoCtx, target: number, f: Committente): string | null {
  const { g, st } = c, me = g.state.current, p = g.player, ps = g.state.players;
  if (!g.state.options.condotte) return 'le condotte non sono in uso in questa partita';
  const voc = vietato(p, 'condotte');
  if (voc) return voc;
  if (g.state.phase.kind !== 'investimenti') return 'le potenze si chiamano nei dispendimenti';
  if (!COMMITTENTI.includes(f)) return 'questa potenza non si lascia chiamare';
  if (favoreDi(g, me, f) < FAVORE_AMICO) return `per chiamarla vi serve l'amicizia della potenza (favore almeno ${FAVORE_AMICO})`;
  if ((st.chiamato?.[me] ?? -1) === g.state.q) return "quest'anno avete già chiamato una potenza";
  if (target === me || !ps[target] || !alive(g, target)) return 'scegliete il feudo di un altro signore';
  const prot = c.protetto(me, target);
  if (prot) return prot;
  if (favoreDi(g, target, f) >= FAVORE_AMICO) return `${ps[target].name} è amico della stessa potenza: non marcerà contro di lui`;
  if (chiamataSu(st, target)) return `contro ${ps[target].name} una potenza è già in cammino`;
  if (gioghiSu(st, target).length) return `${ps[target].name} porta già un giogo`;
  if (p.scudi - CHIAMATA_DONO < -p.credito) return `il dono alla potenza costa ${CHIAMATA_DONO} scudi`;
  return null;
}

/** Chiama la potenza `f` contro `target`: arriverà l'anno prossimo. */
export function chiamaPotenza(c: GiogoCtx, target: number, f: Committente): ActionResult & { q?: number } {
  const block = chiamataBlock(c, target, f);
  if (block) return { ok: false, reason: block };
  const { g, st } = c, me = g.state.current;
  g.player.scudi -= CHIAMATA_DONO;
  addFavore(g.player, f, CHIAMATA_FAVORE);
  const q = g.state.q + 1;
  (st.chiamate ??= []).push({ da: me, a: target, f, q });
  const all = (st.chiamato ??= []);
  while (all.length <= me) all.push(-1);
  all[me] = g.state.q;
  c.note(me, 'chiamata', { target, chi: COMMITTENTI.indexOf(f), dono: CHIAMATA_DONO, arrive: 900 + q });
  // il re che chiama gli stranieri contro un grande del regno perde legittimità
  seRe(g.state, me, LEGIT_VOCI.stranieri, 'chiama gli stranieri contro un grande del regno');
  return { ok: true, q };
}

/** Inizio dell'imprevisto del signore di turno: arriva la potenza chiamata contro di lui? */
export function visita(c: GiogoCtx): { faction: FactionId; da: number; giogo: number; mult: number } | null {
  const { g, st } = c, me = g.state.current;
  const x = (st.chiamate ?? []).find(y => y.a === me && y.q <= g.state.q);
  if (!x) return null;
  st.chiamate = (st.chiamate ?? []).filter(y => y !== x);
  if (!alive(g, x.da)) return null;
  // un'altra potenza amica della vittima manda rinforzi
  const protetta = protettrice(g, me, x.f) !== null;
  return { faction: x.f, da: x.da, giogo: giogoDovuto(st, g, me), mult: CHIAMATA_ORDA * (protetta ? CHIAMATA_PROTETTA : 1) };
}

/** Un'altra potenza (non `f`) di cui il signore `i` è amico: manda rinforzi contro l'orda chiamata (null: nessuna). */
export const protettrice = (g: Game, i: number, f: FactionId): Committente | null => COMMITTENTI.find(x => x !== f && favoreDi(g, i, x) >= FAVORE_AMICO) ?? null;

// ---------------------------------------------------------------- contromosse: i doni alle potenze

/** Quanto costa un dono alla potenza: il 3% del tesoro, almeno 1.000 scudi. */
export const donoCosto = (g: Game) => Math.max(DONO_MIN, INT(Math.max(0, g.player.scudi) * DONO_QUOTA));
/** Doni già fatti quest'anno dal signore di turno. */
export const doniFatti = (st: GiogoState, g: Game) => {
  const d = st.doni?.[g.state.current];
  return d && d.q === g.state.q ? d.n : 0;
};

/** Perché il signore di turno non può fare un dono alla potenza `f` (null: può). */
export function donoBlock(c: GiogoCtx, f: Committente): string | null {
  const { g, st } = c, p = g.player;
  if (!g.state.options.condotte) return 'le condotte non sono in uso in questa partita';
  if (g.state.phase.kind !== 'investimenti') return 'i doni si mandano nei dispendimenti';
  if (!COMMITTENTI.includes(f)) return 'questa potenza non accetta doni';
  if (doniFatti(st, g) >= DONI_ANNO) return `quest'anno avete già mandato ${DONI_ANNO} doni`;
  if (favoreDi(g, g.state.current, f) >= DONO_TETTO) return `l'oro compra l'amicizia, non l'alleanza: oltre ${DONO_TETTO} di favore servono i soldati`;
  const costo = donoCosto(g);
  if (p.scudi - costo < -p.credito) return `il dono costa ${costo} scudi`;
  return null;
}

/** Manda un dono alla potenza `f`: il 3% del tesoro per 5 punti di favore. */
export function donoPotenza(c: GiogoCtx, f: Committente): ActionResult & { costo?: number; favore?: number } {
  const block = donoBlock(c, f);
  if (block) return { ok: false, reason: block };
  const { g, st } = c, me = g.state.current, costo = donoCosto(g);
  g.player.scudi -= costo;
  const favore = addFavore(g.player, f, Math.min(DONO_FAVORE, DONO_TETTO - favoreDi(g, me, f)));
  const all = (st.doni ??= []);
  while (all.length <= me) all.push(null);
  all[me] = { q: g.state.q, n: doniFatti(st, g) + 1 };
  c.note(me, 'dono', { chi: COMMITTENTI.indexOf(f), scudi: costo, favore });
  return { ok: true, costo, favore };
}

/** La vittima ha scelto: piegarsi o resistere (e l'esito della battaglia). */
export function esitoVisita(c: GiogoCtx, da: number, f: FactionId, totale: number, piegato: boolean, vinto: boolean | undefined): void {
  const { g, st } = c, me = g.state.current;
  if (!piegato && vinto) {
    addFavore(g.state.players[da], f, CHIAMATA_RESPINTA);
    c.tell(da, { k: 'chiamataEsito', a: me, f, giogo: 0, respinta: true });
    c.note(me, 'chiamataRespinta', { da, chi: COMMITTENTI.indexOf(f as Committente) });
    return;
  }
  if (totale <= 0) return;
  (st.gioghi ??= []).push({ da, a: me, f, totale, rata: Math.ceil(totale / GIOGO_RATE), rimaste: GIOGO_RATE, pagato: 0, dal: g.state.q });
  c.tell(da, { k: 'chiamataEsito', a: me, f, giogo: totale, respinta: false });
  c.note(me, 'giogo', { da, chi: COMMITTENTI.indexOf(f as Committente), totale, piegato: piegato ? 1 : 0 });
}

/** Rendite del signore di turno: paga la rata dei suoi gioghi (al più un quarto del tesoro); un terzo a chi ha chiamato. */
export function pagaGioghi(c: GiogoCtx): void {
  const { g, st } = c, me = g.state.current, p = g.player;
  for (const x of gioghiSu(st, me)) {
    const paga = Math.max(0, Math.min(x.rata, INT(Math.max(0, p.scudi) * GIOGO_TETTO)));
    p.scudi -= paga;
    x.pagato += paga;
    x.rimaste--;
    const parte = INT(paga * GIOGO_A_CHI_CHIAMA);
    if (alive(g, x.da)) {
      g.state.players[x.da].scudi += parte;
      c.tell(x.da, { k: 'giogoRata', a: me, f: x.f, parte, rimaste: x.rimaste });
      c.note(x.da, 'giogoRicevuto', { a: me, scudi: parte });
    }
    c.note(me, 'giogoPagato', { da: x.da, scudi: paga, rimaste: x.rimaste });
  }
  if (st.gioghi) st.gioghi = st.gioghi.filter(x => x.rimaste > 0);
}
