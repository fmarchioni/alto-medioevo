/** La base del gioco (vite: '/' in sviluppo, './' nel pacchetto) e dove stanno i file della battaglia (public/battaglia). */
export const BASE: string = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
export const BATTAGLIA = `${BASE}battaglia/`;
