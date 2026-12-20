/** Le battaglie di fine anno delle persone, fra loro e col computer: la chiusura si ferma, si combatte sul campo, e l'anno si chiude con quell'esito. */
import { describe, expect, it } from 'vitest';
import { Mulberry32 } from '../../domain/rng';
import { Game } from '../../domain/turn';
import { GAME_OPTIONS, type EsitoScontro, type GameState } from '../../domain/types';
import { rules as spade, type SpadeState } from '../../expansions/spade-castelli/rules';
import { Partita, type Salvata } from '../partita';

const ext = (st: GameState) => st.ext as SpadeState;
interface Marcia { da: number; a: number; n?: number }
/** Tre persone (e qualche computer), ognuna col suo esercito, e le marce che arrivano quest'anno. */
function partita(marce: Marcia[], animate = true, altri = 0): Partita {
  const p = Partita.crea({
    players: Array.from({ length: 3 + altri }, (_, i) => ({ name: `s${i}`, gender: 1 as const, ...(i < 3 ? {} : { bot: 'medio' as const }) })),
    options: { ...GAME_OPTIONS, condotte: true, felloni: true, ...(animate ? { battaglieAnimate: true } : {}) }, expansion: 'spade-castelli', taratura: {},
  }, 11);
  const st = ext(p.stato);
  p.stato.players.forEach((x, i) => { x.scudi = 20_000; x.grano = 60_000; x.servi = 2000; st.soldati[i] = 300; });
  st.campagne = marce.map(m => ({ owner: m.da, target: m.a, n: m.n ?? 400, cat: 0, goal: 'bottino' as const, q: p.stato.q, arrive: p.stato.q }));
  return p;
}
const fermi = (p: Partita) => new Map(p.umani.map(i => {
  const s = p.copiaDi(i);
  s.phase = { kind: 'investimenti' };
  return [i, s] as [number, GameState];
}));
const esito = (p: Partita, x: Partial<EsitoScontro> = {}, k = 0): EsitoScontro => {
  const { attacker, target, round } = p.battaglie[k].scontro;
  return { attacker, target, round, win: true, attackerLost: 50, defenderLost: 120, serviLost: 30, catLost: 0, scudi: 1234, grano: 567, brecce: 0, mercati: 0, opifici: 0, restauro: 0, campi: 0, ...x };
};
/** Come dopo un sonno della stanza. */
const ripresa = (p: Partita) => Partita.riprendi(JSON.parse(JSON.stringify(p.s)) as Salvata);

describe('battaglie delle persone', () => {
  it("l'anno si ferma, e si chiude con l'esito del campo", () => {
    let p = partita([{ da: 0, a: 1 }]);
    const q = p.stato.q;
    p.chiudi(fermi(p));
    expect(p.stato.q).toBe(q);
    expect(p.battaglie[0]).toMatchObject({ att: 0, dif: 1, scontro: { attacker: 0, target: 1, round: 1, n: 400, difensori: 300 } });
    p = ripresa(p);
    const { id } = p.battaglie[0];
    // nessuno può più consegnare l'anno, né portare l'esito di una battaglia che non è la sua, o che non sta in piedi
    expect(p.accetta(0, p.copiaDi(0))).toBe(false);
    expect(p.combattuto(id, 2, esito(p))).toBe(false);
    expect(p.combattuto('altra', 0, esito(p))).toBe(false);
    expect(p.combattuto(id, 0, esito(p, { scudi: NaN }))).toBe(false);
    expect(p.stato.q).toBe(q);
    expect(p.combattuto(id, 1, esito(p))).toBe(true);
    expect(p.stato.q).toBe(q + 1);
    expect(p.battaglie).toEqual([]);
    expect(p.s.chiusura).toBeUndefined();
    expect(ext(p.stato).esitiAnimati).toBeUndefined();
    expect(ext(p.stato).wars).toHaveLength(1);
    expect(ext(p.stato).wars[0]).toMatchObject({ attacker: 0, defender: 1, win: true, attackerLost: 50, defenderLost: 120, serviLost: 30, scudi: 1234, grano: 567 });
    expect(p.umani).toEqual([0, 1, 2]);
  });

  it('due battaglie nello stesso anno si combattono in fila, e la seconda trova i morti della prima', () => {
    const p = partita([{ da: 0, a: 1 }, { da: 2, a: 1 }]);
    p.chiudi(fermi(p));
    const prima = p.battaglie[0];
    expect(prima).toMatchObject({ att: 0, dif: 1 });
    p.combattuto(prima.id, 0, esito(p));
    const seconda = p.battaglie[0];
    expect(seconda).toMatchObject({ att: 2, dif: 1, scontro: { difensori: 180 } });
    expect(seconda.scontro.scudi).toBe(prima.scontro.scudi - 1234);
    const q = p.stato.q;
    p.combattuto(seconda.id, 2, esito(p, { win: false }));
    expect(p.stato.q).toBe(q + 1);
    expect(ext(p.stato).wars.map(w => [w.attacker, w.win])).toEqual([[0, true], [2, false]]);
  });

  it('lasciata ai capitani, la decidono i dadi', () => {
    const p = partita([{ da: 0, a: 1 }, { da: 1, a: 2 }]), q = p.stato.q;
    p.chiudi(fermi(p));
    expect(p.aiDadi(p.battaglie[0].id)).toBe(true);
    expect(p.battaglie[0]).toMatchObject({ att: 1, dif: 2 });
    p.aiDadi(p.battaglie[0].id);
    expect(p.stato.q).toBe(q + 1);
    expect(ext(p.stato).wars).toHaveLength(2);
  });

  it('le condizioni della resa le porta chi assale', () => {
    const p = partita([{ da: 0, a: 1 }]), resa = { resa: { in: 'scudi' as const, qty: 700, valore: 700 } };
    p.chiudi(fermi(p));
    const { id } = p.battaglie[0];
    expect(p.combattuto(id, 1, esito(p, resa))).toBe(false);
    expect(p.combattuto(id, 0, esito(p, resa))).toBe(true);
    expect(ext(p.stato).wars[0].resa).toMatchObject({ in: 'scudi', qty: 700 });
  });

  it('senza le battaglie animate, o fra i computer, non ci si ferma', () => {
    for (const p of [partita([{ da: 0, a: 1 }, { da: 0, a: 3 }], false, 1), partita([{ da: 3, a: 4 }], true, 2)]) {
      const q = p.stato.q;
      p.chiudi(fermi(p));
      expect(p.stato.q).toBe(q + 1);
      expect(ext(p.stato).wars.length).toBeGreaterThan(0);
    }
  });

  it('contro il computer la persona combatte da sola, in attacco e in difesa', () => {
    const p = partita([{ da: 0, a: 3 }, { da: 3, a: 1, n: 900 }], true, 1), q = p.stato.q;
    p.chiudi(fermi(p));
    // il signore 3 è in tutte e due: si combattono in fila
    expect(p.battaglie).toHaveLength(1);
    expect(p.battaglie[0]).toMatchObject({ att: 0, scontro: { attacker: 0, target: 3 } });
    expect(p.battaglie[0].dif).toBeUndefined();
    expect(p.combattuto(p.battaglie[0].id, 1, esito(p))).toBe(false);
    expect(p.combattuto(p.battaglie[0].id, 0, esito(p))).toBe(true);
    expect(p.battaglie[0]).toMatchObject({ dif: 1, scontro: { attacker: 3, target: 1 } });
    expect(p.battaglie[0].att).toBeUndefined();
    // chi difende contro il computer può arrendersi, e le condizioni le porta lui
    expect(p.combattuto(p.battaglie[0].id, 1, esito(p, { resa: { in: 'scudi', qty: 700, valore: 700 } }))).toBe(true);
    expect(p.stato.q).toBe(q + 1);
    const w = ext(p.stato).wars;
    expect(w.find(x => x.attacker === 0)).toMatchObject({ defender: 3, win: true, attackerLost: 50, scudi: 1234 });
    expect(w.find(x => x.attacker === 3)?.resa).toMatchObject({ in: 'scudi', qty: 700 });
  });

  it('le battaglie senza signori in comune si combattono insieme, e finiscono in qualunque ordine', () => {
    let p = partita([{ da: 0, a: 3 }, { da: 1, a: 4 }, { da: 5, a: 2, n: 900 }, { da: 5, a: 0, n: 900 }], true, 3);
    const q = p.stato.q;
    p.chiudi(fermi(p));
    expect(p.battaglie.map(x => [x.att, x.dif])).toEqual([[0, undefined], [1, undefined], [undefined, 2]]);
    const [prima, seconda, terza] = structuredClone(p.battaglie);
    expect(p.combattuto(terza.id, 2, esito(p, {}, 2))).toBe(true);
    // la quarta aspetta anche il signore 0, che sta ancora combattendo
    expect(p.battaglie).toEqual([prima, seconda]);
    p = ripresa(p);
    expect(p.aiDadi(seconda.id)).toBe(true);
    expect(p.battaglie).toEqual([prima]);
    expect(p.combattuto(prima.id, 0, esito(p))).toBe(true);
    expect(p.battaglie).toHaveLength(1);
    expect(p.battaglie[0]).toMatchObject({ dif: 0, scontro: { attacker: 5 } });
    p.combattuto(p.battaglie[0].id, 0, esito(p, { win: false }));
    expect(p.stato.q).toBe(q + 1);
    expect(ext(p.stato).wars.filter(x => x.attackerLost === 50)).toHaveLength(3);
  });

  it("l'alleato di un signore del computer guida l'assalto", () => {
    const p = partita([{ da: 3, a: 1 }, { da: 0, a: 1 }], true, 1);
    ext(p.stato).alleanze = [{ a: 0, b: 3, q: p.stato.q }] as never;
    p.chiudi(fermi(p));
    expect(p.battaglie[0]).toMatchObject({ att: 0, dif: 1 });
    expect(new Game(p.statoBattaglia!, new Mulberry32(0), spade).state.players).toHaveLength(4);
  });
});
