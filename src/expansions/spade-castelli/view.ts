/**
 * Vista dell'espansione "Spade e Castelli": il capitano d'armi Ser Ardengo
 * guida mura, esercito, guerra e briganti. Solo presentazione: le regole sono
 * in rules.ts.
 */
import { SERVO_VALUE } from '../../domain/fazioni';
import { avvisiAperti, chiIntercetta } from '../../domain/ondate';
import { INFO as INFO_FAZIONI } from '../../ui/fazioni';
import { quantoResa, VOCI_RESA } from '../../domain/resa';
import { FEUDI, titleName, wealthIndex } from '../../domain/rank';
import { cronacaBattaglia } from './cronaca-battaglia';
import { anelliPatti } from './anelli';
import { foglioTrattato } from './trattato-view';
import { vietato } from '../../domain/vocazioni';
import { BORGHI, recluteBorghi, uominiPartiti } from '../../domain/borghi';
import type { Game } from '../../domain/turn';
import type { ActionResult, GameState, Player } from '../../domain/types';
import { helmet, person, shield, spear } from '../../ui/comics';
import { MAP_POS, MAP_SIZE, mapBackground, markerPos, playerColor, renderRealmMap } from '../../ui/map';
import { voltiSignori } from '../../ui/volti';
import { dispatchScrolls, type ScrollItem } from '../../ui/scrolls';
import { dispaccioCasata } from '../../ui/prestiti';
import { piuForte } from '../../ui/stacchi';
import { pick, speechBox, type Speaker } from '../../ui/speaker';
import { illustrationUrl } from '../../ui/citta/assets';
import { iconaVocazione, stemma } from '../../ui/stemmi';
import { guerraCittaSezione, pattiCittaSezione, regolePattiCitta } from '../../ui/borghi';
import type { ExpansionView, ExtActionResult, ExtCard, ExtUi, YearScene } from '../types';
import {
  answerPeace, offerPeace, peaceBlock, BOMBARD_KILL, buildCatapults, CATAPULT_COST, CATAPULT_MAX, CATAPULT_UPKEEP, CATAPULTS_PER_RING, catapultsOf, catAwayOf, FALL_SERVI, liftSiege, PEACE_PER_SOLDIER, peacePrice,
  SIEGE_FALL_WINS, SIEGE_KILL, SIEGE_MORALE_MAX, SIEGE_MORALE_YEARS, SIEGE_SERVI_STEPS, SIEGE_SOLDATI_STEP, siegeNeed, siegesBy, siegesOn, WALL_BONUS, WALL_MEN,
  awayOf, campaignsBy, recruitRoom, volunteersOf, warLooms, buildTower, TORRE_COST, TORRI_MAX, torriOf, nemiciInArrivo, stimaNemici, muraNuoveOf, muraTotaliOf, type Campaign, MARCH_SICKNESS, travelYears, bandaAccampata, riscattoBriganti, BRIGAND_TAX, buildWall, CAMPAIGN_COST, declareWar, defenseOf, disband, canDriveBrigands, driveBrigands,
  costoMura, LOOT_GRANO, LOOT_SCUDI, maxArmy, moveBrigands, MURA_MAX, neighbors, payBrigands, RECRUIT_COST, recruit, SOLDIER_VS_HORDE, WALL_VS_HORDE,
  RECLUTA_BORGO_COST, recruitBorghi, recluteBorghiRoom, LEVA_FORZATA, levaForzata, levaForzataRoom, perditaBotteghe, rabbiaLeva,
  SOLDO, SPY_COST, SPY_YEARS, DESTROY_FROM_Q, USURA_CAMPAGNA, USURA_MINACCIA, USURA_PACE,
  answerTreaty, feud, proposeTreaty, reparation, RIPARAZIONE_MIN, TRATTATO_MAX, TRATTATO_MIN, treatiesOf, treatyBlock, treatyOf, treatyOfferBetween, treatyOffersBy, treatyOffersTo, hasSpy, hireSpy, knownSoldiers, spyUntil, ss, WALL_EVENT_SHIELD, WAR_MIN, type Dispatch, type SpadeState, type WarGoal, type WarResult,
} from './rules';
import { forzaRango, nomeRango, RANGO } from '../../domain/ranghi';
import { armyShare, CAPITANO_FORZA, rangoOf, hireMercs, invokeTruce, mercCost, playTraitor, puoReprimere, REPRESS_SHARE, REPRESS_UMORE, repressNeed, reprime, setRepress } from './rules';
import { RIOT_EVENT } from '../../domain/gabelle';
import {
  aidBlock, aidFor, chiesteAnno, aidRequestBy, aidRequestsTo, aidRoom, AIUTO_SCUDI, allianceBlock, allianceOf, allianceOfferBetween, allianceOffersTo, allyOf,
  answerAid, answerAlliance, breakAlliance, proposeAlliance, requestAid,
} from './rules';
import { mercsOf, TRADITORE_MURA } from './carte';
import { cardChronicle, cardsAside } from './carte-view';
import { condottaDispatchItem, condottePanel, partenzaNotice, condotteChronicle, condotteSub, giogoChronicle, giogoDispatchItem } from './condotte-view';
import { COMMITTENTI, condotteMancate, condotteVisibili, ingaggiOf, isCondotteYear, nextCondotte } from './condotte';
import { callPower, giftPower, recallCondotta, takeCondotta } from './rules';
import { answerProtection, askProtection, cancelProtection, playProtectionCard, revenge } from './rules';
import { protezioneDi, quotaSuggerita, PROTEZIONE_SOLDATI } from './protezione';
import { PROTEZIONE_SUMMARY, protAside, protBottone, protChronicle, protDecisione, protDispatchItem, protSezione, protStato, vedeProtezione } from './protezione-view';
import COMBAT from '../../battaglia/combat_config.json';

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const who = (p: Player) => `${esc(p.name)} da ${FEUDI[p.feudo]}`;
const h = (p: Player) => (p.gender === 1 ? 'Messere' : 'Madonna');
const plural = (k: number, one: string, many: string) => `${n(k)} ${k === 1 ? one : many}`;
/** Nelle tabelle di guerra e trattati: lo stemma della città a sinistra del signore. */
const feudoCell = (p: Player, extra = '') => `<span class="feudo-cell">${stemma(p.feudo, FEUDI[p.feudo])}${iconaVocazione(p.vocazione)}<span>${who(p)}${extra}</span></span>`;

// ---------------------------------------------------------------- grafica

const ardengoPortrait = `
<svg viewBox="0 0 120 140" class="portrait" role="img" aria-label="Ser Ardengo, il capitano d'armi">
  <rect width="120" height="140" rx="10" fill="#c9c2b0"/>
  <path d="M8 140 C12 104 34 92 60 92 C86 92 108 104 112 140 Z" fill="#8a8a8a"/>
  <path d="M8 140 C12 104 34 92 60 92 C86 92 108 104 112 140" fill="none" stroke="#5f5f5f" stroke-width="2" stroke-dasharray="3 3"/>
  <path d="M44 104 h32 v36 h-32z" fill="#8b2a1e"/><path d="M60 108 v28 M50 118 h20" stroke="#e3bb4f" stroke-width="3"/>
  <ellipse cx="60" cy="66" rx="21" ry="25" fill="#e8bf98"/>
  <path d="M36 62 C36 30 84 30 84 62 L80 62 C78 44 42 44 40 62z" fill="#9a9a9a" stroke="#5f5f5f"/>
  <path d="M57 44 h6 v30 h-6z" fill="#8a8a8a" stroke="#5f5f5f"/>
  <circle cx="50" cy="66" r="2.2" fill="#2b2118"/><circle cx="70" cy="66" r="2.2" fill="#2b2118"/>
  <path d="M44 60 l10 2 M76 60 l-10 2" stroke="#4a3424" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M42 74 C42 98 78 98 78 74 C72 86 48 86 42 74z" fill="#6b4a2c"/>
  <path d="M52 82 q8 3 16 0" stroke="#3e2617" stroke-width="2" fill="none" stroke-linecap="round"/>
</svg>`;

export const ARDENGO: Speaker = { name: 'Ser Ardengo', role: "capitano d'armi", portrait: ardengoPortrait };

const svg = (body: string, label: string, cls = 'card-art') => `<svg viewBox="0 0 64 48" class="${cls}" aria-hidden="true" data-label="${label}">${body}</svg>`;

/** Illustrazioni del pannello dell'esercito, accanto ad arruolare e costruire. */
const soldiersArt = `<svg viewBox="0 -14 64 62" class="ext-art" aria-hidden="true" data-label="soldati"><path d="M0 47 h64" stroke="#6b4a2c" stroke-width="2"/>
  ${person(12, 34, '#8b2a1e', helmet + spear)}${person(26, 35, '#2e5fa3', helmet + spear + shield('#e3bb4f'))}${person(40, 34, '#8b2a1e', helmet + spear + shield('#a39a88'))}${person(54, 35, '#2e5fa3', helmet + spear)}</svg>`;
/** il trabucco a contrappeso: telaio ad A, la cassa del contrappeso in alto, il braccio lungo armato verso terra con la fionda e la pietra */
const trebuchetArt = svg(`<path d="M2 46 h60" stroke="#6b4a2c" stroke-width="2"/>
  <rect x="6" y="41" width="44" height="4" rx="1" fill="#8b5e34" stroke="#4a3424"/>
  <path d="M12 42 L26 13 L40 42 M17 32 h18" stroke="#6b4a2c" stroke-width="3" fill="none" stroke-linejoin="round"/>
  <path d="M17 5 L56 36" stroke="#8b5e34" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M10 9 h14 l-2 11 h-10z" fill="#5b4636" stroke="#2b1d12" stroke-width="1.2"/><path d="M11 13 h12 M11.6 16.5 h10.8" stroke="#8a7a62" stroke-width="0.8"/>
  <path d="M17 5 v4" stroke="#2b1d12" stroke-width="1.5"/>
  <circle cx="26" cy="13" r="2.6" fill="#4a3424" stroke="#2b1d12"/><circle cx="26" cy="13" r="0.9" fill="#c9b48a"/>
  <path d="M56 36 q2 5 -3 6.5" stroke="#c9b48a" stroke-width="1.1" fill="none"/>
  <circle cx="51" cy="42" r="3" fill="#8a8a8a" stroke="#5f584c"/>`, 'trabucco', 'ext-art');

/** Icone della seconda riga della barra delle risorse (stesso formato di quelle del gioco base). */
const barIcon = (body: string, label: string) => `<svg viewBox="0 0 32 32" class="ico" role="img" aria-label="${label}">${body}</svg>`;
const barIcons = {
  mura: barIcon(
    `<path d="M2 28 V14 h4 v-3 h3 v3 h4 v-3 h3 v3 h4 v-3 h3 v3 h4 v-3 h3 v17z" fill="#b5a387" stroke="#5b4a36"/>
     <path d="M2 19 h28 M2 24 h28 M9 14 v5 M17 19 v5 M24 14 v5 M12 24 v4 M21 24 v4" stroke="#8a7a62" stroke-width="1"/>
     <path d="M13 28 v-4 a3 3 0 0 1 6 0 v4z" fill="#4a3424"/>`, 'mura'),
  soldati: barIcon(
    `<path d="M24 3 v26" stroke="#6b4a2c" stroke-width="2"/><path d="M24 1 l-3 6 h6z" fill="#b9b9c4" stroke="#55555f"/>
     <path d="M3 29 c0-8 3-12 8-12 s8 4 8 12z" fill="#8b2a1e"/><circle cx="11" cy="11" r="4.5" fill="#d9a77a"/>
     <path d="M6 10 a5 5 0 0 1 10 0z" fill="#8a8a96" stroke="#55555f"/>
     <path d="M15 19 h8 v5 c0 3-4 5-4 5 s-4-2-4-5z" fill="#e3bb4f" stroke="#a8801f"/>`, 'soldati'),
  torri: barIcon(
    `<path d="M9 29 V11 h14 v18z" fill="#9b8a72" stroke="#5b4a36"/>
     <path d="M7 11 V5 h3 v3 h4.5 V5 h3 v3 h4.5 V5 h3 V11 z" fill="#b5a387" stroke="#5b4a36"/>
     <path d="M13.5 29 v-6 a2.5 2.5 0 0 1 5 0 v6z" fill="#4a3424"/><rect x="14.5" y="13" width="3" height="5" fill="#2b1d12"/>`, 'torri'),
  catapulte: barIcon(
    `<path d="M2 29 h28" stroke="#6b4a2c" stroke-width="2"/>
     <path d="M7 28 L15 9 L23 28" stroke="#6b4a2c" stroke-width="2.2" fill="none" stroke-linejoin="round"/>
     <path d="M9 4 L29 22" stroke="#8b5e34" stroke-width="2.4" stroke-linecap="round"/>
     <path d="M4 6 h9 l-1.5 7 h-6z" fill="#5b4636" stroke="#2b1d12"/>
     <circle cx="15" cy="9.5" r="1.8" fill="#4a3424"/><circle cx="26" cy="26" r="2.6" fill="#8a8a8a" stroke="#3a3a3a"/>`, 'trabucchi'),
};

const art = {
  torri: svg(`<path d="M2 46 h60" stroke="#6b4a2c" stroke-width="2"/>
    <rect x="24" y="14" width="16" height="32" fill="#a39a88" stroke="#5f584c"/>
    ${[22, 28, 34, 40].map(x => `<rect x="${x}" y="9" width="4" height="6" fill="#a39a88" stroke="#5f584c"/>`).join('')}
    <path d="M30 22 h4 v6 h-4z" fill="#2b2118"/><path d="M28 46 v-8 a4 4 0 0 1 8 0 v8z" fill="#4a3424"/>
    <circle cx="32" cy="5" r="3" fill="#f0c9a0"/><path d="M35 4 l14 -2 M35 6 l14 2" stroke="#e3bb4f" stroke-width="1.2" stroke-dasharray="2 2"/>
    <g fill="#8b2a1e"><circle cx="54" cy="40" r="2"/><circle cx="58" cy="41" r="2"/><circle cx="50" cy="41" r="2"/></g>`, 'torri di guardia'),
  mura: svg(`<rect x="4" y="18" width="56" height="26" fill="#a39a88" stroke="#5f584c"/>
    ${[4, 14, 24, 34, 44, 54].map(x => `<rect x="${x}" y="12" width="6" height="7" fill="#a39a88" stroke="#5f584c"/>`).join('')}
    <path d="M8 26 h48 M8 34 h48" stroke="#8a8270"/><path d="M26 44 v-12 a6 6 0 0 1 12 0 v12z" fill="#4a3424"/>`, 'mura'),
  esercito: svg(`${person(16, 40, '#8b2a1e', helmet + spear)}${person(32, 40, '#2e5fa3', helmet + spear + shield('#e3bb4f'))}${person(48, 40, '#8b2a1e', helmet + spear)}`, 'esercito'),
  guerra: svg(`<path d="M14 40 L46 8 M18 8 L50 40" stroke="#b8b8b8" stroke-width="4" stroke-linecap="round"/>
    <path d="M10 36 l8 8 M46 36 l8 8" stroke="#6b4a2c" stroke-width="5" stroke-linecap="round"/>
    <path d="M12 42 l6 -6 M52 42 l-6 -6" stroke="#e3bb4f" stroke-width="3"/>
    <path d="M28 4 v14 l4 -3 4 3 v-14" fill="#8b2a1e"/>`, 'guerra'),
  pace: svg(`<rect x="14" y="8" width="36" height="32" rx="2" fill="#f6ead0" stroke="#8a6b3e"/>
    <path d="M20 16 h24 M20 22 h24 M20 28 h16" stroke="#8a7a62" stroke-width="1.5"/>
    <path d="M10 10 c-4 0-4 6 0 6 h4 M54 34 c4 0 4 6 0 6 h-4" fill="none" stroke="#8a6b3e" stroke-width="2"/>
    <circle cx="44" cy="36" r="6" fill="#8b2a1e" stroke="#5a1a12"/><path d="M41 42 l-3 6 M47 42 l3 6" stroke="#8b2a1e" stroke-width="2.5"/>`, 'trattato di pace'),
  briganti: svg(`${person(22, 40, '#3e3a2e', '<path d="M-9 -27 C-9 -42 9 -42 9 -27 L7 -22 H-7z" fill="#2b2a24"/><circle cx="-2.5" cy="-29" r="1.3" fill="#fff"/><circle cx="2.5" cy="-29" r="1.3" fill="#fff"/><path d="M10 -20 l10 -12" stroke="#b8b8b8" stroke-width="2.5"/>', '#d9b48a')}
    <path d="M36 44 C30 44 30 28 42 28 C54 28 54 44 48 44z" fill="#a8844f" stroke="#5a3d26"/><text x="42" y="40" font-size="9" text-anchor="middle" fill="#5a3d26">$</text>`, 'briganti'),
};

/** Pedina dei briganti (coordinate locali, centro in 0,0). */
const brigandToken = (x: number, y: number, r = 22) => `<g transform="translate(${x} ${y})" class="brigand-token">
  <circle r="${r}" fill="#2b2a24" stroke="#e3bb4f" stroke-width="3"/>
  <g transform="scale(${r / 22})"><path d="M-9 4 C-9 -14 9 -14 9 4 L7 9 H-7z" fill="#5a5648"/><circle cx="-3" cy="-2" r="1.8" fill="#fff"/><circle cx="3" cy="-2" r="1.8" fill="#fff"/>
  <path d="M-12 14 l24 -24" stroke="#b8b8b8" stroke-width="2.5"/></g></g>`;

/** Spade incrociate (segno di battaglia sulla carta). */
const swords = (x: number, y: number) => `<g transform="translate(${x} ${y})"><circle r="17" fill="#f6ead0" stroke="#8b2a1e" stroke-width="2"/>
  <path d="M-9 9 L9 -9 M-9 -9 L9 9" stroke="#5f584c" stroke-width="3.5" stroke-linecap="round"/></g>`;

/** Miniatura della tessera: castello con spade incrociate e una banda nel bosco. */
const miniature = `<svg viewBox="0 0 160 110" class="exp-mini" role="img" aria-label="miniatura: spade e castelli">
  <rect width="160" height="110" fill="#e9d7a8"/>
  <path d="M0 90 Q50 76 100 88 T160 84 V110 H0z" fill="#6f8f4e"/>
  <rect x="58" y="42" width="44" height="48" fill="#a39a88" stroke="#5f584c"/>
  <rect x="46" y="30" width="16" height="60" fill="#968d7b" stroke="#5f584c"/><rect x="98" y="30" width="16" height="60" fill="#968d7b" stroke="#5f584c"/>
  ${[46, 52, 58, 98, 104, 110].map(x => `<rect x="${x}" y="25" width="4" height="6" fill="#968d7b"/>`).join('')}
  <path d="M74 90 v-14 a6 6 0 0 1 12 0 v14z" fill="#4a3424"/>
  <path d="M52 30 v-14 l10 4 -10 4" fill="#8b2a1e" stroke="#3e2617"/>
  <g transform="translate(80 18)"><path d="M-14 14 L14 -14 M-14 -14 L14 14" stroke="#8a8a8a" stroke-width="4" stroke-linecap="round"/></g>
  <g fill="#2e4a22"><circle cx="16" cy="70" r="12"/><circle cx="30" cy="64" r="11"/><circle cx="140" cy="68" r="12"/></g>
  ${person(26, 92, '#3e3a2e', '<path d="M-9 -27 C-9 -42 9 -42 9 -27 L7 -22 H-7z" fill="#2b2a24"/>')}
  ${person(136, 94, '#2e5fa3', helmet + spear)}
</svg>`;

/**
 * Carta schematica del regno: i feudi in gioco, i confini del signore di
 * turno, la pedina dei briganti. `pick` rende cliccabili alcuni feudi.
 */
function miniMap(g: Game, opts: { highlight?: number[] } = {}): string {
  const st = ss(g), ps = g.state.players, me = g.state.current;
  const near = neighbors(g, me);
  const lines = near.map(i => {
    const [x1, y1] = MAP_POS[ps[me].feudo], [x2, y2] = MAP_POS[ps[i].feudo];
    return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#8b2a1e" stroke-width="5" stroke-dasharray="14 10"/>`;
  }).join('');
  const dots = ps.map((p, i) => {
    const [x, y] = MAP_POS[p.feudo];
    const cls = i === me ? 'mm-me' : near.includes(i) ? 'mm-near' : 'mm-far';
    const mark = opts.highlight?.includes(i) ? `<circle cx="${x}" cy="${y}" r="34" fill="none" stroke="#e3bb4f" stroke-width="6"/>` : '';
    // un feudo caduto resta sulla carta, grigio e sbarrato
    const fallen = p.caduto !== undefined ? `<path d="M${x - 16} ${y - 16} L${x + 16} ${y + 16} M${x - 16} ${y + 16} L${x + 16} ${y - 16}" stroke="#2b2118" stroke-width="5"/>` : '';
    const besieged = siegesOn(st, i).length ? swords(x - 30, y - 30) : '';
    return `<g class="${cls}">${mark}<circle cx="${x}" cy="${y}" r="20" fill="${p.caduto !== undefined ? '#8a8a8a' : i === me ? '#2e5fa3' : near.includes(i) ? '#8b2a1e' : '#8a6b3e'}" stroke="#2b2118" stroke-width="3"/>${fallen}${besieged}
      <text x="${x}" y="${y + 52}" text-anchor="middle" font-size="30" fill="#2b2118">${FEUDI[p.feudo]}</text></g>`;
  }).join('');
  const band = st.brigands !== null ? brigandToken(MAP_POS[ps[st.brigands].feudo][0] + 30, MAP_POS[ps[st.brigands].feudo][1] - 30, 24) : '';
  return `<svg viewBox="0 0 ${MAP_SIZE.w} ${MAP_SIZE.h}" class="mini-map" role="img" aria-label="carta dei confini">
    ${mapBackground()}
    ${lines}${dots}${band}</svg>`;
}

/** Un soldato con lancia e scudo, a metà della freccia di una marcia: `k` il colore di chi lo manda. */
const soldatoInMarcia = (x: number, y: number, k: string, quanti: string) => `<g class="cg-soldato" transform="translate(${x} ${y})">
  <path d="M10 -30 L14 16" stroke="#5a3d26" stroke-width="3" stroke-linecap="round"/><path d="M8 -36 l2 -8 3 8z" fill="#9aa0a6" stroke="#4a4640"/>
  <path d="M-8 -4 h16 l3 18 h-22z" fill="${k}" stroke="#2b2118" stroke-width="2"/>
  <path d="M-6 14 l-3 14 M6 14 l3 14" stroke="#2b2118" stroke-width="4" stroke-linecap="round"/>
  <circle cy="-12" r="8" fill="#e8b88a" stroke="#2b2118" stroke-width="2"/><path d="M-9 -14 q9 -12 18 0z" fill="#8a8f96" stroke="#2b2118" stroke-width="1.5"/>
  <path d="M-20 -6 q-5 12 0 22 q8 -2 10 -11 q-2 -9 -10 -11z" fill="#8b2a1e" stroke="#2b2118" stroke-width="2"/>
  <rect x="-30" y="32" width="60" height="22" rx="4" fill="#f6ead0" stroke="#5a3d26" stroke-width="1.5"/><text y="48" text-anchor="middle" font-size="16" fill="#2b2118">${quanti}</text></g>`;

/** La freccia di una marcia, dalla città di chi parte a quella assalita (si ferma prima del punto). */
function frecciaMarcia(da: number, a: number, k: string, quanti: string): string {
  const [x1, y1] = MAP_POS[da], [x2, y2] = MAP_POS[a], d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d;
  const ex = x2 - ux * 16, ey = y2 - uy * 16, px = -uy * 12, py = ux * 12;
  return `<g class="cg-marcia"><path d="M${x1} ${y1} L${ex - ux * 20} ${ey - uy * 20}" stroke="${k}" stroke-width="7" stroke-linecap="round" opacity=".85"/>
    <path d="M${ex} ${ey} L${ex - ux * 26 + px} ${ey - uy * 26 + py} L${ex - ux * 26 - px} ${ey - uy * 26 - py}z" fill="${k}" stroke="#2b2118" stroke-width="2"/>
    ${soldatoInMarcia((x1 + x2) / 2, (y1 + y2) / 2, k, quanti)}</g>`;
}

/**
 * La carta del menu Guerra, come quella del regno a fine anno: i medaglioni coi volti dei signori e gli anelli dei patti (alleanze
 * e paci), i confini del signore di turno tratteggiati, e per ogni suo esercito in marcia la freccia, col soldato a metà strada.
 */
function cartaGuerra(g: Game, st: SpadeState): string {
  const ps = g.state.players, me = g.state.current, vivi = ps.map((_, i) => i).filter(i => ps[i].caduto === undefined);
  const confini = neighbors(g, me).map(i => {
    const [x1, y1] = MAP_POS[ps[me].feudo], [x2, y2] = MAP_POS[ps[i].feudo];
    return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#8b2a1e" stroke-width="4" stroke-dasharray="12 9" opacity=".7"/>`;
  }).join('');
  const marce = campaignsBy(st, me).map(c => frecciaMarcia(ps[me].feudo, ps[c.target].feudo, playerColor(me), `${n(c.n)} soldati`)).join('');
  const assedi = siegesBy(st, me).map(x => { const [x2, y2] = MAP_POS[ps[x.target].feudo]; return swords(x2 + 26, y2 - 26); }).join('');
  const band = st.brigands !== null ? brigandToken(MAP_POS[ps[st.brigands].feudo][0] + 30, MAP_POS[ps[st.brigands].feudo][1] - 30, 24) : '';
  return `<div class="ext-map carta-guerra">${renderRealmMap(vivi.map(i => ps[i]), anelliPatti(st, g.state) + assedi + marce + band, vivi, confini, voltiSignori(g.state, vivi))}</div>`;
}

/** Il patto col signore `i`, a parole, per la tabella della guerra e dei trattati ('' se non c'è). */
function pattoCon(g: Game, st: SpadeState, i: number): string {
  const me = g.state.current, t = treatyOf(g, me, i);
  if (allyOf(st, me) === i) return '<br><small class="patto patto-alleato">vostro alleato</small>';
  if (t) return `<br><small class="patto patto-pace">in pace fino al ${900 + t.fino}</small>`;
  return allyOf(st, i) !== null && allyOf(st, i) !== me ? `<br><small>alleato di ${esc(g.state.players[allyOf(st, i)!].name)}</small>` : '';
}

/** Le colonne della situazione di un signore, come le vede chi muove guerra: distanza, difesa (con la spia, i soldati), ricchezze. */
function situazioneDi(g: Game, st: SpadeState, i: number): string {
  const me = g.state.current, d = g.state.players[i], anni = travelYears(g, me, i), cat = catapultsOf(st, me);
  const known = knownSoldiers(g, me, i);
  const breach = st.mura[i] && cat ? `<br><small>con ${Math.min(cat, st.mura[i] * CATAPULTS_PER_RING)} trabucchi: ${known === null ? 'almeno ' : ''}${n(defenseOf(d, known ?? 0, st.mura[i], cat))}</small>` : '';
  const defense = known === null
    ? `almeno ${n(defenseOf(d, 0, st.mura[i]))}<br><small>soldati: ?, ${st.mura[i]} mura</small>${breach}`
    : `${n(defenseOf(d, known, st.mura[i]))}<br><small>${n(known)} soldati, ${st.mura[i]} mura</small>${breach}`;
  return `<th scope="row" data-label="Feudo">${feudoCell(d, pattoCon(g, st, i))}</th>
      <td data-label="Distanza">${anni === 1 ? 'confinante' : 'lontano'}<br><small>ritorno: ${anni === 1 ? '1 anno' : '2 anni'}</small></td>
      <td data-label="Difesa">${defense}</td>
      <td data-label="Ricchezze">${n(Math.max(0, d.scudi))} scudi<br><small>${n(d.grano)} grano, ${n(d.servi)} servi</small></td>`;
}

/** Il foglio del trattato, e sotto la cartina la situazione dei signori: per capire se conviene firmare. */
const conSituazione = (g: Game, t: Parameters<typeof foglioTrattato>[1]) => foglioTrattato(g, t) + situazioneSignori(g, ss(g));

/** La situazione dei signori sotto la cartina di un trattato: la stessa tabella del menu Guerra, senza i pulsanti. */
function situazioneSignori(g: Game, st: SpadeState): string {
  const me = g.state.current, ps = g.state.players;
  const altri = ps.map((_, i) => i).filter(i => i !== me && ps[i].caduto === undefined).sort((a, b) => travelYears(g, me, a) - travelYears(g, me, b));
  if (!altri.length) return '';
  return `<h3 class="tr-situazione">La situazione dei signori</h3><table class="ext-table war-table"><thead><tr><th>Feudo</th><th>Distanza</th><th>Difesa</th><th>Ricchezze</th></tr></thead>
    <tbody>${altri.map(i => `<tr>${situazioneDi(g, st, i)}</tr>`).join('')}</tbody></table>
    <p class="hint">Vostro esercito: <b>${n(st.soldati[me])}</b> soldati, ${st.mura[me]} mura; difesa del feudo ${n(defenseOf(g.player, st.soldati[me], st.mura[me]))}.</p>`;
}

/**
 * Dipinto dell'esito di una guerra: il feudo saccheggiato se l'assalto riesce; se è
 * respinto, i difensori in festa sulle mura, o le mura che reggono all'assedio.
 */
export const battleArt = (w: Pick<WarResult, 'win' | 'round'>): string => (w.win ? 'esito-sconfitta' : (w.round ?? 1) > 1 ? 'esito-mura' : 'esito-vittoria');

/** Quante vittorie fanno cadere un feudo assediato (siegeNeed), a parole. */
const needRule = `da 1 a ${SIEGE_FALL_WINS} vittorie: una, più una per cerchia di mura in piedi (fino a due), una o due se il feudo ha più di ${n(SIEGE_SERVI_STEPS[0])} o ${n(SIEGE_SERVI_STEPS[1])} servi, una se ha almeno ${SIEGE_SOLDATI_STEP} soldati; una in meno per ogni sconfitta subita negli ultimi ${SIEGE_MORALE_YEARS} anni nelle guerre per le risorse (fino a ${SIEGE_MORALE_MAX}), perché il morale è a terra. Mura abbattute e servi uccisi avvicinano la caduta`;

// ---------------------------------------------------------------- testi

/** Quando torna a casa la schiera di una guerra. */
const homeword = (w: WarResult) => {
  const anni = w.anni ?? 1, left = w.sent - w.attackerLost;
  if (left <= 0) return '';
  if (w.siege) return ` I ${n(left)} superstiti restano ad assediare il feudo: torneranno all'assalto ogni anno, finché non cade o non togliete l'assedio.`;
  return ` I ${n(left)} superstiti sono in marcia: ${anni === 1 ? 'un anno' : 'due anni'} di viaggio, a casa all'inizio del ${900 + w.q + 1 + anni}. Fino ad allora non difendono il feudo.`;
};

/** Catapulte in campo, perdute e mura abbattute. */
const siegeworks = (w: WarResult, mine: boolean) => {
  const out: string[] = [];
  if (w.cat) out.push(`${mine ? 'I vostri' : 'I suoi'} ${n(w.cat)} trabucchi ${w.catLost ? `hanno battuto le mura (${plural(w.catLost, 'è andato distrutto', 'sono andati distrutti')})` : 'hanno battuto le mura'}.`);
  if (w.rings) out.push(`Una cerchia di mura è crollata.`);
  if (w.bombard) out.push(`I trabucchi, più forti delle mura, hanno colpito le case: ${plural(w.bombard, 'servo è morto', 'servi sono morti')} sotto il loro tiro.`);
  return out.length ? ` ${out.join(' ')}` : '';
};

/** Carte di guerra in battaglia: mercenari e traditori (svelati solo ora). */
function cardWords(w: WarResult, forAttacker: boolean): string {
  const out: string[] = [];
  if (forAttacker) {
    if (w.merc) out.push(`Con le vostre schiere hanno combattuto ${n(w.merc)} mercenari, che ora se ne vanno.`);
    if (w.traditore === 'aperte') out.push(`Il traditore ha mantenuto la parola: una porta si è aperta e il nemico ha combattuto con ${TRADITORE_MURA} cerchie di mura in meno.`);
    if (w.traditore === 'chiuse') out.push('Le porte sono rimaste chiuse: il traditore non si è visto.');
    if (w.mercDef) out.push('Fra i difensori c\'erano mercenari che le vostre spie non avevano visto.');
  } else {
    if (w.mercDef) out.push(`I ${n(w.mercDef)} mercenari del fortino hanno combattuto con voi, e ora se ne vanno.`);
    if (w.tradito) out.push(`<b>Il traditore faceva il doppio gioco!</b> Nella notte dell'assalto ha aperto una porta delle vostre mura: avete combattuto con ${TRADITORE_MURA} cerchie in meno.`);
  }
  return out.length ? ` ${out.join(' ')}` : '';
}

/** Quel che si è pagato per la resa: "200 servi", con gli scudi per quel che mancava. */
const prezzoResa = (w: WarResult) => (w.resa ? [w.resa.qty ? quantoResa(w.resa.in, w.resa.qty) : '', w.resa.scudi ? quantoResa('scudi', w.resa.scudi) : ''].filter(Boolean).join(' e ') : '');

/** La resa sul campo (battaglie animate), dopo il racconto della battaglia. */
function resaWords(w: WarResult, forAttacker: boolean): string {
  if (!w.resa) return '';
  const x = prezzoResa(w);
  return forAttacker
    ? ` <b>Il nemico si è arreso</b>${x ? `: per le condizioni che avete dettato ha pagato <b>${x}</b>` : ''}.`
    : ` <b>Vi siete arresi</b>${x ? `: per le condizioni avete pagato <b>${x}</b>` : ''}, e il nemico è tornato a casa.`;
}

function warText(w: WarResult, ps: Player[], forAttacker: boolean): string {
  return warTextBase(w, ps, forAttacker) + resaWords(w, forAttacker) + allyWords(w, ps, forAttacker) + cardWords(w, forAttacker);
}

/** Alleanze: chi ha combattuto con l'assalitore (attacco comune), e chi ha mandato soldati in difesa. */
function allyWords(w: WarResult, ps: Player[], forAttacker: boolean): string {
  let out = '';
  const x = w.alleato;
  if (x) {
    const loot = [x.scudi ? `${n(x.scudi)} scudi` : '', x.grano ? `${n(x.grano)} misure di grano` : ''].filter(Boolean).join(' e ');
    out += forAttacker
      ? ` <b>Attacco comune</b>: con voi ha combattuto il vostro alleato ${who(ps[x.owner])}, con ${plural(x.sent, 'soldato', 'soldati')}; ne ha perduti ${n(x.lost)}${loot ? `, e la sua parte del bottino è di ${loot}` : ''}.`
      : ` Con lui marciava il suo alleato ${who(ps[x.owner])}, con altri ${plural(x.sent, 'soldato', 'soldati')}.`;
  }
  if (w.aiuto) out += forAttacker
    ? ` Il nemico era difeso anche da ${plural(w.aiuto.n, 'soldato', 'soldati')} di un suo alleato.`
    : ` Nella difesa vi hanno aiutato ${plural(w.aiuto.n, 'soldato', 'soldati')} del vostro alleato${w.aiuto.lost ? `: ne sono caduti ${n(w.aiuto.lost)}` : ''}.`;
  return out;
}

function warTextBase(w: WarResult, ps: Player[], forAttacker: boolean): string {
  const A = who(ps[w.attacker]), D = who(ps[w.defender]);
  const spoils = [w.scudi ? `${n(w.scudi)} scudi` : '', w.grano ? `${n(w.grano)} misure di grano` : '', w.acri ? `${n(w.acri)} acri di terra` : ''].filter(Boolean).join(', ') || 'ben poco';
  const round = (w.round ?? 1) > 1 ? `${w.round}° assalto dell'assedio. ` : '';
  const slain = w.serviLost ? ` e ${n(w.serviLost)} servi` : '';
  if (forAttacker) {
    if (w.fell) return `${round}<b>${D} è caduto!</b> Il feudo è vostro: prendete <b>${spoils}</b> e metà dei servi rimasti. Il suo signore esce dalla partita.${siegeworks(w, true)}${homeword({ ...w, siege: false })}`;
    return w.win
      ? `${round}Vittoria! Le vostre schiere hanno travolto le difese di ${D} e portano via <b>${spoils}</b>. Avete perduto ${plural(w.attackerLost, 'soldato', 'soldati')}; il nemico ${plural(w.defenderLost, 'soldato', 'soldati')}${slain}.${siegeworks(w, true)}${homeword(w)}`
      : `${round}Respinti! Le mura e la guarnigione di ${D} hanno retto. Sono caduti ${plural(w.attackerLost, 'vostro soldato', 'vostri soldati')}; il nemico ne ha perduti ${n(w.defenderLost)}.${siegeworks(w, true)}${homeword(w)}`;
  }
  const how = w.goal === 'distruzione' ? 'per distruggerlo' : 'per le risorse';
  return w.win
    ? `${round}${A} ha assalito il vostro feudo ${how} con ${n(w.sent)} soldati e ha vinto: vi ha tolto <b>${spoils}</b>. Sono caduti ${plural(w.defenderLost, 'vostro soldato', 'vostri soldati')}${slain}.${siegeworks(w, false)}${w.siege ? ` <b>Il suo esercito resta sotto le vostre mura</b>: tornerà all'assalto l'anno prossimo. Arruolate, alzate le mura o proponetegli la pace.` : ''}`
    : `${round}${A} ha assalito il vostro feudo ${how} con ${n(w.sent)} soldati, ma le vostre difese hanno retto! Il nemico ha perduto ${n(w.attackerLost)} uomini, voi ${n(w.defenderLost)}.${siegeworks(w, false)}${w.siege ? ' Ma il suo esercito non se ne va: l\'assedio continua.' : ''}`;
}

/** Racconto della battaglia per tutti, a fine anno: chi, quanti, come è finita. */
function battleTale(w: WarResult, ps: Player[]): string {
  const A = who(ps[w.attacker]), D = who(ps[w.defender]);
  const spoils = [w.scudi ? `${n(w.scudi)} scudi` : '', w.grano ? `${n(w.grano)} misure di grano` : ''].filter(Boolean).join(' e ');
  const round = (w.round ?? 1) > 1 ? `Al ${w.round}° assalto dell'assedio, ` : '';
  const x = w.alleato;
  const head = x
    ? `${round}${A} e il suo alleato ${who(ps[x.owner])} hanno assalito insieme il feudo di ${D} ${w.goal === 'distruzione' ? 'per distruggerlo' : 'per le risorse'} con ${n(w.sent + x.sent)} soldati${(w.cat ?? 0) + x.cat ? ` e ${plural((w.cat ?? 0) + x.cat, 'trabucco', 'trabucchi')}` : ''}.`
    : `${round}${A} ha assalito il feudo di ${D} ${w.goal === 'distruzione' ? 'per distruggerlo' : 'per le risorse'} con ${n(w.sent)} soldati${w.cat ? ` e ${plural(w.cat, 'trabucco', 'trabucchi')}` : ''}.`;
  if (w.fell) return `${head} <b>Il feudo è caduto</b>: ${D} esce dalla partita.`;
  const tale = battleTaleBody(w, head, spoils);
  // il doppio gioco si racconta a tutti; i mercenari e il traditore dell'assalitore no (restano segreti)
  return w.tradito ? `${tale} Si dice che un traditore abbia aperto una porta ai nemici.` : tale;
}

const SPADE_INCROCIATE = `<svg viewBox="-30 -30 60 60" class="bt-spade" aria-hidden="true">
  <g stroke-linecap="round"><path d="M-20 -20 L18 18 M20 -20 L-18 18" stroke="#d9d4c8" stroke-width="5"/><path d="M-20 -20 L18 18 M20 -20 L-18 18" stroke="#6f6a60" stroke-width="1.5"/>
  <path d="M8 14 L14 8 M-8 14 L-14 8" stroke="#d9a93a" stroke-width="5"/><path d="M16 16 l7 7 M-16 16 l-7 7" stroke="#6b4a2c" stroke-width="6"/></g></svg>`;

/**
 * La scena di fine anno di una battaglia: il titolo dice chi ha vinto o perso dove (dal punto di vista del giocatore
 * umano coinvolto, se c'è), i due schieramenti, la vignetta, i conti dei caduti e del bottino, il cronista e i fatti.
 * La musica (vittoria o scongiuro) e l'effetto (spade, o mura che crollano) partono appena compare.
 */
export function sceneBattaglia(w: WarResult, ps: Player[]): YearScene {
  const A = ps[w.attacker], D = ps[w.defender], place = FEUDI[D.feudo];
  const umanoA = !A.bot, umanoD = !D.bot;
  // il protagonista: l'umano che ha combattuto (prima l'assalitore); fra signori del computer, l'assalitore
  const daD = !umanoA && umanoD;
  const chi = daD ? D : A, vinto = daD ? !w.win : w.win;
  const esito: YearScene['esito'] = umanoA || umanoD ? (vinto ? 'vinta' : 'persa') : 'altrui';
  const title = `${titleName(chi.title)} ${esc(chi.name)} ha ${vinto ? 'vinto' : 'perso'} a ${place}`;
  const round = w.round ?? 1;
  const sotto = [round > 1 ? `Assedio di ${place}, ${round}° assalto` : `Battaglia di ${place}`, w.fell ? 'il feudo è caduto' : ''].filter(Boolean).join(' · ');
  // la vignetta dipinta: la battaglia è il momento forte dell'anno
  const figura = `<figure class="comic illustrata battaglia"><img class="comic-art" src="${illustrationUrl(battleArt(w))}" alt="${esc(title)}" width="1000" height="667"></figure>`;
  const lato = (p: Player, ruolo: string, forze: string, vince: boolean) => `<div class="bt-lato ${vince ? 'vince' : 'perde'}">
      ${stemma(p.feudo, FEUDI[p.feudo])}${iconaVocazione(p.vocazione)}
      <div><b>${titleName(p.title)} ${esc(p.name)}</b><small>${ruolo} · ${FEUDI[p.feudo]}</small><small>${forze}</small></div>
      <span class="bt-timbro">${vince ? (p === A && w.fell ? 'conquista' : 'vince') : 'perde'}</span>
    </div>`;
  const forzeA = `${plural(w.sent + (w.alleato?.sent ?? 0), 'soldato', 'soldati')}${(w.cat ?? 0) + (w.alleato?.cat ?? 0) ? `, ${plural((w.cat ?? 0) + (w.alleato?.cat ?? 0), 'trabucco', 'trabucchi')}` : ''}${w.alleato ? ` con ${esc(ps[w.alleato.owner].name)}` : ''}`;
  const forzeD = w.aiuto ? `con ${plural(w.aiuto.n, 'soldato', 'soldati')} alleati` : 'le mura e la guarnigione';
  const bottino = [w.scudi ? `${n(w.scudi)} scudi` : '', w.grano ? `${n(w.grano)} grano` : '', w.acri ? `${n(w.acri)} acri` : ''].filter(Boolean).join(', ');
  const conti = [
    `<span><small>caduti di ${esc(A.name)}</small><b>${n(w.attackerLost + (w.alleato?.lost ?? 0))}</b></span>`,
    `<span><small>caduti di ${esc(D.name)}</small><b>${n(w.defenderLost)}</b></span>`,
    w.serviLost + (w.bombard ?? 0) ? `<span><small>servi uccisi</small><b>${n(w.serviLost + (w.bombard ?? 0))}</b></span>` : '',
    w.rings ? `<span><small>mura crollate</small><b>${w.rings}</b></span>` : '',
    prezzoResa(w) ? `<span class="bt-bottino"><small>per la resa</small><b>${prezzoResa(w)}</b></span>` : '',
    w.win && bottino ? `<span class="bt-bottino"><small>bottino</small><b>${bottino}</b></span>` : '',
  ].filter(Boolean).join('');
  const html = `<div class="bt bt-${esito}">
    <div class="bt-fronti">${lato(A, 'assalitore', forzeA, w.win)}${SPADE_INCROCIATE}${lato(D, 'difensore', forzeD, !w.win)}</div>
    ${figura}
    <div class="bt-conti">${conti}</div>
    <blockquote class="bt-cronista"><span class="bt-firma">Dalla cronaca di frate Ademaro, che ha visto tutto (da lontano)</span>
      <p>${cronacaBattaglia(w, ps).join(' ')}</p></blockquote>
    <p class="bt-fatti">${battleTale(w, ps)}</p>
  </div>`;
  return {
    title, sotto, esito, html,
    musica: esito === 'vinta' ? 'vittoria' : esito === 'persa' ? 'sconfitta' : 'battaglia',
    effetto: w.cat || w.rings || w.fell ? 'crollo' : 'spade',
  };
}

function battleTaleBody(w: WarResult, head: string, spoils: string): string {
  const shots = w.bombard ? ` Il tiro dei trabucchi ha ucciso ${plural(w.bombard, 'servo', 'servi')}.` : '';
  if (!w.win) return `${head} <b>Le difese hanno retto</b>: l'assalitore lascia sul campo ${plural(w.attackerLost, 'soldato', 'soldati')}.${shots}`;
  return `${head} <b>${w.resa ? "Il difensore si è arreso" : "Le difese sono crollate"}</b>${prezzoResa(w) ? `, e ha pagato ${prezzoResa(w)}` : ""}${spoils ? `: bottino di ${spoils}` : ''}${w.rings ? ', e una cerchia di mura è crollata' : ''}.${shots}${w.siege ? " L'esercito resta sotto le mura: l'assedio continua." : ''}`;
}

/** Le notizie della protezione (e dell'alleanza sciolta con un mercante): le scrive protezione-view.ts. */
const isProt = (d: Dispatch): d is Parameters<typeof protDispatchItem>[0] => d.k.startsWith('prot') || d.k === 'allianceSciolta';

function dispatchItem(d: Dispatch, st: GameState): ScrollItem {
  if (d.k === 'condotteAperte' || d.k === 'condottaTornata') return condottaDispatchItem(d, st);
  if (d.k === 'chiamataEsito' || d.k === 'giogoRata') return giogoDispatchItem(d, st);
  if (d.k === 'casata') return dispaccioCasata(d.d, st);
  if (isProt(d)) return protDispatchItem(d, st);
  if (d.k === 'attacked') return { title: d.war.win ? (d.war.siege ? 'Sotto assedio' : 'Il feudo è stato saccheggiato') : 'Assalto respinto', from: 'dalle mura', body: warText(d.war, st.players, false) };
  if (d.k === 'battle') return { title: d.war.fell ? 'Il feudo nemico è caduto' : d.war.win ? `Vittoria a ${FEUDI[st.players[d.war.defender].feudo]}` : `Sconfitta a ${FEUDI[st.players[d.war.defender].feudo]}`, from: 'dal campo di battaglia', body: warText(d.war, st.players, true) };
  if (d.k === 'siege') return { title: d.war.fell ? 'Il feudo nemico è caduto' : d.war.win ? "L'assalto è riuscito" : "L'assalto è fallito", from: "dal campo dell'assedio", body: warText(d.war, st.players, true) };
  if (d.k === 'returned') return {
    title: 'I soldati sono tornati',
    from: 'dalla strada',
    body: d.franchi
      ? `Dalla guerra dei Franchi contro gli Ungari <b>${plural(d.n, 'soldato è tornato', 'soldati sono tornati')}</b> al fortino: gli altri sono rimasti sui campi di battaglia. Di nuovo difendono il feudo e si possono mandare in guerra o congedare.`
      : `Dopo ${d.anni === 1 ? 'un anno' : 'due anni'} di marcia dal feudo di ${who(st.players[d.from])}, <b>${plural(d.n, 'soldato è tornato', 'soldati sono tornati')}</b> al fortino${d.cat ? ` con ${plural(d.cat, 'trabucco', 'trabucchi')}` : ''}${d.lost ? `; ${plural(d.lost, 'è morto', 'sono morti')} di malattia per via` : ', tutti sani'}. Di nuovo difendono il feudo e si possono mandare in guerra o congedare.`,
  };
  if (d.k === 'peaceAnswer') return d.ok
    ? { title: 'Pace accettata', from: "dal campo dell'assedio", body: `${who(st.players[d.by])} ha accettato la vostra proposta: pagati <b>${n(d.scudi)} scudi</b>, il suo esercito toglie l'assedio e torna a casa.` }
    : { title: 'Pace respinta', from: "dal campo dell'assedio", body: `${who(st.players[d.by])} ha respinto la vostra offerta di ${n(d.scudi)} scudi: <b>l'assedio continua</b>. Potrete fare un'altra proposta l'anno prossimo.` };
  if (d.k === 'peace') return { title: 'Pace comprata', from: "dal campo dell'assedio", body: `${who(st.players[d.by])} ha comprato la pace per <b>${n(d.scudi)} scudi</b>: il vostro esercito toglie l'assedio e si rimette in marcia verso casa.` };
  if (d.k === 'truce') return d.siege
    ? { title: 'Tregua di Dio', from: "dal campo dell'assedio", body: `${who(st.players[d.by])} ha invocato la tregua di Dio: quest'anno il vostro assedio non ha dato l'assalto, ma nel campo la malattia continua. Si tornerà all'assalto l'anno prossimo.` }
    : { title: 'Tregua di Dio', from: 'dalla marcia', body: `${who(st.players[d.by])} ha invocato la tregua di Dio: il vostro esercito si è fermato e darà battaglia alla fine dell'anno prossimo.` };
  if (d.k === 'peste') {
    const mio = d.di === st.current, chi = mio ? 'Il vostro esercito' : `L'esercito di ${who(st.players[d.di])}`;
    const dove = d.a === st.current ? 'la vostra città' : `la città di ${who(st.players[d.a])}`;
    return {
      title: 'In fuga dalla peste', from: d.siege ? "dal campo dell'assedio" : 'dalla marcia',
      body: `${chi} ha trovato la peste: ${dove} è appestata, e ${d.siege ? "l'assedio è tolto" : "non c'è stata battaglia"}. ${plural(d.n, 'uomo torna', 'uomini tornano')} indietro; ${d.lost === 1 ? 'uno è morto' : `${n(d.lost)} sono morti`} per strada.`,
    };
  }
  if (d.k === 'lifted') return { title: "L'assedio è finito", from: 'dalle mura', body: `${who(st.players[d.by])} non vi assedia più: il suo esercito se ne va.` };
  if (d.k === 'treatyAnswer') {
    const P = who(st.players[d.by]), gift = d.dono ? ` Il dono di ${n(d.dono)} scudi torna nelle vostre casse.` : '';
    if (d.ok) return { title: 'Pace firmata', from: "dall'ambasceria", body: `${P} ha accettato il vostro trattato: <b>pace fino alla fine del ${900 + d.fino!}</b>${d.dono ? `, e il vostro dono di ${n(d.dono)} scudi è suo` : ''}. Fino ad allora nessuno dei due può muovere guerra all'altro.` };
    if (d.scaduta) return { title: 'Nessuna risposta', from: "dall'ambasceria", body: `${P} non ha risposto alla vostra proposta di pace, che decade.${gift}` };
    return { title: 'Pace respinta', from: "dall'ambasceria", body: `${P} ha respinto la vostra proposta di pace per ${d.anni} anni.${gift}` };
  }
  if (d.k === 'treatyRecall') return { title: "L'esercito torna indietro", from: 'dalla marcia', body: `Con la pace firmata, i ${n(d.n)} soldati in marcia contro ${who(st.players[d.target])} hanno fatto dietrofront e tornano al fortino.` };
  if (d.k === 'treatyEnd') return { title: 'Il trattato è scaduto', from: "dall'ambasceria", body: `Il trattato di pace con ${who(st.players[d.with])} è scaduto: da quest'anno ciascuno dei due può di nuovo muovere guerra all'altro, o proporre una nuova pace.` };
  if (d.k === 'allianceAnswer') {
    const P = who(st.players[d.by]);
    if (d.ok) return { title: 'Alleanza firmata', from: "dall'ambasceria", body: `${P} ha accettato la vostra alleanza. Fra voi niente guerra; potete assalire insieme lo stesso nemico, se i vostri eserciti arrivano nello stesso anno, e chiedervi aiuto in difesa, a turno.` };
    return d.scaduta
      ? { title: 'Nessuna risposta', from: "dall'ambasceria", body: `${P} non ha risposto alla vostra proposta d'alleanza, che decade.` }
      : { title: 'Alleanza respinta', from: "dall'ambasceria", body: `${P} ha respinto la vostra proposta d'alleanza.` };
  }
  if (d.k === 'pattoTradito') return { title: d.alleanza ? "L'alleanza è rotta" : 'La pace è rotta', from: "dall'ambasceria", body: `${who(st.players[d.by])} ha scoperto che il fellone lo avete mandato voi: ${d.alleanza ? "l'alleanza è rotta" : 'la pace è rotta'}, e fra voi la guerra è di nuovo possibile.${d.tornano ? ` ${plural(d.tornano, 'soldato in viaggio torna', 'soldati in viaggio tornano')} indietro.` : ''}` };
  if (d.k === 'allianceEnd') return { title: "L'alleanza è rotta", from: "dall'ambasceria", body: `${who(st.players[d.by])} ha rotto la vostra alleanza: si torna come prima, e fra voi la guerra è di nuovo possibile.${d.tornano ? ` ${plural(d.tornano, 'soldato in viaggio torna', 'soldati in viaggio tornano')} indietro.` : ''}` };
  if (d.k === 'aidAnswer') {
    const P = who(st.players[d.by]);
    if (d.scaduta) return { title: 'Nessuna risposta', from: "dall'ambasceria", body: `${P} non ha risposto alla vostra richiesta d'aiuto, che decade. Potete chiederlo di nuovo.` };
    if (!d.ok) return { title: 'Aiuto negato', from: "dall'ambasceria", body: `${P} non vi manda aiuto quest'anno. Potete chiederlo di nuovo.` };
    if (d.scudi) return { title: 'Aiuto in scudi', from: "dall'ambasceria", body: `${P}, signore mercante, non manda la sua milizia ma <b>${n(d.scudi)} scudi</b> per armare la difesa. Ora tocca a voi aiutarlo, prima di poter chiedere ancora.` };
    return { title: 'Arrivano gli alleati', from: "dall'ambasceria", body: `${P} vi manda <b>${plural(d.n, 'soldato', 'soldati')}</b>: difenderanno il vostro feudo alla fine del ${900 + (d.arrive ?? 0)}, poi torneranno a casa. Il soldo, ${n(d.n * SOLDO)} scudi, l'avete pagato voi. Ora tocca a voi aiutarlo, prima di poter chiedere ancora.` };
  }
  if (d.k === 'aidGiven') {
    const P = who(st.players[d.to]);
    if (d.scudi) return { title: "L'alleato chiede aiuto", from: "dall'ambasceria", body: `${P} vi ha chiesto aiuto in difesa: come vuole l'alleanza, gli avete mandato <b>${n(d.scudi)} scudi</b>. Ora tocca a voi, la prossima volta che vi servirà.` };
    return { title: "L'alleato chiede aiuto", from: "dall'ambasceria", body: `${P} vi ha chiesto aiuto in difesa: come vuole l'alleanza, ${plural(d.n, 'vostro volontario è partito', 'vostri volontari sono partiti')}, armati a vostre spese. Difenderanno il suo feudo alla fine del ${900 + (d.arrive ?? 0)} e poi torneranno. Ora tocca a voi, la prossima volta che vi servirà.` };
  }
  return {
    title: 'Briganti nel feudo',
    from: 'dai boschi',
    body: `${who(st.players[d.by])} vi ha mandato contro <b>${n(bandaAccampata(st.players[st.current]))} briganti</b>: finché restano, vi sottraggono un quarto delle rendite. Si scacciano con i soldati o si paga loro un riscatto di ${n(riscattoBriganti(st.players[st.current]))} scudi.`,
  };
}

/** Riga finale delle pergamene: quanto resta nel tesoro. */
const treasury = (p: Player) => (p.scudi >= 0 ? `Restano nel tesoro ${n(p.scudi)} scudi.` : `Il tesoro è in debito di ${n(-p.scudi)} scudi presso gli usurai.`);

const reaction = (r: ActionResult, ok: string, p: Player) => (r.ok ? ok : `${pick(['Impossibile', 'Non si può', 'Fermi'])}, ${h(p)}: ${r.reason}.`);

// ---------------------------------------------------------------- pannelli

function muraPanel(g: Game, st: SpadeState): string {
  const me = g.state.current, m = st.mura[me], nuove = muraNuoveOf(st, me), tot = m + nuove, max = tot >= MURA_MAX;
  const rings = Array.from({ length: MURA_MAX }, (_, i) => `<span class="ring ${i < m ? 'on' : i < tot ? 'building' : ''}" aria-hidden="true"></span>`).join('');
  // come le torri di guardia: l'icona, il costo, il pulsante; sotto la spiegazione, da aprire
  return `<div class="build-cards"><div class="build-card">${art.mura}
      <div class="build-body">
        <div class="build-head"><span class="build-title">Mura</span>${max ? '' : `<span class="build-cost">${n(costoMura(g.player))} scudi</span>`}</div>
        <div class="build-owned"><span class="rings">${rings}</span> <b>${m}</b> di ${MURA_MAX} cerchie${nuove ? `, <b>${nuove}</b> in costruzione` : ''}</div>
        <div class="build-owned">difesa <b>${n(defenseOf(g.player, st.soldati[me], m))}</b>${m < MURA_MAX ? `, con un'altra cerchia ${n(defenseOf(g.player, st.soldati[me], m + 1))}` : ''}</div>
        <p class="build-effect">Difesa del feudo: <b>${n(defenseOf(g.player, st.soldati[me], m))}</b>${m < MURA_MAX ? `; con un'altra cerchia ${n(defenseOf(g.player, st.soldati[me], m + 1))}` : ''}. Una cerchia nuova è pronta alla chiusura dell'anno, dopo le battaglie.</p>
        <button data-act="ext" data-op="wall" ${max ? 'disabled' : 'class="primary"'}>${max ? 'Mura al massimo' : 'Innalzate una cerchia'}</button>
      </div>
    </div></div>
    <details class="sensale-info"><summary>Come funzionano le mura</summary><ul class="ext-ledger">
      <li>Una cerchia nuova si costruisce in un anno: è pronta <b>alla chiusura dell'anno, dopo le battaglie</b>. Non difende dall'assalto di quest'anno.</li>
      <li>La difesa del feudo in guerra somma soldati, milizia dei servi e mura.</li>
      <li>Ogni cerchia vale ${WALL_MEN} difensori e moltiplica la difesa: +${Math.round(WALL_BONUS * 100)}% per cerchia. Solo i trabucchi del nemico la annullano: ne servono ${CATAPULTS_PER_RING} per cerchia.</li>
      <li>Contro Longobardi e briganti le perdite di pugna e riscatto calano del ${Math.round(Math.min(1, WALL_EVENT_SHIELD * m) * 100)}%${m < MURA_MAX ? ` (${Math.round(Math.min(1, WALL_EVENT_SHIELD * (m + 1)) * 100)}% con un'altra cerchia)` : ''}.</li>
      <li>Le mura <b>non contano</b> per il rango: sono denaro speso per difendersi.</li>
    </ul></details>`;
}

/** Che cosa dà ciascun livello delle torri di guardia: una torre in più, e la vedetta più precisa. */
const TORRE_LIVELLO = ['', 'una torre di legno accanto alla porta di sud, con un arciere di vedetta', 'una seconda torre, di pietra, a nord: le vedette tirano più vicino al bersaglio', 'la terza torre, alta, a ovest: le frecce delle vedette cadono ancora più precise'];

function torriPanel(g: Game, st: SpadeState): string {
  const me = g.state.current, lv = torriOf(st, me);
  const levels = TORRE_COST.map((c, i) => `<li class="${i < lv ? 'good' : ''}">Livello ${i + 1} (${n(c)} scudi): ${TORRE_LIVELLO[i + 1]}.</li>`).join('');
  const max = lv >= TORRI_MAX;
  // come le carte dei dispendimenti (i mercati, le botteghe): l'icona, il costo, il pulsante; sotto la spiegazione, da aprire
  return `<div class="build-cards"><div class="build-card">${art.torri}
      <div class="build-body">
        <div class="build-head"><span class="build-title">Torri di guardia</span>${max ? '' : `<span class="build-cost">${n(TORRE_COST[lv])} scudi</span>`}</div>
        <div class="build-owned">livello <b>${lv}</b> di ${TORRI_MAX}</div>
        <p class="build-effect">In battaglia, da ogni torre un arciere di vedetta tira frecce sul nemico, più preciso ai livelli alti: un aiuto agli arcieri delle mura.</p>
        <button data-act="ext" data-op="tower" ${max ? 'disabled' : 'class="primary"'}>${max ? 'Torri al livello massimo' : `Alzate le torri al livello ${lv + 1}`}</button>
      </div>
    </div></div>
    <details class="sensale-info"><summary>Come funzionano le torri di guardia</summary><ul class="ext-ledger">
      <li>Le torri servono alla difesa, non all'avviso: che un esercito nemico arriverà sotto le mura alla fine dell'anno lo sanno tutti dall'inizio di quell'anno, con le torri o senza, e la voce dice anche quanti soldati porta, a occhio.</li>
      ${levels}
      <li>Quando il nemico assale la città, su ogni torre di guardia resta un arciere di vedetta che tira frecce a chi passa, anche se gli altri arcieri sono caduti; lo si ferma solo abbattendo la torre col trabucco. Al secondo livello le sue frecce cadono più vicine al bersaglio, al terzo ancora di più.</li>
      <li>Le torri <b>non contano</b> per il rango.</li>
    </ul></details>`;
}

/** L'avviso degli eserciti nemici che arriveranno sotto le mura alla fine di quest'anno: chi li manda e quanti soldati, a occhio. */
function alertBox(g: Game, seen: Campaign[]): string {
  if (!seen.length) return '';
  const ps = g.state.players;
  const rows = seen.map(c => `<li>Da <b>${who(ps[c.owner])}</b>, <b>circa ${n(stimaNemici(c))} soldati</b>${c.cat ? ' con le macchine da assedio' : ''}${c.goal === 'distruzione' ? ' e le salmerie per un lungo assedio' : ''}: arriverà sotto le mura <b>alla fine di quest'anno</b>.</li>`).join('');
  const leva = g.state.phase.kind === 'investimenti' ? 'Nel menu Guerra potete arruolare, anche con la leva forzata.' : 'Nei dispendimenti potete arruolare, anche con la leva forzata.';
  return `<div class="tower-alert" role="alert"><b class="tower-alert-head">Truppe nemiche in avvicinamento!</b><span class="tower-alert-from">lo dicono i mercanti, e in piazza non si parla d'altro</span><ul>${rows}</ul><small>${leva}</small></div>`;
}

/**
 * Gli avvisi delle fazioni amiche (le ondate della partita Regno, src/domain/ondate.ts): chi scende sul reame e in che anno,
 * e se un'alleata andrà a fermarlo per strada.
 */
function ondateBox(g: Game): string {
  const p = g.player, q = g.state.q, aa = avvisiAperti(p, q);
  if (!aa.length) return '';
  const M = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const rows = aa.map(a => {
    const quando = a.q === q ? "<b>quest'anno</b>" : a.q === q + 1 ? "<b>l'anno prossimo</b>" : `<b>nel ${900 + a.q}</b>, fra ${a.q - q} anni`;
    const ferma = chiIntercetta(p, a.f, h => !!g.state.options.condotte && isCondotteYear(a.q) && (COMMITTENTI as readonly string[]).includes(h));
    return `<li>${M(INFO_FAZIONI[a.da].the)} vi mandano a dire che ${quando} scendono <b>${INFO_FAZIONI[a.f].the}</b>, e busseranno a ogni feudo.${ferma ? ` ${M(INFO_FAZIONI[ferma].the)}, vostri alleati, andranno loro incontro e ne fermeranno una parte per strada.` : ''}</li>`;
  }).join('');
  return `<div class="tower-alert" role="alert"><b class="tower-alert-head">Un'orda in arrivo</b><span class="tower-alert-from">ve lo dicono le fazioni amiche: avete il tempo di prepararvi</span><ul>${rows}</ul><small>Arruolate, alzate mura e torri, tenete da parte gli scudi.</small></div>`;
}

/** Nel pannello dell'esercito: l'aiuto in difesa dell'alleato (chiederlo, e quello in arrivo o mandato). */
function aidSection(g: Game, st: SpadeState): string {
  const me = g.state.current, ps = g.state.players, ally = allyOf(st, me), q = g.state.q;
  if (ally === null) return '';
  const A = who(ps[ally]);
  const incoming = aidFor(st, me).map(a => `<li>${plural(a.n, 'soldato', 'soldati')} di ${A} ${a.arrive <= q ? "difendono il vostro feudo fino alla fine dell'anno" : `arriveranno in difesa alla fine del ${900 + a.arrive}`}.</li>`).join('');
  const sent = (st.aiuti ?? []).filter(a => a.owner === me).map(a => `<li>${plural(a.n, 'vostro soldato è', 'vostri soldati sono')} in aiuto a ${A}: ${a.arrive <= q ? 'difendono il suo feudo' : `arriveranno alla fine del ${900 + a.arrive}`}, poi torneranno.</li>`).join('');
  const block = aidBlock(g), pending = aidRequestBy(st, me);
  const room = aidRoom(g, ally), scudi = !!vietato(ps[ally], 'marcia');
  const max = scudi ? Math.floor(room.scudi / AIUTO_SCUDI) : room.soldati;
  const ask = block || max <= 0
    ? `<p class="hint">${pending ? `Avete chiesto ${plural(pending.n, 'soldato', 'soldati')} a ${A}: risponderà nel suo turno.` : block ?? `${A} quest'anno non ha volontari da mandarvi.`}</p>`
    : `<div class="ext-form">
        <label>Chiedere all'alleato <input type="number" name="aid-n" min="1" max="${max}" value="${max}" inputmode="numeric"></label>
        <button data-act="ext" data-op="aidAsk">Chiedete aiuto</button>
      </div>`;
  return `<h3>Aiuto dell'alleato</h3>
    ${incoming || sent ? `<ul class="ext-ledger">${incoming}${sent}</ul>` : ''}${ask}
    ${informazioni(`
      <li>${scudi
        ? `${A} è un signore mercante: la sua milizia non lascia il feudo, ma può mandarvi ${AIUTO_SCUDI} scudi per ogni soldato chiesto: quest'anno fino a <b>${n(room.scudi)} scudi</b>.`
        : `${A} può arruolare per voi quest'anno fino a <b>${plural(max, 'soldato', 'soldati')}</b>, i suoi volontari, armati a sue spese. Il soldo, ${SOLDO} scudo a testa, lo pagate voi. Arrivano ${travelYears(g, ally, me) === 1 ? 'in tempo per la battaglia di fine anno' : "alla fine dell'anno prossimo, dal suo feudo lontano"}, difendono il feudo per quella battaglia e poi tornano a casa.`}</li>
      <li>L'aiuto in difesa fa parte dell'alleanza: l'alleato lo manda senza bisogno di chiedergli il permesso.</li>
      <li>Si chiede a turno, a conti pari: chi l'ha ricevuto non può chiederlo di nuovo finché non ha reso il favore.</li>`)}`;
}

/** Le spiegazioni di un'azione del pannello Esercito, chiuse finché non si aprono. */
const informazioni = (righe: string) => `<details class="ext-info"><summary>Informazioni</summary><ul class="ext-ledger">${righe}</ul></details>`;

/** Quanti uomini: il cursore e il numero esatto (li tiene allineati app.ts, con data-per). */
const quanti = (etichetta: string, name: string, max: number, value: number) => `<label class="con-cursore">${etichetta}<span class="qty-row">
        <input type="range" data-per="${name}" min="0" max="${Math.max(0, max)}" step="1" value="${value}" aria-label="${etichetta}: quanti" ${max <= 0 ? 'disabled' : ''}>
        <input type="number" name="${name}" min="1" max="${max}" value="${value}" inputmode="numeric" aria-label="${etichetta}: numero esatto"></span></label>`;

/** La leva forzata: oltre ai volontari, gli uomini presi nelle botteghe; quanto costa alle rendite e all'umore. */
function levaSection(g: Game): string {
  const p = g.player, room = levaForzataRoom(g), base = Math.max(0, p.servi);
  const canPay = Math.max(0, Math.min(room, Math.floor((p.scudi + p.credito) / RECRUIT_COST)));
  const presi = ss(g).levaForzata?.[g.state.current], gia = presi && presi.q === g.state.q ? presi.n : 0;
  const esempio = Math.max(1, Math.min(room, Math.floor(base * LEVA_FORZATA.quota)));
  return `<h3>Leva forzata</h3>
    <div class="ext-form">
      ${quanti('Prendere', 'leva-n', room, canPay)}
      <button data-act="ext" data-op="levaForzata" ${room <= 0 ? 'disabled' : ''}>Leva forzata</button>
    </div>
    ${gia ? `<p class="hint warn">Quest'anno la leva ha già preso <b>${n(gia)}</b> uomini: mercati e opifici rendono il ${Math.round(perditaBotteghe(gia, presi!.base) * 100)}% in meno.</p>` : ''}
    ${informazioni(`
      <li>Quando i volontari non bastano, i vostri armati vanno a prendere gli uomini nelle botteghe: fino a ${Math.round(LEVA_FORZATA.quota * 100)} servi su cento l'anno${room < Math.floor(base * LEVA_FORZATA.quota) ? `; quest'anno ancora <b>${n(room)}</b>` : ''}. Le armi costano ${RECRUIT_COST} scudi a testa, come per i volontari; con la guerra in vista sono leve inesperte, che quest'anno in battaglia valgono metà di un soldato.</li>
      <li class="warn">Fa male all'economia: mercati e opifici restano senza braccia, e quest'anno rendono ${LEVA_FORZATA.botteghe} volte la quota presa in meno (con ${n(esempio)} uomini, il ${Math.round(perditaBotteghe(esempio, base) * 100)}% in meno; al più il ${Math.round(LEVA_FORZATA.bottegheMax * 100)}%).</li>
      <li class="warn">E fa arrabbiare la gente: l'umore del popolo cala di ${LEVA_FORZATA.umore} punti per ogni servo su cento preso (con ${n(esempio)} uomini, ${rabbiaLeva(esempio, base)} punti).</li>`)}`;
}

/** Le reclute dei borghi amici: solo con i borghi in gioco. */
function recluteSection(g: Game): string {
  const p = g.player;
  if (!p.borghi?.length) return '';
  const da = recluteBorghi(p, g.state.q), room = recluteBorghiRoom(g);
  const canPay = Math.max(0, Math.min(room, Math.floor((p.scudi + p.credito) / RECLUTA_BORGO_COST)));
  const elenco = da.length
    ? `<li>Quest'anno vi mandano reclute ${da.map(r => `<b>${r.nome}</b> (${r.animo === 'devoto' ? 'devoto' : 'riconoscente'}: fino a ${n(r.resta)})`).join(', ')}.</li>`
    : `<li class="warn">Nessun borgo vi manda reclute: vengono solo dai borghi <b>riconoscenti</b> o <b>devoti</b>, e non con la peste.</li>`;
  return `<h3>Reclute dai borghi</h3>
    <div class="ext-form">
      ${quanti('Chiamare', 'borghi-n', room, canPay)}
      <button data-act="ext" data-op="recruitBorghi" ${room <= 0 ? 'disabled' : ''}>Chiama dai borghi</button>
    </div>
    ${informazioni(`${elenco}
      <li>Non sono braccia tolte alla città: i servi restano ai campi e alle botteghe. Ma costano ${RECLUTA_BORGO_COST} scudi a testa (${RECRUIT_COST} di armi e ${BORGHI.reclute.ingaggio} d'ingaggio), più il soldo.</li>
      <li>Ogni figlio mandato in guerra pesa al borgo: la sua gratitudine cala, e chi ne chiede troppi lo raffredda. Un borgo riconoscente ne manda fino a ${Math.round(BORGHI.reclute.riconoscente * 100)} ogni cento anime l'anno, uno devoto fino a ${Math.round(BORGHI.reclute.devoto * 100)}.</li>`)}`;
}

function eserPanel(g: Game, st: SpadeState): string {
  const me = g.state.current, p = g.player, s = st.soldati[me], away = awayOf(st, me), max = maxArmy(p, s + away);
  const cat = catapultsOf(st, me), catAway = catAwayOf(st, me), catRoom = CATAPULT_MAX - cat - catAway;
  const looms = warLooms(g, me), vol = volunteersOf(g, me), room = recruitRoom(g, me);
  // Dinastia a vocazioni: i soldati del mercante sono una milizia, che non marcia e non costruisce catapulte
  const milizia = !!vietato(p, 'marcia'), senzaCatapulte = !!vietato(p, 'catapulte');
  // proposta: quanti se ne possono arruolare davvero, anche con le armi da pagare (tesoro più credito)
  const canArm = Math.max(0, Math.min(room, Math.floor((p.scudi + p.credito) / RECRUIT_COST)));
  const marching = (st.marcia ?? []).filter(m => m.owner === me).map(m => `<li>${n(m.n)} soldati${m.cat ? ` e ${plural(m.cat, 'trabucco', 'trabucchi')}` : ''} di ritorno dal feudo di ${who(g.state.players[m.from])}: a casa all'inizio del ${900 + m.back}.</li>`).join('');
  const going = campaignsBy(st, me).map(c => `<li>${n(c.n)} soldati${c.cat ? ` e ${plural(c.cat, 'trabucco', 'trabucchi')}` : ''} marciano contro ${who(g.state.players[c.target])}: battaglia alla fine del ${900 + c.arrive}.</li>`).join('');
  const sieging = siegesBy(st, me).map(x => `<li>${n(x.n)} soldati${x.cat ? ` e ${plural(x.cat, 'trabucco', 'trabucchi')}` : ''} assediano ${who(g.state.players[x.target])}.</li>`).join('');
  return `${milizia ? `<p class="hint">Siete un signore mercante: i vostri soldati sono la <b>milizia cittadina</b>. Difendono il feudo dagli assalti, dalle orde e dai briganti, ma non lo lasciano mai: niente marce, assedi né saccheggi.</p>` : ''}<div class="ext-stat"><b>${n(s)}</b> soldati nel fortino${away ? `, <b>${n(away)}</b> lontani` : ''}; al massimo ${n(max)} in tutto (${Math.round(armyShare(p) * 100) === 25 ? 'un quarto' : `il ${Math.round(armyShare(p) * 100)}%`} della popolazione${milizia ? `: la milizia è più piccola di un esercito, che arriva a un quarto` : ''})</div>
    ${s + away > 0 ? `<div class="ext-stat">Rango: <b>${nomeRango(rangoOf(st, me))}</b> (${rangoOf(st, me).toFixed(1).replace('.', ',')} su 2): in battaglia valgono ${Math.round(forzaRango(rangoOf(st, me)) * 100)}% di un soldato medio</div>` : ''}
    ${going || marching || sieging || looms ? `<ul class="ext-ledger">${going}${marching}${sieging}
      ${looms ? `<li class="warn"><b>Corre voce di guerra</b>: pochi servi vogliono imbracciare le armi, e chi si arruola ora è una leva inesperta che quest'anno in battaglia vale metà di un soldato.</li>` : ''}</ul>` : ''}
    <h3>Arruolare</h3>
    <div class="ext-form with-art">${soldiersArt}
      ${quanti('Arruolare', 'recruit-n', room, canArm)}
      <button data-act="ext" data-op="recruit" ${room <= 0 ? 'disabled' : ''}>Arruola</button>
    </div>
    ${milizia ? '' : levaSection(g)}
    <div class="ext-form">
      <label>Congedare <input type="number" name="disband-n" min="1" max="${s}" value="${s}" inputmode="numeric"></label>
      <button data-act="ext" data-op="disband" ${s === 0 ? 'disabled' : ''}>Congeda</button>
    </div>
    ${informazioni(`
      <li>Quest'anno si fanno avanti <b>${n(vol)}</b> volontari${room < vol ? `; se ne possono arruolare ancora <b>${n(room)}</b>` : ''}. In pace un servo su dieci accetta le armi; con la guerra in vista uno su venticinque, e la metà se il popolo è scontento.${uominiPartiti(p, g.state.q) ? ` ${plural(uominiPartiti(p, g.state.q), 'uomo partito', 'uomini partiti')} quest'anno per i borghi vicini non si possono più arruolare.` : ''}</li>
      ${milizia ? '' : '<li>Solo i soldati nel fortino difendono il feudo e si possono congedare: chi marcia, assedia o torna resta soldato (e vuole il soldo) fino al ritorno.</li>'}
      <li>Il rango: le reclute valgono l'85% di un soldato medio, i veterani il 120%. ${milizia ? `La milizia sale di rango solo quando respinge un assalto, e non oltre "medio"` : 'Ogni battaglia combattuta, vinta o persa, fa salire di rango chi l\'ha combattuta'}; chi si arruola entra recluta e abbassa la media; perdere più del ${Math.round(RANGO.perdite * 100)}% degli uomini in una battaglia fa scendere il rango (i veterani muoiono).</li>
      <li>Chi difende casa sua è avvantaggiato: per prendervi la città un nemico deve portare il ${Math.round((COMBAT.vantaggioDifesa - 1) * 100)}% di soldati in più dei vostri, e di più ancora se non ha i trabucchi per aprire le mura. I servi non combattono.</li>
      <li>Ogni soldato è un servo tolto al lavoro: rende meno gabelle e mercati.</li>
      <li>Armi: ${RECRUIT_COST} scudi a soldato; soldo: ${SOLDO} scudo a soldato a fine anno, anche a chi è lontano${s + away ? ` (quest'anno ${n((s + away) * SOLDO)})` : ''}.</li>`)}
    ${recluteSection(g)}${senzaCatapulte ? '' : `
    <h3>Trabucchi</h3>
    <div class="ext-stat"><b>${n(cat)}</b> trabucchi nel fortino${catAway ? `, <b>${n(catAway)}</b> lontani` : ''}</div>
    <div class="ext-form with-art">${trebuchetArt}
      <label>Costruire <input type="number" name="catapult-n" min="1" max="${Math.max(0, catRoom)}" value="${Math.max(0, Math.min(CATAPULTS_PER_RING, catRoom))}" inputmode="numeric"></label>
      <button data-act="ext" data-op="catapults" ${catRoom <= 0 ? 'disabled' : ''}>Costruisci (${n(CATAPULT_COST)} scudi l'uno)</button>
    </div>
    ${informazioni(`
      <li>Vanno in guerra con i soldati: ogni ${CATAPULTS_PER_RING} trabucchi aprono una breccia in una cerchia di mura nemica. Senza, le mura danno al difensore un grande vantaggio.</li>
      <li>Nell'assedio per la distruzione, ogni assalto vinto con almeno ${CATAPULTS_PER_RING} trabucchi abbatte una cerchia.</li>
      <li>I trabucchi in più di quelli che servono per le mura colpiscono le case: per ogni ${CATAPULTS_PER_RING} in più muore fino al ${Math.round(BOMBARD_KILL * 100)}% dei servi, vinca o perda l'assalto.</li>
      <li>Costano ${n(CATAPULT_COST)} scudi l'uno e ${CATAPULT_UPKEEP} scudi l'anno di manutenzione; in una sconfitta se ne perdono molti. Al più ${CATAPULT_MAX}.</li>`)}`}${repressSection(g, st)}${aidSection(g, st)}`;
}

/** L'ordine ai soldati del fortino contro le rivolte del popolo. */
function repressSection(g: Game, st: SpadeState): string {
  const me = g.state.current, p = g.player, need = repressNeed(p), s = st.soldati[me], on = reprime(st, me);
  if (!puoReprimere(p)) return `<h3>Contro le rivolte</h3><p class="hint">La milizia di un signore mercante difende la città dai nemici, ma non scende in piazza contro il popolo: se il popolo si rivolta, la rivolta fa il suo corso. Mandare i soldati contro le rivolte è dei guerrieri.</p>`;
  return `<h3>Contro le rivolte</h3>
    <div class="btns">
      <button data-act="ext" data-op="repress" data-on="1" ${on ? 'class="primary" aria-pressed="true"' : 'aria-pressed="false"'}>Reprimere le rivolte</button>
      <button data-act="ext" data-op="repress" data-on="0" ${on ? 'aria-pressed="false"' : 'class="primary" aria-pressed="true"'}>Lasciar fare</button>
    </div>
    ${informazioni(`
      <li>Se il popolo si rivolta, i soldati del fortino possono reprimerlo: con <b>${n(need)}</b> soldati (uno ogni ${Math.round(1 / REPRESS_SHARE)} servi) la rivolta si spegne del tutto, con meno solo in parte. Il grano e il tesoro restano nei vostri forzieri, e negli scontri cadono la metà dei servi che morirebbero senza soldati.</li>
      <li>Ma il popolo bastonato non dimentica: l'umore cala di ${REPRESS_UMORE} punti, e un popolo più scontento si rivolta più spesso.</li>
      <li>Oggi ${s >= need ? `i vostri <b>${n(s)}</b> soldati bastano` : s > 0 ? `i vostri <b>${n(s)}</b> soldati spegnerebbero il ${Math.round((s / need) * 100)}% della rivolta` : 'non avete soldati nel fortino'}.</li>`)}`;
}

/** Attacco comune: l'alleato marcia contro questo feudo; si arriva insieme se la distanza lo consente. */
function jointNote(g: Game, st: SpadeState, target: number): string {
  const me = g.state.current, ally = allyOf(st, me);
  if (ally === null) return '';
  const A = esc(g.state.players[ally].name), mine = (q: number) => g.state.q + travelYears(g, me, target) === q;
  return campaignsBy(st, ally).filter(c => c.target === target).map(c => `<small class="${mine(c.arrive) ? 'good' : ''}">Il vostro alleato ${A} marcia contro di lui: arriva alla fine del ${900 + c.arrive}${c.goal === 'distruzione' ? ', per distruggerlo' : ', per le risorse'}. ${mine(c.arrive)
    ? `Partendo ora arrivereste insieme: <b>attacco comune</b>, se lo scopo è lo stesso.`
    : `Partendo ora arrivereste alla fine del ${900 + g.state.q + travelYears(g, me, target)}: niente attacco comune.`}</small><br>`).join('');
}

function guerraPanel(g: Game, st: SpadeState): string {
  const me = g.state.current, ps = g.state.players, s = st.soldati[me], cat = catapultsOf(st, me);
  const targets = ps.map((_, i) => i).filter(i => i !== me && ps[i].caduto === undefined).sort((a, b) => travelYears(g, me, a) - travelYears(g, me, b));
  const citta = guerraCittaSezione(g);
  if (!targets.length) return `<p>Nel regno non c'è nessun altro signore da assalire.</p>${citta}`;
  const done = st.lastWar[me] === g.state.q;
  const spy = hasSpy(g, me);
  const away = awayOf(st, me);
  const mine = siegesBy(st, me);
  // nei primi anni solo guerre per le risorse: c'è tempo per fortificarsi
  const early = g.state.q < DESTROY_FROM_Q;
  const rows = targets.map(i => {
    const siege = mine.find(x => x.target === i);
    const going = campaignsBy(st, me).filter(c => c.target === i);
    const goingText = going.map(c => `<small>${n(c.n)} vostri soldati in marcia: battaglia alla fine del ${900 + c.arrive}</small><br>`).join('') + jointNote(g, st, i);
    const pact = treatyOf(g, me, i);
    const actions = pact
      ? `<small>trattato di pace fino al ${900 + pact.fino}: niente guerra</small>`
      : siege
      ? `<small>assediato da ${n(siege.n)} vostri soldati (${siege.wins} di ${siegeNeed(g, i)} vittorie)</small><br>
        ${done ? '' : `<button data-act="apriAttacco" data-target="${i}" data-goal="distruzione" data-titolo="Rinforzi all'assedio di ${esc(FEUDI[ps[i].feudo] ?? '')}" ${s + mercsOf(g, st, me) < WAR_MIN ? 'disabled' : ''}>Mandate rinforzi</button>`}
        <button data-act="ext" data-op="lift" data-target="${i}">Togliete l'assedio</button>`
      : done ? '' : `<button data-act="apriAttacco" data-target="${i}" data-goal="campo" data-titolo="All'attacco di ${esc(FEUDI[ps[i].feudo] ?? '')}" ${s + mercsOf(g, st, me) < WAR_MIN ? 'disabled' : ''}>All'attacco</button>`;
    return `<tr class="${allyOf(st, me) === i ? 'riga-alleato' : treatyOf(g, me, i) ? 'riga-pace' : ''}">
      ${situazioneDi(g, st, i)}
      <td data-label="" class="war-acts">${goingText}${actions}</td>
    </tr>`;
  }).join('');
  const merc = mercsOf(g, st, me);
  // la finestra di All'attacco: soldati, trabucchi e mercenari da mandare, tutti quelli che ci sono
  const finestra = done ? '' : `<dialog id="dlg-attacco" class="dlg-attacco">
      <h3 class="dlg-titolo">All'attacco</h3>
      <p class="hint">Mandate i soldati e le macchine: di regola partono tutti quelli che avete nel fortino.${away ? ` Altri ${n(away)} soldati sono lontani, in marcia o all'assedio: non si possono mandare.` : ''}</p>
      <div class="ext-form with-art">${soldiersArt}${quanti('Soldati da mandare', 'war-sent', s, s)}</div>
      ${cat ? `<div class="ext-form with-art">${trebuchetArt}${quanti('Trabucchi', 'war-cat', cat, cat)}</div>` : '<p class="hint">Non avete trabucchi: le mura nemiche daranno al difensore un grande vantaggio.</p>'}
      ${merc ? `<div class="ext-form">${quanti('Mercenari', 'war-merc', merc, merc)}</div><p class="hint">I mercenari combattono la prima battaglia e poi se ne vanno; quelli che non partono restano a difendere il fortino.</p>` : ''}
      <p class="hint">La campagna costa ${CAMPAIGN_COST} scudo a soldato. Per stare tranquilli mandate una volta e mezza la difesa nemica.</p>
      <div class="btns"><button data-act="chiudiAttacco" class="ghost">Annulla</button><button data-act="ext" data-op="war" class="primary dlg-invia">Inviate</button></div>
    </dialog>`;
  const regoleGuerra = `<details class="sensale-info"><summary>Regole della guerra</summary>
      <ul class="ext-ledger">
        <li><b>Il bottino</b>: chi vince porta via fino a ${LOOT_SCUDI} scudi e ${LOOT_GRANO} misure di grano per soldato rimasto in piedi; poi l'esercito torna a casa.</li>
        <li><b>La distruzione</b> si decide sotto le mura. ${g.state.options.battaglieAnimate ? 'Sul campo di battaglia la decidete voi: date fuoco alla città, e la guerra è per distruggerla' : `Senza le battaglie animate la decide il capitano: se il vostro esercito vale almeno ${String(CAPITANO_FORZA).replace('.', ',')} volte la difesa che trova, mette a ferro e fuoco il feudo; se no prende il bottino e torna`}. Se vincete, l'esercito resta ad assediare e torna all'assalto all'inizio di ogni vostro anno. Ogni vittoria saccheggia, uccide il ${Math.round(SIEGE_KILL * 100)}% dei servi, brucia i granai e, con almeno ${CATAPULTS_PER_RING} trabucchi, abbatte una cerchia. Il feudo cade dopo ${needRule}, o quando gli restano meno di ${FALL_SERVI} servi: prendete terre, tesoro e metà dei servi, e il suo signore esce dalla partita. Potete togliere l'assedio quando volete; l'assediato può proporvi la pace a ${PEACE_PER_SOLDIER} scudi per soldato assediante, e siete voi a decidere se accettarla.${early ? ` <b>Non prima dell'anno ${900 + DESTROY_FROM_Q}</b>: nei primi ${DESTROY_FROM_Q} anni ogni signore ha tempo per fortificarsi.` : ''}</li>
        <li><b>Le battaglie si combattono alla chiusura dell'anno</b>, quando tutti i signori hanno giocato: l'esercito parte a fine turno, e contro un confinante combatte alla fine dell'anno prossimo, contro un feudo lontano alla fine di quello dopo. Fino ad allora il nemico può arruolare e alzare mura, e dall'inizio dell'anno in cui arrivate sa che state arrivando, e più o meno con quanti soldati.</li>
        <li>Avete ${n(s)} soldati e ${plural(cat, 'trabucco', 'trabucchi')}${s + merc < WAR_MIN ? ` (servono almeno ${WAR_MIN} soldati: arruolateli nell'esercito)` : ''}. La campagna costa ${CAMPAIGN_COST} scudo a soldato. Al ritorno i soldati restano in marcia e non difendono il feudo: un anno da un confinante, due da un feudo lontano, e la malattia ne porta via fino al ${Math.round(MARCH_SICKNESS * 100)}% per anno di viaggio. In battaglia la forza dei due campi varia del 30% in più o in meno: per stare tranquilli mandate una volta e mezza la difesa nemica.</li>
        <li>I mercenari combattono la prima battaglia e poi se ne vanno.</li>
      </ul></details>`;
  const spyBox = spy
    ? `<p class="spy on">La vostra spia è oltre confine fino all'anno ${900 + spyUntil(st, me)}: conoscete gli eserciti di tutti i signori.</p>`
    : `<div class="spy"><p>Gli eserciti dei vicini sono segreti: vedete solo le mura e la milizia dei servi (e la guarnigione dei feudi che assediate). Una spia li rivela per ${SPY_YEARS} anni.</p>
        <button data-act="ext" data-op="spy">Assoldate una spia (${SPY_COST} scudi)</button></div>`;
  return `${cartaGuerra(g, st)}${spyBox}
    <h3>All'attacco dei feudi</h3>
    ${done ? '<p class="hint">Quest\'anno avete già mosso guerra.</p>' : s + merc < WAR_MIN ? `<p class="hint">Servono almeno ${WAR_MIN} soldati per muovere guerra: arruolateli nell'esercito.</p>` : ''}
    <table class="ext-table war-table war-cols"><thead><tr><th>Feudo</th><th>Distanza</th><th>Difesa</th><th>Ricchezze</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    ${citta}${regoleGuerra}${finestra}`;
}

function assedioPanel(g: Game, st: SpadeState): string {
  const me = g.state.current, ps = g.state.players, p = g.player;
  const list = siegesOn(st, me);
  if (!list.length) return '<p>Nessuno vi assedia.</p>';
  const rows = list.map(x => {
    const price = peacePrice(x);
    const def = defenseOf(p, st.soldati[me], st.mura[me], x.cat);
    const block = peaceBlock(g, x);
    const peace = block
      ? `<p class="hint">Pace: ${block}${x.offerta ? ` (${n(x.offerta.price)} scudi, che pagherete solo se accetta)` : ''}.</p>`
      : `<div class="btns"><button data-act="ext" data-op="peace" data-target="${x.owner}" ${p.scudi + p.credito < price ? 'disabled' : ''}>Proponete la pace (${n(price)} scudi)</button></div>`;
    return `<li><b>${who(ps[x.owner])}</b> vi assedia con ${n(x.n)} soldati${x.cat ? ` e ${plural(x.cat, 'trabucco', 'trabucchi')}` : ''}: ha vinto ${x.wins} assalti: il feudo cade al ${Math.max(x.wins + 1, siegeNeed(g, me))}° se non cambia nulla. La vostra difesa contro di lui: <b>${n(def)}</b>.
      ${peace}</li>`;
  }).join('');
  return `<p>Un esercito nemico è accampato sotto le vostre mura e tornerà all'assalto all'inizio del suo anno. A ogni vittoria saccheggia, uccide il ${Math.round(SIEGE_KILL * 100)}% dei servi, brucia i granai e, con i trabucchi, abbatte una cerchia. Il feudo cade dopo ${needRule}, e uscite dalla partita.</p>
    <ul class="ext-ledger">${rows}</ul>
    <p class="hint">Per resistere: arruolate soldati e alzate le mura nel menu Guerra, dopo i dispendimenti. Oppure proponete la pace: se l'assediante accetta prende gli scudi e torna a casa, se rifiuta l'assedio continua (e potrete riprovare l'anno prossimo).</p>`;
}

/** Il conto delle offese fra il signore di turno e `i`, a parole. */
function feudWords(g: Game, i: number): string {
  const me = g.state.current, f = feud(g, me, i);
  const tally = `<br><small>vi ha assalito ${plural(f.da, 'volta', 'volte')}, voi ${plural(f.a, 'volta', 'volte')}</small>`;
  if (f.conto > 0) return `<b class="warn">cercate vendetta</b>${tally}`;
  if (f.conto < 0) return `<b class="warn">cerca vendetta</b>${tally}<br><small>per placarlo, un dono di almeno ${n(reparation(g, i, me))} scudi</small>`;
  return f.da ? `pari: colpo reso${tally}` : 'pari: nessuna offesa';
}

function pacePanel(g: Game, st: SpadeState): string {
  const me = g.state.current, ps = g.state.players, p = g.player;
  const lords = ps.map((_, i) => i).filter(i => i !== me && ps[i].caduto === undefined);
  const citta = pattiCittaSezione(g);
  if (!lords.length) return citta ? `${citta}<details class="sensale-info"><summary>Come funzionano trattati e alleanze</summary><ul class="ext-ledger">${regolePattiCitta(g)}</ul></details>` : '<p>Nel regno non c\'è nessun altro signore con cui trattare.</p>';
  const rows = lords.map(i => {
    const t = treatyOf(g, me, i), x = treatyOfferBetween(st, me, i), block = treatyBlock(g, i);
    const ally = allyOf(st, me) === i, ax = allianceOfferBetween(st, me, i), aBlock = allianceBlock(g, i);
    const prot = protStato(g, st, i);
    const state = ally ? `<b>alleato</b> dal ${900 + allianceOf(st, me)!.dal}`
      : prot ? prot
      : t ? `<b>in pace</b> fino al ${900 + t.fino}`
      : ax ? (ax.from === me ? 'alleanza proposta' : "vi ha proposto l'alleanza")
      : x ? (x.from === me ? `proposta inviata: ${x.anni} anni${x.dono ? `, dono di ${n(x.dono)} scudi` : ''}` : 'vi ha proposto la pace')
        : (st.assedi ?? []).some(s => (s.owner === i && s.target === me) || (s.owner === me && s.target === i)) ? 'assedio in corso' : 'nessun trattato';
    const allyOfThem = !ally && allyOf(st, i) !== null ? `<br><small>alleato di ${esc(ps[allyOf(st, i)!].name)}</small>` : '';
    return `<tr>
      <th scope="row" data-label="Feudo">${feudoCell(ps[i], allyOfThem)}</th>
      <td data-label="Offese">${feudWords(g, i)}</td>
      <td data-label="Stato">${state}</td>
      <td data-label="" class="war-acts">${block ? '' : `<button data-act="ext" data-op="treaty" data-target="${i}">Trattato di Pace</button>`}
        ${ally ? `<button data-act="ext" data-op="allianceBreak">Rompete l'alleanza</button>` : aBlock ? '' : `<button data-act="ext" data-op="allianceOffer" data-target="${i}">Alleanza</button>`}${protBottone(g, i)}</td>
    </tr>`;
  }).join('');
  const anno = chiesteAnno(g, me).map(x => `${x.k === 'pace' ? 'la pace' : "l'alleanza"} a ${esc(ps[x.to].name)}`);
  const fatte = anno.length ? `<p class="hint">Quest'anno avete già proposto ${anno.join(' e ')}. Si propone una pace e un'alleanza l'anno, e non entrambe allo stesso signore.</p>` : '';
  // la carta coi patti, e sotto la situazione dei signori (come nel menu Guerra): per capire con chi conviene trattare
  return `${cartaGuerra(g, st)}<details class="ext-info" data-piega="situazione"><summary>La situazione dei signori</summary>${situazioneSignori(g, st)}</details>${fatte}<h3>I signori del regno</h3><table class="ext-table war-table pace-table"><thead><tr><th>Feudo</th><th>Conto delle offese</th><th>Stato</th><th></th></tr></thead><tbody>${rows}</tbody></table>
    <div class="ext-form">
      <label>Anni di pace <input type="number" name="treaty-years" min="${TRATTATO_MIN}" max="${TRATTATO_MAX}" value="3" inputmode="numeric"></label>
      <label>Dono in scudi <input type="number" name="treaty-gift" min="0" max="${Math.max(0, Math.floor(p.scudi))}" step="50" value="0" inputmode="numeric"></label>
    </div>${protSezione(g, st)}${citta}
    <details class="sensale-info"><summary>Come funzionano trattati e alleanze</summary><ul class="ext-ledger">
      <li>Un trattato dura da ${TRATTATO_MIN} a ${TRATTATO_MAX} anni, compreso quello in cui si firma: finché dura nessuno dei due può muovere guerra all'altro, e gli eserciti già in marcia fra i due tornano indietro. È il tempo per arruolare, alzare mura e costruire trabucchi senza temere quel vicino.</li>
      <li>Il dono esce subito dalle casse (solo denaro che avete, non a credito) e passa all'altro signore se accetta; se rifiuta, o non risponde entro il vostro prossimo turno, torna a voi.</li>
      <li><b>Conto delle offese</b>: la pace si fa volentieri a conti pari, quando nessuno ha assalito l'altro o il colpo è stato reso. Chi è stato assalito senza rendere il colpo cerca vendetta: accetterà solo un dono che ripari il bottino perduto (almeno ${n(RIPARAZIONE_MIN)} scudi per offesa).</li>
      <li>Chi vi muove guerra respinge la pace che gli avevate proposto. Con un feudo che assediate, o che vi assedia, la pace si tratta al campo dell'assedio.</li>
      ${vedeProtezione(g) ? '' : `<li><b>Alleanza</b>: un solo alleato per volta, finché uno dei due non la rompe (non costa nulla). Fra alleati niente guerra. Se i vostri eserciti arrivano alla fine dello stesso anno contro lo stesso feudo, per lo stesso scopo, combattono insieme: le forze si sommano, perdite e bottino si dividono in proporzione ai soldati. Dal pannello dell'esercito potete chiedere all'alleato i suoi volontari in difesa, a turno. Chi rompe l'alleanza richiama i soldati in viaggio.${ps.some(x => x.vocazione === 'mercante') ? ' Con i signori mercanti non ci si allea: chiedono protezione.' : ''}</li>`}
      ${regolePattiCitta(g)}
    </ul></details>`;
}

function brigantiPanel(g: Game, st: SpadeState): string {
  const me = g.state.current, s = st.soldati[me];
  const tried = st.lastDrive[me] === g.state.q;
  return `<p>I briganti si sono accampati nei vostri boschi: finché restano, vi sottraggono <b>${Math.round(BRIGAND_TAX * 100)}%</b> delle rendite.</p>
    <ul class="ext-ledger">
      <li>Scacciarli: servono almeno ${WAR_MIN} soldati; la banda è di ${n(bandaAccampata(g.player))} uomini. Una prova l'anno.</li>
      <li>Pagarli: ${n(riscattoBriganti(g.player))} scudi e se ne tornano nei boschi.</li>
    </ul>
    <div class="btns">
      <button data-act="ext" data-op="drive" ${s < WAR_MIN || tried ? 'disabled' : ''}>Scacciali con ${n(s)} soldati</button>
      <button data-act="ext" data-op="pay">Pagali ${n(riscattoBriganti(g.player))} scudi</button>
    </div>${tried ? '<p class="hint">Quest\'anno avete già provato a scacciarli.</p>' : ''}`;
}

const PANELS: Record<string, { title: string; render: (g: Game, st: SpadeState) => string }> = {
  mura: { title: 'Le mura', render: muraPanel },
  torri: { title: 'Le torri di guardia', render: torriPanel },
  esercito: { title: "L'esercito", render: eserPanel },
  guerra: { title: 'La guerra', render: guerraPanel },
  assedio: { title: "L'assedio", render: assedioPanel },
  pace: { title: 'Trattati e alleanze', render: pacePanel },
  briganti: { title: 'I briganti', render: brigantiPanel },
  condotte: { title: 'Le condotte', render: condottePanel },
};

// ---------------------------------------------------------------- vista

export const view: ExpansionView = {
  title: 'Spade e Castelli',
  motto: 'Mura da innalzare, eserciti da arruolare, spie da mandare oltre confine e briganti da scacciare.',
  miniature,
  summary: [
    `Esercito: arruolate soldati togliendoli ai servi; costano armi, soldo e lavoro. Contro le orde delle fazioni un soldato vale ${SOLDIER_VS_HORDE} nemici, quanto ${Math.round(SOLDIER_VS_HORDE / SERVO_VALUE)} servi.`,
    `Trabucchi: ${CATAPULTS_PER_RING} trabucchi aprono una breccia in una cerchia di mura nemica; senza, le mura danno al difensore un grande vantaggio (+${Math.round(WALL_BONUS * 100)}% di difesa per cerchia). Costano ${CATAPULT_COST} scudi l'uno.`,
    `Guerra: le battaglie si combattono alla chiusura dell'anno, quando tutti hanno giocato; l'esercito parte a fine turno e combatte alla fine dell'anno seguente contro un confinante, un anno più tardi contro un feudo lontano. ` +
    `Una volta l'anno potete assalire un feudo, per le risorse (saccheggio e ritorno) o per la distruzione (l'esercito resta ad assediare finché il feudo cade, e il suo signore esce dalla partita; non prima dell'anno ${900 + DESTROY_FROM_Q}). Ci si può sempre ritirare; l'assediato può proporre la pace, e l'assediante decide se accettarla. I soldati che tornano restano in marcia: un anno di ritorno dai confinanti, due dai feudi lontani, e intanto il feudo resta sguarnito. Per via la malattia ne porta via fino al ${Math.round(MARCH_SICKNESS * 100)}% per anno.`,
    `Usura: il feudo minacciato da un esercito o assediato paga agli usurai il ${USURA_MINACCIA}% in più, chi ha l'esercito in campo il ${USURA_CAMPAGNA}% in più; il feudo in pace il ${-USURA_PACE}% in meno.`,
    `Trattati di pace: proponete a un signore la pace per ${TRATTATO_MIN}-${TRATTATO_MAX} anni, con un dono in scudi se volete; finché dura nessuno dei due può assalire l'altro. A conti pari la pace si fa volentieri; chi è stato assalito senza rendere il colpo cerca vendetta, e vuole un dono che ripari.`,
    `Alleanze: un alleato per volta. Gli eserciti di due alleati che arrivano nello stesso anno contro lo stesso feudo combattono insieme e si dividono il bottino; in difesa si chiede all'alleato, a turno, di mandare i suoi volontari.`,
    PROTEZIONE_SUMMARY,
    `Spia: gli eserciti altrui sono segreti; una spia costa ${SPY_COST} scudi, se ne tiene una sola e per ${SPY_YEARS} anni rivela i soldati di tutti i signori.`,
    `Mura: fino a ${MURA_MAX} cerchie, difendono da guerre, fazioni e briganti (+${Math.round(WALL_VS_HORDE * 100)}% di difesa contro le orde per cerchia), ma non contano per il rango.`,
    `Briganti: chi li subisce li manda sul feudo di un avversario, che perde un quarto delle rendite finché non li scaccia o non paga.`,
    `Condotte: ogni tre anni, l'anno dopo la fiera, Franchi, Bizantini e Longobardi assoldano i vostri soldati per le loro guerre. Pagano, ma soprattutto ricordano: chi le serve ne guadagna il favore, e una potenza amica non visita più il feudo. Il nemico contro cui si combatte se ne ricorda.`,
  ],

  cards(g): ExtCard[] {
    const st = ss(g), me = g.state.current;
    const band: ExtCard = { panel: 'briganti', title: 'Briganti', sub: 'accampati nel vostro feudo', art: art.briganti };
    const hasBand = st.brigands === me;
    const on = siegesOn(st, me);
    const siege: ExtCard[] = on.length ? [{ panel: 'assedio', title: 'Assedio', sub: `${n(on.reduce((k, x) => k + x.n, 0))} nemici sotto le mura`, art: art.guerra }] : [];
    if (g.state.phase.kind === 'commercio') return [...siege, ...(hasBand ? [band] : [])];
    // nei dispendimenti tutto ciò che riguarda le armi sta nel menu Guerra
    return ([
      { panel: 'mura', title: 'Mura', sub: `${st.mura[me]} di ${MURA_MAX} cerchie`, art: art.mura },
      { panel: 'torri', title: 'Torri di guardia', sub: `livello ${torriOf(st, me)} di ${TORRI_MAX}`, art: art.torri },
      { panel: 'esercito', title: 'Esercito', sub: `${n(st.soldati[me])} soldati${awayOf(st, me) ? `, ${n(awayOf(st, me))} lontani` : ''}${catapultsOf(st, me) ? `, ${n(catapultsOf(st, me))} trabucchi` : ''}`, art: art.esercito },
      { panel: 'guerra', title: 'Guerra', sub: st.lastWar[me] === g.state.q ? 'gia\' combattuta quest\'anno' : siegesBy(st, me).length ? `${siegesBy(st, me).length === 1 ? 'un assedio' : `${siegesBy(st, me).length} assedi`} in corso` : `${neighbors(g, me).length} confinanti, ${g.state.players.filter((x, i) => i !== me && x.caduto === undefined).length - neighbors(g, me).length} lontani`, art: art.guerra, disabled: g.state.players.length < 2 && !g.player.vicine?.length },
      ...(g.state.options.condotte ? [vietato(g.player, 'condotte') ? { panel: 'condotte', title: 'Le potenze', sub: 'doni e favore', art: art.pace } : { panel: 'condotte', title: 'Condotte', sub: condotteSub(g, st), art: art.esercito, fatta: ingaggiOf(st, me).some(x => x.q === g.state.q) }] : []),
      { panel: 'pace', title: vedeProtezione(g) ? 'Trattati e protezione' : 'Trattati e alleanze', sub: protezioneDi(st, me) ? `protetto da ${esc(g.state.players[protezioneDi(st, me)!.p].name)}` : allyOf(st, me) !== null ? `alleato di ${esc(g.state.players[allyOf(st, me)!].name)}` : treatiesOf(g, me).length ? `in pace con ${treatiesOf(g, me).length === 1 ? 'un signore' : `${treatiesOf(g, me).length} signori`}` : treatyOffersBy(st, me).length ? 'proposta in attesa' : 'ambascerie e doni', art: art.pace, disabled: g.state.players.length < 2 && !g.player.vicine?.length },
      ...siege,
      ...(hasBand ? [band] : []),
    ] as ExtCard[]).map(c => ({ ...c, menu: 'guerra' as const }));
  },

  // le notizie d'inizio turno; le battaglie no: la loro musica suona subito, con la scena di fine anno (sceneBattaglia)
  musicaDispacci(g) {
    return piuForte(ss(g).inbox.map(d => {
      switch (d.k) {
        case 'brigandsIn': return 'scongiuro';
        case 'peaceAnswer': case 'treatyAnswer': case 'allianceAnswer': return d.ok ? 'festa' : null;
        case 'aidAnswer': return d.ok ? 'festa' : null;
        case 'allianceEnd': case 'pattoTradito': return 'scongiuro';
        case 'protRisposta': return d.esito === 'si' ? 'festa' : null;
        case 'protCarta': return 'festa';
        case 'protFine': return d.motivo === 'scaduta' || d.motivo === 'vocazione' ? null : 'scongiuro';
        case 'protAssedio': return d.win ? 'festa' : 'scongiuro';
        case 'protVendetta': return d.win ? 'festa' : null;
        case 'casata': return d.d.k === 'negato' || d.d.k === 'mancato' ? 'scongiuro' : null;
        default: return null;
      }
    }));
  },

  // e il loro effetto sonoro (le spade e le mura delle battaglie suonano già con la scena di fine anno)
  effettoDispacci(g) {
    return ss(g).inbox.some(d => d.k === 'brigandsIn') ? 'colpi' : null;
  },

  dispatches(g, animate) {
    const st = ss(g);
    return dispatchScrolls(st.inbox.map(d => dispatchItem(d, g.state)), animate, "Ser Ardengo, capitano d'armi");
  },

  eventPanel(g) {
    const st = ss(g), me = g.state.current;
    const ph = g.state.phase, r = st.repressa;
    if (ph.kind === 'evento' && ph.eventId === RIOT_EVENT && r && r.i === me && r.q === g.state.q) {
      const testo = r.quota >= 1
        ? `I ${n(r.soldati)} soldati del fortino hanno disperso la folla: il grano e il tesoro sono salvi, ma negli scontri è caduta la metà dei servi`
        : `I soldati del fortino erano pochi: hanno salvato il ${Math.round(r.quota * 100)}% del grano e del tesoro, e una parte dei servi`;
      return `<p class="hint">${testo}. Il popolo non dimenticherà le bastonate.</p><div class="btns"><button data-act="afterEvent" class="primary">Prosegui</button></div>`;
    }
    if (ph.kind === 'evento' && ph.covo && ph.outcome && st.brigands === me && (ph.outcome.choice === 'riscatto' || ph.outcome.scudi < 0)) {
      return `<p class="hint">La banda è di casa: si accampa nei vostri boschi, e vi sottrarrà un quarto delle rendite finché non la scacciate o la pagate. Finché ${ph.covo} resta un covo, i briganti torneranno.</p><div class="btns"><button data-act="afterEvent" class="primary">Prosegui</button></div>`;
    }
    if (st.pendingMove !== me) return null;
    const ps = g.state.players;
    // i briganti vanno solo su un signore ancora in gioco
    const others = ps.map((p, i) => ({ p, i })).filter(x => x.i !== me && x.p.caduto === undefined);
    const buttons = others.map(({ p, i }) => `<button data-act="ext" data-op="move" data-target="${i}">${who(p)}<small> ${n(wealthIndex(p))}</small></button>`).join('');
    return `<div class="brigand-move">
      ${speechBox(ARDENGO, `${h(g.player)}, la banda si ritira, ma non lontano. Dove la spingiamo? Sul feudo che sceglierete ruberà un quarto delle rendite finché non verrà scacciata.`)}
      <div class="ext-map">${miniMap(g)}</div>
      <div class="btns brigand-targets">${buttons}</div></div>`;
  },

  cardNote: () => 'Non dovete decidere ora: la carta resta fra le vostre <b>Carte di guerra</b>, nel pannello a sinistra. Potete giocarla nei prossimi anni, una carta per anno.',

  aside(g) {
    const st = ss(g), me = g.state.current, ps = g.state.players;
    const band = st.brigands === null ? 'nei boschi' : st.brigands === me ? '<b class="warn">nel vostro feudo</b>' : `a ${FEUDI[ps[st.brigands].feudo]}`;
    const spy = hasSpy(g, me) ? `<br>Spia fino al ${900 + spyUntil(st, me)}` : '';
    const away = awayOf(st, me);
    const sieged = siegesOn(st, me).length ? '<br><b class="warn">Sotto assedio!</b>' : '';
    return `<p class="exp-aside">Mura ${st.mura[me]} · Soldati ${n(st.soldati[me])}${away ? ` (+${n(away)} lontani)` : ''}${catapultsOf(st, me) ? ` · Trabucchi ${catapultsOf(st, me)}` : ''}${torriOf(st, me) ? ` · Torri ${torriOf(st, me)}` : ''}${sieged}<br>Briganti: ${band}${spy}${mercsOf(g, st, me) ? `<br>Mercenari ${n(mercsOf(g, st, me))}` : ''}</p>${protAside(g)}${cardsAside(g)}`;
  },

  cost(g, op, data, field) {
    const st = ss(g), me = g.state.current;
    const k = (name: string) => Math.max(0, field(name) || 0);
    switch (op) {
      case 'wall': return costoMura(g.player);
      case 'tower': return torriOf(st, me) < TORRI_MAX ? TORRE_COST[torriOf(st, me)] : 0;
      case 'recruit': return k('recruit-n') * RECRUIT_COST;
      case 'recruitBorghi': return k('borghi-n') * RECLUTA_BORGO_COST;
      case 'levaForzata': return k('leva-n') * RECRUIT_COST;
      case 'catapults': return k('catapult-n') * CATAPULT_COST;
      case 'spy': return SPY_COST;
      case 'mercHire': return mercCost(g);
      case 'war': return k('war-sent') * CAMPAIGN_COST;
      case 'pay': return riscattoBriganti(g.player);
      case 'protRevenge': {
        const c = protezioneDi(st, me);
        return c ? c.quota : 0;
      }
      case 'peace': {
        const sg = siegesOn(st, me).find(x => x.owner === Number(data.target));
        return sg ? peacePrice(sg) : 0;
      }
    }
    return 0;
  },

  // l'assediato ha proposto la pace: l'assediante sceglie, come davanti a un imprevisto
  decision(g) {
    const kind = g.state.phase.kind;
    if (kind !== 'commercio' && kind !== 'investimenti') return null;
    const st = ss(g), me = g.state.current, p = g.player, ps = g.state.players;
    const s = siegesBy(st, me).find(x => x.offerta);
    const ao = allianceOffersTo(st, me)[0];
    if (!s && ao) {
      const f = feud(g, me, ao.from), mio = allyOf(st, me);
      return {
        title: "Ambasceria d'alleanza",
        body: `${h(p)}, un messo di ${who(ps[ao.from])} chiede udienza. Vi propone un'<b>alleanza</b>: fra voi niente guerra; se i vostri eserciti arrivano nello stesso anno contro lo stesso nemico combatteranno insieme, e in difesa potrete chiedervi aiuto, a turno. Dura finché uno dei due non la rompe.${mio !== null ? ` Ma avete già un alleato, ${who(ps[mio])}: per accettare dovreste prima rompere quell'alleanza.` : ''}${f.conto > 0 ? ' Ricordate però che vi ha assalito senza che rendeste il colpo.' : ''}`,
        options: [
          ...(mio === null ? [{ label: "Firmo l'alleanza", op: 'allianceAccept', target: ao.from, primary: true }] : []),
          { label: 'Respingo il messo', op: 'allianceReject', target: ao.from },
        ],
        trattato: {
          k: 'alleanza', da: ao.from,
          html: conSituazione(g, {
            k: 'alleanza', da: ao.from, chiede: 'la vostra Alleanza',
            impegni: [
              'a non muovervi guerra, e a richiamare gli eserciti in marcia contro di voi;',
              'a combattere al vostro fianco, se i due eserciti arrivano nello stesso anno contro lo stesso nemico, e a spartire il bottino secondo i soldati di ciascuno;',
              'a mandarvi i suoi volontari in difesa, quando li chiederete: una volta per uno, a turno.',
            ],
            incambio: '<b>E chiede altrettanto da Vostra Signoria.</b>',
            durata: "L'alleanza dura finché uno dei due non la rompe.",
            nota: [
              ...(mio !== null ? [`avete già un alleato, ${who(ps[mio])}: per firmare dovreste prima rompere quell'alleanza.`] : []),
              ...(f.conto > 0 ? ['ricordate che vi ha assalito senza che rendeste il colpo.'] : []),
            ].join(' E '),
          }),
        },
      };
    }
    const pd = s ? null : protDecisione(g);
    if (pd) return pd;
    const rq = aidRequestsTo(st, me)[0];
    if (!s && rq) {
      const room = aidRoom(g, me), scudi = !!vietato(p, 'marcia');
      const dare = scudi ? Math.min(rq.n * AIUTO_SCUDI, room.scudi) : Math.min(rq.n, room.soldati);
      const quando = travelYears(g, me, rq.from) === 1 ? 'in tempo per la battaglia di fine anno' : "alla fine dell'anno prossimo";
      return {
        title: "L'alleato chiede aiuto",
        body: `${h(p)}, il vostro alleato ${who(ps[rq.from])} chiede aiuto per difendere il suo feudo: ${plural(rq.n, 'soldato', 'soldati')}. ${scudi
          ? `Siete un signore mercante: la milizia non lascia il feudo, ma potete mandargli <b>${n(dare)} scudi</b>.`
          : dare > 0 ? `Potete arruolarne per lui <b>${n(dare)}</b> fra i volontari di quest'anno, pagando le armi (${n(dare * RECRUIT_COST)} scudi); il soldo lo paga lui. Arriveranno ${quando}, poi torneranno.` : "Quest'anno però non avete volontari da mandargli."} Se lo aiutate, la prossima volta toccherà a voi chiedere.`,
        options: [
          ...(dare > 0 ? [{ label: scudi ? `Mando ${n(dare)} scudi` : `Mando ${n(dare)} soldati`, op: 'aidAccept', target: rq.from, primary: true }] : []),
          { label: "Nego l'aiuto", op: 'aidReject', target: rq.from },
        ],
      };
    }
    const x = treatyOffersTo(st, me)[0];
    if (!s && x) {
      const f = feud(g, me, x.from), rep = reparation(g, me, x.from);
      const conto = f.conto > 0
        ? ` Ricordate però che vi ha assalito ${plural(f.da, 'volta', 'volte')} e voi ${f.a ? plural(f.a, 'volta', 'volte') : 'mai'}: il colpo non è stato reso${rep ? `, e per riparare l'offesa servirebbero almeno ${n(rep)} scudi` : ''}.`
        : f.conto < 0 ? ` I conti non sono pari: siete voi ad averlo assalito senza che rendesse il colpo, e ora vi offre la pace.` : ' Fra voi i conti sono pari.';
      return {
        title: 'Ambasceria di pace',
        body: `${h(p)}, un messo di ${who(ps[x.from])} chiede udienza. Vi propone un trattato di pace per <b>${x.anni} anni</b>, fino alla fine del ${900 + g.state.q + x.anni - 1}${x.dono ? `, e vi porta in dono <b>${n(x.dono)} scudi</b>` : ''}. Finché dura, nessuno dei due potrà muovere guerra all'altro, e gli eserciti in marcia fra voi torneranno indietro.${conto}`,
        options: [
          { label: `Firmo la pace${x.dono ? ` (+${n(x.dono)} scudi)` : ''}`, op: 'treatyAccept', target: x.from, primary: true },
          { label: 'Respingo il messo', op: 'treatyReject', target: x.from },
        ],
        trattato: {
          k: 'pace', da: x.from,
          html: conSituazione(g, {
            k: 'pace', da: x.from, chiede: 'la vostra Pace',
            impegni: [
              `a non muovervi guerra per <b>${x.anni} anni</b>, fino alla fine del ${900 + g.state.q + x.anni - 1};`,
              `a richiamare gli eserciti in marcia contro di voi${x.dono ? ';' : '.'}`,
              ...(x.dono ? [`a versarvi in dono <b>${n(x.dono)} scudi</b>, all'atto della firma.`] : []),
            ],
            incambio: `<b>E chiede altrettanto da Vostra Signoria</b>${x.dono ? ', salvo il dono' : ''}: finché dura la pace, né guerra né eserciti in marcia contro ${FEUDI[ps[x.from].feudo]}.`,
            nota: conto.trim().replace(/^(Ricordate|I|Fra)/, s => s.toLowerCase()).replace('ricordate però', 'ricordate'),
          }),
        },
      };
    }
    if (!s) return null;
    const d = ps[s.target], def = defenseOf(d, st.soldati[s.target], st.mura[s.target], s.cat);
    return {
      title: 'Ambasceria di pace',
      body: `${h(p)}, un messo di ${who(d)} è giunto al nostro campo. Vi offre <b>${n(s.offerta!.price)} scudi</b> perché togliate l'assedio. Avete ${n(s.n)} soldati${s.cat ? ` e ${plural(s.cat, 'trabucco', 'trabucchi')}` : ''} e ${s.wins} vittorie su ${Math.max(s.wins + 1, siegeNeed(g, s.target))}; la sua difesa conta ${n(def)} uomini. Se accettate, l'esercito torna a casa con gli scudi; se rifiutate, l'assedio continua.`,
      options: [
        { label: `Accetto la pace (${n(s.offerta!.price)} scudi)`, op: 'peaceAccept', target: s.target },
        { label: "Continuo l'assedio", op: 'peaceReject', target: s.target, primary: true },
      ],
      trattato: {
        k: 'pace', da: s.target,
        html: conSituazione(g, {
          k: 'pace', da: s.target, chiede: 'la Pace per il suo feudo assediato',
          impegni: [`a versarvi <b>${n(s.offerta!.price)} scudi</b>, all'atto della firma.`],
          incambio: `<b>In cambio chiede a Vostra Signoria</b> di togliere l'assedio a ${FEUDI[d.feudo]} e di richiamare a casa l'esercito.`,
          durata: "Se rifiutate, l'assedio continua.",
          nota: `al campo avete ${n(s.n)} soldati${s.cat ? ` e ${plural(s.cat, 'trabucco', 'trabucchi')}` : ''}, e ${s.wins} vittorie su ${Math.max(s.wins + 1, siegeNeed(g, s.target))}; la sua difesa conta ${n(def)} uomini.`,
        }),
      },
    };
  },

  resourceBar(g) {
    const st = ss(g), me = g.state.current;
    const away = awayOf(st, me), cat = catapultsOf(st, me), catAway = catAwayOf(st, me);
    return [
      { ico: barIcons.mura, value: `${st.mura[me]}/${MURA_MAX}`, label: muraNuoveOf(st, me) ? `cerchie di mura, +${muraNuoveOf(st, me)} in costruzione` : 'cerchie di mura' },
      { ico: barIcons.soldati, value: n(st.soldati[me]), label: away ? `soldati, +${n(away)} lontani` : 'soldati' },
      { ico: barIcons.torri, value: `${torriOf(st, me)}/${TORRI_MAX}`, label: 'torri di guardia' },
      { ico: barIcons.catapulte, value: n(cat), label: catAway ? `trabucchi, +${n(catAway)} lontani` : 'trabucchi' },
    ];
  },

  alert(g) {
    return alertBox(g, nemiciInArrivo(g, g.state.current)) + ondateBox(g);
  },

  // la fiera di guerra (le condotte): chi chiude l'anno senza mandarvi soldati se lo sente dire dal consigliere
  fineAnno(g) {
    const st = ss(g);
    if (!condotteMancate(g, st)) return null;
    return `quest'anno le potenze cercano soldati, e voi non ne avete mandato nessuno alla fiera di guerra. Nel fortino ne avete ${n(st.soldati[g.state.current])}: una condotta porta paga e, soprattutto, il favore di una potenza. Chiuso l'anno, la prossima occasione sarà nel ${900 + nextCondotte(g.state.q + 1)}. Le condotte si prendono dal menu Guerra.`;
  },

  yearEndScenes(state, year) {
    const st = state.ext as SpadeState | undefined;
    if (!st) return [];
    return st.wars.filter(w => w.q === year - 900).map(w => sceneBattaglia(w, state.players));
  },

  mapMarkers(state) {
    const st = state.ext as SpadeState | undefined;
    if (!st) return '';
    const ps = state.players;
    const wars = st.wars.filter(w => w.q === state.q - 1).map(w => {
      const [x1, y1] = MAP_POS[ps[w.attacker].feudo], [x2, y2] = MAP_POS[ps[w.defender].feudo];
      return swords((x1 + x2) / 2, (y1 + y2) / 2);
    }).join('');
    const band = st.brigands === null ? '' : (() => {
      const [x, y] = markerPos(ps[st.brigands].feudo);
      return brigandToken(x, y);
    })();
    return anelliPatti(st, state) + wars + band;
  },

  open(g, panel) {
    const p = g.player, st = ss(g), me = g.state.current;
    switch (panel) {
      case 'torri': return torriOf(st, me) ? `Le nostre vedette sono sulle torri, ${h(p)}: quando il nemico assale, tirano con gli arcieri delle mura. Più alte le torri, più precise le frecce.` : `${h(p)}, una torre di guardia accanto alla porta: un arciere in più che tira a chi la assale, anche quando gli altri sono caduti.`;
      case 'mura': return st.mura[me] ? `Le nostre mura hanno ${st.mura[me]} ${st.mura[me] === 1 ? 'cerchia' : 'cerchie'}, ${h(p)}. Un'altra ci renderebbe più sicuri.` : `${h(p)}, il feudo è aperto come un granaio senza porta. Una cerchia di mura terrebbe lontani nemici e briganti.`;
      case 'esercito': return st.soldati[me] ? `Abbiamo ${n(st.soldati[me])} uomini in armi, ${h(p)}. Ricordate che ogni soldato è un servo in meno nei campi.` : pick([`Nessun soldato, ${h(p)}: solo i villici con i forconi. Volete arruolare?`, `Senza esercito non si muove guerra, ${h(p)}, e non si scacciano i briganti.`]);
      case 'guerra': {
        const all = g.state.players.filter((x, i) => i !== me && x.caduto === undefined);
        const richest = all.sort((a, b) => wealthIndex(b) - wealthIndex(a))[0];
        if (!richest) return 'Non abbiamo nessuno da assalire.';
        const away = awayOf(st, me);
        if (away) return `${h(p)}, ${n(away)} dei nostri sono lontani, in marcia o all'assedio. Chi parte ora lascia il feudo con meno difese.`;
        return hasSpy(g, me)
          ? `${h(p)}, la nostra spia ci ha portato i numeri dei loro eserciti. ${who(richest)} è il più ricco del regno. Ai confinanti si va e si torna in un anno; ai feudi lontani ne servono due.`
          : `${h(p)}, ecco i nostri confini. ${who(richest)} è il più ricco del regno, ma non sappiamo quanti uomini abbia: una spia ce lo direbbe.`;
      }
      case 'assedio': return pick([`${h(p)}, i loro fuochi brillano sotto le mura. Reggeremo, se ci date uomini e pietre.`, `Ci assediano, ${h(p)}. Possiamo resistere, o pagare perché se ne vadano.`]);
      case 'pace': return treatiesOf(g, me).length
        ? `${h(p)}, i trattati ci danno respiro: è il momento di arruolare e fortificarci.`
        : `Un messo e un dono, ${h(p)}, valgono a volte più di mille lance. Ma chi abbiamo offeso senza che ci rendesse il colpo vorrà la sua vendetta.`;
      case 'condotte': if (vietato(p, 'condotte')) return `${h(p)}, i guerrieri del regno servono le potenze forestiere e ne guadagnano l'amicizia: possono chiamarle contro di noi. Un dono ben fatto ci rende loro amici, e un amico non lo si assale.`;
        return `${h(p)}, le potenze forestiere pagano i soldati, ma ricordano soprattutto chi le ha servite. Il favore dei Franchi o dei Bizantini vale più di qualunque paga.`;
      case 'briganti': return `${h(p)}, i briganti sono nei nostri boschi e taglieggiano i mercanti. Ogni anno che restano ci costa un quarto delle rendite.`;
    }
    return '';
  },

  panel(g, ui: ExtUi) {
    const panel = PANELS[ui.panel ?? ''];
    if (!panel) return '';
    const back = g.state.phase.kind === 'investimenti' ? 'Torna alla guerra' : 'Torna alla delibera';
    const title = ui.panel === 'esercito' && vietato(g.player, 'marcia') ? 'La milizia' : ui.panel === 'pace' && vedeProtezione(g) ? 'Trattati e protezione' : ui.panel === 'condotte' && vietato(g.player, 'condotte') ? 'Le potenze forestiere' : panel.title;
    return `<h2>${title}</h2>${speechBox(ARDENGO, ui.say)}<div class="ext-panel">${panel.render(g, ss(g))}</div>
      <div class="btns"><button data-act="extClose" class="primary">${back}</button></div>`;
  },

  // con le battaglie animate i briganti accampati nel feudo si scacciano sul campo: la banda è bandaAccampata
  campo(g, op) {
    if (op !== 'drive' || !canDriveBrigands(g).ok) return null;
    return {
      briganti: bandaAccampata(g.player), titolo: 'Scacciare i briganti',
      sottotitolo: 'La banda accampata nei boschi del feudo vi sottrae un quarto delle rendite.',
      didascalia: `I vostri ${ss(g).soldati[g.state.current]} soldati escono a snidarla.`,
    };
  },

  act(g, op, data, field): ExtActionResult {
    const p = g.player, st = ss(g), me = g.state.current;
    switch (op) {
      case 'condotta': {
        const id = Number(data.id), k = field(`condotta-${id}`), o = condotteVisibili(g, st, me).find(x => x.id === id);
        const r = takeCondotta(g, id, k);
        return {
          say: reaction(r, `${n(k)} soldati partono al servizio della potenza, ${h(p)}. Hanno avuto ${n(r.anticipo ?? 0)} scudi d'anticipo.`, p),
          suono: r.ok ? 'metallo' : undefined,
          notice: r.ok && o ? partenzaNotice(o, k, r.anticipo ?? 0) : undefined,
        };
      }
      case 'dono': {
        const f = data.f as 'franchi' | 'bizantini' | 'longobardi';
        const r = giftPower(g, f);
        return { say: reaction(r, `Il dono è partito, ${h(p)}: ${n(r.costo ?? 0)} scudi. La potenza se ne ricorderà (favore ${r.favore ?? 0}).`, p), suono: r.ok ? 'corno' : undefined };
      }
      case 'chiama': {
        const f = data.f as 'franchi' | 'bizantini' | 'longobardi', t = field(`chiama-${f}`);
        const r = callPower(g, t, f);
        return { say: reaction(r, `Il dono è partito, ${h(p)}. La potenza marcerà contro ${g.state.players[t]?.name ?? ''} l'anno prossimo.`, p) };
      }
      case 'richiamo': {
        const r = recallCondotta(g, Number(data.id));
        return { say: reaction(r, `Il messo è partito, ${h(p)}: i soldati saranno a casa all'inizio del ${900 + (r.back ?? 0)}. La potenza non ne sarà contenta.`, p) };
      }
      case 'tower': {
        const r = buildTower(g);
        return { say: reaction(r, `Le vedette salgono sulle torri, ${h(p)}: ora sono al livello ${torriOf(st, me)}. Chi assale la porta se le troverà sopra la testa.`, p) };
      }
      case 'wall':
        {
        const r = buildWall(g); // prima l'opera, poi la frase con il nuovo numero di cerchie
        return { say: reaction(r, `I muratori sono al lavoro, ${h(p)}: la nuova cerchia sarà pronta alla fine dell'anno, dopo le battaglie. Allora le mura avranno ${muraTotaliOf(st, me)} ${muraTotaliOf(st, me) === 1 ? 'cerchia' : 'cerchie'}.`, p) };
      }
      case 'recruit': {
        const k = field('recruit-n');
        const r = recruit(g, k);
        return {
          say: reaction(r, `${n(k)} uomini lasciano i campi e prendono le armi.`, p),
          suono: r.ok ? 'metallo' : undefined,
          notice: r.ok ? { title: 'Bando di arruolamento', body: `${plural(k, 'servo lascia', 'servi lasciano')} i campi e ${k === 1 ? 'prende' : 'prendono'} le armi, per ${n(k * RECRUIT_COST)} scudi di armi. Nel fortino ci sono ora <b>${n(st.soldati[me])} soldati</b>. ${treasury(p)}` } : undefined,
        };
      }
      case 'levaForzata': {
        const k = field('leva-n'), prima = g.state.scalars.levaForzata ?? 1;
        const r = levaForzata(g, k);
        const meno = Math.round((1 - (g.state.scalars.levaForzata ?? 1)) * 100);
        return {
          say: reaction(r, `Gli armati sono tornati con ${n(k)} uomini, ${h(p)}. Le botteghe sono mezze vuote, e in piazza si mormora.`, p),
          suono: r.ok ? 'metallo' : undefined,
          notice: r.ok ? { title: 'Leva forzata', body: `I vostri armati sono entrati nelle botteghe e ne hanno portato via ${plural(k, 'uomo', 'uomini')}, per ${n(k * RECRUIT_COST)} scudi di armi. Nel fortino ci sono ora <b>${n(st.soldati[me])} soldati</b>. Quest'anno mercati e opifici renderanno il <b>${meno}% in meno</b>${prima < 1 ? ' (in tutto)' : ''}, e il popolo è più scontento. ${treasury(p)}` } : undefined,
        };
      }
      case 'recruitBorghi': {
        const k = field('borghi-n');
        const r = recruitBorghi(g, k);
        return {
          say: reaction(r, `${n(k)} giovani dei borghi vicini vengono a servirvi in armi.`, p),
          suono: r.ok ? 'metallo' : undefined,
          notice: r.ok ? { title: 'Reclute dai borghi', body: `${plural(k, 'giovane dei borghi amici scende', 'giovani dei borghi amici scendono')} al fortino, per ${n(k * RECLUTA_BORGO_COST)} scudi di armi e d'ingaggio. Le madri piangono, e i borghi vi sono un po' meno grati. Nel fortino ci sono ora <b>${n(st.soldati[me])} soldati</b>. ${treasury(p)}` } : undefined,
        };
      }
      case 'repress': {
        const on = data.on === '1';
        return { say: reaction(setRepress(g, on), on ? 'Se il popolo alza i forconi, i soldati scenderanno in piazza.' : 'Se il popolo si rivolta, i soldati resteranno nel fortino.', p) };
      }
      case 'disband': {
        const k = field('disband-n');
        return { say: reaction(disband(g, k), `${n(k)} soldati tornano ai campi.`, p) };
      }
      case 'catapults': {
        const k = field('catapult-n');
        const r = buildCatapults(g, k);
        return {
          say: reaction(r, `I carpentieri hanno montato ${plural(k, 'trabucco', 'trabucchi')}, ${h(p)}. Nessuna mura ci fermerà.`, p),
          suono: r.ok ? 'colpi' : undefined,
          notice: r.ok ? { title: 'Ordine ai carpentieri', body: `I carpentieri hanno costruito ${plural(k, 'trabucco', 'trabucchi')} per ${n(k * CATAPULT_COST)} scudi. Nel fortino ce ne sono ora <b>${n(catapultsOf(st, me))}</b>. ${treasury(p)}` } : undefined,
        };
      }
      case 'lift': {
        const t = Number(data.target);
        return { say: reaction(liftSiege(g, t), `Togliamo il campo, ${h(p)}: i soldati si rimettono in marcia verso casa.`, p) };
      }
      case 'peace': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const r = offerPeace(g, t);
        if (!r.ok) return { say: reaction(r, '', p) };
        const price = n(r.price ?? 0);
        if (!r.answered) return {
          say: `L'ambasciatore è partito con l'offerta di ${price} scudi, ${h(p)}. ${foe} risponderà nel suo turno: fino ad allora l'assedio continua.`,
          notice: { title: 'Ambasceria di pace', body: `Avete offerto <b>${price} scudi</b> a ${foe} perché tolga l'assedio. Risponderà nel suo turno; gli scudi si pagano solo se accetta.` },
        };
        return r.accepted
          ? { say: `${foe} ha accettato, ${h(p)}: pagati ${price} scudi, il suo esercito toglie l'assedio.`, panel: siegesOn(st, me).length ? undefined : null, notice: { title: 'Pace conclusa', body: `${foe} ha accettato la vostra offerta: pagati <b>${price} scudi</b>, il suo esercito toglie il campo e torna a casa. ${treasury(p)}` } }
          : { say: `${foe} ha respinto l'offerta, ${h(p)}. L'assedio continua: potremo riprovare l'anno prossimo.`, notice: { title: 'Pace respinta', body: `${foe} ha respinto la vostra offerta di ${price} scudi: l'assedio continua. Potrete fare un'altra proposta l'anno prossimo.` } };
      }
      case 'peaceAccept':
      case 'peaceReject': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const price = siegesBy(st, me).find(x => x.target === t)?.offerta?.price ?? 0;
        const r = answerPeace(g, t, op === 'peaceAccept');
        if (!r.ok) return { say: reaction(r, '', p) };
        if (op === 'peaceReject') return { say: `Proposta respinta, ${h(p)}: l'assedio di ${FEUDI[g.state.players[t].feudo]} continua.`, notice: { title: 'Proposta respinta', body: `Avete rimandato indietro il messo di ${foe}: l'assedio continua. Se vorrà, vi farà un'altra proposta l'anno prossimo.` } };
        return r.paid
          ? { say: `Pace fatta: ${foe} ha pagato ${n(price)} scudi e il nostro esercito torna a casa.`, notice: { title: 'Pace conclusa', body: `${foe} vi ha pagato <b>${n(price)} scudi</b>. Il vostro esercito toglie l'assedio e si rimette in marcia verso casa.` } }
          : { say: `${foe} non ha più di che pagare, ${h(p)}: niente pace, l'assedio continua.`, notice: { title: 'Niente pace', body: `${foe} non ha più i ${n(price)} scudi promessi: l'assedio continua.` } };
      }
      case 'treaty': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const num = (k: string, d: number) => (Number.isFinite(field(k)) ? field(k) : d);
        const anni = num('treaty-years', 3), dono = num('treaty-gift', 0);
        const r = proposeTreaty(g, t, anni, dono);
        if (!r.ok) return { say: reaction(r, '', p) };
        const gift = dono ? ` con un dono di ${n(dono)} scudi` : '';
        return {
          say: `Il messo è partito per ${FEUDI[g.state.players[t].feudo]}${gift}, ${h(p)}. ${foe} risponderà nel suo turno: la risposta ci arriverà con un dispaccio.`,
          notice: { title: 'Ambasceria di pace', body: `Avete proposto a ${foe} un trattato di pace per <b>${anni} anni</b>${gift}. Risponderà nel suo turno e la risposta vi arriverà con un dispaccio; se rifiuta, o non risponde entro il vostro prossimo turno, il dono torna a voi. ${treasury(p)}` },
        };
      }
      case 'protAsk': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const num = (k: string, d: number) => (Number.isFinite(field(k)) && field(k) > 0 ? field(k) : d);
        const k = num('prot-n', PROTEZIONE_SOLDATI), anni = num('prot-anni', 5), quota = num('prot-quota', quotaSuggerita(k));
        const r = askProtection(g, t, k, anni, quota);
        if (!r.ok) return { say: reaction(r, '', p) };
        return { say: `Il messo è partito per ${FEUDI[g.state.players[t].feudo]}, ${h(p)}. ${foe} risponderà nel suo turno.`, notice: { title: 'Richiesta di protezione', body: `Avete chiesto a ${foe} di proteggervi con <b>${plural(k, 'soldato', 'soldati')}</b> per ${anni} anni, a <b>${n(quota)} scudi l'anno</b>. Risponderà nel suo turno: può accettare, respingere o rilanciare. Se non risponde entro il vostro prossimo turno, la richiesta decade.` } };
      }
      case 'protAccept':
      case 'protRaise0':
      case 'protRaise1':
      case 'protReject': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const r = answerProtection(g, t, op === 'protAccept' ? 'si' : op === 'protReject' ? 'no' : 'rilancio', op === 'protRaise1' ? 1 : 0);
        if (!r.ok) return { say: reaction(r, '', p) };
        if (r.patto) return { say: `Patto firmato, ${h(p)}: dal ${900 + r.patto.dal} proteggiamo ${foe}.`, suono: 'corno', notice: { title: 'Patto di protezione', body: `Proteggerete ${foe} con <b>${plural(r.patto.n, 'soldato', 'soldati')}</b> dal ${900 + r.patto.dal} al ${900 + r.patto.fino}, per <b>${n(r.patto.quota)} scudi l'anno</b>. Tenete i soldati nel fortino: quando qualcuno marcerà contro di lui partiranno da soli.` } };
        if (r.carta) return { say: `Il messo riparte con il nostro prezzo, ${h(p)}: ${n(r.carta.quota)} scudi l'anno.`, notice: { title: 'Rilancio', body: `Avete chiesto a ${foe} <b>${n(r.carta.quota)} scudi l'anno</b> per proteggerlo. Fino al ${900 + r.carta.dal + 3} può accettare, e allora sarete vincolato alla vostra parola.` } };
        return { say: `Il messo di ${foe} riparte senza protezione, ${h(p)}.` };
      }
      case 'protCard': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const r = playProtectionCard(g, t);
        if (!r.ok || !r.patto) return { say: reaction(r, '', p) };
        return { say: `Accettato il prezzo di ${foe}, ${h(p)}: dal ${900 + r.patto.dal} ci protegge.`, suono: 'corno', notice: { title: 'Patto di protezione', body: `${foe} vi proteggerà con <b>${plural(r.patto.n, 'soldato', 'soldati')}</b> dal ${900 + r.patto.dal} al ${900 + r.patto.fino}, per <b>${n(r.patto.quota)} scudi l'anno</b>, da pagare alla fine di ogni anno.` } };
      }
      case 'protCancel':
      case 'protDrop': {
        const t = op === 'protDrop' ? Number(data.target) : undefined;
        const c = t === undefined ? protezioneDi(st, me) : protezioneDi(st, t);
        const r = cancelProtection(g, t);
        if (!r.ok || !c) return { say: reaction(r, '', p) };
        const other = who(g.state.players[t === undefined ? c.p : t]);
        return r.risarcimento
          ? { say: `Patto disdetto, ${h(p)}: abbiamo risarcito ${other} con ${n(r.risarcimento)} scudi, e la casata ne perde in prestigio.`, notice: { title: 'Patto disdetto', body: `Non proteggete più ${other}. Avete mancato alla parola: <b>${n(r.risarcimento)} scudi</b> di risarcimento, e la casata perde prestigio. ${treasury(p)}` } }
          : { say: `Patto disdetto, ${h(p)}: ${other} non ci protegge più.`, notice: { title: 'Patto disdetto', body: `Non siete più sotto la protezione di ${other}. La quota già pagata resta a lui.` } };
      }
      case 'protRevenge': {
        const t = Number(data.target);
        const r = revenge(g, t);
        if (!r.ok || !r.campagna) return { say: reaction(r, '', p) };
        const pr = who(g.state.players[r.campagna.owner]), foe = who(g.state.players[t]);
        return { say: `Pagati ${n(r.scudi ?? 0)} scudi, ${h(p)}: ${pr} marcia contro ${foe}.`, suono: 'corno', notice: { title: 'La ritorsione', body: `Avete pagato <b>${n(r.scudi ?? 0)} scudi</b> a ${pr}: ${plural(r.campagna.n, 'suo soldato marcia', 'suoi soldati marciano')} contro ${foe}, per le risorse, e combatteranno alla fine del ${900 + r.campagna.arrive}. Il bottino sarà suo. ${treasury(p)}` } };
      }
      case 'allianceOffer': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const r = proposeAlliance(g, t);
        if (!r.ok) return { say: reaction(r, '', p) };
        return { say: `Il messo è partito per ${FEUDI[g.state.players[t].feudo]}, ${h(p)}. ${foe} risponderà nel suo turno: la risposta ci arriverà con un dispaccio.`, notice: { title: "Ambasceria d'alleanza", body: `Avete proposto l'alleanza a ${foe}. Risponderà nel suo turno e la risposta vi arriverà con un dispaccio; se non risponde entro il vostro prossimo turno, la proposta decade.` } };
      }
      case 'allianceAccept':
      case 'allianceReject': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const r = answerAlliance(g, t, op === 'allianceAccept');
        if (!r.ok) return { say: reaction(r, '', p) };
        return op === 'allianceAccept'
          ? { say: `Alleanza firmata con ${foe}, ${h(p)}.`, suono: 'corno', notice: { title: 'Alleanza firmata', body: `${foe} è vostro alleato: fra voi niente guerra, e potete marciare insieme e chiedervi aiuto in difesa, a turno.` } }
          : { say: `Il messo di ${foe} riparte senza alleanza, ${h(p)}.` };
      }
      case 'allianceBreak': {
        const other = allyOf(st, me);
        const r = breakAlliance(g);
        if (!r.ok || other === null) return { say: reaction(r, '', p) };
        const foe = who(g.state.players[other]);
        const back = r.tornano ? ` ${plural(r.tornano, 'soldato in viaggio torna', 'soldati in viaggio tornano')} indietro.` : '';
        return { say: `L'alleanza con ${foe} è rotta, ${h(p)}.${back}`, notice: { title: "L'alleanza è rotta", body: `Non siete più alleati di ${foe}: si torna come prima, e fra voi la guerra è di nuovo possibile.${back}` } };
      }
      case 'aidAsk': {
        const k = field('aid-n'), other = allyOf(st, me);
        const r = requestAid(g, k);
        if (!r.ok || other === null) return { say: reaction(r, '', p) };
        const foe = who(g.state.players[other]);
        if (!r.accepted) return { say: `${foe} quest'anno non ha uomini da mandarci, ${h(p)}.` };
        return r.scudi
          ? { say: `${foe} ci manda ${n(r.scudi)} scudi per armare la difesa, ${h(p)}.`, notice: { title: 'Aiuto in scudi', body: `${foe}, signore mercante, vi manda <b>${n(r.scudi)} scudi</b>. ${treasury(p)}` } }
          : { say: `${foe} ci manda ${plural(r.sent ?? 0, 'soldato', 'soldati')}, ${h(p)}!`, suono: 'metallo', notice: { title: 'Arrivano gli alleati', body: `${foe} vi manda <b>${plural(r.sent ?? 0, 'soldato', 'soldati')}</b>: difenderanno il feudo alla fine del ${900 + (r.arrive ?? g.state.q)}, poi torneranno a casa. Avete pagato il soldo, ${n((r.sent ?? 0) * SOLDO)} scudi. ${treasury(p)}` } };
      }
      case 'aidAccept':
      case 'aidReject': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const r = answerAid(g, t, op === 'aidAccept');
        if (!r.ok) return { say: reaction(r, '', p) };
        if (op === 'aidReject' || (!r.sent && !r.scudi)) return { say: `Niente aiuto per ${foe} quest'anno, ${h(p)}.` };
        return r.scudi
          ? { say: `Mandati ${n(r.scudi)} scudi a ${foe}, ${h(p)}.`, notice: { title: 'Aiuto mandato', body: `Avete mandato <b>${n(r.scudi)} scudi</b> a ${foe}. La prossima volta toccherà a voi chiedere. ${treasury(p)}` } }
          : { say: `${plural(r.sent ?? 0, 'soldato parte', 'soldati partono')} per difendere ${foe}, ${h(p)}.`, suono: 'metallo', notice: { title: 'Aiuto mandato', body: `${plural(r.sent ?? 0, 'vostro volontario parte', 'vostri volontari partono')} per difendere il feudo di ${foe}, armati a vostre spese. Arriveranno alla fine del ${900 + (r.arrive ?? g.state.q)} e poi torneranno. La prossima volta toccherà a voi chiedere. ${treasury(p)}` } };
      }
      case 'treatyAccept':
      case 'treatyReject': {
        const t = Number(data.target), foe = who(g.state.players[t]);
        const dono = treatyOffersTo(st, me).find(x => x.from === t)?.dono ?? 0;
        const r = answerTreaty(g, t, op === 'treatyAccept');
        if (!r.ok) return { say: reaction(r, '', p) };
        if (op === 'treatyReject') return { say: `Il messo di ${foe} riparte a mani vuote, ${h(p)}.`, notice: { title: 'Pace respinta', body: `Avete rimandato indietro il messo di ${foe}${dono ? ' con il suo dono' : ''}: fra voi nessun trattato.` } };
        return { say: `Pace firmata con ${foe}, ${h(p)}: fino al ${900 + r.fino!} nessuno dei due muoverà guerra all'altro.`, notice: { title: 'Pace firmata', body: `Avete firmato la pace con ${foe} <b>fino alla fine del ${900 + r.fino!}</b>${dono ? `, e ricevuto in dono <b>${n(dono)} scudi</b>` : ''}. ${treasury(p)}` } };
      }
      case 'spy':
        return { say: reaction(hireSpy(g), pick([`Un mercante di stoffe passerà i confini per noi, ${h(p)}. Ecco quanti uomini hanno i nostri vicini.`, 'La spia è partita: per due anni sapremo quanti soldati tengono gli altri signori.']), p) };
      case 'war': {
        const num = (k: string) => (Number.isFinite(field(k)) ? field(k) : 0);
        const r = declareWar(g, Number(data.target), num('war-sent'), data.goal as WarGoal, num('war-cat'), num('war-merc'));
        if (!r.ok) return { say: reaction(r, '', p) };
        const c = r.campaign!, place = FEUDI[g.state.players[c.target].feudo], when = c.arrive === g.state.q + 1 ? 'alla fine dell\'anno prossimo' : `alla fine del ${900 + c.arrive}`;
        const partiti = `<b>${n(c.n)} soldati</b>${c.cat ? ` e <b>${plural(c.cat, 'trabucco', 'trabucchi')}</b>` : ''}`;
        if (r.joined) return { say: `I rinforzi partono per il campo sotto ${place}, ${h(p)}: si uniranno all'assedio ${when}.`, suono: 'corno', panel: null, notice: { title: 'I rinforzi sono partiti', body: `${partiti} marciano verso il campo sotto ${place}: si uniranno all'assedio ${when}.` } };
        return { suono: 'corno', panel: null, notice: { title: "L'esercito è partito", body: `${partiti} marciano su ${place}: si combatterà ${when}.` }, say: pick([`L'esercito è partito, ${h(p)}! Si combatterà sotto ${place} ${when}.`, `Le schiere sono in marcia verso ${place}, ${h(p)}. La battaglia sarà ${when}: preghiamo.`]) };
      }
      case 'mercHire': {
        const r = hireMercs(g);
        return {
          say: reaction(r, `La compagnia si accampa nel fortino, ${h(p)}: ${n(r.n ?? 0)} spade in più, e nessuna spia lo saprà.`, p),
          suono: r.ok ? 'metallo' : undefined,
          notice: r.ok ? { title: 'Condotta firmata', body: `Avete assoldato <b>${n(r.n ?? 0)} mercenari</b>. Difendono il fortino, o partono con l'esercito dal pannello Guerra; dopo la prima battaglia se ne vanno. ${treasury(p)}` } : undefined,
        };
      }
      case 'traitor': {
        const t = Number(data.target);
        return { say: reaction(playTraitor(g, t), `Il nostro uomo è partito per ${FEUDI[g.state.players[t]?.feudo ?? 0]}, ${h(p)}. Al prossimo assalto vedremo se manterrà la parola.`, p) };
      }
      case 'truce':
        return { say: reaction(invokeTruce(g), `Il vescovo ha proclamato la tregua di Dio sul nostro feudo, ${h(p)}: per quest'anno nessuno ci assalirà.`, p) };
      case 'drive': {
        // con le battaglie animate la banda si è combattuta sul campo (src/ui/app.ts): data.campo = "vinta:caduti"
        const [vinta, caduti] = (data.campo ?? '').split(':').map(Number);
        const r = driveBrigands(g, data.campo ? { win: vinta === 1, caduti } : undefined);
        const persi = plural(r.lost ?? 0, 'uomo', 'uomini');
        // l'esito in una pergamena: con la vittoria il pannello si chiude, e la frase di Ser Ardengo sparirebbe con lui
        const notice = !r.ok ? undefined : r.win
          ? { title: 'Briganti scacciati!', body: `I vostri soldati hanno snidato la banda dai boschi e l'hanno messa in fuga oltre i confini, ${h(p)}: le strade del feudo sono di nuovo sicure. Abbiamo perduto ${persi}. Non vi porteranno più via ${Math.round(BRIGAND_TAX * 100)} scudi su cento delle rendite.`, musica: 'festa' as const }
          : { title: 'La banda ha resistito', body: `I briganti hanno tenuto il bosco e i vostri soldati sono tornati indietro, ${h(p)}: abbiamo perduto ${persi}. Riproveremo l'anno prossimo, o li pagheremo perché se ne vadano.`, musica: 'scongiuro' as const };
        return { suono: r.ok ? 'spade' : undefined, notice, say: reaction(r, r.win ? `I briganti sono in fuga! Abbiamo perduto ${persi}.` : `La banda ha resistito, ${h(p)}: abbiamo perduto ${persi}. Riproveremo l'anno prossimo, o pagheremo.`, p), panel: r.ok && r.win ? null : undefined };
      }
      case 'pay': {
        const r = payBrigands(g);
        return { say: reaction(r, `Pagati. La banda se ne torna nei boschi... per ora.`, p), panel: r.ok ? null : undefined };
      }
      case 'move': {
        const t = Number(data.target);
        return { say: reaction(moveBrigands(g, t), `La banda marcia verso ${FEUDI[g.state.players[t]?.feudo ?? 0]}.`, p) };
      }
    }
    return { say: '' };
  },

  chronicle(f, players) {
    const d = f.data, P = (i: number) => who(players[i]);
    const card = cardChronicle(f.kind, d, players) ?? protChronicle(f.kind, d, players);
    if (card !== undefined) return card;
    const condotta = condotteChronicle(f.kind, d) ?? giogoChronicle(f.kind, d, players);
    if (condotta) return condotta;
    switch (f.kind) {
      // gli eserciti sono segreti (si scoprono con le spie): la cronaca non ne dice il numero
      case 'recruit': return 'Arruolò nuovi soldati fra i suoi servi.';
      case 'recruitBorghi': return 'Chiamò alle armi i giovani dei borghi amici.';
      case 'levaForzata': return 'Mandò i suoi armati a prendere gli uomini nelle botteghe, e il popolo mormorò.';
      case 'tower': return d.level === 1 ? 'Fece costruire una torre di guardia sui confini.' : `Alzò le torri di guardia al ${d.level}° livello.`;
      case 'wall': return d.level === 1 ? 'Cinse il feudo di una prima cerchia di mura.' : `Innalzò la ${d.level}ª cerchia di mura.`;
      case 'war': {
        // attacco comune: la stessa frase, con l'alleato accanto
        if (d.ally !== undefined) {
          const { ally, ...solo } = d;
          const frase = view.chronicle!({ ...f, data: solo }, players) ?? '';
          return frase.replace(/\.$/, `, insieme al suo alleato ${P(ally)}.`);
        }
        const spoils = [d.scudi ? `${n(d.scudi)} scudi` : '', d.grano ? `${n(d.grano)} misure di grano` : '', d.acri ? `${n(d.acri)} acri di terra` : ''].filter(Boolean).join(', ');
        if (d.resaIn !== undefined) return `Mosse guerra a ${P(d.target)}, che si arrese${d.resa ? (VOCI_RESA[d.resaIn] === 'fellone' ? ' e confessò dove si nascondeva il suo fellone' : ` e pagò ${quantoResa(VOCI_RESA[d.resaIn], d.resa)}`) : ''}${spoils ? `; il bottino fu di ${spoils}` : ''}.`;
        if (d.fell) return `Prese il feudo di ${P(d.target)}${(d.round ?? 1) > 1 ? ", che cadde dopo l'assedio" : ''}${spoils ? `, e ne ebbe ${spoils}` : ''}.`;
        if ((d.round ?? 1) > 1) return d.win ? `Tornò all'assalto di ${P(d.target)} (${d.round}° assalto dell'assedio) e vinse${spoils ? `, prendendo ${spoils}` : ''}.` : `Tornò all'assalto di ${P(d.target)} (${d.round}° assalto dell'assedio), ma fu respinto.`;
        if (d.goal === 1) return d.win ? `Mosse guerra a ${P(d.target)} per distruggerlo, vinse e ne pose l'assedio.` : `Mosse guerra a ${P(d.target)} per distruggerlo, ma fu respinto e perse ${n(d.lost)} uomini.`;
        return d.win
          ? `Mosse guerra a ${P(d.target)} con ${n(d.sent)} soldati e vinse${spoils ? `, tornando con ${spoils}` : ''}.`
          : `Mosse guerra a ${P(d.target)} con ${n(d.sent)} soldati, ma fu respinto e perse ${n(d.lost)} uomini.`;
      }
      case 'besieged':
        if (d.ally !== undefined) {
          const { ally, ...solo } = d;
          return (view.chronicle!({ ...f, data: solo }, players) ?? '').replace(P(d.attacker), `${P(d.attacker)} e del suo alleato ${P(ally)}`);
        }
        if (d.resaIn !== undefined) return `Si arrese a ${P(d.attacker)}${d.resa ? (VOCI_RESA[d.resaIn] === 'fellone' ? ' e confessò dove si nascondeva il suo fellone' : ` e pagò ${quantoResa(VOCI_RESA[d.resaIn], d.resa)}`) : ''}.`;
        if ((d.round ?? 1) > 1) return d.held ? `Resistette a un nuovo assalto dell'assedio di ${P(d.attacker)}${d.bombard ? `, ma i trabucchi gli uccisero ${n(d.bombard)} servi` : ''}.` : `Cedette a un nuovo assalto dell'assedio di ${P(d.attacker)}${d.rings ? ', che gli abbatté una cerchia di mura' : ''}.`;
        return d.held
        ? `Resistette all'assalto di ${P(d.attacker)}${d.bombard ? `, ma i trabucchi gli uccisero ${n(d.bombard)} servi` : ''}.`
        : `Fu sconfitto da ${P(d.attacker)}${d.acri ? `, che gli tolse ${n(d.acri)} acri` : d.scudi || d.grano ? `, che ne saccheggiò le casse e i granai` : ''}.`;
      case 'brigandsMove': return `Spinse i briganti verso il feudo di ${P(d.target)}.`;
      case 'repressa': return d.quota >= 100 ? 'Mandò i soldati contro il popolo in rivolta e soffocò la sommossa nel sangue.' : 'Mandò i soldati contro il popolo in rivolta, ma erano troppo pochi per fermarlo del tutto.';
      case 'brigandsCovo': return 'La banda, che conosceva ogni sentiero, si accampò nei suoi boschi.';
      case 'brigandTax': return `I briganti accampati nei suoi boschi gli sottrassero ${n(d.loss)} scudi di rendite.`;
      case 'brigandsDriven': return d.win ? 'Con i suoi soldati scacciò i briganti dal feudo.' : `Provò a scacciare i briganti, ma fu respinto e perse ${n(d.lost)} uomini.`;
      case 'brigandsPaid': return `Pagò ${n(d.amount)} scudi ai briganti perché se ne andassero.`;
      case 'army': return 'Tenne un esercito sotto le armi e ne pagò il soldo.';
      case 'catapults': return 'Fece costruire trabucchi.';
      case 'reinforce': return `Mandò rinforzi all'assedio di ${P(d.target)}.`;
      case 'march': return `Mise in marcia l'esercito contro ${P(d.target)}${d.goal ? ', per distruggerlo' : ''}.`;
      case 'pesteRitorno': return `Il suo esercito trovò la peste a ${P(d.target)} e tornò indietro: ${n(d.lost)} uomini morirono per strada.`;
      case 'lift': return `Tolse l'assedio a ${P(d.target)}.`;
      case 'peace': return `Comprò la pace da ${P(d.attacker)} per ${n(d.scudi)} scudi.`;
      case 'peaceOffer': return null;
      case 'treatyOffer': return null;
      case 'alliance': return `Strinse alleanza con ${P(d.other)}.`;
      case 'allianceRefused': return `Propose l'alleanza a ${P(d.target)}, che la respinse.`;
      case 'allianceEnd': return d.mercante ? `L'alleanza con ${P(d.other)} si sciolse: i mercanti non stringono alleanze.` : d.broke ? `Ruppe l'alleanza con ${P(d.other)}.` : `${P(d.other)} ruppe l'alleanza con lui.`;
      case 'pattoRotto': return `${d.alleanza ? "L'alleanza" : 'La pace'} con ${P(d.other)} si ruppe all'improvviso, fra accuse e sospetti.`;
      case 'aidSent': return d.scudi ? `Mandò ${n(d.scudi)} scudi al suo alleato ${P(d.other)} per la difesa.` : `Mandò soldati in difesa del suo alleato ${P(d.other)}.`;
      case 'aidGot': return d.scudi ? `Ricevette ${n(d.scudi)} scudi dal suo alleato ${P(d.other)}.` : `Il suo alleato ${P(d.other)} gli mandò soldati in difesa.`;
      case 'treaty': return d.gave
        ? `Firmò la pace con ${P(d.other)} fino al ${d.fino}${d.dono ? `, donandogli ${n(d.dono)} scudi` : ''}.`
        : `Firmò la pace con ${P(d.other)} fino al ${d.fino}${d.dono ? `, ricevendone in dono ${n(d.dono)} scudi` : ''}.`;
      case 'treatyRefused': return `Propose la pace a ${P(d.target)}, che la respinse.`;
      case 'peaceRefused': return `Offrì ${n(d.scudi)} scudi a ${P(d.attacker)} per la pace, ma la proposta fu respinta.`;
      case 'peaceAccepted': return `Accettò ${n(d.scudi)} scudi da ${P(d.target)} e tolse l'assedio.`;
      case 'conquest': return d.acri ? `Il feudo di ${P(d.target)} passò sotto il suo dominio: ${n(d.acri)} acri e ${n(d.servi)} servi.` : `Prese il feudo di ${P(d.target)}: ${n(d.scudi)} scudi${d.beni ? ` (${n(d.beni)} per quel che aveva costruito, pagato a metà)` : ''}, ${n(d.grano ?? 0)} misure di grano e ${n(d.servi)} servi.`;
      case 'fallen': return 'Il suo feudo cadde in guerra: perse ogni cosa e uscì dalla storia del regno.';
      case 'leva': return null;
      case 'returned': return d.franchi ? `Tornarono dalla guerra dei Franchi ${n(d.n)} dei suoi uomini.` : `Le sue schiere tornarono dalla campagna contro ${P(d.from)}${d.lost ? `; per via ${plural(d.lost, 'soldato morì', 'soldati morirono')} di malattia` : ''}.`;
    }
    return null;
  },

  news(state) {
    // le battaglie hanno già i loro articoli in prima pagina
    const st = state.ext as SpadeState | undefined;
    if (!st) return [];
    return st.brigands !== null ? [`I briganti infestano ora i boschi di ${FEUDI[state.players[st.brigands].feudo]}.`] : [];
  },

  salient(f, me, players) {
    const d = f.data, luogo = (i: number) => FEUDI[players[i]?.feudo ?? 0];
    const coppia = (k: string, a: number, b: number) => `${k}-${Math.min(a, b)}-${Math.max(a, b)}`;
    switch (f.kind) {
      case 'war': return { prio: 1, title: d.fell ? `La caduta di ${luogo(d.target)}` : `La battaglia di ${luogo(d.target)}`, art: battleArt({ win: !!d.win, round: d.round }), group: coppia('guerra', me, d.target) };
      case 'besieged': return { prio: 1, title: `La battaglia di ${luogo(me)}`, art: battleArt({ win: !d.held, round: d.round }), group: coppia('guerra', me, d.attacker) };
      case 'conquest': return { prio: 1, title: `La caduta di ${luogo(d.target)}`, art: 'esito-sconfitta', group: coppia('guerra', me, d.target) };
      case 'fallen': return { prio: 1, title: `La caduta di ${luogo(me)}`, art: 'esito-sconfitta' };
      case 'brigandsDriven': return { prio: 1, title: `I briganti a ${luogo(me)}`, art: 'briganti' };
      case 'treaty': return { prio: 1, title: `La pace fra ${luogo(me)} e ${luogo(d.other)}`, art: 'esito-patto', group: coppia('pace', me, d.other) };
      case 'alliance': return { prio: 1, title: `L'alleanza fra ${luogo(me)} e ${luogo(d.other)}`, art: 'esito-patto', group: coppia('alleanza', me, d.other) };
      case 'peace': return { prio: 1, title: `La pace comprata`, art: 'esito-riscatto', group: coppia('pace', me, d.attacker) };
      case 'peaceAccepted': return { prio: 1, title: `La pace comprata`, art: 'esito-riscatto', group: coppia('pace', me, d.target) };
    }
    return null;
  },
};
