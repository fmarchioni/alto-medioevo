/**
 * Il campo della battaglia: disegno e comandi, in una finestra sopra il gioco (apriBattaglia). La battaglia è in sim.ts.
 * Nel gioco la apre l'opzione "Battaglie animate" (src/ui/battaglie.ts); le pagine di prova tools/assalto.html e
 * tools/fazioni.html la aprono coi parametri del loro indirizzo (`prova`).
 */
import { BATTAGLIA } from './percorsi';
import { Assets, SPRITES } from '../ui/citta/assets';
import { Effects } from '../ui/citta/effects';
import { depthOf, TH, toGrid, toWorld, TW } from '../ui/citta/iso';
import { C, hash, ROAD_X, tileKey, wildAt, type CityObject } from '../ui/citta/layout';
import { drawStatic, K, makeLayer, PEOPLE, place, SS, VENTO, ventoMercato, WORLD, type Placed } from '../ui/citta/render';
import { facing, stepOf } from '../ui/citta/walkers';
import { c64ify } from '../ui/theme';
import { cadute, caricaEdifici, edificioAoe, quotaAoe, scartoTorre } from './edifici-aoe';
import { AOE, BARRA, massoAoe, pratoAoe, preparaGrafica, ritrattoAoe, unitaAoe, type Tinte } from './grafica-aoe';
import { Suoni } from './suoni';
import { breveResa, PAGAMENTI, testoResa, type ModoFazioni } from './fazioni';
import type { FactionOption } from '../domain/fazioni';
import { consiglio, type Consiglio, type Memoria } from './consigliere';
import { quantoResa, type CondizioniGuerra } from '../domain/resa';
import type { Duello } from './duello';
import { AI, NOMI, SU } from './regista';
import { TABELLA, type Reparto as RepartoTabella } from './tabella';
import { Assalto, CAVALLERIA, COMANDANTI, type Uscente, type MiraDif, STRATEGIA_SIGNORI, type Formazione, type Mirino, type SchemaArcieri, DURATA, type Setup, nomeRango, ONDATE, PRESA, probabilitaRegole, rangoDopo, RANGHI, RESA, RINFORZI, SCHERMAGLIA, SOCCORSO, sgombro, type StatoAiuto, type Gruppo, type Struttura, type Unita } from './sim';

import './battaglia.css';

export interface Config {
  setup: Setup;
  /** chi guida il giocatore: l'assalto o la difesa (dell'altra parte si occupa il computer) */
  ruolo: 'attacco' | 'difesa';
  /** la battaglia con una fazione (fazioni.ts) o coi briganti (briganti.ts): la guida lei, coi suoi testi */
  fazione?: Modo;
  /** la grafica: AoE o i disegni classici, il colore del feudo e il prato */
  tinte: Tinte;
  /** comincia appena aperta (contro una fazione: si è scelto di combattere); altrimenti si aspetta il via */
  subito?: boolean;
  /**
   * chi assale decide sul campo se dar fuoco alla città (Spade e Castelli, "All'attacco"): è la guerra di distruzione, e
   * vincendo l'esercito resta all'assedio. Si legge alla fine in Assalto.setup.incendio.
   */
  fuoco?: boolean;
  /** il via della battaglia (contro una fazione: si è scelto di combattere), una volta */
  inizio?: () => void;
  /** l'arrivo del nemico senza voce né marcia: c'è già la musica (il tema della fazione) */
  arrivoMuto?: boolean;
  /** la resa fra signori: le condizioni fra cui si sceglie a battaglia finita (src/domain/resa.ts); la scelta va in Assalto.condizioni */
  condizioni?: (a: Assalto) => CondizioniGuerra;
  /** riga in cima alla finestra di fine, prima del resoconto (chi contro chi) */
  titolo?: string;
  /** il consigliere di guerra in alto a sinistra (consigliere.ts): l'opzione "Aiuto battaglie", che fa anche lampeggiare nella pulsantiera i comandi consigliati; nelle prove ?aiuto=0 lo spegne */
  aiuto?: boolean;
  /** l'altra parte la guida una persona su un altro PC (duello.ts, prova del multiplayer): gli ordini passano di lì */
  duello?: Duello;
  /** le pagine di prova: i parametri dell'indirizzo (pannello degli eserciti, Riprova, auto, zoom, cx, cy, provaaudio) */
  prova?: URLSearchParams;
  /**
   * le uscite di chi difende (Assalto.esci, prova del 2026-12-27): scelti i cavalieri o i soldati, si clicca un nemico e gli
   * escono addosso dalla porta, o una tessera della città e rientrano. Se manca: accese nelle pagine di prova (tools/, ?uscite=0
   * le spegne), spente nel gioco.
   */
  uscite?: boolean;
}

/**
 * Apre la battaglia in una finestra sopra `dove` e la lascia combattere; si chiude col pulsante Prosegui della finestra di
 * fine, e ritorna la battaglia finita (Assalto.fine, conti, preso, danni). Nelle prove (cfg.prova) non si chiude mai.
 */
/** Quel che la battaglia chiede a chi la guida (una fazione, i briganti). */
/** `gioco`: nel gioco, i testi della vignetta (la fazione o i briganti): senza, fuori dalle prove la vignetta non si apre */
/** `scelta` e `messaggero`: solo le fazioni, che mandano un cavaliere ad aspettare la risposta in città */
export type Modo = Pick<ModoFazioni, 'comanda' | 'pannello' | 'esito' | 'avvia' | 'condizioni'> & { gioco?: unknown; scelta?: string; messaggero?: true };

export function apriBattaglia(cfg: Config, dove: HTMLElement = document.body): Promise<Assalto> {
  return new Promise(fatto => campo(cfg, dove, fatto));
}

function campo(cfg: Config, dove: HTMLElement, fatto: (a: Assalto) => void): void {
const FAZ = cfg.fazione;
const q = cfg.prova ?? new URLSearchParams(), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
// arcieri e rango, se mancano, come li intende la simulazione: 45 su cento, medi
const setup: Setup & { arcieri: number; rango: { att: number; dif: number } } = { arcieri: Math.round(cfg.setup.soldati * 0.45), rango: { att: 1, dif: 1 }, ...cfg.setup } as never;
const DIFENDO = cfg.ruolo === 'difesa';
const DUELLO = cfg.duello;
/** la battaglia in campo aperto (i briganti): niente saccheggio né resa, solo la linea e la carica */
const CAMPALE = !!cfg.setup.campale;
/** le uscite di chi difende (Config.uscite): accese nelle pagine di prova e, dal 2026-12-28, nelle battaglie con le fazioni e negli assedi fra signori (src/ui/battaglie.ts) */
const USCITE_ON = DIFENDO && !CAMPALE && !DUELLO && (cfg.uscite ?? (location.pathname.includes('/tools/') && new URLSearchParams(location.search).get('uscite') !== '0'));
/**
 * La stessa pulsantiera per chi assale (Config.uscite, le pagine di prova): Arcieri, Cavalleria, Fanti e Trabucchi; scelto un
 * reparto, si clicca un nemico, le mura o un punto (Assalto.attacca, manda, miraArcieriAtt, ordina). Non col pilota, né con la tabella.
 */
const ASSALTO_ON = !DIFENDO && !CAMPALE && !DUELLO && !q.get('auto') && !(cfg.setup.tabella && !cfg.setup.mura)
  && (cfg.uscite ?? (location.pathname.includes('/tools/') && new URLSearchParams(location.search).get('uscite') !== '0'));
/** la pulsantiera semplice, da una parte o dall'altra */
const SEMPLICE = USCITE_ON || ASSALTO_ON;
/** il reparto scelto (SEMPLICE): il clic su un nemico lo manda contro di lui, su un punto ce lo manda */
type Scelta = Uscente | 'arcieri' | 'trabucchi';
let esce: Scelta | null = null;
/** i reparti che si scelgono, nell'ordine dei tasti */
const SCELTE: Scelta[] = DIFENDO ? ['arcieri', 'cavalieri', 'fanti'] : ['arcieri', 'cavalieri', 'fanti', 'trabucchi'];
const MIA = DIFENDO ? 'dif' : 'att', LORO = DIFENDO ? 'att' : 'dif';
/** il reparto di `u`, fra quelli che chi gioca può scegliere (SEMPLICE) */
const repartoDi = (u: Unita): Scelta | null => u.parte !== MIA || u.messo || u.soccorso || u.sortita ? null : u.tipo === 'catapulta' ? (DIFENDO ? null : 'trabucchi') : u.tipo === 'arciere' ? 'arcieri' : u.squadrone ? 'cavalieri' : u.tipo === 'fante' ? 'fanti' : null;
preparaGrafica(cfg.tinte);
const root = Object.assign(document.createElement('div'), { className: 'campo-battaglia' });
root.innerHTML = '<canvas class="b-campo"></canvas><div class="b-alto legno"></div><div class="b-destra"><button class="b-veloce legno" data-c="veloce"></button></div><div class="b-avviso"></div><div class="b-sinistra"><div class="b-forze legno"></div><div class="b-eserciti legno"></div><div class="b-consigliere" hidden></div></div><div class="b-vignetta" hidden></div><div class="b-basso legno"></div><div class="b-fine" hidden></div>';
dove.appendChild(root);
const $ = (id: string) => root.querySelector<HTMLElement>(`.b-${id}`)!;
const canvas = $('campo') as HTMLCanvasElement, ctx = canvas.getContext('2d')!;
/** gli ascoltatori fuori dalla finestra (tasti e primo gesto per l'audio), da togliere alla chiusura */
const fuori: [EventTarget, string, EventListener, boolean][] = [];
const ascolta = (t: EventTarget, tipo: string, f: EventListener, cattura = false) => {
  t.addEventListener(tipo, f, cattura);
  fuori.push([t, tipo, f, cattura]);
};
let chiusa = false;
/** La battaglia: chi assale guidato dal giocatore comanda con gli schemi, e gli arcieri si schierano subito dietro i fanti. */
function nuovo(x: Setup): Assalto {
  // chi assale guidato dal computer combatte a modo suo: la fazione e i briganti hanno la loro strategia, i signori questa
  // chi difende combatte alla maniera dei signori (senza mura, metà della guarnigione con l'arco a terra); non in campo aperto
  const y = CAMPALE || x.strategiaDif ? x : { ...x, strategiaDif: STRATEGIA_SIGNORI };
  if (DUELLO) return duellanti(y);
  const b = new Assalto(DIFENDO && !y.strategia ? { ...y, strategia: STRATEGIA_SIGNORI } : y);
  // con la pulsantiera semplice (USCITE_ON) chi gioca comanda solo i reparti che manda: il resto fa come il computer (la carica
  // della cavalleria dalla breccia, le schermaglie, l'ultima difesa), e gli arcieri tirano da sé (miraDif 'dasé'); così vale la
  // taratura degli assedi (tools/assalto/difesa-taratura.test.ts)
  b.difesaAuto = !DIFENDO || USCITE_ON;
  // chi gioca e difende sceglie su chi tirano i suoi arcieri: all'inizio sui trabucchi, o sugli arieti se non ne hanno (mireDif)
  if (DIFENDO && !CAMPALE) b.miraDif = USCITE_ON ? 'dasé' : conArieti(b) ? 'arieti' : 'trabucchi';
  if (!DIFENDO && !CAMPALE && !q.get('auto')) {
    // chi gioca parte dalla strategia dei signori e la cambia dalla pulsantiera
    const st = STRATEGIA_SIGNORI;
    b.schema = { arcieri: st.arcieri, fanti: 'fermi', formazione: st.formazione };
    b.mirino = 'mura';
    b.schemaFormazione(st.formazione);
    b.schemaArcieri(st.arcieri);
  }
  return b;
}

/** Il campo di un duello: guidano tutti e due delle persone, e dev'essere identico sui due PC, da qualunque parte si stia. */
function duellanti(x: Setup): Assalto {
  const b = new Assalto(x), st = STRATEGIA_SIGNORI;
  b.difesaAuto = false;
  b.miraDif = conArieti(b) ? 'arieti' : 'trabucchi';
  b.schema = { arcieri: st.arcieri, fanti: 'fermi', formazione: st.formazione };
  b.mirino = 'mura';
  b.schemaFormazione(st.formazione);
  b.schemaArcieri(st.arcieri);
  return b;
}

function chiudi(): void {
  chiusa = true;
  for (const [t, tipo, f, c] of fuori) t.removeEventListener(tipo, f, c);
  suoni.chiudi();
  root.remove();
  fatto(a);
}

/**
 * La pulsantiera di chi assale: Attacco! (i soldati alla carica), i reparti (tasti 1-4) e sopra gli ordini del reparto scelto
 * (tasti Q, W, E, R), ciascuno col disegno dello schieramento: pallini blu i soldati, rossi gli arcieri, gialli i cavalieri,
 * grigi i nemici, e la città in alto.
 */
type Reparto = 'fanti' | 'arcieri' | 'cavalieri' | 'trabucco';
const REPARTI: Reparto[] = ['fanti', 'arcieri', 'cavalieri', 'trabucco'];
const ORDINI: Record<Reparto, { c: string; nome: string }[]> = {
  fanti: [{ c: 'form-lunga', nome: 'Fila lunga' }, { c: 'form-compatta', nome: 'Fila compatta' }, { c: 'fanti-arretra', nome: 'Arretra' }],
  arcieri: [{ c: 'arc-dietro', nome: 'Dietro' }, { c: 'arc-avanti', nome: 'Ai lati' }, { c: 'arc-sinistra', nome: 'A sinistra' }, { c: 'arc-destra', nome: 'A destra' }, { c: 'arc-assalto', nome: "All'assalto" }, { c: 'tiro-arcieri', nome: 'Sugli arcieri' }],
  cavalieri: [{ c: 'cavalleria', nome: 'Carica' }],
  trabucco: [{ c: 'trabucco', nome: 'Punta le mura' }, { c: 'trab-unita', nome: 'Punta unità' }],
};
const TASTI_ORDINI = ['q', 'w', 'e', 'r', 't', 'y'];
/**
 * Con la battaglia a tabella (regista.ts) gli ordini sono le sue mosse: i fanti tengono la linea o serrano i ranghi, arcieri e
 * cavalieri scelgono il bersaglio (il più pericoloso, da sé, o quello ordinato), la cavalleria carica una volta.
 */
const MIRE: { su: RepartoTabella | 'auto'; nome: string }[] = [
  { su: 'auto', nome: 'Il più pericoloso' }, { su: 'fanti', nome: 'Sui fanti' }, { su: 'arcieri', nome: 'Sugli arcieri' }, { su: 'cavalieri', nome: 'Sui cavalieri' }, { su: 'trabucchi', nome: 'Sui trabucchi' },
];
function ordiniTabella(r: Reparto): { c: string; nome: string }[] {
  const n = a.regista!.b.e.dif, mire = (k: string) => MIRE.filter(m => m.su === 'auto' || a.regista!.b.forza(n, m.su) >= 1).map(m => ({ c: `mira-${k}-${m.su}`, nome: m.nome }));
  if (r === 'fanti') return [{ c: 'form-lunga', nome: 'Tenete la linea' }, { c: 'form-compatta', nome: 'Serrate i ranghi' }];
  if (r === 'arcieri') return mire('arc');
  if (r === 'cavalieri') return [{ c: 'cavalleria', nome: 'Carica' }, ...mire('cav')];
  return ORDINI[r];
}
/** Gli ordini del reparto adesso: gli arcieri senza più soldati da seguire possono solo andare all'assalto da soli. */
const ordiniDi = (r: Reparto) => (a.regista?.attiva && !DIFENDO ? ordiniTabella(r) : r !== 'arcieri' ? ORDINI[r] : ORDINI.arcieri.filter(o => o.c === 'tiro-arcieri' ? ASSEDIO() : (o.c === 'arc-assalto') === !a.di('fanti').length));
/** l'assedio di una città murata (contro le mura gli arcieri possono tirare agli arcieri dei merli) */
const ASSEDIO = () => setup.mura > 0 && !CAMPALE;
/** Con la tabella: il bersaglio di arcieri o cavalieri di chi assale, e lo stato della cavalleria. */
function statoTabella(r: 'arcieri' | 'cavalieri'): string {
  const b = a.regista!.b, e = b.e.att, x = b.bersaglio('att', r), scelto = e.mira[r] ? '' : ' (da sé)';
  if (r === 'arcieri') return `${SU[x]}${scelto}`;
  const c = e.cavalleria;
  if (!c) return `pronti: ${SU[x]}${scelto}`;
  if (b.t < c.da) return `si riformano: ${SU[x]}`;
  if (!b.arrivata('att')) return `galoppano ${SU[x]}`;
  return b.inCarica('att') ? `caricano ${NOMI[x]}!` : `addosso ${AI[x]}`;
}

/** I disegni degli schieramenti, per gli ordini della pulsantiera (64 x 30). */
const BLU = '#4b86ee', ROSSO_ = '#e2482f', GIALLO = '#f5d04e', GRIGIO = '#9a8f80';
const pallini = (c: string, punti: [number, number][]) => punti.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="${c}"/>`).join('');
/** `n` pallini in fila, centrati in `cx`, `passo` l'uno dall'altro; `file` righe una sotto l'altra */
const fila = (cx: number, y: number, n: number, passo = 6, file = 1): [number, number][] =>
  Array.from({ length: n * file }, (_, i) => [cx + ((i % n) - (n - 1) / 2) * passo, y + Math.floor(i / n) * 5] as [number, number]);
const freccia = (d: string, c: string) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="1.6" marker-end="url(#punta)"/>`;
const DISEGNI: Record<string, string> = {
  'form-lunga': pallini(BLU, fila(32, 15, 10, 6)),
  'form-compatta': pallini(BLU, fila(32, 10, 4, 5, 3)),
  'fanti-arretra': pallini(ROSSO_, fila(32, 25, 6)) + pallini(BLU, fila(32, 17, 6)) + freccia('M32 2 L32 11', BLU),
  'arc-dietro': pallini(BLU, fila(32, 9, 6)) + pallini(ROSSO_, fila(32, 21, 6)),
  'arc-avanti': pallini(BLU, fila(32, 13, 5, 5, 2)) + pallini(ROSSO_, fila(9, 13, 2, 5, 2)) + pallini(ROSSO_, fila(55, 13, 2, 5, 2)),
  'arc-sinistra': pallini(BLU, fila(38, 13, 5, 5, 2)) + pallini(ROSSO_, fila(13, 13, 2, 5, 2)),
  'arc-destra': pallini(BLU, fila(26, 13, 5, 5, 2)) + pallini(ROSSO_, fila(51, 13, 2, 5, 2)),
  'arc-assalto': '<rect x="27" y="2" width="10" height="7" fill="#8b6a3e"/>' + pallini(ROSSO_, fila(32, 25, 5)) + freccia('M32 20 L32 12', ROSSO_),
  'tiro-arcieri': '<rect x="10" y="3" width="44" height="7" fill="#8b8274"/>' + pallini(GRIGIO, fila(32, 6, 5)) + pallini(ROSSO_, fila(32, 25, 5)) + freccia('M32 20 L32 12', ROSSO_),
  cavalleria: pallini(GRIGIO, fila(36, 6, 5)) + pallini(BLU, fila(36, 18, 5)) + pallini(GIALLO, fila(6, 24, 2, 5)) + freccia('M6 19 Q 6 6 20 6', GIALLO),
  trabucco: '<rect x="12" y="6" width="40" height="6" fill="#8b8274"/><rect x="28" y="4" width="8" height="10" fill="#6b4a2c"/>' + `<circle cx="32" cy="9" r="6" fill="none" stroke="${ROSSO_}" stroke-width="1.5"/><path d="M32 1v16M24 9h16" stroke="${ROSSO_}" stroke-width="1"/>` + pallini(BLU, fila(32, 25, 6)),
  'dif-arc-mura': '<rect x="10" y="12" width="44" height="7" fill="#8b8274"/>' + pallini(BLU, fila(32, 9, 6)) + pallini(ROSSO_, fila(32, 26, 6)),
  'trab-unita': pallini(GRIGIO, fila(32, 9, 4, 4, 2)) + `<circle cx="32" cy="11" r="8" fill="none" stroke="${ROSSO_}" stroke-width="1.5"/><path d="M32 1v20M22 11h20" stroke="${ROSSO_}" stroke-width="1"/>` + pallini(BLU, fila(32, 26, 6)),
};
const disegno = (c: string) => `<svg class="schizzo" viewBox="0 0 64 30" width="80" height="38"><defs><marker id="punta" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L6 3L0 6z" fill="#f3e3bd"/></marker></defs>${DISEGNI[c] ?? ''}</svg>`;

let a = nuovo(setup);
/** il prossimo clic sul campo dà il bersaglio al trabucco */
let mira = false;
/** l'unità scelta nella pulsantiera di chi assale: sopra ci sono i suoi ordini */
let reparto: Reparto | null = 'arcieri';
let inCorso = false, veloce = 1, clock = 0, avviso = '';
/** secondi (veri) da cui il computer che assale pensa alla resa chiesta */
let pensa = 0;
const effects = new Effects();
// in campo aperto si guarda il prato davanti alla porta
const cam = CAMPALE ? { x: num('cx', toWorld(12, 24.5).x), y: num('cy', toWorld(12, 24.5).y), z: 1.2 } : { x: num('cx', -70), y: num('cy', 470), z: 1.2 };
const suoni = new Suoni(cam);
// il browser lascia partire l'audio solo dopo un gesto
for (const t of ['pointerdown', 'keydown']) ascolta(document, t, () => suoni.sblocca(), true);
let sopra: { gx: number; gy: number; s?: Struttura } | null = null;
let segni: { gx: number; gy: number; t: number; attacco: boolean }[] = [];

// ---------------------------------------------------------------- immagini

const assets = new Assets();
/** I pezzi della città senza la loro zolla d'erba (tools/assalto/erba.py); chi non c'è resta quello del gioco. */
const PULITI = new Map(Object.entries(import.meta.glob('./citta/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
  .map(([f, src]) => [f.slice(f.lastIndexOf('/') + 1, -4), Object.assign(new Image(), { src, onload: () => (sporco = true) })]));
const citta = { get: (n: string) => { const i = PULITI.get(SPRITES[n]?.file ?? n); return i?.naturalWidth ? i : assets.get(n); } } as unknown as Assets;
const PERSONE = ['contadino'].flatMap(s => [s, `${s}-passo`, `${s}-retro`, `${s}-retro-passo`]);
const terra = makeLayer();
interface Cosa { p: Placed; s?: Struttura; davanti?: HTMLImageElement; crepa?: HTMLImageElement; crepaDavanti?: HTMLImageElement }
let sporco = true, oggetti: Cosa[] = [];

/** I disegni dell'assalto (tools/assalto/ritaglia.py): celle in fila, col punto a terra nello stesso posto. */
const foglio = (nome: string) => Object.assign(new Image(), { src: `${BATTAGLIA}${nome}.png` });
const ARCIERE = { att: foglio('arciere-att'), dif: foglio('arciere-dif'), colonne: 5, righe: 2, ax: 0.5, ay: 530 / 544 };
const FANTE = { att: foglio('fante-att'), dif: foglio('fante-dif'), colonne: 11, righe: 2, ax: 0.5, ay: 330 / 338 };
const CADUTA = { att: foglio('fante-caduta-att'), dif: foglio('fante-caduta-dif'), colonne: 4, righe: 2, ax: 0.5, ay: 620 / 890 };
const CATAPULTA = { img: foglio('catapulta'), colonne: 4, righe: 1, ax: 0.5, ay: 580 / 810, scala: 0.21 };

/** Le mura alzate (tools/assalto/mura.py): stessa larghezza e stessa base degli sprite del gioco, crescono solo in su. */
const MURA = new Map(['mura-no', 'mura-ne'].flatMap(m => ['', '-davanti', '-crepa', '-crepa-davanti', '-crollo'].map(x => m + x))
  .concat(['mura-angolo', 'torre'].flatMap(m => [m, `${m}-davanti`])).map(n => [n, foglio(n)]));
for (const i of MURA.values()) i.onload = () => (sporco = true);
if (AOE) caricaEdifici(() => (sporco = true));
const vicino = (gx: number, gy: number) => a.strutturaA(gx, gy);
/** Il cancello nei suoi quattro stadi (tools/assalto/porta.py): intero, scheggiato, torre che cede, sfondato. (ax, ay): la soglia. */
const PORTA = { img: foglio('porta'), davanti: foglio('porta-davanti'), cw: 294, ch: 293, ax: 133, ay: 225, scala: 0.31 };
const stadio = (s: Struttura) => (s.giu ? 3 : s.hp < s.max * 0.4 ? 2 : s.hp < s.max * 0.75 ? 1 : 0);
/** Gli uomini dell'assalto, un po' più piccoli dei passanti: devono stare sotto le mura. */
const UOMO = PEOPLE * 0.8;

/** Una cella di un foglio, col punto a terra in (x, y). */
function cella(img: HTMLImageElement, f: { colonne: number; righe: number; ax: number; ay: number }, col: number, riga: number, x: number, y: number, k: number, flip: boolean): void {
  if (!img.complete || !img.naturalWidth) return;
  const cw = img.naturalWidth / f.colonne, ch = img.naturalHeight / f.righe;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, col * cw, riga * ch, cw, ch, -cw * k * f.ax, -ch * k * f.ay, cw * k, ch * k);
  ctx.restore();
}

/** Il verso del muro in cui si trova un pezzo della cerchia (anche porte e torri). */
const lato = (o: CityObject) => (a.strutturaA(o.gx, o.gy + 1)?.forte || a.strutturaA(o.gx, o.gy - 1)?.forte ? 'mura-ne' : 'mura-no');

function ridisegna(): void {
  sporco = false;
  // solo il terreno: gli oggetti si disegnano a ogni fotogramma, perché crollano
  const suolo = { get: (n: string) => (SPRITES[n]?.dir === 'terreno' ? assets.get(n) : undefined) } as unknown as Assets;
  drawStatic(terra, { ...a.model, objects: [] }, suolo, AOE ? pratoAoe(ctx, () => (sporco = true)) : undefined);
  oggetti = [];
  const metti = (o: CityObject, s?: Struttura) => {
    const p = place(citta, o);
    if (!p || o.kind === 'porta') return;
    const crollo = s?.forte && s.giu ? '-crollo' : '', alto = MURA.get(o.sprite + crollo);
    if (!alto?.naturalWidth) return void oggetti.push({ p, s });
    const h = (alto.naturalHeight * p.w) / alto.naturalWidth;
    oggetti.push({ p: { ...p, img: alto, y: p.y + p.h - h, h }, s, ...(crollo ? {} : { davanti: MURA.get(`${o.sprite}-davanti`), crepa: MURA.get(`${o.sprite}-crepa`), crepaDavanti: MURA.get(`${o.sprite}-crepa-davanti`) }) });
  };
  const st = new Map(a.strutture.map(s => [s.o, s]));
  for (const o of a.model.objects) {
    const s = st.get(o);
    if (o.size < 1 && sgombro(o.gx, o.gy)) continue;
    if (!s?.giu) metti(o, s);
    else if (s.forte) metti({ ...o, sprite: lato(o), flip: false }, s);
  }
  for (let gx = -30; gx < 50; gx++) for (let gy = -30; gy < 50; gy++) {
    if (sgombro(gx, gy)) continue;
    const w = wildAt(a.model.seed, gx, gy);
    if (w) metti({ id: '', kind: 'natura', sprite: w, gx, gy, size: 0, flip: hash(a.model.seed, gx, gy, 16) < 0.5 });
  }
  // il campo degli assalitori
  for (const [gx, gy] of [[4, 30], [17, 30]]) metti({ id: '', kind: 'accampamento', sprite: 'accampamento', gx, gy, size: 1 });
}

// ---------------------------------------------------------------- disegno

const ALTEZZA: Record<string, number> = { mura: 37, porta: 34, torre: 46 };
/** px di mondo dell'arciere di vedetta sopra il piede della torre di guardia di AoE: alla balconata, sotto il tetto */
const QUOTA_GUARDIA = 72;
/** Chi sta sul cancello (lato 0) o sulle sue torrette, che occupano le tessere accanto (-1 quella dietro, 1 quella davanti). */
function alCancello(u: Unita): { s: Struttura; lato: number } | undefined {
  if (u.posto === undefined) return undefined;
  const x = Math.floor(u.x), y = Math.floor(u.y);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const s = a.strutturaA(x + dx, y + dy);
    if (s?.o.kind === 'porta') return { s, lato: -dx - dy };
  }
  return undefined;
}
/** quota in pixel di mondo di chi sta su una tessera di mura */
const quota = (u: Unita) => {
  // l'arciere di vedetta, in cima alla torre di guardia (finché non crolla con lei)
  if (u.vedetta) return u.morto === undefined ? (AOE ? QUOTA_GUARDIA : 60) : 0;
  if (u.posto === undefined) return 0;
  const p = alCancello(u);
  // con le mura di AoE (?grafica=aoe) il camminamento è più alto, e la porta sta fra due torri
  if (p) return AOE ? (p.lato ? 86 : 80) : [42, 39, 53][p.lato + 1];
  const s = a.strutturaA(Math.floor(u.x), Math.floor(u.y));
  if (AOE) return quotaAoe(s, vicino) || 42;
  return s && !s.giu ? (s.o.sprite === 'mura-angolo' ? 36 : ALTEZZA[s.o.kind] ?? 37) : 37;
};

function stampa(img: CanvasImageSource, x: number, y: number, w: number, h: number, flip: boolean): void {
  if (!flip) {
    ctx.drawImage(img, x, y, w, h);
    return;
  }
  ctx.save();
  ctx.translate(x + w, y);
  ctx.scale(-1, 1);
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();
}

function omino(u: Unita): void {
  if (u.via) return;
  const porta = alCancello(u), z = quota(u), k = K * UOMO;
  // sulle torri della porta di AoE: scostati con la torre
  const [tx, ty] = AOE && porta?.lato ? scartoTorre(a.strutturaA(Math.floor(u.x), Math.floor(u.y))!, vicino) : [0, 0];
  const p = toWorld(u.x + tx, u.y + ty);
  const x = p.x + (!AOE && porta?.lato === -1 ? (porta.s.o.flip ? -8 : 8) : 0), y = p.y - z;
  const alfa = u.morto === undefined ? 1 : Math.min(1, Math.max(0, 4 - (a.t - u.morto) / 3));
  if (alfa <= 0) return;
  ctx.globalAlpha = alfa;
  const sx = u.fx - u.fy;
  if (u.morto === undefined && u.posto === undefined && !u.vedetta) {
    ctx.fillStyle = 'rgba(20, 30, 10, .3)';
    ctx.beginPath();
    // il trabucco di AoE (?grafica=aoe) ha la base più larga della catapulta
    const largo = u.tipo !== 'catapulta' ? 1 : AOE ? 1.5 : 1;
    // l'ariete e i cavalli delle fazioni hanno l'ombra a misura
    const [ox, oy] = u.ariete ? [13, 5.5] : u.tipo === 'catapulta' ? [19 * largo, 8 * largo] : u.cavallo ? [9, 3.6] : [6.5, 2.8];
    ctx.ellipse(x, y + 1, ox, oy, 0, 0, Math.PI * 2);
    ctx.fill();
    const g: Gruppo = u.tipo === 'arciere' ? 'arcieri' : u.tipo === 'fante' ? 'fanti' : 'catapulte';
    if (u.parte === 'att' && g === 'catapulte' && mira) {
      ctx.strokeStyle = '#ffe36a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  // gli ordini di chi difende: il reparto scelto in giallo (anche sui merli), il nemico preso di mira in rosso
  const scelto = !!esce && u.morto === undefined && !u.rotta && repartoDi(u) === esce;
  const preso = SEMPLICE && u.parte === LORO && u.morto === undefined && (DIFENDO
    ? a.uscite.cavalieri?.bersaglio === u.id || a.uscite.fanti?.bersaglio === u.id || a.miraUnita === u.id
    : a.comandi.cavalieri?.bersaglio === u.id || a.comandi.fanti?.bersaglio === u.id || a.miraAtt === u.id);
  if (scelto || preso) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, u.tipo === 'catapulta' ? 19 : u.cavallo ? 9 : 6.5, u.tipo === 'catapulta' ? 8 : u.cavallo ? 3.6 : 2.8, 0, 0, Math.PI * 2);
    ctx.strokeStyle = preso ? '#ff5a3c' : '#ffe36a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.save();
  // la prova con le unità di Age of Empires II: hanno anche la caduta, non serve ruotarle
  if (AOE && unitaAoe(ctx, u, x, y + 2, a.t)) {
    ctx.restore();
    if (u.morto === undefined && u.hp < u.max) barra(x, y - (u.ariete ? 36 : u.tipo === 'catapulta' ? 62 : u.cavallo ? 35 : 27), 12, u.hp / u.max, AOE ? BARRA[u.parte] : u.parte === 'att' ? '#e2482f' : '#4b86ee');
    ctx.globalAlpha = 1;
    return;
  }
  if (u.morto !== undefined && u.tipo !== 'catapulta' && u.tipo !== 'fante') {
    ctx.translate(x, y);
    ctx.rotate((u.id % 2 ? 1 : -1) * Math.min(1, (a.t - u.morto) * 4) * 1.45);
    ctx.translate(-x, -y);
  }
  // l'affondo di chi colpisce
  const spinta = u.tipo === 'milizia' && u.colpo < 0.25 ? Math.sin((u.colpo / 0.25) * Math.PI) * 4 : 0;
  const ox = sx * spinta, oy = ((u.fx + u.fy) / 2) * spinta;
  if (u.tipo === 'catapulta') {
    // di fronte guarda in basso a sinistra, di spalle in alto a sinistra; dopo il lancio il braccio resta su finché non la ricaricano
    const rinculo = u.colpo < 0.5 ? Math.sin((u.colpo / 0.5) * Math.PI) * 2 : 0, spalle = u.fx + u.fy < -0.01;
    cella(CATAPULTA.img, CATAPULTA, (spalle ? 2 : 0) + (u.colpo < 2.2 ? 1 : 0), 0, x - sx * rinculo, y + 2 - ((u.fx + u.fy) / 2) * rinculo, CATAPULTA.scala, sx > 0);
  } else if (u.tipo === 'arciere') {
    // di fronte guarda in basso a destra, di spalle in alto a sinistra
    const spalle = u.fx + u.fy < -0.01, col = u.va ? stepOf('soldato', u.passo, u.id * 0.37) : u.colpo < 0.45 ? 4 : u.cd < 1 && u.colpo < 4 ? 3 : 2;
    cella(ARCIERE[u.parte], ARCIERE, col, spalle ? 1 : 0, x, y + 3, k, spalle ? sx > 0 : sx < 0);
  } else if (u.tipo === 'fante' && u.morto !== undefined) {
    const da = a.t - u.morto;
    cella(CADUTA[u.parte], CADUTA, da < 0.18 ? 0 : da < 0.42 ? 1 : da < 0.65 ? 2 : 3, u.fx + u.fy < -0.01 ? 1 : 0, x, y + 3, k, sx > 0);
  } else if (u.tipo === 'fante') {
    // di fronte guarda in basso a sinistra, di spalle in alto a sinistra; alterna il fendente e l'affondo
    const spalle = u.fx + u.fy < -0.01, alza = u.cd < 0.4 && u.colpo < 2;
    const mossa = 5 + ((u.colpi + u.id + (alza ? 1 : 0)) % 2) * 3;
    const col = u.va ? Math.floor(u.passo / 0.17 + u.id * 1.37) % 4 : u.colpo < 0.2 ? mossa + 1 : u.colpo < 0.45 ? mossa + 2 : alza ? mossa : 4;
    cella(FANTE[u.parte], FANTE, col, spalle ? 1 : 0, x, y + 3, k, sx > 0);
  } else {
    const nome = 'contadino';
    const f = facing(nome, u.fx, u.fy), step = u.va ? stepOf(nome, u.passo, u.id * 0.37) : 0;
    const img = (step ? assets.get(`${f.sprite}-passo`) : undefined) ?? assets.get(f.sprite) ?? assets.get(nome);
    if (img) {
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      stampa(img, x - w / 2 + ox, y - h + 3 - (step ? 1.4 : 0) + oy, w, h, f.flip);
    }
  }
  ctx.restore();
  // vita di chi è ferito
  if (u.morto === undefined && u.hp < u.max) barra(x, y - (u.tipo === 'catapulta' ? 35 : 27), 12, u.hp / u.max, AOE ? BARRA[u.parte] : u.parte === 'att' ? '#e2482f' : '#4b86ee');
  ctx.globalAlpha = 1;
}

/** I pezzi della pietra che si spacca: schizzano, rimbalzano e restano un poco a terra. */
interface Scheggia { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; a: number; va: number; t: number }
let schegge: Scheggia[] = [];

function spacca(x: number, y: number, z: number): void {
  for (let i = 0; i < 11; i++) {
    const g = Math.random() * Math.PI * 2, v = 14 + Math.random() * 42;
    schegge.push({ x, y, z, vx: Math.cos(g) * v, vy: z ? 12 + Math.abs(Math.sin(g)) * v * 0.5 : Math.sin(g) * v * 0.5, vz: 35 + Math.random() * 75, r: i < 3 ? 2.6 + Math.random() : 1 + Math.random() * 1.2, a: g, va: (Math.random() - 0.5) * 16, t: 2.4 + Math.random() * 1.6 });
  }
}

function muoviSchegge(dt: number): void {
  for (const s of schegge) {
    s.t -= dt;
    s.vz -= 260 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.a += s.va * dt;
    if (s.z > 0) continue;
    s.z = 0;
    s.vz = s.vz < -25 ? -s.vz * 0.35 : 0;
    s.vx *= 0.5;
    s.vy *= 0.5;
    s.va *= s.vz ? 0.5 : 0;
  }
  schegge = schegge.filter(s => s.t > 0);
}

/** Un sasso a spigoli vivi, con la faccia in alto più chiara. */
function sasso(x: number, y: number, r: number, a: number): void {
  const p = [1, 0.8, 1.05, 0.85, 0.95, 0.75].map((k, i) => [x + Math.cos(a + i * 1.047) * r * k, y + Math.sin(a + i * 1.047) * r * k * 0.85]);
  const giro = (q: number[][]) => {
    ctx.beginPath();
    q.forEach(([u, v], i) => (i ? ctx.lineTo(u, v) : ctx.moveTo(u, v)));
    ctx.closePath();
  };
  giro(p);
  ctx.fillStyle = '#6f6960';
  ctx.fill();
  ctx.strokeStyle = '#26221e';
  ctx.lineWidth = Math.min(0.9, r * 0.28);
  ctx.stroke();
  giro(p.map(([u, v]) => [x + (u - x) * 0.55 - r * 0.15, y + (v - y) * 0.5 - r * 0.25]));
  ctx.fillStyle = '#a39b8d';
  ctx.fill();
}

function barra(x: number, y: number, w: number, k: number, colore: string): void {
  ctx.fillStyle = 'rgba(20, 12, 6, .75)';
  ctx.fillRect(x - w / 2 - 0.6, y - 0.6, w + 1.2, 3.2);
  ctx.fillStyle = colore;
  ctx.fillRect(x - w / 2, y, w * Math.max(0, k), 2);
}

function rombo(gx: number, gy: number, n: number): void {
  const t = toWorld(gx, gy);
  ctx.beginPath();
  ctx.moveTo(t.x, t.y);
  ctx.lineTo(t.x + (n * TW) / 2, t.y + (n * TH) / 2);
  ctx.lineTo(t.x, t.y + n * TH);
  ctx.lineTo(t.x - (n * TW) / 2, t.y + (n * TH) / 2);
  ctx.closePath();
}

/** Il tratto di mura subito dopo il cancello nasce dal fianco della torretta: si taglia lungo la linea d'innesto. */
const INNESTO = [[34, 70], [34, -21], [40, -24], [40, -140], [220, -140], [220, 70]];
function innesta(s: Struttura | undefined, f: () => void): () => void {
  if (s?.o.kind !== 'mura') return f;
  const { gx, gy } = s.o, p = [a.strutturaA(gx - 1, gy), a.strutturaA(gx, gy - 1)].find((p, i) => p?.o.kind === 'porta' && !!p.o.flip === !!i);
  if (!p) return f;
  const c = toWorld(p.o.gx + 0.5, p.o.gy + 0.5), gira = p.o.flip ? -1 : 1;
  return () => {
    ctx.save();
    ctx.beginPath();
    for (const [x, y] of INNESTO) ctx.lineTo(c.x + x * gira, c.y + y);
    ctx.clip();
    f();
    ctx.restore();
  };
}

/** Il cancello è più largo della sua tessera: si disegna a strisce, ognuna alla profondità del tratto di mura che copre. */
function portale(s: Struttura, presidio: boolean, cose: { d: number; f: () => void }[]): void {
  const c = toWorld(s.o.gx + 0.5, s.o.gy + 0.5), { cw, ch, ax, ay, scala: k } = PORTA, n = 14, l = cw / n, d0 = depthOf(s.o.gx, s.o.gy, 1), gira = s.o.flip ? -1 : 1;
  if (!PORTA.img.naturalWidth) return;
  const pezzo = (img: HTMLImageElement, sx: number, x: number, w: number) => {
    ctx.save();
    ctx.translate(c.x, c.y - 2);
    ctx.scale(gira * k, k);
    ctx.drawImage(img, sx + x, 0, w, ch, x - ax, -ay, w, ch);
    ctx.restore();
  };
  for (let i = 0; i < n; i++) {
    // un pixel in più a destra: fra una striscia e l'altra non resta la fessura
    const x = i * l, w = Math.min(l + 1, cw - x);
    const dx = (x + l / 2 - ax) * k;
    // il fianco oltre l'innesto sta sotto il muro che ne parte
    cose.push({ d: Math.min(d0 + 0.95, d0 + 0.83 + dx / (TW / 2)), f: () => pezzo(PORTA.img, stadio(s) * cw, x, w) });
  }
  if (presidio) cose.push({ d: d0 + 2.3, f: () => pezzo(PORTA.davanti, stadio(s) * cw, 0, cw) });
}

function disegna(): void {
  const px = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(canvas.clientWidth * px), ch = Math.round(canvas.clientHeight * px);
  if (canvas.width !== cw || canvas.height !== ch) [canvas.width, canvas.height] = [cw, ch];
  if (sporco) ridisegna();
  const z = cam.z * px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#4d6427';
  ctx.fillRect(0, 0, cw, ch);
  ctx.setTransform(z, 0, 0, z, cw / 2 - cam.x * z, ch / 2 - cam.y * z);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(terra, WORLD.x0, WORLD.y0, terra.width / SS, terra.height / SS);

  // la piazza da prendere
  if (a.presa > 0) {
    rombo(C - 2, C - 2, 5);
    ctx.fillStyle = `rgba(226, 72, 47, ${0.15 + 0.35 * (a.presa / PRESA)})`;
    ctx.fill();
  }
  if (sopra && !a.fine) {
    rombo(sopra.s?.o.gx ?? sopra.gx, sopra.s?.o.gy ?? sopra.gy, sopra.s?.o.size ?? 1);
    ctx.strokeStyle = sopra.s ? '#ff5a3c' : '#ffe36a';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const hw = cw / (2 * z) + 60, hh = ch / (2 * z) + 80;
  const cose: { d: number; f: () => void }[] = [];
  const presidiate = new Set(a.unita.filter(u => u.posto !== undefined).map(u => alCancello(u)?.s ?? a.strutturaA(Math.floor(u.x), Math.floor(u.y))));
  for (const { p, s, davanti, crepa, crepaDavanti } of oggetti) {
    if (p.x > cam.x + hw || p.x + p.w < cam.x - hw || p.y > cam.y + hh || p.y + p.h < cam.y - hh) continue;
    if (AOE && s && edificioAoe(ctx, s, vicino, a.t, cose)) continue;
    // le macerie stanno sotto i piedi di chi le attraversa
    const rotta = !!s && s.hp < s.max * 0.55;
    const img = (rotta && crepa) || p.img, riparo = (rotta && crepaDavanti) || davanti;
    cose.push({ d: p.depth - (s?.giu ? 1 : 0), f: innesta(s, () => stampa(img, p.x, p.y, p.w, p.h, !!p.flip)) });
    // il parapetto copre gli arcieri: ne spuntano la testa e l'arco
    if (riparo && presidiate.has(s)) cose.push({ d: p.depth + 0.7, f: () => stampa(riparo, p.x, p.y, p.w, p.h, !!p.flip) });
    // il vento sui teli dei mercati (come in città): corre anche a battaglia ferma
    const vento = s?.o.kind === 'mercato' && !s.giu ? citta.get(`${s.o.sprite}-vento`) : undefined;
    const giro = vento ? ventoMercato(a.model.seed, s!.o.gx, s!.o.gy, performance.now() / 1000) : 0;
    if (vento && giro) {
      const fw = vento.naturalWidth / VENTO.n;
      cose.push({ d: p.depth + 0.01, f: () => ctx.drawImage(vento, giro * fw, 0, fw, vento.naturalHeight, p.x, p.y, p.w, p.h) });
    }
  }
  for (const s of a.strutture) if (s.o.kind === 'porta' && !(AOE && edificioAoe(ctx, s, vicino, a.t, cose))) portale(s, presidiate.has(s), cose);
  for (const u of [...a.unita, ...a.vedette]) {
    const porta = alCancello(u)?.s.o;
    const t = porta ? depthOf(porta.gx, porta.gy, 1) + 2.2 : u.posto !== undefined || u.vedetta ? depthOf(Math.floor(u.x), Math.floor(u.y), 1) + 0.6 : u.x + u.y;
    cose.push({ d: u.morto !== undefined ? t - 0.4 : t, f: () => omino(u) });
  }
  for (const u of [mess?.u, re?.u]) if (u) cose.push({ d: u.x + u.y, f: () => omino(u) });
  cose.sort((p, r) => p.d - r.d);
  for (const c of cose) c.f();

  // ferite delle mura
  for (const s of a.strutture) if (!s.giu && s.hp < s.max) {
    const t = toWorld(s.o.gx + s.o.size / 2, s.o.gy + s.o.size / 2);
    barra(t.x, t.y - (AOE ? (quotaAoe(s, vicino) + 22) : s.o.kind === 'mura' ? 66 : 84), 30, s.hp / s.max, '#f0b840');
  }
  for (const p of a.proiettili) {
    const k = p.t / p.durata, pos = (k: number) => {
      const w = toWorld(p.x0 + (p.x1 - p.x0) * k, p.y0 + (p.y1 - p.y0) * k), d = Math.hypot(p.x1 - p.x0, p.y1 - p.y0);
      return { x: w.x, y: w.y - 12 - (p.z0 + (p.z1 - p.z0) * k) * 32 - Math.sin(k * Math.PI) * d * (p.tipo === 'pietra' ? 15 : 4.5) };
    };
    const o = pos(k), r = pos(Math.max(0, k - 0.06));
    if (p.tipo === 'pietra') {
      if (!(AOE && massoAoe(ctx, o.x, o.y, p.t))) sasso(o.x, o.y, 4.4, p.t * 7);
    } else {
      const l = Math.hypot(o.x - r.x, o.y - r.y) || 1;
      ctx.strokeStyle = '#2a1a0c';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(o.x, o.y);
      ctx.lineTo(o.x - ((o.x - r.x) / l) * 9, o.y - ((o.y - r.y) / l) * 9);
      ctx.stroke();
    }
  }
  for (const s of schegge) {
    ctx.globalAlpha = Math.min(1, s.t * 2);
    sasso(s.x, s.y - s.z, s.r, s.a);
  }
  ctx.globalAlpha = 1;
  for (const s of segni) {
    const t = toWorld(s.gx + 0.5, s.gy + 0.5), r = 8 + (1 - s.t) * 6;
    ctx.globalAlpha = Math.min(1, s.t * 2);
    ctx.strokeStyle = s.attacco ? '#ff3a22' : '#ffe36a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (s.attacco) {
      ctx.moveTo(t.x - r, t.y - 22 - r);
      ctx.lineTo(t.x + r, t.y - 22 + r);
      ctx.moveTo(t.x + r, t.y - 22 - r);
      ctx.lineTo(t.x - r, t.y - 22 + r);
    } else ctx.ellipse(t.x, t.y, r, r / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  effects.draw(ctx);
}

// ---------------------------------------------------------------- pannelli

const scrivi = (el: HTMLElement, html: string) => {
  const h = c64ify(html);
  if (el.dataset.h !== h) {
    el.dataset.h = h;
    el.innerHTML = h;
  }
};

const n = (v: number) => v.toLocaleString('it-IT');
/** A che punto è il palazzo: la piazza da prendere, il bottino sui carri, l'ultima difesa. */
function palazzo(): string {
  if (CAMPALE) {
    const vivi = (p: 'att' | 'dif') => a.unita.filter(u => u.parte === p && u.morto === undefined && !u.rotta && !u.via).length * a.per;
    return `Briganti <b>${vivi('att')}</b> · I tuoi <b>${vivi('dif')}</b>`;
  }
  const k = a.sacco;
  if (!k) return `Piazza <b>${Math.round((a.presa / PRESA) * 100)}%</b>`;
  if (a.vita) return 'Combattono per la vita!';
  const b = a.bottino(), che = k.ondata >= ONDATE.length ? 'tutto preso' : k.attesa > 0 ? `riprende fra ${Math.ceil(k.attesa)} s` : k.tiene ? 'si saccheggia' : 'la piazza è contesa';
  return `Bottino <b>${Math.round(b.parte * 100)}%</b>: ${n(b.scudi)} scudi (${che})`;
}

/** I comandi di chi difende: la schermaglia (che costa all'ultima difesa) e il tutto per tutto. */

/** L'aiuto dei borghi (Assalto.chiediAiuto), sotto il pulsante: chi verrebbe, o a che punto è il messaggero. */
function statoAiuto(): string {
  const s = a.setup.soccorso, k = a.aiuto;
  if (!s) return '';
  if (!k) return a.fine ? 'la battaglia è finita' : a.vita ? 'si combatte per la vita' : a.t ? `${n(s.soldati)} soldati e ${n(s.servi)} servi` : 'a battaglia cominciata';
  return k.stato === 'corre' ? 'il messaggero galoppa...' : k.stato === 'preso' ? 'il messaggero è caduto'
    : k.stato === 'passato' ? `arrivano fra ${Math.max(0, Math.ceil((k.arriva ?? 0) - a.t))} s` : 'sono arrivati';
}
type Soccorso = NonNullable<Setup['soccorso']>;
/** Gli avvisi del messaggero ai borghi, per chi difende e per chi assale (nel duello li vedono tutti e due). */
const AIUTO_DIF: Record<StatoAiuto, (s: Soccorso) => string> = {
  corre: s => `Il messaggero esce al galoppo verso ${s.soldati + s.servi > 0 ? 'i borghi' : (s.amici ?? 'i borghi').replace(/^a /, '')}: se il nemico non lo prende, arriva l'aiuto!`,
  preso: () => 'Hanno preso il messaggero: ai borghi non arriverà nessuna notizia.',
  passato: s => (s.soldati + s.servi > 0 ? `Il messaggero è passato! I borghi arrivano fra ${SOCCORSO.ritardo} secondi.` : 'Il messaggero è passato!'),
  arrivato: s => `Arrivano ${s.amici ? 'gli aiuti' : 'i borghi'}: ${n(s.soldati)} soldati${s.servi ? ` e ${n(s.servi)} servi` : ''} vanno addosso al nemico!`,
};
const AIUTO_ATT: Record<StatoAiuto, (s: Soccorso) => string> = {
  corre: () => 'Un cavaliere esce dalla città al galoppo: va a chiamare aiuto. Fermatelo!',
  preso: () => 'Il messaggero è caduto: dalla campagna non verrà nessuno.',
  passato: () => 'Il messaggero è scappato: presto arriverà gente dai borghi.',
  arrivato: () => 'Arriva gente dai borghi, alle vostre spalle!',
};
/** Fra quante ore di luce arriva chi arriva al secondo `t` di battaglia (RINFORZI), a parole; null: dopo il tramonto. */
function fraOre(t: number): string | null {
  if (t > DURATA) return null;
  const ore = Math.max(0, (t - a.t) / (DURATA / RINFORZI.ore));
  return ore < 0.75 ? 'arrivano a momenti' : `arrivano fra circa ${Math.round(ore) === 1 ? "un'ora" : `${Math.round(ore)} ore`} (${Math.ceil(t - a.t)} s)`;
}
/** quando è stato scritto l'ultimo avviso dei rinforzi: quelli dello stesso momento si mettono in fila */
let avvisoInsieme = -1;
/** Gli avvisi dei soldati delle città vicine (Setup.rinforzi), per chi difende e per chi assale. */
function avvisoRinforzi(stato: StatoAiuto, i: number): string {
  const r = a.setup.rinforzi?.[i], x = a.rinforzi[i];
  if (!r || !x) return '';
  const quando = x.arriva === undefined ? null : fraOre(x.arriva);
  if (!DIFENDO) {
    if (stato === 'arrivato') return `Arrivano ${n(r.soldati)} soldati da ${r.nome}, alle vostre spalle!`;
    return quando ? `Da ${r.nome} marciano ${n(r.soldati)} soldati in aiuto della città: ${quando}.` : '';
  }
  if (stato === 'arrivato') return `Arrivano i soldati di ${r.nome}: ${n(r.soldati)} uomini vanno addosso al nemico!`;
  // al via, coi fuochi: una frase per città, che si mettono in fila dopo "Le torri hanno acceso i fuochi:"
  if (stato === 'corre') return `i soldati di ${r.nome} ${r.km < 1 ? 'sono già qui' : `sono a ${n(Math.round(r.km))} km`}: ${quando ?? 'non arriveranno prima del tramonto'}`;
  return quando ? `Il messaggero corre anche a ${r.nome}, a ${n(r.km)} km: i suoi soldati ${quando}.` : `${r.nome} è a ${n(r.km)} km: i suoi soldati arriverebbero dopo il tramonto.`;
}
/** Com'è andato l'aiuto delle città vicine, per il riepilogo. */
function esitoRinforzi(): string {
  const rr = a.setup.rinforzi ?? [], persi = a.rinforziPersi();
  return rr.map((r, i) => {
    const p = persi.find(x => x.citta === r.citta);
    return p ? `${r.nome}: caduti ${n(p.caduti)} su ${n(p.mandati)}` : `${r.nome}: ${a.rinforzi[i]?.arriva === undefined ? 'nessuno li ha avvisati' : 'non sono arrivati in tempo'}`;
  }).join('; ');
}
/** Com'è andato l'aiuto dei borghi, per il riepilogo. */
function esitoAiuto(): string {
  const k = a.aiuto, s = a.setup.soccorso;
  if (!k || !s) return '';
  if (k.stato === 'preso') return 'il messaggero è stato preso';
  if (k.stato !== 'arrivato') return 'non è arrivato in tempo';
  const p = a.soccorsoPerso();
  return `caduti ${n(p.soldati)} soldati su ${n(s.soldati)} e ${n(p.servi)} servi su ${n(s.servi)}`;
}
/** su chi tirano gli arcieri di chi difende (Assalto.miraDif): i tasti 1-5 */
const MIRE_DIF: { m: MiraDif; nome: string }[] = [
  { m: 'trabucchi', nome: 'Sui trabucchi' },
  { m: 'arcieri', nome: 'Sugli arcieri' },
  { m: 'fanti', nome: 'Sui fanti' },
  { m: 'cavalieri', nome: 'Sui cavalieri' },
  { m: 'vicino', nome: 'Su tutti quelli vicino' },
];
/** Chi assale porta gli arieti e non i trabucchi (certe fazioni)? */
function conArieti(b: Assalto): boolean {
  const loro = b.unita.filter(u => u.parte === 'att' && u.tipo === 'catapulta');
  return loro.some(u => u.ariete) && !loro.some(u => !u.ariete);
}
/** I tasti degli arcieri: contro gli arieti il primo tira su di loro, al posto dei trabucchi che non ci sono. */
const mireDif = (): typeof MIRE_DIF => conArieti(a) ? [{ m: 'arieti', nome: 'Sugli arieti' }, ...MIRE_DIF.slice(1)] : MIRE_DIF;

function comandiDifesa(): string {
  if (USCITE_ON) return comandiSemplici();
  if (CAMPALE) {
    const p = a.postura;
    return `<button data-c="via" class="via" ${uscita?.avanti != null ? 'disabled' : ''}>${inCorso ? 'Pausa' : a.t ? 'Riprendi' : 'Si combatte!'}<small>${uscita?.avanti != null ? 'escono...' : 'spazio'}</small></button><button data-c="veloce">${veloce}x<small>velocità</small></button>`
      + `<button data-c="linea" class="${p === 'linea' ? 'scelto' : ''}">1 Tenete la linea<small>aspettano, gli arcieri tirano</small></button>`
      + `<button data-c="carica" class="${p === 'carica' ? 'scelto via' : ''}">2 Carica!<small>tutti addosso al nemico</small></button>`;
  }
  const k = a.sacco, durante = !!k && !a.vita && !a.fine && k.ondata < ONDATE.length;
  const perche = !durante ? 'solo durante il saccheggio' : a.ricarica > 0 ? `pronti fra ${Math.ceil(a.ricarica)} s` : a.restanti() < a.costoSchermaglia() ? 'non resta nessuno' : `ultima difesa -${a.costoSchermaglia() * a.per}`;
  const tuttiFuori = !!k && !a.vita && !a.fine && a.restanti() > 0;
  // contro un altro signore, prima del via: "Pronti" (quando il suo esercito è arrivato sotto le mura)
  return `<button data-c="via" class="via" ${arrivo ? 'disabled' : ''}>${inCorso ? 'Pausa' : a.t ? 'Riprendi' : FAZ ? 'Si combatte!' : 'Pronti'}<small>${arrivo ? 'arrivano...' : 'spazio'}</small></button>`
    // la schermaglia e l'ultima difesa servono solo quando il nemico ha preso la piazza (il saccheggio)
    + (!k ? '' : `<button data-c="schermaglia" ${a.schermagliaPronta ? '' : 'disabled'}>S Schermaglia: ${SCHERMAGLIA.arcieri * a.per} arcieri e ${SCHERMAGLIA.fanti * a.per} uomini<small>${perche}</small></button>`
    + `<button data-c="vita" class="${tuttiFuori ? 'via' : ''}" ${tuttiFuori ? '' : 'disabled'}>Combatti per la vita<small>${k ? `${a.restanti() * a.per} uomini, furiosi: tutto o niente` : 'quando saccheggiano'}</small></button>`)
    + (a.unita.some(u => u.parte === 'dif' && u.squadrone) ? `<button data-c="cavalleria" class="${a.cavalleria.dif?.fase !== 'pronta' ? 'scelto' : ''}" ${a.squadrone('dif').length && a.cavalleria.dif?.fase === 'pronta' && !a.fine && !a.chiusaDentro('dif') ? '' : 'disabled'}>C Carica cavalleria: ${a.squadrone('dif').length * a.per}<small>${cavallo('dif', false)}</small></button>` : '')
    // l'aiuto dei borghi amici: un messaggero a cavallo, una volta sola
    + (a.setup.soccorso ? `<button data-c="aiuto" class="${a.aiuto ? 'scelto' : ''}" ${a.aiutoPossibile ? '' : 'disabled'}>A Chiedi aiuto ${a.setup.soccorso.amici ?? 'ai borghi'}<small>${statoAiuto()}</small></button>` : '')
    + `<button data-c="resa" ${a.resaPossibile ? '' : 'disabled'}>Resa<small>${a.resa ? 'il nemico ci pensa' : a.resaPossibile ? FAZ?.condizioni ? breveResa(FAZ.condizioni(a)) : 'si ferma tutto' :a.t ? 'rifiutata da poco' : 'a battaglia cominciata'}</small></button>`
    // gli arcieri: su chi tirano, nella seconda riga
    + `<div class="b-mire"><span class="b-gruppo">Arcieri:</span>` + mireDif().map((o, i) => `<button data-c="mira-dif-${o.m}" class="${a.miraDif === o.m ? 'scelto' : ''}">${i + 1} ${o.nome}</button>`).join('') + '</div>';
}

/**
 * La pulsantiera semplice di chi difende (USCITE_ON): solo i reparti, Arcieri, Cavalleria e Fanti. Scelto un reparto, si clicca un
 * nemico (gli va addosso; gli arcieri gli tirano) o un punto (ci va, e la porta gli si apre). Prima del via, anche il via.
 */
function comandiSemplici(): string {
  const tutti: Record<Scelta, [string, Parameters<typeof ritrattoAoe>[0]]> = { arcieri: ['Arcieri', 'arciere'], cavalieri: ['Cavalleria', 'cav-cavaliere'], fanti: ['Fanti', 'fante'], trabucchi: ['Trabucchi', 'trabucco'] };
  const nomi = SCELTE.map(g => [g, ...tutti[g]] as [Scelta, string, Parameters<typeof ritrattoAoe>[0]]);
  // la carica della cavalleria che esce: con la superiorità (USCITE.superiori), il segno sul pulsante
  const carica = DIFENDO && a.t > 0 && a.superiori();
  // chi assale, a saccheggio finito: prendere il feudo o tornare a casa; la ritirata sempre, fuorché durante il saccheggio
  const k = a.sacco, nel = !!k && !a.vita && k.ondata < ONDATE.length, tutto = !!k && !a.vita && k.ondata >= ONDATE.length;
  const fine = DIFENDO || !a.t ? '' : (tutto ? '<button data-c="fortino" class="via">Prendi il feudo<small>tutto o niente: se cedono, è tuo</small></button>' : '')
    + (nel ? '' : `<button data-c="ritirata" class="${tutto ? 'via' : ''}">${tutto ? 'Torna a casa<small>con tutto il bottino</small>' : 'Ritirata!<small>al campo</small>'}</button>`);
  const vivi = (g: Scelta) => a.unita.some(u => u.morto === undefined && !u.via && !u.rotta && repartoDi(u) === g);
  if (esce && !vivi(esce)) esce = null;
  const ordini = ordiniSemplici().map((o, i) => `<button data-c="${o.c}" class="ordine${o.scelto ? ' scelto' : ''}" ${o.ok && !a.fine ? '' : 'disabled'}><span><span class="tasto">${TASTI_ORDINI[i].toUpperCase()}</span> ${o.nome}</span>${disegno(o.d)}</button>`).join('');
  const via = !a.t && !inCorso ? `<button data-c="via" class="via" ${arrivo ? 'disabled' : ''}>${FAZ ? 'Si combatte!' : 'Pronti'}<small>${arrivo ? 'arrivano...' : 'spazio'}</small></button>` : '';
  return `<div class="b-ordini">${ordini}</div><div class="b-reparti">` + via + nomi.filter(([g]) => a.unita.some(u => repartoDi(u) === g)).map(([g, nome, r]) => {
    const img = ritrattoAoe(r);
    const su = carica && g === 'cavalieri' && vivi(g);
    return `<button data-c="esce-${g}" class="reparto${esce === g ? ' scelto' : ''}${su ? ' carica' : ''}" ${vivi(g) && !a.fine ? '' : 'disabled'} ${su ? 'title="Siete più numerosi: chi esce carica"' : ''}>${img ? `<img src="${img}" alt="">` : '<span class="ritratto"></span>'}<span><span class="tasto">${SCELTE.indexOf(g) + 1}</span> ${nome}${su ? '<small>alla carica!</small>' : ''}</span></button>`;
  }).join('') + fine + '</div>';
}

/** I comandi del reparto scelto (sopra la pulsantiera semplice): i fanti allargano la fila o serrano i ranghi; gli arcieri sulle mura, dietro i fanti o ai lati. */
function ordiniSemplici(): { c: string; nome: string; d: string; scelto: boolean; ok: boolean }[] {
  if (!DIFENDO) {
    const sc = a.schema, fan = a.di('fanti').length > 0, libero = a.arcieriLiberi || a.tiroArcieri;
    if (!sc) return [];
    if (esce === 'fanti') return [
      { c: 'form-lunga', nome: 'Allarga la fila', d: 'form-lunga', scelto: sc.formazione === 'lunga', ok: true },
      { c: 'form-compatta', nome: 'Serra i ranghi', d: 'form-compatta', scelto: sc.formazione === 'compatta', ok: true },
    ];
    if (esce === 'arcieri') return [
      { c: 'arc-dietro', nome: 'Dietro i fanti', d: 'arc-dietro', scelto: !libero && sc.arcieri === 'dietro', ok: fan },
      { c: 'arc-avanti', nome: 'Ai lati', d: 'arc-avanti', scelto: !libero && sc.arcieri === 'avanti', ok: fan },
    ];
    return [];
  }
  const fanti = a.uscenti('fanti').length > 0, f = a.formazioneDif ?? 'compatta', s = a.arcieriFuori ?? 'mura';
  if (esce === 'fanti') return [
    { c: 'dif-lunga', nome: 'Allarga la fila', d: 'form-lunga', scelto: f === 'lunga', ok: true },
    { c: 'dif-compatta', nome: 'Serra i ranghi', d: 'form-compatta', scelto: f === 'compatta', ok: true },
  ];
  if (esce === 'arcieri') return [
    ...(a.setup.mura > 0 ? [{ c: 'dif-arc-mura', nome: 'Sulle mura', d: 'dif-arc-mura', scelto: s === 'mura', ok: true }] : []),
    { c: 'dif-arc-dietro', nome: 'Dietro i fanti', d: 'arc-dietro', scelto: s === 'dietro', ok: fanti },
    { c: 'dif-arc-avanti', nome: 'Ai lati', d: 'arc-avanti', scelto: s === 'avanti', ok: fanti },
  ];
  return [];
}

/**
 * I comandi di chi assale: il via,/**
 * I comandi di chi assale: il via, il bersaglio del trabucco, gli schemi di arcieri e fanti. Durante il saccheggio non si
 * torna a casa né si dà fuoco: prima si prende tutto il bottino, poi si sceglie (casa, o prendere il feudo).
 */
function comandiAssalto(inizio: (g: Gruppo) => number): string {
  const sc = a.schema!, k = a.sacco, nel = !!k && !a.vita && k.ondata < ONDATE.length, tutto = !!k && !a.vita && k.ondata >= ONDATE.length;
  /** quanti ne restano del gruppo, la barra, ed è in rotta? */
  const forza = (g: Gruppo) => {
    const tipo = g === 'arcieri' ? 'arciere' : g === 'catapulte' ? 'catapulta' : 'fante', tot = inizio(g);
    const salvi = g === 'catapulte' ? a.di(g).length : a.unita.filter(u => u.parte === 'att' && u.morto === undefined && u.tipo === tipo && !!u.squadrone === (g === 'cavalieri')).length;
    // gli uomini a cavallo sono presi dai fanti: un omino vale a.per uomini
    const cav = inizio('cavalieri') * a.per, base = g === 'arcieri' ? setup.arcieri : g === 'cavalieri' ? cav : setup.soldati - setup.arcieri - cav;
    const uomini = g === 'catapulte' ? salvi : Math.round((base * salvi) / Math.max(1, tot));
    return { uomini, vivi: a.di(g).length, rotta: g !== 'catapulte' && a.unita.some(u => u.parte === 'att' && u.rotta && u.tipo === tipo && !!u.squadrone === (g === 'cavalieri')), barra: `<div class="barra${g === 'catapulte' ? '' : ' morale'}"><i style="width:${tot ? (salvi / tot) * 100 : 0}%"></i></div>` };
  };
  const forze: Record<Reparto, ReturnType<typeof forza>> = { trabucco: forza('catapulte'), arcieri: forza('arcieri'), fanti: forza('fanti'), cavalieri: forza('cavalieri') };
  const ci = (r: Reparto) => (r === 'trabucco' ? setup.catapulte > 0 : r === 'cavalieri' ? inizio('cavalieri') > 0 : inizio(r) > 0);
  const nomi: Record<Reparto, string> = { fanti: 'Soldati', arcieri: 'Arcieri', cavalieri: 'Cavalieri', trabucco: 'Trabucco' };
  const ritratti: Record<Reparto, Parameters<typeof ritrattoAoe>[0]> = { fanti: 'fante', arcieri: 'arciere', cavalieri: 'cav-cavaliere', trabucco: 'trabucco' };
  const bersaglio = a.ordini.catapulte?.s, dove = bersaglio ? (bersaglio.o.kind === 'porta' ? 'la porta' : bersaglio.o.kind === 'torre' ? 'una torre' : bersaglio.o.kind === 'mura' ? 'le mura' : 'una casa') : '';
  if (reparto && !ci(reparto)) reparto = null;
  // i reparti: ritratto, quanti uomini restano, la barra del morale
  const tessera = (r: Reparto, i: number) => {
    const f = forze[r], img = ritrattoAoe(ritratti[r]);
    const stato = f.rotta ? '<em>in rotta!</em>' : r === 'trabucco' ? (mira ? 'scegli il bersaglio' : a.mirino === 'unita' ? 'sugli uomini' : dove ? `contro ${dove}` : 'fermo')
      : a.regista?.attiva && (r === 'arcieri' || r === 'cavalieri') ? statoTabella(r)
      : r === 'cavalieri' ? cavallo('att', false)
      : a.regista?.attiva && r === 'fanti' ? `${sc.formazione === 'lunga' ? 'in linea' : 'ranghi serrati'}, ${sc.fanti === 'carica' ? 'avanti!' : 'fermi'}`
      : r === 'fanti' ? `${sc.formazione === 'lunga' ? 'lunghi' : 'compatti'}, ${{ fermi: 'fermi', carica: 'carica!', arretra: 'arretrano' }[sc.fanti]}`
      : r === 'arcieri' && a.tiroArcieri ? 'sugli arcieri delle mura'
      : { dietro: 'dietro i soldati', avanti: 'ai lati', sinistra: 'a sinistra', destra: 'a destra', assalto: "all'assalto" }[sc.arcieri];
    return `<button data-c="reparto-${r}" class="reparto${reparto === r ? ' scelto' : ''}" ${f.vivi > 0 ? '' : 'disabled'}>`
      + `${img ? `<img src="${img}" alt="">` : '<span class="ritratto"></span>'}<span><span class="tasto">${i + 1}</span> ${nomi[r]}: ${f.uomini}<small>${stato || '&nbsp;'}</small>${f.barra}</span></button>`;
  };
  // gli ordini del reparto scelto, sopra
  const scelto = (c: string) => c.startsWith('mira-') ? (a.regista?.b.e.att.mira[c.startsWith('mira-arc-') ? 'arcieri' : 'cavalieri'] ?? 'auto') === c.slice(9) : c.startsWith('form-') ? sc.formazione === c.slice(5) : c === 'fanti-arretra' ? sc.fanti === 'arretra' : c === 'tiro-arcieri' ? a.tiroArcieri : c.startsWith('arc-') ? !a.tiroArcieri && sc.arcieri === c.slice(4)
    : c === 'cavalleria' ? a.cavalleria.att?.fase !== 'pronta' : c === 'trabucco' ? mira || (a.mirino === 'mura' && !!bersaglio) : c === 'trab-unita' && a.mirino === 'unita';
  const ordini = reparto ? ordiniDi(reparto).map((o, i) => {
    const ok = !a.fine && forze[reparto!].vivi > 0 && (o.c !== 'cavalleria' || a.cavalleria.att?.fase === 'pronta');
    return `<button data-c="${o.c}" class="ordine${scelto(o.c) ? ' scelto' : ''}" ${ok ? '' : 'disabled'}><span><span class="tasto">${TASTI_ORDINI[i].toUpperCase()}</span> ${o.nome}</span>${disegno(o.c)}</button>`;
  }).join('') : '';
  // Attacco!: i soldati alla carica (e, prima del via, la battaglia comincia); lo spazio comincia senza caricare, o ferma
  const attacco = !a.fine && forze.fanti.vivi > 0 && sc.fanti !== 'carica';
  const barra = `<button data-c="attacco" class="via grande${sc.fanti === 'carica' ? ' scelto' : ''}" ${attacco || sc.fanti === 'carica' || !a.t ? '' : 'disabled'}>Attacco!<small>${!a.t ? 'spazio: via' : inCorso ? 'spazio: pausa' : 'in pausa'}</small></button>`
    + REPARTI.map((r, i) => (ci(r) ? tessera(r, i) : '')).join('')
    + (tutto ? '<button data-c="fortino" class="via">Prendi il feudo<small>tutto o niente: se cedono, è tuo</small></button>' : '')
    + (nel ? '' : `<button data-c="ritirata" class="${tutto ? 'via' : ''}">${tutto ? 'Torna a casa<small>con tutto il bottino</small>' : 'Ritirata!<small>al campo</small>'}</button>`)
    + (DUELLO ? (a.t ? `<button data-c="via">${inCorso ? 'Pausa' : 'Riprendi'}<small>per tutti e due</small></button>` : '') : '');
  return `<div class="b-ordini">${ordini}</div><div class="b-reparti">${barra}</div>`;
}

/** A che punto è la carica della cavalleria. */
function cavallo(p: 'att' | 'dif', rotta: boolean): string {
  const c = a.cavalleria[p], fase = c?.fase, altra = a.cavalleria[p === 'att' ? 'dif' : 'att'];
  if (rotta) return 'in rotta!';
  if (fase === 'aggira') return 'aggirano il nemico...';
  // dentro le mura finché la cerchia regge (Assalto.chiusaDentro)
  if (fase === 'pronta' && a.chiusaDentro(p)) return 'dentro le mura';
  if (fase === 'addosso') return a.t - c!.t < CAVALLERIA.slancio ? (c!.intercettata ? 'intercettati!' : c!.tipo === 'laterale' ? 'carica di fianco!' : 'carica di fronte!') : 'nella mischia';
  // la risposta: la cavalleria nemica è partita, fra poco la si carica dritti
  if (altra?.partita !== undefined) {
    const manca = Math.ceil(CAVALLERIA.dopo - (a.t - altra.partita));
    return manca > 0 ? `risposta fra ${manca}"` : 'pronti a rispondere';
  }
  return 'pronti';
}

/** Il computer che difende chiede la resa: chi assale accetta o rifiuta. */
function sceltaResa(): string {
  return '<button data-c="accetta" class="via">Accetta la resa<small>le condizioni le detti tu</small></button><button data-c="rifiuta">Rifiuta<small>si riprende a combattere</small></button>';
}

/** il consigliere di guerra: acceso dall'opzione (nelle prove, salvo ?aiuto=0); il consiglio di adesso e il suo ricordo */
const AIUTO = cfg.prova ? q.get('aiuto') !== '0' : cfg.aiuto ?? true;
let consigliato: Consiglio | null = null, memoria: Memoria = {};
/** detta la battuta d'apertura ("Soldati, pronti ai miei ordini!"): prima di lei il consigliere tace */
/**
 * L'apertura ("Soldati, pronti ai miei ordini!"): detta (o lasciata perdere), e fino a quando (clock) la battaglia aspetta che
 * finisca di dirla: i secondi per prepararsi, il nemico fermo. Ad audio fermo si aspetta poco (ATTESA_APERTURA) e si parte.
 */
let aperto = false, preparo = 0, attesa = -1;
const ATTESA_APERTURA = 0.6;
/** il riquadro scritto del consigliere: spento, per ora parla soltanto (la voce e il lampeggio nella pulsantiera) */
const TESTO_CONSIGLIERE = false;

/**
 * Il riquadro del consigliere: la battuta e il perché. Il consiglio non si esegue da sé: nella pulsantiera lampeggiano il
 * reparto e l'ordine da dare (lampeggia()), e chi gioca li clicca.
 */
function consigliere(): void {
  const el = $('consigliere');
  // con la vignetta aperta si sceglie lì, e finché i tuoi escono dalla porta non c'è niente da ordinare: il consigliere tace
  consigliato = !AIUTO || !$('vignetta').hidden || uscita ? null
    // con la tabella consiglia le sue risposte (regista.ts)
    : a.regista?.attiva && !DIFENDO ? a.regista.consiglio(inCorso)
    : consiglio(a, DIFENDO ? 'difesa' : 'attacco', inCorso, CAMPALE, memoria, SEMPLICE);
  // l'apertura, attaccando o difendendo: appena l'audio va (al primo clic). Se la battaglia è già andata avanti, non si dice più
  // con la vignetta della fazione e il suo messaggero non si combatte ancora: la battuta aspetta il via
  // chi difende la dice al via (Pronti, o la scelta di combattere); chi assale appena aperto il campo
  if (AIUTO && !aperto && $('vignetta').hidden && !mess && !congedo && !arrivo && !uscita && (!DIFENDO || inCorso)) {
    const d = suoni.apri();
    if (d > 0) preparo = clock + d;
    aperto = d > 0 || a.t > 0;
  }
  // la voce: quando gridare la battuta lo decide il banditore (banditore.ts)
  if (aperto) suoni.consigliere(a.regista && !DIFENDO && AIUTO ? a.regista.grido(consigliato?.voce) : consigliato?.voce);
  el.hidden = !consigliato || !TESTO_CONSIGLIERE;
  if (consigliato && TESTO_CONSIGLIERE) scrivi(el, `<span class="chi">Il consigliere di guerra</span><q>${consigliato.testo}</q><small>${consigliato.perche}</small>`);
}

/**
 * I comandi della pulsantiera da far lampeggiare per il consiglio: l'ordine e il reparto che lo dà (se non è già scelto). Il colpo
 * combinato è un clic solo: Attacco! (comando).
 */
function daLampeggiare(k: Consiglio | null): Set<string> {
  const out = new Set<string>();
  if (!k) return out;
  // la pulsantiera semplice: la ritirata fa lampeggiare il reparto (poi si clicca dentro le mura); gli schieramenti il comando, e il reparto se non è scelto
  if (SEMPLICE) {
    const g = k.c.startsWith('ritirata-') ? k.c.slice(9) : k.c.startsWith('esce-') ? null : k.c.startsWith('dif-arc-') || k.c.startsWith('arc-') ? 'arcieri' : k.c.startsWith('dif-') || k.c.startsWith('form-') ? 'fanti' : null;
    if (!k.c.startsWith('ritirata-')) out.add(k.c);
    if (g && (esce !== g || k.c.startsWith('ritirata-'))) out.add(`esce-${g}`);
    return out;
  }
  const cs = k.c === 'attacco-cavalleria' ? ['attacco'] : [k.c];
  for (const c of cs) {
    out.add(c);
    if (DIFENDO) continue;
    const r = REPARTI.find(x => ordiniDi(x).some(o => o.c === c));
    if (r && reparto !== r) out.add(`reparto-${r}`);
  }
  return out;
}

/** Accende il lampeggio sui bottoni del consiglio, a tempo con l'orologio: rifatta la pulsantiera, il ritmo non salta. */
function lampeggia(): void {
  const via = daLampeggiare(consigliato);
  for (const b of $('basso').querySelectorAll<HTMLButtonElement>('button[data-c]')) {
    const si = via.has(b.dataset.c!) && !b.disabled;
    if (si && !b.classList.contains('lampo')) b.style.animationDelay = `-${(performance.now() % 900) / 1000}s`;
    b.classList.toggle('lampo', si);
  }
}

function pannelli(): void {
  if (cfg.prova) $('eserciti').hidden = a.t > 0 || inCorso;
  consigliere();
  const resto = Math.max(0, Math.ceil(DURATA - a.t)), k = a.conti();
  const vel = $('veloce');
  vel.hidden = !!DUELLO;
  scrivi(vel, `${veloce}x Velocità`);
  scrivi($('alto'), `<span>Al tramonto <b>${Math.floor(resto / 60)}:${String(resto % 60).padStart(2, '0')}</b></span><span>${palazzo()}</span>`);
  // le due forze in alto a destra: sopra i nostri, sotto i nemici, coi soldati in piedi adesso
  const dif = { ora: Math.max(0, a.difesa - k.nemici), tutti: a.difesa }, att = { ora: Math.max(0, setup.soldati - k.caduti), tutti: setup.soldati };
  const forza = (x: { ora: number; tutti: number }, colore: string, chi: string) => `<div class="b-forza" title="${chi}"><i style="width:${x.tutti ? (x.ora / x.tutti) * 100 : 0}%;background:${colore}"></i></div><b>${n(x.ora)}</b>`;
  scrivi($('forze'), DIFENDO ? forza(dif, BLU, 'i nostri') + forza(att, ROSSO_, 'i nemici') : forza(att, ROSSO_, 'i nostri') + forza(dif, BLU, 'i nemici'));
  const inizio = (g: Gruppo) => (g === 'catapulte' ? setup.catapulte : a.unita.filter(u => u.parte === 'att' && u.tipo === (g === 'arcieri' ? 'arciere' : 'fante') && !!u.squadrone === (g === 'cavalieri')).length);
  if (DIFENDO) scrivi($('basso'), comandiDifesa());
  else if (a.resa) scrivi($('basso'), sceltaResa());
  else scrivi($('basso'), ASSALTO_ON ? comandiSemplici() : comandiAssalto(inizio));
  lampeggia();
  if (a.resa) scrivi($('avviso'), DIFENDO ? `Hai chiesto la resa: la battaglia si ferma, e il nemico decide.${FAZ?.condizioni ? ` ${testoResa(FAZ.condizioni(a), 'gli assalitori')}` : ''}` : 'Il signore della città chiede la resa! La battaglia si ferma finché non rispondi.');
  else scrivi($('avviso'), attendendo() || avviso || (uscita ? uscita.avanti === null ? 'I tuoi aspettano dietro la porta, i briganti vi sfidano dal prato.' : 'La porta si apre e i tuoi escono a schierarsi: i briganti li aspettano sul prato.' : a.t === 0 && CAMPALE ? 'I tuoi sono schierati davanti alla porta, i briganti escono dal bosco. Tenete la linea e lasciate tirare gli arcieri, o caricate: 1 e 2.' : a.t === 0 && USCITE_ON ? 'Scegli un reparto (1 Arcieri, 2 Cavalleria, 3 Fanti) e clicca un nemico, o un punto dove mandarlo. Spazio: si comincia, e la pausa.'
    : a.t === 0 && ASSALTO_ON ? 'Scegli un reparto (1 Arcieri, 2 Cavalleria, 3 Fanti, 4 Trabucchi) e clicca un nemico, le mura o un punto. Spazio: si comincia, e la pausa.' : a.t === 0 ? DIFENDO ? 'Difendi la città: le mura e la guarnigione fanno da sé. Quando il nemico saccheggia il palazzo puoi mandare fuori i tuoi in schermaglia, a spese dell\'ultima difesa, o uscire tutti a combattere per la vita.' : '' : ''));
}

/** Il rango dopo la battaglia (rangoDopo), come sarebbe nel gioco per un guerriero e per un mercante. */
function ranghiDopo(p: 'att' | 'dif', difesaRiuscita: boolean, perdite: number): string {
  const r = setup.rango[p], dopo = (v: 'guerriero' | 'mercante') => {
    const x = rangoDopo(r, v, difesaRiuscita, perdite);
    return `${nomeRango(x)} (${x.toFixed(1).replace('.', ',')})`;
  };
  return `da ${nomeRango(r)}: guerriero ${dopo('guerriero')}, mercante ${dopo('mercante')}`;
}

const ESITI: Record<string, [string, string]> = {
  bottino: ['Si torna a casa col bottino!', 'Il palazzo è saccheggiato e il feudo resta al suo signore, più povero.'],
  conquista: ['Il feudo è caduto!', 'Gli ultimi difensori hanno ceduto: il tesoro, il grano e metà dei servi sono tuoi, e quel che aveva costruito ti è pagato metà di quanto è costato.'],
  rotta: ["L'assalto è respinto", 'I tuoi uomini sono in rotta: i superstiti tornano al campo.'],
  tramonto: ['È calato il sole', 'La città ha resistito fino a sera: si torna al campo.'],
  ritirata: ['Ritirata!', 'Fai suonare il corno e riporti indietro gli uomini rimasti.'],
  sbaragliati: ['Hai sbaragliato i difensori', 'Chi difendeva la città è fuggito dentro le mura: la campagna è tua.'],
  resa: ['La città si arrende!', 'Prepariamo le condizioni mio Signore!'],
};

const ESITI_DIFESA: Record<string, [string, string]> = {
  bottino: ['Il nemico se ne va col bottino', 'Il palazzo è saccheggiato, ma la città resta tua.'],
  conquista: ['La città è caduta!', 'Gli ultimi difensori hanno ceduto: il feudo passa al nemico.'],
  rotta: ['Il nemico è in rotta!', 'Gli assalitori fuggono verso il loro campo: la città è salva.'],
  tramonto: ['È calato il sole', 'La città ha resistito fino a sera: il nemico torna al campo.'],
  ritirata: ['Il nemico si ritira', 'Suona il corno degli assalitori: se ne vanno a mani vuote.'],
  sbaragliati: ['I tuoi sono sbaragliati', 'Chi era uscito a combattere fugge dentro le mura: il nemico resta padrone del campo.'],
  resa: ['Ti sei arreso', 'Prepariamo le condizioni mio Signore!'],
};

/** Il conto delle distruzioni (Assalto.danni), voce per voce e in tutto. */
function danni(): string {
  const d = a.danni(), r = (x: string, y: string) => `<tr><td>${x}</td><td>${y}</td></tr>`;
  if (!d.length) return r('Da ricostruire', 'niente');
  return d.map(v => r(`${v.voce} (${v.quanti})`, `${n(v.scudi)} scudi`)).join('') + (d.length > 1 ? r('Conto delle distruzioni', `<b>${n(d.reduce((t, v) => t + v.scudi, 0))} scudi</b>`) : '');
}

/** Chi è caduto lasciando il campo (Assalto.sganciati): nella ritirata, staccandosi dal nemico; nella rotta, inseguito. */
function sganciati(): string {
  const n = a.sganciati;
  if (!n) return '';
  if (a.fine === 'rotta') return DIFENDO ? ` Nell'inseguimento ne abbattete altri ${n}.` : ` Inseguiti, ne cadono altri ${n} nella fuga.`;
  return DIFENDO ? ` Mentre si sganciano ne abbattete ${n}.` : ` Sganciarsi dal nemico è costato ${n} uomini.`;
}

/** Gli esiti che sono una vittoria per chi gioca: alla fine il banditore grida "Vittoria!" */
const VITTORIE = { attacco: ['bottino', 'conquista', 'sbaragliati', 'resa'], difesa: ['rotta', 'ritirata', 'tramonto'] };

/** Le condizioni della resa fra signori, finché non si è scelto come si paga. */
let patti: CondizioniGuerra | null = null;

/** La finestra delle condizioni: una sola voce fra quelle che chi paga può permettersi. False: non c'è da scegliere. */
function mostraCondizioni(): boolean {
  if (a.fine !== 'resa' || !cfg.condizioni || a.condizioni) return false;
  patti = cfg.condizioni(a);
  // resta solo una cosa da dare (gli scudi), o non c'è più niente da prendere: nessuna scelta
  if (patti.offerte.length < 2) {
    a.condizioni = patti.offerte[0] ?? { in: 'scudi', qty: 0, valore: 0 };
    return false;
  }
  const [titolo, testo] = (DIFENDO ? ESITI_DIFESA : ESITI).resa, g = patti.giro;
  const giro = [g.scudi ? `${n(g.scudi)} scudi` : '', g.grano ? `${n(g.grano)} misure di grano` : ''].filter(Boolean).join(' e ');
  $('fine').hidden = false;
  scrivi($('fine'), `<div>${cfg.titolo ? `<p class="chi">${cfg.titolo}</p>` : ''}<h1>${titolo}</h1><p>${testo}</p><p>Un altro giro di saccheggio avrebbe fruttato ${giro}: ${DIFENDO ? 'il nemico ne vuole' : 'ne chiediamo'} il valore, ${n(patti.valore)} scudi, in una cosa sola. ${DIFENDO ? 'Con che cosa paghiamo?' : 'Con che cosa ci pagano?'}</p><div class="patti">${patti.offerte.map((o, i) => `<button data-c="patto-${i}">${quantoResa(o.in, o.qty)}</button>`).join('')}</div></div>`);
  return true;
}

/** Il racconto della resa, a condizioni scelte. */
function testoPatti(): string {
  const c = a.condizioni!;
  if (!c.qty) return DIFENDO ? 'In città non c\'è più niente da prendere: il nemico se ne va.' : 'In città non c\'è più niente da prendere: si torna a casa.';
  const solo = patti && patti.offerte.length < 2 ? (DIFENDO ? 'Di servi, soldati e grano non ne abbiamo abbastanza: si paga in scudi. ' : 'Di servi, soldati e grano non ne hanno abbastanza: pagano in scudi. ') : '';
  if (c.in === 'fellone') return `${DIFENDO ? 'Diciamo al nemico' : 'Ci dicono'} dove si nasconde ${DIFENDO ? 'il nostro' : 'il loro'} fellone, e ${DIFENDO ? 'il nemico se ne va' : "l'esercito torna a casa: dall'anno prossimo potrete mandarci i gendarmi"}.`;
  return `${solo}${DIFENDO ? 'Paghiamo' : 'Ci pagano'} ${quantoResa(c.in, c.qty)}, e ${DIFENDO ? 'il nemico se ne va' : "l'esercito torna a casa"}.`;
}

function mostraFine(): void {
  if (mostraCondizioni()) return;
  const k = a.conti(), b = a.preso(), [titolo, testo0] = FAZ?.esito(a) ?? (DIFENDO ? ESITI_DIFESA : ESITI)[a.fine!], testo = (a.condizioni ? testoPatti() : DUELLO && DIFENDO && a.fine === 'resa' ? 'Le condizioni le detta il vincitore: le saprete coi dispacci.' : testo0) + sganciati(), r = (x: string, y: string | number) => `<tr><td>${x}</td><td>${y}</td></tr>`;
  $('fine').hidden = false;
  if (!FAZ && VITTORIE[DIFENDO ? 'difesa' : 'attacco'].includes(a.fine!)) suoni.grida('t-vittoria');
  scrivi($('fine'), `<div>${cfg.titolo ? `<p class="chi">${cfg.titolo}</p>` : ''}<h1>${titolo}</h1><p>${testo}</p><table>${a.fine === 'conquista' || CAMPALE ? '' : r('Bottino', b.parte ? `${n(b.scudi)} scudi e ${n(b.grano)} di grano` : 'niente')}${a.condizioni?.qty ? r('Condizioni della resa', quantoResa(a.condizioni.in, a.condizioni.qty)) : ''}${r(CAMPALE ? 'Briganti caduti' : DIFENDO ? 'Assalitori caduti' : 'Soldati perduti', `${k.caduti} su ${setup.soldati}`)}${r(CAMPALE ? 'Dei tuoi caduti' : 'Difensori caduti', `${k.nemici} su ${a.difesa}`)}${CAMPALE ? '' : `${DIFENDO ? r('Schermaglie', a.schermaglie) : ''}${a.aiuto && (setup.soccorso?.soldati ?? 0) + (setup.soccorso?.servi ?? 0) > 0 ? r('Aiuto dei borghi', esitoAiuto()) : ''}${setup.rinforzi?.length && !setup.tabella ? r('Aiuto delle città', esitoRinforzi()) : ''}${r('Mura, torri e porte abbattute', k.brecce)}${r('Case e botteghe bruciate', k.case)}${danni()}`}${a.rifiuti ? r('Rese rifiutate', a.rifiuti) : ''}${r('Durata', `${Math.round(a.t)} secondi`)}${cfg.prova ? `${r('Rango degli assalitori, poi', ranghiDopo('att', false, k.caduti / setup.soldati))}${r('Rango dei difensori, poi', ranghiDopo('dif', !a.vinta, k.nemici / Math.max(1, a.difesa)))}${r('Vittoria con le regole di oggi', `${Math.round(probabilitaRegole(setup) * 100)} su 100`)}` : ''}</table>${cfg.prova ? '<button data-c="rivincita" class="via">Riprova</button>' : '<button data-c="chiudi" class="via">Prosegui</button>'}</div>`);
}

// ---------------------------------------------------------------- comandi

/** Nel duello questi comandi restano qui: scelgono che cosa mostrare, non muovono nessuno. Gli altri vanno all'altro PC. */
const DI_QUI = (c: string) => c.startsWith('reparto-') || c.startsWith('patto-') || c === 'trabucco' || c === 'chiudi';

/** Gli ordini del duello appena eseguiti, di tutti e due: quel che va detto a chi gioca. */
function eco(parte: 'att' | 'dif', c: string, ok: boolean): void {
  const mio = (parte === 'dif') === DIFENDO;
  const detto = c === 'via' && a.t > 1 ? (inCorso ? 'Si riprende a combattere.' : mio ? 'Pausa, per tutti e due.' : "L'avversario ha chiesto una pausa.")
    : c === 'rifiuta' && DIFENDO ? 'Il nemico rifiuta la resa: si combatte fino in fondo!'
    : c === 'fuoco' && DIFENDO ? 'Il nemico dà fuoco alla città!'
    : mio && !ok && c === 'cavalleria' ? (inCorso ? 'Nessun nemico a portata della cavalleria: dietro le mura non si arriva.' : 'La cavalleria carica solo a battaglia cominciata.')
    : mio && !ok && c.startsWith('bersaglio-') ? 'Troppo lontano: i trabucchi non entrano in città.' : '';
  if (!detto) return;
  avviso = detto;
  scade = clock + 5;
}

/** Nel duello, quel che si legge in alto quando non si combatte: chi si aspetta, e perché. */
function attendendo(): string {
  if (!DUELLO || a.fine) return '';
  if (DUELLO.diverse !== null) return 'Le due battaglie non coincidono più: quello che vedete non è quello che vede l\'altro. Meglio ricominciare.';
  if (!DUELLO.arrivato) return "L'altro signore non è ancora sceso in campo: si comincia quando arriva.";
  if (DUELLO.aspetta > 0.7) return "Aspettiamo l'altro signore: la sua linea tace...";
  if (DUELLO.iniziata) return '';
  return DUELLO.pronti[DIFENDO ? 'dif' : 'att'] ? "Siete pronto. Si comincia quando lo è anche l'altro." : DUELLO.pronti[DIFENDO ? 'att' : 'dif'] ? `L'altro è pronto e vi aspetta: ${DIFENDO ? 'premete Pronti' : 'premete lo spazio, o subito Attacco'}.` : '';
}

function comando(c: string): void {
  if (DUELLO && !DI_QUI(c)) {
    if (c === 'attacco' && consigliato?.c === 'attacco-cavalleria') c = 'attacco-cavalleria';
    if (c === 'trab-unita') mira = false;
    // durante il saccheggio non si torna indietro (come sotto)
    if (c === 'ritirata' && a.sacco && !a.vita && a.sacco.ondata < ONDATE.length) return;
    return DUELLO.ordina(c);
  }
  if (c === 'via') {
    // con la vignetta aperta si sceglie lì (anche la battaglia): lo spazio non fa partire niente
    if (!$('vignetta').hidden || mess || congedo || arrivo) return;
    // in campo aperto i tuoi escono dalla porta, e si combatte quando sono schierati
    if (uscita) return marcia();
    inCorso = !inCorso && !a.fine;
    if (inCorso && a.t === 0) {
      suoni.corno();
      cfg.inizio?.();
    }
    if (inCorso && !DIFENDO) a.assaltoGenerale();
  }
  else if (c === 'schermaglia') a.schermaglia();
  else if (c === 'aiuto' && DIFENDO && !a.chiediAiuto() && a.setup.soccorso && !a.aiuto && !a.t) {
    avviso = "L'aiuto ai borghi si chiede a battaglia cominciata.";
    scade = clock + 4;
  }
  else if (c.startsWith('esce-') && SEMPLICE && !a.fine) {
    const g = c.slice(5) as Scelta;
    esce = esce === g ? null : g;
    if (esce) {
      avviso = DIFENDO ? (esce === 'arcieri' ? 'Clicca un nemico: gli arcieri tirano su di lui.' : 'Clicca un nemico per attaccarlo, o un punto per andarci: la porta si apre da sé.')
        : esce === 'trabucchi' ? 'Clicca le mura, una torre, la porta o una casa: i trabucchi tirano lì. Su un nemico, tirano agli uomini.'
        : esce === 'arcieri' ? 'Clicca un nemico (anche sui merli): gli arcieri tirano su di lui. O un punto, e ci vanno.'
        : 'Clicca un nemico per attaccarlo, le mura o la porta per abbatterle, o un punto per andarci.';
      scade = clock + 5;
    }
  }
  else if ((c === 'dif-lunga' || c === 'dif-compatta') && USCITE_ON) a.formazioneFanti(c === 'dif-lunga' ? 'lunga' : 'compatta');
  else if (c.startsWith('dif-arc-') && USCITE_ON) a.arcieriSchema(c.slice(8) as 'mura' | 'dietro' | 'avanti');
  else if (c.startsWith('mira-dif-') && DIFENDO && !CAMPALE && !a.fine) a.miraDif = c.slice(9) as MiraDif;
  else if (c === 'cavalleria' && a.cavalleria[DIFENDO ? 'dif' : 'att']?.fase === 'pronta' && !(inCorso && a.caricaCavalleria(DIFENDO ? 'dif' : 'att'))) {
    avviso = inCorso ? 'Nessun nemico a portata della cavalleria: dietro le mura non si arriva.' : 'La cavalleria carica solo a battaglia cominciata.';
    scade = clock + 4;
  }
  else if (c === 'fuoco' && cfg.fuoco && !DIFENDO && !a.fine && !a.setup.incendio) {
    a.setup.incendio = true;
    avviso = "Fuoco alla città! Chi entra brucia le case: è guerra di distruzione, e se vinci il tuo esercito resta all'assedio.";
    scade = clock + 6;
  }
  else if (c === 'linea' || c === 'carica') a.posta(c);
  else if (c === 'trabucco' && !a.fine && a.di('catapulte').length) {
    mira = !mira;
    if (!DUELLO) a.mirino = 'mura';
    if (mira) {
      avviso = 'Clicca le mura, una torre, la porta o una casa: il trabucco tira lì.';
      scade = clock + 6;
    }
  }
  else if (c.startsWith('reparto-')) {
    const r = c.slice(8) as Reparto;
    reparto = reparto === r && r !== 'trabucco' ? null : r;
    mira = false;
  }
  else if (c.startsWith('mira-') && a.regista?.attiva) {
    const r = c.startsWith('mira-arc-') ? 'arcieri' : 'cavalieri', su = c.slice(9) as RepartoTabella | 'auto';
    const lanciata = r === 'cavalieri' && !!a.regista.b.e.att.cavalleria;
    a.regista.mira(r, su === 'auto' ? null : su);
    if (lanciata) {
      avviso = `I cavalieri si ritirano e si riformano: ${TABELLA.cavalleria.cambio} secondi senza colpire.`;
      scade = clock + 4;
    }
  }
  else if (c === 'tiro-arcieri' && !a.fine && ASSEDIO()) a.controArcieri(!a.tiroArcieri);
  else if (c.startsWith('arc-')) a.schemaArcieri(c.slice(4) as SchemaArcieri);
  else if (c.startsWith('form-')) a.schemaFormazione(c.slice(5) as Formazione);
  else if (c === 'trab-unita' && !a.fine && a.di('catapulte').length) {
    mira = false;
    a.puntaTrabucco('unita' satisfies Mirino);
    if (!a.t && !inCorso) comando('via');
  }
  // se il consigliere dice "fanti e cavalieri insieme", Attacco! manda anche la cavalleria, nello stesso istante: il colpo
  // combinato con due ordini separati arriva tardi (tools/taratura/voce.run.ts)
  else if (c === 'attacco' && !DIFENDO && consigliato?.c === 'attacco-cavalleria') comando('attacco-cavalleria');
  else if (c === 'attacco') {
    if (!$('vignetta').hidden || a.fine) return;
    if (!a.t && !inCorso) comando('via');
    a.schemaFanti('carica');
  }
  // fanti e cavalleria all'attacco nello stesso istante
  else if (c === 'attacco-cavalleria') {
    consigliato = null;
    comando('attacco');
    if (a.cavalleria.att?.fase === 'pronta') comando('cavalleria');
  }
  else if (c === 'fanti-carica' || c === 'fanti-arretra') a.schemaFanti(c === 'fanti-carica' ? 'carica' : 'arretra');
  else if (c === 'vita') a.combatti();
  else if (c === 'ruolo') {
    if (!cfg.prova) return;
    q.set('ruolo', DIFENDO ? 'attacco' : 'difesa');
    location.search = String(q);
  }
  else if (c === 'veloce') veloce = veloce === 1 ? 2 : veloce === 2 ? 0.5 : 1;
  // durante il saccheggio non si torna indietro: prima tutto il bottino
  else if (c === 'ritirata' && !(a.schema && a.sacco && !a.vita && a.sacco.ondata < ONDATE.length)) a.ritirata();
  else if (c === 'fortino') a.combatti(true);
  else if (c === 'resa' && inCorso && a.chiediResa()) pensa = 0;
  else if (c === 'accetta' || c === 'rifiuta') {
    a.rispondiResa(c === 'accetta');
    if (c === 'rifiuta') {
      avviso = "Hai rifiutato la resa: all'assalto!";
      scade = clock + 5;
    }
  }
  else if (c.startsWith('patto-') && patti && !a.condizioni) {
    a.condizioni = patti.offerte[Number(c.slice(6))] ?? null;
    mostraFine();
  }
  else if (c === 'rivincita') ricomincia();
  else if (c === 'chiudi' && a.fine && !(a.fine === 'resa' && cfg.condizioni && !a.condizioni)) chiudi();
}

function ricomincia(): void {
  a = nuovo({ ...setup, seme: Math.floor(Math.random() * 1e6) });
  memoria = {};
  aperto = false;
  preparo = 0;
  attesa = -1;
  mira = false;
  reparto = 'arcieri';
  effects.reset();
  suoni.azzera();
  schegge = [];
  segni = [];
  mess = null;
  re = null;
  congedo = null;
  inCorso = false;
  sporco = true;
  avviso = '';
  $('fine').hidden = true;
  avvio();
}

/**
 * L'inizio di una battaglia in cui difendi: l'esercito nemico sbuca da fuori marciando e si ferma dove si schiera, mentre il
 * consigliere annuncia la visita (la fazione, il cui messaggero cavalca avanti ed entra in città dalle porte) o i nemici alla porta
 * (un altro signore). Poi la vignetta della fazione (quando il messaggero aspetta in città e il loro re è uscito dalle file), o
 * il pulsante Pronti.
 */
function avvio(): void {
  // nel duello nessuno marcia prima del via: il campo resta identico sui due PC
  if (DUELLO) return;
  arrivo = null;
  uscita = CAMPALE && DIFENDO && !q.get('auto') ? raduna() : null;
  marciaSuona = !!cfg.arrivoMuto;
  re = null;
  annuncio = cfg.arrivoMuto ? null : FAZ?.messaggero ? 'visite' : DIFENDO && !CAMPALE ? 'nemici' : null;
  const marciano = DIFENDO && !CAMPALE && !q.get('auto');
  if (FAZ?.messaggero) mandaMessaggero(marciano);
  if (marciano) {
    const da = new Map<Unita, [number, number, number, number, number, number]>();
    for (const u of a.unita) if (u.parte === 'att') {
      const [vx, vy] = versore(u.x - C - 0.5, u.y - C - 0.5);
      da.set(u, [u.x + vx * ARRIVO.tessere, u.y + vy * ARRIVO.tessere, u.x, u.y, u.fx, u.fy]);
    }
    arrivo = { t: 0, da };
    muoviArrivo(0);
  }
  schierati();
}

/** Tutti al loro posto (l'esercito, il messaggero, il re)? Allora la vignetta. */
function schierati(): void {
  if (!arrivo && !mess?.entra && !re?.meta) vignetta();
}

/** L'arrivo del nemico: da quante tessere più in là, e a che passo (tessere al secondo). */
const ARRIVO = { tessere: 9, passo: 1.5 };
let arrivo: { t: number; da: Map<Unita, [number, number, number, number, number, number]> } | null = null;
/** la battuta dell'arrivo ancora da dire ('visite' o 'nemici'), e se la marcia dell'arrivo suona già */
let annuncio: string | null = null, marciaSuona = false;

function muoviArrivo(dt: number): void {
  if (!arrivo) return;
  const dura = ARRIVO.tessere / ARRIVO.passo;
  if (!marciaSuona) marciaSuona = suoni.marcia(dura - arrivo.t + 0.8);
  arrivo.t += dt;
  const k = Math.min(1, arrivo.t / dura);
  for (const [u, [x0, y0, x1, y1, fx, fy]] of arrivo.da) {
    u.x = x0 + (x1 - x0) * k;
    u.y = y0 + (y1 - y0) * k;
    u.va = k < 1;
    [u.fx, u.fy] = k < 1 ? versore(x1 - x0, y1 - y0) : [fx, fy];
    u.passo += ARRIVO.passo * dt;
  }
  if (k >= 1) {
    arrivo = null;
    schierati();
  }
}

/**
 * In campo aperto (i briganti): i tuoi aspettano in colonna dentro le mura, dietro la porta, e i briganti fuori, rivolti alla città.
 * Scelto di combattere, le porte si aprono e la colonna esce marciando (il suono della marcia c'è coi soldati, non coi soli
 * servi); ognuno va al suo posto nella schiera (Unita.linea), con le spalle alla città, e allora la battaglia comincia. La
 * simulazione sta ferma fino ad allora e ritrova tutti dove li aveva messi. Se si paga il riscatto non esce nessuno.
 */
const USCITA = { passo: 2, passoFila: 0.5, affianco: 0.22, dallaPorta: 1.4 };
/** `avanti`: le tessere percorse dalla colonna (null: aspetta la scelta); `da`: il posto di ognuno lungo la strada; `porte`: il centro delle porte da passare */
interface Uscita { strada: [number, number][]; fila: { u: Unita; da: number; lato: number; meta: [number, number] }[]; porte: { x: number; y: number }[]; avanti: number | null; suona: boolean }
let uscita: Uscita | null = null;

/** Il punto a `d` tessere dall'inizio della strada, e la direzione lì. */
function lungo(strada: [number, number][], d: number): { p: [number, number]; v: number[] } {
  let i = 0, resto = Math.max(0, d);
  for (; ; i++) {
    const [x0, y0] = strada[i], [x1, y1] = strada[i + 1], l = Math.hypot(x1 - x0, y1 - y0);
    if (resto <= l || i === strada.length - 2) {
      const v = versore(x1 - x0, y1 - y0), k = Math.min(resto, l);
      return { p: [x0 + v[0] * k, y0 + v[1] * k], v };
    }
    resto -= l;
  }
}
const lunghezza = (strada: [number, number][]) => strada.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - strada[i][0], p[1] - strada[i][1]), 0);

/** Mette i tuoi in colonna per due dalla porta verso la piazza; null se non c'è strada per uscire (allora restano già schierati). */
function raduna(): Uscita | null {
  const miei = a.unita.filter(u => u.parte === 'dif' && u.linea);
  if (!miei.length) return null;
  // dalla piazza davanti al palazzo fin subito fuori dalla porta, davanti al mezzo della schiera
  const cx = miei.reduce((t, u) => t + u.linea![0], 0) / miei.length, y1 = Math.min(...miei.map(u => u.linea![1]));
  const porta = a.strutture.filter(s => s.o.kind === 'porta' && !s.giu && s.giro >= 0).sort((p, r) => Math.hypot(p.o.gx - cx, p.o.gy - y1) - Math.hypot(r.o.gx - cx, r.o.gy - y1))[0];
  const fine: [number, number] = porta ? [porta.o.gx + 0.5, porta.o.gy + 1.5] : [ROAD_X + 0.5, Math.floor(y1) + 0.5];
  // la strada maestra, dritta: si risale dalla porta verso la piazza finché è libera (le porte della cerchia interna si passano)
  const strada: [number, number][] = [fine];
  for (let gy = Math.floor(fine[1]) - 1; gy >= C && strada.length < 9; gy--) {
    if (a.strutturaA(Math.floor(fine[0]), gy)?.o.kind !== 'porta' && !a.percorribile(fine[0], gy)) break;
    strada.unshift([fine[0], gy + 0.5]);
  }
  if (strada.length < 4) return null;
  const tutta = lunghezza(strada), nellaPorta = (p: [number, number]) => a.strutturaA(Math.floor(p[0]), Math.floor(p[1]))?.o.kind === 'porta';
  const porte = strada.filter(nellaPorta).map(([x, y]) => ({ x, y }));
  // in testa chi va più lontano (la prima fila, e le ali), così nessuno attraversa chi è già al suo posto
  const ordine = [...miei].sort((u, v) => Math.round((v.linea![1] - u.linea![1]) * 10) || Math.abs(v.linea![0] - fine[0]) - Math.abs(u.linea![0] - fine[0]));
  // i posti, dalla testa in giù, saltando la soglia delle porte; se la colonna è più lunga della strada, si stringe
  const posti = (passo: number) => {
    const out: number[] = [];
    for (let d = tutta - 1 - USCITA.dallaPorta; d >= 0 && out.length < Math.ceil(ordine.length / 2); d -= passo)
      if (!porte.some(p => { const [x, y] = lungo(strada, d).p; return Math.hypot(x - p.x, y - p.y) < 0.8; })) out.push(d);
    return out;
  };
  let passo = USCITA.passoFila, coppie = posti(passo);
  while (coppie.length < Math.ceil(ordine.length / 2) && passo > 0.05) coppie = posti((passo *= 0.85));
  const fila = ordine.map((u, i) => ({ u, da: coppie[Math.min(coppie.length - 1, Math.floor(i / 2))] ?? 0, lato: i % 2 ? 1 : -1, meta: u.linea! }));
  const x: Uscita = { strada, fila, porte, avanti: null, suona: false };
  disponi(x, 0);
  return x;
}

/** Ognuno al suo punto dopo `avanti` tessere: in colonna lungo la strada, poi dritto al suo posto nella schiera. True se ci sono tutti. */
function disponi(x: Uscita, avanti: number): boolean {
  const tutta = lunghezza(x.strada), lato = (d: number, l: number): { p: [number, number]; v: number[] } => {
    const { p, v } = lungo(x.strada, d);
    return { p: [p[0] - v[1] * l * USCITA.affianco, p[1] + v[0] * l * USCITA.affianco], v };
  };
  let tutti = true;
  for (const { u, da, lato: l, meta } of x.fila) {
    const d = da + avanti, prima = [u.x, u.y];
    if (d <= tutta) {
      const { p, v } = lato(d, l);
      [u.x, u.y] = p;
      [u.fx, u.fy] = v;
      u.va = avanti > 0;
    } else {
      const { p } = lato(tutta, l), via = Math.hypot(meta[0] - p[0], meta[1] - p[1]), k = Math.min(1, (d - tutta) / Math.max(0.01, via));
      [u.x, u.y] = k < 1 ? [p[0] + (meta[0] - p[0]) * k, p[1] + (meta[1] - p[1]) * k] : meta;
      [u.fx, u.fy] = k < 1 ? versore(meta[0] - p[0], meta[1] - p[1]) : [0, 1];
      u.va = k < 1;
    }
    if (u.va) u.passo += Math.min(0.5, Math.hypot(u.x - prima[0], u.y - prima[1]));
    tutti &&= d > tutta && !u.va;
  }
  return tutti;
}

/** Si combatte: la porta si apre, e la colonna parte appena la grata è su. */
function marcia(): void {
  if (uscita) uscita.avanti ??= 0;
}

function muoviUscita(dt: number): void {
  const x = uscita;
  if (!x || x.avanti === null) return;
  if (!x.porte.every(p => passa(p.x, p.y))) return;
  if (!x.suona && a.setup.difensori > 0) {
    const tutta = lunghezza(x.strada), resta = Math.max(...x.fila.map(f => tutta - f.da + Math.hypot(f.meta[0] - x.strada[x.strada.length - 1][0], f.meta[1] - x.strada[x.strada.length - 1][1]))) - x.avanti;
    x.suona = suoni.marcia(resta / USCITA.passo + 0.6);
  }
  x.avanti += USCITA.passo * dt;
  if (!disponi(x, x.avanti)) return;
  uscita = null;
  comando('via');
}

/**
 * Con le fazioni, prima della battaglia la loro vignetta con le scelte, a destra del campo già schierato: se si combatte si
 * parte subito. Nel gioco (FAZ.gioco) le altre scelte chiudono il campo, e le conta il gioco.
 */
function vignetta(): void {
  if (!cfg.prova && !FAZ?.gioco) return;
  FAZ?.avvia(a, $('vignetta'), {
    // scelto: il messaggero torna al suo esercito; se si combatte la battaglia parte quando è arrivato, se no l'esercito se ne va
    via: () => congeda(false, () => comando('via')),
    chiudi: () => congeda(true, () => chiudi()),
    rifai: x => {
      Object.assign(setup, x);
      ricomincia();
    },
    esito: (titolo, testo) => congeda(true, () => {
      $('fine').hidden = false;
      scrivi($('fine'), `<div><h1>${titolo}</h1><p>${testo}</p><button data-c="rivincita" class="via">Riprova</button></div>`);
    }),
  });
}

// ---------------------------------------------------------------- il messaggero e le porte

/**
 * Le porte che si aprono a chi ci passa senza combattere (il messaggero; domani chi esce dalla città): la grata sale quando uno
 * dei `passanti` è a meno di CANCELLO.vicino tessere dalla porta, e riscende quando s'è allontanato (Struttura.aperta, disegnata
 * da edifici-aoe.ts). Le porte abbattute restano come sono.
 */
const CANCELLO = { vicino: 2.6, secondi: 1.2 };
function cancelli(dt: number, passanti: { x: number; y: number }[]): void {
  for (const s of a.strutture) {
    if (s.o.kind !== 'porta' || s.giu) continue;
    const vuole = passanti.some(p => Math.hypot(p.x - s.o.gx - 0.5, p.y - s.o.gy - 0.5) < CANCELLO.vicino) ? 1 : 0, ora = s.aperta ?? 0;
    s.aperta = Math.max(0, Math.min(1, ora + Math.sign(vuole - ora) * (dt / CANCELLO.secondi)));
  }
}
/** Si può passare dalla tessera (gx, gy)? Sì, se non è una porta chiusa o se la sua grata è su (quasi) del tutto. */
const passa = (gx: number, gy: number) => {
  const s = a.strutturaA(Math.floor(gx), Math.floor(gy));
  return !s || s.o.kind !== 'porta' || s.giu || (s.aperta ?? 0) >= 0.9;
};

/**
 * Il messaggero della fazione: un loro cavaliere cavalca avanti all'esercito che arriva, entra in città per le porte (che gli si
 * aprono) e aspetta la risposta vicino ai tuoi soldati; allora il tuo re esce dal palazzo e gli si ferma davanti, e la vignetta
 * offre le scelte. Scelto, il re rientra nel palazzo e il messaggero torna dal suo esercito per le porte: con le monete che
 * luccicano se si è pagato. Disegnati come unità della battaglia, ma fuori da essa (Assalto non li conosce).
 */
/** `entra`: sta ancora cavalcando verso la città; `parte`: scelto altro che la battaglia, arrivato marcia via coi suoi; `poi`: quel che segue, finché torna */
interface Messaggero { u: Unita; strada: [number, number][]; entra: boolean; paga: boolean; parte: boolean; poi?: () => void; monete: number }
let mess: Messaggero | null = null;
/** il tuo re, e dove sta andando (null: è fermo davanti al messaggero); `via`: arrivato, sparisce nel palazzo */
let re: { u: Unita; meta: [number, number] | null; via: boolean } | null = null;
/** l'esercito della fazione che se ne va, fin quando (clock), e poi */
let congedo: { fino: number; poi: () => void } | null = null;
/** il passo del messaggero (tessere al secondo), ogni quanto luccica una moneta, quante tessere sotto il palazzo aspetta */
const MESSAGGERO = { trotto: 2.6, monete: 0.12, piazza: 1.6 };
/** quante tessere davanti alla prima fila della sua schiera torna il messaggero */
const FRONTE = 1.3;
/** il passo del re, a quante tessere dal messaggero (verso il palazzo) esce, e a quante gli si ferma davanti */
const RE = { passo: 1.1, esce: 2.2, davanti: 1 };
const CONGEDO = { secondi: 6, passo: 1.4 };
const versore = (x: number, y: number) => {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};
/** Un personaggio fuori dalla battaglia (il messaggero, il re) della `parte`, in (x, y) rivolto verso (fx, fy). */
const comparsa = (id: number, parte: Unita['parte'], aspetto: string, cavallo: boolean, [x, y]: [number, number], [fx, fy]: number[]): Unita => ({
  id, parte, tipo: 'fante', x, y, dx: fx, dy: fy, hp: 1, max: 1, cd: 9, colpo: 99, colpi: 0, moto: false, passo: 0, ozio: 0, cavallo, aspetto, fx, fy, va: false, vx: 0, vy: 0,
});

/**
 * La schiera della fazione, da dove sono ora i suoi: il punto FRONTE tessere davanti alla prima fila, verso la città, dove torna
 * il messaggero.
 */
function schiera(): { fronte: [number, number] } {
  const p = a.unita.filter(u => u.parte === 'att' && u.morto === undefined && !u.via).map(u => [u.x, u.y] as [number, number]);
  const n = Math.max(1, p.length), tx = p.reduce((t, q) => t + q[0], 0) / n, ty = p.reduce((t, q) => t + q[1], 0) / n;
  const [vx, vy] = versore(C + 0.5 - tx, C + 0.5 - ty);
  // davanti alla prima fila, non in mezzo alla schiera
  const davanti = Math.max(0, ...p.map(q => (q[0] - tx) * vx + (q[1] - ty) * vy)) + FRONTE;
  return { fronte: [tx + vx * davanti, ty + vy * davanti] };
}

/**
 * Il messaggero: aspetterà nella piazza davanti al palazzo. `entra`: parte con l'esercito che arriva da lontano e ci cavalca per
 * le porte; se no (?auto=1) è già lì, e il re già davanti a lui.
 */
function mandaMessaggero(entra: boolean): void {
  const miei = a.unita.filter(u => u.parte === 'dif' && u.morto === undefined);
  // nella piazza davanti al palazzo, dalla parte del nemico (più in basso), in una tessera libera dove non c'è nessuno dei tuoi
  const [cx, cy] = [C + 0.5, C + MESSAGGERO.piazza];
  let posto: [number, number] = [cx, cy], bd = Infinity;
  // che si veda: nessuna casa subito davanti a lui, né mura a due tessere (alte: con due cerchie, aspetta fuori da quella interna)
  const coperto = (gx: number, gy: number) => [[1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [2, 1], [1, 2], [2, 2]].some(([dx, dy]) => {
    const s = a.strutturaA(gx + dx, gy + dy);
    return !!s && !s.giu && (s.forte || (dx < 2 && dy < 2));
  });
  for (let gx = Math.floor(cx) - 4; gx <= cx + 4; gx++) for (let gy = Math.floor(cy) - 3; gy <= cy + 5; gy++) {
    if (!a.percorribile(gx, gy) || coperto(gx, gy) || miei.some(u => Math.hypot(u.x - gx - 0.5, u.y - gy - 0.5) < 0.9)) continue;
    const d = Math.hypot(gx + 0.5 - cx, gy + 0.5 - cy);
    if (d < bd) [posto, bd] = [[gx + 0.5, gy + 0.5], d];
  }
  const cavaliere = a.unita.find(u => u.parte === 'att' && u.cavallo && u.tipo === 'fante');
  const aspetto = cavaliere?.aspetto ?? 'cav-cavaliere';
  // rivolto al palazzo, dove aspetta la risposta
  const palazzo = versore(C + 0.5 - posto[0], C + 0.5 - posto[1]);
  if (!entra) {
    mess = { u: comparsa(9973, 'att', aspetto, true, posto, palazzo), strada: [], entra: false, paga: false, parte: false, monete: 0 };
    const { davanti } = reggia(mess.u);
    re = { u: comparsa(9974, 'dif', 're', false, davanti, [-palazzo[0], -palazzo[1]]), meta: null, via: false };
    return;
  }
  // da lontano come l'esercito (ARRIVO.tessere più in là), fino davanti alla schiera e poi in città per le porte
  const { fronte } = schiera();
  const [vx, vy] = versore(fronte[0] - C - 0.5, fronte[1] - C - 0.5), da: [number, number] = [fronte[0] + vx * ARRIVO.tessere, fronte[1] + vy * ARRIVO.tessere];
  const strada = a.strada(fronte[0], fronte[1], posto[0], posto[1]);
  mess = { u: comparsa(9973, 'att', aspetto, true, da, [-vx, -vy]), strada: [fronte, ...(strada.length ? strada : [posto])], entra: true, paga: false, parte: false, monete: 0 };
}

/** Dove il tuo re esce (dalla parte del palazzo) e dove si ferma, davanti al messaggero `u`. */
function reggia(u: Unita): { esce: [number, number]; davanti: [number, number] } {
  const [vx, vy] = versore(C + 0.5 - u.x, C + 0.5 - u.y);
  return { esce: [u.x + vx * RE.esce, u.y + vy * RE.esce], davanti: [u.x + vx * RE.davanti, u.y + vy * RE.davanti] };
}

/** Il messaggero è arrivato in piazza: si volta al palazzo, e il tuo re ne esce e gli si ferma davanti. */
function inPiazza(m: Messaggero): void {
  m.entra = false;
  [m.u.fx, m.u.fy] = versore(C + 0.5 - m.u.x, C + 0.5 - m.u.y);
  const { esce, davanti } = reggia(m.u);
  re = { u: comparsa(9974, 'dif', 're', false, esce, [-m.u.fx, -m.u.fy]), meta: davanti, via: false };
}

/** La scelta è fatta: il re rientra nel palazzo, e il messaggero torna dal suo esercito; arrivato, `poi` (subito, se non c'è). `parte`: l'esercito se ne va. */
function congeda(parte: boolean, poi: () => void): void {
  const m = mess;
  if (!m) return poi();
  const { fronte } = schiera();
  if (re) [re.meta, re.via] = [reggia(m.u).esce, true];
  m.strada = a.strada(m.u.x, m.u.y, fronte[0], fronte[1]);
  if (!m.strada.length) m.strada = [fronte];
  m.entra = false;
  m.paga = PAGAMENTI.includes(FAZ?.scelta as FactionOption);
  m.parte = parte;
  m.poi = poi;
  avviso = parte ? (m.paga ? 'Il messaggero torna al suo campo col pagamento: il nemico se ne va.' : 'Il messaggero torna al suo campo con la tua risposta: il nemico se ne va.') : 'Il messaggero torna al suo campo con la tua sfida: si combatte!';
  scade = clock + 8;
}

/** L'esercito della fazione volta le spalle e marcia via, col suo passo; finita la marcia, `poi`. */
function vanno(poi: () => void): void {
  congedo = { fino: clock + CONGEDO.secondi, poi };
  suoni.marcia(CONGEDO.secondi);
}

// nelle prove: il messaggero, il re e le porte, da leggere con tools/pilota.mjs (valuta:)
if (cfg.prova) Object.assign(window, { __campo: {
  messaggero: () => mess && { x: +mess.u.x.toFixed(2), y: +mess.u.y.toFixed(2), strada: mess.strada.length, entra: mess.entra, congedo: !!congedo, t: +a.t.toFixed(1), inCorso, vignetta: !$('vignetta').hidden },
  re: () => re && { x: +re.u.x.toFixed(2), y: +re.u.y.toFixed(2), meta: !!re.meta, via: re.via },
  uscita: () => uscita && { avanti: uscita.avanti, suona: uscita.suona, fuori: uscita.fila.filter(x => x.u.y > C + 9).length, uomini: uscita.fila.length, porte: uscita.porte.length },
  porte: () => a.strutture.filter(s => s.o.kind === 'porta').map(s => [s.o.gx, s.o.gy, +(s.aperta ?? 0).toFixed(2)]),
} });

/** Un passo di `u` verso (x, y), a `velocita` tessere al secondo; true se c'è arrivato. */
function passoVerso(u: Unita, [x, y]: [number, number], velocita: number, dt: number): boolean {
  const d = Math.hypot(x - u.x, y - u.y), passo = Math.min(d, velocita * dt);
  u.va = d > 0.001;
  if (u.va) {
    [u.fx, u.fy] = versore(x - u.x, y - u.y);
    u.x += u.fx * passo;
    u.y += u.fy * passo;
    u.passo += passo;
  }
  return d - passo < 0.05;
}

/** A ogni fotogramma: il messaggero cammina per la sua strada (le porte gli si aprono davanti), il re, e l'esercito che se ne va. */
function muoviMessaggero(dt: number): void {
  const m = mess, corre = !!m && (m.entra || !!m.poi);
  // anche il messaggero ai borghi (Assalto.chiediAiuto), finché corre
  const aiuto = a.aiuto?.stato === 'corre' ? [a.unita[a.aiuto.messo]] : [];
  // chi difende e cammina agli ordini di chi gioca: la grata gli si alza davanti, all'andata e al ritorno (fermo, si richiude)
  const usciti = a.unita.filter(u => u.fuori && u.va && u.morto === undefined && !u.via);
  cancelli(dt, [...(corre ? [m!.u, ...aiuto] : uscita?.avanti != null ? uscita.porte : aiuto), ...usciti]);
  if (m && corre) {
    const u = m.u, p = m.strada[0];
    u.va = false;
    // finché arriva il suo esercito, al suo passo davanti alla schiera; poi al trotto
    if (p && passa(p[0], p[1]) && passoVerso(u, p, arrivo ? ARRIVO.passo : MESSAGGERO.trotto, dt)) m.strada.shift();
    // le monete del pagamento, come quelle del bottino
    if (m.paga && (m.monete += dt) > MESSAGGERO.monete) {
      m.monete = 0;
      const w = toWorld(u.x, u.y);
      effects.spawn('moneta', w.x, w.y - 30, 12);
    }
    if (!m.strada.length && m.entra) {
      u.va = false;
      inPiazza(m);
    } else if (!m.strada.length) {
      const poi = m.poi;
      m.poi = undefined;
      // se ne vanno: marcia con loro; si combatte: il messaggero torna fra i suoi
      if (m.parte) vanno(poi!);
      else {
        mess = null;
        poi!();
      }
    }
  }
  // il re esce dal palazzo e si volta al messaggero (e allora la vignetta), o vi rientra e sparisce
  const r = re;
  if (r?.meta && passoVerso(r.u, r.meta, RE.passo, dt)) {
    r.u.va = false;
    r.meta = null;
    if (r.via) re = null;
    else {
      if (mess) [r.u.fx, r.u.fy] = versore(mess.u.x - r.u.x, mess.u.y - r.u.y);
      schierati();
    }
  }
  if (congedo) {
    for (const u of [...a.unita.filter(u => u.parte === 'att' && u.morto === undefined && !u.via), ...(mess ? [mess.u] : [])]) {
      const [vx, vy] = versore(u.x - C - 0.5, u.y - C - 0.5), passo = CONGEDO.passo * dt;
      [u.fx, u.fy] = [vx, vy];
      u.x += vx * passo;
      u.y += vy * passo;
      u.passo += passo;
      u.va = true;
      if (mess?.u === u && m?.paga && (m.monete += dt) > MESSAGGERO.monete) {
        m.monete = 0;
        const w = toWorld(u.x, u.y);
        effects.spawn('moneta', w.x, w.y - 30, 12);
      }
    }
    if (clock >= congedo.fino) {
      const { poi } = congedo;
      congedo = null;
      mess = null;
      re = null;
      poi();
    }
  }
}

/** Gli eserciti da provare: si scelgono prima del via e restano nell'indirizzo della pagina. */
const CAMPI: [string, string, number, number, () => number][] = [
  ['fanti', 'Fanti', 10, 5000, () => setup.soldati - setup.arcieri], ['arcieri', 'Arcieri', 10, 5000, () => setup.arcieri], ['catapulte', 'Trabucchi', 1, 12, () => setup.catapulte],
  ['difensori', 'Difensori', 10, 5000, () => setup.difensori], ['mura', 'Cerchie di mura', 1, 2, () => setup.mura],
];
if (!cfg.prova) $('eserciti').remove();
else if (FAZ) $('eserciti').innerHTML = c64ify(FAZ.pannello());
else $('eserciti').innerHTML = `<button data-c="ruolo">${DIFENDO ? 'Difendi tu' : 'Attacchi tu'}<small>clicca per ${DIFENDO ? 'attaccare' : 'difendere'}</small></button>`
  + CAMPI.map(([id, nome, passo, max, v]) => `<label>${nome}<input id="e-${id}" type="number" min="0" max="${max}" step="${passo}" value="${v()}"></label>`).join('')
  + (['att', 'dif'] as const).map(p => `<label>Rango ${p === 'att' ? 'assalitori' : 'difensori'}<select id="r-${p}">${RANGHI.map((n, i) => `<option value="${i}"${Math.round(setup.rango[p]) === i ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`).join('');
/** i campi del pannello hanno un id (e-fanti, r-att...), non la classe b-... di $ */
const campoProva = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
if (cfg.prova && !FAZ) $('eserciti').addEventListener('change', () => {
  const v = Object.fromEntries(CAMPI.map(([id, , , max]) => {
    const i = campoProva(`e-${id}`) as HTMLInputElement, x = Math.max(0, Math.min(max, Math.round(Number(i.value) || 0)));
    i.value = String(x);
    return [id, x];
  }));
  if (v.fanti + v.arcieri === 0) (campoProva('e-fanti') as HTMLInputElement).value = String((v.fanti = 10));
  Object.assign(setup, { soldati: v.fanti + v.arcieri, arcieri: v.arcieri, catapulte: v.catapulte, difensori: v.difensori, mura: v.mura });
  for (const p of ['att', 'dif'] as const) {
    setup.rango[p] = Number((campoProva(`r-${p}`) as HTMLSelectElement).value);
    q.set(`rango${p}`, String(setup.rango[p]));
  }
  for (const k of ['soldati', 'arcieri', 'catapulte', 'difensori', 'mura'] as const) q.set(k, String(setup[k]));
  history.replaceState(null, '', `?${q}`);
  ricomincia();
});

root.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  b.blur();
  if (b.dataset.c) comando(b.dataset.c);
});

// i tasti, finché la battaglia è aperta, sono suoi: il gioco sotto non li sente
ascolta(window, 'keydown', ev => {
  const e = ev as KeyboardEvent;
  if (e.target instanceof HTMLInputElement) return;
  if (!cfg.prova) e.stopPropagation();
  const n = Number(e.key);
  if (e.key === 's' || e.key === 'S') {
    if (DIFENDO) comando('schermaglia');
  }
  else if ((e.key === 'c' || e.key === 'C') && DIFENDO && !CAMPALE) comando('cavalleria');
  else if ((e.key === 'a' || e.key === 'A') && DIFENDO && !CAMPALE && a.setup.soccorso) comando('aiuto');
  else if (DIFENDO && CAMPALE && (n === 1 || n === 2)) comando(n === 1 ? 'linea' : 'carica');
  else if (SEMPLICE && n >= 1 && n <= SCELTE.length) comando(`esce-${SCELTE[n - 1]}`);
  else if (SEMPLICE && e.key === 'Escape') esce = null;
  else if (SEMPLICE && TASTI_ORDINI.includes(e.key.toLowerCase())) {
    const o = ordiniSemplici()[TASTI_ORDINI.indexOf(e.key.toLowerCase())];
    if (o?.ok) comando(o.c);
  }
  else if (DIFENDO && n >= 1 && n <= MIRE_DIF.length) comando(`mira-dif-${mireDif()[n - 1].m}`);
  else if (!DIFENDO && !CAMPALE && n >= 1 && n <= REPARTI.length) comando(`reparto-${REPARTI[n - 1]}`);
  else if (!DIFENDO && !CAMPALE && reparto && TASTI_ORDINI.includes(e.key.toLowerCase())) {
    const o = ordiniDi(reparto)[TASTI_ORDINI.indexOf(e.key.toLowerCase())];
    if (o) comando(o.c);
  }
  else if (e.key === 'm' || e.key === 'M') suoni.alterna();
  else if (e.key === ' ') {
    e.preventDefault();
    comando('via');
  }
}, true);

/** La tessera sotto il mouse; le mura sono alte, quindi si prendono anche cliccandone la sommità. */
function sotto(e: MouseEvent): { gx: number; gy: number; s?: Struttura } {
  const r = canvas.getBoundingClientRect();
  const wx = (e.clientX - r.left - r.width / 2) / cam.z + cam.x, wy = (e.clientY - r.top - r.height / 2) / cam.z + cam.y;
  let best: Struttura | undefined;
  for (const s of a.strutture) {
    if (s.giu || s.max === Infinity) continue;
    const t = toWorld(s.o.gx + s.o.size / 2, s.o.gy + s.o.size / 2), alto = s.o.kind === 'mura' ? (AOE ? 60 : 46) : s.forte ? (AOE ? 100 : 74) : 24 * s.o.size, mezzo = s.forte ? 17 : 18 * s.o.size;
    if (Math.abs(wx - t.x) > mezzo || wy > t.y + 8 * s.o.size || wy < t.y - alto) continue;
    if (!best || s.o.gx + s.o.gy > best.o.gx + best.o.gy) best = s;
  }
  if (best) return { gx: best.o.gx, gy: best.o.gy, s: best };
  const g = toGrid(wx, wy);
  return { gx: Math.floor(g.gx), gy: Math.floor(g.gy) };
}

/** Il punto del mondo sotto il mouse. */
function mondo(e: MouseEvent): { wx: number; wy: number } {
  const r = canvas.getBoundingClientRect();
  return { wx: (e.clientX - r.left - r.width / 2) / cam.z + cam.x, wy: (e.clientY - r.top - r.height / 2) / cam.z + cam.y };
}
/** L'unità nemica sotto il mouse (le uscite): la più vicina al centro della figura, a qualche pixel. */
function nemicoSotto(e: MouseEvent): Unita | undefined {
  const { wx, wy } = mondo(e);
  let best: Unita | undefined, bd = 16;
  for (const u of a.unita) {
    if (u.parte !== LORO || u.morto !== undefined || u.via) continue;
    const p = toWorld(u.x, u.y), alto = (u.tipo === 'catapulta' ? 22 : u.cavallo ? 16 : 11) + quota(u);
    const d = Math.hypot(wx - p.x, wy - (p.y - alto)) * (u.tipo === 'catapulta' ? 0.6 : 1);
    if (d < bd) [best, bd] = [u, d];
  }
  return best;
}
/** Una mia unità sotto il mouse, fra quelle dei reparti che si scelgono (USCITE_ON). */
function mioSotto(e: MouseEvent): Unita | undefined {
  const { wx, wy } = mondo(e);
  let best: Unita | undefined, bd = 14;
  for (const u of a.unita) {
    if (u.morto !== undefined || u.via || u.rotta || !repartoDi(u)) continue;
    const p = toWorld(u.x, u.y), d = Math.hypot(wx - p.x, wy - (p.y - quota(u) - (u.cavallo ? 16 : 11)));
    if (d < bd) [best, bd] = [u, d];
  }
  return best;
}
/** La tessera libera sotto il mouse, dentro o fuori dalle mura (su una casa, la più vicina); null se non ce n'è. */
function tesseraLibera(e: MouseEvent): [number, number] | null {
  const { wx, wy } = mondo(e), g = toGrid(wx, wy), gx = Math.floor(g.gx), gy = Math.floor(g.gy);
  for (let r = 0; r <= 2; r++) for (let x = gx - r; x <= gx + r; x++) for (let y = gy - r; y <= gy + r; y++) if (a.percorribile(x, y)) return [x, y];
  return null;
}

let trascina: { x: number; y: number; cx: number; cy: number; mosso: boolean } | null = null;
canvas.addEventListener('pointerdown', e => {
  trascina = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, mosso: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (trascina) {
    const dx = e.clientX - trascina.x, dy = e.clientY - trascina.y;
    if (Math.hypot(dx, dy) > 6) trascina.mosso = true;
    if (trascina.mosso) {
      cam.x = trascina.cx - dx / cam.z;
      cam.y = trascina.cy - dy / cam.z;
      limita();
    }
  }
  sopra = sotto(e);
  canvas.classList.toggle('mira', mira && !DIFENDO);
  // gli ordini di chi difende: la spada sopra un nemico, la bandierina dove si può andare, la mano sopra i propri
  // chi assale: la spada anche sulle mura e sulle porte per fanti e trabucchi (e sulle case per i trabucchi)
  const muro = ASSALTO_ON && (esce === 'trabucchi' || esce === 'fanti') ? sopra.s : undefined;
  const spada = SEMPLICE && !!esce && !a.fine && (!!nemicoSotto(e) || (!!muro && (esce === 'trabucchi' || muro.forte)));
  canvas.classList.toggle('spada', spada);
  canvas.classList.toggle('vai', SEMPLICE && !!esce && (esce !== 'arcieri' || !DIFENDO) && !a.fine && !spada && !!tesseraLibera(e));
  canvas.classList.toggle('mano', SEMPLICE && !esce && !a.fine && !!mioSotto(e));
});
canvas.addEventListener('pointerup', e => {
  const t = trascina;
  trascina = null;
  if (t && !t.mosso && !a.fine && SEMPLICE) return DIFENDO ? clicOrdine(e) : clicAssalto(e);
  // il campo si clicca solo per dare il bersaglio al trabucco (comando 1)
  if (!t || t.mosso || a.fine || DIFENDO || !mira) return;
  const m = sotto(e);
  if (!m.s) {
    avviso = 'Il trabucco tira alle mura, alle torri, alla porta o alle case: clicca su una di queste.';
    scade = clock + 4;
    return;
  }
  if (DUELLO) comando(`bersaglio-${m.gx},${m.gy}`);
  else if (!a.ordina('catapulte', m.gx, m.gy)) {
    avviso = 'Troppo lontano: i trabucchi non entrano in città.';
    scade = clock + 4;
    return;
  }
  mira = false;
  segni.push({ gx: m.gx, gy: m.gy, t: 1, attacco: true });
  // il bersaglio dato prima del via fa cominciare la battaglia: tirano i trabucchi, i soldati restano fermi fino ad Attacco!
  if (!a.t && !inCorso && !DUELLO) comando('via');
});
/**
 * Il clic di chi difende (USCITE_ON): senza reparto scelto, su una propria unità sceglie il suo; col reparto, su un nemico glielo
 * manda addosso (gli arcieri gli tirano), su un punto ce lo manda. Il reparto resta scelto.
 */
function clicOrdine(e: MouseEvent): void {
  const g = esce, b = g ? nemicoSotto(e) : undefined;
  if (!g) {
    const u = mioSotto(e);
    if (u) comando(`esce-${repartoDi(u)}`);
    return;
  }
  const qui = b ? null : tesseraLibera(e);
  if (g === 'trabucchi') return;
  const ok = b ? (g === 'arcieri' ? a.miraArcieri(b) : a.esci(g, b)) : qui && g !== 'arcieri' ? a.vai(g, qui[0], qui[1]) : false;
  if (ok) {
    const [gx, gy] = b ? [Math.floor(b.x), Math.floor(b.y)] : qui!;
    segni.push({ gx, gy, t: 1, attacco: !!b });
    return;
  }
  avviso = g === 'arcieri' && !b ? 'Gli arcieri restano sulle mura: clicca un nemico, e tirano su di lui.' : b ? 'Adesso non si può.' : 'Lì non ci si arriva.';
  scade = clock + 4;
}

/**
 * Il clic di chi assale (ASSALTO_ON): senza reparto scelto, su una propria unità sceglie il suo. Col reparto: i trabucchi tirano
 * alla struttura cliccata, o agli uomini se si clicca un nemico; gli arcieri tirano al nemico (anche sui merli) o vanno al punto;
 * fanti e cavalieri attaccano il nemico o vanno al punto, e i fanti cliccati sulle mura o sulla porta le abbattono.
 */
function clicAssalto(e: MouseEvent): void {
  const g = esce;
  if (!g) {
    const u = mioSotto(e);
    if (u) comando(`esce-${repartoDi(u)}`);
    return;
  }
  const b = nemicoSotto(e), m = sotto(e), qui = tesseraLibera(e);
  let ok = false, dove: [number, number] | null = null, attacco = true;
  if (g === 'trabucchi') {
    if (m.s && !b) {
      a.mirino = 'mura';
      ok = a.ordina('catapulte', m.gx, m.gy);
      dove = [m.gx, m.gy];
      if (!ok) {
        avviso = 'Troppo lontano: i trabucchi non entrano in città.';
        scade = clock + 4;
        return;
      }
    } else if (b) {
      a.puntaTrabucco('unita');
      ok = true;
      dove = [Math.floor(b.x), Math.floor(b.y)];
    } else if (qui) {
      ok = a.ordina('catapulte', qui[0], qui[1]);
      [dove, attacco] = [qui, false];
    }
  } else if (g === 'arcieri') {
    if (b) [ok, dove] = [a.miraArcieriAtt(b), [Math.floor(b.x), Math.floor(b.y)]];
    else if (qui) [ok, dove, attacco] = [a.mandaArcieri(qui[0], qui[1]), qui, false];
  } else if (b && b.posto === undefined) [ok, dove] = [a.attacca(g, b), [Math.floor(b.x), Math.floor(b.y)]];
  else if (g === 'fanti' && m.s?.forte && !b) {
    // le mura o la porta: le abbattono, coi soliti ordini di gruppo
    a.lasciaComando('fanti');
    [ok, dove] = [a.ordina('fanti', m.gx, m.gy), [m.gx, m.gy]];
  } else if (qui && !b) [ok, dove, attacco] = [a.manda(g, qui[0], qui[1]), qui, false];
  if (ok && dove) {
    segni.push({ gx: dove[0], gy: dove[1], t: 1, attacco });
    return;
  }
  avviso = b?.posto !== undefined && g !== 'arcieri' ? 'Sui merli ci arrivano solo le frecce: scegli gli arcieri, o i trabucchi.' : b ? 'Adesso non si può.' : 'Lì non ci si arriva.';
  scade = clock + 4;
}

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2, z = cam.z;
  cam.z = Math.max(0.9, Math.min(3, cam.z * Math.exp(-e.deltaY * 0.0012)));
  cam.x += mx / z - mx / cam.z;
  cam.y += my / z - my / cam.z;
  limita();
}, { passive: false });

function limita(): void {
  const hw = canvas.clientWidth / (2 * cam.z), hh = canvas.clientHeight / (2 * cam.z);
  const fra = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
  cam.x = fra(cam.x, WORLD.x0 + hw, WORLD.x0 + WORLD.w - hw);
  cam.y = fra(cam.y, WORLD.y0 + hh, WORLD.y0 + WORLD.h - hh);
}

// ---------------------------------------------------------------- ciclo

function eventi(): void {
  for (const e of a.eventi) {
    suoni.evento(e);
    const p = toWorld(e.gx, e.gy);
    if (e.tipo === 'sacco' || e.tipo === 'ondata' || e.tipo === 'vita') {
      const fatte = a.sacco?.ondata ?? 0;
      avviso = DIFENDO ? (e.tipo === 'vita' ? 'Tutti fuori: si combatte per la vita! Se i tuoi cedono, la città è perduta.'
        : e.tipo === 'sacco' ? 'Il nemico ha preso la piazza e saccheggia il palazzo: manda i tuoi in schermaglia, o aspetta che se ne vada.'
        : fatte < ONDATE.length ? 'I carri nemici sono carichi: se ne andrà, o resterà per prendere il resto?'
        : 'Il palazzo è vuoto: il nemico potrebbe assaltare il fortino.')
        : e.tipo === 'vita' ? 'I difensori combattono per la vita! Il bottino si può portare via solo vincendo: se cedono, il feudo è tuo.'
        : e.tipo === 'sacco' ? 'La piazza è tua: i fanti saccheggiano il palazzo.'
        : fatte < ONDATE.length ? 'I primi carri sono carichi: i fanti continuano a saccheggiare.'
        : 'Il palazzo è vuoto: torna a casa col bottino, o prendi il feudo. Se gli ultimi difensori cedono, il signore esce dalla partita e tutto quel che ha è tuo, le cose costruite pagate a metà.';
      scade = clock + 9;
      continue;
    }
    if (e.tipo === 'carica') {
      const mia = (e.chi === 'cavalieri') !== DIFENDO;
      avviso = mia ? 'La cavalleria carica: gira sul fianco del nemico e gli piomba addosso!' : 'La cavalleria nemica carica: arriva di lato!';
      scade = clock + 5;
      suoni.corno();
      continue;
    }
    if (e.tipo === 'incursione') {
      avviso = DIFENDO ? 'Le macchine tirano sulle case: i tuoi escono dalla porta a bruciarle!' : 'Tiri sulle case: i difensori escono dalla porta contro le tue macchine!';
      scade = clock + 5;
      continue;
    }
    if (e.tipo === 'rinforzi' && e.aiuto && e.r !== undefined) {
      const t = avvisoRinforzi(e.aiuto, e.r);
      if (t) {
        // più città nello stesso momento (al via, coi fuochi): un avviso solo
        const fuochi = !!DIFENDO && e.aiuto === 'corre', insieme = avvisoInsieme === clock && !!avviso;
        avviso = fuochi ? (insieme ? `${avviso.replace(/\.$/, '')}; ${t}.` : `Le torri hanno acceso i fuochi: ${t}.`) : insieme ? `${avviso} ${t}` : t;
        avvisoInsieme = clock;
        scade = clock + 8;
        if (e.aiuto === 'arrivato') suoni.corno();
      }
      continue;
    }
    if (e.tipo === 'aiuto' && e.aiuto) {
      avviso = (DIFENDO ? AIUTO_DIF : AIUTO_ATT)[e.aiuto](a.setup.soccorso ?? { soldati: 0, servi: 0 });
      scade = clock + 7;
      if (e.aiuto === 'arrivato' || e.aiuto === 'corre') suoni.corno();
      continue;
    }
    if (e.tipo === 'schermaglia') {
      avviso = DIFENDO ? 'I tuoi escono da dietro le case!' : 'Escono difensori da dietro le case: qualcuno dei tuoi gli va incontro.';
      scade = clock + 4;
      continue;
    }
    if (e.tipo === 'rotta') {
      // il nemico fugge: lo grida il banditore
      if (DIFENDO ? e.chi !== 'difensori' : e.chi === 'difensori') suoni.grida('t-scappano');
      avviso = DIFENDO ? (e.chi === 'difensori' ? 'I tuoi uomini si rifugiano nel palazzo!' : `Gli ${e.chi} nemici sono in rotta!`)
        : e.chi === 'difensori' ? (a.schema ? 'I difensori fuggono nel palazzo: i tuoi corrono in piazza!' : 'I difensori fuggono nel palazzo: prendete la piazza!')
        // gli arcieri ai fianchi vanno in rotta un fianco alla volta
        : e.chi === 'arcieri' && a.di('arcieri').length ? "Gli arcieri di un fianco sono in rotta: quelli dell'altro tengono!"
        : `I tuoi ${e.chi} sono in rotta: hanno perso troppi uomini!`;
      scade = clock + 6;
      continue;
    }
    if (e.tipo === 'colpo') {
      const z = e.z ? 12 + e.z * 32 : 0;
      for (let i = 0; i < 26; i++) effects.spawn('polvere', p.x, p.y - 4 - z / 2, 22);
      spacca(p.x, p.y, z);
    }
    else if (e.tipo === 'scheggia') for (let i = 0; i < 2; i++) effects.spawn('polvere', p.x, p.y - 10, 7);
    else if (e.tipo === 'ariete') for (let i = 0; i < 10; i++) effects.spawn('polvere', p.x, p.y - 8, 16);
    else if (e.tipo === 'olio') for (let i = 0; i < 16; i++) effects.spawn('fuoco', p.x, p.y - 6, 26, 0, 0.8);
    else if (e.tipo === 'crollo') {
      sporco = true;
      // il primo tratto di cerchia che cade: il consigliere lo grida anche se i fanti sono già partiti (il nemico in rotta)
      if (AIUTO && !DIFENDO && e.s && e.s.giro >= 0 && !a.strutture.some(s => s !== e.s && s.giro >= 0 && s.giu)) suoni.grida('breccia');
      if (e.s) cadute.set(e.s, a.t);
      for (let i = 0; i < 70; i++) effects.spawn('polvere', p.x, p.y - 12, 60);
      avviso = e.s?.o.kind === 'porta' ? 'La porta è sfondata: si entra!' : 'Le mura sono cadute: si può entrare dalla breccia!';
      scade = clock + 5;
    } else {
      sporco = true;
      a.model.ground.set(tileKey(Math.floor(e.gx), Math.floor(e.gy)), { sprite: 'bruciato' });
      effects.add({ kind: 'fuoco', x: p.x, y: p.y, rate: 26, ttl: 9, spread: 34, group: 'momento' });
      effects.add({ kind: 'fumo', x: p.x, y: p.y - 10, rate: 5, ttl: 18, spread: 24, group: 'momento' });
    }
  }
  a.eventi = [];
  // a ogni stadio la torre perde un pezzo: pietre e polvere dall'alto
  for (const s of a.strutture) if (s.o.kind === 'porta') {
    const ora = stadio(s), prima = stadi.get(s) ?? 0;
    if (ora > prima) {
      const p = toWorld(s.o.gx + 0.5, s.o.gy + 0.5), lato = s.o.flip ? 1 : -1;
      for (let i = 0; i < 45; i++) effects.spawn('polvere', p.x + lato * 25, p.y - 8 - (i % 9) * 5, 22);
    }
    stadi.set(s, ora);
  }
}

const stadi = new WeakMap<Struttura, number>();

let scade = 0, finita = false;
let monete = 0;
function tempo(dt: number): void {
  clock += dt;
  const k = a.sacco;
  if (inCorso && !a.resa && k && k.tiene && !a.vita && !a.fine && k.attesa <= 0 && k.ondata < ONDATE.length && (monete += dt) > 0.12) {
    monete = 0;
    const p = toWorld(C + 1, C + 1);
    effects.spawn('moneta', p.x, p.y - 10, 50);
  }
  if (avviso && clock > scade) avviso = '';
  // la resa: il computer che difende la chiede quando non ha più forze; quello che assale ci pensa un poco e risponde
  if (inCorso && !DIFENDO && !DUELLO && a.vuoleArrendersi()) a.chiediResa();
  if (DIFENDO && !DUELLO && a.resa && (pensa += dt) >= RESA.pensa) {
    const si = a.accettaResa();
    a.rispondiResa(si);
    if (!si) {
      avviso = 'Il nemico rifiuta la resa: si combatte fino in fondo!';
      scade = clock + 6;
    }
  }
  // la battaglia aspetta l'apertura: finché il consigliere la dice, o un attimo che l'audio parta
  if (inCorso && attesa < 0) attesa = clock;
  const apertura = AIUTO && (clock < preparo || (!aperto && a.t === 0 && attesa >= 0 && clock - attesa < ATTESA_APERTURA));
  if (DUELLO) {
    const corre = DUELLO.rincorre;
    for (const x of DUELLO.avanza(a, dt)) {
      inCorso = DUELLO.inCorso;
      if (x.c === 'via' && DUELLO.iniziata && a.t < 1) suoni.corno();
      eco(x.parte, x.c, x.ok);
    }
    inCorso = DUELLO.inCorso;
    // chi ha ricaricato la pagina rivede la battaglia di corsa, senza suoni
    if (corre) {
      a.eventi = [];
      sporco = true;
    }
  }
  const fermo = !inCorso || !!a.resa || (apertura && !DUELLO);
  if (!fermo && !DUELLO && !a.fine) {
    if (FAZ) FAZ.comanda(a);
    else if (DIFENDO) COMANDANTI.nemico(a);
    a.avanza(dt * veloce);
  }
  suoni.passo(a, !fermo);
  // "Mio signore! Abbiamo visite": appena l'audio va e la voce è caricata, coi primi secondi della vignetta
  // "Mio signore! Abbiamo visite" (una fazione) o "Signore, abbiamo nemici alla porta!": appena l'audio va e la voce è caricata
  if (annuncio && (suoni.annuncia(annuncio) || clock > 5 || a.t > 0)) annuncio = null;
  muoviArrivo(dt);
  muoviUscita(dt);
  muoviMessaggero(dt);
  eventi();
  effects.update(dt);
  muoviSchegge(!fermo || a.fine ? dt * veloce : 0);
  segni = segni.map(s => ({ ...s, t: s.t - dt })).filter(s => s.t > 0);
  if (a.fine && !finita) mostraFine();
  finita = !!a.fine;
}

let last = 0;
// nel duello la finestra coperta o in secondo piano non si ferma (fermerebbe anche l'altro): il browser non la ridisegna più, e il
// tempo lo batte un Worker
if (DUELLO) {
  const batte = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 100)'], { type: 'text/javascript' })));
  batte.onmessage = () => {
    if (chiusa) return batte.terminate();
    const ora = performance.now(), dt = (ora - last) / 1000;
    if (!last || dt < 0.25 && !document.hidden) return;
    last = ora;
    tempo(Math.min(0.3, dt));
  };
}
function ciclo(now: number): void {
  if (chiusa) return;
  const dt = Math.min(0.1, last ? (now - last) / 1000 : 0);
  last = now;
  tempo(dt);
  disegna();
  pannelli();
  requestAnimationFrame(ciclo);
}

// la prova dei suoni (tools/shot.sh con --dump-dom): la battaglia parte da sola e il resoconto va nel titolo
if (q.has('provaaudio')) {
  setTimeout(() => comando('via'), 1500);
  setInterval(() => tempo(0.1), 100);
  setInterval(() => (document.title = `t=${a.t.toFixed(0)} ${suoni.resoconto()}`), 500);
}

cam.z = num('zoom', Math.max(0.95, Math.min(innerWidth / 1350, innerHeight / 760)));
limita();
assets.load(() => (sporco = true), PERSONE);

// schermate: il comandante automatico porta avanti la battaglia e poi si ferma
const auto = q.get('auto');
if (auto) {
  inCorso = true;
  for (let t = 0; t < num('secondi', 30) && !a.fine; t += 0.1) {
    if (COMANDANTI[auto]) COMANDANTI[auto](a);
    tempo(0.1);
  }
  inCorso = false;
  Object.assign(window, { prova: { a, cam, tempo, comanda: () => COMANDANTI[auto](a), via: () => (inCorso = true) } });
} else avvio();
if (cfg.subito) comando('via');
// solo in sviluppo (tools/pilota.mjs): la battaglia e dove sta a schermo un punto della griglia, per cliccarlo
if (import.meta.env.DEV) Object.assign(window, { __battaglia: { get a() { return a; }, cam, schermo: (gx: number, gy: number, su = 0) => {
  const r = canvas.getBoundingClientRect(), p = toWorld(gx, gy);
  return { x: r.left + r.width / 2 + (p.x - cam.x) * cam.z, y: r.top + r.height / 2 + (p.y - su - cam.y) * cam.z };
} } });
requestAnimationFrame(ciclo);
}
