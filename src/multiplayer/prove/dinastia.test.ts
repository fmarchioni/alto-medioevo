/** La Dinastia nella partita comune: quel che due persone fanno lo stesso anno sulla stessa famiglia, o sugli stessi soldati (contese.ts). */
import { describe, expect, it } from 'vitest';
import { personaOf } from '../../domain/famiglia';
import { Mulberry32 } from '../../domain/rng';
import { Game } from '../../domain/turn';
import { GAME_OPTIONS, type GameState } from '../../domain/types';
import { SPADE_ID, subExt, VIE_ID, type Vocazione } from '../../domain/vocazioni';
import type { SpadeState } from '../../expansions/spade-castelli/rules';
import type { MercantiState } from '../../expansions/vie-mercanti/rules';
import { penaltyOf } from '../../expansions/vie-mercanti/fiera';
import { shipContract, splitAnswer, splitOffer } from '../../expansions/vie-mercanti/rules';
import { con, rules as vocazioni } from '../../expansions/vocazioni/rules';
import { Partita } from '../partita';

const VOC: Vocazione[] = ['mercante', 'guerriero', 'guerriero'];
const partita = (seme = 7) => Partita.crea({
  players: VOC.map((vocazione, i) => ({ name: `s${i}`, gender: 1 as const, vocazione })),
  options: { ...GAME_OPTIONS, dinastia: true }, expansion: 'vocazioni', taratura: {},
}, seme);
/** La copia del signore `i`, con quel che fa nei dispendimenti. */
function anno(p: Partita, i: number, fa: (g: Game) => void = () => {}): [number, GameState] {
  const s = p.copiaDi(i), g = new Game(s, new Mulberry32(1), vocazioni);
  g.insieme = 'copia';
  s.phase = { kind: 'investimenti' };
  fa(g);
  return [i, s];
}
const si = (r: { ok: boolean; reason?: string }) => expect(r, r.reason).toMatchObject({ ok: true });
const spade = (s: GameState) => subExt<SpadeState>(s, SPADE_ID)!;
const vie = (s: GameState) => subExt<MercantiState>(s, VIE_ID)!;
const avvisi = (p: Partita, a: number) => p.avvisi.filter(x => x.a === a).map(x => x.testo).join(' ');

describe('la Dinastia, tutti insieme', () => {
  it('la stessa persona sposata in due copie: vale il matrimonio di chi viene prima, e la dote del secondo torna indietro', () => {
    // un figlio del signore 0 e una figlia del signore 1, cresciuti: 1 propone a 0 le loro nozze
    const prepara = () => {
      for (let seme = 1; seme < 50; seme++) {
        const p = partita(seme), d = p.stato.dinastia!, figli = (i: number) => d.persone!.filter(u => u.casa === i && u.genitore !== undefined);
        if (!figli(0).length || !figli(1).length) continue;
        const [x, y] = [figli(0)[0], figli(1)[0]];
        Object.assign(x, { gender: 1, nato: p.stato.q - 20 });
        Object.assign(y, { gender: 6, nato: p.stato.q - 20 });
        p.stato.players.forEach(u => { u.scudi = 50_000; });
        p.chiudi(new Map([anno(p, 0), anno(p, 1, g => si(g.proponiNozze(y.id, { k: 'casata', id: x.id }))), anno(p, 2)]));
        return { p, x: x.id, y: y.id, prop: p.stato.dinastia!.proposte!.find(z => z.mio === y.id)!.id };
      }
      throw new Error('nessuna partita con figli in tutte e due le casate');
    };
    // l'anno dopo 0 accetta, mentre 1 dà la stessa figlia alla nobiltà del luogo; e, per confronto, ciascuno da solo
    const gioca = (accetta: boolean, locale: boolean) => {
      const { p, x, y, prop } = prepara();
      p.chiudi(new Map([anno(p, 0, g => { if (accetta) si(g.rispondiNozze(prop, true)); }), anno(p, 1, g => { if (locale) si(g.proponiNozze(y, { k: 'locale' })); }), anno(p, 2)]));
      return { p, x, y };
    };
    const { p, x, y } = gioca(true, true), d = p.stato.dinastia!;
    const vivi = d.matrimoni!.filter(m => m.fine === undefined && (m.a === y || (m.con.k === 'casata' && m.con.id === y)));
    expect(vivi).toHaveLength(1);
    const conCasata = vivi[0].con.k === 'casata', solo = gioca(conCasata, !conCasata).p;
    // tutto come se l'altro matrimonio non ci fosse mai stato: scudi e prestigio
    expect(p.stato.players.map(u => u.scudi)).toEqual(solo.stato.players.map(u => u.scudi));
    expect(d.casate.map(c => c.lustro ?? 0)).toEqual(solo.stato.dinastia!.casate.map(c => c.lustro ?? 0));
    expect(avvisi(p, 1)).toMatch(/non si celebrano/);
    if (!conCasata) expect(avvisi(p, 0)).toMatch(new RegExp(`${personaOf(d, x).nome}.*non si celebrano`));
    expect(p.guasti).not.toContain('una persona sposata due volte');
  });

  it("la casata madre e il ramo si chiedono un prestito a vicenda lo stesso anno: ne parte uno, l'altro lo sa", () => {
    const p = partita(), d = p.stato.dinastia!;
    d.richiesteCasata = [];
    const chiede = (da: number, a: number) => (g: Game) => {
      const dd = g.state.dinastia!;
      (dd.richiesteCasata ??= []).push({ id: (dd.nextId = (dd.nextId ?? 0) + 1), da, a, bene: 'scudi', qty: 500, q: g.state.q });
    };
    p.chiudi(new Map([anno(p, 0, chiede(0, 1)), anno(p, 1, chiede(1, 0)), anno(p, 2)]));
    const r = p.stato.dinastia!.richiesteCasata!;
    expect(r).toHaveLength(1);
    expect(avvisi(p, 1 - r[0].da)).toMatch(/non è partita/);
  });

  it('il mercante ha un protettore solo: due patti nello stesso anno, ne vale uno, e la carta torna in mano', () => {
    const p = partita(), sp = spade(p.stato), q = p.stato.q;
    // il mercante 0 ha in mano il rilancio di 1, e una richiesta in attesa presso 2
    sp.cartaProtezione = [{ m: 0, p: 1, n: 100, quota: 300, anni: 5, dal: q }];
    sp.proposteProtezione = [{ from: 0, to: 2, n: 100, quota: 250, anni: 5, q }];
    p.chiudi(new Map([anno(p, 0), anno(p, 1), anno(p, 2)]));
    const firma = (s: GameState, m: number, pr: number) => {
      const x = spade(s);
      (x.protezioni ??= []).push({ m, p: pr, n: 100, quota: 250, firma: s.q, dal: s.q + 1, fino: s.q + 5 });
      x.cartaProtezione = (x.cartaProtezione ?? []).filter(c => c.m !== m);
      x.proposteProtezione = (x.proposteProtezione ?? []).filter(c => c.from !== m);
    };
    p.chiudi(new Map([anno(p, 0, g => firma(g.state, 0, 1)), anno(p, 1), anno(p, 2, g => firma(g.state, 0, 2))]));
    const x = spade(p.stato);
    expect(x.protezioni!.filter(c => c.m === 0)).toHaveLength(1);
    const perso = x.protezioni![0].p === 1 ? 2 : 1;
    expect(avvisi(p, perso)).toMatch(/non vale/);
    expect(avvisi(p, 0)).toMatch(/non vale/);
    if (perso === 1) expect(x.cartaProtezione?.some(c => c.m === 0 && c.p === 1)).toBe(true);
  });

  it('soldati tolti da due parti: la ritorsione parte con quelli che restano nel fortino, o non parte e rende la quota', () => {
    for (const resta of [0, 120]) {
      const p = partita(), sp = spade(p.stato), q = p.stato.q;
      sp.soldati[1] = 300;
      sp.protezioni = [{ m: 0, p: 1, n: 200, quota: 400, firma: q - 2, dal: q - 1, fino: q + 3 }];
      p.stato.players.forEach(s => { s.scudi = 10_000; });
      const scudi = p.stato.players.map(s => s.scudi);
      p.chiudi(new Map([
        // il protetto paga la ritorsione: 200 soldati del protettore marciano contro 2
        anno(p, 0, g => {
          const x = spade(g.state);
          x.soldati[1] -= 200;
          (x.campagne ??= []).push({ owner: 1, target: 2, n: 200, cat: 0, goal: 'bottino', q: g.state.q, arrive: g.state.q + 1, per: 0 });
          x.protezioni![0].ritorsione = g.state.q;
          g.state.players[0].scudi -= 400;
          g.state.players[1].scudi += 400;
        }),
        // intanto il protettore manda altrove tutti i suoi soldati, meno `resta`
        anno(p, 1, g => { spade(g.state).soldati[1] = resta; }),
        anno(p, 2),
      ]));
      const x = spade(p.stato), k = (x.campagne ?? []).find(c => c.per === 0);
      expect(x.soldati[1]).toBeGreaterThanOrEqual(0);
      expect(p.guasti).not.toContain('soldati sotto zero');
      if (resta) expect(k?.n).toBe(resta);
      else {
        expect(k).toBeUndefined();
        expect(p.stato.players[0].scudi).toBeGreaterThanOrEqual(scudi[0] - 1000);
        expect(avvisi(p, 0)).toMatch(/non parte/);
      }
    }
  });

  it("la divisione fra parenti: offerta un anno, accettata il seguente, e il termine per spedire si allunga", () => {
    const p = partita(), v = vie(p.stato), q = p.stato.q;
    const c = { id: 900, idx: 0, fascia: 0, good: 'vino', qty: 100, piazza: 'genova', base: 40, tempo: 1 } as unknown as MercantiState['impegni'][number]['c'];
    v.impegni.push({ id: 901, player: 0, c, price: 40, entro: q, divisibile: [1] });
    // 1 è un ramo cadetto di 0: sono parenti
    (p.stato.dinastia!.casate[1] as { ramo?: unknown }).ramo = { di: 0, dal: q - 1 };
    p.chiudi(new Map([anno(p, 0, g => si(con(g.state, VIE_ID, () => splitOffer(g, 901, 1)))), anno(p, 1), anno(p, 2)]));
    expect(vie(p.stato).divisioni).toHaveLength(1);
    expect(vie(p.stato).impegni.find(i => i.id === 901)!.entro).toBe(q + 2);
    p.chiudi(new Map([anno(p, 0), anno(p, 1, g => si(con(g.state, VIE_ID, () => splitAnswer(g, 901, true)))), anno(p, 2)]));
    const x = vie(p.stato), mezzi = x.impegni.filter(i => i.c.id === 900);
    expect(mezzi.map(i => [i.player, i.c.qty, i.entro])).toEqual([[0, 50, q + 2], [1, 50, q + 2]]);
    expect(x.divisioni ?? []).toHaveLength(0);
  });

  for (const stesso of [false, true]) it(`il vincitore spedisce la sua metà ${stesso ? "lo stesso anno in cui il parente accetta" : "prima della risposta"}: la penale gli torna`, () => {
    const p = partita(), v = vie(p.stato), q = p.stato.q;
    const c = { id: 900, idx: 0, fascia: 0, good: 'vino', qty: 100, piazza: 'genova', base: 40, tempo: 1 } as unknown as MercantiState['impegni'][number]['c'];
    v.impegni.push({ id: 901, player: 0, c, price: 40, entro: q, divisibile: [1] });
    v.cantine[0].vino = 50;
    (p.stato.dinastia!.casate[1] as { ramo?: unknown }).ramo = { di: 0, dal: q - 1 };
    const spedisce = (g: Game) => si(con(g.state, VIE_ID, () => shipContract(g, 901, 50)));
    const fama = v.prestigio[0] ?? 0;
    // l'offerta; senza risposta, il vincitore spedisce la sua metà (subito, o l'anno dopo insieme alla risposta)
    p.chiudi(new Map([anno(p, 0, g => { si(con(g.state, VIE_ID, () => splitOffer(g, 901, 1))); if (!stesso) spedisce(g); }), anno(p, 1), anno(p, 2)]));
    p.chiudi(new Map([anno(p, 0, g => { if (stesso) spedisce(g); }), anno(p, 1, g => si(con(g.state, VIE_ID, () => splitAnswer(g, 901, true)))), anno(p, 2)]));
    const x = vie(p.stato);
    expect(x.impegni.filter(i => i.c.id === 900).map(i => [i.player, i.c.qty])).toEqual([[0, 50], [1, 50]]);
    // la penale pagata per i 50 pezzi mancanti torna, e lo legge; il buon nome è quello di prima della spedizione
    const fatta = (vie(p.copiaDi(0)).inbox as { k: string; rimborso?: number }[]).find(d => d.k === 'divisioneFatta');
    expect(fatta?.rimborso).toBe(penaltyOf(x.impegni.find(i => i.id === 901)!, 50));
    expect(fatta!.rimborso).toBeGreaterThan(0);
    expect(x.prestigio[0] ?? 0).toBeCloseTo(fama, 1);
  });

  it("il parente accetta metà del contratto mentre il vincitore spedisce tutto: la carovana è partita, e la metà non c'è più", () => {
    const p = partita(), v = vie(p.stato), q = p.stato.q;
    const c = { id: 900, idx: 0, fascia: 0, good: 'vino', qty: 100, piazza: 'genova', base: 40, tempo: 2 } as unknown as MercantiState['impegni'][number]['c'];
    v.impegni.push({ id: 901, player: 0, c, price: 40, entro: q + 2 });
    v.divisioni = [{ impegno: 901, da: 0, a: 1, q: q - 1 }];
    p.chiudi(new Map([
      anno(p, 0, g => { const imp = vie(g.state).impegni.find(i => i.id === 901)!; imp.spedito = { q: g.state.q, qty: 100, arrive: g.state.q + 3, previsti: 1, perse: 0 }; }),
      anno(p, 1, g => {
        const x = vie(g.state), imp = x.impegni.find(i => i.id === 901)!;
        imp.c = { ...imp.c, qty: 50 };
        x.impegni.push({ id: x.nextId++, player: 1, c: { ...imp.c }, price: 40, entro: imp.entro });
        x.divisioni = [];
      }),
      anno(p, 2),
    ]));
    const x = vie(p.stato);
    expect(x.impegni.find(i => i.id === 901)!.c.qty).toBe(100);
    expect(x.impegni.filter(i => i.player === 1 && i.c.id === 900)).toHaveLength(0);
    expect(avvisi(p, 1)).toMatch(/aveva già spedito/);
  });
});
