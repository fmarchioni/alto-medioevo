/**
 * Le unità di Age of Empires II (atlanti di tools/assalto/aoe.mjs, in public/battaglia/aoe): fanti, arcieri, villici armati, il
 * trabucco al posto della catapulta e le unità delle fazioni, con le loro animazioni intere (cammina, colpisce, aspetta, muore).
 * Si accendono per ogni battaglia con preparaGrafica: il colore del feudo assediato, quello di chi assale, il prato.
 */
import { BATTAGLIA } from './percorsi';
import { rigaAtlante } from '../ui/citta/atlanti';
import MANIFESTO from './aoe.json';
import NOSTRO from './originali.json';
import { soldatiOriginali } from './soldati-originali';
import type { Unita } from './sim';

export type Rgb = [number, number, number];
export interface Tinte {
  /** la grafica di AoE (altrimenti i disegni classici dell'assalto) */
  aoe: boolean;
  /** il feudo assediato (l'ordine di FEUDI): il colore dei difensori e il prato */
  feudo: number;
  /** il colore di chi assale, se è una fazione (le sue unità a cavallo e l'ariete si caricano solo allora) */
  fazione?: Rgb;
  /** per le prove: un altro colore del feudo, un altro prato, un'altra grana (tools/assalto.html: ?colore, ?terreno, ?grana) */
  colore?: Rgb;
  terreno?: string;
  grana?: number;
}
export let AOE = false;
/**
 * Il colore del feudo assediato sui suoi soldati, sulle fasce delle mura e sugli stendardi (edifici-aoe.ts), dagli stemmi
 * (src/ui/stemmi.ts), uno diverso per città dove gli smalti si ripetono; ?colore=r,g,b per provarne un altro.
 */
export const COLORI_FEUDO: Rgb[] = [
  [45, 90, 220], // Taurinum: azzurro
  [190, 35, 30], // Mediolanum: la croce rossa
  [205, 155, 35], // Verona: la croce d'oro
  [25, 50, 125], // Ravenna: il mare
  [130, 30, 90], // Roma: porpora
  [220, 115, 30], // Beneventum: bandato d'oro e di rosso
  [240, 210, 90], // Neapolis: l'oro del partito
  [225, 222, 212], // Barium: argento
  [45, 40, 36], // Panormus: l'aquila nera
];
export let COLORE_FEUDO: Rgb = COLORI_FEUDO[0];
/** Il colore degli atlanti degli assalitori; diventano azzurri dove il feudo è rosso, porpora o arancio, per non confondersi. */
const ROSSO: Rgb = [205, 45, 35], AZZURRO: Rgb = [45, 90, 220];
const ROSSICCI = new Set([1, 4, 5]);
export let COLORE_ASSALTO: Rgb = ROSSO;
/** Il colore delle barre della vita: quello della squadra, schiarito se è troppo scuro per vedersi sul campo. */
const barra = (c: Rgb) => {
  const l = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255, k = l < 0.3 ? 0.55 - l : 0;
  return `rgb(${c.map(v => Math.round(v + (255 - v) * k)).join(',')})`;
};
export const BARRA = { att: '#e2482f', dif: barra(COLORE_FEUDO) };

/** la luce in più che i generatori (aoe.mjs, mura-aoe.mjs) danno agli sprite (LUCE): le parti della squadra la prendono qui */
const LUCE = 1.12;
export const carica = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = no;
  i.src = src;
});
/**
 * L'atlante `base`.png con le parti della squadra, disegnate di colore `da` (nero se tolte), ritinte di `colore` con la
 * maschera e la luce di `base`-squadra.png: si aggiunge (min(255, colore × luce) − min(255, da × luce)) × maschera × LUCE, come
 * le avrebbe tinte tools/sld.mjs.
 */
export async function tingi(base: string, colore: Rgb, da: Rgb = [0, 0, 0]): Promise<HTMLCanvasElement | HTMLImageElement> {
  const [img, sq] = await Promise.all([carica(`${base}.png`), carica(`${base}-squadra.png`)]);
  if (colore.every((v, j) => v === da[j])) return img;
  const tela = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight }), c = tela.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(sq, 0, 0);
  const m = c.getImageData(0, 0, tela.width, tela.height).data;
  c.clearRect(0, 0, tela.width, tela.height);
  c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, tela.width, tela.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!m[i] || !p[i + 3]) continue;
    const k = (m[i] / 255) * LUCE, l = (m[i + 1] / 255) * 1.8;
    for (let j = 0; j < 3; j++) p[i + j] = Math.max(0, Math.min(255, p[i + j] + (Math.min(255, colore[j] * l) - Math.min(255, da[j] * l)) * k));
  }
  c.putImageData(d, 0, 0);
  return tela;
}

type Azione = 'va' | 'colpisce' | 'fermo' | 'muore';
interface Cella { cols: number; cw: number; ch: number; ax: number; ay: number }
type Manifesto = Record<string, { scala: number; passo?: number; azioni: Record<string, Cella> }>;
const M = MANIFESTO as unknown as Manifesto;
/**
 * La serie di atlanti: quella di AoE, o i soldati originali (tools/originali, in public/battaglia/originali), che si accendono con
 * l'opzione di soldati-originali.ts. I nomi degli originali nei `fogli` cominciano con "o/", così le due serie stanno insieme.
 */
interface Serie { m: Manifesto; dove: string; prima: string }
const DI_AOE: Serie = { m: M, dove: 'aoe/', prima: '' }, ORIGINALI: Serie = { m: NOSTRO as unknown as Manifesto, dove: 'originali/', prima: 'o/' };
let serie = DI_AOE;
/** le serie già caricate coi colori di `tinti` */
const caricate = new Set<Serie>();

/** Tipo della simulazione -> unità degli atlanti. */
const NOME: Record<Unita['tipo'], string> = { fante: 'fante', arciere: 'arciere', milizia: 'milizia', catapulta: 'trabucco' };
/**
 * Tempi dell'animazione del colpo: `dura` secondi, e il colpo parte (la freccia, il fendente, il masso) a `parte` della sua durata;
 * `ogni` come STAT in sim.ts. Il prima si vede mentre manca poco al colpo (cd), il dopo subito dopo (colpo).
 */
const TEMPI: Record<Unita['tipo'], { dura: number; parte: number; ogni: number }> = {
  fante: { dura: 1, parte: 0.5, ogni: 1.2 },
  arciere: { dura: 1.3, parte: 0.65, ogni: 2.6 },
  milizia: { dura: 1, parte: 0.5, ogni: 1.3 },
  catapulta: { dura: 4, parte: 0.4, ogni: 6 },
};
/** Tessere percorse in un giro della camminata; secondi della caduta. */
const PASSO: Record<Unita['tipo'], number> = { fante: 0.75, arciere: 0.75, milizia: 0.75, catapulta: 1.6 };
const CADUTA: Record<Unita['tipo'], number> = { fante: 1.2, arciere: 1.2, milizia: 1.2, catapulta: 2.4 };

const fogli = new Map<string, HTMLCanvasElement | HTMLImageElement>();
const foglio = (n: string) => fogli.get(n);
/** quante volte si sono ricaricati gli atlanti: un atlante tinto per la battaglia di prima, arrivato tardi, non si tiene */
let giro = 0;
const metti = (n: string, p: Promise<HTMLCanvasElement | HTMLImageElement>) => {
  const mio = giro;
  void p.then(i => mio === giro && fogli.set(n, i)).catch(() => undefined);
};
const SPRITE = `${BATTAGLIA}aoe/`;
// le unità delle fazioni (cavalieri, i loro fanti, l'ariete) e dei briganti sono solo di chi assale, e servono solo contro di loro
const DI_FAZIONE = /^(cav-|fante-|ariete|brig-)/;
/** il tuo re, che riceve in città il messaggero di una fazione (campo.ts): solo di chi difende, e solo contro le fazioni */
const RE = 're';
/** la cavalleria delle guerre fra signori (Setup.cavalleria): c'è sempre, da tutte e due le parti; chi difende la ritinge dal rosso */
const CAVALLERIA = 'cav-cavaliere';
/** i colori con cui sono tinti gli atlanti caricati, per non ritingerli alla battaglia seguente se non cambiano */
let tinti = '';
let grana = 1;

/**
 * Prepara la grafica di una battaglia: colori, prato e atlanti. Gli assalitori sono disegnati rossi e i difensori con le parti
 * della squadra nere: si tingono qui. Chi assale diventa azzurro dove il feudo è rosso, porpora o arancio; una fazione ha il suo.
 */
export function preparaGrafica(t: Tinte): void {
  AOE = t.aoe;
  COLORE_FEUDO = t.colore ?? COLORI_FEUDO[t.feudo] ?? COLORI_FEUDO[0];
  COLORE_ASSALTO = t.fazione ?? (t.colore || !ROSSICCI.has(t.feudo) ? ROSSO : AZZURRO);
  BARRA.att = t.fazione ? barra(t.fazione) : COLORE_ASSALTO === ROSSO ? '#e2482f' : '#4b86ee';
  BARRA.dif = barra(COLORE_FEUDO);
  const terreno = AOE ? t.terreno ?? PRATI[t.feudo] ?? 'g_gr6' : null;
  if (terreno !== TERRENO || (t.grana ?? 1) !== grana) {
    TERRENO = terreno;
    grana = t.grana ?? 1;
    trama = undefined;
    prato = undefined;
  }
  if (!AOE) return;
  serie = soldatiOriginali() ? ORIGINALI : DI_AOE;
  const chiave = `${COLORE_FEUDO}/${COLORE_ASSALTO}/${!!t.fazione}`;
  if (chiave !== tinti) {
    tinti = chiave;
    fogli.clear();
    caricate.clear();
    giro++;
  }
  if (caricate.has(serie)) return;
  caricate.add(serie);
  if (serie === ORIGINALI) return caricaOriginali(!!t.fazione);
  for (const [nome, u] of Object.entries(M)) for (const az of Object.keys(u.azioni)) {
    if (nome === 'masso') metti('masso', carica(`${SPRITE}masso.png`));
    else if (nome === CAVALLERIA) {
      metti(`${nome}-${az}-att`, tingi(`${SPRITE}${nome}-${az}-att`, COLORE_ASSALTO, ROSSO));
      metti(`${nome}-${az}-dif`, tingi(`${SPRITE}${nome}-${az}-att`, COLORE_FEUDO, ROSSO));
    }
    else if (nome === RE) {
      if (t.fazione) metti(`${nome}-${az}-dif`, tingi(`${SPRITE}${nome}-${az}-dif`, COLORE_FEUDO));
    }
    else if (DI_FAZIONE.test(nome) && !t.fazione) continue;
    else {
      metti(`${nome}-${az}-att`, tingi(`${SPRITE}${nome}-${az}-att`, COLORE_ASSALTO, ROSSO));
      if (nome !== 'trabucco' && !DI_FAZIONE.test(nome)) metti(`${nome}-${az}-dif`, tingi(`${SPRITE}${nome}-${az}-dif`, COLORE_FEUDO));
    }
  }
}

/** I soldati originali: un atlante solo per le due parti, con la squadra nera, da tingere del colore di ciascuna. */
function caricaOriginali(fazione: boolean): void {
  const { m, dove, prima } = ORIGINALI;
  for (const [nome, u] of Object.entries(m)) for (const az of Object.keys(u.azioni)) {
    const base = `${BATTAGLIA}${dove}${nome}`;
    if (nome === 'masso') metti(`${prima}masso`, carica(`${base}.png`));
    else if (nome !== CAVALLERIA && (nome === RE || DI_FAZIONE.test(nome)) && !fazione) continue;
    else {
      if (nome !== RE) metti(`${prima}${nome}-${az}-att`, tingi(`${base}-${az}`, COLORE_ASSALTO));
      if (nome === CAVALLERIA || (nome !== 'trabucco' && !DI_FAZIONE.test(nome))) metti(`${prima}${nome}-${az}-dif`, tingi(`${base}-${az}`, COLORE_FEUDO));
    }
  }
}

/** Disegna l'unità col punto a terra in (x, y), all'istante `t` della battaglia; false se il suo atlante non è ancora pronto. */
export function unitaAoe(ctx: CanvasRenderingContext2D, u: Unita, x: number, y: number, t: number): boolean {
  // l'aspetto della fazione (Setup.aspetto); l'ariete batte ogni ARIETE.ogni secondi, i cavalli fanno passi più lunghi
  // finché gli originali non sono pronti resta l'atlante di AoE, se c'è
  const nome = u.aspetto && M[u.aspetto] ? u.aspetto : NOME[u.tipo], nostri = serie === ORIGINALI && foglio(`o/${nome}-va-${u.parte}`), { m: atlanti, prima } = nostri ? ORIGINALI : DI_AOE, m = atlanti[nome], { dura, parte, ogni } = u.ariete ? { dura: 1.6, parte: 0.5, ogni: 3 } : TEMPI[u.tipo];
  const passo = m.passo ?? (u.ariete ? 1 : u.cavallo ? 1.5 : PASSO[u.tipo]);
  let az: Azione, k: number;
  if (u.morto !== undefined) [az, k] = ['muore', Math.min(0.999, (t - u.morto) / CADUTA[u.tipo])];
  else if (u.va) [az, k] = ['va', (((u.passo / passo + u.id * 0.37) % 1) + 1) % 1];
  else if (u.colpo < (1 - parte) * dura) [az, k] = ['colpisce', parte + u.colpo / dura];
  // la rincorsa del colpo dopo: solo per chi sta combattendo (ha colpito da poco)
  else if (u.colpo < 2.5 * ogni && u.cd > 0 && u.cd < parte * dura) [az, k] = ['colpisce', parte - u.cd / dura];
  else [az, k] = ['fermo', (t * 0.25 + u.id * 0.131) % 1];
  const c = m.azioni[az], img = foglio(`${prima}${nome}-${az}-${u.parte}`);
  if (!img) return false;
  const col = Math.min(c.cols - 1, Math.floor(k * c.cols)), riga = rigaAtlante(u.fx, u.fy), s = m.scala;
  ctx.drawImage(img, col * c.cw, riga * c.ch, c.cw, c.ch, x - c.ax * s, y - c.ay * s, c.cw * s, c.ch * s);
  return true;
}

const ritratti = new Map<string, string>();
/**
 * Il ritratto di un'unità di chi assale, per i pulsanti della pulsantiera: il primo fotogramma da fermo, girata verso la città
 * (in alto a destra), ritagliato e scalato in un quadrato di `lato` pixel. Un indirizzo data:, o '' se l'atlante non è pronto.
 */
export function ritrattoAoe(nome: 'fante' | 'arciere' | 'trabucco' | 'cav-cavaliere', lato = 40): string {
  const { m: atlanti, prima } = serie, fatto = ritratti.get(`${prima}${nome}/${tinti}`);
  if (fatto) return fatto;
  const m = atlanti[nome], c = m?.azioni.fermo, img = foglio(`${prima}${nome}-fermo-att`);
  if (!AOE || !c || !img) return '';
  const riga = rigaAtlante(1, -1), tela = document.createElement('canvas');
  // il fotogramma intero, poi si ritaglia la parte non trasparente
  const t = document.createElement('canvas');
  [t.width, t.height] = [c.cw, c.ch];
  const x = t.getContext('2d')!;
  x.drawImage(img, 0, riga * c.ch, c.cw, c.ch, 0, 0, c.cw, c.ch);
  const px = x.getImageData(0, 0, c.cw, c.ch).data;
  let [x0, y0, x1, y1] = [c.cw, c.ch, -1, -1];
  for (let j = 0; j < c.ch; j++) for (let i = 0; i < c.cw; i++) if (px[(j * c.cw + i) * 4 + 3] > 20) [x0, y0, x1, y1] = [Math.min(x0, i), Math.min(y0, j), Math.max(x1, i), Math.max(y1, j)];
  if (x1 < 0) return '';
  const w = x1 - x0 + 1, h = y1 - y0 + 1, k = (lato - 4) / Math.max(w, h);
  tela.width = tela.height = lato;
  const g = tela.getContext('2d')!;
  g.imageSmoothingEnabled = k < 1;
  g.drawImage(t, x0, y0, w, h, (lato - w * k) / 2, lato - 2 - h * k, w * k, h * k);
  const url = tela.toDataURL();
  ritratti.set(`${prima}${nome}/${tinti}`, url);
  return url;
}

/** Il masso del trabucco in volo, che gira su sé stesso; false se non è pronto. */
export function massoAoe(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): boolean {
  const c = serie.m.masso.azioni.vola, img = foglio(`${serie.prima}masso`), s = 0.6;
  if (!img) return false;
  const col = Math.floor(t * 15) % c.cols;
  ctx.drawImage(img, col * c.cw, 0, c.cw, c.ch, x - c.ax * s, y - c.ay * s, c.cw * s, c.ch * s);
  return true;
}

/**
 * Il prato di AoE (tools/assalto/terreno-aoe.mjs) come trama di mondo, posata sulla griglia isometrica: il quadrato della texture
 * diventa un rombo largo il doppio che alto. Il prato dipende dal feudo (?feudo=, l'ordine di FEUDO_POS: da Taurinum a Panormus),
 * dal nord verde e pieno al sud arso; ?terreno=<nome> lo sceglie a mano (vuoto: il verde di prima); ?grana=<f>
 * ne cambia la misura (1: un px della texture grande quanto un px degli sprite). Chiama `pronto` quando l'immagine è carica.
 */
const PRATI = ['g_gr6', 'g_gr6', 'g_gr6', 'g_gr8', 'g_gr9', 'g_grs', 'g_gr3', 'g_gr7', 'g_gr5'];
export let TERRENO: string | null = null;
let trama: CanvasPattern | undefined, prato: HTMLImageElement | undefined;
export function pratoAoe(ctx: CanvasRenderingContext2D, pronto: () => void): CanvasPattern | undefined {
  if (!TERRENO || trama) return trama;
  const img = prato ??= Object.assign(new Image(), { src: `${SPRITE}terreno-${TERRENO}.png` });
  if (!img.naturalWidth) {
    img.addEventListener('load', pronto, { once: true });
    return undefined;
  }
  trama = ctx.createPattern(img, 'repeat') ?? undefined;
  // la texture di AoE è a doppia risoluzione (2048 px, qui ridotta a img.naturalWidth): a grana 1 il suo px vale quanto uno degli
  // sprite x1, cioè ~0,55 px di mondo; il lato del quadrato è la diagonale del rombo diviso √2
  const lato = (1024 * M.fante.scala * grana) / Math.SQRT2, k = lato / img.naturalWidth;
  trama?.setTransform(new DOMMatrix().scale(1, 0.5).rotate(45).scale(k));
  return trama;
}
