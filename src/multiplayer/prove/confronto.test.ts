/**
 * Il gioco base non deve cambiare: partite intere fra computer, con lo stato di ogni anno ridotto a un'impronta, confrontate con quelle
 * registrate il 2026-12-20 alla versione 1.33.0, prima del multiplayer, e di nuovo il 2026-12-21 dopo i ritocchi d'equilibrio della
 * 1.36.1 (anni di magra, aiuto dei borghi, vedette), con le modifiche del multiplayer tolte, e la sera stessa per le regole nuove
 * (prezzo della triaca, abitanti dei borghi che contano gli uomini mandati e chiamati, condotte a tre rischi: la durata media
 * delle partite non è cambiata) (confronto.json).
 *   npx vitest run src/multiplayer          $env:CONFRONTO_REGISTRA=1 le registra da capo (solo quando il gioco base cambia apposta)
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { expect, it } from 'vitest';
import { playBotTurn } from '../../domain/bots';
import type { ExpansionRules } from '../../domain/expansion';
import { Mulberry32 } from '../../domain/rng';
import { Game } from '../../domain/turn';
import { GAME_OPTIONS, type BotLevel, type Options } from '../../domain/types';
import { rules as spade } from '../../expansions/spade-castelli/rules';
import { rules as mercanti } from '../../expansions/vie-mercanti/rules';
import { rules as vocazioni } from '../../expansions/vocazioni/rules';

const FILE = 'src/multiplayer/prove/confronto.json', ANNI = 70, SEMI = 8;
const base: Options = { ...GAME_OPTIONS, fatti: 'normale', citta: true, ere: true };
const SCENARI: Record<string, { options: Options; rules: ExpansionRules | null }> = {
  regno: { options: base, rules: null },
  'regno-mercanti': { options: base, rules: mercanti },
  'regno-spade': { options: base, rules: spade },
  dinastia: { options: { ...base, dinastia: true }, rules: null },
  'dinastia-vocazioni': { options: { ...base, dinastia: true }, rules: vocazioni },
};
const FORZE: BotLevel[] = ['facile', 'medio', 'difficile', 'medio'];

function partita(s: (typeof SCENARI)[string], seme: number): { anni: number; impronta: string } {
  const h = createHash('sha256');
  const g = Game.create(FORZE.map((_, i) => ({ name: `b${i}`, gender: i % 2 ? 6 as const : 1 as const, bot: FORZE[(i + seme) % 4] })), new Mulberry32(seme), structuredClone(s.options), s.rules);
  let visto = -1;
  for (let k = 0; k < ANNI * 12 && g.state.phase.kind !== 'fine' && g.state.q < ANNI; k++) {
    if (g.state.q !== visto) h.update(JSON.stringify(g.state));
    visto = g.state.q;
    playBotTurn(g);
  }
  return { anni: g.state.q, impronta: h.update(JSON.stringify(g.state)).digest('hex').slice(0, 24) };
}

const registrate = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) as Record<string, unknown> : {};
const nuove: Record<string, unknown> = {};
for (const [id, s] of Object.entries(SCENARI)) it(`${id}: le partite fra computer sono quelle di prima`, () => {
  nuove[id] = Array.from({ length: SEMI }, (_, i) => partita(s, i + 1));
  if (process.env.CONFRONTO_REGISTRA) fs.writeFileSync(FILE, JSON.stringify({ ...registrate, ...nuove }, null, 1) + '\n');
  else expect(nuove[id]).toEqual(registrate[id]);
}, 120_000);
