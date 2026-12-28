/**
 * Musica del gioco, configurata in public/musica/musica.json (si cambia senza toccare il codice):
 *
 * - Sottofondo: per ogni modalità (gioco base, vie dei mercanti, spade e castelli) una lista di tracce,
 *   suonate una dopo l'altra e poi da capo. Quando una traccia sta per finire cala per `sfumatura`
 *   secondi, poi `silenzio` secondi di pausa, poi attacca la seguente. Cambiando modalità (una partita
 *   con un'altra espansione) si passa alla sua lista allo stesso modo.
 * - Momenti forti: il sottofondo sfuma e si ferma al suo punto, e suona da sola una traccia breve (requiem,
 *   festa, battaglia...; stacchi.ts sceglie quale). Lasciata la schermata ("Prosegui") la traccia breve sfuma
 *   e il sottofondo riprende da dove era; dura comunque al più `durataMomenti` secondi (i jingle del grano fino in fondo).
 *   Vittoria e sconfitta in battaglia suonano finché la scena è aperta (da capo, se finiscono), poi 10 secondi di sfumatura.
 *
 * - Le città: chi governa una città col suo jingle (`citta`) lo sente all'inizio della partita, quando compare lo stemma
 *   (apertura). Per le buone notizie suona la festa, uguale per tutti. Chi ha anche una traccia di sottofondo (`fondoCitta`) comincia da quella, poi si alterna con quelle della modalità.
 *
 * - La peste: quando scoppia il sottofondo tace e suona la sua traccia, tutta intera; finita quella, torna il sottofondo
 *   della modalità, anche se la peste dura ancora (dal 2026-12-21: prima taceva tutto fino alla fine dell'epidemia).
 *
 * - Le fazioni: il tema di ciascuna parte appena appare la sua vignetta, al posto di ogni altro suono dell'arrivo, e va da capo
 *   fino alla fine della battaglia o del pagamento; poi sfuma (musicaFazione). Chi non ha un tema suo tiene quello della difesa.
 *
 * - La guerra: quando comincia una battaglia animata con un altro signore o coi briganti, al posto del sottofondo suona il
 *   tema dell'attacco o della difesa, da capo finché dura l'anno; dall'anno dopo sfuma e torna il sottofondo (musicaGuerra).
 *
 * I browser non suonano prima di un gesto del giocatore: la musica parte al primo clic o tasto.
 * La scelta sì/no del giocatore si ricorda. Se il file di configurazione manca, valgono i valori qui sotto.
 */
import type { FactionId } from '../domain/fazioni';
import { volumeMusica } from './suoni';

const ENV = (import.meta as { env?: { BASE_URL?: string; MODE?: string } }).env;
const BASE: string = ENV?.BASE_URL ?? '/';
const CARTELLA = `${BASE}musica/`;
export const CONFIG_URL = `${CARTELLA}musica.json`;
const KEY = 'alto-medioevo/musica';

/** Le tracce brevi dei momenti forti. */
export type Stacco = 'requiem' | 'scongiuro' | 'festa' | 'battaglia' | 'sorpresa' | 'gloria' | 'intrigo' | 'alleluia' | 'sin' | 'vittoria' | 'sconfitta' | 'nozze' | 'peste';
export const STACCHI: readonly Stacco[] = ['requiem', 'scongiuro', 'festa', 'battaglia', 'sorpresa', 'gloria', 'intrigo', 'alleluia', 'sin', 'vittoria', 'sconfitta', 'nozze', 'peste'];
/** I jingle dopo la distribuzione del grano (culle piene, morti di fame): suonano fino in fondo, oltre `durataMomenti`. */
const JINGLE: readonly Stacco[] = ['alleluia', 'sin'];
const JINGLE_MAX_S = 90;
/**
 * Vittoria e sconfitta in battaglia, e le nozze: suonano (e ricominciano da capo) finché la scena o la pergamena resta
 * aperta; lasciata ("Prosegui", "Bene") continuano altri CODA_BATTAGLIA_MS sfumando fino al silenzio.
 */
const FINO_A_PROSEGUI: readonly Stacco[] = ['vittoria', 'sconfitta', 'nozze'];
export const CODA_BATTAGLIA_MS = 10000;

/** I temi di guerra, secondo la parte di chi gioca. */
export type TemaGuerra = 'attacco' | 'difesa';

export interface ConfigMusica {
  /** il tema di ogni fazione che ne ha uno */
  fazioni: Partial<Record<FactionId, string>>;
  guerra: Record<TemaGuerra, string>;
  /** tracce di sottofondo per modalità: 'base' o l'id dell'espansione */
  modalita: Record<string, string[]>;
  momenti: Record<Stacco, string>;
  /** il jingle d'apertura di ogni città che ne ha uno (nome del feudo, rank.ts): suona solo con lo stemma, a inizio partita */
  citta: Record<string, string>;
  /** la traccia di sottofondo di ogni città che ne ha una, alternata a quelle della modalità */
  fondoCitta: Record<string, string>;
  volume: number;
  sfumatura: number;
  silenzio: number;
  durataMomenti: number;
}

/** Valori se public/musica/musica.json manca o è sbagliato (gli stessi del file). */
export const CONFIG_DEFAULT: ConfigMusica = {
  modalita: {
    base: ['pax-lombardiae.mp3', 'main_game2.mp3', 'Ohrata_The_Final_Surge.mp3'],
    'vie-mercanti': ['pax-lombardiae.mp3', 'main_game2.mp3', 'Ohrata_The_Final_Surge.mp3'],
    'spade-castelli': ['main_battle_expansion.mp3', 'main_battle_expansion2.mp3', 'Vows_of_the_Stone_Road.mp3'],
  },
  momenti: { requiem: 'requiem.mp3', scongiuro: 'scongiuro.mp3', festa: 'festa.mp3', battaglia: 'battaglia.mp3', sorpresa: 'sorpresa.mp3', gloria: 'gloria.mp3', intrigo: 'intrigo.mp3', alleluia: 'alleluia.mp3', sin: 'sin.mp3', vittoria: 'vittoria.mp3', sconfitta: 'sconfitta.mp3', nozze: 'nozze.mp3', peste: 'peste.mp3' },
  citta: {
    Taurinum: 'citta/taurinum-avvio.mp3',
    Mediolanum: 'citta/mediolanum-avvio.mp3',
    Verona: 'citta/verona-avvio.mp3',
    Ravenna: 'citta/ravenna-avvio.mp3',
    Roma: 'citta/roma-avvio.mp3',
    Beneventum: 'citta/beneventum-avvio.mp3',
    Neapolis: 'citta/neapolis-avvio.mp3',
    Barium: 'citta/barium-avvio.mp3',
    Panormus: 'citta/panormus-avvio.mp3',
  },
  fondoCitta: {
    Taurinum: 'citta/taurinum-fondo.mp3',
    Mediolanum: 'citta/mediolanum-fondo.mp3',
    Verona: 'citta/verona-fondo.mp3',
    Ravenna: 'citta/ravenna-fondo.mp3',
    Roma: 'citta/roma-fondo.mp3',
    Beneventum: 'citta/beneventum-fondo.mp3',
    Neapolis: 'citta/neapolis-fondo.mp3',
    Barium: 'citta/barium-fondo.mp3',
    Panormus: 'citta/panormus-fondo.mp3',
  },
  guerra: { attacco: 'attack.mp3', difesa: 'defense.mp3' },
  fazioni: { franchi: 'franchi.mp3', saraceni: 'saraceni.mp3', longobardi: 'longobardi.mp3', bizantini: 'bizantini.mp3', ungari: 'ungari.mp3' },
  volume: 0.35,
  sfumatura: 6,
  silenzio: 3,
  durataMomenti: 22,
};

let config: ConfigMusica = CONFIG_DEFAULT;

/** Unisce la configurazione letta ai valori di partenza: ciò che manca o è sbagliato resta com'era. */
export function leggiConfig(j: unknown): ConfigMusica {
  const o = (j && typeof j === 'object' ? j : {}) as Partial<ConfigMusica>;
  const num = (v: unknown, d: number, max: number) => (typeof v === 'number' && v >= 0 && v <= max ? v : d);
  const liste = Object.fromEntries(Object.entries(o.modalita ?? {}).filter(([, v]) => Array.isArray(v) && v.length && v.every(x => typeof x === 'string')));
  const momenti = Object.fromEntries(STACCHI.map(t => [t, typeof o.momenti?.[t] === 'string' ? o.momenti[t] : CONFIG_DEFAULT.momenti[t]])) as Record<Stacco, string>;
  return {
    modalita: { ...CONFIG_DEFAULT.modalita, ...liste },
    momenti,
    citta: { ...CONFIG_DEFAULT.citta, ...Object.fromEntries(Object.entries(o.citta ?? {}).filter(([, v]) => typeof v === 'string' && v)) },
    fondoCitta: { ...CONFIG_DEFAULT.fondoCitta, ...Object.fromEntries(Object.entries(o.fondoCitta ?? {}).filter(([, v]) => typeof v === 'string' && v)) },
    guerra: Object.fromEntries((['attacco', 'difesa'] as const).map(t => [t, typeof o.guerra?.[t] === 'string' ? o.guerra[t] : CONFIG_DEFAULT.guerra[t]])) as Record<TemaGuerra, string>,
    fazioni: { ...CONFIG_DEFAULT.fazioni, ...Object.fromEntries(Object.entries(o.fazioni ?? {}).filter(([, v]) => typeof v === 'string' && v)) },
    volume: num(o.volume, CONFIG_DEFAULT.volume, 1),
    sfumatura: num(o.sfumatura, CONFIG_DEFAULT.sfumatura, 60),
    silenzio: num(o.silenzio, CONFIG_DEFAULT.silenzio, 60),
    durataMomenti: num(o.durataMomenti, CONFIG_DEFAULT.durataMomenti, 600),
  };
}

let caricamento: Promise<void> | null = null;
/** Legge public/musica/musica.json (una volta). */
function caricaConfig(): Promise<void> {
  if (caricamento) return caricamento;
  // nei test non c'è un server da cui leggerla: valgono i valori qui sotto
  caricamento = typeof fetch === 'undefined' || ENV?.MODE === 'test' ? Promise.resolve()
    : fetch(CONFIG_URL, { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).then(j => { if (j) config = leggiConfig(j); }).catch(() => undefined);
  return caricamento;
}

/** Le tracce di una modalità, o di «modalità@città»: quella della città prima di ognuna delle altre. */
export const tracceDi = (modo: string): string[] => {
  const [m, citta] = modo.split('@'), comuni = config.modalita[m] ?? config.modalita.base ?? [], sua = citta && config.fondoCitta[citta];
  return sua ? (comuni.length ? comuni.flatMap(t => [sua, t]) : [sua]) : comuni;
};
/** Il file della traccia breve. `citta`: la schermata dello stemma di quella città, che al posto della festa ha il suo jingle, se c'è. */
export const staccoUrl = (t: Stacco, citta?: string) => CARTELLA + ((t === 'festa' && citta && config.citta[citta]) || config.momenti[t]);

/** La musica è accesa (preferenza del giocatore; all'inizio sì). */
export function musicaAccesa(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'no';
  } catch {
    return true;
  }
}

// ---------------------------------------------------------------- sfumature

const sfumature = new Map<HTMLAudioElement, ReturnType<typeof setInterval>>();
/** Porta il volume di `a` a `to` in `ms`; poi `dopo`. */
function sfuma(a: HTMLAudioElement, to: number, ms: number, dopo?: () => void): void {
  clearInterval(sfumature.get(a));
  const from = a.volume, steps = Math.max(1, Math.round(ms / 50));
  let k = 0;
  const t = setInterval(() => {
    k++;
    a.volume = Math.min(1, Math.max(0, from + ((to - from) * k) / steps));
    if (k >= steps) {
      clearInterval(t);
      sfumature.delete(a);
      dopo?.();
    }
  }, 50);
  sfumature.set(a, t);
}

function ferma(a: HTMLAudioElement): void {
  clearInterval(sfumature.get(a));
  sfumature.delete(a);
  a.pause();
}

/**
 * Avvia `a`; `fallito` se il browser rifiuta. Una pause() arrivata prima che il file fosse pronto (AbortError) non è un
 * rifiuto: la traccia resta nostra e riprenderà. Prima la si perdeva, e il sottofondo taceva per sempre.
 */
function avviaAudio(a: HTMLAudioElement, fallito: () => void): void {
  try {
    void a.play()?.catch((e: unknown) => {
      if ((e as { name?: string } | null)?.name !== 'AbortError') fallito();
    });
  } catch {
    fallito();
  }
}

// ---------------------------------------------------------------- sottofondo

let modo = 'base';
const indice: Record<string, number> = {};
/** la traccia di sottofondo che suona (o che sta finendo) */
let audio: HTMLAudioElement | null = null;
/** la traccia sta calando verso la fine (o verso il cambio di modalità) */
let finendo = false;
/** la pausa fra una traccia e l'altra */
let pausa: ReturnType<typeof setTimeout> | null = null;
/** una traccia breve suona da sola: il sottofondo è in pausa, al suo punto */
let sospesa = false;
/** il sottofondo è partito almeno una volta (c'è stato il gesto del giocatore) */
let avviata = false;
/** la traccia che cala lo fa per il cambio di modalità: dopo attacca la prima della nuova, senza avanzare */
let perCambio = false;
const ATTACCO_MS = 1500;

/** il volume del sottofondo: quello di musica.json per quello scelto dal giocatore (cursore "Musica") */
const livello = () => config.volume * (volumeMusica() / 100);

/** Attacca la traccia di turno della modalità, salendo piano. */
function attacca(): void {
  pausa = null;
  // durante una traccia breve il sottofondo tace: la traccia seguente aspetta che finisca
  // (anche quando la traccia breve è partita nel silenzio fra due tracce: prima le suonava sopra)
  if (sospesa || stacco || guerra || tace || muta()) {
    pausa = setTimeout(attacca, 1000);
    return;
  }
  const lista = tracceDi(modo);
  if (!lista.length || !musicaAccesa() || typeof Audio === 'undefined') return;
  const k = (indice[modo] ?? 0) % lista.length;
  const a = new Audio(CARTELLA + lista[k]);
  a.volume = 0;
  audio = a;
  avviata = true;
  finendo = false;
  perCambio = false;
  // poco prima della fine si comincia a calare; a volume zero si passa alla seguente (senza aspettare 'ended')
  a.addEventListener('timeupdate', () => {
    if (audio !== a || finendo || sospesa || !Number.isFinite(a.duration)) return;
    const resta = a.duration - a.currentTime;
    if (resta <= config.sfumatura) {
      finendo = true;
      sfuma(a, 0, Math.max(200, resta * 1000), () => audio === a && passa());
    }
  });
  a.addEventListener('ended', () => audio === a && passa());
  avviaAudio(a, () => {
    // senza un gesto del giocatore il browser rifiuta: si riprova al prossimo clic (vedi vigila)
    if (audio === a) audio = null;
  });
  sfuma(a, livello(), ATTACCO_MS);
}

/** Fine di una traccia (o della sfumatura per il cambio di modalità): un po' di silenzio, poi la seguente. */
function passa(): void {
  if (audio) ferma(audio);
  audio = null;
  if (!perCambio) indice[modo] = (indice[modo] ?? 0) + 1;
  perCambio = false;
  finendo = false;
  if (pausa) clearTimeout(pausa);
  pausa = setTimeout(attacca, config.silenzio * 1000);
}

/**
 * Salvagente, a ogni ridisegno della schermata: se il sottofondo dovrebbe suonare e invece tace (nessuna traccia, nessuna pausa
 * fra due tracce, nessuna traccia breve in corso), riparte dopo il solito silenzio. Il ridisegno segue un clic, quindi il browser
 * lascia suonare.
 */
function vigila(): void {
  if (tace) return;
  if (guerra) {
    if (!stacco && (!tema || tema.paused)) temaSu();
    return;
  }
  if (!avviata || !musicaAccesa() || pausa || sospesa || stacco || typeof Audio === 'undefined') return;
  if (audio && !audio.paused) return;
  if (audio) ferma(audio);
  audio = null;
  finendo = false;
  pausa = setTimeout(attacca, config.silenzio * 1000);
}

/** Suona, se accesa e se non sta già suonando. */
function suona(): void {
  if (guerra) {
    temaSu();
    return;
  }
  if (!musicaAccesa() || (audio && !audio.paused) || pausa) return;
  void caricaConfig().then(() => {
    if (!musicaAccesa() || (audio && !audio.paused) || pausa) return;
    attacca();
  });
}

/**
 * La modalità della partita ('base' o l'id dell'espansione): se cambia, la traccia che suona cala,
 * un po' di silenzio, e attacca la prima della nuova modalità. `citta`: quella di chi gioca; se ha una traccia sua, si comincia da lì.
 */
export function modalitaMusica(base: string, citta?: string): void {
  const m = citta && config.fondoCitta[citta] ? `${base}@${citta}` : base;
  if (m === modo) {
    vigila();
    return;
  }
  modo = m;
  indice[m] = 0;
  const a = audio;
  if (!a || (a.paused && !sospesa)) return;
  finendo = true;
  perCambio = true;
  // in pausa per una traccia breve: al rientro si passa alla nuova modalità (vedi riprendi)
  if (a.paused) return;
  sfuma(a, 0, config.sfumatura * 1000, () => audio === a && passa());
}

/** Accende o spegne la musica e ricorda la scelta; ritorna il nuovo stato. */
export function cambiaMusica(): boolean {
  const on = !musicaAccesa();
  try {
    localStorage.setItem(KEY, on ? 'si' : 'no');
  } catch {
    /* senza memoria vale solo per questa visita */
  }
  if (on) suona();
  else {
    if (pausa) clearTimeout(pausa);
    pausa = null;
    if (audio) ferma(audio);
    audio = null;
    sospesa = false;
    if (tema) ferma(tema);
    tema = null;
    chiudiStacco(true);
    // riaccesa nell'anno in cui la peste è scoppiata, la sua traccia ricomincia
    if (lamento) ferma(lamento);
    lamento = null;
    annuncio = null;
    ultimaPeste = '';
  }
  return on;
}

// ---------------------------------------------------------------- tracce brevi sopra il sottofondo

const STACCO_VOLUME = 0.8, SFUMA_STACCO_MS = 2500, ZITTO_MS = 700;
let stacco: HTMLAudioElement | null = null, fine: ReturnType<typeof setTimeout> | null = null, ultimo = '';
/** il tipo della traccia breve che sta suonando */
let staccoTipo: Stacco | null = null;
/** il rientro del sottofondo dopo un jingle */
let ritorno: ReturnType<typeof setTimeout> | null = null;

/** Il sottofondo messo in pausa da una traccia breve riparte da dove era, da zero volume. */
function riprendi(): void {
  if (!sospesa || guerra || tace) return;
  sospesa = false;
  const a = audio;
  if (!a || !musicaAccesa()) return;
  // fermata mentre calava verso la fine (o verso il cambio di modalità): niente coda muta, si passa alla seguente
  if (finendo) {
    passa();
    return;
  }
  a.volume = 0;
  avviaAudio(a, () => audio === a && (audio = null));
}

/** Ferma la traccia breve (sfumando) e riporta su il sottofondo; `torna` false: il sottofondo resta com'è (arriva un'altra traccia breve). */
function chiudiStacco(subito = false, ms = SFUMA_STACCO_MS, torna = true): void {
  if (fine) clearTimeout(fine);
  fine = null;
  const s = stacco;
  stacco = null;
  staccoTipo = null;
  if (s) {
    if (subito) ferma(s);
    else sfuma(s, 0, ms, () => s.pause());
  }
  if (ritorno) clearTimeout(ritorno);
  ritorno = null;
  if (!torna) return;
  const su = () => {
    ritorno = null;
    if (tace) return;
    if (guerra) {
      temaSu(ms);
      return;
    }
    riprendi();
    if (audio && !finendo && musicaAccesa()) sfuma(audio, livello(), ms);
  };
  // il sottofondo rientra a metà della sfumatura, per non mescolarsi alla traccia breve; nelle sfumature lunghe
  // (la coda delle battaglie) solo negli ultimi due secondi
  if ((sospesa || guerra) && s && !subito) ritorno = setTimeout(su, ms <= 4000 ? ms / 2 : ms - 2000);
  else su();
}

/**
 * Lasciata la schermata del momento (es. "Prosegui"): la traccia breve sfuma in pochi secondi e il sottofondo torna su.
 * Vittoria e sconfitta in battaglia hanno una coda più lunga (CODA_BATTAGLIA_MS).
 */
const LASCIA_STACCO_MS = 3500;
export function lasciaStacco(): void {
  if (stacco) chiudiStacco(false, staccoTipo && FINO_A_PROSEGUI.includes(staccoTipo) ? CODA_BATTAGLIA_MS : LASCIA_STACCO_MS);
}

/**
 * Suona la traccia breve `tipo` da sola (`citta`: solo con lo stemma d'apertura, vedi staccoUrl): il sottofondo sfuma e si ferma, e riprende quando lei finisce o sfuma. `key`: il momento del
 * gioco; la stessa schermata ridisegnata non la fa ripartire. Una traccia breve sola alla volta.
 */
export function suonaStacco(tipo: Stacco, key: string, citta?: string): void {
  if (key === ultimo) return;
  ultimo = key;
  if (muta() || !musicaAccesa() || typeof Audio === 'undefined') return;
  chiudiStacco(true, SFUMA_STACCO_MS, false);
  const s = new Audio(staccoUrl(tipo, citta));
  s.volume = STACCO_VOLUME * (volumeMusica() / 100);
  stacco = s;
  staccoTipo = tipo;
  const parti = () => {
    if (stacco !== s) return;
    if (FINO_A_PROSEGUI.includes(tipo)) {
      // nessun limite: ricomincia da capo finché la scena è aperta, e lasciaStacco le dà la coda
      s.loop = true;
    } else {
      s.addEventListener('ended', () => stacco === s && chiudiStacco());
      fine = setTimeout(() => stacco === s && chiudiStacco(), (JINGLE.includes(tipo) ? JINGLE_MAX_S : config.durataMomenti) * 1000);
    }
    avviaAudio(s, () => stacco === s && chiudiStacco(true));
  };
  // durante la guerra cala il suo tema, che riprende dopo da dove era; a guerra finita, quello che già sfumava cala in fretta
  // (quello di una fazione con più calma: è la fine della battaglia o del pagamento, e deve sfumare)
  const vecchio = !!temaVecchio && !temaVecchio.paused, t = vecchio ? temaVecchio : tema;
  if (t && !t.paused) {
    const ms = vecchio && vecchioFazione ? SFUMA_FAZIONE_MS : ZITTO_MS;
    sfuma(t, 0, ms);
    setTimeout(() => {
      if (t === temaVecchio) ferma(t);
      if (stacco !== s) return;
      ferma(t);
      parti();
    }, ms + 20);
    return;
  }
  // il sottofondo cala a zero e si mette in pausa (al suo punto), poi la traccia breve attacca da sola
  const a = audio;
  if (!a || a.paused) {
    parti();
    return;
  }
  // un timer a parte, non la fine della sfumatura: se intanto la traccia di sottofondo finisce (e la sua sfumatura si
  // interrompe) la traccia breve attacca lo stesso
  sfuma(a, 0, ZITTO_MS);
  setTimeout(() => {
    if (stacco !== s) return;
    if (audio === a && !a.paused) {
      ferma(a);
      sospesa = true;
    }
    parti();
  }, ZITTO_MS + 20);
}

// ---------------------------------------------------------------- la guerra

/** la battaglia dell'anno `anno` (q), e il tema che suona al posto del sottofondo */
interface Guerra { parte: TemaGuerra | FactionId; anno: number }
let guerra: Guerra | null = null;
let tema: HTMLAudioElement | null = null;
/** il tema che sfuma, finita la guerra */
let temaVecchio: HTMLAudioElement | null = null;
/** il tema che sfuma era di una fazione */
let vecchioFazione = false;
/** la guerra dello stesso anno che l'arrivo della fazione ha interrotto: dopo, il suo tema riprende */
let interrotta: Guerra | null = null;
/** quanto sfuma il tema di una fazione, se dopo viene una traccia breve (l'esito) */
const SFUMA_FAZIONE_MS = 3000;

const eFazione = (p: Guerra['parte']): p is FactionId => p !== 'attacco' && p !== 'difesa';
/** La fazione ha un tema tutto suo? Allora al suo arrivo non suona nient'altro. */
export const haTema = (f: FactionId): boolean => !!config.fazioni[f];
const fileTema = (p: Guerra['parte']): string => (eFazione(p) ? config.fazioni[p] ?? config.guerra.difesa : config.guerra[p]);

/** Il tema di guerra attacca, o riprende da dove era, salendo piano. */
function temaSu(ms = ATTACCO_MS): void {
  if (!guerra || tace || !musicaAccesa() || typeof Audio === 'undefined') return;
  if (!tema) {
    tema = new Audio(CARTELLA + fileTema(guerra.parte));
    tema.loop = true;
    tema.volume = 0;
  }
  const a = tema;
  if (a.paused) avviaAudio(a, () => tema === a && (tema = null));
  sfuma(a, livello(), ms);
}

/**
 * Comincia una battaglia: via il sottofondo (si ferma al suo punto) e la traccia breve, suona il tema di chi attacca o di chi
 * difende. Un'altra battaglia dello stesso anno dalla stessa parte non lo fa ricominciare.
 */
export function musicaGuerra(parte: TemaGuerra | FactionId, anno: number): void {
  const prima = guerra;
  guerra = { parte, anno };
  if (prima?.parte !== parte && tema) {
    const t = tema;
    tema = null;
    sfuma(t, 0, ZITTO_MS, () => t.pause());
  }
  if (stacco) chiudiStacco(false, ZITTO_MS, false);
  if (lamento) {
    const s = lamento;
    lamento = null;
    sfuma(s, 0, ZITTO_MS, () => s.pause());
  }
  const a = audio;
  if (a && !a.paused) {
    // un timer a parte, come in suonaStacco: la sfumatura del sottofondo può interrompersi
    sfuma(a, 0, ZITTO_MS);
    sospesa = true;
    setTimeout(() => audio === a && sospesa && ferma(a), ZITTO_MS + 20);
  }
  // il tema di una fazione attacca subito, mentre il resto cala; quello di guerra nel silenzio
  const subito = eFazione(parte);
  void caricaConfig().then(() => setTimeout(() => guerra && !stacco && temaSu(subito ? ZITTO_MS : ATTACCO_MS), subito ? 0 : ZITTO_MS));
}

/**
 * A ogni ridisegno: la fazione alle porte che aspetta la risposta (null: nessuna). Se ha un tema suo, suona da adesso; quando la
 * scelta è fatta (finita la battaglia, o pagato) sfuma e torna quel che suonava prima.
 */
export function musicaFazione(f: FactionId | null, anno = 0): void {
  if (f && haTema(f)) {
    if (guerra?.parte === f && guerra.anno === anno) return;
    if (guerra && !eFazione(guerra.parte)) interrotta = guerra;
    musicaGuerra(f, anno);
  } else if (guerra && eFazione(guerra.parte)) {
    const g = interrotta;
    interrotta = null;
    finisciTema(g);
  }
}

/**
 * A ogni ridisegno: l'anno della partita (null: nessuna partita in corso). Passato l'anno della battaglia il tema sfuma e torna
 * il sottofondo, da dove era.
 */
export function annoMusica(anno: number | null): void {
  if (interrotta && interrotta.anno !== anno) interrotta = null;
  if (!guerra || guerra.anno === anno) return;
  finisciTema(null);
}

/** Il tema che suona sfuma; poi riprende quello della guerra `dopo`, o il sottofondo da dove era. */
function finisciTema(dopo: Guerra | null): void {
  vecchioFazione = !!guerra && eFazione(guerra.parte);
  guerra = dopo;
  const t = tema, ms = t && !t.paused ? (tace ? SFUMA_FAZIONE_MS : config.sfumatura * 1000) : 0;
  tema = null;
  if (t) {
    temaVecchio = t;
    if (ms) sfuma(t, 0, ms, () => t.pause());
    else ferma(t);
  }
  setTimeout(() => {
    // una traccia breve in corso: ci penserà lei, finendo
    if (stacco || ritorno || tace) return;
    if (guerra) {
      if (!tema || tema.paused) temaSu();
      return;
    }
    if (!sospesa) {
      vigila();
      return;
    }
    riprendi();
    if (audio && !finendo && musicaAccesa()) sfuma(audio, livello(), ATTACCO_MS);
  }, ms);
}

// ---------------------------------------------------------------- il silenzio

/** la vignetta aperta non vuole musica: né il sottofondo né il tema di guerra */
let tace = false;

/**
 * A ogni ridisegno: la schermata vuole il silenzio? (la vignetta dopo aver pagato una fazione) Il tema della fazione sfuma
 * (musicaFazione, chiamata subito dopo), il resto cala e si ferma al suo punto; lasciata la schermata riprende da lì.
 */
export function taci(ora: boolean): void {
  if (ora === tace) return;
  tace = ora;
  if (ora) {
    const a = audio, t = tema;
    if (a && !a.paused) {
      sfuma(a, 0, ZITTO_MS);
      sospesa = true;
      setTimeout(() => audio === a && sospesa && ferma(a), ZITTO_MS + 20);
    }
    if (t && !t.paused && guerra && !eFazione(guerra.parte)) sfuma(t, 0, ZITTO_MS, () => t.pause());
    return;
  }
  // il tema della fazione sfuma ancora, o c'è una traccia breve: finendo, ci penseranno loro (finisciTema, chiudiStacco)
  if (stacco || ritorno || (temaVecchio && !temaVecchio.paused)) return;
  if (guerra) temaSu();
  else if (sospesa) {
    riprendi();
    if (audio && !finendo && musicaAccesa()) sfuma(audio, livello(), ATTACCO_MS);
  } else vigila();
}

// ---------------------------------------------------------------- la peste

/** c'è la peste (per accorgersi di quando scoppia) */
let peste = false;
/** la traccia della peste, finché suona: arriva in fondo anche se la peste finisce prima; intanto il resto tace */
let lamento: HTMLAudioElement | null = null, ultimaPeste = '';
/** la voce che annuncia la peste sta parlando: la traccia della peste aspetta che finisca, e intanto il sottofondo tace */
let annuncio: Promise<void> | null = null;
const muta = () => !!lamento || !!annuncio;

/**
 * A ogni ridisegno nel turno del giocatore: c'è la peste? `scoppio`: l'epidemia appena scoppiata, la cui traccia suona una
 * volta sola e per intero. Finita la traccia il sottofondo riattacca da sé (attacca aspetta, e riprova ogni secondo).
 */
export function musicaPeste(ora: boolean, scoppio: string | null = null, dopo: Promise<void> | null = null): void {
  if (ora && !peste) {
    chiudiStacco(false, ZITTO_MS, false);
    const a = audio;
    if (a) {
      if (sospesa) ferma(a);
      else sfuma(a, 0, ZITTO_MS, () => a.pause());
      indice[modo] = (indice[modo] ?? 0) + 1;
    }
    audio = null;
    sospesa = finendo = perCambio = false;
    if (avviata || pausa) {
      if (pausa) clearTimeout(pausa);
      pausa = setTimeout(attacca, 1000);
    }
  }
  peste = ora;
  if (!ora || !scoppio || scoppio === ultimaPeste || !musicaAccesa() || typeof Audio === 'undefined') return;
  ultimaPeste = scoppio;
  if (lamento) ferma(lamento);
  lamento = null;
  // prima la voce ("la peste è in città"), poi la traccia: `dopo` si compie quando la voce ha finito
  if (dopo) {
    const qui = (annuncio = dopo);
    void dopo.then(() => {
      if (annuncio !== qui) return;
      annuncio = null;
      if (peste && ultimaPeste === scoppio) lamenta();
    });
    return;
  }
  lamenta();
}

/** La traccia della peste, una volta e per intera. */
function lamenta(): void {
  if (!musicaAccesa() || typeof Audio === 'undefined') return;
  const s = new Audio(staccoUrl('peste'));
  s.volume = STACCO_VOLUME * (volumeMusica() / 100);
  lamento = s;
  s.addEventListener('ended', () => { if (lamento === s) lamento = null; });
  avviaAudio(s, () => {
    // senza un gesto del giocatore il browser rifiuta: si riprova al prossimo ridisegno
    if (lamento !== s) return;
    lamento = null;
    ultimaPeste = '';
  });
}

/** La partita è finita, o si è usciti: torna la musica normale. */
export function fineMusicaPeste(): void {
  peste = false;
  ultimaPeste = '';
  annuncio = null;
  const s = lamento;
  lamento = null;
  if (s) sfuma(s, 0, SFUMA_STACCO_MS, () => s.pause());
}

/** Al primo clic o tasto la musica parte (una volta sola: poi va da sé, traccia dopo traccia). */
export function preparaMusica(doc: Document = document): void {
  void caricaConfig();
  const start = () => {
    suona();
    if (audio || pausa) {
      doc.removeEventListener('pointerdown', start, true);
      doc.removeEventListener('keydown', start, true);
    }
  };
  doc.addEventListener('pointerdown', start, true);
  doc.addEventListener('keydown', start, true);
}

/** Il giocatore ha mosso il cursore "Musica": sottofondo e traccia breve prendono subito il nuovo volume. */
export function aggiornaVolumeMusica(): void {
  if (audio && !finendo && !sospesa && !sfumature.has(audio)) audio.volume = livello();
  if (tema && !sfumature.has(tema)) tema.volume = livello();
  for (const a of [stacco, lamento]) if (a && !sfumature.has(a)) a.volume = STACCO_VOLUME * (volumeMusica() / 100);
}
