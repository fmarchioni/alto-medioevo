// Chi è chi: l'aspetto delle unità di Alto Medioevo, coi nomi degli atlanti di src/battaglia/aoe.json. Interpretazione libera,
// disegni inventati. SQUADRA è il colore che il gioco cambia: il feudo, o la fazione.
import { SQUADRA, per, type Materia, type V } from './render.ts';
import { CUOIO, FERRO, LINO, ORO, OTTONE, PANNA, maglia, pelo, rgb, squame, stoffa, tunica, type Stile } from './mattoni.ts';

export const UOMINI = ['fante', 'arciere', 'milizia', 'cav-huszar', 'cav-arciere', 'cav-cavaliere', 'cav-catafratto', 'cav-cammello', 'fante-huskarl', 'fante-variago', 'fante-lanciere', 'brig-fante', 'brig-mazza', 'brig-arciere', 're'] as const;
export type UnitaId = (typeof UOMINI)[number];

const CHIARA = rgb('#e0a882'), OLIVA = rgb('#b97f56'), BRUNA = rgb('#9a6540'), STEPPA = rgb('#c68e5e');
const NERO = rgb('#241a16'), BIONDO = rgb('#c99a4a'), CASTANO = rgb('#5c3c22'), ROSSICCIO = rgb('#96482a');
const trapunta = (c: V): Materia => ({ colore: c, trama: (x, y, z, b) => per(b, Math.abs((Math.atan2(z, x) * 4) % 1) < 0.18 || Math.abs((y * 3) % 1) < 0.14 ? 0.72 : 1) });
const ricamo = (c: V, filo: V): Materia => ({ colore: c, trama: (x, y, z, b) => { const a = Math.atan2(z, x); return Math.abs(a) < 0.16 ? filo : Math.sin(a * 6) * Math.sin(y * 10) > 0.72 ? filo : per(b, 0.94 + 0.08 * Math.cos(a * 8)); } });
/** Roba da poveri: tinta spenta, con le toppe. */
const toppe = (c: V, t: V): Materia => ({ colore: c, trama: (x, y, z, b) => { const a = Math.atan2(z, x); return (Math.abs(a - 0.9) < 0.3 && Math.abs(y + 0.2) < 0.24) || (Math.abs(a + 1.8) < 0.35 && Math.abs(y - 0.4) < 0.2) ? t : per(b, 0.86 + 0.14 * Math.cos(a * 7)); } });

const retro = (z: number): V => per(rgb('#9a7142'), Math.floor(z * 6) & 1 ? 1 : 0.86);
type Scudo = NonNullable<Stile['scudo']>;
const scudo = (campo: V, bordo: V, segno: (r: number, a: number, y: number, z: number) => V | null): Materia => ({ colore: campo, lucido: 0.12, trama: (x, y, z, b) => {
  if (x < 0) return Math.abs(y) < 0.07 ? rgb('#4a2e1a') : retro(z);
  const r = Math.hypot(y, z);
  return r > 0.88 ? bordo : segno(r, Math.atan2(y, z), y, z) ?? b;
} });
const tondo = (r: number, m: Materia, umbone: Materia = FERRO): Scudo => ({ largo: r, alto: r, m, umbone });
/** Scudo a mandorla: tondo in alto, a punta in basso. */
const largoMandorla = (y: number) => (y > 0 ? 1 : 1 + 0.94 * y);
const mandorla = (campo: V, segno: (y: number, z: number) => V | null): Scudo => ({ largo: 0.29, alto: 0.56, umbone: OTTONE, taglio: (_x, y, z) => Math.abs(z) < largoMandorla(y), m: { colore: campo, lucido: 0.12, trama: (x, y, z, b) => (x < 0 ? retro(z) : Math.hypot(y, z) > 0.88 || Math.abs(z) > largoMandorla(y) - 0.13 ? PANNA : segno(y, z) ?? b) } });

const cav = (manto: string, crine: string, balza = false, barda?: Materia) => ({ manto: rgb(manto), crine: rgb(crine), balza, barda });
const LANA = stoffa(rgb('#6b5a42')), GRIGIA = rgb('#77705f');
const base = { pelle: CHIARA, capelli: CASTANO, taglio: 'corti', barba: 'corta', gambe: LANA, colore: SQUADRA } as const;

const STILI: Record<UnitaId, Stile> = {
  // I soldati del feudo: usbergo ed elmo col nasale, scudo a mandorla crociato.
  fante: { ...base, orlo: PANNA, petto: maglia, manica: stoffa(SQUADRA), capo: 'nasale', elmo: FERRO, camaglio: true, scudo: mandorla(SQUADRA, (y, z) => (Math.abs(z) < 0.13 || Math.abs(y - 0.3) < 0.09 ? PANNA : null)), arma: 'spatha' },
  arciere: { ...base, orlo: rgb('#4a3220'), petto: trapunta(rgb('#a98a58')), manica: stoffa(rgb('#a98a58')), capo: 'cappuccio', elmo: stoffa(SQUADRA), arma: 'arco', faretra: true },
  // I servi armati: cappello di paglia, camicia, forca.
  milizia: { ...base, capelli: rgb('#8a5a30'), orlo: rgb('#7d6a48'), petto: tunica(rgb('#cdbb92'), rgb('#a08c62')), manica: stoffa(rgb('#cdbb92')), gambe: stoffa(SQUADRA), polpacci: stoffa(SQUADRA), piedi: CUOIO, calzoni: true, collo: stoffa(SQUADRA), capo: 'paglia', elmo: { colore: rgb('#d8b460') }, arma: 'forca' },
  // Ungari: berretto di pelliccia, baffi, sciabola; e i loro arcieri a cavallo.
  'cav-huszar': { ...base, pelle: STEPPA, capelli: NERO, taglio: 'lunghi', barba: 'baffi', orlo: ORO, petto: ricamo(SQUADRA, ORO), collo: pelo(rgb('#7a5a3c')), polpacci: CUOIO, capo: 'pelliccia', elmo: pelo(rgb('#5e4028')), scudo: tondo(0.26, scudo(SQUADRA, ORO, (r) => (r > 0.42 && r < 0.6 ? ORO : null)), OTTONE), arma: 'spatha', monta: 'cavallo', cavallo: cav('#9a6638', '#33211a', true) },
  'cav-arciere': { ...base, pelle: STEPPA, capelli: NERO, taglio: 'lunghi', barba: 'baffi', orlo: rgb('#e0c078'), petto: trapunta(SQUADRA), manica: stoffa(rgb('#8a6a44')), polpacci: CUOIO, capo: 'pelliccia', elmo: pelo(rgb('#6e5234')), arma: 'arco', faretra: true, monta: 'cavallo', cavallo: cav('#b9945c', '#3a2a1c') },
  'cav-cavaliere': { ...base, orlo: PANNA, petto: maglia, manica: maglia, gambe: maglia, polpacci: maglia, capo: 'nasale', elmo: FERRO, camaglio: true, scudo: mandorla(SQUADRA, (y, z) => (Math.abs(z + y * 0.45 - 0.1) < 0.16 ? PANNA : null)), arma: 'lancia', monta: 'cavallo', cavallo: cav('#6e4226', '#1e1410', true) },
  // Bizantini: uomo e cavallo coperti di scaglie; i Variaghi con la grande ascia.
  'cav-catafratto': { ...base, pelle: OLIVA, capelli: NERO, orlo: ORO, petto: squame, manica: maglia, capo: 'punta', elmo: OTTONE, pennacchio: stoffa(SQUADRA), mantello: stoffa(SQUADRA), mantelloCorto: true, scudo: tondo(0.28, scudo(SQUADRA, ORO, (r, a) => (r < 0.75 && Math.abs(Math.sin(a * 2)) < 0.24 ? ORO : null)), OTTONE), arma: 'lancia', monta: 'cavallo', cavallo: cav('#cfc6b8', '#e8e0d0', false, squame) },
  // Saraceni: turbante, dromedario, lancieri dallo scudo tondo.
  'cav-cammello': { ...base, pelle: BRUNA, capelli: NERO, barba: 'lunga', orlo: ORO, petto: tunica(rgb('#e9dfc6'), ORO), manica: stoffa(rgb('#e9dfc6')), gambe: stoffa(rgb('#d8cba8')), capo: 'turbante', elmo: LINO, collo: stoffa(SQUADRA), scudo: tondo(0.27, scudo(SQUADRA, ORO, (r, a) => (r < 0.34 + 0.3 * Math.abs(Math.sin(a * 3)) ? PANNA : null)), OTTONE), arma: 'lancia', monta: 'cammello' },
  'fante-lanciere': { ...base, pelle: BRUNA, capelli: NERO, barba: 'corta', orlo: ORO, petto: trapunta(rgb('#e2d5b4')), manica: stoffa(rgb('#e2d5b4')), gambe: stoffa(rgb('#cfc09a')), capo: 'turbante', elmo: LINO, sottanaLunga: true, scudo: tondo(0.35, scudo(SQUADRA, ORO, (r, a) => (r > 0.5 && r < 0.62 ? ORO : r < 0.5 && Math.sin(a * 4) > 0.3 ? PANNA : null)), OTTONE), arma: 'lancia' },
  // Longobardi: barba lunga, mantello di pelo, spada e scudo tondo.
  'fante-huskarl': { ...base, capelli: BIONDO, taglio: 'lunghi', barba: 'lunga', orlo: rgb('#e8d9a8'), petto: maglia, manica: stoffa(SQUADRA), capo: 'punta', elmo: FERRO, collo: pelo(rgb('#7a5a3a')), scudo: tondo(0.42, scudo(SQUADRA, PANNA, (r, a) => (r < 0.88 && Math.sin(a * 2 + r * 5) > 0.45 ? PANNA : null))), arma: 'spatha' },
  'fante-variago': { ...base, capelli: ROSSICCIO, taglio: 'lunghi', barba: 'lunga', orlo: ORO, petto: squame, manica: stoffa(SQUADRA), capo: 'nasale', elmo: OTTONE, mantello: stoffa(SQUADRA), mantelloCorto: true, arma: 'asciona' },
  // I briganti: roba rubata e rattoppata, col colore di chi assale solo nei panni.
  'brig-fante': { ...base, capelli: CASTANO, taglio: 'lunghi', barba: 'lunga', orlo: rgb('#3c2c1c'), colore: GRIGIA, petto: toppe(rgb('#6a5234'), rgb('#94805a')), manica: stoffa(rgb('#85755a')), collo: stoffa(SQUADRA), capo: 'nudo', elmo: FERRO, scudo: tondo(0.25, { colore: rgb('#86603a'), trama: (x, y, z, b) => (x < 0 ? retro(z) : Math.hypot(y, z) > 0.86 ? per(FERRO.colore, 0.7) : per(b, Math.floor(z * 4) & 1 ? 1 : 0.8)) }), arma: 'spatha' },
  'brig-mazza': { ...base, capelli: NERO, barba: 'corta', orlo: rgb('#3c2c1c'), colore: rgb('#5a4c38'), petto: toppe(rgb('#5e4a30'), rgb('#88603c')), manica: stoffa(rgb('#6e6048')), capo: 'cappuccio', elmo: stoffa(SQUADRA), arma: 'martello' },
  'brig-arciere': { ...base, capelli: rgb('#7a4a2a'), taglio: 'caschetto', barba: 'corta', orlo: rgb('#4a3a24'), colore: rgb('#6c6a44'), petto: toppe(rgb('#7c7448'), rgb('#5a4a30')), manica: stoffa(rgb('#a59468')), collo: stoffa(SQUADRA), capo: 'scuffia', elmo: stoffa(rgb('#e6dcc4')), arma: 'arco', faretra: true },
  // Il signore del feudo: corona, mantello bordato d'ermellino, scettro.
  re: { ...base, capelli: rgb('#8a6a48'), taglio: 'lunghi', barba: 'lunga', orlo: ORO, petto: ricamo(SQUADRA, ORO), capo: 'corona', elmo: OTTONE, collo: { colore: rgb('#f2ece0'), trama: (x, y, z, b) => (Math.sin(Math.atan2(z, x) * 12) * Math.sin(y * 13) > 0.72 ? rgb('#2a2420') : b) }, mantello: { colore: SQUADRA, trama: (x, y, z, b) => (y < -0.86 ? PANNA : per(b, 0.8 + 0.12 * Math.cos(Math.atan2(z, x) * 9))) }, sottanaLunga: true, arma: 'scettro' },
};
export const stile = (id: UnitaId): Stile => STILI[id];
