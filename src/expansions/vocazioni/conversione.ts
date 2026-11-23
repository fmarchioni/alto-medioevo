/**
 * Il cambio di vocazione (Dinastia a vocazioni, docs/vocazioni.md, fase 6), nelle due direzioni: accettando la proposta del
 * superiore, o alla successione, quando l'erede sceglie se tenere la vocazione del padre.
 *
 * Da mercante a guerriero: i contratti della fiera ancora da spedire partono subito con la merce che c'è, gli altri pagano la
 * penale; la fama mercantile cala della metà; vigneti e opifici continuano a produrre per il piccolo commercio; la milizia
 * diventa esercito e marcia dall'anno dopo.
 *
 * Da guerriero a mercante: gli eserciti in marcia tornano a casa e gli assedi si tolgono (la pace con l'assediato è
 * automatica); i soldati oltre il tetto della milizia si congedano e tornano servi; le catapulte si smontano con un rimborso
 * parziale; la fama mercantile riparte da dove era rimasta.
 */
import type { Game } from '../../domain/turn';
import { SPADE_ID, VIE_ID, type Vocazione } from '../../domain/vocazioni';
import { smobilita } from '../spade-castelli/rules';
import { lasciaIlBanco } from '../vie-mercanti/rules';
import { con } from './rules';

export interface Conversione {
  verso: Vocazione;
  /** da mercante: contratti partiti subito, contratti mancati (con la penale), fama perduta */
  spediti?: number;
  mancati?: number;
  fama?: number;
  /** da guerriero: soldati richiamati, assedi tolti, catapulte smontate e il loro rimborso, soldati congedati */
  richiamati?: number;
  assedi?: number;
  catapulte?: number;
  rimborso?: number;
  congedati?: number;
}

/** Il signore di turno cambia vocazione (`successione`: per scelta dell'erede). Ritorna che cosa è successo. */
export function converti(g: Game, verso: Vocazione, successione = false): Conversione | null {
  const i = g.state.current, p = g.player;
  if (p.vocazione === verso) return null;
  p.vocazione = verso;
  p.vocazioneDal = g.state.q;
  const esito: Conversione = verso === 'guerriero'
    ? { verso, ...con(g.state, VIE_ID, () => lasciaIlBanco(g)) }
    : { verso, ...con(g.state, SPADE_ID, () => smobilita(g)) };
  const num = (v?: number) => Math.round(v ?? 0);
  g.note(i, {
    t: 'ext',
    kind: 'conversione',
    data: {
      guerriero: verso === 'guerriero' ? 1 : 0, successione: successione ? 1 : 0,
      spediti: num(esito.spediti), mancati: num(esito.mancati), richiamati: num(esito.richiamati), assedi: num(esito.assedi),
      catapulte: num(esito.catapulte), rimborso: num(esito.rimborso), congedati: num(esito.congedati),
    },
  });
  return esito;
}
