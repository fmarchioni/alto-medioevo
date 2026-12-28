/**
 * Signori guidati dal computer. Giocano con le stesse regole e le stesse
 * funzioni del motore (Game), quindi con il raccolto e il prezzo del grano
 * del loro turno. Le decisioni usano un generatore proprio, derivato dallo
 * stato della partita: la sequenza RND del gioco resta quella del C64 e la
 * partita resta riproducibile anche dopo un salvataggio.
 *
 * - facile: decisioni casuali entro i limiti delle regole
 * - medio: buon senso con un po' di caso
 * - difficile: scelte calcolate (gabelle ottimali, nessun grano sprecato,
 *   investimenti che rendono, pugna che in media conviene)
 */
import { ha, PERSONAGGI, type PersonaggioId } from './personaggi';
import { probabilita, SEMINA, semeNecessario, seminaMigliore, terraDi, TIPI_SEMINA, valoriSemina, type TipoSemina } from './semina';
import { SELL_DEBT_LIMIT, trustFactor, type RateKind } from './economy';
import { CITTA, crescitaConviene, serviLiberi, spesaCitta } from './citta';
import { RECLUTA_SERVI, serviDisponibili } from './forestieri';
import { botteghe, prossimaOpera, puoCostruireOpera, RISPARMIO_DA } from './ere';
import { fiduciaOf, livelloMid, livelloOf, MARKET_MULT, OPIFICIO_MULT, workFactor } from './gabelle';
import { bevereSicuro, granaryCapacity, MACINA_MOOD_WEIGHT, RIOT_MOOD, SETTLER_MEDIA_PRICE, umoreOf } from './gabelle';
import { BATTLE_OPTIONS, CITY_WEIGHTS, FACTIONS, LEVA_SOLDATI, marriageCost, quotaPassaggio, type FactionId, type FactionOption } from './fazioni';
import { botPrestiti, debitoCasata } from './prestiti';
import { etaP, fazioniSposabili, figliDi, nozzeDi, pretendenti, prudente, ripudiabili, signoreP, sposabili, type Sposo } from './famiglia';
import { canInvest, COSTS, roomFor, type InvestmentKind } from './investments';
import { scadenza } from './imprese';
import { hasSensale, hireSensale, SENSALI, sensaleCost, sensaleNow, sensaleOfTurn, sensaleUseful, sensaleVerdict } from './sensale';
import { rankOf, soglieRango, wealthIndex } from './rank';
import { FAMA, famaOf } from './fama';
import { Mulberry32, type Rng } from './rng';
import { bestRates, currentRates, KINDS, maxBuyable, previewRates, RATE_SUM_CAP, yieldPerPoint, type Rates } from './strategy';
import type { Game } from './turn';
import { bloccoBargello, bloccoGendarmi, bloccoOrdine, bloccoVendita, bloccoVittima, cittaEsclusa, costoBargello, FELLONI_ID, felloneDi, sospetti, speseLegali, vociSu } from './felloni';
import { SAZIETA } from './sazieta';
import { botPeste, NOMI_PESTE } from './dialoghi';
import { casusDi, chanceDifesa, POTERE, chanceGuerra, chiusaVicina, compraMaxCitta, costoPatto, datiVicina, donoMax, perchéNoGuerra, perchéNonSottomessa, perchéNoPatto, scudiPerPunto, VICINE } from './vicine';
import { pesteCitta, compraMax, costoLazzaretto, puoLazzaretto, type SceltaBorgo } from './borghi';
import type { BotLevel, EventOutcome, Phase, Player } from './types';
import { costoDieta, dietaBlock } from './legittimita';

/** Resoconto del turno di un signore guidato dal computer. */
export interface BotTurnReport {
  log: string[];
  /** imprevisto subito nell'anno: i bot vi sono soggetti come gli umani */
  event?: { id: number; outcome: EventOutcome };
}

const n = (v: number) => Math.floor(v).toLocaleString('it-IT');

/** Generatore delle decisioni: dipende da anno, giocatore e stato del generatore di gioco. */
function decisionRng(g: Game): Rng {
  let h = 2166136261;
  for (const v of [g.state.q, g.state.current, ...g.state.rngState]) {
    h ^= v;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return new Mulberry32(h);
}

/**
 * Sviste del medio: un signore di buon senso ma distratto. Ogni anno, con
 * questa probabilità, ne commette una (e una sola).
 */
export const MEDIO_SVISTA = 0.45;
export type Svista = 'fame' | 'svendita' | 'gabelle' | 'cantiere' | 'avarizia';
const SVISTE: Svista[] = ['fame', 'svendita', 'gabelle', 'cantiere', 'avarizia'];

interface Ctx {
  g: Game;
  rnd: () => number;
  log: string[];
  /** svista dell'anno (solo per il medio) */
  svista?: Svista;
  event?: { id: number; outcome: EventOutcome };
}

const between = (rnd: () => number, a: number, b: number) => a + (b - a) * rnd();

// ---------------------------------------------------------------- commercio

/**
 * La macina al 99% rende 2 × 99 / servi scudi per misura distribuita (per la
 * quota `share` che conta): conviene se supera il prezzo d'acquisto.
 */
function macinaConviene(p: Player, prezzo: number, share = 1): boolean {
  return (share * 2 * 99) / Math.max(1, p.servi) > (prezzo / 1000) * 1.2;
}

/** Annata del turno; senza le annate la si deduce dal prezzo. */
const annataOf = (sc: { annata?: string; prezzo: number }) => sc.annata ?? (sc.prezzo <= 15 ? 'buona' : sc.prezzo >= 41 ? 'carestia' : 'media');

/**
 * Vocazione mercante: nelle annate buone si riempiono i granai, in carestia si
 * vendono le scorte (e arrivano coloni), al popolo si dà solo la domanda.
 * Ritorna quanto distribuire.
 */
function merchantTrade(c: Ctx, level: BotLevel, buy: (q: number) => void, sell: (q: number) => void, affordable: () => number): number {
  const { g, rnd } = c;
  const p = g.player, sc = g.state.scalars;
  const need = Math.ceil(sc.domanda * 1.05);
  const annata = annataOf(sc);
  // svista: svende metà delle scorte al primo che passa, anche quando il grano non vale niente
  if (c.svista === 'svendita') sell(p.grano * 0.5);
  // in carestia si vende tutto tranne il bisogno dell'anno e mezza riserva per l'anno dopo
  if (annata === 'carestia') sell(p.grano - need - sc.domanda * 0.5);
  // nelle annate medie con il grano caro si vende una parte, tenendo una riserva intera
  else if (annata === 'media' && (sc.prezzoBase ?? sc.prezzo) >= SETTLER_MEDIA_PRICE) sell(p.grano - need - sc.domanda);
  if (p.grano < need) buy(need - p.grano);
  if (annata === 'buona' || (annata === 'media' && sc.prezzo <= 26)) {
    const room = granaryCapacity(p) + need - p.grano;
    const share = level === 'difficile' ? 0.9 : between(rnd, 0.25, 0.55); // il medio è prudente anche come mercante
    buy(Math.min(room, (affordable() - 100) * share));
  }
  return Math.min(p.grano, need);
}

/** Probabilità di vittoria da cui un signore del computer assale un covo di briganti. */
const COVO_PRUDENZA = 0.6;

/** Misure che i borghi chiedono ancora quest'anno. */
const domandaBorghi = (g: Game) => (g.state.scalars.borghi ?? []).reduce((a, r) => a + Math.max(0, r.misure - r.dato), 0);

/**
 * I borghi vicini: il grano per il popolo fino a una volta e mezza la domanda viene prima, poi i borghi (comprando il
 * grano che manca, se il borgo lo paga più di quanto costa), poi il resto al popolo. Il mercante vende; il difficile
 * dona ai borghi in carestia (gente e gratitudine) e vende negli altri anni; il medio per lo più vende e a volte presta;
 * il facile fa a caso. Ritorna il grano da distribuire.
 */
function botBorghi(c: Ctx, level: BotLevel, feed: number, buy: (q: number) => void): number {
  const { g, rnd, log } = c;
  const p = g.player, sc = g.state.scalars;
  const prima = Math.min(feed, Math.ceil(sc.domanda * SAZIETA.piena));
  // un covo di briganti si assale quando la vittoria è probabile (il facile li lascia fare)
  if (level !== 'facile') (p.borghi ?? []).forEach((b, i) => {
    if ((g.covo(i)?.chance ?? 0) < COVO_PRUDENZA) return;
    const e = g.assaltaCovo(i);
    if (e.ok) log.push(`assalta i briganti di ${b.nome}: ${e.esito}`);
  });
  // il difficile tiene amiche le città che possono mandargli uomini, se i doni pesano poco sul tesoro
  if (level === 'difficile') (sc.vicine ?? []).forEach((m, j) => {
    const v = p.vicine?.[j], d = datiVicina(p, j);
    if (!v || d.vocazione === 'mercantile' || d.km > VICINE.aiuto.km || v.animo >= VICINE.soglie.fredda + 5) return;
    const scudi = Math.min(donoMax(p, j, m), Math.ceil((VICINE.soglie.fredda + 5 - v.animo) * scudiPerPunto(p, j)));
    if (scudi > 0 && scudi * 20 < p.scudi && g.donaCitta(j, scudi).ok) log.push(`dona ${n(scudi)} scudi a ${d.nome}`);
  });
  // la carta del regno "il dominio del cerchio": doni alle città senza patto, finché non sono amiche abbastanza per il patto
  if (p.regno?.carta?.id === 'cerchio') (sc.vicine ?? []).forEach((m, j) => {
    const v = p.vicine?.[j], d = datiVicina(p, j);
    if (!v || v.patto !== undefined || v.sottomessa !== undefined || v.animo >= POTERE.patto.animo + 5) return;
    const scudi = Math.min(donoMax(p, j, m), Math.ceil((POTERE.patto.animo + 5 - v.animo) * scudiPerPunto(p, j)));
    if (scudi > 0 && scudi * 4 < p.scudi && g.donaCitta(j, scudi).ok) log.push(`dona ${n(scudi)} scudi a ${d.nome}, per il cerchio`);
  });
  // le città vicine (src/domain/vicine.ts, POTERE): si risponde a quello che chiedono, si sottomette chi si può, si fa il patto
  if (sc.vicine) cittaDelBot(g, level, log);
  // da messere del contado si occupa il consigliere, alla chiusura della Delibera
  if (p.contado) return Math.min(feed, p.grano);
  (sc.borghi ?? []).forEach((r, i) => {
    const b = p.borghi?.[i];
    if (!b) return;
    let want = r.misure - r.dato;
    if (want <= 0) return;
    if (level === 'facile') want = rnd() < 0.4 ? 0 : Math.floor(want * rnd());
    // svista: per avarizia dà solo una manciata, e solo a chi muore di fame
    else if (c.svista === 'avarizia') want = r.annata === 'carestia' ? Math.ceil(want * 0.1) : 0;
    if (want <= 0) return;
    if (p.grano - prima < want && sc.prezzo < r.prezzo) buy(want - (p.grano - prima));
    const qty = Math.min(want, Math.floor(p.grano - prima));
    if (qty <= 0) return;
    let scelta: SceltaBorgo = 'vendi';
    if (level === 'facile') scelta = (['vendi', 'dona', 'presta'] as const)[Math.floor(rnd() * 3)];
    else if (p.strategia === 'mercante' && p.granai !== undefined) scelta = 'vendi';
    else if (level === 'difficile') scelta = (r.annata === 'carestia' || b.covo !== undefined) && b.grazie < r.abitanti ? 'dona' : 'vendi';
    else if (r.annata === 'carestia' && rnd() < 0.3) scelta = rnd() < 0.5 && !b.prestito ? 'presta' : 'dona';
    if (scelta === 'presta' && b.prestito) scelta = 'vendi';
    const e = g.borgo(i, scelta, qty);
    if (e.ok) log.push(`${{ vendi: 'vende', dona: 'dona', presta: 'presta' }[scelta]} ${n(qty)} misure di grano a ${b.nome}${e.gente ? `: vengono ${n(e.gente)} servi` : ''}`);
  });
  return Math.min(feed, p.grano);
}

/** Il computer sceglie la semina: il difficile fa i conti con terra, prezzo e presagio; il medio segue il presagio; il facile a caso. */
function botSemina(c: Ctx, level: BotLevel): void {
  const { g, rnd, log } = c;
  const st = g.state, p = g.player, sc = st.scalars;
  if (!st.options.semina) return;
  const terra = terraDi(p), pre = sc.presagio, seme = semeNecessario(p);
  // la semente non deve togliere il pane al popolo; se il granaio non basta si compra, finché al mercato ce n'è e il tesoro lo paga
  const compra = Math.min(sc.raccolto, (Math.max(0, p.scudi) * 1000) / Math.max(1, sc.prezzo)), pane = p.grano - seme + compra;
  let tipo: TipoSemina;
  if (level === 'facile' ? p.grano < seme : pane < sc.domanda * 1.05) tipo = 'maggese';
  else if (level === 'facile') tipo = TIPI_SEMINA[Math.floor(rnd() * 3)];
  else if (level === 'medio') tipo = terra === 2 || (terra === 1 && annataOf(sc) === 'carestia') ? 'maggese' : pre?.annata === 'buona' || (pre?.annata === 'media' && terra === 0) ? 'frumento' : 'segale';
  else {
    const pr = probabilita(pre?.annata, pre?.giusto);
    tipo = seminaMigliore(valoriSemina(terra, p.grano >= seme + sc.domanda ? sc.prezzoVendita ?? sc.prezzo : sc.prezzo, pr, 1, p.personaggio));
    // granai già pieni: il raccolto marcirebbe
    if (st.options.granai && p.grano - sc.domanda * SAZIETA.mezza > granaryCapacity(p) * 0.8) tipo = 'maggese';
  }
  // Zia Malocchia annuncia la carestia: prima che il prezzo salga si riempie il granaio, con un terzo del tesoro
  if (level === 'difficile' && pre && pre.giusto > SEMINA.presagio && pre.annata === 'carestia' && annataOf(sc) !== 'carestia') {
    const q = Math.floor(Math.min(compra / 3, granaryCapacity(p) - p.grano));
    if (q > 0 && g.buy(q).ok) log.push(`fa scorta di ${n(q)} misure per la carestia annunciata`);
  }
  if (tipo !== 'maggese' && p.grano < seme) g.buy(Math.ceil(seme - p.grano));
  if (!g.semina(tipo).ok) g.semina('maggese');
  const fatta = g.seminaDecisa;
  if (fatta) log.push(fatta === 'maggese' ? 'lascia i campi a maggese' : `semina ${n(seme)} misure di ${fatta}`);
}

/**
 * Il computer manda Gennarone a rubare: il facile ogni tanto e dove capita, gli altri ogni anno, dove il bottino vale il rischio
 * (un arresto costa il maltolto e circa due anni di furti).
 */
function botFurto(c: Ctx, level: BotLevel): void {
  const { g, rnd, log } = c;
  // in prigione: la cauzione, se le casse lo permettono (il facile una volta su due)
  if (!g.bloccoCauzione() && g.player.scudi >= 5 * PERSONAGGI.gennarone.cauzione && (level !== 'facile' || rnd() < 0.5) && g.pagaCauzione().ok) log.push('paga la cauzione di Gennarone');
  if (g.bloccoFurto() || (level === 'facile' && rnd() > 0.5)) return;
  const tt = g.bersagliLadri(), max = Math.max(...tt.map(x => x.qty));
  const vale = (x: (typeof tt)[number]) => x.qty * (1 - x.rischio) - 2 * max * x.rischio;
  const t = !tt.length ? undefined : level === 'facile' ? tt[Math.floor(rnd() * tt.length)] : tt.reduce((a, b) => (vale(b) > vale(a) ? b : a));
  if (g.ruba(t ? { signore: t.signore, borgo: t.borgo } : {}).ok) log.push('manda Gennarone a rubare del grano');
}

/**
 * I felloni: il computer usa solo il proprio taccuino e ciò che sanno tutti. Il suo fellone lo manda contro il più ricco (il medio a
 * sorte, il facile ogni tanto), o lo vende quando sente odore di gendarmi; a caccia manda il Bargello finché i luoghi
 * possibili sono più di due, poi i gendarmi. Niente di segreto va nel resoconto del turno.
 */
function botFelloni(g: Game, level: BotLevel): void {
  const st = g.state, f = st.felloni, i = st.current, p = g.player;
  if (!f) return;
  const r = new Mulberry32((f.rng ^ Math.imul(st.q * 31 + i + 1, 0x9e3779b1)) >>> 0), rnd = () => r.next();
  const mio = felloneDi(st, i);
  if (mio) {
    const x = f.felloni[mio], allarme = (st.scalars.avvisiFelloni ?? []).some(a => a.k === 'domande')
      || (st.chronicle ?? []).slice(-200).some(e => e.year >= g.year - 1 && e.fact.t === 'fellone' && e.fact.id === mio && e.fact.k === 'mancato');
    if (level !== 'facile' && !bloccoVendita(st, i) && rnd() < (allarme ? 0.7 : x.colpi.length >= 3 ? 0.5 : 0.1)) g.vendiFellone();
    // l'ordine resta valido: lo si cambia solo se quella città non si può più colpire, o è diventata amica
    const v = x.ordine;
    if (v !== undefined && level !== 'facile' && g.accordo(i, v)) g.mandaFellone(null);
    if (!bloccoOrdine(st, i) && (x.ordine === undefined || bloccoVittima(st, i, x.ordine)) && (level !== 'facile' || rnd() < 0.5)) {
      const vv = st.players.map((_, j) => j).filter(j => !bloccoVittima(st, i, j) && (level === 'facile' || !g.accordo(i, j))), estranei = vv.filter(j => !g.parenti(i, j)), tra = estranei.length ? estranei : vv;
      // Baldaccio va dove ci sono più mercati e più gabella (si sanno tutti e due); gli altri dal più ricco
      const preda = (j: number) => (mio === 'baldaccio' ? (st.players[j].mercato - 1) * st.players[j].rateCommerzio ** 2 : wealthIndex(st.players[j]));
      if (tra.length) g.mandaFellone(level === 'difficile' ? tra.reduce((a, b) => (preda(b) > preda(a) ? b : a)) : tra[Math.floor(rnd() * tra.length)]);
    }
  }
  if (level === 'facile' && rnd() < 0.6) return;
  const id = FELLONI_ID.filter(k => !bloccoBargello(st, i, k) && p.scudi >= 4 * costoBargello(f.felloni[k]) && sospetti(st, i, k).length > 2)
    .sort((a, b) => f.felloni[b].taglia - f.felloni[a].taglia)[0];
  if (id) {
    const citta = [...new Set(sospetti(st, i, id).map(l => l.citta))].filter(c => !cittaEsclusa(st, i, id, c));
    // prima dove corre voce che ci sia lui
    const dette = citta.filter(c => vociSu(f, i, id).some(v => v.citta === c)), tra = dette.length ? dette : citta;
    if (tra.length) g.mandaBargello(id, tra[Math.floor(rnd() * tra.length)]);
  }
  for (const k of FELLONI_ID) {
    if (bloccoGendarmi(st, i, k) || p.scudi < 2 * speseLegali(f.felloni[k])) continue;
    const ss = sospetti(st, i, k);
    // nelle partite salvate fino alla 1.32 un fellone può aver colpito la città della sua tana, e non resta nessun luogo
    if (ss.length && ss.length <= 2) g.mandaGendarmi(k, ss[Math.floor(rnd() * ss.length)]);
  }
}

/** Ambrogio e Centovele: il grano a prezzo di favore si compra e si rivende subito, finché dura. Il facile non ci pensa. */
function botFavore(c: Ctx, level: BotLevel): void {
  const { g, log } = c, p = g.player, sc = g.state.scalars;
  if (level === 'facile' || pesteCitta(p, g.state.q)) return;
  for (const verso of ['sell', 'buy'] as const) {
    const n0 = Math.min(g.misureFavore(verso), maxBuyable(p, sc), Math.floor((Math.max(0, p.scudi) * 1000) / Math.max(1, sc.prezzo)));
    if (n0 < 100 || g.favoreGrano(verso, n0) <= (n0 * (sc.prezzo - (sc.prezzoVendita ?? sc.prezzo))) / 1000) continue;
    if (g.buy(n0).ok && g.sell(n0).ok) log.push(`compra e rivende ${n(n0)} misure di grano con ${verso === 'sell' ? 'Ambrogio' : 'Centovele'}`);
  }
}

/** Quanto vale ogni personaggio per il computer: dalla taratura (docs/equilibrio.md). */
export const VALORE_PERSONAGGIO: Partial<Record<PersonaggioId, number>> = {
  bertoldo: 5, ambrogio: 5, macinone: 5, zappaterra: 3, abbondanzio: 5, malocchia: 5, gennarone: 5, centovele: 5, zampillo: 5,
  orlando: 2, lusinga: 4, nessuno: 4, cerotto: 4, peppone: 4, baldassarre: 4, gattone: 4,
  spoletta: 3, calcinaccio: 3, usuraio: 6, roffredo: 2,
};

/** Il computer sceglie il personaggio: il facile a caso, gli altri il più adatto, con un po' di gusto personale. */
function botPersonaggio(g: Game, level: BotLevel): void {
  const of = g.player.offerta;
  if (!of) return;
  const rnd = decisionRng(g), gusto = level === 'facile' ? 100 : level === 'medio' ? 4 : 2;
  const voto = of.map(id => (VALORE_PERSONAGGIO[id] ?? 4) + rnd.next() * gusto);
  g.scegliPersonaggio(of[voto.indexOf(Math.max(...voto))]);
}

function trade(c: Ctx, level: BotLevel): void {
  const { g, rnd, log } = c;
  const p = g.player, sc = g.state.scalars;
  const ext = { g, level, rnd, log };
  const dialogo = g.dialogo();
  if (dialogo) {
    const id = botPeste(p, g.state.q, dialogo, level === 'facile', rnd);
    if (g.rispondi(id).ok) log.push(`contro la peste: ${NOMI_PESTE[id]}`);
  }
  g.rules?.botBeforeTrade?.(ext);
  botFurto(c, level);
  botSemina(c, level);
  // grano oltre il quale la macina rende meno (solo con le espansioni che la limitano)
  const rule = g.macinaRule();
  const cap = macinaConviene(p, sc.prezzo, rule.beyond) ? Infinity : rule.cap;
  const room = () => Math.max(0, cap - p.grano);
  // quanto si può comprare con il tesoro, senza ricorrere agli usurai
  const affordable = () => Math.floor((Math.max(0, p.scudi) * 1000) / Math.max(1, sc.prezzo));
  const buy = (q: number, useCredit = false) => {
    // prima l'eccedenza dei borghi amici, se costa meno che in città (il facile non ci pensa)
    if (level !== 'facile') (sc.borghi ?? []).forEach((r, i) => {
      const b = p.borghi?.[i];
      if (!b || r.prezzo >= sc.prezzo) return;
      const k = Math.min(Math.floor(q), compraMax(p, b, r), affordable());
      if (k <= 0 || !g.compraBorgo(i, k).ok) return;
      q -= k;
      log.push(`compra ${n(k)} misure di grano a ${b.nome} a ${r.prezzo} scudi ogni mille`);
    });
    // poi le città vicine che vendono a meno del mercato (src/domain/vicine.ts)
    if (level !== 'facile') (sc.vicine ?? []).forEach((m, j) => {
      if (m.prezzoVende >= sc.prezzo) return;
      const k = Math.min(Math.floor(q), compraMaxCitta(p, j, m, g.state.q), affordable());
      if (k <= 0 || !g.compraCitta(j, k).ok) return;
      q -= k;
      log.push(`compra ${n(k)} misure di grano a ${datiVicina(p, j).nome} a ${m.prezzoVende} scudi ogni mille`);
    });
    q = Math.max(0, Math.min(Math.floor(q), maxBuyable(p, sc), useCredit ? Infinity : affordable()));
    if (q > 0 && g.buy(q).ok) log.push(`compra ${n(q)} misure di grano a ${sc.prezzo} scudi ogni mille`);
  };
  const sell = (q: number) => {
    q = Math.max(0, Math.min(Math.floor(q), p.grano));
    // prima alle città vicine che pagano più del mercato (il facile non ci pensa)
    if (level !== 'facile') (sc.vicine ?? []).forEach((m, j) => {
      if (m.prezzoCompra <= (sc.prezzoVendita ?? sc.prezzo) || chiusaVicina(p, j, g.state.q)) return;
      const k = Math.min(q, m.compra);
      if (k <= 0 || !g.vendiCitta(j, k).ok) return;
      q -= k;
      log.push(`vende ${n(k)} misure di grano a ${datiVicina(p, j).nome} a ${m.prezzoCompra} scudi ogni mille`);
    });
    if (q > 0 && p.scudi >= SELL_DEBT_LIMIT && g.sell(q).ok) log.push(`vende ${n(q)} misure di grano`);
  };

  let feed: number;
  if (level !== 'facile' && p.strategia === 'mercante' && p.granai !== undefined && c.svista !== 'avarizia') {
    feed = merchantTrade(c, level, buy, sell, affordable);
  } else if (level === 'facile') {
    if (rnd() < 0.5) buy(maxBuyable(p, sc) * between(rnd, 0, 0.5), p.scudi > 0 && rnd() < 0.2);
    if (rnd() < 0.3) sell(p.grano * between(rnd, 0, 0.3));
    feed = sc.domanda * between(rnd, 0.6, 1.4);
  } else if (level === 'medio') {
    // svista: svende metà del granaio al primo mercante che passa, qualunque sia il prezzo
    if (c.svista === 'svendita') sell(p.grano * 0.5);
    // intuisce che sfamare bene il popolo rende, ma ci investe al più due quinti del tesoro
    // (svista: per avarizia, quell'anno compra solo il grano che serve)
    if (macinaConviene(p, sc.prezzo) && c.svista !== 'avarizia') {
      buy(Math.min(room(), Math.max(sc.domanda * 1.1 - p.grano, (affordable() * between(rnd, 0.15, 0.4)))));
      feed = Math.min(p.grano, cap);
    } else {
      if (p.grano < sc.domanda) buy(sc.domanda - p.grano);
      if (sc.prezzo >= 45 && p.grano > sc.domanda * 2) sell((p.grano - sc.domanda * 1.5) * 0.5);
      feed = sc.domanda * between(rnd, 1.0, 1.15);
    }
  } else {
    // Leva principale del listato: la "macina" rende 2 × aliquota / servi scudi per ogni misura distribuita
    // (riga 990, la scalare s è il grano dato al popolo), e sfamare oltre la domanda fa nascere servi (riga 670).
    // Con la macina al 99% una misura rende ~0,2 scudi a 1000 servi e ne costa al massimo 0,061:
    // conviene comprare tutto il grano che si può pagare senza indebitarsi e distribuirlo.
    if (macinaConviene(p, sc.prezzo)) {
      const utile = g.state.options.sazieta ? Math.max(0, Math.ceil(sc.domanda * SAZIETA.mezza) + domandaBorghi(g) - p.grano) : Infinity;
      buy(Math.min(room(), utile, Math.floor((Math.max(0, p.scudi - 50) * 1000) / sc.prezzo)));
      // con la riforma il grano dato oltre la domanda la alza l'anno dopo, ma nelle prove conviene ancora darlo tutto
      feed = Math.min(p.grano, cap);
    } else {
      // il grano avanzato marcisce alle rendite: se ne tiene solo quanto serve
      const target = Math.ceil(sc.domanda * 1.05);
      if (p.grano < target) buy(target - p.grano);
      if (p.grano > target) sell(p.grano - target);
      feed = target;
    }
  }
  // il popolo sazio: oltre una volta e mezza la domanda (il difficile: due volte e mezza) il grano rende poco o niente
  if (g.state.options.sazieta && level !== 'facile') feed = Math.min(feed, Math.ceil(sc.domanda * (level === 'difficile' ? SAZIETA.mezza : SAZIETA.piena)));
  if (sc.borghi) feed = botBorghi(c, level, feed, buy);
  // svista: conta male i sacchi e il popolo resta a stomaco vuoto
  if (c.svista === 'fame') feed = Math.min(feed, sc.domanda * between(rnd, 0.7, 0.9));
  // le ere: con le botteghe pronte per l'opera si mette da parte il grano che chiede (comprandolo, se serve)
  const opera = prossimaOpera(p, g.cerchieOpera());
  let perOpera = 0;
  if (opera && level !== 'facile' && botteghe(p) >= opera.requisito && (g.cerchieOpera() ?? 0) >= opera.mura) {
    perOpera = opera.grano;
    const manca = opera.grano - (p.grano - feed);
    if (manca > 0) buy(manca);
    feed = Math.max(Math.min(feed, sc.domanda), Math.min(feed, p.grano - opera.grano));
  }
  // la città: oltre una certa densità un servo in più costa più di quanto rende; il facile non se ne accorge
  if (p.citta && level !== 'facile' && !crescitaConviene(p, p.credito - p.vassalli)) feed = Math.min(feed, sc.domanda);
  feed = Math.max(0, Math.min(p.grano, Math.round(feed)));
  g.rules?.botBeforeFeed?.(ext, feed);
  feed = Math.min(feed, p.grano);
  // granai limitati: quel che non entra nei granai marcirebbe a fine anno, meglio venderlo. Non il grano dell'opera: si spende
  // quest'anno, nei dispendimenti (dal 2026-12-21, con i granai piccoli l'ultima opera non entrava più e si rivendeva)
  if (g.state.options.granai && level !== 'facile') sell(p.grano - feed - Math.max(granaryCapacity(p), perOpera));
  botFavore(c, level);
  if (g.feed(feed).ok) {
    const f = sc.natiMorti;
    log.push(`distribuisce ${n(feed)} misure al popolo: ${f >= 0 ? `nascono ${n(f)}` : `muoiono ${n(-f)}`} servi`);
  }
}

// ---------------------------------------------------------------- imprevisto

/**
 * Fatto del reame. Il difficile finanzia il mulino e accoglie i profughi se
 * ha di che sfamarli, ricostruisce, processa il ciambellano e accoglie il re
 * con sfarzo se può; il medio sceglie a buon senso; il facile a caso.
 */
function fatto(g: Game, level: BotLevel, rng: Rng): void {
  // l'incendio da spegnere nella città (chi gioca in automatico): nessun focolaio spento, poi la scelta di sempre
  const fuoco = g.state.phase;
  if (fuoco.kind === 'fatto' && fuoco.fiamme && fuoco.awaitingChoice) g.spegniIncendio(0);
  // e le cavallette da scacciare, il ciambellano da inseguire: nessuno preso
  if (fuoco.kind === 'fatto' && fuoco.sciami && fuoco.awaitingChoice) g.scacciaCavallette(0);
  if (fuoco.kind === 'fatto' && fuoco.caccia && fuoco.awaitingChoice) g.inseguiCiambellanoFatto(false);
  const ph = g.state.phase;
  if (ph.kind !== 'fatto') return;
  if (ph.awaitingChoice) {
    const ok = g.fattoChoices().filter(o => o.ok).map(o => o.id);
    const smart: Record<string, string> = { mulino: 'finanziare', immigrati: 'accogliere', incendio: 'ricostruire', ciambellano: 'processare', visitaRe: 'sontuosa' };
    const want = smart[ph.id];
    const pick = level === 'facile' || (level === 'medio' && rng.next() < 0.3) ? ok[Math.floor(rng.next() * ok.length)] : ok.includes(want) ? want : ok[ok.length - 1];
    g.chooseFatto(pick);
  }
  g.continueAfterFatto();
}

/**
 * Risposta a una fazione. Il difficile pesa la posta: combatte quando la
 * battaglia gli conviene, si fa proteggere se vive di commercio, sposa una
 * franca se la dote è alla sua portata; il medio va a buon senso, il facile a caso.
 */
/** Dinastia: probabilità di vittoria sotto cui un signore prudente non combatte */
export const PRUDENZA_VITTORIA = 0.8;

/**
 * La fama d'armi nelle scelte dei bot (vista moderna, da conte in su, quando le città sono vicine o stanno per arrivare):
 * quanto in meno di probabilità di vittoria basta per combattere invece di pagare. Con fama scarsa `scarsa`, e `ancora` in
 * più se l'anno scorso ha già pagato una fazione (pagare due volte di fila costa di più); con fama buona niente.
 */
export const FAMA_BOT = { scarsa: 0.1, ancora: 0.05, difesa: 0.1 };

/** Di quanto il bot abbassa la soglia per combattere, per non perdere fama d'armi (0 se la fama non conta). */
export function spintaFama(g: Game): number {
  const p = g.player;
  if (!g.state.options.contado || rankOf(p) < 1) return 0;
  const f = famaOf(p);
  if (f >= FAMA.inizio) return 0;
  const ancora = p.fazionePagata !== undefined && p.fazionePagata >= g.state.q - 1 ? FAMA_BOT.ancora : 0;
  return (f < FAMA.soglie[1] ? FAMA_BOT.scarsa : FAMA_BOT.scarsa / 2) + ancora;
}

/** la carta del regno "respingi le orde": la probabilità di vincere da cui il bot combatte la fazione della carta */
const REGNO_LOTTA: Record<BotLevel, number> = { facile: 0.25, medio: 0.4, difficile: 0.5 };

function factionChoice(c: Ctx, level: BotLevel, f: FactionId): FactionOption {
  const { g, rnd } = c;
  const p = g.player;
  const opts = g.factionOptions().filter(o => o.ok).map(o => o.id);
  const has = (o: FactionOption) => opts.includes(o);
  // la carta del regno "respingi le orde": contro la fazione della carta si combatte (pagare non conta) se c'è una speranza
  // ragionevole; se no si paga, e si aspetta l'anno dopo (una sconfitta costa la penale)
  const carta = p.regno?.carta, lotta = opts.find(o => BATTLE_OPTIONS.includes(o));
  if (carta?.id === 'orde' && carta.fazione === f && lotta && (carta.attesa === undefined || g.state.q > carta.attesa) && g.factionWinChance() >= REGNO_LOTTA[level]) return lotta;
  if (level === 'facile') return opts[Math.floor(rnd() * opts.length)];
  // Dinastia: un signore vecchio, o senza un erede adulto, combatte solo a vittoria quasi certa
  const careful = prudente(g.state, g.state.current);
  // la fama d'armi: con fama bassa il bot combatte anche un po' sotto la sua soglia (il prudente no)
  const win = careful && g.factionWinChance() < PRUDENZA_VITTORIA ? 0 : Math.min(1, g.factionWinChance() + spintaFama(g));
  const fight = opts.find(o => BATTLE_OPTIONS.includes(o))!;
  // cigno nero: il difficile resiste se è più probabile vincere che perdere, il medio tira a sorte con la sua probabilità
  // la leva dei Franchi: chi ha i soldati nel fortino li dà; chi dovrebbe arruolare i servi li dà solo se la guerra è persa in partenza
  if (has('concedere')) {
    if (level === 'medio') return rnd() < win ? 'resistere' : 'concedere';
    return g.levaSoldati() >= LEVA_SOLDATI || win < 0.35 ? 'concedere' : 'resistere';
  }
  if (has('resistere') && !has('sottomettersi')) return 'resistere'; // la leva senza uomini da dare: è guerra
  if (has('resistere')) return (level === 'medio' ? rnd() < win : win >= 0.5) ? 'resistere' : 'sottomettersi';
  const trade = p.mercato - 1 + (p.opificio - 1);
  if (level === 'medio') {
    if (rnd() < win) return fight;
    if (careful && f === 'ungari') return p.grano * quotaPassaggio(p) * 30 / 1000 < 1500 ? 'passaggio' : 'mura';
    const peaceful = opts.filter(o => o !== fight);
    return peaceful[Math.floor(rnd() * peaceful.length)];
  }
  switch (f) {
    case 'franchi': return has('matrimonio') && p.palazzo < 11 && marriageCost(p) <= 6000 ? 'matrimonio' : win >= 0.45 ? fight : 'tributo';
    case 'ungari': return win >= 0.5 ? fight : p.grano * quotaPassaggio(p) * 30 / 1000 < 1500 ? 'passaggio' : careful ? 'mura' : fight;
    case 'longobardi': return win >= 0.45 ? fight : 'tributo';
    case 'bizantini': return trade >= 6 ? 'protettorato' : win >= 0.45 ? fight : 'corrompere';
    case 'saraceni': return p.mercato - 1 >= 6 ? 'accordi' : win >= 0.45 ? fight : 'riscatto';
  }
}

function event(c: Ctx, level: BotLevel): void {
  const { g, rnd, log } = c;
  g.continueAfterFeeding();
  // affari fra signori dell'espansione, chiuso il mercato del grano
  if (g.state.phase.kind === 'signori') {
    g.rules?.botSignori?.({ g, level, rnd, log });
    g.continueAfterSignori();
  }
  const ph = g.state.phase;
  if (ph.kind !== 'evento') return;
  if (ph.awaitingChoice && ph.caccia) {
    // un signore umano lasciato ai bot (la partita da sola): il ciambellano scappa
    g.inseguiCiambellano(false);
  } else if (ph.awaitingChoice && ph.abilita) {
    // ...e la rivolta o l'alluvione fanno il loro danno pieno
    g.esitoAbilita(0);
  } else if (ph.awaitingChoice && ph.faction) {
    const option = factionChoice(c, level, ph.faction);
    g.chooseFaction(option);
    log.push(`risponde ai ${ph.faction}: ${option}`);
    // i Saraceni hanno scoperto il riscatto di sacchi quasi vuoti: resta la difesa
    const poi = g.state.phase;
    if (poi.kind === 'evento' && poi.awaitingChoice && poi.scoperti) {
      g.chooseFaction('difendere');
      log.push('i Saraceni hanno scoperto l\'inganno: difende il porto');
    }
  } else if (ph.awaitingChoice) {
    // la pugna vale in media +0,5 scudi e +0,5 servi; il riscatto costa in media 400 scudi
    // Dinastia: un signore prudente paga invece di battersi
    const careful = level !== 'facile' && prudente(g.state, g.state.current);
    const choice = careful ? 'riscatto' : level === 'difficile' ? 'pugna' : rnd() < (level === 'medio' ? 0.6 : 0.5) ? 'pugna' : 'riscatto';
    g.chooseEvent(choice);
  }
  const out = g.state.phase.kind === 'evento' ? g.state.phase.outcome : undefined;
  if (out && ph.kind === 'evento') c.event = { id: ph.eventId, outcome: out };
  if (out) {
    const parts = [out.scudi ? `${out.scudi > 0 ? '+' : ''}${n(out.scudi)} scudi` : '', out.servi ? `${out.servi > 0 ? '+' : ''}${n(out.servi)} servi` : ''].filter(Boolean);
    log.push(`imprevisto${out.choice ? ` (sceglie ${out.choice})` : ''}: ${parts.join(', ') || 'nessun effetto'}`);
  }
  g.continueAfterEvent();
}

// ---------------------------------------------------------------- rendite

/**
 * Gabelle con la riforma: la macina non costa umore, quindi va al massimo se
 * rende; bevere e commerzio si tengono dove umore e fiducia reggono.
 */
/** errore (in punti) con cui ciascun livello stima umore e fiducia, che nessuno vede */
const GUESS_ERR: Record<BotLevel, number> = { facile: 25, medio: 12, difficile: 4 };
/** Dinastia: umore stimato sotto cui i bot alleggeriscono le gabelle per evitare la congiura (sotto 40 il popolo è scontento) */
const CONGIURA_UMORE = 45;

function reformRates(c: Ctx, level: BotLevel): Rates {
  const { g, rnd } = c;
  const p = g.player, sc = g.state.scalars;
  const y = yieldPerPoint(p, sc);
  // la carta del regno "il popolo in festa": niente gabelle, finché la festa dura (anche il facile)
  if (p.regno?.carta?.id === 'popolo') return { bevere: 0, macina: 0, commerzio: 0 };
  if (level === 'facile') return { bevere: Math.floor(rnd() * 100), macina: Math.floor(rnd() * 100), commerzio: Math.floor(rnd() * 100) };
  // umore e fiducia sono nascosti anche ai bot: li stimano, il difficile con più precisione del medio
  // con il sensale la stima è la sua, se è più fine
  const err = hasSensale(g) ? Math.min(GUESS_ERR[level], SENSALI[sensaleNow(g)].err) : GUESS_ERR[level];
  const guess = (v: number) => Math.min(100, Math.max(0, v + (rnd() * 2 - 1) * err));
  const umore = guess(umoreOf(p)), fiducia = guess(fiduciaOf(p));
  // l'umore è un bilancio: un punto di bevere ne costa uno, uno di macina mezzo. Il difficile resta
  // sopra la soglia delle rivolte con un margine, il medio va un po' a caso; la fiducia dei mercanti a metà strada
  let mood = level === 'difficile' ? 38 - Math.max(0, RIOT_MOOD + 5 - umore) : 25 + Math.floor(rnd() * 35);
  // Dinastia: con il popolo scontento la congiura minaccia la vita del signore: gabelle più miti
  if (g.state.dinastia && umore < CONGIURA_UMORE) mood -= Math.round((CONGIURA_UMORE - umore) * (level === 'difficile' ? 1 : 0.5));
  // Baldassarre e Peppone: la stessa gabella pesa meno, e se ne può chiedere di più
  if (ha(p, 'peppone')) mood /= 1 - PERSONAGGI.peppone.gabelle;
  const leggero = ha(p, 'baldassarre') ? 1 / (1 - PERSONAGGI.baldassarre.commerzio) : 1;
  const comCap = level === 'difficile' ? Math.round(38 * leggero) : 25 + Math.floor(rnd() * 40);
  const value: Rates = { ...y, commerzio: y.commerzio * (MARKET_MULT * fiducia) / 100 };
  const cost = { bevere: 1, macina: MACINA_MOOD_WEIGHT };
  const r: Rates = { bevere: 0, macina: 0, commerzio: 0 };
  let rest = RATE_SUM_CAP;
  r.commerzio = value.commerzio > 0 ? Math.min(comCap, rest) : 0;
  rest -= r.commerzio;
  for (const k of (['bevere', 'macina'] as const).slice().sort((a, b) => value[b] / cost[b] - value[a] / cost[a])) {
    if (value[k] <= 0) continue;
    // il bevere vero: non oltre quello che non rischia la rivolta all'incasso (IRA_BEVERE)
    r[k] = Math.max(0, Math.min(99, rest, Math.floor(mood / cost[k]), k === 'bevere' && sc.bevereVero ? bevereSicuro(p) : 99));
    rest -= r[k];
    mood -= r[k] * cost[k];
  }
  const out = heedSensale(g, r, level);
  if (sc.bevereVero) out.bevere = Math.min(out.bevere, bevereSicuro(p));
  return out;
}

/**
 * Gabelle ritoccate secondo il sensale: se le giudica inique si abbassano, e il
 * difficile alza quelle che giudica basse (lascerebbe scudi ai sudditi).
 */
function heedSensale(g: Game, r: Rates, level: BotLevel): Rates {
  const out = { ...r };
  for (let i = 0; i < 40; i++) {
    const v = sensaleVerdict(g, out);
    if (!v) break;
    let moved = false;
    if (v.popolo === 'iniqua' && out.bevere + out.macina > 0) {
      if (out.bevere >= out.macina) out.bevere = Math.max(0, out.bevere - 3);
      else out.macina = Math.max(0, out.macina - 3);
      moved = true;
    } else if (v.popolo === 'bassa' && level === 'difficile' && out.bevere + out.macina + out.commerzio + 3 <= RATE_SUM_CAP && out.bevere < 96) {
      out.bevere += 3;
      moved = true;
    }
    if (v.mercanti === 'iniqua' && out.commerzio > 0) {
      out.commerzio = Math.max(0, out.commerzio - 3);
      moved = true;
    }
    if (!moved) break;
  }
  return out;
}

/** Il sensale di piazza, alle rendite: il medio lo assolda se il tesoro lo consente, il difficile quasi sempre. */
function botSensale(c: Ctx, level: BotLevel): void {
  const { g, rnd, log } = c;
  const p = g.player;
  if (!sensaleUseful(g) || hasSensale(g) || level === 'facile') return;
  const cost = sensaleCost(p, sensaleOfTurn(g));
  const want = level === 'difficile' ? p.scudi - cost >= 500 : p.scudi - cost >= 1500 && rnd() < 0.5;
  if (want && hireSensale(g).ok) log.push(`assolda il sensale ${SENSALI[sensaleNow(g)].name} per ${n(cost)} scudi`);
}

function taxes(c: Ctx, level: BotLevel): void {
  const { g, rnd, log } = c;
  botSensale(c, level);
  const p = g.player, sc = g.state.scalars;
  const cur = currentRates(p);
  let target = cur;
  if (p.fiducia !== undefined) {
    if (level !== 'facile' || rnd() < 0.5) target = reformRates(c, level);
  } else if (level === 'facile') {
    if (rnd() < 0.5) target = { bevere: Math.floor(rnd() * 100), macina: Math.floor(rnd() * 100), commerzio: Math.floor(rnd() * 100) };
  } else if (level === 'medio') {
    // ricalcola bene le gabelle all'inizio, quando è in rosso e ogni tanto; altrimenti le lascia
    if (g.state.q === 0 || p.scudi < 0 || rnd() < 0.3) {
      target = rnd() < 0.7 ? bestRates(p, sc) : { bevere: 60, macina: 60, commerzio: 60 };
    }
  } else {
    const best = bestRates(p, sc);
    const gain = previewRates(p, sc, best).totale - previewRates(p, sc, cur).totale;
    const changes = KINDS.filter(k => best[k] !== cur[k]).length;
    // ogni ritocco fa marcire in media un quinto del grano (senza la riforma delle gabelle e senza spoilOncePerYear)
    const spoilCost = g.state.options.spoilOncePerYear || p.fiducia !== undefined ? 0 : changes * 0.2 * (p.grano * sc.prezzo) / 1000;
    if (gain > spoilCost) target = best;
  }
  // svista: si fa convincere dagli esattori ad alzare il bevere, e il popolo si scontenta
  if (c.svista === 'gabelle') target = { ...target, bevere: 70 + Math.floor(rnd() * 25) };
  const changed: RateKind[] = KINDS.filter(k => target[k] !== cur[k]);
  for (const k of changed) g.setRate(k, target[k]);
  if (changed.length) log.push(`fissa le gabelle: bevere ${target.bevere}%, macina ${target.macina}%, commerzio ${target.commerzio}%`);
  const ph = g.state.phase;
  if (ph.kind === 'rendite') log.push(`incassa ${n(ph.preview.totale)} scudi di rendita`);
  g.collect();
  if (g.state.phase.kind === 'reame') g.continueFromRealm();
}

// ---------------------------------------------------------------- investimenti

function marketYield(p: Player): number {
  const sum = p.rateBevere + p.rateMacina + p.rateCommerzio;
  const corr = sum > 180 ? 180 / sum : 1;
  // la fiducia è nascosta: si stima dal livello
  const trust = p.fiducia === undefined ? trustFactor(p) : (MARKET_MULT * livelloMid(livelloOf(fiduciaOf(p)))) / 100;
  return (p.servi * p.rateCommerzio) / 500 * corr * trust;
}

/** Rendita stimata di un opificio in più: nell'originale in media metà del massimo, con la riforma secondo l'umore. */
function opificioYield(p: Player): number {
  const sum = p.rateBevere + p.rateMacina + p.rateCommerzio;
  const corr = sum > 180 ? 180 / sum : 1;
  const mult = p.umore === undefined ? 3 / 2 : OPIFICIO_MULT * workFactor(livelloMid(livelloOf(umoreOf(p))));
  return (p.servi * p.rateCommerzio) / 500 * corr * mult * (ha(p, 'spoletta') ? 1 + PERSONAGGI.spoletta.opifici : 1);
}

/**
 * Dinastia: il signore vedovo si risposa, e ogni anno qualche figlio adulto
 * si sposa. Il difficile cerca la fazione che minaccia di più la sua città,
 * poi la casata più ricca; il medio a volte una fazione, poi una casata; il
 * facile si accontenta di quello che capita. Nessun bot ripudia.
 */
/** anni di matrimonio senza figli dopo cui un bot ripudia, ed età oltre la quale non lo fa più */
export const RIPUDIO_STERILE = { anni: 6, eta: 48 } as const;

/**
 * Dinastia: quando un bot ripudia. Un signore sposato da anni, senza figli e
 * ancora giovane, ripudia per risposarsi e avere un erede (il medio a volte,
 * il difficile quasi sempre); non ripudia una sposa di una fazione, per non
 * scatenarne la vendetta. Il facile, ogni tanto, ripudia a caso. In Spade e
 * Castelli si ripudia anche per muovere guerra a un parente (botWar).
 */
function ripudi(c: Ctx, level: BotLevel): void {
  const { g, rnd, log } = c, st = g.state, d = st.dinastia;
  if (!d?.persone) return;
  const me = st.current, s = signoreP(d, me), m = nozzeDi(d, s.id);
  if (m && st.q - m.dal >= RIPUDIO_STERILE.anni && !figliDi(d, me).length && etaP(s, st.q) <= RIPUDIO_STERILE.eta && (m.con.k !== 'fazione' || level === 'facile')) {
    if (rnd() < (level === 'difficile' ? 0.8 : level === 'medio' ? 0.5 : 0.2) && g.ripudia(m.id).ok) {
      log.push('ripudia il consorte: in tanti anni nessun figlio');
      return;
    }
  }
  if (level === 'facile' && rnd() < 0.02) {
    const all = ripudiabili(d, me);
    const x = all[Math.floor(rnd() * all.length)];
    if (x && g.ripudia(x.id).ok) log.push('ripudia un matrimonio, per capriccio');
  }
}

function nozze(c: Ctx, level: BotLevel): void {
  const { g, rnd, log } = c, st = g.state, d = st.dinastia;
  if (!d?.persone) return;
  ripudi(c, level);
  const me = st.current, s = signoreP(d, me);
  for (const x of sposabili(d, me, st.q)) {
    if (etaP(x, st.q) < 16 || rnd() > (x.id === s.id ? 0.8 : 0.3)) continue;
    const ok = (con: Sposo) => !g.nozzeBlock(x.id, con);
    const w = CITY_WEIGHTS[g.player.feudo] ?? CITY_WEIGHTS[4];
    const facs = fazioniSposabili(g.player).filter(f => ok({ k: 'fazione', f }));
    const pret = pretendenti(st, d, me, x).filter(z => ok({ k: 'casata', id: z.p.id }));
    let con: Sposo | null = null;
    if (facs.length && (level === 'difficile' || rnd() < 0.3)) {
      const f = level === 'difficile' ? facs.reduce((a, b) => (w[FACTIONS.indexOf(b)] > w[FACTIONS.indexOf(a)] ? b : a)) : facs[Math.floor(rnd() * facs.length)];
      con = { k: 'fazione', f };
    } else if (pret.length && rnd() < 0.7) {
      const z = level === 'facile' ? pret[Math.floor(rnd() * pret.length)] : pret.reduce((a, b) => (wealthIndex(st.players[b.casa]) > wealthIndex(st.players[a.casa]) ? b : a));
      con = { k: 'casata', id: z.p.id };
    } else if (ok({ k: 'locale' })) con = { k: 'locale' };
    if (!con) continue;
    const r = g.proponiNozze(x.id, con);
    if (r.ok) log.push(`nozze per ${x.nome}: ${con.k === 'fazione' ? con.f : con.k}${r.answered === false ? ' (proposta)' : r.accepted ? '' : ' (rifiutate)'}`);
  }
}

/** Il computer re convoca la dieta quando la legittimità vacilla e il tesoro lo consente (il facile non ci pensa). */
function botDietaOk(g: Game, level: BotLevel): boolean {
  const st = g.state, d = st.dinastia, me = st.current;
  if (level === 'facile' || !d || d.re !== me || d.legit === undefined) return false;
  if (d.legit >= (level === 'difficile' ? 55 : 45) || dietaBlock(st, me)) return false;
  return g.player.scudi >= costoDieta(st, me) * 4;
}

/** Le botteghe che si possono costruire in quest'era, a parte gli scudi: la più economica prima. */
const bottegheLibere = (p: Player): InvestmentKind[] => (['mercato', 'opificio'] as const).filter(k => canInvest({ ...p, scudi: Infinity }, k).ok);

/**
 * Le ere: quando la ricchezza si avvicina alla soglia del rango che l'opera sblocca (RISPARMIO_DA in ere.ts) e all'opera
 * mancano botteghe, costruisce le più economiche finché può, tenendo la riserva `reserve` del livello (la stessa delle
 * altre costruzioni). Ritorna vero se ne manca ancora qualcuna che si potrebbe costruire, o se mancano le cerchie di mura
 * (le alza l'espansione, prima dei dispendimenti): allora l'anno si risparmia per l'opera.
 */
function bottegaPerOpera(g: Game, reserve: number, buy: (k: InvestmentKind) => boolean, log: string[]): boolean {
  const p = g.player, cerchie = g.cerchieOpera(), o = prossimaOpera(p, cerchie), soglia = soglieRango(g.state.options)[p.era ?? 0];
  if (!o || !g.state.options.ere || soglia === undefined || wealthIndex(p) < soglia * RISPARMIO_DA) return false;
  for (let n = 0; botteghe(p) < o.requisito && n < o.requisito; n++) {
    const k = bottegheLibere(p)[0];
    if (!k) return false;
    if (p.scudi - COSTS[k] < reserve || !buy(k)) {
      log.push(`risparmia per ${k === 'mercato' ? 'un mercato' : 'un opificio'}: servono ${o.requisito} botteghe per ${o.nome}`);
      return true;
    }
  }
  if (botteghe(p) >= o.requisito && (cerchie ?? 0) < o.mura) {
    log.push(`risparmia per le mura: servono ${o.mura === 1 ? 'una cerchia' : `${o.mura} cerchie`} per ${o.nome}`);
    return true;
  }
  return false;
}

/** La paga più alta che ciascun livello offre per i servi: il difficile paga quanto serve, e svuota le città dei rivali. */
const PAGA_BOT: Record<BotLevel, number> = { facile: RECLUTA_SERVI.paga, medio: 10, difficile: RECLUTA_SERVI.pagaMax };

/**
 * Recluta servi (src/domain/forestieri.ts): quando per la prossima bottega mancano braccia e ci sono gli scudi per lei e per
 * loro, oltre la riserva. Si offre la paga più bassa che porta i servi che servono, fino a quella del livello (il facile ci
 * pensa una volta su tre, alla paga normale, e ne prende quanti vengono).
 */
function reclutaDelBot(c: Ctx, level: BotLevel, riserva: number): void {
  const { g, rnd, log } = c, p = g.player;
  if (!g.state.options.borghi || !p.citta || (level === 'facile' && rnd() >= 1 / 3)) return;
  const kind = (['mercato', 'opificio'] as const).find(k => roomFor(p, k) > 0);
  if (!kind) return;
  const liberi = Math.floor(serviLiberi(p)), serve = (kind === 'mercato' ? CITTA.addettiMercato : CITTA.addettiOpificio) - liberi;
  if (serve <= 0) return;
  for (let paga = RECLUTA_SERVI.paga; paga <= PAGA_BOT[level]; paga++) {
    const tot = serviDisponibili(g.fontiServi(paga));
    const n = Math.min(tot, serve);
    if (tot < serve && paga < PAGA_BOT[level]) continue;
    if (n <= 0 || p.scudi - n * paga - COSTS[kind] < riserva) return;
    const r = g.reclutaServi(paga, n);
    if (r.ok) log.push(`recluta ${n} servi a ${paga} scudi`);
    return;
  }
}

function invest(c: Ctx, level: BotLevel): void {
  const { g, rnd, log } = c;
  const p = g.player;
  g.rules?.botBeforeInvest?.({ g, level, rnd, log });
  nozze(c, level);
  if (botDietaOk(g, level)) {
    const r = g.convocaDieta();
    if (r.ok) log.push(`convoca la dieta di Pavia (${r.costo} scudi ai grandi)`);
  }
  const prestito = botPrestiti(g, level);
  if (prestito) log.push(prestito);
  // Dinastia: gli scudi avuti in prestito dalla casata si tengono da parte per renderli;
  // la città: e quelli della spesa di fine anno
  const owed = debitoCasata(g.state, g.state.current) + (p.citta ? spesaCitta(p).totale : 0);
  const built: Record<InvestmentKind, number> = { terre: 0, mercato: 0, opificio: 0, palazzo: 0, granaio: 0 };
  const buy = (k: InvestmentKind) => {
    if (!g.invest(k).ok) return false;
    built[k]++;
    return true;
  };
  const kinds: InvestmentKind[] = ['terre', 'mercato', 'opificio', 'palazzo'];
  const reale = !!g.state.options.palazzoReale;
  // la peste nei borghi: il lazzaretto, prima che arrivi in città (il facile non ci pensa)
  if (level !== 'facile' && puoLazzaretto(p, g.state.q).ok && p.scudi - costoLazzaretto(p) >= owed + 500 && g.buildLazzaretto().ok) log.push('costruisce il lazzaretto');
  // le ere: l'opera dell'era apre botteghe nuove e il rango; la si costruisce appena si può (il facile a caso)
  const opera = prossimaOpera(p, g.cerchieOpera());
  if (opera && puoCostruireOpera(p, g.cerchieOpera()).ok && p.scudi - opera.scudi >= owed + 500 && (level !== 'facile' || rnd() < 0.5) && g.buildOpera().ok) {
    log.push(`costruisce l'opera dell'era: ${opera.nome}`);
  }
  // le ere: vicini alla soglia del rango, se all'opera mancano botteghe si costruisce quella che costa meno appena si
  // può, e intanto si risparmia per lei (niente altre spese), così il rango non aspetta anni (il facile e la svista del
  // cantiere no)
  // riserva del livello: il medio prudente, il difficile quanto basta per il grano dell'anno prossimo
  const riserva = level === 'medio' ? 2000 + owed : Math.max(800, (p.acri * 75 * 0.5 * 35) / 1000) + owed;
  reclutaDelBot(c, level, riserva);
  const risparmia = level !== 'facile' && c.svista !== 'cantiere' && bottegaPerOpera(g, riserva, buy, log);
  // il mercante vuole granai capaci di un raccolto abbondante intero
  if (!risparmia && level !== 'facile' && p.strategia === 'mercante' && p.granai !== undefined) {
    while (granaryCapacity(p) < p.acri * 75 && canInvest(p, 'granaio').ok && p.scudi - COSTS.granaio >= 1000 && buy('granaio'));
  }

  if (risparmia) {
    // si risparmia per la bottega (o le mura) dell'opera
  } else if (level === 'facile') {
    for (let i = 0; i < 4; i++) {
      const k = kinds[Math.floor(rnd() * kinds.length)];
      if (rnd() < 0.5 && canInvest(p, k).ok && p.scudi - COSTS[k] >= owed) buy(k);
    }
  } else if (level === 'medio' && c.svista === 'cantiere') {
    // svista: o non costruisce nulla, o spende tutto in pietre che non rendono (palazzo e terre)
    if (rnd() < 0.5) {
      while (canInvest(p, 'palazzo').ok && p.scudi >= COSTS.palazzo + owed && buy('palazzo'));
      while (canInvest(p, 'terre').ok && p.scudi >= COSTS.terre + owed && buy('terre'));
    }
  } else if (level === 'medio') {
    // prudente: tiene una riserva e spesso rimanda
    const reserve = riserva;
    for (let i = 0; i < 6; i++) {
      // con il palazzo reale il palazzo serve per il trono: lo considera come gli altri beni
      const options = kinds.filter(k => (k !== 'palazzo' || reale) && canInvest(p, k).ok && p.scudi - COSTS[k] >= reserve);
      if (!options.length || rnd() < 0.4) break;
      buy(options[Math.floor(rnd() * options.length)]);
    }
  } else {
    // nessun debito; si tiene una riserva per comprare il grano dell'anno prossimo
    const reserve = riserva;
    for (let i = 0; i < 40; i++) {
      const can = (k: InvestmentKind) => canInvest(p, k).ok && p.scudi - COSTS[k] >= reserve;
      let pick: InvestmentKind | null = null;
      // palazzo reale: da duca in su completa il palazzo, che serve per il trono e attira servi
      if (reale && wealthIndex(p) > soglieRango(g.state.options)[1] && can('palazzo')) pick = 'palazzo';
      else if (p.rateCommerzio > 0 || p.mercato > 1) {
        const perM = marketYield(p) / COSTS.mercato;
        const perO = opificioYield(p) / COSTS.opificio;
        const order: InvestmentKind[] = perM >= perO ? ['mercato', 'opificio'] : ['opificio', 'mercato'];
        pick = order.find(can) ?? null;
      } else if (can('mercato')) {
        pick = 'mercato';
      }
      if (!pick && can('terre')) pick = 'terre';
      if (!pick && p.scudi > 60000 && can('palazzo')) pick = 'palazzo';
      if (!pick) break;
      buy(pick);
    }
  }
  // gli uomini chiesti dai borghi: partono i servi rimasti senza lavoro, se la paga vale più di quel che rendono in città
  // (il facile ci pensa una volta su due, e non fa conti); chi ha arruolato soldati non ne ha più da mandare
  if (g.state.scalars.borghi && (level !== 'facile' || rnd() < 0.5)) {
    const rende = p.servi > 0 ? Math.max(0, p.credito - p.vassalli) / p.servi : 0;
    const richieste = (p.borghi ?? []).map((_, i) => ({ i, c: g.uominiPerBorgo(i) })).filter(x => x.c && (level === 'facile' || x.c.paga > rende));
    let mandati = 0;
    for (const { i } of richieste.sort((a, b) => b.c!.paga - a.c!.paga)) {
      const k = g.uominiPerBorgo(i)?.max ?? 0;
      if (k > 0 && g.mandaUomini(i, k).ok) mandati += k;
    }
    if (mandati) log.push(`manda ${mandati} uomini a lavorare nei borghi`);
  }
  const parts = [
    built.terre ? `${built.terre * 25} acri` : '',
    built.mercato ? `${built.mercato} ${built.mercato === 1 ? 'mercato' : 'mercati'}` : '',
    built.opificio ? `${built.opificio} ${built.opificio === 1 ? 'opificio' : 'opifici'}` : '',
    built.palazzo ? `${built.palazzo} ${built.palazzo === 1 ? 'piano' : 'piani'} di palazzo` : '',
    built.granaio ? `${built.granaio} ${built.granaio === 1 ? 'granaio' : 'granai'}` : '',
  ].filter(Boolean);
  log.push(parts.length ? `costruisce ${parts.join(', ')}` : 'non costruisce nulla');
}

/**
 * Gioca l'intero anno del signore corrente (che deve essere un bot) fino a
 * "proximus" compreso. Ritorna il diario delle decisioni.
 */
/**
 * Impresa temeraria: una possibilità su due di uscire dalla partita. Il
 * difficile non rischia mai; il medio solo nei debiti o all'ultimo anno
 * della carta, e non sempre; il facile si lascia tentare.
 */
function wantsImpresa(g: Game, level: BotLevel, rnd: () => number): boolean {
  const p = g.player;
  if (level === 'difficile') return false;
  if (level === 'facile') return rnd() < 0.3;
  const last = p.impresa !== undefined && g.state.q === scadenza(p.impresa);
  return (p.scudi < 0 || last) && rnd() < 0.5;
}

/** Dinastia: il signore è morto; l'erede resta o si trasferisce, poi comincia il suo primo anno. Negli altri casi non fa niente. */
export function botSuccessione(g: Game): void {
  if (g.state.phase.kind !== 'successione') return;
  const s = g.state.phase.s, p = g.player;
  if (s.trasferibile && p.bot !== 'facile') {
    // si trasferisce se la parte dei fratelli vale più di ciò che resterebbe a loro nella città
    const parte = s.eredita.scudi + s.eredita.grano * Math.max(1, g.state.scalars.prezzo) / 1000;
    const citta = (p.mercato - 1) * COSTS.mercato + (p.opificio - 1) * COSTS.opificio + p.palazzo * COSTS.palazzo + Math.max(0, p.acri - 500) * 20;
    if (parte > citta * 1.2) g.trasferisciErede(s.trasferibile[0]);
  }
  // Dinastia a vocazioni: l'erede di una casata rimasta indietro può provare l'altra strada
  const voc = g.rules?.botVocazioneErede?.(g);
  if (voc) g.scegliVocazione(voc);
  g.continueAfterSuccessione();
}

export function playBotTurn(g: Game): BotTurnReport {
  const level = g.player.bot;
  if (!level) throw new Error('il giocatore di turno non è guidato dal computer');
  botSuccessione(g);
  const me = g.player;
  botPersonaggio(g, level);
  // un complice ha parlato: si paga, o il signore finisce in ceppi e il turno passa
  if (g.state.phase.kind === 'impresa') {
    g.continueAfterImpresa();
    if (me.arrestato !== undefined) return { log: ['un complice parla: arrestato'] };
  }
  // arrestato all'inizio del turno per una carta di un'espansione
  if (g.state.phase.kind === 'arresto') {
    g.continueAfterArrest();
    return { log: ['arrestato'] };
  }
  if (g.state.phase.kind === 'fatto') fatto(g, level, decisionRng(g));
  if (g.state.phase.kind !== 'commercio') throw new Error('il turno del computer deve iniziare dalla delibera');
  const rng = decisionRng(g);
  const c: Ctx = { g, rnd: () => rng.next(), log: [] };
  if (g.canUseImpresa() && wantsImpresa(g, level, c.rnd)) {
    g.useImpresa();
    const ph = g.state.phase as Phase;
    if (ph.kind === 'impresa') c.log.push(`impresa ${ph.id}: ${ph.esito === 'riuscita' ? `+${n(ph.amount)} scudi` : 'arrestato'}`);
    g.continueAfterImpresa();
    if (me.arrestato !== undefined) return { log: c.log };
  }
  if (level === 'medio' && rng.next() < MEDIO_SVISTA) {
    c.svista = SVISTE[Math.floor(rng.next() * SVISTE.length)];
    c.log.push(`svista dell'anno: ${c.svista}`);
  }
  trade(c, level);
  event(c, level);
  taxes(c, level);
  botFelloni(g, level);
  invest(c, level);
  g.nextYear();
  return { log: c.log, event: c.event };
}

/**
 * Il bot e le città vicine: paga il tributo se costa poco (meno di un decimo del tesoro) o se rifiutando perderebbe il borgo;
 * manda l'aiuto chiesto se può (il facile mai); minaccia chi può sottomettere (non il facile); fa il patto con le amiche se
 * costa meno di un quinto del tesoro (il difficile con quelle che mandano uomini, gli altri con tutte).
 */
function cittaDelBot(g: Game, level: BotLevel, log: string[]): void {
  const p = g.player, q = g.state.q, forza = g.forzaSignore();
  // la fama d'armi (src/domain/fama.ts): con fama bassa il bot si difende più volentieri e manda più volentieri l'aiuto
  const spinta = level === 'facile' ? 0 : spintaFama(g), fama = famaOf(p);
  // la carta del regno "il dominio del cerchio": ogni guerra persa con una città costa la penale; il patto vale più degli scudi
  const cerchio = p.regno?.carta?.id === 'cerchio';
  (p.vicine ?? []).forEach((v, j) => {
    const d = datiVicina(p, j), r = v.richiesta;
    if (r?.q === q) {
      const resiste = r.tipo === 'tributo' && spinta > 0 && chanceDifesa(p, j, forza) >= 0.4 - FAMA_BOT.difesa;
      let si = r.tipo === 'tributo' ? !resiste && (r.qty * 10 <= p.scudi || ((v.rifiuti ?? 0) >= 1 && r.qty * 3 <= p.scudi))
        : level !== 'facile' && (r.tipo === 'uomini' || r.qty * (spinta > 0 ? 2 : 3) <= Math.max(0, p.grano - g.state.scalars.domanda));
      // nella guerra fra le città sta con la mercantile assalita, che gli tiene aperti i mercati
      if (r.controCitta !== undefined && p.guerraVicine?.q === q && j !== p.guerraVicine.dif) si = false;
      if (cerchio && r.tipo === 'tributo' && r.qty <= p.scudi) si = true;
      // rifiutato il tributo si difende, se se la sente (il facile lascia saccheggiare)
      const lotta = !si && r.tipo === 'tributo' && level !== 'facile' && chanceDifesa(p, j, forza) >= (cerchio ? 0.8 : 0.4 - (spinta > 0 ? FAMA_BOT.difesa : 0));
      const e = g.rispondiCitta(j, si, lotta ? {} : undefined);
      if (e.ok) log.push(`${si ? 'accoglie' : 'respinge'} la richiesta di ${d.nome}${lotta ? ' e si difende' : ''}`);
    }
    // la guerra giusta (src/domain/vicine.ts, GUERRA), quando è probabile vincerla
    const attacco = g.attaccoSignore();
    if (level !== 'facile' && casusDi(v, q) && !perchéNoGuerra(p, j, q, attacco) && chanceGuerra(p, j, attacco) >= (cerchio ? 0.85 : 0.65) && g.guerraCitta(j).ok) log.push(`muove guerra a ${d.nome}`);
    if (level !== 'facile' && !perchéNonSottomessa(p, j, forza) && g.sottomettiCitta(j).ok) log.push(`sottomette ${d.nome}`);
    // il difficile fa il patto con la mercantile solo se lo paga lei: quando ha fama da protettore
    const protettore = g.state.options.contado && fama >= FAMA.mercantile.protettore;
    if (!perchéNoPatto(p, j) && (cerchio || (costoPatto(p, j) * 5 <= p.scudi && (level !== 'difficile' || d.vocazione !== 'mercantile' || protettore))) && g.pattoCitta(j).ok) log.push(`stringe un patto con ${d.nome}`);
  });
}
