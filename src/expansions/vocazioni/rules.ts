/**
 * Espansione composta della Dinastia a vocazioni (docs/vocazioni.md, fase 3): carica Le vie dei mercanti e Spade e Castelli
 * insieme. Ogni signore è mercante o guerriero (src/domain/vocazioni.ts): lo stato delle due espansioni esiste per tutti, la
 * vocazione decide che cosa si può fare (i divieti stanno nelle azioni delle due espansioni, con `vietato`).
 *
 * Le due espansioni leggono il loro stato da `state.ext` come se fossero sole, e alcune chiavi (`mail`, `inbox`, `rng`) le
 * hanno tutte e due: lo stato composto le tiene separate (VocazioniExt) e `con` presta a ciascuna il suo, con il suo
 * identificativo in `state.expansion`, per la durata della chiamata. Le chiamate annidate (un'espansione che chiama il motore,
 * che richiama la composta) passano da un'espansione all'altra senza perdere nulla.
 */
import type { BotCtx, ExpansionRules } from '../../domain/expansion';
import type { BeneCasata, BeniCasata } from '../../domain/prestiti';
import type { Game } from '../../domain/turn';
import type { ActionResult, GameState } from '../../domain/types';
import type { VoceMigrazione } from '../../domain/migrazioni';
import { Mulberry32 } from '../../domain/rng';
import { bilanciaVocazioni, SPADE_ID, VIE_ID, VOCAZIONI_ID, vocazioneDelFeudo, type VocazioniExt, type Vocazione } from '../../domain/vocazioni';
import { casaMadre } from '../../domain/dinastia';
import { rules as vie } from '../vie-mercanti/rules';
import { rules as spade, type SpadeState } from '../spade-castelli/rules';
import { aggiornaRotte, type RotteState } from '../vie-mercanti/rotte';
import { converti } from './conversione';
import { chiediAiuto, dopoRendite, ereditaVocazione, inizioTurno, RANCORE_EVENT, RANCORE_PESO, rancoreOf, richiestaOf, rispondeIlComputer } from './superiore';

export type Sub = typeof VIE_ID | typeof SPADE_ID;
export const SUBS: readonly Sub[] = [VIE_ID, SPADE_ID];
const REGOLE: Record<Sub, ExpansionRules> = { [VIE_ID]: vie, [SPADE_ID]: spade };
/** l'espansione della vocazione: il suo mazzo, le sue imprese */
export const SUB_DI: Record<Vocazione, Sub> = { mercante: VIE_ID, guerriero: SPADE_ID };

/** La chiamata in corso: lo stato composto e l'espansione che sta lavorando (null: nessuna). */
let fuori: VocazioniExt | null = null;
let dentro: Sub | null = null;

/** Esegue `f` con lo stato dell'espansione `sub` al posto di quello composto, poi rimette tutto com'era. */
export function con<T>(st: GameState, sub: Sub, f: () => T): T {
  const voc = fuori ?? (st.ext as VocazioniExt);
  const prima = dentro;
  if (prima) voc[prima] = st.ext;
  fuori = voc;
  dentro = sub;
  st.ext = voc[sub];
  st.expansion = sub;
  try {
    return f();
  } finally {
    voc[sub] = st.ext;
    if (prima) {
      st.ext = voc[prima];
      st.expansion = prima;
      dentro = prima;
    } else {
      st.ext = voc;
      st.expansion = VOCAZIONI_ID;
      fuori = null;
      dentro = null;
    }
  }
}

/**
 * Le rotte dei trattati (vie-mercanti/rotte.ts): i trattati di pace e le alleanze di Spade e Castelli aprono le rotte delle
 * Vie dei mercanti; le guerre in corso (assedi e campagne) le chiudono. Si ricalcolano a ogni inizio di turno, uguali per
 * tutti; le rotte nuove vanno nella cronaca dei due signori.
 */
function rotteDeiTrattati(g: Game): void {
  const voc = g.state.ext as VocazioniExt, sp = voc[SPADE_ID] as SpadeState | undefined, vm = voc[VIE_ID] as RotteState | undefined;
  if (!sp || !vm) return;
  const q = g.state.q;
  const patti = [
    ...(sp.trattati ?? []).map(t => ({ a: t.a, b: t.b, fino: t.fino })),
    // le alleanze non hanno scadenza: la rotta dura finché dura l'alleanza
    ...(sp.alleanze ?? []).map(x => ({ a: x.a, b: x.b, fino: q + 1, alleanza: true })),
  ];
  const guerre: [number, number][] = [...(sp.assedi ?? []), ...(sp.campagne ?? [])].map(x => [x.owner, x.target]);
  for (const r of aggiornaRotte(vm, g.state.players, q, patti, guerre)) {
    for (const [i, j] of [[r.a, r.b], [r.b, r.a]]) g.note(i, { t: 'ext', kind: 'routeOpen', data: { con: j } });
  }
}

/** La vocazione del signore di turno (chi non l'ha, per una partita nata male, è guerriero). */
export const vocazioneDi = (g: Game, i = g.state.current): Vocazione => g.state.players[i]?.vocazione ?? 'guerriero';

/** Chiama l'aggancio `k` di tutte e due le espansioni, nell'ordine. */
function tutte(g: Game, f: (r: ExpansionRules) => void): void {
  for (const s of SUBS) con(g.state, s, () => f(REGOLE[s]));
}

/** Beni prestati fra rami della casata: i sei beni dal mercante, soldati da Spade e Castelli. */
function beniDi(bene: BeneCasata): Sub | null {
  for (const s of SUBS) if (REGOLE[s].prestiti?.beni.includes(bene)) return s;
  return null;
}
const prestiti: BeniCasata = {
  beni: SUBS.flatMap(s => REGOLE[s].prestiti?.beni ?? []),
  ha: (g, i, bene) => {
    const s = beniDi(bene);
    return s ? con(g.state, s, () => REGOLE[s].prestiti!.ha(g, i, bene)) : 0;
  },
  limite: (g, chi, a, bene) => {
    const s = beniDi(bene);
    return s ? con(g.state, s, () => REGOLE[s].prestiti!.limite(g, chi, a, bene)) : 0;
  },
  sposta(g, da, a, bene, qty) {
    const s = beniDi(bene);
    if (s) con(g.state, s, () => REGOLE[s].prestiti!.sposta(g, da, a, bene, qty));
  },
  dispaccio(g, to, d) {
    const s = beniDi(d.bene);
    if (s) con(g.state, s, () => REGOLE[s].prestiti!.dispaccio(g, to, d));
  },
  // il computer chiede prima ciò che serve alla sua vocazione
  bisogno(g, i) {
    const prima = SUB_DI[vocazioneDi(g, i)];
    for (const s of [prima, ...SUBS.filter(x => x !== prima)]) {
      const b = con(g.state, s, () => REGOLE[s].prestiti?.bisogno?.(g, i) ?? null);
      if (b) return b;
    }
    return null;
  },
};

export const rules: ExpansionRules = {
  id: VOCAZIONI_ID,
  signori: SUBS.some(s => REGOLE[s].signori),

  init(state) {
    // chi non ha scelto riceve la vocazione che porta a metà mercanti e metà guerrieri. La sorte viene dai feudi
    // assegnati (e dai nomi): ricaricando la stessa partita non cambia
    let h = 2166136261;
    for (const p of state.players) for (const c of `${p.feudo}|${p.name}|`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const r = new Mulberry32(h);
    bilanciaVocazioni(state.players, () => r.next());
    return Object.fromEntries(SUBS.map(s => [s, REGOLE[s].init(state)])) as unknown as VocazioniExt;
  },

  addPlayer(state, i) {
    // il ramo cadetto nasce con la vocazione della casa madre
    const p = state.players[i];
    if (p && !p.vocazione) {
      const madre = state.dinastia ? casaMadre(state.dinastia, i) : null;
      p.vocazione = (madre !== null ? state.players[madre]?.vocazione : undefined) ?? vocazioneDelFeudo(p.feudo);
    }
    for (const s of SUBS) con(state, s, () => REGOLE[s].addPlayer?.(state, i));
  },

  onTurnStart(g) {
    tutte(g, r => r.onTurnStart?.(g));
    // il superiore: la sua proposta, il suo rancore
    inizioTurno(g);
    rotteDeiTrattati(g);
  },

  // il mazzo è quello della vocazione: le imprese mercantili al mercante, le carte di guerra al guerriero
  deck(g) {
    const s = SUB_DI[vocazioneDi(g)];
    const carte = con(g.state, s, () => REGOLE[s].deck?.(g) ?? []);
    // il superiore rifiutato: "Non mi hai aiutato!"
    const i = g.state.current;
    return rancoreOf(g.state, i) && !richiestaOf(g.state, i) ? [...carte, { id: RANCORE_EVENT, w: RANCORE_PESO }] : carte;
  },
  onCard(g, id) {
    if (id === RANCORE_EVENT) {
      chiediAiuto(g);
      // il computer risponde subito
      const r = richiestaOf(g.state, g.state.current);
      if (g.player.bot && r) rispondeIlComputer(g);
      return;
    }
    const s = SUB_DI[vocazioneDi(g)];
    return con(g.state, s, () => REGOLE[s].onCard?.(g, id));
  },

  onEvent: (g, id, o) => tutte(g, r => r.onEvent?.(g, id, o)),

  beforeInvest(g, kind): ActionResult {
    for (const s of SUBS) {
      const r = con(g.state, s, () => REGOLE[s].beforeInvest?.(g, kind));
      if (r && !r.ok) return r;
    }
    return { ok: true };
  },

  onIncome(g, amount) {
    tutte(g, r => r.onIncome?.(g, amount));
    dopoRendite(g, amount);
  },
  beforeYearEnd: g => tutte(g, r => r.beforeYearEnd?.(g)),
  onYearClose: g => tutte(g, r => r.onYearClose?.(g)),
  migrazione: g => {
    const voci: VoceMigrazione[] = [];
    tutte(g, r => voci.push(...(r.migrazione?.(g) ?? [])));
    return voci;
  },
  onTrasferimento: (g, i, da) => tutte(g, r => r.onTrasferimento?.(g, i, da)),

  usuryExtra(g) {
    let x = 0;
    for (const s of SUBS) x += con(g.state, s, () => REGOLE[s].usuryExtra?.(g) ?? 0);
    return x;
  },
  usuryScale(g) {
    let x = 1;
    for (const s of SUBS) x *= con(g.state, s, () => REGOLE[s].usuryScale?.(g) ?? 1);
    return x;
  },

  // i soldati e le orde sono di Spade e Castelli: per il mercante sono la milizia
  cignoNero: spade.cignoNero,
  leva: spade.leva && {
    soldati: g => con(g.state, SPADE_ID, () => spade.leva!.soldati(g)),
    parti: (g, dalFortino, totale) => con(g.state, SPADE_ID, () => spade.leva!.parti(g, dalFortino, totale)),
  },
  onCovo: (g, nome, soldati, finito) => con(g.state, SPADE_ID, () => spade.onCovo?.(g, nome, soldati, finito)),
  furtoScoperto: (g, ladro, vittima) => con(g.state, SPADE_ID, () => spade.furtoScoperto?.(g, ladro, vittima) ?? 0),
  accordo: (g, i, j) => con(g.state, SPADE_ID, () => spade.accordo?.(g, i, j) ?? null),
  rompeAccordo: (g, mandante, vittima) => con(g.state, SPADE_ID, () => spade.rompeAccordo?.(g, mandante, vittima)),
  arruolati: g => con(g.state, SPADE_ID, () => spade.arruolati?.(g) ?? 0),
  perdeSoldati: (g, n) => con(g.state, SPADE_ID, () => spade.perdeSoldati?.(g, n)),
  esercito: g => con(g.state, SPADE_ID, () => spade.esercito?.(g) ?? 0),
  factionDefense: g => con(g.state, SPADE_ID, () => spade.factionDefense?.(g) ?? { soldati: 0, mura: 1 }),
  offerteFiera: (g, i) => con(g.state, VIE_ID, () => vie.offerteFiera!(g, i)),
  offertePreviste: (g, i) => con(g.state, VIE_ID, () => vie.offertePreviste!(g, i)),
  promettiOfferta: (g, i, o) => con(g.state, VIE_ID, () => vie.promettiOfferta!(g, i, o)),
  guarnigione: (g, i) => con(g.state, SPADE_ID, () => spade.guarnigione!(g, i)),
  cerchieOpera: (g, i) => con(g.state, SPADE_ID, () => spade.cerchieOpera?.(g, i) ?? 0),
  visitaChiamata: g => con(g.state, SPADE_ID, () => spade.visitaChiamata?.(g) ?? null),
  // alla successione l'erede può cambiare vocazione
  cambiaVocazione: (g, v) => void converti(g, v, true),
  botVocazioneErede: g => ereditaVocazione(g),
  ostili: (g, i, j) => con(g.state, SPADE_ID, () => spade.ostili?.(g, i, j) ?? false),

  prestiti,

  // computer: tutte e due le espansioni; i divieti della vocazione fermano le azioni che non può fare
  botBeforeTrade: (c: BotCtx) => tutte(c.g, r => r.botBeforeTrade?.(c)),
  botSignori: (c: BotCtx) => tutte(c.g, r => r.botSignori?.(c)),
  botBeforeFeed: (c: BotCtx, feed: number) => tutte(c.g, r => r.botBeforeFeed?.(c, feed)),
  botBeforeInvest: (c: BotCtx) => tutte(c.g, r => r.botBeforeInvest?.(c)),
};
