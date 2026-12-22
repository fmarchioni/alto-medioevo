/**
 * Vista moderna, la veduta del reame: i borghi attorno alla città (puro, senza DOM).
 *
 * I tre borghi del signore (src/domain/borghi.ts) stanno sulle strade che escono dalla città, a nord, a ovest e a sud, fuori
 * dalla mappa della città. Crescono come lei: ogni cosa ha il suo posto in un elenco ordinato, e gli abitanti dicono quante case
 * ci sono e quali edifici (STRUTTURE). Non hanno mura. Si vedono solo nella veduta del reame: il modello della città li porta in
 * `contado`, e `index.ts` li unisce al disegno (conBorghi) allargando l'inquadratura.
 */
import { abitantiDi } from '../../domain/borghi';
import type { Player } from '../../domain/types';
import { BANK_X, hash, N, tileKey, type CityKind, type CityModel, type CityObject, type Ground } from './layout';

type Pt = [number, number];

/** Il centro dei tre borghi: il crocicchio fra la strada che viene dalla città e la via del borgo. */
export const POSTI: readonly Pt[] = [[14, -8], [-8, 14], [14, 32]];
/** Raggio dell'abitato e della radura (campi compresi), in tessere dal crocicchio. */
export const R_CASE = 5.3, R_CAMPI = 7;

/** Da quanti abitanti un borgo ha ciascun edificio; per mercato e opificio l'ultima soglia superata decide l'aspetto. */
export const STRUTTURE = {
  chiesa: 450,
  mercato: [[600, 'mercato-bott-2'], [1200, 'mercato-bott-3'], [2000, 'mercato-bott-4'], [3200, 'mercato-1']] as [number, string][],
  granaio: 800,
  /** la via lastricata al crocicchio */
  piazza: 1000,
  /** solo i borghi sul fiume (a nord e a sud) */
  mulino: 1000,
  opificio: [[1500, 'opificio-1'], [3000, 'opificio-2']] as [number, string][],
};
/** Case disegnate: 12 con 300 abitanti, 19 con 700, 32 con 2000, fino a riempire l'abitato. */
export const caseBorgo = (abitanti: number): number => Math.max(5, Math.round(0.72 * Math.sqrt(Math.max(0, abitanti))));
/** Campi di 2×2 tessere attorno al borgo. */
export const campiBorgo = (abitanti: number): number => 1 + Math.round(abitanti / 300);

/** Com'è andato l'anno: si legge dal borgo e dalla variazione dei suoi abitanti. */
export type StatoBorgo = 'florido' | 'tranquillo' | 'magro' | 'peste' | 'covo';

export interface BorgoVisto {
  i: number;
  nome: string;
  abitanti: number;
  /** abitanti in più o in meno dell'ultimo anno, in quota (0,05: +5%) */
  crescita: number;
  stato: StatoBorgo;
  centro: Pt;
  objects: CityObject[];
  ground: Map<number, Ground>;
  /** edifici e case che un anno fa non c'erano */
  nuovi: CityObject[];
}
export interface Contado { borghi: BorgoVisto[]; key: string }

const LOTTI: Record<'chiesa' | 'mercato' | 'granaio' | 'opificio', Pt> = { chiesa: [-2, -2], mercato: [1, -2], granaio: [-2, 1], opificio: [1, 1] };
const CASE = ['casa-paglia', 'casa-paglia', 'casa-paglia', 'casa-orto', 'casa-pozzo'];
const ALBERI = ['ulivo-1', 'ulivo-2', 'quercia-1', 'cipresso-1', 'cespuglio-1', 'cespuglio-2'];

const inCitta = (gx: number, gy: number) => gx >= 0 && gy >= 0 && gx < N && gy < N;
const ultimo = (soglie: [number, string][], v: number) => soglie.filter(([s]) => v >= s).pop()?.[1];

/** La pianta di un borgo di `abitanti` anime: sempre la stessa per lo stesso posto, più o meno piena. */
function pianta(seed: number, i: number, abitanti: number, stato: StatoBorgo): Pick<BorgoVisto, 'objects' | 'ground'> {
  const [cx, cy] = POSTI[i], ground = new Map<number, Ground>(), objects: CityObject[] = [];
  const put = (kind: CityKind, id: string, sprite: string, x: number, y: number, size: number, flip = false) =>
    objects.push({ id: `borgo-${i}-${id}`, kind, sprite, gx: cx + x, gy: cy + y, size, ...(flip ? { flip } : {}) });
  const h = (x: number, y: number, salt: number) => hash(seed + i, cx + x, cy + y, salt);
  const occupate = new Set<string>();
  for (const [x, y] of Object.values(LOTTI)) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) occupate.add(`${x + a},${y + b}`);
  const buona = (x: number, y: number) => cx + x < BANK_X && !inCitta(cx + x, cy + y);

  // le due vie che s'incrociano, lastricate attorno al crocicchio quando il borgo cresce
  const piazza = abitanti >= STRUTTURE.piazza ? 2 : -1;
  for (let k = -5; k <= 5; k++) for (const [x, y] of [[k, 0], [0, k]]) {
    if (buona(x, y)) ground.set(tileKey(cx + x, cy + y), { sprite: Math.abs(k) <= piazza ? 'lastricato' : 'sassoso' });
  }

  // case: dal crocicchio verso fuori; qualche tessera resta verde
  const posti: { x: number; y: number; d: number }[] = [], verde: Pt[] = [];
  for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) {
    if (!x || !y || Math.hypot(x, y) > R_CASE || occupate.has(`${x},${y}`) || !buona(x, y)) continue;
    if (h(x, y, 61) < 0.1) verde.push([x, y]);
    else posti.push({ x, y, d: Math.hypot(x, y) + h(x, y, 62) * 1.8 });
  }
  posti.sort((a, b) => a.d - b.d);
  const n = Math.min(posti.length, caseBorgo(abitanti));
  posti.forEach(({ x, y }, k) => {
    if (k >= n) return void verde.push([x, y]);
    // nel covo dei briganti una casa su tre è bruciata
    if (stato === 'covo' && h(x, y, 63) < 0.34) return void ground.set(tileKey(cx + x, cy + y), { sprite: 'bruciato' });
    put('casa', `casa-${k}`, CASE[Math.floor(h(x, y, 64) * CASE.length)], x, y, 1, h(x, y, 65) < 0.5);
  });

  if (abitanti >= STRUTTURE.chiesa) put('chiesa', 'chiesa', 'chiesa', ...LOTTI.chiesa, 2);
  const mercato = ultimo(STRUTTURE.mercato, abitanti), opificio = ultimo(STRUTTURE.opificio, abitanti);
  // i briganti si accampano dove c'era il mercato
  if (stato === 'covo') put('accampamento', 'tende', 'accampamento', LOTTI.mercato[0] + 1, LOTTI.mercato[1] + 1, 1);
  else if (mercato) put('mercato', 'mercato', mercato, ...LOTTI.mercato, 2);
  if (abitanti >= STRUTTURE.granaio) put('granaio', 'granaio', 'granaio', ...LOTTI.granaio, 2);
  if (opificio) put('opificio', 'opificio', opificio, ...LOTTI.opificio, 2);
  if (abitanti >= STRUTTURE.mulino && cx + R_CAMPI >= BANK_X) put('mulino', 'mulino', 'mulino', BANK_X - cx, -2, 1);

  // campi di 2×2 tutt'attorno: coi covoni nell'annata buona, per metà incolti in quella magra, abbandonati nel covo
  const campi: Pt[] = [];
  for (let x = -7; x <= 6; x += 2) for (let y = -7; y <= 6; y += 2) {
    const zolle: Pt[] = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]];
    if (zolle.every(([a, b]) => a && b && Math.hypot(a, b) > R_CASE && buona(a, b))) campi.push([x, y]);
  }
  campi.sort((a, b) => h(a[0], a[1], 66) - h(b[0], b[1], 66));
  campi.slice(0, campiBorgo(abitanti)).forEach(([x, y], k) => {
    const incolto = stato === 'covo' || ((stato === 'magro' || stato === 'peste') && k % 2 === 1);
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ground.set(tileKey(cx + x + a, cy + y + b), { sprite: incolto ? 'maggese' : 'arato' });
    if (incolto || stato === 'peste') return;
    const covoni: Pt[] = stato === 'florido' ? [[0, 1], [1, 0], [1, 1]] : stato === 'tranquillo' ? [[0, 1]] : [];
    covoni.forEach(([a, b], j) => put('covone', `covone-${k}-${j}`, 'covone', x + a, y + b, 0));
    if (k === 1 && stato !== 'magro') put('natura', 'gregge', 'pecore', x, y, 0);
  });

  for (const [x, y] of verde) if (h(x, y, 67) < 0.45) put('natura', `verde-${x}-${y}`, ALBERI[Math.floor(h(x, y, 68) * ALBERI.length)], x, y, 0);
  return { objects, ground };
}

function statoDi(covo: boolean, crescita: number): StatoBorgo {
  // solo la peste si porta via più di un decimo della gente in un anno (BORGHI.anime)
  return covo ? 'covo' : crescita <= -0.1 ? 'peste' : crescita < 0 ? 'magro' : crescita >= 0.03 ? 'florido' : 'tranquillo';
}

/** I borghi del signore come sono nell'anno `q`; null se la partita non li ha, o se sono ancora il contado del messere. */
export function contadoDi(p: Player, q: number, seed: number): Contado | null {
  // da messere i borghi non si vedono: sono il contado, di cui si occupa il consigliere (src/domain/contado.ts)
  if (p.contado) return null;
  const bb = (p.borghi ?? []).slice(0, POSTI.length);
  if (!bb.length) return null;
  const borghi = bb.map((b, i): BorgoVisto => {
    const abitanti = abitantiDi(b, i, q), prima = Math.max(1, abitanti - (b.variazione ?? 0)), crescita = (b.variazione ?? 0) / prima;
    const stato = statoDi(b.covo !== undefined, crescita), ora = pianta(seed, i, abitanti, stato);
    const vecchi = new Map(pianta(seed, i, prima, stato).objects.map(o => [o.id, o.sprite]));
    const nuovi = ora.objects.filter(o => o.kind !== 'natura' && o.kind !== 'covone' && vecchi.get(o.id) !== o.sprite);
    return { i, nome: b.nome, abitanti, crescita, stato, centro: POSTI[i], ...ora, nuovi };
  });
  return { borghi, key: borghi.map(b => `${b.nome}:${b.abitanti}:${b.stato}:${b.crescita.toFixed(3)}`).join('|') };
}

/** Il modello della città per la veduta del reame: coi borghi attorno (senza borghi, la città com'è). */
export function vedutaReame(m: CityModel, p: Player, q: number): CityModel {
  const contado = contadoDi(p, q, m.seed);
  return contado ? { ...m, contado, key: `${m.key}|reame|${contado.key}` } : m;
}

/**
 * Le strade fra un borgo e l'altro: dal borgo a ovest a quelli a nord e a sud, girando al largo della città con un angolo smussato.
 * Quelle fra la città e i borghi sono le strade della città, che proseguono fuori dalla mappa (layout.ts, isRoad).
 */
export function stradeBorghi(): Pt[] {
  const [[nx, ny], [wx, wy], [sx, sy]] = POSTI, S = 6, out: Pt[] = [];
  for (const [x1, y1] of [[nx, ny], [sx, sy]]) {
    const v = Math.sign(y1 - wy);
    for (let y = wy; y !== y1 - v * S; y += v) out.push([wx, y]);
    // lo smusso va a gradini, perché da una tessera alla seguente si passi sempre da un lato
    for (let k = 0; k < S; k++) out.push([wx + k, y1 - v * (S - k)], [wx + k + 1, y1 - v * (S - k)]);
    for (let x = wx + S; x <= x1; x++) out.push([x, y1]);
  }
  return out;
}

/** Città e borghi in un modello solo, per il disegno e per i cammini; attorno ai borghi il bosco si dirada (`radura`). */
export function conBorghi(m: CityModel, c: Contado): CityModel {
  const ground = new Map(m.ground), objects = [...m.objects], radura = new Set<number>();
  if (c.borghi.length === POSTI.length) for (const [x, y] of stradeBorghi()) {
    ground.set(tileKey(x, y), { sprite: 'sassoso' });
    radura.add(tileKey(x, y));
  }
  for (const b of c.borghi) {
    for (const [t, g] of b.ground) ground.set(t, g);
    objects.push(...b.objects);
    const [cx, cy] = b.centro;
    for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) if (Math.hypot(x, y) <= R_CAMPI + 1.2 || b.ground.has(tileKey(cx + x, cy + y))) radura.add(tileKey(cx + x, cy + y));
  }
  return { ...m, ground, objects, radura };
}
