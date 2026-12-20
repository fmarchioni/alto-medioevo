/**
 * La pagina del multiplayer: l'ingresso (crea una partita, entra in una stanza, scegli il tuo signore), poi il gioco di sempre
 * (src/ui/app.ts) con l'anno che arriva dalla stanza e ci torna quando è finito. La stanza si legge nell'indirizzo (?stanza=), così il
 * collegamento si manda agli amici. Chi ricarica a metà turno riprende da dov'era: il turno in corso resta nel suo browser.
 */
import { FEUDI } from '../domain/rank';
import type { Game } from '../domain/turn';
import type { GameState } from '../domain/types';
import { mountApp, paintedSkin, type Rete } from '../ui/app';
import { c64ify } from '../ui/theme';
import { VERSION } from '../version';
import { CANCELLERIA, comprimi, espandi, LETTERA_MAX, type Info, type Lettera, type Signore } from './filo';

const root = document.getElementById('app')!;
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const stanza = (new URLSearchParams(location.search).get('stanza') ?? '').trim().toLowerCase();

// ---------------------------------------------------------------- quel che resta nel browser

const POSTI = 'alto-medioevo/stanze', TURNO = 'alto-medioevo/stanza-turno';
interface Posto { gettone: string; nome: string; quando: number }
interface InCorso { stanza: string; io: number; finito: boolean; state: GameState }
const leggi = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };
const scrivi = (k: string, x: unknown) => { try { localStorage.setItem(k, JSON.stringify(x)); } catch { /* pieno: si ricomincia l'anno, se si ricarica */ } };
const invito = () => `${location.origin}/?stanza=${stanza}`;
const posti = () => leggi<Record<string, Posto>>(POSTI) ?? {};

// ---------------------------------------------------------------- la stanza

let info: Info | null = null, io = -1, gettone = posti()[stanza]?.gettone ?? '';

class Rifiuto extends Error { constructor(readonly status: number, testo: string) { super(testo); } }
async function chiedi(op: string, corpo?: BodyInit): Promise<Response> {
  const r = await fetch(`/rete/${op}`, { method: corpo === undefined ? 'GET' : 'POST', headers: { 'x-gettone': gettone, 'x-versione': VERSION, ...(corpo instanceof ArrayBuffer ? { 'content-type': 'application/octet-stream' } : {}) }, body: corpo });
  if (r.ok) return r;
  // scaduto il permesso del sito: si ripassa dalla parola d'ordine
  if (r.status === 401) location.reload();
  throw new Rifiuto(r.status, await r.text());
}
const detto = (e: unknown) => (e instanceof Rifiuto ? e.message : 'La stanza non risponde: riprovate fra poco.');

// ---------------------------------------------------------------- l'ingresso

const cornice = (html: string) => { root.innerHTML = c64ify(`<div class="moderna avvio"><section class="card setup-card"><h1>Alto Medioevo</h1>${html}</section></div>`); };
const vestito = () => { document.documentElement.dataset.theme = 'pergamena'; document.documentElement.dataset.vista = 'moderna'; paintedSkin(); };

function ingresso(messaggio = ''): void {
  vestito();
  const mie = Object.entries(posti()).sort((a, b) => b[1].quando - a[1].quando).slice(0, 6);
  cornice(`<p class="sub">Tutti insieme, ognuno dal suo computer.</p>${messaggio ? `<p class="msg">${esc(messaggio)}</p>` : ''}
    <div class="btns"><button data-x="crea" class="primary">Crea una partita</button></div>
    <form class="setup"><label>Oppure entrate in una stanza <input name="stanza" maxlength="5" size="7" autocomplete="off" placeholder="nome"></label> <button data-x="entra">Entra</button></form>
    ${mie.length ? `<h3>Le vostre partite</h3><ul class="stanza-posti">${mie.map(([s, p]) => `<li><span>${esc(p.nome)}<small>stanza ${esc(s)}</small></span><a href="/?stanza=${esc(s)}"><button data-x="torna" data-stanza="${esc(s)}">Riprendi</button></a></li>`).join('')}</ul>` : ''}`);
}

function scegliPosto(messaggio = ''): void {
  vestito();
  const liberi = info!.signori.filter(s => !s.bot && !s.caduto);
  cornice(`<p class="sub">Stanza <b>${esc(stanza)}</b>, anno ${900 + info!.q}. Quale signore siete?</p>${messaggio ? `<p class="msg">${esc(messaggio)}</p>` : ''}
    <ul class="stanza-posti">${liberi.map(s => `<li><span>${esc(s.nome)}<small>${esc(FEUDI[s.feudo])}${s.qui ? ', è già collegato' : s.preso ? ', lo gioca già qualcuno, che adesso non è collegato' : ''}</small></span>
      <button data-x="siedi" data-i="${s.i}" ${s.qui ? 'disabled' : ''} ${s.preso ? '' : 'class="primary"'}>${s.preso ? 'Riprendi il suo posto' : 'Sono io'}</button></li>`).join('')}</ul>
    <div class="btns"><button data-x="casa" class="ghost">Un'altra stanza</button></div>`);
}

/** La partita appena creata: il collegamento da mandare agli amici, prima di cominciare. */
function pronta(): void {
  vestito();
  const amici = info!.signori.filter(s => !s.bot && s.i !== io);
  if (!amici.length) return gioca();
  collegati(); // il posto risulta occupato da subito
  cornice(`<p class="sub">La partita è pronta: stanza <b>${esc(stanza)}</b>.</p>
    <p>Mandate questo collegamento a ${amici.map(s => `<b>${esc(s.nome)}</b>`).join(' e ')}, insieme alla parola d'ordine del sito. Potete cominciare subito: l'anno si chiude quando hanno giocato tutti.</p>
    <div class="stanza-link"><input readonly value="${esc(invito())}" aria-label="collegamento della stanza"><button data-x="copia">Copia</button></div>
    <div class="btns"><button data-x="gioca" class="primary">Cominciate</button></div>`);
}

async function siedi(posto: number): Promise<void> {
  const r = await (await chiedi(`${stanza}/siedi`, JSON.stringify({ posto }))).json() as { gettone: string; io: number };
  gettone = r.gettone;
  io = r.io;
  scrivi(POSTI, { ...posti(), [stanza]: { gettone, nome: info!.signori[io].nome, quando: Date.now() } satisfies Posto });
}

let giocando = false;
root.addEventListener('submit', e => e.preventDefault());
root.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-x]');
  if (!b || giocando) return;
  e.preventDefault();
  const x = b.dataset.x;
  if (x === 'casa') location.href = '/';
  else if (x === 'torna') location.href = `/?stanza=${b.dataset.stanza}`;
  else if (x === 'entra') {
    const s = root.querySelector<HTMLInputElement>('[name=stanza]')!.value.trim().toLowerCase();
    if (s) location.href = `/?stanza=${encodeURIComponent(s)}`;
  } else if (x === 'crea') gioca();
  else if (x === 'gioca') gioca();
  else if (x === 'copia') void navigator.clipboard.writeText(invito());
  else if (x === 'siedi') void siedi(Number(b.dataset.i)).then(gioca, async (err: unknown) => {
    info = await (await chiedi(`${stanza}/info`)).json() as Info;
    scegliPosto(detto(err));
  }).catch((err: unknown) => ingresso(detto(err)));
});

// ---------------------------------------------------------------- il gioco

let app: Parameters<Rete['collega']>[0], g: Game | null = null;
/** l'anno (q) già consegnato, e quello in consegna; la lettura in corso */
let consegnato = -1, inConsegna = -1, leggendo = false, messaggio = '', filo: WebSocket | null = null, tentativi = 0;

/** L'anno da giocare: quello lasciato a metà in questo browser, se è ancora lui, o quello della stanza. */
async function carica(): Promise<void> {
  if (leggendo) return;
  leggendo = true;
  try {
    const [r, l] = await Promise.all([chiedi(`${stanza}/turno`), chiedi(`${stanza}/lettere`)]);
    lettere = await l.json() as Lettera[];
    let state = await espandi(await r.arrayBuffer()), finito = r.headers.get('x-finito') === '1';
    const mio = leggi<InCorso>(TURNO);
    const stesso = mio && mio.stanza === stanza && mio.io === io && mio.state.q === state.q && state.phase.kind !== 'fine';
    if (finito) consegnato = state.q;
    if (stesso && (mio.finito || !finito)) [state, finito] = [mio.state, mio.finito];
    else if (finito) state.phase = { kind: 'investimenti' }; // ha già giocato, altrove o il computer per lui: non resta che aspettare
    messaggio = '';
    document.title = finito ? 'Alto Medioevo, insieme' : `${900 + state.q}: tocca a voi`;
    app.gioca(state, finito, dispacci(state.q));
  } catch (e) {
    messaggio = detto(e);
    if (e instanceof Rifiuto && e.status === 403) return esci(messaggio);
    setTimeout(() => void carica(), 3000);
  } finally {
    leggendo = false;
  }
  // l'anno può essersi chiuso mentre si leggeva
  if (info) nuove(info);
}
const esci = (perche = '') => { filo?.close(); giocando = false; filo = null; alert(perche); location.href = '/'; };

async function consegna(x: Game): Promise<void> {
  const q = x.state.q;
  if (consegnato >= q || inConsegna === q) return;
  inConsegna = q;
  try {
    nuove(await (await chiedi(`${stanza}/turno`, await comprimi(x.state))).json() as Info, q);
    messaggio = '';
  } catch (e) {
    messaggio = detto(e);
    if (!(e instanceof Rifiuto) || e.status >= 500) setTimeout(() => void consegna(x), 3000);
    app.disegna();
  } finally {
    inConsegna = -1;
  }
}

/** Notizie dalla stanza. `fatto`: l'anno che si è appena consegnato. */
function nuove(x: Info, fatto = -1): void {
  info = x;
  tentativi = 0;
  if (fatto >= 0) consegnato = Math.max(consegnato, fatto);
  if (!g) return;
  const q = g.state.q, fine = g.state.phase.kind === 'fine';
  if (fine) return;
  // l'anno nuovo è aperto, o la partita è finita; oppure il computer ha giocato al posto nostro mentre eravamo via
  if (x.q > q || x.finita || (x.signori[io].finito && !g.finito)) void carica();
  else if (g.finito) app.disegna();
}

function collegati(): void {
  const io = (filo = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/rete/${stanza}/filo?gettone=${gettone}`));
  io.onmessage = e => nuove(JSON.parse(e.data as string) as Info);
  io.onclose = () => { if (filo === io) setTimeout(collegati, Math.min(10_000, 500 * 2 ** tentativi++)); };
}
/** Il filo può cadere senza dirlo (il PC che si addormenta): chi aspetta ogni tanto chiede. */
const ascolta = () => { if (g?.finito) void chiedi(`${stanza}/info`).then(async r => nuove(await r.json() as Info), () => { /* la prossima volta */ }); };

// ---------------------------------------------------------------- i messaggi fra signori

/** Le lettere che questo signore può leggere; quella che sta scrivendo, e dove (la colonna si ridisegna a ogni notizia). */
let lettere: Lettera[] = [], inviando = false;
const bozza = { testo: '', a: 'tutti', scrive: false, inizio: 0, fine: 0 };
const nome = (i: number) => info?.signori[i]?.nome ?? g?.state.players[i]?.name ?? '';
const righe = (s: string) => esc(s).replace(/\n/g, '<br>');
/** I dispacci dell'anno `q`: le lettere scritte l'anno prima. */
const dispacci = (q: number): Game['posta'] => lettere.filter(l => l.q === q - 1 && l.a.includes(io)).map(l => (l.da === CANCELLERIA
  ? { titolo: 'Dalla cancelleria', da: "sull'anno passato", firma: 'il cancelliere', testo: righe(l.testo) }
  : { titolo: 'Un messaggio', da: `da ${esc(nome(l.da))}${l.a.length > 1 ? ', per tutti' : ''}`, firma: esc(nome(l.da)), testo: righe(l.testo) }));

function posta(): string {
  const altri = info?.signori.filter(s => !s.bot && s.i !== io) ?? [], viste = lettere.filter(l => l.da !== CANCELLERIA).slice(-8);
  if (!altri.length) return '';
  return `<h3>Messaggi</h3>
    ${viste.length ? `<ul class="stanza-posta">${viste.map(l => `<li class="${l.da === io ? 'mia' : ''}"><small>${900 + l.q}, ${l.da === io ? `voi a ${l.a.map(i => esc(nome(i))).join(' e ')}` : esc(nome(l.da))}</small>${righe(l.testo)}</li>`).join('')}</ul>` : ''}
    <div class="stanza-scrivi">${altri.length > 1 ? `<label>A <select name="lettera-a"><option value="tutti">tutti e ${altri.length === 2 ? 'due' : altri.length}</option>${altri.map(s => `<option value="${s.i}">${esc(s.nome)}</option>`).join('')}</select></label>` : ''}
      <textarea name="lettera" rows="3" maxlength="${LETTERA_MAX}" aria-label="messaggio" placeholder="Scrivete a ${altri.length > 1 ? 'un altro signore' : esc(altri[0].nome)}"></textarea>
      <button data-act="rete" data-op="manda">Manda</button></div>
    <p class="hint">Invio manda, Maiuscole+Invio va a capo. Si legge fra i dispacci, all'inizio dell'anno prossimo.</p>`;
}
const campo = () => root.querySelector<HTMLTextAreaElement>('textarea[name=lettera]');
/** Dopo un ridisegno: il testo com'era (anche con gli accenti, che il font non ha), e il cursore dov'era. */
function riprendiBozza(): void {
  const t = campo(), a = root.querySelector<HTMLSelectElement>('select[name=lettera-a]');
  if (a) a.value = bozza.a;
  if (!t) return;
  t.value = bozza.testo;
  if (!bozza.scrive) return;
  t.focus({ preventScroll: true });
  t.setSelectionRange(bozza.inizio, bozza.fine);
}
async function manda(): Promise<void> {
  const testo = bozza.testo.trim(), altri = info!.signori.filter(s => !s.bot && s.i !== io).map(s => s.i);
  if (!testo || inviando) return;
  inviando = true;
  try {
    lettere = await (await chiedi(`${stanza}/lettere`, JSON.stringify({ a: bozza.a === 'tutti' ? altri : [Number(bozza.a)], testo }))).json() as Lettera[];
    Object.assign(bozza, { testo: '', inizio: 0, fine: 0 });
    messaggio = '';
  } catch (e) {
    messaggio = detto(e);
  } finally {
    inviando = false;
  }
  app.disegna();
}
const segna = (e: Event) => {
  const t = campo();
  if (e.target === t && t) Object.assign(bozza, { testo: t.value, scrive: true, inizio: t.selectionStart, fine: t.selectionEnd });
  else if (e.type === 'pointerdown') bozza.scrive = false;
  if ((e.target as HTMLElement).matches?.('select[name=lettera-a]')) bozza.a = (e.target as HTMLSelectElement).value;
};
for (const x of ['input', 'keyup', 'pointerup', 'focusin', 'change', 'pointerdown']) root.addEventListener(x, segna);
root.addEventListener('keydown', e => {
  if (e.target !== campo() || e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
  e.preventDefault();
  segna(e);
  void manda();
});

function stato(s: Signore): string {
  if (s.caduto) return 'fuori dalla partita';
  return s.finito ? 'ha finito' : s.qui ? 'sta giocando' : s.preso ? 'non è collegato' : 'non è ancora arrivato';
}
function attesa(): string {
  const persone = info?.signori.filter(s => !s.bot) ?? [], fuori = persone[persone.findIndex(s => s.i === io)]?.caduto;
  return `<h2>${fuori ? 'Siete fuori dalla partita' : "L'anno è finito"}</h2>
    <p class="big">${fuori ? 'Il vostro feudo non è più vostro, ma potete guardare come va a finire.' : "Si aspettano gli altri signori: quando hanno giocato tutti, l'anno si chiude."}</p>
    ${messaggio ? `<p class="msg">${esc(messaggio)}</p>` : ''}
    ${info?.guasto ? `<p class="msg">L'anno non si è potuto chiudere (${esc(info.guasto)}). I turni sono al sicuro nella stanza.</p><div class="btns"><button data-act="rete" data-op="riprova">Riprovate</button></div>` : ''}
    <ul class="stanza-posti">${persone.map(s => `<li><span><b>${esc(s.nome)}</b>${s.i === io ? ' (voi)' : ''}<small>${stato(s)}</small></span>
      ${s.caduto || s.finito || s.i === io ? '' : `<button data-act="rete" data-op="computer" data-i="${s.i}" title="solo per quest'anno: i suoi ordini non contano più">Gioca il computer</button>`}</li>`).join('')}</ul>
    ${posta()}
    <p>Il collegamento per gli amici:</p><div class="stanza-link"><input readonly value="${esc(invito())}" aria-label="collegamento della stanza"><button data-act="rete" data-op="copia">Copia</button></div>`;
}

const rete: Rete = {
  collega(a) {
    app = a;
    if (!stanza) return app.disegna();
    if (!filo) collegati();
    setInterval(ascolta, 45_000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ascolta(); });
    void carica();
  },
  crea(n) {
    const umani = n.players.filter(p => !p.bot).length;
    if (umani < 1 || umani > 3 || n.players.length < 2) return alert(umani > 3 ? 'Al più tre persone: gli altri signori fateli muovere al computer.' : umani < 1 ? 'Serve almeno una persona.' : 'Servono almeno due signori.');
    // chi crea la partita è la prima persona dell'elenco
    void (async () => {
      const i = n.players.findIndex(p => !p.bot);
      const x = await (await chiedi('crea', JSON.stringify(n))).json() as Info;
      const r = await (await chiedi(`${x.stanza}/siedi`, JSON.stringify({ posto: i }))).json() as { gettone: string };
      scrivi(POSTI, { ...posti(), [x.stanza]: { gettone: r.gettone, nome: x.signori[i].nome, quando: Date.now() } satisfies Posto });
      location.href = `/?stanza=${x.stanza}&nuova=1`;
    })().catch((e: unknown) => alert(detto(e)));
  },
  salva(x) {
    g = x;
    riprendiBozza();
    if (x.state.phase.kind === 'fine') return localStorage.removeItem(TURNO);
    scrivi(TURNO, { stanza, io, finito: x.finito, state: x.state } satisfies InCorso);
    if (x.finito) void consegna(x);
  },
  attesa,
  azione(data) {
    if (data.op === 'manda') void manda();
    else if (data.op === 'copia') void navigator.clipboard.writeText(invito());
    else if (data.op === 'riprova') void chiedi(`${stanza}/riprova`, '{}').then(async r => nuove(await r.json() as Info)).catch(() => { /* si vede dal messaggio */ });
    else if (data.op === 'computer') {
      const s = info!.signori[Number(data.i)];
      if (!confirm(`Il computer gioca quest'anno al posto di ${s.nome}?${s.qui ? ' È collegato e sta giocando: quel che ha fatto andrà perso.' : ''}`)) return;
      void chiedi(`${stanza}/computer`, JSON.stringify({ posto: s.i, q: info!.q })).then(async r => nuove(await r.json() as Info)).catch((e: unknown) => { messaggio = detto(e); app.disegna(); });
    }
  },
  esci: () => { location.href = '/'; },
};

function gioca(): void {
  giocando = true;
  mountApp(root, { rete });
}

if (!stanza) ingresso();
else void (async () => {
  const x = await (await chiedi(`${stanza}/info`)).json() as Info & { io: number };
  info = x;
  io = x.io;
  const nuova = new URLSearchParams(location.search).has('nuova');
  if (nuova) history.replaceState(null, '', `/?stanza=${stanza}`);
  if (io < 0) scegliPosto();
  else if (nuova) pronta();
  else gioca();
})().catch((e: unknown) => ingresso(detto(e)));
