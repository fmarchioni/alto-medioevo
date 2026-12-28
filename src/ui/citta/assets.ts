/**
 * Vista moderna: gli sprite (public/sprites). Si caricano solo quando la città
 * viene mostrata la prima volta. L'ancoraggio è sempre in basso al centro
 * dell'immagine, quindi bastano larghezza e altezza naturali: il manifest
 * serve solo alla pipeline di ritaglio.
 */
import { ATLANTI, graficaAoe } from './atlanti';
import { ATLANTI_AOE } from './atlanti-aoe';
import { ATLANTI_ORIGINALI } from './atlanti-originali';
import { EDIFICI_AOE, type EdificioAoe } from './edifici-aoe';
import { CASE_AOE } from './case-aoe';
import { CASE_ORIGINALI, EDIFICI_ORIGINALI, MONDO_ORIGINALI } from './edifici-originali';
import { aoeDisponibile, soldatiOriginali } from '../../battaglia/soldati-originali';
import { TW } from './iso';

export interface SpriteSpec {
  dir: string;
  /** correzione di scala rispetto all'impronta (i fogli non hanno scala coerente) */
  f?: number;
  /** punto dell'immagine (frazioni di larghezza e altezza) da mettere al centro della tessera, per i pezzi che non poggiano sul vertice */
  anchor?: [number, number];
  /** file da usare se diverso dal nome (lo stesso disegno con un'altra scala) */
  file?: string;
}

const t = (dir: string, f?: number, anchor?: [number, number], file?: string): SpriteSpec => ({ dir, ...(f ? { f } : {}), ...(anchor ? { anchor } : {}), ...(file ? { file } : {}) });

/** Ci sono i disegni delle tre caserme (edifici/caserma-1..3)? Finché no, la caserma si mostra con le tende. */
export const CASERME_DISEGNATE = true;

export const SPRITES: Record<string, SpriteSpec> = {
  erba: t('terreno'), 'erba-fiori': t('terreno'), 'grano-verde': t('terreno'), 'grano-maturo': t('terreno'), arato: t('terreno'),
  'riva-strada': t('terreno'), 'riva-erba': t('terreno'), lastricato: t('terreno'), sassoso: t('terreno'), allagato: t('terreno'), bruciato: t('terreno'),
  'cipresso-1': t('natura', 1.3), 'cipresso-2': t('natura', 1.3), 'cipresso-3': t('natura', 1.3), 'ulivo-1': t('natura', 1.2), 'ulivo-2': t('natura', 1.2),
  'quercia-1': t('natura', 1.3), 'quercia-2': t('natura', 1.3), sassi: t('natura', 0.8), covone: t('natura', 0.9), 'cespuglio-1': t('natura', 0.9), 'cespuglio-2': t('natura', 0.9),
  'palazzo-1': t('palazzo', 0.72), 'palazzo-2': t('palazzo', 0.84), 'palazzo-3': t('palazzo', 0.94), 'palazzo-4': t('palazzo', 1), 'palazzo-5': t('palazzo', 1.02), 'palazzo-6': t('palazzo', 1.1),
  'casa-paglia': t('edifici', 1.3), 'casa-orto': t('edifici', 1.4), 'casa-pozzo': t('edifici', 1.3),
  'mercato-1': t('edifici', 0.92),
  // il mercato che cresce (foglio di Gemini, 2026-12-05): due, tre, quattro botteghe, prima della piazza piena di mercato-1
  'mercato-bott-2': t('edifici', 0.92), 'mercato-bott-3': t('edifici', 0.92), 'mercato-bott-4': t('edifici', 0.92),
  // e i teli che ondeggiano: strisce di fotogrammi da posare sul fermo (ventoMercato in render.ts, tools/mercati-vento.py)
  'mercato-bott-2-vento': t('edifici', 0.92), 'mercato-bott-3-vento': t('edifici', 0.92), 'mercato-bott-4-vento': t('edifici', 0.92), 'mercato-1-vento': t('edifici', 0.92),
'mercato-2': t('edifici', 0.95), 'opificio-1': t('edifici', 0.98), 'opificio-2': t('edifici', 0.98),
  mulino: t('edifici', 2), granaio: t('edifici', 0.82), chiesa: t('edifici', 0.98), cattedrale: t('edifici', 1.08), fondaco: t('edifici', 1), banco: t('edifici', 0.85),
  porto: t('edifici', 2), cava: t('edifici', 1),
  // con la grafica di AoE il porto è il solo pontile (tools/pontile-dal-porto.py), sul fiume vero, col peschereccio di AoE accanto
  pontile: t('edifici', 2),
  // opere delle ere (foglio prompt19/prompt20): scriptorium 2×2; il ponte è lungo cinque tessere, ancorato alla testata sulla riva lontana
  scriptorium: t('edifici', 1), ponte: t('edifici', 2.8, [0.944, 0.93]),
  maggese: t('terreno'), legumi: t('terreno'), pecore: t('natura', 0.78), pecora: t('natura', 0.78),
  // il pastore è il villico fermo con una pecora (tools/ritaglia-48.mjs): stessa scala degli omini (PEOPLE)
  pastore: t('natura', 0.68),
  'mura-ne': t('difese', 0.9, [0.52, 0.72]), 'mura-no': t('difese', 0.9, [0.48, 0.72]), 'mura-angolo': t('difese', 1.05), torre: t('difese', 0.9),
  // Spade e castelli (foglio prompt21): torri di guardia per livello (legno, pietra, alta col fuoco), mangano e trabucco, breccia nelle mura
  'torre-guardia-1': t('difese', 1.05), 'torre-guardia-2': t('difese', 1.05), 'torre-guardia-3': t('difese', 1.05),
  mangano: t('difese', 1.1), trabucco: t('difese', 1.2), 'mura-breccia': t('difese', 1.2, [0.5, 0.76]),
  // Vie dei mercanti (foglio prompt22): il vigneto è un pezzo con la sua zolla (le viti sporgono sopra il rombo); la fiera è disegnata come un 2×2 senza
  // la tessera davanti, stesa su un lotto di 3×3: poggia più in alto del fondo del lotto
  vigneto: t('terreno', 1, undefined, 'vigneto'), 'vigneto-uva': t('terreno', 1, undefined, 'vigneto-uva'),
  cantina: t('edifici', 1), torchio: t('edifici', 0.95), fiera: t('edifici', 1, [0.5, 0.37]),
  porta: t('difese', 1.45, [0.5, 0.8]),
  // caserma (Spade e castelli): finché non ci sono i disegni (CASERME_DISEGNATE), le tende dell'accampamento
  'caserma-tende': t('difese', 0.8, undefined, 'accampamento'),
  ...(CASERME_DISEGNATE ? { 'caserma-1': t('edifici', 1), 'caserma-2': t('edifici', 1), 'caserma-3': t('edifici', 1) } : {}),
  accampamento: t('difese', 1.6), assedio: t('difese', 1.2),
  // il lazzaretto: con la grafica di AoE la cappella fra le tende (edifici-aoe.ts); con quella classica le tende dell'accampamento
  lazzaretto: t('difese', 1.1, undefined, 'accampamento'),
  // gli sfollati della piazza del mercato (PIANTA.piazza): con la grafica di AoE le tende civili; con quella classica l'accampamento
  'sfollati-1': t('difese', 1.1, undefined, 'accampamento'), 'sfollati-2': t('difese', 1.1, undefined, 'accampamento'),
};

/**
 * Le case della vista moderna al posto di quelle dipinte (index.ts, casePerAoe), col punto a terra al centro della tessera: quelle
 * disegnate da noi (edifici-originali.ts, generate da tools/originali/generaEdifici.ts) o, con la scelta "Age of Empires II" (solo
 * col server di sviluppo), quelle di AoE (case-aoe.ts). SCALA_CASA: px di mondo per px di AoE (gli omini sono a 0,69: la casa vera
 * di AoE, 2×2, su una tessera sola sta un po' più piccola, ma resta più alta di chi ci entra).
 */
export const SCALA_CASA = 0.45;
/** La casa della serie scelta (soldatiOriginali): una delle varianti, per `r` in [0, 1). */
export const casaDi = (r: number): string => {
  const nostre = soldatiOriginali(), c = nostre ? CASE_ORIGINALI : CASE_AOE;
  return `${nostre ? 'nostra' : 'aoe'}-${c[Math.floor(r * c.length) % c.length].nome}`;
};
if (graficaAoe()) {
  if (aoeDisponibile()) for (const c of CASE_AOE) SPRITES[`aoe-${c.nome}`] = t('edifici-aoe', (c.w * SCALA_CASA) / TW, [c.hx / c.w, c.hy / c.h], c.nome);
  for (const c of CASE_ORIGINALI) SPRITES[`nostra-${c.nome}`] = t('edifici-originali', (c.w * MONDO_ORIGINALI) / TW, [c.hx / c.w, c.hy / c.h], c.nome);
}
/**
 * Gli edifici fuori dallo strato statico (mulino, chiesa, cattedrale, lazzaretto, sfollati, barca, reliquia) della serie scelta, e il
 * nome della loro immagine fra gli asset. Le due serie hanno gli stessi nomi, la stessa porta e lo stesso giro del mulino.
 */
export const edificiCitta = (): Readonly<Record<string, EdificioAoe>> => (soldatiOriginali() ? EDIFICI_ORIGINALI : EDIFICI_AOE);
export const immagineEdificio = (nome: string): string => `${soldatiOriginali() ? 'nostro' : 'aoe'}-edificio:${nome}`;

const BASE: string = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export const spriteUrl = (path: string): string => `${BASE}sprites/${path}.png`;

/** Ritratti dipinti dei consiglieri (public/sprites/ritratti). */
export const portraitUrl = (name: string): string => spriteUrl(`ritratti/${name}`);

/** Pezzi dell'interfaccia dipinta (public/sprites/ui): cornici, fondi, pulsanti. */
export const UI_PIECES = ['cornice', 'cornice-piccola', 'cornice-ritratto', 'cornice-ritratto-2', 'pergamena', 'legno', 'fumetto', 'fumetto-2',
  'pulsante', 'pulsante-su', 'pulsante-no', 'sigillo', 'filetto', 'giglio', 'nastro'] as const;
export const uiUrl = (name: string): string => spriteUrl(`ui/${name}`);

/** Illustrazioni degli imprevisti (public/sprites/fatti), per numero dell'evento. */
const ILLUSTRAZIONI: Record<number, string> = {
  1: 'longobardi', 2: 'doni-saraceni', 3: 'peste', 4: 'campagna', 5: 'alluvione', 6: 'cloaca', 7: 'briganti', 8: 'ciambellano', 9: 'rivolta', 17: 'fuga-mercanti',
  10: 'franchi', 11: 'ungari', 12: 'longobardi', 13: 'bizantini', 14: 'saraceni', 15: 'decime-abate', 16: 'commercio-segreto',
  101: 'mercenari', 102: 'traditore', 103: 'tregua',
  // le vie dei mercanti: richieste (le nozze sono lo stesso dipinto della Dinastia) e imprese
  111: 'nozze', 112: 'cattedrale', 113: 'legato',
  121: 'annacquato', 122: 'contrabbando', 123: 'console', 124: 'fallito',
};
export const illustrationUrl = (name: string): string => `${BASE}sprites/fatti/${name}.jpg`;
export const eventIllustration = (eventId: number): string | undefined => (ILLUSTRAZIONI[eventId] ? illustrationUrl(ILLUSTRAZIONI[eventId]) : undefined);

/** Illustrazioni dei fatti del reame (le "Notizie dal reame"), per fatto; il ciambellano è lo stesso dell'imprevisto. */
const ILLUSTRAZIONI_FATTI: Record<string, string> = {
  piogge: 'piogge', mulino: 'mulino', immigrati: 'immigrati', eredita: 'eredita', reliquia: 'reliquia', visitaRe: 'visita-re',
  incendio: 'incendio', cavallette: 'cavallette', ciambellano: 'ciambellano', mulinoGuasto: 'mulino-guasto', muffa: 'muffa', decima: 'decima', moneteFalse: 'fellone-baldaccio',
};
export const fattoIllustration = (id: string): string | undefined => (ILLUSTRAZIONI_FATTI[id] ? illustrationUrl(ILLUSTRAZIONI_FATTI[id]) : undefined);
/** Nome del dipinto di un imprevisto o di un fatto (lo stesso della sua miniatura nel giornale). */
export const eventArt = (eventId: number): string | undefined => ILLUSTRAZIONI[eventId];
export const fattoArt = (id: string): string | undefined => ILLUSTRAZIONI_FATTI[id];
/** Miniatura duecentesca del giornale di fine anno (public/sprites/miniature). */
export const miniatureUrl = (name: string): string => `${BASE}sprites/miniature/${name}.png`;

export class Assets {
  private images = new Map<string, HTMLImageElement>();
  private started = false;

  /** Avvia il caricamento di tutti gli sprite della città e delle persone (`people`); `onLoad` a ogni immagine arrivata. */
  load(onLoad: () => void, people: readonly string[] = []): void {
    if (this.started || typeof Image === 'undefined') return;
    this.started = true;
    for (const [name, spec] of Object.entries(SPRITES)) {
      const img = new Image();
      img.onload = () => {
        this.images.set(name, img);
        onLoad();
      };
      img.src = spriteUrl(`${spec.dir}/${spec.file ?? name}`);
    }
    // le persone non cambiano lo strato statico: non serve ridisegnarlo al loro arrivo
    for (const atlante of new Set(Object.values(ATLANTI))) {
      const img = new Image();
      img.onload = () => this.images.set(`atlante:${atlante}`, img);
      img.src = spriteUrl(`persone48/${atlante}`);
    }
    // gli omini di Age of Empires II (atlanti.ts, graficaAoe), che ci sono solo col server di sviluppo
    if (graficaAoe() && aoeDisponibile()) for (const nome of ATLANTI_AOE) {
      const img = new Image();
      img.onload = () => this.images.set(`aoe:${nome}`, img);
      img.src = spriteUrl(`persone48-aoe/${nome}`);
    }
    // e gli edifici fuori dallo strato statico, nostri e (col server di sviluppo) di AoE: al loro arrivo lo strato statico si rifà
    // senza quelli di prima
    type Serie = [string, Readonly<Record<string, EdificioAoe>>, string];
    const serie: Serie[] = [['nostro', EDIFICI_ORIGINALI, 'edifici-originali'], ...(aoeDisponibile() ? [['aoe', EDIFICI_AOE, 'edifici-aoe'] as Serie] : [])];
    if (graficaAoe()) for (const [chi, edifici, dir] of serie) for (const nome of Object.keys(edifici)) {
      const img = new Image();
      img.onload = () => {
        this.images.set(`${chi}-edificio:${nome}`, img);
        onLoad();
      };
      img.src = spriteUrl(`${dir}/${nome}`);
    }
    for (const name of people) {
      const img = new Image();
      img.onload = () => this.images.set(name, img);
      img.src = spriteUrl(`persone/${name}`);
    }
  }

  private conOriginali = false;
  /** Gli omini disegnati da noi (tools/originali), la prima volta che si accendono. */
  caricaOriginali(): void {
    if (this.conOriginali || typeof Image === 'undefined') return;
    this.conOriginali = true;
    for (const nome of Object.keys(ATLANTI_ORIGINALI)) {
      const img = new Image();
      img.onload = () => this.images.set(`originale:${nome}`, img);
      img.src = spriteUrl(`persone48-originali/${nome}`);
    }
  }

  /** L'immagine, se è già arrivata. */
  get(name: string): HTMLImageElement | undefined {
    return this.images.get(name);
  }
}
