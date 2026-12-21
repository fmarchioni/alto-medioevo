/**
 * Pergamene che fermano il gioco finché non si chiudono: la conferma di un
 * acquisto (arruolamento, catapulte), così un doppio clic non compra due
 * volte, e l'avviso prima di una spesa che manda il tesoro in debito.
 */

export interface Notice {
  title: string;
  body: string;
  /** il corpo è già impaginato (un personaggio che parla): non va in un paragrafo */
  html?: boolean;
  /** traccia breve che suona sopra la musica quando l'avviso compare (musica.ts) */
  musica?: import('./musica').Stacco;
  /** una voce che si sente quando l'avviso compare (suoni.ts) */
  voce?: import('./suoni').Suono;
}

/** Spesa da confermare: si esegue solo dopo "Confermo". */
export interface DebtConfirm {
  cost: number;
  /** tesoro dopo la spesa (negativo) */
  after: number;
  usura: number;
  run: () => void;
}

/** Il consigliere di corte ferma il "Fine anno" (es. la fiera di guerra mancata): si chiude l'anno solo dopo "Fine anno comunque". */
export interface AvvisoFine {
  /** la battuta del consigliere, già impaginata (speechBox) */
  avviso: string;
  /** i pulsanti, se non sono quelli dei dispendimenti; `prudente`: quello in evidenza è tornare indietro */
  pulsanti?: { torna: string; chiudi: string; prudente?: boolean };
  /** il titolo del cartiglio, se non è «Prima di chiudere l'anno» */
  titolo?: string;
  /** che cosa fa il primo pulsante, se non solo tornare indietro */
  torna?: () => void;
  run: () => void;
}

const n = (v: number) => Math.floor(Math.abs(v)).toLocaleString('it-IT');

export function scroll(title: string, body: string, buttons: string, cls = '', html = false): string {
  return `<div class="notice-backdrop" role="dialog" aria-modal="true" aria-labelledby="notice-title">
    <div class="notice ${cls}">
      <div class="deed-roll top" aria-hidden="true"></div>
      <div class="deed-sheet">
        <div class="deed-head" id="notice-title">${title}</div>
        ${html ? `<div class="deed-body">${body}</div>` : `<p class="deed-body">${body}</p>`}
        <div class="btns">${buttons}</div>
      </div>
      <div class="deed-roll bottom" aria-hidden="true"></div>
    </div>
  </div>`;
}

export function renderNotice(x: Notice): string {
  return scroll(x.title, x.body, '<button data-act="noticeClose" class="primary">Bene</button>', x.html ? 'notice-notaio' : '', !!x.html);
}

/** Scelta che un'espansione chiede al signore di turno (es. una proposta di pace): i pulsanti eseguono un'azione dell'espansione. */
export interface Decision {
  title: string;
  body: string;
  options: { label: string; op: string; target?: number; primary?: boolean; /** azione del pulsante (assente: "ext", l'espansione) */ act?: string }[];
  /**
   * la scelta è un trattato portato da un messo (pace o alleanza): nella vista moderna il messo entra in città a cavallo, il
   * signore gli va incontro, e il trattato (`html`, coi pulsanti delle scelte) sta nella colonna di destra. `da`: chi lo manda
   */
  trattato?: { k: 'pace' | 'alleanza'; da: number; html: string };
}

const pulsanti = (d: Decision) => d.options.map(o => `<button data-act="${o.act ?? 'ext'}" data-op="${o.op}"${o.target !== undefined ? ` data-target="${o.target}"` : ''}${o.primary ? ' class="primary"' : ''}>${o.label}</button>`).join('');

/** Il trattato nella colonna; `pronta`: il messo e il signore sono l'uno davanti all'altro (prima, si aspetta). */
export function renderTrattato(d: Decision, pronta: boolean): string {
  if (!pronta) return `<div class="trattato attesa"><p class="tr-anno">Un messaggero alle porte</p>
    <p>Un cavaliere entra in città con un messaggio per voi. Gli andate incontro.</p>
    <div class="btns"><button data-act="udienza">Leggete subito il messaggio</button></div></div>`;
  return `<div class="trattato ${d.trattato!.k}">${d.trattato!.html}<div class="btns">${pulsanti(d)}</div></div>`;
}

export function renderDecision(d: Decision): string {
  return scroll(d.title, d.body, pulsanti(d), 'notice-choice');
}

export function renderConfirm(c: DebtConfirm | AvvisoFine): string {
  if ('avviso' in c) {
    const b = c.pulsanti ?? { torna: 'Torna ai dispendimenti', chiudi: 'Fine anno comunque' }, primo = ' class="primary"';
    return scroll(
      c.titolo ?? 'Prima di chiudere l\'anno',
      c.avviso,
      `<button data-act="confirmNo"${b.prudente ? primo : ''}>${b.torna}</button><button data-act="confirmYes"${b.prudente ? '' : primo}>${b.chiudi}</button>`,
      'notice-notaio',
      true,
    );
  }
  return scroll(
    'Attenzione!',
    `Questo richiede debito. La spesa è di ${n(c.cost)} scudi e il tesoro scenderà a <b>-${n(c.after)} scudi</b>, prestati dagli usurai all'usura del ${c.usura}%. Confermate?`,
    '<button data-act="confirmNo">Annulla</button><button data-act="confirmYes" class="primary">Confermo</button>',
    'notice-warn',
  );
}
