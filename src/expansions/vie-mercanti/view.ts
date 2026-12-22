/**
 * Vista dell'espansione "Le vie dei mercanti": il banchiere Ser Iacopo guida
 * mercato, vigne, fiera e banco dei prestiti. Solo presentazione: le
 * regole sono in rules.ts, merci.ts, fiera.ts e geografia.ts.
 */
import { bottegheBar } from '../../ui/botteghe-bar';
import { mercantiBorghi, pesteCitta } from '../../domain/borghi';
import { FEUDI } from '../../domain/rank';
import type { Game } from '../../domain/turn';
import type { ActionResult, GameState, Player } from '../../domain/types';
import { MAP_POS, mapObstacles, PIAZZA_POS, playerColor, transitRoutes, type Transit } from '../../ui/map';
import { dispatchScrolls } from '../../ui/scrolls';
import { illustrationUrl } from '../../ui/citta/assets';
import { dispaccioCasata, titoloDispaccioCasata } from '../../ui/prestiti';
import { piuForte } from '../../ui/stacchi';
import { pick, speechBox, type Speaker } from '../../ui/speaker';
import type { ExpansionView, ExtActionResult, ExtCard, ExtUi } from '../types';
import {
  banquet, bid, buyRoute, divisibili, divisioniA, splitAnswer, splitOffer, cantinaOf, feast, fulfilRequest, joinFair, playBankrupt, playConsole, playSmuggle, playWater, prestigeOf, shipContract, buyPassing, passingBlock, LOAN_MAX_RATE, LOAN_MAX_YEARS, LOAN_MIN, loanDue, MERCANTI_FALLIMENTO, merchantsTake, ms, plant, postLoan, sellPassing, takeLoan, withdrawLoan, type Dispatch, type MercantiState,
} from './rules';
import {
  ACRI_GRANO_MIN, caravansFrom, caravansTo, conRe, FORESTIERI_MAX, FORESTIERI_MIN, passingLeft, passingOffer, RESA_OFFICINA, maxVigneti, MERCI, passingPrices, UNITA, VIGNETO_ACRI, VIGNETO_COST, GUASTO, RESA_CAMPO,
  beniDi, campoDi, CLASSE, CLASSE_NOME, NOME_MERCE, TITOLO_MERCE, unitaDi, type Merce,
} from './merci';
import { specialitaText, SPECIALITA, ZONA_FEUDO, ZONA_NOME } from './geografia';
import type { EventoViaggio } from './carovane';
import { regole } from '../../ui/regole';
import { altroDi, beniRotta, prezzoRotta, restaRotta, rottaBloccata, rotteDi, ROTTE } from './rotte';
import { MERCATI_MAX, MERCATI_PER_PUNTO, PRESTIGIO, prestigeName } from './prestigio';
import { fairNow, FIERA_OGNI, impegniOf, metaDi, QUOTE, type FieraDispatch } from './fiera';
import { consumiChronicle, festaTitoloText, festeCardSub, festePanel, palaceLine, requestNote } from './consumi-view';
import { BANCHETTI, RICHIESTE, type Banchetto, type RichiestaId } from './consumi';
import { impresaCardNote, impresaChronicle, impresaDispatchHead, impresaDispatchText, impreseAside, smuggleArrestText } from './imprese-view';
import { fondacoQty, type ImpresaDispatch } from './imprese';
import { contractLine, shipReminder, fairCardSub, fairChronicle, fairDispatchHead, fairDispatchText, fairNews, fieraPanel } from './fiera-view';

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const who = (p: Player) => `${esc(p.name)} da ${FEUDI[p.feudo]}`;
const h = (p: Player) => (p.gender === 1 ? 'Messere' : 'Madonna');
const list = (xs: string[]) => xs.join(', ').replace(/, ([^,]*)$/, ' e $1');
/** "12 botti di vino", "1 pezza di panno" */
const qtyOf = (good: Merce, k: number) => unitaDi(good, k, n(k));
const yearOf = (q: number) => 900 + q;
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 10) / 10).toLocaleString('it-IT')}`;

/** Cosa è successo per strada (frase per i dispacci). */
function journeyWords(evento: EventoViaggio | undefined, perse: number, good: Merce): string {
  switch (evento) {
    case 'briganti': return ` Per strada i briganti hanno assalito la carovana e portato via ${qtyOf(good, perse)}.`;
    case 'rotture': return ` Per strada ${good === 'vino' ? 'si sono sfasciate alcune botti' : good === 'olio' ? 'si sono rotti alcuni orci' : 'si sono sfondate alcune casse'}: perduti ${qtyOf(good, perse)}.`;
    case 'temporali': return ' I temporali hanno allagato le strade: la carovana è arrivata con un anno di ritardo.';
    case 'ponte': return ' Un ponte crollato ha costretto la carovana a un lungo giro: un anno di ritardo.';
    case 'rapido': return ' Strade asciutte e guadi bassi: la carovana è arrivata con un anno di anticipo.';
    default: return '';
  }
}

// ---------------------------------------------------------------- grafica

const iacopoPortrait = `
<svg viewBox="0 0 120 140" class="portrait" role="img" aria-label="Ser Iacopo, il banchiere">
  <rect width="120" height="140" rx="10" fill="#d9c08a"/>
  <path d="M8 140 C12 104 34 92 60 92 C86 92 108 104 112 140 Z" fill="#7a1f2b"/>
  <path d="M30 100 C40 112 80 112 90 100 L94 108 C80 122 40 122 26 108 Z" fill="#8a6a4a"/>
  <ellipse cx="60" cy="64" rx="21" ry="25" fill="#f0c9a0"/>
  <path d="M34 50 C34 26 86 26 86 50 C80 40 40 40 34 50 Z" fill="#7a1f2b"/>
  <path d="M30 50 h60 v6 h-60z" fill="#5c1520"/>
  <circle cx="51" cy="64" r="2.2" fill="#2b2118"/><circle cx="69" cy="64" r="2.2" fill="#2b2118"/>
  <path d="M46 58 q5 -3 10 0 M64 58 q5 -3 10 0" stroke="#6b4a2c" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M60 65 q-3 8 0 10" stroke="#c9976a" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M52 80 q8 5 16 0" stroke="#8b4b3b" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M84 116 c-6 0 -9 6 -9 12 h18 c0 -6 -3 -12 -9 -12z" fill="#c99a2e" stroke="#7a5a1a"/>
  <path d="M80 116 h8" stroke="#7a5a1a" stroke-width="2"/>
  <circle cx="84" cy="124" r="2" fill="#7a5a1a"/>
</svg>`;

export const IACOPO: Speaker = { name: 'Ser Iacopo da Asti', role: 'banchiere lombardo', portrait: iacopoPortrait };

const svg = (body: string, label: string, vb = '0 0 64 48') => `<svg viewBox="${vb}" class="card-art" aria-hidden="true" data-label="${label}">${body}</svg>`;

const bancoArt = svg(`<rect x="6" y="26" width="52" height="16" fill="#6b4a2c"/><rect x="4" y="22" width="56" height="5" fill="#8a5a34"/>
    <rect x="12" y="12" width="18" height="11" fill="#efe2bf" stroke="#8a6a3a"/><path d="M15 16 h12 M15 19 h9" stroke="#8a6a3a"/>
    <g fill="#e3bb4f" stroke="#a8801f"><ellipse cx="44" cy="20" rx="7" ry="2.5"/><ellipse cx="44" cy="17" rx="7" ry="2.5"/><ellipse cx="44" cy="14" rx="7" ry="2.5"/></g>`, 'banco dei prestiti');

const mercatoArt = svg(`<rect x="6" y="18" width="52" height="26" fill="#8a5a34"/><path d="M2 20 L32 4 L62 20z" fill="#7a1f2b"/>
    <path d="M14 44 v-12 h10 v12z" fill="#3e2617"/>
    <ellipse cx="42" cy="37" rx="7" ry="6" fill="#7a2a3a" stroke="#4a1a24"/><rect x="48" y="32" width="9" height="10" fill="#c9a86a" stroke="#6b4a2c"/>`, 'mercato');
const fieraArt = svg(`<path d="M2 44 h60" stroke="#6b4a2c" stroke-width="2"/>
    <path d="M6 44 V22 L18 12 L30 22 V44z" fill="#e9d7a8" stroke="#6b4a2c"/><path d="M6 22 L18 12 L30 22" fill="none" stroke="#a82c22" stroke-width="3"/>
    <path d="M34 44 V24 L46 14 L58 24 V44z" fill="#f3e6c4" stroke="#6b4a2c"/><path d="M34 24 L46 14 L58 24" fill="none" stroke="#2e5fa3" stroke-width="3"/>
    <path d="M18 12 v-8 l6 2 l-6 2 M46 14 v-8 l6 2 l-6 2" stroke="#4a3424" fill="#c99a2e"/>
    <ellipse cx="18" cy="38" rx="6" ry="5" fill="#8a5a34" stroke="#4a3424"/><rect x="40" y="33" width="11" height="10" fill="#c9a86a" stroke="#6b4a2c"/>`, 'fiera dei mercanti');
const festeArt = svg(`<path d="M2 44 h60" stroke="#6b4a2c" stroke-width="2"/>
    <rect x="6" y="28" width="52" height="5" fill="#8a5a34"/><path d="M10 33 v11 M54 33 v11" stroke="#6b4a2c" stroke-width="2"/>
    <path d="M14 28 v-8 h6 v8z M44 28 v-8 h6 v8z" fill="#c9a86a" stroke="#6b4a2c"/><path d="M14 22 h6 M44 22 h6" stroke="#7a2a3a" stroke-width="2"/>
    <ellipse cx="32" cy="25" rx="9" ry="4" fill="#d9b56a" stroke="#8a6a3a"/><circle cx="29" cy="21" r="2.5" fill="#5b2a5e"/><circle cx="34" cy="21" r="2.5" fill="#a82c22"/>
    <path d="M26 12 l6 -8 l6 8" fill="none" stroke="#c99a2e" stroke-width="2"/>`, 'feste e banchetti');
const vigneArt = svg(`<path d="M2 44 h60" stroke="#6b4a2c" stroke-width="2"/>
    <g stroke="#6b4a2c" stroke-width="2"><path d="M12 44 v-26 M32 44 v-26 M52 44 v-26"/><path d="M8 20 h48"/></g>
    <g fill="#5b2a5e"><circle cx="18" cy="26" r="3"/><circle cx="22" cy="28" r="3"/><circle cx="20" cy="31" r="3"/><circle cx="38" cy="25" r="3"/><circle cx="42" cy="27" r="3"/><circle cx="40" cy="30" r="3"/></g>
    <path d="M14 20 q4 -6 8 0 M34 20 q4 -6 8 0 M50 20 q4 -6 8 0" fill="#4f7a3a"/>`, 'vigne');

/** Miniatura della tessera: banco del mercante con bilancia e monete, sotto un arco. */
const miniature = `<svg viewBox="0 0 160 110" class="exp-mini" role="img" aria-label="miniatura: le vie dei mercanti">
  <rect width="160" height="110" fill="#e9d7a8"/>
  <path d="M10 110 V40 Q80 -6 150 40 V110" fill="#2e5fa3"/>
  <path d="M18 110 V44 Q80 6 142 44 V110" fill="#f3e6c4"/>
  <rect x="30" y="72" width="100" height="10" fill="#8a5a34"/><rect x="36" y="82" width="88" height="22" fill="#6b4a2c"/>
  <path d="M80 30 v36 M56 40 h48" stroke="#5a4632" stroke-width="2.5"/>
  <path d="M56 40 l-9 16 h18z M104 40 l-9 16 h18z" fill="#c99a2e" stroke="#5a4632"/>
  <g fill="#e3bb4f" stroke="#a8801f"><ellipse cx="44" cy="70" rx="7" ry="2.5"/><ellipse cx="44" cy="67" rx="7" ry="2.5"/><ellipse cx="116" cy="70" rx="7" ry="2.5"/></g>
  <ellipse cx="128" cy="62" rx="9" ry="8" fill="#d9b56a" stroke="#8a6a3a"/>
  <circle cx="80" cy="28" r="4" fill="#a82c22"/>
</svg>`;

// ---------------------------------------------------------------- testi

function seizedList(s: { acri: number; mercati: number; opifici: number; palazzo: number }): string {
  const parts: string[] = [];
  if (s.acri) parts.push(`${n(s.acri)} acri`);
  if (s.mercati) parts.push(`${s.mercati} ${s.mercati === 1 ? 'mercato' : 'mercati'}`);
  if (s.opifici) parts.push(`${s.opifici} ${s.opifici === 1 ? 'opificio' : 'opifici'}`);
  if (s.palazzo) parts.push(`${s.palazzo} ${s.palazzo === 1 ? 'piano' : 'piani'} di palazzo`);
  return list(parts);
}

const isFair = (d: Dispatch): d is FieraDispatch => d.k.startsWith('fiera') || d.k === 'vinoScoperto' || d.k.startsWith('console');
const isImpresa = (d: Dispatch): d is ImpresaDispatch => d.k.startsWith('contrabbando') || d.k === 'fallitoArrivo';

function dispatchText(d: Dispatch, st: GameState): string {
  const P = (i: number) => who(st.players[i]);
  if (isFair(d)) return fairDispatchText(d, st);
  if (isImpresa(d)) return impresaDispatchText(d);
  switch (d.k) {
    case 'casata': return dispaccioCasata(d.d, st).body;
    case 'festaTitolo': return festaTitoloText(d.rango);
    case 'lotSold': return `${P(d.buyer)} ha comprato al fondaco ${qtyOf(d.good, d.qty)}: la carovana parte ora e incasserete <b>${n(d.gain)} scudi</b> al suo arrivo, nell'anno ${yearOf(d.arrive)}.`;
    case 'lotBack': return `Il fondaco vi rende ${qtyOf(d.good, d.qty)} rimasti invenduti.`;
    case 'caravanIn': return `È arrivata la carovana da ${P(d.from)}: ${qtyOf(d.good, d.qty - d.perse)} sono nei vostri magazzini.${journeyWords(d.evento, d.perse, d.good)}${d.refund ? ` Il venditore vi rimborsa <b>${n(d.refund)} scudi</b> per la merce perduta.` : ''}`;
    case 'caravanPaid': return `La vostra carovana è arrivata da ${P(d.to)}: incassate <b>${n(d.gain)} scudi</b> per ${qtyOf(d.good, d.qty - d.perse)}.${journeyWords(d.evento, d.perse, d.good)} Prestigio mercantile ${signed(d.prestigio)}.`;
    case 'disonore': return `Si è sparsa la voce del pignoramento dei vostri beni: i mercanti si fidano meno di voi. Prestigio mercantile ${signed(d.prestigio)}.`;
    case 'offerTaken': return `${P(d.debtor)} ha accettato il vostro prestito di ${n(d.amount)} scudi: ve ne renderà <b>${n(d.due)}</b> alla fine dell'anno ${900 + d.dueQ}.`;
    case 'offerBack': return `Nessuno ha voluto il vostro prestito: tornano in cassa ${n(d.amount)} scudi.${d.usura !== undefined ? ` I mercanti di passaggio lo hanno trovato caro: chiedevate il ${d.yearly}% l'anno, e l'usura era al ${d.usura}%.` : ''}`;
    case 'offerMerchants': return `Nessun signore ha voluto il vostro prestito, ma i mercanti di passaggio sì: hanno preso ${n(d.amount)} scudi e ve ne renderanno <b>${n(d.due)}</b> all'inizio del ${yearOf(d.dueQ)}.`;
    case 'merchantsRepaid': return d.fallito
      ? `Il mercante a cui avevate prestato ${n(d.principal)} scudi è fallito: dai suoi beni recuperate solo <b>${n(d.amount)} scudi</b>.`
      : `I mercanti di passaggio vi rendono il prestito di ${n(d.principal)} scudi con gli interessi: <b>+${n(d.amount)}</b> scudi in cassa.`;
    case 'lotPassing': return `Nessun signore ha comprato al fondaco ${qtyOf(d.good, d.qty)}: li hanno presi i mercanti di passaggio, che pagano subito <b>${n(d.gain)} scudi</b>.`;
    case 'repaid': return `${P(d.debtor)} ha restituito il prestito: <b>+${n(d.amount)}</b> scudi.`;
    case 'seized': {
      const goods = seizedList(d);
      return `${P(d.debtor)} non ha potuto rendere il prestito. Vi ha versato ${n(d.cash)} scudi${goods ? ` e avete pignorato ${goods}` : ''}.${d.unpaid ? ` ${n(d.unpaid)} scudi sono perduti.` : ''}`;
    }
    case 'paid': return `Avete reso a ${P(d.lender)} <b>${n(d.amount)}</b> scudi, come pattuito. Il debito è estinto.`;
    case 'seizedFrom': {
      const goods = seizedList(d);
      const cash = d.cash ? ` ha preso ${n(d.cash)} scudi dalle casse` : '';
      return `Non avendo potuto rendere il prestito, ${P(d.lender)}${cash}${cash && goods ? ' e' : ''}${goods ? ` vi ha pignorato ${goods}` : ''}.${d.unpaid ? ` Restano insoluti ${n(d.unpaid)} scudi, che il creditore ha perduto.` : ''}`;
    }
  }
}

/** Mittente e titolo di ogni dispaccio, in testa alla pergamena. */
function dispatchHead(d: Dispatch): { from: string; title: string } {
  if (isFair(d)) return fairDispatchHead(d);
  if (isImpresa(d)) return impresaDispatchHead(d);
  switch (d.k) {
    case 'casata': return { from: 'dalla casata', title: titoloDispaccioCasata(d.d) };
    case 'festaTitolo': return { from: 'dalla corte', title: 'Un titolo da celebrare' };
    case 'lotSold': return { from: 'dal fondaco', title: 'Merce venduta' };
    case 'lotBack': return { from: 'dal fondaco', title: 'Merce invenduta' };
    case 'caravanIn': return { from: 'dalla strada', title: 'Carovana arrivata' };
    case 'caravanPaid': return { from: 'dalla strada', title: d.perse ? 'Carovana assottigliata' : d.evento === 'temporali' || d.evento === 'ponte' ? 'Carovana in ritardo' : 'Carovana pagata' };
    case 'disonore': return { from: 'dalle piazze', title: 'Prestigio perduto' };
    case 'offerTaken': return { from: 'dal banco', title: 'Prestito accettato' };
    case 'offerBack': return { from: 'dal banco', title: 'Prestito non richiesto' };
    case 'offerMerchants': return { from: 'dal banco', title: 'Prestito ai mercanti' };
    case 'merchantsRepaid': return { from: 'dal banco', title: d.fallito ? 'Mercante fallito' : 'Prestito reso dai mercanti' };
    case 'lotPassing': return { from: 'dal fondaco', title: 'Merce ai mercanti di passaggio' };
    case 'repaid': return { from: 'dal banco', title: 'Prestito restituito' };
    case 'seized': return { from: 'dal banco', title: 'Pignoramento a vostro favore' };
    case 'paid': return { from: 'dal banco', title: 'Debito saldato' };
    case 'seizedFrom': return { from: 'dal banco', title: 'Beni pignorati' };
  }
}

/** Le imprese si giocano dalla colonna a sinistra: la risposta compare in un avviso. */
const fromAside = (title: string, say: string): ExtActionResult => ({ say, notice: { title, body: say } });

function reaction(r: ActionResult, ok: string, p: Player): string {
  if (!r.ok) return `${pick(['Ahimè', 'Non si può', 'Piano'])}, ${h(p)}: ${r.reason}.`;
  return ok;
}

// ---------------------------------------------------------------- pannelli

function banco(g: Game, st: MercantiState): string {
  const me = g.state.current, p = g.player, sc = g.state.scalars;
  const P = (i: number) => who(g.state.players[i]);
  const offers = st.offers.filter(o => o.lender !== me);
  const rows = offers.map(o => `<tr>
      <th scope="row" data-label="Prestatore">${P(o.lender)}</th>
      <td data-label="Somma">${n(o.amount)}</td>
      <td data-label="Interesse">${o.rate}% in ${o.years} ${o.years === 1 ? 'anno' : 'anni'}</td>
      <td data-label="Da rendere">${n(loanDue(o.amount, o.rate))} a fine ${g.year + o.years - 1}</td>
      <td data-label=""><button data-act="ext" data-op="takeLoan" data-id="${o.id}">Accetta</button></td>
    </tr>`).join('');
  const table = offers.length
    ? `<table class="ext-table"><thead><tr><th>Prestatore</th><th>Somma</th><th>Interesse</th><th>Da rendere</th><th></th></tr></thead><tbody>${rows}</tbody></table>`
    : '<p class="hint">Nessun signore offre denaro, per ora.</p>';
  const mine = st.offers.find(o => o.lender === me);
  const lend = mine
    ? `<p>Offrite <b>${n(mine.amount)}</b> scudi al ${mine.rate}% per ${mine.years} ${mine.years === 1 ? 'anno' : 'anni'}. ${merchantsTake(mine) ? 'Se nessun signore lo prende, lo prenderanno i mercanti di passaggio.' : 'I mercanti di passaggio lo trovano caro: se nessun signore lo prende, tornerà in cassa.'}</p>
       <div class="btns"><button data-act="ext" data-op="withdrawLoan">Ritira l'offerta</button></div>`
    : `<div class="ext-form">
        <label>Somma <input type="number" name="loan-amount" min="${LOAN_MIN}" step="100" value="${Math.max(LOAN_MIN, Math.min(2000, Math.floor(p.scudi / 2 / 100) * 100))}" inputmode="numeric"></label>
        <label>Interesse % <input type="number" name="loan-rate" min="0" max="${LOAN_MAX_RATE}" value="20" inputmode="numeric"></label>
        <label>Anni <input type="number" name="loan-years" min="1" max="${LOAN_MAX_YEARS}" value="1" inputmode="numeric"></label>
        <button data-act="ext" data-op="postLoan" ${p.scudi < LOAN_MIN ? 'disabled' : ''}>Offri al banco</button>
      </div>
      <p class="hint">La somma esce subito dalle casse. Gli altri signori hanno la precedenza; se nessuno la prende, ${g.insieme ? 'fra due anni (gli altri la vedono solo il prossimo)' : 'al vostro prossimo turno'} la prendono i mercanti di passaggio, purché l'interesse annuo (l'interesse diviso per gli anni) non superi l'usura di quest'anno, il <b>${sc.usuraPiena ?? sc.usura}%</b>. I mercanti rendono all'inizio del vostro turno, alla scadenza, prima del grano e dei dispendimenti; ma uno su ${Math.round(1 / MERCANTI_FALLIMENTO)} l'anno fallisce e ne rende solo la metà. Altrimenti la somma torna in cassa. Il banco è aperto anche durante i dispendimenti, quando le rendite sono in cassa.</p>`;
  const debts = st.loans.filter(l => l.debtor === me).map(l => `<li>Dovete <b>${n(l.due)}</b> scudi a ${P(l.lender)} a fine ${900 + l.dueQ}.</li>`);
  const credits = [
    ...st.loans.filter(l => l.lender === me).map(l => `<li>${P(l.debtor)} vi deve ${n(l.due)} scudi a fine ${900 + l.dueQ}.</li>`),
    ...(st.prestitiMercanti ?? []).filter(l => l.lender === me).map(l => `<li>I mercanti di passaggio vi devono ${n(l.due)} scudi all'inizio del ${900 + l.dueQ}.</li>`),
  ];
  const ledger = debts.length || credits.length ? `<h3>Il libro dei conti</h3><ul class="ext-ledger">${debts.join('')}${credits.join('')}</ul>` : '';
  return `<h3>Prestiti offerti</h3>${table}${ledger}<h3>Prestare</h3>${lend}
    <p class="hint">Gli usurai lombardi${sc.usuraPiena !== undefined ? `, col vostro banchiere, vi chiedono solo il ${sc.usura}%` : ` chiedono quest'anno il ${sc.usura}%`} sui debiti, e a fine anno pignorano i beni di chi deve loro oltre il credito concesso. Chi non rende un prestito fra signori si vede pignorare i beni dal creditore, al loro prezzo pieno.</p>`;
}

/** Le rotte dei trattati del signore di turno (rotte.ts): cosa portano, a che prezzo, quanto ne resta. Vuoto senza rotte. */
function rotteHtml(g: Game, st: MercantiState): string {
  const me = g.state.current, ps = g.state.players, q = g.state.q, p = g.player;
  const mie = rotteDi(st, me);
  if (!mie.length) return '';
  const guerriero = p.vocazione === 'guerriero';
  const rows = mie.flatMap(r => {
    const j = altroDi(r, me), no = rottaBloccata(g, st, j), patto = r.alleanza ? "l'alleanza" : `la pace fino al ${yearOf(r.fino)}`;
    return beniRotta(ps, r, me).map((m, k) => {
      const resta = restaRotta(st, me, j, m, q), prezzo = prezzoRotta(q, m);
      const max = no ? 0 : Math.min(resta, Math.max(0, Math.floor((p.scudi + p.credito) / prezzo)));
      return `<tr>
        ${k === 0 ? `<th scope="row" rowspan="2" data-label="Rotta">${who(ps[j])}<br><small>${patto}</small></th>` : ''}
        <td data-label="Merce">${TITOLO_MERCE[m]}<br><small>${CLASSE_NOME[CLASSE[m]]}</small></td>
        <td data-label="Comprare">${guerriero ? '<small>la rotta vi rende il pedaggio</small>' : `${prezzo} scudi l'unità<br><small>ne portano ancora ${n(resta)}</small>
          <span class="ext-form"><input type="number" name="rotta-${j}-${m}" min="0" max="${max}" value="${max}" inputmode="numeric" aria-label="${UNITA[m][1]} da comprare">
          <button data-act="ext" data-op="buyRoute" data-con="${j}" data-good="${m}" ${max === 0 ? 'disabled' : ''}>Compra</button></span>`}</td>
      </tr>${k === 1 && no && !guerriero ? `<tr><td colspan="3"><small class="warn">${esc(no)}</small></td></tr>` : ''}`;
    });
  }).join('');
  return `<h3>Le rotte dei trattati</h3>
    <table class="ext-table"><thead><tr><th>Rotta</th><th>Merce</th><th>Comprare dai mercanti della rotta</th></tr></thead><tbody>${rows}</tbody></table>
    ${regole(`Un trattato di pace o un'alleanza apre una rotta fra i due feudi, finché dura. I mercanti della rotta portano i due beni del feudo dell'altro signore, fino a ${ROTTE.quota} unità l'anno per bene, a ${ROTTE.ricarico} scudo sopra il prezzo a cui i mercanti di passaggio comprano: meno di quanto vendono loro, e in quantità maggiore. L'altro signore incassa ${ROTTE.pedaggio} scudo di pedaggio per ogni unità; voi lo incassate per quello che compra lui. Un signore guerriero non compra sulle rotte, ma ne incassa il pedaggio. Se un terzo signore, il cui feudo sta fra i vostri, è in guerra con uno dei due, la rotta resta chiusa finché dura la guerra.`)}`;
}

/** Il mercato: la merce in magazzino, e i mercanti di passaggio che la comprano e ne vendono un poco. */
function mercato(g: Game, st: MercantiState): string {
  const p = g.player, me = g.state.current, ps = g.state.players, c = cantinaOf(g), prices = passingPrices(g.state.q);
  const made = c.prodotto?.q === g.state.q ? c.prodotto : null;
  const re = conRe(g), offer = passingOffer(g.state.q, re), blocked = passingBlock(g);
  const peste = pesteCitta(p, g.state.q);
  const daiBorghi = (good: Merce) => mercantiBorghi(p, g.state.q, good).filter(m => m.resta > 0)
    .map(m => `<br><small>da ${m.nome}: ${prices[good] + m.extra} scudi, fino a ${n(m.resta)}</small>`).join('');
  const beni = beniDi(p.feudo);
  const rows = MERCI.map(good => {
    const left = passingLeft(g, st, me, good), price = offer[good].price;
    const max = blocked ? 0 : Math.min(left, Math.max(0, Math.floor((p.scudi + p.credito) / price)));
    const vostro = good === beni.campo ? `dai vostri ${campoDi(p.feudo, 2)}` : good === beni.officina ? 'dalle vostre officine' : '';
    return `<tr>
      <th scope="row" data-label="Merce">${TITOLO_MERCE[good]}<br><small>${CLASSE_NOME[CLASSE[good]]}</small></th>
      <td data-label="In magazzino">${n(c[good])} ${UNITA[good][1]}<br><small>${vostro ? `${vostro}: ${made ? n(made[good] ?? 0) : 0} quest'anno` : 'non lo producete'}</small></td>
      <td data-label="Vendere">${prices[good]} scudi l'unità${daiBorghi(good)}
        <span class="ext-form"><input type="number" name="sell-${good}" min="0" max="${c[good]}" value="${c[good]}" inputmode="numeric" aria-label="${UNITA[good][1]} da vendere">
        <button data-act="ext" data-op="sellPassing" data-good="${good}" ${c[good] && !peste ? '' : 'disabled'}>Vendi</button></span></td>
      <td data-label="Comprare">${price} scudi l'unità<br><small>ne hanno ancora ${n(left)}</small>
        <span class="ext-form"><input type="number" name="pass-${good}" min="0" max="${max}" value="${max}" inputmode="numeric" aria-label="${UNITA[good][1]} da comprare">
        <button data-act="ext" data-op="buyPassing" data-good="${good}" ${max === 0 ? 'disabled' : ''}>Compra</button></span></td>
    </tr>`;
  }).join('');
  // carovane del vecchio fondaco ancora in viaggio (salvataggi di prima della 1.17.0)
  const going = [
    ...caravansTo(st, me).map(k => `<li>In arrivo da ${who(ps[k.seller])}: ${qtyOf(k.good, k.qty)}, nell'anno ${yearOf(k.arrive)}.</li>`),
    ...caravansFrom(st, me).map(k => `<li>In viaggio verso ${who(ps[k.buyer])}: ${qtyOf(k.good, k.qty)}; incasserete ${n(k.paid)} scudi nell'anno ${yearOf(k.arrive)}.</li>`),
  ].join('');
  return `<table class="ext-table"><thead><tr><th>Merce</th><th>In magazzino</th><th>Vendere ai mercanti</th><th>Comprare dai mercanti</th></tr></thead><tbody>${rows}</tbody></table>
    ${blocked ? `<p class="hint">${peste ? 'Quest\'anno i mercanti di passaggio non arrivano' : 'I mercanti di passaggio non vi vendono nulla'}: ${blocked}.</p>` : ''}
    ${going ? `<h3>Carovane in viaggio</h3><ul class="ext-ledger">${going}</ul>` : ''}
    ${rotteHtml(g, st)}
    <p>Il vostro feudo produce <b>${NOME_MERCE[beni.campo]}</b> dai ${campoDi(p.feudo, 2)} (ne avete ${c.vigneti}) e <b>${NOME_MERCE[beni.officina]}</b> dalle officine (gli opifici: ne avete ${p.opificio - 1}). Prestigio mercantile: ${n(prestigeOf(g))} su 100 (${prestigeName(prestigeOf(g))}).</p>
    ${regole(`<ul class="ext-ledger">
      <li><b>I sei beni</b>: ogni feudo ne produce due, uno dai campi e uno dalle officine. I beni della tavola (vino, olio, sale) vanno ai banchetti e alle nozze, quelli d'arredo (panni, ferro, lana) al palazzo e alla cattedrale; alla fiera i mercanti forestieri li chiedono uno per uno. Quello che non producete lo comprate.</li>
      <li><b>Mercanti di passaggio</b>: comprano tutto e pagano subito, ma poco; il prezzo cambia ogni anno. Vendono poca merce (da ${FORESTIERI_MIN} a ${FORESTIERI_MAX} unità l'anno per bene), qualche scudo più cara${re ? ", e da quando l'Italia ha un re ancora di più" : ''}, e la si riceve subito. Non vendono a chi tratta con i mercanti forestieri: a chi è entrato alla fiera dell'anno, o ha contratti della fiera da spedire.</li>
      ${g.state.scalars.borghi ? '<li><b>Mercanti dei borghi</b>: i borghi che vi sono riconoscenti mandano i loro mercanti, che comprano per primi, pagano di più e portano altra merce da vendervi. Più grano date ai borghi che lo chiedono, migliori sono gli affari.</li>' : ''}
      <li><b>Campi</b>: ogni campo dà circa ${RESA_CAMPO} unità l'anno, di più nelle annate buone. Non sfamano il popolo. In magazzino il vino e l'olio si guastano (il ${Math.round((GUASTO.vino ?? 0) * 100)}% l'anno), gli altri beni no.</li>
      <li><b>Officine</b>: ogni officina fa fino a ${RESA_OFFICINA} unità l'anno, meno se gli artigiani sono scontenti.</li>
      <li><b>Prestigio mercantile</b>: sale con le consegne puntuali alla fiera (${signed(PRESTIGIO.consegna)}), i prestiti resi al banco (${signed(PRESTIGIO.prestitoReso)}) e i mercati (${signed(PRESTIGIO.mercati)} l'anno ogni ${MERCATI_PER_PUNTO}, al più ${signed(MERCATI_MAX)}); scende con ritardi e merce perduta (${signed(PRESTIGIO.ritardo)}) e con i pignoramenti (${signed(PRESTIGIO.pignoramento)}). Alla fiera i mercanti forestieri preferiscono chi ne ha di più.</li>
    </ul>`)}`;
}

function vigne(g: Game): string {
  const p = g.player, c = cantinaOf(g), max = maxVigneti(p), bene = beniDi(p.feudo).campo;
  const can = c.vigneti < max && p.scudi - VIGNETO_COST >= -p.credito;
  return `<p>Avete <b>${c.vigneti}</b> ${campoDi(p.feudo, c.vigneti)} su ${n(p.acri)} acri: al più ${max}, perché ${ACRI_GRANO_MIN} acri restano a grano.</p>
    <div class="btns"><button data-act="ext" data-op="plant" ${can ? 'class="primary"' : 'disabled'}>Piantate un ${campoDi(p.feudo, 1)} (${n(VIGNETO_COST)} scudi)</button></div>
    ${regole(`Un ${campoDi(p.feudo, 1)} costa ${n(VIGNETO_COST)} scudi e occupa ${VIGNETO_ACRI} acri, che smettono di dare grano al raccolto. Conta nella ricchezza quanto costa. Dà circa ${RESA_CAMPO} ${UNITA[bene][1]} di ${NOME_MERCE[bene]} l'anno, fino a una volta e mezza nelle annate buone e la metà in quelle cattive.`)}`;
}

const PANELS: Record<string, { title: string; render: (g: Game, st: MercantiState) => string }> = {
  mercato: { title: 'Il mercato', render: mercato },
  vigne: { title: 'I campi', render: g => vigne(g) },
  fiera: { title: 'La fiera dei mercanti forestieri', render: fieraPanel },
  feste: { title: 'Feste, banchetti e doni', render: festePanel },
  banco: { title: 'Il banco dei prestiti', render: banco },
};

// ---------------------------------------------------------------- vista

/**
 * Carta di fine anno: le carovane in viaggio, dal feudo che spedisce al compratore o alla piazza
 * della fiera. Il tondo con la merce avanza ogni anno lungo la rotta (a metà per un viaggio
 * di un anno, a un terzo e due terzi per due anni...), cerchiato del colore di chi spedisce.
 */
export function caravanRoutes(state: GameState): string {
  const st = state.ext as MercantiState | undefined;
  if (!st) return '';
  const ps = state.players, now = state.q;
  const label = (good: Merce, qty: number) => `${n(qty)} ${UNITA[good][qty === 1 ? 0 : 1]}`;
  const step = (start: number, previsti: number) => Math.min(Math.max(1, now - start), previsti) / (previsti + 1);
  const out: Transit[] = [];
  for (const c of st.carovane ?? []) {
    if (c.consegnata || ps[c.seller]?.caduto !== undefined) continue;
    const start = c.partita ?? c.arrive - c.previsti;
    out.push({ from: MAP_POS[ps[c.seller].feudo], to: MAP_POS[ps[c.buyer].feudo], t: step(start, c.previsti), color: playerColor(c.seller), good: c.good, label: label(c.good, c.qty) });
  }
  for (const imp of st.impegni ?? []) {
    const s = imp.spedito;
    if (!s || ps[imp.player]?.caduto !== undefined) continue;
    out.push({ from: MAP_POS[ps[imp.player].feudo], to: PIAZZA_POS[imp.c.piazza], t: step(s.q, s.previsti), color: playerColor(imp.player), good: imp.c.good, label: label(imp.c.good, s.qty), piazza: imp.c.piazza });
  }
  return out.length ? transitRoutes(out, mapObstacles(ps.filter(p => p.caduto === undefined).map(p => p.feudo))) : '';
}


export const view: ExpansionView = {
  title: 'Le vie dei mercanti',
  mapRoutes: caravanRoutes,
  motto: 'Vino, olio, lana, ferro, panni, sale e denaro corrono per le strade del regno.',
  miniature,
  summary: [
    'I sei beni: ogni feudo ne produce due, uno dai campi (vino, olio o lana, al posto del grano) e uno dalle officine (ferro, panni o sale). Al mercato i mercanti di passaggio li comprano, pagando subito ma poco, e ne vendono un poco: quello che il feudo non produce si compra.',
    'Carovane: la merce dei contratti della fiera viaggia da uno a quattro anni secondo la distanza, e si incassa al suo arrivo.',
    'Specialità: ogni feudo ha la sua (più merce dai campi o dalle officine, più grano, un porto, più prestigio).',
    `Banco: prestate denaro agli altri signori o prendetelo in prestito; chi non rende subisce il pignoramento. Il denaro che nessun signore prende va ai mercanti di passaggio, se l'interesse annuo non supera l'usura dell'anno: più è cattivo il raccolto, più rende fare l'usuraio (ma uno su ${Math.round(1 / MERCANTI_FALLIMENTO)} l'anno fallisce).`,
    `Fiera: ogni ${FIERA_OGNI} anni i mercanti forestieri offrono grandi contratti; vince chi chiede meno, e a parità di prezzo chi ha più prestigio mercantile; a parità di entrambi la commessa si divide.`,
    'Prestigio mercantile: sale con le consegne puntuali e i prestiti resi, scende con ritardi, penali e pignoramenti.',
    "Imprese: il vino annacquato, il contrabbando del Corno d'Oro, il console comprato e il mercante fallito. Grandi guadagni, e grandi rischi.",
    'Feste: i beni della tavola (vino, olio, sale) si consumano in banchetti e nozze, quelli d\'arredo (panni, ferro, lana) arredano il palazzo e le cattedrali; danno prestigio, che conta nella ricchezza.',
  ],

  cards(g): ExtCard[] {
    const st = ms(g), me = g.state.current, c = cantinaOf(g), beni = beniDi(g.player.feudo);
    const offers = st.offers.filter(o => o.lender !== me).length;
    const cards: ExtCard[] = [
      { panel: 'mercato', title: 'Mercato', sub: `${n(c[beni.campo])} ${UNITA[beni.campo][1]}, ${n(c[beni.officina])} ${UNITA[beni.officina][1]}`, art: mercatoArt },
    ];
    cards.push({ panel: 'feste', title: 'Feste', sub: festeCardSub(g, st), art: festeArt });
    if (g.state.phase.kind === 'investimenti') cards.push({ panel: 'vigne', title: 'Campi', sub: `${c.vigneti} ${campoDi(g.player.feudo, c.vigneti)}`, art: vigneArt });
    cards.push({ panel: 'banco', title: 'Banco', sub: offers ? `${offers} ${offers === 1 ? 'prestito offerto' : 'prestiti offerti'}` : 'prestare e farsi prestare', art: bancoArt });
    const out: ExtCard[] = cards.map(c => ({ ...c, menu: 'signori' as const }));
    // la fiera ha una pagina sua dopo Fra signori; nei dispendimenti, quando le casse sono piene, una tessera a parte
    if (g.state.phase.kind === 'investimenti') out.push({ panel: 'fiera', title: 'Fiera', sub: fairCardSub(g, st), art: fieraArt });
    return out;
  },

  // la fiera, dopo Fra signori: nell'anno della fiera per entrare e fare le offerte, poi per spedire la merce
  afterSignori(g) {
    const st = ms(g), me = g.state.current;
    return fairNow(g, st) || impegniOf(st, me).some(x => !x.spedito) ? 'fiera' : null;
  },

  aside(g) {
    const p = g.player;
    const v = prestigeOf(g);
    return `<p class="exp-aside">Specialità di ${FEUDI[p.feudo]}: ${specialitaText(p.feudo)}.<br>Zona: ${ZONA_NOME[ZONA_FEUDO[p.feudo]]}.<br>Prestigio mercantile: <b>${n(v)}</b> su 100 (${prestigeName(v)}).${palaceLine(g, ms(g))}</p>`;
  },

  imprese: g => impreseAside(g, ms(g)),

  reminder: g => shipReminder(g, ms(g)),

  arrestText: g => smuggleArrestText(ms(g), g) ?? '<p class="big">Le guardie vi hanno arrestato: per voi la partita è finita.</p>',

  cardNote(g, eventId) {
    void g;
    return requestNote(eventId) ?? impresaCardNote(eventId) ?? '';
  },

  resourceBar(g) {
    const c = cantinaOf(g), beni = beniDi(g.player.feudo);
    const altre = MERCI.filter(m => m !== beni.campo && m !== beni.officina).reduce((a, m) => a + c[m], 0);
    const barrel = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><ellipse cx="12" cy="12" rx="8" ry="9" fill="#8a5a34" stroke="#4a3424"/><path d="M5 8 h14 M5 16 h14" stroke="#4a3424" stroke-width="1.5"/></svg>';
    const seal = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><circle cx="12" cy="11" r="7" fill="#a82c22" stroke="#6b1a14"/><path d="M8 17 l-2 5 l4 -2 M16 17 l2 5 l-4 -2" fill="#a82c22"/><path d="M9 11 l2 2 l4 -4" stroke="#f3e6c4" stroke-width="1.6" fill="none"/></svg>';
    const crate = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><rect x="4" y="5" width="16" height="15" fill="#c9a86a" stroke="#6b4a2c"/><path d="M4 11 h16 M12 5 v15" stroke="#6b4a2c"/></svg>';
    return [
      { ico: barrel, value: n(c[beni.campo]), label: `${TITOLO_MERCE[beni.campo].toLowerCase()} (${c.vigneti} ${campoDi(g.player.feudo, c.vigneti)})` },
      { ico: crate, value: n(c[beni.officina]), label: TITOLO_MERCE[beni.officina].toLowerCase() },
      ...(altre ? [{ ico: crate, value: n(altre), label: 'altre merci' }] : []),
      // mercati e opifici qui, fra le merci e il prestigio (la barra base non li ripete)
      ...bottegheBar(g.player),
      { ico: seal, value: n(prestigeOf(g)), label: 'prestigio mercantile' },
    ];
  },

  // le notizie d'inizio turno: contratti vinti e pagati, penali, pignoramenti, inganni scoperti
  musicaDispacci(g) {
    return piuForte(ms(g).inbox.map(d => {
      switch (d.k) {
        case 'fieraVinta': case 'fieraPagata': case 'consoleFatto': case 'caravanPaid': case 'repaid': case 'offerTaken': return 'festa';
        case 'merchantsRepaid': return d.fallito ? 'scongiuro' : 'festa';
        case 'fieraMancata': case 'vinoScoperto': case 'seizedFrom': case 'disonore': return 'scongiuro';
        case 'consoleScoperto': return 'intrigo';
        case 'fieraAperta': return 'sorpresa';
        case 'casata': return d.d.k === 'negato' || d.d.k === 'mancato' ? 'scongiuro' : d.d.k === 'concesso' ? 'festa' : null;
        default: return null;
      }
    }));
  },

  dispatches(g, animate) {
    const st = ms(g);
    return dispatchScrolls(st.inbox.map(d => ({ ...dispatchHead(d), body: dispatchText(d, g.state) })), animate, 'Ser Iacopo da Asti, banchiere');
  },

  open(g, panel) {
    const p = g.player, c = cantinaOf(g), prices = passingPrices(g.state.q);
    if (panel === 'mercato') {
      const made = c.prodotto?.q === g.state.q ? c.prodotto : null;
      const b = beniDi(p.feudo), fatti = MERCI.filter(m => (made?.[m] ?? 0) > 0);
      return fatti.length
        ? `${h(p)}, quest'anno sono entrati in magazzino ${list(fatti.map(m => qtyOf(m, made![m]!)))}. I mercanti di passaggio pagano ${prices[b.campo]} scudi ${UNITA[b.campo][0] === 'botte' ? 'la botte' : `l'unità`} di ${NOME_MERCE[b.campo]} e ${prices[b.officina]} quella di ${NOME_MERCE[b.officina]}.`
        : `Il magazzino aspetta, ${h(p)}: piantate ${campoDi(p.feudo, 2)} e costruite officine, e qui arriveranno ${NOME_MERCE[b.campo]} e ${NOME_MERCE[b.officina]} da vendere.`;
    }
    if (panel === 'vigne') {
      const m = beniDi(p.feudo).campo;
      return SPECIALITA[p.feudo].kind === 'campi' ? `Le terre di ${FEUDI[p.feudo]} sono fatte per i ${campoDi(p.feudo, 2)}, ${h(p)}: qui ${m === 'lana' ? 'la lana rende' : `l'${m === 'olio' ? 'olio' : 'vino'} rende`} di più.` : `I ${campoDi(p.feudo, 2)} rendono più del grano, ${h(p)}, ma non sfamano nessuno.`;
    }
    if (panel === 'fiera') {
      const f = fairNow(g, ms(g)), todo = impegniOf(ms(g), g.state.current).filter(x => !x.spedito);
      if (f) return f.quote[g.state.current] < 0 ? `${h(p)}, la fiera è aperta! Pagate la quota d'ingresso: più investite, più contratti vedrete.` : `Fate le vostre offerte, ${h(p)}. Chiedete poco e vincerete, ma badate di avere la merce.`;
      if (todo.length) return `${h(p)}, i mercanti forestieri aspettano la vostra merce. Spedite prima, e incasserete prima.`;
      return `La fiera torna ogni ${FIERA_OGNI} anni, ${h(p)}. Riempite i magazzini.`;
    }
    if (panel === 'feste') return pick([`Quel che non si vende si mette in tavola, ${h(p)}: e un banchetto ben dato vale più di cento botti vendute per poco.`, `La fama di un signore si misura dalle sue feste, ${h(p)}.`]);
    if (panel === 'banco') {
      return p.scudi < 0
        ? `${h(p)}, i vostri conti sono in rosso: gli usurai chiedono il ${g.state.scalars.usura}%. Un prestito fra signori può costare meno.`
        : pick([`Il denaro fermo non frutta, ${h(p)}. Prestatelo, ma badate a chi.`, `Al banco si presta e si prende, ${h(p)}. Il pignoramento protegge il creditore.`]);
    }
    return '';
  },

  panel(g, ui: ExtUi) {
    const panel = PANELS[ui.panel ?? ''];
    if (!panel) return '';
    // la pagina della fiera dopo Fra signori: il dipinto a sinistra (la fiera aperta, o le merci che partono)
    if (ui.step) {
      const open = !!fairNow(g, ms(g));
      return `<h2>${open ? 'La fiera dei mercanti forestieri' : 'Le merci per la fiera'}</h2>
        <div class="fiera-pagina"><figure class="fiera-quadro"><img src="${illustrationUrl(open ? 'fiera-aperta' : 'fiera-spedizioni')}" alt="${open ? 'la fiera sotto le mura della città' : 'i carri carichi di botti e casse partono per la fiera'}"></figure>
        <div>${speechBox(IACOPO, ui.say)}<div class="ext-panel">${panel.render(g, ms(g))}</div></div></div>
        <div class="btns"><button data-act="afterSignori" class="primary">Prosegui</button></div>`;
    }
    const back = ui.signori || g.state.phase.kind !== 'investimenti' ? 'Torna a Fra signori' : 'Torna ai dispendimenti';
    return `<h2>${panel.title}</h2>${speechBox(IACOPO, ui.say)}<div class="ext-panel">${panel.render(g, ms(g))}</div>
      <div class="btns"><button data-act="extClose" class="primary">${back}</button></div>`;
  },

  // Dinastia: un contratto conteso solo fra parenti si può dividere; il parente risponde nel suo turno
  decision(g) {
    const kind = g.state.phase.kind;
    if (kind !== 'commercio' && kind !== 'signori' && kind !== 'investimenti') return null;
    const st = ms(g), me = g.state.current, ps = g.state.players;
    const offer = divisioniA(st, me)[0];
    if (offer) {
      const imp = st.impegni.find(x => x.id === offer.impegno)!;
      return {
        title: 'Un contratto da dividere',
        body: `${esc(ps[offer.da].name)} da ${FEUDI[ps[offer.da].feudo]}, vostro parente, ha vinto alla fiera il contratto di ${contractLine(imp.c)}, che chiedevate anche voi, a ${imp.price} scudi l'unità. Vi offre di dividerlo: <b>${qtyOf(imp.c.good, metaDi(imp.c.qty))}</b> a testa, da spedire entro la fine del ${900 + imp.entro}. Se accettate, la vostra parte la dovete consegnare voi.`,
        options: [
          { label: 'Rifiuto', op: 'splitNo', target: imp.id },
          { label: 'Accetto la mia parte', op: 'splitYes', target: imp.id, primary: true },
        ],
      };
    }
    const imp = divisibili(st, g)[0];
    if (!imp) return null;
    return {
      title: 'Un contratto conteso fra parenti',
      body: `Alla fiera avete vinto il contratto di ${contractLine(imp.c)}, a ${imp.price} scudi l'unità, ma lo chiedeva anche ${imp.divisibile!.map(j => `${esc(ps[j].name)} da ${FEUDI[ps[j].feudo]}`).join(' e ')}, vostro parente. Potete offrirgli metà della commessa (${qtyOf(imp.c.good, metaDi(imp.c.qty))} a testa): deciderà nel suo turno. Si decide adesso, prima di spedire.`,
      options: [
        { label: 'Tengo tutto il contratto', op: 'splitKeep', target: imp.id },
        ...imp.divisibile!.map(j => ({ label: `Divido con ${esc(ps[j].name)}`, op: 'splitOffer', target: j, primary: true })),
      ],
    };
  },

  act(g, op, data, field): ExtActionResult {
    const p = g.player, st = ms(g);
    switch (op) {
      case 'splitOffer':
      case 'splitKeep': {
        const imp = divisibili(st, g)[0];
        if (!imp) return { say: '' };
        const r = splitOffer(g, imp.id, op === 'splitKeep' ? null : Number(data.target));
        const msg = op === 'splitKeep' ? 'Il contratto resta tutto vostro.' : r.answered === false ? "L'offerta è partita: il vostro parente risponderà nel suo turno." : r.accepted ? 'Il parente ha accettato: la commessa è divisa.' : 'Il parente ha rifiutato: il contratto resta tutto vostro.';
        return { say: reaction(r, msg, p) };
      }
      case 'splitYes':
      case 'splitNo':
        return { say: reaction(splitAnswer(g, Number(data.target), op === 'splitYes'), op === 'splitYes' ? 'La vostra parte del contratto è segnata fra i contratti da spedire.' : 'Avete rifiutato la divisione.', p) };
      case 'sellPassing': {
        const good = data.good as Merce, qty = field(`sell-${good}`);
        const r = sellPassing(g, good, qty);
        return { say: reaction(r, `Venduto ai mercanti di passaggio: ${qtyOf(good, qty)} per ${n(r.gain ?? 0)} scudi, pagati sull'unghia${r.borghi ? ` (${r.borghi === qty ? 'tutto' : n(r.borghi)} ai mercanti dei borghi amici, che pagano meglio)` : ''}.`, p) };
      }
      case 'buyPassing': {
        const good = data.good as Merce, qty = field(`pass-${good}`);
        const r = buyPassing(g, good, qty);
        return { say: reaction(r, `Dai mercanti di passaggio: ${qtyOf(good, qty)} per ${n(r.cost ?? 0)} scudi, già nei vostri magazzini.`, p) };
      }
      case 'buyRoute': {
        const good = data.good as Merce, j = Number(data.con), qty = field(`rotta-${j}-${good}`);
        const r = buyRoute(g, j, good, qty);
        return { say: reaction(r, `Dai mercanti della rotta con ${esc(g.state.players[j]?.name ?? '')}: ${qtyOf(good, qty)} per ${n(r.cost ?? 0)} scudi, già nei vostri magazzini.`, p) };
      }
      case 'joinFair': {
        const t = Number(data.tier);
        const r = joinFair(g, t);
        return { say: reaction(r, `Fatto: avete ${QUOTE[t]?.name} alla fiera. Ora scegliete i contratti e fate le offerte.`, p) };
      }
      case 'bid': {
        const id = Number(data.id), price = field(`bid-${id}`), k = ms(g).fiera?.contratti.find(x => x.id === id);
        return { say: reaction(bid(g, id, price), k ? `Busta sigillata: ${contractLine(k)} a ${price} scudi l'unità. Si apre alla fine dell'anno.` : '', p) };
      }
      case 'unbid':
        return { say: reaction(bid(g, Number(data.id), 0), 'Offerta ritirata.', p) };
      case 'ship': {
        const id = Number(data.id), qty = field(`ship-${id}`), imp = ms(g).impegni.find(x => x.id === id);
        const short = imp && qty < imp.c.qty ? ` Mancano ${n(imp.c.qty - qty)} unità: pagherete la penale.` : '';
        return { say: reaction(shipContract(g, id, qty), imp ? `La carovana è partita per la piazza con ${qtyOf(imp.c.good, qty)}.${short}` : '', p) };
      }
      case 'banquet': {
        const k = data.kind as Banchetto, r = banquet(g, k);
        return { say: reaction(r, `Che banchetto, ${h(p)}! ${n(BANCHETTI[k]?.tavola ?? 0)} ${CLASSE_NOME.tavola} serviti, e ${n(r.prestigio ?? 0)} di prestigio.${r.umore ? ' Il popolo brinda alla vostra salute.' : ''}`, p) };
      }
      case 'feast': {
        const r = feast(g);
        return { say: reaction(r, `Festa grande per il nuovo titolo: ${n(r.prestigio ?? 0)} di prestigio, e i mercanti ne parleranno.`, p) };
      }
      case 'fulfil': {
        const id = data.req as RichiestaId, r = fulfilRequest(g, id);
        return { say: reaction(r, `Dono fatto, ${h(p)}: ${n(RICHIESTE[id]?.prestigio ?? 0)} di prestigio.`, p) };
      }
      case 'water': {
        const r = playWater(g);
        return fromAside('Il vino annacquato', reaction(r, `Fatto, ${h(p)}: ${n(r.added ?? 0)} botti in più. Ora pregate che i mercanti non abbiano il palato fino.`, p));
      }
      case 'smuggle': {
        const qty = field('smuggle-qty');
        return fromAside("Il contrabbando del Corno d'Oro", reaction(playSmuggle(g, qty), `La nave salpa a luna nuova con ${n(qty)} beni d'arredo, ${h(p)}. Arriverà fra due anni. Non ne parlate con nessuno.`, p));
      }
      case 'console': {
        const id = field('console-k'), k = st.fiera?.contratti.find(x => x.id === id);
        return fromAside('Il console comprato', reaction(playConsole(g, id), k ? `Il console ha intascato l'oro: il contratto per ${contractLine(k)} sarà vostro al prezzo base. Se nessuno parla.` : '', p));
      }
      case 'bankrupt': {
        const r = playBankrupt(g);
        return fromAside('Il mercante fallito', reaction(r, `Comprato tutto per ${n(r.cost ?? 0)} scudi: la merce arriverà da Pisa nel ${900 + (r.arrive ?? 0)}. Speriamo non sia tutta marcia.`, p));
      }
      case 'plant':
        return { say: reaction(plant(g), `${beniDi(p.feudo).campo === 'lana' ? 'Il pascolo è recintato' : beniDi(p.feudo).campo === 'olio' ? 'Gli ulivi sono a dimora' : 'Le barbatelle sono a dimora'}, ${h(p)}: ora avete ${cantinaOf(g).vigneti} ${campoDi(p.feudo, cantinaOf(g).vigneti)}. Il primo raccolto, l'anno prossimo.`, p) };
      case 'postLoan': {
        const amount = field('loan-amount'), rate = field('loan-rate'), years = field('loan-years');
        return { say: reaction(postLoan(g, amount, rate, years), `Registrato: ${n(amount)} scudi al ${rate}% per ${years} ${years === 1 ? 'anno' : 'anni'}. Se qualcuno li prende, lo saprete.`, p) };
      }
      case 'withdrawLoan':
        return { say: reaction(withdrawLoan(g), 'Il denaro è tornato nelle vostre casse.', p) };
      case 'takeLoan': {
        const o = st.offers.find(x => x.id === Number(data.id));
        const text = o ? `Firmato. Avete ${n(o.amount)} scudi in più, e ne dovrete ${n(loanDue(o.amount, o.rate))} a fine ${g.year + o.years - 1}. Se non pagherete, il creditore pignorerà.` : '';
        return { say: reaction(takeLoan(g, Number(data.id)), text, p) };
      }
    }
    return { say: '' };
  },

  cost(g, op, data) {
    const st = ms(g);
    if (op === 'plant') return VIGNETO_COST;
    if (op === 'console') return 2000;
    if (op === 'bankrupt') {
      const c = (st.imprese?.[g.state.current] ?? []).find(x => x.id === 'fallito');
      return c ? fondacoQty(c) * 5 : 0;
    }
    if (op === 'joinFair') {
      const f = fairNow(g, st), had = f?.quote[g.state.current] ?? -1, t = QUOTE[Number(data.tier)];
      return t ? t.fee - (had >= 0 ? QUOTE[had].fee : 0) : 0;
    }
    return 0;
  },

  chronicle(f, players) {
    const d = f.data, P = (i: number) => who(players[i]);
    const fair = fairChronicle(f.kind, d) ?? consumiChronicle(f.kind, d) ?? impresaChronicle(f.kind, d);
    if (fair) return fair;
    switch (f.kind) {
      case 'vineyard': return d.n === 1 ? 'Piantò il suo primo campo di vigne, ulivi o pascolo.' : `Piantò nuovi campi: i campi del feudo divennero ${d.n}.`;
      case 'passing': return `Vendette ai mercanti di passaggio ${qtyOf(MERCI[d.good], d.qty)}, per ${n(d.gain)} scudi.`;
      case 'lotPost': return `Portò al fondaco ${qtyOf(MERCI[d.good], d.qty)}, a ${d.price} scudi l'unità.`;
      case 'passingBuy': return `Comprò dai mercanti di passaggio ${qtyOf(MERCI[d.good], d.qty)}, per ${n(d.cost)} scudi.`;
      case 'routeOpen': return `Con il trattato si aprì la rotta dei mercanti verso il feudo di ${P(d.con)}.`;
      case 'routeBuy': return `Comprò sulla rotta con ${P(d.con)} ${qtyOf(MERCI[d.good], d.qty)}, per ${n(d.cost)} scudi.`;
      case 'routeToll': return `Incassò ${n(d.gain)} scudi di pedaggio sulle merci che ${P(d.da)} comprò dalla sua rotta.`;
      case 'lotBuy': return `Comprò al fondaco ${qtyOf(MERCI[d.good], d.qty)} dal banco di ${P(d.seller)}, a ${d.price} scudi l'unità.`;
      case 'loanOffer': return `Offrì al banco un prestito di ${n(d.amount)} scudi al ${d.rate}%.`;
      case 'loanMerchants': return `Prestò ${n(d.amount)} scudi ai mercanti di passaggio, che si impegnarono a renderne ${n(d.due)}.`;
      case 'merchantsRepaid': return d.fallito ? `Il mercante a cui aveva prestato ${n(d.principal)} scudi fallì: ne recuperò solo ${n(d.amount)}.` : `I mercanti di passaggio gli resero ${n(d.amount)} scudi per un prestito di ${n(d.principal)}.`;
      case 'loanTake': return `Prese in prestito ${n(d.amount)} scudi da ${P(d.lender)}, con l'impegno di renderne ${n(d.due)}.`;
      case 'loanRepay': return `Restituì a ${P(d.lender)} ${n(d.amount)} scudi, come pattuito.`;
      case 'seize': {
        const goods = seizedList({ acri: d.acri, mercati: d.mercati, opifici: d.opifici, palazzo: d.palazzo });
        return `Non potendo rendere il prestito a ${P(d.lender)}, ${goods ? `si vide pignorare ${goods}` : 'gli versò quanto aveva'}.`;
      }
    }
    return null;
  },

  news(state, year) {
    const trades = (state.chronicle ?? []).filter(e => e.year === year && e.fact.t === 'ext' && e.fact.kind === 'lotBuy');
    const out: string[] = [];
    for (const [i, good] of MERCI.entries()) {
      const qty = trades.reduce((a, e) => a + (e.fact.t === 'ext' && e.fact.data.good === i ? e.fact.data.qty : 0), 0);
      if (qty) out.push(`Al fondaco passarono di mano ${qtyOf(good, qty)}.`);
    }
    return [...out, ...fairNews(state, year)];
  },
};
