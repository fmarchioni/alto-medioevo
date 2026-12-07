/**
 * Inizio mite (opzione `inizioMite`): la soglia dei primi anni, in un modulo senza dipendenze
 * (events.ts e fatti.ts la usano entrambi, e fra loro ci sarebbe un ciclo di import).
 */
import type { Options } from './types';

export const INIZIO_MITE_ANNI = 3;
/** Nei primi INIZIO_MITE_ANNI anni la sorte non porta imprevisti né fatti solo avversi (restano i buoni e quelli con una scelta). */
export const sorteMite = (o: Options, q: number) => !!o.inizioMite && q < INIZIO_MITE_ANNI;
