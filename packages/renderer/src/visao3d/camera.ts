/**
 * Câmera da Visão 3D: alta, atrás de quem ataca, seguindo a bola. Só contas, tiradas do tempo de jogo:
 * o mesmo instante dá sempre o mesmo quadro, no Ao Vivo, no Replay e depois de pular na barra.
 */
import type { Lance, SlotRef } from '@liga/sim';
import type { Timeline } from '../timeline.js';
import { FUNDO, emJogo, emVivo, janela, limitar, mundoX, mundoZ, suave } from './medidas.js';

export interface Camera3D {
  pos: [number, number, number];
  alvo: [number, number, number];
  /** Sobe a cena na tela (fração da altura): na comemoração, quem marcou fica acima da faixa do gol. */
  sobe: number;
}

/** Quando a câmera vira de lado: a partir de `de` ela passa a ficar atrás de quem ataca para `sentido` (-1 = para cima). */
export interface Virada {
  de: number;
  sentido: 1 | -1;
}

/** Quanto dura a meia volta da câmera (s de Ao Vivo). */
export const DURACAO_DA_VIRADA = 1.8;
/** Depois do gol, a câmera fica na comemoração antes de virar (s de Ao Vivo). */
const FICA_NO_GOL = 3.6;

const viradasDe = new WeakMap<Timeline, Virada[]>();

/** As viradas da Partida: uma a cada lance em que o ataque muda de lado, assim que o lance anterior acaba. */
export function viradas(tl: Timeline): Virada[] {
  const guardadas = viradasDe.get(tl);
  if (guardadas) return guardadas;
  const lista: Virada[] = [];
  tl.janelas.forEach((j, i) => {
    const paraCima = (j.lance.ataque === 'mandante') !== (tl.estado(j.inicio + 0.01).trocado === true);
    const sentido = paraCima ? -1 : 1;
    if (lista.at(-1)?.sentido === sentido) return;
    const antes = tl.janelas[i - 1];
    if (!antes) return void lista.push({ de: -Infinity, sentido });
    const livre = antes.lance.tipo === 'GOL' ? antes.resolucao + emJogo(FICA_NO_GOL) : Math.max(antes.fim, antes.resolucao + emJogo(0.8));
    lista.push({ de: livre, sentido });
  });
  if (!lista.length) lista.push({ de: -Infinity, sentido: -1 });
  viradasDe.set(tl, lista);
  return lista;
}

/** Ângulo da câmera em volta da bola: 0 atrás de quem ataca para cima, π atrás de quem ataca para baixo. */
export function anguloEm(tl: Timeline, t: number, semMovimento = false): number {
  let angulo = 0;
  for (const v of viradas(tl)) {
    const alvo = v.sentido === -1 ? 0 : Math.PI;
    if (v.de > t) break;
    const f = v.de === -Infinity || semMovimento ? 1 : suave(emVivo(t - v.de) / DURACAO_DA_VIRADA);
    angulo += (alvo - angulo) * f;
  }
  return angulo;
}

const FINALIZOU = new Set<Lance['tipo']>(['GOL', 'DEFESA', 'FORA', 'BLOQUEIO']);

/** Média de uma posição em ±`raio` s de Ao Vivo, com mais peso no meio. */
function media(t: number, raio: number, fim: number, onde: (t: number) => { x: number; y: number }): { x: number; z: number } {
  let [x, z, peso] = [0, 0, 0];
  for (let k = -8; k <= 8; k++) {
    const w = 9 - Math.abs(k);
    const p = onde(limitar(t + (emJogo(raio) * k) / 8, 0, fim));
    x += mundoX(p) * w;
    z += mundoZ(p) * w;
    peso += w;
  }
  return { x: x / peso, z: z / peso };
}

export function cameraEm(tl: Timeline, t: number, o: { seguido?: SlotRef | null; semMovimento?: boolean } = {}): Camera3D {
  const fim = tl.duracaoDoJogo;
  const angulo = anguloEm(tl, t, o.semMovimento);
  const seguido = o.seguido ?? null;
  const foco = seguido ? media(t, 0.6, fim, (x) => tl.posicaoNoInstante(seguido, x)) : media(t, 1.1, fim, (x) => tl.bolaNoInstante(x).pos);
  // Altura, distância para trás e deslocamento para o lado.
  let [alto, longe, lado] = seguido ? [7.5, 9.5, 0.8] : [14, 18.5, 2.2];
  let [mira, puxa] = [0.9, 0.5];
  // Segue menos para os lados do que para a frente: o gol fica no quadro mesmo com a bola na ponta.
  let lateral = seguido ? 1 : 0.82;
  let [tremor, sobe] = [0, 0];
  const misturar = (peso: number, a: number, l: number, d: number) => {
    alto += (a - alto) * peso;
    longe += (l - longe) * peso;
    lado += (d - lado) * peso;
  };
  if (!o.semMovimento) {
    for (const j of tl.janelas) {
      if (t < j.inicio - 40 || t > Math.max(j.fim, j.resolucao + emJogo(5))) continue;
      const l = j.lance;
      if (!seguido) {
        const parada = l.bolaParada;
        // Pênalti e falta: ângulo próprio, mais baixo e perto, com o gol inteiro no quadro.
        const naBola = janela(t, j.inicio, j.resolucao + emJogo(0.6), 24, 24);
        if (parada === 'PENALTI') {
          misturar(naBola, 10.5, 14, 3.6);
          foco.z += (Math.sign(foco.z || 1) * (FUNDO - 3.6) - foco.z) * naBola;
        } else if (parada === 'FALTA_DIRETA') misturar(naBola, 9, 14.5, 3.4);
        // Escanteio: quem cobra e a beira da área cabem juntos; depois a câmera corre com a bola.
        else if (parada === 'ESCANTEIO') misturar(naBola, 12.5, 18, -1);
        // Chute: aproxima um pouco até a bola chegar.
        if (FINALIZOU.has(l.tipo) && parada !== 'PENALTI') misturar(0.75 * janela(t, j.resolucao - emJogo(1.4), j.resolucao + emJogo(0.7), emJogo(1), emJogo(0.8)), 10, 14, 2.6);
      }
      if (l.tipo !== 'GOL') continue;
      const dt = emVivo(t - j.resolucao);
      if (dt >= 0 && dt < 0.5) tremor = 1 - dt / 0.5;
      // Só depois de a bola entrar: a cena sobe e a rede aparece acima da faixa do gol.
      sobe += 0.12 * janela(t, j.resolucao, j.resolucao + emJogo(0.8), emJogo(0.3), emJogo(0.8));
      // Comemoração: perto de quem marcou.
      if (!seguido && l.finalizador) {
        const peso = janela(t, j.resolucao + emJogo(0.7), j.resolucao + emJogo(2.6), emJogo(0.8), emJogo(0.9));
        if (peso > 0) {
          const autor = media(t, 0.4, fim, (x) => tl.posicaoNoInstante(l.finalizador!, x));
          foco.x += (autor.x - foco.x) * peso;
          foco.z += (autor.z - foco.z) * peso;
          misturar(peso, 6.4, 10.5, 3);
          lateral += (1 - lateral) * peso;
          mira += 0.5 * peso;
          puxa -= 0.5 * peso;
          sobe += 0.24 * peso;
        }
      }
    }
  }
  // Na meia volta a câmera sobe e se afasta um pouco, para não passar raspando nos bonecos.
  const virando = Math.sin(limitar(angulo / Math.PI) * Math.PI);
  alto += 3 * virando;
  const [s, c] = [Math.sin(angulo), Math.cos(angulo)];
  const x = foco.x * lateral;
  const dt = (1 - tremor) * 0.5;
  return {
    pos: [x + lado * c + longe * s + Math.sin(dt * 70) * 0.25 * tremor, alto + Math.cos(dt * 55) * 0.18 * tremor, foco.z + longe * c - lado * s],
    alvo: [x, mira, foco.z - puxa * c],
    sobe,
  };
}
