// Generato da tools/originali/generaCitta.ts: non modificare a mano.
/** Ingrandimento al disegno, uguale per tutti: il contadino è alto quanto quello di Age of Empires. */
export const ORIGINALI_SCALA = 2.429;
/**
 * Gli omini originali (public/sprites/persone48-originali/<sprite>.png). `base`: px fra il punto a terra e il fondo della cella;
 * `passo`: tessere per passo, per chi col passo del gioco scivolerebbe.
 */
export const ATLANTI_ORIGINALI: Readonly<Record<string, { base: number; passo?: number }>> = {
  contadino: { base: 9 },
  contadina: { base: 8 },
  servo: { base: 9 },
  boscaiolo: { base: 9 },
  'boscaiolo-vuoto': { base: 9 },
  'boscaiolo-ascia': { base: 9 },
  'contadino-campo': { base: 19 },
  'contadina-campo': { base: 14 },
  portatrice: { base: 8 },
  soldato: { base: 9 },
  'mercante-asino': { base: 18, passo: 0.32 },
  carretto: { base: 29, passo: 0.45 },
  'carretto-vuoto': { base: 29, passo: 0.45 },
  brigante: { base: 9 },
  monaco: { base: 11 },
  signore: { base: 8 },
  dama: { base: 7 },
  cavaliere: { base: 17, passo: 0.46 },
  'cavaliere-pesante': { base: 17, passo: 0.46 },
  franco: { base: 9 },
  longobardo: { base: 9 },
  bizantino: { base: 9 },
  saraceno: { base: 9 },
  ungaro: { base: 17 },
  fante: { base: 9 },
  arciere: { base: 9 },
  'trabucco-carro': { base: 25, passo: 0.42 },
};
