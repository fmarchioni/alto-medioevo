/**
 * La scheda della città: al primo turno della partita ogni signore umano "pesca" la sua città, come la tavola di una
 * meraviglia. La carta arriva da sinistra, si gira e mostra lo stemma, la città sulla carta antica, il ruolo del signore
 * (mercante o guerriero in Dinastia, o secondo la modalità) e che cosa distingue la città: zona, mare, specialità,
 * confini, i punti a favore e le fazioni da temere. Tutto ciò che vi si legge viene dalle regole (geografia, fazioni,
 * vocazioni): la scheda non inventa vantaggi.
 */
import { CITY_WEIGHTS, FACTIONS, type FactionId } from '../domain/fazioni';
import { borders } from '../domain/geography';
import { FEUDI, titleName } from '../domain/rank';
import type { GameState, Player } from '../domain/types';
import { SPADE_ID, VIE_ID, VOCAZIONI_ID, usaEspansione, vocazioneDelFeudo, type Vocazione } from '../domain/vocazioni';
import { hasPort, specialitaText, ZONA_FEUDO, ZONA_NOME } from '../expansions/vie-mercanti/geografia';
import { crest, INFO } from './fazioni';
import { MAP_IMAGE, MAP_POS, MAP_SIZE } from './map';
import { stemma } from './stemmi';

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** Feudi sul mare (gli stessi di vocazioneDelFeudo: la loro vocazione naturale è il commercio). */
const sulMare = (feudo: number) => vocazioneDelFeudo(feudo) === 'mercante';

/** Una riga di storia per ciascuna città, nell'ordine di FEUDI. */
const STORIA: readonly string[] = [
  'Ai piedi delle Alpi, sorveglia i valichi verso la terra dei Franchi.',
  'Il cuore della pianura: armaioli, tessitori e strade per ogni direzione.',
  "Sull'Adige, la porta d'Italia per chi scende dalle Alpi orientali.",
  "Antica capitale dell'esarcato, porto sull'Adriatico fra Franchi e Bizantini.",
  'La città del papa: tutti la vogliono, e la sua parola pesa più delle altre.',
  "Capitale del principato longobardo, fra le vigne dell'Irpinia.",
  'Ducato fedele a Bisanzio nella Campania felix, con il mare saraceno alle porte.',
  "Il porto per l'Oriente, conteso fra Bizantini e Saraceni.",
  'In Sicilia, lontana da tutti: vigne, mare e vele saracene.',
];

/** Il ruolo del signore: in Dinastia la vocazione, altrimenti la modalità della partita. */
type Ruolo = Vocazione | 'signore';

function ruoloDi(st: GameState, p: Player): Ruolo {
  if (st.expansion === VOCAZIONI_ID) return p.vocazione ?? vocazioneDelFeudo(p.feudo);
  if (st.expansion === VIE_ID) return 'mercante';
  if (st.expansion === SPADE_ID) return 'guerriero';
  return 'signore';
}

const NOME_RUOLO: Record<Ruolo, [string, string]> = {
  mercante: ['il mercante', 'la mercante'],
  guerriero: ['il guerriero', 'la guerriera'],
  signore: ['il signore', 'la signora'],
};

const MOTTO: Record<Ruolo, string> = {
  mercante: 'Fiere, carovane e imprese: la vostra ricchezza viaggia sulle strade del regno.',
  guerriero: 'Spade, castelli e condotte: il regno si prende e si difende con le armi.',
  signore: 'Grano, servi e mulini: fate prosperare il feudo e salite di rango fino al trono.',
};

/** Che cosa permette e che cosa vieta la vocazione (lo stesso di `vietato` in domain/vocazioni). */
const PUOI: Record<Vocazione, { si: string[]; no: string[] }> = {
  mercante: {
    si: ['la fiera e i contratti con i forestieri', 'le imprese mercantili', 'una milizia e le mura, per difendervi'],
    no: ['marciare e assediare', 'i trabucchi', 'le condotte per le potenze forestiere'],
  },
  guerriero: {
    si: ['un esercito che marcia, assedia e saccheggia', 'i trabucchi', 'le condotte per le potenze forestiere'],
    no: ['la fiera dei forestieri', 'le imprese mercantili'],
  },
};
const PER_TUTTI = 'Per tutti: vigneti, opifici e il mercato dei mercanti di passaggio.';

/** Le fazioni che assaltano la città, dalla più frequente: [fazione, quota su 100]. */
const minacce = (feudo: number): [FactionId, number][] =>
  FACTIONS.map((f, i): [FactionId, number] => [f, (CITY_WEIGHTS[feudo] ?? CITY_WEIGHTS[4])[i]]).sort((a, b) => b[1] - a[1]);

/** La città sulla carta antica, centrata sul feudo, come l'illustrazione di una carta. */
function veduta(feudo: number): string {
  const [x, y] = MAP_POS[feudo] ?? [600, 400];
  const s = 1.7, w = 848, h = 130;
  // la città un po' a destra (a sinistra c'è lo stemma), senza uscire dalla carta vicino ai bordi
  const bx = Math.round(Math.min(0, Math.max(w - MAP_SIZE.w * s, w / 2 + 70 - x * s)));
  const by = Math.round(Math.min(0, Math.max(h - MAP_SIZE.h * s, h / 2 - y * s)));
  return `<div class="benv-art" style="background-image:url('${MAP_IMAGE}');background-size:${Math.round(MAP_SIZE.w * s)}px auto;background-position:${bx}px ${by}px">
    <span class="benv-pin" style="left:${Math.round(bx + x * s)}px;top:${Math.round(by + y * s)}px" aria-hidden="true"></span>
  </div>`;
}

/**
 * La scheda del signore `i` all'inizio della partita, come HTML (una pergamena che ferma il gioco).
 * `rivista`: riaperta dalla barra degli strumenti a partita avviata; entra di lato, già girata, e si chiude e basta.
 */
export function renderBenvenuto(st: GameState, i: number, rivista = false): string {
  const p = st.players[i];
  if (!p) return '';
  const f = p.feudo, citta = FEUDI[f] ?? '', donna = p.gender === 6;
  const ruolo = ruoloDi(st, p), vie = usaEspansione(st, VIE_ID), spade = usaEspansione(st, SPADE_ID);

  // caratteristiche: ciò che la città è
  const tratti: [string, string][] = [
    ['Zona', `${ZONA_NOME[ZONA_FEUDO[f]]}, ${sulMare(f) ? 'sul mare' : "nell'entroterra"}`],
  ];
  if (spade) {
    const presenti = st.players.map(x => x.feudo);
    const vicini = (borders(presenti).get(f) ?? []).map(k => {
      const s = st.players.find(x => x.feudo === k);
      return s ? `${FEUDI[k]} (${esc(s.name)})` : FEUDI[k];
    });
    if (vicini.length) tratti.push(['Confini', vicini.join(', ')]);
  }
  if (st.expansion === VOCAZIONI_ID) {
    const nat = vocazioneDelFeudo(f);
    tratti.push(['Tradizione', `${nat === 'mercante' ? 'di mercanti' : 'di guerrieri'}${nat === ruolo ? ', come voi' : ': voi farete diversamente'}`]);
  }

  // punti a favore: solo vantaggi che le regole danno davvero
  const pro: string[] = [];
  if (vie) {
    if (hasPort(f)) pro.push('Il porto: le carovane viaggiano un anno in meno, e il contrabbando rischia la metà.');
    else pro.push(`La specialità: ${specialitaText(f)}.`);
  }
  const m = minacce(f);
  const elenco = (xs: FactionId[]) => xs.map(x => INFO[x].name).join(xs.length > 2 ? ', ' : ' e ').replace(/, ([^,]*)$/, ' e $1');
  const mai = m.filter(([, w]) => w === 0).map(([x]) => x), rari = m.filter(([, w]) => w > 0 && w <= 5).map(([x]) => x);
  if (mai.length) pro.push(`Lontana dai pericoli: ${elenco(mai)} non arrivano fin qui.`);
  if (rari.length) pro.push(`${elenco(rari)} vengono di rado (5 assalti su 100).`);

  const ruoloRiga = `${titleName(p.title)} ${esc(p.name)}, sarete <b>${NOME_RUOLO[ruolo][donna ? 1 : 0]}</b> di ${citta}.`;
  const voc = ruolo !== 'signore' && st.expansion === VOCAZIONI_ID ? PUOI[ruolo] : null;

  return `<div class="notice-backdrop benv-backdrop${rivista ? ' benv-rivista' : ''}" role="dialog" aria-modal="true" aria-labelledby="benv-title">
    <div class="benv">
      <div class="benv-flip">
        <div class="benv-back" aria-hidden="true"><span>Alto<br>Medioevo</span></div>
        <article class="benv-card benv-${ruolo}">
          ${veduta(f)}
          <header class="benv-head">
            ${stemma(f, citta)}
            <div class="benv-title" id="benv-title"><span>${rivista ? 'La città di' : donna ? 'Benvenuta a' : 'Benvenuto a'}</span><b>${citta}</b></div>
          </header>
          <p class="benv-storia">${STORIA[f] ?? ''}</p>
          <div class="benv-ruolo"><p>${ruoloRiga}</p><p class="benv-motto">${MOTTO[ruolo]}</p></div>
          ${voc ? `<div class="benv-voc">
            <div><h3>Potete</h3><ul>${voc.si.map(x => `<li class="si">${x}</li>`).join('')}</ul></div>
            <div><h3>Non potete</h3><ul>${voc.no.map(x => `<li class="no">${x}</li>`).join('')}</ul></div>
            <p class="benv-tutti">${PER_TUTTI}</p>
          </div>` : ''}
          <div class="benv-cols">
            <section><h3>La città</h3><dl>${tratti.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section>
            <section><h3>A favore</h3>${pro.length ? `<ul class="benv-pro">${pro.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p class="benv-nulla">Nessun vantaggio dalla sorte: conterà il vostro governo.</p>'}</section>
            <section class="benv-minacce"><h3>Da temere</h3>${m.slice(0, 2).map(([x, w]) => `<span class="benv-faz">${crest(x, 34)}<span><b>${INFO[x].name}</b>: ${w} assalti su 100<br><small>colpiscono ${INFO[x].target}</small></span></span>`).join('')}</section>
          </div>
          <div class="btns"><button data-act="benvenutoClose" class="primary">${rivista ? 'Chiudi la scheda' : `Prendo possesso di ${citta}`}</button></div>
        </article>
      </div>
    </div>
  </div>`;
}
