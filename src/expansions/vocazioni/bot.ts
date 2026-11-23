/**
 * Il computer nella Dinastia a vocazioni (docs/vocazioni.md, fase 7): quando accettare la proposta del superiore, quando pagare
 * l'aiuto che chiede, e quale vocazione sceglie l'erede alla successione.
 *
 * - Cambiare costa (contratti, fama, soldati, catapulte): si cambia solo se la proposta spinge davvero (spinta almeno a metà)
 *   e la casata è nella metà più povera del regno, dove la strada di oggi non sta rendendo. Mai a metà di una guerra.
 * - L'aiuto negato costa il 15% delle rendite per 5 anni (tre quarti di un anno di rendita), quello chiesto un quarto: conviene
 *   quasi sempre pagare. Il mercante paga se gli restano scudi per l'anno; il guerriero se non ha la guerra alle porte.
 * - L'erede di una casata rimasta indietro (il terzo più povero) prova l'altra strada, a volte.
 */
import { wealthIndex } from '../../domain/rank';
import type { Game } from '../../domain/turn';
import type { BotLevel, GameState } from '../../domain/types';
import { SPADE_ID, subExt, type Vocazione } from '../../domain/vocazioni';
import { campaignsBy, siegesBy, warLooms, type SpadeState } from '../spade-castelli/rules';
import { con } from './rules';
import { puoPagare, spinta, type Richiesta } from './superiore';

/** Probabilità di accettare la proposta, se conviene (spinta e casata indietro). */
export const BOT_ACCETTA: Record<BotLevel, number> = { facile: 0.3, medio: 0.4, difficile: 0.6 };
/** Probabilità che l'erede di una casata nel terzo più povero cambi vocazione. */
export const BOT_EREDE_CAMBIA: Record<BotLevel, number> = { facile: 0, medio: 0.3, difficile: 0.5 };
/** Scudi che il mercante vuole tenere dopo aver pagato l'aiuto. */
export const BOT_RISERVA = 1000;

/** Posto del signore i fra i signori in gioco per ricchezza: 0 il più povero, 1 il più ricco. */
export function posto(st: GameState, i: number): number {
  const vivi = st.players.map((p, j) => ({ p, j })).filter(x => x.p.caduto === undefined);
  if (vivi.length < 2) return 1;
  const sotto = vivi.filter(x => wealthIndex(x.p) < wealthIndex(st.players[i])).length;
  return sotto / (vivi.length - 1);
}

const inGuerra = (st: GameState, i: number) => {
  const sp = subExt<SpadeState>(st, SPADE_ID);
  return !!sp && (campaignsBy(sp, i).length > 0 || siegesBy(sp, i).length > 0);
};

/** Il computer accetta la proposta del superiore? `r`: numero a sorte in [0, 1). */
export function botAccetta(st: GameState, i: number, r: number): boolean {
  const level = st.players[i].bot ?? 'medio';
  if (spinta(st, i) < 0.5 || inGuerra(st, i)) return false;
  if (level !== 'facile' && posto(st, i) >= 0.5) return false;
  return r < BOT_ACCETTA[level];
}

/** Il computer paga l'aiuto chiesto dalla carta "Non mi hai aiutato!"? */
export function botPaga(g: Game, x: Richiesta, r: number): boolean {
  const i = g.state.current, p = g.player, level = p.bot ?? 'medio';
  if (!puoPagare(g, x)) return false;
  if (level === 'facile') return r < 0.5;
  if (x.scudi !== undefined) return p.scudi - x.scudi >= BOT_RISERVA;
  return !con(g.state, SPADE_ID, () => warLooms(g, i));
}

/** La vocazione dell'erede del computer (null: quella del padre). `r`: numero a sorte in [0, 1). */
export function botVocazioneErede(g: Game, r: number): Vocazione | null {
  const st = g.state, i = st.current, p = g.player, level = p.bot ?? 'medio';
  if (!p.vocazione || inGuerra(st, i) || posto(st, i) > 1 / 3) return null;
  return r < BOT_EREDE_CAMBIA[level] ? (p.vocazione === 'mercante' ? 'guerriero' : 'mercante') : null;
}
