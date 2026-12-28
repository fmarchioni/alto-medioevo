/** Quel che passa fra la stanza (stanza.ts) e le pagine (pagina.ts): gli stati viaggiano compressi, il resto in JSON. */
import type { GameState, Scontro } from '../domain/types';
import type { Pacco } from '../battaglia/duello';
import type { Parte } from '../battaglia/sim';

export interface Signore { i: number; nome: string; feudo: number; bot: boolean; caduto: boolean; /** qualcuno ha preso il posto */ preso: boolean; /** è collegato adesso */ qui: boolean; /** ha chiuso l'anno */ finito: boolean }
/** Lo stato della stanza, uguale per tutti: lo si manda a ogni cambiamento. */
/** Una stanza nell'elenco della pagina d'ingresso: quando è stata creata e toccata l'ultima volta (ms), l'anno, i signori. */
export interface VoceElenco { stanza: string; creata?: number; toccata: number; anno: number; finita: boolean; signori: { nome: string; feudo: number; bot: boolean; caduto: boolean }[] }

export interface Info { stanza: string; versione: string; q: number; finita: boolean; signori: Signore[]; /** la chiusura dell'anno non è riuscita */ guasto?: string; /** le battaglie che fermano la chiusura */ scontri: Sfida[] }

/** Si combatte: `attacker` assale `target` (con `alleato`), comandano le persone `att` e `dif` (se una manca, per lei c'è il computer). */
export interface Sfida { id: string; att?: number; dif?: number; attacker: number; target: number; alleato?: number; round: number; /** chi è già sceso in campo */ campo: number[]; /** chi vuole lasciar decidere ai capitani (i dadi) */ dadi: number[] }
/** Quel che serve per aprire il campo, uguale per tutti quelli che combattono. */
export interface Campo { id: string; stato: GameState; scontro: Scontro }
/**
 * La battaglia fra due persone viaggia sul filo (duello.ts). `mano`: la pagina che combatte, se lo stesso signore ne ha aperte due.
 * Alla stanza: `dentro` (scendo in campo, o ci torno) e `b` (i miei ordini). Dalla stanza: `dentro` (quel che ha visto finora), `b`
 * (gli ordini dell'altro), `altrove` (il posto in campo l'ha preso un'altra pagina). Le notizie della stanza (Info) non hanno `t`.
 * Chi combatte contro il computer manda soltanto `dentro`: la battaglia resta sul suo PC.
 */
export type AllaStanza = { t: 'dentro'; id: string; mano: string } | ({ t: 'b'; id: string; mano: string } & Pacco);
export type DallaStanza = { t: 'dentro'; id: string; fino: Record<Parte, number>; ordini: [number, Parte, string[]][] } | ({ t: 'b'; id: string } & Pacco) | { t: 'altrove'; mano: string } | { t: 'posta'; l: Lettera };

/**
 * Un messaggio scritto nell'anno `q`: arriva subito, sul filo (`posta`), a chi è collegato, e si legge nella chat della colonna a destra.
 * Quelli della CANCELLERIA invece si leggono come dispacci all'inizio dell'anno dopo.
 * `da`: il signore che scrive, o CANCELLERIA per quel che è successo unendo gli anni (contese.ts).
 */
export interface Lettera { q: number; da: number; a: number[]; testo: string }
export const CANCELLERIA = -1;
export const LETTERA_MAX = 400;

const passa = async (dati: BodyInit, per: CompressionStream | DecompressionStream) => new Response(new Response(dati).body!.pipeThrough(per as unknown as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).arrayBuffer();
export const comprimi = (x: unknown): Promise<ArrayBuffer> => passa(JSON.stringify(x), new CompressionStream('gzip'));
export const espandi = async <T = GameState>(b: ArrayBuffer): Promise<T> => JSON.parse(new TextDecoder().decode(await passa(b, new DecompressionStream('gzip')))) as T;
