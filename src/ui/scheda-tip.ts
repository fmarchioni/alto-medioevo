/**
 * Le schede dei dispendimenti mostrano solo titolo, costo e quantità: la spiegazione
 * (`.build-effect`, nascosta dallo stile) compare in un riquadro di lato quando ci si
 * passa sopra o ci si arriva con la tastiera. Il riquadro sta fuori dalla colonna,
 * che scorre e lo taglierebbe.
 */
const DISTANZA = 10, MARGINE = 8;

/** Dove va il riquadro: dal lato della scheda con più spazio, senza uscire dalla finestra. */
export function postoTip(card: { left: number; right: number; top: number }, tip: { width: number; height: number }, vw: number, vh: number): { left: number; top: number; lato: 'sinistra' | 'destra' } {
  const lato = card.left > vw - card.right ? 'sinistra' : 'destra';
  const left = lato === 'sinistra' ? card.left - DISTANZA - tip.width : card.right + DISTANZA;
  return {
    lato,
    left: Math.max(MARGINE, Math.min(left, vw - MARGINE - tip.width)),
    top: Math.max(MARGINE, Math.min(card.top, vh - MARGINE - tip.height)),
  };
}

/** Collega il riquadro alle schede dentro `root`; restituisce la funzione che lo chiude (a ogni ridisegno). */
export function preparaSchedaTip(root: HTMLElement): () => void {
  const tip = document.createElement('div');
  tip.className = 'scheda-tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  let aperta: Element | null = null;
  const chiudi = () => { aperta = null; tip.hidden = true; };
  const mostra = (e: Event) => {
    const card = (e.target as Element | null)?.closest?.('.build-card') ?? null;
    if (card && card === aperta) return;
    const testo = card?.querySelector('.build-effect');
    if (!card || !testo) return chiudi();
    aperta = card;
    tip.innerHTML = testo.innerHTML;
    if (!tip.isConnected) document.body.append(tip);
    tip.hidden = false;
    const p = postoTip(card.getBoundingClientRect(), tip.getBoundingClientRect(), window.innerWidth, window.innerHeight);
    tip.style.left = `${p.left}px`;
    tip.style.top = `${p.top}px`;
  };
  root.addEventListener('mouseover', mostra);
  root.addEventListener('focusin', mostra);
  root.addEventListener('mouseleave', chiudi);
  root.addEventListener('focusout', chiudi);
  // la colonna scorre sotto il riquadro: si chiude, e torna al primo movimento del mouse
  root.addEventListener('scroll', chiudi, true);
  return chiudi;
}
