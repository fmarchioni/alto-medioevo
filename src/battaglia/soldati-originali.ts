/**
 * L'opzione "Soldati originali": le unità sul campo, gli omini della città, torri, mura, bandiere ed edifici della città (case, chiesa,
 * mulino...) disegnati da noi (tools/originali) al posto di quelli di Age of Empires II. Una scelta sola per tutti.
 * Accesa di suo (dalla 1.61.0): si sceglie a inizio partita, sotto i cheats; ?sprite=originali nell'indirizzo la accende e ?sprite=aoe
 * la spegne, e la scelta resta. Cambia solo il disegno.
 * La grafica di AoE non va su GitHub né nel gioco pubblicato: sta in aoe-locale/ e la serve solo il server di sviluppo (vite.config.ts).
 * Fuori da lì la scelta non c'è e la serie è sempre quella originale (aoeDisponibile).
 */
const CHIAVE = 'alto-medioevo/soldati';
let scelta: boolean | undefined;

/** C'è la grafica di Age of Empires? Solo col server di sviluppo (npm run dev), che la prende da aoe-locale/. */
export const aoeDisponibile = (): boolean => !!(import.meta as { env?: { DEV?: boolean } }).env?.DEV;

export function soldatiOriginali(): boolean {
  if (typeof localStorage === 'undefined' || typeof location === 'undefined') return false;
  if (!aoeDisponibile()) return true;
  if (scelta === undefined) {
    const q = new URLSearchParams(location.search).get('sprite');
    if (q === 'originali' || q === 'aoe') scegliSoldati(q === 'originali');
    else scelta = localStorage.getItem(CHIAVE) !== 'aoe';
  }
  return !!scelta;
}
export function scegliSoldati(originali: boolean): void {
  scelta = originali;
  localStorage.setItem(CHIAVE, originali ? 'originali' : 'aoe');
}
