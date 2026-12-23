/**
 * Stemmi delle città vicine del cerchio (VICINE_DATI in src/domain/vicine.ts): le armi storiche delle città, semplificate
 * (la croce rossa di Pavia, Vicenza e Mantova, la croce d'oro di Messina, l'aquila di Trento, la falce di Trapani, la croce di
 * Amalfi), e dove le armi vere sono troppo complicate una figura che dice la città (il passo per Susa, l'anguilla per Comacchio).
 * Stesso scudo e stessi smalti degli altri stemmi.
 */
import { ARGENTO, AZZURRO, NERO, ORO, ROSSO, scudo, VERDE } from './stemmi';

const BRUNO = '#7a4a22';
const campo = (c: string) => `<rect width="100" height="120" fill="${c}"/>`;
/** Spaccato (metà sopra e metà sotto) e partito (metà a sinistra e metà a destra). */
const spaccato = (a: string, b: string) => `${campo(a)}<rect y="60" width="100" height="60" fill="${b}"/>`;
const partito = (a: string, b: string) => `${campo(a)}<rect x="50" width="50" height="120" fill="${b}"/>`;
/** La croce piena, da bordo a bordo. */
const crocePiena = (c: string, w = 18) => `<rect x="${50 - w / 2}" width="${w}" height="120" fill="${c}"/><rect y="${48 - w / 2}" width="100" height="${w}" fill="${c}"/>`;
const acqua = (y: number, c = '#1d3f78') => `<path d="M0 ${y} Q12 ${y - 7} 25 ${y} T50 ${y} T75 ${y} T100 ${y} V120 H0 Z" fill="${c}"/>
  <path d="M0 ${y + 11} Q12 ${y + 4} 25 ${y + 11} T50 ${y + 11} T75 ${y + 11} T100 ${y + 11}" fill="none" stroke="${ARGENTO}" stroke-width="3"/>`;
const torre = (x: number, y: number, b: number, w: number, c: string) => {
  const l = x - w / 2, m = w / 5;
  return `<path d="M${l} ${b} V${y} h${m} v6 h${m} v-6 h${m} v6 h${m} v-6 h${m} V${b} Z" fill="${c}" stroke="${NERO}" stroke-width="1.5"/>
    <path d="M${x - w / 6} ${b} v-10 a${w / 6} ${w / 6} 0 0 1 ${w / 3} 0 v10 Z" fill="${NERO}"/>`;
};
const stella = (x: number, y: number, r: number, c: string) =>
  `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * i) / 5 - Math.PI / 2, k = i % 2 ? r * 0.42 : r; return `${(x + k * Math.cos(a)).toFixed(1)} ${(y + k * Math.sin(a)).toFixed(1)}`; }).join(' L')} Z" fill="${c}"/>`;
/** L'aquila spiegata, nera o d'oro. */
const aquila = (c: string, y = 52) => `<g fill="${c}" stroke="${NERO}" stroke-width="1.2">
  <path d="M50 ${y - 26} C56 ${y - 26} 58 ${y - 18} 55 ${y - 12} L58 ${y + 14} L66 ${y + 30} L56 ${y + 24} L50 ${y + 34} L44 ${y + 24} L34 ${y + 30} L42 ${y + 14} L45 ${y - 12} C42 ${y - 18} 44 ${y - 26} 50 ${y - 26} Z"/>
  <path d="M46 ${y - 6} C34 ${y - 20} 18 ${y - 22} 10 ${y - 14} L16 ${y - 6} L10 ${y} L20 ${y + 4} L14 ${y + 10} L28 ${y + 12} L46 ${y + 8} Z"/>
  <path d="M54 ${y - 6} C66 ${y - 20} 82 ${y - 22} 90 ${y - 14} L84 ${y - 6} L90 ${y} L80 ${y + 4} L86 ${y + 10} L72 ${y + 12} L54 ${y + 8} Z"/></g>
  <circle cx="52" cy="${y - 20}" r="1.6" fill="${c === NERO ? ROSSO : NERO}"/>`;
/** Il leone rampante, stilizzato. */
const leone = (c: string) => `<path d="M38 96 L42 74 C30 70 28 56 34 46 C30 40 32 30 40 28 C44 20 56 20 60 28 C66 30 68 38 64 44 C72 50 74 62 66 70 L70 96 L60 96 L58 80 L48 80 L48 96 Z M64 70 C76 66 82 76 78 88" fill="${c}" stroke="${NERO}" stroke-width="1.5"/><circle cx="52" cy="34" r="2" fill="${NERO}"/>`;
/** Il cavallo impennato (l'Irpinia). */
const cavallo = (c: string) => `<path d="M30 98 L36 74 C28 66 30 54 38 48 L34 34 L42 40 C46 28 60 24 70 30 L74 40 L66 42 C70 50 70 60 64 66 L72 82 L64 86 L58 72 L48 74 L46 98 Z M38 48 C30 46 24 52 22 60" fill="${c}" stroke="${NERO}" stroke-width="1.5"/><circle cx="62" cy="34" r="2" fill="${NERO}"/>`;
/** Le colonne (Brindisi, Terracina). */
const colonne = (xs: number[], y: number, b: number, c: string) => xs.map(x => `<rect x="${x - 5}" y="${y}" width="10" height="${b - y}" fill="${c}" stroke="${NERO}" stroke-width="1.5"/><rect x="${x - 8}" y="${y - 6}" width="16" height="6" fill="${c}" stroke="${NERO}" stroke-width="1.5"/><rect x="${x - 8}" y="${b}" width="16" height="5" fill="${c}" stroke="${NERO}" stroke-width="1.5"/>`).join('');

const CITTA_CAMPI: Readonly<Record<string, string>> = {
  // Torino
  Susa: `${campo(AZZURRO)}<path d="M0 90 L24 46 L38 64 L56 30 L76 62 L86 50 L100 70 V120 H0 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"/><path d="M50 120 L54 64" stroke="${BRUNO}" stroke-width="4" stroke-dasharray="6 4"/>`,
  Ivrea: `${spaccato(ROSSO, ARGENTO)}${torre(50, 34, 86, 34, ORO)}`,
  Asti: `${campo(ROSSO)}${crocePiena(ARGENTO)}`,
  // Milano
  Pavia: `${campo(ARGENTO)}${crocePiena(ROSSO)}`,
  Como: `${campo(ROSSO)}${crocePiena(ARGENTO, 14)}${stella(25, 24, 8, ORO)}`,
  Bergamo: `${partito(ORO, ROSSO)}`,
  // Verona
  Mantova: `${campo(ARGENTO)}${crocePiena(ROSSO, 14)}${[[25, 24], [75, 24], [25, 82], [75, 82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${NERO}"/>`).join('')}`,
  Trento: `${campo(ARGENTO)}${aquila(NERO)}`,
  Vicenza: `${campo(ARGENTO)}${crocePiena(ROSSO, 16)}<rect x="8" y="8" width="84" height="104" fill="none" stroke="${ROSSO}" stroke-width="4"/>`,
  // Ravenna
  Comacchio: `${campo(AZZURRO)}${acqua(80)}<path d="M14 52 C28 36 42 64 56 48 C68 34 80 50 90 42 L92 48 C80 58 68 44 58 56 C44 72 28 46 16 58 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"/>`,
  Rimini: `${partito(ROSSO, AZZURRO)}<path d="M0 0 L100 120" stroke="${ARGENTO}" stroke-width="14"/>`,
  Bologna: `${campo(ARGENTO)}<rect x="50" width="50" height="60" fill="${AZZURRO}"/><rect y="60" width="50" height="60" fill="${AZZURRO}"/><path d="M25 0 V60 M0 30 H50 M75 60 V120 M50 90 H100" stroke="${ROSSO}" stroke-width="10"/>`,
  // Roma
  Viterbo: `${campo(ROSSO)}<path d="M80 100 V40" stroke="${BRUNO}" stroke-width="4"/>${[0, 1, 2, 3].map(k => `<path d="M80 40 Q${66 + k * 9} ${28 + (k % 2) * 4} ${62 + k * 12} ${46 - (k % 2) * 6}" fill="none" stroke="${VERDE}" stroke-width="5"/>`).join('')}<g transform="translate(-12 4) scale(.95)">${leone(ORO)}</g>`,
  Terracina: `${campo(AZZURRO)}${acqua(92)}${colonne([28, 50, 72], 40, 86, ARGENTO)}<path d="M16 34 H84 L50 18 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"/>`,
  Spoleto: `${campo(ROSSO)}${torre(50, 26, 94, 50, ARGENTO)}`,
  // Benevento
  Salerno: `${partito(ROSSO, ARGENTO)}${stella(50, 40, 18, ORO)}`,
  Conza: `${campo(ROSSO)}${cavallo(ARGENTO)}`,
  Lucera: `${campo(AZZURRO)}${leone(ORO)}`,
  // Napoli
  Capua: `${spaccato(ORO, ROSSO)}${aquila(NERO, 50)}`,
  Amalfi: `${campo(AZZURRO)}<path d="M50 14 L58 34 L50 30 L42 34 Z M50 98 L58 78 L50 82 L42 78 Z M10 56 L30 48 L26 56 L30 64 Z M90 56 L70 48 L74 56 L70 64 Z" fill="${ARGENTO}"/><rect x="44" y="30" width="12" height="52" fill="${ARGENTO}"/><rect x="26" y="50" width="48" height="12" fill="${ARGENTO}"/>`,
  Gaeta: `${campo(AZZURRO)}${acqua(92)}${torre(50, 30, 90, 40, ORO)}`,
  // Bari
  Trani: `${campo(AZZURRO)}${torre(50, 22, 96, 32, ARGENTO)}${stella(20, 24, 8, ORO)}${stella(80, 24, 8, ORO)}`,
  Brindisi: `${campo(AZZURRO)}${colonne([32, 68], 36, 92, ARGENTO)}<path d="M50 30 C42 22 40 12 44 6 M50 30 C58 22 60 12 56 6" stroke="${ORO}" stroke-width="3" fill="none"/>`,
  Otranto: `${campo(ROSSO)}${acqua(88)}${torre(36, 40, 88, 26, ARGENTO)}${torre(64, 32, 88, 26, ARGENTO)}`,
  // Palermo
  Trapani: `${campo(AZZURRO)}${acqua(94)}<path d="M28 82 C18 56 32 26 62 22 C78 20 86 30 84 36 C70 30 46 36 42 60 C40 70 42 78 46 84 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.5"/><path d="M44 84 L36 100" stroke="${BRUNO}" stroke-width="6"/>`,
  'Mazara del Vallo': `${campo(AZZURRO)}${acqua(84)}<path d="M22 70 H78 L70 82 H30 Z" fill="${BRUNO}" stroke="${NERO}" stroke-width="1.5"/><path d="M50 70 V24" stroke="${BRUNO}" stroke-width="3"/><path d="M52 26 L76 62 H52 Z" fill="${ARGENTO}" stroke="${NERO}" stroke-width="1.2"/>`,
  Messina: `${campo(ROSSO)}${crocePiena(ORO, 16)}`,
};

/** Lo stemma di una città vicina; `attrs` serve a metterlo dentro un altro SVG. */
export function stemmaVicina(nome: string, attrs = ''): string {
  const i = Object.keys(CITTA_CAMPI).indexOf(nome);
  return scudo(`vicina-${i}`, CITTA_CAMPI[nome] ?? campo(VERDE), nome, attrs);
}

/** Per i test: ogni città vicina ha il suo stemma. */
export const haStemmaVicina = (nome: string) => nome in CITTA_CAMPI;
