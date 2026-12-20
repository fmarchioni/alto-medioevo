/** Quel che due persone fanno lo stesso anno, ognuna sulla sua copia, e come si decide alla chiusura (contese.ts, unione.ts). */
import { describe, expect, it } from 'vitest';
import { Mulberry32 } from '../../domain/rng';
import { Game } from '../../domain/turn';
import { GAME_OPTIONS, type GameState } from '../../domain/types';
import type { ExpansionRules } from '../../domain/expansion';
import { chiamaPotenza } from '../../expansions/spade-castelli/giogo';
import { answerAlliance, answerTreaty, declareWar, proposeAlliance, proposeTreaty, rules as spade, type SpadeState } from '../../expansions/spade-castelli/rules';
import { bid, joinFair, playConsole, postLoan, rules as mercanti, takeLoan, withdrawLoan, type MercantiState } from '../../expansions/vie-mercanti/rules';
import { Partita } from '../partita';

const REGOLE: Record<string, ExpansionRules> = { 'spade-castelli': spade, 'vie-mercanti': mercanti };
const partita = (expansion: string | null, persone = 3, altri = 0, seme = 7) => Partita.crea({
  players: Array.from({ length: persone + altri }, (_, i) => ({ name: `s${i}`, gender: 1 as const, ...(i < persone ? {} : { bot: 'medio' as const }) })),
  options: { ...GAME_OPTIONS, condotte: true, felloni: true }, expansion, taratura: {},
}, seme);
/** La copia del signore `i`, con quel che fa nei dispendimenti; poi ha finito. */
function anno(p: Partita, i: number, fa: (g: Game) => void = () => {}): [number, GameState] {
  const s = p.copiaDi(i), g = new Game(s, new Mulberry32(1), p.stato.expansion ? REGOLE[p.stato.expansion] : null);
  g.insieme = 'copia';
  s.phase = { kind: 'investimenti' };
  fa(g);
  return [i, s];
}
const si = (r: { ok: boolean; reason?: string }) => expect(r, r.reason).toMatchObject({ ok: true });
const ext = <T>(p: Partita) => p.stato.ext as T;
const ricchi = (p: Partita) => p.stato.players.forEach(x => { x.scudi = 50_000; });

describe('Le vie dei mercanti', () => {
  it("il prestito offerto fra persone si vede l'anno dopo, e solo dopo va ai mercanti di passaggio", () => {
    const p = partita('vie-mercanti');
    ricchi(p);
    p.chiudi(new Map([anno(p, 0, g => si(postLoan(g, 1000, 0, 2))), anno(p, 1), anno(p, 2)]));
    expect(ext<MercantiState>(p).offers).toHaveLength(1);
    p.chiudi(new Map([anno(p, 0), anno(p, 1), anno(p, 2)]));
    expect(ext<MercantiState>(p).offers).toHaveLength(0);
    expect(ext<MercantiState>(p).prestitiMercanti).toHaveLength(1);
  });

  for (const ritira of [false, true]) it(`due persone prendono lo stesso prestito${ritira ? ' mentre chi presta lo ritira' : ''}: vale per una, e il denaro torna`, () => {
    const p = partita('vie-mercanti');
    ricchi(p);
    p.chiudi(new Map([anno(p, 0, g => si(postLoan(g, 5000, 10, 3))), anno(p, 1), anno(p, 2)]));
    const prima = p.stato.players.map(x => x.scudi), o = ext<MercantiState>(p).offers[0].id;
    const mosse = new Map([anno(p, 0, g => { if (ritira) si(withdrawLoan(g)); }), anno(p, 1, g => si(takeLoan(g, o))), anno(p, 2, g => si(takeLoan(g, o)))]);
    p.chiudi(mosse);
    const l = ext<MercantiState>(p).loans;
    expect(l).toHaveLength(1);
    const chi = l[0].debtor, altro = 3 - chi;
    expect(p.stato.players[chi].scudi - prima[chi]).toBe(5000);
    expect(p.stato.players[altro].scudi).toBe(prima[altro]);
    expect(p.stato.players[0].scudi).toBe(prima[0]);
    expect(p.avvisi.map(a => a.a).sort()).toEqual(ritira ? [0, altro] : [altro]);
  });

  it('alla fiera ognuno ha la sua quota, le richieste restano a chi le ha, e il console si compra una volta sola', () => {
    const p = partita('vie-mercanti');
    for (let k = 0; k < 2; k++) p.chiudi(new Map([0, 1, 2].map(i => anno(p, i))));
    ricchi(p);
    const st = ext<MercantiState>(p), k = st.fiera!.contratti[0];
    st.imprese = p.stato.players.map(() => [{ id: 'console', dal: 1 }]);
    (st as unknown as { richieste: unknown[][] }).richieste = [[], [], []];
    const compra = (g: Game) => { si(joinFair(g, 1)); si(bid(g, k.id, k.base)); si(playConsole(g, k.id)); };
    const copie = new Map([anno(p, 0, g => { compra(g); (g.state.ext as { richieste: unknown[][] }).richieste[0].push({ id: 'prova', dal: 2 }); }), anno(p, 1, compra), anno(p, 2)]);
    // si guarda l'unione prima che la fiera chiuda
    let quote: number[] = [], console: unknown[] = [];
    const vera = mercanti.onYearClose!;
    mercanti.onYearClose = g => { const f = (g.state.ext as MercantiState).fiera!; quote = [...f.quote]; console = [...f.console!]; vera(g); };
    try { p.chiudi(copie); } finally { mercanti.onYearClose = vera; }
    expect(quote).toEqual([1, 1, -1]);
    expect(console).toHaveLength(1);
    const senza = p.avvisi[0].a, dopo = ext<MercantiState>(p);
    expect(dopo.imprese![senza].map(c => c.id)).toEqual(['console']);
    expect(dopo.imprese![1 - senza]).toEqual([]);
    expect((dopo as unknown as { richieste: unknown[][] }).richieste.map(r => r.length)).toEqual([1, 0, 0]);
  });
});

describe('Spade e Castelli', () => {
  it('i briganti mandati altrove valgono più dei briganti scacciati, in qualunque ordine', () => {
    for (let seme = 1; seme <= 2; seme++) for (const [chi, altro] of [[0, 1], [1, 0]]) {
      const p = partita('spade-castelli', 3, 0, seme);
      ext<SpadeState>(p).brigands = chi;
      p.chiudi(new Map([anno(p, chi, g => { (g.state.ext as SpadeState).brigands = null; }), anno(p, altro, g => { (g.state.ext as SpadeState).brigands = 2; }), anno(p, 2)]));
      expect(ext<SpadeState>(p).brigands).toBe(2);
    }
  });

  it("chi accetta l'alleanza richiama l'esercito che l'altro ha appena mandato", () => {
    const p = partita('spade-castelli');
    ricchi(p);
    ext<SpadeState>(p).soldati.fill(500);
    p.chiudi(new Map([anno(p, 0, g => si(proposeAlliance(g, 1))), anno(p, 1), anno(p, 2)]));
    p.chiudi(new Map([anno(p, 0, g => si(declareWar(g, 1, 300, 'bottino'))), anno(p, 1, g => si(answerAlliance(g, 0, true))), anno(p, 2)]));
    const st = ext<SpadeState>(p);
    expect(st.alleanze).toHaveLength(1);
    expect(st.campagne).toHaveLength(0);
    expect(st.soldati[0] + (st.marcia ?? []).filter(m => m.owner === 0).reduce((a, m) => a + m.n, 0)).toBeGreaterThan(450);
  });

  it('un alleato solo: la seconda alleanza dello stesso anno non si fa, e lo sanno tutti e due', () => {
    const p = partita('spade-castelli');
    p.chiudi(new Map([anno(p, 0, g => si(proposeAlliance(g, 1))), anno(p, 1), anno(p, 2, g => si(proposeAlliance(g, 0)))]));
    p.chiudi(new Map([anno(p, 0, g => si(answerAlliance(g, 2, true))), anno(p, 1, g => si(answerAlliance(g, 0, true))), anno(p, 2)]));
    expect(ext<SpadeState>(p).alleanze).toHaveLength(1);
    expect(p.avvisi).toHaveLength(2);
  });

  it('la pace proposta a vicenda e accettata da tutti e due è una sola', () => {
    const p = partita('spade-castelli');
    ricchi(p);
    p.chiudi(new Map([anno(p, 0, g => si(proposeTreaty(g, 1, 2, 100))), anno(p, 1, g => si(proposeTreaty(g, 0, 5, 0))), anno(p, 2)]));
    p.chiudi(new Map([anno(p, 0, g => si(answerTreaty(g, 1, true))), anno(p, 1, g => si(answerTreaty(g, 0, true))), anno(p, 2)]));
    expect(ext<SpadeState>(p).trattati!.map(t => t.fino)).toEqual([5]);
  });

  it("l'assedio tolto da uno e toccato dall'altro è tolto: i soldati non si raddoppiano", () => {
    const p = partita('spade-castelli'), s = { owner: 0, target: 1, n: 200, cat: 0, last: -1, wins: 1, rounds: 1 };
    for (const ordine of [0, 1]) {
      const q = Partita.riprendi(structuredClone(p.s));
      q.stato.q = ordine; // gira la precedenza
      ext<SpadeState>(q).assedi = [{ ...s, last: ordine }];
      q.chiudi(new Map([anno(q, 0, g => { (g.state.ext as SpadeState).assedi = []; }), anno(q, 1, g => { (g.state.ext as SpadeState).assedi![0].offerta = { q: ordine, price: 10 }; }), anno(q, 2)]));
      expect(ext<SpadeState>(q).assedi).toHaveLength(0);
    }
  });

  it('una potenza sola marcia contro lo stesso signore: la seconda chiamata è rimborsata', () => {
    const p = partita('spade-castelli');
    ricchi(p);
    p.stato.players.forEach(x => { x.favore = { franchi: 60 } as typeof x.favore; });
    p.stato.players[2].favore = {} as (typeof p.stato.players)[0]['favore'];
    const chiama = (g: Game) => si(chiamaPotenza({ g, st: g.state.ext as SpadeState, note: () => {}, tell: () => {}, protetto: () => null }, 2, 'franchi'));
    p.chiudi(new Map([anno(p, 0, chiama), anno(p, 1, chiama), anno(p, 2)]));
    const st = ext<SpadeState>(p), senza = p.avvisi[0].a;
    expect(st.chiamate).toHaveLength(1);
    expect(p.stato.players[senza].scudi).toBe(50_000);
    expect(p.stato.players[senza].favore!.franchi).toBe(59); // il favore cala da sé di un punto l'anno
    expect(p.stato.players[1 - senza].scudi).toBe(49_000);
  });
});

describe('i felloni', () => {
  it("l'ordine del padrone e il colpo subito dalla vittima lo stesso anno valgono tutti e due", () => {
    const p = partita(null, 3);
    while (p.stato.q < 4) p.chiudi(new Map([0, 1, 2].map(i => anno(p, i))));
    const f = p.stato.felloni!, id = (Object.keys(f.felloni) as (keyof typeof f.felloni)[]).find(k => f.felloni[k].padrone === 2)!, taglia = f.felloni[id].taglia;
    f.felloni[id].tana = { citta: p.stato.players[2].feudo, posto: 0 };
    f.felloni[id].evade = undefined;
    p.chiudi(new Map([anno(p, 2, g => { g.state.felloni!.felloni[id].ordine = 1; }), anno(p, 0, g => { const x = g.state.felloni!.felloni[id]; x.colpi.push({ q: 4, citta: g.player.feudo, danno: 100 }); x.taglia += 50; }), anno(p, 1)]));
    const x = p.stato.felloni!.felloni[id];
    expect(x.colpi).toHaveLength(1);
    expect(x.taglia).toBe(taglia + 50);
    // l'ordine è partito (il colpo aspetta la vittima), o aspetta ancora l'occasione
    expect(x.ordine === 1 || p.stato.felloni!.attesi.some(y => y.id === id && y.vittima === 1) || p.stato.felloni!.protetti[1] !== undefined).toBe(true);
  });

  it('preso da due persone lo stesso anno: la taglia si divide, e chi è stato più veloce non ci guadagna', () => {
    const p = partita(null, 3);
    while (p.stato.q < 4) p.chiudi(new Map([0, 1, 2].map(i => anno(p, i))));
    ricchi(p);
    const f = p.stato.felloni!, id = (Object.keys(f.felloni) as (keyof typeof f.felloni)[]).find(k => f.felloni[k].padrone === 2)!, x = f.felloni[id];
    x.colpi = [{ q: 3, citta: p.stato.players[0].feudo, danno: 10 }];
    x.taglia = 1001;
    const tana = x.tana!, prendi = (g: Game) => { const r = g.mandaGendarmi(id, tana); si(r); expect(r.esito!.preso).toBe(true); };
    // la consegna di 1 arriva per prima: non cambia nulla
    p.chiudi(new Map([anno(p, 1, prendi), anno(p, 0, prendi), anno(p, 2)]));
    expect(p.stato.players.map(y => y.scudi)).toEqual([50_500, 50_500, 50_000]);
    expect(p.stato.felloni!.felloni[id].padrone).toBeUndefined();
    expect(p.avvisi.map(a => a.a).sort()).toEqual([0, 1]);
  });
});

it("i computer giocano dopo le persone: prendono lo stesso anno il prestito che hanno offerto", () => {
  const p = partita('vie-mercanti', 2, 1);
  ricchi(p);
  p.stato.players[2].scudi = -1500;
  let preso = false;
  for (let k = 0; k < 6 && !preso; k++) {
    const q = Partita.riprendi(structuredClone(p.s));
    q.s.seme += k;
    q.chiudi(new Map([anno(q, 0, g => si(postLoan(g, 1000, 0, 3))), anno(q, 1)]));
    preso = ext<MercantiState>(q).loans.some(l => l.lender === 0 && l.debtor === 2);
  }
  expect(preso).toBe(true);
});
