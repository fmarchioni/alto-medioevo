// Generato da tools/edifici-citta-aoe.mjs: non modificare a mano.
/**
 * Edifici animati presi da Age of Empires II (public/sprites/edifici-aoe/<nome>.png): n fotogrammi in righe di cols celle cw × ch,
 * il punto a terra in (ax, ay), un giro dell'animazione in durata secondi. Px di AoE, come gli omini di atlanti-aoe.ts; scala
 * rispetto alla loro; porta: dove si entra, in tessere dall'angolo del lotto; mondo: px di mondo per px, al posto della scala (gli originali).
 */
export interface EdificioAoe { n: number; cols: number; cw: number; ch: number; ax: number; ay: number; durata: number; scala: number; porta?: [number, number]; mondo?: number }
export const EDIFICI_AOE: Readonly<Record<string, EdificioAoe>> = {
  mulino: { n: 45, cols: 9, cw: 213, ch: 228, ax: 118, ay: 177, durata: 6, scala: 0.7 },
  reliquia: { n: 1, cols: 1, cw: 24, ch: 48, ax: 12, ay: 39, durata: 1, scala: 1 },
  barca: { n: 1, cols: 1, cw: 60, ch: 74, ax: 33, ay: 60, durata: 1, scala: 1 },
  chiesa: { n: 1, cols: 1, cw: 277, ch: 360, ax: 141, ay: 291, durata: 1, scala: 0.58, porta: [0.98, 1.78] },
  lazzaretto: { n: 1, cols: 1, cw: 287, ch: 360, ax: 137, ay: 267, durata: 1, scala: 0.7 },
  'sfollati-1': { n: 1, cols: 1, cw: 359, ch: 285, ax: 126, ay: 167, durata: 1, scala: 0.55 },
  'sfollati-2': { n: 1, cols: 1, cw: 398, ch: 282, ax: 240, ay: 137, durata: 1, scala: 0.55 },
  cattedrale: { n: 1, cols: 1, cw: 468, ch: 596, ax: 226, ay: 482, durata: 1, scala: 0.42, porta: [0.78, 1.62] },
};
