/**
 * Fase "Delibera": il consigliere propone e il signore decide.
 * Solo presentazione: le regole restano in src/domain/economy.ts.
 */
import { CRESCITA_CERTA, granoMaggiorato, INT, NATI_MAX, SELL_DEBT_LIMIT } from '../domain/economy';
import { FAMINE_MAX_DEATHS, HABIT_GAIN, HABIT_KEEP, HABIT_MAX, SETTLER_MEDIA_PRICE, settlersFor } from '../domain/gabelle';
import { eccedenzaGrano, fabbisognoGrano, fameBorghi, mancante } from '../domain/acquisto';
import { semeNecessario } from '../domain/semina';
import { maxBuyable } from '../domain/strategy';
import type { Game } from '../domain/turn';
import type { Player, Scalars } from '../domain/types';
import type { ExtCard } from '../expansions/types';
import { ANSELMO, question, ruleNote, type TradeMode } from './advisor';
import { cardArt, spunta } from './art';
import type { Replica } from './dialoghi';
import { speechBox } from './speaker';
import { granoUtile, SAZIETA } from '../domain/sazieta';
import { pesteCitta } from '../domain/borghi';
import { avvisoPeste, borghiCard, renderBorghi } from './borghi';
import { favore } from '../domain/personaggi';
import { renderFelloni, type FelloniUi } from './felloni';
import { furtoCard, prigioneCard, renderFurto } from './personaggi';
import { notizieCampi, renderSemina, seminaCard } from './semina';

/** Le pagine della Delibera che non sono una compravendita. */
export type PaginaDelibera = 'borghi' | 'semina' | 'furto' | 'felloni';
export const isPagina = (m: TradeUi['mode']): m is PaginaDelibera => m === 'borghi' || m === 'semina' || m === 'furto' || m === 'felloni';

export interface TradeUi {
  /** giocatore+anno a cui si riferisce lo stato, per azzerarlo al cambio turno */
  key: string;
  /** borghi, semina, furto: pagine a sé (src/ui/borghi.ts, semina.ts, personaggi.ts) */
  mode: 'menu' | TradeMode | PaginaDelibera;
  advisor: string;
  qty: number;
  /** la replica del dialogo appena fatto, da leggere prima della Delibera (src/ui/dialoghi.ts) */
  replica?: Replica;
  /** la grande impresa: la replica dopo una battuta o la battaglia (src/ui/gesta.ts) */
  gesta?: import('./gesta').ReplicaGesta;
  /** la pagina delle istruzioni della grande impresa, aperta da chi gioca */
  istruzioniGesta?: boolean;
  /** la finestra per comprare l'eccedenza del borgo `i` (src/ui/borghi.ts) */
  compra?: { i: number; qty: number };
  /** la pagina dei felloni (src/ui/felloni.ts) */
  felloni?: FelloniUi;
  /** il turno in cui si è aperta la carta chiusa del fellone in arrivo */
  porta?: string;
}

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');

/** Quantità massima ammessa dalle regole originali per ciascuna azione. */
export function maxQty(mode: TradeMode, p: Player, sc: Scalars): number {
  if (mode === 'sell') return p.scudi < SELL_DEBT_LIMIT ? 0 : p.grano;
  if (mode === 'feed') return p.grano + (sc.pane ?? 0);
  return maxBuyable(p, sc);
}

export interface Suggestion {
  /** etichetta breve: i tre pulsanti stanno su una riga */
  label: string;
  /** per esteso, nel suggerimento al passaggio del mouse */
  title: string;
  qty: number;
  /** quanto ne servirebbe, se il mercato o il tesoro non bastano */
  serve?: number;
}

/** Comprare grano: i tre pulsanti ci sono sempre (src/domain/acquisto.ts). */
function proposteAcquisto(p: Player, sc: Scalars): Suggestion[] {
  const max = maxQty('buy', p, sc), f = fabbisognoGrano(p, sc), borghi = fameBorghi(sc) > 0 ? ' e per i borghi che muoiono di fame' : '';
  const voce = (label: string, title: string, serve: number): Suggestion =>
    serve > max && Number.isFinite(serve) ? { label, title: `${title}. Ne servirebbero ${n(serve)}: di più non ce n'è, o non possiamo pagarlo`, qty: max, serve } : { label, title, qty: Math.min(max, serve) };
  return [
    voce('Domanda feudo', `Quanto manca alla domanda del popolo${borghi}: la scorta resta com'è`, f.domanda),
    voce('Sazi', `Quanto manca per un popolo sazio${borghi}: la scorta resta com'è`, f.sazi),
    voce('Riempi granai', 'Tutto quello che entra nei granai senza marcire, dopo aver dato al popolo la sua domanda' + borghi.replace(' e per i', ' e il grano ai'), f.granai ?? Infinity),
  ];
}

/** La semente ancora da togliere dal granaio, se la semina di quest'anno non è decisa. */
export const semeInSospeso = (g: Game): number => (g.state.options.semina && !g.seminaDecisa ? semeNecessario(g.player) : 0);

/** seme: la semente ancora da togliere (semeInSospeso), per l'eccedenza. */
export function suggestions(mode: TradeMode, p: Player, sc: Scalars, sazieta = false, seme = 0): Suggestion[] {
  if (mode === 'buy') return proposteAcquisto(p, sc);
  const max = maxQty(mode, p, sc);
  const clamp = (q: number) => Math.max(0, Math.min(max, Math.round(q)));
  // al più tre: il resto si sceglie col cursore (tutto il granaio è in fondo al cursore)
  const list: Suggestion[] =
    mode === 'sell'
      ? [
          { label: 'Eccedenza', title: 'Il grano che a fine anno marcirebbe oltre la capienza dei granai, dopo la domanda del popolo, le richieste dei borghi e la semente', qty: clamp(eccedenzaGrano(p, sc, seme)) },
          { label: 'Avanzo', title: 'Tutto tranne la domanda del popolo', qty: clamp(p.grano - mancante(sc).popolo) },
          { label: 'Tutto', title: 'Svuotate i granai', qty: max },
        ]
      : [
          sazieta ? { label: 'Abbondante', title: 'La domanda e un decimo in più', qty: clamp(sc.domanda * 1.1) } : { label: 'Metà', title: 'Metà della domanda (crudele)', qty: clamp(sc.domanda / 2) },
          { label: 'Domanda', title: 'Esattamente la domanda', qty: clamp(sc.domanda) },
          sazieta ? { label: 'Sazio', title: 'Una volta e mezza la domanda: oltre, il grano conta sempre meno', qty: clamp(sc.domanda * SAZIETA.piena) } : { label: 'Abbondante', title: 'La domanda e un decimo in più', qty: clamp(sc.domanda * 1.1) },
        ];
  if (sazieta && mode === 'feed') list.sort((a, b) => a.qty - b.qty);
  // l'eccedenza resta anche a zero (spenta): dice che niente marcirà
  return list.filter((s, i, arr) => (s.qty > 0 || s.label === 'Eccedenza') && arr.findIndex(o => o.qty === s.qty) === i);
}

/** Anteprima delle conseguenze, aggiornata mentre si sposta il cursore. */
/** certa: opzione `crescitaCerta` (i nati vanno da CRESCITA_CERTA del massimo al massimo). */
export function preview(mode: TradeMode, qty: number, p: Player, sc: Scalars, certa = false, sazieta = false): string {
  if (mode === 'buy') {
    const bonus = favore(p, 'buy', qty, sc.prezzo, sc.favore?.buy ?? 0), cost = (qty * sc.prezzo) / 1000 - bonus;
    // breve: il pulsante Compra deve vedersi senza scorrere (lo sfrido si calcola distribuendo la sola domanda)
    return `Costo <b>${n(Math.ceil(cost))}</b> scudi${bonus >= 1 ? ` (Centovele ve ne fa risparmiare ${n(bonus)})` : ''} · tesoro <b>${n(Math.floor(p.scudi - cost))}</b> · granaio <b>${n(p.grano + qty)}</b>${notaAcquisto(sc, p.grano + qty)}`;
  }
  if (mode === 'sell') {
    const bonus = favore(p, 'sell', qty, sc.prezzoVendita ?? sc.prezzo, sc.favore?.sell ?? 0);
    const gain = (granoMaggiorato(sc, qty, false) * (sc.prezzoVendita ?? sc.prezzo)) / 1000 + bonus;
    const left = p.grano - qty;
    const manca = mancante(sc).popolo;
    const warn = left < manca ? ` · <span class="warn">resteranno meno misure di quelle che il popolo aspetta (${n(manca)})</span>` : '';
    // commercio del grano: in carestia le scorte vendute attirano coloni
    const media = sc.annata === 'media' && (sc.prezzoBase ?? sc.prezzo) >= SETTLER_MEDIA_PRICE;
    const stock = sc.scorta === undefined ? 0 : Math.min(qty, sc.scorta);
    const coloni = sc.annata === 'carestia' || media ? settlersFor(p, media ? Math.floor(stock / 2) : stock, sc.coloni ?? 0, certa) : 0;
    const settlers = coloni ? ` · arriveranno <b>${n(coloni)}</b> famiglie dai feudi affamati` : '';
    return `Ricavo <b>${n(gain)}</b> scudi${bonus >= 1 ? ` (${n(bonus)} grazie ad Ambrogio)` : ''} · tesoro <b>${n(p.scudi + gain)}</b> · granaio <b>${n(left)}</b>${settlers}${warn}`;
  }
  // feed: f = INT(RND * servi/90*29*(qty-domanda)/10000), riga 670
  // il popolo sazio: conta solo il grano utile
  const utile = sazieta ? granoUtile(qty, sc.domanda) : qty;
  const resto = maxQty('feed', p, sc) - qty;
  let x = ((p.servi / 90) * 29 * (utile - sc.domanda)) / 10000;
  if (certa && x > 0) x *= NATI_MAX;
  if (p.abitudine !== undefined) x = Math.max(x, -p.servi * FAMINE_MAX_DEATHS);
  let effect: string;
  if (qty === sc.domanda) effect = 'il popolo resterà com\'è';
  else if (x > 0) effect = certa ? `nasceranno da <b>${n(x * CRESCITA_CERTA)}</b> a <b>${n(x)}</b> servi` : `nasceranno fino a <b>${n(x)}</b> servi`;
  else effect = `<span class="warn">potrebbero morire fino a <b>${n(-Math.floor(x))}</b> servi</span>`;
  // la domanda è già scritta sui pulsanti; oltre la sazietà basta l'avviso, senza conti
  const sazio = utile < qty ? ` · <span class="warn">il popolo è sazio, non date oltre</span>` : '';
  const habit = !sazio && p.abitudine !== undefined && utile > sc.domanda && p.servi > 0
    ? ` · <span class="warn">l'anno prossimo il popolo chiederà circa <b>${n(INT(Math.min(HABIT_MAX, p.abitudine * HABIT_KEEP + ((utile - sc.domanda) / p.servi) * HABIT_GAIN) * p.servi))}</b> misure in più</span>`
    : '';
  return `${effect[0] === "<" ? effect : effect[0].toUpperCase() + effect.slice(1)}${sazio} · nel granaio resteranno <b>${n(resto)}</b> misure${habit}${granaryNote(sc, resto)}`;
}

/** Avviso quando il grano che resterà supera la capienza dei granai (marcirà a fine anno). */
function granaryNote(sc: Scalars, left: number): string {
  const cap = sc.capienza;
  if (cap === undefined || left <= cap) return '';
  return ` · <span class="warn">a fine anno marciranno <b>${n(left - cap)}</b> misure (capienza ${n(cap)})</span>`;
}

/**
 * Lo stesso avviso mentre si compra: contano la domanda e i borghi affamati. Se basta saziare il popolo perché non marcisca
 * niente, lo si dice invece di allarmare.
 */
function notaAcquisto(sc: Scalars, grano: number): string {
  const cap = sc.capienza, manca = mancante(sc), left = grano - manca.popolo - manca.borghi;
  if (cap === undefined || left <= cap) return '';
  const pane = Math.ceil(Math.max(sc.domanda, sc.pane ?? 0) + left - cap);
  if (pane <= Math.ceil(sc.domanda * SAZIETA.piena)) return ` · perché niente marcisca, date al popolo almeno <b>${n(pane)}</b> misure`;
  return granaryNote(sc, left);
}

const advisorBox = (text: string) => speechBox(ANSELMO, text);

/** Aggiunte di un'espansione alla Delibera. */
export interface TradeExtras {
  cards: ExtCard[];
  /** notizie per il signore di turno (HTML) */
  dispatches: string;
  hint: (mode: TradeMode) => string;
}

const signoriArt = `<svg viewBox="0 0 64 48" class="card-art" aria-hidden="true" data-label="fra signori">
  <path d="M2 44 h60" stroke="#6b4a2c" stroke-width="2"/>
  <g transform="translate(18 44)"><path d="M-7 0 v-16 h14 v16z" fill="#7a1f2b"/><circle cx="0" cy="-21" r="5" fill="#f0c9a0"/><path d="M-6 -25 h12 l-2 -4 h-8z" fill="#2e5fa3"/></g>
  <g transform="translate(46 44)"><path d="M-7 0 v-16 h14 v16z" fill="#2f5b3a"/><circle cx="0" cy="-21" r="5" fill="#f0c9a0"/><path d="M-6 -25 h12 l-2 -4 h-8z" fill="#8b2a1e"/></g>
  <path d="M25 34 q7 -5 14 0" stroke="#f0c9a0" stroke-width="3" fill="none" stroke-linecap="round"/>
  <g fill="#e3bb4f" stroke="#a8801f"><ellipse cx="32" cy="42" rx="5" ry="2"/><ellipse cx="32" cy="39" rx="5" ry="2"/></g>
</svg>`;

/** sub: la spiegazione, nel riquadro di lato; stato: la notizia del momento, sempre visibile. */
/** Nei dispendimenti, una carta grande come quelle del cantiere che apre un menu (Guerra, Fra signori, Dinastia, Fine anno...). */
export function menuBuildCard(art: string, title: string, sub: string, attrs: string, label = 'Apri', cls = '', stato = ''): string {
  return `<div class="build-card ${cls}">${art}
      <div class="build-body">
        <div class="build-head"><span class="build-title">${title}</span></div>
        ${stato ? `<div class="build-owned">${stato}</div>` : ''}${sub ? `<p class="build-effect">${sub}</p>` : ''}
        <button ${attrs} class="primary">${label}</button>
      </div>
    </div>`;
}

/** I titoli delle carte in una frase: "Mercato, feste e banco." */
function elenco(cards: ExtCard[]): string {
  const s = cards.map(c => c.title.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1');
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
}

/** Nei dispendimenti "Fra signori" è una carta grande come quelle del cantiere. */
export function renderSignoriBuildCard(cards: ExtCard[]): string {
  return cards.length ? menuBuildCard(signoriArt, 'Fra signori', elenco(cards), 'data-act="signoriMenu"', 'Apri', 'signori-card') : '';
}

/** Il menu Guerra, prima di Fra signori; il mercante delle vocazioni, senza la carta Guerra, vi trova la sua difesa. */
export function renderGuerraBuildCard(cards: ExtCard[]): string {
  if (!cards.length) return '';
  const guerra = cards.find(c => c.panel.endsWith('guerra'));
  // due parole su che cosa c'è dentro: è la porta di Spade e Castelli
  const cosa = guerra ? 'Arruolate soldati, alzate mura e torri, assoldatevi alle potenze e muovete guerra ai signori.' : 'Mura e torri per difendere il feudo.';
  return menuBuildCard((guerra ?? cards[0]).art, guerra ? 'Guerra' : 'Difesa', `${cosa} <small>${elenco(cards)}</small>`, 'data-act="warMenu"', 'Apri', 'guerra-card');
}

/** Le carte senza menu (es. la fiera nei dispendimenti), grandi come quelle del cantiere. */
export function renderExtBuildCards(cards: ExtCard[]): string {
  return cards.map(c => menuBuildCard(c.art, c.title, '', `data-act="extOpen" data-panel="${c.panel}"${c.disabled ? ' disabled' : ''}`, 'Apri', '', c.sub)).join('');
}

/** Carte di un'espansione ("Fra signori"), in Delibera e nei dispendimenti. */
export function renderExtCards(cards: ExtCard[], title = 'Fra signori'): string {
  if (!cards.length) return '';
  return `${title ? `<h3 class="ext-cards-title">${title}</h3>` : ''}<div class="action-cards ext-cards">${cards.map(c => `<button class="action-card" data-act="extOpen" data-panel="${c.panel}" ${c.disabled ? 'disabled' : ''}>
    ${c.art}<span class="card-title">${c.title}</span><span class="card-sub">${c.sub}</span>${c.fatta ? spunta : ''}</button>`).join('')}</div>`;
}

/** Le tre scelte della Delibera già fatte: la semina, il grano per il popolo, i borghi che muoiono di fame (nessuno aspetta più). */
function scelteFatte(g: Game): { semina: boolean; popolo: boolean; borghi: boolean } {
  const sc = g.state.scalars;
  return { semina: !g.state.options.semina || !!g.seminaDecisa, popolo: sc.pane !== undefined, borghi: !fameBorghi(sc) };
}

/** Una spunta verde sul lato destro di una carta, se la scelta è fatta. */
const conSpunta = (carta: string, fatta: boolean) => (fatta ? carta.replace('</button>', `${spunta}</button>`) : carta);

export function renderTrade(g: Game, t: TradeUi, extras?: TradeExtras): string {
  const p = g.player, sc = g.state.scalars;
  if (t.mode === 'menu') {
    const chiuse = pesteCitta(p, g.state.q);
    const card = (mode: TradeMode, title: string, sub: string) => {
      const disabled = (mode === 'buy' && maxQty('buy', p, sc) === 0) || (mode === 'sell' && chiuse) ? 'disabled' : '';
      return `<button class="action-card ${mode === 'feed' ? 'decisive' : ''}" data-act="tradeMode" data-mode="${mode}" ${disabled}>
        ${cardArt[mode]}<span class="card-title">${title}</span><span class="card-sub">${sub}</span></button>`;
    };
    const fatte = scelteFatte(g), tutte = fatte.semina && fatte.popolo && fatte.borghi;
    const ext = renderExtCards(extras?.cards ?? []);
    return `${extras?.dispatches ?? ''}${notizieCampi(g)}${avvisoPeste(g)}${prigioneCard(g)}${advisorBox(t.advisor)}
      <div class="action-cards trade-menu">
        ${card('buy', 'Comprare grano', `${sc.prezzo} scudi ogni mille`)}
        ${card('sell', 'Vendere grano', chiuse ? 'porte chiuse per la peste' : sc.prezzoVendita !== undefined ? `a ${sc.prezzoVendita} scudi · granaio ${n(p.grano)}` : `granaio: ${n(p.grano)}`)}
        ${conSpunta(seminaCard(g), fatte.semina)}${furtoCard(g)}
        ${conSpunta(card('feed', 'Nutrire il popolo', sc.pane === undefined ? `ne chiede ${n(sc.domanda)}` : `da parte ${n(sc.pane)} su ${n(sc.domanda)}`), fatte.popolo)}
        ${conSpunta(borghiCard(g), fatte.borghi)}
      </div>${ext}
      <div class="chiudi-anno"><button data-act="chiudiAnno" class="primary">Alle Rendite</button>${tutte ? spunta : ''}</div>`;
  }
  if (t.mode === 'borghi') return renderBorghi(g, t.advisor);
  if (t.mode === 'semina') return renderSemina(g, advisorBox(t.advisor));
  if (t.mode === 'furto') return renderFurto(g);
  if (t.mode === 'felloni') return renderFelloni(g, t.felloni, t.advisor);
  const mode = t.mode;
  const max = maxQty(mode, p, sc);
  const qty = Math.min(t.qty, max);
  const verb = { buy: 'Compra', sell: 'Vendi', feed: 'Distribuisci' }[mode];
  return `${advisorBox(t.advisor || question(mode, p, sc))}
    <div class="decide" data-mode="${mode}">
      <div class="qty-row">
        <input type="range" name="qty-range" min="0" max="${max}" step="1" value="${qty}" aria-label="quantità" ${max === 0 ? 'disabled' : ''}>
        <input type="number" name="qty" min="0" max="${max}" step="1" value="${qty}" inputmode="numeric" aria-label="quantità esatta">
      </div>
      <div class="chips chips-row">${suggestions(mode, p, sc, !!g.state.options.sazieta, semeInSospeso(g)).map(s => `<button class="chip" data-act="chip" data-qty="${s.qty}" title="${s.title}"${s.qty > 0 ? '' : ' disabled'}>${s.label}<small>${n(s.qty)}${s.serve ? ` di ${n(s.serve)}` : ''}</small></button>`).join('')}</div>
      <p class="preview" id="trade-preview">${preview(mode, qty, p, sc, !!g.state.options.crescitaCerta, !!g.state.options.sazieta)}</p>
      ${ruleNote(mode) ? `<p class="hint">${ruleNote(mode)}</p>` : ''}${extras?.hint(mode) ? `<p class="hint ext-hint">${extras.hint(mode)}</p>` : ''}
      <div class="btns">
        <button data-act="tradeBack" class="ghost">Torna indietro</button>
        <button data-act="confirmTrade" class="primary">${verb}</button>
      </div>
    </div>`;
}

export function renderFeedingOutcome(text: string): string {
  return `${advisorBox(text)}<div class="btns"><button data-act="afterFeed" class="primary">Prosegui</button></div>`;
}
