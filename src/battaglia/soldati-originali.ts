/**
 * L'opzione "Soldati originali": le unità sul campo, gli omini della città, le torri e le bandiere (edifici-aoe.ts) disegnati da noi (tools/originali) al posto di quelli
 * di Age of Empires II. Una scelta sola per tutti.
 * Accesa di suo (dalla 1.61.0): si sceglie a inizio partita, sotto i cheats; ?sprite=originali nell'indirizzo la accende e ?sprite=aoe
 * la spegne, e la scelta resta. Cambia solo il disegno.
 */
const CHIAVE = 'alto-medioevo/soldati';
let scelta: boolean | undefined;

export function soldatiOriginali(): boolean {
  if (typeof localStorage === 'undefined' || typeof location === 'undefined') return false;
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

/** Il pulsante sul campo, per confrontare le due serie anche durante la battaglia. */
export function pulsanteSoldati(dove: HTMLElement, ricarica: () => void): void {
  dove.appendChild(pulsante('b-soldati legno', 'Soldati e torri', ricarica));
}
/** Lo stesso nella città (ui/citta/index.ts). */
export const pulsanteOmini = (ricarica: () => void): HTMLButtonElement => pulsante('citta-omini', 'Omini e torri', ricarica);

function pulsante(classe: string, cosa: string, ricarica: () => void): HTMLButtonElement {
  const b = Object.assign(document.createElement('button'), { className: classe, type: 'button' });
  const scrivi = () => (b.textContent = `${cosa} originali: ${soldatiOriginali() ? "si'" : 'no'}`);
  b.addEventListener('click', e => {
    e.stopPropagation();
    scegliSoldati(!soldatiOriginali());
    ricarica();
    scrivi();
    // lo spazio è la pausa: non deve premere di nuovo il pulsante
    b.blur();
  });
  // la battaglia può averla cambiata nel frattempo
  b.addEventListener('pointerenter', scrivi);
  scrivi();
  return b;
}
