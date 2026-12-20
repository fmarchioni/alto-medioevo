/**
 * Il multiplayer su Cloudflare, per una prova privata: un Worker che chiede la parola d'ordine per qualunque cosa (pagina, disegni,
 * suoni), e una stanza (Durable Object) per partita. La stanza custodisce la partita comune (partita.ts), dà a ciascuno la sua copia
 * dell'anno, raccoglie i turni finiti e chiude l'anno quando ci sono tutti. Tutto quel che conta sta nella sua memoria durevole:
 * ci si può scollegare e riprendere un altro giorno.
 * La parola d'ordine è il segreto PAROLA. Senza, non entra nessuno.
 */
import type { GameState } from '../domain/types';
import { VERSION } from '../version';
import { CANCELLERIA, comprimi, espandi, LETTERA_MAX, type Info, type Lettera } from './filo';
import { Partita, type Nuova, type Salvata } from './partita';

type Spina = WebSocket & { serializeAttachment(x: unknown): void; deserializeAttachment(): unknown };
interface Deposito { get<T>(k: string): Promise<T | undefined>; put(voci: Record<string, unknown>): Promise<void>; delete(k: string[]): Promise<number>; deleteAll(): Promise<void>; setAlarm(t: number): Promise<void> }
interface Contesto { storage: Deposito; acceptWebSocket(ws: Spina): void; getWebSockets(): Spina[] }
interface Env { ASSETS: { fetch(r: Request): Promise<Response> }; PARTITA: { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }; PAROLA?: string }
declare const WebSocketPair: new () => { 0: WebSocket; 1: Spina };

const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const PORTA = (sbagliata: boolean) => `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Parola d'ordine</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#2e1e12;color:#f3e3bd;font:18px monospace"><form method="post">
<p>${sbagliata ? 'Non è questa.' : "Parola d'ordine?"}</p><input name="parola" type="password" autofocus style="font:inherit;padding:8px"> <button style="font:inherit;padding:8px 14px">Entra</button></form></body></html>`;
const errore = (status: number, testo: string) => new Response(testo, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
const LETTERE = 'abcdefghjkmnpqrstuvwxyz';
const codice = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => LETTERE[b % LETTERE.length]).join('');

export default {
  async fetch(r: Request, env: Env): Promise<Response> {
    const url = new URL(r.url);
    const porta = (sbagliata: boolean, status: number) => new Response(PORTA(sbagliata), { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    if (!env.PAROLA) return errore(503, "Manca la parola d'ordine del sito.");
    // nel biscotto va l'impronta, non la parola; si confrontano impronte, così il tempo della risposta non aiuta a indovinare
    const giusta = await sha(`insieme:${env.PAROLA}`), dentro = (r.headers.get('cookie') ?? '').split(/;\s*/).includes(`insieme=${giusta}`);
    if (!dentro && r.method === 'POST' && (r.headers.get('content-type') ?? '').startsWith('application/x-www-form-urlencoded')) {
      if (await sha(`insieme:${String((await r.formData()).get('parola') ?? '').trim()}`) !== giusta) {
        await new Promise(f => setTimeout(f, 1000));
        return porta(true, 403);
      }
      // si torna alla pagina chiesta: il collegamento mandato agli amici porta il nome della stanza
      return new Response(null, { status: 303, headers: { location: url.pathname + url.search, 'set-cookie': `insieme=${giusta}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${url.protocol === 'https:' ? '; Secure' : ''}` } });
    }
    if (!dentro) return porta(false, 401);
    const op = /^\/rete\/(?:([a-z]{5})\/)?(crea|info|siedi|turno|computer|riprova|lettere|filo)$/.exec(url.pathname);
    if (op) {
      if ((r.method !== 'GET' || op[2] === 'filo') && r.headers.get('origin') !== url.origin) return errore(403, 'non da qui');
      if ((op[2] === 'crea') === !!op[1]) return errore(404, 'non trovato');
      const nome = op[1] ?? codice();
      return env.PARTITA.get(env.PARTITA.idFromName(nome)).fetch(new Request(`https://stanza/${nome}/${op[2]}${url.search}`, r));
    }
    const x = await env.ASSETS.fetch(r), h = new Headers(x.headers);
    // i disegni non cambiano: una volta scaricati restano nel browser (privati: niente copie condivise lungo la strada)
    h.set('cache-control', url.pathname === '/' || url.pathname.endsWith('.html') ? 'no-store' : 'private, max-age=86400');
    return new Response(x.body, { status: x.status, headers: h });
  },
};

const GIORNI = 60;
/** messaggi l'anno per signore, e quanti se ne tengono in tutto */
const LETTERE_ANNO = 20, LETTERE_TENUTE = 200;
interface Tavolo { stanza: string; posti: Record<number, string>; consegnati: number[]; guasto?: string }

export class Stanza {
  private tavolo: Tavolo | undefined;
  private partita: Partita | undefined;
  private lettere: Lettera[] = [];
  /** una richiesta alla volta: leggere e scrivere la memoria durevole lascerebbe passare le altre a metà */
  private fila: Promise<unknown> = Promise.resolve();
  constructor(private readonly ctx: Contesto) {}

  fetch(r: Request): Promise<Response> {
    const x = this.fila.then(() => this.servi(r)).catch(e => errore(500, e instanceof Error ? e.message : String(e)));
    this.fila = x;
    return x;
  }

  private async servi(r: Request): Promise<Response> {
    const url = new URL(r.url), [, nome, op] = url.pathname.split('/');
    if (!this.tavolo) {
      this.tavolo = await this.ctx.storage.get<Tavolo>('tavolo');
      this.lettere = (await this.ctx.storage.get<Lettera[]>('lettere')) ?? [];
      const s = await this.ctx.storage.get<ArrayBuffer>('partita');
      if (s) this.partita = Partita.riprendi(await espandi<Salvata>(s));
    }
    // una pagina lasciata aperta da prima di un aggiornamento gioca con regole vecchie
    if (op !== 'filo' && r.headers.get('x-versione') !== VERSION) return errore(426, 'Il gioco è stato aggiornato: ricaricate la pagina.');
    if (op === 'crea') {
      if (this.tavolo) return errore(409, 'Riprovate.');
      const n = await r.json() as Nuova;
      this.partita = Partita.crea(n, crypto.getRandomValues(new Uint32Array(1))[0]);
      this.tavolo = { stanza: nome, posti: {}, consegnati: [] };
      await this.salva();
      return Response.json(this.info());
    }
    const t = this.tavolo, p = this.partita;
    if (!t || !p) return errore(404, `Non c'è nessuna partita «${nome}».`);
    const gettone = r.headers.get('x-gettone') ?? url.searchParams.get('gettone') ?? '';
    const io = Number(Object.entries(t.posti).find(([, g]) => gettone && g === gettone)?.[0] ?? -1);

    if (op === 'info') return Response.json({ ...this.info(), io });
    if (op === 'filo') {
      if (r.headers.get('upgrade') !== 'websocket') return errore(426, 'solo websocket');
      if (io < 0) return errore(403, 'non siete seduto');
      const coppia = new WebSocketPair();
      this.ctx.acceptWebSocket(coppia[1]);
      coppia[1].serializeAttachment(io);
      this.avvisa();
      return new Response(null, { status: 101, webSocket: coppia[0] } as ResponseInit);
    }
    if (op === 'siedi') {
      const { posto } = await r.json() as { posto: number }, s = this.info().signori[posto];
      if (!s || s.bot) return errore(400, 'Questo posto non è di una persona.');
      // il posto di chi non è collegato si può riprendere (da un altro browser, o perché il gettone è andato perso)
      if (posto !== io && s.qui) return errore(409, `${s.nome} è già seduto, e collegato.`);
      const nuovo = posto === io ? gettone : crypto.randomUUID();
      t.posti[posto] = nuovo;
      await this.ctx.storage.put({ tavolo: t });
      this.avvisa();
      return Response.json({ gettone: nuovo, io: posto });
    }
    if (io < 0) return errore(403, 'Il vostro posto lo ha preso un altro browser.');
    if (op === 'turno' && r.method === 'GET') return new Response(await comprimi(p.copiaDi(io)), { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-finito': !p.finita && (t.consegnati.includes(io) || !p.umani.includes(io)) ? '1' : '0' } });
    if (op === 'turno') {
      const s = await espandi<GameState>(await r.arrayBuffer());
      // la stessa consegna arrivata due volte, o un anno che il computer ha già giocato per lui: vale quel che c'è
      if (t.consegnati.includes(io) || s.q < p.stato.q) return Response.json(this.info());
      if (!p.accetta(io, s)) return errore(400, "Il turno non è di quest'anno.");
      await this.consegna(io, s);
      return Response.json(this.info());
    }
    if (op === 'lettere') {
      if (r.method === 'POST') {
        const x = await r.json() as { a: number[]; testo: string }, testo = String(x.testo ?? '').trim().slice(0, LETTERA_MAX), q = p.stato.q;
        const a = [...new Set(x.a)].filter(i => i !== io && p.stato.players[i] && !p.stato.players[i].bot);
        if (!testo || !a.length) return errore(400, 'Un messaggio vuoto, o per nessuno.');
        if (this.lettere.filter(l => l.da === io && l.q === q).length >= LETTERE_ANNO) return errore(429, `Al più ${LETTERE_ANNO} messaggi l'anno.`);
        this.lettere = [...this.lettere, { q, da: io, a, testo }].slice(-LETTERE_TENUTE);
        await this.ctx.storage.put({ lettere: this.lettere });
      }
      // le proprie, e quelle ricevute negli anni passati: chi riceve non sa ancora di quelle di quest'anno
      return Response.json(this.lettere.filter(l => l.da === io || (l.a.includes(io) && (l.q < p.stato.q || p.finita))));
    }
    if (op === 'computer') {
      const { posto, q } = await r.json() as { posto: number; q: number };
      if (q === p.stato.q && p.umani.includes(posto) && !t.consegnati.includes(posto)) await this.consegna(posto, p.giocaComputer(posto));
      return Response.json(this.info());
    }
    if (op === 'riprova') {
      if (t.guasto) await this.forseChiudi();
      return Response.json(this.info());
    }
    return errore(404, 'non trovato');
  }

  private async consegna(i: number, s: GameState): Promise<void> {
    this.tavolo!.consegnati.push(i);
    await this.ctx.storage.put({ [`turno-${i}`]: await comprimi(s), tavolo: this.tavolo });
    await this.forseChiudi();
  }

  private async forseChiudi(): Promise<void> {
    const t = this.tavolo!, p = this.partita!;
    if (p.umani.every(i => t.consegnati.includes(i))) {
      const copie = new Map<number, GameState>();
      for (const i of t.consegnati) copie.set(i, await espandi<GameState>((await this.ctx.storage.get<ArrayBuffer>(`turno-${i}`))!));
      const prima = JSON.stringify(p.s), anno = p.stato.q;
      try {
        p.chiudi(copie);
        for (const x of p.scontri.splice(0)) console.log(`${t.stanza} anno ${p.stato.q - 1}: ${x.tipo} ${x.path} fra ${x.chi.join(' e ')}`);
        for (const x of p.guasti.splice(0)) console.warn(`${t.stanza} anno ${p.stato.q - 1}: ${x}`);
        this.lettere = [...this.lettere, ...p.avvisi.splice(0).map(x => ({ q: anno, da: CANCELLERIA, a: [x.a], testo: x.testo }))].slice(-LETTERE_TENUTE);
        const via = t.consegnati.map(i => `turno-${i}`);
        t.consegnati = [];
        delete t.guasto;
        await this.salva();
        await this.ctx.storage.delete(via);
      } catch (e) {
        // i turni consegnati restano: corretto il difetto, si riprova
        console.error(e);
        this.partita = Partita.riprendi(JSON.parse(prima) as Salvata);
        t.guasto = e instanceof Error ? e.message : String(e);
        await this.ctx.storage.put({ tavolo: t });
      }
    }
    this.avvisa();
  }

  private async salva(): Promise<void> {
    await this.ctx.storage.put({ partita: await comprimi(this.partita!.s), tavolo: this.tavolo, lettere: this.lettere });
    await this.ctx.storage.setAlarm(Date.now() + GIORNI * 86_400_000);
  }
  /** Una partita che nessuno tocca da due mesi si cancella. */
  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
    this.tavolo = this.partita = undefined;
    this.lettere = [];
  }

  private info(): Info {
    const t = this.tavolo!, p = this.partita!, qui = new Set(this.ctx.getWebSockets().filter(w => w.readyState === WebSocket.OPEN).map(w => w.deserializeAttachment() as number));
    return {
      stanza: t.stanza, versione: VERSION, q: p.stato.q, finita: p.finita, ...(t.guasto ? { guasto: t.guasto } : {}),
      signori: p.stato.players.map((x, i) => ({ i, nome: x.name, feudo: x.feudo, bot: !!x.bot, caduto: x.caduto !== undefined, preso: !!t.posti[i], qui: qui.has(i), finito: t.consegnati.includes(i) })),
    };
  }
  private avvisa(): void {
    const m = JSON.stringify(this.info()), posti = this.tavolo!.posti;
    for (const w of this.ctx.getWebSockets()) {
      if (w.readyState === WebSocket.OPEN && posti[w.deserializeAttachment() as number]) try { w.send(m); } catch { /* se n'è andato */ }
    }
  }
  webSocketMessage(): void { /* le pagine parlano con le richieste; sul filo si ascolta */ }
  async webSocketClose(w: WebSocket): Promise<void> { await this.staccato(w); }
  async webSocketError(w: WebSocket): Promise<void> { await this.staccato(w); }
  private async staccato(w: WebSocket): Promise<void> {
    try { w.close(); } catch { /* già chiuso */ }
    // la stanza può essersi svegliata solo per questo
    if (this.tavolo) this.avvisa();
    else await this.fetch(new Request('https://stanza/x/info', { headers: { 'x-versione': VERSION } })).then(() => this.tavolo && this.avvisa());
  }
}
