// Generato da tools/originali/generaEdifici.ts: non modificare a mano.
import type { CasaAoe } from './case-aoe';
import type { EdificioAoe } from './edifici-aoe';
/** px di mondo per px dei disegni originali (16 px per metro come torri e mura, per 0.85) */
export const MONDO_ORIGINALI = 0.3778;
/**
 * Gli edifici animati o fuori dallo strato statico, disegnati da noi (public/sprites/edifici-originali/<nome>.png): come quelli di
 * edifici-aoe.ts, con `mondo` al posto della scala degli omini di AoE.
 */
export const EDIFICI_ORIGINALI: Readonly<Record<string, EdificioAoe>> = {
  mulino: { n: 45, cols: 9, cw: 300, ch: 293, ax: 213, ay: 253, durata: 6, scala: 1, mondo: MONDO_ORIGINALI },
  chiesa: { n: 1, cols: 1, cw: 324, ch: 401, ax: 159, ay: 334, durata: 1, scala: 1, mondo: MONDO_ORIGINALI, porta: [0.98, 1.78] },
  cattedrale: { n: 1, cols: 1, cw: 370, ch: 494, ax: 181, ay: 419, durata: 1, scala: 1, mondo: MONDO_ORIGINALI, porta: [0.78, 1.62] },
  lazzaretto: { n: 1, cols: 1, cw: 265, ch: 254, ax: 143, ay: 190, durata: 1, scala: 1, mondo: MONDO_ORIGINALI },
  'sfollati-1': { n: 1, cols: 1, cw: 306, ch: 190, ax: 152, ay: 106, durata: 1, scala: 1, mondo: MONDO_ORIGINALI },
  'sfollati-2': { n: 1, cols: 1, cw: 278, ch: 170, ax: 152, ay: 92, durata: 1, scala: 1, mondo: MONDO_ORIGINALI },
  barca: { n: 1, cols: 1, cw: 100, ch: 153, ax: 50, ay: 135, durata: 1, scala: 1, mondo: MONDO_ORIGINALI },
  reliquia: { n: 1, cols: 1, cw: 57, ch: 72, ax: 37, ay: 57, durata: 1, scala: 1, mondo: MONDO_ORIGINALI },
};
/** Le case disegnate da noi: w × h px, il punto a terra in (hx, hy); la porta sta sulla faccia davanti a destra. */
export const CASE_ORIGINALI: readonly CasaAoe[] = [
  { nome: 'casa-1', w: 246, h: 200, hx: 139, hy: 137 },
  { nome: 'casa-2', w: 253, h: 227, hx: 148, hy: 169 },
  { nome: 'casa-3', w: 266, h: 181, hx: 147, hy: 127 },
  { nome: 'casa-4', w: 238, h: 196, hx: 130, hy: 144 },
  { nome: 'casa-5', w: 211, h: 233, hx: 122, hy: 188 },
  { nome: 'casa-6', w: 237, h: 197, hx: 133, hy: 144 },
  { nome: 'casa-7', w: 234, h: 211, hx: 129, hy: 158 },
  { nome: 'casa-8', w: 232, h: 186, hx: 121, hy: 121 },
  { nome: 'casa-9', w: 225, h: 228, hx: 120, hy: 160 },
];
