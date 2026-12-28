/**
 * Câmera da Visão 3D: de transmissão, atrás de quem ataca, perto da bola. Abre quando a bola viaja e fecha no
 * drible, na dividida e no chute. Só contas, tiradas do tempo de jogo:
 * o mesmo instante dá sempre o mesmo quadro, no Ao Vivo, no Replay e depois de pular na barra.
 */
import type { Lance, SlotRef } from '@liga/sim';
import type { Ponto, Timeline } from '../timeline.js';
import { cenaDaDisputa, naDisputa } from './disputa.js';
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
export const DURACAO_DA_VIRADA = 2.25;
/** Depois do gol, a câmera fica na comemoração antes de virar (s de Ao Vivo). */
const FICA_NO_GOL = 3.6;
/** Na T5 a festa é mais longa (ADR-0226). */
const FICA_NO_GOL_T5 = 4.1;

/** Metade da largura que cabe na tela a 1 unidade de distância (lente de 46°, 9:16). */
const MEIA_TELA = 0.239;

const FINALIZOU = new Set<Lance['tipo']>(['GOL', 'DEFESA', 'FORA', 'BLOQUEIO']);

const viradasDe = new WeakMap<Timeline, Virada[]>();

/** O lance dá em alguma coisa: finalização, falta ou bola parada. */
const chega = (l: Lance): boolean => FINALIZOU.has(l.tipo) || l.tipo === 'FALTA' || !!l.bolaParada;

/**
 * As viradas da Partida: a câmera muda de lado quando o ataque muda, assim que o lance anterior acaba.
 * O ataque que morre no meio (na T5 a bola troca de dono a toda hora) não vira a câmera sozinho: só se
 * o lance seguinte também for daquele lado.
 */
export function viradas(tl: Timeline): Virada[] {
  const guardadas = viradasDe.get(tl);
  if (guardadas) return guardadas;
  const lista: Virada[] = [];
  tl.janelas.forEach((j, i) => {
    const paraCima = (j.lance.ataque === 'mandante') !== (tl.estado(j.inicio + 0.01).trocado === true);
    const sentido = paraCima ? -1 : 1;
    if (lista.at(-1)?.sentido === sentido) return;
    const antes = tl.janelas[i - 1];
    if (antes && !chega(j.lance) && tl.janelas[i + 1]?.lance.ataque !== j.lance.ataque) return;
    if (!antes) return void lista.push({ de: -Infinity, sentido });
    const livre = antes.lance.tipo === 'GOL' ? antes.resolucao + emJogo(tl.visualT5 ? FICA_NO_GOL_T5 : FICA_NO_GOL) : Math.max(antes.fim, antes.resolucao + emJogo(0.8));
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

/** Quanto a bola se espalha em volta do foco nos segundos por perto: pouco na condução, muito no lançamento. */
function espalha(tl: Timeline, t: number, fim: number, foco: { x: number; z: number }): number {
  let [soma, peso] = [0, 0];
  for (let k = -8; k <= 8; k++) {
    const w = 9 - Math.abs(k);
    const p = tl.bolaNoInstante(limitar(t + (emJogo(1.8) * k) / 8, 0, fim)).pos;
    // Para os lados pesa mais: a tela é em pé.
    soma += w * Math.hypot((mundoX(p) - foco.x) * 1.7, mundoZ(p) - foco.z);
    peso += w;
  }
  return soma / peso;
}

/**
 * Onde quem marcou comemora, e de quando a quando fica ali (s de Ao Vivo depois do gol): na Timeline ele
 * volta logo para o meio; na Visão 3D segura um pouco, para dar tempo de ver a comemoração.
 */
export interface PalcoDoGol {
  pos: Ponto;
  segura: number;
  volta: number;
}
const palcos = new WeakMap<Lance, PalcoDoGol>();
export function palcoDoGol(tl: Timeline, j: Timeline['janelas'][number]): PalcoDoGol | null {
  const quem = j.lance.finalizador;
  if (!quem) return null;
  let p = palcos.get(j.lance);
  if (!p) {
    // Se ele logo precisa tocar na bola (saída, próximo lance), volta antes.
    const toca = Math.min(
      ...tl.acoesPerto(j.resolucao, emJogo(6)).filter((a) => a.acao !== 'COMEMORANDO' && a.slot.lado === quem.lado && a.slot.indice === quem.indice && a.inicio > j.resolucao + emJogo(0.5)).map((a) => emVivo(a.inicio - j.resolucao)),
      99,
    );
    const volta = Math.min(tl.visualT5 ? 4.6 : 3.7, toca - 0.3);
    palcos.set(j.lance, (p = { pos: tl.posicaoNoInstante(quem, j.resolucao + emJogo(0.45)), segura: Math.max(0, volta - 1), volta }));
  }
  return p;
}
/** 1 enquanto quem marcou fica no palco; cai para 0 quando volta ao lugar da Timeline. */
export const noPalco = (p: PalcoDoGol, s: number): number => suave((s - 0.25) / 0.4) * (1 - suave((s - p.segura) / Math.max(0.01, p.volta - p.segura)));

/** Na disputa de pênaltis: mostra os Times se arrumando, fica atrás de quem cobra e fecha na festa do vencedor. */
function cameraDaDisputa(tl: Timeline, t: number, semMovimento: boolean): Camera3D {
  const { chegou, cobranca, fim } = cenaDaDisputa(tl).momento(t);
  const mais = (a: Camera3D, b: Camera3D, f: number): Camera3D => {
    const v = (x: [number, number, number], y: [number, number, number]) => x.map((n, i) => n + (y[i]! - n) * f) as [number, number, number];
    return { pos: v(a.pos, b.pos), alvo: v(a.alvo, b.alvo), sobe: a.sobe + (b.sobe - a.sobe) * f };
  };
  const geral: Camera3D = { pos: [2.4, 15, 12], alvo: [0, 0.9, -14], sobe: 0 };
  const cobra: Camera3D = { pos: [3.2, 10.4, -9.6], alvo: [0.35, 1, -27], sobe: 0.05 };
  const festa: Camera3D = { pos: [1.6, 7.6, -2.4], alvo: [0, 1.2, -20.6], sobe: -0.21 };
  if (semMovimento) return fim > 0 ? festa : cobra;
  // A volta do jogo para a disputa é uma meia volta, a partir do ângulo que a câmera tinha no apito.
  const antes = cameraEm(tl, tl.duracaoDoJogo);
  const volta = (c: Camera3D) => [Math.atan2(c.pos[0] - c.alvo[0], c.pos[2] - c.alvo[2]), Math.hypot(c.pos[0] - c.alvo[0], c.pos[2] - c.alvo[2])] as const;
  const [[a0, r0], [a1, r1]] = [volta(antes), volta(geral)];
  let c = mais(antes, geral, chegou);
  const [a, r] = [a0 + (a1 - a0) * chegou, r0 + (r1 - r0) * chegou];
  c.pos = [c.alvo[0] + Math.sin(a) * r, c.pos[1] + 3 * Math.sin(chegou * Math.PI), c.alvo[2] + Math.cos(a) * r];
  c = mais(c, cobra, cobranca);
  return mais(c, festa, fim);
}

export function cameraEm(tl: Timeline, t: number, o: { seguido?: SlotRef | null; semMovimento?: boolean } = {}): Camera3D {
  if (naDisputa(tl, t)) return cameraDaDisputa(tl, t, o.semMovimento === true);
  const fim = tl.duracaoDoJogo;
  const angulo = anguloEm(tl, t, o.semMovimento);
  const seguido = o.seguido ?? null;
  const foco = seguido ? media(t, 0.6, fim, (x) => tl.posicaoNoInstante(seguido, x)) : media(t, 1.1, fim, (x) => tl.bolaNoInstante(x).pos);
  // Altura, distância para trás e deslocamento para o lado.
  const aberta = seguido || o.semMovimento ? 0.4 : suave((espalha(tl, t, fim, foco) - 1.5) / 7);
  let [alto, longe, lado] = seguido ? [6.4, 10, 0.8] : [8.6 + 4.6 * aberta, 14 + 6 * aberta, 2.2];
  // A bola fica um pouco abaixo do meio: sobra tela para o que vem pela frente.
  let [mira, puxa] = seguido ? [0.9, 0.5] : [0.9, 3];
  // Segue menos para os lados do que para a frente: o gol fica no quadro mesmo com a bola na ponta.
  let lateral = seguido ? 1 : 0.9;
  let [tremor, sobe, fechada] = [0, 0, 0];
  const misturar = (peso: number, a: number, l: number, d: number) => {
    alto += (a - alto) * peso;
    longe += (l - longe) * peso;
    lado += (d - lado) * peso;
  };
  if (!o.semMovimento) {
    // Drible: chega perto para se ver o que o pé faz.
    if (!seguido) for (const d of tl.dribles) if (Math.abs(t - d.t) < emJogo(2.5)) misturar(0.85 * janela(t, d.t - emJogo(0.5), d.t + emJogo(0.7), emJogo(0.9), emJogo(1.1)), 5.2, 9.6, 2.4);
    for (const j of tl.janelas) {
      if (t < j.inicio - 40 || t > Math.max(j.fim, j.resolucao + emJogo(5.5))) continue;
      const l = j.lance;
      if (!seguido) {
        const parada = l.bolaParada;
        // Pênalti e falta: ângulo próprio, mais baixo e perto, com o gol inteiro no quadro.
        const naBola = janela(t, j.inicio, j.resolucao + emJogo(0.6), 24, 24);
        if (parada === 'PENALTI') {
          misturar(naBola, 8.6, 14.5, 3.4);
          foco.z += (Math.sign(foco.z || 1) * (FUNDO - 5) - foco.z) * naBola;
        } else if (parada === 'FALTA_DIRETA') misturar(naBola, 8.6, 15, 3.2);
        // Escanteio: quem cobra e a beira da área cabem juntos; depois a câmera corre com a bola.
        else if (parada === 'ESCANTEIO') misturar(naBola, 11.5, 17.5, -1);
        // Chute: aproxima um pouco até a bola chegar.
        if (FINALIZOU.has(l.tipo) && parada !== 'PENALTI') misturar(0.75 * janela(t, j.resolucao - emJogo(1.4), j.resolucao + emJogo(0.7), emJogo(1), emJogo(0.8)), 7, 14, 2.4);
        else if (l.tipo === 'DESARME' || l.tipo === 'FALTA') misturar(0.7 * janela(t, j.resolucao - emJogo(0.4), j.resolucao + emJogo(0.5), emJogo(0.9), emJogo(1)), 6.2, 11, 2.4);
      }
      if (l.tipo !== 'GOL') continue;
      const dt = emVivo(t - j.resolucao);
      if (dt >= 0 && dt < 0.5) tremor = 1 - dt / 0.5;
      // Só depois de a bola entrar: a cena sobe e a rede aparece acima da faixa do gol.
      sobe += 0.12 * janela(t, j.resolucao, j.resolucao + emJogo(0.8), emJogo(0.3), emJogo(0.8));
      // Comemoração: perto de quem marcou.
      if (!seguido && l.finalizador) {
        const palco = palcoDoGol(tl, j)!;
        const peso = janela(t, j.resolucao + emJogo(0.35), j.resolucao + emJogo(palco.segura), emJogo(0.65), emJogo(0.9));
        if (peso > 0) {
          foco.x += (mundoX(palco.pos) - foco.x) * peso;
          foco.z += (mundoZ(palco.pos) - foco.z) * peso;
          // Vai chegando devagar enquanto ele comemora.
          const chega = tl.visualT5 ? suave((dt - 0.9) / 2.6) : 0;
          misturar(peso, 4 - 0.5 * chega, 9.6 - 1.3 * chega, 2.4);
          fechada = Math.max(fechada, peso);
          lateral += (1 - lateral) * peso;
          mira += 0.5 * peso;
          puxa -= 0.5 * peso;
          sobe += 0.17 * peso;
        }
      }
    }
  }
  // Na meia volta a câmera sobe e se afasta um pouco, para não passar raspando nos bonecos.
  const virando = Math.sin(limitar(angulo / Math.PI) * Math.PI);
  alto += 3 * virando;
  const [s, c] = [Math.sin(angulo), Math.cos(angulo)];
  let [x, z] = [foco.x * lateral, foco.z];
  if (!seguido) {
    // A bola não escapa pela beira da tela: passou de dois terços do caminho, a câmera vai junto.
    const bola = media(t, 0.35, fim, (q) => tl.bolaNoInstante(q).pos);
    const fora = (bola.x - x) * c - (bola.z - z) * s;
    const cabe = Math.hypot(alto, longe) * MEIA_TELA * 0.6;
    const falta = Math.sign(fora) * Math.max(0, Math.abs(fora) - cabe) * (1 - fechada);
    x += falta * c;
    z -= falta * s;
  }
  const dt = (1 - tremor) * 0.5;
  return {
    pos: [x + lado * c + longe * s + Math.sin(dt * 70) * 0.38 * tremor, alto + Math.cos(dt * 55) * 0.27 * tremor, z + longe * c - lado * s],
    alvo: [x, mira, z - puxa * c],
    sobe,
  };
}
