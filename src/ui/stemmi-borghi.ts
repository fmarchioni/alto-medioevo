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

/** Il campo e le figure di ciascun borgo: prima i nomi di fantasia (le partite salvate prima del 2026-12-22), poi quelli veri. */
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
  // i borghi coi nomi veri (dal 2026-12-22): armi parlanti anche qui, o la cosa per cui il luogo è noto
  Collegno: `${campo(AZZURRO)}<path d="M0 120 V98 Q50 52 100 98 V120 Z" fill="${VERDE}"/>${albero(50, 36, 78, 15, '#4f7a2c')}`,
  Testona: `${campo(ROSSO)}<path d="M28 88 V50 C28 18 72 18 72 50 V88 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="2"/><path d="M34 48 H66 V55 H54 V78 H46 V55 H34 Z" fill="${NERO}"/>`,
  Rivoli: `${campo(ORO)}${acqua(80)}<path d="M0 82 Q50 56 100 82 Z" fill="${VERDE}"/>${torre(50, 26, 74, 30, ROSSO)}`,
  Vimercate: `${campo(VERDE)}<g stroke="${ORO}" fill="none"><path d="M50 18 V90 M36 90 H64 M22 34 H78" stroke-width="4"/><path d="M22 34 L12 60 M22 34 L32 60 M78 34 L68 60 M78 34 L88 60" stroke-width="2"/></g><path d="M10 60 Q22 74 34 60 Z M66 60 Q78 74 90 60 Z" fill="${ORO}"/>`,
  Castelseprio: `${campo(ROSSO)}${terra(90)}<rect x="24" y="50" width="52" height="40" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"/>${torre(24, 30, 90, 20, ARGENTO)}${torre(76, 30, 90, 20, ARGENTO)}<path d="M44 90 v-16 a6 6 0 0 1 12 0 v16 Z" fill="${NERO}"/>`,
  Monza: `${campo(AZZURRO)}<path d="M22 78 V44 L34 58 L42 36 L50 54 L58 36 L66 58 L78 44 V78 Z" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/><rect x="22" y="70" width="56" height="10" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/>${[32, 50, 68].map(x => `<circle cx="${x}" cy="75" r="3" fill="${ROSSO}"/>`).join('')}`,
  Soave: `${campo(ORO)}<path d="M50 14 V32" stroke="${BRUNO}" stroke-width="4"/><path d="M52 26 C64 14 78 20 80 30 C68 28 62 34 52 30 Z" fill="${VERDE}"/><g fill="${VIOLA}">${[[38, 42], [50, 42], [62, 42], [44, 54], [56, 54], [50, 66], [38, 54], [62, 54], [44, 66], [56, 66], [50, 78]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5"/>`).join('')}</g>`,
  Legnago: `${campo(ARGENTO)}${terra(86)}${albero(30, 40, 88, 13, '#4f7a2c')}${albero(70, 40, 88, 13, '#4f7a2c')}<rect x="22" y="72" width="56" height="12" rx="6" fill="${BRUNO}" stroke="${NERO}" stroke-width="1.5"/><circle cx="72" cy="78" r="4" fill="#d9b47a"/>`,
  Peschiera: `${campo(AZZURRO)}${acqua(88)}<g fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"><path d="M20 40 C34 24 56 24 68 38 L82 26 V52 L68 42 C56 56 34 56 20 40 Z"/><path d="M80 70 C66 54 44 54 32 68 L18 56 V82 L32 72 C44 86 66 86 80 70 Z"/></g><circle cx="31" cy="39" r="2.5" fill="${NERO}"/><circle cx="69" cy="69" r="2.5" fill="${NERO}"/>`,
  Cervia: `${campo(VERDE)}<g stroke="${ORO}" stroke-width="5" fill="none" stroke-linecap="round"><path d="M44 92 C40 70 30 56 22 26 M34 64 L14 56 M28 46 L12 34 M56 92 C60 70 70 56 78 26 M66 64 L86 56 M72 46 L88 34"/></g>`,
  'Forlì': `${campo(ROSSO)}<path d="M42 14 H58 V44 H88 V60 H58 V104 H42 V60 H12 V44 H42 Z" fill="${ARGENTO}"/>`,
  Faenza: `${campo(AZZURRO)}<path d="M40 20 H60 V28 C60 34 76 42 76 62 C76 84 62 94 50 94 C38 94 24 84 24 62 C24 42 40 34 40 28 Z" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/><path d="M27 58 H73 M28 70 H72" stroke="${AZZURRO}" stroke-width="4"/><path d="M38 64 l4 -4 4 4 4 -4 4 4 4 -4 4 4" fill="none" stroke="${ROSSO}" stroke-width="2"/>`,
  Marino: `${campo(AZZURRO)}<g stroke="${ARGENTO}" stroke-width="6" fill="none" stroke-linecap="round"><circle cx="50" cy="22" r="7"/><path d="M50 29 V94 M34 42 H66 M22 70 Q26 94 50 94 Q74 94 78 70"/></g><path d="M14 76 L22 64 L30 76 Z M70 76 L78 64 L86 76 Z" fill="${ARGENTO}"/>`,
  Albano: `${campo(AZZURRO)}<circle cx="50" cy="64" r="17" fill="${ORO}"/>${Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 + i / 8); return `<path d="M${(50 + Math.cos(a) * 23).toFixed(1)} ${(64 + Math.sin(a) * 23).toFixed(1)} L${(50 + Math.cos(a) * 33).toFixed(1)} ${(64 + Math.sin(a) * 33).toFixed(1)}" stroke="${ORO}" stroke-width="4"/>`; }).join('')}<path d="M0 120 V68 Q50 56 100 68 V120 Z" fill="${VERDE}"/><ellipse cx="50" cy="86" rx="24" ry="8" fill="${ARGENTO}"/>`,
  Tuscolo: `${campo(ORO)}${ali(52, NERO)}<ellipse cx="50" cy="60" rx="9" ry="18" fill="${NERO}"/><circle cx="50" cy="36" r="7" fill="${NERO}"/><path d="M56 34 L65 37 L56 40 Z" fill="${ROSSO}"/><path d="M44 76 L36 94 M56 76 L64 94" stroke="${NERO}" stroke-width="4"/>`,
  Montesarchio: `${campo(AZZURRO)}<path d="M0 112 L30 66 L50 44 L72 68 L100 104 V120 H0 Z" fill="${VERDE}"/><path d="M26 38 Q50 6 74 38" fill="none" stroke="${ORO}" stroke-width="5"/><path d="M26 38 H74" stroke="${ARGENTO}" stroke-width="1.5"/><path d="M50 46 V12 M44 18 L50 10 L56 18" fill="none" stroke="${ARGENTO}" stroke-width="3"/>`,
  "Sant'Agata de' Goti": `${campo(ROSSO)}<path d="M47 18 H53 V76 H47 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"/><path d="M50 10 L53 18 H47 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1"/><rect x="32" y="76" width="36" height="6" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/><rect x="47" y="82" width="6" height="13" fill="${BRUNO}"/><circle cx="50" cy="98" r="4.5" fill="${ORO}"/>${stella(26, 34, 8, ORO)}${stella(74, 34, 8, ORO)}`,
  Avellino: `${campo(ORO)}${terra(88)}${albero(50, 40, 90, 20, VERDE)}${[[40, 40], [58, 34], [52, 52], [34, 54], [66, 50]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="${BRUNO}"/>`).join('')}`,
  Acerra: `${campo(ARGENTO)}<path d="M50 16 L56 32 L66 26 L64 42 L80 38 L74 52 L84 58 L64 66 L66 76 L52 70 L52 96 H48 L48 70 L34 76 L36 66 L16 58 L26 52 L20 38 L36 42 L34 26 L44 32 Z" fill="${ROSSO}" stroke="${NERO}" stroke-width="1.2"/>`,
  Nola: `${campo(AZZURRO)}<path d="M50 20 C38 20 34 32 34 48 C34 64 30 72 22 80 H78 C70 72 66 64 66 48 C66 32 62 20 50 20 Z" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/><rect x="46" y="13" width="8" height="8" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/><circle cx="50" cy="86" r="6" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/>`,
  Pozzuoli: `${campo(ROSSO)}<path d="M28 20 V58 M72 20 V58 M24 22 H76" stroke="${BRUNO}" stroke-width="5"/><path d="M50 22 V40" stroke="${NERO}" stroke-width="1.5"/><path d="M43 40 H57 L55 52 H45 Z" fill="${BRUNO}" stroke="${NERO}" stroke-width="1.5"/><rect x="20" y="58" width="60" height="34" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"/><path d="M20 69 H80 M20 80 H80 M40 58 V69 M60 58 V69 M30 69 V80 M50 69 V80 M70 69 V80 M40 80 V92 M60 80 V92" stroke="${NERO}" stroke-width="1.2"/>`,
  Modugno: `${campo(ARGENTO)}<path d="M50 56 V98" stroke="${VERDE}" stroke-width="4"/><path d="M50 82 Q36 70 28 78 Q38 90 50 84 Z" fill="${VERDE}"/>${[0, 1, 2, 3, 4].map(i => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return `<circle cx="${(50 + Math.cos(a) * 12).toFixed(1)}" cy="${(42 + Math.sin(a) * 12).toFixed(1)}" r="11" fill="${ROSSO}"/>`; }).join('')}<circle cx="50" cy="42" r="7" fill="${ORO}"/>`,
  Giovinazzo: `${campo(AZZURRO)}${acqua(84)}<path d="M18 70 H82 L72 84 H28 Z" fill="${BRUNO}" stroke="${NERO}" stroke-width="1.5"/><path d="M50 70 V18" stroke="${BRUNO}" stroke-width="3"/><path d="M52 24 Q74 42 52 64 Z M48 28 Q32 44 48 62 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1"/><path d="M50 18 L62 21 L50 25 Z" fill="${ROSSO}"/>`,
  Bitonto: `${campo(ORO)}${terra(88)}<path d="M50 90 C47 76 56 66 50 50 M50 72 C42 64 36 62 32 52" stroke="${BRUNO}" stroke-width="5" fill="none"/><g fill="#6f8a4a">${[[50, 38, 24, 14], [28, 48, 14, 9], [72, 46, 14, 9]].map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`).join('')}</g>${[[42, 36], [58, 40], [30, 48], [70, 44]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.5" ry="3.5" fill="${NERO}"/>`).join('')}`,
  Carini: `${campo(AZZURRO)}${acqua(92)}<path d="M8 120 L16 84 L30 74 L36 62 H70 L76 72 L90 84 L96 120 Z" fill="${BRUNO}"/>${torre(40, 30, 64, 22, ARGENTO)}${torre(62, 22, 64, 18, ARGENTO)}`,
  'Cefalù': `${campo(AZZURRO)}<path d="M0 84 L18 66 L30 36 L46 28 L58 42 L66 62 L84 78 L100 84 V120 H0 Z" fill="${BRUNO}"/>${acqua(86)}<path d="M30 100 C40 92 52 92 60 100 L70 94 V108 L60 102 C52 110 40 110 30 100 Z" fill="${ARGENTO}"/>`,
  Corleone: `${campo(ARGENTO)}<path d="M50 98 C20 76 16 58 22 48 C30 36 46 40 50 52 C54 40 70 36 78 48 C84 58 80 76 50 98 Z" fill="${ROSSO}" stroke="${NERO}" stroke-width="1.5"/><path d="M34 34 V18 L42 26 L50 14 L58 26 L66 18 V34 Z" fill="${ORO}" stroke="${NERO}" stroke-width="1.5"/>`,
};

/** Lo stemma di un borgo; `attrs` serve a metterlo dentro un altro SVG (x, y, width, height). */
export function stemmaBorgo(nome: string, attrs = ''): string {
  const i = Object.keys(BORGHI_CAMPI).indexOf(nome);
  return scudo(`borgo-${i}`, BORGHI_CAMPI[nome] ?? campo(VERDE), nome, attrs);
}

/** Per i test: ogni borgo ha il suo stemma. */
export const haStemma = (nome: string) => nome in BORGHI_CAMPI;
