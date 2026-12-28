/**
 * Il multiplayer su Cloudflare, per una prova privata: un Worker che chiede la parola d'ordine per qualunque cosa (pagina, disegni,
 * suoni), e una stanza (Durable Object) per partita. La stanza custodisce la partita comune (partita.ts), dà a ciascuno la sua copia
 * dell'anno, raccoglie i turni finiti e chiude l'anno quando ci sono tutti. Tutto quel che conta sta nella sua memoria durevole:
 * ci si può scollegare e riprendere un altro giorno. Se nelle guerre combatte una persona l'anno si ferma: contro il computer
 * combatte sul suo PC e porta l'esito; contro un'altra persona la stanza porta gli ordini dall'uno all'altro (filo.ts, duello.ts).
 * La parola d'ordine è il segreto PAROLA. Senza, non entra nessuno.
 */
import type { EsitoScontro, GameState } from '../domain/types';
import type { Parte } from '../battaglia/sim';
import { VERSION } from '../version';
import { CANCELLERIA, comprimi, espandi, LETTERA_MAX, type AllaStanza, type Campo, type DallaStanza, type Info, type Lettera, type VoceElenco } from './filo';
import { chiCombatte, Partita, type Nuova, type Salvata } from './partita';

type Spina = WebSocket & { serializeAttachment(x: unknown): void; deserializeAttachment(): unknown };
interface Deposito { get<T>(k: string): Promise<T | undefined>; put(voci: Record<string, unknown>): Promise<void>; delete(k: string[]): Promise<number>; deleteAll(): Promise<void>; setAlarm(t: number): Promise<void>; deleteAlarm(): Promise<void> }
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
    const op = /^\/rete\/(?:([a-z]{5})\/)?(crea|stanze|info|siedi|turno|computer|riprova|lettere|battaglia|esito|dadi|filo|cancella)$/.exec(url.pathname);
    if (op) {
      if ((r.method !== 'GET' || op[2] === 'filo') && r.headers.get('origin') !== url.origin) return errore(403, 'non da qui');
      // senza nome di stanza solo due cose: crearne una, e l'elenco di quelle aperte (lo tiene la stanza speciale ELENCO)
      const senzaNome = op[2] === 'crea' || op[2] === 'stanze';
      if (senzaNome === !!op[1]) return errore(404, 'non trovato');
      if (op[2] === 'stanze') return elenco(env).fetch(new Request(`https://stanza/${ELENCO}/stanze`, r));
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
/**
 * L'elenco delle stanze, perché chi apre la pagina le veda tutte (con la data) senza farsi mandare il collegamento: lo tiene una
 * stanza speciale della stessa classe, con un nome che nessuna partita può avere (le partite ne hanno cinque lettere). Ogni stanza
 * vi si scrive quando si sveglia e quando salva, e se ne cancella quando, dopo due mesi senza nessuno, si cancella anche lei.
 */
const ELENCO = 'elenco';
const elenco = (env: Env) => env.PARTITA.get(env.PARTITA.idFromName(ELENCO));
/** messaggi l'anno per signore, e quanti se ne tengono in tutto */
const LETTERE_ANNO = 100, LETTERE_TENUTE = 300;
interface Tavolo { stanza: string; posti: Record<number, string>; consegnati: number[]; guasto?: string; /** quando è stata creata (ms; assente nelle stanze di prima dell'elenco) */ creata?: number }
/** Una battaglia in corso: i blocchi d'ordini avuti da ciascuno, gli ordini, la pagina che combatte, chi vuole lasciar fare ai dadi. */
interface Duello { fino: Record<Parte, number>; ordini: [number, Parte, string[]][]; mani: Partial<Record<Parte, string>>; dadi: number[] }

export class Stanza {
  private tavolo: Tavolo | undefined;
  private partita: Partita | undefined;
  private lettere: Lettera[] = [];
  /** le battaglie aperte, per id */
  private duelli: Record<string, Duello> = {};
  /** una richiesta alla volta: leggere e scrivere la memoria durevole lascerebbe passare le altre a metà */
  private fila: Promise<unknown> = Promise.resolve();
  /** la stanza si è già scritta nell'elenco da quando si è svegliata */
  private iscritta = false;
  constructor(private readonly ctx: Contesto, private readonly env?: Env) {}

  fetch(r: Request): Promise<Response> {
    const x = this.fila.then(() => this.servi(r)).catch(e => errore(500, e instanceof Error ? e.message : String(e)));
    this.fila = x;
    return x;
  }

  /** La stanza si può essere addormentata: si riprende dalla memoria durevole. */
  private async leggi(): Promise<void> {
    if (this.tavolo) return;
    this.lettere = (await this.ctx.storage.get<Lettera[]>('lettere')) ?? [];
    this.duelli = (await this.ctx.storage.get<Record<string, Duello>>('duelli')) ?? {};
    const s = await this.ctx.storage.get<ArrayBuffer>('partita');
    if (s) this.partita = Partita.riprendi(await espandi<Salvata>(s));
    this.tavolo = await this.ctx.storage.get<Tavolo>('tavolo');
  }

  private async servi(r: Request): Promise<Response> {
    const url = new URL(r.url), [, nome, op] = url.pathname.split('/');
    if (nome === ELENCO) return this.servElenco(r, op);
    await this.leggi();
    if (this.tavolo && !this.iscritta) await this.iscrivi();
    // una pagina lasciata aperta da prima di un aggiornamento gioca con regole vecchie
    if (op !== 'filo' && r.headers.get('x-versione') !== VERSION) return errore(426, 'Il gioco è stato aggiornato: ricaricate la pagina.');
    if (op === 'crea') {
      if (this.tavolo) return errore(409, 'Riprovate.');
      const n = await r.json() as Nuova;
      this.partita = Partita.crea(n, crypto.getRandomValues(new Uint32Array(1))[0]);
      this.tavolo = { stanza: nome, posti: {}, consegnati: [], creata: Date.now() };
      await this.salva();
      return Response.json(this.info());
    }
    // la stanza si cancella: la partita, le lettere e la voce dell'elenco; chi è collegato viene staccato
    if (op === 'cancella') {
      if (r.method !== 'POST') return errore(405, 'solo POST');
      for (const w of this.ctx.getWebSockets()) try { w.close(4000, 'stanza cancellata'); } catch { /* già chiuso */ }
      await this.ctx.storage.deleteAlarm();
      await this.versoElenco('togli', { stanza: nome });
      await this.ctx.storage.deleteAll();
      this.tavolo = this.partita = undefined;
      this.duelli = {};
      this.lettere = [];
      this.iscritta = false;
      return Response.json({ ok: true });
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
        // arriva subito a chi scrive (le sue altre pagine) e a chi la riceve
        const m = JSON.stringify({ t: 'posta', l: this.lettere[this.lettere.length - 1] } satisfies DallaStanza), per = new Set([io, ...a]);
        for (const w of this.ctx.getWebSockets()) if (w.readyState === WebSocket.OPEN && per.has(w.deserializeAttachment() as number)) try { w.send(m); } catch { /* se n'è andato */ }
      }
      // le proprie e quelle ricevute; della cancelleria solo quelle degli anni passati (sono i dispacci dell'anno nuovo)
      return Response.json(this.lettere.filter(l => l.da === io || (l.a.includes(io) && (l.da !== CANCELLERIA || l.q < p.stato.q || p.finita))));
    }
    if (op === 'computer') {
      const { posto, q } = await r.json() as { posto: number; q: number };
      if (q === p.stato.q && p.umani.includes(posto) && !t.consegnati.includes(posto)) await this.consegna(posto, p.giocaComputer(posto));
      return Response.json(this.info());
    }
    if (op === 'battaglia') {
      const d = p.battaglie.find(x => chiCombatte(x).includes(io));
      if (!d) return errore(409, 'Non c\'è più nessuna battaglia da combattere.');
      return new Response(await comprimi({ id: d.id, stato: p.statoBattaglia!, scontro: d.scontro } satisfies Campo), { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } });
    }
    if (op === 'esito') {
      const { id, esito } = await r.json() as { id: string; esito: EsitoScontro };
      // fra due persone l'esito lo portano tutte e due: vale il primo, l'altra trova già la battaglia seguente o l'anno nuovo
      const d = p.battaglie.find(x => x.id === id);
      if (d && !(esito.resa && d.att !== undefined && io === d.dif)) {
        let vale = false;
        await this.avanza(() => { vale = p.combattuto(id, io, esito); });
        if (!vale && !this.tavolo!.guasto) return errore(400, "L'esito della battaglia non vale.");
      }
      return Response.json(this.info());
    }
    if (op === 'dadi') {
      const { id } = await r.json() as { id: string }, d = p.battaglie.find(x => x.id === id), u = this.duelli[id];
      if (d && u) {
        const qui = this.collegati(), chi = chiCombatte(d);
        if (chi.includes(io)) u.dadi = [...new Set([...u.dadi, io])];
        // se chi combatte non c'è (o manca uno dei due) basta chiunque, anche chi aspetta soltanto; se c'è, deve volerlo lui (o tutti e due)
        if (!chi.every(i => qui.has(i)) || u.dadi.length === chi.length) await this.avanza(() => { p.aiDadi(id); });
        else {
          await this.ctx.storage.put({ duelli: this.duelli });
          this.avvisa();
        }
      }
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
    if (p.s.chiusura) return this.avanza(() => p.prosegui());
    if (!p.umani.every(i => t.consegnati.includes(i))) return this.avvisa();
    const copie = new Map<number, GameState>();
    for (const i of t.consegnati) copie.set(i, await espandi<GameState>((await this.ctx.storage.get<ArrayBuffer>(`turno-${i}`))!));
    await this.avanza(() => p.chiudi(copie));
  }

  /** Un passo della chiusura dell'anno: fino alle prossime battaglie delle persone, o fino all'anno nuovo. */
  private async avanza(passo: () => void): Promise<void> {
    const t = this.tavolo!, p = this.partita!, prima = JSON.stringify(p.s), anno = p.stato.q;
    try {
      passo();
      for (const x of p.scontri.splice(0)) console.log(`${t.stanza} anno ${anno}: ${x.tipo} ${x.path} fra ${x.chi.join(' e ')}`);
      for (const x of p.guasti.splice(0)) console.warn(`${t.stanza} anno ${anno}: ${x}`);
      this.lettere = [...this.lettere, ...p.avvisi.splice(0).map(x => ({ q: anno, da: CANCELLERIA, a: [x.a], testo: x.testo }))].slice(-LETTERE_TENUTE);
      delete t.guasto;
      const d = p.battaglie;
      this.duelli = Object.fromEntries(d.map(x => [x.id, this.duelli[x.id] ?? { fino: { att: 0, dif: 0 }, ordini: [], mani: {}, dadi: [] }]));
      // finché si combatte i turni restano consegnati
      const via = d.length ? [] : t.consegnati.map(i => `turno-${i}`);
      if (!d.length) t.consegnati = [];
      await this.salva();
      if (via.length) await this.ctx.storage.delete(via);
    } catch (e) {
      // i turni consegnati restano: corretto il difetto, si riprova
      console.error(e);
      this.partita = Partita.riprendi(JSON.parse(prima) as Salvata);
      t.guasto = e instanceof Error ? e.message : String(e);
      await this.ctx.storage.put({ tavolo: t });
    }
    this.avvisa();
  }

  private async salva(): Promise<void> {
    await this.ctx.storage.put({ partita: await comprimi(this.partita!.s), tavolo: this.tavolo, lettere: this.lettere, duelli: this.duelli });
    await this.ctx.storage.setAlarm(Date.now() + GIORNI * 86_400_000);
    await this.iscrivi();
  }
  /** Una partita che nessuno tocca da due mesi si cancella (e dall'elenco). */
  async alarm(): Promise<void> {
    const via = (await this.ctx.storage.get<Tavolo>('tavolo'))?.stanza;
    if (via) await this.versoElenco('togli', { stanza: via });
    await this.ctx.storage.deleteAll();
    this.tavolo = this.partita = undefined;
    this.duelli = {};
    this.lettere = [];
  }

  /** La stanza si scrive (o si riscrive) nell'elenco: anno, signori, date. Se l'elenco non risponde, pazienza: riprova al prossimo salvataggio. */
  private async iscrivi(): Promise<void> {
    const t = this.tavolo, p = this.partita;
    if (!t || !p) return;
    this.iscritta = true;
    const v: VoceElenco = { stanza: t.stanza, ...(t.creata ? { creata: t.creata } : {}), toccata: Date.now(), anno: 900 + p.stato.q, finita: p.finita,
      signori: p.stato.players.map(x => ({ nome: x.name, feudo: x.feudo, bot: !!x.bot, caduto: x.caduto !== undefined })) };
    await this.versoElenco('registra', v);
  }
  private async versoElenco(op: 'registra' | 'togli', x: unknown): Promise<void> {
    if (!this.env) return;
    try {
      await elenco(this.env).fetch(new Request(`https://stanza/${ELENCO}/${op}`, { method: 'POST', body: JSON.stringify(x) }));
    } catch (e) { console.warn('elenco delle stanze', e); }
  }

  /** La stanza ELENCO: tiene le voci delle stanze; quelle che nessuno tocca da più di due mesi non si mostrano (e si tolgono). */
  private async servElenco(r: Request, op: string): Promise<Response> {
    const voci = (await this.ctx.storage.get<Record<string, VoceElenco>>('voci')) ?? {};
    const vecchia = (v: VoceElenco) => Date.now() - v.toccata > GIORNI * 86_400_000;
    if (op === 'registra' || op === 'togli') {
      const v = await r.json() as VoceElenco;
      if (!/^[a-z]{5}$/.test(v.stanza ?? '')) return errore(400, 'nome non valido');
      if (op === 'registra') voci[v.stanza] = { ...v, creata: v.creata ?? voci[v.stanza]?.creata ?? v.toccata };
      else delete voci[v.stanza];
      for (const [k, x] of Object.entries(voci)) if (vecchia(x)) delete voci[k];
      await this.ctx.storage.put({ voci });
      return Response.json({ ok: true });
    }
    if (op === 'stanze' && r.method === 'GET') return Response.json(Object.values(voci).filter(v => !vecchia(v)).sort((a, b) => b.toccata - a.toccata));
    return errore(404, 'non trovato');
  }

  private collegati(): Set<number> {
    return new Set(this.ctx.getWebSockets().filter(w => w.readyState === WebSocket.OPEN).map(w => w.deserializeAttachment() as number));
  }
  private info(): Info {
    const t = this.tavolo!, p = this.partita!, qui = this.collegati();
    return {
      stanza: t.stanza, versione: VERSION, q: p.stato.q, finita: p.finita, ...(t.guasto ? { guasto: t.guasto } : {}),
      scontri: p.battaglie.map(({ id, att, dif, scontro: s }) => ({ id, att, dif, attacker: s.attacker, target: s.target, alleato: s.alleato, round: s.round,
        campo: chiCombatte({ att: this.duelli[id]?.mani.att ? att : undefined, dif: this.duelli[id]?.mani.dif ? dif : undefined }), dadi: this.duelli[id]?.dadi ?? [] })),
      signori: p.stato.players.map((x, i) => ({ i, nome: x.name, feudo: x.feudo, bot: !!x.bot, caduto: x.caduto !== undefined, preso: !!t.posti[i], qui: qui.has(i), finito: t.consegnati.includes(i) })),
    };
  }
  private avvisa(): void {
    const m = JSON.stringify(this.info()), posti = this.tavolo!.posti;
    for (const w of this.ctx.getWebSockets()) {
      if (w.readyState === WebSocket.OPEN && posti[w.deserializeAttachment() as number]) try { w.send(m); } catch { /* se n'è andato */ }
    }
  }
  /** Sul filo le pagine mandano solo gli ordini della battaglia, uno dietro l'altro; il resto passa dalle richieste. */
  webSocketMessage(w: Spina, testo: unknown): Promise<unknown> {
    return (this.fila = this.fila.then(() => this.ordini(w, testo)).catch(e => console.error(e)));
  }
  private async ordini(w: Spina, testo: unknown): Promise<void> {
    if (typeof testo !== 'string' || testo.length > 4000) return;
    await this.leggi();
    const m = JSON.parse(testo) as AllaStanza, u = this.duelli[m.id], d = this.partita?.battaglie.find(x => x.id === m.id), io = w.deserializeAttachment() as number;
    const altri = (f: (i: number) => boolean, x: DallaStanza) => {
      for (const y of this.ctx.getWebSockets()) if (y !== w && y.readyState === WebSocket.OPEN && f(y.deserializeAttachment() as number)) try { y.send(JSON.stringify(x)); } catch { /* se n'è andato */ }
    };
    if (m.t === 'b' && (!Number.isInteger(m.b) || !Array.isArray(m.o) || m.o.some(c => typeof c !== 'string' || c.length > 40))) return;
    const passa = () => { if (m.t === 'b') altri(i => i !== io, { t: 'b', id: m.id, b: m.b, o: m.o, ...(m.h ? { h: m.h } : {}) }); };
    // la battaglia è già chiusa, ma l'altro può essere indietro di un attimo: gli ultimi ordini gli servono per vederne la fine
    if (!u || !d) return passa();
    const parte = io === d.att ? 'att' : io === d.dif ? 'dif' : null;
    if (!parte) return;
    if (m.t === 'dentro') {
      const nuova = u.mani[parte] !== m.mano;
      u.mani[parte] = String(m.mano).slice(0, 40);
      if (nuova) altri(i => i === io, { t: 'altrove', mano: m.mano });
      w.send(JSON.stringify({ t: 'dentro', id: d.id, fino: u.fino, ordini: u.ordini } satisfies DallaStanza));
      await this.ctx.storage.put({ duelli: this.duelli });
      this.avvisa();
    } else if (m.t === 'b' && m.mano === u.mani[parte] && m.b === u.fino[parte]) {
      u.fino[parte]++;
      if (m.o.length) u.ordini.push([m.b, parte, m.o]);
      passa();
      if (m.o.length) await this.ctx.storage.put({ duelli: this.duelli });
    }
  }
  async webSocketClose(w: WebSocket): Promise<void> { await this.staccato(w); }
  async webSocketError(w: WebSocket): Promise<void> { await this.staccato(w); }
  private async staccato(w: WebSocket): Promise<void> {
    try { w.close(); } catch { /* già chiuso */ }
    // la stanza può essersi svegliata solo per questo; e adesso che la battaglia è ferma può riaddormentarsi: si scrive dove si era
    await (this.fila = this.fila.then(async () => {
      await this.leggi();
      if (!this.tavolo) return;
      if (Object.keys(this.duelli).length) await this.ctx.storage.put({ duelli: this.duelli });
      this.avvisa();
    }).catch(e => console.error(e)));
  }
}
