/**
 * La battaglia coi briganti (tools/briganti.html): una banda esce dal bosco e chi gioca le va incontro in campo aperto, davanti
 * alla porta (Setup.campale), senza mura né saccheggio. Si combatte coi soldati del fortino (o la milizia cittadina del mercante);
 * chi non ne ha sceglie nella vignetta quanti servi armare alla meglio. Vince chi resta in campo: i briganti in rotta tornano nel
 * bosco, i tuoi sbaragliati fuggono dentro le mura.
 *
 * I briganti hanno gli atlanti di AoE `brig-*` (tools/assalto/aoe.mjs): la milizia a capo scoperto e l'obuch incappucciato col
 * martello fra i fanti, l'arciere antico senza armatura.
 */
import type { Modo } from './campo';
import type { Assalto, Setup, Strategia } from './sim';
import { illustrationUrl } from '../ui/citta/assets';
import { c64ify } from '../ui/theme';

type Rgb = [number, number, number];

/** il colore delle loro vesti, terra e cuoio; quanti sono arcieri; quanti servi si armano, di proposta, per ogni brigante; il loro rango (0: reclute) */
export const BRIGANTI = { colore: [96, 78, 52] as Rgb, arcieri: 0.25, serviPerBrigante: 3, rango: 0, banda: [80, 140] as const };

/** Quanti sono i briganti dell'imprevisto, nel gioco (BRIGANTI.banda): dal seme della battaglia, sempre gli stessi. */
export const bandaBriganti = (seme: number): number => {
  const [lo, hi] = BRIGANTI.banda, x = Math.sin(seme * 12.9898) * 43758.5453;
  return Math.round(lo + (x - Math.floor(x)) * (hi - lo));
};
/**
 * Il modo di combattere della banda (Strategia): in fila lunga e sparsa, che le frecce prendono poco ma che cede presto; gli
 * arcieri dietro, al riparo; la poca cavalleria che avesse caricherebbe subito.
 */
export const STRATEGIA_BRIGANTI: Strategia = { arcieri: 'dietro', formazione: 'lunga', cavalleria: 'subito', trabucco: 'unita' };

/** Nel gioco (src/ui/battaglie.ts): i testi dell'imprevisto e del riscatto (null: niente riscatto nella vignetta, si combatte e basta). */
export interface GiocoBriganti { titolo: string; sottotitolo: string; didascalia: string; riscatto: string | null }

export interface ModoBriganti extends Modo {
  colore: Rgb;
  setup(q: URLSearchParams): Partial<Setup> & { soldati: number; arcieri: number; catapulte: number };
  /** nel gioco: i testi della vignetta; il riscatto chiude il campo e lo conta il gioco */
  gioco?: GiocoBriganti;
  /** la scelta fatta nella vignetta */
  scelta?: 'pugna' | 'riscatto';
}

export function modoBriganti(q: URLSearchParams): ModoBriganti {
  const num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d);
  const briganti = Math.max(5, num('briganti', 120)), soldati = Math.max(0, num('difensori', 0)), servi = Math.max(0, num('servi', 1000));
  // coi soldati non si armano i servi; senza, quanti se ne sono scelti nella vignetta. `fissa` (l'assalto al covo): i servi
  // armati sono quelli della leva, insieme ai soldati, e nella vignetta non si cambiano
  const fissa = q.has('fissa');
  let milizia = soldati > 0 && !fissa ? 0 : Math.max(0, Math.min(servi, num('milizia', Math.min(servi, briganti * BRIGANTI.serviPerBrigante))));

  /** i servi scelti nella vignetta sono cambiati: al campo rischierato si parte subito */
  let partito = false;
  const m: ModoBriganti = {
    colore: BRIGANTI.colore,

    setup() {
      return {
        soldati: briganti, arcieri: Math.round(briganti * BRIGANTI.arcieri), catapulte: 0,
        aspetto: { fante: 'brig-fante,brig-mazza', arciere: 'brig-arciere' },
        difensori: soldati, campale: { milizia }, strategia: STRATEGIA_BRIGANTI,
        // gente di bosco, non soldati: valgono quanto reclute
        rango: { att: num('rangoatt', BRIGANTI.rango), dif: num('rangodif', 1) },
      };
    },

    // la banda non ha piani: i fanti corrono addosso alla schiera, gli arcieri le si avvicinano a tiro (sim.ts, campale)
    comanda() {},

    pannello() {
      const n = (id: string, nome: string, v: number, max: number) => `<label>${nome}<input id="f-${id}" type="number" min="0" max="${max}" value="${v}"></label>`;
      return n('briganti', 'Briganti', briganti, 3000) + n('difensori', 'I tuoi soldati', soldati, 3000) + n('servi', 'Servi del feudo', servi, 20000)
        + `<p class="descrizione">I briganti escono dal bosco e i tuoi li affrontano davanti alla porta. Coi soldati si combatte con quelli; senza soldati, nella vignetta scegli quanti servi armare. Un quarto dei briganti sono arcieri.</p>`;
    },

    esito(a: Assalto): [string, string] {
      switch (a.fine) {
        case 'rotta': return ['I briganti fuggono!', 'La banda si sbanda e torna nel bosco: la campagna è salva.'];
        case 'tramonto': return ['È calato il sole', 'Al buio i briganti si ritirano nel bosco, e i tuoi rientrano in città.'];
        case 'sbaragliati': return ['I tuoi sono sbaragliati', 'Chi era uscito a combattere fugge dentro le mura: i briganti restano padroni della campagna.'];
        default: return ['', ''];
      }
    },

    avvia(a, box, api) {
      const G = m.gioco;
      // scelto già: coi servi cambiati il campo si è rischierato (nel gioco) o la pagina si è ricaricata (nella prova)
      if (partito || (!G && q.has('via'))) {
        partito = false;
        return api.via();
      }
      const s = a.setup, arcieri = s.arcieri ?? 0;
      const scelte = fissa
        ? `<button data-c="combatti" class="via"><b>⚔ All'assalto</b><small>${soldati ? `<b>${soldati}</b> soldati e ` : ''}<b>${milizia}</b> servi armati</small></button>`
        : soldati > 0
        ? `<button data-c="combatti" class="via"><b>⚔ Esci a combatterli</b><small>con i tuoi <b>${soldati}</b> soldati</small></button>`
        : `<label class="servi">Servi da armare <input id="v-servi" type="number" min="1" max="${servi}" value="${milizia}"> su ${servi}</label>
           <button data-c="combatti" class="via"><b>⚔ Scacciali coi servi</b><small>non hai soldati: si armano i servi alla meglio</small></button>`;
      box.innerHTML = c64ify(`<div class="testa"><div><h1>${G?.titolo ?? 'Briganti!'}</h1><p>${G?.sottotitolo ?? 'Una banda di briganti esce dal bosco e minaccia la campagna.'}</p></div></div>
        <figure><img src="${illustrationUrl('briganti')}" alt="Briganti"><figcaption>${G?.didascalia ? `${G.didascalia} ` : ''}Sono <b>${s.soldati}</b>, ${arcieri} con l'arco. Che si fa, mio signore?</figcaption></figure>
        <div class="scelte">${scelte}${G?.riscatto === null ? '' : `<button data-c="riscatto"><b>💰 Paga il riscatto</b><small>${G?.riscatto ?? 'se ne vanno senza combattere'}</small></button>`}</div>`);
      box.hidden = false;
      box.onclick = e => {
        const b = (e.target as HTMLElement).closest('button');
        if (!b?.dataset.c) return;
        if (b.dataset.c === 'riscatto') {
          box.hidden = true;
          m.scelta = 'riscatto';
          // nel gioco il riscatto lo conta il gioco (coi suoi dadi): il campo si chiude
          if (G) return api.chiudi();
          return api.esito('Il riscatto è pagato', 'I briganti prendono il denaro e tornano nel bosco. Nessuna battaglia.');
        }
        m.scelta = 'pugna';
        const scelti = soldati > 0 || fissa ? milizia : Math.max(1, Math.min(servi, Math.round(Number((box.querySelector('#v-servi') as HTMLInputElement | null)?.value) || 0)));
        box.hidden = true;
        // con un altro numero di servi la schiera cambia: nel gioco si rischiera il campo, nella prova si ricarica la pagina
        if (soldati === 0 && !fissa && scelti !== milizia) {
          milizia = scelti;
          if (G) {
            partito = true;
            return api.rifai({ campale: { milizia: scelti } });
          }
          q.set('milizia', String(scelti));
          q.set('via', '1');
          location.search = String(q);
          return;
        }
        api.via();
      };
    },
  };
  return m;
}

/** Il pannello dei briganti: a ogni cambio si ricarica la pagina coi nuovi numeri (e si torna alla vignetta). */
export function ascoltaBriganti(q: URLSearchParams, pannello: HTMLElement): void {
  pannello.addEventListener('change', () => {
    for (const k of ['briganti', 'difensori', 'servi']) q.set(k, (document.getElementById(`f-${k}`) as HTMLInputElement).value);
    q.delete('milizia');
    q.delete('via');
    location.search = String(q);
  });
}
