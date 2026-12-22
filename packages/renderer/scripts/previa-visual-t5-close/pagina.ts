/**
 * Página da prévia em close de cada mudança do visual da T5 (ADR-0211): procura, em algumas
 * Partidas, um momento de cada tipo e desenha antes e depois com a câmera colada nele.
 */
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type ResultadoPartida } from '@liga/sim';
import { CAMPO } from '../../src/cenario.js';
import { desenharQuadro, noCampo } from '../../src/desenho.js';
import { Timeline, VELOCIDADE_AO_VIVO, type EstadoQuadro, type Ponto } from '../../src/timeline.js';
import { definirCampoDoOnze } from '../../src/video.js';

const esc = (time: TimeId, f: FormacaoT4, ovr: number): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr, habilidades: habilidadesDoPerfilT4(p, ovr) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: ovr - 3, habilidades: habilidadesDoPerfilT4(p, ovr - 3) })),
});
const e = { mandante: esc('ONC', '4-3-3', 72), visitante: esc('CAP', '4-4-2', 70) };
const escalacoes = e as unknown as Record<'mandante' | 'visitante', Escalacao>;
const nomes = { mandante: e.mandante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_onca`), visitante: e.visitante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_capi`) };
definirCampoDoOnze(1.5);

interface Par { antes: Timeline; depois: Timeline }
const partidas: Par[] = [];
for (let seed = 1; seed <= 6; seed++) {
  const r = simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: '4-3-3', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', escalaDoGanho: 0.5 }) as unknown as ResultadoPartida;
  const depois = new Timeline(r, escalacoes);
  const antes = new Timeline(r, escalacoes);
  (antes as unknown as { visualT5: boolean }).visualT5 = false;
  partidas.push({ antes, depois });
}

type Foco = { tipo: 'JOGADOR'; lado: string; indice: number } | { tipo: 'BOLA' };
interface Momento { nome: string; partida: number; t: number; foco: Foco; antes: number; depois: number; zoom: number }
const tela = (v: Ponto) => Math.hypot(v.x * CAMPO.w, v.y * CAMPO.h) * VELOCIDADE_AO_VIVO;
const momentos: Momento[] = [];
const achar = (nome: string, teste: (q: EstadoQuadro) => Foco | null, antes: number, depois: number, zoom: number) => {
  for (let p = 0; p < partidas.length; p++) {
    const tl = partidas[p]!.depois;
    for (let t = 300; t < tl.duracaoDoJogo - 300; t += 1) {
      const foco = teste(tl.estado(t));
      if (foco) return momentos.push({ nome, partida: p, t, foco, antes, depois, zoom });
    }
  }
};
const jog = (q: EstadoQuadro, f: (j: EstadoQuadro['jogadores'][number]) => boolean): Foco | null => {
  const j = q.jogadores.find(f);
  return j ? { tipo: 'JOGADOR', lado: j.slot.lado, indice: j.slot.indice } : null;
};
achar('Chute em 3 tempos', (q) => jog(q, (j) => j.acao === 'CHUTE' && (j.progressoAcao ?? 1) < 0.05), 12, 20, 3.5);
achar('Passe em 3 tempos', (q) => jog(q, (j) => j.acao === 'PASSE' && (j.progressoAcao ?? 1) < 0.05), 12, 20, 3.5);
achar('Cabeceio em arco', (q) => jog(q, (j) => j.acao === 'CABECEIO' && (j.progressoAcao ?? 1) < 0.05), 15, 20, 3.5);
achar('Defesa do goleiro', (q) => jog(q, (j) => j.acao === 'MERGULHO' && j.posicao === 'GOL' && (j.progressoAcao ?? 1) < 0.05), 10, 30, 3);
achar('Carrinho', (q) => jog(q, (j) => j.acao === 'CARRINHO' && (j.progressoAcao ?? 1) < 0.05), 10, 25, 3);
{
  // Começo da jogada: os bonecos ajustando a posição (antes viravam de costas por um instante).
  const jan = (partidas[0]!.depois as unknown as { janelas: { inicio: number }[] }).janelas[5]!;
  momentos.push({ nome: 'Começo da jogada', partida: 0, t: jan.inicio, foco: { tipo: 'BOLA' }, antes: 20, depois: 40, zoom: 1.5 });
}
achar('Corrida: disparada', (q) => jog(q, (j) => j.acao === 'CORRENDO' && tela(j.vel) > 70), 4, 30, 3);
achar('Corrida: trote', (q) => jog(q, (j) => j.acao === 'CORRENDO' && tela(j.vel) > 12 && tela(j.vel) < 20), 4, 30, 3);
achar('Bola alta: tamanho e sombra', (q) => (q.bolaAltura > 0.45 ? { tipo: 'BOLA' } : null), 25, 25, 2.5);
achar('Bola forte: giro e rastro', (q) => (q.bolaVel && tela(q.bolaVel) > 200 ? { tipo: 'BOLA' } : null), 10, 25, 2.5);
// Física da bola (ADR-0211).
const alturaEm = (p: number, t: number) => partidas[p]!.depois.estado(t).bolaAltura;
const acharNaPartida = (nome: string, teste: (p: number, t: number) => Foco | null, antes: number, depois: number, zoom: number) => {
  for (let p = 0; p < partidas.length; p++) {
    for (let t = 300; t < partidas[p]!.depois.duracaoDoJogo - 300; t += 1) {
      const foco = teste(p, t);
      if (foco) return momentos.push({ nome, partida: p, t, foco, antes, depois, zoom });
    }
  }
};
acharNaPartida('Física: chute alto', (p, t) => {
  const q = partidas[p]!.depois.estado(t);
  return jog(q, (j) => j.acao === 'CHUTE' && (j.progressoAcao ?? 1) < 0.05) && Math.max(alturaEm(p, t + 15), alturaEm(p, t + 25)) > 0.2 ? { tipo: 'BOLA' } : null;
}, 10, 45, 1.6);
acharNaPartida('Física: quique da bola alta', (p, t) => (alturaEm(p, t - 8) > 0.2 && alturaEm(p, t) < 0.01 && alturaEm(p, t + 3) > 0.005 ? { tipo: 'BOLA' } : null), 30, 20, 2.2);
acharNaPartida('Física: passe rasteiro', (p, t) => {
  const q = partidas[p]!.depois.estado(t);
  return jog(q, (j) => j.acao === 'PASSE' && (j.progressoAcao ?? 1) < 0.05) && alturaEm(p, t + 6) === 0 && alturaEm(p, t + 14) === 0 ? { tipo: 'BOLA' } : null;
}, 5, 30, 2);
const filtro = (globalThis as unknown as { FILTRO?: string }).FILTRO;
if (filtro) for (let i = momentos.length - 1; i >= 0; i--) if (!momentos[i]!.nome.includes(filtro)) momentos.splice(i, 1);

const g = globalThis as unknown as Record<string, unknown>;
g.INFO = momentos.map((m) => ({ nome: m.nome, de: m.t - m.antes, ate: m.t + m.depois }));
g.desenhar = (c: HTMLCanvasElement, i: number, t: number, novo: boolean, rotulo: string) => {
  const m = momentos[i]!;
  const par = partidas[m.partida]!;
  const tl = novo ? par.depois : par.antes;
  const q = tl.estado(t);
  // Câmera parada no ponto do momento (no instante do lance), para o movimento aparecer.
  const ref = par.depois.estado(m.t);
  const alvo = m.foco.tipo === 'BOLA' ? noCampo(ref.bola) : noCampo(ref.jogadores.find((j) => m.foco.tipo === 'JOGADOR' && j.slot.lado === m.foco.lado && j.slot.indice === m.foco.indice)!.pos);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  desenharQuadro(ctx, q, { times: tl.resultado.times, nomes, camera: { cx: alvo.x, cy: alvo.y - 8, zoom: m.zoom }, semLetreiro: true });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(0, c.height - 70, c.width, 70);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${m.nome} · ${novo ? 'DEPOIS (T5)' : 'ANTES'}`, c.width / 2, c.height - 40);
  ctx.font = '18px sans-serif';
  ctx.fillText(rotulo, c.width / 2, c.height - 14);
};
