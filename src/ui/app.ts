/**
 * Interfaccia: una vista per fase; la Delibera è guidata dal consigliere (src/ui/trade.ts).
 * Tutta la logica sta in src/domain; qui solo rendering e input.
 */
import { ANNATA_LABEL } from '../domain/annate';
import type { RateKind } from '../domain/economy';
import { fiduciaOf, livelloOf, sereno, umoreOf, type Livello } from '../domain/gabelle';
import { BATTLE_OPTIONS, hordeSize, type FactionOption } from '../domain/fazioni';
import { aiutoScelto, battagliaBriganti, battagliaControCitta, battagliaCovo, battagliaDifesaCitta, battagliaFazione, battagliaGesta, battaglieScelte, giocaBattaglie, ricordaAiuto, ricordaBattaglie } from './battaglie';
import { CAVALLETTE_SCIAMI, CAVALLETTE_SECONDI, fireTarget, INCENDIO_FOCOLAI, type Sorte } from '../domain/fatti';
import { effettiStrip, fattoBadges, fattoCaption, fattoOptionText, fattoScene } from './fatti';
import { chiamataHead, chiamataText, cignoHead, cignoText, crest, factionBadges, factionOutcomeText, forcesBox, INFO as FACTION_INFO, optionNo, ondataHead, optionText, pactsStrip, renderFactionOutcome, sceltaFrase, scopertiHead, scopertiText, tornatiHead } from './fazioni';
import { ABILITA, ABILITA_MIN, abilitaDi, BRIGANTI, dannoAbilita, EVENTS } from '../domain/events';
import { costoDi, type InvestmentKind } from '../domain/investments';
import { DEBITO_ARRESTO, FEUDI, partitaRegno, rankOf, titleName, victoryRule, wealthIndex } from '../domain/rank';
import { C64Rnd, Mulberry32, ORIGINAL_SEED, type Rng } from '../domain/rng';
import { Game, MAX_PLAYERS, type NewPlayer } from '../domain/turn';
import { GAME_OPTIONS, type BotLevel, type ChronicleFact, type GameState, type Gender, type Options, type Player } from '../domain/types';
import { playBotTurn } from '../domain/bots';
import { renderChronicle } from './chronicle';
import { EXPANSIONS, findExpansion } from '../expansions';
import { VOCAZIONI_ID, type Vocazione } from '../domain/vocazioni';
import { serviLiberi } from '../domain/citta';
import { pagaServi, serviDisponibili } from '../domain/forestieri';
import { annunciaTurno } from './turno';
import { renderBenvenuto } from './benvenuto';
import { dinastiaAside, renderDinastiaEnd, renderObiettivi, renderSuccessione, regolePiegate, type Obiettivo } from './dinastia';
import { nozzeDecision, renderCasata, type CasataUi } from './casata';
import { esitoRichiestaText, prestitoDecision } from './prestiti';
import { PRESTITO_ANNI, quantoBene, type BeneCasata } from '../domain/prestiti';
import { notaioNotice } from './notaio';
import { nozzeFerme, sposabili, type Sposo } from '../domain/famiglia';
import type { Expansion, ExtCard, ExtUi, YearScene } from '../expansions/types';
import { dialogoPesteHtml, renderReplica, replicaPeste } from './dialoghi';
import type { SceltaPeste } from '../domain/dialoghi';
import { DEED_MS, makeDeed, renderDeed, type Deed } from './deed';
import { renderConfirm, renderDecision, renderNotice, renderTrattato, type AvvisoFine, type DebtConfirm, type Decision, type Notice } from './notice';
import { seizedNotice } from './pignoramenti';
import { dispatchScrolls } from './scrolls';
import { hiredLine, renderSensaleOffer, sensaleBadges } from './sensale';
import { hasSensale, hireSensale, sensaleConsiglio, sensaleCost, sensaleNow } from '../domain/sensale';
import type { RateBadges } from './rendite';
import { deleteSave, listSaves, loadGame, newSlotId, saveGame, type SaveSlot } from '../persistence/save';
import { applica as applicaTaratura, valoriAttuali, type Valori } from '../impostazioni/registro';
import { apriImpostazioni } from './impostazioni';
import { affamatiColGrano, eccedenzaGrano } from '../domain/acquisto';
import { feedingOutcome, greeting, question, reaction, refusal, rimproveroFame, type TradeMode } from './advisor';
import { icons as drawnIcons, turret } from './art';
import { miniatureUrl, UI_PIECES, uiUrl } from './citta/assets';
import { builderGreeting, builderReaction, nextGoal, renderCantiere, type CantiereUi } from './cantiere';
import { buildInterlude, renderInterlude, snapshot, type Interlude, type YearSnapshot } from './interlude';
import { impreseAside, renderImpresa } from './imprese';
import { realmComment, realmHeading, realmLegend, realmScene } from './realm';
import { c64ify, loadTheme, loadVista, saveTheme, saveVista, type Theme, type Vista } from './theme';
import { mostraVeduta } from './veduta';
import { conVeduta, datiVeduta } from './veduta/dati';
import { abilitaCitta, cacciaPreda, udienzaCitta, INCENDIO_SECONDI, cityExtra, cityModel, sceneOf, showCity, vedutaReame } from './citta';
import { renderTutorial, renderWelcome, TUTORIAL_PAGES, welcomeText } from './tutorial';
import { ANSELMO, honorific } from './advisor';
import { consiglioAnnuale } from './consiglio';
import { avviaOmbra, pianoOmbra, svelaOmbra, type Ombra } from './ombra';
import { CONSIGLIERE_SPEAKERS, renderConsigliereRendite, renderPiano } from './consigliere';
import { assumiConsigliere, CONSIGLIERI, congedaConsigliere, consigliereDi, incaricaGabelle, type GradoConsigliere } from '../domain/consigliere';
import { isPainted, setPainted, speechBox } from './speaker';
import { miniaturizza } from './miniatura';
import { aggiornaVolumeMusica, annoMusica, cambiaMusica, fineMusicaPeste, lasciaStacco, modalitaMusica, musicaAccesa, musicaFazione, musicaPeste, preparaMusica, suonaStacco, taci } from './musica';
import { effettoDi, voceDi } from './effetti';
import { impostaVolumeMusica, impostaVolumeSuoni, preparaSuoni, suonaEffetto, suonaVoce, volumeMusica, volumeSuoni } from './suoni';
import { fazionePagata, staccoDi } from './stacchi';
import { coronaNotice, famigliaNotice, nozzeNotice, operaComic, scenaFigure, titoloNotice } from './investiture';
import { comicText, DONI_FAZIONE, donoText, effectBadges, fitComic, outcomeText, renderEventComic, renderOutcomeComic, type ComicText } from './comics';
import { changedKinds, currentRates, KINDS, previewRates, renderRendite, rivoltaBevereNotice, spoilsFor, treasurerGreeting, treasurerReaction, updateLive, type RenditeUi } from './rendite';
import { isPagina, maxQty, menuBuildCard, semeInSospeso, preview, renderExtBuildCards, renderExtCards, renderFeedingOutcome, renderGuerraBuildCard, renderSignoriBuildCard, renderTrade, type TradeUi } from './trade';
import { FAMA, famaOf, parolaFama } from '../domain/fama';
import { datiVicina, perchéNoGuerra } from '../domain/vicine';
import { anteprimaServi, dispacciForestieri, anteprimaCompra, borghiQuestion, chiediAnselmo, borgoReaction, STILE_CONTADO, titoloCerchio, coviNuovi, dispacciCitta, covoNotice, massimoCompra, renderCompraBorgo, uominiReaction } from './borghi';
import { annotaAzione, annotaPasso, avviaDiagnostica } from './diagnostica';
import { NOME_PERSONAGGIO, type PersonaggioId } from '../domain/personaggi';
import { NOME_CARTA } from '../domain/regno';
import type { TipoSemina } from '../domain/semina';
import { ARTE_COLPO, arrestiNuovi, arrestoNotice, colpoCaption, deveAccogliere, dispacciFellone, felloneOzioso, missioneDaLeggere, felloniCard, gendarmiNotice, paginaAperta, renderArrivo, rispostaTesto, vistoDa, VOCE_SABOTTO } from './felloni';
import { dannoPieno, type FelloneId } from '../domain/felloni';
import { cauzioneNotice, deveScegliere, furtoNotice, personaggioAside, renderScelta } from './personaggi';
import { deveScegliereRegno, regnoAside, renderSceltaRegno } from './regno';
import { istruzioniLette, renderGesta, renderIstruzioniGesta, replicaAssalto, replicaBattuta, replicaCaccia } from './gesta';
import { seminaQuestion, seminaReaction } from './semina';
import { pesteCitta, pesteOra, type SceltaBorgo } from '../domain/borghi';
import type { StileContado } from '../domain/contado';
import { bottegheBar } from './botteghe-bar';
import { preparaSchedaTip } from './scheda-tip';
import { aoeDisponibile, scegliSoldati, soldatiOriginali } from '../battaglia/soldati-originali';

/** Pagina "Fra signori": le carte dell'espansione per gli affari con gli altri signori. */
/** Dinastia: dopo le gabelle, nei dispendimenti, la scheda che apre il menu della casata (albero, nozze, ripudio). */
function dinastiaCard(g: Game): string {
  const d = g.state.dinastia!, me = g.state.current, q = g.state.q;
  const nozze = sposabili(d, me, q).length, proposte = (d.proposte ?? []).filter(x => x.da === me).length;
  const sub = nozzeFerme(g.state, me) ? 'niente nozze con la peste in città' : nozze ? `${nozze} ${nozze === 1 ? 'membro da accasare' : 'membri da accasare'}` : proposte ? 'nozze in attesa di risposta' : "l'albero della casata, nozze e ripudi";
  const art = `<svg viewBox="0 0 64 48" class="card-art" aria-hidden="true"><path d="M32 8 v12 M16 20 h32 M16 20 v8 M48 20 v8 M32 20 v8" stroke="#7a5412" stroke-width="3" fill="none"/>
    <circle cx="32" cy="8" r="6" fill="#c99a2e" stroke="#7a5412" stroke-width="2"/><circle cx="16" cy="34" r="6" fill="#1f3f8a"/><circle cx="32" cy="34" r="6" fill="#a3221a"/><circle cx="48" cy="34" r="6" fill="#1f3f8a"/></svg>`;
  // da accasare, proposte, nozze ferme: è una notizia, resta sulla scheda
  const notizia = nozzeFerme(g.state, me) || nozze || proposte;
  return menuBuildCard(art, 'La Dinastia', notizia ? '' : `${sub.charAt(0).toUpperCase()}${sub.slice(1)}.`, 'data-act="casata"', 'Apri', 'dinastia-card', notizia ? sub : '');
}

const signoriPage = (cards: ExtCard[], back: string) => `<h2>Fra signori</h2>${renderExtCards(cards, '')}
  <div class="btns"><button data-act="signoriMenu" data-close="1" class="primary">${back}</button></div>`;

type RngKind = 'c64' | 'mulberry';

interface UiState {
  game: Game | null;
  /** slot di salvataggio della partita in corso */
  slot: string | null;
  /** l'ultimo salvataggio è riuscito: a fine anno si può dire che è il momento buono per smettere */
  salvata?: boolean;
  rngKind: RngKind;
  message: string;
  setup: { count: number; sorte: Sorte; rngKind: RngKind; names: string[]; genders: Gender[]; kinds: PlayerKind[]; levels: BotLevel[]; vocazioni: (Vocazione | '')[]; expansion: string | null; obiettivo: Obiettivo;
    /** con un solo signore si chiede conferma prima di iniziare: la domanda è aperta, o il giocatore ha scelto di giocare da solo */
    soloAsk?: boolean; soloOk?: boolean;
    /** battaglie animate: assalti e guerre di chi gioca si combattono sul campo */
    battaglie: boolean;
    /** i trucchi per provare (+10.000 scudi, +500 abitanti): solo in locale, spenti di regola */
    trucchi?: boolean;
    /** Settings, "Applica": la taratura della partita da cominciare (le differenze dal disco) */
    taratura: Valori };
  /** una battaglia animata è aperta: i bottoni che la lanciano non ripartono */
  inBattaglia?: boolean;
  /** pannelli dell'espansione nella Delibera */
  ext: ExtUi;
  /**
   * il messo con una proposta di pace o d'alleanza, nella città (vista moderna): `pronta` quando lui e il signore sono l'uno davanti
   * all'altro e si legge il trattato; `congedo` dopo la risposta, finché dura la fase
   */
  udienza?: { key: string; fase: string; pronta: boolean; congedo: boolean };
  /** Dinastia: pannello della casata */
  casata: CasataUi;
  trade: TradeUi;
  rendite: RenditeUi;
  comic: ComicUi;
  cantiere: CantiereUi;
  theme: Theme;
  /** vista classica (schede) o moderna (città isometrica): la scelta vale solo per il gioco base (haClassica) */
  vista: Vista;
  /** istantanea di inizio anno, per la cronaca del siparietto */
  yearSnap: YearSnapshot | null;
  interlude: Interlude | null;
  /** scene di fine anno dell'espansione (le battaglie), mostrate prima del riepilogo */
  scenes: { year: number; list: YearScene[]; i: number } | null;
  /** schermata iniziale: il mercante chiede se serve l'insegnamento, poi la scelta dei signori */
  screen: 'welcome' | 'setup';
  welcome: string;
  tutorial: { page: number; inGame: boolean } | null;
  /** veduta del reame a fine anno di un signore, prima del signore seguente o del siparietto */
  realmReview: RealmReview | null;
  /** anno di cui si sta leggendo il libro delle cronache */
  chronicleYear: number | null;
  realmText: { key: string; text: string };
  /** l'ombra del turno: il bot esperto ha giocato lo stesso anno su una copia (src/ui/ombra.ts) */
  ombra: Ombra | null;
  /** atto di acquisto mostrato come pergamena dopo un investimento */
  deed: Deed | null;
  deedCount: number;
  /** pergamena da chiudere (arruolamento, catapulte): finché è aperta il resto della pagina non risponde */
  notice: Notice | null;
  /** spesa che manda il tesoro in debito, o il consigliere che ferma il Fine anno: in attesa di conferma */
  confirm: DebtConfirm | AvvisoFine | null;
  /** turno per cui si è già cercato un pignoramento da annunciare */
  seizedKey?: string;
  /** turno già annunciato con lo stemma ("È il turno di…") */
  turnoKey?: string;
  /** la scheda della città (src/ui/benvenuto.ts) aperta per il signore di questo indice, al suo primo turno */
  benvenuto: number | null;
  /** signori (indice) che hanno già visto la scheda della loro città */
  benvenutoVisti: Set<number>;
  /** la scheda è stata riaperta dalla barra degli strumenti (entra di lato, senza la festa del primo turno) */
  benvenutoRivista?: boolean;
  /** turno in cui si è già mostrata l'investitura (o la corona) */
  titleKey?: string;
  coronaKey?: string;
  /** i felloni presi dagli altri o dal re, da mostrare uno alla volta all'inizio di questo turno */
  arresti?: { key: string; coda: ReturnType<typeof arrestiNuovi> };
  /** turno in cui si è già mostrata la vignetta dei lutti e delle nascite in famiglia (Dinastia) */
  famigliaKey?: string;
  /** turno in cui l'espansione ha già mostrato il suo avviso nei dispendimenti */
  reminderKey?: string;
}

/** Testi delle vignette, scelti una volta per evento così restano fissi ai ridisegni. */
interface ComicUi {
  key: string;
  event?: ComicText;
  outcome?: ComicText;
}

type PlayerKind = 'umano' | 'computer';

/** Veduta del reame a fine anno di un signore umano. */
interface RealmReview {
  player: Player;
  year: number;
  comment: string;
  /** la lettera del consigliere, con la sua mossa */
  consiglio?: string;
  /** il consigliere al servizio: parla lui al posto di Frate Anselmo */
  grado?: GradoConsigliere;
}

/** Chi parla a fine anno: il consigliere assoldato, o Frate Anselmo con la sua battuta. */
function reviewSpeech(r: RealmReview): string {
  if (!r.grado) return speechBox(ANSELMO, r.comment);
  return speechBox(CONSIGLIERE_SPEAKERS[r.grado], `${honorific(r.player)}, finito l'anno vi scrivo come stanno le cose, e che cosa avrei fatto al vostro posto.`);
}

/** Nomi per i signori del computer lasciati senza nome (nomi del tempo). */
const BOT_NAMES: Record<Gender, string[]> = {
  1: ['Ardoino', 'Berengario', 'Adalberto', 'Lamberto', 'Anscario', 'Guido', 'Ottone', 'Rodolfo', 'Ugo'],
  6: ['Matilde', 'Ermengarda', 'Teodolinda', 'Adelaide', 'Gisla', 'Ageltrude', 'Rotruda', 'Willa', 'Berta'],
};

/** Torrette in cima al riquadro, come nella cornice dello schermo originale. */
const battlements = `<div class="battlements" aria-hidden="true">${turret}${turret}${turret}</div>`;

const turnKey = (g: Game) => `${g.state.q}-${g.state.current}`;

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fmt = (n: number) => Math.floor(n).toLocaleString('it-IT');

function fullName(p: Player): string {
  return `${titleName(p.title)} ${esc(p.name)} da ${FEUDI[p.feudo]}`;
}

/** Seme casuale per una partita nuova. */
function freshSeed(): number {
  try {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  } catch {
    return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  }
}

function makeRng(kind: RngKind, state?: number[]): Rng {
  if (kind === 'c64') return new C64Rnd(state ?? ORIGINAL_SEED);
  return new Mulberry32(state?.[0] ?? freshSeed());
}

/**
 * Multiplayer, tutti insieme (src/multiplayer/pagina.ts): la partita arriva da fuori un anno alla volta, già col signore di questa
 * pagina al posto di chi è di turno, e quando il suo anno è finito ci torna. Assente: il gioco di sempre.
 */
export interface Rete {
  /** la pagina è pronta: da qui la rete la comanda */
  collega(app: { gioca(st: GameState, finito: boolean, posta: Game['posta']): void; disegna(): void }): void;
  /** "Inizia" nella schermata iniziale */
  crea(n: { players: NewPlayer[]; options: Options; expansion: string | null; taratura: Valori }): void;
  /** dopo ogni disegno, al posto del salvataggio */
  salva(g: Game): void;
  /** la colonna di chi ha finito e aspetta gli altri */
  attesa(): string;
  /** i messaggi fra i signori, in tempo reale: nella colonna a destra, prima del pannello dell'espansione */
  chat(): string;
  azione(data: DOMStringMap): void;
  esci(): void;
}

export interface MountOptions {
  rete?: Rete;
  /**
   * Generatore della partita. Il gioco usa sempre una sorte nuova ('mulberry');
   * 'c64' riproduce la sequenza dell'originale ed è usato dai test.
   */
  rngKind?: RngKind;
  /** false: partite senza fatti del reame (test che non li riguardano) */
  fatti?: boolean;
  /** false: partite senza i personaggi da scegliere al primo turno (test che non li riguardano) */
  personaggi?: boolean;
  /** false: niente scheda della città al primo turno (test che non la riguardano) */
  benvenuto?: boolean;
}

/**
 * La vista classica (stile C64 o pergamena) è congelata al gioco base: con un'espansione o la Dinastia si gioca solo nella moderna,
 * e le novità si disegnano solo lì.
 */
const haClassica = (g: Game): boolean => !g.insieme && !g.state.expansion && !g.state.dinastia;

/** Note accanto alle gabelle: il giudizio del sensale e quelle di un'espansione. */
function rateBadgesFor(g: Game): RateBadges {
  const ext = findExpansion(g.state.expansion)?.view.rateBadges;
  return (game, r) => {
    const a = sensaleBadges(game, r), b = ext?.(game, r) ?? null;
    return a || b ? { ...a, ...b } : null;
  };
}

export function mountApp(root: HTMLElement, opts: MountOptions = {}): void {
  // la musica di sottofondo parte al primo clic; gli effetti leggono la loro configurazione
  preparaMusica(root.ownerDocument);
  preparaSuoni();
  const startRng: RngKind = opts.rngKind ?? 'mulberry', rete = opts.rete;
  chatRete = rete?.chat;
  const ui: UiState = {
    game: null, slot: null, rngKind: startRng, message: '', setup: { count: 1, sorte: 'normale', rngKind: startRng, names: [], genders: [], kinds: [], levels: [], vocazioni: [], expansion: null, obiettivo: 'regno', battaglie: battaglieScelte(), taratura: {} },
    ext: { key: '', panel: null, say: '' },
    casata: { key: '', open: false },
    trade: { key: '', mode: 'menu', advisor: '', qty: 0 },
    rendite: { key: '', draft: { bevere: 0, macina: 0, commerzio: 0 }, advisor: '' },
    comic: { key: '' },
    cantiere: { key: '', advisor: '' },
    theme: loadTheme(),
    vista: loadVista(),
    yearSnap: null,
    interlude: null,
    scenes: null,
    screen: 'welcome',
    welcome: welcomeText(),
    tutorial: null,
    realmReview: null,
    chronicleYear: null,
    deed: null,
    deedCount: 0,
    notice: null,
    confirm: null,
    benvenuto: null,
    benvenutoVisti: new Set(),
    realmText: { key: '', text: '' },
    ombra: null,
  };
  // i log su disco, col server di sviluppo (src/ui/diagnostica.ts)
  avviaDiagnostica(() => ui.game);
  if (rete) {
    ui.vista = 'moderna';
    ui.screen = 'setup';
    ui.setup.count = 3;
    ui.setup.kinds = ['umano', 'umano', 'computer'];
  }

  /** Un dialogo a scelta è aperto: la Delibera, con i suoi dispacci, viene dopo. */
  const inDialogo = (g: Game) => g.state.phase.kind === 'commercio' && (!!ui.trade.replica || !!g.dialogo() || !!ui.trade.gesta || !!g.scenaGesta());

  /**
   * La fazione alle porte, con le battaglie animate: il campo già schierato e, a destra, la vignetta con le scelte vere
   * dell'imprevisto. La battaglia si combatte lì; le altre scelte chiudono il campo e valgono come sempre.
   */
  const apriFazione = (g: Game) => {
    const ph = g.state.phase;
    if (ui.inBattaglia || ph.kind !== 'evento' || !ph.faction) return;
    ui.inBattaglia = true;
    const f = ph.faction, p = g.player, nomeChiama = ph.chiamata ? g.state.players[ph.chiamata.da]?.name ?? '' : '';
    const info = ph.chiamata ? { ...FACTION_INFO[f], ...chiamataHead(f, nomeChiama) } : ph.cigno ? { ...FACTION_INFO[f], ...cignoHead(f, !!ph.leva) } : ph.scoperti ? { ...FACTION_INFO[f], ...scopertiHead } : ph.ritorno ? { ...FACTION_INFO[f], ...tornatiHead } : ph.ondata ? { ...FACTION_INFO[f], ...ondataHead(f, ph.ondata) } : FACTION_INFO[f];
    const scelte = g.factionOptions().map(o => {
      const t = optionText(p, f, o.id, g.factionWinChance(), g.luckCap(), g.levaSoldati(), ph.chiamata ? { nome: nomeChiama, giogo: ph.chiamata.giogo } : undefined);
      return { id: o.id, ok: o.ok, label: t.label, emblem: t.emblem, sub: o.ok ? t.sub : optionNo(o.id) };
    });
    const nemici = ph.nemici ?? hordeSize(f, g.state.q, 0.5);
    void battagliaFazione(g, f, nemici, { scelte, titolo: info.name, sottotitolo: `${info.headline} ${sceltaFrase(scelte.filter(c => c.ok).map(c => c.label))}`, didascalia: ui.comic.event?.caption ?? '' }).then(({ opt, esito }) => {
      ui.inBattaglia = false;
      act(() => g.chooseFaction(opt, esito));
    });
  };

  /**
   * I briganti, con le battaglie animate: il campo davanti alla porta e, a destra, la vignetta con la pugna e il riscatto. La
   * pugna si combatte lì e il suo esito sostituisce i dadi; il riscatto chiude il campo e vale come sempre.
   */
  const apriBriganti = (g: Game) => {
    const ph = g.state.phase;
    if (ui.inBattaglia || ph.kind !== 'evento' || ph.eventId !== BRIGANTI || ph.faction) return;
    ui.inBattaglia = true;
    const ev = EVENTS.find(e => e.id === BRIGANTI)!, cap = fmt(Math.min(800, g.luckCap()));
    void battagliaBriganti(g, { titolo: ev.title, sottotitolo: ev.description, didascalia: ui.comic.event?.caption ?? '', riscatto: `da 0 a ${cap} scudi, nessun rischio per i servi` }).then(({ scelta, campo }) => {
      ui.inBattaglia = false;
      act(() => g.chooseEvent(scelta, campo));
    });
  };

  const render = () => {
    const g = ui.game;
    const exp = g ? findExpansion(g.state.expansion) : null;
    // i pannelli dell'espansione valgono solo nella fase (Delibera o dispendimenti) del signore di turno
    if (g && ui.ext.key !== `${turnKey(g)}-${g.state.phase.kind}`) ui.ext = { key: `${turnKey(g)}-${g.state.phase.kind}`, panel: null, say: '' };
    // il pannello della casata vale nella fase in cui lo si è aperto
    if (g && ui.casata.key !== `${turnKey(g)}-${g.state.phase.kind}`) ui.casata = { key: `${turnKey(g)}-${g.state.phase.kind}`, open: false };
    // nuovo turno: il consigliere saluta con una frase adatta alla situazione
    if (g && g.state.phase.kind === 'commercio' && ui.trade.key !== turnKey(g)) {
      ui.trade = { key: turnKey(g), mode: 'menu', advisor: greeting(g.player, g.state.scalars, g.year), qty: 0 };
    }
    // fase rendite: il camerlengo presenta i conti, la bozza parte dalle gabelle in vigore
    if (g && g.state.phase.kind === 'rendite' && ui.rendite.key !== turnKey(g)) {
      ui.rendite = { key: turnKey(g), draft: currentRates(g.player), advisor: treasurerGreeting(g) };
    }
    const ph = g?.state.phase;
    // la partita sullo schermo: solo lei si ferma per le battaglie animate (le copie del consigliere no)
    if (g) g.interattiva = true;
    if (g && ph?.kind === 'evento') {
      const key = `${turnKey(g)}-${ph.eventId}${ph.scoperti ? '-scoperti' : ''}`;
      if (ui.comic.key !== key) ui.comic = { key, event: ph.scoperti ? scopertiText(g.player) : ph.chiamata && ph.faction ? chiamataText(ph.faction, g.player, g.state.players[ph.chiamata.da]?.name ?? '', ph.chiamata.giogo) : ph.cigno && ph.faction ? cignoText(ph.faction, g.player, !!ph.leva) : ph.outcome?.dono ? donoText(ph.outcome.dono, g.player, ph.outcome.scudi) : comicText(ph.eventId, g.player, ph.outcome?.scudi, ph.covo, ph.da, ph.outcome?.servi) };
      if (ph.outcome?.choice && !ph.faction && !ui.comic.outcome) ui.comic.outcome = outcomeText(ph.outcome, g.player);
      // attacco di una fazione: dopo la scelta la vignetta racconta l'esito, non più l'arrivo
      if (ph.faction && ph.outcome && !ph.awaitingChoice && !ui.comic.outcome) ui.comic.outcome = factionOutcomeText(ph.outcome, g.player);
    }
    // battaglie animate: una fazione alle porte apre subito il campo, con la sua vignetta a destra
    if (g && ph?.kind === 'evento' && ph.faction && ph.awaitingChoice && g.state.options.battaglieAnimate && !g.player.bot
      && !ui.realmReview && !ui.interlude && ui.chronicleYear === null && !ui.scenes && g.factionOptions().some(o => BATTLE_OPTIONS.includes(o.id))) apriFazione(g);
    // e i briganti: il campo in campo aperto, davanti alla porta
    if (g && ph?.kind === 'evento' && ph.eventId === BRIGANTI && !ph.faction && ph.awaitingChoice && g.state.options.battaglieAnimate && !g.player.bot
      && !ui.realmReview && !ui.interlude && ui.chronicleYear === null && !ui.scenes) apriBriganti(g);
    // all'inizio del turno di un giocatore, il bot esperto gioca lo stesso anno su una copia: a fine anno si confrontano le mosse
    if (g && ph && !g.finito && !g.player.bot && !deveScegliere(g) && !deveAccogliere(g) && consigliereDi(g) && (ph.kind === 'commercio' || ph.kind === 'fatto' || ph.kind === 'successione') && ui.ombra?.key !== turnKey(g)) {
      ui.ombra = avviaOmbra(g, turnKey(g));
    }
    // alle rendite il consigliere che giudica le gabelle è già al lavoro
    if (g && ph?.kind === 'rendite' && consigliereDi(g)) incaricaGabelle(g);
    if (g && ph?.kind === 'reame' && ui.realmText.key !== turnKey(g)) {
      ui.realmText = { key: turnKey(g), text: realmComment(g.player) };
    }
    if (g && ph?.kind === 'investimenti' && ui.cantiere.key !== turnKey(g)) {
      ui.cantiere = { key: turnKey(g), advisor: builderGreeting(g) };
    }
    // istantanea di inizio anno, prima che i signori del computer muovano
    if (g && !ui.yearSnap) ui.yearSnap = snapshot(g.state);
    // signori del computer: giocano in silenzio finché tocca a loro; il racconto è nel libro delle cronache
    if (g && !ui.realmReview && !ui.interlude && ui.chronicleYear === null && !ui.tutorial) {
      const q0 = g.state.q;
      while ((g.state.phase.kind === 'commercio' || g.state.phase.kind === 'fatto' || g.state.phase.kind === 'impresa' || g.state.phase.kind === 'arresto' || g.state.phase.kind === 'successione') && g.player.bot && g.state.q === q0) playBotTurn(g);
    }
    // fine dell'anno (tutti i signori hanno giocato): cala il sipario
    if (g && !ui.realmReview && ui.chronicleYear === null) {
      if (ui.yearSnap && g.state.q > ui.yearSnap.q) {
        // le battaglie dell'anno si vedono per prime, poi cala il sipario
        const year = 900 + ui.yearSnap.q;
        const list = exp?.view.yearEndScenes?.(g.state, year) ?? [];
        if (list.length) ui.scenes = { year, list, i: 0 };
        if (g.state.phase.kind !== 'fine') ui.interlude = buildInterlude(ui.yearSnap, g.state, exp?.view.mapMarkers?.(g.state) ?? '', exp?.view.mapRoutes?.(g.state) ?? '');
        ui.yearSnap = snapshot(g.state);
      }
    }
    // vista moderna: la città a partita in corso. Con un'espansione o la Dinastia
    // c'è solo lei, qualunque sia la scelta ricordata
    const moderna = !!g && (ui.vista === 'moderna' || !haClassica(g));
    // la veste di legno e pergamena: la moderna, e le pagine prima della partita (benvenuto, insegnamento, scelta dei signori)
    const vestita = moderna || !g;
    // la moderna ha una veste sola (legno e pergamena dipinti): il tema scelto vale per la classica, e lì si ritrova
    document.documentElement.dataset.theme = vestita ? 'pergamena' : ui.theme;
    // le immagini dei pezzi dipinti servono anche fuori dalla moderna (il ritratto di Lapo nel benvenuto)
    paintedSkin();
    document.documentElement.dataset.vista = vestita ? 'moderna' : 'classica';
    setPainted(vestita);
    // il font C64 non ha le lettere accentate: si scrive come sullo schermo originale ("piu'", "e' re")
    const paginaModerna = (g: Game, over?: ModernOver) => renderGame(g, ui.message, ui.trade, ui.rendite, ui.comic, ui.cantiere, ui.theme, ui.realmText.text, exp, ui.ext, ui.casata, 'moderna', over, ui.ombra?.key === turnKey(g) ? ui.ombra : null);
    let page: string;
    if (moderna && g) {
      // la città resta sempre in vista: le pagine a sé (insegnamento, cronache) diventano finestre, la veduta di fine anno va nella colonna
      // a fine anno il signore "di turno" può essere del computer (il primo della lista): in testa va chi gioca
      const chiGioca = rete ? g.player : g.state.players.find(x => !x.bot && x.caduto === undefined) ?? g.player;
      const over: ModernOver | undefined = ui.tutorial ? { window: renderTutorial(ui.tutorial.page, ui.tutorial.inGame) }
        : ui.realmReview ? { column: renderRealmReviewColumn(ui.realmReview), player: ui.realmReview.player }
        : ui.chronicleYear !== null ? { window: renderChronicle(g.state, ui.chronicleYear, exp?.view ?? null, rete ? 'stanza' : ui.salvata ? 'browser' : null), ...(chiGioca !== g.player ? { player: chiGioca } : {}) }
        : (ui.interlude || ui.scenes) && g.state.phase.kind !== 'fine' ? (chiGioca !== g.player ? { player: chiGioca } : {})
        : rete && g.finito && g.state.phase.kind !== 'fine' ? { column: rete.attesa() }
        : undefined;
      page = paginaModerna(g, over);
    } else if (!g) page = `<div class="moderna avvio">${ui.tutorial ? renderTutorial(ui.tutorial.page, ui.tutorial.inGame)
      : ui.screen === 'welcome' ? `<section class="card setup-card">${renderWelcome(ui.welcome)}</section>` : renderSetup(ui, !!rete)}</div>`;
    else if (ui.tutorial) page = renderTutorial(ui.tutorial.page, ui.tutorial.inGame);
    else if (ui.realmReview) page = renderRealmReview(ui.realmReview);
    else if (ui.chronicleYear !== null) page = renderChronicle(g.state, ui.chronicleYear, exp?.view ?? null, rete ? 'stanza' : ui.salvata ? 'browser' : null);
    // sotto il sipario e le scene di fine anno non si vede nulla: l'anno nuovo (e le sue notizie) comincia dopo la cronaca
    else if ((ui.interlude || ui.scenes) && g.state.phase.kind !== 'fine') page = '';
    else page = renderGame(g, ui.message, ui.trade, ui.rendite, ui.comic, ui.cantiere, ui.theme, ui.realmText.text, exp, ui.ext, ui.casata, 'classica', undefined, ui.ombra?.key === turnKey(g) ? ui.ombra : null);
    // la pergamena compare solo durante i dispendimenti
    if (ui.deed && g?.state.phase.kind !== 'investimenti') ui.deed = null;
    const deed = ui.deed && !ui.tutorial && !ui.realmReview ? renderDeed(ui.deed) : '';
    const overlay = ui.tutorial ? '' : ui.scenes ? renderScene(ui.scenes) : ui.interlude ? renderInterlude(ui.interlude) : '';
    // una scelta dell'espansione (es. una proposta di pace) si mostra solo sulla pagina del turno, non sotto sipari e cronache
    const onTurn = g && !g.finito && !g.player.bot && !overlay && !ui.realmReview && ui.chronicleYear === null && g.state.phase.kind !== 'fine';
    // l'annuncio del turno, con lo stemma della città: una volta per turno, quando il signore umano ha davanti la sua pagina
    // al primo anno ogni signore umano "pesca" la sua città: la scheda prende il posto dell'annuncio del turno
    if (onTurn && opts.benvenuto !== false && g.state.q === 0 && !ui.benvenutoVisti.has(g.state.current)) {
      ui.benvenutoVisti.add(g.state.current);
      ui.benvenuto = g.state.current;
      ui.benvenutoRivista = false;
      ui.turnoKey = turnKey(g);
    }
    if (onTurn && ui.turnoKey !== turnKey(g)) {
      ui.turnoKey = turnKey(g);
      annunciaTurno(g.player);
    }
    // Dinastia: i lutti e le nascite di quest'anno (decisi a inizio turno) si vedono subito, non solo nel giornale, e prima
    // di ogni altro avviso (il notaio che dice che il vedovo è di nuovo da sposare viene dopo il lutto); in qualunque
    // fase si apra il turno (un fatto del reame, un imprevisto), non solo nella Delibera
    if (onTurn && g.state.dinastia && !ui.notice && !ui.confirm && ui.benvenuto === null && ui.famigliaKey !== turnKey(g)) {
      ui.famigliaKey = turnKey(g);
      const fatti = (g.state.chronicle ?? []).filter(e => e.year === g.year && e.player === g.state.current).map(e => e.fact);
      const fam = fatti
        .filter((f): f is Extract<ChronicleFact, { t: 'famiglia' }> => f.t === 'famiglia' && (f.k === 'lutto' || f.k === 'nascita'));
      if (fam.length) ui.notice = famigliaNotice(g.player, fam, fatti.find(f => f.t === 'successione'));
    }
    // pignoramento di fine anno: la pergamena arriva al signore all'inizio del suo turno seguente, una volta sola
    if (onTurn && g.state.phase.kind === 'commercio' && ui.seizedKey !== turnKey(g)) {
      ui.seizedKey = turnKey(g);
      const end = g.state.chronicle?.find(e => e.year === g.year - 1 && e.player === g.state.current && e.fact.t === 'yearEnd')?.fact;
      if (end?.t === 'yearEnd' && end.seized && !ui.notice) ui.notice = seizedNotice(end.seized, g.player);
    }
    // nuovo titolo (o titolo perduto) e corona d'Italia: l'investitura la vede solo il signore interessato, all'inizio del suo turno
    if (onTurn && g.state.phase.kind === 'commercio' && !ui.notice) {
      const facts = (g.state.chronicle ?? []).filter(e => e.year === g.year - 1 && e.player === g.state.current).map(e => e.fact);
      const end = facts.find(f => f.t === 'yearEnd');
      if (ui.titleKey !== turnKey(g)) {
        ui.titleKey = turnKey(g);
        if (end?.t === 'yearEnd') ui.notice = titoloNotice(g.player, end.titleBefore, end.titleAfter);
      }
      if (!ui.notice && ui.coronaKey !== turnKey(g)) {
        ui.coronaKey = turnKey(g);
        const a = g.prossimoAnnuncio();
        if (a) ui.notice = coronaNotice(g, a);
      }
    }
    // un fellone preso da un altro signore, o dal re: la vignetta arriva a tutti, all'inizio del loro turno (in qualunque fase si apra)
    if (onTurn && !ui.notice && !ui.confirm && !ui.tutorial && ui.benvenuto === null) {
      if (ui.arresti?.key !== turnKey(g)) ui.arresti = { key: turnKey(g), coda: arrestiNuovi(g) };
      // prima il dispaccio del colpo compiuto, poi la vignetta dell'arresto (il Bargello lo aveva cercato prima del colpo):
      // la vignetta aspetta che le notizie del turno siano state viste
      const a = ui.arresti.coda[0];
      if (a && (ui.ext.seen || !missioneDaLeggere(g, a.fact.id))) ui.notice = arrestoNotice(g, ui.arresti.coda.shift()!);
    }
    // dispendimenti: l'ultima occasione per qualcosa che l'espansione ricorda (es. la merce da spedire)
    if (onTurn && g.state.phase.kind === 'investimenti' && ui.reminderKey !== turnKey(g)) {
      ui.reminderKey = turnKey(g);
      const r = exp?.view.reminder?.(g) ?? null;
      if (r && !ui.notice) ui.notice = r;
    }
    // Dinastia: le nozze della casata si vedono subito, con la vignetta e la musica; chi aveva proposto a un altro
    // giocatore le vede all'inizio del suo turno seguente
    if (onTurn && g.state.dinastia && !ui.notice && !ui.confirm && ui.benvenuto === null) {
      // (solo le nozze recenti: nei salvataggi di prima le vecchie non hanno il segno "vista")
      const f = (g.state.chronicle ?? []).find(x => x.player === g.state.current && x.year >= g.year - 1 && x.fact.t === 'famiglia' && x.fact.k === 'nozze' && !x.fact.vista)?.fact;
      if (f?.t === 'famiglia') {
        f.vista = true;
        ui.notice = nozzeNotice(g.state, g.state.current, f);
      }
    }
    // Dinastia: il notaio di corte spiega una regola la prima volta che conta (una volta sola)
    if (onTurn && g.state.dinastia && !ui.notice && !ui.confirm) {
      const a = g.prossimoAvviso();
      if (a) ui.notice = notaioNotice(a, g);
    }
    const decision: Decision | null = onTurn ? nozzeDecision(g) ?? prestitoDecision(g) ?? exp?.view.decision?.(g) ?? null : null;
    // una proposta di pace o d'alleanza: la voce del messaggero; nella vista moderna il messo entra in città, e quando il signore gli è
    // davanti il trattato sta nella colonna, al posto della pergamena in mezzo allo schermo
    const trattato = decision?.trattato && !ui.tutorial && !ui.confirm && ui.benvenuto === null && !ui.notice ? decision.trattato : null;
    const faseOra = g ? `${turnKey(g)}-${g.state.phase.kind}` : '';
    if (ui.udienza && ui.udienza.fase !== faseOra) ui.udienza = undefined;
    const ambasceria = g && decision?.trattato ? `${turnKey(g)}-${decision.trattato.k}-${decision.trattato.da}` : '';
    // data la risposta, il messo riparte
    if (ui.udienza && onTurn && ui.udienza.key !== ambasceria) ui.udienza.congedo = true;
    const inColonna = moderna && !!trattato;
    if (g && trattato) {
      suonaVoce('voceMessaggero', `messaggero-${ui.slot}-${ambasceria}`);
      if (inColonna) {
        if (ui.udienza?.key !== ambasceria) ui.udienza = { key: ambasceria, fase: faseOra, pronta: false, congedo: false };
        page = paginaModerna(g, { column: renderTrattato(decision!, ui.udienza.pronta) });
      }
    }
    const modal = inColonna ? '' : !g && ui.setup.soloAsk ? renderDecision(soloDecision(ui.setup.genders[0] ?? 1)) : !g || ui.tutorial ? '' : ui.confirm ? renderConfirm(ui.confirm) : ui.benvenuto !== null ? renderBenvenuto(g.state, ui.benvenuto, !!ui.benvenutoRivista) : ui.notice ? renderNotice(ui.notice) : ui.trade.compra && g.state.phase.kind === 'commercio' ? renderCompraBorgo(g, ui.trade.compra) : decision ? renderDecision(decision) : '';
    // vista moderna: colonna e finestra scorrono per conto loro; il ridisegno non deve riportarle in cima finché la schermata è la stessa
    const screen = moderna && g ? [turnKey(g), g.state.phase.kind, inColonna && `${ambasceria}-${ui.udienza?.pronta}`, ui.tutorial?.page, ui.chronicleYear, !!ui.realmReview, ui.ext.panel, ui.ext.step, ui.ext.menu, ui.ext.signori, ui.casata.open, ui.trade.mode].join('|') : g ? '' : `avvio-${ui.screen}`;
    const scrolled = ['.m-col', '.m-window'].map(sel => (screen && screen === lastScreen ? root.querySelector(sel)?.scrollTop ?? 0 : 0));
    const aperte = screen && screen === lastScreen ? [...root.querySelectorAll<HTMLElement>('details[data-piega][open]')].map(d => d.dataset.piega) : [];
    lastScreen = screen;
    chiudiTip();
    // i trucchi per provare: due pulsanti in basso a destra, per chi gioca
    const trucchi = g && g.state.options.trucchi && !g.player.bot && g.state.phase.kind !== 'fine'
      ? '<div class="trucchi"><button data-act="truccoScudi" title="trucco: 10.000 scudi in più">+10.000 scudi</button><button data-act="truccoServi" title="trucco: 500 servi in più">+500 abitanti</button></div>' : '';
    root.innerHTML = c64ify(page + deed + overlay + modal + trucchi);
    annotaPasso();
    for (const id of aperte) root.querySelector(`details[data-piega="${id}"]`)?.setAttribute('open', '');
    // il tema di guerra dura fino alla fine dell'anno della battaglia
    annoMusica(g && g.state.phase.kind !== 'fine' ? g.state.q : null);
    // la fazione alle porte: il suo tema, da quando appare la vignetta a quando si è combattuto o pagato
    const porte = g?.state.phase.kind === 'evento' && g.state.phase.awaitingChoice ? g.state.phase.faction ?? null : null;
    // pagata la fazione, la sua vignetta resta senza musica
    taci(!!g && fazionePagata(g.state.phase));
    if (!porte) musicaFazione(null);
    else if (onTurn && !ui.tutorial && !ui.interlude && !ui.scenes && ui.chronicleYear === null) musicaFazione(porte, g!.state.q);
    // la peste: la voce e poi la sua musica quando scoppia (dopo il fatto d'inizio anno, con il dialogo)
    if (!g || g.state.phase.kind === 'fine') fineMusicaPeste();
    else if (onTurn && !ui.tutorial && !ui.interlude) {
      const x = pesteOra(g.player, g.state.q), scoppio = !!x && x.dal === x.q;
      const prima = scoppio && ['fatto', 'impresa', 'successione'].includes(g.state.phase.kind);
      // prima la voce: "la peste è arrivata nei borghi!", o "la peste è in città" quando entra in città (una volta per epidemia),
      // all'inizio dell'anno, quando compaiono le scelte; finita la voce, la musica della peste (per intero), poi il sottofondo
      const voce = x && !prima ? suonaVoce(x.casa ? 'vocePesteCitta' : 'vocePesteBorghi', `peste-${ui.slot}-${g.state.current}-${x.dal ?? x.q}-${x.casa ? 'citta' : 'borghi'}`) : null;
      musicaPeste(!!x && !prima, scoppio ? `${ui.slot}-${x.dal}` : null, voce);
    }
    // il sottofondo della modalità della partita (gioco base o espansione)
    // Dinastia a vocazioni: le tracce della vocazione del (primo) signore umano, mercante o guerriero
    const umano = rete ? g?.player : g?.state.players.find(p => !p.bot) ?? g?.state.players[0];
    modalitaMusica(g?.state.expansion === VOCAZIONI_ID ? (umano?.vocazione === 'guerriero' ? 'spade-castelli' : 'vie-mercanti') : g?.state.expansion ?? 'base', umano && FEUDI[umano.feudo]);
    // la traccia breve del momento (un imprevisto, un lutto, la corona...) sopra la musica di base
    const scena = !ui.tutorial && ui.chronicleYear === null && ui.scenes ? ui.scenes.list[ui.scenes.i] : null;
    if (scena && ui.scenes) {
      // le scene di fine anno (le battaglie): la musica e l'effetto partono appena compaiono
      const key = `scena-${ui.scenes.year}-${ui.scenes.i}`;
      if (scena.musica) suonaStacco(scena.musica, key);
      else lasciaStacco();
      if (scena.effetto) suonaEffetto(scena.effetto, key);
    } else if (g && (onTurn || g.state.phase.kind === 'fine') && !ui.tutorial && !ui.interlude && ui.chronicleYear === null) {
      // lo stemma d'apertura ha il jingle della città; le buone notizie la festa di tutti
      const stemma = ui.benvenuto !== null && !ui.benvenutoRivista;
      const s = staccoDi(g, stemma ? 'festa' : ui.notice?.musica ?? (g.state.phase.kind === 'investimenti' && ui.cantiere.opera ? 'gloria' : null), ui.ext.seen || inColonna || inDialogo(g) ? null : exp?.view.musicaDispacci?.(g) ?? null);
      // due avvisi con la stessa traccia nella stessa fase (es. due felloni presi) suonano tutti e due
      if (s) suonaStacco(s.tipo, !stemma && ui.notice?.musica ? `${s.key}-${ui.notice.title}` : s.key, stemma ? FEUDI[g.player.feudo] : undefined);
      else lasciaStacco();
    } else if (!ui.tutorial && ui.chronicleYear === null) lasciaStacco();
    // (cronaca e guida aperte sopra il momento: la traccia continua)
    // effetti sonori: la pergamena che si apre e si chiude, la mappa del regno fra un anno e l'altro, la cronaca, la schermata del momento
    if (!!modal !== modalPrima) suonaEffetto(modal ? 'pergamena' : 'pergamenaChiudi');
    modalPrima = !!modal;
    // (sotto le battaglie di fine anno la carta aspetta: si sente quando compare)
    const anno = ui.interlude && !ui.interlude.closing && !ui.scenes ? ui.interlude.year : null;
    if (anno !== null && anno !== mappaPrima) suonaEffetto('mappa');
    mappaPrima = anno;
    if (ui.chronicleYear !== null && ui.chronicleYear !== cronacaPrima) suonaEffetto('pagina');
    cronacaPrima = ui.chronicleYear;
    if (g && onTurn && !ui.tutorial && !ui.interlude && ui.chronicleYear === null) {
      // le notizie d'inizio turno dell'espansione (un assalto, le catapulte sulle mura), o la schermata del momento
      const d = g.state.phase.kind === 'commercio' && !ui.ext.seen && !inColonna && !inDialogo(g) ? exp?.view.effettoDispacci?.(g) ?? null : null;
      const e = d ? { suono: d, key: `${turnKey(g)}-dispacci` } : effettoDi(g);
      if (e) suonaEffetto(e.suono, e.key);
      // il grido della gente all'imprevisto (dopo i dispacci, che hanno la precedenza)
      const v = d ? null : voceDi(g);
      if (v) suonaVoce(v.voce, `${ui.slot}-${v.key}`);
    }
    // la voce dell'avviso aperto (il vostro fellone in catene)
    if (g && onTurn && ui.notice?.voce && !ui.confirm && !ui.tutorial) suonaVoce(ui.notice.voce, `avviso-${ui.slot}-${turnKey(g)}-${ui.notice.voce}`);
    // l'albero della casata, se è più largo della pagina, si apre centrato sul signore di turno
    root.querySelectorAll<HTMLElement>('.genealogia-wrap').forEach(w => {
      const v = w.querySelector<HTMLElement>('.gen-nodo.voi');
      if (!v || w.scrollWidth <= w.clientWidth) return;
      const a = v.getBoundingClientRect(), b = w.getBoundingClientRect();
      w.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
    });
    if (moderna && g) {
      ['.m-col', '.m-window'].forEach((sel, i) => {
        const el = root.querySelector(sel);
        if (el && scrolled[i]) el.scrollTop = scrolled[i];
      });
      // il canvas della città è uno solo: dopo ogni ridisegno torna nel suo segnaposto, con il feudo da mostrare
      const slot = root.querySelector<HTMLElement>('#citta-slot');
      if (slot) {
        const rv = ui.realmReview, fine = g.state.phase.kind === 'fine' ? g.state.phase.winner : -1;
        const i = rv ? g.state.players.findIndex(x => x.feudo === rv.player.feudo) : g.state.players[fine] ? fine : g.state.current;
        const chi = rv ? rv.player : g.state.players[i], citta = cityModel(chi, cityExtra(g.state, i, rv ? 'autunno' : undefined));
        // la veduta del reame (a fine anno, e con la karta): l'inquadratura si allarga fino ai borghi; da duca in su la carta
        // del reame con la geografia vera, le città del cerchio e le frecce dell'anno (src/ui/veduta)
        const reame = !!rv || g.state.phase.kind === 'reame', q = rv ? rv.year - 900 : g.state.q;
        if (reame && conVeduta(g.state, chi)) mostraVeduta(slot, datiVeduta(g.state, i, chi, citta, q));
        else showCity(slot, reame ? vedutaReame(citta, chi, q) : citta, sceneOf(g.state, i, !!rv, rv ? rv.year - 900 : undefined, rv ? null : ui.udienza));
      }
      // il messo è arrivato e il signore gli è davanti: si legge il trattato
      const attesa = inColonna && !ui.udienza?.pronta ? ui.udienza : undefined;
      const leggi = () => { if (attesa && ui.udienza === attesa) apriTrattato(); };
      udienzaCitta(attesa ? leggi : null);
      // se la città non può mostrarlo (nessuna strada, scheda nascosta), dopo un po' si legge lo stesso
      if (attesa && attesa !== attesaPrima) setTimeout(leggi, 15000);
      attesaPrima = attesa;
      // il ciambellano in fuga per la città: un clic su di lui lo prende; se arriva alla porta è fuggito
      // (quello dell'imprevisto e quello dei fatti del reame)
      const fuga = () => (g.state.phase.kind === 'evento' || g.state.phase.kind === 'fatto') && !!g.state.phase.caccia && g.state.phase.awaitingChoice;
      const insegui = (preso: boolean) => (g.state.phase.kind === 'fatto' ? g.inseguiCiambellanoFatto(preso) : g.inseguiCiambellano(preso));
      cacciaPreda(slot && !ui.realmReview && fuga() ? {
        presa: () => { if (fuga()) act(() => insegui(true)); },
        fuggita: () => { if (fuga()) act(() => insegui(false)); },
      } : null);
      // l'incendio, la rivolta, l'alluvione: i bersagli si prendono con un clic; finito il tempo, quelli presi riducono il danno
      const fiamme = () => g.state.phase.kind === 'fatto' && !!g.state.phase.fiamme && g.state.phase.awaitingChoice;
      const prova = () => g.state.phase.kind === 'evento' && !!g.state.phase.abilita && g.state.phase.awaitingChoice;
      const sciami = () => g.state.phase.kind === 'fatto' && !!g.state.phase.sciami && g.state.phase.awaitingChoice;
      abilitaCitta(slot && !ui.realmReview && fiamme() ? { finito: n => { if (fiamme()) act(() => g.spegniIncendio(n)); } }
        : slot && !ui.realmReview && sciami() ? { finito: n => { if (sciami()) act(() => g.scacciaCavallette(n)); } }
        : slot && !ui.realmReview && prova() ? { finito: n => { if (prova()) act(() => g.esitoAbilita(n)); } } : null);
    }
    // l'imprevisto sta tutto in vista: la vignetta si adatta all'altezza della finestra
    fitComic(root);
    miniaturizza(root);
    if (modal) root.querySelector<HTMLButtonElement>('.notice .primary, .benv .primary')?.focus();
    if (ui.interlude && !ui.interlude.closing) root.querySelector<HTMLButtonElement>('.interlude button')?.focus();
    // i dispacci si srotolano una volta sola, quando la Delibera è davvero in vista (non sotto il siparietto)
    if (g && !ui.interlude && !ui.tutorial && !ui.realmReview && ui.chronicleYear === null && !inDialogo(g) && !inColonna) ui.ext.seen = true;
    // salvataggio automatico nello slot della partita; a partita finita lo slot si libera
    if (rete) {
      if (ui.game) rete.salva(ui.game);
    } else if (ui.game && ui.slot) {
      if (ui.game.state.phase.kind === 'fine') deleteSave(ui.slot);
      else ui.salvata = saveGame(ui.game.state, ui.rngKind, ui.slot);
    }
  };

  /** il messo che si aspettava al disegno precedente: il suo tempo massimo corre già */
  let attesaPrima: UiState['udienza'];
  const apriTrattato = () => {
    if (!ui.udienza || ui.udienza.pronta) return;
    ui.udienza.pronta = true;
    suonaEffetto('pergamena');
    render();
  };
  let lastScreen = '';
  const chiudiTip = preparaSchedaTip(root);
  // per gli effetti sonori: cosa c'era al disegno precedente
  let modalPrima = false, mappaPrima: number | null = null, cronacaPrima: number | null = null;
  window.addEventListener('resize', () => fitComic(root));
  // i font C64 arrivano dopo il primo disegno e cambiano le altezze dei testi
  document.fonts?.ready.then(() => fitComic(root));

  const act = (fn: () => { ok: boolean; reason?: string } | void) => {
    const r = fn();
    ui.message = r && !r.ok ? (r.reason ?? 'azione non valida') : '';
    if (r && !r.ok) suonaEffetto('errore');
    render();
  };

  const num = (name: string): number => {
    const el = root.querySelector<HTMLInputElement>(`[name="${name}"]`);
    return el && el.value.trim() !== '' ? Number(el.value) : NaN;
  };

  /**
   * Schermata iniziale: i valori si memorizzano senza ridisegnare. Ridisegnare
   * su ogni "change" sostituiva il pulsante Inizia mentre lo si cliccava (il
   * campo nome perde il focus tra pressione e rilascio), e il clic andava perso.
   * Si ridisegna solo quando cambia il numero di signori.
   */
  const rememberSetup = (t: HTMLInputElement) => {
    const m = /^(name|gender|kind|level|voc)(\d+)$/.exec(t.name ?? '');
    if (!m) return;
    const i = Number(m[2]);
    if (m[1] === 'name') ui.setup.names[i] = t.value;
    if (m[1] === 'gender' && (t.type !== 'radio' || t.checked)) ui.setup.genders[i] = Number(t.value) as Gender;
    if (m[1] === 'level') ui.setup.levels[i] = t.value as BotLevel;
    if (m[1] === 'voc') ui.setup.vocazioni[i] = t.value as Vocazione | '';
    if (m[1] === 'kind') {
      ui.setup.kinds[i] = t.value as PlayerKind;
      // si abilita il livello senza ridisegnare (vedi sopra)
      const lv = root.querySelector<HTMLSelectElement>(`[name="level${i}"]`);
      if (lv) lv.disabled = t.value !== 'computer';
      const nm = root.querySelector<HTMLInputElement>(`[name="name${i}"]`);
      if (nm) nm.placeholder = t.value === 'computer' ? BOT_NAMES[ui.setup.genders[i] ?? 1][i] : `Signore ${i + 1}`;
    }
  };

  root.addEventListener('change', e => {
    // il cursore dei suoni, lasciato: un clic di prova
    if ((e.target as HTMLInputElement).name === 'vol-suoni') return suonaEffetto('click');
    if (ui.game) return;
    const t = e.target as HTMLInputElement;
    rememberSetup(t);
    if (t.name === 'sorte') ui.setup.sorte = t.value as Sorte;
    if (t.name === 'battaglie') ricordaBattaglie(ui.setup.battaglie = t.checked);
    if (t.name === 'aiuto') ricordaAiuto(t.checked);
    if (t.name === 'trucchi') ui.setup.trucchi = t.checked;
    if (t.name === 'grafica') scegliSoldati(t.checked);
    if (t.name === 'count') {
      ui.setup.count = Number(t.value);
      render();
    }
  });

  root.addEventListener('submit', e => e.preventDefault());

  // cursore e campo numerico restano allineati; l'anteprima si aggiorna senza ridisegnare
  root.addEventListener('input', e => {
    const t = e.target as HTMLInputElement;
    // i cursori del volume, in fondo alla pagina: valgono subito, senza ridisegnare
    if (t.name === 'vol-musica' || t.name === 'vol-suoni') {
      const v = Number(t.value);
      if (t.name === 'vol-musica') {
        impostaVolumeMusica(v);
        aggiornaVolumeMusica();
      } else impostaVolumeSuoni(v);
      const out = t.parentElement?.querySelector('output');
      if (out) out.textContent = `${Math.round(v)}`;
      return;
    }
    const g = ui.game;
    if (!g) return rememberSetup(t);
    // Recluta servi: la paga cambia quanti ne vengono; il numero, quanto costano
    if (t.name === 'recluta-paga' || t.name === 'recluta-n' || t.dataset.per === 'recluta-n') {
      const paga = pagaServi(Number(root.querySelector<HTMLInputElement>('[name="recluta-paga"]')?.value)), tot = serviDisponibili(g.fontiServi(paga));
      const cursore = root.querySelector<HTMLInputElement>('[data-per="recluta-n"]'), numero = root.querySelector<HTMLInputElement>('[name="recluta-n"]');
      const v = Math.max(0, Math.min(tot, Math.floor(Number(t.value) || 0)));
      if (t.name === 'recluta-paga') {
        const out = root.querySelector('[name="recluta-paga-out"]');
        if (out) out.textContent = `${paga} scudi`;
      }
      const quanti = t.name === 'recluta-paga' ? Math.min(tot, Math.floor(Number(numero?.value) || 0) || tot) : v;
      for (const el of [cursore, numero]) if (el) {
        el.max = String(tot);
        if (el !== t) el.value = String(quanti);
      }
      const pv = root.querySelector('#recluta-anteprima');
      if (pv) pv.innerHTML = c64ify(anteprimaServi(g, paga, quanti));
      return;
    }
    // i cursori dei pannelli delle espansioni: muovono il loro campo numerico, e viceversa
    const gemello = root.querySelector<HTMLInputElement>(t.dataset.per ? `input[name="${t.dataset.per}"]` : `input[data-per="${t.name}"]`);
    if (gemello) {
      gemello.value = String(Math.floor(Number(t.value) || 0));
      return;
    }
    if (t.name?.startsWith('r-') && g.state.phase.kind === 'rendite') {
      const kind = t.name.slice(2) as (typeof KINDS)[number];
      ui.rendite.draft = { ...ui.rendite.draft, [kind]: Math.max(0, Math.min(99, Math.floor(Number(t.value) || 0))) };
      updateLive(root, g, ui.rendite.draft, rateBadgesFor(g));
      return;
    }
    if (ui.trade.compra && (t.name === 'compra-borgo' || t.name === 'compra-borgo-range')) {
      const x = ui.trade.compra;
      x.qty = Math.max(0, Math.min(massimoCompra(g, x.i), Math.floor(Number(t.value) || 0)));
      const other = root.querySelector<HTMLInputElement>(`[name="${t.name === 'compra-borgo' ? 'compra-borgo-range' : 'compra-borgo'}"]`);
      if (other) other.value = String(x.qty);
      const pv = root.querySelector('#compra-borgo-preview');
      if (pv) pv.innerHTML = c64ify(anteprimaCompra(g, x.i, x.qty));
      return;
    }
    const mode = ui.trade.mode;
    if (!g || mode === 'menu' || isPagina(mode) || (t.name !== 'qty' && t.name !== 'qty-range')) return;
    const max = maxQty(mode, g.player, g.state.scalars);
    const v = Math.max(0, Math.min(max, Math.floor(Number(t.value) || 0)));
    ui.trade.qty = v;
    const other = root.querySelector<HTMLInputElement>(`[name="${t.name === 'qty' ? 'qty-range' : 'qty'}"]`);
    if (other) other.value = String(v);
    const pv = root.querySelector('#trade-preview');
    if (pv) pv.innerHTML = c64ify(preview(mode, v, g.player, g.state.scalars, !!g.state.options.crescitaCerta, !!g.state.options.sazieta));
  });

  /** Scudi che un pulsante sta per spendere (0: non è un acquisto). */
  const purchaseCost = (g: Game, a: string, data: DOMStringMap, field: (name: string) => number): number => {
    let cost = 0;
    if (a === 'hireSensale') cost = hasSensale(g) ? 0 : sensaleCost(g.player, sensaleNow(g));
    if (a === 'invest') cost = (costoDi(g.player, data.kind as InvestmentKind) ?? 0) * Math.max(1, Number(data.times) || 1);
    else if (a === 'confirmTrade' && ui.trade.mode === 'buy') cost = Math.ceil((field('qty') * g.state.scalars.prezzo) / 1000 - g.favoreGrano('buy', field('qty')));
    else if (a === 'borgoCompraSi' && ui.trade.compra) cost = Math.ceil((field('compra-borgo') * (g.state.scalars.borghi?.[ui.trade.compra.i]?.prezzo ?? 0)) / 1000);
    else if (a === 'dialogo') cost = g.dialogo()?.find(o => o.id === data.opt)?.costo ?? 0;
    else if (a === 'reclutaServi') cost = Math.max(0, field('recluta-n')) * pagaServi(field('recluta-paga'));
    else if (a === 'ext') cost = findExpansion(g.state.expansion)?.view.cost?.(g, data.op!, data, field) ?? 0;
    return Number.isFinite(cost) ? cost : 0;
  };

  root.addEventListener('click', e => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
    if (!btn) return;
    // con una pergamena aperta valgono solo i suoi pulsanti (un doppio clic non compra due volte)
    const modal = root.querySelector('.notice-backdrop');
    if (modal && !modal.contains(btn)) return;
    suonaEffetto('click');
    handle(btn.dataset, num, false);
  });

  const handle = (data: DOMStringMap, num: (name: string) => number, confirmed: boolean): void => {
    const btn = { dataset: data };
    const g = ui.game;
    const a = data.act!;
    annotaAzione(confirmed ? { ...data, confermata: 'si' } : data);
    // un acquisto che manda il tesoro in debito (ma resta nel credito concesso) si conferma prima
    if (g && !confirmed) {
      const cost = purchaseCost(g, a, data, num), p = g.player, after = p.scudi - cost;
      if (cost > 0 && after < 0 && after >= -p.credito) {
        // i campi del pannello si ridisegnano sotto la pergamena: se ne tengono i valori di adesso
        const vals = new Map([...root.querySelectorAll<HTMLInputElement>('input[name], select[name]')].map(el => [el.name, el.value]));
        const field = (name: string) => { const v = vals.get(name); return v !== undefined && v.trim() !== '' ? Number(v) : NaN; };
        const saved = { ...data };
        ui.confirm = { cost, after: -after, usura: g.state.scalars.usura, run: () => handle(saved, field, true) };
        return render();
      }
    }
    switch (a) {
      case 'rete':
        return rete?.azione(data);
      case 'confirmYes': {
        const c = ui.confirm;
        ui.confirm = null;
        if (c) c.run();
        else render();
        return;
      }
      case 'confirmNo': {
        const c = ui.confirm;
        ui.confirm = null;
        if (c && 'torna' in c && c.torna) return c.torna();
        return render();
      }
      case 'udienza':
        return apriTrattato();
      case 'noticeClose':
        ui.notice = null;
        return render();
      case 'benvenutoClose':
        ui.benvenuto = null;
        ui.benvenutoRivista = false;
        return render();
      case 'schedaCitta':
        // la scheda della città, riaperta quando si vuole dalla barra degli strumenti
        if (!ui.game || ui.game.player.bot) return;
        ui.benvenuto = ui.game.state.current;
        ui.benvenutoRivista = true;
        return render();
      case 'soloYes':
        ui.setup.soloAsk = false;
        ui.setup.soloOk = true;
        // i campi della schermata sono ancora lì, sotto la pergamena
        return handle({ act: 'start' }, num, true);
      case 'soloNo':
        ui.setup.soloAsk = false;
        render();
        root.querySelector<HTMLSelectElement>('select[name="count"]')?.focus();
        return;
      case 'start': {
        // un signore solo: prima si chiede se non vuole compagnia
        if (ui.setup.count === 1 && !ui.setup.soloOk && !rete) {
          ui.setup.soloAsk = true;
          return render();
        }
        ui.setup.soloOk = false;
        const players: NewPlayer[] = [];
        for (let i = 0; i < ui.setup.count; i++) {
          const genderEl = root.querySelector<HTMLSelectElement>(`[name="gender${i}"]`);
          const gender = (genderEl ? Number(genderEl.value) : ui.setup.genders[i] ?? 1) as Gender;
          const kind = (root.querySelector<HTMLSelectElement>(`[name="kind${i}"]`)?.value ?? ui.setup.kinds[i] ?? 'umano') as PlayerKind;
          const level = (root.querySelector<HTMLSelectElement>(`[name="level${i}"]`)?.value ?? ui.setup.levels[i] ?? 'medio') as BotLevel;
          const typed = root.querySelector<HTMLInputElement>(`[name="name${i}"]`)?.value.trim() || ui.setup.names[i]?.trim();
          const name = typed || (kind === 'computer' ? BOT_NAMES[gender][i] : `Signore ${i + 1}`);
          // Dinastia a vocazioni: mercante o guerriero (vuoto: la sceglie il gioco per bilanciare)
          // la scelta ricordata prima del menu: ridisegnato sotto la domanda del signore solo, il menu può tornare indietro
          const voc = ui.setup.obiettivo === 'dinastia' ? ((ui.setup.vocazioni[i] ?? root.querySelector<HTMLSelectElement>(`[name="voc${i}"]`)?.value ?? '') as Vocazione | '') : '';
          players.push({ ...(kind === 'computer' ? { name, gender, bot: level } : { name, gender }), ...(voc ? { vocazione: voc } : {}) });
        }
        ui.rngKind = ui.setup.rngKind;
        // la taratura scelta con Settings (Applica), o quella del disco
        applicaTaratura(ui.setup.taratura);
        // la Dinastia si gioca sempre con le vocazioni (le due espansioni insieme); il Regno con l'espansione scelta
        const exp = findExpansion(ui.setup.obiettivo === 'dinastia' ? VOCAZIONI_ID : ui.setup.expansion);
        const rules = opts.personaggi === false ? { ...GAME_OPTIONS, personaggi: false } : GAME_OPTIONS;
        const chosen = { ...(opts.fatti === false ? rules : { ...rules, fatti: ui.setup.sorte }), ...(ui.setup.battaglie ? { battaglieAnimate: true } : {}) };
        // il contado del messere (src/domain/contado.ts) vale solo nella vista moderna: con un'espansione o la Dinastia
        // la carta del regno (src/domain/regno.ts): nella vista moderna, fuori dalla Dinastia
        const moderne = exp || ui.setup.obiettivo === 'dinastia' ? { ...chosen, contado: true, ...(ui.setup.obiettivo === 'dinastia' ? {} : { regno: true }) } : chosen;
        const conDinastia = ui.setup.obiettivo === 'dinastia' ? { ...moderne, dinastia: true } : moderne;
        // i trucchi per provare valgono solo in locale
        const options = ui.setup.trucchi && !rete ? { ...conDinastia, trucchi: true } : conDinastia;
        if (rete) return rete.crea({ players, options, expansion: exp?.rules.id ?? null, taratura: { ...ui.setup.taratura } });
        ui.game = Game.create(players, makeRng(ui.rngKind), options, exp?.rules ?? null);
        if (Object.keys(ui.setup.taratura).length) ui.game.state.taratura = { ...ui.setup.taratura };
        ui.slot = newSlotId();
        ui.message = '';
        ui.benvenuto = null;
        ui.benvenutoVisti = new Set();
        return render();
      }
      case 'resume': {
        const save = loadGame(btn.dataset.slot);
        if (save) {
          const exp = findExpansion(save.state.expansion);
          if (save.state.expansion && !exp) {
            ui.message = "La partita salvata usa un'espansione che non è più presente.";
            return render();
          }
          ui.rngKind = save.rngKind;
          applicaTaratura(save.state.taratura);
          ui.slot = save.id;
          ui.game = new Game(save.state, makeRng(save.rngKind, save.state.rngState), exp?.rules ?? null);
          ui.benvenuto = null;
          ui.benvenutoVisti = new Set();
        }
        return render();
      }
      case 'truccoScudi':
        if (ui.game?.state.options.trucchi && !ui.game.player.bot) ui.game.player.scudi += 10000;
        return render();
      case 'truccoServi':
        if (ui.game?.state.options.trucchi && !ui.game.player.bot) ui.game.player.servi += 500;
        return render();
      case 'impostazioni':
        applicaTaratura(ui.setup.taratura);
        apriImpostazioni({ valori: valoriAttuali(), onApplica: cambi => { ui.setup.taratura = cambi; applicaTaratura(cambi); render(); } });
        return;
      case 'deleteSave':
        if (btn.dataset.slot) deleteSave(btn.dataset.slot);
        return render();
      case 'expansion':
        ui.setup.expansion = btn.dataset.id || null;
        return render();
      case 'obiettivo':
        ui.setup.obiettivo = btn.dataset.id === 'dinastia' ? 'dinastia' : 'regno';
        return render();
      case 'casata':
        ui.casata = { ...ui.casata, open: !btn.dataset.close, membro: undefined, ripudio: undefined, say: undefined };
        ui.message = '';
        return render();
      case 'din': {
        const op = btn.dataset.op, c = ui.casata;
        const say = (r: { ok: boolean; reason?: string }, ok: string) => (c.say = r.ok ? ok : r.reason ?? 'non si può');
        if (op === 'membro') {
          c.membro = btn.dataset.membro ? Number(btn.dataset.membro) : undefined;
          c.say = undefined;
        } else if (op === 'sposa') {
          const con = JSON.parse(btn.dataset.con!) as Sposo;
          const r = g!.proponiNozze(Number(btn.dataset.membro), con);
          say(r, r.answered === false ? "La proposta è partita: l'altro signore risponderà nel suo turno." : r.accepted ? 'Le nozze sono celebrate!' : 'La proposta è stata rifiutata.');
          if (r.ok) c.membro = undefined;
        } else if (op === 'ripudio') c.ripudio = Number(btn.dataset.m);
        else if (op === 'ripudioNo') c.ripudio = undefined;
        else if (op === 'ripudioSi') {
          say(g!.ripudia(Number(btn.dataset.m)), 'Il matrimonio è sciolto.');
          c.ripudio = undefined;
        } else if (op === 'appoggio') {
          const v = root.querySelector<HTMLSelectElement>('[name="appoggio"]')?.value ?? '';
          say(g!.appoggia(v === '' ? undefined : Number(v)), 'Il vostro voto è registrato.');
        } else if (op === 'testamento') {
          const v = root.querySelector<HTMLSelectElement>('[name="testamento"]')?.value ?? '';
          say(g!.testamento(v === '' ? undefined : Number(v)), v === '' ? 'Nessun testamento.' : 'Il notaio ha messo il testamento sotto sigillo.');
        } else if (op === 'dieta') {
          const r = g!.convocaDieta();
          say(r, `I grandi sono riuniti a Pavia: ${(r.costo ?? 0).toLocaleString('it-IT')} scudi di doni, e la vostra legittimità sale.`);
        } else if (op === 'appannaggio') {
          say(g!.appannaggio(Number(btn.dataset.id)), "L'appannaggio è concesso: non tramerà contro il vostro erede.");
        } else if (op === 'prestito') {
          const a = Number(btn.dataset.a);
          const bene = (root.querySelector<HTMLSelectElement>(`[name="prBene-${a}"]`)?.value ?? 'scudi') as BeneCasata;
          const qty = Number(root.querySelector<HTMLInputElement>(`[name="prQty-${a}"]`)?.value ?? 0);
          const r = g!.chiediPrestito(a, bene, qty);
          say(r, esitoRichiestaText(g!, a, r, bene, qty));
        } else if (op === 'prestitoSi' || op === 'prestitoNo') {
          const si = op === 'prestitoSi', req = (g!.state.dinastia?.richiesteCasata ?? []).find(x => x.id === Number(btn.dataset.target));
          const r = g!.rispondiPrestito(Number(btn.dataset.target), si);
          if (!r.ok) ui.message = r.reason ?? '';
          else if (req) {
            const who = g!.state.players[req.da].name;
            ui.notice = si
              ? { title: 'Prestito concesso', body: `Avete prestato a ${who} ${quantoBene(req.bene, req.qty)}: ve li renderà fra ${PRESTITO_ANNI} anni.` }
              : { title: 'Prestito negato', body: r.rotto ? `Avete negato il prestito a ${who}, e il vincolo fra le casate si è rotto: non siete più parenti, il suo prestigio non va più alla vostra casata, e ${who} se ne tiene offeso.` : `Avete negato il prestito a ${who}. Il vincolo per ora tiene, ma ${who} non lo dimentica.` };
          }
          return render();
        } else if (op === 'nozzeSi' || op === 'nozzeNo') {
          const r = g!.rispondiNozze(Number(btn.dataset.target), op === 'nozzeSi');
          ui.message = r.ok ? '' : r.reason ?? '';
          return render();
        }
        ui.message = '';
        return render();
      }
      case 'trasferisci':
        return act(() => g!.trasferisciErede(Number(btn.dataset.citta)));
      case 'successione': {
        const nome = root.querySelector<HTMLInputElement>('[name="erede"]')?.value;
        // Dinastia a vocazioni: l'erede può scegliere l'altra vocazione
        const voc = root.querySelector<HTMLSelectElement>('[name="vocazione-erede"]')?.value as Vocazione | undefined;
        if (voc && voc !== g!.player.vocazione) {
          const r = g!.scegliVocazione(voc);
          if (!r.ok) return act(() => r);
        }
        return act(() => g!.continueAfterSuccessione(nome));
      }
      case 'extOpen': {
        const exp = findExpansion(g!.state.expansion);
        const panel = btn.dataset.panel!;
        if (exp) ui.ext = { ...ui.ext, panel, say: exp.view.open(g!, panel) };
        return render();
      }
      case 'apriAttacco': {
        // la finestra di All'attacco (Spade e Castelli): un feudo per volta, il pulsante Inviate porta il bersaglio
        const dlg = root.querySelector<HTMLDialogElement>('#dlg-attacco'), invia = dlg?.querySelector<HTMLButtonElement>('.dlg-invia');
        if (!dlg || !invia) return;
        invia.dataset.target = btn.dataset.target ?? '';
        invia.dataset.goal = btn.dataset.goal ?? 'campo';
        const titolo = dlg.querySelector('.dlg-titolo');
        if (titolo) titolo.textContent = btn.dataset.titolo ?? "All'attacco";
        if (typeof dlg.showModal === 'function') dlg.showModal();
        else dlg.setAttribute('open', '');
        return;
      }
      case 'chiudiAttacco':
      {
        const dlg = root.querySelector<HTMLDialogElement>('#dlg-attacco');
        if (dlg && typeof dlg.close === 'function') dlg.close();
        else dlg?.removeAttribute('open');
      }
        return;
      case 'extArchive':
        ui.ext.archived = true;
        return render();
      case 'extClose':
        ui.ext.panel = null;
        return render();
      case 'signoriMenu':
        ui.ext.signori = btn.dataset.close ? undefined : g!.state.phase.kind;
        ui.message = '';
        return render();
      case 'warMenu':
        ui.ext.menu = btn.dataset.close ? undefined : 'guerra';
        ui.message = '';
        return render();
      case 'ext': {
        const exp = findExpansion(g!.state.expansion);
        if (!exp) return;
        // con le battaglie animate certe azioni si combattono prima sul campo (scacciare i briganti): poi l'azione con l'esito
        const sulCampo = g!.state.options.battaglieAnimate && !g!.player.bot && !btn.dataset.campo && !ui.inBattaglia ? exp.view.campo?.(g!, btn.dataset.op!) : null;
        if (sulCampo) {
          ui.inBattaglia = true;
          const data = { ...btn.dataset };
          void battagliaBriganti(g!, { ...sulCampo, riscatto: null }, { banda: sulCampo.briganti }).then(({ campo }) => {
            ui.inBattaglia = false;
            const r = exp.view.act(g!, data.op!, { ...data, campo: `${campo?.win ? 1 : 0}:${campo?.soldati ?? 0}` } as DOMStringMap, num);
            ui.ext.say = r.say;
            if (r.panel !== undefined) ui.ext.panel = r.panel;
            if (r.notice) ui.notice = r.notice;
            if (r.suono) suonaEffetto(r.suono);
            render();
          });
          return;
        }
        const r = exp.view.act(g!, btn.dataset.op!, btn.dataset, num);
        ui.ext.say = r.say;
        if (r.panel !== undefined) ui.ext.panel = r.panel;
        if (r.notice) ui.notice = r.notice;
        if (r.suono) suonaEffetto(r.suono);
        ui.message = '';
        render();
        // la risposta del consigliere sta in cima al pannello: se il modulo l'ha spinta fuori schermo, la si riporta in vista
        // (con un avviso aperto no: dice già tutto lui, e poi si continua da dove si era)
        const box = r.notice ? null : root.querySelector('.ext-panel')?.previousElementSibling;
        if (box?.classList.contains('advisor') && box.getBoundingClientRect().top < 0) {
          const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
          box.scrollIntoView?.({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
        }
        return;
      }
      case 'sceneNext':
        if (!ui.scenes) return;
        ui.scenes.i += 1;
        if (ui.scenes.i >= ui.scenes.list.length) ui.scenes = null;
        return render();
      case 'interludeClose': {
        if (!ui.interlude || ui.interlude.closing) return;
        ui.interlude.closing = true;
        render();
        const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        const year = ui.interlude.year;
        setTimeout(() => {
          ui.interlude = null;
          ui.chronicleYear = year;
          render();
          root.scrollIntoView?.({ block: 'start' });
        }, reduced ? 0 : 900);
        return;
      }
      case 'chronicleClose':
        ui.chronicleYear = null;
        return render();
      case 'new':
        if (rete) return rete.esci();
        ui.yearSnap = null;
        ui.interlude = null;
        ui.scenes = null;
        ui.chronicleYear = null;
        // la partita in corso resta nel suo slot: si potrà riprendere
        ui.slot = null;
        ui.game = null;
        return render();
      case 'dialogo': {
        const r = g!.rispondi(btn.dataset.opt as SceltaPeste);
        if (r.ok && r.esito) ui.trade.replica = replicaPeste(g!, r.esito);
        return render();
      }
      case 'dialogoFine':
        delete ui.trade.replica;
        return render();
      case 'gesta': {
        const s = g!.scenaGesta(), b = g!.battuteGesta().find(x => x.id === btn.dataset.opt);
        if (!s || !b) return render();
        const r = g!.rispondiGesta(b.id);
        if (r.ok) ui.trade.gesta = replicaBattuta(b.testo, s.nodo.chi, r, b.sorte !== undefined, s.atto);
        else ui.message = r.reason ?? '';
        return render();
      }
      case 'gestaAvanti':
        delete ui.trade.gesta;
        return render();
      case 'gestaCaccia': {
        const s = g!.scenaGesta(), c = g!.cacciaDellaGesta();
        if (!s || !c) return render();
        const r = g!.cacciaGesta(btn.dataset.k === '1' ? 1 : 0);
        if (r.ok) ui.trade.gesta = replicaCaccia(r, c.nome, r.fine?.chi ?? s.nodo.chi, s.atto);
        else ui.message = r.reason ?? '';
        return render();
      }
      case 'gestaMercenari': {
        const r = g!.mercenariGesta();
        if (!r.ok) ui.message = r.reason ?? '';
        return render();
      }
      case 'gestaIstruzioni':
        ui.trade.istruzioniGesta = true;
        return render();
      case 'gestaComincia':
        istruzioniLette(g!);
        delete ui.trade.istruzioniGesta;
        return render();
      case 'gestaAssalto': {
        const s = g!.scenaGesta();
        if (!s || s.nodo.tipo !== 'battaglia' || ui.inBattaglia) return render();
        const nodo = s.nodo, atto = s.atto;
        const fatto = (campo?: { win: boolean; soldati: number; servi: number } | null) => {
          ui.inBattaglia = false;
          const r = g!.assaltoGesta(campo ?? undefined);
          if (r.ok) ui.trade.gesta = replicaAssalto(r, r.fine?.chi ?? nodo.chi, atto);
          render();
        };
        if (g!.state.options.battaglieAnimate && !g!.player.bot) {
          ui.inBattaglia = true;
          void battagliaGesta(g!, nodo.titolo).then(fatto);
          return;
        }
        return fatto();
      }
      case 'tradeMode': {
        if (btn.dataset.mode === 'borghi') {
          ui.trade = { ...ui.trade, mode: 'borghi', advisor: borghiQuestion(g!) };
          ui.message = '';
          return render();
        }
        if (btn.dataset.mode === 'semina') {
          ui.trade = { ...ui.trade, mode: 'semina', advisor: seminaQuestion(g!) };
          ui.message = '';
          return render();
        }
        const mode = btn.dataset.mode as TradeMode;
        const sc = g!.state.scalars, p = g!.player;
        const start = mode === 'feed' ? sc.pane ?? Math.min(sc.domanda, p.grano) : 0;
        ui.trade = { ...ui.trade, mode, advisor: question(mode, p, sc), qty: start };
        ui.message = '';
        return render();
      }
      case 'semina': {
        const tipo = btn.dataset.tipo as TipoSemina, r = g!.semina(tipo), p = g!.player;
        if (!r.ok) ui.trade.advisor = refusal(r.reason, p);
        else ui.trade = { ...ui.trade, mode: 'menu', advisor: seminaReaction(g!, tipo) };
        return render();
      }
      case 'regno': {
        const r = g!.scegliRegno(Number(btn.dataset.k));
        if (!r.ok) return act(() => r);
        const c = g!.player.regno?.carta;
        ui.trade = { ...ui.trade, mode: 'menu', advisor: `La carta del regno è nelle vostre mani${c ? `: ${NOME_CARTA[c.id].toLowerCase()}` : ''}. Che cosa deliberate?` };
        ui.message = '';
        return render();
      }
      case 'personaggio': {
        const id = btn.dataset.id as PersonaggioId, r = g!.scegliPersonaggio(id);
        if (!r.ok) return act(() => r);
        // il presagio e i prezzi possono essere cambiati: la Delibera riparte da capo
        ui.trade = { ...ui.trade, mode: 'menu', advisor: `Ottima scelta: ${NOME_PERSONAGGIO[id]} è al vostro servizio. Che cosa deliberate?` };
        ui.message = '';
        return render();
      }
      case 'furtoApri':
        ui.ext = { ...ui.ext, panel: null };
        ui.trade = { ...ui.trade, mode: 'furto' };
        ui.message = '';
        return render();
      case 'furto': {
        const { signore, borgo } = btn.dataset;
        const r = g!.ruba(signore === undefined ? {} : { signore: Number(signore), borgo: Number(borgo) });
        if (!r.ok || !r.esito) return act(() => r);
        ui.notice = furtoNotice(g!, r.esito);
        ui.trade = { ...ui.trade, mode: 'menu', advisor: "Di Gennarone io non so nulla. Cos'altro comandate?" };
        ui.message = '';
        return render();
      }
      case 'cauzioneGennarone': {
        const r = g!.pagaCauzione();
        if (!r.ok) return act(() => r);
        ui.notice = cauzioneNotice(g!, r.signore!);
        ui.trade = { ...ui.trade, mode: 'menu', advisor: 'Ho scritto "spese varie" nel registro. Che cosa deliberate?' };
        ui.message = '';
        return render();
      }
      case 'felloneApri':
        ui.trade = { ...ui.trade, porta: turnKey(g!) };
        return render();
      case 'felloneAccogli': {
        const r = g!.accogliFellone();
        if (!r.ok) return act(() => r);
        ui.trade = { ...ui.trade, mode: 'menu' };
        ui.message = '';
        return render();
      }
      case 'felloniApri':
        ui.ext = { ...ui.ext, panel: null };
        ui.trade = { ...ui.trade, mode: 'felloni', felloni: {}, advisor: '' };
        ui.message = '';
        return render();
      case 'fellonePagina':
        ui.trade = { ...ui.trade, felloni: { id: btn.dataset.id as FelloneId }, advisor: '' };
        return render();
      case 'felloneArma':
        ui.trade = { ...ui.trade, felloni: { id: paginaAperta(g!, ui.trade.felloni), gendarmi: !ui.trade.felloni?.gendarmi }, advisor: '' };
        return render();
      case 'felloneOrdine': case 'felloneVendi': case 'felloneBargello': case 'felloneGendarmi': {
        const d = btn.dataset, id = paginaAperta(g!, ui.trade.felloni), luogo = { citta: Number(d.citta), posto: Number(d.posto) };
        let detto = '';
        if (a === 'felloneGendarmi' && id) {
          const r = g!.mandaGendarmi(id, luogo);
          if (r.esito) ui.notice = gendarmiNotice(g!, id, luogo, r.esito);
          else if (!r.ok) detto = r.reason;
        } else if (a === 'felloneBargello' && id) {
          const r = g!.mandaBargello(id, luogo.citta);
          detto = r.risposta ? rispostaTesto(r.risposta) : r.ok ? '' : r.reason;
        } else {
          const r = a === 'felloneOrdine' ? g!.mandaFellone(d.v === '' ? null : Number(d.v)) : a === 'felloneVendi' ? g!.vendiFellone() : { ok: true as const };
          if (!r.ok) detto = r.reason;
        }
        ui.trade = { ...ui.trade, felloni: { id }, advisor: detto };
        ui.message = '';
        return render();
      }
      case 'hireSensale': {
        const r = hireSensale(g!);
        ui.rendite.sensaleSay = r.ok ? hiredLine(g!) : `Non si può, ${g!.player.gender === 1 ? 'Messere' : 'Madonna'}: ${r.reason}.`;
        // il sensale mette subito sui cursori le gabelle che consiglia
        const c = r.ok ? sensaleConsiglio(g!) : null;
        if (c) ui.rendite.draft = { ...c.mantenere };
        return render();
      }
      case 'consigliere': {
        const grado = Number(btn.dataset.grado) as GradoConsigliere, r = assumiConsigliere(g!, grado);
        const h = g!.player.gender === 1 ? 'Messere' : 'Madonna';
        ui.rendite.sensaleSay = r.ok ? undefined : `Non si può, ${h}: ${r.reason}.`;
        // chi giudica le gabelle mette subito sui cursori quelle che consiglia
        const c = r.ok && CONSIGLIERI[grado].sensale ? sensaleConsiglio(g!) : null;
        if (c) ui.rendite.draft = { ...c.mantenere };
        return render();
      }
      case 'congedaConsigliere': {
        const r = congedaConsigliere(g!);
        ui.rendite.sensaleSay = r.ok ? undefined : r.reason;
        return render();
      }
      case 'sensaleRates': {
        const c = sensaleConsiglio(g!);
        const w = btn.dataset.which, r = w === 'rapide' ? c?.rapide : w === 'massimo' ? c?.massimo : c?.mantenere;
        if (r) ui.rendite.draft = { ...r };
        return render();
      }
      case 'borgo': {
        const i = Number(btn.dataset.i), scelta = btn.dataset.scelta as SceltaBorgo, qty = num(`borgo-${i}`);
        const r = g!.borgo(i, scelta, qty), nome = g!.player.borghi?.[i]?.nome ?? '';
        ui.trade.advisor = r.ok ? borgoReaction(nome, scelta, qty, r.scudi ?? 0, r.gente ?? 0, r.redento) : refusal(r.reason, g!.player);
        return render();
      }
      case 'borgoCompra': {
        const i = Number(btn.dataset.i), p = g!.player, sc = g!.state.scalars, max = massimoCompra(g!, i);
        // si parte da quel che manca alla domanda, o da tutto quello che si può pagare senza debiti
        const manca = sc.domanda - p.grano, contanti = Math.max(0, Math.floor((p.scudi * 1000) / Math.max(1, sc.borghi?.[i]?.prezzo ?? 1)));
        ui.trade.compra = { i, qty: Math.max(0, Math.min(max, contanti, manca > 0 ? Math.ceil(manca) : Infinity)) };
        return render();
      }
      case 'cittaVendi': case 'cittaCompra': case 'cittaDona': {
        const j = Number(btn.dataset.i), nome = g!.player.vicine?.[j] ? datiVicina(g!.player, j).nome : '';
        if (a === 'cittaDona') {
          const scudi = num(`citta-dona-${j}`), r = g!.donaCitta(j, scudi);
          ui.trade.advisor = r.ok ? `I notabili di ${nome} accettano ${fmt(scudi)} scudi, e parlano bene di voi.` : refusal(r.reason, g!.player);
        } else {
          const vendi = a === 'cittaVendi', qty = num(`${vendi ? 'citta-vendi' : 'citta-compra'}-${j}`);
          const r = vendi ? g!.vendiCitta(j, qty) : g!.compraCitta(j, qty);
          ui.trade.advisor = !r.ok ? refusal(r.reason, g!.player) : vendi ? `I carri partono per ${nome} con ${fmt(qty)} misure: ${fmt(r.scudi ?? 0)} scudi.` : `I carri di ${nome} portano ${fmt(qty)} misure nei vostri granai, per ${fmt(r.scudi ?? 0)} scudi.`;
        }
        return render();
      }
      case 'cittaDifendi': case 'cittaGuerra': {
        const p = g!.player, j = Number(btn.dataset.i), nome = p.vicine?.[j] ? datiVicina(p, j).nome : '', guerra = a === 'cittaGuerra';
        const uomini = (servi: number, soldati: number) => [soldati ? `${soldati} soldati` : '', servi ? `${servi} servi` : ''].filter(Boolean).join(' e ') || 'nessuno';
        const fatto = (r: ReturnType<Game['rispondiCitta']> | ReturnType<Game['guerraCitta']>) => {
          if (!r.ok) ui.trade.advisor = refusal(r.reason, p);
          else if (guerra) {
            const e = (r as ReturnType<Game['guerraCitta']>).esito!;
            const resi = (e.borghi ?? []).map(i => p.borghi?.[i]?.nome).filter(Boolean).join(' e ');
            ui.trade.advisor = e.win
              ? `${nome} ha piegato il capo: ci è sottomessa, e ci paga ${e.bottino ?? 0} scudi di preda${resi ? `; ${resi} torna nostro` : ''}. Abbiamo perso ${uomini(e.servi, e.soldati)}.${e.giusta ? '' : ' Ma era una guerra senza ragione: le altre città ci guardano con sospetto.'}`
              : `Respinti sotto le mura di ${nome}: abbiamo perso ${uomini(e.servi, e.soldati)}, e le dobbiamo ${e.tributo ?? 0} scudi di tributo di guerra.${e.giusta ? '' : ' E senza una ragione: le altre città non lo dimenticheranno.'}`;
            suonaEffetto('spade');
          } else {
            const e = (r as ReturnType<Game['rispondiCitta']>).esito, d = e?.difesa;
            const borgo = e?.sacco && e.sacco.borgo >= 0 ? p.borghi?.[e.sacco.borgo]?.nome ?? 'un borgo' : 'il contado';
            ui.trade.advisor = d?.win
              ? `Li abbiamo respinti! ${nome} ha lasciato sul campo ${d.nemici} uomini, e per qualche anno non ci chiederà più niente. Noi abbiamo perso ${uomini(d.servi, d.soldati)}.`
              : `Non abbiamo retto: gli uomini di ${nome} hanno saccheggiato ${borgo}${e?.sacco?.preso ? ', e ora è loro' : ''}. Abbiamo perso ${uomini(d?.servi ?? 0, d?.soldati ?? 0)}.`;
            suonaEffetto('spade');
          }
          // dal menu Guerra il resoconto lo dà il capitano del pannello
          if (ui.ext.panel) ui.ext.say = ui.trade.advisor;
          render();
        };
        // con le battaglie animate si combatte sul campo, e il suo esito prende il posto dei dadi
        if (g!.state.options.battaglieAnimate && !p.bot && !ui.inBattaglia) {
          const prima = guerra ? perchéNoGuerra(p, j, g!.state.q, g!.attaccoSignore()) : p.vicine?.[j]?.richiesta?.tipo === 'tributo' ? '' : 'la città non vi chiede un tributo';
          if (prima) {
            ui.trade.advisor = refusal(prima, p);
            return render();
          }
          ui.inBattaglia = true;
          if (guerra) void battagliaControCitta(g!, j).then(campo => { ui.inBattaglia = false; fatto(g!.guerraCitta(j, campo)); });
          else void battagliaDifesaCitta(g!, j).then(campo => { ui.inBattaglia = false; fatto(g!.rispondiCitta(j, false, { campo })); });
          return;
        }
        return fatto(guerra ? g!.guerraCitta(j) : g!.rispondiCitta(j, false, {}));
      }
      case 'cittaRispondi': case 'cittaPatto': case 'cittaSottometti': case 'cittaTributo': {
        const p = g!.player, j = Number(btn.dataset.i), nome = p.vicine?.[j] ? datiVicina(p, j).nome : '', richiesta = p.vicine?.[j]?.richiesta;
        if (a === 'cittaRispondi') {
          const si = btn.dataset.si === '1', r = g!.rispondiCitta(j, si);
          ui.trade.advisor = !r.ok ? refusal(r.reason, p)
            : !si ? (richiesta?.tipo === 'tributo' ? `Come volete: ${nome} non avrà un soldo. Teniamoci pronti, che verranno a prenderselo nei borghi.` : `${nome} combatterà da sola: non lo dimenticherà.`)
            : richiesta?.tipo === 'tributo' ? `Il tributo è pagato: per quest'anno ${nome} ci lascia in pace.` : `Gli aiuti partono per ${nome}: vi sarà grata.`;
        } else if (a === 'cittaTributo') {
          const r = g!.tributoACitta(j);
          ui.trade.advisor = !r.ok ? refusal(r.reason, p)
            : r.accetta ? `${nome} ha piegato il capo: ci pagherà ${(r.tributo ?? 0).toLocaleString('it-IT')} scudi ogni anno. Ma non ci ama.`
            : `${nome} rifiuta il tributo, e da oggi ci guarda con freddezza.`;
        } else if (a === 'cittaPatto') {
          const r = g!.pattoCitta(j);
          ui.trade.advisor = r.ok ? `Il patto con ${nome} è stretto: ci aiuterà come un'alleata, e i suoi mercati ci sono aperti senza dazi.` : refusal(r.reason, p);
        } else {
          const r = g!.sottomettiCitta(j);
          ui.trade.advisor = r.ok ? `Davanti ai nostri soldati ${nome} ha piegato il capo: ci pagherà un tributo ogni anno. Ma non ci ama.` : refusal(r.reason, p);
        }
        if (ui.ext.panel) ui.ext.say = ui.trade.advisor;
        return render();
      }
      case 'anselmoConsiglio':
        chiediAnselmo(g!, btn.dataset.stile as StileContado);
        return render();
      case 'stileContado': {
        const r = g!.stileContado(btn.dataset.stile as StileContado);
        ui.trade.advisor = r.ok ? `Come volete: d'ora in poi tratterò il contado da ${STILE_CONTADO[btn.dataset.stile as StileContado].nome.toLowerCase()}.` : refusal(r.reason, g!.player);
        return render();
      }
      case 'borgoCompraNo':
        delete ui.trade.compra;
        return render();
      case 'borgoCompraSi': {
        const x = ui.trade.compra;
        if (!x) return;
        const qty = num('compra-borgo'), r = g!.compraBorgo(x.i, qty);
        delete ui.trade.compra;
        ui.trade.advisor = r.ok ? borgoReaction(g!.player.borghi![x.i].nome, 'compra', qty, r.scudi ?? 0, 0) : refusal(r.reason, g!.player);
        return render();
      }
      case 'covo': {
        const i = Number(btn.dataset.i), nome = g!.player.borghi?.[i]?.nome ?? '';
        // con le battaglie animate l'assalto si combatte sul campo, e il suo esito prende il posto dei dadi
        if (g!.state.options.battaglieAnimate && !g!.player.bot && !btn.dataset.campo && !ui.inBattaglia && g!.covo(i)) {
          ui.inBattaglia = true;
          void battagliaCovo(g!, i).then(campo => {
            ui.inBattaglia = false;
            const r = g!.assaltaCovo(i, campo ?? undefined);
            if (r.ok && r.esito) {
              ui.notice = covoNotice(nome, r.esito, r.servi ?? 0, r.soldati ?? 0);
              ui.trade.advisor = borghiQuestion(g!);
            } else if (!r.ok) ui.trade.advisor = refusal(r.reason, g!.player);
            render();
          });
          return;
        }
        const r = g!.assaltaCovo(i);
        if (r.ok && r.esito) {
          ui.notice = covoNotice(nome, r.esito, r.servi ?? 0, r.soldati ?? 0);
          suonaEffetto('spade');
          ui.trade.advisor = borghiQuestion(g!);
        } else if (!r.ok) ui.trade.advisor = refusal(r.reason, g!.player);
        return render();
      }
      case 'tradeBack':
        ui.trade = { ...ui.trade, mode: 'menu', advisor: 'Come desiderate. Cos\'altro comandate?' };
        return render();
      case 'chip':
        ui.trade.qty = Number(btn.dataset.qty);
        return render();
      case 'confirmTrade': {
        const mode = ui.trade.mode as TradeMode;
        const qty = num('qty');
        const r = mode === 'buy' ? g!.buy(qty) : mode === 'sell' ? g!.sell(qty) : g!.assegnaPane(qty);
        if (!r.ok) {
          ui.trade.advisor = refusal(r.reason, g!.player);
        } else {
          // dopo la distribuzione: se resta grano che marcirebbe e nessun borgo lo chiede, il frate consiglia di venderlo
          const p = g!.player, sc = g!.state.scalars;
          const vendibile = !pesteCitta(p, g!.state.q) && maxQty('sell', p, sc) > 0;
          const consiglio = mode === 'feed' && vendibile && eccedenzaGrano(p, sc, semeInSospeso(g!)) > 0 ? " Signore, vi consiglio di vendere l'eccedenza." : '';
          ui.trade = { ...ui.trade, mode: 'menu', advisor: reaction(mode, qty, p, sc) + consiglio };
        }
        ui.message = '';
        return render();
      }
      case 'chiudiAnno': {
        // manca una scelta: si passa di lì prima di chiudere (prima il pane, poi la semina)
        const sc = g!.state.scalars;
        if (sc.pane === undefined || (g!.state.options.semina && !g!.seminaDecisa)) {
          ui.trade = sc.pane === undefined
            ? { ...ui.trade, mode: 'feed', advisor: 'Prima di chiudere l\'anno, dite quanto grano mettiamo da parte per il popolo.', qty: Math.min(sc.domanda, g!.player.grano) }
            : { ...ui.trade, mode: 'semina', advisor: `Prima di chiudere l'anno, decidete la semina. ${seminaQuestion(g!)}` };
          ui.message = '';
          return render();
        }
        // qualcuno resterebbe affamato col grano nei granai: il frate chiede conferma
        const affamati = confirmed ? null : affamatiColGrano(g!.player, sc);
        if (affamati) {
          ui.confirm = {
            avviso: speechBox(ANSELMO, rimproveroFame(g!.player, affamati)),
            pulsanti: { torna: 'Torna alla Delibera', chiudi: 'Alle Rendite comunque', prudente: true },
            run: () => handle({ act: 'chiudiAnno' }, num, true),
          };
          return render();
        }
        const r = g!.chiudiDelibera();
        ui.trade.advisor = r.ok ? feedingOutcome(g!.state.scalars.natiMorti, g!.player) : refusal(r.reason, g!.player);
        ui.message = '';
        return render();
      }
      case 'afterFeed': return act(() => g!.continueAfterFeeding());
      case 'afterSignori': {
        // prima della fine degli affari, la pagina propria dell'espansione (la fiera), se quest'anno c'è
        const exp = findExpansion(g!.state.expansion), step = !ui.ext.step ? exp?.view.afterSignori?.(g!) ?? null : null;
        if (exp && step) {
          ui.ext = { ...ui.ext, step: true, panel: step, say: exp.view.open(g!, step) };
          return render();
        }
        return act(() => g!.continueAfterSignori());
      }
      case 'faction': {
        const opt = btn.dataset.opt as FactionOption, ph = g!.state.phase;
        // battaglie animate: chi gioca difende sul campo, e l'esito vale al posto del dado
        if (g!.state.options.battaglieAnimate && BATTLE_OPTIONS.includes(opt) && ph.kind === 'evento' && ph.faction && !g!.player.bot) return apriFazione(g!);
        return act(() => { g!.chooseFaction(opt); });
      }
      case 'pugna': return act(() => g!.chooseEvent('pugna'));
      case 'riscatto': return act(() => g!.chooseEvent('riscatto'));
      case 'afterEvent': return act(() => g!.continueAfterEvent());
      case 'lasciaCiambellano': return act(() => g!.inseguiCiambellano(false));
      case 'lasciaBruciare': return act(() => g!.spegniIncendio(0));
      case 'lasciaCavallette': return act(() => g!.scacciaCavallette(0));
      case 'lasciaCiambellanoFatto': return act(() => g!.inseguiCiambellanoFatto(false));
      case 'lasciaAbilita': return act(() => g!.esitoAbilita(0));
      case 'battaglie': {
        const ph = g!.state.phase;
        if (ph.kind !== 'battaglie' || ui.inBattaglia) return;
        ui.inBattaglia = true;
        void giocaBattaglie(g!, ph.scontri).then(esiti => {
          ui.inBattaglia = false;
          act(() => g!.continueBattaglie(esiti));
        });
        return;
      }
      case 'fatto': return act(() => { g!.chooseFatto(btn.dataset.opt!); });
      case 'afterFatto': return act(() => g!.continueAfterFatto());
      case 'impresa': return act(() => g!.useImpresa());
      case 'afterImpresa': return act(() => g!.continueAfterImpresa());
      case 'afterArrest': return act(() => g!.continueAfterArrest());
      case 'rHelp':
        ui.rendite.help = btn.dataset.kind as RateKind;
        return render();
      case 'rHelpClose':
        ui.rendite.help = undefined;
        return render();
      case 'rApply':
      case 'rCollect': {
        const draft = ui.rendite.draft;
        const before = { grano: g!.player.grano, totale: previewRates(g!.player, g!.state.scalars, currentRates(g!.player)).totale };
        const spoils = spoilsFor(g!, draft);
        // una chiamata per voce cambiata: come ritoccarle una alla volta nell'originale
        for (const k of changedKinds(g!.player, draft)) g!.setRate(k, draft[k]);
        const ph = g!.state.phase;
        if (a === 'rApply' && ph.kind === 'rendite') {
          ui.rendite.advisor = treasurerReaction(g!, before, ph.preview, spoils);
          ui.rendite.draft = currentRates(g!.player);
          return render();
        }
        // dopo l'incasso si va subito ai dispendimenti: il reame si mostra a fine anno, con gli acquisti fatti
        // (nell'originale la schermata del reame veniva qui; non consuma RND, quindi saltarla non cambia la partita)
        return act(() => {
          g!.collect();
          // il bevere troppo alto: il popolo insorge all'incasso
          const rivolta = g!.state.scalars.rivoltaBevere;
          if (rivolta) ui.notice = rivoltaBevereNotice(rivolta);
          if (g!.state.phase.kind === 'reame') g!.continueFromRealm();
        });
      }
      case 'realmBack': return act(() => g!.continueFromRealm());
      case 'invest': {
        const kind = btn.dataset.kind as InvestmentKind;
        // acquisto rapido delle terre: più fondi in una volta
        const times = Math.max(1, Number(btn.dataset.times) || 1);
        const r = g!.invest(kind, times);
        ui.cantiere.advisor = r.ok ? builderReaction(kind, g!.player, times, r.ok ? r.servi : 0, !partitaRegno(g!.state.options)) : `Non si può, ${g!.player.gender === 1 ? 'Messere' : 'Madonna'}: ${r.reason}.`;
        ui.message = '';
        if (r.ok) {
          // la pergamena registra l'atto; si ritira da sola dopo qualche secondo
          const deed = makeDeed(kind, g!.player, g!.year, ++ui.deedCount, times);
          ui.deed = deed;
          setTimeout(() => {
            if (ui.deed !== deed) return;
            ui.deed = null;
            root.querySelector('.deed')?.remove();
          }, DEED_MS);
        }
        return render();
      }
      case 'opera': {
        const r = g!.buildOpera();
        const h = g!.player.gender === 1 ? 'Messere' : 'Madonna';
        ui.cantiere.advisor = r.ok ? `L'opera è compiuta, ${h}: si apre un'era nuova per il feudo.` : `Non si può, ${h}: ${r.reason}.`;
        ui.message = '';
        // la vignetta dell'opera compiuta, come un imprevisto, finché non si prosegue
        if (r.ok) ui.cantiere.opera = g!.player.era;
        return render();
      }
      case 'lazzaretto': {
        const r = g!.buildLazzaretto(), h = g!.player.gender === 1 ? 'Messere' : 'Madonna';
        ui.cantiere.advisor = r.ok ? `Il lazzaretto è pronto fuori le mura, ${h}. Preghiamo di non doverlo usare.` : `Non si può, ${h}: ${r.reason}.`;
        ui.message = '';
        return render();
      }
      case 'uomini': {
        const i = Number(btn.dataset.i), k = num(`uomini-${i}`), r = g!.mandaUomini(i, k), h = g!.player.gender === 1 ? 'Messere' : 'Madonna';
        ui.cantiere.advisor = r.ok ? uominiReaction(g!.player.borghi?.[i]?.nome ?? '', k, r.scudi ?? 0) : `Non si può, ${h}: ${r.reason}.`;
        ui.message = '';
        return render();
      }
      case 'reclutaServi': {
        const paga = pagaServi(num('recluta-paga')), k = num('recluta-n'), r = g!.reclutaServi(paga, k), h = g!.player.gender === 1 ? 'Messere' : 'Madonna';
        const fuori = (r.presi ?? []).filter(x => !x.amica).length;
        ui.cantiere.advisor = r.ok ? `${k === 1 ? 'Un servo nuovo arriva' : `${k.toLocaleString('it-IT')} servi nuovi arrivano`} in città, ${h}: ${(r.scudi ?? 0).toLocaleString('it-IT')} scudi, e restano con noi.${fuori ? ' La paga alta ne ha portati anche da fuori.' : ''}` : `Non si può, ${h}: ${r.reason}.`;
        ui.message = '';
        return render();
      }
      case 'chiamaUomini': {
        const i = Number(btn.dataset.i), k = num(`chiama-${i}`), r = g!.chiamaUomini(i, k), h = g!.player.gender === 1 ? 'Messere' : 'Madonna';
        ui.cantiere.advisor = r.ok ? `${k === 1 ? 'Un uomo arriva' : `${k.toLocaleString('it-IT')} uomini arrivano`} da ${g!.player.borghi?.[i]?.nome ?? ''}, ${h}: ${(r.scudi ?? 0).toLocaleString('it-IT')} scudi, e lavoreranno per voi fino al raccolto dell'anno prossimo.` : `Non si può, ${h}: ${r.reason}.`;
        ui.message = '';
        return render();
      }
      case 'operaChiudi':
        ui.cantiere.opera = undefined;
        return render();
      case 'deedClose': {
        ui.deed = null;
        root.querySelector('.deed')?.remove();
        return;
      }
      case 'theme':
        ui.theme = ui.theme === 'c64' ? 'pergamena' : 'c64';
        saveTheme(ui.theme);
        return render();
      case 'musica':
        cambiaMusica();
        return render();
      case 'vista':
        ui.vista = ui.vista === 'moderna' ? 'classica' : 'moderna';
        saveVista(ui.vista);
        return render();
      case 'karta': return act(() => g!.viewRealm());
      case 'next': {
        // il consigliere di corte ricorda che cosa si lascia indietro chiudendo l'anno (es. la fiera di guerra)
        if (!confirmed && g!.state.phase.kind === 'investimenti' && !g!.player.bot) {
          const grado = consigliereDi(g!), detto = grado ? findExpansion(g!.state.expansion)?.view.fineAnno?.(g!) ?? null : null;
          if (grado && detto) {
            ui.confirm = { avviso: speechBox(CONSIGLIERE_SPEAKERS[grado], `${honorific(g!.player)}, ${detto}`), run: () => handle({ act: 'next' }, num, true) };
            return render();
          }
          // il fellone in tana senza ordini chiede se serve: «Sì» apre la pagina dei felloni, «No» chiude l'anno
          const ozioso = felloneOzioso(g!);
          if (ozioso) {
            ui.confirm = { titolo: 'Qualcuno bussa piano', avviso: ozioso, pulsanti: { torna: 'Sì', chiudi: 'No, fine anno', prudente: true }, torna: () => handle({ act: 'felloniApri' }, num, false), run: () => handle({ act: 'next' }, num, true) };
            return render();
          }
        }
        const idx = g!.state.current, year = g!.year;
        g!.nextYear();
        // il reame del signore a fine anno (dopo usura, titoli e tributi), prima di passare oltre: con un consigliere al servizio
        // parla lui (la sua mossa, il bot esperto contro le vostre scelte, e la sua lettera); senza, la battuta di Frate Anselmo
        if (g!.state.phase.kind !== 'fine') {
          const player = structuredClone(g!.state.players[idx]);
          const grado = consigliereDi(g!, idx);
          let consiglio: string | undefined;
          if (grado) {
            const c = CONSIGLIERI[grado];
            const mossa = ui.ombra?.i === idx ? svelaOmbra(g!, ui.ombra, c.mosse) : null;
            const salvo = g!.state.current;
            g!.state.current = idx;
            consiglio = consiglioAnnuale(g!, mossa, `di ${c.nome}`);
            g!.state.current = salvo;
          }
          ui.ombra = null;
          ui.realmReview = { player, year, comment: realmComment(player), consiglio, ...(grado ? { grado } : {}) };
        }
        ui.message = '';
        return render();
      }
      case 'reviewDone':
        ui.realmReview = null;
        return render();
      case 'tutorialStart':
        ui.tutorial = { page: 0, inGame: false };
        return render();
      case 'openTutorial':
        ui.tutorial = { page: 0, inGame: true };
        return render();
      case 'skipTutorial':
        ui.screen = 'setup';
        return render();
      case 'tutPrev':
        if (ui.tutorial) ui.tutorial.page = Math.max(0, ui.tutorial.page - 1);
        return render();
      case 'tutNext':
        if (ui.tutorial) ui.tutorial.page = Math.min(TUTORIAL_PAGES - 1, ui.tutorial.page + 1);
        return render();
      case 'tutClose':
        if (ui.tutorial && !ui.tutorial.inGame) ui.screen = 'setup';
        ui.tutorial = null;
        return render();
    }
  };

  if (!rete) return render();
  rete.collega({
    gioca: (st, finito, posta) => {
      applicaTaratura(st.taratura);
      const g = new Game(st, new Mulberry32(st.rngState[0]), findExpansion(st.expansion)?.rules ?? null);
      g.insieme = 'copia';
      g.finito = finito;
      g.posta = posta;
      ui.game = g;
      ui.message = '';
      ui.notice = ui.confirm = null;
      render();
    },
    disegna: render,
  });
}

/** Veduta del reame alla fine dell'anno di un signore. */
function renderRealmReview(r: RealmReview): string {
  return `<section class="card phase castle review">${battlements}
    <h2>Lo reame alla fine dell'anno ${r.year}</h2>
    <p class="realm-heading">${realmHeading(r.player, r.year)}</p>
    <div class="realm-frame">${realmScene(r.player)}</div>
    ${reviewSpeech(r)}
    ${r.consiglio ?? ''}
    ${realmLegend(r.player)}
    <div class="btns"><button data-act="reviewDone" class="primary">Prosegui</button></div>
  </section>`;
}

/** Vista moderna: la veduta di fine anno è la città stessa; nella colonna restano il commento e i numeri. */
function renderRealmReviewColumn(r: RealmReview): string {
  return `<h2>Lo reame alla fine dell'anno ${r.year}</h2>
    <p class="realm-heading">${realmHeading(r.player, r.year)}</p>
    ${reviewSpeech(r)}
    ${r.consiglio ?? ''}
    ${realmLegend(r.player)}
    <div class="btns"><button data-act="reviewDone" class="primary">Prosegui</button></div>`;
}

/** Vista moderna: ciò che prende il posto della fase (finestra sopra la città, colonna) nelle schermate a sé. */
interface ModernOver {
  window?: string;
  column?: string;
  /** signore di cui si mostra la città, se non è quello di turno */
  player?: Player;
}

/** Le partite salvate: anno, signori, regole, espansione e quando sono state salvate. */
function renderSaves(saves: SaveSlot[]): string {
  if (!saves.length) return '';
  const when = (t: number) => (t ? new Date(t).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'versione precedente');
  const items = saves.map(s => {
    const st = s.state;
    const lords = st.players.map(p => `${esc(p.name)}${p.bot ? ` <small>(computer, ${p.bot})</small>` : ''}`).join(', ');
    const exp = findExpansion(st.expansion);
    const rules = [exp ? exp.view.title : '', st.options.dinastia ? `Dinastia (fino al ${st.dinastia?.fine ?? 962})` : '', st.options.fatti ? `sorte: ${st.options.fatti}` : ''].filter(Boolean).join(' · ');
    return `<li class="save-slot"><div class="save-info"><b>Anno ${900 + st.q}</b> · ${lords}<br><small>${rules} · salvata ${when(s.savedAt)}</small></div>
      <div class="save-btns"><button data-act="resume" data-slot="${esc(s.id)}" class="primary">Riprendi</button><button data-act="deleteSave" data-slot="${esc(s.id)}" class="ghost">Elimina</button></div></li>`;
  }).join('');
  return `<div class="saves"><h2>Riprendere una partita?</h2><ul class="save-list">${items}</ul><h2>Oppure iniziatene una nuova</h2></div>`;
}

/** La domanda a chi vuole iniziare da solo. */
function soloDecision(gender: Gender) {
  const m = gender === 6 ? 'Madonna' : 'Messere';
  return {
    title: 'Da solo?',
    body: `${m}, siete ${gender === 6 ? 'sicura' : 'sicuro'} di voler giocare da solo? Posso far partecipare altri messeri, se non avete amici! Scegliete il numero di signori per aggiungerne.`,
    options: [
      { label: 'Gioco da solo', op: '', act: 'soloYes', primary: true },
      { label: 'Aggiungi giocatori', op: '', act: 'soloNo', primary: true },
    ],
  };
}

function renderSetup(ui: UiState, insieme = false): string {
  const dinastia = ui.setup.obiettivo === 'dinastia';
  const opt = (v: string, label: string, cur: string) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${label}</option>`;
  const rows = Array.from({ length: ui.setup.count }, (_, i) => {
    const kind = ui.setup.kinds[i] ?? 'umano', level = ui.setup.levels[i] ?? 'medio', gender = ui.setup.genders[i] ?? 1, voc = ui.setup.vocazioni[i] ?? '';
    const placeholder = kind === 'computer' ? BOT_NAMES[gender][i] : `Signore ${i + 1}`;
    return `<tr>
      <th scope="row" data-label="Feudo">a sorte</th>
      <td data-label="Nome"><input name="name${i}" maxlength="12" autocomplete="off" placeholder="${placeholder}" value="${esc(ui.setup.names[i] ?? '')}" aria-label="nome del signore ${i + 1}"></td>
      <td data-label="Genere"><select name="gender${i}" aria-label="genere">${opt('1', 'cavaliere', String(gender))}${opt('6', 'madonna', String(gender))}</select></td>
      <td data-label="Giocatore"><select name="kind${i}" aria-label="giocatore">${opt('umano', 'umano', kind)}${opt('computer', 'computer', kind)}</select></td>
      <td data-label="Livello"><select name="level${i}" aria-label="livello del computer" ${kind === 'computer' ? '' : 'disabled'}>${opt('facile', 'facile', level)}${opt('medio', 'medio', level)}${opt('difficile', 'difficile', level)}</select></td>${dinastia ? `
      <td data-label="Vocazione"><select name="voc${i}" aria-label="vocazione">${opt('', 'a sorte (bilanciata)', voc)}${opt('mercante', 'mercante', voc)}${opt('guerriero', 'guerriero', voc)}</select></td>` : ''}
    </tr>`;
  }).join('');
  const table = `<table class="lords-table"><thead><tr><th>Feudo</th><th>Nome</th><th>Genere</th><th>Giocatore</th><th>Livello</th>${dinastia ? '<th>Vocazione</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>`;
  return `
  <section class="card setup-card">
    <h1>Alto Medioevo</h1>
    <p class="sub">Cronache di un feudo, anno 900 circa. Ricostruzione delle meccaniche dell'originale per Commodore 64.</p>
    ${ui.message ? `<p class="msg">${esc(ui.message)}</p>` : ''}
    ${insieme ? '<p class="hint">Giocate tutti insieme: un «umano» per ciascuna persona (al più tre), ognuna dal suo computer. Gli altri signori li muove il computer. Creata la partita, avrete il collegamento da mandare agli amici. Con le battaglie animate, le guerre si combattono a fine anno: dal vivo fra voi, ognuno sul suo schermo contro i signori del computer.</p>' : renderSaves(listSaves())}
    <form class="setup">
      <label>Signori <select name="count">${Array.from({ length: MAX_PLAYERS }, (_, i) => `<option ${i + 1 === ui.setup.count ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>
      <label>Quanto temete la sorte, messere? <select name="sorte">
        <option value="poco" ${ui.setup.sorte === 'poco' ? 'selected' : ''}>poco (due fatti del reame l'anno)</option>
        <option value="normale" ${ui.setup.sorte === 'normale' ? 'selected' : ''}>normale (un fatto l'anno)</option>
        <option value="molto" ${ui.setup.sorte === 'molto' ? 'selected' : ''}>molto (un fatto ogni due anni)</option>
      </select></label>
      <label class="check"><input type="checkbox" name="battaglie" ${ui.setup.battaglie ? 'checked' : ''}> Battaglie animate <small>(gli assalti delle fazioni e le guerre si combattono sul campo)</small></label>
      <label class="check"><input type="checkbox" name="aiuto" ${aiutoScelto() ? 'checked' : ''}> Aiuto battaglie <small>(sul campo il consigliere di guerra grida l'ordine, e nella pulsantiera lampeggiano il reparto e l'ordine da dare)</small></label>
      ${insieme ? '' : `<label class="check"><input type="checkbox" name="trucchi" ${ui.setup.trucchi ? 'checked' : ''}> Cheats abilitati <small>(per provare: in basso a destra +10.000 scudi e +500 abitanti)</small></label>`}
      ${aoeDisponibile() ? `<label class="check"><input type="checkbox" name="grafica" ${soldatiOriginali() ? 'checked' : ''}> Omini e torri originali <small>(soldati, omini, torri, mura ed edifici disegnati da noi; senza la spunta quelli di Age of Empires II, solo col server di sviluppo)</small></label>` : ''}
      ${table}
      ${renderObiettivi(ui.setup.obiettivo)}
      ${dinastia ? renderVocazioniSetup() : renderExpansions(ui.setup.expansion)}
      <div class="btns setup-btns"><button data-act="start" class="primary">${insieme ? 'Crea la partita' : 'Inizia'}</button><button type="button" data-act="impostazioni" title="la taratura del gioco: rendita, battaglie, imprevisti">Settings</button>${Object.keys(ui.setup.taratura).length ? `<small class="imp-segno">taratura cambiata per questa partita: ${Object.keys(ui.setup.taratura).length} valori</small>` : ""}</div>
    </form>
  </section>`;
}

const PROSEGUI_EVENTO = '<div class="btns"><button data-act="afterEvent" class="primary">Prosegui</button></div>';

/**
 * Imprevisto senza decisioni: gli effetti e il Prosegui stanno in basso a destra dentro la vignetta,
 * così si vedono senza scorrere. Il resto (patti, avvisi) segue sotto. Se un'espansione mette
 * una sua decisione al posto del Prosegui, tutto resta sotto la vignetta.
 */
function docked(comic: string, under: string, proceed: string): string {
  const end = comic.lastIndexOf('</figure>');
  if (proceed !== PROSEGUI_EVENTO || end < 0) return `${comic}${under}${proceed}`;
  const badges = under.match(/<div class="badges">[\s\S]*?<\/div>/)?.[0] ?? '';
  return `${inComic(comic, badges, '<button data-act="afterEvent" class="primary">Prosegui</button>')}${under.replace(badges, '')}`;
}

/** Mette effetti e pulsante in basso a destra nella vignetta e, se c'è, l'esito in un cartiglio sotto l'intestazione. */
function inComic(comic: string, badges: string, button: string, note = ''): string {
  const end = comic.lastIndexOf('</figure>');
  if (end < 0) return `${comic}${note ? `<p class="big">${note}</p>` : ''}${badges}${button}`;
  let out = `${comic.slice(0, end)}<div class="comic-dock">${badges}${button}</div>${comic.slice(end)}`;
  if (note) out = out.replace('</figcaption>', `</figcaption><div class="comic-caption comic-note">${note}</div>`);
  return out;
}

/** Miniatura del gioco base: il castello del feudo. */
const baseMiniature = `<svg viewBox="0 0 160 110" class="exp-mini" role="img" aria-label="miniatura: il gioco base">
  <rect width="160" height="110" fill="#e9d7a8"/>
  <path d="M0 92 Q40 80 80 90 T160 88 V110 H0z" fill="#6f8f4e"/>
  <rect x="50" y="40" width="60" height="52" fill="#b8a07a" stroke="#6b5a47"/>
  <rect x="40" y="28" width="22" height="64" fill="#c9b18a" stroke="#6b5a47"/><rect x="98" y="28" width="22" height="64" fill="#c9b18a" stroke="#6b5a47"/>
  <path d="M40 28 h4 v-6 h5 v6 h4 v-6 h5 v6 h4 M98 28 h4 v-6 h5 v6 h4 v-6 h5 v6 h4" stroke="#6b5a47" fill="none"/>
  <path d="M72 92 v-18 a8 8 0 0 1 16 0 v18z" fill="#4a3424"/>
  <path d="M109 28 v-16" stroke="#3e2617" stroke-width="1.5"/><path d="M109 12 l12 4 l-12 4z" fill="#a82c22"/>
  <g fill="#d6b25a"><circle cx="20" cy="86" r="3"/><circle cx="28" cy="88" r="3"/><circle cx="138" cy="86" r="3"/></g>
</svg>`;

/** Copertine della scelta iniziale: miniature duecentesche (public/sprites/miniature). */
const COPERTINE: Record<string, string> = { '': 'copertina-base', 'spade-castelli': 'copertina-spade', 'vie-mercanti': 'copertina-vie' };

/** Dinastia: niente scelta dell'espansione, si gioca con tutte e due; ogni signore sceglie la sua vocazione nella tabella. */
function renderVocazioniSetup(): string {
  const voc = findExpansion(VOCAZIONI_ID);
  return `<fieldset class="expansions"><legend>Vocazioni</legend>
    <p class="hint">In Dinastia si gioca sempre con <b>Le vie dei mercanti</b> e <b>Spade e Castelli</b> insieme: ogni casata sceglie nella tabella se essere di mercanti o di guerrieri.</p>
    ${voc ? regolePiegate(VOCAZIONI_ID, voc.view.summary) : ''}</fieldset>`;
}

/** Tessere delle espansioni trovate: se ne sceglie una sola, o il gioco base. */
function renderExpansions(selected: string | null): string {
  const tile = (id: string, mini: string, title: string, motto: string) =>
    `<button type="button" class="exp-tile" data-act="expansion" data-id="${id}" aria-pressed="${(selected ?? '') === id}">
      ${COPERTINE[id] ? `<img class="exp-mini dipinta" src="${miniatureUrl(COPERTINE[id])}" alt="miniatura: ${title}">` : mini}<span class="exp-name">${title}</span><span class="exp-motto">${motto}</span></button>`;
  const chosen: Expansion | null = findExpansion(selected);
  const rules = chosen
    ? regolePiegate(chosen.rules.id, chosen.view.summary)
    : '<p class="hint">Le regole del gioco originale, senza aggiunte.</p>';
  return `<fieldset class="expansions"><legend>Espansioni</legend>
    <div class="exp-tiles">
      ${tile('', baseMiniature, 'Gioco base', 'Il feudo, il grano e la scalata al trono.')}
      ${EXPANSIONS.filter(e => !e.nascosta).map(e => tile(e.rules.id, e.view.miniature, e.view.title, e.view.motto)).join('')}
    </div>${rules}</fieldset>`;
}

/** Umore e fiducia in una parola: ottimo, buono, normale, infelice, rabbia. */
const SERVI_WORD: Record<Livello, string> = { ottimo: 'festanti', buono: 'contenti', normale: 'mormorano', infelice: 'scontenti', rabbia: 'furiosi' };
const MERCANTI_WORD: Record<Livello, string> = { ottimo: 'prosperi', buono: 'fiduciosi', normale: 'cauti', infelice: 'diffidenti', rabbia: 'in fuga' };

/** Una scena di fine anno (una battaglia), a tutto schermo prima del riepilogo. */
export function renderScene(sc: { year: number; list: YearScene[]; i: number }): string {
  const cur = sc.list[sc.i], last = sc.i === sc.list.length - 1;
  return `<div class="interlude year-scene${cur.esito ? ` esito-${cur.esito}` : ''}" role="dialog" aria-modal="true" aria-label="${cur.title}">
    <div class="stage">
      <div class="stage-title"><span>Anno del Signore ${sc.year}${cur.sotto ? ` · ${cur.sotto}` : ''}${sc.list.length > 1 ? ` · ${sc.i + 1} di ${sc.list.length}` : ''}</span><b>${cur.title}</b></div>
      ${cur.html}
      <button data-act="sceneNext" class="primary">${last ? 'Al riepilogo dell\'anno' : 'Prossima battaglia'}</button>
    </div>
  </div>`;
}

/** Barra delle risorse in alto, sempre visibile. */
/** La fama d'armi nella barra: lo scudo con la spada. */
const FAMA_ICO = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 2 L20 5 V11 C20 16 16.5 20 12 22 C7.5 20 4 16 4 11 V5 Z" fill="#3a5a8c" stroke="#1f3352"/><path d="M12 6 V17 M9 14 H15" stroke="#e8d9a8" stroke-width="1.8"/></svg>';

function resourceBar(g: Game, exp: Expansion | null): string {
  const p = g.player, sc = g.state.scalars;
  // vista moderna: medaglioni dipinti al posto delle icone disegnate
  const icons = isPainted() ? PAINTED_ICONS : { ...drawnIcons, mercanti: drawnIcons.scudi };
  const umoreLv = livelloOf(umoreOf(p)), fiduciaLv = livelloOf(fiduciaOf(p));
  const item = (ico: string, label: string, value: string, cls = '') =>
    `<div class="rb-item ${cls}" title="${label || value}">${ico}<span class="rb-val">${value}</span>${label ? `<span class="rb-lab">${label}</span>` : ''}</div>`;
  // la città: i servi liberi per una bottega nuova (negativi: mancano braccia nei campi o nelle botteghe)
  const sl = p.citta ? serviLiberi(p) : null;
  const liberi = sl === null ? '' : ` · liberi ${fmt(sl)}`, liberiLow = sl !== null && sl < 0 ? 'low' : '';
  // l'espansione aggiunge una seconda riga (Spade e Castelli: soldati, torri, catapulte)
  const espansione = exp?.view.resourceBar?.(g) ?? [];
  // mercati e opifici in tutte le modalità: in testa alla seconda riga, se l'espansione non li mette già al suo posto
  const extra = espansione.some(x => 'botteghe' in x) ? [...espansione] : [...bottegheBar(p), ...espansione];
  // la fama d'armi (vista moderna, src/domain/fama.ts), in fondo alla seconda riga come il prestigio mercantile
  if (g.state.options.contado) {
    const f = famaOf(p);
    extra.push({ ico: FAMA_ICO, value: parolaFama(f), label: `fama d'armi (${Math.round(f)})`, low: f < FAMA.soglie[1] });
  }
  return `<div class="resource-bar">
    ${item(icons.grano, 'grano', fmt(p.grano), p.grano < sc.domanda ? 'low' : '')}
    ${item(icons.scudi, 'scudi', fmt(p.scudi), p.scudi < 0 ? 'low' : '')}
    ${p.umore === undefined ? item(icons.servi, `servi${liberi}`, fmt(p.servi), liberiLow) : item(icons.servi, `servi ${SERVI_WORD[umoreLv]}${liberi}`, fmt(p.servi), sereno(umoreLv) && !liberiLow ? '' : 'low')}
    ${p.fiducia !== undefined ? item(icons.mercanti, MERCANTI_WORD[fiduciaLv], 'mercanti', sereno(fiduciaLv) ? '' : 'low') : ''}
    ${item(icons.acri, 'acri', fmt(p.acri))}
    <span class="rb-sep"></span>
    ${sc.annata ? item(icons.grano, '', ANNATA_LABEL[sc.annata], `annata-${sc.annata}`) : ''}
    ${item(icons.prezzo, 'prezzo per 1000', String(sc.prezzo))}
    ${item(icons.domanda, 'domanda', fmt(sc.domanda))}
    ${item(icons.usura, !sc.usuraGuerra ? 'usura' : sc.usuraGuerra > 0 ? `usura (+${sc.usuraGuerra} per la guerra)` : `usura (−${-sc.usuraGuerra} per la pace)`, `${sc.usura}%`, (sc.usuraGuerra ?? 0) > 0 ? 'low' : '')}
    ${extra.length ? `<span class="rb-break"></span>${extra.map(x => item(x.ico, x.label, x.value, x.low ? 'low' : '')).join('')}` : ''}
  </div>`;
}

function resources(g: Game): string {
  const p = g.player, sc = g.state.scalars;
  const items: [string, string][] = [
    ['Raccolto in vendita', fmt(sc.raccolto)],
    ['Credito (tt)', fmt(p.credito)],
    ['Mercati', fmt(p.mercato - 1)],
    ['Opifici', fmt(p.opificio - 1)],
    ['Piani di palazzo', fmt(p.palazzo)],
    ['Ricchezza (ka)', fmt(wealthIndex(p))],
  ];
  return `<dl class="res">${items.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

function renderGame(g: Game, message: string, trade: TradeUi, rendite: RenditeUi, comic: ComicUi, cantiere: CantiereUi, theme: Theme, realmText: string, exp: Expansion | null, ext: ExtUi, casata?: CasataUi, vista: Vista = 'classica', over?: ModernOver, ombra: Ombra | null = null): string {
  const p = g.player, st = g.state, ph = st.phase, sc = st.scalars;
  const moderna = vista === 'moderna';
  let end = '';
  if (ph.kind === 'fine' && st.dinastia) end = renderDinastiaEnd(g, ph.winner);
  else if (ph.kind === 'fine') {
    const w = st.players[ph.winner];
    const fallen = st.players.filter(x => x.caduto !== undefined && x.arrestato === undefined);
    const jailed = st.players.filter(x => x.arrestato !== undefined);
    const head = w
      ? `<h1>${esc(w.name)} da ${FEUDI[w.feudo]} è ${w.gender === 1 ? 're' : 'regina'}</h1><p>Anno ${g.year}. Ricchezza finale: ${fmt(wealthIndex(w))}.</p>`
      : `<h1>Il trono resta vuoto</h1><p>Anno ${g.year}. Nessun signore è rimasto a contenderselo.</p>`;
    const out = (x: Player) => (x.arrestato !== undefined ? `arrestat${x.gender === 1 ? 'o' : 'a'} nel ${900 + x.arrestato}` : `caduto nel ${900 + x.caduto!}`);
    const gloria = w ? scenaFigure({ art: 'titolo-re', caption: `${esc(w.name)} ${w.gender === 1 ? "incoronato" : "incoronata"}` }, `Nella basilica l'arcivescovo pone la Corona Ferrea sul capo di ${esc(w.name)} da ${FEUDI[w.feudo]}, e i signori d'Italia ${w.gender === 1 ? 'lo' : 'la'} acclamano.`) : '';
    end = `<section class="card end">${head}${gloria}
      ${fallen.length ? `<p>Feudi caduti in guerra: ${fallen.map(x => `${esc(x.name)} da ${FEUDI[x.feudo]} (${900 + x.caduto!})`).join(', ')}.</p>` : ''}
      ${jailed.length ? `<p>Signori arrestati: ${jailed.map(x => `${esc(x.name)} da ${FEUDI[x.feudo]} (${900 + x.arrestato!})`).join(', ')}.</p>` : ''}
      <ol class="standings">${[...st.players].sort((a, b) => Number(a.caduto !== undefined) - Number(b.caduto !== undefined) || wealthIndex(b) - wealthIndex(a)).map(x => `<li>${fullName(x)}: ${x.caduto !== undefined ? out(x) : fmt(wealthIndex(x))}</li>`).join('')}</ol>
      <button data-act="new" class="primary">Nuova partita</button></section>`;
  }
  if (end && !moderna) return end;
  let body = '';
  // Dinastia: il pannello della casata prende il posto della Delibera o dei dispendimenti
  const casataOpen = !!casata?.open && !!st.dinastia?.persone && (ph.kind === 'commercio' || ph.kind === 'investimenti');
  if (end || over) body = '';
  else if (deveScegliere(g)) body = renderScelta(g);
  else if (deveScegliereRegno(g)) body = renderSceltaRegno(g);
  else if (trade.istruzioniGesta && g.player.regno?.carta?.gesta) body = renderIstruzioniGesta(g);
  else if (ph.kind === 'commercio' && (trade.gesta || g.scenaGesta())) body = renderGesta(g, trade.gesta, !!st.options.battaglieAnimate);
  else if (deveAccogliere(g)) body = renderArrivo(g, trade.porta === turnKey(g));
  else if (casataOpen) body = renderCasata(g, casata!);
  else switch (ph.kind) {
    case 'fatto': {
      const cards = ph.awaitingChoice
        ? `<div class="action-cards two">${g.fattoChoices().map(o => {
            const t = fattoOptionText(p, ph.id, o.id);
            return `<button class="action-card" data-act="fatto" data-opt="${o.id}" ${o.ok ? '' : 'disabled'}><span class="card-emblem" aria-hidden="true">${t.emblem}</span>
              <span class="card-title">${t.label}</span><span class="card-sub">${o.ok ? t.sub : 'non ve lo potete permettere'}</span></button>`;
          }).join('')}</div>`
        : '';
      const arte = ph.fellone && ARTE_COLPO[ph.fellone];
      const visto = ph.fellone ? `<p class="big">${vistoDa(ph.fellone)}</p>` : '';
      if (ph.fiamme && ph.awaitingChoice) {
        // l'incendio nella città: la vignetta dice di spegnerlo, i focolai si cliccano sulla mappa
        body = fattoScene(ph.id, ph.da, { sound: 'AL FUOCO!', text: `Il fuoco divampa ${fireTarget(p) === 'grano' ? 'nei granai' : fireTarget(p) === 'mercato' ? 'nel mercato' : "nell'opificio"} e sulle case accanto! <b>Cliccate i ${INCENDIO_FOCOLAI} focolai nella città</b> entro ${INCENDIO_SECONDI} secondi: ognuno spento riduce il danno.` }, arte)
          + (moderna ? '' : '<p class="big">Senza la città non lo si può spegnere.</p><div class="btns"><button data-act="lasciaBruciare" class="ghost">Prosegui</button></div>') + visto;
        break;
      }
      if (ph.sciami && ph.awaitingChoice) {
        // le cavallette nella città: la vignetta dice di scacciarle, gli sciami si cliccano sui campi
        body = fattoScene(ph.id, ph.da, { sound: 'AI CAMPI!', text: `Gli sciami di cavallette scendono sul grano! <b>Cliccate i ${CAVALLETTE_SCIAMI} sciami sui campi</b> entro ${CAVALLETTE_SECONDI} secondi: i contadini li scacciano col fumo, e ognuno scacciato salva una parte del raccolto.` })
          + (moderna ? '' : '<p class="big">Senza la città non le si può scacciare.</p><div class="btns"><button data-act="lasciaCavallette" class="ghost">Prosegui</button></div>');
        break;
      }
      if (ph.caccia && ph.awaitingChoice) {
        // il ciambellano dei fatti del reame: scappa col denaro verso la porta nord
        body = fattoScene(ph.id, ph.da, { sound: 'PRENDILO!', text: `Il ciambellano è stato sorpreso a rubare e scappa verso la porta nord con <b>${fmt(ph.furto ?? 0)} scudi</b>! <b>Cliccatelo nella città</b> prima che esca dalle mura: preso, il denaro torna e deciderete di lui.` })
          + (moderna ? '' : '<p class="big">Senza la città non lo si può inseguire.</p><div class="btns"><button data-act="lasciaCiambellanoFatto" class="ghost">Prosegui</button></div>');
        break;
      }
      // il ciambellano preso nella città: il denaro è tornato, resta da decidere di lui
      const preso = ph.preso && ph.awaitingChoice ? { sound: 'PRESO!', text: "Le guardie lo hanno preso prima delle mura e il denaro è tornato al tesoro. Ora decidete di lui: è un ladro, ma è il più bravo nei conti che abbiate mai avuto." } : undefined;
      body = ph.awaitingChoice ? `${fattoScene(ph.id, ph.da, preso)}${cards}`
        : inComic(fattoScene(ph.id, ph.da, ph.fellone === 'sabotto' ? VOCE_SABOTTO : undefined, arte), fattoBadges(ph.outcome!), '<button data-act="afterFatto" class="primary">Alla Delibera</button>', ph.outcome!.colpo ? colpoCaption(ph.outcome!.colpo, ph.outcome!, i => g.state.players[i].name) : fattoCaption(ph.outcome!, p));
      break;
    }
    case 'commercio': {
      const all = exp ? exp.view.cards(g) : [];
      // un dialogo a scelta viene prima della Delibera
      const opzioni = trade.replica ? null : g.dialogo();
      if (trade.replica) body = renderReplica(trade.replica);
      else if (opzioni) body = dialogoPesteHtml(g, opzioni);
      else if (exp && ext.panel) body = exp.view.panel(g, ext);
      else {
        const extras = exp ? { cards: all.filter(c => c.menu !== 'signori'), dispatches: ext.archived ? '' : exp.view.dispatches(g, !ext.seen), hint: (m: TradeMode) => exp.view.tradeHint?.(g, m) ?? '' } : undefined;
        // il rapporto del proprio fellone, insieme agli altri dispacci
        const segreti = ext.archived || trade.mode !== 'menu' ? '' : g.posta.map(x => dispatchScrolls([{ title: x.titolo, from: x.da, body: x.testo }], !ext.seen, x.firma)).join('') + dispacciCitta(g, !ext.seen) + dispacciForestieri(g, !ext.seen) + dispacciFellone(g, !ext.seen);
        // i borghi vicini sono una pagina a sé, senza gli avvisi della Delibera
        body = isPagina(trade.mode) ? `<h2>${trade.mode === 'borghi' ? (g.player.contado ? 'Il contado' : titoloCerchio(g)) : trade.mode === 'semina' ? 'La semina' : NOME_PERSONAGGIO.gennarone}</h2>${renderTrade(g, trade, extras)}` : `<h2>Delibera</h2>${exp?.view.alert?.(g, 'delibera') ?? ''}${ombra ? renderPiano(g, pianoOmbra(g, ombra, 'commercio')) : ''}${segreti}${renderTrade(g, trade, extras)}`;
      }
      break;
    }
    case 'signori': {
      const cards = exp ? exp.view.cards(g).filter(c => c.menu === 'signori') : [];
      body = exp && ext.panel ? exp.view.panel(g, ext)
        : `<h2>Fra signori</h2><p class="hint">Chiuso il mercato del grano, è il momento degli affari con gli altri signori e con i mercanti.</p>${renderExtCards(cards, '')}
          <div class="btns"><button data-act="afterSignori" class="primary">Prosegui</button></div>`;
      break;
    }
    case 'esitoNutrimento':
      body = `<h2>Nello anno</h2>
        ${sc.natiMorti === 0 ? '' : `<img class="esito-grano" src="${miniatureUrl(sc.natiMorti > 0 ? 'nascita' : 'peste')}" alt="miniatura: ${sc.natiMorti > 0 ? 'le culle piene' : 'i morti di fame'}">`}
        <p class="big">${sc.natiMorti >= 0 ? 'Sono nati' : 'Sono morti'} ${fmt(Math.abs(sc.natiMorti))} servi.</p>
        ${sc.sprecato ? `<p class="warn">Il popolo era sazio: ${fmt(sc.sprecato)} misure non sono servite a niente.</p>` : ''}
        ${coviNuovi(g)}${renderFeedingOutcome(trade.advisor)}`;
      break;
    case 'evento': {
      const ev = EVENTS.find(e => e.id === ph.eventId)!;
      // un'espansione può chiedere una decisione dopo l'imprevisto (es. dove mandare i briganti)
      const proceed = (!ph.awaitingChoice && exp?.view.eventPanel?.(g)) || PROSEGUI_EVENTO;
      const out = ph.outcome;
      if (ph.faction) {
        const nomeChiama = ph.chiamata ? g.state.players[ph.chiamata.da]?.name ?? '' : '';
        const f = ph.faction, info = ph.chiamata ? { ...FACTION_INFO[f], ...chiamataHead(f, nomeChiama) } : ph.cigno ? { ...FACTION_INFO[f], ...cignoHead(f, !!ph.leva) } : ph.scoperti ? { ...FACTION_INFO[f], ...scopertiHead } : ph.ritorno ? { ...FACTION_INFO[f], ...tornatiHead } : ph.ondata ? { ...FACTION_INFO[f], ...ondataHead(f, ph.ondata) } : FACTION_INFO[f];
        const head = `<div class="faction-head">${crest(f, 56)}<div><h2>${info.name}</h2><p class="faction-sub">${info.headline} Prendono di mira: ${info.target}.</p></div></div>`;
        if (ph.awaitingChoice) {
          const winP = g.factionWinChance();
          const cards = g.factionOptions().map(o => {
            const t = optionText(p, f, o.id, winP, g.luckCap(), g.levaSoldati(), ph.chiamata ? { nome: nomeChiama, giogo: ph.chiamata.giogo } : undefined);
            return `<button class="action-card" data-act="faction" data-opt="${o.id}" ${o.ok ? '' : 'disabled'}><span class="card-emblem" aria-hidden="true">${t.emblem}</span>
              <span class="card-title">${t.label}</span><span class="card-sub">${o.ok ? t.sub : optionNo(o.id)}</span></button>`;
          }).join('');
          const forces = forcesBox(f, ph.nemici ?? 0, g.factionDefense(), winP, p.servi);
          body = `${head}${renderEventComic(ev.id, ev.title, comic.event!)}${forces}<div class="action-cards ${cards.length > 3 ? 'four' : ''}">${cards}</div>`;
        } else {
          body = `${head}${docked(renderFactionOutcome(out!, comic.outcome!), factionBadges(out!), proceed)}`;
        }
      } else if (ph.caccia && ph.awaitingChoice) {
        // il ciambellano fugge per la città: la vignetta dice di prenderlo, la città lo mostra fra la gente
        const t = { ...comic.event!, sound: 'PRENDILO!', line: 'Fermatelo!', caption: `Il ciambellano sta scappando verso la porta nord con <b>${fmt(ph.fellone ? dannoPieno(p) : Math.min(950, g.luckCap()))} scudi</b> del tesoro! <b>Cliccatelo nella città</b> prima che esca dalle mura.${ph.fellone ? ` ${vistoDa(ph.fellone)}` : ''}` };
        body = docked(renderEventComic(ev.id, ev.title, t, undefined, ph.fellone && ARTE_COLPO[ph.fellone]), moderna ? '' : '<p class="big">Senza la città non lo si può inseguire.</p>',
          moderna ? '' : '<div class="btns"><button data-act="lasciaCiambellano" class="ghost">Prosegui</button></div>');
      } else if (ph.abilita && ph.awaitingChoice) {
        // la rivolta e l'alluvione nella città: la vignetta dice che cosa cliccare, i bersagli sono sulla mappa
        const { n, secondi } = ABILITA[ph.abilita];
        const t = ph.abilita === 'rivolta'
          ? { ...comic.event!, sound: 'ALLE ARMI!', line: 'Prendete i capi!', caption: `Il popolo corre ai granai con le torce! Fra i rivoltosi ci sono <b>${n} capipopolo incappucciati</b>: <b>cliccateli nella città</b> entro ${secondi} secondi. Ognuno preso riduce il danno.` }
          : { ...comic.event!, sound: "L'ARGINE!", line: 'I sacchi, presto!', caption: `Il fiume sale e l'argine cede in <b>${n} punti</b>! <b>Cliccate le falle sulla riva</b> entro ${secondi} secondi per chiuderle coi sacchi: ognuna chiusa salva dei villici.` };
        if (ph.fellone) t.caption += ` ${vistoDa(ph.fellone)}`;
        body = docked(renderEventComic(ev.id, ev.title, t, undefined, ph.fellone && ARTE_COLPO[ph.fellone]), moderna ? '' : '<p class="big">Senza la città non lo si può fermare.</p>',
          moderna ? '' : '<div class="btns"><button data-act="lasciaAbilita" class="ghost">Prosegui</button></div>');
      } else if (out?.colpo) {
        body = docked(renderEventComic(ev.id, ev.title, { ...comic.event!, sound: 'AHIMÈ!', caption: colpoCaption(out.colpo, out, i => g.state.players[i].name) }, undefined, ARTE_COLPO[out.colpo.fellone]), effectBadges(out), proceed);
      } else if (out?.riusciti !== undefined && abilitaDi(ev.id)) {
        // l'esito: quanti bersagli si sono presi, e quanta parte del danno resta
        const k = abilitaDi(ev.id)!, { n } = ABILITA[k], r = out.riusciti, resta = Math.round(dannoAbilita(k, r) * 100);
        const tutti = r >= n, nessuno = r === 0;
        const t = k === 'rivolta'
          ? { ...comic.event!, sound: tutti ? 'PRESI!' : nessuno ? 'AHIMÈ!' : 'ALMENO QUESTI!', line: tutti ? 'Senza capi, si sbandano!' : comic.event!.line,
              caption: nessuno ? 'I capipopolo sono arrivati ai granai: la rivolta fa il suo corso.' : `Presi ${r} capipopolo su ${n}${tutti ? ': i soldati li portano al palazzo e la folla si sbanda' : ''}. Il danno della rivolta è ridotto ${resta === Math.round(ABILITA_MIN * 100) ? 'al minimo, ' : ''}al ${resta}%.` }
          : { ...comic.event!, sound: tutti ? 'TENUTO!' : nessuno ? 'AHIMÈ!' : 'ALMENO QUESTE!', line: tutti ? "L'argine tiene!" : comic.event!.line,
              caption: nessuno ? "Nessuna falla chiusa: il fiume rompe gli argini e annega parte dei villici." : `Chiuse ${r} falle su ${n}${tutti ? ": l'argine tiene quasi tutto" : ''}. Il fiume annega meno villici: il danno è ridotto al ${resta}%.` };
        body = docked(renderEventComic(ev.id, ev.title, t), effectBadges(out), proceed);
      } else if (out?.preso === false) {
        const t = { ...comic.event!, sound: 'AL LADRO!', line: 'Addio, signoria!', caption: `Troppo tardi: il ciambellano è passato dalla porta e se n'è andato con <b>${fmt(-out.scudi)} scudi</b> del tesoro.` };
        body = docked(renderEventComic(ev.id, ev.title, t), effectBadges(out), proceed);
      } else if (out?.preso) {
        const t = { ...comic.event!, sound: 'PRESO!', line: 'Il tesoro è salvo!', caption: 'Le guardie lo hanno raggiunto prima della porta e lo riportano al palazzo, con lo scrigno: il tesoro torna tutto nelle vostre casse.' };
        body = docked(renderEventComic(ev.id, ev.title, t), '<p class="big">Il tesoro è salvo.</p>', proceed);
      } else if (ph.awaitingChoice) {
        body = `${renderEventComic(ev.id, ev.title, comic.event!)}
          <div class="action-cards two">
            <button class="action-card" data-act="pugna"><span class="card-emblem" aria-hidden="true">⚔</span><span class="card-title">Pugna</span>
              <span class="card-sub">bottino fra −${fmt(Math.min(799, g.luckCap()))} e +${fmt(Math.min(800, g.luckCap()))} scudi, servi fra −49 e +50</span></button>
            <button class="action-card" data-act="riscatto"><span class="card-emblem" aria-hidden="true">⚖</span><span class="card-title">Riscatto</span>
              <span class="card-sub">da 0 a ${fmt(Math.min(800, g.luckCap()))} scudi, nessun rischio per i servi</span></button>
          </div>`;
      } else if (out?.choice) {
        body = docked(renderOutcomeComic(out, comic.outcome!, ev.id), effectBadges(out), proceed);
      } else if (ev.effect.kind === 'impresa') {
        body = docked(renderEventComic(ev.id, ev.title, comic.event!), '<p class="big">Non dovete decidere ora: la carta resta fra le vostre <b>Imprese</b>, nel pannello a sinistra, e potete giocarla quando volete nei prossimi anni.</p>', proceed);
      } else if (ev.effect.kind === 'carta') {
        // carta del mazzo di un'espansione: va fra le carte in mano, nella colonna a sinistra
        body = docked(renderEventComic(ev.id, ev.title, comic.event!), `<p class="big">${exp?.view.cardNote?.(g, ev.id) ?? 'Non dovete decidere ora: la carta resta nel pannello a sinistra, e potete giocarla nei prossimi anni.'}</p>`, proceed);
      } else {
        // i doni di una fazione (con un'espansione o la Dinastia): il titolo e il dipinto della fazione
        const dono = out?.dono;
        body = docked(renderEventComic(ev.id, dono ? DONI_FAZIONE[dono].titolo : ev.title, comic.event!, dono), effectBadges(out!), proceed);
      }
      break;
    }
    case 'impresa':
      body = renderImpresa(ph.id, ph.esito, ph.amount, p);
      break;
    case 'successione':
      body = renderSuccessione(g, ph.s);
      break;
    case 'battaglie': {
      const ps = st.players, nome = (i: number) => esc(ps[i]?.name ?? '');
      const righe = ph.scontri.map(s => `<li><b>${nome(s.attacker)}</b>${s.alleato !== undefined ? ` con ${nome(s.alleato)}` : ''} ${s.round > 1 ? `dà il ${s.round}° assalto a` : 'assale'} <b>${nome(s.target)}</b>: ${fmt(s.n)} soldati${s.cat ? ` e ${fmt(s.cat)} trabucchi` : ''} contro ${fmt(s.difensori)} soldati${s.mura ? ` e ${s.mura} ${s.mura === 1 ? 'cerchia' : 'cerchie'} di mura` : ''}${s.goal === 'distruzione' ? ', per distruggere' : s.fuoco ? ": sul campo decidi tu se dar fuoco alla città" : ', per il bottino'}.</li>`).join('');
      body = `<h2>Le battaglie dell'anno</h2>
        <p class="big">Tutti i signori hanno giocato: gli eserciti arrivano sotto le mura. Queste battaglie si combattono sul campo, una dopo l'altra; le altre si decidono come sempre.</p>
        <ul class="battaglie-anno">${righe}</ul>
        <div class="btns"><button data-act="battaglie" class="primary">Alle armi!</button></div>`;
      break;
    }
    case 'arresto':
      body = `<h2>Arrestato!</h2>${ph.motivo === 'debiti'
        ? `<p class="big">Avete chiuso l'anno con <b>${Math.round(-p.scudi).toLocaleString('it-IT')} scudi</b> di debiti, oltre i ${DEBITO_ARRESTO.toLocaleString('it-IT')} che gli usurai sopportano. Le guardie vi portano in ceppi: per voi la partita è finita.</p>`
        : exp?.view.arrestText?.(g) ?? '<p class="big">Le guardie vi hanno arrestato: per voi la partita è finita.</p>'}
        <div class="btns"><button data-act="afterArrest" class="primary">Lasciate il feudo</button></div>`;
      break;
    case 'rendite':
      body = `<h2>Rendite</h2>${renderRendite(g, rendite, rateBadgesFor(g), st.options.consigliere ? renderConsigliereRendite(g, rendite.sensaleSay) : renderSensaleOffer(g, rendite.sensaleSay))}`;
      break;
    case 'reame':
      body = `<h2>Lo reame</h2>
        <p class="realm-heading">${realmHeading(p, g.year)}</p>
        ${moderna ? '' : `<div class="realm-frame">${realmScene(p)}</div>`}
        ${speechBox(ANSELMO, realmText)}
        ${realmLegend(p)}
        <div class="btns"><button data-act="realmBack" class="primary">Prosegui</button></div>`;
      break;
    case 'investimenti':
    {
      const cards = exp ? exp.view.cards(g) : [];
      const war = cards.filter(c => c.menu === 'guerra'), signori = cards.filter(c => c.menu === 'signori'), rest = cards.filter(c => !c.menu);
      const opera = cantiere.opera ? operaComic(cantiere.opera) : null;
      if (opera) body = inComic(opera, '', '<button data-act="operaChiudi" class="primary">Prosegui</button>');
      else if (trade.mode === 'felloni') body = `<h2>I felloni</h2>${renderTrade(g, trade)}`;
      else if (exp && ext.panel) body = exp.view.panel(g, ext);
      else if (ext.signori === 'investimenti' && signori.length) body = signoriPage(signori, 'Torna ai dispendimenti');
      else if (ext.menu === 'guerra' && war.length) {
        body = `<h2>Guerra</h2>${exp?.view.alert?.(g, 'guerra') ?? ''}${renderExtCards(war, '')}
          <div class="btns"><button data-act="warMenu" data-close="1">Torna ai dispendimenti</button><button data-act="next" class="primary">Proximus: fine dell'anno</button></div>`;
      } else body = `<h2>Dispendimenti</h2>${exp?.view.alert?.(g, 'dispendimenti') ?? ''}${ombra ? renderPiano(g, pianoOmbra(g, ombra, 'investimenti')) : ''}${renderCantiere(g, cantiere, `${renderGuerraBuildCard(war)}${renderSignoriBuildCard(signori)}${renderExtBuildCards(rest)}${st.dinastia?.persone ? dinastiaCard(g) : ''}`, felloniCard(g))}`;
      break;
    }
  }
  const others = st.players.length > 1
    ? `<ul class="others">${st.players.map((x, i) => `<li class="${i === st.current ? 'cur' : ''}">${fullName(x)} · rango ${rankOf(x)} · ${fmt(wealthIndex(x))}</li>`).join('')}</ul>` : '';
  const tools = `<button data-act="openTutorial" class="ghost">Insegnamento</button>
    ${p.bot ? '' : `<button data-act="schedaCitta" class="ghost">Scheda di ${FEUDI[p.feudo] ?? 'città'}</button>`}
    ${haClassica(g) ? `<button data-act="vista" class="ghost">Vista: ${vista}</button>` : ''}
    <button data-act="musica" class="ghost" aria-pressed="${musicaAccesa()}">Musica: ${musicaAccesa() ? 'si' : 'no'}</button>
    <label class="volume">Musica <input type="range" name="vol-musica" min="0" max="100" step="5" value="${volumeMusica()}" aria-label="volume della musica"><output>${volumeMusica()}</output></label>
    <label class="volume">Suoni <input type="range" name="vol-suoni" min="0" max="100" step="5" value="${volumeSuoni()}" aria-label="volume degli effetti sonori"><output>${volumeSuoni()}</output></label>
    ${moderna ? '' : `<button data-act="theme" class="ghost">Stile: ${theme === 'c64' ? 'C64' : 'pergamena'}</button>`}
    <button data-act="new" class="ghost">${g.insieme ? 'Esci dalla stanza' : 'Nuova partita'}</button>`;
  if (moderna) return renderModerna(g, exp, tools, body, message, end, over, others,
    // le schermate larghe (rendite, pannelli con tabelle) si aprono come finestre sopra la città; le altre stanno nella colonna.
    // Gli imprevisti e i fatti del reame no: la città li recita (src/ui/citta/scene.ts), e la loro vignetta sta nella colonna accanto
    casataOpen || deveScegliere(g) || deveScegliereRegno(g) || deveAccogliere(g) || ph.kind === 'rendite' || ph.kind === 'impresa' || ph.kind === 'successione'
      || (!!exp && !!ext.panel) || (ph.kind === 'commercio' && (isPagina(trade.mode) || !!trade.replica || !!g.dialogo())) || (ph.kind === 'investimenti' && (ext.signori === 'investimenti' || trade.mode === 'felloni' || !!cantiere.opera)),
    casataOpen);
  // la classica: solo il gioco base, senza espansioni né Dinastia (haClassica)
  return `
  <header class="top"><span class="year">A.D. ${g.year}</span><span class="who">${fullName(p)}</span>
    ${tools}</header>
  ${resourceBar(g, exp)}${pactsStrip(g.player)}${effettiStrip(g.player)}
  <div class="layout">
    <aside class="card">${personaggioAside(g)}${resources(g)}${others}${impreseAside(g)}</aside>
    <section class="card phase castle">${battlements}${message ? `<p class="msg">${esc(message)}</p>` : ''}${body}</section>
  </div>
  <details class="card log"><summary>Cronache</summary><ol>${st.log.slice(-30).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>`;
}

const paintedIcon = (file: string, label: string) => `<img class="ico" src="${uiUrl(file)}" alt="${label}">`;
const PAINTED_ICONS = {
  ...drawnIcons,
  grano: paintedIcon('ico-grano', 'grano'), scudi: paintedIcon('ico-scudi', 'scudi'), servi: paintedIcon('ico-servi', 'servi'), acri: paintedIcon('ico-acri', 'acri'),
  prezzo: paintedIcon('ico-prezzo', 'prezzo'), domanda: paintedIcon('ico-domanda', 'domanda'), usura: paintedIcon('ico-usura', 'usura'), mercanti: paintedIcon('ico-mercanti', 'mercanti'),
};

/**
 * Veste dipinta: gli indirizzi dei pezzi (cornici, fondi, pulsanti) arrivano al CSS come variabili,
 * così valgono con qualunque base (sito, pagina singola aperta da disco). Si impostano una volta sola.
 */
let skinned = false;
export function paintedSkin(): void {
  if (skinned) return;
  skinned = true;
  for (const name of UI_PIECES) document.documentElement.style.setProperty(`--ui-${name}`, `url("${uiUrl(name)}")`);
}

/**
 * Il punteggio in alto (la ricchezza, ka) e quanto serve al prossimo rango: "- 13.560 (duca a 50.000)". Già abbastanza ricco ma
 * col titolo in attesa (l'investitura a inizio anno, il palazzo che manca per il trono): lo dice.
 */
function punteggio(g: Game, p: Player): string {
  const ka = wealthIndex(p), goal = nextGoal(p, victoryRule(g.state.options));
  const dopo = ka <= goal.target ? `${goal.label} a ${fmt(goal.target)}`
    : goal.floors ? `${goal.label}: ${goal.floors === 1 ? 'manca un piano' : `mancano ${goal.floors} piani`} di palazzo` : `${goal.label}: in attesa`;
  return ` - ${fmt(ka)} (${dopo})`;
}

/**
 * Vista moderna: barra in alto, città a sinistra su due terzi, colonna a destra con il consigliere e le scelte.
 * Le schermate larghe e le pagine a sé stanno in una finestra sopra la città, che resta visibile ai bordi.
 */
/** La chat del multiplayer (Rete.chat), se la partita è in rete. */
let chatRete: (() => string) | undefined;

function renderModerna(g: Game, exp: Expansion | null, tools: string, body: string, message: string, end: string, over: ModernOver | undefined, others: string, wide: boolean, casataOpen: boolean): string {
  const st = g.state, ph = st.phase;
  const phase = body
    ? `<section class="card phase${wide ? '' : ' m-phase'}">${message ? `<p class="msg">${esc(message)}</p>` : ''}${body.replaceAll('nel pannello a sinistra', 'nella colonna qui a destra').replaceAll('nella colonna a sinistra', 'nella colonna qui a destra')}</section>`
    : '';
  const win = end || (over ? over.window ?? '' : wide ? phase : '');
  const col = over ? (over.column ? `<section class="card phase m-phase">${over.column}</section>` : '') : wide ? '' : phase;
  const aside = over || end ? '' : `<aside class="card">${st.dinastia ? dinastiaAside(g, !casataOpen && (ph.kind === 'commercio' || ph.kind === 'investimenti')) : ''}${chatRete?.() ?? ''}${exp ? `<p class="exp-badge">Espansione: ${exp.view.title}</p>${exp.view.aside?.(g) ?? ''}` : ''}${personaggioAside(g)}${regnoAside(g)}${resources(g)}${others}${exp ? `${exp.view.imprese?.(g) ?? ''}${g.player.impresa ? impreseAside(g) : ''}` : impreseAside(g)}</aside>`;
  const log = end ? '' : `<details class="card log"><summary>Cronache</summary><ol>${st.log.slice(-30).reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>`;
  return `<div class="moderna">
  <header class="top"><span class="year">A.D. ${g.year}</span><span class="who">${fullName(over?.player ?? g.player)}<span class="punti">${punteggio(g, over?.player ?? g.player)}</span></span></header>
  ${over?.player || end ? '' : `${resourceBar(g, exp)}${pactsStrip(g.player)}${effettiStrip(g.player)}`}
  <div class="m-layout">
    <div class="m-city"><div id="citta-slot"></div>${win ? `<div class="m-window">${win}</div>` : ''}</div>
    <div class="m-col">${col}${aside}${log}<div class="m-tools">${tools}</div></div>
  </div></div>`;
}
