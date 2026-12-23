/**
 * La finestra Settings della pagina iniziale: tutti i parametri di src/impostazioni/registro.ts, per sezione e gruppo.
 * - Applica: i valori valgono per la partita che si comincia (e la partita li ricorda);
 * - Reset: riporta la finestra ai valori del disco (impostazioni.json sopra il codice);
 * - Valori del codice: riporta la finestra ai valori scritti nei sorgenti (poi Applica o Salva);
 * - Salva in modo permanente: scrive i valori in impostazioni.json (solo col server di sviluppo) e li applica.
 * Sta in un velo suo sopra la pagina, fuori dal ridisegno dell'app.
 */
import { differenze, IN_EVIDENZA, PARAMETRI, PUO_SALVARE, salvaSuDisco, SEZIONI, valoreDisco, type Parametro, type Valore, type Valori } from '../impostazioni/registro';
import { c64ify } from './theme';

/** Anche senza accenti, che il font C64 non ha (prima degli escape: le virgolette basse diventano "). */
const esc = (s: string) => c64ify(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const mostra = (v: Valore) => (typeof v === 'boolean' ? (v ? 'sì' : 'no') : String(Number(v.toPrecision(10))));

export interface ApriImpostazioni {
  /** i valori di adesso (quelli della partita da cominciare) */
  valori: Valori;
  /** "Applica": le sole differenze dal disco */
  onApplica(cambi: Valori): void;
}

let aperta: HTMLElement | null = null;

export function apriImpostazioni(o: ApriImpostazioni): void {
  if (aperta) return;
  const valori: Valori = { ...o.valori };
  const velo = document.createElement('div');
  velo.className = 'imp-velo';
  velo.innerHTML = `
  <section class="imp-finestra" role="dialog" aria-modal="true" aria-labelledby="imp-titolo">
    <header class="imp-testa">
      <h2 id="imp-titolo">Settings</h2>
      <input type="search" class="imp-cerca" placeholder="cerca un parametro..." aria-label="cerca un parametro">
      <label class="check imp-solo"><input type="checkbox" class="imp-cambiati"> solo i cambiati</label>
      <button type="button" class="ghost imp-chiudi" aria-label="chiudi">✕</button>
    </header>
    <p class="imp-aiuto">Applica vale solo per la partita che cominciate. Reset riporta ai valori salvati su disco; Salva in modo permanente li scrive su disco${PUO_SALVARE ? '' : ' (solo col gioco avviato da avvia-gioco.bat)'}. In giallo i valori diversi dal disco.</p>
    <div class="imp-corpo">
      <details class="imp-sezione imp-evidenza" open>
        <summary>I più importanti <small>(${IN_EVIDENZA.length})</small></summary>
        <details class="imp-gruppo" open>
          <summary>I cinque numeri che cambiano di più la partita</summary>
          <p class="imp-nota">Gli stessi parametri delle loro sezioni, qui sotto: cambiarli qui o là è la stessa cosa.</p>
          <table class="imp-tabella"><tbody>${IN_EVIDENZA.map(e => riga(e.parametro, e.perche)).join('')}</tbody></table>
        </details>
      </details>${SEZIONI.map(s => `
      <details class="imp-sezione">
        <summary>${esc(s.titolo)} <small>(${s.gruppi.reduce((n, g) => n + g.parametri.length, 0)})</small></summary>
        ${s.gruppi.map(g => `
        <details class="imp-gruppo">
          <summary>${esc(g.titolo)} <small>(${g.parametri.length})</small></summary>
          ${g.nota ? `<p class="imp-nota">${esc(g.nota)}</p>` : ''}
          <table class="imp-tabella"><tbody>${g.parametri.map(p => riga(p)).join('')}</tbody></table>
        </details>`).join('')}
      </details>`).join('')}
    </div>
    <p class="imp-esito" role="status"></p>
    <footer class="btns imp-piede">
      <button type="button" data-imp="reset">Reset</button>
      <button type="button" data-imp="codice" title="i valori scritti nei sorgenti del gioco, senza impostazioni.json">Valori del codice</button>
      <span class="imp-spazio"></span>
      <button type="button" data-imp="annulla">Annulla</button>
      <button type="button" data-imp="salva" ${PUO_SALVARE ? '' : 'disabled title="solo col gioco avviato da avvia-gioco.bat (server di sviluppo)"'}>Salva in modo permanente</button>
      <button type="button" data-imp="applica" class="primary">Applica</button>
    </footer>
  </section>`;

  function riga(p: Parametro, perche?: string): string {
    const v = valori[p.chiave] ?? p.get();
    const input = typeof p.codice === 'boolean'
      ? `<input type="checkbox" data-k="${esc(p.chiave)}" ${v ? 'checked' : ''}>`
      : `<input type="number" step="any" data-k="${esc(p.chiave)}" value="${esc(mostra(v))}">`;
    return `<tr data-riga="${esc(p.chiave)}" data-cerca="${esc(`${p.nome} ${p.nota ?? ''}`.toLowerCase())}">
      <th scope="row"><code>${esc(p.nome)}</code>${perche ? `<small>${esc(perche)}</small>` : p.nota ? `<small>${esc(p.nota)}</small>` : ''}</th>
      <td>${input}</td>
      <td class="imp-disco"></td>
    </tr>`;
  }

  const $ = <T extends Element>(s: string) => velo.querySelector<T>(s)!;
  const esito = $<HTMLElement>('.imp-esito');
  const dice = (t: string, errore = false) => { esito.textContent = c64ify(t); esito.classList.toggle('errore', errore); };

  /** Segna le righe diverse dal disco, e sotto il valore del disco (e del codice, se diverso). */
  function segna(): void {
    // le righe per chiave, lette una volta sola: un parametro in evidenza ne ha due (in cima e nella sua sezione)
    const righe = new Map<string, HTMLElement[]>();
    for (const tr of velo.querySelectorAll<HTMLElement>('tr[data-riga]')) (righe.get(tr.dataset.riga!) ?? righe.set(tr.dataset.riga!, []).get(tr.dataset.riga!)!).push(tr);
    for (const p of PARAMETRI) {
      for (const tr of righe.get(p.chiave) ?? []) {
        const d = valoreDisco(p.chiave), cambiato = valori[p.chiave] !== d;
        tr.classList.toggle('cambiato', cambiato);
        const nota = [cambiato ? `disco: ${mostra(d)}` : '', d !== p.codice ? `codice: ${mostra(p.codice)}` : ''].filter(Boolean).join(' · ');
        tr.querySelector('.imp-disco')!.textContent = c64ify(nota);
      }
    }
    filtra();
  }

  /** Mette i valori nella finestra. */
  function riempi(nuovi: Valori): void {
    Object.assign(valori, nuovi);
    for (const el of velo.querySelectorAll<HTMLInputElement>('input[data-k]')) {
      const v = valori[el.dataset.k!];
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = mostra(v);
    }
    segna();
  }

  function filtra(): void {
    const q = c64ify($<HTMLInputElement>('.imp-cerca').value.trim()).toLowerCase(), solo = $<HTMLInputElement>('.imp-cambiati').checked;
    for (const tr of velo.querySelectorAll<HTMLElement>('tr[data-riga]')) tr.hidden = (!!q && !tr.dataset.cerca!.includes(q)) || (solo && !tr.classList.contains('cambiato'));
    for (const g of velo.querySelectorAll<HTMLDetailsElement>('.imp-gruppo')) {
      const n = g.querySelectorAll('tr[data-riga]:not([hidden])').length;
      g.hidden = n === 0;
      if (q || solo) g.open = n > 0;
    }
    for (const s of velo.querySelectorAll<HTMLDetailsElement>('.imp-sezione')) {
      s.hidden = !s.querySelector('.imp-gruppo:not([hidden])');
      if (q || solo) s.open = !s.hidden;
    }
  }

  const chiudi = () => {
    velo.remove();
    document.removeEventListener('keydown', tasto);
    aperta = null;
  };
  const tasto = (e: KeyboardEvent) => { if (e.key === 'Escape') chiudi(); };

  velo.addEventListener('input', e => {
    const el = e.target as HTMLInputElement;
    if (el.classList.contains('imp-cerca') || el.classList.contains('imp-cambiati')) return filtra();
    const k = el.dataset.k;
    if (!k) return;
    if (el.type === 'checkbox') valori[k] = el.checked;
    else {
      const n = el.valueAsNumber;
      el.classList.toggle('errato', !Number.isFinite(n));
      if (!Number.isFinite(n)) return;
      valori[k] = n;
    }
    // l'altra riga dello stesso parametro (in evidenza e nella sua sezione) segue
    for (const altro of velo.querySelectorAll<HTMLInputElement>(`input[data-k="${CSS.escape(k)}"]`)) {
      if (altro === el) continue;
      if (altro.type === 'checkbox') altro.checked = el.checked;
      else altro.value = el.value;
    }
    dice('');
    segna();
  });
  velo.addEventListener('click', async e => {
    if (e.target === velo) return chiudi();
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.classList.contains('imp-chiudi')) return chiudi();
    switch (b.dataset.imp) {
      case 'annulla':
        return chiudi();
      case 'reset':
        riempi(Object.fromEntries(PARAMETRI.map(p => [p.chiave, valoreDisco(p.chiave)])));
        return dice('Valori del disco rimessi: Applica per usarli nella partita.');
      case 'codice':
        riempi(Object.fromEntries(PARAMETRI.map(p => [p.chiave, p.codice])));
        return dice('Valori del codice rimessi: Applica per questa partita, o Salva in modo permanente.');
      case 'applica': {
        const cambi = differenze(valori, 'disco');
        o.onApplica(cambi);
        chiudi();
        return;
      }
      case 'salva': {
        b.disabled = true;
        dice('Salvo su disco...');
        const errore = await salvaSuDisco(valori);
        b.disabled = false;
        if (errore) return dice(`Non salvato: ${errore}.`, true);
        // salvati: adesso sono i valori del disco, e valgono anche per la partita
        o.onApplica({});
        segna();
        const n = Object.keys(differenze(valori, 'codice')).length;
        return dice(`Salvato in src/impostazioni/impostazioni.json (${n} valori diversi dal codice).`);
      }
    }
  });
  document.addEventListener('keydown', tasto);
  document.body.append(velo);
  aperta = velo;
  segna();
  $<HTMLInputElement>('.imp-cerca').focus();
}
