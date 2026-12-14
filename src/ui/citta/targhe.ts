/** Vista moderna, la veduta del reame: sopra ogni borgo il suo stemma, il nome e gli abitanti, sempre della stessa misura sullo schermo. */
import { stemmaBorgo } from '../stemmi-borghi';
import { c64ify } from '../theme';
import type { BorgoVisto } from './contado';
import { toWorld } from './iso';

const STATO: Partial<Record<BorgoVisto['stato'], string>> = { covo: 'covo di briganti', peste: 'la peste' };
const FONT = "'C64 Pro Mono', monospace";
const stemmi = new Map<string, HTMLImageElement>();

function stemma(nome: string, pronto: () => void): HTMLImageElement {
  let img = stemmi.get(nome);
  if (!img) {
    stemmi.set(nome, (img = new Image()));
    img.onload = pronto;
    const svg = stemmaBorgo(nome, 'width="60" height="72"');
    img.src = `data:image/svg+xml,${encodeURIComponent(svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}`;
  }
  return img;
}

/** "1.240 anime", "+5%": le righe della targa. */
export function testoTarga(b: BorgoVisto): { nome: string; anime: string; crescita: string } {
  const pc = Math.round(b.crescita * 100);
  return { nome: c64ify(b.nome), anime: `${b.abitanti.toLocaleString('it-IT', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions)} anime`, crescita: pc ? `${pc > 0 ? '+' : '-'}${Math.abs(pc)}%` : '' };
}

/** `c` è in coordinate di mondo, `z` l'ingrandimento: la targa non cambia misura. */
export function targhe(c: CanvasRenderingContext2D, borghi: BorgoVisto[], z: number, alpha: number, pronto: () => void): void {
  if (alpha <= 0) return;
  for (const b of borghi) {
    const p = toWorld(b.centro[0] - 4.5, b.centro[1] - 4.5), t = testoTarga(b), stato = STATO[b.stato], S = 30;
    c.save();
    c.globalAlpha = alpha;
    c.translate(p.x, p.y - 34);
    c.scale(1 / z, 1 / z);
    c.textBaseline = 'middle';
    c.font = `12px ${FONT}`;
    const wNome = c.measureText(t.nome).width;
    c.font = `10px ${FONT}`;
    const wAnime = c.measureText(`${t.anime} `).width, wTot = wAnime + c.measureText(t.crescita).width, wStato = stato ? c.measureText(stato).width : 0;
    const w = S + 22 + Math.max(wNome, wTot, wStato), h = stato ? 56 : 42, x = -w / 2, y = -h, tx = x + S + 14;
    c.fillStyle = 'rgba(244, 230, 196, .94)';
    c.strokeStyle = '#5a3d26';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(x, y, w, h, 5);
    c.fill();
    c.stroke();
    const img = stemma(b.nome, pronto);
    if (img.complete && img.naturalWidth) c.drawImage(img, x + 7, y + h / 2 - 18, S, 36);
    c.fillStyle = '#2b2118';
    c.font = `12px ${FONT}`;
    c.fillText(t.nome, tx, y + 14);
    c.font = `10px ${FONT}`;
    c.fillText(t.anime, tx, y + 30);
    c.fillStyle = b.crescita < 0 ? '#8b2a1e' : '#2f5b3a';
    c.fillText(t.crescita, tx + wAnime, y + 30);
    c.fillStyle = '#8b2a1e';
    if (stato) c.fillText(stato, tx, y + 45);
    c.restore();
  }
}
