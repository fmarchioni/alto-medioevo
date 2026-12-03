/**
 * Stemmi dei borghi vicini (NOMI in src/domain/borghi.ts): armi parlanti, cioè la figura che dice il nome
 * (il ponte per Ponte di Pietra, la torre per Torricella). Stesso scudo e stessi smalti degli stemmi delle città.
 */
import { ARGENTO, AZZURRO, NERO, ORO, ROSSO, scudo, VERDE } from './stemmi';

const BRUNO = '#7a4a22', VIOLA = '#6b2a6e';

// ---------- pezzi comuni (riquadro 100 × 120; sotto, lo scudo si stringe verso la punta)
const campo = (c: string) => `<rect width="100" height="120" fill="${c}"/>`;
/** La terra, dal livello y in giù. */
const terra = (y: number, c = VERDE) => `<rect y="${y}" width="100" height="${120 - y}" fill="${c}"/>`;
/** L'acqua, dal livello y in giù, con un'onda chiara. */
const acqua = (y: number, c = '#1d3f78') => `<path d="M0 ${y} Q12 ${y - 7} 25 ${y} T50 ${y} T75 ${y} T100 ${y} V120 H0 Z" fill="${c}"/>
  <path d="M0 ${y + 11} Q12 ${y + 4} 25 ${y + 11} T50 ${y + 11} T75 ${y + 11} T100 ${y + 11}" fill="none" stroke="${ARGENTO}" stroke-width="3"/>`;
const croce = (x: number, y: number, r: number, c: string, w = 4) => `<path d="M${x} ${y - r} V${y + r * 1.4} M${x - r} ${y} H${x + r}" stroke="${c}" stroke-width="${w}"/>`;
/** Una torre merlata: centro x, dalla cima y alla base b, larga w. */
const torre = (x: number, y: number, b: number, w: number, c: string, porta = NERO) => {
  const l = x - w / 2, m = w / 5;
  return `<path d="M${l} ${b} V${y} h${m} v6 h${m} v-6 h${m} v6 h${m} v-6 h${m} V${b} Z" fill="${c}" stroke="${NERO}" stroke-width="1.5"/>
    <path d="M${x - w / 6} ${b} v-10 a${w / 6} ${w / 6} 0 0 1 ${w / 3} 0 v10 Z" fill="${porta}"/>`;
};
/** Una casa: centro x, colmo del tetto y, base b, larga w. */
const casa = (x: number, y: number, b: number, w: number, muro: string, tetto: string) => `
  <rect x="${x - w / 2}" y="${y + w * 0.4}" width="${w}" height="${b - y - w * 0.4}" fill="${muro}" stroke="${NERO}" stroke-width="1.5"/>
  <path d="M${x - w * 0.62} ${y + w * 0.45} L${x} ${y} L${x + w * 0.62} ${y + w * 0.45} Z" fill="${tetto}" stroke="${NERO}" stroke-width="1.5"/>
  <rect x="${x - w * 0.12}" y="${b - w * 0.36}" width="${w * 0.24}" height="${w * 0.36}" fill="${NERO}"/>`;
const albero = (x: number, y: number, b: number, r: number, c = VERDE) => `<path d="M${x} ${y} V${b}" stroke="${BRUNO}" stroke-width="${r / 2.5}"/>
  <g fill="${c}"><circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x - r * 0.8}" cy="${y + r * 0.6}" r="${r * 0.75}"/><circle cx="${x + r * 0.8}" cy="${y + r * 0.6}" r="${r * 0.75}"/></g>`;
const stella = (x: number, y: number, r: number, c: string) =>
  `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * i) / 5 - Math.PI / 2, k = i % 2 ? r * 0.42 : r; return `${(x + k * Math.cos(a)).toFixed(1)} ${(y + k * Math.sin(a)).toFixed(1)}`; }).join(' L')} Z" fill="${c}"/>`;
const ali = (y: number, c: string) => [1, -1].map(k => `<path transform="translate(50 ${y}) scale(${k} 1)" d="M6 4 C14 -18 28 -22 38 -20 L34 -12 L37 -8 L30 -2 L32 4 L23 7 L22 13 L8 16 Z" fill="${c}"/>`).join('');
const spiga = (x: number) => `<path d="M${x} 100 V44" stroke="${ORO}" stroke-width="3"/><g fill="${ORO}">${[0, 1, 2, 3].map(i => `<ellipse cx="${x - 5}" cy="${42 + i * 10}" rx="3.4" ry="6" transform="rotate(-28 ${x - 5} ${42 + i * 10})"/><ellipse cx="${x + 5}" cy="${42 + i * 10}" rx="3.4" ry="6" transform="rotate(28 ${x + 5} ${42 + i * 10})"/>`).join('')}<ellipse cx="${x}" cy="32" rx="3.4" ry="7"/></g>`;
const riccio = (x: number, y: number) => `<path d="M${x} ${y - 13} C${x + 4} ${y - 8} ${x + 13} ${y - 6} ${x + 12} ${y + 3} C${x + 11} ${y + 10} ${x - 11} ${y + 10} ${x - 12} ${y + 3} C${x - 13} ${y - 6} ${x - 4} ${y - 8} ${x} ${y - 13} Z" fill="${BRUNO}"/>
  <path d="M${x - 11} ${y + 4} Q${x} ${y - 1} ${x + 11} ${y + 4} Q${x} ${y + 12} ${x - 11} ${y + 4}" fill="#d9b47a"/>`;

/** Il campo e le figure di ciascun borgo. */
const BORGHI_CAMPI: Readonly<Record<string, string>> = {
  'Pieve di Sotto': `${campo(AZZURRO)}${terra(86)}${croce(50, 20, 6, ORO, 3)}${casa(50, 28, 88, 40, ARGENTO, ROSSO)}`,
  Villanova: `${campo(ORO)}${terra(88)}${casa(50, 46, 90, 42, ARGENTO, ROSSO)}${stella(50, 28, 13, AZZURRO)}`,
  Montalto: `${campo(AZZURRO)}<path d="M0 112 L24 60 L36 78 L52 30 L68 76 L78 62 L100 108 V120 H0 Z" fill="${VERDE}"/><path d="M43 57 L52 30 L62 58 L55 52 L51 60 L47 52 Z" fill="${ARGENTO}"/>`,
  Casalvecchio: `${campo(ROSSO)}${casa(50, 26, 84, 48, ARGENTO, BRUNO)}<path d="M34 54 l5 8 -4 7 M64 50 l-4 8 5 6" fill="none" stroke="${NERO}" stroke-width="2"/>${terra(84, BRUNO)}`,
  'Borgo San Michele': `${campo(AZZURRO)}${ali(48, ORO)}<path d="M50 14 L55 22 V78 H45 V22 Z" fill="${ARGENTO}" stroke="${NERO}"/><path d="M34 78 H66 M50 80 V98" stroke="${ORO}" stroke-width="6" stroke-linecap="round"/>`,
  Castelnuovo: `${campo(ROSSO)}${torre(28, 32, 84, 22, ORO)}${torre(72, 32, 84, 22, ORO)}${torre(50, 48, 84, 30, ORO, ROSSO)}`,
  Fontanella: `${campo(AZZURRO)}<g fill="none" stroke="${ARGENTO}" stroke-width="3.5"><path d="M50 60 C50 26 30 26 28 58 M50 60 C50 26 70 26 72 58 M50 60 V24"/></g><path d="M20 60 H80 L72 76 H28 Z" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/><path d="M42 76 H58 L62 94 H38 Z" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/>`,
  Rivalta: `${campo(ORO)}${acqua(78)}<path d="M0 40 H46 C56 44 50 58 60 64 C66 70 60 78 66 84 H0 Z" fill="${VERDE}"/>${torre(24, 18, 41, 18, ROSSO)}`,
  Campagnola: `${campo(VERDE)}${[28, 50, 72].map(spiga).join('')}`,
  "Sant'Angelo": `${campo(ROSSO)}${ali(56, ARGENTO)}<circle cx="50" cy="32" r="15" fill="none" stroke="${ORO}" stroke-width="4"/><circle cx="50" cy="34" r="9" fill="#f0c9a0"/><path d="M42 46 H58 L66 92 H34 Z" fill="${ARGENTO}" stroke="${ORO}" stroke-width="2"/>`,
  Pratovecchio: `${campo(ARGENTO)}${terra(82)}${albero(50, 38, 86, 20, '#4f7a2c')}`,
  Valdiporto: `${campo(AZZURRO)}<path d="M50 18 V72" stroke="${ORO}" stroke-width="4"/><path d="M54 22 Q84 42 54 60 Z" fill="${ARGENTO}"/><path d="M46 28 Q24 44 46 60 Z" fill="${ARGENTO}"/><path d="M18 66 H82 Q76 84 64 86 H36 Q24 84 18 66 Z" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/>${acqua(88)}`,
  'Colle Alto': `${campo(ORO)}<path d="M0 112 Q50 10 100 112 V120 H0 Z" fill="${VERDE}"/>${croce(50, 34, 10, ROSSO, 6)}`,
  'Ponte di Pietra': `${campo(AZZURRO)}${acqua(80)}<path d="M0 62 Q50 28 100 62 V88 H88 A13 15 0 0 0 62 88 H38 A13 15 0 0 0 12 88 H0 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"/><path d="M0 70 Q50 37 100 70" fill="none" stroke="#9a9284" stroke-width="2"/>`,
  Casale: `${campo(VERDE)}${casa(40, 34, 86, 40, ORO, ROSSO)}<path d="M62 86 Q62 58 74 54 Q86 58 86 86 Z" fill="${ORO}" stroke="${BRUNO}" stroke-width="1.5"/>${terra(86, BRUNO)}`,
  'San Vito': `${campo(ROSSO)}<path d="M50 102 Q42 60 56 18" fill="none" stroke="${ORO}" stroke-width="4"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${49 + i * 0.8} ${84 - i * 11} q-18 -4 -22 -20 q16 2 22 14 M${49 + i * 0.8} ${84 - i * 11} q18 -4 24 -20 q-18 2 -24 14" fill="${ORO}"/>`).join('')}`,
  Torricella: `${campo(ARGENTO)}${terra(88)}${torre(50, 24, 90, 34, ROSSO)}<rect x="47" y="46" width="6" height="12" fill="${NERO}"/>`,
  'Vigna Vecchia': `${campo(ORO)}<path d="M50 14 V36" stroke="${BRUNO}" stroke-width="5"/><path d="M50 28 C36 10 20 18 18 34 C30 30 34 42 50 34 C66 42 70 30 82 34 C80 18 64 10 50 28 Z" fill="${VERDE}"/><g fill="${VIOLA}">${[[34, 46], [50, 46], [66, 46], [42, 59], [58, 59], [50, 72], [34, 59], [66, 59], [42, 72], [58, 72], [50, 85]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8"/>`).join('')}</g>`,
  'Molino del Rio': `${campo(ROSSO)}<g stroke="${ORO}" fill="none"><circle cx="50" cy="50" r="27" stroke-width="6"/><path d="M50 18 V82 M18 50 H82 M27 27 L73 73 M73 27 L27 73" stroke-width="5"/></g><circle cx="50" cy="50" r="6" fill="${NERO}"/>${acqua(86)}`,
  Selvapiana: `${campo(ARGENTO)}${terra(86)}${[[24, 40], [76, 40], [50, 22]].map(([x, y]) => `<path d="M${x} 88 V${y + 30}" stroke="${BRUNO}" stroke-width="5"/><path d="M${x} ${y} L${x + 15} ${y + 40} H${x - 15} Z" fill="#2f5b2c"/>`).join('')}`,
  'Borgo dei Frati': `${campo('#4a3524')}${croce(50, 30, 13, ORO, 6)}<path d="M50 66 C40 58 26 58 18 62 V92 C28 88 40 88 50 96 C60 88 72 88 82 92 V62 C74 58 60 58 50 66 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"/><path d="M50 66 V95 M26 70 h16 M26 78 h16 M58 70 h16 M58 78 h16" stroke="${NERO}" stroke-width="2"/>`,
  Acquaviva: `${campo(ARGENTO)}${acqua(64, AZZURRO)}<path d="M20 44 C34 26 56 26 68 42 L82 30 V58 L68 46 C56 62 34 62 20 44 Z" fill="${AZZURRO}"/><circle cx="33" cy="42" r="3" fill="${ARGENTO}"/>`,
  'San Lorenzo': `${campo(ROSSO)}<g stroke="${ORO}" fill="none" stroke-width="5"><rect x="26" y="18" width="48" height="52"/><path d="M38 18 V70 M50 18 V70 M62 18 V70 M50 70 V102"/></g>`,
  'Poggio Rosso': `${campo(ARGENTO)}<circle cx="66" cy="34" r="12" fill="${ORO}"/><path d="M0 92 Q40 24 100 92 V120 H0 Z" fill="${ROSSO}"/>`,
  Castagneto: `${campo(ORO)}<g transform="translate(0 2)"><path d="M50 18 C36 24 34 34 50 44 C66 34 64 24 50 18" fill="${VERDE}"/>${riccio(30, 58)}${riccio(70, 58)}${riccio(50, 84)}</g>`,
  Canneto: `${campo(ORO)}${[30, 50, 70].map((x, i) => `<path d="M${x} 92 V${i === 1 ? 20 : 32}" stroke="${VERDE}" stroke-width="4"/><path d="M${x} 78 q12 -10 13 -28" fill="none" stroke="${VERDE}" stroke-width="4"/><rect x="${x - 5}" y="${i === 1 ? 24 : 36}" width="10" height="24" rx="5" fill="${BRUNO}"/>`).join('')}${acqua(86, AZZURRO)}`,
  Roccabruna: `${campo(ARGENTO)}${torre(50, 18, 58, 26, ROSSO)}<path d="M8 120 L18 78 L32 70 L36 56 H64 L70 68 L84 76 L92 120 Z" fill="${BRUNO}"/><path d="M36 56 L46 78 L40 100 M64 56 L58 74 L68 92" fill="none" stroke="#54310f" stroke-width="2.5"/>`,
};

/** Lo stemma di un borgo; `attrs` serve a metterlo dentro un altro SVG (x, y, width, height). */
export function stemmaBorgo(nome: string, attrs = ''): string {
  const i = Object.keys(BORGHI_CAMPI).indexOf(nome);
  return scudo(`borgo-${i}`, BORGHI_CAMPI[nome] ?? campo(VERDE), nome, attrs);
}

/** Per i test: ogni borgo ha il suo stemma. */
export const haStemma = (nome: string) => nome in BORGHI_CAMPI;
