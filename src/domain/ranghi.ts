/**
 * Il rango dei soldati: un valore medio per esercito, da 0 (reclute) a 2 (veterani). Lo tiene l'espansione dei soldati (Spade e
 * Castelli, e le vocazioni della Dinastia: SpadeState.rango), lo usano le battaglie, coi dadi e sul campo (src/battaglia/sim.ts).
 *
 * forzaRango dà quanto vale l'esercito: ×0,85 le reclute, ×1 i medi, ×1,2 i veterani. Sul campo metà va nel danno e metà nella
 * resistenza (la radice a ciascuno), così il valore non si moltiplica due volte; coi dadi moltiplica i soldati. Alla pari i
 * veterani vincono spesso, ma non rovesciano un esercito più numeroso (prova del 2026-12-05).
 */
export const RANGHI = ['recluta', 'medio', 'veterano'] as const;
export const forzaRango = (r: number): number => (r <= 1 ? 0.85 + 0.15 * Math.max(0, r) : 1 + 0.2 * (Math.min(2, r) - 1));
export const nomeRango = (r: number): string => RANGHI[Math.max(0, Math.min(2, Math.round(r)))];

/**
 * Come cambia il rango nel gioco. Arruolare fa la media pesata (100 veterani e 100 reclute danno un esercito medio). Dopo una
 * battaglia il guerriero sale di `sale` qualunque sia l'esito; il mercante (la milizia della Dinastia a vocazioni) solo se ha
 * difeso con successo, e non oltre `tettoMercante` (resta recluta o medio). Le perdite oltre `perdite` lo fanno calare di `calo`
 * per ogni parte perduta: i veterani muoiono.
 */
export const RANGO = {
  sale: 0.34, tettoMercante: 1, perdite: 0.4, calo: 0.8,
  /** solo per le verifiche (tools/taratura): spento, il rango si tiene ma nelle battaglie del gioco non conta */
  inBattaglia: true,
};
/** Quanto vale l'esercito di rango `r` nelle battaglie del gioco (forzaRango, se il rango conta). */
export const forzaInBattaglia = (r: number): number => (RANGO.inBattaglia ? forzaRango(r) : 1);
export function rangoArruolando(rango: number, soldati: number, nuovi: number, rangoNuovi = 0): number {
  return soldati + nuovi > 0 ? (rango * soldati + rangoNuovi * nuovi) / (soldati + nuovi) : rangoNuovi;
}
export function rangoDopo(rango: number, vocazione: 'guerriero' | 'mercante', difesaRiuscita: boolean, perdite: number): number {
  const tetto = vocazione === 'guerriero' ? 2 : Math.max(rango, RANGO.tettoMercante);
  const sale = vocazione === 'guerriero' || difesaRiuscita ? RANGO.sale : 0;
  return Math.max(0, Math.min(tetto, rango + sale) - RANGO.calo * Math.max(0, perdite - RANGO.perdite));
}

/**
 * Il rango medio di tutto l'esercito dopo una battaglia combattuta da una parte sola: `tutti` i soldati prima della battaglia
 * (nel fortino e lontani), `combattenti` quelli che l'hanno combattuta, `caduti` quelli morti. Chi ha combattuto passa a
 * rangoDopo, gli altri restano com'erano; la media è sui vivi.
 */
export function rangoDopoBattaglia(rango: number, tutti: number, combattenti: number, caduti: number, vocazione: 'guerriero' | 'mercante', difesaRiuscita: boolean): number {
  const f = Math.max(0, combattenti), morti = Math.min(f, Math.max(0, caduti)), resto = Math.max(0, tutti - f), vivi = f - morti;
  if (f <= 0 || vivi + resto <= 0) return rango;
  const r = rangoDopo(rango, vocazione, difesaRiuscita, morti / f);
  return (r * vivi + rango * resto) / (vivi + resto);
}
