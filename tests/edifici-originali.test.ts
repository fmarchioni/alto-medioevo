import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CASE_AOE } from '../src/ui/citta/case-aoe';
import { EDIFICI_AOE } from '../src/ui/citta/edifici-aoe';
import { CASE_ORIGINALI, EDIFICI_ORIGINALI } from '../src/ui/citta/edifici-originali';

/** larghezza e altezza di un PNG, lette dall'intestazione */
const misura = (file: string) => { const png = readFileSync(file); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };

describe('edifici di città originali', () => {
  it('ci sono tutti quelli di Age of Empires, con gli stessi nomi', () => {
    expect(Object.keys(EDIFICI_ORIGINALI).sort()).toEqual(Object.keys(EDIFICI_AOE).sort());
    expect(CASE_ORIGINALI.map(c => c.nome)).toEqual(CASE_AOE.map(c => c.nome));
  });

  it('il mulino gira come quello di prima, e chiesa e cattedrale hanno la porta dove la cerca la gente', () => {
    const [nostro, suo] = [EDIFICI_ORIGINALI.mulino, EDIFICI_AOE.mulino];
    expect([nostro.n, nostro.durata]).toEqual([suo.n, suo.durata]);
    for (const n of ['chiesa', 'cattedrale']) expect(EDIFICI_ORIGINALI[n].porta, n).toEqual(EDIFICI_AOE[n].porta);
  });

  it('i disegni sono grandi quanto dice il manifesto, col punto a terra dentro la cella', () => {
    for (const [nome, e] of Object.entries(EDIFICI_ORIGINALI)) {
      expect(misura(`public/sprites/edifici-originali/${nome}.png`), nome).toEqual([e.cols * e.cw, Math.ceil(e.n / e.cols) * e.ch]);
      expect(e.mondo, nome).toBeGreaterThan(0);
      expect(e.ax > 0 && e.ax < e.cw && e.ay > 0 && e.ay < e.ch, nome).toBe(true);
    }
    for (const c of CASE_ORIGINALI) expect(misura(`public/sprites/edifici-originali/${c.nome}.png`), c.nome).toEqual([c.w, c.h]);
  });

  it("l'orlo dei disegni è trasparente: niente bordi che stacchino dal prato", () => {
    for (const nome of [...Object.keys(EDIFICI_ORIGINALI), ...CASE_ORIGINALI.map(c => c.nome)]) {
      const png = readFileSync(`public/sprites/edifici-originali/${nome}.png`);
      // RGBA a 8 bit (colore 6): l'ombra a terra sfuma, la tavolozza le farebbe gli scalini
      expect([png[24], png[25]], nome).toEqual([8, 6]);
    }
  });
});
