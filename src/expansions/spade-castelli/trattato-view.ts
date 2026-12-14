/**
 * Il trattato portato da un messo: la pergamena con le condizioni della pace o dell'alleanza, scritta coi caratteri del giornale
 * di fine anno, e in fondo la cartina d'Italia con le due città e i loro anelli. Nella vista moderna sta nella colonna di destra
 * mentre il messo e il signore si parlano in piazza (src/ui/citta/scene.ts).
 */
import { FEUDI, titleName } from '../../domain/rank';
import type { Game } from '../../domain/turn';
import type { Player } from '../../domain/types';
import { MAP_POS, MAP_SIZE, mapBackground, medalPos, playerColor } from '../../ui/map';
import { voltiSignori } from '../../ui/volti';
import { anello, pattiInVigore, tramaDi, type Patto } from './anelli';
import { ss } from './rules';

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export interface Trattato {
  k: Patto;
  /** chi manda il messo */
  da: number;
  /** che cosa chiede ("la vostra Alleanza") */
  chiede: string;
  /** gli impegni di chi propone (HTML) */
  impegni: string[];
  /** che cosa chiede in cambio (HTML) */
  incambio: string;
  /** quanto dura, e altre clausole (HTML) */
  durata?: string;
  /** la nota del capitano in fondo: i conti fra i due, che cosa conviene sapere (HTML) */
  nota?: string;
}

/** Articolo e titolo: "Il conte", "La duchessa"; "Messere" e "Madonna" senza articolo. */
export function intitolato(p: Player): string {
  const t = titleName(p.title);
  return t === 'messere' || t === 'madonna' ? t.charAt(0).toUpperCase() + t.slice(1) : `${p.title > 5 ? 'La' : 'Il'} ${t}`;
}

/** La cartina: l'Italia intera, coi medaglioni (più grandi che sulla carta del regno) e gli anelli solo dei due signori. */
function cartina(g: Game, t: Trattato): string {
  const ps = g.state.players, due = [t.da, g.state.current], R = 60, S = 1.7;
  const nomi = due.map(i => esc(ps[i].name)).join(' e ');
  // la trama che il patto avrà sulla carta del regno, se si firma
  const trama = tramaDi(t.k, pattiInVigore(ss(g), g.state).filter(x => x.k === t.k).length);
  // ogni signore tiene il volto che ha sulla carta del regno
  const vivi = ps.map((_, i) => i).filter(i => ps[i].caduto === undefined), volti = voltiSignori(g.state, vivi);
  const altri = MAP_POS.map(([x, y], f) => (due.some(i => ps[i].feudo === f) ? '' : `<circle cx="${x}" cy="${y}" r="7" fill="#8b2a1e" stroke="#f6ead0" stroke-width="3"/>`)).join('');
  const medaglioni = due.map(i => {
    const f = ps[i].feudo, [px, py] = MAP_POS[f], [mx, my] = medalPos(f);
    // i medaglioni più grandi non escono dalla carta, e lasciano posto al simbolo in cima e al nome sotto
    const cx = Math.max(R + 50, Math.min(MAP_SIZE.w - R - 50, mx)), cy = Math.max(R + 42, Math.min(MAP_SIZE.h - R - 74, my));
    const citta = FEUDI[f], w = citta.length * 21 + 30;
    return `<path d="M${px} ${py} L${cx} ${cy}" stroke="#2b2118" stroke-width="4"/>
      <circle cx="${px}" cy="${py}" r="12" fill="#8b2a1e" stroke="#f6ead0" stroke-width="4"/>
      <clipPath id="tr-clip-${f}"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath>
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="#2c4f96"/>
      <image href="${volti[vivi.indexOf(i)]}" x="${cx - R * 1.24}" y="${cy - R * 1.24}" width="${R * 2.48}" height="${R * 2.48}" clip-path="url(#tr-clip-${f})"/>
      <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${playerColor(i)}" stroke-width="7"/>
      ${anello(t.k, cx, cy, R + 12, trama, nomi, -90, S)}
      <rect x="${cx - w / 2}" y="${cy + R + 16}" width="${w}" height="50" rx="6" fill="#f6ead0" stroke="#5a3d26" stroke-width="3"/>
      <text x="${cx}" y="${cy + R + 54}" text-anchor="middle" font-size="42">${citta}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${MAP_SIZE.w} ${MAP_SIZE.h}" class="tr-mappa" role="img" aria-label="carta d'Italia: ${due.map(i => FEUDI[ps[i].feudo]).join(' e ')}">${mapBackground()}${altri}${medaglioni}</svg>`;
}

/** Il foglio del trattato (HTML), senza i pulsanti. */
export function foglioTrattato(g: Game, t: Trattato): string {
  const me = g.player, da = g.state.players[t.da];
  return `<h2 class="tr-titolo">${t.k === 'pace' ? 'Trattato di Pace' : "Trattato d'Alleanza"}</h2>
    <p class="tr-anno">Anno del Signore ${g.year}</p>
    <p class="tr-saluto">A voi, ${titleName(me.title)} ${esc(me.name)} da ${FEUDI[me.feudo]}, salute!</p>
    <p><b>${intitolato(da)} ${esc(da.name)} da ${FEUDI[da.feudo]}</b> chiede ${t.chiede}! S'impegna:</p>
    <ul class="tr-impegni">${t.impegni.map(x => `<li>${x}</li>`).join('')}</ul>
    <p>${t.incambio}</p>
    ${t.durata ? `<p>${t.durata}</p>` : ''}
    ${t.nota ? `<p class="tr-nota"><b>Ser Ardengo vi sussurra:</b> ${t.nota}</p>` : ''}
    ${cartina(g, t)}`;
}
