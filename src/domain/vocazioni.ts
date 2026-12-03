/**
 * Vocazioni (solo in Dinastia, docs/vocazioni.md): ogni signore è mercante o guerriero. Le due espansioni sono sempre caricate
 * insieme dall'espansione composta (src/expansions/vocazioni/); la vocazione decide che cosa si può fare.
 *
 * | | Mercante | Guerriero |
 * |---|---|---|
 * | Vigneti, opifici, cantina, mercato dei mercanti di passaggio | sì | sì |
 * | Fiera e contratti per i forestieri, imprese mercantili | sì | no |
 * | Soldati, mura e torri | sì (milizia: non lascia il feudo) | sì |
 * | Marciare, assediare, saccheggiare, catapulte | no | sì |
 * | Alleanze fra signori | no (chiede protezione a un guerriero) | sì |
 *
 * Lo stato dell'espansione composta tiene separati gli stati delle due espansioni (le chiavi `mail`, `inbox` e `rng` ci sono in
 * tutte e due): ciascuna li vede come se fosse sola (vedi `con` in src/expansions/vocazioni/rules.ts).
 */
import { FEUDI } from './rank';
import type { GameState, Player } from './types';

export type Vocazione = 'mercante' | 'guerriero';
export const VOCAZIONI: readonly Vocazione[] = ['mercante', 'guerriero'];

/** Identificativo dell'espansione composta, salvato nella partita. */
export const VOCAZIONI_ID = 'vocazioni';
export const VIE_ID = 'vie-mercanti';
export const SPADE_ID = 'spade-castelli';

/** Lo stato dell'espansione composta: lo stato di ciascuna espansione, sotto il suo identificativo. */
export interface VocazioniExt {
  [VIE_ID]: unknown;
  [SPADE_ID]: unknown;
}

/**
 * Lo stato dell'espansione `id` (Vie dei mercanti o Spade e Castelli) nella partita, sia che si giochi con quella sola sia con
 * le vocazioni; undefined se la partita non la usa.
 */
export function subExt<T>(st: GameState, id: string): T | undefined {
  if (!st.ext) return undefined;
  if (st.expansion === id) return st.ext as T;
  if (st.expansion === VOCAZIONI_ID) return (st.ext as Record<string, unknown>)[id] as T | undefined;
  return undefined;
}

/** La partita usa l'espansione `id`, da sola o con le vocazioni. */
export const usaEspansione = (st: GameState, id: string) => st.expansion === id || st.expansion === VOCAZIONI_ID;

export const vocazioneOf = (p: Player | undefined): Vocazione | undefined => p?.vocazione;

/** Feudi sul mare: la loro vocazione naturale è il commercio (per chi la lascia alla sorte). */
const SUL_MARE = new Set(['Ravenna', 'Roma', 'Neapolis', 'Barium', 'Panormus']);
export const vocazioneDelFeudo = (feudo: number): Vocazione => (SUL_MARE.has(FEUDI[feudo] ?? '') ? 'mercante' : 'guerriero');

/**
 * All'inizio della partita, la vocazione di chi non l'ha scelta. Chi l'ha lasciata "secondo il feudo" prende quella del
 * suo feudo (i porti commerciano). Chi l'ha lasciata "a sorte" (`vocazioneSorte`) la riceve per bilanciare il gioco:
 * in tutto metà mercanti e metà guerrieri, o quanto più vicino lo consentono gli altri; con i signori dispari, il signore
 * in più va dalla parte dei feudi. Anche loro partono dalla vocazione del feudo, e cambia solo chi serve, a sorte.
 */
export function bilanciaVocazioni(players: Player[], rnd: () => number = Math.random): void {
  for (const p of players) if (!p.vocazione && !p.vocazioneSorte) p.vocazione = vocazioneDelFeudo(p.feudo);
  const sorte = players.filter(p => p.vocazioneSorte);
  for (const p of sorte) {
    p.vocazione = vocazioneDelFeudo(p.feudo);
    delete p.vocazioneSorte;
  }
  if (!sorte.length) return;
  const n = players.length, natM = players.filter(p => p.vocazione === 'mercante').length;
  const fissiM = natM - sorte.filter(p => p.vocazione === 'mercante').length;
  // quanti mercanti in tutto: metà (con i dispari, il più vicino alla vocazione dei feudi), entro ciò che è possibile
  const giu = Math.floor(n / 2), su = Math.ceil(n / 2);
  const meta = Math.abs(natM - giu) <= Math.abs(natM - su) ? giu : su;
  let diff = Math.max(fissiM, Math.min(fissiM + sorte.length, meta)) - natM;
  // cambia chi serve, a sorte
  const da: Vocazione = diff > 0 ? 'guerriero' : 'mercante';
  const candidati = sorte.filter(p => p.vocazione === da).map(p => ({ p, r: rnd() })).sort((x, y) => x.r - y.r);
  for (const { p } of candidati) {
    if (!diff) break;
    p.vocazione = da === 'guerriero' ? 'mercante' : 'guerriero';
    diff += diff > 0 ? -1 : 1;
  }
}

export type Divieto = 'fiera' | 'imprese' | 'marcia' | 'catapulte' | 'condotte' | 'alleanza';

/** Che cosa la vocazione del signore vieta (null: si può). Fuori dalle vocazioni non vieta nulla. */
export function vietato(p: Player | undefined, cosa: Divieto): string | null {
  const v = p?.vocazione;
  if (!v) return null;
  if (v === 'guerriero' && cosa === 'fiera') return 'un signore guerriero non tratta con i mercanti forestieri: la fiera è dei mercanti';
  if (v === 'guerriero' && cosa === 'imprese') return 'le imprese mercantili sono dei mercanti';
  if (v === 'mercante' && cosa === 'marcia') return 'la milizia di un signore mercante difende la città, ma non lascia il feudo';
  if (v === 'mercante' && cosa === 'condotte') return 'la milizia di un signore mercante non va a combattere per le potenze forestiere';
  if (v === 'mercante' && cosa === 'catapulte') return 'un signore mercante non costruisce macchine da assedio';
  if (v === 'mercante' && cosa === 'alleanza') return 'un signore mercante non stringe alleanze: chiede protezione a un guerriero';
  return null;
}
