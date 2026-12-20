/**
 * La partita comune del multiplayer, com'è nella stanza (stanza.ts): un anno giocato da tutti insieme.
 *  1. `apri`: gli inizi di turno di tutti (morti, raccolti, posta), in fila;
 *  2. ogni persona gioca il suo anno sul suo PC, su una copia (`copiaDi`) con una sorte sua, e la consegna;
 *  3. `chiudi`: le copie si uniscono (unione.ts), si decide quel che non può valere per due (contese.ts), i signori del computer giocano
 *     in fila su quel che ne esce, come nel gioco a turni, e l'anno si chiude con le sue regole (guerre, fiera, felloni, re).
 * Niente rete e niente pagina: gira anche nei test.
 */
import { botSuccessione, playBotTurn } from '../domain/bots';
import type { ExpansionRules } from '../domain/expansion';
import { Mulberry32 } from '../domain/rng';
import { Game, type NewPlayer } from '../domain/turn';
import type { BotLevel, GameState, Options } from '../domain/types';
import { applica, type Valori } from '../impostazioni/registro';
import { rules as spade } from '../expansions/spade-castelli/rules';
import { rules as mercanti } from '../expansions/vie-mercanti/rules';
import { rules as vocazioni } from '../expansions/vocazioni/rules';
import { contese, type Avviso } from './contese';
import { Unione, type Scontro } from './unione';

export const UMANI_MAX = 3;
/** Chi gioca al posto di una persona che non c'è. */
const SUPPLENTE: BotLevel = 'medio';
const REGOLE: ExpansionRules[] = [spade, mercanti, vocazioni];

/** Quel che serve per cominciare: lo decide chi crea la partita, con la schermata iniziale del gioco. */
export interface Nuova { players: NewPlayer[]; options: Options; expansion: string | null; taratura: Valori }

type Ext = Record<string, unknown>;
/** L'inizio del turno di un signore: quel che nello stato comune vale per uno solo alla volta. */
interface Turno { i: number; phase: GameState['phase']; scalars: GameState['scalars']; spoiled: boolean; inbox: unknown[] }
/** La partita come si conserva: tutto JSON. */
export interface Salvata { stato: GameState; turni: Turno[]; seme: number }

const mescola = (...v: number[]) => v.reduce((h, x) => Math.imul(h ^ x, 16777619) >>> 0, 2166136261);
/** Come dopo un salvataggio: gli `undefined` spariscono, e uno stato passato per la rete resta uguale a uno che non si è mosso. */
const json = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** Gli stati dell'espansione (uno, o i tre della Dinastia a vocazioni). */
const parti = (st: GameState): Ext[] => {
  const e = st.ext as Ext | undefined;
  return e ? [e, ...Object.values(e).filter((x): x is Ext => !!x && typeof x === 'object' && !Array.isArray(x) && 'rng' in x)] : [];
};

/** Ogni copia tira dadi suoi, e numera le cose nuove per conto suo. */
function sorteDi(st: GameState, i: number, seme: number): void {
  const dadi = [st.annate, st.fatti, st.dinastia, st.felloni, ...parti(st)].filter(x => x && 'rng' in x) as unknown as { rng: number | number[] }[];
  dadi.forEach((x, k) => {
    const v = mescola(Array.isArray(x.rng) ? x.rng[0] : x.rng, seme, st.q, i, k);
    x.rng = Array.isArray(x.rng) ? [v] : v;
  });
  for (const x of [st.dinastia, ...parti(st)] as ({ nextId?: number; condotteId?: number } | undefined)[]) {
    if (x?.nextId !== undefined) x.nextId += 1000 * (i + 1);
    if (x?.condotteId !== undefined) x.condotteId += 1000 * (i + 1);
  }
  st.rngState = [mescola(seme, st.q, i, 77)];
}

/** Le proposte che l'altro legge soltanto l'anno dopo (tutti giocano insieme) valgono un anno in più. */
const PROPOSTE = ['proposte', 'proposteAlleanza', 'proposteProtezione', 'richieste', 'offers'];

export class Partita {
  readonly scontri: Scontro[] = [];
  readonly guasti: string[] = [];
  /** i dispacci della cancelleria dopo `chiudi`: quel che due persone hanno fatto insieme, e come è andata */
  readonly avvisi: Avviso[] = [];
  private constructor(readonly s: Salvata) {}

  static crea(n: Nuova, seme: number): Partita {
    const umani = n.players.filter(p => !p.bot).length;
    if (umani < 1 || umani > UMANI_MAX) throw new Error(`da 1 a ${UMANI_MAX} persone`);
    if (n.players.length < 2) throw new Error('servono almeno due signori');
    const regole = n.expansion ? REGOLE.find(r => r.id === n.expansion) : null;
    if (regole === undefined) throw new Error('espansione sconosciuta');
    applica(n.taratura);
    // gli scontri di guerra fra persone, e quelli di fine anno, per ora si decidono coi dadi: nessuno è davanti allo schermo della stanza
    const g = Game.create(n.players, new Mulberry32(seme), n.options, regole, 'stanza');
    if (Object.keys(n.taratura).length) g.state.taratura = { ...n.taratura };
    const p = new Partita({ stato: g.state, turni: [], seme });
    p.apri(g);
    return p;
  }
  static riprendi(s: Salvata): Partita {
    applica(s.stato.taratura);
    return new Partita(s);
  }

  get stato(): GameState { return this.s.stato; }
  get finita(): boolean { return this.stato.phase.kind === 'fine'; }
  /** Le persone che quest'anno hanno un turno da giocare. */
  get umani(): number[] { return this.finita ? [] : this.s.turni.map(t => t.i).filter(i => !this.stato.players[i].bot); }

  private regole(): ExpansionRules | null { return REGOLE.find(r => r.id === this.stato.expansion) ?? null; }

  /** Gli inizi di turno di tutti, in fila. */
  private apri(g: Game): void {
    const st = g.state;
    for (const x of parti(st)) for (const k of PROPOSTE) for (const y of (Array.isArray(x[k]) ? x[k] : []) as { q?: number; rinviata?: true }[])
      if (y && !Array.isArray(y) && y.q === st.q - 1 && !y.rinviata) Object.assign(y, { q: st.q, rinviata: true });
    const turni: Turno[] = [];
    let successioni = 0;
    for (let i = 0; i < st.players.length; i++) {
      if (st.players[i].caduto !== undefined) continue;
      g.apriTurno(i);
      // la scelta dell'erede del computer fa parte dell'apertura, perché un ramo cadetto aggiunge un signore
      if (st.players[i].bot) botSuccessione(g);
      else if (g.state.phase.kind === 'successione' && successioni++) indivisa(g);
      turni.push(json({ i, phase: st.phase, scalars: st.scalars, spoiled: st.spoiledThisYear, inbox: parti(st).map(x => x.inbox) }));
    }
    this.s.stato = json(st);
    this.s.turni = turni;
  }

  /** Lo stato con cui il signore `i` gioca il suo anno. A partita finita, quello finale. */
  copiaDi(i: number): GameState {
    return this.copia(this.stato, i);
  }
  private copia(stato: GameState, i: number): GameState {
    const s = structuredClone(stato), t = this.s.turni.find(x => x.i === i);
    if (this.finita) return s;
    s.current = i;
    if (!t) return s; // è caduto: guarda soltanto
    Object.assign(s, structuredClone({ phase: t.phase, scalars: t.scalars, spoiledThisYear: t.spoiled }));
    parti(s).forEach((x, k) => { if (t.inbox[k] !== undefined) x.inbox = structuredClone(t.inbox[k]); });
    sorteDi(s, i, this.s.seme);
    return s;
  }

  /** L'anno di `i` giocato dal computer: per i suoi signori, o per una persona che non c'è. */
  giocaComputer(i: number): GameState {
    applica(this.stato.taratura);
    return this.computer(this.stato, i);
  }
  private computer(stato: GameState, i: number): GameState {
    const s = this.copia(stato, i), g = new Game(s, new Mulberry32(s.rngState[0]), this.regole()), p = s.players[i], umano = !p.bot;
    g.insieme = 'copia';
    if (umano) p.bot = SUPPLENTE;
    playBotTurn(g);
    if (umano) delete p.bot;
    return json(s);
  }

  /** Una copia consegnata vale se è dell'anno in corso e del suo signore. */
  accetta(i: number, s: GameState): boolean {
    return !this.finita && s?.version === this.stato.version && s.q === this.stato.q && s.current === i && s.players?.length >= this.stato.players.length
      && s.players[i].feudo !== undefined && this.umani.includes(i);
  }

  /** Tutti hanno finito: si uniscono le copie (quelle delle persone in `consegnate`), l'anno si chiude e si apre il seguente. */
  chiudi(consegnate: Map<number, GameState>): void {
    applica(this.stato.taratura);
    const base = this.stato, st = structuredClone(base), unione = new Unione(base as unknown as Ext, st as unknown as Ext), umani = this.umani;
    // la precedenza gira di un posto ogni anno
    const copie = new Map(umani.map((_, k) => umani[(k + base.q) % umani.length]).map(i => [i, consegnate.get(i) ?? this.giocaComputer(i)]));
    for (const [i, s] of copie) unione.aggiungi(s as unknown as Ext, i);
    this.scontri.push(...unione.scontri);
    const g = new Game(st, new Mulberry32(st.rngState[0]), this.regole());
    g.insieme = 'stanza';
    this.avvisi.push(...contese(base, copie, g, parti));
    this.guasti.push(...ripara(st));
    // i computer dopo, in fila: vedono quel che hanno fatto le persone, e non si pestano i piedi
    for (const { i } of this.s.turni) {
      if (!base.players[i].bot || st.players[i].caduto !== undefined) continue;
      const qui = structuredClone(st);
      new Unione(qui as unknown as Ext, st as unknown as Ext).aggiungi(this.computer(qui, i) as unknown as Ext, i);
    }
    this.guasti.push(...ripara(st));
    g.chiudiInsieme();
    if (st.phase.kind === 'fine') {
      this.s.stato = json(st);
      this.s.turni = [];
    } else this.apri(g);
  }
}

/**
 * Due persone succedono al trono della casata nello stesso anno: un ramo cadetto solo può nascere (due signori nuovi prenderebbero
 * lo stesso posto, e magari la stessa città). Alla seconda casata l'eredità resta intera, come quando non c'è città libera.
 */
function indivisa(g: Game): void {
  const ph = g.state.phase;
  if (ph.kind !== 'successione') return;
  const s = ph.s, p = g.player, e = s.eredita;
  delete s.trasferibile;
  if (e.intera || !e.cadetti) return;
  p.scudi += e.scudi;
  p.grano += e.grano;
  p.acri += e.acri;
  p.servi += e.servi;
  s.eredita = { cadetti: e.cadetti, scudi: 0, grano: 0, acri: 0, servi: 0, intera: true };
}

/** Quel che l'unione può lasciare di impossibile: quantità sotto zero (a zero), chi risulta sposato due volte (resta il primo matrimonio). */
function ripara(st: GameState): string[] {
  const out: string[] = [];
  const su = (o: Record<string, unknown> | unknown[] | undefined, k: string | number, nome: string) => {
    const v = (o as Record<string, unknown> | undefined)?.[k];
    if (typeof v !== 'number' || v >= 0) return;
    out.push(`${nome} sotto zero`);
    (o as Record<string, unknown>)[k] = 0;
  };
  st.players.forEach(p => (['servi', 'grano', 'acri', 'mercato', 'opificio', 'palazzo'] as const).forEach(k => su(p as unknown as Ext, k, k)));
  for (const x of parti(st)) {
    for (const k of ['soldati', 'catapulte']) (x[k] as number[] | undefined)?.forEach?.((_, i) => su(x[k] as unknown[], i, k));
    (x.cantine as Ext[] | undefined)?.forEach(c => ['vino', 'manufatti'].forEach(k => su(c, k, k)));
  }
  const d = st.dinastia, sposati = new Set<number>();
  if (d?.matrimoni) d.matrimoni = d.matrimoni.filter(m => {
    if (m.fine !== undefined) return true;
    const due = [m.a, ...(m.con.k === 'casata' ? [m.con.id] : [])];
    if (due.some(id => sposati.has(id))) {
      out.push('una persona sposata due volte');
      return false;
    }
    due.forEach(id => sposati.add(id));
    return true;
  });
  return out;
}
