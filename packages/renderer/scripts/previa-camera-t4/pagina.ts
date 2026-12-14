/**
 * Página da prévia de câmera da T4 (ADR-0148): 11 contra 11 num lance roteirizado, sem simulação.
 * Modo CAMPO: campo inteiro, bonecos menores. Modo CAMERA: câmera segue a bola, bonecos no tamanho de hoje.
 */
import type { Posicao, TimeId } from '@liga/shared';
import { cenario, CAMPO } from '../../src/cenario.js';
import { COLUNAS, LINHAS } from '../../src/pixel.js';
import { ALTURA_SPRITE, LARGURA_SPRITE, escolherPose, sprite } from '../../src/sprites.js';
import { ESCALA_BONECO, visualDoJogador } from '../../src/desenho.js';

type P = { x: number; y: number };
type Pos = Posicao | 'LAT' | 'VOL' | 'PON';
const A: TimeId = 'ONC';
const B: TimeId = 'CAP';

// 4-4-2 (Onça, ataca para cima) e 4-3-3 (Capivara, ataca para baixo).
const BASE_A: [Pos, number, number][] = [
  ['GOL', 0.5, 0.95], ['ZAG', 0.38, 0.84], ['ZAG', 0.62, 0.84], ['LAT', 0.15, 0.8], ['LAT', 0.85, 0.8],
  ['VOL', 0.4, 0.7], ['VOL', 0.6, 0.7], ['MEI', 0.28, 0.6], ['MEI', 0.72, 0.6], ['ATA', 0.42, 0.52], ['ATA', 0.58, 0.52],
];
const BASE_B: [Pos, number, number][] = [
  ['GOL', 0.5, 0.05], ['ZAG', 0.38, 0.16], ['ZAG', 0.62, 0.16], ['LAT', 0.15, 0.2], ['LAT', 0.85, 0.2],
  ['VOL', 0.5, 0.28], ['MEI', 0.34, 0.36], ['MEI', 0.66, 0.36], ['PON', 0.14, 0.45], ['PON', 0.86, 0.45], ['ATA', 0.5, 0.47],
];

// Lance: [tempo, x, y, quem está com a bola (índice da Onça) ou null, altura da bola].
const LANCE: [number, number, number, number | null, number][] = [
  [0.0, 0.62, 0.84, 2, 0], [0.8, 0.62, 0.8, 2, 0],
  [1.8, 0.58, 0.66, 6, 0], [2.8, 0.62, 0.56, 6, 0],
  [3.8, 0.86, 0.5, 4, 0], [5.0, 0.88, 0.22, 4, 0],
  [5.9, 0.47, 0.13, 9, 0], [6.5, 0.5, -0.005, null, 0], [8.0, 0.5, -0.005, null, 0],
];
export const DURACAO = 8;

function bolaEm(t: number): { p: P; dono: number | null; altura: number } {
  let i = 0;
  while (i < LANCE.length - 2 && LANCE[i + 1]![0] <= t) i++;
  const [t0, x0, y0, d0] = LANCE[i]!;
  const [t1, x1, y1, d1] = LANCE[i + 1]!;
  const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  const conduz = d0 !== null && d0 === d1;
  const passe = !conduz && d0 !== null;
  // Cruzamento (lateral → atacante) vai pelo alto.
  const alto = d0 === 4 && d1 === 9;
  return { p: { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f }, dono: conduz ? d0 : f >= 1 ? d1 : null, altura: alto ? Math.sin(f * Math.PI) * 14 : passe ? Math.sin(f * Math.PI) * 2 : 0 };
}

/** Onde cada Jogador está: o bloco anda com a bola; quem recebe vai ao ponto do passe. */
function posicoes(t: number): { lado: 'A' | 'B'; pos: Pos; p: P }[] {
  const bola = bolaEm(t).p;
  const dx = (bola.x - 0.5) * 0.25;
  const dy = (bola.y - 0.6) * 0.35;
  const lista: { lado: 'A' | 'B'; pos: Pos; p: P }[] = [];
  BASE_A.forEach(([pos, x, y], k) => {
    let p = { x: x + (pos === 'GOL' ? dx * 0.3 : dx), y: y + (pos === 'GOL' ? 0 : dy) };
    // Quem participa do lance: segue o roteiro.
    for (let i = 0; i < LANCE.length - 1; i++) {
      const [t0, x0, y0, d0] = LANCE[i]!;
      const [t1, x1, y1, d1] = LANCE[i + 1]!;
      if (t < t0 || t > t1) continue;
      if (d0 === k && d1 === k) p = bolaEm(t).p;
      else if (d1 === k) { const f = (t - t0) / (t1 - t0); p = { x: p.x + (x1 - p.x) * f, y: p.y + (y1 - p.y) * f }; }
      else if (d0 === k && t - t0 < 0.4) p = { x: x0, y: y0 };
    }
    if (t >= LANCE[6]![0] && k === 9) p = { x: 0.47, y: 0.13 };
    lista.push({ lado: 'A', pos, p });
  });
  BASE_B.forEach(([pos, x, y]) => {
    const p = { x: x + (pos === 'GOL' ? dx * 0.3 : dx * 0.8), y: y + (pos === 'GOL' ? 0 : dy * 0.9) };
    // Defesa da Capivara aperta na bola.
    const d = Math.hypot(bola.x - p.x, bola.y - p.y);
    if (pos !== 'GOL' && d < 0.18) { p.x += (bola.x - p.x) * 0.35; p.y += (bola.y - p.y) * 0.35 - 0.02; }
    lista.push({ lado: 'B', pos, p });
  });
  return lista;
}

const noCampo = (p: P): P => ({ x: CAMPO.x + p.x * CAMPO.w, y: CAMPO.y + p.y * CAMPO.h });

let camera = { cx: COLUNAS / 2, cy: LINHAS / 2 };

export function desenhar(canvas: HTMLCanvasElement, modo: 'CAMPO' | 'CAMERA', t: number): void {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const px = canvas.width / COLUNAS;
  const zoom = modo === 'CAMERA' ? 1.7 : 1;
  const escala = modo === 'CAMERA' ? ESCALA_BONECO : 1.0;
  const bola = bolaEm(t);
  if (modo === 'CAMERA') {
    const alvo = noCampo(bola.p);
    const meioW = COLUNAS / 2 / zoom;
    const meioH = LINHAS / 2 / zoom;
    const cx = Math.min(COLUNAS - meioW, Math.max(meioW, alvo.x));
    const cy = Math.min(LINHAS - meioH, Math.max(meioH, alvo.y - 30 / zoom));
    camera = t === 0 ? { cx, cy } : { cx: camera.cx + (cx - camera.cx) * 0.12, cy: camera.cy + (cy - camera.cy) * 0.12 };
  } else camera = { cx: COLUNAS / 2, cy: LINHAS / 2 };
  const tela = (p: P): P => ({ x: ((p.x - camera.cx) * zoom + COLUNAS / 2) * px, y: ((p.y - camera.cy) * zoom + LINHAS / 2) * px });

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const o = tela({ x: 0, y: 0 });
  ctx.drawImage(cenario() as CanvasImageSource, o.x, o.y, COLUNAS * px * zoom, LINHAS * px * zoom);

  const fase = Math.floor(t * 8);
  const antes = posicoes(Math.max(0, t - 0.05));
  const jogadores = posicoes(t).map((j, i) => ({ ...j, vel: { x: j.p.x - antes[i]!.p.x, y: j.p.y - antes[i]!.p.y } }));
  jogadores.sort((a, b) => a.p.y - b.p.y);
  const s = px * escala;
  const sombra = (p: P, r: number) => {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.6, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  jogadores.forEach((j, i) => {
    const time = j.lado === 'A' ? A : B;
    const visual = visualDoJogador(time, (j.pos === 'LAT' ? 'ZAG' : j.pos === 'VOL' ? 'MEI' : j.pos === 'PON' ? 'ATA' : j.pos) as Posicao, `${j.lado}${i}${j.pos}`);
    const mexe = Math.hypot(j.vel.x, j.vel.y) > 0.0008;
    const olhar = mexe ? j.vel : { x: bola.p.x - j.p.x, y: bola.p.y - j.p.y };
    const escolha = escolherPose(mexe ? 'CORRENDO' : 'PARADO', j.vel, olhar, fase + i);
    const img = sprite(escolha.pose, visual, false);
    const pe = tela(noCampo(j.p));
    sombra(pe, 3 * s);
    const x = Math.round(pe.x - (LARGURA_SPRITE / 2) * s);
    const y = Math.round(pe.y - ALTURA_SPRITE * s);
    ctx.save();
    if (escolha.espelhar) {
      ctx.translate(x + LARGURA_SPRITE * s, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img as CanvasImageSource, 0, 0, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
    } else ctx.drawImage(img as CanvasImageSource, x, y, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
    ctx.restore();
  });
  const b = tela(noCampo(bola.p));
  sombra(b, 1.4 * s);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = s * 0.6;
  ctx.beginPath();
  ctx.arc(b.x, b.y - bola.altura * s - 1.5 * s, 2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Faixa com o nome da opção.
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, canvas.width, 26 * px);
  ctx.fillStyle = '#FFD54A';
  ctx.font = `bold ${11 * px}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(modo === 'CAMERA' ? 'A · Câmera segue a bola' : 'B · Campo inteiro', canvas.width / 2, 12 * px);
  ctx.fillStyle = '#fff';
  ctx.font = `${7 * px}px sans-serif`;
  ctx.fillText('Prévia T4 · 11 contra 11 · Onça 4-4-2 × Capivara 4-3-3', canvas.width / 2, 22 * px);
}

(globalThis as unknown as { desenhar: typeof desenhar; DURACAO: number }).desenhar = desenhar;
(globalThis as unknown as { DURACAO: number }).DURACAO = DURACAO;
