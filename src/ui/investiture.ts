/**
 * Scene di rango e di casata (dipinti di public/sprites/fatti): l'investitura quando si sale di
 * titolo, la perdita del titolo, la corona d'Italia, e i fatti della famiglia (Dinastia).
 * Servono all'avviso d'inizio turno (solo al signore interessato) e alla miniatura del giornale.
 */
import type { AnnuncioCorona } from '../domain/dinastia';
import { OPERE } from '../domain/ere';
import { FEUDI, titleName } from '../domain/rank';
import type { Game } from '../domain/turn';
import type { ChronicleFact, GameState, Player } from '../domain/types';
import { illustrationUrl } from './citta/assets';
import { illustrated } from './comics';
import type { Notice } from './notice';

/** Grado del titolo: 1 messere/madonna ... 5 principe/principessa (i titoli femminili partono da 6). */
export const rankOf = (title: number) => (title > 5 ? title - 5 : title);

const RANGO_ART: Record<number, string> = { 2: 'titolo-conte', 3: 'titolo-duca', 4: 'titolo-granduca', 5: 'titolo-principe' };

export interface Scena {
  art: string;
  caption: string;
}

/** Il cambio di titolo di fine anno: investitura (si sale) o titolo perduto (si scende). */
export function titoloScena(before: number, after: number): Scena | null {
  if (before === after) return null;
  if (rankOf(after) < rankOf(before)) return { art: 'titolo-perso', caption: 'Il titolo perduto' };
  const art = RANGO_ART[rankOf(after)];
  return art ? { art, caption: `Investitura a ${titleName(after)}` } : null;
}

const FAMIGLIA: Partial<Record<Extract<ChronicleFact, { t: 'famiglia' }>['k'], [string, (chi: string) => string]>> = {
  nozze: ['nozze', chi => `Le nozze di ${chi}`],
  nascita: ['nascita', chi => `La nascita di ${chi}`],
  // consorte o figli: la veglia funebre in famiglia (la morte del signore ha il suo dipinto)
  lutto: ['morte-famiglia', chi => `La morte di ${chi}`],
  ripudio: ['ripudio', () => 'Il ripudio'],
  ripudiato: ['ripudio', () => 'Il ripudio'],
  reggenza: ['reggenza', () => 'Il consiglio di reggenza'],
  trasferimento: ['trasferimento', () => 'La corte si trasferisce'],
  cadetto: ['casata', chi => `Il ramo cadetto di ${chi}`],
  usurpazione: ['faida-fratello', () => 'La notte della successione'],
  esilio: ['traditore', () => 'La congiura sventata'],
};

/** Il dipinto dell'opera che apre l'era `era` (1 mulino .. 4 scriptorium). */
export function operaScena(era: number): Scena | null {
  const o = OPERE[era - 1];
  return o ? { art: `opera-${o.id}`, caption: o.nome } : null;
}

const ERA_NOMI = ['prima', 'seconda', 'terza', 'quarta', 'quinta'];

/**
 * La vignetta dell'opera appena compiuta che apre l'era `era`, come quelle degli imprevisti:
 * il dipinto e, in alto, la didascalia con il vantaggio e l'era nuova. Null se l'era non ha un'opera.
 */
export function operaComic(era: number): string | null {
  const s = operaScena(era);
  if (!s) return null;
  const o = OPERE[era - 1];
  const fine = era >= OPERE.length
    ? 'Tutte le opere del feudo sono compiute: ora il trono d\'Italia è alla vostra portata.'
    : `Si apre la <b>${ERA_NOMI[era]} era</b> del feudo: si possono costruire più mercati e opifici, e salire di rango.`;
  const caption = `L'opera è compiuta: <b>${o.nome.toLowerCase()}</b>. D'ora in poi ${o.vantaggio}. ${fine}`;
  return illustrated(illustrationUrl(s.art), { caption, sound: 'EVVIVA!', line: '' }, s.caption);
}

/** Dipinto della faida: il fratello o la sorella che osserva la scena della morte. */
export const faidaArt = (g: number) => (g === 6 ? 'faida-sorella' : 'faida-fratello');

/**
 * La scena più importante dell'anno di un signore fra quelle di rango e di casata, se c'è:
 * il titolo, poi la corona, la morte del signore, i fatti di famiglia.
 */
export function scenaDellAnno(facts: ChronicleFact[]): Scena | null {
  for (const f of facts) if (f.t === 'yearEnd') {
    const s = titoloScena(f.titleBefore, f.titleAfter);
    if (s) return s;
  }
  if (facts.some(f => f.t === 'corona')) return { art: 'incoronazione', caption: "La corona d'Italia" };
  const morto = facts.find(f => f.t === 'successione');
  if (morto?.t === 'successione') {
    return morto.causa === 'faida' ? { art: faidaArt(morto.ag ?? 1), caption: 'Morte improvvisa in strane circostanze' } : { art: 'morte-signore', caption: `La morte di ${morto.morto}` };
  }
  for (const f of facts) if (f.t === 'famiglia') {
    const k = FAMIGLIA[f.k];
    if (k) return { art: k[0], caption: k[1](f.chi) };
  }
  return null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n = (v: number) => Math.floor(v).toLocaleString('it-IT');

/** La vignetta dipinta di una scena, con didascalia, come quelle degli imprevisti. */
export function scenaFigure(s: Scena, testo: string): string {
  return `<figure class="comic illustrata investitura">
    <figcaption class="comic-caption">${testo}</figcaption>
    <img class="comic-art" src="${illustrationUrl(s.art)}" alt="${esc(s.caption)}" width="1000" height="667">
  </figure>`;
}

/**
 * La cerimonia di ogni rango (rankOf: 2 conte ... 5 principe), come la racconta la vignetta: chi consegna il titolo, dove,
 * e che cosa vuol dire per il feudo. `t`: il titolo nuovo; `nome`: il nome del signore, già pronto per l'HTML.
 */
const INVESTITURA: Record<number, (t: string, nome: string) => string> = {
  2: (t, nome) => `Il messo del re è arrivato con la carta sigillata: per la ricchezza e il buon governo del feudo, il re vi fa <b>${t}</b>. Nella cattedrale il vescovo benedice la spada che il messo vi cinge al fianco, e i capi dei borghi vengono a giurarvi fedeltà uno per uno. Da oggi il vostro nome si scrive ${t} ${nome}, e il vostro sguardo arriva fino alla prima città vicina.`,
  3: (t, nome) => `Alla corte del re, davanti ai grandi del regno, vi inginocchiate e mettete le mani in quelle del sovrano: il re vi fa <b>${t}</b> e vi consegna il vessillo del ducato. Tornate in città fra le trombe e le campane a festa. Da oggi siete ${t} ${nome}, e le tre città vicine guardano a voi.`,
  4: (t, nome) => `Il re in persona viene nella vostra città con tutta la sua corte. Sul sagrato della cattedrale l'arcivescovo vi pone sul capo la corona ducale con le perle, e il re vi chiama <b>${t}</b>, sopra tutti i duchi del regno. Da oggi siete ${t} ${nome}: le province d'Italia contano i vostri passi.`,
  5: (t, nome) => `Si celebra a Pavia, nella basilica dove si incoronano i re. Il re vi consegna lo scettro e il manto di ermellino, e l'arcivescovo vi unge la fronte: siete <b>${t}</b>, la più alta dignità del regno dopo il re. Da oggi siete ${t} ${nome}, e la Corona Ferrea non è più lontana.`,
};

/** Avviso d'inizio turno per il signore che a fine anno ha cambiato titolo. */
export function titoloNotice(p: Player, before: number, after: number): Notice | null {
  const s = titoloScena(before, after);
  if (!s) return null;
  const sale = rankOf(after) > rankOf(before);
  const cerimonia = INVESTITURA[rankOf(after)];
  const testo = sale
    ? cerimonia?.(titleName(after), esc(p.name)) ?? `Per la ricchezza e il buon governo del feudo, il re vi innalza al rango di <b>${titleName(after)}</b>. Da oggi il vostro nome si scrive ${titleName(after)} ${esc(p.name)}.`
    : `Il feudo ha perso troppo: il re vi toglie il titolo di ${titleName(before)}, e l'araldo spezza il vostro stemma davanti alla corte. Da oggi siete ${titleName(after)} ${esc(p.name)}.`;
  return { title: sale ? s.caption : 'Il titolo perduto', body: scenaFigure(s, testo), html: true, musica: sale ? 'gloria' : 'scongiuro' };
}

type FattoFamiglia = Extract<ChronicleFact, { t: 'famiglia' }>;

/**
 * Il dipinto delle nozze nella pergamena che compare subito (Dinastia): gli sposi sul sagrato della cattedrale.
 */
export const NOZZE_ART = 'nozze';

const FAZIONE_NOME: Record<string, string> = { franchi: 'dei Franchi', ungari: 'degli Ungari', longobardi: 'dei Longobardi', bizantini: 'dei Bizantini', saraceni: 'dei Saraceni' };

/**
 * La pergamena delle nozze, appena si celebrano (proposta accettata dal computer, nozze con la nobiltà o una fazione,
 * risposta a una proposta) o, per chi aveva proposto a un altro giocatore, all'inizio del suo turno seguente.
 * `i`: il signore della casata; `f`: il fatto delle nozze annotato per lui.
 */
export function nozzeNotice(st: GameState, i: number, f: FattoFamiglia): Notice {
  const p = st.players[i], citta = FEUDI[p.feudo] ?? '';
  const persona = st.dinastia?.persone?.find(x => x.nome === f.chi && x.casa === i);
  const voi = f.chi === p.name;
  const sposo = voi ? `voi, ${titleName(p.title)} ${esc(p.name)},` : `<b>${esc(f.chi)}</b>${persona ? `, ${persona.gender === 6 ? 'figlia' : 'figlio'} della vostra casata,` : ''}`;
  const da = f.fazione ? `, nobile ${FAZIONE_NOME[f.fazione] ?? ''}` : f.casa !== undefined ? `, della casata di ${esc(st.players[f.casa]?.name ?? '')} da ${FEUDI[st.players[f.casa]?.feudo ?? 0]}` : ', della nobiltà del luogo';
  const dote = f.dote ? (f.dote > 0 ? ` La dote, <b>${n(f.dote)} scudi</b>, entra nel vostro tesoro.` : ` Avete dato una dote di <b>${n(-f.dote)} scudi</b>.`) : '';
  const testo = `Le campane di ${citta} suonano a festa. Sul sagrato della cattedrale, davanti al vescovo e a tutta la corte, ${sposo} e <b>${esc(f.con ?? '')}</b>${da} si giurano fedeltà per la vita.${dote}`;
  return { title: voi ? 'Le vostre nozze' : `Le nozze di ${esc(f.chi)}`, body: scenaFigure({ art: NOZZE_ART, caption: `Le nozze di ${f.chi} e ${f.con ?? ''}` }, testo), html: true, musica: 'nozze' };
}


/**
 * Avviso d'inizio turno per i lutti e le nascite in famiglia (Dinastia): il signore li apprende
 * subito, con la vignetta, e non dal giornale di fine anno. Il lutto viene prima della nascita.
 * `morto`: il signore morto nello stesso anno; chi legge è il suo erede, e i parenti sono del morto.
 */
export function famigliaNotice(p: Player, facts: FattoFamiglia[], morto?: Extract<ChronicleFact, { t: 'successione' }>): Notice | null {
  const lutti = facts.filter(f => f.k === 'lutto'), nascite = facts.filter(f => f.k === 'nascita');
  if (!lutti.length && !nascite.length) return null;
  const donna = (f: FattoFamiglia) => f.rel === 'figlia' || (f.rel === 'consorte' && (morto?.gender ?? p.gender) === 1);
  const chi = (f: FattoFamiglia) => {
    if (f.k !== 'lutto') return esc(f.chi);
    if (morto) return `<b>${esc(f.chi)}</b> (${f.rel !== 'consorte' ? f.rel : donna(f) ? 'moglie' : 'marito'} di ${esc(morto.morto)})`;
    const rel = f.rel === 'figlio' ? 'vostro figlio' : f.rel === 'figlia' ? 'vostra figlia' : p.gender === 1 ? 'vostra moglie' : 'vostro marito';
    return `${rel} <b>${esc(f.chi)}</b>`;
  };
  const frasi: string[] = [];
  if (lutti.length) {
    const nomi = (ff: FattoFamiglia[]) => ff.map(chi).join(', ').replace(/, ([^,]*)$/, ' e $1');
    const peste = lutti.filter(f => f.peste), altri = lutti.filter(f => !f.peste);
    if (peste.length) frasi.push(`La peste è entrata anche a palazzo, e si è portata via ${nomi(peste)}.`);
    if (altri.length) frasi.push(`${altri.length > 1 ? 'Sono morti' : donna(altri[0]) ? 'È morta' : 'È morto'} ${nomi(altri)}.`);
    frasi.push('La corte veste il lutto, le campane suonano a morto e il vescovo celebra le esequie nella cattedrale.');
  }
  for (const f of nascite) {
    if (f.k !== 'nascita') continue;
    frasi.push(`${lutti.length ? 'Ma il Signore dà e il Signore toglie: ' : ''}${f.gender === 1 ? 'è nato' : 'è nata'} ${morto ? '' : f.gender === 1 ? 'vostro figlio ' : 'vostra figlia '}<b>${esc(f.chi)}</b>${morto ? ` (${f.gender === 1 ? 'figlio' : 'figlia'} di ${esc(morto.morto)})` : ''}, e il feudo festeggia il nuovo membro della casata.`);
  }
  const s: Scena = lutti.length
    ? { art: 'morte-famiglia', caption: lutti.length === 1 && lutti[0].k === 'lutto' ? `La morte di ${lutti[0].chi}` : 'Lutto a corte' }
    : { art: 'nascita', caption: nascite.length === 1 && nascite[0].k === 'nascita' ? `La nascita di ${nascite[0].chi}` : 'Nascite a corte' };
  return { title: lutti.length ? 'Lutto a corte' : s.caption, body: scenaFigure(s, frasi.join(' ')), html: true, musica: lutti.length ? 'requiem' : 'festa' };
}

/**
 * Avviso d'inizio turno sulla corona d'Italia (Dinastia), per ogni giocatore: il primo re, o il successore votato alla
 * morte del re, con i voti e il testamento.
 */
export function coronaNotice(g: Game, a: AnnuncioCorona): Notice {
  const st = g.state, me = st.current, P = st.players, re = P[a.re];
  const nome = (j: number) => esc(P[j]?.name ?? '');
  const s: Scena = { art: 'incoronazione', caption: "La corona d'Italia" };
  const corona = `nella basilica di Pavia l'arcivescovo pone sul capo di ${esc(re.name)} la Corona Ferrea`;
  let testo: string;
  if (a.casaRe === undefined) {
    testo = a.re === me
      ? `Nessuno in Italia è più ricco né più potente di voi: ${corona}, e i signori d'Italia vi acclamano ${re.gender === 1 ? 're' : 'regina'}. Pensate per tempo al testamento: alla vostra morte i grandi voteranno il successore.`
      : `${esc(re.name)} è il più ricco e il più potente d'Italia: ${corona}. Alla sua morte i grandi voteranno il successore, e voi con loro.`;
  } else {
    const erede = a.re === a.casaRe;
    const voti = [...(a.voti ?? [])].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).map(([j, v]) => `${j === a.casaRe ? `l'erede ${nome(j)}` : nome(j)} ${v}`).join(', ');
    const tst = a.testamento === undefined ? 'Il re non aveva lasciato testamento.'
      : `Il re aveva lasciato testamento per ${a.testamento === a.casaRe ? 'il suo erede' : nome(a.testamento)}.`;
    const esito = a.re === me
      ? (erede ? `I grandi del regno, riuniti a Pavia, hanno confermato la corona all'erede: ${corona}.` : `I grandi del regno, riuniti a Pavia, vi hanno preferito all'erede del re: ${corona}.`)
      : erede ? `I grandi del regno, riuniti a Pavia, hanno confermato la corona all'erede del re, ${esc(re.name)}.` : `I grandi del regno, riuniti a Pavia, hanno preferito all'erede del re ${esc(re.name)}, da ${FEUDI[re.feudo]}.`;
    testo = `Il re è morto. ${esito} ${tst}${voti ? ` Voti: ${voti}.` : ''}`;
  }
  return { title: a.re === me ? "La corona d'Italia" : "Il nuovo re d'Italia", body: scenaFigure(s, testo), html: true, musica: a.re === me ? 'gloria' : 'sorpresa' };
}
