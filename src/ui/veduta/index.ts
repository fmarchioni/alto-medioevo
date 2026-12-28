/**
 * La veduta del reame che si allarga col rango (docs/espansione-citta.md, passo 5; prototipo tools/espansione.html): da conte
 * la città del signore, i suoi borghi e la prima città coi suoi borghi; da duca le tre città, i feudi degli altri
 * signori che cadono nella veduta e, al bordo, la direzione degli altri. Oltre la città non ci sono omini: ogni abitato è uno
 * strato fermo (drawStatic, lo stesso disegno del gioco) appoggiato sulla geografia vera (geo.ts): mare, rilievo, fiumi e laghi.
 * Fra gli abitati corrono le strade e le frecce di quello che è passato nell'anno (grano, servi, soldati).
 *
 * - Le distanze sono vere (K tessere per km), le città molto più grandi del vero: se una città cadrebbe in mare si sposta
 *   verso l'interno quel tanto che basta; i borghi stanno nel loro punto vero, o nel più vicino dove c'è posto.
 * - Il fiume di ogni città (a est, nella pianta del gioco) prosegue fuori dalla città: scende fino al mare o a un fiume vero.
 * - La camera parte dall'inquadratura del rango prima e si allarga: si vede il paese aprirsi.
 *
 * Messere e conte restano sulla città dal vivo (src/ui/citta). La veduta usa i dati del rilievo in public/geo (Terrarium,
 * AWS Open Data) e i fiumi e laghi di Natural Earth (pubblico dominio).
 */
import { borgoMalato, creaBorghi, pesteCitta } from '../../domain/borghi';
import { createPlayer } from '../../domain/turn';
import type { Player } from '../../domain/types';
import { c64ify } from '../theme';
import { stemma } from '../stemmi';
import { Assets, casaDi, edificiCitta, spriteUrl } from '../citta/assets';
import { soldatiOriginali } from '../../battaglia/soldati-originali';
import { graficaAoe } from '../citta/atlanti';
import { contadoDi, POSTI, R_CAMPI } from '../citta/contado';
import { toWorld } from '../citta/iso';
import { BANK_X, cityModel, hash, RIVER_W, tileKey, type CityModel, type Ground } from '../citta/layout';
import { drawStatic, K as RK, makeLayer, WORLD, type Mondo } from '../citta/render';
import { C0, discesa, K, MARE_FONDO, percorso, Proiezione, Rilievo, terreno, type Geo, type Pt } from './geo';
import { BORGHI_VERI, BORGHI_VICINE, FEUDI, luogoVicina, rotta, type Luogo } from './luoghi';

export type Merce = 'grano' | 'servi' | 'soldati';

/** Una città del cerchio (VICINE_DATI, dalla più vicina): nome, abitanti e la riga sotto il nome (distanza, animo). */
export interface VicinaVeduta { nome: string; gente: number; sotto: string }
/** La città di un altro signore: si disegna se cade nella veduta del granducato. */
export interface RivaleVeduta { feudo: number; model: CityModel; servi: number; sotto: string; /** la peste è nella sua città */ peste?: boolean }
/** Quel che è passato nell'anno fra due abitati (per nome: la città del signore, un suo borgo, una città vicina). */
export interface RottaVeduta { da: string; a: string; merce: Merce; quanti: number }

export interface DatiVeduta {
  feudo: number;
  /** il cerchio del signore (src/domain/contado.ts): 2 duca, 3 granduca */
  livello: number;
  /** il signore com'è nell'anno della veduta, il modello della sua città e l'anno (q) */
  player: Player;
  model: CityModel;
  q: number;
  vicine: VicinaVeduta[];
  rivali: RivaleVeduta[];
  rotte: RottaVeduta[];
  /**
   * In prova (tools/italia.html, docs/espansione-citta.md 4.4e): la carta si apre su tutta l'Italia. La terra si dipinge a
   * riquadri dove si guarda, più fini quanto più ci si avvicina; tutti i capoluoghi sono disegnati, con stemma, nome e signore;
   * la camera resta dentro l'Italia. Niente frecce al bordo: i capoluoghi si trovano muovendo la carta.
   */
  italia?: boolean;
}

/** Il centro di una città nel suo strato (toWorld(12, 12)): lo stesso per tutte, che hanno la stessa pianta di 24 × 24. */
const CENTRO = toWorld(C0, C0);
/** Raggio della città e di un borgo, in tessere: lì dev'essere terra. */
const R_CITTA = 12, R_BORGO = 6;
const BASE: string = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

// ---- i dati della geografia: si caricano una volta sola, alla prima veduta
const rl = new Rilievo();
interface Acque { fiumi: { nome: string; rango: number; p: [number, number][] }[]; laghi: { nome: string; p: [number, number][] }[] }
let acque: Acque | null = null;
let carico: Promise<void> | null = null;
const carica = () => (carico ??= Promise.all([rl.carica(`${BASE}geo`), fetch(`${BASE}geo/acque.json`).then(r => r.json())]).then(([, a]) => { acque = a as Acque; }));

// ---- gli sprite che la veduta disegna da sé
const immagine = (path: string) => { const i = new Image(); i.src = spriteUrl(path); return i; };
let ALBERI: Record<string, { img: HTMLImageElement; f: number }> | null = null;
let BARCA: HTMLImageElement | null = null;
function sprite(): void {
  ALBERI ??= Object.fromEntries(['quercia-1', 'quercia-2', 'cipresso-1', 'cipresso-2', 'cipresso-3', 'ulivo-1', 'ulivo-2', 'cespuglio-1', 'cespuglio-2']
    .map(s => [s, { img: immagine(`natura/${s}`), f: s.startsWith('cespuglio') ? 0.9 : s.startsWith('ulivo') ? 1.2 : 1.3 }]));
  // la barca della serie scelta (la nostra, o quella di AoE col server di sviluppo)
  BARCA ??= immagine(soldatiOriginali() ? 'edifici-originali/barca' : 'edifici-aoe/barca');
}
const assets = new Assets();

// ---- la tela, una sola: a ogni ridisegno della pagina torna nel segnaposto
const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : (null as unknown as HTMLCanvasElement);
let ctx: CanvasRenderingContext2D | null = null;
type Cam = { x: number; y: number; z: number };
let cam: Cam = { x: 0, y: 0, z: 0.3 }, scelta: Cam | null = null, spinta = false;
let scena: Scena | null = null, chiave = '', attesa = '';
let raf = 0, ultimo = 0, orologio = 0, cambiato = -10;

const schermo = (wx: number, wy: number) => ({ x: (wx - cam.x) * cam.z + canvas.clientWidth / 2, y: (wy - cam.y) * cam.z + canvas.clientHeight / 2 });

/** La chiave dei dati: la veduta si ricostruisce solo quando cambia. */
function chiaveDi(d: DatiVeduta): string {
  const b = (d.player.borghi ?? []).map(x => `${x.nome}:${Math.round(x.anime ?? 0)}:${x.covo ?? ''}`).join(',');
  return [d.feudo, d.livello, d.q, d.model.key, b, d.vicine.map(v => `${v.nome}:${v.gente}:${v.sotto}`).join(','), d.rivali.map(r => `${r.feudo}:${r.model.key}`).join(','),
    d.rotte.map(r => `${r.da}>${r.a}:${r.merce}:${r.quanti}`).join(','), d.italia ? 'italia' : ''].join('|');
}

/**
 * Mostra la veduta nel segnaposto: la costruisce (la prima volta carica la geografia) e la anima finché la tela è nella
 * pagina. Con gli stessi dati non rifà niente, e la camera resta dov'è.
 */
export function mostraVeduta(slot: HTMLElement, d: DatiVeduta): void {
  if (!canvas) return;
  if (!ctx) {
    // senza un vero canvas (i test della pagina) la veduta non si disegna, e la geografia non si scarica
    try { ctx = canvas.getContext('2d'); } catch { ctx = null; }
    if (!ctx) return;
    canvas.className = 'citta-canvas veduta-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'la veduta del reame');
    comandi();
  }
  if (canvas.parentElement !== slot) slot.appendChild(canvas);
  const k = chiaveDi(d);
  if (k !== chiave && k !== attesa) {
    attesa = k;
    sprite();
    void carica().then(() => {
      if (attesa !== k) return;
      scena = nuovaScena(d);
      chiave = k;
      attesa = '';
      // si parte dal rango prima, perché lo zoom out si veda
      const s = scena.inquadratura(Math.max(1, d.livello - 1));
      scena.terraDel(Math.max(1, d.livello - 1));
      cam = { x: s.x, y: s.y, z: s.z };
      scelta = null;
      cambiato = orologio;
      avvia();
    });
  }
  avvia();
}

function avvia(): void {
  if (!raf && typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(fotogramma);
}

function fotogramma(now: number): void {
  raf = 0;
  if (!ctx || !canvas.isConnected || document.hidden) { ultimo = 0; return; }
  const dt = ultimo ? Math.min(0.1, (now - ultimo) / 1000) : 0;
  ultimo = now;
  orologio += dt;
  const px = Math.min(2, window.devicePixelRatio || 1), cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (cw < 2 || ch < 2) { ultimo = 0; return; }
  if (canvas.width !== Math.round(cw * px) || canvas.height !== Math.round(ch * px)) { canvas.width = Math.round(cw * px); canvas.height = Math.round(ch * px); }
  ctx.setTransform(px, 0, 0, px, 0, 0);
  if (!scena) {
    ctx.fillStyle = '#2d6079';
    ctx.fillRect(0, 0, cw, ch);
    ctx.font = "16px 'C64 Pro Mono', monospace";
    ctx.fillStyle = '#f1e6c8';
    ctx.textAlign = 'center';
    ctx.fillText(c64ify('Si dispiega la carta del reame…'), cw / 2, ch / 2);
    ctx.textAlign = 'start';
  } else scena.disegna(dt);
  raf = requestAnimationFrame(fotogramma);
}

// rotellina e trascinamento, doppio clic per tornare all'inquadratura
function comandi(): void {
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2;
    const z = Math.max(0.005, Math.min(1.5, cam.z * Math.exp(-e.deltaY * 0.0015)));
    const wx = cam.x + mx / cam.z, wy = cam.y + my / cam.z;
    cam = { x: wx - mx / z, y: wy - my / z, z };
    scelta = { ...cam };
  }, { passive: false });
  let trascina: Pt | null = null;
  canvas.addEventListener('pointerdown', e => { trascina = { x: e.clientX, y: e.clientY }; spinta = true; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!trascina) return;
    cam = { ...cam, x: cam.x - (e.clientX - trascina.x) / cam.z, y: cam.y - (e.clientY - trascina.y) / cam.z };
    trascina = { x: e.clientX, y: e.clientY };
    scelta = { ...cam };
  });
  canvas.addEventListener('pointerup', () => { trascina = null; spinta = false; });
  canvas.addEventListener('dblclick', () => { scelta = null; });
}

interface Scena {
  inquadratura(l: number): Cam & { rect: { x0: number; y0: number; w: number; h: number } };
  terraDel(l: number): void;
  tutta?(): Cam;
  disegna(dt: number): void;
}

// ---- i pezzi della veduta: città e borghi, ciascuno col suo strato
interface Sfuma { cx: number; cy: number; rx: number; ry: number; dentro: number }
interface Pezzo {
  tipo: 'citta' | 'borgo';
  nome: string;
  abitanti: number;
  /** da che livello si vede */
  da: number;
  /** centro nel mondo della veduta */
  at: Pt;
  geo: Geo;
  /** spostamento dello strato: il suo mondo più `o` dà il mondo della veduta */
  o: Pt;
  mondo: Mondo;
  model: CityModel;
  sfuma: Sfuma;
  layer: HTMLCanvasElement | null;
  alpha: number;
  sotto?: string;
  mia?: boolean;
  rivale?: boolean;
  /** il capoluogo: l'indice in FEUDI, per lo stemma accanto al nome */
  feudo?: number;
  /** il borgo: la sua città */
  di?: Pezzo;
  /** c'è la peste: un teschio sotto il nome */
  peste?: boolean;
}
type Box = [number, number, number, number];
interface Linea { pts: Pt[]; largo: number; da: number }

/** Una città vicina disegnata come un signore di `servi` anime, con le botteghe di una città media. */
function cittadino(seme: number, servi: number): Player {
  const p = createPlayer({ name: 'x', gender: 1 } as never, seme % 9);
  p.feudo = seme;
  p.servi = servi; p.acri = Math.round(servi / 3); p.mercato = 3; p.opificio = 3; p.palazzo = 2; p.granai = 1;
  return p;
}

function nuovaScena(d: DatiVeduta): Scena {
  const x = ctx!, feudo = d.feudo, livello = d.livello, P = new Proiezione(FEUDI[feudo].lat, FEUDI[feudo].lon);
  const geoDi = (l: Luogo): Geo => ({ lat: l.lat, lon: l.lon });
  const pezzi: Pezzo[] = [];
  const dopo: (() => void)[] = [];

  /** Il posto della città: il punto vero, o il più vicino da cui la città non finisce in mare. */
  function postoCitta(g: Geo): Geo {
    const r = R_CITTA / K, c = P.km(g);
    let meglio = { g, f: rl.terraAttorno(P, g, r) };
    if (meglio.f >= 0.97) return g;
    for (let dd = 0.75; dd <= 16; dd += 0.75) {
      for (let a = 0; a < 24; a++) {
        const h = P.geoKm(c.e + Math.cos((a / 24) * Math.PI * 2) * dd, c.n + Math.sin((a / 24) * Math.PI * 2) * dd), f = rl.terraAttorno(P, h, r);
        if (f > meglio.f + 0.001) meglio = { g: h, f };
      }
      if (meglio.f >= 0.97) break;
    }
    return meglio.g;
  }

  /** Posti già presi (centro nel mondo, raggio in tessere): i borghi non ci cadono sopra. */
  const presi: { at: Pt; r: number }[] = [];
  const tessereFra = (a: Pt, b: Pt) => Math.hypot((a.y / 16 + a.x / 32 - b.y / 16 - b.x / 32) / 2, (a.y / 16 - a.x / 32 - b.y / 16 + b.x / 32) / 2);
  /** Un borgo può stare qui? Terra attorno, nessun altro abitato addosso, fuori dal fiume della città. */
  function postoBuono(citta: Pt, at: Pt, altri: Pt[]): boolean {
    const g = { gx: (at.y - citta.y) / 32 + (at.x - citta.x) / 64, gy: (at.y - citta.y) / 32 - (at.x - citta.x) / 64 };
    if (Math.abs(g.gy) < 30 && C0 + g.gx + R_BORGO > BANK_X + 1 && C0 + g.gx - R_BORGO < BANK_X + RIVER_W + 2) return false;
    if (rl.terraAttorno(P, P.geo(at), R_BORGO / K) < 0.85) return false;
    return ![...presi, ...altri.map(o => ({ at: o, r: R_BORGO }))].some(p => tessereFra(p.at, at) < p.r + R_BORGO + 2);
  }
  /** Oltre questa distanza (km) un borgo vero si avvicina alla città lungo la sua direzione, perché la contea resti raccolta. */
  const LONTANO = 30;
  /** I borghi coi nomi veri: nel loro punto, o nel più vicino dove c'è posto (il grande sceglie per primo). */
  function postiVeri(citta: Pt, veri: readonly Luogo[]): Pt[] {
    const out: Pt[] = [], c = P.km(P.geo(citta));
    for (const i of [2, 1, 0]) {
      const v = P.km(veri[i]), dx = v.e - c.e, dy = v.n - c.n, dd = Math.hypot(dx, dy), k = dd > LONTANO ? LONTANO / dd : 1;
      const e0 = c.e + dx * k, n0 = c.n + dy * k;
      let trovato: Pt | null = null;
      for (let r = 0; r <= 14 && !trovato; r += 0.75) for (let a = 0; a < (r ? 16 : 1) && !trovato; a++) {
        const at = P.mondo(P.geoKm(e0 + Math.cos((a / 16) * Math.PI * 2) * r, n0 + Math.sin((a / 16) * Math.PI * 2) * r));
        if (postoBuono(citta, at, out.filter(Boolean))) trovato = at;
      }
      if (trovato) out[i] = trovato;
    }
    return out;
  }

  /** Una città con i suoi borghi (`p.borghi`, già pronti): i borghi si sistemano dopo tutte le città. */
  function aggiungiCitta(nome: string, g0: Geo, p: Player, model: CityModel, q: number, abitanti: number, da: number, ss: number, extra: Partial<Pezzo>, veri?: readonly Luogo[]): void {
    const g = postoCitta(g0), at = P.mondo(g), o = { x: at.x - CENTRO.x, y: at.y - CENTRO.y };
    pezzi.push({ tipo: 'citta', nome, abitanti, da, at, geo: g, o, mondo: { ...WORLD, ss }, model, sfuma: { cx: CENTRO.x, cy: CENTRO.y, rx: 1000, ry: 620, dentro: 0.6 }, layer: null, alpha: 0, ...extra });
    presi.push({ at, r: R_CITTA + 4 });
    const citta = pezzi[pezzi.length - 1];
    if (!veri || !p.borghi?.length) return;
    dopo.push(() => {
      const contado = contadoDi({ ...p, contado: undefined }, q, model.seed), posti = postiVeri(at, veri);
      contado?.borghi.forEach((b, i) => {
        const dove = posti[i];
        if (!dove) return;
        presi.push({ at: dove, r: R_BORGO });
        const [cx, cy] = POSTI[i], qui = toWorld(cx, cy), ground = new Map<number, Ground>(b.ground), radura = new Set<number>();
        // nel borgo non c'è il fiume della città: dove passerebbe, prato
        for (let xx = -10; xx <= 10; xx++) for (let yy = -10; yy <= 10; yy++) {
          const gx = cx + xx, gy = cy + yy, t = tileKey(gx, gy);
          if (gx >= BANK_X && gx <= BANK_X + RIVER_W && !ground.has(t)) ground.set(t, { sprite: 'erba' });
          if (Math.hypot(xx, yy) <= R_CAMPI + 1.2 || b.ground.has(t)) radura.add(t);
        }
        const objects = b.objects.filter(ob => ob.kind !== 'mulino');
        const m: CityModel = { seed: model.seed, ground, objects, roads: [], extent: 0, core: 0, key: '', radura };
        pezzi.push({ tipo: 'borgo', nome: b.nome, abitanti: b.abitanti, da: Math.max(1, da), at: dove, geo: P.geo(dove), o: { x: dove.x - qui.x, y: dove.y - qui.y },
          mondo: { x0: qui.x - 560, y0: qui.y - 380, w: 1120, h: 820, ss: ss * 0.8 }, model: m, sfuma: { cx: qui.x, cy: qui.y + 16, rx: 500, ry: 290, dentro: 0.55 }, layer: null, alpha: 0, di: citta,
          ...(citta.mia && borgoMalato(p, i, q) ? { peste: true } : {}) });
      });
    });
  }

  // la città del signore, coi suoi borghi veri (la veduta non tocca il signore: i borghi si leggono da una copia)
  const servi = Math.max(0, Math.round(d.player.servi));
  aggiungiCitta(FEUDI[feudo].nome, geoDi(FEUDI[feudo]), { ...d.player }, d.model, d.q, servi, 0, 1.25, { mia: true, feudo, peste: pesteCitta(d.player, d.q) }, BORGHI_VERI[feudo]);
  // le città del cerchio: la prima da conte, le altre da duca; i loro borghi sono una parte della città
  d.vicine.forEach((v, k) => {
    const luogo = luogoVicina(v.nome);
    if (!luogo) return;
    const p = cittadino(20 + feudo * 3 + k, v.gente);
    p.borghi = creaBorghi(p, 1);
    const ab = [0.18, 0.25, 0.32].map(f => Math.round(v.gente * f * (0.8 + hash(feudo, k, 0, 9) * 0.4)));
    ab.forEach((a, i) => { const b = p.borghi![i]; b.anime = a; b.variazione = Math.round(a * 0.02); b.nome = BORGHI_VICINE[v.nome]?.[i].nome ?? b.nome; });
    aggiungiCitta(v.nome, geoDi(luogo), p, cityModel(p, { stagione: 'estate', mura: 1 }), 1, v.gente, k === 0 ? 2 : 3, 0.45, { sotto: v.sotto }, BORGHI_VICINE[v.nome]);
  });
  const mie = pezzi.filter(p => p.tipo === 'citta');

  // ---- l'inquadratura
  function visibile(p: Pezzo, l = livello): boolean { return l >= p.da; }
  function ingombro(p: Pezzo) { return p.tipo === 'citta' ? { x0: -950, x1: 950, y0: -520, y1: 520 } : { x0: -480, x1: 480, y0: -300, y1: 300 }; }
  function inquadratura(l = livello): Cam & { rect: { x0: number; y0: number; w: number; h: number } } {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pezzi) {
      if (!visibile(p, l) || p.rivale) continue;
      const b = ingombro(p);
      x0 = Math.min(x0, p.at.x + b.x0); x1 = Math.max(x1, p.at.x + b.x1); y0 = Math.min(y0, p.at.y + b.y0); y1 = Math.max(y1, p.at.y + b.y1);
    }
    // nel granducato resta una cornice libera tutt'attorno, per i segni degli altri feudi (orizzonte)
    const cw0 = Math.max(400, canvas.clientWidth), ch0 = Math.max(300, canvas.clientHeight);
    const bordo = l === 3 ? 150 : 110, m = 1.04, cw = cw0 - 2 * bordo, ch = ch0 - 2 * bordo;
    const z = Math.min(cw / ((x1 - x0) * m), ch / ((y1 - y0) * m)), xx = (x0 + x1) / 2, yy = (y0 + y1) / 2;
    const W = cw0 / z, H = ch0 / z;
    return { x: xx, y: yy, z, rect: { x0: xx - W * 0.75, y0: yy - H * 0.75, w: W * 1.5, h: H * 1.5 } };
  }

  // gli altri signori, se la loro città cade nel granducato: senza borghi; gli altri stanno all'orizzonte
  const vista = inquadratura(3);
  const RIVALI = new Set<number>();
  for (const r of d.rivali) {
    if (r.feudo === feudo || !FEUDI[r.feudo]) continue;
    const w = P.mondo(geoDi(FEUDI[r.feudo])), rr = vista.rect, mx = rr.w / 3 - 60 / vista.z, my = rr.h / 3 - 60 / vista.z;
    if (!d.italia && (Math.abs(w.x - vista.x) > mx || Math.abs(w.y - vista.y) > my)) continue;
    RIVALI.add(r.feudo);
    aggiungiCitta(FEUDI[r.feudo].nome, geoDi(FEUDI[r.feudo]), cittadino(r.feudo, r.servi), r.model, d.q, r.servi, 3, 0.35, { rivale: true, sotto: r.sotto, feudo: r.feudo, ...(r.peste ? { peste: true } : {}) });
  }
  // tutta l'Italia: anche i capoluoghi senza un signore in partita, come città medie
  if (d.italia) FEUDI.forEach((f, i) => {
    if (i === feudo || RIVALI.has(i)) return;
    RIVALI.add(i);
    const servi = 1800 + Math.round(hash(i, 3, 1, 9) * 1400), p = cittadino(i, servi);
    aggiungiCitta(f.nome, geoDi(f), p, cityModel(p, { stagione: 'estate', mura: 1 }), d.q, servi, 3, 0.35, { rivale: true, sotto: 'senza signore', feudo: i });
  });
  for (const f of dopo) f();

  // ---- strade e fiumi, nel mondo della veduta
  const strade: Linea[] = [];
  for (const c of pezzi.filter(p => p.tipo === 'citta')) {
    for (const b of pezzi.filter(p => p.di === c)) strade.push({ pts: percorso(rl, P, c.geo, b.geo).map(g => P.mondo(g)), largo: 22, da: b.da });
    if (!c.mia && !c.rivale) strade.push({ pts: percorso(rl, P, mie[0].geo, c.geo).map(g => P.mondo(g)), largo: 30, da: c.da });
  }
  // i fiumi si fermano dove la terra sfuma nel mare fondo, al bordo dei dati
  const fiumi: Linea[] = [];
  for (const f of acque!.fiumi) {
    let pts: Pt[] = [];
    const chiudi = () => { if (pts.length > 1) fiumi.push({ pts, largo: f.rango <= 6 ? 80 : f.rango <= 8 ? 62 : 48, da: 0 }); pts = []; };
    for (const [lon, lat] of f.p) { if (rl.dentro({ lat, lon }) > 0.6) pts.push(P.mondo({ lat, lon })); else chiudi(); }
    chiudi();
  }
  const laghi: Pt[][] = acque!.laghi.map(l => l.p.map(([lon, lat]) => P.mondo({ lat, lon })));
  // il fiume di ogni città: dove esce dalla città, dalla parte più bassa, scende al mare o a un fiume vero
  for (const c of pezzi.filter(p => p.tipo === 'citta')) {
    const s = c.sfuma, fuori = (gy: number) => { const w = toWorld(BANK_X + 1.5 + RIVER_W / 2 - 0.5, gy); return Math.hypot((w.x - s.cx) / s.rx, (w.y - s.cy) / s.ry); };
    let nord = C0, sud = C0;
    while (fuori(nord) < 0.78 && nord > -60) nord--;
    while (fuori(sud) < 0.78 && sud < 80) sud++;
    const capo = (gy: number) => { const w = toWorld(BANK_X + 1.5 + RIVER_W / 2 - 0.5, gy); return { x: w.x + c.o.x, y: w.y + c.o.y }; };
    const [a, b] = [capo(nord), capo(sud)], qa = rl.quota(P.geo(a)), qb = rl.quota(P.geo(b));
    if (Math.min(qa, qb) <= 0.5) continue;
    const foce = qa < qb ? a : b, dentro = qa < qb ? capo(nord + 5) : capo(sud - 5);
    const giu = discesa(rl, P, P.geo(foce), fiumi.map(f => f.pts), g => P.mondo(g)).map(g => P.mondo(g));
    fiumi.push({ pts: [dentro, ...giu], largo: 46, da: c.da });
  }

  // ---- il disegno degli strati (si rifà quando arrivano gli sprite), con l'orlo sfumato e il mare tolto
  const aoe = graficaAoe();
  function strato(a: Pezzo): void {
    const m = a.model;
    // le case di Age of Empires, come nel gioco (index.ts, casePerAoe: qui senza girarle verso la strada)
    const objects = aoe ? m.objects.map(o => {
      if (o.kind !== 'casa') return o;
      const s = casaDi(hash(m.seed, o.gx, o.gy, 7));
      return assets.get(s) ? { ...o, sprite: s } : o;
    }) : m.objects;
    if (!a.layer) a.layer = makeLayer(a.mondo);
    drawStatic(a.layer, { ...m, objects }, assets, undefined, a.mondo);
    const l = a.layer, lx = l.getContext('2d')!, ss = a.mondo.ss ?? 1.25, PASSO = 4;
    const mw = Math.ceil(l.width / PASSO), mh = Math.ceil(l.height / PASSO), mc = document.createElement('canvas');
    mc.width = mw;
    mc.height = mh;
    const mx = mc.getContext('2d')!, img = mx.createImageData(mw, mh), s = a.sfuma;
    for (let py = 0; py < mh; py++) for (let pxx = 0; pxx < mw; pxx++) {
      const wx = a.mondo.x0 + ((pxx + 0.5) * PASSO) / ss, wy = a.mondo.y0 + ((py + 0.5) * PASSO) / ss;
      const dd = Math.hypot((wx - s.cx) / s.rx, (wy - s.cy) / s.ry), f = dd <= s.dentro ? 1 : Math.max(0, 1 - (dd - s.dentro) / (1 - s.dentro));
      const qq = f > 0 ? rl.quota(P.geo({ x: wx + a.o.x, y: wy + a.o.y })) : 0, t = Math.max(0, Math.min(1, (qq - 0.4) / 2.5));
      img.data[(py * mw + pxx) * 4 + 3] = Math.round(255 * f * f * (3 - 2 * f) * t);
    }
    mx.putImageData(img, 0, 0);
    lx.setTransform(1, 0, 0, 1, 0, 0);
    lx.globalCompositeOperation = 'destination-in';
    lx.imageSmoothingEnabled = true;
    lx.drawImage(mc, 0, 0, mw * PASSO, mh * PASSO);
    // i laghi
    lx.globalCompositeOperation = 'destination-out';
    lx.setTransform(ss, 0, 0, ss, -(a.mondo.x0 + a.o.x) * ss, -(a.mondo.y0 + a.o.y) * ss);
    for (const lago of laghi) {
      lx.beginPath();
      lago.forEach((p, i) => (i ? lx.lineTo(p.x, p.y) : lx.moveTo(p.x, p.y)));
      lx.fill();
    }
    lx.globalCompositeOperation = 'source-over';
    lx.setTransform(1, 0, 0, 1, 0, 0);
  }
  // gli strati si disegnano un poco per volta (due per fotogramma), perché la pagina non si fermi; si rifanno quando arrivano gli sprite
  let daRifare = [...pezzi];
  let rifai = 0;
  assets.load(() => {
    clearTimeout(rifai);
    rifai = window.setTimeout(() => { daRifare = [...pezzi]; }, 350);
  });

  // ---- la terra: un disegno per livello, più fine dove l'inquadratura è più stretta
  const terre = new Map<number, { c: HTMLCanvasElement; r: { x0: number; y0: number; w: number; h: number }; ss: number }>();
  function terraDel(l: number): void {
    if (terre.has(l)) return;
    const { rect } = inquadratura(l), ss = Math.min(0.9, 2200 / rect.w, 2200 / rect.h);
    terre.set(l, { c: terreno(rl, P, rect, ss), r: rect, ss });
  }

  // ---- tutta l'Italia (d.italia): la terra a riquadri di RIQ punti, a livelli di dettaglio che raddoppiano (il primo, tutta
  // l'Italia in ~2000 punti, si dipinge subito e non si butta; gli altri dove si guarda, al più TETTO_RIQ in memoria)
  const RIQ = 256, TETTO_RIQ = 220, NUOVI_RIQ = 3;
  const confini = (() => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    // tutti i dati del rilievo (public/geo/rilievo.json: z 7, da 5,6° a 19,7° est, da 36° a 48,9° nord)
    for (let k = 0; k <= 40; k++) for (const [lat, lon] of [[36 + k * 0.3225, 5.7], [36 + k * 0.3225, 19.6], [36, 5.7 + k * 0.3475], [48.9, 5.7 + k * 0.3475]]) {
      const w = P.mondo({ lat, lon });
      x0 = Math.min(x0, w.x); x1 = Math.max(x1, w.x); y0 = Math.min(y0, w.y); y1 = Math.max(y1, w.y);
    }
    return { x0, y0, w: x1 - x0, h: y1 - y0 };
  })();
  const SS0 = 2048 / Math.max(confini.w, confini.h), LIV_MAX = Math.max(0, Math.floor(Math.log2(0.9 / SS0)));
  const riquadri = new Map<string, HTMLCanvasElement>();
  /** I riquadri del livello `lv` che cadono nello schermo: si disegnano quelli pronti, e se ne dipingono al più `budget`. */
  function riquadriDi(lv: number, budget: number): number {
    const ss = SS0 * 2 ** lv, T = RIQ / ss, cw = canvas.clientWidth, ch = canvas.clientHeight;
    const vx0 = cam.x - cw / 2 / cam.z, vx1 = cam.x + cw / 2 / cam.z, vy0 = cam.y - ch / 2 / cam.z, vy1 = cam.y + ch / 2 / cam.z;
    const i0 = Math.max(0, Math.floor((vx0 - confini.x0) / T)), i1 = Math.min(Math.ceil(confini.w / T) - 1, Math.floor((vx1 - confini.x0) / T));
    const j0 = Math.max(0, Math.floor((vy0 - confini.y0) / T)), j1 = Math.min(Math.ceil(confini.h / T) - 1, Math.floor((vy1 - confini.y0) / T));
    // dal centro verso fuori, perché il dettaglio arrivi prima dove si guarda
    const celle: [number, number][] = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) celle.push([i, j]);
    const ci = (vx0 + vx1) / 2, cj = (vy0 + vy1) / 2;
    celle.sort((a, b) => Math.hypot(confini.x0 + (a[0] + 0.5) * T - ci, confini.y0 + (a[1] + 0.5) * T - cj) - Math.hypot(confini.x0 + (b[0] + 0.5) * T - ci, confini.y0 + (b[1] + 0.5) * T - cj));
    for (const [i, j] of celle) {
      const k = `${lv}:${i},${j}`, wx = confini.x0 + i * T, wy = confini.y0 + j * T;
      let c = riquadri.get(k);
      if (!c) {
        if (budget <= 0) continue;
        budget--;
        c = terreno(rl, P, { x0: wx, y0: wy, w: T, h: T }, ss);
        riquadri.set(k, c);
        if (lv > 0 && riquadri.size > TETTO_RIQ) { const vecchio = [...riquadri.keys()].find(q => !q.startsWith('0:')); if (vecchio) riquadri.delete(vecchio); }
      } else if (lv > 0) { riquadri.delete(k); riquadri.set(k, c); }
      const s = schermo(wx, wy);
      // mezzo punto in più per lato: niente fessure fra un riquadro e l'altro
      x.drawImage(c, s.x - 0.5, s.y - 0.5, T * cam.z + 1, T * cam.z + 1);
    }
    return budget;
  }
  function terraItalia(): void {
    const px = Math.min(2, window.devicePixelRatio || 1), lv = Math.max(0, Math.min(LIV_MAX, Math.ceil(Math.log2((cam.z * px) / SS0))));
    const resto = riquadriDi(0, NUOVI_RIQ);
    if (lv > 0) riquadriDi(lv, Math.max(1, resto));
  }
  /**
   * La camera tenuta nell'inquadratura del rango: si allontana al più fin lì (oltre non c'è niente di vostro, e la terra
   * finisce nel blu), e quel che si vede non esce dalla cornice del rango; avvicinarsi si può sempre.
   */
  function dentroRango(c: Cam): Cam {
    const r = inquadratura(), cw = Math.max(400, canvas.clientWidth), ch = Math.max(300, canvas.clientHeight);
    const z = Math.max(r.z, Math.min(1.5, c.z));
    const mx = Math.max(0, (cw / r.z - cw / z) / 2), my = Math.max(0, (ch / r.z - ch / z) / 2);
    return { x: Math.max(r.x - mx, Math.min(r.x + mx, c.x)), y: Math.max(r.y - my, Math.min(r.y + my, c.y)), z };
  }
  /** L'inquadratura di tutta l'Italia, e la camera tenuta dentro. */
  function tutta(): Cam {
    const cw = Math.max(400, canvas.clientWidth), ch = Math.max(300, canvas.clientHeight);
    return { x: confini.x0 + confini.w / 2, y: confini.y0 + confini.h / 2, z: Math.min(cw / confini.w, ch / confini.h) * 1.15 };
  }
  function dentroItalia(c: Cam): Cam {
    const z = Math.max(tutta().z * 0.9, Math.min(1.5, c.z));
    return { x: Math.max(confini.x0, Math.min(confini.x0 + confini.w, c.x)), y: Math.max(confini.y0, Math.min(confini.y0 + confini.h, c.y)), z };
  }

  // ---- gli stemmi dei capoluoghi, accanto al nome (lo stesso SVG della carta del turno, src/ui/stemmi.ts)
  const stemmi = new Map<number, HTMLImageElement>();
  function stemmaDi(f: number): HTMLImageElement {
    let i = stemmi.get(f);
    if (!i) {
      i = new Image();
      i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(stemma(f, FEUDI[f].nome, 'xmlns="http://www.w3.org/2000/svg" width="100" height="120"'))}`;
      stemmi.set(f, i);
    }
    return i;
  }

  // ---- gli alberi, da vicino: boschi sul rilievo (più fitti in collina, radi in pianura), mai su abitati, fiumi e strade
  const ALBERI_DA = 0.045, LATO = 2560, ORLO = 200, PASSO_ALBERI = 30;
  const boschi = new Map<string, HTMLCanvasElement>();
  function liscio(wx: number, wy: number, s: number, salt: number): number {
    const fx = wx / s, fy = wy / s, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty), h = (i: number, j: number) => hash(salt, i, j, 77);
    return (h(x0, y0) * (1 - u) + h(x0 + 1, y0) * u) * (1 - v) + (h(x0, y0 + 1) * (1 - u) + h(x0 + 1, y0 + 1) * u) * v;
  }
  function vietato(x0: number, y0: number, w: number, h: number): (wx: number, wy: number) => boolean {
    const S = 1 / 16, c = document.createElement('canvas');
    c.width = Math.ceil(w * S);
    c.height = Math.ceil(h * S);
    const cx = c.getContext('2d', { willReadFrequently: true })!;
    cx.setTransform(S, 0, 0, S, -x0 * S, -y0 * S);
    cx.strokeStyle = cx.fillStyle = '#000';
    cx.lineCap = cx.lineJoin = 'round';
    const tratto = (pts: Pt[], largo: number) => { cx.lineWidth = largo; cx.beginPath(); pts.forEach((p, i) => (i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y))); cx.stroke(); };
    for (const f of fiumi) tratto(f.pts, f.largo + 70);
    for (const s of strade) tratto(s.pts, s.largo + 50);
    for (const l of laghi) { cx.beginPath(); l.forEach((p, i) => (i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y))); cx.fill(); }
    for (const p of pezzi) { cx.beginPath(); cx.ellipse(p.at.x, p.at.y + 16, p.sfuma.rx * 0.82, p.sfuma.ry * 0.82, 0, 0, Math.PI * 2); cx.fill(); }
    const dd = cx.getImageData(0, 0, c.width, c.height).data;
    return (wx, wy) => dd[(Math.floor((wy - y0) * S) * c.width + Math.floor((wx - x0) * S)) * 4 + 3] > 0;
  }
  function bosco(ci: number, cj: number, ss: number): HTMLCanvasElement {
    const x0 = ci * LATO, y0 = cj * LATO, c = document.createElement('canvas');
    c.width = Math.ceil((LATO + 2 * ORLO) * ss);
    c.height = Math.ceil((LATO + 2 * ORLO) * ss);
    const bx = c.getContext('2d')!, no = vietato(x0, y0, LATO, LATO);
    bx.setTransform(ss, 0, 0, ss, (ORLO - x0) * ss, (ORLO - y0) * ss);
    const posti: { x: number; y: number; s: string; flip: boolean }[] = [];
    for (let j = 0; j < LATO / PASSO_ALBERI; j++) for (let i = 0; i < LATO / PASSO_ALBERI; i++) {
      const gi = Math.round(x0 / PASSO_ALBERI) + i, gj = Math.round(y0 / PASSO_ALBERI) + j;
      const wx = x0 + (i + hash(gi, gj, 1, 3)) * PASSO_ALBERI, wy = y0 + (j + hash(gi, gj, 2, 3)) * PASSO_ALBERI;
      const g = P.geo({ x: wx, y: wy }), qq = rl.quota(g);
      if (qq <= 4 || qq > 2050 || no(wx, wy)) continue;
      const b = liscio(wx, wy, 900, 11) * 0.65 + liscio(wx, wy, 230, 12) * 0.35;
      const quanto = qq < 120 ? 0.25 : qq < 350 ? 0.5 : qq < 1700 ? 0.75 : 0.4;
      const t = Math.max(0, Math.min(1, (b - (0.62 - quanto * 0.22)) / 0.1));
      if (hash(gi, gj, 3, 3) >= t * quanto + 0.025) continue;
      const s = hash(gi, gj, 4, 3), sud = g.lat < 42.3;
      const sp = qq > 1050 ? `cipresso-${1 + Math.floor(s * 3)}`
        : qq > 380 ? (s < 0.75 ? `quercia-${1 + Math.floor(s * 2.66)}` : `cipresso-${1 + Math.floor((s - 0.75) * 12)}`)
        : sud && s < 0.45 ? `ulivo-${1 + Math.floor(s * 4.4)}` : s < 0.8 ? `quercia-${1 + Math.floor(s * 2.5) % 2}` : `cespuglio-${1 + Math.floor((s - 0.8) * 10)}`;
      posti.push({ x: wx, y: wy, s: sp, flip: hash(gi, gj, 5, 3) < 0.5 });
    }
    posti.sort((a, b) => a.y - b.y);
    for (const p of posti) {
      const a = ALBERI![p.s];
      if (!a?.img.complete || !a.img.naturalWidth) continue;
      const w = a.img.naturalWidth * RK * a.f, h = (w * a.img.naturalHeight) / a.img.naturalWidth;
      bx.fillStyle = 'rgba(20, 30, 10, .28)';
      bx.beginPath();
      bx.ellipse(p.x + w * 0.12, p.y, Math.max(7, Math.min(w, 44) * 0.48), Math.max(3, Math.min(w, 44) * 0.2), 0, 0, Math.PI * 2);
      bx.fill();
      bx.save();
      bx.translate(p.x, p.y);
      if (p.flip) bx.scale(-1, 1);
      bx.drawImage(a.img, -w / 2, -h + 2, w, h);
      bx.restore();
    }
    return c;
  }
  function alberi(alpha: number): void {
    if (alpha <= 0 || Object.values(ALBERI!).some(a => !a.img.complete)) return;
    const fine = cam.z >= 0.16, ss = fine ? 0.5 : 0.16, tetto = fine ? 16 : 60;
    const W = canvas.clientWidth / cam.z, H = canvas.clientHeight / cam.z;
    const i0 = Math.floor((cam.x - W / 2) / LATO), i1 = Math.floor((cam.x + W / 2) / LATO), j0 = Math.floor((cam.y - H / 2) / LATO), j1 = Math.floor((cam.y + H / 2 + ORLO) / LATO);
    let nuovi = 0;
    x.save();
    x.globalAlpha = alpha;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = `${fine ? 'f' : 'g'}${i},${j}`;
      let c = boschi.get(k);
      if (!c) {
        if (nuovi >= 2) continue;
        nuovi++;
        c = bosco(i, j, ss);
        boschi.set(k, c);
        const stessi = [...boschi.keys()].filter(b => b[0] === k[0]);
        if (stessi.length > tetto) boschi.delete(stessi[0]);
      } else { boschi.delete(k); boschi.set(k, c); }
      const s = schermo(i * LATO - ORLO, j * LATO - ORLO);
      x.drawImage(c, s.x, s.y, (LATO + 2 * ORLO) * cam.z, (LATO + 2 * ORLO) * cam.z);
    }
    x.restore();
  }

  // ---- i porti delle città sul mare: il molo dove la terra finisce, le barche ormeggiate e una che va e viene lungo la costa
  interface Porto { at: Pt; asse: Pt; lato: Pt; barche: { at: Pt; flip: boolean; fase: number }[]; rotta: [Pt, Pt] | null; per: Pezzo }
  const MOLO_LUNGO = 300, MOLO_LARGO = 46;
  const mareIn = (p: Pt) => rl.quota(P.geo(p)) <= 0.5;
  const porti: Porto[] = [];
  for (const c of pezzi.filter(p => p.tipo === 'citta')) {
    let mare: Pt | null = null, dir = { x: 0, y: 0 };
    for (let r = 8; r <= 40 && !mare; r += 1) for (let a = 0; a < 48 && !mare; a++) {
      const ang = (a / 48) * Math.PI * 2, w = toWorld(Math.cos(ang) * r, Math.sin(ang) * r), p = { x: c.at.x + w.x, y: c.at.y + w.y };
      if (mareIn(p) && mareIn({ x: c.at.x + w.x * 1.25, y: c.at.y + w.y * 1.25 })) { mare = p; const l = Math.hypot(w.x, w.y); dir = { x: w.x / l, y: w.y / l }; }
    }
    if (!mare) continue;
    let riva = mare;
    for (let k = 0; k < 60 && mareIn(riva); k++) riva = { x: riva.x - dir.x * 20, y: riva.y - dir.y * 20 };
    const ASSI: Pt[] = [{ x: 32, y: 16 }, { x: -32, y: 16 }, { x: -32, y: -16 }, { x: 32, y: -16 }].map(v => ({ x: v.x / Math.hypot(v.x, v.y), y: v.y / Math.hypot(v.x, v.y) }));
    const asse = ASSI.reduce((m, v) => (v.x * dir.x + v.y * dir.y > m.x * dir.x + m.y * dir.y ? v : m));
    const lato = ASSI.find(v => Math.abs(v.x * asse.x + v.y * asse.y) < 0.7)!;
    const barche: Porto['barche'] = [];
    for (const [k, dd, l] of [[0, MOLO_LUNGO * 0.75, 1], [1, MOLO_LUNGO * 0.45, -1], [2, MOLO_LUNGO + 260, 0.8], [3, MOLO_LUNGO + 420, -1.6]] as const) {
      const off = l * (MOLO_LARGO / 2 + 85), at = { x: riva.x + asse.x * dd + lato.x * off, y: riva.y + asse.y * dd + lato.y * off };
      if (mareIn(at)) barche.push({ at, flip: (lato.x * l > 0) !== (k > 1), fase: k * 1.7 });
    }
    const largo = { x: riva.x + dir.x * 900, y: riva.y + dir.y * 900 }, a = { x: largo.x - dir.y * 1400, y: largo.y + dir.x * 1400 }, b = { x: largo.x + dir.y * 1400, y: largo.y - dir.x * 1400 };
    porti.push({ at: riva, asse, lato, barche, rotta: [a, largo, b].every(mareIn) ? [a, b] : null, per: c });
  }
  function barca(bx: number, by: number, w: number, flip: boolean): void {
    const h = (w * BARCA!.naturalHeight) / BARCA!.naturalWidth;
    x.save();
    x.translate(bx, by);
    if (flip) x.scale(-1, 1);
    const e = edificiCitta().barca;
    x.drawImage(BARCA!, -w * (e.ax / e.cw), -h * (e.ay / e.ch), w, h);
    x.restore();
  }
  function molo(p: Porto): void {
    const { at, asse: a, lato: l } = p, w = MOLO_LARGO / 2;
    const pt = (dd: number, o: number) => schermo(at.x + a.x * dd + l.x * o, at.y + a.y * dd + l.y * o);
    const quad = (d0: number, d1: number, o0: number, o1: number, dy = 0) => {
      const q = [pt(d0, o0), pt(d1, o0), pt(d1, o1), pt(d0, o1)];
      x.beginPath();
      q.forEach((v, i) => (i ? x.lineTo(v.x, v.y + dy) : x.moveTo(v.x, v.y + dy)));
      x.closePath();
    };
    x.lineJoin = 'round';
    quad(20, MOLO_LUNGO, -w, w, 7 * cam.z);
    x.fillStyle = 'rgba(10, 30, 45, .35)'; x.fill();
    quad(-12, MOLO_LUNGO, -w, w);
    x.fillStyle = '#8d6a3e'; x.fill();
    x.strokeStyle = '#4a3220'; x.lineWidth = Math.max(0.6, 2.2 * cam.z); x.stroke();
    x.strokeStyle = '#6b4c2b'; x.lineWidth = Math.max(0.4, 1.2 * cam.z);
    for (let dd = 14; dd < MOLO_LUNGO; dd += 14) { const u = pt(dd, -w), v = pt(dd, w); x.beginPath(); x.moveTo(u.x, u.y); x.lineTo(v.x, v.y); x.stroke(); }
    x.fillStyle = '#3b2716';
    for (let dd = 40; dd <= MOLO_LUNGO; dd += 65) for (const o of [-w - 3, w + 3]) { const v = pt(dd, o); x.fillRect(v.x - 2.5 * cam.z, v.y - 6 * cam.z, 5 * cam.z, 12 * cam.z); }
  }
  function disegnaPorti(): void {
    if (!BARCA!.complete || cam.z < 0.02) return;
    for (const p of porti) {
      if (p.per.alpha <= 0) continue;
      const alpha = p.per.alpha * Math.min(1, (cam.z - 0.02) / 0.02);
      x.save(); x.globalAlpha = alpha; molo(p); x.restore();
      x.save();
      x.globalAlpha = alpha;
      const wb = 130 * cam.z;
      for (const b of p.barche) { const q2 = schermo(b.at.x, b.at.y + Math.sin(orologio * 1.3 + b.fase) * 3); barca(q2.x, q2.y, wb, b.flip); }
      if (p.rotta) {
        const t = (orologio / 35 + hash(p.at.x, p.at.y, 0, 8) * 2) % 2, u = t < 1 ? t : 2 - t, [a, b] = p.rotta;
        const q2 = schermo(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + Math.sin(orologio * 1.1) * 3);
        barca(q2.x, q2.y, wb * 1.15, (t < 1) === (b.x < a.x));
      }
      x.restore();
    }
  }

  // ---- le frecce di quel che è passato nell'anno (lo stesso segno della carta di fine anno, src/ui/map.ts)
  const COLORE: Record<Merce, string> = { grano: '#d9a520', servi: '#4f7fa8', soldati: '#a8322a' };
  interface Freccia { da: Pt; a: Pt; merce: Merce; quanti: string; livello: number; per: Pezzo }
  const pezzoDi = (nome: string) => pezzi.find(p => p.nome === nome && !p.rivale && (p.tipo === 'citta' ? true : p.di === mie[0] || mie.includes(p.di!)));
  const frecce: Freccia[] = [];
  for (const r of d.rotte) {
    const a = pezzoDi(r.da), b = pezzoDi(r.a);
    if (!a || !b || a === b || r.quanti <= 0) continue;
    const per = a.mia ? b : a;
    frecce.push({ da: a.at, a: b.at, merce: r.merce, quanti: Math.round(r.quanti).toLocaleString('it-IT'), livello: per.tipo === 'borgo' ? 1 : per.da, per });
  }
  function curva(a: Pt, b: Pt, piega = 0.12) {
    const dx = b.x - a.x, dy = b.y - a.y, cx = (a.x + b.x) / 2 - dy * piega, cy = (a.y + b.y) / 2 + dx * piega;
    return { at: (t: number) => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t ** 2 * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t ** 2 * b.y }) };
  }
  /** La spiga di grano, nel tondo dell'icona: lo stelo, i chicchi a coppie e le reste. */
  function spiga(): void {
    x.save();
    x.rotate(0.35);
    x.lineCap = 'round';
    x.lineWidth = 1.4; x.strokeStyle = '#3e2617';
    x.beginPath(); x.moveTo(0, 10); x.lineTo(0, -7); x.stroke();
    x.fillStyle = '#d9a520';
    for (let k = 0; k < 4; k++) {
      const y = 4 - k * 3.6, rx = 2.1 - k * 0.15, ry = 3.4 - k * 0.2;
      for (const lato of [-1, 1]) {
        x.beginPath(); x.ellipse(lato * 2.2, y, rx, ry, lato * 0.5, 0, Math.PI * 2); x.fill();
        x.lineWidth = 0.9; x.stroke();
        x.beginPath(); x.moveTo(lato * 3, y - 2.6); x.lineTo(lato * 5.2, y - 7); x.lineWidth = 0.8; x.stroke();
      }
    }
    x.beginPath(); x.ellipse(0, -8, 1.6, 2.6, 0, 0, Math.PI * 2); x.fill(); x.lineWidth = 0.9; x.stroke();
    x.beginPath(); x.moveTo(0, -10.5); x.lineTo(0, -12.5); x.stroke();
    x.restore();
  }
  function icona(ix: number, iy: number, merce: Merce): void {
    x.save();
    x.translate(ix, iy);
    x.beginPath(); x.arc(0, 0, 13, 0, Math.PI * 2); x.fillStyle = '#fff8e6'; x.fill();
    x.lineWidth = 3.5; x.strokeStyle = COLORE[merce]; x.stroke();
    x.lineWidth = 1.6; x.strokeStyle = '#3e2617';
    if (merce === 'grano') spiga(); else if (merce === 'servi') {
      x.fillStyle = '#7a5c3a';
      x.beginPath(); x.arc(0, -5, 3, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.moveTo(-5, 7); x.quadraticCurveTo(0, -4, 5, 7); x.closePath(); x.fill();
    } else {
      x.fillStyle = '#a8322a';
      x.beginPath(); x.moveTo(-6, -6); x.lineTo(6, -6); x.lineTo(6, 0); x.quadraticCurveTo(0, 8, 0, 8); x.quadraticCurveTo(-6, 4, -6, 0); x.closePath();
      x.fill(); x.stroke();
      x.beginPath(); x.moveTo(-8, 8); x.lineTo(8, -9); x.stroke();
    }
    x.restore();
  }
  function disegnaFreccia(r: Freccia, t: number, alpha: number): void {
    const a = schermo(r.da.x, r.da.y), b = schermo(r.a.x, r.a.y), k = curva(a, b);
    const t0 = 0.08, t1 = 0.92, p0 = k.at(t0), p1 = k.at(t1);
    x.save();
    x.globalAlpha = alpha;
    const tratto = () => { x.beginPath(); x.moveTo(p0.x, p0.y); for (let i = 1; i <= 24; i++) { const p = k.at(t0 + ((t1 - t0) * i) / 24); x.lineTo(p.x, p.y); } };
    x.lineCap = 'round';
    tratto(); x.strokeStyle = 'rgba(255,248,230,0.85)'; x.lineWidth = 7; x.setLineDash([]); x.stroke();
    tratto(); x.strokeStyle = COLORE[r.merce]; x.lineWidth = 3.5; x.setLineDash([10, 7]); x.lineDashOffset = -t * 30; x.stroke();
    x.setLineDash([]);
    const q2 = k.at(t1 - 0.02), dx = p1.x - q2.x, dy = p1.y - q2.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, bx = p1.x - ux * 14, by = p1.y - uy * 14;
    x.beginPath(); x.moveTo(p1.x, p1.y); x.lineTo(bx - uy * 7, by + ux * 7); x.lineTo(bx + uy * 7, by - ux * 7); x.closePath();
    x.fillStyle = COLORE[r.merce]; x.fill(); x.strokeStyle = '#fff8e6'; x.lineWidth = 1.5; x.stroke();
    const u = t0 + (t1 - t0) * ((t * 0.12 + hash(1, Math.round(r.da.x), Math.round(r.a.y), 4)) % 1), p = k.at(u);
    icona(p.x, p.y, r.merce);
    x.font = "10px 'C64 Pro Mono', monospace";
    const w = x.measureText(r.quanti).width + 10;
    x.fillStyle = '#fff8e6'; x.fillRect(p.x - w / 2, p.y + 15, w, 14);
    x.strokeStyle = COLORE[r.merce]; x.lineWidth = 1.5; x.strokeRect(p.x - w / 2, p.y + 15, w, 14);
    x.fillStyle = '#2b2118'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(r.quanti, p.x, p.y + 22.5);
    x.restore();
  }

  // ---- i cartigli coi nomi, di lato all'abitato perché non lo coprano
  const cartigli: Box[] = [];
  const libero = (b: Box, occ: Box[]) => occ.every(p => b[2] < p[0] || b[0] > p[2] || b[3] < p[1] || b[1] > p[3]);
  function misura(testo: string, sotto: string | null, grande: boolean): { w: number; h: number } {
    x.font = `${grande ? 14 : 10}px 'C64 Pro Mono', monospace`;
    const a = x.measureText(testo).width;
    x.font = "10px 'C64 Pro Mono', monospace";
    const b = sotto ? x.measureText(sotto).width : 0;
    return { w: Math.max(a, b) + 16, h: (grande ? 22 : 16) + (sotto ? 13 : 0) };
  }
  function cartiglio(cx: number, cy: number, nome: string, sotto0: string | null, grande: boolean, alpha: number): void {
    // il font C64 non ha le vocali accentate: Forli', Cefalu'
    const testo = c64ify(nome), sotto = sotto0 && c64ify(sotto0);
    const { w, h } = misura(testo, sotto, grande);
    cartigli.push([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]);
    x.save();
    x.globalAlpha = alpha;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = 'rgba(43,36,24,0.88)';
    x.fillRect(cx - w / 2, cy - h / 2, w, h);
    x.strokeStyle = grande ? '#ffd76a' : '#8a6d3b';
    x.lineWidth = grande ? 2 : 1;
    x.strokeRect(cx - w / 2, cy - h / 2, w, h);
    x.font = `${grande ? 14 : 10}px 'C64 Pro Mono', monospace`;
    x.fillStyle = grande ? '#ffd76a' : '#f1e6c8';
    x.fillText(testo, cx, cy - (sotto ? 6 : 0));
    if (sotto) {
      x.font = "10px 'C64 Pro Mono', monospace";
      x.fillStyle = '#f1e6c8';
      x.fillText(sotto, cx, cy + (grande ? 8 : 7));
    }
    x.restore();
  }
  /** Il teschio della peste, sotto il nome della città o del borgo appestato. */
  function teschio(cx: number, cy: number, alpha: number): void {
    x.save();
    x.globalAlpha = alpha;
    x.translate(cx, cy);
    x.beginPath(); x.arc(0, 0, 11, 0, Math.PI * 2); x.fillStyle = 'rgba(43,36,24,0.88)'; x.fill();
    x.lineWidth = 1.5; x.strokeStyle = '#a8322a'; x.stroke();
    x.fillStyle = '#f1e6c8';
    x.beginPath(); x.arc(0, -1.5, 6.5, Math.PI * 0.85, Math.PI * 2.15); x.lineTo(3.6, 5.5); x.lineTo(-3.6, 5.5); x.closePath(); x.fill();
    x.fillStyle = '#2b2418';
    x.beginPath(); x.ellipse(-2.6, -1.2, 1.8, 2.1, 0, 0, Math.PI * 2); x.ellipse(2.6, -1.2, 1.8, 2.1, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.moveTo(0, 1.5); x.lineTo(-1, 3.2); x.lineTo(1, 3.2); x.closePath(); x.fill();
    x.fillRect(-1.6, 4.3, 0.8, 1.2); x.fillRect(0.8, 4.3, 0.8, 1.2);
    x.restore();
  }
  function cartiglioDi(p: Pezzo, alpha: number, ingombri: Box[]): void {
    const grande = p.tipo === 'citta' && (p.mia || p.da === 2), testo = p.tipo === 'citta' ? p.nome.toUpperCase() : p.nome;
    const sotto = p.tipo === 'citta' ? `${p.abitanti.toLocaleString('it-IT')} anime${p.sotto ? ' · ' + p.sotto : ''}` : cam.z > 0.2 ? `${p.abitanti} anime` : null;
    const { w } = misura(c64ify(testo), sotto && c64ify(sotto), grande), c = schermo(p.at.x, p.at.y), lato = Math.max(p.tipo === 'citta' ? 26 : 14, (p.tipo === 'citta' ? 720 : 360) * cam.z);
    const box = (bx: number, by: number): Box => [bx - w / 2, by - 16, bx + w / 2, by + 16];
    const altri = [...cartigli, ...ingombri.filter((_, i) => i !== pezzi.indexOf(p))];
    const posti: [number, number][] = [[c.x + lato + w / 2, c.y], [c.x - lato - w / 2, c.y], [c.x, c.y + lato * 0.6 + 18], [c.x, c.y - lato * 0.6 - 18]];
    const W = canvas.clientWidth, H = canvas.clientHeight, dentro = ([bx, by]: [number, number]): [number, number] => [Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, bx)), Math.max(22, Math.min(H - 22, by))];
    const [cx, cy] = posti.map(dentro).find(([bx, by]) => libero(box(bx, by), altri)) ?? dentro(posti[0]);
    cartiglio(cx, cy, testo, sotto, grande, alpha);
    if (p.peste) {
      const h = misura(c64ify(testo), sotto && c64ify(sotto), grande).h, ty = cy + h / 2 + 13;
      teschio(cx, ty, alpha);
      cartigli.push([cx - 11, ty - 11, cx + 11, ty + 11]);
    }
    // lo stemma del capoluogo, appoggiato al lato sinistro del cartiglio
    if (p.feudo !== undefined && (d.italia || p.mia)) {
      const img = stemmaDi(p.feudo), sh = grande ? 34 : 28, sw = (sh * 100) / 120;
      if (img.complete && img.naturalWidth) { x.save(); x.globalAlpha = alpha; x.drawImage(img, cx - w / 2 - sw + 4, cy - sh / 2, sw, sh); x.restore(); }
    }
  }

  // ---- l'orizzonte del granduca: gli altri feudi, verso dove stanno
  const signoreDi = new Map(d.rivali.map(r => [r.feudo, r.sotto]));
  function orizzonte(alpha: number): void {
    const cw = canvas.clientWidth, ch = canvas.clientHeight, c = schermo(mie[0].at.x, mie[0].at.y);
    const X0 = 22, X1 = cw - 22, Y0 = 22, Y1 = ch - 22, W = 120, H = 34;
    const occ: Box[] = [[cw - 140, ch - 140, cw, ch], ...cartigli];
    const segni = FEUDI.map((f, i) => ({ f, i, r: rotta(FEUDI[feudo], f) })).filter(s => s.i !== feudo && !RIVALI.has(s.i)).sort((a, b) => a.r.km - b.r.km);
    for (const { f, i, r } of segni) {
      const w = toWorld(r.est, -r.nord), l = Math.hypot(w.x, w.y), dx = w.x / l, dy = w.y / l;
      const tx = dx > 0 ? (X1 - c.x) / dx : dx < 0 ? (X0 - c.x) / dx : Infinity, ty = dy > 0 ? (Y1 - c.y) / dy : dy < 0 ? (Y0 - c.y) / dy : Infinity;
      const t = Math.min(tx, ty), lato = tx < ty ? 'v' : 'o';
      const x0 = c.x + dx * t, y0 = c.y + dy * t;
      const box = (px: number, py: number, fila: number): Box => {
        const ff = fila * (lato === 'v' ? W + 6 : H + 6);
        const bx = lato === 'v' ? (dx > 0 ? px - 18 - W - ff : px + 18 + ff) : px - W / 2, by = lato === 'o' ? (dy > 0 ? py - 14 - H - ff : py + 14 + ff) : py - H / 2;
        return [bx, by, bx + W, by + H];
      };
      let sx = x0, sy = y0, b = box(sx, sy, 0);
      cerca: for (let fila = 0; fila < 3; fila++) for (let k = 0; k < 41; k++) {
        const s = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 12;
        const [x2, y2] = lato === 'v' ? [x0, Math.max(Y0, Math.min(Y1, y0 + s))] : [Math.max(X0, Math.min(X1, x0 + s)), y0];
        if (libero(box(x2, y2, fila), occ)) { sx = x2; sy = y2; b = box(x2, y2, fila); break cerca; }
      }
      occ.push(b);
      x.save();
      x.globalAlpha = alpha;
      x.translate(sx, sy);
      x.rotate(Math.atan2(dy, dx));
      x.beginPath(); x.moveTo(12, 0); x.lineTo(-4, -9); x.lineTo(-4, 9); x.closePath();
      x.fillStyle = '#ffd76a'; x.fill(); x.strokeStyle = '#2b2418'; x.lineWidth = 2; x.stroke();
      x.restore();
      cartiglio((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, f.nome, `${Math.round(r.km)} km${signoreDi.has(i) ? ' · ' + signoreDi.get(i) : ''}`, false, alpha);
    }
  }

  // ---- la rosa dei venti: nella veduta il nord sta in alto, come nelle carte
  function rosa(): void {
    const rx = canvas.clientWidth - 70, ry = canvas.clientHeight - 70;
    const dir = (e: number, nn: number) => ({ x: e, y: -nn });
    x.save();
    x.font = "11px 'C64 Pro Mono', monospace";
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (const [e, nn, s] of [[0, 1, 'N'], [1, 0, 'E'], [0, -1, 'S'], [-1, 0, 'O']] as const) {
      const dd = dir(e, nn);
      x.strokeStyle = s === 'N' ? '#ffd76a' : '#f1e6c8';
      x.lineWidth = s === 'N' ? 3 : 1.5;
      x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx + dd.x * 34, ry + dd.y * 34); x.stroke();
      x.fillStyle = '#2b2418'; x.fillRect(rx + dd.x * 46 - 8, ry + dd.y * 46 - 8, 16, 16);
      x.fillStyle = s === 'N' ? '#ffd76a' : '#f1e6c8'; x.fillText(s, rx + dd.x * 46, ry + dd.y * 46);
    }
    x.restore();
  }

  function linea(l: Linea, colore: string, alpha: number, minimo: number): void {
    x.save();
    x.globalAlpha = alpha;
    x.strokeStyle = colore;
    x.lineWidth = Math.max(minimo, l.largo * cam.z);
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    l.pts.forEach((p, i) => { const s = schermo(p.x, p.y); if (i) x.lineTo(s.x, s.y); else x.moveTo(s.x, s.y); });
    x.stroke();
    x.restore();
  }

  function disegna(dt: number): void {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    // gli strati che mancano, due per fotogramma
    for (let k = 0; k < 2 && daRifare.length; k++) strato(daRifare.shift()!);
    terraDel(livello);
    // la camera va verso l'inquadratura del livello: il centro piano, lo zoom in scala logaritmica, perché si veda il paese aprirsi
    const meta = scelta ?? inquadratura();
    const k = 1 - Math.exp(-dt * 1.2);
    if (!spinta) cam = { x: cam.x + (meta.x - cam.x) * k, y: cam.y + (meta.y - cam.y) * k, z: Math.exp(Math.log(cam.z) + (Math.log(meta.z) - Math.log(cam.z)) * k) };
    if (d.italia) { cam = dentroItalia(cam); if (scelta) scelta = dentroItalia(scelta); }
    // la camera non si allontana oltre il rango (si parte dal rango prima, più stretto: è già quasi tutto dentro)
    else { cam = dentroRango(cam); if (scelta) scelta = dentroRango(scelta); }
    // quel che il livello apre compare quando la camera s'è quasi allargata
    const arrivata = orologio - cambiato > 1.4;
    for (const p of pezzi) {
      const dov = visibile(p) && (p.da < livello || arrivata) ? 1 : 0;
      p.alpha += Math.sign(dov - p.alpha) * Math.min(Math.abs(dov - p.alpha), dt * (dov > p.alpha ? 1.2 : 3));
    }
    const nuovo = (da: number) => (da > 0 && da === livello ? Math.min(1, Math.max(0, (orologio - cambiato - 1.4) * 1.2)) : 1);

    x.fillStyle = d.italia ? MARE_FONDO : '#2d6079';
    x.fillRect(0, 0, cw, ch);
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    if (d.italia) terraItalia();
    for (const t of [...terre.values()].sort((a, b) => a.ss - b.ss)) {
      const s = schermo(t.r.x0, t.r.y0);
      x.drawImage(t.c, s.x, s.y, t.r.w * cam.z, t.r.h * cam.z);
    }
    x.fillStyle = '#3f7d93';
    for (const lago of laghi) {
      x.beginPath();
      lago.forEach((p, i) => { const s = schermo(p.x, p.y); if (i) x.lineTo(s.x, s.y); else x.moveTo(s.x, s.y); });
      x.fill();
    }
    for (const f of fiumi) if (livello >= f.da) linea(f, '#3f7d93', nuovo(f.da), 1.2);
    for (const s of strade) if (livello >= s.da) linea(s, '#9a8a62', nuovo(s.da) * Math.min(1, cam.z * 30), 1.4);
    alberi(Math.min(1, (cam.z - ALBERI_DA) / 0.03));
    for (const a of [...pezzi].sort((p, q) => p.at.y - q.at.y)) {
      if (!a.layer || a.alpha <= 0) continue;
      const s = schermo(a.mondo.x0 + a.o.x, a.mondo.y0 + a.o.y);
      x.globalAlpha = a.alpha;
      x.drawImage(a.layer, s.x, s.y, a.mondo.w * cam.z, a.mondo.h * cam.z);
      x.globalAlpha = 1;
    }
    disegnaPorti();
    // le frecce (dal granducato quelle dei borghi non si leggono più)
    // con tutta l'Italia, da lontano restano solo i capoluoghi: le città del cerchio e le frecce si leggono dal granducato in giù
    const lontano = !!d.italia && cam.z < inquadratura(3).z * 0.45;
    if (!lontano) for (const r of frecce) if (r.per.alpha > 0 && !(r.livello === 1 && livello === 3)) disegnaFreccia(r, orologio, r.per.alpha);
    cartigli.length = 0;
    const ingombri: Box[] = pezzi.map(p => { const c = schermo(p.at.x, p.at.y), r = (p.tipo === 'citta' ? 600 : 280) * cam.z; return [c.x - r, c.y - r * 0.6, c.x + r, c.y + r * 0.6]; });
    // con tutta l'Italia, i cartigli dei capoluoghi fuori dallo schermo non si schiacciano sul bordo
    const inVista = (p: Pezzo) => { const c = schermo(p.at.x, p.at.y); return c.x > -40 && c.y > -40 && c.x < cw + 40 && c.y < ch + 40; };
    for (const p of pezzi) if (p.alpha > 0 && p.tipo === 'citta' && (!d.italia || (inVista(p) && (!lontano || p.feudo !== undefined)))) cartiglioDi(p, p.alpha, ingombri);
    if (cam.z > 0.1 && livello < 3) for (const p of pezzi) if (p.alpha > 0 && p.tipo === 'borgo') cartiglioDi(p, p.alpha * Math.min(1, (cam.z - 0.1) / 0.05), ingombri);
    // con tutta l'Italia niente frecce al bordo: i capoluoghi si trovano muovendo la carta
    if (livello === 3 && !d.italia) orizzonte(nuovo(3));
    rosa();
    // i crediti dei dati della carta
    x.save();
    x.font = "9px 'C64 Pro Mono', monospace";
    x.fillStyle = 'rgba(241,230,200,0.7)';
    x.fillText(c64ify('rilievo: Terrarium (AWS Open Data); fiumi: Natural Earth'), 8, ch - 8);
    x.restore();
  }

  return { inquadratura, terraDel, disegna, ...(d.italia ? { tutta } : {}) };
}

/** Con tutta l'Italia (DatiVeduta.italia): la camera va su tutta l'Italia, o torna all'inquadratura del rango. */
export function vedutaItalia(tutta: boolean): void {
  if (!scena?.tutta) return;
  scelta = tutta ? scena.tutta() : null;
}
