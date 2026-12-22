/**
 * I luoghi della veduta del reame (src/ui/veduta): latitudine e longitudine vere dei nove feudi, delle tre città che gravitano
 * attorno a ciascuno (src/domain/vicine.ts, VICINE_DATI: lì nome, vocazione e gente) e dei loro borghi. Servono solo a
 * mettere ogni abitato al suo posto sulla carta: le regole non le usano.
 */
export type Ruolo = 'commercio' | 'passo' | 'potere' | 'mare';

export interface Luogo { nome: string; lat: number; lon: number; ruolo?: Ruolo }

/** I nove feudi, nell'ordine del gioco (src/domain/geography.ts). */
export const FEUDI: readonly Luogo[] = [
  { nome: 'Torino', lat: 45.07, lon: 7.69 },
  { nome: 'Milano', lat: 45.46, lon: 9.19 },
  { nome: 'Verona', lat: 45.44, lon: 10.99 },
  { nome: 'Ravenna', lat: 44.42, lon: 12.2 },
  { nome: 'Roma', lat: 41.9, lon: 12.5 },
  { nome: 'Benevento', lat: 41.13, lon: 14.78 },
  { nome: 'Napoli', lat: 40.85, lon: 14.27 },
  { nome: 'Bari', lat: 41.12, lon: 16.87 },
  { nome: 'Palermo', lat: 38.12, lon: 13.36 },
];

/** Le tre città di ogni feudo, coi ruoli suggeriti in espansione-vista.md (dove ce n'è uno). */
export const VICINE: readonly (readonly Luogo[])[] = [
  [{ nome: 'Susa', lat: 45.14, lon: 7.05, ruolo: 'passo' }, { nome: 'Ivrea', lat: 45.47, lon: 7.88, ruolo: 'passo' }, { nome: 'Asti', lat: 44.9, lon: 8.21 }],
  [{ nome: 'Pavia', lat: 45.19, lon: 9.16, ruolo: 'potere' }, { nome: 'Como', lat: 45.81, lon: 9.09, ruolo: 'passo' }, { nome: 'Bergamo', lat: 45.7, lon: 9.67 }],
  [{ nome: 'Mantova', lat: 45.16, lon: 10.79 }, { nome: 'Trento', lat: 46.07, lon: 11.12, ruolo: 'passo' }, { nome: 'Vicenza', lat: 45.55, lon: 11.55 }],
  [{ nome: 'Comacchio', lat: 44.69, lon: 12.18, ruolo: 'commercio' }, { nome: 'Rimini', lat: 44.06, lon: 12.57, ruolo: 'mare' }, { nome: 'Bologna', lat: 44.49, lon: 11.34 }],
  [{ nome: 'Viterbo', lat: 42.42, lon: 12.1 }, { nome: 'Spoleto', lat: 42.73, lon: 12.74, ruolo: 'potere' }, { nome: 'Terracina', lat: 41.29, lon: 13.25 }],
  [{ nome: 'Salerno', lat: 40.68, lon: 14.77, ruolo: 'potere' }, { nome: 'Lucera', lat: 41.51, lon: 15.33 }, { nome: 'Conza', lat: 40.86, lon: 15.33 }],
  [{ nome: 'Capua', lat: 41.11, lon: 14.21, ruolo: 'potere' }, { nome: 'Amalfi', lat: 40.63, lon: 14.6, ruolo: 'commercio' }, { nome: 'Gaeta', lat: 41.21, lon: 13.57, ruolo: 'commercio' }],
  [{ nome: 'Trani', lat: 41.28, lon: 16.42 }, { nome: 'Brindisi', lat: 40.64, lon: 17.94, ruolo: 'commercio' }, { nome: 'Otranto', lat: 40.15, lon: 18.49, ruolo: 'mare' }],
  [{ nome: 'Trapani', lat: 38.02, lon: 12.51, ruolo: 'mare' }, { nome: 'Mazara del Vallo', lat: 37.65, lon: 12.59 }, { nome: 'Messina', lat: 38.19, lon: 15.55, ruolo: 'mare' }],
];

/** Distanza in km e direzione (est, nord: un vettore unitario) da `a` a `b`. */
export function rotta(a: Luogo, b: Luogo): { km: number; est: number; nord: number } {
  const kx = 111.32 * Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180)), ky = 110.57;
  const e = (b.lon - a.lon) * kx, n = (b.lat - a.lat) * ky, km = Math.hypot(e, n) || 1;
  return { km, est: e / km, nord: n / km };
}

/** Le tre città del feudo, dalla più vicina. */
export const vicineDi = (feudo: number): Luogo[] => [...VICINE[feudo]].sort((a, b) => rotta(FEUDI[feudo], a).km - rotta(FEUDI[feudo], b).km);

/**
 * I tre borghi di ogni feudo coi nomi veri (scelti dall'utente il 2026-12-22), nell'ordine dei borghi del gioco: piccolo, medio,
 * grande (BORGHI.abitanti in src/domain/borghi.ts). Termini Imerese, troppo lungo, è diventato Corleone. Avellino, borgo grande di
 * Benevento, non è più fra le sue città: al suo posto Conza, gastaldato longobardo dell'Irpinia.
 */
export const BORGHI_VERI: readonly (readonly Luogo[])[] = [
  [{ nome: 'Collegno', lat: 45.078, lon: 7.572 }, { nome: 'Testona', lat: 44.985, lon: 7.69 }, { nome: 'Rivoli', lat: 45.071, lon: 7.515 }],
  [{ nome: 'Vimercate', lat: 45.615, lon: 9.37 }, { nome: 'Castelseprio', lat: 45.725, lon: 8.86 }, { nome: 'Monza', lat: 45.584, lon: 9.274 }],
  [{ nome: 'Soave', lat: 45.42, lon: 11.246 }, { nome: 'Legnago', lat: 45.193, lon: 11.311 }, { nome: 'Peschiera', lat: 45.439, lon: 10.69 }],
  [{ nome: 'Cervia', lat: 44.262, lon: 12.35 }, { nome: 'Forlì', lat: 44.222, lon: 12.041 }, { nome: 'Faenza', lat: 44.286, lon: 11.883 }],
  [{ nome: 'Marino', lat: 41.77, lon: 12.66 }, { nome: 'Albano', lat: 41.73, lon: 12.66 }, { nome: 'Tuscolo', lat: 41.797, lon: 12.706 }],
  [{ nome: 'Montesarchio', lat: 41.063, lon: 14.64 }, { nome: "Sant'Agata de' Goti", lat: 41.089, lon: 14.503 }, { nome: 'Avellino', lat: 40.914, lon: 14.79 }],
  [{ nome: 'Acerra', lat: 40.946, lon: 14.372 }, { nome: 'Nola', lat: 40.926, lon: 14.528 }, { nome: 'Pozzuoli', lat: 40.823, lon: 14.122 }],
  [{ nome: 'Modugno', lat: 41.083, lon: 16.782 }, { nome: 'Giovinazzo', lat: 41.186, lon: 16.668 }, { nome: 'Bitonto', lat: 41.108, lon: 16.691 }],
  [{ nome: 'Carini', lat: 38.133, lon: 13.182 }, { nome: 'Cefalù', lat: 38.038, lon: 14.022 }, { nome: 'Corleone', lat: 37.813, lon: 13.302 }],
];

/**
 * I borghi delle città del ducato e del granducato (scelti il 2026-12-22): luoghi che c'erano già attorno al 900, nell'ordine
 * piccolo, medio, grande. Niente fondazioni più tarde (Troia è del 1019: al suo posto Bovino); Traetto è Minturno nel medioevo.
 */
export const BORGHI_VICINE: Readonly<Record<string, readonly [Luogo, Luogo, Luogo]>> = {
  Susa: [{ nome: 'Novalesa', lat: 45.19, lon: 7.01 }, { nome: 'Chiomonte', lat: 45.12, lon: 6.98 }, { nome: 'Avigliana', lat: 45.08, lon: 7.4 }],
  Ivrea: [{ nome: 'Settimo Vittone', lat: 45.55, lon: 7.83 }, { nome: 'Caluso', lat: 45.31, lon: 7.89 }, { nome: 'Chivasso', lat: 45.19, lon: 7.89 }],
  Asti: [{ nome: 'Annone', lat: 44.88, lon: 8.33 }, { nome: 'Canelli', lat: 44.72, lon: 8.29 }, { nome: 'Alba', lat: 44.7, lon: 8.03 }],
  Pavia: [{ nome: 'Corteolona', lat: 45.16, lon: 9.37 }, { nome: 'Casteggio', lat: 44.99, lon: 9.13 }, { nome: 'Lomello', lat: 45.12, lon: 8.79 }],
  Como: [{ nome: 'Mendrisio', lat: 45.87, lon: 8.98 }, { nome: 'Lecco', lat: 45.86, lon: 9.39 }, { nome: 'Cantù', lat: 45.74, lon: 9.13 }],
  Bergamo: [{ nome: 'Almenno', lat: 45.74, lon: 9.57 }, { nome: 'Calcinate', lat: 45.62, lon: 9.8 }, { nome: 'Martinengo', lat: 45.57, lon: 9.77 }],
  Mantova: [{ nome: 'Goito', lat: 45.25, lon: 10.67 }, { nome: 'Suzzara', lat: 44.99, lon: 10.75 }, { nome: 'Ostiglia', lat: 45.07, lon: 11.14 }],
  Trento: [{ nome: 'Egna', lat: 46.32, lon: 11.27 }, { nome: 'Arco', lat: 45.92, lon: 10.88 }, { nome: 'Pergine', lat: 46.06, lon: 11.24 }],
  Vicenza: [{ nome: 'Lonigo', lat: 45.39, lon: 11.39 }, { nome: 'Schio', lat: 45.71, lon: 11.36 }, { nome: 'Bassano', lat: 45.77, lon: 11.73 }],
  Comacchio: [{ nome: 'Pomposa', lat: 44.83, lon: 12.18 }, { nome: 'Argenta', lat: 44.61, lon: 11.84 }, { nome: 'Ferrara', lat: 44.84, lon: 11.62 }],
  Rimini: [{ nome: 'San Leo', lat: 43.9, lon: 12.34 }, { nome: 'San Marino', lat: 43.94, lon: 12.45 }, { nome: 'Santarcangelo', lat: 44.06, lon: 12.45 }],
  Bologna: [{ nome: 'Budrio', lat: 44.54, lon: 11.53 }, { nome: 'Nonantola', lat: 44.68, lon: 11.04 }, { nome: 'Imola', lat: 44.35, lon: 11.71 }],
  Viterbo: [{ nome: 'Sutri', lat: 42.25, lon: 12.22 }, { nome: 'Orte', lat: 42.46, lon: 12.39 }, { nome: 'Tuscania', lat: 42.42, lon: 11.87 }],
  Spoleto: [{ nome: 'Trevi', lat: 42.88, lon: 12.75 }, { nome: 'Norcia', lat: 42.79, lon: 13.09 }, { nome: 'Foligno', lat: 42.96, lon: 12.7 }],
  Terracina: [{ nome: 'Sezze', lat: 41.5, lon: 13.06 }, { nome: 'Priverno', lat: 41.47, lon: 13.19 }, { nome: 'Fondi', lat: 41.36, lon: 13.42 }],
  Salerno: [{ nome: 'Giffoni', lat: 40.72, lon: 14.94 }, { nome: 'Eboli', lat: 40.62, lon: 15.06 }, { nome: 'Nocera', lat: 40.75, lon: 14.64 }],
  Lucera: [{ nome: 'Ascoli Satriano', lat: 41.21, lon: 15.56 }, { nome: 'Bovino', lat: 41.25, lon: 15.34 }, { nome: 'Siponto', lat: 41.61, lon: 15.89 }],
  Conza: [{ nome: 'Nusco', lat: 40.89, lon: 15.09 }, { nome: 'Calitri', lat: 40.9, lon: 15.44 }, { nome: 'Bisaccia', lat: 41.01, lon: 15.38 }],
  Capua: [{ nome: 'Calvi', lat: 41.21, lon: 14.13 }, { nome: 'Caserta', lat: 41.13, lon: 14.36 }, { nome: 'Teano', lat: 41.25, lon: 14.07 }],
  Amalfi: [{ nome: 'Vietri', lat: 40.67, lon: 14.73 }, { nome: 'Positano', lat: 40.63, lon: 14.48 }, { nome: 'Ravello', lat: 40.65, lon: 14.61 }],
  Gaeta: [{ nome: 'Itri', lat: 41.29, lon: 13.53 }, { nome: 'Traetto', lat: 41.26, lon: 13.75 }, { nome: 'Formia', lat: 41.26, lon: 13.61 }],
  Trani: [{ nome: 'Bisceglie', lat: 41.24, lon: 16.5 }, { nome: 'Andria', lat: 41.23, lon: 16.29 }, { nome: 'Barletta', lat: 41.32, lon: 16.28 }],
  Brindisi: [{ nome: 'Mesagne', lat: 40.56, lon: 17.81 }, { nome: 'Ostuni', lat: 40.73, lon: 17.58 }, { nome: 'Oria', lat: 40.5, lon: 17.64 }],
  Otranto: [{ nome: 'Castro', lat: 40.0, lon: 18.43 }, { nome: 'Soleto', lat: 40.19, lon: 18.21 }, { nome: 'Gallipoli', lat: 40.06, lon: 17.98 }],
  Trapani: [{ nome: 'Salemi', lat: 37.82, lon: 12.8 }, { nome: 'Erice', lat: 38.04, lon: 12.59 }, { nome: 'Marsala', lat: 37.8, lon: 12.44 }],
  'Mazara del Vallo': [{ nome: 'Partanna', lat: 37.73, lon: 12.89 }, { nome: 'Castelvetrano', lat: 37.68, lon: 12.79 }, { nome: 'Sciacca', lat: 37.51, lon: 13.09 }],
  Messina: [{ nome: 'Rometta', lat: 38.17, lon: 15.41 }, { nome: 'Milazzo', lat: 38.22, lon: 15.24 }, { nome: 'Taormina', lat: 37.85, lon: 15.29 }],
};

/** Il luogo di una città vicina, dal nome (VICINE_DATI la chiama allo stesso modo). */
export const luogoVicina = (nome: string): Luogo | undefined => VICINE.flat().find(l => l.nome === nome);
