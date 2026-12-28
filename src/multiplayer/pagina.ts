/**
 * La pagina del multiplayer: l'ingresso (crea una partita, entra in una stanza, scegli il tuo signore), poi il gioco di sempre
 * (src/ui/app.ts) con l'anno che arriva dalla stanza e ci torna quando è finito. La stanza si legge nell'indirizzo (?stanza=), così il
 * collegamento si manda agli amici. Chi ricarica a metà turno riprende da dov'era: il turno in corso resta nel suo browser.
 * Le battaglie di fine anno si combattono da qui: contro il computer come nel gioco, contro un'altra persona con gli ordini sul filo.
 */
import './conti';
import { Duello } from '../battaglia/duello';
import { FEUDI } from '../domain/rank';
import { Mulberry32 } from '../domain/rng';
import { Game } from '../domain/turn';
import type { EsitoScontro, GameState } from '../domain/types';
import { findExpansion } from '../expansions';
import { mountApp, paintedSkin, type Rete } from '../ui/app';
import { battagliaGuerra } from '../ui/battaglie';
import { c64ify } from '../ui/theme';
import { VERSION } from '../version';
import { CANCELLERIA, comprimi, espandi, LETTERA_MAX, type AllaStanza, type Campo, type DallaStanza, type Info, type Lettera, type Sfida, type Signore, type VoceElenco } from './filo';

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

/** "24 dicembre 2026, 14:05" */
const quando = (t: number) => new Date(t).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Le stanze aperte, dall'elenco della stanza (stanza.ts, ELENCO): le più toccate di recente in cima, con la data. */
function elencoStanze(voci: VoceElenco[] | null): string {
  if (voci === null) return `<p class="sub">L'elenco delle stanze non risponde: entrate col nome, o riprovate fra poco.</p>${vostre()}`;
  if (!voci.length) return `<p class="sub">Non c'è ancora nessuna stanza nell'elenco.</p>${vostre()}`;
  const mie = posti();
  return `<h3>Le stanze</h3><ul class="stanza-posti">${voci.map(v => {
    const persone = v.signori.filter(s => !s.bot).map(s => `${s.nome}${s.caduto ? ' (caduto)' : ''}`), mio = mie[v.stanza];
    return `<li><span>${esc(persone.join(', ') || 'solo il computer')}<small>stanza ${esc(v.stanza)}, ${v.finita ? 'finita' : `anno ${v.anno}`}${v.creata ? `, creata il ${quando(v.creata)}` : ''}</small><small>ultima mossa il ${quando(v.toccata)}</small></span>
      <a href="/?stanza=${esc(v.stanza)}"><button data-x="torna" data-stanza="${esc(v.stanza)}"${mio ? ' class="primary"' : ''}>${mio ? `Riprendi (${esc(mio.nome)})` : 'Entra'}</button></a> ${cancella(v.stanza)}</li>`;
  }).join('')}</ul>${vostre(new Set(voci.map(v => v.stanza)))}`;
}

/** Il pulsante per cancellare una stanza (chiede conferma: la partita va perduta per tutti). */
const cancella = (s: string) => `<button data-x="cancella" data-stanza="${esc(s)}" class="ghost" title="Cancella la stanza ${esc(s)} e la sua partita, per tutti">Cancella</button>`;

/** Cancella la stanza s, dopo la conferma: anche dai posti e dall'anno in corso di questo browser. */
async function cancellaStanza(s: string): Promise<void> {
  if (!/^[a-z]{5}$/.test(s) || !confirm(`Cancellate la stanza «${s}»? La partita va perduta per tutti i giocatori, e non si può recuperare.`)) return;
  try {
    await chiedi(`${s}/cancella`, '');
  } catch (e) {
    return ingresso(detto(e));
  }
  const mie = posti();
  delete mie[s];
  scrivi(POSTI, mie);
  if (leggi<InCorso>(TURNO)?.stanza === s) localStorage.removeItem(TURNO);
  ingresso(`La stanza «${s}» è cancellata.`);
}

/** Le stanze di questo browser che l'elenco non ha ancora (create prima dell'elenco, e da allora non riaperte). */
function vostre(note = new Set<string>()): string {
  const mie = Object.entries(posti()).filter(([s]) => !note.has(s)).sort((a, b) => b[1].quando - a[1].quando).slice(0, 6);
  return mie.length ? `<h3>Le vostre partite</h3><ul class="stanza-posti">${mie.map(([s, p]) => `<li><span>${esc(p.nome)}<small>stanza ${esc(s)}, giocata qui il ${quando(p.quando)}</small></span><a href="/?stanza=${esc(s)}"><button data-x="torna" data-stanza="${esc(s)}">Riprendi</button></a> ${cancella(s)}</li>`).join('')}</ul>` : '';
}

function ingresso(messaggio = ''): void {
  vestito();
  const pagina = (voci: VoceElenco[] | null | undefined) => cornice(`<p class="sub">Tutti insieme, ognuno dal suo computer.</p>${messaggio ? `<p class="msg">${esc(messaggio)}</p>` : ''}
    <div class="btns"><button data-x="crea" class="primary">Crea una partita</button></div>
    ${voci === undefined ? '<p class="sub">Cerco le stanze aperte…</p>' : elencoStanze(voci)}
    <form class="setup"><label>Oppure entrate in una stanza col suo nome <input name="stanza" maxlength="5" size="7" autocomplete="off" placeholder="nome"></label> <button data-x="entra">Entra</button></form>`);
  pagina(undefined);
  chiedi('stanze').then(r => r.json() as Promise<VoceElenco[]>).then(v => { if (!giocando) pagina(v); }, () => { if (!giocando) pagina(null); });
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
  else if (x === 'cancella') void cancellaStanza(b.dataset.stanza ?? '');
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
  // sul campo non si tocca niente di quel che sta sotto
  if (guerra) return sorveglia();
  if (x.scontri.some(s => mia(s) && s.id !== combattuta)) document.title = 'Alle armi!';
  const q = g.state.q, fine = g.state.phase.kind === 'fine';
  if (fine) return;
  // l'anno nuovo è aperto, o la partita è finita; oppure il computer ha giocato al posto nostro mentre eravamo via
  if (x.q > q || x.finita || (x.signori[io].finito && !g.finito)) void carica();
  else if (g.finito) app.disegna();
}

function collegati(): void {
  const io = (filo = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/rete/${stanza}/filo?gettone=${gettone}`));
  io.onopen = () => { if (guerra) entra(); };
  io.onmessage = e => {
    const m = JSON.parse(e.data as string) as Info | DallaStanza;
    if ('t' in m) return m.t === 'posta' ? arriva(m.l) : dalCampo(m);
    else nuove(m);
  };
  io.onclose = () => { if (filo === io) setTimeout(collegati, Math.min(10_000, 500 * 2 ** tentativi++)); };
}
/** Il filo può cadere senza dirlo (il PC che si addormenta): chi aspetta ogni tanto chiede. */
const ascolta = () => { if (g?.finito) void chiedi(`${stanza}/info`).then(async r => nuove(await r.json() as Info), () => { /* la prossima volta */ }); };

// ---------------------------------------------------------------- le battaglie dal vivo

/** La battaglia aperta in questa pagina (`d`, contro un'altra persona, arriva con la risposta della stanza), e l'ultima finita. */
let guerra: { id: string; mano: string; parte: 'att' | 'dif'; solo: boolean; d: Duello | null; pronto: () => void; manca: number; chiusa: number } | null = null, combattuta = '';
const mia = (s: Sfida): 'att' | 'dif' | null => (s.att === io ? 'att' : s.dif === io ? 'dif' : null);
/** Dall'altra parte c'è il computer. */
const contro = (s: Sfida) => (s.att === undefined || s.dif === undefined ? 'computer' : 'persona');
const spedisci = (m: AllaStanza) => { if (filo?.readyState === WebSocket.OPEN) filo.send(JSON.stringify(m)); };
const entra = () => spedisci({ t: 'dentro', id: guerra!.id, mano: guerra!.mano });

function dalCampo(m: Exclude<DallaStanza, { t: 'posta' }>): void {
  if (!guerra) return;
  const { id, mano, d } = guerra;
  // lo stesso signore è sceso in campo da un'altra pagina
  if (m.t === 'altrove') return m.mano === mano ? undefined : location.reload();
  if (m.id !== id || guerra.solo) return;
  if (m.t === 'b') return d?.ricevi(m);
  if (!d) {
    const nuovo = (guerra.d = new Duello(guerra.parte, p => spedisci({ t: 'b', id, mano, ...p })));
    nuovo.riprendi(m.fino, m.ordini);
    Object.assign(window, { __duello: nuovo });
    return guerra.pronto();
  }
  // la linea era caduta: si riprende da dove la stanza è arrivata
  const lui = d.io === 'att' ? 'dif' : 'att', suoi = new Map(m.ordini.filter(o => o[1] === lui).map(o => [o[0], o[2]]));
  for (let b = 0; b < m.fino[lui]; b++) d.ricevi({ b, o: suoi.get(b) ?? [] });
  d.rispedisci(m.fino[d.io]);
}

async function scendi(): Promise<void> {
  const s = info?.scontri.find(mia), parte = s && mia(s);
  if (!s || !parte || guerra) return;
  const solo = contro(s) === 'computer';
  let pronto = () => {};
  const risposta = new Promise<void>(f => { pronto = f; });
  guerra = { id: s.id, mano: crypto.randomUUID(), parte, solo, d: null, pronto, manca: 0, chiusa: 0 };
  const guardia = setInterval(sorveglia, 1000);
  let esito: EsitoScontro | null = null;
  try {
    const x = await espandi<Campo>(await (await chiedi(`${stanza}/battaglia`)).arrayBuffer());
    if (x.id !== s.id) throw new Error('la battaglia è cambiata');
    entra(); // se il filo è caduto, si entra quando torna
    if (!solo) await risposta;
    const campo = new Game(x.stato, new Mulberry32(0), findExpansion(x.stato.expansion)?.rules ?? null);
    esito = await battagliaGuerra(campo, x.scontro, solo ? undefined : { ruolo: parte === 'att' ? 'attacco' : 'difesa', filo: guerra.d! });
    combattuta = s.id;
    messaggio = '';
  } catch (e) {
    messaggio = detto(e);
  }
  clearInterval(guardia);
  guerra = null;
  sorveglia();
  // fra due persone le condizioni di una resa le detta il vincitore: l'esito lo porta lui
  if (esito && !(esito.resa && parte === 'dif' && !solo)) await riferisci(s.id, esito);
  nuove(await chiedi(`${stanza}/info`).then(async r => await r.json() as Info, () => info!));
}
async function riferisci(id: string, esito: EsitoScontro): Promise<void> {
  for (;;) {
    try {
      info = await (await chiedi(`${stanza}/esito`, JSON.stringify({ id, esito }))).json() as Info;
      return;
    } catch (e) {
      messaggio = detto(e);
      if (e instanceof Rifiuto && e.status < 500) {
        // non vale: contro il computer si può rifare
        if (info?.scontri.some(s => s.id === id && contro(s) === 'computer')) combattuta = '';
        return;
      }
      app.disegna();
      await new Promise(f => setTimeout(f, 3000));
    }
  }
}
async function aiCapitani(id: string): Promise<void> {
  if (!info?.scontri.some(s => s.id === id) || !confirm('Lasciate decidere questa battaglia ai capitani, senza combatterla?')) return;
  try {
    nuove(await (await chiedi(`${stanza}/dadi`, JSON.stringify({ id }))).json() as Info);
  } catch (e) {
    messaggio = detto(e);
    if (!guerra) app.disegna();
  }
}

/** Sopra il campo: l'altro signore se n'è andato, o le due battaglie non coincidono più. E se la battaglia si è chiusa altrove, si torna al gioco. */
const barra = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'stanza-barra', hidden: true }));
barra.addEventListener('click', e => { if ((e.target as HTMLElement).closest('button') && guerra) void aiCapitani(guerra.id); });
function sorveglia(): void {
  const w = guerra, s = info?.scontri.find(x => x.id === w?.id), finita = !!document.querySelector('.b-fine:not([hidden])');
  if (!w || finita) {
    barra.hidden = true;
    return;
  }
  const ora = Date.now();
  if (!s) {
    // chi è indietro di un attimo ne vede comunque la fine
    if (ora - (w.chiusa ||= ora) > 6000) location.reload();
    return;
  }
  if (w.solo) return;
  const altro = info!.signori[(w.parte === 'att' ? s.dif : s.att)!];
  w.manca = altro.qui ? 0 : w.manca || ora;
  const perche = w.d && w.d.diverse !== null ? `Le due battaglie non coincidono più.${s.dadi.includes(io) ? ` Si aspetta che anche ${esc(altro.nome)} lasci fare ai capitani.` : ''}`
    : w.manca && ora - w.manca > 8000 ? `${esc(altro.nome)} non è più collegato. Se torna, si riprende da qui.` : '';
  barra.hidden = !perche;
  const html = c64ify(`<span>${perche}</span> <button>Decidano i capitani</button>`);
  if (perche && barra.dataset.html !== html) barra.innerHTML = barra.dataset.html = html;
}

/** In cima alla colonna d'attesa: le battaglie che fermano l'anno, la propria per prima. */
function sfide(): string {
  const tutte = info!.scontri, propria = tutte.find(mia), altre = tutte.filter(s => s !== propria);
  return (propria ? sfida(propria) : '<h2>Si combatte!</h2>') + altre.map(guarda).join('') + (propria ? '' : "<p>L'anno si chiude a battaglie finite.</p>");
}
const chi = (i: number) => `<b>${esc(nome(i))}</b>`;
const capitani = (s: Sfida) => `<button data-act="rete" data-op="dadi" data-id="${s.id}" class="ghost">Decidano i capitani</button>`;
const assalto = (s: Sfida) => `${chi(s.attacker)}${s.alleato !== undefined ? `, con ${chi(s.alleato)},` : ''} ${s.round > 1 ? `dà il ${s.round}° assalto a` : 'assale'} ${chi(s.target)}`;
/** Una battaglia degli altri. */
function guarda(s: Sfida): string {
  const manca = [s.att, s.dif].filter(i => i !== undefined && !info!.signori[i].qui) as number[];
  return `<p class="big">${assalto(s)}.</p>${manca.length ? `<p>${manca.map(chi).join(' e ')} non ${manca.length > 1 ? 'sono collegati' : 'è collegato'}.</p><div class="btns">${capitani(s)}</div>` : ''}`;
}
/** La propria battaglia. */
function sfida(s: Sfida): string {
  const parte = mia(s)!, ps = info!.signori, titolo = `<h2>${parte === 'att' ? "All'assalto!" : 'Nemici alle porte!'}</h2>`;
  if (contro(s) === 'computer') {
    if (s.id === combattuta) return "<h2>La battaglia è finita</h2><p class=\"big\">L'esito sta arrivando alla stanza.</p>";
    return `${titolo}<p class="big">${assalto(s)}. ${parte === 'att' ? "Voi guidate l'assalto" : 'Voi difendete la città'}, il computer ${parte === 'att' ? 'la difesa' : "guida l'assalto"}.</p>
      <p>Gli altri signori aspettano la fine della battaglia.</p>
      <div class="btns"><button data-act="rete" data-op="battaglia" class="primary">Alle armi!</button>${capitani(s)}</div>`;
  }
  const altro = (parte === 'att' ? s.dif : s.att)!;
  if (s.id === combattuta) return `<h2>La battaglia è finita</h2><p class="big">Si aspetta che ${chi(altro)} chiuda il campo.</p>${ps[altro].qui ? '' : `<p>Non è collegato.</p><div class="btns">${capitani(s)}</div>`}`;
  return `${titolo}
    <p class="big">${assalto(s)}: la battaglia si combatte adesso, dal vivo. ${parte === 'att' ? "Voi guidate l'assalto" : 'Voi difendete la città'}, ${chi(altro)} ${parte === 'att' ? 'la difesa' : "guida l'assalto"}.</p>
    <p>${s.campo.includes(altro) && ps[altro].qui ? `${chi(altro)} è già in campo e vi aspetta.` : ps[altro].qui ? `${chi(altro)} è collegato.` : `${chi(altro)} non è collegato.`}${s.dadi.includes(altro) ? ` ${chi(altro)} propone di lasciar decidere ai capitani.` : ''}</p>
    <div class="btns"><button data-act="rete" data-op="battaglia" class="primary">Alle armi!</button>${s.dadi.includes(io) ? '' : capitani(s)}</div>
    ${s.dadi.includes(io) ? `<p class="hint">Avete proposto di lasciar decidere ai capitani: si aspetta ${chi(altro)}.</p>` : ''}`;
}

// ---------------------------------------------------------------- i messaggi fra signori

/** Le lettere che questo signore può leggere; quella che sta scrivendo, e dove (la colonna si ridisegna a ogni notizia). */
let lettere: Lettera[] = [], inviando = false;
const bozza = { testo: '', a: 'tutti', scrive: false, inizio: 0, fine: 0 };
const nome = (i: number) => info?.signori[i]?.nome ?? g?.state.players[i]?.name ?? '';
const righe = (s: string) => esc(s).replace(/\n/g, '<br>');
/** I dispacci dell'anno `q`: quel che la cancelleria ha scritto chiudendo l'anno prima (i messaggi dei signori si leggono nella chat). */
const dispacci = (q: number): Game['posta'] => lettere.filter(l => l.q === q - 1 && l.a.includes(io) && l.da === CANCELLERIA)
  .map(l => ({ titolo: 'Dalla cancelleria', da: "sull'anno passato", firma: 'il cancelliere', testo: righe(l.testo) }));

/** I messaggi della chat, dal più vecchio: gli ultimi trenta. */
function voci(): string {
  const viste = lettere.filter(l => l.da !== CANCELLERIA).slice(-30);
  return viste.length ? viste.map(l => `<li class="${l.da === io ? 'mia' : ''}"><small>${900 + l.q}, ${l.da === io ? `voi a ${l.a.map(i => esc(nome(i))).join(' e ')}` : `${esc(nome(l.da))}${l.a.length > 1 ? ' a tutti' : ''}`}</small>${righe(l.testo)}</li>`).join('')
    : '<li class="vuota"><small>Ancora nessun messaggio.</small></li>';
}
/** La chat fra i signori, nella colonna a destra mentre si gioca e in quella di chi aspetta: i messaggi arrivano subito. */
function posta(): string {
  const altri = info?.signori.filter(s => !s.bot && s.i !== io) ?? [];
  if (!altri.length) return '';
  return `<section class="stanza-chat"><h3>Messaggi</h3>
    <ul class="stanza-posta" aria-live="polite">${voci()}</ul>
    <div class="stanza-scrivi">${altri.length > 1 ? `<label>A <select name="lettera-a"><option value="tutti">tutti e ${altri.length === 2 ? 'due' : altri.length}</option>${altri.map(s => `<option value="${s.i}">${esc(s.nome)}</option>`).join('')}</select></label>` : ''}
      <textarea name="lettera" rows="2" maxlength="${LETTERA_MAX}" aria-label="messaggio" placeholder="Scrivete a ${altri.length > 1 ? 'un altro signore' : esc(altri[0].nome)}"></textarea>
      <button data-act="rete" data-op="manda">Manda</button></div>
    <p class="hint">Invio manda, Maiuscole+Invio va a capo. Arriva subito.</p></section>`;
}
/** Solo l'elenco dei messaggi, senza ridisegnare il gioco (si perderebbe quel che si sta scrivendo altrove); in fondo il più nuovo. */
function aggiornaChat(): void {
  const ul = root.querySelector<HTMLUListElement>('.stanza-posta');
  if (!ul) return;
  ul.innerHTML = c64ify(voci());
  ul.scrollTop = ul.scrollHeight;
}
/** Un messaggio arrivato sul filo. */
function arriva(l: Lettera): void {
  if (lettere.some(x => x.q === l.q && x.da === l.da && x.testo === l.testo && x.a.join() === l.a.join())) return;
  lettere = [...lettere, l];
  if (l.da !== io && document.hidden) document.title = `Messaggio da ${nome(l.da)}`;
  aggiornaChat();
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
    const c = campo();
    if (c) c.value = '';
    aggiornaChat();
  } catch (e) {
    alert(detto(e));
  } finally {
    inviando = false;
  }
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
  const x = info?.scontri.find(y => y.att === s.i || y.dif === s.i);
  if (x) return !s.qui ? 'non è collegato' : x.campo.includes(s.i) ? 'è in campo' : 'è chiamato alle armi';
  return s.finito ? 'ha finito' : s.qui ? 'sta giocando' : s.preso ? 'non è collegato' : 'non è ancora arrivato';
}
function attesa(): string {
  const persone = info?.signori.filter(s => !s.bot) ?? [], fuori = persone[persone.findIndex(s => s.i === io)]?.caduto;
  return `${info?.scontri.length ? sfide() : `<h2>${fuori ? 'Siete fuori dalla partita' : "L'anno è finito"}</h2>
    <p class="big">${fuori ? 'Il vostro feudo non è più vostro, ma potete guardare come va a finire.' : "Si aspettano gli altri signori: quando hanno giocato tutti, l'anno si chiude."}</p>`}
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
    const ul = root.querySelector<HTMLUListElement>('.stanza-posta');
    if (ul) ul.scrollTop = ul.scrollHeight;
    if (x.state.phase.kind === 'fine') return localStorage.removeItem(TURNO);
    scrivi(TURNO, { stanza, io, finito: x.finito, state: x.state } satisfies InCorso);
    if (x.finito) void consegna(x);
  },
  attesa,
  chat: posta,
  azione(data) {
    if (data.op === 'manda') void manda();
    else if (data.op === 'copia') void navigator.clipboard.writeText(invito());
    else if (data.op === 'battaglia') void scendi();
    else if (data.op === 'dadi') void aiCapitani(data.id!);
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
