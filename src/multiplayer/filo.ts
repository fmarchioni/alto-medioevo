/** Quel che passa fra la stanza (stanza.ts) e le pagine (pagina.ts): gli stati viaggiano compressi, il resto in JSON. */
import type { GameState } from '../domain/types';

export interface Signore { i: number; nome: string; feudo: number; bot: boolean; caduto: boolean; /** qualcuno ha preso il posto */ preso: boolean; /** è collegato adesso */ qui: boolean; /** ha chiuso l'anno */ finito: boolean }
/** Lo stato della stanza, uguale per tutti: lo si manda a ogni cambiamento. */
export interface Info { stanza: string; versione: string; q: number; finita: boolean; signori: Signore[]; /** la chiusura dell'anno non è riuscita */ guasto?: string }

/**
 * Un messaggio scritto nell'anno `q` mentre si aspettano gli altri: chi lo riceve lo legge come dispaccio all'inizio dell'anno dopo.
 * `da`: il signore che scrive, o CANCELLERIA per quel che è successo unendo gli anni (contese.ts).
 */
export interface Lettera { q: number; da: number; a: number[]; testo: string }
export const CANCELLERIA = -1;
export const LETTERA_MAX = 400;

const passa = async (dati: BodyInit, per: CompressionStream | DecompressionStream) => new Response(new Response(dati).body!.pipeThrough(per as unknown as ReadableWritablePair<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>)).arrayBuffer();
export const comprimi = (x: unknown): Promise<ArrayBuffer> => passa(JSON.stringify(x), new CompressionStream('gzip'));
export const espandi = async <T = GameState>(b: ArrayBuffer): Promise<T> => JSON.parse(new TextDecoder().decode(await passa(b, new DecompressionStream('gzip')))) as T;
