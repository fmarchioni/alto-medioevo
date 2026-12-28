/**
 * I felloni (src/domain/felloni.ts): la pagina privata dei dispendimenti, col proprio fellone e il taccuino, e le frasi della disgrazia e
 * delle cronache. Solo presentazione. La pagina si apre solo a mano: fuori di lì non si vede niente di segreto.
 */
import {
  ancoraFelloni, avvistato, bloccoBargello, bloccoGendarmi, bloccoVendita, bloccoVittima, chiave, cittaEsclusa, confessata, costoBargello, escluso, rischioAccordo, FELLONI, FELLONI_ID, felloneDi, senzaFino,
  luoghiDi, NOME_FELLONE, nomeLuogo, posti, speseLegali, type Avviso, type EsitoAccusa, type EsitoColpo, type Esclusione, type FelloneId, type Luogo, type Nota, type NotiziaFellone, type Ostacolo, type Risposta, type Tipo, vociSu,
} from '../domain/felloni';
import { contractLine } from '../expansions/vie-mercanti/fiera-view';
import { pesteCitta } from '../domain/borghi';
import { FEUDI } from '../domain/rank';
import type { Game } from '../domain/turn';
import { illustrationUrl } from './citta/assets';
import { illustrated } from './comics';
import type { Tono } from './cronista';
import type { Notice } from './notice';
import { strisciaBusto } from './personaggi';
import { dispatchScrolls } from './scrolls';
import { menuBuildCard } from './trade';

const n = (v: number) => Math.abs(Math.floor(v)).toLocaleString('it-IT');
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const maiusc = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const spento = (no: string | null) => (no ? `disabled title="${esc(maiusc(no))}"` : '');
const anno = (q: number) => 900 + q;

/** Che cosa fa, e chi giura di averlo visto. */
const TESTI: Record<FelloneId, { mestiere: string; visto: string; battuta: string; danno: string }> = {
  tizzone: { mestiere: 'appicca incendi', visto: 'con le mani nere di pece', battuta: 'Fa freschetto, qui. Ci penso io.', danno: 'un <b>incendio</b>' },
  baldaccio: { mestiere: 'spaccia monete false ai mercati, e porta a casa quelle buone', visto: 'al mercato, e le sue monete galleggiavano', battuta: 'Oro purissimo, parola mia. Non mordetelo, però.', danno: '<b>monete false</b>: una parte della rendita dei suoi mercati passa a voi' },
  chiusa: { mestiere: 'apre gli argini', visto: "sull'argine, con una pala in spalla", battuta: "L'acqua vuole scendere. Io le apro la porta.", danno: "un'<b>alluvione</b>" },
  sgraffigna: { mestiere: 'corrompe i ciambellani', visto: 'a cena col ciambellano, e pagava il conto', battuta: 'Ogni uomo ha un prezzo. Di solito, una cena.', danno: 'un <b>ciambellano ladro</b>, che scappa col tesoro' },
  sabotto: { mestiere: 'guasta i mulini', visto: 'vicino alla ruota del mulino, con una sega sotto il mantello', battuta: 'Io? Passavo di qui. La sega è di mio cugino.', danno: 'un <b>mulino guasto</b>' },
  arringo: { mestiere: 'solleva le rivolte', visto: 'in piazza, in piedi su una botte', battuta: 'Datemi una botte e vi sollevo una città!', danno: 'una <b>rivolta</b>, se il popolo è scontento' },
};

/** Larghezza e altezza del busto animato (tools/personaggi.py, foglio felloni; Sabotto da tools/personaggio-solo.py); `torna`: l'animazione va e torna. */
const BUSTI: Record<FelloneId, [number, number, torna?: boolean]> = {
  tizzone: [189, 217, true], baldaccio: [196, 220], chiusa: [204, 216], sgraffigna: [235, 214], sabotto: [180, 230], arringo: [240, 238],
};
export const bustoFellone = (id: FelloneId) => strisciaBusto(id, NOME_FELLONE[id], BUSTI[id]);

// ---------------------------------------------------------------- la disgrazia

/** Il dipinto del colpo (public/sprites/fatti): in ognuno il fellone si intravede. */
export const ARTE_COLPO: Record<FelloneId, string> = {
  tizzone: 'fellone-tizzone', baldaccio: 'fellone-baldaccio', chiusa: 'fellone-chiusa', sgraffigna: 'fellone-sgraffigna', sabotto: 'fellone-sabotto', arringo: 'fellone-arringo',
};

/** Il dipinto dell'arresto (public/sprites/fatti). */
export const ARTE_PRESO: Record<FelloneId, string> = {
  tizzone: 'preso-tizzone', baldaccio: 'preso-baldaccio', chiusa: 'preso-chiusa', sgraffigna: 'preso-sgraffigna', sabotto: 'preso-sabotto', arringo: 'preso-arringo',
};

/** La nota nel messaggio della disgrazia. */
export const vistoDa = (id: FelloneId) => `C'è chi giura di aver visto <b>${NOME_FELLONE[id]}</b> ${TESTI[id].visto}…`;

/** La didascalia dell'esito: i danni, quanto si è salvato nella città, e la taglia. */
export function colpoCaption(c: EsitoColpo, clic: { spenti?: number; presi?: number; riusciti?: number; preso?: boolean }, nome: (i: number) => string = () => 'un signore'): string {
  const rotto = c.rotto ? ` <b>E avete scoperto chi lo mandava: ${esc(nome(c.rotto.da))}. ${c.rotto.alleanza ? "L'alleanza" : 'La pace'} è rotta.</b>` : '';
  const perdite = [c.scudi ? `${n(c.scudi)} scudi` : '', c.grano ? `${n(c.grano)} misure di grano` : '', c.servi ? `${n(c.servi)} villici` : ''].filter(Boolean);
  const danni = perdite.length > 1 ? `${perdite.slice(0, -1).join(', ')} e ${perdite[perdite.length - 1]}` : perdite[0] ?? 'solo lo spavento';
  if (c.fellone === 'baldaccio') {
    return `${bustoFellone(c.fellone)}${c.scudi ? `Con la gabella al <b>${c.gabella}%</b>, i mercanti hanno preso le sue monete senza guardarle troppo. Dalla rendita dei mercati mancano <b>${n(c.scudi)} scudi</b>, e sono finiti in tasca a qualcuno.` : 'Con una gabella così bassa i mercanti hanno guardato bene ogni moneta: non manca niente.'} ${vistoDa(c.fellone)} La sua taglia è ora di <b>${n(c.taglia)} scudi</b>.${rotto}`;
  }
  const k = clic.spenti ?? clic.presi ?? clic.riusciti, salvo = clic.preso || (k ?? 0) > 0;
  return `${bustoFellone(c.fellone)}${salvo ? 'Per fortuna la vostra gente è accorsa in tempo. ' : ''}${({
    tizzone: 'Ricostruire costa', chiusa: "L'acqua si è portata via", sgraffigna: clic.preso ? 'Il ciambellano è preso, ma mancano' : 'Il ciambellano è fuggito con',
    sabotto: 'Rifare la ruota del mulino costa', arringo: 'La rivolta costa',
  } satisfies Record<Exclude<FelloneId, 'baldaccio'>, string>)[c.fellone]} <b>${danni}</b>. ${vistoDa(c.fellone)} La sua taglia è ora di <b>${n(c.taglia)} scudi</b>.${rotto}`;
}

/** Al mulino non c'è niente da cliccare: il testo della vignetta. */
export const VOCE_SABOTTO = { sound: 'CRAC!', text: 'La ruota del mulino si spezza nella notte. I carpentieri trovano il perno segato a metà: non è stato il tempo.' };

// ---------------------------------------------------------------- le cronache

const VITA = 'Era la seconda volta che finiva in catene: il re lo ha condannato a vita.';

/** `regno`: la notizia non è di nessun signore, e il giornale non ne deve nominare uno (sarebbe quello sbagliato). */
export function felloneNotizia(f: NotiziaFellone, citta: string, padrone: string): { titolo: string; testo: string; tono: Tono; art?: string; regno?: true } {
  const chi = NOME_FELLONE[f.id];
  switch (f.k) {
    case 'colpo': return {
      titolo: `${chi} ha colpito ${citta}`, tono: 'sciagura',
      testo: `${{ tizzone: 'Un incendio divampò nella notte', baldaccio: 'Al mercato girarono monete false, e quelle buone presero il volo', chiusa: "Il fiume ruppe l'argine", sgraffigna: 'Il ciambellano tradì il suo signore', sabotto: 'La ruota del mulino si spezzò', arringo: 'Il popolo corse ai granai' }[f.id]}, con un danno di ${n(f.scudi)} scudi; e ci fu chi giurò di aver visto ${chi}. La taglia salì a ${n(f.taglia)} scudi.`,
      art: ARTE_COLPO[f.id],
    };
    case 'preso': return { titolo: f.vita ? `${chi} in prigione a vita` : `${chi} in catene`, tono: f.vita ? 'ergastolo' : 'cattura', art: ARTE_PRESO[f.id], testo: `I suoi gendarmi presero ${chi} ${f.tana ? `a ${nomeLuogo(f.tana)}` : 'nella tana'}, e la taglia di ${n(f.scudi)} scudi fu sua. Si seppe così chi lo mandava: ${padrone}.${f.vita ? ' Era la seconda volta che finiva in catene, e il re lo condannò a vita.' : ''}` };
    case 'mancato': return { titolo: `${chi} la fa franca`, tono: 'ricerca', testo: `I suoi gendarmi cercarono ${chi} nel posto sbagliato, e dovette pagare ${n(f.scudi)} scudi per il disturbo.` };
    case 'trattativa': return { titolo: 'Voci alla corte del re', tono: 'trattativa', regno: true, testo: `Si mormorò che qualcuno trattasse col re per la testa di ${chi}.` };
    case 'venduto': return { titolo: f.vita ? `${chi} in prigione a vita` : `Il re ha ${chi}`, tono: f.vita ? 'ergastolo' : 'cattura', regno: true, art: ARTE_PRESO[f.id], testo: `Gli uomini del re presero ${chi}, venduto dal suo stesso padrone per ${n(f.scudi)} scudi. Il nome del venditore non si seppe mai.${f.vita ? ' Era la seconda volta che finiva in catene, e il re lo condannò a vita.' : ''}` };
    case 'evaso': return { titolo: `${chi} è evaso`, tono: 'evasione', regno: true, testo: `${chi} scappò dalle prigioni del re, e qualcuno gli diede di nuovo un tetto.` };
  }
}

// ---------------------------------------------------------------- i dispendimenti

/** Dal primo anno in cui i felloni possono arrivare. */
export const felloniInGiro = (g: Game) => !!g.state.felloni && g.state.q >= FELLONI.dal;

const ARTE = `<svg viewBox="0 0 64 48" class="card-art" aria-hidden="true"><path d="M2 45 h60" stroke="#6b4a2c" stroke-width="2"/>
  <path d="M14 45 C14 30 20 25 24 22 C20 8 30 3 34 3 C40 4 46 12 41 22 C46 26 50 31 50 45z" fill="#3a3346" stroke="#1f1a29" stroke-width="2"/>
  <path d="M26 20 C25 11 30 8 33 8 C37 9 40 13 39 20 C35 25 30 25 26 20z" fill="#15111c"/><g fill="#e3bb4f"><ellipse cx="30" cy="17" rx="2" ry="1.3"/><ellipse cx="36" cy="17" rx="2" ry="1.3"/></g>
  <path d="M44 34 l13 -13 3 -1 -1 3 -13 13z" fill="#cfd3d8" stroke="#6c7178"/><path d="M42 32 l6 6" stroke="#8a5a1c" stroke-width="3"/></svg>`;

/** La carta in fondo ai dispendimenti: uguale per tutti. Con più persone allo schermo non dice nemmeno se ci sono novità. */
export function felloniCard(g: Game): string {
  if (!felloniInGiro(g)) return '';
  const solo = daSolo(g);
  const nuove = solo && !!g.state.scalars.avvisiFelloni?.length;
  return menuBuildCard(ARTE, 'I felloni', nuove ? '' : solo ? 'Il vostro taccuino, il Bargello e i gendarmi.' : 'Il vostro taccuino è segreto: apritelo lontano da occhi indiscreti.', 'data-act="felloniApri"', 'Apri', 'felloni-card', nuove ? '<b>ci sono novità nel vostro taccuino</b>' : '');
}

/**
 * Chi chiude l'anno col fellone in tana senza ordini se lo sente chiedere da lui: «vi occorrono i miei servigi?».
 * Solo giocando da soli allo schermo (altrimenti si scoprirebbe chi ha un fellone). null: niente da chiedere.
 */
export function felloneOzioso(g: Game): string | null {
  if (!felloniInGiro(g) || !daSolo(g) || g.player.bot) return null;
  const id = felloneDi(g.state, g.state.current);
  const x = id ? g.state.felloni!.felloni[id] : undefined;
  if (!id || !x || x.ordine !== undefined || x.vendita !== undefined) return null;
  const h = g.player.gender === 1 ? 'Messere' : 'Madonna';
  return `<div class="fellone-ozioso">${bustoFellone(id)}<p><b>${NOME_FELLONE[id]}</b> vi aspetta nella tana di ${esc(nomeLuogo(x.tana!))}.</p><p class="personaggio-battuta">«${h}, vi occorrono i miei servigi?»</p></div>`;
}

/** A inizio turno la carta del fellone appena arrivato viene prima di tutto (Game.accogliFellone). */
export const deveAccogliere = (g: Game) => g.state.scalars.felloneArrivo !== undefined && !g.player.bot && g.state.phase.kind === 'commercio';

/** La carta del fellone appena arrivato, come quella dei personaggi ma senza scelta. `chiusa`: più persone allo schermo, e nessuno ha ancora aperto. */
export function renderArrivo(g: Game, aperta: boolean): string {
  const id = g.state.scalars.felloneArrivo, soli = daSolo(g);
  if (!soli && !aperta) {
    return `<div class="scelta-personaggio fellone-arrivo"><h2>Qualcuno bussa alla porta</h2><p>È notte, e non ha detto il suo nome. Potrebbe essere un fellone in cerca di padrone, o soltanto il vento.</p>
      <p><b>Guardate da soli:</b> gli altri signori non devono vedere.</p><div class="btns"><button data-act="felloneApri" class="primary">Aprite la porta</button></div></div>`;
  }
  if (!id) return `<div class="scelta-personaggio fellone-arrivo"><h2>Era solo il vento</h2><p>Fuori non c'è nessuno. Se qualcuno cercava un padrone, ha bussato altrove.</p><div class="btns"><button data-act="felloneAccogli" class="primary">Chiudete la porta</button></div></div>`;
  const t = TESTI[id], tana = g.state.felloni!.felloni[id].tana!;
  return `<div class="scelta-personaggio fellone-arrivo"><h2>${NOME_FELLONE[id]} è al vostro servizio!</h2>
    <div class="personaggi-scelte"><button class="action-card personaggio-card" data-act="felloneAccogli">${bustoFellone(id)}<span class="card-title">${NOME_FELLONE[id]}</span><span class="personaggio-mestiere">${t.mestiere}</span>
      <span class="personaggio-battuta">«${t.battuta}»</span><span class="personaggio-effetto">Mandatelo in un'altra città, dalla carta «I felloni» dei dispendimenti: l'anno dopo subirà ${t.danno}. La sua tana è a <b>${nomeLuogo(tana)}</b>. Nessuno deve saperlo.</span><span class="personaggio-prendi">Accoglietelo</span></button></div></div>`;
}

export interface FelloniUi {
  /** la pagina aperta del taccuino */
  id?: FelloneId;
  /** il prossimo clic su un luogo manda i gendarmi, invece di segnarlo */
  gendarmi?: boolean;
}

/** Le pagine del taccuino: i felloni avvistati, salvo il proprio. */
const avvistati = (g: Game) => FELLONI_ID.filter(id => (avvistato(g.state.felloni!, id) || !!confessata(g.state, g.state.current, id)) && g.state.felloni!.felloni[id].padrone !== g.state.current);
/** La pagina aperta: quella scelta, o la prima. */
export function paginaAperta(g: Game, ui: FelloniUi = {}): FelloneId | undefined {
  const visti = avvistati(g);
  return ui.id && visti.includes(ui.id) ? ui.id : visti[0];
}

/** Come racconta il colpo riuscito. */
const FATTO: Record<FelloneId, string> = {
  tizzone: "S'i' fosse foco, arderei il mondo! E così è stato a <b>%</b>!",
  baldaccio: 'A <b>%</b> hanno morso le mie monete, e le hanno trovate squisite.',
  chiusa: 'A <b>%</b> ora si va al mercato in barca.',
  sgraffigna: 'Il ciambellano di <b>%</b> ha cenato bene, e il tesoro ha pagato il conto.',
  sabotto: 'Il mulino di <b>%</b> girava troppo bene. Adesso non gira più.',
  arringo: 'Mi è bastata una botte, e <b>%</b> era tutta in piazza!',
};
/** Perché ha dovuto soprassedere. */
const SOPRASSEDUTO: Record<Ostacolo, string> = {
  guardie: 'sono stato a <b>%</b>, ma ho dovuto soprassedere: troppo sorvegliata.',
  peste: 'per <b>%</b> non sono nemmeno partito: con la peste le nostre porte sono chiuse.',
  mercati: "sono stato a <b>%</b>, ma ho dovuto soprassedere: non c'è un mercato dove spacciare una moneta.",
  contenti: 'sono stato a <b>%</b>, ma ho dovuto soprassedere: il popolo è contento, e nessuno mi ascoltava.',
};
type AvvisoMissione = Extract<Avviso, { k: 'fatto' | 'soprasseduto' }>;
const missione = (a: Avviso): a is AvvisoMissione => a.k === 'fatto' || a.k === 'soprasseduto';
/** Quello che riporta da una città dove non ha potuto colpire. Dice sempre se lo ha visto lui, o se è solo una voce. */
const INDIZIO: Record<Tipo, string> = { mani: 'uno con le mani callose', lingua: 'uno dalla parlantina sciolta' };
function notaTesto(g: Game, x: Nota): string {
  switch (x.t) {
    case 'guarnigione': return `Ma ho contato coi miei occhi: ${x.soldati ? `circa <b>${n(x.soldati)} soldati</b>` : '<b>nessun soldato</b>'} e ${x.mura ? `<b>${x.mura === 1 ? 'una cerchia' : `${n(x.mura)} cerchie`} di mura</b>` : '<b>niente mura</b>'}.`;
    case 'umore': return `Ma ho visto coi miei occhi che il popolo è <b>${x.contento ? 'contento' : 'scontento'}</b>${x.contento ? '' : ': basterebbe una scintilla'}.`;
    case 'voce': return `E corre voce che in un borgo lì vicino <b>si nasconda un altro fellone${x.tipo ? `, ${INDIZIO[x.tipo]}` : ''}</b>, ma non ne sono sicuro.`;
    case 'offerta': return `Ma ho ${x.prevista ? 'saputo' : 'visto'} che <b>${esc(g.state.players[x.signore]?.name ?? 'qualcuno')}</b> ${x.prevista ? 'sta per offrire' : x.aperta ? 'offre' : "alla fiera dell'anno scorso offriva"} <b>${n(x.prezzo)} scudi l'unità</b> per ${contractLine(x.contratto)}.${x.aperta ? ' La fiera è ancora aperta!' : ''}`;
  }
}
/** Il rapporto del fellone dopo la missione, con le sue parole. */
const rapporto = (g: Game, a: AvvisoMissione) => (a.k === 'fatto' ? `«Signore, tutto fatto! ${FATTO[a.id]}»` : `«Signore, ${SOPRASSEDUTO[a.perche]} ${a.nota ? `${notaTesto(g, a.nota)} ` : ''}Ci riproverò.»`).replace('%', FEUDI[a.citta]);

/** Un signore solo davanti allo schermo (nel multiplayer ognuno ha il suo): i segreti si possono mostrare anche fuori dalla pagina dei felloni. */
const daSolo = (g: Game) => !!g.insieme || g.state.players.filter(p => !p.bot && p.caduto === undefined).length < 2;

/**
 * Il dispaccio d'inizio anno del proprio fellone, insieme agli altri (Delibera). Con più persone allo schermo direbbe a tutti di chi è:
 * allora il rapporto si legge solo nella pagina dei felloni.
 */
/** Il fellone `id` ha un dispaccio di missione (compiuta o rimandata) fra le notizie di questo turno: va letto prima del suo arresto. */
export const missioneDaLeggere = (g: Game, id: FelloneId): boolean => daSolo(g) && (g.state.scalars.avvisiFelloni ?? []).some(a => missione(a) && a.id === id);

export function dispacciFellone(g: Game, animate: boolean): string {
  if (!daSolo(g)) return '';
  return (g.state.scalars.avvisiFelloni ?? []).filter(missione).map(a => dispatchScrolls([{ title: a.k === 'fatto' ? 'Missione compiuta' : 'Missione rimandata', from: 'in gran segreto', body: `${bustoFellone(a.id)}${rapporto(g, a)}` }], animate, NOME_FELLONE[a.id])).join('');
}

function avvisoTesto(g: Game, a: Avviso): string {
  const chi = `<b>${NOME_FELLONE[a.id]}</b>`;
  switch (a.k) {
    case 'arrivo': return `${chi} bussa alla vostra porta: ${TESTI[a.id].mestiere}, e da oggi lavora per voi. Nessun altro lo sa.`;
    case 'rinuncia': return `${FEUDI[a.citta]} non ha più un signore: ${chi} non ci va.`;
    case 'fatto': case 'soprasseduto': return `${chi}: ${rapporto(g, a)}`;
    case 'domande': return `<b>Qualcuno fa domande su ${NOME_FELLONE[a.id]}</b>, vicino alla sua tana.`;
    case 'preso': return `I gendarmi di ${esc(g.state.players[a.da]?.name ?? '')} hanno preso ${chi}. Tutti sanno che era vostro.`;
    case 'venduto': return `Il re ha preso ${chi}, e vi manda <b>${n(a.scudi)} scudi</b>.`;
    case 'monete': return `${chi} torna da ${FEUDI[a.citta]} ${a.scudi > 0 ? `con <b>${n(a.scudi)} scudi</b>.` : 'a mani vuote: la gabella è troppo bassa.'}`;
    case 'perquisito': return `Gendarmi di ${esc(g.state.players[a.da]?.name ?? '')} a ${nomeLuogo(a.luogo)}, in cerca di ${chi}: <b>${n(a.scudi)} scudi</b> per il disturbo.`;
  }
}

/** Le notizie che sanno tutti, dell'anno scorso e di questo. */
function voci(g: Game): string {
  const righe = (g.state.chronicle ?? []).filter(e => e.fact.t === 'fellone' && e.year >= g.year - 1).map(e => {
    const f = e.fact as NotiziaFellone, p = g.state.players[e.player], citta = FEUDI[p.feudo], chi = NOME_FELLONE[f.id];
    return ({
      colpo: `<b>${chi}</b> ha colpito ${citta}.`, preso: `I gendarmi di ${esc(p.name)} hanno preso <b>${chi}</b>${f.tana ? ` a ${nomeLuogo(f.tana)}` : ''}: lo mandava ${esc(g.state.players[f.padrone ?? -1]?.name ?? 'qualcuno')}.${f.vita ? ' È condannato a vita.' : ''}`,
      mancato: `I gendarmi di ${esc(p.name)} hanno mancato <b>${chi}</b>.`, trattativa: `Qualcuno tratta col re per la testa di <b>${chi}</b>.`,
      venduto: `Il re ha preso <b>${chi}</b>: lo ha venduto il suo padrone.${f.vita ? ' È condannato a vita.' : ''}`, evaso: `<b>${chi}</b> è evaso, e ha un nuovo padrone.`,
    } satisfies Record<NotiziaFellone['k'], string>)[f.k];
  });
  return righe.length ? `<div class="felloni-voci"><b>Si dice in giro</b><ul>${righe.map(x => `<li>${x}</li>`).join('')}</ul></div>` : '';
}

/** Quello che il fellone deve ancora riuscire a fare, prima del nome della città. */
const IMPRESA: Record<FelloneId, string> = {
  tizzone: 'dare fuoco a', baldaccio: 'spacciare le mie monete a', chiusa: "rompere l'argine di", sgraffigna: 'mettere le mani sul tesoro di', sabotto: 'rompere il mulino di', arringo: 'sollevare il popolo di',
};
/** Il fellone ha un ordine: tocca a lui a fine anno, se il sorteggio lo aiuta. */
const ordineDi = (id: FelloneId, citta: string, rimandato?: boolean) => (rimandato
  ? `«Signore, non è ancora il momento di ${IMPRESA[id]} <b>${citta}</b>. Aspetto l'occasione quest'anno.»`
  : `Andrà a <b>${citta}</b> appena c'è l'occasione. Cliccate di nuovo per annullare.`);

function ilMio(g: Game): string {
  const st = g.state, i = st.current, id = felloneDi(st, i);
  const senza = senzaFino(st, i);
  if (!id) {
    if (st.felloni && !ancoraFelloni(st, i)) return `<p class="hint">Avete già avuto i vostri ${FELLONI.perSignore} felloni: nessun altro si metterà al vostro servizio. Ora pensate al vostro feudo.</p>`;
    return senza === undefined ? '' : `<p class="hint">Il vostro fellone è in prigione: prima del ${anno(senza)} nessun altro si metterà al vostro servizio.</p>`;
  }
  const x = st.felloni!.felloni[id], vendita = bloccoVendita(st, i);
  const chi = NOME_FELLONE[id];
  const patto = (j: number) => { const a = g.accordo(i, j), k = a && rischioAccordo(st, i, j, a.dal); return a ? `<small class="patto">${a.alleanza ? 'alleato' : 'in pace'}: ${k === 1 ? 'si romperà' : `${Math.round(k! * 100)}% di rottura`}</small>` : ''; };
  const peste = pesteCitta(g.player, st.q);
  const ordine = x.ordine === undefined ? undefined : FEUDI[st.players[x.ordine].feudo];
  const stato = peste ? `C'è la peste in città: quest'anno ${chi} non può uscire dalle porte.${ordine ? ` L'ordine contro <b>${ordine}</b> vale per quando si riapriranno. Cliccate di nuovo per annullare.` : ''}`
    : ordine ? ordineDi(id, ordine, x.rimandato) : `Chi colpisce quest'anno?${id === 'baldaccio' ? ' Più è alta la gabella sui mercati, più scudi vi porta.' : ''}`;
  const bersagli = st.players.map((p, j) => ({ p, j })).filter(y => y.j !== i && y.p.caduto === undefined).map(({ p, j }) => {
    const no = bloccoVittima(st, i, j), scelto = x.ordine === j;
    return `<button data-act="felloneOrdine" data-v="${scelto ? '' : j}" class="${scelto ? 'primary' : ''}" aria-pressed="${scelto}" ${spento(scelto ? null : no)}>${FEUDI[p.feudo]}<small>${no ?? (id === 'baldaccio' ? `${n(p.mercato - 1)} mercat${p.mercato === 2 ? 'o' : 'i'}, gabella ${p.rateCommerzio}%` : esc(p.name))}</small>${patto(j)}</button>`;
  }).join('');
  return `<section class="fellone-mio">${bustoFellone(id)}<div><h3>Al vostro servizio: ${chi}</h3>
    <p>${maiusc(TESTI[id].mestiere)}. Tana: <b>${nomeLuogo(x.tana!)}</b>${x.tana!.posto ? ` (${FEUDI[x.tana!.citta]})` : ''}. Taglia: <b>${n(x.taglia)} scudi</b>.</p>
    ${x.vendita !== undefined ? `<p>Lo avete venduto: il re lo manda a prendere alla fine del ${anno(x.vendita + 1)}. Se prima lo trova qualcun altro, non avrete niente.</p>`
      : `<p>${stato}</p><div class="fellone-bersagli">${bersagli}</div>
        <div class="fellone-altro"><button data-act="felloneVendi" ${spento(vendita)}>Vendetelo al re (${n(x.taglia * FELLONI.vendita.quota)} scudi)</button><small>${ancoraFelloni(st, i) ? `Poi resterete ${FELLONI.pena} anni senza un altro fellone.` : 'È l\'ultimo fellone che avrete.'}</small></div>`}
  </div></section>`;
}

const PERCHE: Record<Esclusione, string> = { colpita: 'Vittima sua', casa: 'Casa vostra', bargello: 'Non è qui.', gendarmi: 'Non era qui.' };

const coppia = (r: Risposta) => r.coppia!.map(nomeLuogo).join('</b>, o a <b>');
/** La risposta del Bargello, a voce. */
export const rispostaTesto = (r: Risposta) => (r.coppia
  ? `Il Bargello, da ${FEUDI[r.citta]}: «Potrebbe essere a <b>${coppia(r)}</b>.»`
  : `Il Bargello, da ${FEUDI[r.citta]}: «<b>Non è qui.</b>»`);

function pagina(g: Game, id: FelloneId, gendarmi: boolean): string {
  const st = g.state, i = st.current, f = st.felloni!, x = f.felloni[id], p = f.taccuini[i]?.pagine[id];
  const noB = bloccoBargello(st, i, id), noG = bloccoGendarmi(st, i, id), armati = gendarmi && !noG;
  const conf = confessata(st, i, id);
  const indicati = new Set([...(p?.risposte ?? []).flatMap(r => (r.coppia ?? []).map(chiave)), ...(conf ? [chiave(conf.luogo)] : [])]);
  const voci = vociSu(f, i, id);
  const signore = (c: number) => { const p = st.players.find(y => y.feudo === c && y.caduto === undefined); return p ? esc(p.name) : 'senza signore'; };
  const cella = (l: Luogo) => {
    const no = escluso(st, i, id, l), indicato = indicati.has(chiave(l)), classe = `luogo ${no ? 'escluso' : indicato ? 'indicato' : ''}`;
    const voce = !no && !indicato && l.posto ? voci.find(v => v.citta === l.citta) : undefined, perche = no ? PERCHE[no] : voce && `Una voce del ${anno(voce.q)}, non è sicura`;
    const testo = `<i>${no ? '✗' : indicato ? '?' : voce ? '~' : ''}</i>${l.posto ? nomeLuogo(l) : `<span>${nomeLuogo(l)}<small>${signore(l.citta)}</small></span>`}`;
    return `<td>${armati && !no ? `<button class="${classe}" data-act="felloneGendarmi" data-citta="${l.citta}" data-posto="${l.posto}" title="Mandate qui i gendarmi">${testo}</button>` : `<span class="${classe}"${perche ? ` title="${perche}"` : ''}>${testo}</span>`}</td>`;
  };
  const righe = f.luoghi.map(c => {
    const via = cittaEsclusa(st, i, id, c);
    return `<tr>${luoghiDi(st, c).map(cella).join('')}<td>${via ? `<small>${PERCHE[via]}</small>` : `<button data-act="felloneBargello" data-citta="${c}" ${spento(noB)}>Cercate</button>`}</td></tr>`;
  }).join('');
  const detto = (conf ? `<li>${anno(conf.q)}: arrendendosi, ${esc(st.players[conf.da].name)} ha confessato che la tana è a <b>${nomeLuogo(conf.luogo)}</b>${conf.luogo.posto ? ` (${FEUDI[conf.luogo.citta]})` : ''}.</li>` : '')
    + (p?.risposte ?? []).filter(r => r.coppia).map(r => `<li>${anno(r.q)}, da ${FEUDI[r.citta]}: forse a <b>${coppia(r)}</b>.</li>`).join('')
    + voci.map(v => `<li>~ ${anno(v.q)}, voce da ${FEUDI[v.citta]}: un fellone${v.tipo ? `, ${INDIZIO[v.tipo]},` : ''} in un borgo lì vicino.</li>`).join('');
  return `<div class="fellone-testa">${bustoFellone(id)}<p>${maiusc(TESTI[id].mestiere)}. ${x.colpi.length ? `Ha colpito ${x.colpi.map(c => `${FEUDI[c.citta]} (${anno(c.q)})`).join(', ')}.` : 'Non ha ancora colpito.'} Taglia: <b>${n(x.taglia)} scudi</b>.${x.vendita !== undefined ? ' <b class="warn">Qualcuno tratta col re per la sua testa.</b>' : ''}</p></div>
    ${detto ? `<ul class="felloni-detto">${detto}</ul>` : ''}
    <table class="ext-table taccuino"><thead><tr><th>Città</th>${posti(st).length > 1 ? '<th colspan="3">I suoi borghi</th>' : ''}<th>Bargello: ${n(costoBargello(x))} scudi</th></tr></thead><tbody>${righe}</tbody></table>
    <p class="hint">Un fellone sceglie la tana quando arriva, e non la cambia più: dal suo padrone, o in una città senza signore.</p>
    ${armati ? `<p class="big warn">Cliccate il luogo da perquisire. Se è lì, la taglia è vostra; se no pagate ${n(speseLegali(x))} scudi.</p>` : noB ? `<p class="hint">${maiusc(noB)}.</p>` : ''}
    <div class="btns"><button data-act="felloneArma" ${spento(noG)} class="${armati ? 'ghost' : 'primary'}">${armati ? 'Fermate i gendarmi' : 'Mandate i gendarmi…'}</button></div>`;
}

/** La pagina dei felloni, nei dispendimenti. */
export function renderFelloni(g: Game, ui: FelloniUi = {}, detto = ''): string {
  const st = g.state, f = st.felloni;
  if (!f) return '';
  const visti = avvistati(g), id = paginaAperta(g, ui);
  const avvisi = st.scalars.avvisiFelloni ?? [];
  return `<div class="carta-pagina felloni">
    ${avvisi.length ? `<ul class="felloni-avvisi">${avvisi.map(a => `<li>${avvisoTesto(g, a)}</li>`).join('')}</ul>` : ''}
    ${detto ? `<p class="felloni-risposta">${detto}</p>` : ''}${ilMio(g)}
    <section><h3>Il taccuino</h3>${id ? `${visti.length > 1 ? `<div class="chips">${visti.map(k => `<button class="chip ${k === id ? 'on' : ''}" data-act="fellonePagina" data-id="${k}" aria-pressed="${k === id}">${NOME_FELLONE[k]}<small>${n(f.felloni[k].taglia)} scudi</small></button>`).join('')}</div>` : `<p class="big">${NOME_FELLONE[id]}</p>`}${pagina(g, id, !!ui.gendarmi)}`
      : '<p>Le pagine sono ancora bianche: di un fellone si comincia a parlare dopo il suo primo colpo.</p>'}</section>
    ${voci(g)}<div class="btns"><button data-act="tradeBack" class="ghost">Chiudi</button></div></div>`;
}

/** La vignetta dell'arresto, come quella di un imprevisto. */
const vignettaPreso = (id: FelloneId, testo: string) => illustrated(illustrationUrl(ARTE_PRESO[id]), { caption: testo, sound: 'PRESO!', line: '' }, `${NOME_FELLONE[id]} in catene`);

/**
 * Gli arresti che il signore di turno non ha ancora visto: quelli degli altri signori dopo il suo ultimo turno (si gioca in ordine), e
 * quelli del re alla chiusura dell'anno. I propri li ha visti sul momento (gendarmiNotice).
 */
export function arrestiNuovi(g: Game): { player: number; fact: NotiziaFellone }[] {
  const me = g.state.current;
  return (g.state.chronicle ?? []).flatMap(e => {
    if (e.fact.t !== 'fellone') return [];
    const nuovo = e.fact.k === 'venduto' ? e.year === g.year - 1
      : e.fact.k === 'preso' && (g.insieme ? e.year === g.year - 1 && e.player !== me : e.year === g.year ? e.player < me : e.year === g.year - 1 && e.player > me);
    return nuovo ? [{ player: e.player, fact: e.fact }] : [];
  });
}

/** Un fellone preso da un altro signore, o dal re: l'avviso d'inizio turno. Del venditore non si dice niente, nemmeno a lui (sta nel taccuino). */
export function arrestoNotice(g: Game, { player, fact: f }: { player: number; fact: NotiziaFellone }): Notice {
  const st = g.state, chi = `<b>${NOME_FELLONE[f.id]}</b>`, nome = (i?: number) => `<b>${esc(st.players[i ?? -1]?.name ?? 'qualcuno')}</b>`, mio = f.k === 'preso' && f.padrone === st.current;
  const testo = (f.k === 'venduto' ? `Gli uomini del re hanno preso ${chi}: lo ha venduto il suo stesso padrone, e nessuno sa chi sia.`
    : `I gendarmi di ${nome(player)} hanno preso ${chi}${f.tana ? ` a <b>${nomeLuogo(f.tana)}</b>` : ''}, e la taglia di <b>${n(f.scudi)} scudi</b> è loro. ${mio ? 'Ha parlato: ora tutti sanno che lo mandavate voi.' : `Ha parlato: lo mandava ${nome(f.padrone)}.`}`) + (f.vita ? ` ${VITA}` : '');
  return { title: mio ? 'Il vostro fellone è in catene' : `${NOME_FELLONE[f.id]} è in catene!`, html: true, musica: 'intrigo', ...(mio ? { voce: 'voceInnocente' as const } : {}), body: vignettaPreso(f.id, testo) };
}

/** Com'è andata la spedizione dei gendarmi. */
export function gendarmiNotice(g: Game, id: FelloneId, l: Luogo, e: EsitoAccusa): Notice {
  const chi = NOME_FELLONE[id], dove = nomeLuogo(l);
  if (e.preso) {
    return { title: `${chi} è in catene!`, html: true, musica: 'festa', body: vignettaPreso(id, `Era proprio lì, a ${dove}. La taglia di <b>${n(e.scudi)} scudi</b> è vostra. E ha parlato: lo mandava <b>${esc(g.state.players[e.padrone ?? -1]?.name ?? 'qualcuno')}</b>.${e.vita ? ` ${VITA}` : ''}`) };
  }
  return { title: 'Porta sbagliata', html: true, musica: 'scongiuro', body: `<p>A ${dove} di ${chi} non c'è traccia. Avete pagato <b>${n(e.scudi)} scudi</b> ${e.a !== undefined ? `a ${esc(g.state.players[e.a].name)}` : 'al re'} per il disturbo. Tutti sapranno che lo avete mancato, e anche il suo padrone.</p>` };
}
