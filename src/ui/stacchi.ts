/**
 * Quale traccia breve suona sopra la musica di base (musica.ts) nella schermata del momento.
 * Tracce: requiem (morte, peste, rovina), scongiuro (sfortuna non tragica), festa (fortuna),
 * battaglia (prima dello scontro: poi festa o scongiuro secondo l'esito), sorpresa (l'inatteso),
 * gloria (incoronazione, titolo, vittoria) e intrigo (tradimenti, morti sospette, arresti).
 */
import { pesteCitta } from '../domain/borghi';
import { INCENDIO_MIN, type FattoId } from '../domain/fatti';
import { FUGA_EVENT, RIOT_EVENT } from '../domain/gabelle';
import type { FactionOption } from '../domain/fazioni';
import type { Game } from '../domain/turn';
import type { GameState } from '../domain/types';
import { haTema, type Stacco } from './musica';

/** Più tracce nella stessa schermata: suona la più forte. */
export const PRIORITA: readonly Stacco[] = ['requiem', 'sin', 'battaglia', 'vittoria', 'sconfitta', 'nozze', 'intrigo', 'gloria', 'alleluia', 'scongiuro', 'sorpresa', 'festa'];

/**
 * Dopo la distribuzione del grano: suona l'alleluia se nascono almeno tanti servi per ogni servo del feudo (l'1%: 20 nati
 * su 2000), e almeno ALLELUIA_MIN; se muore qualcuno di fame, sempre il sin. La soglia fissa di 50 nati non si passava
 * quasi mai nei primi anni, da quando la sazietà e la crescita certa tengono basse le nascite.
 */
export const ALLELUIA_QUOTA = 0.01;
export const ALLELUIA_MIN = 5;
export const alleluia = (nati: number, servi: number) => nati >= Math.max(ALLELUIA_MIN, Math.ceil(Math.max(0, servi - nati) * ALLELUIA_QUOTA));
export const piuForte = (xs: (Stacco | null | undefined)[]): Stacco | null =>
  PRIORITA.find(t => xs.includes(t)) ?? null;

/** Gli imprevisti, per numero: festa, sfortuna, tragedia... (le scelte e le fazioni a parte). */
const EVENTO: Record<number, Stacco> = {
  2: 'festa', // doni saraceni
  3: 'requiem', // peste
  4: 'festa', // campagna vittoriosa
  5: 'scongiuro', // alluvione
  6: 'scongiuro', // cloaca romana
  8: 'intrigo', // ciambellano infedele
  [RIOT_EVENT]: 'battaglia',
  [FUGA_EVENT]: 'scongiuro',
};

/** I fatti del reame. */
const FATTO: Record<FattoId, Stacco> = {
  piogge: 'festa', eredita: 'festa', reliquia: 'festa',
  mulino: 'sorpresa', immigrati: 'sorpresa', visitaRe: 'sorpresa', decima: 'sorpresa',
  incendio: 'scongiuro', cavallette: 'scongiuro', mulinoGuasto: 'scongiuro', muffa: 'scongiuro',
  ciambellano: 'intrigo', moneteFalse: 'intrigo',
};

const PAGARE: readonly FactionOption[] = ['tributo', 'riscatto', 'corrompere', 'passaggio', 'sottomettersi'];
/** La vignetta dopo aver pagato una fazione, senza combattere: nessuna musica finché non si prosegue (taci, musica.ts). */
export const fazionePagata = (ph: GameState['phase']): boolean =>
  ph.kind === 'evento' && !!ph.faction && !ph.awaitingChoice && ph.outcome?.win === undefined && !!ph.outcome?.option && PAGARE.includes(ph.outcome.option);

/** La vignetta della peste in città (l'imprevisto dell'anno, coi morti): senza musica né suoni né voci sopra il sottofondo. */
export const pesteInCitta = (g: Game): boolean => g.state.phase.kind === 'evento' && g.state.phase.eventId === 3 && pesteCitta(g.player, g.state.q);

/** Esito con il segno: guadagno o perdita. */
const segno = (o: { scudi: number; servi: number }): Stacco => (o.scudi + o.servi * 10 >= 0 ? 'festa' : 'scongiuro');

/**
 * La traccia della schermata (null: nessuna). `key` distingue i momenti: la stessa schermata ridisegnata
 * non la fa ripartire. `avviso`: la traccia dell'avviso aperto (lutto, investitura, corona...);
 * `dispacci`: quella delle notizie d'inizio turno dell'espansione.
 */
export function staccoDi(g: Game, avviso: Stacco | null = null, dispacci: Stacco | null = null): { tipo: Stacco; key: string } | null {
  const st = g.state, ph = st.phase, base = `${st.q}-${st.current}-${ph.kind}`;
  if (avviso) return { tipo: avviso, key: `${base}-avviso-${avviso}` };
  switch (ph.kind) {
    case 'evento': {
      // fazioni, tributo longobardo e briganti (pugna o riscatto): prima la battaglia, poi l'esito
      if (ph.faction || ph.eventId === 1 || ph.eventId === 7) {
        // la fazione col suo tema (musicaFazione): all'arrivo nient'altro
        if (ph.awaitingChoice && ph.faction && haTema(ph.faction)) return null;
        if (ph.awaitingChoice) return { tipo: 'battaglia', key: `${base}-${ph.eventId}-prima` };
        const o = ph.outcome;
        if (!o || fazionePagata(ph)) return null;
        if ((o.pacts ?? []).some(x => x.kind === 'clausole')) return { tipo: 'intrigo', key: `${base}-${ph.eventId}-esito` };
        return { tipo: o.win === true ? 'festa' : o.win === false ? 'scongiuro' : segno(o), key: `${base}-${ph.eventId}-esito` };
      }
      // il ciambellano in fuga: nessuna musica sopra il campanello (effetti.ts); poi, preso, la festa
      if (ph.caccia && ph.awaitingChoice) return null;
      if (ph.outcome?.preso) return { tipo: 'festa', key: `${base}-${ph.eventId}-preso` };
      // la vignetta dei morti della peste in città: nessuna traccia, suona già la musica della peste (o il sottofondo)
      if (pesteInCitta(g)) return null;
      const fisso = EVENTO[ph.eventId];
      if (fisso) return { tipo: fisso, key: `${base}-${ph.eventId}` };
      // imprese e carte delle espansioni: l'inatteso; le scelte (il tributo) prima sorpresa, poi l'esito
      if (ph.awaitingChoice) return { tipo: 'sorpresa', key: `${base}-${ph.eventId}-prima` };
      return ph.outcome && (ph.outcome.scudi || ph.outcome.servi)
        ? { tipo: segno(ph.outcome), key: `${base}-${ph.eventId}-esito` }
        : { tipo: 'sorpresa', key: `${base}-${ph.eventId}` };
    }
    case 'fatto':
      // l'incendio da spegnere nella città: nessuna musica sopra il campanello; domato, la festa se spento tutto
      if ((ph.fiamme || ph.sciami || ph.caccia) && ph.awaitingChoice) return null;
      // il ciambellano preso: la festa, già prima della scelta
      if (ph.preso || ph.outcome?.preso) return { tipo: 'festa', key: `${base}-${ph.id}-preso` };
      if (ph.outcome?.danno !== undefined) return { tipo: ph.outcome.danno <= INCENDIO_MIN ? 'festa' : 'scongiuro', key: `${base}-${ph.id}-domato` };
      if (ph.outcome?.presi !== undefined && ph.outcome.presi > 0) return { tipo: 'scongiuro', key: `${base}-${ph.id}-scacciate` };
      return { tipo: FATTO[ph.id], key: `${base}-${ph.id}` };
    case 'impresa':
      return { tipo: ph.esito === 'riuscita' ? 'festa' : 'intrigo', key: `${base}-${ph.id}` };
    case 'successione':
      return { tipo: ph.s.causa === 'faida' ? 'intrigo' : 'requiem', key: base };
    case 'arresto':
      return { tipo: ph.motivo === 'debiti' ? 'requiem' : 'intrigo', key: base };
    case 'fine':
      return { tipo: st.players[ph.winner] && !st.players[ph.winner].bot ? 'gloria' : 'requiem', key: base };
    case 'esitoNutrimento': {
      const n = st.scalars.natiMorti;
      return n < 0 ? { tipo: 'sin', key: base } : alleluia(n, st.players[st.current].servi) ? { tipo: 'alleluia', key: base } : null;
    }
    case 'commercio':
      return dispacci ? { tipo: dispacci, key: `${base}-dispacci` } : null;
    default:
      return null;
  }
}
