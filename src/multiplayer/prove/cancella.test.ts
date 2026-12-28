/**
 * 2026-12-28: la stanza si cancella dal pulsante dell'elenco (Stanza, op 'cancella'): la partita va via dalla memoria
 * durevole, la sveglia dei due mesi si spegne, e la stanza non risponde più.
 */
import { describe, expect, it } from 'vitest';
import { Stanza } from '../stanza';
import { VERSION } from '../../version';
import { GAME_OPTIONS } from '../../domain/types';

function memoria() {
  const m = new Map<string, unknown>();
  let sveglia: number | null = null;
  const storage = {
    get: async <T>(k: string) => m.get(k) as T | undefined,
    put: async (v: Record<string, unknown>) => { for (const [k, x] of Object.entries(v)) m.set(k, x); },
    delete: async (k: string[]) => k.filter(x => m.delete(x)).length,
    deleteAll: async () => { m.clear(); },
    setAlarm: async (t: number) => { sveglia = t; },
    deleteAlarm: async () => { sveglia = null; },
  };
  return { m, storage, sveglia: () => sveglia };
}

const chiedi = (s: Stanza, op: string, corpo?: unknown) => s.fetch(new Request(`https://stanza/abcde/${op}`, {
  method: corpo === undefined ? 'GET' : 'POST', headers: { 'x-versione': VERSION }, ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
}));

describe('cancellare una stanza', () => {
  it('la partita sparisce, la sveglia si spegne, e la stanza non risponde più', async () => {
    const mem = memoria(), s = new Stanza({ storage: mem.storage, acceptWebSocket: () => {}, getWebSockets: () => [] } as never);
    const nuova = { players: [{ name: 'Ada', gender: 2 }, { name: 'b', gender: 1, bot: 'medio' }], options: { ...GAME_OPTIONS }, expansion: null, taratura: {} };
    expect((await chiedi(s, 'crea', nuova)).status).toBe(200);
    expect(mem.m.has('partita')).toBe(true);
    expect(mem.sveglia()).not.toBeNull();
    expect((await chiedi(s, 'cancella')).status).toBe(405);
    expect((await chiedi(s, 'cancella', {})).status).toBe(200);
    expect(mem.m.size).toBe(0);
    expect(mem.sveglia()).toBeNull();
    expect((await chiedi(s, 'info')).status).toBe(404);
    // una stanza che non c'è più si cancella lo stesso (la sua voce resta nell'elenco)
    expect((await chiedi(s, 'cancella', {})).status).toBe(200);
  });
});
