import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ATLANTE_COLONNE, ATLANTE_RIGHE } from '../src/ui/citta/atlanti';
import { ATLANTI_AOE } from '../src/ui/citta/atlanti-aoe';
import { ATLANTI_ORIGINALI } from '../src/ui/citta/atlanti-originali';

describe('omini originali della città', () => {
  it('ce n\'è uno per ogni omino di Age of Empires', () => {
    expect(Object.keys(ATLANTI_ORIGINALI).sort()).toEqual([...ATLANTI_AOE].sort());
  });

  it('ogni atlante c\'è e si divide in 6 fotogrammi per 8 direzioni', () => {
    for (const [nome, { base }] of Object.entries(ATLANTI_ORIGINALI)) {
      const file = `public/sprites/persone48-originali/${nome}.png`;
      expect(existsSync(file), nome).toBe(true);
      const png = readFileSync(file), w = png.readUInt32BE(16), h = png.readUInt32BE(20);
      expect([w % ATLANTE_COLONNE, h % ATLANTE_RIGHE], nome).toEqual([0, 0]);
      expect(base, nome).toBeLessThan(h / ATLANTE_RIGHE / 2);
    }
  });
});
