/**
 * La fama d'armi (docs/espansione-citta.md, sezione 4.8): come il mercante ha il prestigio mercantile, ogni signore della vista
 * moderna ha una fama d'armi da 0 a 100, che parte da 50 ("media") e ogni anno torna di `ritorno` verso 50. Sale con le
 * battaglie vinte, gli assedi retti, i borghi difesi, l'aiuto mandato a chi ve lo chiede, i covi spazzati; scende con le
 * battaglie perse, le fazioni pagate, i tributi pagati alle città, i borghi lasciati al sacco, l'aiuto negato, gli anni senza
 * un soldato (l'imbelle). Le città la leggono per capire se siete un buon alleato o una preda (src/domain/vicine.ts).
 */
import type { Player } from './types';

/** Perché la fama è salita o scesa. */
export type MotivoFama =
  | 'vinta' | 'persa' | 'assedioRetto' | 'assedioPerso' | 'borgoDifeso' | 'aiutoDato' | 'covo'
  | 'fazionePagata' | 'fazionePagataAncora' | 'saccoSubito' | 'tributoPagato' | 'saccoLasciato' | 'aiutoNegato' | 'imbelle';

export const FAMA = {
  inizio: 50,
  /** ogni anno torna di questa quota della distanza verso `inizio` */
  ritorno: 0.1,
  passi: {
    vinta: 8, persa: -8, assedioRetto: 10, assedioPerso: -8, borgoDifeso: 6, aiutoDato: 4, covo: 3,
    fazionePagata: -4, fazionePagataAncora: -6, saccoSubito: -8, tributoPagato: -6, saccoLasciato: -8, aiutoNegato: -5, imbelle: -3,
  } as Record<MotivoFama, number>,
  /** le parole: sotto 20 vile, sotto 40 scarsa, sotto 60 media, sotto 80 buona, poi grande */
  soglie: [20, 40, 60, 80],
  /** la forza che vedono le città: la vera per (base + fama/100) */
  percepita: 0.5,
  /** la guerriera: l'animo si sposta ogni anno fino a `animo` punti secondo la fama (la mista la metà); il patto da `patto` */
  guerriera: { animo: 4, patto: 40 },
  /** la mercantile: con fama da `protettore` in su vi paga ogni anno del patto `quota` scudi per abitante; sotto `scudi` non vi manda scudi in guerra */
  mercantile: { protettore: 70, quota: 0.015, scudi: 30 },
};

export const PAROLE_FAMA = ['vile', 'scarsa', 'media', 'buona', 'grande'] as const;

/** La fama d'armi del signore (50 se non è ancora cambiata). */
export const famaOf = (p: Pick<Player, 'fama'>) => p.fama ?? FAMA.inizio;

/** La fama a parole. */
export function parolaFama(v: number): (typeof PAROLE_FAMA)[number] {
  const i = FAMA.soglie.findIndex(s => v < s);
  return PAROLE_FAMA[i < 0 ? PAROLE_FAMA.length - 1 : i];
}

/** Quanto pesa la fama sulla forza che vedono le città: da 0,5 a 1,5. */
export const pesoFama = (p: Pick<Player, 'fama'>) => FAMA.percepita + famaOf(p) / 100;

/** Le voci della fama di un anno: per il pannello e la cronaca. */
export interface AnnoFama { q: number; voci: { perche: MotivoFama; d: number; con?: string }[] }

/** La fama cambia per `perche` (FAMA.passi), nell'anno q; `con`: contro chi, o per chi. Ritorna di quanto è cambiata. */
export function cambiaFama(p: Player, perche: MotivoFama, q: number, con?: string): number {
  const prima = famaOf(p), dopo = Math.max(0, Math.min(100, prima + FAMA.passi[perche]));
  p.fama = dopo;
  if (!p.famaAnno || p.famaAnno.q !== q) p.famaAnno = { q, voci: [] };
  p.famaAnno.voci.push({ perche, d: dopo - prima, ...(con ? { con } : {}) });
  return dopo - prima;
}

/** A fine anno: la fama torna un po' verso la media. */
export function fineAnnoFama(p: Player): void {
  if (p.fama === undefined) return;
  p.fama = Math.round((p.fama + (FAMA.inizio - p.fama) * FAMA.ritorno) * 10) / 10;
}

/** La fazione pagata: costa di più se l'avete pagata anche l'anno prima. */
export function pagaFazione(p: Player, q: number, nome: string): number {
  const ancora = p.fazionePagata !== undefined && p.fazionePagata >= q - 1;
  p.fazionePagata = q;
  return cambiaFama(p, ancora ? 'fazionePagataAncora' : 'fazionePagata', q, nome);
}

/** Le scelte davanti a una fazione che vogliono dire pagarla o piegarsi. */
export const SCELTE_PAGATE: readonly string[] = ['tributo', 'passaggio', 'riscatto', 'corrompere', 'protettorato', 'vassallo', 'sottomettersi'];

export const NOME_MOTIVO: Record<MotivoFama, string> = {
  vinta: 'battaglia vinta', persa: 'battaglia persa', assedioRetto: 'assalto respinto', assedioPerso: 'assalto subito',
  borgoDifeso: 'borgo difeso', aiutoDato: 'aiuto mandato', covo: 'covo spazzato', fazionePagata: 'fazione pagata',
  fazionePagataAncora: 'fazione pagata di nuovo', saccoSubito: 'sacco subito', tributoPagato: 'tributo pagato',
  saccoLasciato: 'borgo lasciato al sacco', aiutoNegato: 'aiuto negato', imbelle: 'un anno senza soldati',
};
