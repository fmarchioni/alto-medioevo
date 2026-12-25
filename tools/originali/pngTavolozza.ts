// PNG a 256 colori con trasparenza: pesa un quarto di quello a colori pieni, e a questa misura non si nota.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

/** Taglio mediano: divide i colori usati in 255 gruppi (lo 0 è il trasparente). */
export function riduci(px: Uint8Array): { indici: Uint8Array; tavola: number[][] } {
  const chiave = (o: number) => ((px[o + 3] >> 5) << 15) | ((px[o] >> 3) << 10) | ((px[o + 1] >> 3) << 5) | (px[o + 2] >> 3);
  const conta = new Map<number, number[]>(); // n, somma r g b a
  for (let o = 0; o < px.length; o += 4) {
    if (px[o + 3] < 8) continue;
    const k = chiave(o), v = conta.get(k) ?? [0, 0, 0, 0, 0];
    v[0]++; for (let j = 0; j < 4; j++) v[j + 1] += px[o + j];
    conta.set(k, v);
  }
  type Voce = { k: number; n: number; c: number[] };
  const voci: Voce[] = [...conta].map(([k, v]) => ({ k, n: v[0], c: [1, 2, 3, 4].map((j) => v[j] / v[0]) }));
  const misura = (l: Voce[]) => {
    let asse = 0, peggio = -1; const n = l.reduce((s, v) => s + v.n, 0);
    for (let j = 0; j < 4; j++) { const m = l.reduce((s, v) => s + v.c[j] * v.n, 0) / n, e = l.reduce((s, v) => s + (v.c[j] - m) ** 2 * v.n, 0) * (j === 3 ? 0.5 : 1); if (e > peggio) { peggio = e; asse = j; } }
    return { l, asse, e: l.length > 1 ? peggio : -1, n };
  };
  const gruppi = voci.length ? [misura(voci)] : [];
  while (gruppi.length < 255) {
    let q = -1;
    gruppi.forEach((g, i) => { if (g.e > 0 && (q < 0 || g.e > gruppi[q].e)) q = i; });
    if (q < 0) break;
    const { l, asse, n } = gruppi[q];
    l.sort((a, b) => a.c[asse] - b.c[asse]);
    const media = l.reduce((s, v) => s + v.c[asse] * v.n, 0) / n;
    let t = l.findIndex((v) => v.c[asse] > media);
    if (t <= 0) t = Math.floor(l.length / 2);
    gruppi.splice(q, 1, misura(l.slice(0, t)), misura(l.slice(t)));
  }
  const tavola = [[0, 0, 0, 0]], dove = new Map<number, number>();
  for (const g of gruppi) { tavola.push([0, 1, 2, 3].map((j) => Math.round(g.l.reduce((s, v) => s + v.c[j] * v.n, 0) / g.n))); for (const v of g.l) dove.set(v.k, tavola.length - 1); }
  const indici = new Uint8Array(px.length / 4);
  for (let o = 0; o < px.length; o += 4) if (px[o + 3] >= 8) indici[o / 4] = dove.get(chiave(o))!;
  return { indici, tavola };
}

export function scriviTavolozza(file: string, w: number, h: number, px: Uint8Array): void {
  const { indici, tavola } = riduci(px), righe = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) righe.set(indici.subarray(y * w, (y + 1) * w), y * (w + 1) + 1);
  const pezzo = (tipo: string, dati: Buffer) => { const b = Buffer.alloc(dati.length + 12); b.writeUInt32BE(dati.length, 0); b.write(tipo, 4, 'ascii'); dati.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + dati.length)), 8 + dati.length); return b; };
  const testa = Buffer.alloc(13);
  testa.writeUInt32BE(w, 0); testa.writeUInt32BE(h, 4); testa[8] = 8; testa[9] = 3;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pezzo('IHDR', testa), pezzo('PLTE', Buffer.from(tavola.flatMap((c) => c.slice(0, 3)))), pezzo('tRNS', Buffer.from(tavola.map((c) => c[3]))), pezzo('IDAT', deflateSync(righe, { level: 9 })), pezzo('IEND', Buffer.alloc(0))]));
}
