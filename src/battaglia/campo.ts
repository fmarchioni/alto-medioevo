/**
 * Il campo della battaglia: disegno e comandi, in una finestra sopra il gioco (apriBattaglia). La battaglia è in sim.ts.
 * Nel gioco la apre l'opzione "Battaglie animate" (src/ui/battaglie.ts); le pagine di prova tools/assalto.html e
 * tools/fazioni.html la aprono coi parametri del loro indirizzo (`prova`).
 */
import { BATTAGLIA } from './percorsi';
import { Assets, SPRITES } from '../ui/citta/assets';
import { Effects } from '../ui/citta/effects';
import { depthOf, TH, toGrid, toWorld, TW } from '../ui/citta/iso';
import { C, hash, tileKey, wildAt, type CityObject } from '../ui/citta/layout';
import { drawStatic, K, makeLayer, PEOPLE, place, SS, VENTO, ventoMercato, WORLD, type Placed } from '../ui/citta/render';
import { facing, stepOf } from '../ui/citta/walkers';
import { c64ify } from '../ui/theme';
import { cadute, caricaEdifici, edificioAoe, quotaAoe, scartoTorre } from './edifici-aoe';
import { AOE, BARRA, massoAoe, pratoAoe, preparaGrafica, unitaAoe, type Tinte } from './grafica-aoe';
import { Suoni } from './suoni';
import { breveResa, testoResa, type ModoFazioni } from './fazioni';
import { Assalto, COMANDANTI, DURATA, type Setup, nomeRango, ONDATE, PRESA, probabilitaRegole, rangoDopo, RANGHI, RESA, SCHERMAGLIA, sgombro, type Gruppo, type Struttura, type Unita } from './sim';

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
  /** riga in cima alla finestra di fine, prima del resoconto (chi contro chi) */
  titolo?: string;
  /** le pagine di prova: i parametri dell'indirizzo (pannello degli eserciti, Riprova, auto, zoom, cx, cy, provaaudio) */
  prova?: URLSearchParams;
}

/**
 * Apre la battaglia in una finestra sopra `dove` e la lascia combattere; si chiude col pulsante Prosegui della finestra di
 * fine, e ritorna la battaglia finita (Assalto.fine, conti, preso, danni). Nelle prove (cfg.prova) non si chiude mai.
 */
/** Quel che la battaglia chiede a chi la guida (una fazione, i briganti). */
export type Modo = Pick<ModoFazioni, 'comanda' | 'pannello' | 'esito' | 'avvia' | 'condizioni' | 'gioco'>;

export function apriBattaglia(cfg: Config, dove: HTMLElement = document.body): Promise<Assalto> {
  return new Promise(fatto => campo(cfg, dove, fatto));
}

function campo(cfg: Config, dove: HTMLElement, fatto: (a: Assalto) => void): void {
const FAZ = cfg.fazione;
const q = cfg.prova ?? new URLSearchParams(), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
// arcieri e rango, se mancano, come li intende la simulazione: 45 su cento, medi
const setup: Setup & { arcieri: number; rango: { att: number; dif: number } } = { arcieri: Math.round(cfg.setup.soldati * 0.45), rango: { att: 1, dif: 1 }, ...cfg.setup } as never;
const DIFENDO = cfg.ruolo === 'difesa';
/** la battaglia in campo aperto (i briganti): niente saccheggio né resa, solo la linea e la carica */
const CAMPALE = !!cfg.setup.campale;
preparaGrafica(cfg.tinte);
const root = Object.assign(document.createElement('div'), { className: 'battaglia' });
root.innerHTML = '<canvas class="b-campo"></canvas><div class="b-alto legno"></div><div class="b-avviso"></div><div class="b-eserciti legno"></div><div class="b-vignetta" hidden></div><div class="b-basso legno"></div><div class="b-fine" hidden></div>';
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
function chiudi(): void {
  chiusa = true;
  for (const [t, tipo, f, c] of fuori) t.removeEventListener(tipo, f, c);
  suoni.chiudi();
  root.remove();
  fatto(a);
}

const GRUPPI: { id: Gruppo; nome: string; aiuto: string }[] = [
  { id: 'arcieri', nome: '1 Arcieri', aiuto: 'contro gli uomini' },
  { id: 'fanti', nome: '2 Fanti', aiuto: 'porte e palazzo' },
  { id: 'catapulte', nome: '3 Catapulte', aiuto: 'mura e case, da fuori' },
];

let a = new Assalto(setup);
a.difesaAuto = !DIFENDO;
let scelti = new Set<Gruppo>(['catapulte']);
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
  if (u.morto === undefined && u.posto === undefined) {
    ctx.fillStyle = 'rgba(20, 30, 10, .3)';
    ctx.beginPath();
    // il trabucco di AoE (?grafica=aoe) ha la base più larga della catapulta
    const largo = u.tipo !== 'catapulta' ? 1 : AOE ? 1.5 : 1;
    // l'ariete e i cavalli delle fazioni hanno l'ombra a misura
    const [ox, oy] = u.ariete ? [13, 5.5] : u.tipo === 'catapulta' ? [19 * largo, 8 * largo] : u.cavallo ? [9, 3.6] : [6.5, 2.8];
    ctx.ellipse(x, y + 1, ox, oy, 0, 0, Math.PI * 2);
    ctx.fill();
    const g: Gruppo = u.tipo === 'arciere' ? 'arcieri' : u.tipo === 'fante' ? 'fanti' : 'catapulte';
    if (u.parte === 'att' && scelti.has(g)) {
      ctx.strokeStyle = '#ffe36a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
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
  for (const u of a.unita) {
    const porta = alCancello(u)?.s.o;
    const t = porta ? depthOf(porta.gx, porta.gy, 1) + 2.2 : u.posto !== undefined ? depthOf(Math.floor(u.x), Math.floor(u.y), 1) + 0.6 : u.x + u.y;
    cose.push({ d: u.morto !== undefined ? t - 0.4 : t, f: () => omino(u) });
  }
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
function comandiDifesa(): string {
  if (CAMPALE) {
    const p = a.postura;
    return `<button data-c="via" class="via">${inCorso ? 'Pausa' : a.t ? 'Riprendi' : 'Si combatte!'}<small>spazio</small></button><button data-c="veloce">${veloce}x<small>velocità</small></button>`
      + `<button data-c="linea" class="${p === 'linea' ? 'scelto' : ''}">1 Tenete la linea<small>aspettano, gli arcieri tirano</small></button>`
      + `<button data-c="carica" class="${p === 'carica' ? 'scelto via' : ''}">2 Carica!<small>tutti addosso al nemico</small></button>`;
  }
  const k = a.sacco, durante = !!k && !a.vita && !a.fine && k.ondata < ONDATE.length;
  const perche = !durante ? 'solo durante il saccheggio' : a.ricarica > 0 ? `pronti fra ${Math.ceil(a.ricarica)} s` : a.restanti() < a.costoSchermaglia() ? 'non resta nessuno' : `ultima difesa -${a.costoSchermaglia() * a.per}`;
  const tuttiFuori = !!k && !a.vita && !a.fine && a.restanti() > 0;
  return `<button data-c="via" class="via">${inCorso ? 'Pausa' : a.t ? 'Riprendi' : 'Si combatte!'}<small>spazio</small></button><button data-c="veloce">${veloce}x<small>velocità</small></button>`
    + `<button data-c="schermaglia" ${a.schermagliaPronta ? '' : 'disabled'}>S Schermaglia: ${SCHERMAGLIA.arcieri * a.per} arcieri e ${SCHERMAGLIA.fanti * a.per} uomini<small>${perche}</small></button>`
    + `<button data-c="vita" class="${tuttiFuori ? 'via' : ''}" ${tuttiFuori ? '' : 'disabled'}>Combatti per la vita<small>${k ? `${a.restanti() * a.per} uomini, furiosi: tutto o niente` : 'quando saccheggiano'}</small></button>`
    + `<button data-c="resa" ${a.resaPossibile ? '' : 'disabled'}>Resa<small>${a.resa ? 'il nemico ci pensa' : a.resaPossibile ? FAZ?.condizioni ? breveResa(FAZ.condizioni(a)) : 'si ferma tutto' :a.t ? 'rifiutata da poco' : 'a battaglia cominciata'}</small></button>`;
}

/** Il computer che difende chiede la resa: chi assale accetta o rifiuta. */
function sceltaResa(): string {
  return '<button data-c="accetta" class="via">Accetta la resa<small>le condizioni le detti tu</small></button><button data-c="rifiuta">Rifiuta<small>si riprende a combattere</small></button>';
}

function pannelli(): void {
  if (cfg.prova) $('eserciti').hidden = a.t > 0 || inCorso;
  const resto = Math.max(0, Math.ceil(DURATA - a.t)), k = a.conti();
  scrivi($('alto'), `<span>Al tramonto <b>${Math.floor(resto / 60)}:${String(resto % 60).padStart(2, '0')}</b></span>${CAMPALE ? '' : `<span>Difensori <b>${a.difesa - k.nemici}</b></span>`}<span>${palazzo()}</span>`);
  const inizio = (g: Gruppo) => (g === 'catapulte' ? setup.catapulte : a.unita.filter(u => u.parte === 'att' && u.tipo === (g === 'arcieri' ? 'arciere' : 'fante')).length);
  if (DIFENDO) scrivi($('basso'), comandiDifesa());
  else if (a.resa) scrivi($('basso'), sceltaResa());
  else scrivi($('basso'), GRUPPI.map(g => {
    const vivi = a.di(g.id).length, salvi = a.unita.filter(u => u.parte === 'att' && u.morto === undefined && u.tipo === (g.id === 'arcieri' ? 'arciere' : 'fante')).length, tot = inizio(g.id), rotta = g.id !== 'catapulte' && a.unita.some(u => u.parte === 'att' && u.rotta && u.tipo === (g.id === 'arcieri' ? 'arciere' : 'fante'));
    return `<button data-g="${g.id}" class="${scelti.has(g.id) ? 'scelto' : ''}" ${vivi ? '' : 'disabled'}>${g.nome}: ${g.id === 'catapulte' ? vivi : Math.round(((g.id === 'arcieri' ? setup.arcieri : setup.soldati - setup.arcieri) * salvi) / Math.max(1, tot))}<small>${rotta ? 'in rotta!' : g.aiuto}</small><div class="barra${g.id === 'catapulte' ? '' : ' morale'}"><i style="width:${tot ? ((g.id === 'catapulte' ? vivi : salvi) / tot) * 100 : 0}%"></i></div></button>`;
  }).join('') + `<button data-c="tutti" class="${scelti.size === 3 ? 'scelto' : ''}">4 Tutti</button><button data-c="via" class="via">${inCorso ? 'Pausa' : a.t ? 'Riprendi' : "All'assalto!"}<small>spazio</small></button>`
    + `<button data-c="veloce">${veloce}x<small>velocità</small></button>${a.assaltabile ? '<button data-c="fortino" class="via">Assalta il fortino<small>o tutto o niente</small></button>' : ''}${cfg.fuoco ? `<button data-c="fuoco" ${a.setup.incendio ? 'disabled' : ''}>${a.setup.incendio ? 'La città brucia<small>guerra di distruzione</small>' : 'Fuoco alla città<small>distruzione e assedio</small>'}</button>` : ''}<button data-c="ritirata" class="${a.bottino().parte > 0 ? 'via' : ''}">${a.bottino().parte > 0 ? `Torna a casa<small>col ${Math.round(a.bottino().parte * 100)}% del bottino</small>` : 'Ritirata'}</button>`);
  if (a.resa) scrivi($('avviso'), DIFENDO ? `Hai chiesto la resa: la battaglia si ferma, e il nemico decide.${FAZ?.condizioni ? ` ${testoResa(FAZ.condizioni(a), 'gli assalitori')}` : ''}` : 'Il signore della città chiede la resa! La battaglia si ferma finché non rispondi.');
  else scrivi($('avviso'), avviso || (a.t === 0 && CAMPALE ? 'I tuoi sono schierati davanti alla porta, i briganti escono dal bosco. Tenete la linea e lasciate tirare gli arcieri, o caricate: 1 e 2.' : a.t === 0 ? DIFENDO ? 'Difendi la città: le mura e la guarnigione fanno da sé. Quando il nemico saccheggia il palazzo puoi mandare fuori i tuoi in schermaglia, a spese dell\'ultima difesa, o uscire tutti a combattere per la vita.' : 'Scegli un gruppo e clicca dove deve andare o che cosa deve colpire. Poi dai il via: chi non ha ordini va alla porta. Sotto le mura si muore: conviene aspettare fuori tiro che le catapulte aprano la strada.' : ''));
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
  conquista: ['Il feudo è caduto!', 'Gli ultimi difensori hanno ceduto: terre, servi e tesoro sono tuoi.'],
  rotta: ["L'assalto è respinto", 'I tuoi uomini sono in rotta: i superstiti tornano al campo.'],
  tramonto: ['È calato il sole', 'La città ha resistito fino a sera: si torna al campo.'],
  ritirata: ['Ritirata!', 'Fai suonare il corno e riporti indietro gli uomini rimasti.'],
  sbaragliati: ['Hai sbaragliato i difensori', 'Chi difendeva la città è fuggito dentro le mura: la campagna è tua.'],
  resa: ['La città si arrende!', 'Hai accettato la resa: le condizioni le detterai con un dialogo, come quello della peste (da scrivere).'],
};

const ESITI_DIFESA: Record<string, [string, string]> = {
  bottino: ['Il nemico se ne va col bottino', 'Il palazzo è saccheggiato, ma la città resta tua.'],
  conquista: ['La città è caduta!', 'Gli ultimi difensori hanno ceduto: il feudo passa al nemico.'],
  rotta: ['Il nemico è in rotta!', 'Gli assalitori fuggono verso il loro campo: la città è salva.'],
  tramonto: ['È calato il sole', 'La città ha resistito fino a sera: il nemico torna al campo.'],
  ritirata: ['Il nemico si ritira', 'Suona il corno degli assalitori: se ne vanno a mani vuote.'],
  sbaragliati: ['I tuoi sono sbaragliati', 'Chi era uscito a combattere fugge dentro le mura: il nemico resta padrone del campo.'],
  resa: ['Ti sei arreso', 'Il nemico ha accettato la resa: le sue condizioni arriveranno con un dialogo, come quello della peste (da scrivere).'],
};

/** Il conto delle distruzioni (Assalto.danni), voce per voce e in tutto. */
function danni(): string {
  const d = a.danni(), r = (x: string, y: string) => `<tr><td>${x}</td><td>${y}</td></tr>`;
  if (!d.length) return r('Da ricostruire', 'niente');
  return d.map(v => r(`${v.voce} (${v.quanti})`, `${n(v.scudi)} scudi`)).join('') + (d.length > 1 ? r('Conto delle distruzioni', `<b>${n(d.reduce((t, v) => t + v.scudi, 0))} scudi</b>`) : '');
}

function mostraFine(): void {
  const k = a.conti(), b = a.preso(), [titolo, testo] = FAZ?.esito(a) ?? (DIFENDO ? ESITI_DIFESA : ESITI)[a.fine!], r = (x: string, y: string | number) => `<tr><td>${x}</td><td>${y}</td></tr>`;
  $('fine').hidden = false;
  scrivi($('fine'), `<div>${cfg.titolo ? `<p class="chi">${cfg.titolo}</p>` : ''}<h1>${titolo}</h1><p>${testo}</p><table>${a.fine === 'conquista' || CAMPALE ? '' : r('Bottino', b.parte ? `${n(b.scudi)} scudi e ${n(b.grano)} di grano` : 'niente')}${r(CAMPALE ? 'Briganti caduti' : DIFENDO ? 'Assalitori caduti' : 'Soldati perduti', `${k.caduti} su ${setup.soldati}`)}${r(CAMPALE ? 'Dei tuoi caduti' : 'Difensori caduti', `${k.nemici} su ${a.difesa}`)}${CAMPALE ? '' : `${DIFENDO ? r('Schermaglie', a.schermaglie) : ''}${r('Mura, torri e porte abbattute', k.brecce)}${r('Case e botteghe bruciate', k.case)}${danni()}`}${a.rifiuti ? r('Rese rifiutate', a.rifiuti) : ''}${r('Durata', `${Math.round(a.t)} secondi`)}${cfg.prova ? `${r('Rango degli assalitori, poi', ranghiDopo('att', false, k.caduti / setup.soldati))}${r('Rango dei difensori, poi', ranghiDopo('dif', !a.vinta, k.nemici / Math.max(1, a.difesa)))}${r('Vittoria con le regole di oggi', `${Math.round(probabilitaRegole(setup) * 100)} su 100`)}` : ''}</table>${cfg.prova ? '<button data-c="rivincita" class="via">Riprova</button>' : '<button data-c="chiudi" class="via">Prosegui</button>'}</div>`);
}

// ---------------------------------------------------------------- comandi

function comando(c: string): void {
  if (c === 'via') {
    // con la vignetta aperta si sceglie lì (anche la battaglia): lo spazio non fa partire niente
    if (!$('vignetta').hidden) return;
    inCorso = !inCorso && !a.fine;
    if (inCorso && a.t === 0) suoni.corno();
    if (inCorso && !DIFENDO) a.assaltoGenerale();
  }
  else if (c === 'schermaglia') a.schermaglia();
  else if (c === 'fuoco' && cfg.fuoco && !DIFENDO && !a.fine && !a.setup.incendio) {
    a.setup.incendio = true;
    avviso = "Fuoco alla città! Chi entra brucia le case: è guerra di distruzione, e se vinci il tuo esercito resta all'assedio.";
    scade = clock + 6;
  }
  else if (c === 'linea' || c === 'carica') a.posta(c);
  else if (c === 'vita') a.combatti();
  else if (c === 'ruolo') {
    if (!cfg.prova) return;
    q.set('ruolo', DIFENDO ? 'attacco' : 'difesa');
    location.search = String(q);
  }
  else if (c === 'veloce') veloce = veloce === 1 ? 2 : veloce === 2 ? 0.5 : 1;
  else if (c === 'tutti') scelti = new Set(GRUPPI.map(g => g.id));
  else if (c === 'ritirata') a.ritirata();
  else if (c === 'fortino') a.combatti(true);
  else if (c === 'resa' && inCorso && a.chiediResa()) pensa = 0;
  else if (c === 'accetta' || c === 'rifiuta') {
    a.rispondiResa(c === 'accetta');
    if (c === 'rifiuta') {
      avviso = "Hai rifiutato la resa: all'assalto!";
      scade = clock + 5;
    }
  }
  else if (c === 'rivincita') ricomincia();
  else if (c === 'chiudi' && a.fine) chiudi();
}

function ricomincia(): void {
  a = new Assalto({ ...setup, seme: Math.floor(Math.random() * 1e6) });
  a.difesaAuto = !DIFENDO;
  effects.reset();
  suoni.azzera();
  schegge = [];
  segni = [];
  inCorso = false;
  sporco = true;
  avviso = '';
  $('fine').hidden = true;
  vignetta();
}

/**
 * Con le fazioni, prima della battaglia la loro vignetta con le scelte, a destra del campo già schierato: se si combatte si
 * parte subito. Nel gioco (FAZ.gioco) le altre scelte chiudono il campo, e le conta il gioco.
 */
function vignetta(): void {
  if (!cfg.prova && !FAZ?.gioco) return;
  FAZ?.avvia(a, $('vignetta'), {
    via: () => comando('via'),
    chiudi: () => chiudi(),
    esito: (titolo, testo) => {
      $('fine').hidden = false;
      scrivi($('fine'), `<div><h1>${titolo}</h1><p>${testo}</p><button data-c="rivincita" class="via">Riprova</button></div>`);
    },
  });
}

/** Gli eserciti da provare: si scelgono prima del via e restano nell'indirizzo della pagina. */
const CAMPI: [string, string, number, number, () => number][] = [
  ['fanti', 'Fanti', 10, 5000, () => setup.soldati - setup.arcieri], ['arcieri', 'Arcieri', 10, 5000, () => setup.arcieri], ['catapulte', 'Catapulte', 1, 12, () => setup.catapulte],
  ['difensori', 'Difensori', 10, 5000, () => setup.difensori], ['mura', 'Cerchie di mura', 1, 2, () => setup.mura],
];
if (!cfg.prova) $('eserciti').remove();
else if (FAZ) $('eserciti').innerHTML = FAZ.pannello();
else $('eserciti').innerHTML = `<button data-c="ruolo">${DIFENDO ? 'Difendi tu' : 'Attacchi tu'}<small>clicca per ${DIFENDO ? 'attaccare' : 'difendere'}</small></button>`
  + CAMPI.map(([id, nome, passo, max, v]) => `<label>${nome}<input id="e-${id}" type="number" min="0" max="${max}" step="${passo}" value="${v()}"></label>`).join('')
  + (['att', 'dif'] as const).map(p => `<label>Rango ${p === 'att' ? 'assalitori' : 'difensori'}<select id="r-${p}">${RANGHI.map((n, i) => `<option value="${i}"${Math.round(setup.rango[p]) === i ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`).join('');
if (cfg.prova && !FAZ) $('eserciti').addEventListener('change', () => {
  const v = Object.fromEntries(CAMPI.map(([id, , , max]) => {
    const i = $(`e-${id}`) as HTMLInputElement, x = Math.max(0, Math.min(max, Math.round(Number(i.value) || 0)));
    i.value = String(x);
    return [id, x];
  }));
  if (v.fanti + v.arcieri === 0) ($('e-fanti') as HTMLInputElement).value = String((v.fanti = 10));
  Object.assign(setup, { soldati: v.fanti + v.arcieri, arcieri: v.arcieri, catapulte: v.catapulte, difensori: v.difensori, mura: v.mura });
  for (const p of ['att', 'dif'] as const) {
    setup.rango[p] = Number(($(`r-${p}`) as HTMLSelectElement).value);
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
  if (b.dataset.g) scegli(b.dataset.g as Gruppo, e.shiftKey);
  if (b.dataset.c) comando(b.dataset.c);
});

function scegli(g: Gruppo, aggiungi: boolean): void {
  if (!aggiungi) scelti = new Set([g]);
  else if (!scelti.delete(g)) scelti.add(g);
}

// i tasti, finché la battaglia è aperta, sono suoi: il gioco sotto non li sente
ascolta(window, 'keydown', ev => {
  const e = ev as KeyboardEvent;
  if (e.target instanceof HTMLInputElement) return;
  if (!cfg.prova) e.stopPropagation();
  const n = Number(e.key);
  if (e.key === 's' || e.key === 'S') {
    if (DIFENDO) comando('schermaglia');
  }
  else if (DIFENDO && CAMPALE && (n === 1 || n === 2)) comando(n === 1 ? 'linea' : 'carica');
  else if (DIFENDO && n >= 1 && n <= 4) return;
  else if (n >= 1 && n <= 3) scegli(GRUPPI[n - 1].id, e.shiftKey);
  else if (n === 4) comando('tutti');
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
  canvas.classList.toggle('mira', !!sopra.s && !DIFENDO);
});
canvas.addEventListener('pointerup', e => {
  const t = trascina;
  trascina = null;
  if (!t || t.mosso || a.fine || DIFENDO) return;
  const m = sotto(e);
  let fatto = false;
  for (const g of scelti) {
    // fanti e arcieri insieme verso un punto: gli arcieri si fermano dietro i fanti, al riparo, e tirano da lì
    const dietro = g === 'arcieri' && !m.s && scelti.has('fanti') ? a.dietro(m.gx, m.gy) : null;
    fatto = (dietro ? a.ordina(g, dietro[0], dietro[1]) || a.ordina(g, m.gx, m.gy) : a.ordina(g, m.gx, m.gy)) || fatto;
  }
  if (!fatto && scelti.has('catapulte') && a.di('catapulte').length) {
    avviso = 'Troppo lontano: le catapulte non entrano in città.';
    scade = clock + 4;
  }
  if (fatto) segni.push({ gx: m.gx, gy: m.gy, t: 1, attacco: !!m.s });
});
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
        : fatte < ONDATE.length ? 'I carri sono carichi: torna a casa col bottino, o resta per prenderne ancora?'
        : 'Il palazzo è vuoto: torna a casa, o assalta il fortino per prendere il feudo.';
      scade = clock + 9;
      continue;
    }
    if (e.tipo === 'incursione') {
      avviso = DIFENDO ? 'Le macchine tirano sulle case: i tuoi escono dalla porta a bruciarle!' : 'Tiri sulle case: i difensori escono dalla porta contro le tue macchine!';
      scade = clock + 5;
      continue;
    }
    if (e.tipo === 'schermaglia') {
      avviso = DIFENDO ? 'I tuoi escono da dietro le case!' : 'Escono difensori da dietro le case: qualcuno dei tuoi gli va incontro.';
      scade = clock + 4;
      continue;
    }
    if (e.tipo === 'rotta') {
      avviso = DIFENDO ? (e.chi === 'difensori' ? 'I tuoi uomini si rifugiano nel palazzo!' : `Gli ${e.chi} nemici sono in rotta!`)
        : e.chi === 'difensori' ? 'I difensori fuggono nel palazzo: prendete la piazza!' : `I tuoi ${e.chi} sono in rotta: hanno perso troppi uomini!`;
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
  if (inCorso && !DIFENDO && a.vuoleArrendersi()) a.chiediResa();
  if (DIFENDO && a.resa && (pensa += dt) >= RESA.pensa) {
    const si = a.accettaResa();
    a.rispondiResa(si);
    if (!si) {
      avviso = 'Il nemico rifiuta la resa: si combatte fino in fondo!';
      scade = clock + 6;
    }
  }
  const fermo = !inCorso || !!a.resa;
  if (!fermo && !a.fine) {
    if (FAZ) FAZ.comanda(a);
    else if (DIFENDO) COMANDANTI.nemico(a);
    a.avanza(dt * veloce);
  }
  suoni.passo(a, !fermo);
  eventi();
  effects.update(dt);
  muoviSchegge(!fermo || a.fine ? dt * veloce : 0);
  segni = segni.map(s => ({ ...s, t: s.t - dt })).filter(s => s.t > 0);
  if (a.fine && !finita) mostraFine();
  finita = !!a.fine;
}

let last = 0;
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
} else vignetta();
if (cfg.subito) comando('via');
requestAnimationFrame(ciclo);
}
