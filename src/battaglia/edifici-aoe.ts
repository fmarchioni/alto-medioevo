/**
 * Mura, porte e torri di Age of Empires II (atlanti di tools/assalto/mura-aoe.mjs, in public/battaglia/aoe). Ogni pezzo ha il
 * punto a terra al centro della sua tessera; i tratti si crepano al 25, 50 e 75% di danno; torri e porte crollano coi
 * 100 fotogrammi di AoE (qui CROLLO secondi) e restano macerie; i tratti, che in AoE non hanno crollo, sprofondano nella polvere.
 * I due tratti ai lati della porta diventano le sue torri, come in AoE, dove la porta è un arco fra due torri a tre tessere l'una
 * dall'altra: qui le torri sono a due, e si spostano di mezza tessera verso l'esterno (scartoTorre), con chi ci sta sopra.
 * Con l'opzione di soldati-originali.ts gli stessi pezzi sono quelli disegnati da noi, e anche i tratti si sbriciolano (crollo-no, -ne).
 */
import { BASE, BATTAGLIA } from './percorsi';
import { depthOf, TH, toWorld, TW } from '../ui/citta/iso';
import { EDIFICI_AOE } from '../ui/citta/edifici-aoe';
import { EDIFICI_ORIGINALI } from '../ui/citta/edifici-originali';
import { carica, COLORE_FEUDO, tingi, type Rgb } from './grafica-aoe';
import MANIFESTO from './edifici.json';
import NOSTRE from './edifici-originali.json';
import { soldatiOriginali } from './soldati-originali';
import type { Struttura } from './sim';

interface Pezzo { cols: number; cw: number; ch: number; ax: number; ay: number; scala: number }
const M = MANIFESTO as Record<string, Pezzo>;
/**
 * Torri, mura, porte e stendardo disegnati da noi (tools/originali/torri.ts e mura.ts, in public/battaglia/originali): stessi fotogrammi di quelli di
 * AoE, si usano con l'opzione di soldati-originali.ts. Nei `fogli` il nome comincia con "o/", così le due serie stanno insieme.
 */
const O = NOSTRE as Record<string, Pezzo>;
/** secondi del crollo di torri e porte, e dello sprofondare di un tratto */
const CROLLO = 2.6, SPROFONDA = 0.9;
/** secondi del crollo di un tratto originale: è più basso, cade prima */
const CROLLO_TRATTO = 2;
/** px di mondo di cui l'arco della porta entra nella torre di dietro */
const ENTRA = 12;
/** Lo stendardo in cima alle torri in piedi: px di mondo fra il piede della torre e quello dell'asta; secondi di un giro del vento. */
const BANDIERA: Record<string, number> = { pilastro: 92, guardia: 122 };
const SVENTOLA = 4;

const fogli = new Map<string, HTMLCanvasElement | HTMLImageElement | null>();
const foglio = (n: string) => fogli.get(n) ?? undefined;
/** L'atlante originale di un pezzo, se l'opzione è accesa e l'atlante è pronto e del colore giusto. */
const nostro = (n: string) => (O[n] && soldatiOriginali() && tinti.get(`o/${n}`) === tinta ? foglio(`o/${n}`) : undefined);
/** il colore chiesto per ultimo, e quello con cui è (o sta per essere) tinto ogni atlante: cambiando feudo si ritingono */
let tinta = '';
const tinti = new Map<string, string>();
/**
 * Carica gli atlanti e li tinge col colore del feudo (di suo quello della battaglia); `pronto` a ognuno finito (la pagina
 * ridisegna). Si può richiamare: rifà solo quelli di un altro colore, e finché non sono pronti restano quelli di prima.
 */
export function caricaEdifici(pronto: () => void, colore: Rgb = COLORE_FEUDO): void {
  const mia = (tinta = colore.join());
  const metti = (n: string, base: string) => {
    if (tinti.get(n) === mia) return;
    tinti.set(n, mia);
    void tingi(`${BATTAGLIA}${base}`, colore).then(t => {
      // arrivato tardi: nel frattempo si è chiesto un altro colore
      if (tinti.get(n) !== mia) return;
      fogli.set(n, t);
      pronto();
    }).catch(() => {
      if (tinti.get(n) === mia) tinti.delete(n);
    });
  };
  // solo la serie scelta: quella di AoE c'è solo col server di sviluppo (soldati-originali.ts)
  if (soldatiOriginali()) for (const n of Object.keys(O)) metti(`o/${n}`, `originali/edificio-${n}`);
  else for (const n of Object.keys(M)) metti(n, `aoe/edificio-${n}`);
  const dove = soldatiOriginali() ? 'edifici-originali' : 'edifici-aoe';
  if (!mulini.has(dove)) {
    mulini.set(dove, null);
    carica(`${BASE}sprites/${dove}/mulino.png`).then(i => {
      mulini.set(dove, i);
      pronto();
    }).catch(() => mulini.delete(dove));
  }
}
/** Sono pronti, nel colore chiesto per ultimo, tutti i pezzi della serie scelta? (la città aspetta questo per lasciare le mura dipinte) */
export function edificiPronti(): boolean {
  return soldatiOriginali() ? Object.keys(O).every(n => !!nostro(n)) : Object.keys(M).every(n => tinti.get(n) === tinta && !!foglio(n));
}

/**
 * Il mulino a vento della città (src/ui/citta/edifici-originali.ts, o edifici-aoe.ts), sulla riva come il mulino ad acqua che
 * sostituisce. Quello di AoE va a SCALA_MULINO; il nostro alla sua misura (px di mondo per px), un poco più grande come quello.
 */
const mulini = new Map<string, HTMLImageElement | null>();
const SCALA_MULINO = (64 / 96) * 0.75, PIU_GRANDE = SCALA_MULINO / (0.69 * EDIFICI_AOE.mulino.scala);
function disegnaMulino(ctx: CanvasRenderingContext2D, s: Struttura, cose: { d: number; f: () => void }[]): boolean {
  const nostro_ = soldatiOriginali(), img = mulini.get(nostro_ ? 'edifici-originali' : 'edifici-aoe');
  if (!img || s.giu) return false;
  const e = nostro_ ? EDIFICI_ORIGINALI.mulino : EDIFICI_AOE.mulino, k = nostro_ ? (e.mondo ?? 1) * PIU_GRANDE : SCALA_MULINO, c = toWorld(s.o.gx + s.o.size * 0.3, s.o.gy + s.o.size / 2);
  const i = Math.floor(((performance.now() / 1000 / e.durata) % 1) * e.n), sx = (i % e.cols) * e.cw, sy = Math.floor(i / e.cols) * e.ch;
  cose.push({ d: depthOf(s.o.gx, s.o.gy, s.o.size), f: () => ctx.drawImage(img, sx, sy, e.cw, e.ch, c.x - e.ax * k, c.y - e.ay * k, e.cw * k, e.ch * k) });
  return true;
}

/** Il momento in cui ogni struttura è caduta (tempo della battaglia), per il crollo: chi manca è già macerie. */
export const cadute = new WeakMap<Struttura, number>();

type Vicino = (gx: number, gy: number) => Struttura | undefined;
/** La porta accanto a un tratto di mura, lungo la cerchia: quel tratto è una torre della porta. */
export function portaAccanto(s: Struttura, vicino: Vicino): Struttura | undefined {
  if (s.o.kind !== 'mura') return undefined;
  const { gx, gy } = s.o, x = s.o.sprite === 'mura-no';
  return [x ? vicino(gx - 1, gy) : vicino(gx, gy - 1), x ? vicino(gx + 1, gy) : vicino(gx, gy + 1)].find(p => p?.o.kind === 'porta');
}

/** Di quanto, in tessere, la torre accanto alla porta si scosta dalla sua tessera: mezza, lontano dalla porta. */
export function scartoTorre(s: Struttura, vicino: Vicino): [number, number] {
  const p = portaAccanto(s, vicino);
  return p ? [(s.o.gx - p.o.gx) * 0.5, (s.o.gy - p.o.gy) * 0.5] : [0, 0];
}

/** Quanto è alto il camminamento: px di mondo sopra la tessera (gli arcieri sulle mura). */
export function quotaAoe(s: Struttura | undefined, vicino: Vicino): number {
  if (!s || s.giu) return 0;
  if (s.o.kind === 'mura' && !portaAccanto(s, vicino)) return 42;
  if (s.o.kind === 'porta') return 80;
  return 86;
}

const danno = (s: Struttura) => (s.hp >= s.max * 0.75 ? 0 : s.hp >= s.max * 0.5 ? 1 : s.hp >= s.max * 0.25 ? 2 : 3);

/** Un fotogramma di un pezzo col punto a terra in (x, y). */
function stampa(ctx: CanvasRenderingContext2D, nome: string, col: number, x: number, y: number, bassa = 0): boolean {
  const nostra = nostro(nome);
  const p = nostra ? O[nome] : M[nome], img = nostra ?? foglio(nome);
  if (!img) return false;
  const k = p.scala, disegna = (yy: number) => ctx.drawImage(img, col * p.cw, 0, p.cw, p.ch, x - p.ax * k, yy - p.ay * k, p.cw * k, p.ch * k);
  const t = bassa > 0 ? TAGLIO(nome, bassa) : null;
  if (!t) {
    disegna(y);
    return true;
  }
  // più basso: si toglie una fascia di muro a mezza altezza, parallela al piede, e la parte di sopra scende di t.b
  const linea = (dx: number) => y + t.f(dx), L = 200;
  const meta = (verso: number) => {
    ctx.beginPath();
    ctx.moveTo(x - L, linea(-L));
    ctx.lineTo(x, linea(0));
    ctx.lineTo(x + L, linea(L));
    ctx.lineTo(x + L, y + verso * 600);
    ctx.lineTo(x - L, y + verso * 600);
    ctx.closePath();
    ctx.clip();
  };
  ctx.save();
  meta(1);
  disegna(y);
  ctx.restore();
  ctx.save();
  meta(-1);
  disegna(y + t.b);
  ctx.restore();
  return true;
}

/**
 * Dove si taglia un pezzo da abbassare (Struttura.bassa): la linea, in px sopra il suo punto a terra, che segue il piede del
 * pezzo (i tratti e le porte in diagonale, le torri a V come il loro spigolo), e quanto si toglie. Le torri, alte il doppio,
 * perdono di più. Chi non è un pezzo di mura (la torre di guardia) resta com'è.
 */
function TAGLIO(nome: string, bassa: number): { f: (dx: number) => number; b: number } | null {
  if (nome === 'tratto-no' || nome === 'porta-no' || nome === 'arco-no') return { f: dx => 0.5 * dx - 14, b: bassa };
  if (nome === 'tratto-ne' || nome === 'porta-ne' || nome === 'arco-ne') return { f: dx => -0.5 * dx - 14, b: bassa };
  if (nome === 'pilastro' || nome === 'torre') return { f: dx => TH / 2 - 0.5 * Math.abs(dx) - 22, b: Math.round(bassa * 1.8) };
  return null;
}

/** Quanti fotogrammi ha un pezzo (il crollo dei tratti c'è solo fra gli originali). */
const colonne = (nome: string) => (M[nome] ?? O[nome]).cols;
/** Il fotogramma di chi crolla: 0 intero, poi il crollo, l'ultimo le macerie. */
const fotogrammaCrollo = (nome: string, s: Struttura, t: number, dura = CROLLO) => {
  if (!s.giu) return 0;
  const da = cadute.get(s), n = colonne(nome);
  return da === undefined ? n - 1 : Math.min(n - 1, 1 + Math.floor(((t - da) / dura) * (n - 2)));
};

/** Quale pezzo per una struttura forte: il nome dell'atlante e la colonna, o il tratto che sprofonda. */
function pezzo(s: Struttura, vicino: Vicino, t: number): { nome: string; col: number; giu?: number } {
  const { kind, sprite, flip } = s.o;
  if (kind === 'porta') {
    const nome = flip ? 'porta-ne' : 'porta-no';
    return { nome, col: fotogrammaCrollo(nome, s, t) };
  }
  if (sprite.startsWith('torre-guardia')) return { nome: 'guardia', col: fotogrammaCrollo('guardia', s, t) };
  if (kind === 'torre' || portaAccanto(s, vicino)) return s.giu ? { nome: 'torre', col: fotogrammaCrollo('torre', s, t) } : { nome: 'pilastro', col: danno(s) };
  const nome = sprite === 'mura-ne' ? 'tratto-ne' : 'tratto-no';
  if (!s.giu) return { nome, col: danno(s) };
  const rovina = sprite === 'mura-ne' ? 'crollo-ne' : 'crollo-no';
  if (nostro(rovina)) return { nome: rovina, col: fotogrammaCrollo(rovina, s, t, CROLLO_TRATTO) };
  const da = cadute.get(s), k = da === undefined ? 1 : (t - da) / SPROFONDA;
  return k >= 1 ? { nome: 'macerie', col: 0 } : { nome, col: 3, giu: k };
}

/** Il prisma di una tessera (il rombo alzato fino al cielo): ciò che ci sta dentro è di chi la occupa. */
function prisma(ctx: CanvasRenderingContext2D, gx: number, gy: number, dx = 0): void {
  const t = toWorld(gx, gy), su = 400;
  t.x += dx;
  ctx.moveTo(t.x - TW / 2, t.y + TH / 2 - su);
  ctx.lineTo(t.x - TW / 2, t.y + TH / 2);
  ctx.lineTo(t.x, t.y + TH);
  ctx.lineTo(t.x + TW / 2, t.y + TH / 2);
  ctx.lineTo(t.x + TW / 2, t.y + TH / 2 - su);
  ctx.closePath();
}

/**
 * Mette fra le cose da disegnare (ordinate per profondità) la struttura forte s; false se non è un pezzo di AoE o l'atlante non
 * è pronto, e allora la pagina disegna quello di prima.
 */
export function edificioAoe(ctx: CanvasRenderingContext2D, s: Struttura, vicino: Vicino, t: number, cose: { d: number; f: () => void }[]): boolean {
  if (!s.forte) return s.o.sprite === 'mulino' && disegnaMulino(ctx, s, cose);
  const { nome, col, giu } = pezzo(s, vicino, t);
  if (!foglio(nome) && !nostro(nome)) return false;
  const [sx, sy] = scartoTorre(s, vicino), c = toWorld(s.o.gx + 0.5 + sx, s.o.gy + 0.5 + sy), d = depthOf(s.o.gx, s.o.gy, 1) + sx + sy - (nome === 'macerie' || (s.giu && col === colonne(nome) - 1) ? 1 : 0);
  if (giu !== undefined) {
    // il tratto senza crollo: affonda sotto la linea di terra mentre sbiadisce
    const p = M[nome];
    cose.push({ d, f: () => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(c.x - 200, c.y + p.scala * (p.ch - p.ay) - 400, 400, 400);
      ctx.clip();
      ctx.globalAlpha = 1 - giu * 0.6;
      stampa(ctx, nome, col, c.x, c.y + giu * 40);
      ctx.restore();
    } });
    if (foglio('macerie')) cose.push({ d: d - 0.01, f: () => stampa(ctx, 'macerie', 0, c.x, c.y) });
    return true;
  }
  if (s.o.kind !== 'porta' || s.giu) {
    const bassa = s.giu ? 0 : s.bassa ?? 0;
    cose.push({ d, f: () => stampa(ctx, nome, col, c.x, c.y, bassa) });
    const alta = BANDIERA[nome], giu = TAGLIO(nome, bassa)?.b ?? 0;
    if (alta !== undefined && !s.giu && (nostro('bandiera') || foglio('bandiera'))) {
      // ogni torre col suo vento: il passo parte da un punto diverso; l'orologio è quello vero, sventola anche in pausa
      const n = (nostro('bandiera') ? O : M).bandiera.cols, i = Math.floor((performance.now() / 1000 / SVENTOLA) * n + s.o.gx * 7 + s.o.gy * 13) % n;
      cose.push({ d: d + 0.001, f: () => stampa(ctx, 'bandiera', i, c.x, c.y - alta + giu) });
    }
    return true;
  }
  // l'arco della porta sporge sulle due torri: dentro quella di dietro non si vede, salvo ENTRA px (senza, fra la torre e l'arco
  // resta una fessura; con tutto l'arco, i suoi merli passano davanti alla faccia della torre)
  const dietro = s.o.flip ? [s.o.gx, s.o.gy - 1.5] : [s.o.gx - 1.5, s.o.gy];
  cose.push({ d, f: () => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(c.x - 400, c.y - 400, 800, 800);
    prisma(ctx, dietro[0], dietro[1], (s.o.flip ? 1 : -1) * ENTRA);
    ctx.clip('evenodd');
    if (!portaAperta(ctx, s, c.x, c.y)) stampa(ctx, nome, col, c.x, c.y, s.bassa ?? 0);
    ctx.restore();
  } });
  return true;
}

/** Di quanti px (dell'atlante di AoE) sale la grata della porta aperta: abbastanza da lasciar passare un cavaliere. */
const SALE = 75;
/** quella originale sale meno: le punte restano in vista sotto l'arco */
const SALE_NOSTRA = 60;
let telaGrata: HTMLCanvasElement | undefined;

/**
 * La porta intera con la grata alzata di s.aperta (0..1): l'arco senza grata, e sopra la grata della porta chiusa spostata in su
 * e ritagliata dal varco (sotto l'arco si vede, sopra entra nel muro). Serve a chiunque passi dalla porta (campo.ts, Cancelli):
 * il messaggero della fazione, e chi esce dalla città. False se la porta è chiusa, abbattuta o gli atlanti non sono pronti.
 */
function portaAperta(ctx: CanvasRenderingContext2D, s: Struttura, x: number, y: number): boolean {
  const k = s.aperta ?? 0, l = s.o.flip ? 'ne' : 'no';
  // i tre pezzi sono della stessa serie: tutti nostri o tutti di AoE
  const tre = ['arco', 'grata', 'varco'].map(n => `${n}-${l}`), nostri = tre.map(nostro), miei = nostri.every(Boolean), S = miei ? O : M;
  if (!miei && nostri.some(Boolean)) return false;
  const [arco, grata, varco] = miei ? nostri : tre.map(foglio);
  // la porta in piedi ha un disegno solo, ferita o no (fotogrammaCrollo): la grata si alza anche se i trabucchi l'hanno colpita
  if (k <= 0 || s.giu || !arco || !grata || !varco) return false;
  stampa(ctx, `arco-${l}`, 0, x, y, s.bassa ?? 0);
  const G = S[`grata-${l}`], V = S[`varco-${l}`];
  // con la porta più bassa scende anche il varco: la grata alzata non deve vedersi davanti al muro sopra l'arco
  const giu = miei ? s.bassa ?? 0 : 0;
  const t = (telaGrata ??= document.createElement('canvas'));
  [t.width, t.height] = [V.cw, V.ch];
  const g = t.getContext('2d')!;
  g.drawImage(grata, V.ax - G.ax, V.ay - G.ay - Math.round((k * (miei ? SALE_NOSTRA : SALE) * M[`grata-${l}`].scala) / G.scala + giu / G.scala));
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(varco, 0, 0);
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(t, x - V.ax * V.scala, y - V.ay * V.scala + giu, V.cw * V.scala, V.ch * V.scala);
  return true;
}
