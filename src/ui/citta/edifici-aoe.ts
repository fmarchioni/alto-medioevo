// Generato da tools/edifici-citta-aoe.mjs: non modificare a mano.
/**
 * Edifici animati presi da Age of Empires II (public/sprites/edifici-aoe/<nome>.png): n fotogrammi in righe di cols celle cw × ch,
 * il punto a terra in (ax, ay), un giro dell'animazione in durata secondi. Px di AoE, come gli omini di atlanti-aoe.ts; scala
 * rispetto alla loro.
 */
export interface EdificioAoe { n: number; cols: number; cw: number; ch: number; ax: number; ay: number; durata: number; scala: number }
export const EDIFICI_AOE: Readonly<Record<string, EdificioAoe>> = {
  mulino: { n: 45, cols: 9, cw: 213, ch: 228, ax: 118, ay: 177, durata: 6, scala: 0.7 },
};
