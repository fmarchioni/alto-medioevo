import { describe, expect, it } from 'vitest';
import { Mulberry32 } from '../../domain/rng';
import { Game } from '../../domain/turn';
import { GAME_OPTIONS, type GameState, type Options } from '../../domain/types';
import { Partita, type Nuova, type Salvata } from '../partita';

const base: Options = { ...GAME_OPTIONS, fatti: 'normale' };
const nuova = (umani: number, altri: number, expansion: string | null, dinastia = false): Nuova => ({
  players: Array.from({ length: umani + altri }, (_, i) => ({ name: `s${i}`, gender: i % 2 ? 6 as const : 1 as const, ...(i < umani ? {} : { bot: 'medio' as const }) })),
  options: dinastia ? { ...base, dinastia: true } : base, expansion, taratura: {},
});
const MODI: [string, Nuova][] = [['regno', nuova(3, 1, null)], ['mercanti', nuova(3, 1, 'vie-mercanti')], ['spade', nuova(3, 1, 'spade-castelli')], ['dinastia', nuova(3, 2, 'vocazioni', true)]];
/** Come la stanza: tra un passo e l'altro tutto passa per il JSON. */
const posa = (p: Partita) => Partita.riprendi(JSON.parse(JSON.stringify(p.s)) as Salvata);

describe('la partita comune', () => {
  for (const [nome, n] of MODI) it(`${nome}: partite intere con tre persone, fino alla fine`, () => {
    let anni = 0;
    for (let seme = 1; seme <= 4; seme++) {
      let p = Partita.crea(n, seme);
      for (let k = 0; k < 70 && !p.finita; k++) {
        const q = p.stato.q, consegne = new Map<number, GameState>();
        // le persone giocano (qui: il computer al posto loro) e consegnano; una su sette non c'è, e la sostituisce la stanza
        for (const i of p.umani) if ((i + q) % 7) {
          const s = p.giocaComputer(i);
          expect(p.accetta(i, s)).toBe(true);
          expect(s.players[i].bot).toBeUndefined();
          consegne.set(i, s);
        }
        p.chiudi(consegne);
        p = posa(p);
        anni++;
        expect(p.finita || p.stato.q === q + 1).toBe(true);
        expect(JSON.stringify(p.stato)).not.toContain(':NaN');
        const inGioco = p.stato.players.filter(x => x.caduto === undefined).map(x => x.feudo);
        expect(new Set(inGioco).size, 'una città per signore').toBe(inGioco.length);
      }
      expect(p.finita).toBe(true);
    }
    expect(anni).toBeGreaterThan(40);
  }, 120_000);

  it('una consegna vecchia, o di un altro, non vale', () => {
    const p = Partita.crea(nuova(2, 1, null), 3), s = p.giocaComputer(0);
    expect(p.accetta(1, s)).toBe(false);
    expect(p.accetta(0, { ...s, q: 5 })).toBe(false);
    p.chiudi(new Map([[0, s]]));
    expect(p.accetta(0, s)).toBe(false);
  });

  it('il turno di una persona si ferma quando ha finito: nessun altro gioca sul suo PC', () => {
    const p = Partita.crea(nuova(2, 2, 'spade-castelli'), 5), s = p.copiaDi(1), g = new Game(s, new Mulberry32(1), null);
    g.insieme = 'copia';
    g.state.phase = { kind: 'arresto' };
    g.continueAfterArrest();
    expect(g.finito).toBe(true);
    expect(g.state.q).toBe(0);
    expect(g.state.current).toBe(1);
  });

  it('al più tre persone, almeno due signori', () => {
    expect(() => Partita.crea(nuova(4, 0, null), 1)).toThrow('persone');
    expect(() => Partita.crea(nuova(1, 0, null), 1)).toThrow('due signori');
  });
});
