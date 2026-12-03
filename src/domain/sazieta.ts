/**
 * Il popolo sazio (opzione `sazieta`): il grano distribuito conta per le nascite, per la gabella della macina e per
 * l'abitudine per intero fino a SAZIETA.piena volte la domanda, per la quota SAZIETA.quota fino a SAZIETA.mezza
 * volte, poi per niente. Così sfamare con larghezza conviene ancora, buttare tutto il grano al popolo no: il grano in
 * più va ai granai, alla vendita in carestia o ai borghi vicini.
 */
export const SAZIETA = {
  /** fino a questa volta la domanda il grano conta per intero */
  piena: 1.5,
  /** fino a questa volta la domanda conta per la quota; oltre, per niente */
  mezza: 2.5,
  /** quota del grano che conta fra `piena` e `mezza` */
  quota: 0.5,
};

/** Grano distribuito che conta davvero (nascite, macina, abitudine): sotto la domanda tutto, sopra sempre meno. */
export function granoUtile(qty: number, domanda: number): number {
  const piena = domanda * SAZIETA.piena, mezza = domanda * SAZIETA.mezza;
  if (qty <= piena) return qty;
  return Math.floor(piena + (Math.min(qty, mezza) - piena) * SAZIETA.quota);
}

/** Grano che si può dare prima che smetta di contare del tutto. */
export const granoMassimoUtile = (domanda: number) => Math.ceil(domanda * SAZIETA.mezza);
