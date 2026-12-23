/**
 * I dati della veduta del reame (index.ts) letti dalla partita: il cerchio del signore, le sue città vicine con l'animo, le
 * città degli altri signori e quello che è passato nell'anno fra la città, i borghi e le città (dalla cronaca).
 */
import { pesteCitta } from '../../domain/borghi';
import { cerchio } from '../../domain/contado';
import { animoVicina, datiVicina } from '../../domain/vicine';
import type { GameState, Player } from '../../domain/types';
import { cityModel, type CityModel } from '../citta/layout';
import { cityExtra } from '../citta/stato';
import type { DatiVeduta, RottaVeduta } from './index';
import { FEUDI } from './luoghi';

/** Da che cerchio la veduta del reame prende il posto della città dal vivo: da conte, quando si apre la prima città. */
export const VEDUTA_DA = 2;

/** La veduta vale per questo signore? Solo nella vista moderna (opzione `contado`) e da conte in su. */
export const conVeduta = (st: GameState, p: Player) => !!st.options.contado && cerchio(p) >= VEDUTA_DA;

/** I dati della veduta del signore `i` (com'è in `chi`: anche una fotografia di un anno passato) nell'anno `q`. */
export function datiVeduta(st: GameState, i: number, chi: Player, model: CityModel, q: number): DatiVeduta {
  const vicine = (chi.vicine ?? []).map((v, j) => {
    const dv = datiVicina(chi, j);
    const stato = v.sottomessa !== undefined ? 'sottomessa' : v.patto !== undefined ? 'col patto' : animoVicina(v);
    return { nome: dv.nome, gente: Math.round(v.gente), sotto: `${dv.km} km · ${stato}` };
  });
  const rivali = st.players.flatMap((p, k) => (k === i || p.feudo === chi.feudo || p.caduto !== undefined ? []
    : [{ feudo: p.feudo, model: cityModel(p, cityExtra(st, k, 'estate')), servi: Math.round(p.servi), sotto: p.name, ...(pesteCitta(p, q) ? { peste: true } : {}) }]));
  return { feudo: chi.feudo, livello: cerchio(chi), player: chi, model, q, vicine, rivali, rotte: rotteDellAnno(st, i, chi, 900 + q) };
}

/** Il grano e i soldati passati nell'anno fra la città del signore, i suoi borghi e le città vicine, sommati per strada. */
function rotteDellAnno(st: GameState, i: number, chi: Player, anno: number): RottaVeduta[] {
  const mia = nomeFeudo(chi), somme = new Map<string, RottaVeduta>();
  const aggiungi = (da: string, a: string, merce: RottaVeduta['merce'], qty: number | undefined) => {
    if (!qty || qty <= 0) return;
    const k = `${da}>${a}>${merce}`, r = somme.get(k);
    if (r) r.quanti += qty;
    else somme.set(k, { da, a, merce, quanti: qty });
  };
  for (const e of st.chronicle ?? []) {
    if (e.year !== anno || e.player !== i) continue;
    const f = e.fact;
    if (f.t === 'vicine') {
      if (f.scambio) {
        aggiungi(mia, f.scambio.nome, 'grano', f.scambio.vendute);
        aggiungi(f.scambio.nome, mia, 'grano', f.scambio.comprate);
      }
      const r = f.risposta;
      if (r?.si && chi.vicine?.[r.citta]) {
        const nome = datiVicina(chi, r.citta).nome;
        if (r.tipo === 'uomini') aggiungi(mia, nome, 'soldati', r.qty);
        if (r.tipo === 'grano') aggiungi(mia, nome, 'grano', r.qty);
      }
    } else if (f.t === 'borghi') {
      for (const x of f.aiuti ?? []) aggiungi(mia, x.nome, 'grano', x.qty);
      for (const x of f.resi ?? []) aggiungi(x.nome, mia, 'grano', x.qty);
    }
  }
  return [...somme.values()];
}

/** Il nome della città del feudo, come lo chiama la veduta (luoghi.ts, FEUDI, nell'ordine dei feudi). */
const nomeFeudo = (p: Player) => FEUDI[((p.feudo % 9) + 9) % 9].nome;
