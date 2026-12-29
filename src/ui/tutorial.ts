/**
 * L'insegnamento: il mercante chiede se serve una spiegazione e la illustra
 * in un piccolo libro miniato. Testi originali (riscritti, non copiati dal
 * programma per C64), con le regole ricavate dal listato.
 */
import { createPlayer } from '../domain/turn';
import { MAX_PALAZZO } from '../domain/investments';
import { CITTA } from '../domain/citta';
import { OPERE } from '../domain/ere';
import { PALAZZO_SERVI, palazzoServiMin, SOGLIE_REGNO, THRONE_THRESHOLD } from '../domain/rank';
import { GAME_OPTIONS } from '../domain/types';
import { GRANO } from '../domain/gabelle';
import { merchantPortrait } from './art';
import { bubble, coin, helmet, hood, person, shield } from './comics';
import { realmScene } from './realm';
import { crest } from './fazioni';
import type { FactionId } from '../domain/fazioni';
import { pick, speechBox, type Speaker } from './speaker';
import { VERSION, versionDateText } from '../version';
import { ANNO_FINE, PRESTIGIO_RE } from '../domain/dinastia';

/** Miniatura della Dinastia: l'albero di una casata, dal fondatore ai nipoti. */
const familyTree = () => `<svg viewBox="0 0 320 180" class="mini-art" role="img" aria-label="l'albero di una casata">
  <rect width="320" height="180" fill="#f3e7c4"/>
  <path d="M160 40 V70 M90 70 H230 M90 70 V100 M160 70 V100 M230 70 V100 M160 120 V140 M120 140 H200 M120 140 V150 M200 140 V150" stroke="#6b4f2a" stroke-width="2.5" fill="none"/>
  ${([[160, 28, '#8b2a1e'], [90, 110, '#2f5b3a'], [160, 110, '#8b2a1e'], [230, 110, '#3b2d4a'], [120, 160, '#8b2a1e'], [200, 160, '#2f5b3a']] as const).map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="11" fill="${c}" stroke="#d6b25a" stroke-width="2"/>`).join('')}
  <path d="M150 14 l4 -8 6 6 6 -6 4 8z" fill="#d6b25a"/>
</svg>`;

export const LAPO: Speaker = { name: 'Messer Lapo', role: 'mercante girovago', portrait: merchantPortrait };

interface Page {
  title: string;
  text: string[];
  quip: string;
  art: () => string;
}

const frame = (inner: string, label: string) =>
  `<svg viewBox="0 0 320 170" class="mini-art" role="img" aria-label="${label}">${inner}</svg>`;

const sun = (x: number, y: number) =>
  `<g class="a-glow"><circle cx="${x}" cy="${y}" r="14" fill="#f2c94c"/>${[...Array(8)].map((_, i) => {
    const a = (i * Math.PI) / 4;
    return `<path d="M${x + Math.cos(a) * 18} ${y + Math.sin(a) * 18} L${x + Math.cos(a) * 25} ${y + Math.sin(a) * 25}" stroke="#d9a520" stroke-width="2.5"/>`;
  }).join('')}</g>`;

const sheaf = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})"><path d="M0 0 l-6 -26 M0 0 l0 -28 M0 0 l6 -26 M0 0 l-3 -27 M0 0 l3 -27" stroke="#c9a032" stroke-width="2"/>
   <path d="M-7 -12 h14" stroke="#8a6b3e" stroke-width="3"/><path d="M-8 -28 q8 -8 16 0" fill="#e0b94a"/></g>`;

/** Le due vocazioni: la bilancia del mercante e la spada del guerriero, ciascuna sotto il suo stendardo. */
function vocazioniArt(): string {
  const banner = (x: number, fill: string, inner: string) => `<g transform="translate(${x} 18)">
    <path d="M0 0 v128" stroke="#5a3e26" stroke-width="4"/><path d="M2 6 h86 v86 l-43 22 l-43 -22 z" fill="${fill}" stroke="#3e2617" stroke-width="2"/>${inner}</g>`;
  const scales = `<path d="M45 30 v50 M25 40 h40" stroke="#f3e6c4" stroke-width="3"/><path d="M25 40 l-10 22 h20 z M65 40 l-10 22 h20 z" fill="#d6b25a" stroke="#f3e6c4" stroke-width="1.5"/><path d="M33 82 h24" stroke="#f3e6c4" stroke-width="4"/>`;
  const sword = `<path d="M45 24 v56" stroke="#e8e8e8" stroke-width="5"/><path d="M45 24 l-3 6 h6 z" fill="#e8e8e8"/><path d="M33 78 h24" stroke="#d6b25a" stroke-width="5"/><path d="M45 80 v12" stroke="#6b4a2c" stroke-width="5"/><circle cx="45" cy="95" r="4" fill="#d6b25a"/>`;
  return frame(`<rect width="320" height="170" fill="#efe1bc"/><path d="M0 150 Q80 138 160 148 T320 146 V170 H0z" fill="#8aa05c"/>
    ${banner(40, '#2f5d8a', scales)}${banner(190, '#a82c22', sword)}
    <text x="85" y="164" text-anchor="middle" font-size="11" fill="#3e2617">mercante</text><text x="235" y="164" text-anchor="middle" font-size="11" fill="#3e2617">guerriero</text>`, 'gli stendardi del mercante e del guerriero');
}

/** Ruota dell'anno: le sei fasi del turno, come una ruota della fortuna. */
function wheelOfYear(): string {
  const phases = ['Delibera', 'Imprevisto', 'Rendite', 'Dispendimenti', 'Lo reame', 'Fine anno'];
  const cx = 82, cy = 85, R = 66;
  const p = (a: number, r: number) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r].map(v => v.toFixed(1));
  const seg = phases.map((_, i) => {
    const a0 = (i / 6) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / 6) * 2 * Math.PI - Math.PI / 2;
    const [lx, ly] = p((a0 + a1) / 2, R * 0.66);
    return `<path d="M${cx} ${cy} L${p(a0, R).join(' ')} A${R} ${R} 0 0 1 ${p(a1, R).join(' ')}z" fill="${i % 2 ? '#e8d3a0' : '#f3e6c2'}" stroke="#8a6b3e"/>
      <text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="central" class="wheel-num" fill="#8b2a1e">${i + 1}</text>`;
  }).join('');
  const legend = phases.map((ph, i) => `<text x="172" y="${32 + i * 22}" class="wheel-label" fill="#5a1a12">${i + 1} ${ph}</text>`).join('');
  return frame(`<rect width="320" height="170" fill="#efe0b6"/>
    <g class="r-spin" style="transform-origin:${cx}px ${cy}px">${seg}</g>
    <circle cx="${cx}" cy="${cy}" r="13" fill="#b8902e" stroke="#5a3d26" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="4" fill="#5a3d26"/>
    <path d="M${cx} ${cy - R - 2} l-6 -10 h12z" fill="#8b2a1e"/>
    <path d="M160 18 v136" stroke="#c9a46a" stroke-dasharray="2 3"/>${legend}`, "la ruota dell'anno con le sei fasi del turno");
}

/** Le tre gabelle: il boccale, la macina, il banco del mercato, ciascuno con il suo rovescio. */
function taxArt(): string {
  const panel = (x: number, title: string, icon: string, back: string) => `<g transform="translate(${x} 18)">
    <rect width="92" height="132" rx="6" fill="#f6ecd2" stroke="#8a6b3e" stroke-width="2"/>
    <text x="46" y="18" text-anchor="middle" font-size="11" fill="#8b2a1e"${title.length > 7 ? ' textLength="80" lengthAdjust="spacingAndGlyphs"' : ''}>${title}</text>
    <g transform="translate(46 64)">${icon}</g>
    <path d="M10 92 h72" stroke="#c9a46a" stroke-dasharray="3 3"/>
    <g transform="translate(46 116)">${back}</g></g>`;
  const face = (mood: 'sad' | 'ok') => `<circle r="12" fill="#f0c9a0" stroke="#6b4a2c"/><circle cx="-4" cy="-3" r="1.5" fill="#2b2118"/><circle cx="4" cy="-3" r="1.5" fill="#2b2118"/>
    <path d="${mood === 'sad' ? 'M-5 6 q5 -5 10 0' : 'M-5 4 q5 5 10 0'}" stroke="#2b2118" stroke-width="1.5" fill="none"/>`;
  return frame(`<rect width="320" height="170" fill="#e8dcc0"/>
    ${panel(10, 'BEVERE', '<path d="M-14 -22 h24 v34 h-24z" fill="#c9a46a" stroke="#6b4a2c" stroke-width="2"/><path d="M10 -14 h6 v16 h-6" fill="none" stroke="#6b4a2c" stroke-width="3"/><path d="M-14 -22 q12 -10 24 0" fill="#fff"/>', face('sad'))}
    ${panel(114, 'MACINA', '<circle r="22" fill="#b8b0a0" stroke="#5f584c" stroke-width="2"/><circle r="5" fill="#5f584c"/><path d="M-22 0 h44 M0 -22 v44" stroke="#8a8270"/>', `${[-14, -4, 6].map(x => `<g transform="translate(${x} 6)"><path d="M0 0 V-14" stroke="#a8801f" stroke-width="2"/><ellipse cx="0" cy="-14" rx="3" ry="5" fill="#d6b25a"/></g>`).join('')}<path d="M12 -6 l6 -6 l6 6" stroke="#8b2a1e" stroke-width="2" fill="none"/>`)}
    ${panel(218, 'COMMERZIO', '<path d="M-26 -10 h52 l-6 -14 h-40z" fill="#8b2a1e"/><rect x="-22" y="-10" width="44" height="26" fill="#d9c49a" stroke="#6b5a47"/><circle cx="-8" cy="4" r="5" fill="#e3bb4f"/><circle cx="6" cy="4" r="5" fill="#e3bb4f"/>', `<g class="a-run">${person(-10, 10, '#5b6b8a', '')}</g>`)}
    ${bubble(70, 150, 'Ogni gabella ha un prezzo!', 160, 140)}`, 'le tre gabelle e il loro rovescio');
}

/** Le cinque genti che premono ai confini, con i loro stemmi. */
function factionsArt(): string {
  const genti: FactionId[] = ['franchi', 'ungari', 'longobardi', 'bizantini', 'saraceni'];
  return frame(`<rect width="320" height="170" fill="#f2c08a"/>
    <path d="M0 130 Q160 116 320 128 V170 H0z" fill="#9a8a4e"/>
    ${genti.map((f, i) => `<g transform="translate(${14 + i * 60} 22)" class="a-bob" style="animation-delay:${i * 0.15}s">${crest(f, 52)}</g>`).join('')}
    <g class="a-clash-l">${person(130, 150, '#8b2a1e', helmet + shield('#d6b25a') + '<path d="M8 -20 l24 -18" stroke="#c8c8c8" stroke-width="3"/>')}</g>
    <g class="a-clash-r">${person(196, 150, '#3e3a2e', hood('#2b2118') + '<path d="M-8 -20 l-24 -18" stroke="#c8c8c8" stroke-width="3"/>')}</g>
    <g transform="translate(262 148)">${[0, 1, 2].map(i => coin(i * 9, -6 - i * 4, 'a-bounce', i * 0.2)).join('')}</g>`, 'gli stemmi delle cinque genti e un duello');
}

const PAGES: Page[] = [
  {
    title: 'La terra e il raccolto',
    text: [
      'Ogni anno le vostre terre producono un raccolto: più acri possedete, più grano può nascere.',
      'Il grano però non entra da solo nei granai. Si compra dal raccolto dell\'anno, e mai più di quanto ne sia nato. Quando il raccolto è abbondante costa poco; quando è scarso, il prezzo sale.',
      'Ogni trent\'anni ciascun signore ha dieci annate abbondanti (grano da 1 a 15 scudi ogni mille), dieci medie (da 16 a 40) e dieci di carestia (da 41 a 60), mai più di tre uguali di fila.',
      'Prima di chiudere l\'anno si decide la semina per l\'anno prossimo. Il frumento rende molto con l\'abbondanza e quasi niente in carestia; la segale rende poco ma sempre; col maggese i campi riposano. La terra seminata ogni anno si stanca. Frate Anselmo vi dirà che annata prevede, ma ogni tanto sbaglia. All\'inizio sceglierete anche un uomo di fiducia fra due, quello della vostra città e uno di passaggio: il suo aiuto vale ogni anno.',
      `I granai tengono ${GRANO.perAcro} misure per ogni acro, e potete costruirne di nuovi: a fine anno il grano in più marcisce, e anche quello conservato perde un poco ogni anno per ratti e muffa. E al mercato non arriva tutto il raccolto: una parte se la tengono i contadini, e dopo una carestia ci vogliono anni per riempire di nuovo i granai.`,
      'Due vie portano al trono. Si può dare al popolo molto grano, che fa nascere servi e rende con la macina. Oppure si può fare i mercanti: comprare nelle annate buone, riempire i granai e vendere le scorte quando i vicini patiscono la fame. Le famiglie affamate verranno allora a stabilirsi nelle vostre terre: tante quante ne nascerebbero dando lo stesso grano al popolo, ma in più incassate gli scudi. Nelle annate buone conviene dare, in carestia vendere.',
    ],
    quip: 'Comprate quando i contadini cantano, vendete quando piangono!',
    art: () => frame(`<rect width="320" height="170" fill="#bfe0f2"/>${sun(270, 34)}
      <path d="M0 96 Q90 76 180 92 T320 86 V170 H0z" fill="#8cbf63"/>
      ${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${10 + i * 52} ${110 + (i % 2) * 8} l46 -3 l3 18 l-46 3z" fill="${i % 2 ? '#d9b84a' : '#c9a032'}" stroke="#8a6b3e" stroke-width=".6"/>`).join('')}
      ${[40, 70, 100, 210, 240].map((x, i) => sheaf(x, 150 + (i % 2) * 6)).join('')}
      <g class="a-dig" style="transform-origin:150px 150px">${person(150, 150, '#8a6b3e', '<path d="M8 -22 q20 -6 22 12" stroke="#6b4a2c" stroke-width="2.5" fill="none"/><path d="M30 -10 q8 -2 10 6" stroke="#b8b8b8" stroke-width="3" fill="none"/>')}</g>
      ${bubble(160, 20, 'Che raccolto, quest\'anno!', 158, 104)}`, 'contadini che mietono il grano sotto il sole'),
  },
  {
    title: 'Il popolo',
    text: [
      'Ogni anno il popolo chiede una certa quantità di grano. Date di più e nasceranno nuovi servi; date di meno e la fame ne porterà via.',
      'Ma il popolo si abitua presto: il grano dato oltre la domanda la fa crescere l\'anno dopo. Se poi viene una carestia e il grano non basta, la fame non perdona.',
      'Il grano per il popolo si mette da parte, e intanto si può ancora comprare, vendere e sfamare i borghi. Tutto si conferma con "Alle Rendite": una spunta verde segna le scelte già fatte. I servi sono la vostra ricchezza: senza di loro nessuno pagherebbe le gabelle.',
    ],
    quip: 'Un signore senza servi è come un mercante senza clienti: un uomo solo con tanta merce!',
    art: () => frame(`<rect width="320" height="170" fill="#f0e2bc"/>
      <path d="M0 140 H320 V170 H0z" fill="#b59a6a"/>
      <g transform="translate(30 140)"><rect x="0" y="-60" width="70" height="60" fill="#a8844f" stroke="#5a3d26"/>
        <path d="M-6 -60 L35 -92 L76 -60z" fill="#8b2a1e"/><rect x="26" y="-34" width="18" height="34" fill="#4a3424"/>
        ${[0, 1, 2, 3].map(i => `<ellipse cx="${10 + i * 16}" cy="6" rx="7" ry="6" fill="#d6b25a" stroke="#8a6b3e"/>`).join('')}</g>
      ${[0, 1, 2, 3, 4].map(i => `<g class="a-bob" style="animation-delay:${i * 0.15}s">${person(140 + i * 34, 150, ['#6e4a2f', '#8b5a3c', '#5b6b8a', '#6f8f4e', '#8a6b3e'][i], i === 0 ? '<ellipse cx="12" cy="-18" rx="6" ry="4" fill="#d6b25a"/>' : '')}</g>`).join('')}
      <g transform="translate(296 152) scale(.7)">${person(0, 0, '#c94a2e')}</g>
      ${bubble(150, 18, 'Pane per tutti!', 146, 104)}`, 'il popolo in fila davanti al granaio'),
  },
  {
    title: 'Imprevisti e pugna',
    text: [
      'Di tanto in tanto la sorte bussa alla porta: peste, alluvioni, doni di principi lontani, briganti che chiedono riscatto.',
      'Ogni anno, poi, l\'araldo porta notizie da una città del reame: piogge, cavallette, un\'eredità, la visita del re. Alcune chiedono una scelta. Quanto spesso arrivano, lo decidete all\'inizio: quanto temete la sorte?',
      'Ai confini premono cinque genti: Franchi, Ungari, Longobardi, Bizantini e Saraceni. Chi vi attacca dipende da dove sta la vostra città, e ognuna prende di mira una parte diversa del feudo: il tesoro, i campi, il commercio, i servi.',
      'Davanti a loro c\'è sempre più di una via. Combattere: quattro servi valgono un nemico, quindi più popolo avete più vi difendete, e i soldati valgono molto di più; le orde crescono di anno in anno. Se vincete fate bottino e per anni non tornano; se perdete, vi prendono proprio ciò che cercavano. Pagare: nessun rischio, e per tre anni non si fanno più vedere. Allearsi, con un matrimonio, un giuramento o un patto: per anni vi lasciano in pace, o vi arricchiscono, ma il prezzo si paga ogni anno.',
    ],
    quip: 'Io, quando vedo briganti, pago e scappo. Ma io sono un mercante: voi siete un signore!',
    art: factionsArt,
  },
  {
    title: 'Tre gabelle, tre rovesci',
    text: [
      'Tre gabelle riempiono le casse, e ognuna ha un rovescio che si paga negli anni seguenti. Umore del popolo e fiducia dei mercanti non si conoscono con esattezza: ogni anno ne vedete solo il livello (ottimo, buono, normale, infelice, rabbia), e cambiano anche un poco a caso.',
      'Il bevere tassa vino e cervogia, e rende secondo quanti servi avete. Ma più è alto, più scende l\'umore del popolo: finché è ottimo o buono nessuno si ribella, da normale in giù il popolo può assaltare i granai, tanto più spesso quanto più è scontento. E un popolo scontento lavora male negli opifici.',
      'La macina si paga sul grano che distribuite. Anche lei esce dalle tasche del popolo e pesa sull\'umore, meno del bevere: le due gabelle insieme non possono essere alte. Il grano dato oltre la domanda rende il popolo più tollerante verso le gabelle, ma l\'anno dopo ne vorrà di più.',
      'Il commerzio tassa mercati e opifici. I mercati però rendono secondo la fiducia dei mercanti, che cala se li spremete: con poca fiducia il grano costa di più e si vende a meno, e da normale in giù qualcuno chiude bottega. Con fiducia ottima ne arrivano di nuovi. Vendere grano ai mercanti li rende più tolleranti verso la gabella.',
      'Nelle rendite, il "?" accanto a ogni gabella vi fa spiegare dal camerlengo il pro e il contro. Indovinare le gabelle giuste è un\'arte: qualche rivolta o qualche mercante in fuga è da mettere in conto.',
    ],
    quip: 'Tassare è come mungere: chi tira troppo resta senza latte, e con un calcio negli stinchi!',
    art: taxArt,
  },
  {
    title: 'Usurai e debiti',
    text: [
      'Gli usurai vi fanno credito quanto avete incassato l\'anno prima, ma a fine anno chiedono gli interessi. Negli anni di carestia l\'usura è più alta.',
      'Con il tesoro in debito i granai non si riparano: ogni anno fino a un decimo del grano va a male.',
      'Attenti a non sprofondare: chi chiude l\'anno con 20.000 scudi di debiti o più finisce in ceppi, e per lui la partita è finita.',
      'Ritoccare le gabelle invece non costa nulla: cambiatele quando le cose cambiano.',
    ],
    quip: 'Gli usurai sono come me: sorridenti all\'andata, spietati al ritorno.',
    art: () => frame(`<rect width="320" height="170" fill="#e8dcc0"/>
      <rect x="40" y="96" width="240" height="14" fill="#6b4a2c"/><path d="M56 110 v46 M264 110 v46" stroke="#5a3d26" stroke-width="6"/>
      <g transform="translate(84 96)"><path d="M0 0 l-30 -6 v-26 l30 6z" fill="#f6ecd2" stroke="#8a6b3e"/><path d="M0 0 l30 -6 v-26 l-30 6z" fill="#efe2c2" stroke="#8a6b3e"/>
        ${[0, 1, 2].map(i => `<path d="M-26 ${-24 + i * 6} l22 4 M4 ${-21 + i * 6} l22 -4" stroke="#8a6b3e" stroke-width=".8"/>`).join('')}</g>
      <g transform="translate(200 96)"><path d="M0 0 v-44 M-26 -40 h52" stroke="#5a3d26" stroke-width="2.5"/>
        <g class="a-swing" style="transform-origin:0 -40px"><path d="M-26 -40 l-8 18 h16z M26 -40 l-8 18 h16z" fill="#c99a2e" stroke="#6b4a2c"/>
        ${coin(-26, -26)}${coin(26, -27)}${coin(26, -31)}</g></g>
      ${[0, 1, 2, 3, 4].map(i => coin(130 + i * 9, 90 - (i % 2) * 4)).join('')}
      ${bubble(160, 14, 'Il 10% a fine anno...', 208, 40)}`, 'il banco del camerlengo con il registro e la bilancia'),
  },
  {
    title: 'Costruire e salire di rango',
    text: [
      `Terre, mercati, opifici e piani di palazzo valgono per il rango quanto li pagate: costruire non vi fa perdere terreno. In più, mercati e opifici rendono con la gabella sul commerzio, e ogni piano di palazzo attira da ${palazzoServiMin(!!GAME_OPTIONS.crescitaCerta)} a ${PALAZZO_SERVI[1].toLocaleString('it-IT')} servi nel feudo.`,
      `Superate le soglie di ricchezza e diventerete conte, duca, granduca, principe, nella partita classica solo se avete costruito anche l'opera dell'era che quel titolo richiede (ne parla la pagina seguente); i signori di rango inferiore vi pagheranno un tributo, mai più di una piccola parte della loro rendita. Chi supera ${THRONE_THRESHOLD.toLocaleString('it-IT')} di ricchezza, ha completato il palazzo in tutti i suoi ${MAX_PALAZZO} piani e ha costruito tutte e quattro le opere sale al trono; se nello stesso anno ci riescono in più, vince il più ricco. Nella partita Regno le soglie sono più basse (duca a ${SOGLIE_REGNO[1].toLocaleString('it-IT')}, granduca a ${SOGLIE_REGNO[2].toLocaleString('it-IT')}, principe a ${SOGLIE_REGNO[3].toLocaleString('it-IT')}) e chi supera quella di principe pesca la carta del regno, senza bisogno del palazzo completo né delle opere.`,
    ],
    quip: 'Un giorno racconterò nelle piazze di Genua del vostro trono. Se mi pagate bene, s\'intende!',
    art: () => {
      const sample = createPlayer({ name: 'esempio', gender: 1 }, 3);
      Object.assign(sample, { scudi: 20000, servi: 2200, grano: 15000, acri: 1200, mercato: 6, opificio: 4, palazzo: 9 });
      return `<div class="mini-art">${realmScene(sample, 'un feudo prospero con palazzo, mercati e mulini')}</div>`;
    },
  },
  {
    title: 'La città e le ere',
    text: [
      `Ogni bottega vuole i suoi lavoranti: ${CITTA.addettiMercato} servi per un mercato, ${CITTA.addettiOpificio} per un opificio. E i campi vogliono braccia: senza abbastanza contadini il raccolto resta in parte nei campi. Si costruisce solo con servi liberi, che non servono né alle botteghe né ai campi; se poi i servi calano, le botteghe senza lavoranti chiudono.`,
      'La città costa: ogni anno si paga la manutenzione degli edifici, e servono guardie, acquedotti e fogne, che si prendono una parte della rendita. Più la città è grande, più parte della rendita se ne va nei servizi, ma mai più di un quarto. E a fine anno la gente si sposta: con il popolo contento e un buon raccolto arrivano fino a cento servi, con la fame e il malcontento altrettanti se ne vanno. Crescere conviene, ma non all\'infinito.',
      `Il feudo cresce per ere. In ogni era si possono avere solo tanti mercati e opifici; per passare alla seguente servono le botteghe dell'era, e poi si costruisce la sua opera con scudi e grano: ${OPERE.map(o => o.nome.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1')}. Ogni opera apre botteghe nuove e dà un piccolo vantaggio, e il trono le vuole tutte. Nella partita classica sblocca anche un titolo: senza il mulino non si diventa conti, senza lo scriptorium non si diventa principi; con le espansioni il titolo viene dalla sola ricchezza.`,
    ],
    quip: 'Una città è come una bottega: più è grande, più costa tenerla aperta!',
    art: () => {
      const sample = createPlayer({ name: 'esempio', gender: 1 }, 3);
      Object.assign(sample, { scudi: 40000, servi: 6000, grano: 20000, acri: 1500, mercato: 9, opificio: 7, palazzo: 4 });
      return `<div class="mini-art">${realmScene(sample, 'una città cresciuta, con mercati, opifici e campi')}</div>`;
    },
  },
  {
    title: `Una dinastia fino al ${ANNO_FINE}`,
    text: [
      `Nella schermata iniziale potete scegliere, come obiettivo, la Dinastia: allora il trono non chiude la partita, che dura fino al ${ANNO_FINE}. Il signore invecchia e muore (di malattia, in battaglia, in una rivolta, per una congiura se il popolo è scontento) e regna il primogenito, mentre i fratelli si prendono la loro parte dell'eredità.`,
      'Nel riquadro della casata si combinano le nozze dei figli: con le altre casate (niente tributi fra parenti, e ci si appoggia all\'elezione del re), con Franchi, Longobardi e Bizantini, o con la nobiltà del luogo. La corona d\'Italia si conquista con un voto dei signori, e alla morte del re si vota di nuovo.',
      `Vince la casata più illustre: i titoli di ogni generazione, ${PRESTIGIO_RE} per ogni corona, i matrimoni illustri e la ricchezza dell'ultimo signore. Durante la partita Ser Gualtiero, il notaio di corte, vi spiega ogni regola la prima volta che conta.`,
    ],
    quip: 'Un mercante pensa al prossimo raccolto; un casato pensa ai nipoti dei nipoti.',
    art: familyTree,
  },
  {
    title: 'Mercanti e guerrieri',
    text: [
      'In Dinastia si gioca sempre con Le vie dei mercanti e Spade e Castelli insieme, e ogni casata ha la sua vocazione: la scegliete nella tabella dei signori. A chi la lascia a sorte la dà il gioco, in modo che mercanti e guerrieri siano pari (o quasi, se i signori sono dispari): finché si può, le città sul mare hanno mercanti e le altre guerrieri. I rami cadetti seguono la casa madre.',
      'Tutti piantano vigne, fanno lavorare gli opifici, vendono e comprano dai mercanti di passaggio, alzano mura e torri. Il mercante va in più alla fiera dei forestieri e tenta le imprese mercantili; i suoi soldati sono una milizia, che difende la città dagli assalti, dalle orde e dai briganti ma non la lascia mai: niente marce, assedi né trabucchi, e non supera il 15% della popolazione (un esercito arriva a un quarto). I soldati del guerriero possono anche reprimere le rivolte del popolo: salvano il grano e il tesoro, ma nella piazza cade un soldato ogni dieci e il popolo bastonato si fa più scontento.',
      'Il guerriero arruola un esercito vero, muove guerra, assedia e saccheggia, e gioca le carte di guerra; commercia in piccolo, ma la fiera non fa per lui. Il mercante si arricchisce di più, il guerriero può prendersi quello che il mercante ha accumulato: mura e milizia sono la sua assicurazione.',
      'Da duca in su avete un superiore: il signore in partita appena sopra di voi, il re d\'Italia se c\'è, o il marchese. Ogni tanto vi propone di cambiare vocazione: al mercante con una milizia forte, al guerriero con il magazzino pieno. Accettare cambia la vocazione subito; rifiutare non costa nulla, ma per dieci anni potrà chiedervi aiuto (scudi o soldati), e se glielo negate vi toglierà una parte delle rendite per cinque anni. Anche l\'erede, alla successione, può scegliere l\'altra vocazione. Cambiare costa: il mercante chiude i contratti della fiera e perde metà della fama, e il suo esercito marcia solo dall\'anno dopo; il guerriero richiama gli eserciti, toglie gli assedi, congeda i soldati oltre la milizia e smonta i trabucchi.',
    ],
    quip: 'Io vendo il vino anche a chi porta la spada: purché paghi prima di sguainarla!',
    art: vocazioniArt,
  },
  {
    title: 'L\'anno in sei tempi',
    text: [
      'Ogni anno ciascun signore attraversa sei tempi: la delibera sul grano, l\'imprevisto (se capita), le rendite, i dispendimenti in terre e botteghe, la veduta del reame con quanto avete costruito, e infine la chiusura dell\'anno.',
      'A volte, prima della delibera, l\'araldo vi porta una notizia dal reame.',
      'Nei primi tre anni la sorte è mite: niente peste, alluvioni, incendi o cavallette, solo imprevisti buoni o con una scelta. Imprevisti, notizie del reame e tributi pretesi dalle fazioni non tolgono né danno più di 200 scudi. Le spese che scegliete voi e le imprese temerarie restano intere.',
      'Quando tutti i signori hanno giocato, cala il sipario e il cronista scrive nel libro delle cronache le gesta di ciascuno. Poi la ruota riparte.',
    ],
    quip: 'E ora basta chiacchiere: il mercato apre all\'alba!',
    art: wheelOfYear,
  },
];

export const TUTORIAL_PAGES = PAGES.length;

export function welcomeText(): string {
  return pick([
    'Salve, viandante! Sono Lapo, mercante di Genua: ho venduto stoffe a conti e granaglie a principi. Prima che vi mettiate a governare un feudo... abbisognate de insegnamento?',
    'Ben trovato! Messer Lapo, per servirvi: giro i feudi da trent\'anni e ne ho visti cadere tanti per ignoranza. Abbisognate de insegnamento, prima di cominciare?',
  ]);
}

export function renderWelcome(text: string): string {
  return `<h1>Alto Medioevo</h1>
    <p class="sub">Cronache di un feudo, anno 900 circa.</p>
    <p class="version">versione ${VERSION} del ${versionDateText()}</p>
    <div class="benvenuto">${speechBox(LAPO, text, true)}</div>
    <div class="action-cards two">
      <button class="action-card" data-act="tutorialStart"><span class="card-emblem" aria-hidden="true">📜</span><span class="card-title">Sì, insegnatemi</span><span class="card-sub">${PAGES.length} pagine illustrate</span></button>
      <button class="action-card" data-act="skipTutorial"><span class="card-emblem" aria-hidden="true">⚑</span><span class="card-title">No, conosco il mestiere</span><span class="card-sub">si va subito al feudo</span></button>
    </div>`;
}

export function renderTutorial(page: number, inGame: boolean): string {
  const p = PAGES[page];
  const last = page === PAGES.length - 1;
  return `
  <div class="codex" role="document">
    <div class="codex-head"><span>Libro dell'insegnamento</span><span>pagina ${page + 1} di ${PAGES.length}</span></div>
    <div class="miniature">${p.art()}</div>
    <h2 class="codex-title">${p.title}</h2>
    <div class="codex-text">${p.text.map(t => `<p>${t}</p>`).join('')}</div>
    ${speechBox(LAPO, p.quip)}
    <div class="codex-dots" aria-hidden="true">${PAGES.map((_, i) => `<span class="${i === page ? 'on' : ''}"></span>`).join('')}</div>
    <div class="btns codex-nav">
      ${page > 0 ? '<button data-act="tutPrev">Indietro</button>' : '<span></span>'}
      <button data-act="tutClose" class="ghost">${inGame ? 'Torna al gioco' : 'Salta'}</button>
      <button data-act="${last ? 'tutClose' : 'tutNext'}" class="primary">${last ? (inGame ? 'Torna al gioco' : 'Al feudo!') : 'Pagina seguente'}</button>
    </div>
  </div>`;
}
