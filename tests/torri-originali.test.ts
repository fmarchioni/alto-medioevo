import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import AOE from '../src/battaglia/edifici.json';
import NOSTRE from '../src/battaglia/edifici-originali.json';
import { COLORI_FEUDO } from '../src/battaglia/grafica-aoe';
import { createPlayer } from '../src/domain/turn';
import { FEUDI } from '../src/domain/rank';
import { cityModel } from '../src/ui/citta/layout';

/** i pezzi che AoE non ha: i tratti di mura che si sbriciolano */
const SOLO_NOSTRI = ['crollo-ne', 'crollo-no'];

describe('torri, mura e bandiere originali', () => {
  it('hanno gli stessi fotogrammi di quelle di Age of Empires, crollo compreso', () => {
    // tutti i pezzi di AoE meno le macerie (sono l'ultimo fotogramma dei nostri crolli), più il crollo dei tratti
    expect(Object.keys(NOSTRE).sort()).toEqual([...Object.keys(AOE).filter(n => n !== 'macerie'), ...SOLO_NOSTRI].sort());
    for (const [nome, p] of Object.entries(NOSTRE)) expect(p.cols, nome).toBe(SOLO_NOSTRI.includes(nome) ? AOE.torre.cols : AOE[nome as keyof typeof AOE].cols);
  });

  it('il disegno e la maschera del colore sono larghi quanto dice il manifesto', () => {
    for (const [nome, p] of Object.entries(NOSTRE)) for (const coda of ['', '-squadra']) {
      const png = readFileSync(`public/battaglia/originali/edificio-${nome}${coda}.png`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], nome + coda).toEqual([p.cols * p.cw, p.ch]);
    }
  });

  it('la città sa di chi è, e ogni feudo ha il suo colore', () => {
    expect(COLORI_FEUDO).toHaveLength(FEUDI.length);
    FEUDI.forEach((_, i) => expect(cityModel(createPlayer({ name: 'x', gender: 1 }, i), { mura: 1 }).feudo).toBe(i));
  });
});
