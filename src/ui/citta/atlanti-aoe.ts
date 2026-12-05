// Generato da tools/estrai-aoe.mjs: non modificare a mano.
/** Omini con l'atlante preso da Age of Empires II (public/sprites/persone48-aoe/<sprite>.png). */
export const ATLANTI_AOE: ReadonlySet<string> = new Set(["contadino","contadina","soldato","mercante-asino","carretto","carretto-vuoto","brigante","monaco","signore","dama","cavaliere","cavaliere-pesante","franco","longobardo","bizantino","saraceno","ungaro"]);
/** Ingrandimento al disegno: per le persone lo stesso del villico di AoE, alto quanto il villico di prima; cavalli e carretti a parte. */
export const ATLANTE_AOE_SCALA: Readonly<Record<string, number>> = {
  contadino: 3.487,
  contadina: 3.487,
  soldato: 3.487,
  'mercante-asino': 3.487,
  carretto: 2.388,
  'carretto-vuoto': 2.388,
  brigante: 3.487,
  monaco: 3.487,
  signore: 3.487,
  dama: 3.487,
  cavaliere: 2.887,
  'cavaliere-pesante': 3.156,
  franco: 3.487,
  longobardo: 3.487,
  bizantino: 3.487,
  saraceno: 3.487,
  ungaro: 1.927,
};
/** Distanza fra il punto a terra e il fondo della cella, in px dell'atlante. */
export const ATLANTE_AOE_BASE: Readonly<Record<string, number>> = {
  contadino: 7,
  contadina: 7,
  soldato: 7,
  'mercante-asino': 15,
  carretto: 30,
  'carretto-vuoto': 30,
  brigante: 6,
  monaco: 10,
  signore: 7,
  dama: 11,
  cavaliere: 17,
  'cavaliere-pesante': 17,
  franco: 7,
  longobardo: 7,
  bizantino: 9,
  saraceno: 6,
  ungaro: 17,
};
