/**
 * Vista moderna: la città del signore di turno su un canvas persistente.
 *
 * mountApp ricostruisce la pagina con innerHTML a ogni azione: il canvas è
 * creato una volta sola e, dopo ogni ridisegno, viene rimesso nel suo
 * segnaposto (showCity). La città è un plastico vivo: gli omini camminano e
 * gli effetti si muovono a ogni fotogramma, ma nulla di ciò tocca lo stato di
 * gioco. Il ciclo si ferma se il canvas non è nel documento o la scheda è
 * nascosta; con "riduci movimento" resta la veduta ferma.
 */
import { Ambiente, BESTIA } from './ambiente';
import { staParlando } from '../speaker';
import { Assets, casaAoe } from './assets';
import { CASE_AOE } from './case-aoe';
import { ATLANTE_AOE_BASE, ATLANTE_AOE_SCALA } from './atlanti-aoe';
import { ATLANTI_ORIGINALI, ORIGINALI_SCALA } from './atlanti-originali';
import { pulsanteOmini, soldatiOriginali } from '../../battaglia/soldati-originali';
import { EDIFICI_AOE } from './edifici-aoe';
import { caricaEdifici, edificioAoe } from '../../battaglia/edifici-aoe';
import { COLORI_FEUDO } from '../../battaglia/grafica-aoe';
import MURA_AOE from '../../battaglia/edifici.json';
import type { Struttura } from '../../battaglia/sim';
import { ATLANTE_BASE, ATLANTE_COLONNE, ATLANTE_SCALA, ATLANTE_RIGHE, ATLANTI, graficaAoe, PASSO_BESTIA, PASSO_PERSONA, passoAtlante, rigaAtlante } from './atlanti';
import { Effects, type Emitter } from './effects';
import { depthOf, TH, toWorld, TW } from './iso';
import { added, addedFields, BANK_X, C, hash, RIVER_W, type CityModel, type CityObject } from './layout';
import { conBorghi, type Contado } from './contado';
import { targhe } from './targhe';
import { drawFrame, drawStatic, frameFor, frameReame, K, makeLayer, MONDO_REAME, MONDO_REAME_VICINO, PEOPLE, place, VENTO, WORLD, ventoMercato, ZOOM_MAX, type Camera, type Figure, type Mondo, type Placed } from './render';
import { INCENDIO_SECONDI, placeOf, type Luogo, type Scena } from './scene';
import { advance, alLavoro, ambient, blockedOf, facing, makeWalker, PASSO_LUNGO, portaCasa, poseOf, postoReliquia, route, SOSTITUTI, stepOf, type Pt, type Walker } from './walkers';

export { cityModel } from './layout';
export { vedutaReame } from './contado';
export { INCENDIO_SECONDI, sceneOf } from './scene';
export { cityExtra } from './stato';

interface City {
  show(slot: HTMLElement, model: CityModel, scene?: Scena): void;
}

let city: City | null = null;

/**
 * Chi aspetta l'omino da prendere (Gruppo.preda, il ciambellano in fuga): `presa` al clic su di lui, `fuggita` quando
 * arriva in fondo al cammino. Lo imposta la pagina finché la scena lo chiede; null: nessuno aspetta.
 */
export interface Caccia { presa(): void; fuggita(): void }
let caccia: Caccia | null = null;
/**
 * Chi aspetta i bersagli da cliccare nella città: i focolai dell'incendio (Fuoco.spegnibili), le falle dell'argine (Scena.falle),
 * i capipopolo della rivolta (Gruppo.bersaglio). `finito` con quanti se ne sono presi, a tempo scaduto (Scena.secondi) o presi tutti.
 */
export interface Abilita { finito(presi: number): void }
let abilitaAttiva: Abilita | null = null;
export function abilitaCitta(c: Abilita | null): void {
  abilitaAttiva = c;
}
/** Chi aspetta che il messo e il signore siano l'uno davanti all'altro (Gruppo.udienza): una volta per scena. */
let udienzaAttesa: (() => void) | null = null;
export function udienzaCitta(pronta: (() => void) | null): void {
  udienzaAttesa = pronta;
}
export function cacciaPreda(c: Caccia | null): void {
  caccia = c;
}

/** Mette il canvas della città nel segnaposto e mostra il modello, con la scena della fase in corso. */
export function showCity(slot: HTMLElement, model: CityModel, scene?: Scena): void {
  (city ??= createCity()).show(slot, model, scene);
}

/** Ciò che l'ultimo modello mostrato ha aggiunto al precedente (i "momenti": un edificio appena costruito). */
export let lastAdded: CityObject[] = [];
/** Le tessere di campo appena arate (terre comprate). */
let lastFields: [number, number][] = [];

/** Sprite delle persone: si caricano con gli altri, ma non stanno nella tabella degli edifici. */
const PEOPLE_BASE = ['contadino', 'contadina', 'mercante-asino', 'soldato', 'cavaliere', 'cavaliere-pesante', 'monaco', 'signore', 'dama', 'banditore',
  'ungaro', 'saraceno', 'longobardo', 'bizantino', 'franco', 'brigante', 'contadino-retro', 'contadina-retro', 'banditore-retro', 'saraceno-retro', 'franco-retro', 'mercante-asino-retro', 'soldato-retro', 'monaco-retro', 'signore-retro', 'dama-retro', 'brigante-retro'];
/** Viste di spalle venute dopo il foglio delle persone: non hanno ancora il secondo passo. */
const PEOPLE_RETRO = ['cavaliere-retro', 'cavaliere-pesante-retro', 'ungaro-retro'];
/** Ogni figura del foglio ha anche il secondo passo della camminata ("-passo"); chi non ce l'ha resta sul primo. */
const PEOPLE_SPRITES = [...PEOPLE_BASE, ...PEOPLE_RETRO, ...PEOPLE_BASE.map(s => `${s}-passo`)];

const center = (gx: number, gy: number) => toWorld(gx + 0.5, gy + 0.5);

/** Quanto inquadrare: l'abitato con un po' di campagna attorno (i campi più lontani si vedono allontanando con la rotellina). */
const frameExtent = (m: CityModel): number => Math.min(m.extent, m.core + 1);
/** i fotogrammi al secondo di chi lavora (zappa, raccoglie, taglia): l'atlante ne ha sei per giro */
const LAVORO_FPS = 6;

const ZOOM_KEY = 'alto-medioevo/zoom';
function loadZoom(): number {
  try {
    const z = Number(localStorage.getItem(ZOOM_KEY));
    return z >= 0.5 && z <= 4 ? z : 1;
  } catch {
    return 1;
  }
}
function saveZoom(z: number): void {
  try {
    localStorage.setItem(ZOOM_KEY, String(Math.round(z * 100) / 100));
  } catch {
    /* storage non disponibile */
  }
}

function createCity(): City {
  const canvas = document.createElement('canvas');
  canvas.className = 'citta-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'la città del feudo');
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    /* ambiente senza canvas (test) */
  }
  const assets = new Assets();
  const effects = new Effects();
  const ambiente = new Ambiente();
  /** la grafica di AoE è accesa (si legge una volta: cambia solo ricaricando la pagina) */
  const aoeAcceso = graficaAoe();
  let layer: HTMLCanvasElement | null = null, layerDi: Mondo = WORLD;
  let statics: Placed[] = [];
  let model: CityModel | null = null;
  let scene: Scena | null = null;
  let folk: Walker[] = [], cast: Walker[] = [];
  /** la tessera della reliquia del santo, se c'è (Vita.reliquia): si cerca a ogni scena, come i pellegrini */
  let reliquia: Pt | null = null;
  let staticDirty = true;
  let cam: Camera | null = null;
  let raf = 0, last = 0, clock = 0, sceneAt = 0;
  // da quando c'è la tinta di adesso: la peste dura più fasi, e il cielo (con le croci) non si rifà ogni volta
  let tintAt = 0, tintNow: Scena['tinta'];
  const home = (() => {
    const p = toWorld(C + 0.5, C + 0.5);
    return { x: p.x, y: p.y - TH * 0.6 };
  })();
  // scelte del giocatore: ingrandimento (ricordato fra le partite) e punto inquadrato (null = il centro della città)
  let zoom = loadZoom();
  let view: { x: number; y: number } | null = null;
  /**
   * La veduta del reame (CityModel.contado): l'inquadratura si allarga fino ai borghi. `contado` è quel che si disegna: resta
   * finché l'inquadratura non è tornata sulla città, così i borghi non spariscono sotto gli occhi. Ingrandimento e punto
   * inquadrato sono suoi, e ogni volta ripartono dalla veduta intera.
   */
  let contado: Contado | null = null, reame = false, zoomReame = 1, viewReame: { x: number; y: number } | null = null;
  /** quando alzare la polvere sulle case nuove dei borghi (a inquadratura allargata) */
  let cantiereBorghi = Infinity;
  /** quando si è entrati nella veduta del reame, o se ne è usciti */
  let reameAt = 0;
  let unito: { m: CityModel; c: Contado; tutto: CityModel } | null = null;
  /** Ciò che si disegna: la città, e i borghi se si vedono. */
  const quadro = (m: CityModel): CityModel => {
    if (!contado) return m;
    if (unito?.m !== m || unito.c !== contado) unito = { m, c: contado, tutto: conBorghi(m, contado) };
    return unito.tutto;
  };
  const mira = (cw: number, ch: number, v = reame ? viewReame : view, z = reame ? zoomReame : zoom): Camera =>
    reame ? frameReame(cw, ch, v ?? undefined, z) : frameFor(frameExtent(model!), cw, ch, v ?? home, z);
  const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------ omini ed effetti dalla scena

  /** Nei borghi: qualcuno per le strade e verso i campi; i briganti nel covo; con la peste, nessuno. */
  const genteDeiBorghi = (m: CityModel): Walker[] => {
    if (!contado) return [];
    const tutto = quadro(m), blocked = blockedOf(tutto), out: Walker[] = [];
    for (const b of contado.borghi) {
      if (b.stato === 'peste') continue;
      const [cx, cy] = b.centro, r = (k: number, salt: number) => hash(m.seed + b.i, k, salt, 71);
      const case_ = b.objects.filter(o => o.kind === 'casa');
      const campi = [...b.ground].filter(([, g]) => g.sprite === 'arato').map(([t]): Pt => [Math.floor(t / 256) - 64, (t % 256) - 64]);
      const n = Math.min(9, Math.round(2 + Math.sqrt(b.abitanti) / 9));
      for (let k = 0; k < n && case_.length; k++) {
        const da = case_[Math.floor(r(k, 1) * case_.length)];
        const a: Pt = campi.length && r(k, 2) < 0.5 ? campi[Math.floor(r(k, 3) * campi.length)] : r(k, 4) < 0.5 ? [cx, cy + Math.round(r(k, 3) * 8 - 4)] : [cx + Math.round(r(k, 3) * 8 - 4), cy];
        const via = route(tutto, blocked, [da.gx, da.gy], a);
        if (!via || via.length < 2) continue;
        const sprite = b.stato === 'covo' ? 'brigante' : ['contadino', 'contadina', 'servo', 'portatrice'][Math.floor(r(k, 5) * 4)];
        out.push(makeWalker(`borgo-${b.i}-${k}`, sprite, via, { speed: 0.9 + r(k, 6) * 0.4, wait: r(k, 7) * 5, pause: [2 + r(k, 8) * 6, 2 + r(k, 9) * 5], side: (r(k, 10) - 0.5) * 0.36 }));
      }
    }
    // i mercanti fra la città e i borghi (non dove ci sono i briganti o la peste)
    for (const b of contado.borghi) {
      if (b.stato === 'peste' || b.stato === 'covo') continue;
      const via = route(tutto, blocked, b.centro, [C + 2, C + 2]);
      if (via && via.length > 1) out.push(makeWalker(`borgo-${b.i}-mercante`, 'mercante-asino', via, { speed: 0.9, wait: b.i * 3, pause: [5, 8], side: 0.15 }));
    }
    return out;
  };
  /** Il fumo dei camini nei borghi (qualche casa, l'opificio) e quello nero delle case bruciate nel covo; con la peste, camini spenti. */
  const fumoDeiBorghi = () => {
    for (const b of contado?.borghi ?? []) {
      if (b.stato === 'peste') continue;
      let n = 0;
      for (const o of b.objects) {
        if (o.kind !== 'opificio' && o.kind !== 'accampamento' && !(o.kind === 'casa' && hash(b.i, o.gx, o.gy, 72) < 0.25 && n++ < 5)) continue;
        const s = o.size, p = center(o.gx + (s - 1) / 2, o.gy + (s - 1) / 2);
        effects.add({ kind: 'fumo', x: p.x + 4, y: p.y - (o.kind === 'casa' ? 36 : 56), rate: o.kind === 'casa' ? 1.4 : 3, group: 'vita' });
      }
      for (const [t, g] of b.ground) if (g.sprite === 'bruciato') {
        const p = center(Math.floor(t / 256) - 64, (t % 256) - 64);
        effects.add({ kind: 'fumo', x: p.x, y: p.y - 6, rate: 2.4, spread: 12, group: 'vita' });
      }
    }
  };

  /** La vita di tutti i giorni: chi c'era e fa ancora la stessa strada continua da dov'è. */
  const populate = () => {
    if (!model || !scene) return;
    const chiave = (w: Walker) => `${w.id}|${w.path.join(';')}|${w.lavoro ?? ''}`;
    const old = new Map(folk.map(w => [chiave(w), w]));
    folk = [...ambient(model, scene.vita), ...genteDeiBorghi(model)].map(w => old.get(chiave(w)) ?? w);
    reliquia = scene.vita.reliquia ? postoReliquia(model)?.reliquia ?? null : null;
    effects.clear('vita');
    fumoDeiBorghi();
    if (scene.vita.folla < 0.3) return;
    // fumo dai camini: qualche casa, gli opifici, l'accampamento
    let n = 0;
    for (const o of model.objects) {
      const smoky = o.kind === 'opificio' || o.kind === 'accampamento' || (o.kind === 'casa' && hash(model.seed, o.gx, o.gy, 21) < 0.3 && n++ < 14);
      if (!smoky) continue;
      const s = Math.max(1, o.size), p = center(o.gx + (s - 1) / 2, o.gy + (s - 1) / 2);
      effects.add({ kind: 'fumo', x: p.x + (o.kind === 'casa' ? 4 : 10), y: p.y - (o.kind === 'casa' ? 36 : 62), rate: o.kind === 'casa' ? 1.6 : 3.5, group: 'vita' });
    }
  };

  /** Dove si è disegnata la preda nell'ultimo fotogramma: il clic la cerca lì */
  let predaVista: { w: Walker; x: number; y: number; wd: number; ht: number } | null = null;
  /** È la preda della scena (Gruppo.preda)? */
  const preda = (w: Walker) => w.id.startsWith('scena') && !!scene?.gruppi[Number(w.id.split('-')[1])]?.preda;

  /**
   * I bersagli da cliccare: i focolai (Fuoco.spegnibili) e le falle dell'argine (Scena.falle), ognuno coi suoi effetti, e gli
   * omini bersaglio (Gruppo.bersaglio, presi: `presi`); e se la prova ha già avuto il suo esito.
   */
  let focolai: { tipo: 'fuoco' | 'falla' | 'sciame'; x: number; y: number; effetti: Emitter[]; spento: boolean }[] = [];
  const presi = new Set<Walker>();
  /** È un omino bersaglio della scena (Gruppo.bersaglio)? */
  const bersaglio = (w: Walker) => w.id.startsWith('scena') && !!scene?.gruppi[Number(w.id.split('-')[1])]?.bersaglio;
  /** Dove si sono disegnati gli omini bersaglio nell'ultimo fotogramma: il clic li cerca lì */
  let bersagliVisti: { w: Walker; x: number; y: number; wd: number; ht: number }[] = [];
  let fuocoChiuso = false;
  /** È del colloquio col messo (Gruppo.udienza)? */
  const inUdienza = (w: Walker) => w.id.startsWith('scena') && !!scene?.gruppi[Number(w.id.split('-')[1])]?.udienza;
  let udienzaDetta = false;
  const quantiBersagli = () => focolai.length + cast.filter(bersaglio).length;
  const chiudiFuoco = () => {
    if (fuocoChiuso || !quantiBersagli()) return;
    fuocoChiuso = true;
    const n = focolai.filter(x => x.spento).length + presi.size;
    setTimeout(() => abilitaAttiva?.finito(n), 0);
  };
  /**
   * Dove sta il focolaio k di n sparsi: la prima metà sull'edificio (ai quattro canti di un lotto 2×2), gli altri sulle case più
   * vicine. Senza l'edificio, tutti sulle case attorno al punto.
   */
  const puntoFocolaio = (m: CityModel, dove: Luogo, k: number, n: number) => {
    const t = placeOf(m, dove), o = m.objects.find(x => x.gx === t[0] && x.gy === t[1]), sz = Math.max(1, o?.size ?? 1);
    const suEdificio = Math.ceil(n / 2);
    if (k < suEdificio) {
      const canti: [number, number][] = [[0.3, 0.3], [0.7, 0.7], [0.7, 0.3], [0.3, 0.7]], [a, b] = canti[k % 4];
      return toWorld(t[0] + sz * a, t[1] + sz * b);
    }
    const cx = t[0] + sz / 2, cy = t[1] + sz / 2;
    const case_ = m.objects.filter(x => x.kind === 'casa').sort((p, q) => Math.hypot(p.gx - cx, p.gy - cy) - Math.hypot(q.gx - cx, q.gy - cy));
    const h = case_[k - suEdificio];
    return h ? toWorld(h.gx + 0.5, h.gy + 0.5) : toWorld(cx + (k - suEdificio + 1) * 1.2, cy - 0.5);
  };

  /** Gli attori dell'imprevisto e i suoi effetti. */
  const stage = () => {
    const prima = cast;
    cast = [];
    udienzaDetta = false;
    effects.clear('scena');
    sceneAt = clock;
    if (scene?.tinta !== tintNow) {
      tintNow = scene?.tinta;
      tintAt = clock;
    }
    if (!model || !scene) return;
    const m = model, blocked = blockedOf(m);
    scene.gruppi.forEach((gr, gi) => {
      const spread = gr.da === 'case' || gr.da === 'campi';
      const shared = spread ? null : route(m, blocked, placeOf(m, gr.da), placeOf(m, gr.a));
      for (let j = 0; j < gr.n; j++) {
        let path = spread ? route(m, blocked, placeOf(m, gr.da, j + gi * 3), placeOf(m, gr.a)) : shared;
        // con la durata si parte lungo la strada, a gr.durata secondi dalla meta
        if (path && gr.durata) {
          const cum = makeWalker('', '', path).cum, resta = cum[cum.length - 1] - gr.speed * gr.durata;
          path = path.slice(Math.max(0, Math.min(path.length - 2, cum.findIndex(v => v >= resta))));
        }
        if (!path || path.length < 2) continue;
        // in doppia fila: chi sta dietro si ferma prima e parte dopo
        const row = Math.floor(j / 2), len = makeWalker('', '', path).cum.slice(-1)[0];
        const leaving = gr.mode === 'parte';
        // chi aspetta che un altro gruppo sia arrivato
        const arrivo = gr.dopo === undefined ? 0 : Math.max(0, ...cast.filter(w => w.id.startsWith(`scena-${gr.dopo}-`)).map(w => w.wait + w.stop / w.speed));
        cast.push(makeWalker(`scena-${gi}-${j}`, gr.sprite, path, {
          mode: gr.mode, speed: gr.speed * (1 + (hash(m.seed, gi, j, 41) - 0.5) * 0.08), side: gr.n > 1 ? (j % 2 ? 0.22 : -0.22) : 0, stop: len - row * 0.85,
          wait: arrivo + (gr.attesa ?? 0) + (leaving ? (Math.ceil(gr.n / 2) - 1 - row) * 0.25 : spread ? j * 0.4 : (row * 0.85) / gr.speed), ...(gr.torce ? { torch: true } : {}),
        }));
        // congedati prima di essere arrivati: tornano indietro da dove sono
        const w = cast[cast.length - 1], era = gr.udienza && leaving ? prima.find(x => x.sprite === w.sprite && x.mode === 'arriva') : undefined;
        if (era) [w.pos, w.alpha] = [Math.min(w.pos, era.pos), era.alpha];
      }
    });
    // la preda senza una strada (non dovrebbe succedere): è come se fosse fuggita
    if (scene.gruppi.some(gr => gr.preda) && !cast.some(preda)) setTimeout(() => caccia?.fuggita(), 0);
    focolai = [];
    presi.clear();
    fuocoChiuso = false;
    for (const f of scene.fuochi) for (let k = 0; k < f.n; k++) {
      if (f.sparsi) {
        const p = puntoFocolaio(m, f.dove, k, f.n);
        const fuoco = effects.add({ kind: 'fuoco', x: p.x, y: p.y - 22, rate: 34, spread: 16, group: 'scena' });
        const fumo = effects.add({ kind: 'fumo', x: p.x, y: p.y - 40, rate: 4, spread: 12, group: 'scena' });
        if (f.spegnibili) focolai.push({ tipo: 'fuoco', x: p.x, y: p.y, effetti: [fuoco, fumo], spento: false });
        continue;
      }
      const t = placeOf(m, f.dove, k), big = f.dove === 'granaio' ? 2 : 1, p = center(t[0] + (big - 1) / 2 + (f.dove === 'granaio' ? (k - 1) * 0.5 : 0), t[1] + (big - 1) / 2);
      effects.add({ kind: 'fuoco', x: p.x, y: p.y - (f.dove === 'campi' ? 4 : 26), rate: f.dove === 'campi' ? 60 : 46, spread: f.dove === 'campi' ? 30 : 26, group: 'scena' });
      effects.add({ kind: 'fumo', x: p.x, y: p.y - (f.dove === 'campi' ? 16 : 44), rate: 6, spread: 18, group: 'scena' });
    }
    if (scene.monete) {
      const t = placeOf(m, scene.monete.dove), p = center(t[0], t[1] - (scene.monete.dove === 'palazzo' ? 1 : 0));
      const to = scene.monete.verso ? placeOf(m, scene.monete.verso) : null, q = to ? center(to[0], to[1]) : null;
      effects.add({ kind: 'moneta', x: p.x, y: p.y - 30, rate: 7, spread: 26, vx: q ? Math.sign(q.x - p.x) * 46 : 0, group: 'scena' });
    }
    if (scene.polvere) {
      const t = placeOf(m, scene.polvere), p = center(t[0], t[1]);
      effects.add({ kind: 'polvere', x: p.x, y: p.y - 4, rate: 26, spread: 46, group: 'scena' });
    }
    if (scene.festa) {
      const p = center(C, C);
      effects.add({ kind: 'coriandolo', x: p.x, y: p.y - 70, rate: 55, spread: 110, group: 'scena' });
      effects.add({ kind: 'moneta', x: p.x, y: p.y - 50, rate: 5, spread: 60, group: 'scena' });
    }
    if (scene.alluvione) for (let k = 0; k < 6; k++) {
      const p = center(BANK_X - 1, 2 + k * 4);
      effects.add({ kind: 'goccia', x: p.x, y: p.y, rate: 9, spread: 60, group: 'scena' });
    }
    // le falle dell'argine: zampilli sulla riva, sparsi sul tratto che si vede (lontano dai bordi); un clic le chiude
    const inquadra = cam ?? frameNow(), vw = canvas.clientWidth, vh = canvas.clientHeight;
    const riva = Array.from({ length: 41 }, (_, k) => C - 20 + k).filter(gy => {
      if (!inquadra) return Math.abs(gy - C) <= 7;
      const p = toWorld(BANK_X - 0.4, gy), sx = (p.x - inquadra.x) * inquadra.z + vw / 2, sy = (p.y - inquadra.y) * inquadra.z + vh / 2;
      return sx > 50 && sx < vw - 50 && sy > 60 && sy < vh - 50;
    });
    for (let k = 0; k < (scene.falle ?? 0) && riva.length; k++) {
      const n = scene.falle!, gy = riva[Math.min(riva.length - 1, Math.floor(((k + 0.5) * riva.length) / n))], p = toWorld(BANK_X - 0.4, gy + (hash(m.seed, k, 3, 53) - 0.5) * 0.6);
      const getto = effects.add({ kind: 'goccia', x: p.x, y: p.y - 6, rate: 75, spread: 14, group: 'scena' });
      const schiuma = effects.add({ kind: 'polvere', x: p.x, y: p.y - 2, rate: 6, spread: 14, group: 'scena' });
      focolai.push({ tipo: 'falla', x: p.x, y: p.y, effetti: [getto, schiuma], spento: false });
    }
    // gli sciami di cavallette: sui campi che si vedono, il più possibile lontani fra loro; un clic li scaccia
    if (scene.sciami) {
      const visto = (p: { x: number; y: number }) => {
        if (!inquadra) return true;
        const sx = (p.x - inquadra.x) * inquadra.z + vw / 2, sy = (p.y - inquadra.y) * inquadra.z + vh / 2;
        return sx > 50 && sx < vw - 50 && sy > 70 && sy < vh - 50;
      };
      const campi = [...new Map(Array.from({ length: 80 }, (_, k) => placeOf(m, 'campi', k)).map(t => [`${t[0]},${t[1]}`, center(t[0], t[1])])).values()];
      const scelti: { x: number; y: number }[] = [];
      const pool = campi.filter(visto).length >= scene.sciami ? campi.filter(visto) : campi;
      while (scelti.length < scene.sciami && pool.length) {
        // il primo a caso (secondo la città), poi ogni volta il campo più lontano da quelli già presi
        const best = scelti.length ? pool.reduce((a, b) => (Math.min(...scelti.map(s => Math.hypot(s.x - b.x, s.y - b.y))) > Math.min(...scelti.map(s => Math.hypot(s.x - a.x, s.y - a.y))) ? b : a))
          : pool[Math.floor(hash(m.seed, 7, 1, 59) * pool.length)];
        scelti.push(best);
        pool.splice(pool.indexOf(best), 1);
      }
      for (const p of scelti) {
        // la nube: le cavallette e sotto un'ombra di polvere, così lo sciame si vede anche da lontano
        const nube = effects.add({ kind: 'locusta', x: p.x, y: p.y - 16, rate: 150, spread: 40, group: 'scena' });
        const ombra = effects.add({ kind: 'polvere', x: p.x, y: p.y - 4, rate: 10, spread: 34, group: 'scena' });
        focolai.push({ tipo: 'sciame', x: p.x, y: p.y, effetti: [nube, ombra], spento: false });
      }
    }
    // una prova senza bersagli (nessuna strada, nessuna riva in vista: non dovrebbe succedere) non resta appesa: nessuno preso
    if ((scene.secondi || scene.fuochi.some(f => f.spegnibili)) && !quantiBersagli()) {
      fuocoChiuso = true;
      setTimeout(() => abilitaAttiva?.finito(0), 0);
    }
  };

  /** Polvere di cantiere su ciò che è appena stato costruito. */
  const build = (news: CityObject[], fields: [number, number][] = []) => {
    // terre nuove: un po' di terra smossa su ogni zolla arata
    for (const [gx, gy] of fields) {
      const p = center(gx, gy);
      effects.add({ kind: 'polvere', x: p.x, y: p.y - 2, rate: 22, spread: 34, ttl: 2.4, group: 'momento' });
    }
    for (const o of news) {
      if (o.kind === 'covone' || o.kind === 'vigna' || o.kind === 'natura') continue;
      const s = Math.max(1, o.size), p = center(o.gx + (s - 1) / 2, o.gy + (s - 1) / 2);
      effects.add({ kind: 'polvere', x: p.x, y: p.y - 6, rate: 34 * s, spread: 44 * s, ttl: 2.4, group: 'momento' });
    }
  };

  // ------------------------------------------------------------ figure del fotogramma

  /** Chi ha l'atlante a 8 direzioni (atlanti.ts): la riga secondo la direzione, la colonna secondo il passo; niente specchio né saltello. */
  const atlasFigure = (w: Walker & { lavora?: boolean }, img: HTMLImageElement, scala = 1, linea = ATLANTE_BASE, lungo = PASSO_LUNGO.has(w.sprite) ? PASSO_BESTIA : PASSO_PERSONA): Figure | null => {
    if (w.alpha <= 0.02) return null;
    const pose = poseOf(w), p = toWorld(pose.gx, pose.gy);
    // fermo, l'omino guarda dove andava; la prima colonna è il passo a gambe quasi unite
    const riga = rigaAtlante(pose.dx, pose.dy);
    // al lavoro i fotogrammi vanno col tempo (un colpo al secondo), sfasati fra un omino e l'altro
    const col = w.lavora ? Math.floor(clock * LAVORO_FPS + w.cum.length * 1.7) % ATLANTE_COLONNE : w.moving ? passoAtlante(w.pos, lungo, w.cum.length * 0.37 + w.side * 9) : 0;
    const cw = img.naturalWidth / ATLANTE_COLONNE, ch = img.naturalHeight / ATLANTE_RIGHE;
    const wd = cw * K * PEOPLE * scala, ht = ch * K * PEOPLE * scala, base = linea * K * PEOPLE * scala;
    const x = p.x - wd / 2, y = p.y - ht + base + 3, alpha = w.alpha;
    // chi lavora ha la cella larga (la zappa, l'ascia): l'ombra resta quella di una persona
    const ombra = w.lavora ? 7 : Math.max(6, wd * 0.3);
    return {
      x: x - 2, y, w: wd + 4, h: ht + 4, depth: pose.gx + pose.gy,
      paint(c) {
        c.globalAlpha = alpha;
        c.fillStyle = 'rgba(20, 30, 10, .3)';
        c.beginPath();
        c.ellipse(p.x, p.y + 2, ombra, ombra * 0.37, 0, 0, Math.PI * 2);
        c.fill();
        c.drawImage(img, col * cw, riga * ch, cw, ch, x, y, wd, ht);
        c.globalAlpha = 1;
      },
    };
  };

  const walkerFigure = (w: Walker & { lavora?: boolean }, dt: number): Figure | null => {
    // fermo al lavoro (il campo, l'albero) o di ritorno con un altro carico: lo sprite di quel momento.
    // Al lavoro guarda dove andava (la direzione è già girata verso casa) e i fotogrammi vanno col tempo
    if (alLavoro(w)) return walkerFigure({ ...w, sprite: w.lavoro!, lavoro: undefined, ritorno: undefined, dir: 1, lavora: true }, dt);
    if (w.ritorno && w.dir < 0) return walkerFigure({ ...w, sprite: w.ritorno, ritorno: undefined, lavoro: undefined }, dt);
    // la prova con gli omini di Age of Empires II (atlanti.ts, graficaAoe): c'è l'atlante solo se è acceso
    const aoe = w.torch ? undefined : assets.get(`aoe:${w.sprite}`);
    // gli omini originali, se accesi; finché non arrivano restano quelli di AoE
    const nostro = aoe && soldatiOriginali() ? assets.get(`originale:${w.sprite}`) : undefined;
    if (nostro) return atlasFigure(w, nostro, ORIGINALI_SCALA, ATLANTI_ORIGINALI[w.sprite].base, ATLANTI_ORIGINALI[w.sprite].passo);
    if (aoe) return atlasFigure(w, aoe, ATLANTE_AOE_SCALA[w.sprite], ATLANTE_AOE_BASE[w.sprite]);
    // i paesani che solo AoE disegna: senza, si mostrano come il contadino o la contadina
    if (SOSTITUTI[w.sprite]) return walkerFigure({ ...w, sprite: SOSTITUTI[w.sprite], lavora: false }, dt);
    // il banditore dipinto stona fra gli omini di AoE, che non ne hanno uno: con quella grafica non c'è
    if (w.sprite === 'banditore' && aoeAcceso) return null;
    const atlante = ATLANTI[w.sprite] ? assets.get(`atlante:${ATLANTI[w.sprite]}`) : undefined;
    if (atlante && !w.torch) return atlasFigure(w, atlante, ATLANTE_SCALA[ATLANTI[w.sprite]] ?? 1);
    const pose = poseOf(w), f = facing(w.sprite, pose.dx, pose.dy);
    // camminata: due fotogrammi alternati secondo la strada fatta, con un saltello sul secondo; sfasati fra un omino e l'altro
    const step = w.moving ? stepOf(w.sprite, w.pos, w.cum.length * 0.37 + w.side * 9) : 0;
    const img = (step ? assets.get(`${f.sprite}-passo`) : undefined) ?? assets.get(f.sprite) ?? assets.get(w.sprite);
    if (!img || w.alpha <= 0.02) return null;
    const p = toWorld(pose.gx, pose.gy);
    const wd = img.naturalWidth * K * PEOPLE, ht = img.naturalHeight * K * PEOPLE;
    const bob = step ? 1.6 : 0;
    const x = p.x - wd / 2, y = p.y - ht + 3 - bob, alpha = w.alpha, flip = f.flip;
    if (w.torch && dt > 0) for (let k = effects.particles.length < 700 ? 2 : 0; k > 0; k--) effects.spawn('fuoco', p.x + (flip ? -6 : 6), y + ht * 0.2, 2, 0, 0.42);
    // il banditore in piazza fa eco al consigliere: mentre quello parla, lui grida e scuote il campanello
    const crier = w.sprite === 'banditore' && !w.moving && f.sprite === 'banditore' && staParlando();
    return {
      x: x - 2, y, w: wd + 4, h: ht + 4, depth: pose.gx + pose.gy,
      paint(c) {
        c.globalAlpha = alpha;
        c.fillStyle = 'rgba(20, 30, 10, .3)';
        c.beginPath();
        c.ellipse(p.x, p.y + 2, Math.max(6, wd * 0.36), Math.max(2.5, wd * 0.13), 0, 0, Math.PI * 2);
        c.fill();
        if (crier) banditore(c, img, x, y, wd, ht, flip);
        else if (flip) {
          c.save();
          c.translate(x + wd, y);
          c.scale(-1, 1);
          c.drawImage(img, 0, 0, wd, ht);
          c.restore();
        } else c.drawImage(img, x, y, wd, ht);
        c.globalAlpha = 1;
      },
    };
  };

  /**
   * Il banditore che grida: lo sprite senza il campanello, poi il campanello (ritagliato dallo sprite)
   * che oscilla attorno alla mano, la bocca che si apre e si chiude e qualche arco di suono.
   * Coordinate in pixel dello sprite persone/banditore (83 × 143).
   */
  const BELL = { x: 0, y: 17, w: 18, h: 20, px: 13, py: 37 }, MOUTH = { x: 45, y: 21.6 };
  const banditore = (c: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, wd: number, ht: number, flip: boolean) => {
    const W = img.naturalWidth, H = img.naturalHeight;
    const open = Math.sin(clock * 13) + Math.sin(clock * 5.3) * 0.6 > 0.15;
    c.save();
    // chi grida si solleva un poco sulle punte
    c.translate(flip ? x + wd : x, y - (open ? ht * 0.012 : 0));
    c.scale((flip ? -wd : wd) / W, ht / H);
    // tutto tranne il campanello
    c.save();
    c.beginPath();
    c.rect(0, 0, W, H);
    c.rect(BELL.x, BELL.y + BELL.h, BELL.w, -BELL.h);
    c.clip('evenodd');
    c.drawImage(img, 0, 0);
    c.restore();
    // il campanello oscilla, due scosse rapide e una pausa
    const t = clock * 2.2, swing = Math.sin(clock * 24) * (t % 1 < 0.7 ? 0.45 : 0.08);
    c.save();
    c.translate(BELL.px, BELL.py);
    c.rotate(swing);
    c.drawImage(img, BELL.x, BELL.y, BELL.w, BELL.h, BELL.x - BELL.px, BELL.y - BELL.py, BELL.w, BELL.h);
    c.restore();
    // la bocca: aperta e chiusa a tempi irregolari
    if (open) {
      c.fillStyle = '#3a120c';
      c.beginPath();
      c.ellipse(MOUTH.x, MOUTH.y + 0.6, 3, 2.4, 0, 0, Math.PI * 2);
      c.fill();
    }
    // il suono: archi che si allargano dal campanello
    c.lineWidth = 3.5;
    c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const r = ((clock * 1.6 + k / 3) % 1), a = (1 - r) * (t % 1 < 0.7 ? 0.9 : 0.15);
      c.strokeStyle = `rgba(90, 50, 20, ${a})`;
      c.beginPath();
      c.arc(6, 26, 10 + r * 26, Math.PI * 0.72, Math.PI * 1.28);
      c.stroke();
    }
    c.restore();
  };

  const rhombus = (c: CanvasRenderingContext2D, x: number, y: number) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + TW / 2, y + TH / 2);
    c.lineTo(x, y + TH);
    c.lineTo(x - TW / 2, y + TH / 2);
    c.closePath();
  };

  /** L'acqua che si muove: riflessi che scendono il fiume; con l'alluvione, le tessere allagate oltre la riva. */
  const waterFigures = (m: CityModel, out: Figure[]) => {
    for (let k = 0; k < 70; k++) {
      const gx = BANK_X + 1.3 + hash(m.seed, k, 0, 51) * (RIVER_W - 0.6), gy = ((hash(m.seed, k, 1, 51) * 64 + clock * (0.5 + hash(m.seed, k, 2, 51) * 0.5)) % 64) - 20;
      const p = toWorld(gx, gy), a = 0.18 + 0.3 * Math.abs(Math.sin(clock * 1.3 + k));
      out.push({
        x: p.x - 9, y: p.y - 4, w: 18, h: 9, depth: gx + gy - 0.5,
        paint(c) {
          c.strokeStyle = `rgba(214, 240, 246, ${a})`;
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(p.x + 8, p.y - 3.5);
          c.quadraticCurveTo(p.x, p.y - 1.5, p.x - 8, p.y + 3.5);
          c.stroke();
        },
      });
    }
    if (scene?.alluvione) {
      const rise = Math.min(1, (clock - sceneAt) / 2.5);
      for (let gy = -8; gy <= 32; gy++) {
        const reach = 2 + Math.floor(hash(m.seed, 7, gy >> 1, 52) * 3 * rise + rise);
        for (let gx = BANK_X - reach; gx <= BANK_X; gx++) {
          const t = toWorld(gx, gy), wave = 0.5 + 0.5 * Math.sin(clock * 2 + gx * 1.7 + gy);
          out.push({
            x: t.x - TW / 2, y: t.y, w: TW, h: TH, depth: gx + gy + 0.4,
            paint(c) {
              rhombus(c, t.x, t.y);
              c.fillStyle = `rgba(66, 131, 154, ${0.74 * rise})`;
              c.fill();
              c.strokeStyle = `rgba(214, 240, 246, ${0.35 * wave * rise})`;
              c.lineWidth = 1;
              c.beginPath();
              c.moveTo(t.x - 10, t.y + 12 + wave * 6);
              c.quadraticCurveTo(t.x, t.y + 8 + wave * 6, t.x + 10, t.y + 6 + wave * 6);
              c.stroke();
            },
          });
        }
      }
    }
  };

  /** Vele sul fiume: una nave risale la corrente e getta l'ancora all'altezza della strada. */
  const boatFigure = (out: Figure[]) => {
    const gy = Math.max(15.5, 34 - (clock - sceneAt) * 2.2), gx = BANK_X + 2.4;
    const p = toWorld(gx, gy), sway = Math.sin(clock * 2) * 1.2;
    // con la grafica di AoE il suo peschereccio (edifici-aoe.ts), che dondola piano, con l'ombra sull'acqua
    const e = EDIFICI_AOE.barca, img = assets.get('aoe-edificio:barca');
    if (e && img) {
      const k = K * PEOPLE * ATLANTE_AOE_SCALA.contadino * e.scala, w = e.cw * k, h = e.ch * k;
      out.push({
        x: p.x - e.ax * k - 4, y: p.y - e.ay * k - 4, w: w + 8, h: h + 8, depth: gx + gy,
        paint(c) {
          c.save();
          c.translate(p.x, p.y + sway);
          c.fillStyle = 'rgba(20, 40, 50, .3)';
          c.beginPath();
          c.ellipse(0, 3, w * 0.42, h * 0.1, -0.46, 0, Math.PI * 2);
          c.fill();
          c.rotate(Math.sin(clock * 1.3) * 0.02);
          c.drawImage(img, 0, 0, e.cw, e.ch, -e.ax * k, -e.ay * k, w, h);
          c.restore();
        },
      });
      return;
    }
    out.push({
      x: p.x - 34, y: p.y - 58, w: 68, h: 70, depth: gx + gy,
      paint(c) {
        c.save();
        c.translate(p.x, p.y + sway);
        c.fillStyle = 'rgba(20, 40, 50, .3)';
        c.beginPath();
        c.ellipse(0, 6, 30, 7, -0.46, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#5a3a22';
        c.strokeStyle = '#2b1a0e';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(30, -12);
        c.quadraticCurveTo(8, 10, -30, 12);
        c.quadraticCurveTo(-18, 0, 20, -18);
        c.closePath();
        c.fill();
        c.stroke();
        c.beginPath();
        c.moveTo(0, -2);
        c.lineTo(0, -54);
        c.stroke();
        c.fillStyle = '#efe6cf';
        c.beginPath();
        c.moveTo(1, -52);
        c.quadraticCurveTo(26 + sway, -34, 2, -10);
        c.closePath();
        c.fill();
        c.stroke();
        c.fillStyle = '#b8321e';
        c.beginPath();
        c.moveTo(1, -40);
        c.quadraticCurveTo(15 + sway, -33, 1.5, -26);
        c.closePath();
        c.fill();
        c.restore();
      },
    });
  };

  /** Croci di legno davanti al lotto della chiesa (2×2) in `t`, una dopo l'altra dall'istante `da`. */
  const crossFigures = (t: Pt, da: number, out: Figure[]) => {
    for (let k = 0; k < 6; k++) {
      const gx = t[0] + 0.3 + (k % 3) * 0.55, gy = t[1] + 2.3 + Math.floor(k / 3) * 0.5, p = toWorld(gx, gy);
      if (clock - da < 1 + k * 0.7) continue;
      out.push({
        x: p.x - 5, y: p.y - 15, w: 10, h: 17, depth: gx + gy,
        paint(c) {
          c.fillStyle = 'rgba(20, 30, 10, .3)';
          c.fillRect(p.x - 4, p.y, 9, 2);
          c.fillStyle = '#3a2414';
          c.fillRect(p.x - 1, p.y - 13, 2.4, 14);
          c.fillRect(p.x - 4, p.y - 9.5, 8.4, 2.2);
        },
      });
    }
  };

  /**
   * Le case di Age of Empires II al posto di quelle dipinte (quando il disegno è arrivato): una delle varianti a caso, girata con la
   * porta verso la tessera libera da cui escono i paesani (portaCasa).
   */
  const casePerAoe = (m: CityModel, objs: CityObject[]): CityObject[] => {
    const blocked = blockedOf(m);
    return objs.map(o => {
      if (o.kind !== 'casa') return o;
      const sprite = casaAoe(Math.floor(hash(m.seed, o.gx, o.gy, 7) * CASE_AOE.length));
      if (!assets.get(sprite)) return o;
      const porta = portaCasa(blocked, o);
      return { ...o, sprite, flip: porta ? porta.lato === 'y' : o.flip };
    });
  };

  /**
   * Gli edifici animati di Age of Empires II (edifici-aoe.ts, la prova ?grafica=aoe): non stanno nello strato statico ma si
   * disegnano a ogni fotogramma, col punto a terra al centro dell'impronta e la scala degli omini di AoE.
   */
  const aoeEdificio = (o: CityModel['objects'][number]) => (EDIFICI_AOE[o.sprite] ? assets.get(`aoe-edificio:${o.sprite}`) : undefined);
  // ---- le mura di AoE (gli atlanti del campo di battaglia, src/battaglia/edifici-aoe.ts): tratti, porte, torri e torri di guardia.
  // Finché gli atlanti non sono pronti la città mostra le mura dipinte; la breccia dell'assedio resta quella dipinta (AoE non ha un
  // tratto rotto da fermo)
  let muraPronte = 0;
  /** gli atlanti nel colore della città che si guarda (la battaglia può averli tinti di un altro) */
  const caricaMura = (m: CityModel) => caricaEdifici(() => {
    muraPronte++;
    staticDirty = true;
    invalidate();
  }, COLORI_FEUDO[m.feudo ?? 0]);
  const MURA_PEZZI = Object.keys(MURA_AOE).length;
  /** px di mondo tolti alle mura di AoE (alte 42) per livello 0..5; la cerchia interna (del palazzo) perde sempre almeno MURA_INTERNA, perché si veda la città */
  const MURA_BASSE = [0, 18, 14, 9, 4, 0], MURA_INTERNA = 16, MURA_BASSA_MAX = 22;
  const muraAoe = () => aoeAcceso && muraPronte >= MURA_PEZZI;
  const pezzoDiMura = (o: CityObject) => (o.kind === 'mura' || o.kind === 'porta' || o.kind === 'torre') && o.sprite !== 'mura-breccia';
  let strutture: { model: CityModel | null; tutte: Struttura[]; dove: Map<string, Struttura> } = { model: null, tutte: [], dove: new Map() };
  const struttureDi = (m: CityModel) => {
    if (strutture.model === m) return strutture;
    // i cinque livelli delle mura: più bassi i primi, e la cerchia interna (del palazzo) più bassa dell'esterna, per vedere la città
    const giu = MURA_BASSE[m.mura ?? 5] ?? 0;
    // in pace le grate delle porte stanno alzate (la gente passa sotto, non attraverso); con la guerra alle porte sono chiuse
    const tutte: Struttura[] = m.objects.filter(pezzoDiMura).map(o => ({ o, hp: 1, max: 1, forte: true, giu: false, giro: -1, colpita: 0, bassa: o.id.startsWith('mura-2-') ? Math.min(MURA_BASSA_MAX, Math.max(MURA_INTERNA, giu + 6)) : giu, ...(o.kind === 'porta' && !m.guerra ? { aperta: 1 } : {}) }));
    return (strutture = { model: m, tutte, dove: new Map(tutte.map(s => [`${s.o.gx},${s.o.gy}`, s])) });
  };
  const muraFigures = (m: CityModel, out: Figure[]) => {
    if (!muraAoe() || !ctx) return;
    const { tutte, dove } = struttureDi(m), vicino = (gx: number, gy: number) => dove.get(`${gx},${gy}`);
    for (const s of tutte) {
      const cose: { d: number; f: () => void }[] = [];
      edificioAoe(ctx, s, vicino, clock, cose);
      const c = toWorld(s.o.gx + 0.5, s.o.gy + 0.5);
      for (const x of cose) out.push({ x: c.x - 80, y: c.y - 125, w: 160, h: 150, depth: x.d, paint: x.f });
    }
  };

  /** Il peschereccio di AoE ormeggiato al pontile del porto (Vie dei mercanti), che dondola piano. */
  const barcaPorto = (o: CityObject, out: Figure[]) => {
    const e = EDIFICI_AOE.barca, img = assets.get('aoe-edificio:barca');
    if (!e || !img) return;
    const gx = o.gx + BARCA_PORTO[0], gy = o.gy + BARCA_PORTO[1], k = K * PEOPLE * ATLANTE_AOE_SCALA.contadino * e.scala, c = toWorld(gx, gy);
    const w = e.cw * k, h = e.ch * k;
    out.push({
      x: c.x - e.ax * k - 4, y: c.y - e.ay * k - 4, w: w + 8, h: h + 8, depth: gx + gy,
      paint(ctx) {
        ctx.save();
        ctx.translate(c.x, c.y + Math.sin(clock * 1.6) * 0.8);
        ctx.fillStyle = 'rgba(20, 40, 50, .3)';
        ctx.beginPath();
        ctx.ellipse(0, 3, w * 0.42, h * 0.1, -0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.rotate(Math.sin(clock * 1.1) * 0.015);
        ctx.drawImage(img, 0, 0, e.cw, e.ch, -e.ax * k, -e.ay * k, w, h);
        ctx.restore();
      },
    });
  };

  const aoeFigures = (m: CityModel, out: Figure[]) => {
    for (const o of m.objects) {
      if (o.sprite === 'porto' && graficaAoe()) barcaPorto(o, out);
      const img = aoeEdificio(o), e = EDIFICI_AOE[o.sprite];
      if (!img || !e) continue;
      // il mulino sta sulla riva (gx alto è il fiume): il piede un poco indietro, verso terra; gli altri al centro del lotto
      const k = K * PEOPLE * ATLANTE_AOE_SCALA.contadino * e.scala, c = toWorld(o.gx + o.size * (o.kind === 'mulino' ? 0.3 : 0.5), o.gy + o.size / 2);
      const i = Math.floor(((clock / e.durata) % 1) * e.n), sx = (i % e.cols) * e.cw, sy = Math.floor(i / e.cols) * e.ch;
      const x = c.x - e.ax * k, y = c.y - e.ay * k, w = e.cw * k, h = e.ch * k;
      out.push({ x, y, w, h, depth: depthOf(o.gx, o.gy, o.size), paint: ctx => ctx.drawImage(img, sx, sy, e.cw, e.ch, x, y, w, h) });
    }
  };

  /** La reliquia del santo accanto alla chiesa (lo scrigno d'oro di AoE), con un alone che pulsa piano. */
  const reliquiaFigure = (out: Figure[]) => {
    const e = EDIFICI_AOE.reliquia, img = assets.get('aoe-edificio:reliquia');
    if (!reliquia || !e || !img) return;
    const [gx, gy] = reliquia, k = K * PEOPLE * ATLANTE_AOE_SCALA.contadino * e.scala, c = toWorld(gx + 0.5, gy + 0.5);
    const x = c.x - e.ax * k, y = c.y - e.ay * k, w = e.cw * k, h = e.ch * k, luce = 0.25 + 0.15 * Math.sin(clock * 1.8);
    out.push({
      x: x - w, y: y - h * 0.3, w: w * 3, h: h * 1.6, depth: gx + gy + 1,
      paint(ctx) {
        const g = ctx.createRadialGradient(c.x, y + h * 0.35, 1, c.x, y + h * 0.35, w * 1.3);
        g.addColorStop(0, `rgba(255, 226, 120, ${luce})`);
        g.addColorStop(1, 'rgba(255, 226, 120, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(c.x - w * 1.5, y - h * 0.3, w * 3, h * 1.4);
        ctx.drawImage(img, 0, 0, e.cw, e.ch, x, y, w, h);
      },
    });
  };

  /**
   * Il vento sui teli dei mercati: sopra il mercato fermo (nello strato statico) si posa un fotogramma coi teli che ondeggiano
   * (`<sprite>-vento`), a raffiche (ventoMercato).
   */
  const ventoFigures = (m: CityModel, out: Figure[]) => {
    for (const o of m.objects) {
      if (o.kind !== 'mercato') continue;
      const nome = `${o.sprite}-vento`, img = assets.get(nome);
      if (!img) continue;
      const i = ventoMercato(m.seed, o.gx, o.gy, clock), p = i ? place(assets, o) : null;
      if (!p) continue;
      const fw = img.naturalWidth / VENTO.n;
      // appena davanti al mercato fermo, che altrimenti si ridisegnerebbe sopra
      out.push({ x: p.x, y: p.y, w: p.w, h: p.h, depth: p.depth + 0.01, paint: ctx => ctx.drawImage(img, i * fw, 0, fw, img.naturalHeight, p.x, p.y, p.w, p.h) });
    }
  };

  /** Il messo e il signore sono fermi l'uno davanti all'altro (o `subito`): chi aspetta lo viene a sapere. */
  const avvisaUdienza = (subito = false) => {
    if (udienzaDetta || !udienzaAttesa) return;
    const due = cast.filter(inUdienza);
    if (!due.length || due.some(w => w.mode !== 'arriva' || (!subito && w.pos < w.stop))) return;
    udienzaDetta = true;
    setTimeout(() => udienzaAttesa?.(), 0);
  };
  /** Le porte di AoE: in pace sempre alzate; con la guerra alle porte si alzano solo quando il messo è vicino, e riscendono dietro di lui (come sul campo di battaglia). */
  const CANCELLO = { vicino: 2.6, secondi: 0.8 };
  /** dove sta il peschereccio ormeggiato, in tessere dall'angolo del lotto del porto (sul fiume, accanto al pontile) */
  const BARCA_PORTO: [number, number] = [2.1, 0.7];
  /** il pontile senza l'acqua dipinta sta più in là della tessera della riva, sul fiume */
  const PONTILE_X = 0.7;
  const cancelli = (m: CityModel, dt: number) => {
    if (!muraAoe()) return;
    const passanti = cast.filter(inUdienza).map(w => poseOf(w));
    for (const s of struttureDi(m).tutte) {
      if (s.o.kind !== 'porta') continue;
      const vuole = !m.guerra || passanti.some(p => Math.hypot(p.gx - s.o.gx - 0.5, p.gy - s.o.gy - 0.5) < CANCELLO.vicino) ? 1 : 0, ora = s.aperta ?? 0;
      if (vuole !== ora) s.aperta = Math.max(0, Math.min(1, ora + Math.sign(vuole - ora) * (dt / CANCELLO.secondi)));
    }
  };

  // ------------------------------------------------------------ ciclo

  const lasciaReame = () => {
    contado = null;
    unito = null;
    cantiereBorghi = Infinity;
    staticDirty = true;
    populate();
  };

  const frame = (now: number) => {
    raf = 0;
    if (!ctx || !model || !canvas.isConnected || document.hidden) {
      last = 0;
      ambiente.ferma();
      return;
    }
    const px = Math.min(2, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (cw < 2 || ch < 2) {
      last = 0;
      ambiente.ferma();
      return;
    }
    if (canvas.width !== Math.round(cw * px) || canvas.height !== Math.round(ch * px)) {
      canvas.width = Math.round(cw * px);
      canvas.height = Math.round(ch * px);
    }
    // nella veduta del reame lo strato è quello leggero, o quello fine se ci si avvicina
    const voluto = reame ? (mira(cw, ch).z * px > 1 ? MONDO_REAME_VICINO : MONDO_REAME) : contado ? layerDi : WORLD;
    if (voluto !== layerDi) staticDirty = true;
    if (staticDirty) {
      // la veduta del reame ha un mondo più largo: lo strato si rifà quando si entra e quando si esce
      const mondo = voluto, tutto = quadro(model);
      if (!layer || layerDi !== mondo) [layer, layerDi] = [makeLayer(mondo), mondo];
      // senza gli edifici che si disegnano animati (aoeFigures); con la grafica di AoE, le sue case
      // il porto dipinto ha la sua acqua e la sua barca, che stonano sul fiume di AoE: con la grafica di AoE resta il solo pontile (barcaPorto)
      const fermi = tutto.objects.filter(o => !aoeEdificio(o) && !(muraAoe() && pezzoDiMura(o))).map(o => (o.sprite === 'porto' && graficaAoe() ? { ...o, sprite: 'pontile', gx: o.gx + PONTILE_X } : o));
      const conAoe = graficaAoe() ? casePerAoe(tutto, fermi) : fermi;
      statics = drawStatic(layer, conAoe.length < tutto.objects.length || conAoe !== fermi ? { ...tutto, objects: conAoe } : tutto, assets, undefined, mondo);
      staticDirty = false;
    }
    const still = reduced();
    const dt = still || !last ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += dt;
    // l'inquadratura segue la città che cresce, senza scatti
    const target = mira(cw, ch);
    if (!cam || still) cam = target;
    else {
      // verso il reame e ritorno si va più piano, perché si veda il paese aprirsi
      const passo = contado ? 0.05 : 0.08, step = (a: number, b: number, eps: number) => (Math.abs(b - a) < eps ? b : a + (b - a) * passo);
      const next = { x: step(cam.x, target.x, 0.3), y: step(cam.y, target.y, 0.3), z: step(cam.z, target.z, 0.001) };
      cam = next;
    }
    // tornati sulla città: i borghi non si vedono più, e lo strato torna quello di sempre (dal prossimo fotogramma)
    if (!reame && contado && cam.x === target.x && cam.y === target.y && cam.z === target.z) lasciaReame();
    if (clock >= cantiereBorghi) {
      cantiereBorghi = Infinity;
      build(contado?.borghi.flatMap(b => b.nuovi) ?? []);
    }
    if (still) {
      ambiente.ferma();
      // senza animazioni il messo è già arrivato
      avvisaUdienza(true);
      // senza animazioni il tempo non scorre: i focolai non si possono spegnere, e la preda è già fuggita
      if (quantiBersagli()) chiudiFuoco();
      if (cast.some(w => preda(w) && !w.fermato)) {
        for (const w of cast) if (preda(w)) w.fermato = true;
        setTimeout(() => caccia?.fuggita(), 0);
      }
      const fermi: Figure[] = [];
      aoeFigures(quadro(model), fermi);
      muraFigures(model, fermi);
      reliquiaFigure(fermi);
      drawFrame(ctx, layer!, cam, canvas.width, canvas.height, px, statics, fermi, c => { if (contado) targhe(c, contado.borghi, cam!.z, 1, invalidate); }, layerDi);
      if (staticDirty) invalidate();
      return;
    }
    const figures: Figure[] = [];
    for (const w of folk) advance(w, dt);
    for (const w of cast) {
      advance(w, dt);
      // la preda arrivata in fondo: è fuggita
      if (w.done && preda(w) && !w.fermato) {
        w.fermato = true;
        caccia?.fuggita();
      }
      if (w.moving && w.id.startsWith('scena') && scene?.gruppi[Number(w.id.split('-')[1])]?.scia && Math.floor(clock * 6) !== Math.floor((clock - dt) * 6)) {
        const pose = poseOf(w), p = toWorld(pose.gx, pose.gy);
        effects.spawn('moneta', p.x, p.y - 12, 4);
      }
    }
    cast = cast.filter(w => !w.done);
    avvisaUdienza();
    cancelli(model, dt);
    // i bersagli: finito il tempo, o presi tutti, la prova ha il suo esito
    if (quantiBersagli() && !fuocoChiuso && ((focolai.every(x => x.spento) && cast.filter(bersaglio).every(w => presi.has(w))) || clock - sceneAt >= (scene?.secondi ?? INCENDIO_SECONDI))) chiudiFuoco();
    // i suoni (zitti sotto la battaglia animata, che ha i suoi): la campana se c'è la chiesa, il galoppo se si vede camminare una bestia, i passi secondo la gente in giro
    const vista = cam;
    const siVede = (w: Walker) => {
      const pose = poseOf(w), p = toWorld(pose.gx, pose.gy);
      return Math.abs(p.x - vista.x) * vista.z < cw / 2 + 20 && Math.abs(p.y - vista.y) * vista.z < ch / 2 + 20;
    };
    if (document.querySelector('.campo-battaglia')) ambiente.ferma();
    else ambiente.aggiorna(dt, {
      chiesa: model.objects.some(o => o.kind === 'chiesa'),
      bestie: [...folk, ...cast].some(w => w.moving && w.alpha > 0.5 && BESTIA.test(w.sprite) && siVede(w)),
      // la colonna della guerra (scene.ts, Gruppo.marcia): gli omini della scena si chiamano scena-<gruppo>-<n>
      marcia: cast.some(w => w.moving && !!scene?.gruppi[Number(w.id.split('-')[1])]?.marcia),
      folla: scene?.vita.folla ?? 0.5,
    });
    predaVista = null;
    bersagliVisti = [];
    for (const w of [...folk, ...cast]) {
      const f = walkerFigure(w, dt);
      if (f) figures.push(f);
      if (f && preda(w) && !w.done && w.alpha > 0.2) predaVista = { w, x: f.x, y: f.y, wd: f.w, ht: f.h };
      if (f && bersaglio(w) && !presi.has(w) && w.alpha > 0.2) bersagliVisti.push({ w, x: f.x, y: f.y, wd: f.w, ht: f.h });
    }
    waterFigures(model, figures);
    aoeFigures(quadro(model), figures);
    muraFigures(model, figures);
    reliquiaFigure(figures);
    ventoFigures(quadro(model), figures);
    if (scene?.barca) boatFigure(figures);
    if (scene?.croci) crossFigures(placeOf(model, 'chiesa'), tintAt, figures);
    for (const b of contado?.borghi ?? []) if (b.stato === 'peste') crossFigures([b.centro[0] + 3, b.centro[1] + 3], -9, figures);
    effects.update(dt);
    const tint = scene?.tinta, fade = Math.min(1, (clock - tintAt) / 1.2);
    drawFrame(ctx, layer!, cam, canvas.width, canvas.height, px, statics, figures, c => {
      if (tint) {
        c.fillStyle = tint === 'notte' ? `rgba(8, 12, 48, ${0.52 * fade})` : `rgba(46, 58, 26, ${0.36 * fade})`;
        c.fillRect(cam!.x - 4000, cam!.y - 4000, 8000, 8000);
      }
      effects.draw(c);
      // i nomi compaiono quando l'inquadratura è quasi arrivata, e svaniscono tornando
      if (contado) targhe(c, contado.borghi, cam!.z, reame ? Math.max(0, Math.min(1, (clock - reameAt - 0.8) / 0.6)) : Math.max(0, 1 - (clock - reameAt) / 0.3), invalidate);
    }, layerDi);
    invalidate();
  };
  const invalidate = () => {
    if (!raf && ctx && typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(frame);
  };

  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(invalidate).observe(canvas);
  document.addEventListener('visibilitychange', invalidate);

  // ---- zoom con la rotellina (attorno al puntatore), trascinamento per spostarsi, doppio clic per tornare all'inquadratura di partenza
  const frameNow = () => (model ? mira(canvas.clientWidth, canvas.clientHeight) : null);
  const setView = (v: { x: number; y: number } | null) => {
    if (reame) viewReame = v;
    else view = v;
  };
  canvas.addEventListener('wheel', e => {
    const f = frameNow();
    if (!f || !model) return;
    e.preventDefault();
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2;
    const wx = f.x + mx / f.z, wy = f.y + my / f.z;
    const base = mira(r.width, r.height, null, 1).z, voluto = Math.max(0.5, Math.min(ZOOM_MAX / base, (reame ? zoomReame : zoom) * Math.exp(-e.deltaY * 0.0015)));
    if (reame) zoomReame = Math.max(1, voluto);
    else zoom = voluto;
    const z = mira(r.width, r.height, null).z;
    // il punto sotto il puntatore resta dov'è
    setView({ x: wx - mx / z, y: wy - my / z });
    cam = frameNow();
    if (!reame) saveZoom(zoom);
    invalidate();
  }, { passive: false });
  let drag: { x: number; y: number } | null = null, premuto: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY };
    premuto = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    const f = drag && frameNow();
    if (!drag || !f) return;
    setView({ x: f.x - (e.clientX - drag.x) / f.z, y: f.y - (e.clientY - drag.y) / f.z });
    drag = { x: e.clientX, y: e.clientY };
    cam = frameNow();
    invalidate();
  });
  const drop = () => (drag = null);
  // un clic (senza trascinare) sulla preda: presa. Il riquadro è quello della figura, con un po' di margine sullo schermo
  canvas.addEventListener('pointerup', e => {
    const p = premuto;
    premuto = null;
    const f = cam ?? frameNow();
    if (!p || !f || (!caccia && !quantiBersagli()) || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return;
    const r = canvas.getBoundingClientRect(), wx = f.x + (e.clientX - r.left - r.width / 2) / f.z, wy = f.y + (e.clientY - r.top - r.height / 2) / f.z;
    const m = 12 / f.z;
    // un focolaio acceso sotto il clic si spegne (resta un filo di fumo); una falla si chiude (uno sbuffo di terra, i sacchi)
    const fiamma = fuocoChiuso ? undefined : focolai.find(x => !x.spento && (x.tipo === 'sciame'
      ? Math.abs(wx - x.x) <= 26 + m && wy >= x.y - 36 - m && wy <= x.y + 6 + m
      : Math.abs(wx - x.x) <= (x.tipo === 'falla' ? 16 : 14) + m && wy >= x.y - (x.tipo === 'falla' ? 30 : 46) - m && wy <= x.y + 8 + m));
    if (fiamma) {
      fiamma.spento = true;
      for (const em of fiamma.effetti) effects.remove(em);
      if (fiamma.tipo === 'falla') effects.add({ kind: 'polvere', x: fiamma.x, y: fiamma.y - 4, rate: 30, spread: 12, ttl: 0.8, group: 'scena' });
      // lo sciame scacciato: un fumo di paglia bruciata, e le ultime cavallette che volano via
      else if (fiamma.tipo === 'sciame') {
        effects.add({ kind: 'fumo', x: fiamma.x, y: fiamma.y - 10, rate: 14, spread: 20, ttl: 1, group: 'scena' });
        effects.add({ kind: 'locusta', x: fiamma.x, y: fiamma.y - 20, rate: 40, spread: 20, ttl: 0.4, vx: 60, group: 'scena' });
      }
      else effects.add({ kind: 'fumo', x: fiamma.x, y: fiamma.y - 26, rate: 10, spread: 12, ttl: 1.2, group: 'scena' });
      return;
    }
    // un capopopolo sotto il clic: preso, si ferma e getta la torcia
    const capo = fuocoChiuso ? undefined : bersagliVisti.find(v => !presi.has(v.w) && wx >= v.x - m && wx <= v.x + v.wd + m && wy >= v.y - m && wy <= v.y + v.ht + m);
    if (capo) {
      presi.add(capo.w);
      capo.w.mode = 'fermo';
      capo.w.torch = false;
      effects.add({ kind: 'polvere', x: capo.x + capo.wd / 2, y: capo.y + capo.ht, rate: 30, spread: 10, ttl: 0.6, group: 'scena' });
      return;
    }
    const v = predaVista;
    if (!caccia || !v || v.w.done || wx < v.x - m || wx > v.x + v.wd + m || wy < v.y - m || wy > v.y + v.ht + m) return;
    const w = v.w;
    w.mode = 'fermo';
    w.fermato = true;
    caccia.presa();
  });
  // solo in sviluppo, per le prove nel browser (tools/): dove stanno sullo schermo i bersagli ancora da prendere
  if (import.meta.env?.DEV && typeof window !== 'undefined') (window as unknown as { __bersagli: () => { x: number; y: number }[] }).__bersagli = () => {
    const f = cam ?? frameNow(), r = canvas.getBoundingClientRect();
    if (!f) return [];
    const su = (wx: number, wy: number) => ({ x: Math.round(r.left + r.width / 2 + (wx - f.x) * f.z), y: Math.round(r.top + r.height / 2 + (wy - f.y) * f.z) });
    return [
      ...focolai.filter(x => !x.spento).map(x => su(x.x, x.y - (x.tipo === 'falla' ? 8 : x.tipo === 'sciame' ? 14 : 20))),
      ...bersagliVisti.filter(v => !presi.has(v.w)).map(v => su(v.x + v.wd / 2, v.y + v.ht / 2)),
      ...(predaVista ? [su(predaVista.x + predaVista.wd / 2, predaVista.y + predaVista.ht / 2)] : []),
    ];
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('dblclick', () => {
    setView(null);
    if (reame) zoomReame = 1;
    else saveZoom((zoom = 1));
    invalidate();
  });

  const omini = aoeAcceso && ctx ? pulsanteOmini(() => {
    if (soldatiOriginali()) assets.caricaOriginali();
    if (model) caricaMura(model);
    staticDirty = true;
    invalidate();
  }) : null;
  return {
    show(slot, next, nextScene) {
      if (canvas.parentElement !== slot) slot.appendChild(canvas);
      if (omini && omini.parentElement !== slot) slot.appendChild(omini);
      if (omini && soldatiOriginali()) assets.caricaOriginali();
      if (ctx && aoeAcceso) caricaMura(next);
      if (ctx) assets.load(() => {
        staticDirty = true;
        invalidate();
      }, PEOPLE_SPRITES);
      const other = !model || model.seed !== next.seed;
      const changed = !model || model.key !== next.key, staged = (scene?.key ?? '') !== (nextScene?.key ?? '');
      if (changed) {
        lastAdded = added(model, next);
        lastFields = addedFields(model, next);
        // un altro feudo: l'inquadratura riparte da capo, e con lei omini ed effetti
        if (other) {
          cam = null;
          view = null;
          folk = [];
          cast = [];
          effects.reset();
        }
        model = next;
        staticDirty = true;
        const entra = !!next.contado && (!reame || other);
        if (entra || (reame && !next.contado)) reameAt = clock;
        if (entra) {
          zoomReame = 1;
          viewReame = null;
          cantiereBorghi = clock + 1.6;
        }
        // tornando alla stessa città i borghi restano finché l'inquadratura non si è stretta; in un'altra città no
        if (next.contado || other) contado = next.contado ?? null;
        reame = !!next.contado;
      }
      scene = nextScene ?? null;
      if (ctx && (changed || staged)) {
        populate();
        if (staged || other) stage();
        if (changed && !other && scene?.cantiere) build(lastAdded, lastFields);
      }
      invalidate();
    },
  };
}
