/**
 * La battaglia con le fazioni (tools/fazioni.html): una fazione del gioco si presenta sotto le mura, la sua vignetta offre le
 * scelte dell'imprevisto (src/ui/fazioni.ts, optionText) e, se si combatte, la battaglia del prototipo dell'assalto comincia
 * subito: difendi tu, e assale la fazione col suo esercito (cavalli, arieti o trabucchi) e la sua strategia.
 *
 * Non vengono per distruggere ma per saccheggiare: ciascuna ha quante perdite sopporta prima di andarsene (`perdite`), quanto
 * aspetta che la porta ceda (`pazienza`) e quante ondate di bottino le bastano (`ondate`). Con la distruzione totale (lo sgarro
 * pesante, ?totale=1) non si accontentano: bruciano le case, restano fino alla rotta e assaltano il fortino.
 *
 * Nel gioco lo accende modoFazione (src/ui/battaglie.ts), quando si sceglie di combattere una fazione con le battaglie animate;
 * la pagina di prova tools/fazioni.html lo accende coi parametri dell'indirizzo (modo). La battaglia (campo.ts) lo chiede nei pochi
 * punti in cui quella con le fazioni è diversa.
 */
import { BATTLE_OPTIONS, FACTION_OPTIONS, FACTION_STRENGTH, FACTIONS, type FactionId, type FactionOption } from '../domain/fazioni';
import type { Player } from '../domain/types';
import { illustrationUrl } from '../ui/citta/assets';
import { c64ify } from '../ui/theme';
import { crest, INFO, optionText, sceltaFrase, testoResa } from '../ui/fazioni';
export { breveResa, testoResa } from '../ui/fazioni';
import { C, RING_2 } from '../ui/citta/layout';
import { apri, portaVicina, STRATEGIA_SIGNORI, type Assalto, type Setup, type Strategia, type Struttura } from './sim';

type Rgb = [number, number, number];
/** i numeri della vignetta, all'italiana */
const cifra = (v: number) => Math.round(v).toLocaleString('it-IT');
type Piano = 'scorreria' | 'sbarco' | 'ariete' | 'urto' | 'breccia';

export interface Fazione {
  /** il colore dei suoi uomini (dagli stemmi; i Franchi d'oro, perché l'azzurro è del feudo di Taurinum) */
  colore: Rgb;
  /** quanti dei suoi soldati sono arcieri, e quanti fanti e arcieri vanno a cavallo */
  arcieri: number;
  cavalli: { fanti?: number; arcieri?: number };
  arieti: number;
  catapulte: number;
  aspetto: Setup['aspetto'];
  /** se ne va quando ha perso questa parte degli uomini, quando la porta non cede in `pazienza` secondi, o dopo `ondate` ondate di bottino */
  perdite: number;
  pazienza: number;
  ondate: number;
  piano: Piano;
  /** il suo modo di combattere: lo schieramento degli arcieri, la formazione dei fanti, la carica, il trabucco (Strategia) */
  strategia: Strategia;
  /** a mani vuote per la porta che non cede, prima di andarsene bruciano tante zolle di campo fuori dalle mura */
  ritorsione?: number;
  /** com'è fatto e come combatte, per il pannello */
  descrizione: string;
}

export const FAZIONI: Record<FactionId, Fazione> = {
  ungari: {
    colore: [184, 50, 30], arcieri: 0.6, cavalli: { fanti: 1, arcieri: 1 }, arieti: 0, catapulte: 0, aspetto: { cavaliere: 'cav-huszar', arciereACavallo: 'cav-arciere' },
    perdite: 0.2, pazienza: 150, ondate: 1, piano: 'scorreria', ritorsione: 8,
    // arcieri a cavallo sui due fianchi, la fila lunga dei predoni, la carica appena il nemico è a tiro
    strategia: { arcieri: 'avanti', formazione: 'lunga', cavalleria: 'subito', trabucco: 'unita' },
    descrizione: 'Tutti a cavallo, senza macchine: gli arcieri tirano sulle mura, i cavalieri sfondano la porta. Non assediano: se la porta non cede presto bruciano i campi fuori dalle mura e se ne vanno (prima, se le frecce li colpiscono); con un quinto di perdite rinunciano. Una sola ondata di bottino.',
  },
  saraceni: {
    colore: [47, 107, 58], arcieri: 0.4, cavalli: { fanti: 0.5 }, arieti: 1, catapulte: 0, aspetto: { fante: 'fante-lanciere', cavaliere: 'cav-cammello' },
    perdite: 0.25, pazienza: 150, ondate: 1, piano: 'sbarco',
    // di corsa, stretti dietro l'ariete; gli arcieri da una parte sola, sulla sinistra
    strategia: { arcieri: 'sinistra', formazione: 'compatta', cavalleria: 'subito', trabucco: 'unita' },
    descrizione: "Sbarcati di corsa: un ariete, i fanti e i cammelli dietro, tutti dentro appena la porta cede. Prendono la prima ondata e tornano alle navi; con un quarto di perdite rinunciano.",
  },
  franchi: {
    colore: [227, 187, 79], arcieri: 0.3, cavalli: { fanti: 0.35 }, arieti: 2, catapulte: 0, aspetto: { cavaliere: 'cav-cavaliere' },
    perdite: 0.4, pazienza: 220, ondate: 2, piano: 'ariete',
    // ordinati: gli arcieri dietro i fanti a coprirli, la cavalleria aspetta quella nemica per colpire doppio
    strategia: { arcieri: 'dietro', formazione: 'compatta', cavalleria: 'risposta', trabucco: 'mura' },
    descrizione: 'Ordinati: due arieti alla porta, gli arcieri a coprirli, fanti e cavalieri fuori tiro finché la porta cede. Due ondate di bottino; reggono fino a quattro uomini su dieci perduti.',
  },
  longobardi: {
    colore: [139, 42, 30], arcieri: 0.25, cavalli: { fanti: 0.15 }, arieti: 2, catapulte: 0, aspetto: { fante: 'fante-huskarl', cavaliere: 'cav-cavaliere' },
    perdite: 0.5, pazienza: 260, ondate: 3, piano: 'urto',
    // la massa dei fanti, gli arcieri sulla destra; la cavalleria quando si è già nella mischia
    strategia: { arcieri: 'destra', formazione: 'compatta', cavalleria: 'mischia', trabucco: 'mura' },
    descrizione: "Fanteria in massa: i fanti aspettano fuori tiro mentre gli arieti battono, e quando la porta è a metà vanno a finirla con loro sotto le frecce. Testardi: restano finché hanno preso tutto il bottino, e cedono solo a metà degli uomini.",
  },
  bizantini: {
    colore: [91, 42, 110], arcieri: 0.35, cavalli: { fanti: 0.35 }, arieti: 0, catapulte: 2, aspetto: { fante: 'fante-variago', cavaliere: 'cav-catafratto' },
    perdite: 0.35, pazienza: 260, ondate: 2, piano: 'breccia',
    // la fila lunga e disciplinata, gli arcieri sui due fianchi, i catafratti in risposta; i trabucchi alle mura
    strategia: { arcieri: 'avanti', formazione: 'lunga', cavalleria: 'risposta', trabucco: 'mura' },
    descrizione: 'Ingegneri: due trabucchi aprono una breccia nelle mura accanto alla porta, poi entrano variaghi e catafratti. Pazienti; due ondate di bottino, e se ne vanno a un terzo di perdite.',
  },
};

/**
 * Contro un'orda il popolo prende le armi, anche accanto ai soldati: `parte` dei servi, e la metà con `meta` soldati nel
 * fortino, un terzo col doppio… (chi arruola ha uomini migliori, non di più). `arcieri`: quanti di loro hanno l'arco da caccia. Taratura: tools/taratura/orde.run.ts.
 */
export const MILIZIA_ORDE = { parte: 0.217, meta: 30, arcieri: 0.35, merli: 0.05, merliTrabucchi: 0.5 };
/**
 * Lo schieramento si adatta al nemico (2026-12-28): contro chi porta trabucchi (i Bizantini) metà dei soldati sale sulle
 * mura a rispondere ai tiri; contro arieti e cavalieri restano quasi tutti dietro la porta (`merli`). Banco:
 * tools/taratura/replica-fazione.run.ts (REP_MERLI).
 */
export const merliContro = (f?: FactionId): number => (f && FAZIONI[f].catapulte > 0 ? MILIZIA_ORDE.merliTrabucchi : MILIZIA_ORDE.merli);
export function miliziaOrde(soldati: number, servi: number, f?: FactionId): { uomini: number; arcieri: number; merli: number } {
  const uomini = Math.max(0, Math.floor((servi * MILIZIA_ORDE.parte * MILIZIA_ORDE.meta) / (MILIZIA_ORDE.meta + Math.max(0, soldati))));
  return { uomini, arcieri: Math.round(uomini * MILIZIA_ORDE.arcieri), merli: merliContro(f) };
}

export interface Api {
  /** comincia la battaglia */
  via: () => void;
  /** chiude il campo senza battaglia (nel gioco: si è scelta un'altra via, ModoFazioni.scelta) */
  chiudi: () => void;
  /** la fine senza battaglia: titolo e testo */
  esito: (titolo: string, testo: string) => void;
  /** rischiera il campo con questi numeri (i servi scelti nella vignetta dei briganti): la vignetta si riapre */
  rifai: (x: Partial<import('./sim').Setup>) => void;
}

export interface ModoFazioni {
  fazione: FactionId;
  totale: boolean;
  colore: Rgb;
  /** l'esercito della fazione, sopra i parametri dell'indirizzo */
  setup(q: URLSearchParams): Omit<Partial<Setup>, 'rango'> & { soldati: number; arcieri: number; catapulte: number };
  comanda(a: Assalto): void;
  pannello(): string;
  esito(a: Assalto): [string, string];
  /** le condizioni della resa, se le sa chi apre la battaglia (nel gioco: src/ui/battaglie.ts); nella pagina di prova no */
  condizioni?: (a: Assalto) => import('../domain/fazioni').Resa;
  /** la vignetta, a ogni battaglia nuova, nel riquadro `box`: nella pagina di prova, o nel gioco con `gioco` */
  avvia(a: Assalto, box: HTMLElement, api: Api): void;
  /** nel gioco: le scelte vere dell'imprevisto, coi testi del gioco (src/ui/app.ts) */
  gioco?: VignettaGioco;
  /** nel gioco: la scelta fatta nella vignetta */
  scelta?: FactionOption;
  /** un loro cavaliere aspetta la risposta in città, vicino ai tuoi soldati (campo.ts, il messaggero) */
  messaggero: true;
}

/** Le scelte con cui si paga (oro, dote o grano): il messaggero torna al campo con le monete che luccicano. */
export const PAGAMENTI: FactionOption[] = ['tributo', 'riscatto', 'corrompere', 'passaggio', 'matrimonio', 'sottomettersi'];

/** Una scelta dell'imprevisto, come la mostra il gioco: `ok` false se non si può (e `sub` dice perché). */
export interface SceltaVignetta { id: FactionOption; ok: boolean; label: string; emblem: string; sub: string }

/** La vignetta del gioco sul campo: le scelte, e i testi dell'arrivo (titolo, sottotitolo e didascalia). */
export interface VignettaGioco {
  scelte: SceltaVignetta[];
  titolo: string;
  sottotitolo: string;
  didascalia: string;
  /** i soldati del fortino di chi difende */
  soldati: number;
}

/** La fazione che assale nel gioco: `totale` se si è fatto lo sgarro pesante (per ora mai). */
export const modoFazione = (fazione: FactionId, totale = false): ModoFazioni => modo(new URLSearchParams({ fazione, ...(totale ? { totale: '1' } : {}) }));

export function modo(q: URLSearchParams): ModoFazioni {
  const fazione = (FACTIONS as string[]).includes(q.get('fazione') ?? '') ? (q.get('fazione') as FactionId) : 'ungari';
  const F = FAZIONI[fazione], info = INFO[fazione], totale = q.get('totale') === '1';
  /** perché se ne vanno, detto dal comandante */
  let motivo: 'perdite' | 'pazienza' | 'sazi' | 'forti' | 'ritorsione' | 'cacciati' | '' = '';
  /** la ritorsione in corso: le zolle da bruciare, quella a cui sono, quando prende fuoco, la salute all'inizio */
  let rit: { mete: [number, number][]; i: number; fuoco: number; salute: number; fine: number } | null = null;
  /** zolle bruciate finora (per l'esito) */
  const bruciate = (a: Assalto) => a.campiBruciati;
  const ritorsione = (a: Assalto) => {
    if (!rit) {
      const us = vivi(a), cx = us.reduce((k, u) => k + u.x, 0) / Math.max(1, us.length), cy = us.reduce((k, u) => k + u.y, 0) / Math.max(1, us.length);
      const mete = a.campi().sort((p, q) => Math.hypot(p[0] + 0.5 - cx, p[1] + 0.5 - cy) - Math.hypot(q[0] + 0.5 - cx, q[1] + 0.5 - cy)).slice(0, F.ritorsione);
      if (!mete.length) return via(a, 'pazienza');
      rit = { mete, i: 0, fuoco: 0, salute: salute(a), fine: a.t + RITORSIONE.durata };
    }
    // sotto le frecce ci ripensano: feriti o morti, se ne vanno prima
    if (rit.salute - salute(a) > RITORSIONE.ferite) return via(a, 'cacciati');
    if (rit.i >= rit.mete.length || a.t > rit.fine) return via(a, 'ritorsione');
    const [gx, gy] = rit.mete[rit.i];
    for (const g of ['fanti', 'arcieri'] as const) if (a.ordini[g]?.gx !== gx || a.ordini[g]?.gy !== gy) a.ordina(g, gx, gy);
    const sopra = vivi(a).some(u => u.tipo === 'fante' && Math.hypot(u.x - gx - 0.5, u.y - gy - 0.5) < 1.2);
    if (sopra && !rit.fuoco) rit.fuoco = a.t + RITORSIONE.accendi;
    if (rit.fuoco && a.t >= rit.fuoco) {
      a.brucia(gx, gy);
      rit.i++;
      rit.fuoco = 0;
    }
  };
  const via = (a: Assalto, m: typeof motivo) => {
    motivo = m;
    a.ritirata();
  };

  const m: ModoFazioni = {
    fazione, totale, colore: F.colore, messaggero: true,

    setup(q) {
      const soldati = q.has('soldati') ? Number(q.get('soldati')) : Math.round(500 * FACTION_STRENGTH[fazione]);
      return {
        // terre abbastanza da avere campi anche davanti alla porta, dove la ritorsione si vede (e le frecce arrivano)
        acri: q.has('acri') ? Number(q.get('acri')) : 1200,
        soldati, arcieri: Math.round(soldati * F.arcieri), catapulte: F.catapulte, arieti: F.arieti, cavalli: F.cavalli, aspetto: F.aspetto, strategia: F.strategia, strategiaDif: STRATEGIA_SIGNORI,
        ...(totale ? { incendio: true } : {}),
      };
    },

    comanda(a) {
      if (a.fine) return;
      const k = a.sacco, perdite = a.conti().caduti / Math.max(1, a.setup.soldati);
      if (!a.vita) {
        // vengono a saccheggiare: troppe perdite, una porta che non cede, o il bottino che bastava, e se ne vanno
        // a mani vuote, chi ha la ritorsione brucia i campi prima di andarsene (per le perdite o per la porta che non cede)
        if (rit) return ritorsione(a);
        const vuoti = !k && !totale && F.ritorsione;
        if (perdite > (totale ? 0.7 : F.perdite)) return vuoti ? ritorsione(a) : via(a, 'perdite');
        // la pazienza finita, o niente più da fare (le macchine perse con la cerchia intera, nessun colpo da un pezzo: STALLO)
        if (!k && (a.stallo || (!totale && a.t > F.pazienza))) return vuoti ? ritorsione(a) : via(a, 'pazienza');
        if (k) {
          if (a.assaltabile) return totale ? void a.combatti(true) : via(a, 'sazi');
          if (!totale && k.ondata >= F.ondate) return via(a, 'sazi');
          if (!totale && k.ondata > 0 && a.disperazione() > 0.75) return via(a, 'forti');
        }
      }
      const porta = portaVicina(a);
      switch (F.piano) {
        // senza macchine: fanti (qui a cavallo) alla porta sotto la copertura degli arcieri
        case 'scorreria': return apri(a, porta, true);
        // tutti dentro insieme, senza aspettare gli arcieri
        case 'sbarco': return largo(a, porta, 'sbarco') || apri(a, porta, false);
        case 'ariete': return largo(a, porta, 'ariete') || apri(a, porta, true);
        // i fanti accompagnano gli arieti alla porta e la battono con loro
        case 'urto': return largo(a, porta, 'urto') || apri(a, porta, true);
        // la breccia accanto alla porta
        case 'breccia': return apri(a, a.strutturaA(C + 4, C + RING_2), true);
      }
    },

    pannello() {
      const n = (id: string, nome: string, v: number, max: number) => `<label>${nome}<input id="f-${id}" type="number" min="0" max="${max}" value="${v}"></label>`;
      return `<label>Fazione<select id="f-fazione">${FACTIONS.map(f => `<option value="${f}"${f === fazione ? ' selected' : ''}>${INFO[f].name}</option>`).join('')}</select></label>`
        + n('soldati', 'Soldati', Number(q.get('soldati') ?? Math.round(500 * FACTION_STRENGTH[fazione])), 5000)
        + n('difensori', 'Difensori', Number(q.get('difensori') ?? 300), 5000) + n('mura', 'Cerchie di mura', Number(q.get('mura') ?? 1), 2)
        + `<label>Distruzione totale<input id="f-totale" type="checkbox"${totale ? ' checked' : ''}></label>`
        + `<p class="descrizione">${F.descrizione}${totale ? ' <b>Distruzione totale:</b> bruciano le case, non si ritirano per le perdite e assaltano il fortino.' : ''}</p>`;
    },

    esito(a) {
      const N = info.name, b = a.preso();
      switch (a.fine) {
        case 'bottino': return [`${N} se ne vanno col bottino`, `Hanno caricato il ${Math.round(b.parte * 100)}% del bottino${motivo === 'forti' ? ': la tua ultima difesa faceva paura, e non hanno voluto rischiare' : motivo === 'perdite' ? ', ma le perdite li hanno convinti a tornare indietro' : ': era quello per cui erano venuti'}. La città resta tua.`];
        case 'ritirata': return [`${N} si ritirano`, motivo === 'ritorsione' ? `Le mura hanno retto, ma prima di andarsene hanno dato fuoco a ${bruciate(a)} zolle di campo fuori dalle mura.` : motivo === 'cacciati' ? `Le mura hanno retto. Hanno cominciato a bruciare i campi${bruciate(a) ? ` (${bruciate(a)} zolle)` : ''}, ma le tue frecce li hanno cacciati.` : motivo === 'pazienza' ? 'Le mura hanno retto: non erano venuti per un assedio, e se ne vanno a mani vuote.' : motivo === 'perdite' ? 'Hanno perso troppi uomini sotto le tue mura, e tornano indietro a mani vuote.' : 'Suonano la ritirata e se ne vanno a mani vuote.'];
        case 'rotta': return [`${N} sono in rotta!`, 'Gli assalitori fuggono: la città è salva.'];
        case 'tramonto': return ['È calato il sole', `La città ha resistito fino a sera: ${info.the} tornano al loro campo.`];
        case 'conquista': return ['La città è caduta!', `Gli ultimi difensori hanno ceduto: ${info.the} non volevano bottino, ma vendetta.`];
        case 'resa': return ['Ti sei arreso', `${N} accettano la resa. ${m.condizioni ? testoResa(m.condizioni(a), info.the) : 'Le condizioni le dettano nel gioco.'}`];
        default: return ['', ''];
      }
    },

    avvia(a, box, api) {
      motivo = '';
      rit = null;
      const s = a.setup, servi = s.servi, G = m.gioco;
      // il signore finto della vignetta di prova: quel che serve ai testi delle scelte (tributi, doti, grano)
      const p = { scudi: s.scudi ?? 3000, grano: s.grano ?? 8000, servi, feudo: s.feudo ?? 0, credito: 0, palazzo: 4 } as unknown as Player;
      // l'esito dipende da come difendi: niente percentuali, solo quanti sono da una parte e dall'altra
      const forze = `Nemici <b>${cifra(s.soldati)}</b> · tuoi soldati <b>${cifra(G?.soldati ?? s.difensori)}</b> · ${s.popolo ? `servi in armi <b>${cifra(s.popolo.uomini)}</b>` : `tuoi servi <b>${cifra(servi ?? 0)}</b>`}`;
      const scelte: SceltaVignetta[] = G?.scelte ?? (FACTION_OPTIONS[fazione] as readonly FactionOption[]).map(o => {
        const t = optionText(p, fazione, o), no = totale && !BATTLE_OPTIONS.includes(o);
        // la vendetta non si compra: con la distruzione totale resta solo la battaglia
        return { id: o, ok: !no, label: t.label, emblem: t.emblem, sub: no ? 'non vogliono oro: vogliono vendetta' : t.sub };
      });
      const carte = scelte.map(c => {
        const guerra = BATTLE_OPTIONS.includes(c.id);
        // sul campo niente percentuali: la battaglia la combatti tu
        const sub = guerra && c.ok ? `si combatte qui; ${c.sub.replace(/^vittoria [^;]*; /, '')}` : c.sub;
        // nel pulsante solo il titolo; la spiegazione compare passandoci sopra (chi non si può scegliere dice perché, in chiaro)
        return `<button data-opt="${c.id}" class="${guerra ? 'via' : ''}" data-tip="${sub.replace(/"/g, '&quot;')}" ${c.ok ? '' : 'disabled'}><b>${c.emblem} ${c.label}</b>${c.ok ? '' : `<small>${sub}</small>`}</button>`;
      }).join('');
      const didascalia = G?.didascalia ?? (totale ? `Non vengono per il bottino, mio signore: è la vendetta per lo sgarro che avete fatto ${info.the.replace(/^(i|gli) /, 'ai ')}. Bruceranno tutto.` : info.captions('mio signore')[Math.floor(Math.random() * 2)]);
      box.innerHTML = c64ify(`<div class="testa">${crest(fazione, 48)}<div><h1>${G?.titolo ?? info.name}</h1></div></div>
        <p class="arrivo">${didascalia}</p>
        <p class="arrivo domanda">${G?.sottotitolo ?? `${info.headline} ${sceltaFrase(scelte.filter(c => c.ok).map(c => c.label))}`}</p>
        <figure><img src="${illustrationUrl(fazione)}" alt="${info.name}"><div class="battuta">${info.lines[Math.floor(Math.random() * info.lines.length)]}</div></figure>
        <p class="forze">${forze}</p>
        <div class="scelte">${carte}</div>`);
      box.hidden = false;
      box.onclick = e => {
        const b = (e.target as HTMLElement).closest('button');
        if (!b?.dataset.opt || b.disabled) return;
        const o = b.dataset.opt as FactionOption, c = scelte.find(x => x.id === o)!;
        box.hidden = true;
        m.scelta = o;
        if (BATTLE_OPTIONS.includes(o)) api.via();
        else if (G) api.chiudi();
        else api.esito(c.label, `${c.sub} Nessuna battaglia: ${info.the} se ne vanno.`);
      };
    },
  };
  return m;
}

/**
 * La ritorsione: quanti secondi al più, quanta salute dell'esercito persa in più (ferite e morti, sul totale) la fa finire,
 * quanti secondi per dar fuoco a una zolla.
 */
export const RITORSIONE = { durata: 45, ferite: 0.04, accendi: 3 };

/** la salute dell'esercito: i punti vita che gli restano, sul totale con cui è partito */
export const salute = (a: Assalto) => {
  const us = a.unita.filter(u => u.parte === 'att');
  return us.reduce((k, u) => k + (u.morto === undefined && !u.via ? Math.max(0, u.hp) : 0), 0) / Math.max(1, us.reduce((k, u) => k + u.max, 0));
};
const vivi = (a: Assalto) => a.unita.filter(u => u.parte === 'att' && u.morto === undefined && !u.rotta && !u.via);

/**
 * Gli arieti vanno alla porta per la strada più corta, ma la fanteria schierata davanti gliela sbarra: finché non sono arrivati
 * fanti e arcieri si spostano sui fianchi, a sinistra e a destra della strada, anche sotto il tiro delle mura. Passati gli
 * arieti i fanti si riparano indietro, fuori tiro (`RIPARO`), mentre gli arcieri restano vicini a tirare su quelli delle mura.
 * Con l'urto (Longobardi) i fanti tornano alla porta quando è a metà, per finirla con gli arieti. Senza più arieti la porta la
 * sfondano i fanti. Ritorna false quando la porta è giù (allora pensa apri).
 */
function largo(a: Assalto, porta: Struttura | undefined, piano: 'sbarco' | 'ariete' | 'urto'): boolean {
  if (!porta || porta.giu) return false;
  const vai = (g: 'fanti' | 'arcieri' | 'catapulte', x: number, y: number) => {
    if (a.ordini[g]?.gx !== x || a.ordini[g]?.gy !== y) a.ordina(g, x, y);
  };
  const { gx, gy } = porta.o, arieti = vivi(a).filter(u => u.ariete);
  if (!arieti.length) {
    vai('fanti', gx, gy);
    vai('arcieri', gx, gy);
    return true;
  }
  vai('catapulte', gx, gy);
  // arrivati: un ariete sotto la porta, o la porta già battuta (se il primo cade il secondo ha la strada libera)
  const arrivati = porta.hp < porta.max || arieti.some(u => Math.hypot(u.x - gx - 0.5, u.y - gy - 0.5) < 1.1);
  // la fanteria a sinistra, gli arcieri a destra: la strada dietro la porta resta libera
  vai('arcieri', gx + LATO, gy + (arrivati ? 3 : 5));
  if (piano === 'urto' && porta.hp < porta.max * 0.5) vai('fanti', gx, gy);
  else vai('fanti', gx - LATO, arrivati ? Math.min(30, gy + RIPARO) : gy + 4);
  return true;
}
/** quanto si scostano dalla strada della porta, e quanto si riparano indietro dalle mura (le frecce arrivano a 6,4) */
const LATO = 6, RIPARO = 9;

/** Il pannello della fazione: a ogni cambio si ricarica la pagina coi nuovi parametri. */
export function ascoltaPannello(q: URLSearchParams, pannello: HTMLElement): void {
  pannello.addEventListener('change', () => {
    const v = (id: string) => (document.getElementById(`f-${id}`) as HTMLInputElement).value;
    const nuova = v('fazione') !== q.get('fazione');
    q.set('fazione', v('fazione'));
    // cambiando fazione l'esercito torna quello della fazione
    if (nuova) q.delete('soldati');
    else q.set('soldati', v('soldati'));
    q.set('difensori', v('difensori'));
    q.set('mura', v('mura'));
    if ((document.getElementById('f-totale') as HTMLInputElement).checked) q.set('totale', '1');
    else q.delete('totale');
    location.search = String(q);
  });
}
