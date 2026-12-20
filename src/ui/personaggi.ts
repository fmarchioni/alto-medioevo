/**
 * I personaggi (src/domain/personaggi.ts): la pagina della scelta, coi due busti animati, il riquadro nella colonna di lato, il
 * furto di Gennarone e le frasi del giornale. Solo presentazione.
 */
import { NOME_PERSONAGGIO, PERSONAGGI, PERSONAGGIO_DEL_FEUDO, prigioniero, type PersonaggioId } from '../domain/personaggi';
import { FEUDI } from '../domain/rank';
import { SEMINA } from '../domain/semina';
import type { EsitoFurto, Game } from '../domain/turn';
import type { ChronicleFact, Options, Player } from '../domain/types';
import { DOPPIO_GIOCO } from '../expansions/spade-castelli/carte';
import { COMPLICE_CHANCE, IMPRESA_SUCCESSO } from '../domain/imprese';
import { scenaFigure } from './investiture';
import type { Notice } from './notice';

const n = (v: number) => Math.abs(Math.floor(v)).toLocaleString('it-IT');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pct = (v: number) => `${Math.round(v * 100)}%`;
const C = PERSONAGGI;
const una = (v: number) => (v === 0.5 ? 'la metà' : `il ${pct(v)}`);

interface Testo {
  /** larghezza e altezza del busto, in pixel */
  wh: [number, number];
  /** l'animazione va e torna (altrimenti il giro ricomincia da capo) */
  torna?: true;
  mestiere: string;
  battuta: string;
  /** che cosa fa, coi numeri della taratura; `guerra`: in gioco ci sono i soldati */
  effetto: (p: Player, o: Options, guerra: boolean) => string;
}

const TESTI: Record<PersonaggioId, Testo> = {
  bertoldo: {
    wh: [261, 216], torna: true, mestiere: 'mulattiere delle Alpi', battuta: 'Ho portato semente buona da sei valichi, e i muli non si sono lamentati. Quasi.',
    effetto: () => `La vostra semina rende il <b>${pct(C.bertoldo.raccolto)} in più</b>, qualunque cosa seminiate.`,
  },
  ambrogio: {
    wh: [249, 216], torna: true, mestiere: 'mercante del gran mercato', battuta: 'Cento mani ho: novantanove per contare, una per stringere la vostra.',
    effetto: p => `Vendete il grano al <b>${pct(C.ambrogio.vendita)} in più</b> del prezzo, per le prime ${n(p.acri * C.ambrogio.perAcro)} misure di ogni anno (${C.ambrogio.perAcro} per acro).`,
  },
  macinone: {
    wh: [274, 211], torna: true, mestiere: "mugnaio dell'Adige", battuta: 'Il mulino gira, la farina cade, e il signore incassa. È fisica.',
    effetto: () => `La gabella della macina rende il <b>${pct(C.macinone.macina)} in più</b>, senza che il popolo paghi di più.`,
  },
  zappaterra: {
    wh: [223, 208], torna: true, mestiere: 'monaco bonificatore', battuta: 'Ho fatto crescere le rape nella palude. Il miracolo è che poi le hanno mangiate.',
    effetto: () => `La terra seminata ogni anno si stanca molto meno: rende il <b>${pct(1 - (1 - SEMINA.terra[1]) * (1 - C.zappaterra.riposo))}</b> e poi il <b>${pct(1 - (1 - SEMINA.terra[2]) * (1 - C.zappaterra.riposo))}</b>, invece del ${pct(SEMINA.terra[1])} e del ${pct(SEMINA.terra[2])}.`,
  },
  abbondanzio: {
    wh: [269, 210], mestiere: 'dispensiere del papa', battuta: 'Il Santo Padre non vuole che la gente digiuni. E nemmeno io.',
    effetto: () => `Ogni anno il papa manda ai vostri borghi <b>${pct(C.abbondanzio.quota)}</b> del grano che chiedono: vale come un vostro dono.`,
  },
  malocchia: {
    wh: [338, 221], torna: true, mestiere: 'strega del noce', battuta: 'Lo so già che cosa sceglierete. Ma fate pure finta di pensarci.',
    effetto: () => `Il presagio dell'annata è giusto <b>${Math.round(C.malocchia.giusto * 10)} volte su 10</b> invece di ${Math.round(SEMINA.presagio * 10)}, e ogni ${C.malocchia.scongiuro} anni scaccia un imprevisto cattivo.`,
  },
  gennarone: {
    wh: [243, 208], mestiere: 'ladro galantuomo', battuta: 'Rubare? Io sposto il grano dove sta meglio.',
    effetto: () => `Una volta l'anno, se volete, <b>ruba il grano</b> a un borgo di un altro signore. Lo prendono ${pct(C.gennarone.scoperto)} delle volte, ${pct(C.gennarone.vicino)} se ha già rubato in un borgo vicino, ${pct(C.gennarone.stesso)} se ha già rubato proprio lì: non se lo dimenticano mai. Preso, il grano torna al borgo e lui si fa ${C.gennarone.pena} anni di prigione. Può uscirne prima se evade, o con ${C.gennarone.cauzione} scudi di cauzione.`,
  },
  centovele: {
    wh: [226, 215], torna: true, mestiere: 'capitano delle navi del grano', battuta: 'Novantanove vele le ho perse in tempesta. Con questa arriviamo comunque primi.',
    effetto: p => `Comprate il grano al <b>${pct(C.centovele.sconto)} in meno</b>, per le prime ${n(p.acri * C.centovele.perAcro)} misure di ogni anno (${C.centovele.perAcro} per acro).`,
  },
  zampillo: {
    wh: [265, 226], mestiere: "ingegnere dell'emiro", battuta: 'Datemi una brocca e un pendio, e vi irrigo la Sicilia.',
    effetto: () => `Nelle carestie i campi che seminate rendono ${C.zampillo.media === 1 ? "come in un'annata media" : `di più: recuperano il <b>${pct(C.zampillo.media)}</b> di quel che manca a un'annata media`}.`,
  },
  orlando: {
    wh: [294, 221], torna: true, mestiere: 'paladino in pensione', battuta: 'La montagna ha cominciato. Io ho solo finito.',
    effetto: (_p, _o, guerra) => (guerra ? `Quando difendono la città, i vostri soldati valgono il <b>${pct(C.orlando.difesa)} in più</b>. Contro le orde vale per tutta la difesa.` : `Contro le orde che assalgono la città la vostra difesa vale il <b>${pct(C.orlando.difesa)} in più</b>.`),
  },
  lusinga: {
    wh: [280, 206], mestiere: 'amica di tutti i consiglieri', battuta: "Ser Lapo? Un tesoro d'uomo. Mi deve ancora un favore. Due.",
    effetto: () => `Consiglieri e sensali vi costano <b>${C.lusinga.sconto === 0.5 ? 'la metà' : `il ${pct(C.lusinga.sconto)} in meno`}</b>.`,
  },
  nessuno: {
    wh: [279, 204], torna: true, mestiere: 'non si sa', battuta: 'Io qui non ci sono mai stato. E voi non mi avete visto.',
    effetto: (_p, o, guerra) => [
      C.nessuno.traffici ? `I suoi traffici rendono ogni anno <b>${n(C.nessuno.traffici * 1000)} scudi ogni mille servi</b>.` : '',
      o.imprese ? `Nelle imprese temerarie rischiate l'arresto <b>${pct(C.nessuno.arresto)}</b> delle volte invece del ${pct(1 - IMPRESA_SUCCESSO)}, e i complici parlano ${pct(C.nessuno.complice)} l'anno invece del ${pct(COMPLICE_CHANCE)}.` : '',
      guerra ? `Il traditore che apre le porte fa il doppio gioco ${pct(C.nessuno.doppio)} delle volte invece del ${pct(DOPPIO_GIOCO)}.` : '',
    ].filter(Boolean).join(' '),
  },
  cerotto: {
    wh: [230, 209], torna: true, mestiere: 'frate medico', battuta: "Un impacco d'ortica, due Ave Maria, e chi guarisce ringrazi l'ortica.",
    effetto: () => `La peste fa <b>${una(C.cerotto.morti)} dei morti</b>, e ogni anno il popolo cresce dell'<b>${(C.cerotto.nati * 100).toLocaleString('it-IT')}%</b> in più.`,
  },
  peppone: {
    wh: [289, 212], torna: true, mestiere: 'oste e capopopolo', battuta: "Calma, calma! Prima si mangia, poi si protesta. E dopo mangiato chi si alza?",
    effetto: () => `Le rivolte scoppiano <b>${una(C.peppone.rivolte)} delle volte</b> e fanno <b>${una(C.peppone.danni)} dei danni</b>.${C.peppone.gabelle ? ` Bevere e macina pesano sul popolo il <b>${pct(C.peppone.gabelle)} in meno</b>.` : ''}`,
  },
  baldassarre: {
    wh: [242, 212], torna: true, mestiere: 'sensale di tutti i mercanti', battuta: 'Una stretta di mano, e il prezzo è quello. Il dito me lo ridate dopo.',
    effetto: () => `I mercanti non rincarano mai il grano, non chiudono i mercati e non se ne vanno. E il commerzio pesa sulla loro fiducia il <b>${pct(C.baldassarre.commerzio)} in meno</b>.`,
  },
  gattone: {
    wh: [248, 211], torna: true, mestiere: 'guardiano dei granai', battuta: 'Trentadue gatti, zero topi. I conti li tengo io.',
    effetto: () => `I vostri granai tengono il <b>${pct(C.gattone.capienza)} in più</b>, e i topi non mangiano più niente.`,
  },
  spoletta: {
    wh: [256, 214], torna: true, mestiere: 'maestra tessitrice', battuta: 'Il filo giusto tiene insieme una veste. E pure un feudo.',
    effetto: () => `I vostri opifici rendono il <b>${pct(C.spoletta.opifici)} in più</b>.`,
  },
  calcinaccio: {
    wh: [264, 214], torna: true, mestiere: 'capomastro', battuta: 'Dritto? È dritto. È il terreno che pende.',
    effetto: () => `Ogni piano di palazzo e ogni granaio vi costano il <b>${pct(C.calcinaccio.sconto)} in meno</b>.`,
  },
  usuraio: {
    wh: [240, 216], torna: true, mestiere: 'banchiere', battuta: 'Firmate qui. E qui. La parte piccola la leggiamo insieme l\'anno prossimo.',
    effetto: () => `L'usura che pagano gli altri signori <b>finisce tutta nelle vostre casse</b>. Sui vostri debiti pagate sempre il <b>${C.usuraio.tasso}%</b>, in guerra come in carestia. E ogni anno, con le gabelle, vi porta gli interessi dei suoi prestiti: <b>l'usura dell'anno ${C.usuraio.quota === 0.5 ? 'sulla metà' : `sul ${pct(C.usuraio.quota)}`} della vostra rendita</b>. Più il denaro è caro, più vi rende.`,
  },
  roffredo: {
    wh: [268, 216], torna: true, mestiere: 'fabbro gigantesco', battuta: 'Il ferro l\'ho piegato io. Il prezzo pure.',
    effetto: () => `Le opere che aprono le ere vi costano <b>${C.roffredo.sconto === 0.5 ? 'la metà degli scudi' : `il ${pct(C.roffredo.sconto)} di scudi in meno`}</b>. Il grano resta quello.`,
  },
};

const guerraDi = (g: Game) => !!g.rules?.factionDefense;
export const effettoDi = (g: Game, id: PersonaggioId) => TESTI[id].effetto(g.player, g.state.options, guerraDi(g));

/** Il busto: una striscia di 30 fotogrammi, mossa dal CSS. `fermo`: si anima solo quando ci si passa sopra. */
export function busto(id: PersonaggioId, fermo = false): string {
  const t = TESTI[id];
  return strisciaBusto(id, NOME_PERSONAGGIO[id], [...t.wh, t.torna], fermo);
}
/** La striscia di chiunque abbia un busto in public/sprites/personaggi (anche i felloni). */
export function strisciaBusto(id: string, nome: string, [w, h, torna]: [number, number, torna?: boolean], fermo = false): string {
  return `<span class="busto${fermo ? ' fermo' : ''}${torna ? ' torna' : ''}" role="img" aria-label="${esc(nome)}" style="aspect-ratio:${w}/${h};background-image:url('${import.meta.env.BASE_URL}sprites/personaggi/${id}.webp')"></span>`;
}

/** Il signore umano deve ancora scegliere il personaggio: la pagina viene prima di tutto, anche del fatto del reame (Game.primaDellaDelibera). */
export const deveScegliere = (g: Game) => !!g.player.offerta?.length && !g.player.bot && g.state.phase.kind === 'commercio';

/** La pagina della scelta: i due personaggi, uno accanto all'altro. */
export function renderScelta(g: Game): string {
  const p = g.player, of = p.offerta ?? [], prima = p.personaggio;
  return `<div class="scelta-personaggio"><h2>${prima ? "L'erede sceglie il suo uomo di fiducia" : 'Chi volete al vostro fianco?'}</h2>
    <p>${prima ? `${NOME_PERSONAGGIO[prima]} serviva chi vi ha preceduto.` : 'A corte si presentano in due.'} Potete prenderne <b>uno solo</b>: il suo aiuto vale ogni anno, finché governate.</p>
    <div class="personaggi-scelte">${of.map(id => `<button class="action-card personaggio-card" data-act="personaggio" data-id="${id}">
      ${busto(id)}<span class="card-title">${NOME_PERSONAGGIO[id]}</span><span class="personaggio-mestiere">${TESTI[id].mestiere} · ${PERSONAGGIO_DEL_FEUDO.includes(id as never) ? `di ${FEUDI[p.feudo]}` : 'di passaggio'}</span>
      <span class="personaggio-battuta">«${TESTI[id].battuta}»</span><span class="personaggio-effetto">${effettoDi(g, id)}</span><span class="personaggio-prendi">Scegliete</span></button>`).join('')}</div></div>`;
}

const maiusc = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Il riquadro nella colonna di lato (vuoto senza personaggio). */
export function personaggioAside(g: Game): string {
  const id = g.player.personaggio;
  if (!id || deveScegliere(g)) return '';
  let altro = '';
  if (id === 'gennarone' && prigioniero(g.state, g.player)) {
    const c = prigioniero(g.state, g.player)!;
    return `<section class="imprese personaggio-aside"><div class="personaggio-testa">${inCella(busto(id, true))}<b>${NOME_PERSONAGGIO[id]}</b></div><p>È in carcere a <b>${citta(g, c.signore)}</b>, fino al ${uscita(c)}. Potete pagare la cauzione, o sperare che evada prima.</p><button data-act="cauzioneGennarone" ${chiusa(g) || 'class="primary"'}>${paga()}</button></section>`;
  }
  if (id === 'gennarone') {
    const no = g.bloccoFurto();
    altro = `<button data-act="furtoApri" ${no ? `disabled title="${esc(maiusc(no))}"` : 'class="primary"'}>${g.player.furto === g.state.q ? 'Ha già rubato, quest\'anno' : 'Mandate Gennarone a rubare'}</button>`;
  } else if (id === 'malocchia') {
    const d = (g.player.scongiuro ?? 0) + C.malocchia.scongiuro;
    altro = `<p class="impresa-due">${g.state.q >= d ? 'È pronta a scacciare il prossimo imprevisto cattivo.' : `Potrà scacciare un altro imprevisto dal ${900 + d}.`}</p>`;
  } else if (id === 'ambrogio' || id === 'centovele') altro = `<p class="impresa-due">Quest'anno ancora ${n(g.misureFavore(id === 'ambrogio' ? 'sell' : 'buy'))} misure.</p>`;
  return `<section class="imprese personaggio-aside"><div class="personaggio-testa">${busto(id, true)}<b>${NOME_PERSONAGGIO[id]}</b></div><p>${effettoDi(g, id)}</p>${altro}</section>`;
}

const signore = (g: Game, i: number) => esc(g.state.players[i].name);
const citta = (g: Game, i: number) => FEUDI[g.state.players[i].feudo] ?? '';

/** Il busto dietro le sbarre (le sbarre le disegna il CSS). */
export const inCella = (b: string) => `<span class="in-cella">${b}</span>`;

/** L'anno in cui Gennarone ha scontato la pena (gli anni del gioco partono dal 900). */
const uscita = (c: { q: number }) => 900 + c.q + C.gennarone.pena;

const paga = () => `Pagate la cauzione (${C.gennarone.cauzione} scudi)`;
/** Gli attributi del pulsante spento, col perché ('' se si può). */
const chiusa = (g: Game) => { const no = g.bloccoCauzione(); return no ? `disabled title="${esc(maiusc(no))}"` : ''; };

/** Nel menu della Delibera di chi lo tiene in prigione: Gennarone dietro le sbarre, nella città dove ha rubato. */
export function prigioneCard(g: Game): string {
  const st = g.state;
  return st.players.flatMap((x, j) => {
    const c = j === st.current ? null : prigioniero(st, x);
    return c?.signore === st.current ? [`<div class="prigione">${inCella(busto('gennarone'))}<p><b>Nelle vostre prigioni: ${NOME_PERSONAGGIO.gennarone}</b>, l'uomo di ${esc(x.name)}. Le guardie lo hanno preso a ${esc(c.borgo)} con il grano in spalla: resta dentro fino al ${uscita(c)}. «Io? Passavo di là.»</p></div>`] : [];
  }).join('');
}

/** La carta nel menu della Delibera, quando Gennarone può rubare. */
export const furtoCard = (g: Game): string => {
  const c = prigioniero(g.state, g.player);
  if (c) {
    return `<button class="action-card larga" data-act="cauzioneGennarone" ${chiusa(g)}><span class="card-title">${paga()}</span><span class="card-sub">Gennarone è in carcere a ${citta(g, c.signore)} fino al ${uscita(c)}${g.bloccoCauzione() ? `: ${g.bloccoCauzione()}` : ', se non evade prima. Con la cauzione torna a rubare l\'anno prossimo'}</span></button>`;
  }
  return g.bloccoFurto() ? ''
    : '<button class="action-card larga" data-act="furtoApri"><span class="card-title">Mandate Gennarone</span><span class="card-sub">a rubare grano: una volta l\'anno, se volete</span></button>';
};

/** La pagina del furto, nella Delibera. */
export function renderFurto(g: Game): string {
  const tt = [...g.bersagliLadri()].sort((a, b) => b.qty - a.qty), indietro = '<button data-act="tradeBack" class="ghost">Meglio di no</button>';
  return `<div class="carta-pagina">${tt.length
    ? `<p class="big">Quale granaio svuota? Se lo prendono, il grano torna al borgo e lui va in prigione per ${C.gennarone.pena} anni.</p><table class="ext-table"><thead><tr><th>Borgo</th><th>Signore</th><th>Bottino</th><th>Rischio</th><th></th></tr></thead><tbody>${tt.map(x => `<tr><td><b>${x.nome}</b></td><td>${signore(g, x.signore)}</td><td>${n(x.qty)} misure</td><td${x.noto ? ` class="warn" title="${x.noto === 'stesso' ? 'Ci è già stato: lo conoscono' : 'Ha già rubato in un borgo vicino: la voce è corsa'}"` : ''}>${pct(x.rischio)}${x.noto === 'stesso' ? ' · lo conoscono' : x.noto ? ' · voce sparsa' : ''}</td><td><button data-act="furto" data-signore="${x.signore}" data-borgo="${x.borgo}">Mandate Gennarone</button></td></tr>`).join('')}</tbody></table><div class="btns">${indietro}</div>`
    : `<p>Non ci sono borghi di altri signori da derubare: Gennarone assalirà un convoglio di passaggio.</p><div class="btns">${indietro}<button data-act="furto" class="primary">Mandate Gennarone</button></div>`}</div>`;
}

export function furtoNotice(g: Game, e: EsitoFurto): Notice {
  const q = n(e.qty), dove = e.borgo ? `${e.borgo}, il borgo di ${signore(g, e.vittima!)}` : 'un convoglio di passaggio';
  const testo = !e.scoperto ? `In una notte Gennarone ha svuotato ${dove}: ${q} misure sono nei vostri granai, e nessuno sa chi sia stato.`
    : e.preso ? `Gennarone aveva già in spalla ${q} misure di ${dove} quando le guardie lo hanno preso: il grano è tornato al borgo, e tutti sanno chi serve. Il giudice di ${citta(g, e.vittima!)} non ha avuto dubbi: <b class="warn">${C.gennarone.pena} anni di prigione per furto!</b> Dall'anno prossimo potrete pagare la cauzione di ${C.gennarone.cauzione} scudi, o sperare che evada prima.${e.guerra ? ` <b class="warn">E ${signore(g, e.vittima!)} vi muove guerra: ${n(e.guerra)} soldati sono già in marcia.</b>` : ''}`
    : `Gennarone ha portato ${q} misure da ${dove}. Ma lo hanno riconosciuto, e tutti sanno chi serve. <b class="warn">Per chiudere la faccenda avete pagato ${n(e.scudi ?? 0)} scudi.</b>`;
  const art = !e.scoperto ? 'gennarone-fuga' : e.preso ? 'gennarone-arrestato' : 'contrabbando';
  return { title: e.preso ? 'Gennarone è in catene' : e.scoperto ? 'Gennarone è stato visto' : 'Una notte senza luna', body: scenaFigure({ art, caption: NOME_PERSONAGGIO.gennarone }, testo), html: true, musica: e.scoperto ? 'scongiuro' : 'intrigo' };
}

/** Pagata la cauzione. */
export const cauzioneNotice = (g: Game, j: number): Notice => ({
  title: 'Gennarone è libero',
  body: scenaFigure({ art: 'gennarone-fuga', caption: NOME_PERSONAGGIO.gennarone }, `Avete pagato ${C.gennarone.cauzione} scudi, e le prigioni di ${citta(g, j)} si sono aperte. Per un anno lo terranno d'occhio: <b>ruberà di nuovo l'anno prossimo</b>.`),
  html: true, musica: 'intrigo',
});

/** Le notizie del personaggio a inizio anno, sopra il menu della Delibera. */
export function notiziePersonaggio(g: Game): string[] {
  const x = g.state.scalars.personaggio, r: string[] = [];
  if (x?.papa) r.push(`<b>${NOME_PERSONAGGIO.abbondanzio}</b> ha portato ai vostri borghi <b>${n(x.papa)}</b> misure di grano del papa${x.gente ? `: ${n(x.gente)} persone vengono a servirvi` : ''}.`);
  if (x?.traffici) r.push(`<b>${NOME_PERSONAGGIO.nessuno}</b> ha lasciato sul tavolo <b>${n(x.traffici)}</b> scudi. Meglio non chiedere.`);
  if (x?.usura?.length) r.push(`<b>${NOME_PERSONAGGIO.usuraio}</b> ha riscosso <b>${n(x.usura.reduce((a, u) => a + u.scudi, 0))}</b> scudi di usura: ${x.usura.map(u => `${n(u.scudi)} da ${signore(g, u.da)}`).join(', ')}.`);
  if (typeof x?.evaso === 'number') r.push(`<b>${NOME_PERSONAGGIO.gennarone}</b> è evaso dal carcere di ${citta(g, x.evaso)}: è di nuovo al vostro servizio.`);
  if (x?.scacciato) r.push(`<b>${NOME_PERSONAGGIO.malocchia}</b> ha scacciato un imprevisto: <b>${esc(x.scacciato)}</b>.`);
  return r;
}

/** Le righe per il giornale; `nome`: il nome di un signore. Il furto non scoperto resta un mistero (''). */
export function furtoSentence(f: Extract<ChronicleFact, { t: 'furto' }>, nome: (i: number) => string): string {
  if (!f.scoperto) return '';
  if (f.preso) return `Mandò Gennarone Manolesta a rubare il grano di ${f.borgo}, il borgo di ${nome(f.vittima!)}, ma le guardie lo presero col sacco in spalla e lo chiusero in prigione${f.guerra ? ': fu guerra.' : f.scudi ? `; e dovette pagare ${n(f.scudi)} scudi.` : '.'}`;
  return `Mandò Gennarone Manolesta a rubare ${n(f.qty)} misure di grano ${f.borgo ? `a ${f.borgo}, il borgo di ${nome(f.vittima!)},` : 'a un convoglio,'} ma lo riconobbero${f.guerra ? ': fu guerra.' : `, e dovette pagare ${n(f.scudi ?? 0)} scudi.`}`;
}
export const personaggioSentence = (f: Extract<ChronicleFact, { t: 'personaggio' }>, nome: (i: number) => string = () => 'un signore') =>
  f.k === 'scelto' ? `Prese al suo servizio ${NOME_PERSONAGGIO[f.id]}, ${TESTI[f.id].mestiere}.`
  : f.k === 'liberato' ? `Pagò ${n(f.scudi ?? 0)} scudi per far uscire Gennarone Manolesta dalle prigioni di ${nome(f.signore ?? 0)}.`
  : f.k === 'evaso' ? `Gennarone Manolesta evase dalle prigioni di ${nome(f.signore ?? 0)}.`
  : f.k === 'evasioneFallita' ? `Spese ${n(f.scudi ?? 0)} scudi per liberare Gennarone Manolesta dalle prigioni di ${nome(f.signore ?? 0)}, ma le sbarre tennero.`
  : `${NOME_PERSONAGGIO[f.id]} gli risparmiò un guaio: ${(f.evento ?? 'un imprevisto').toLowerCase()}.`;
/** Il titolo della notizia del personaggio nel giornale. */
export const personaggioTitolo = (f: Extract<ChronicleFact, { t: 'personaggio' }>) =>
  f.k === 'scelto' ? NOME_PERSONAGGIO[f.id] : f.k === 'liberato' ? 'La cauzione di Gennarone' : f.k === 'evaso' ? 'La fuga di Gennarone' : f.k === 'evasioneFallita' ? 'Gennarone resta in catene' : 'Lo scongiuro di Zia Malocchia';
