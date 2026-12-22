/**
 * Le regole di una schermata dove si sceglie qualcosa: chiuse, sotto la voce "Regole", da aprire se servono. Sopra restano solo
 * le scelte e quello che succederà (regola del 2026-12-22: vale per tutte le schermate di scelta).
 */
export function regole(testo: string, titolo = 'Regole'): string {
  return `<details class="regole"><summary>${titolo}</summary><div class="hint">${testo}</div></details>`;
}
