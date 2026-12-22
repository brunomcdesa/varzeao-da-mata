/** Página da prévia das comemorações novas da T5: a prancha dos 6 quadros e a animação. */
import { IDENTIDADE, type TimeId } from '@liga/shared';
import { COR_DO_EFEITO } from '../../src/comemoracoesT4.js';
import { NOVAS } from './quadros.js';

const F = "'Jersey 10'";
const DE_QUEM: [TimeId, string, string][] = [['ONC', '#C68642', '#1E1410'], ['CAP', '#F1C9A5', '#7A4A1E'], ['SUC', '#6B4226', '#15110E'], ['ARA', '#E0A878', '#C98B2B']];
const texto = (c: CanvasRenderingContext2D, t: string, x: number, y: number, tam: number, cor = '#efe8d6', alinhar: CanvasTextAlign = 'center') => { c.font = `${tam}px ${F}`; c.fillStyle = cor; c.textAlign = alinhar; c.fillText(t, x, y); };
const placa = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => { c.fillStyle = '#20140b'; c.fillRect(x, y, w, h); c.fillStyle = '#4d8a35'; c.fillRect(x + 5, y + 5, w - 10, h - 10); };

function desenhar(c: CanvasRenderingContext2D, k: number, n: number, x: number, y: number, s: number) {
  const [time, pele, cabelo] = DE_QUEM[k]!;
  const i = IDENTIDADE[time];
  const cores: Record<string, string> = { K: '#15110E', H: cabelo, S: pele, C: i.primaria, c: i.secundaria, B: i.secundaria, M: i.primaria, w: '#F2F2EE' };
  const q = NOVAS[k]!.quadros[n]!;
  const topo = y - (q.pulo ?? 0) * s;
  const efeito = (ps: typeof q.frente) => { for (const [px, py, cor] of ps) { c.fillStyle = COR_DO_EFEITO[cor]!; c.fillRect(x + px * s, topo + py * s, s, s); } };
  efeito(q.atras);
  q.grade.forEach((l, py) => [...l].forEach((g, px) => { if (g !== '.') { c.fillStyle = cores[g]!; c.fillRect(x + px * s, topo + py * s, s, s); } }));
  efeito(q.frente);
}
function quadros(c: CanvasRenderingContext2D) {
  c.canvas.width = 1880; c.canvas.height = 130 + 4 * 340;
  c.fillStyle = '#132a1c'; c.fillRect(0, 0, 1880, c.canvas.height);
  texto(c, 'Comemorações novas da T5: os 6 quadros', 48, 78, 64, '#f2b705', 'left');
  NOVAS.forEach((nova, k) => {
    const y = 115 + k * 340;
    texto(c, `${nova.nome}  ·  ${nova.preco}`, 40, y + 34, 40, '#ffffff', 'left');
    const b = nova.caixa;
    for (let n = 0; n < 6; n++) {
      const x = 40 + n * 302;
      placa(c, x, y + 50, 292, 270);
      c.save(); c.beginPath(); c.rect(x + 5, y + 55, 282, 260); c.clip();
      const s = b.w > 34 ? 7 : 8;
      desenhar(c, k, n, x + 146 - Math.round((b.x + b.w / 2) * s), y + 185 - Math.round((b.y + b.h / 2) * s), s);
      c.restore();
    }
  });
}
/** As quatro em loop, na velocidade do jogo (1,2 s) e com uma pausa no último quadro. */
function animacao(c: CanvasRenderingContext2D, t: number) {
  if (c.canvas.width !== 1080) { c.canvas.width = 1080; c.canvas.height = 1080; }
  c.fillStyle = '#132a1c'; c.fillRect(0, 0, 1080, 1080);
  NOVAS.forEach((nova, k) => {
    const x = 20 + (k % 2) * 525;
    const y = 20 + Math.floor(k / 2) * 525;
    placa(c, x, y, 515, 515);
    const b = nova.caixa;
    const s = b.w > 34 ? 12 : 14;
    c.save(); c.beginPath(); c.rect(x + 5, y + 5, 505, 505); c.clip();
    desenhar(c, k, Math.min(5, Math.floor(((t % 2) / 1.2) * 6)), x + 257 - Math.round((b.x + b.w / 2) * s), y + 305 - Math.round((b.y + b.h / 2) * s), s);
    c.restore();
    texto(c, nova.nome, x + 257, y + 50, 46, '#ffffff');
    texto(c, nova.preco, x + 257, y + 82, 30, '#f2d35a');
  });
}
Object.assign(globalThis, { quadros, animacao });
