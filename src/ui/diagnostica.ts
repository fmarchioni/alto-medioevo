/**
 * I log del gioco su disco, per studiare i guasti fuori dal browser (solo col server di sviluppo: npm run dev,
 * avvia-gioco.bat; nel gioco pubblicato e nelle prove non parte niente). Il plugin di vite.config.ts scrive le voci in
 * logs/<sessione>.jsonl, una voce JSON per riga, e cancella i file più vecchi di tre giorni.
 *
 * Le voci (`k`):
 * - `avvio`: la pagina si è aperta (versione, indirizzo, finestra);
 * - `azione`: un pulsante premuto (i suoi data-*), con l'anno, il signore e la fase in cui lo si è premuto;
 * - `fase`: la fase della partita è cambiata;
 * - `log`: le righe nuove del registro della partita (GameState.log);
 * - `stato`: tutto lo stato della partita, a ogni anno nuovo e a ogni partita caricata o cominciata, per rigiocarla;
 * - `errore`: un errore JavaScript o una promessa rifiutata, con lo stack e lo stato della partita in quel momento;
 * - `console`: un console.error o console.warn.
 */
import type { Game } from '../domain/turn';
import { VERSION } from '../version';

type Voce = Record<string, unknown> & { k: string };

const attiva = typeof window !== 'undefined' && !!import.meta.env?.DEV && import.meta.env?.MODE !== 'test';
const due = (n: number) => String(n).padStart(2, '0');
const ora = new Date();
/** la sessione: il momento in cui la pagina si è aperta, così i file si ordinano da soli */
const sessione = `${ora.getFullYear()}-${due(ora.getMonth() + 1)}-${due(ora.getDate())}_${due(ora.getHours())}-${due(ora.getMinutes())}-${due(ora.getSeconds())}`;

let coda: Voce[] = [];
let gioco: () => Game | null = () => null;
/** l'ultima partita vista, l'anno, la fase e le righe di registro già spedite */
let visto: { state: unknown; q: number; fase: string; righe: number } | null = null;

function metti(v: Voce): void {
  if (!attiva) return;
  coda.push({ t: new Date().toISOString(), ...v });
  if (v.k === 'errore') manda();
}

function manda(chiusura = false): void {
  if (!coda.length) return;
  const corpo = JSON.stringify({ sessione, voci: coda });
  coda = [];
  if (chiusura && navigator.sendBeacon) navigator.sendBeacon('/__log', new Blob([corpo], { type: 'application/json' }));
  else void fetch('/__log', { method: 'POST', headers: { 'content-type': 'application/json' }, body: corpo, keepalive: corpo.length < 60000 }).catch(() => {});
}

/** dove si è nella partita, in breve */
function dove(g: Game | null): Record<string, unknown> {
  if (!g) return {};
  const st = g.state;
  return { anno: 900 + st.q, signore: st.current, nome: st.players[st.current]?.name, fase: st.phase.kind };
}

const stato = (g: Game | null) => (g ? JSON.parse(JSON.stringify(g.state)) as unknown : null);

/** All'avvio dell'app: `g` dà la partita in corso (o null). */
export function avviaDiagnostica(g: () => Game | null): void {
  if (!attiva) return;
  gioco = g;
  metti({ k: 'avvio', versione: VERSION, url: location.href, finestra: `${innerWidth}x${innerHeight}`, browser: navigator.userAgent });
  addEventListener('error', e => metti({ k: 'errore', messaggio: e.message, dove: `${e.filename}:${e.lineno}:${e.colno}`, stack: e.error instanceof Error ? e.error.stack : undefined, ...dove(gioco()), stato: stato(gioco()) }));
  addEventListener('unhandledrejection', e => {
    const r = e.reason as unknown;
    metti({ k: 'errore', messaggio: r instanceof Error ? r.message : String(r), stack: r instanceof Error ? r.stack : undefined, promessa: true, ...dove(gioco()), stato: stato(gioco()) });
  });
  for (const livello of ['error', 'warn'] as const) {
    const prima = console[livello].bind(console);
    console[livello] = (...args: unknown[]) => {
      prima(...args);
      metti({ k: 'console', livello, testo: args.map(a => (a instanceof Error ? a.stack ?? a.message : typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })())).join(' ').slice(0, 4000) });
    };
  }
  setInterval(() => manda(), 2000);
  addEventListener('pagehide', () => manda(true));
}

/** Un pulsante premuto (i data-* del pulsante). */
export function annotaAzione(data: DOMStringMap): void {
  if (!attiva) return;
  metti({ k: 'azione', ...Object.fromEntries(Object.entries(data)), ...dove(gioco()) });
}

/** Dopo ogni disegno della pagina: la fase cambiata, le righe nuove del registro, lo stato a ogni anno nuovo. */
export function annotaPasso(): void {
  if (!attiva) return;
  const g = gioco();
  if (!g) {
    visto = null;
    return;
  }
  const st = g.state, fase = `${st.current}:${st.phase.kind}`;
  if (visto?.state !== st) {
    metti({ k: 'stato', motivo: 'partita', ...dove(g), stato: stato(g) });
    visto = { state: st, q: st.q, fase, righe: st.log.length };
    return;
  }
  if (st.log.length > visto.righe) metti({ k: 'log', righe: st.log.slice(visto.righe) });
  if (st.log.length !== visto.righe) visto.righe = st.log.length;
  if (fase !== visto.fase) {
    visto.fase = fase;
    metti({ k: 'fase', ...dove(g) });
  }
  if (st.q !== visto.q) {
    visto.q = st.q;
    metti({ k: 'stato', motivo: 'anno', ...dove(g), stato: stato(g) });
  }
}
