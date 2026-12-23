/**
 * Disputa de pênaltis na Visão 3D. As cobranças (ordem, resultado, canto, hora do chute) são as da
 * Timeline; aqui muda só onde cada um fica: no 2D os Times esperam em fila no meio-campo e trocam de
 * lugar de um quadro para o outro, o que em 3D pareceria teletransporte. Só contas, tiradas do tempo.
 */
import type { Lado, SlotRef } from '@liga/sim';
import { F_CHUTE_PENALTI, F_RESOLUCAO_PENALTI, FIM_PENALTIS, INTRO_PENALTIS, instanteDaCobranca, resultadoDaCobranca } from '../penaltis.js';
import type { EstadoQuadro, JogadorNoQuadro, Ponto, Timeline } from '../timeline.js';
import type { Gesto } from './gestos.js';
import { alturaDoChute, montarDefesa, subidaDaBola, subidaDoChute, type ChuteNoGol } from './defesas.js';
import { emJogo, emVivo, limitar, suave } from './medidas.js';

/** A marca do pênalti pintada no gramado do 3D (a mesma distância do pênalti durante o jogo). */
export const MARCA_DO_PENALTI: Ponto = { x: 0.5, y: 0.11 };
const NO_GOL: Ponto = { x: 0.5, y: 0.02 };
/** Onde os Times esperam, abraçados, atrás da área. */
const FILA = 0.345;
/** O abraço do Time que venceu, na frente do gol. */
const FESTA: Ponto = { x: 0.5, y: 0.17 };
/** A arrumação dos Times e a corrida do vencedor (s de Ao Vivo). */
const ARRUMA = 3.2;
const CORRE_PARA_A_FESTA = 1.7;
const DT = 0.5;

const mistura = (a: Ponto, b: Ponto, f: number): Ponto => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
const igual = (a: SlotRef, b: SlotRef) => a.lado === b.lado && a.indice === b.indice;
const chave = (s: SlotRef) => `${s.lado}${s.indice}`;

export const naDisputa = (tl: Timeline, t: number): boolean => !!tl.disputa && t > tl.duracaoDoJogo;

/** Uma cobrança que acabou de se resolver, ou a festa do fim: quem comemora e onde sobe o confete. */
export interface FestaDaDisputa {
  s: number;
  lado: Lado;
  /** A bola entrou: a rede balança. */
  rede: boolean;
  dura: number;
  fim: boolean;
}

export class CenaDaDisputa {
  private readonly ultimo: EstadoQuadro;
  /** Quem está no campo, e a vaga de cada um na fila do seu Time. */
  private readonly vaga = new Map<string, number>();
  private readonly passo: number;
  private readonly comeco: number;
  private readonly fimDasCobrancas: number;

  constructor(private readonly tl: Timeline) {
    const d = tl.disputa!;
    this.ultimo = tl.estado(tl.duracaoDoJogo);
    this.passo = d.passo;
    this.comeco = d.inicio + INTRO_PENALTIS;
    this.fimDasCobrancas = this.comeco + d.cobrancas.length * d.passo;
    for (const lado of ['mandante', 'visitante'] as const) {
      let n = 0;
      tl.escalacoes[lado].jogadores.forEach((j, indice) => {
        const cobra = d.cobrancas.some((c) => igual(c.cobrador, { lado, indice }));
        if (!cobra && !tl.emCampo({ lado, indice }, tl.duracaoDoJogo)) return;
        this.vaga.set(`${lado}${indice}`, j.posicao === 'GOL' ? -1 : n++);
      });
    }
  }

  private casa(s: SlotRef): Ponto {
    const [sinal, k] = [s.lado === 'mandante' ? -1 : 1, this.vaga.get(chave(s))!];
    // O goleiro que não é da vez espera ao lado do gol.
    if (k < 0) return { x: 0.5 + sinal * 0.2, y: 0.035 };
    return { x: 0.5 + sinal * (0.055 + k * 0.031), y: FILA + (k % 2) * 0.004 };
  }

  /** Para onde a Timeline manda a bola (`x`) e, no gol, para que lado o goleiro cai. */
  private bate(k: number): { x: number; cai: number } {
    const { tl } = this;
    const quadro = tl.estado(instanteDaCobranca(tl.disputa!, k, F_RESOLUCAO_PENALTI));
    const g = quadro.jogadores.find((j) => igual(j.slot, tl.disputa!.cobrancas[k]!.goleiro));
    return { x: quadro.bola.x, cai: Math.sign((g?.pos.x ?? 0.5) - 0.5) || 1 };
  }
  private readonly batidas = new Map<number, { x: number; cai: number }>();
  private batida(k: number): { x: number; cai: number } {
    let b = this.batidas.get(k);
    if (!b) this.batidas.set(k, (b = this.bate(k)));
    return b;
  }

  private lugar(s: SlotRef, t: number): Ponto {
    const { tl, passo } = this;
    const d = tl.disputa!;
    const u = (t - this.comeco) / passo;
    let p = this.casa(s);
    d.cobrancas.forEach((c, k) => {
      if (u < k - 0.3 && k > 0) return;
      if (igual(s, c.goleiro)) {
        const fica = (k === 0 ? 1 : suave((u - k + 0.12) / 0.32)) * (1 - suave((u - k - 0.93) / 0.32));
        // O mergulho em si é do gesto, que voa mais longe que o canto da batida: aqui ele volta um pouco.
        const voa = suave((u - k - 0.52) / (F_RESOLUCAO_PENALTI - 0.52)) * (1 - suave((u - k - 0.9) / 0.1));
        if (fica > 0) p = mistura(p, { x: NO_GOL.x + this.batida(k).cai * -0.02 * voa, y: NO_GOL.y }, fica);
      }
      if (igual(s, c.cobrador)) {
        const espera = { x: 0.485, y: MARCA_DO_PENALTI.y + 0.05 };
        const chuta = { x: 0.494, y: MARCA_DO_PENALTI.y + 0.012 };
        const vai = suave((u - k + 0.25) / 0.6) * (1 - suave((u - k - 0.86) / 0.45));
        if (vai > 0) p = mistura(p, mistura(espera, chuta, suave((u - k - 0.42) / (F_CHUTE_PENALTI - 0.42))), vai);
      }
    });
    if (t > this.fimDasCobrancas && s.lado === d.vencedor) {
      const k = this.vaga.get(chave(s))!;
      const [fila, coluna] = [Math.floor((k + 1) / 4), (k + 1) % 4];
      p = mistura(p, { x: FESTA.x + (coluna - 1.5 + (fila % 2) * 0.5) * 0.047, y: FESTA.y - fila * 0.026 }, suave(emVivo(t - this.fimDasCobrancas) / CORRE_PARA_A_FESTA));
    }
    // Do lugar em que o jogo acabou até a fila.
    const arruma = suave(emVivo(t - d.inicio) / ARRUMA);
    if (arruma < 1) {
      const antes = this.ultimo.jogadores.find((j) => !j.saindo && igual(j.slot, s));
      if (antes) p = mistura(antes.pos, p, arruma);
    }
    return p;
  }

  bola(t: number): { pos: Ponto; altura: number } {
    const d = this.tl.disputa!;
    const e = this.tl.estado(t);
    const u = (t - this.comeco) / this.passo;
    const k = Math.floor(u);
    if (u < 0) return { pos: mistura(this.ultimo.bola, MARCA_DO_PENALTI, suave(emVivo(t - d.inicio) / ARRUMA)), altura: 0 };
    if (k >= d.cobrancas.length) return { pos: MARCA_DO_PENALTI, altura: 0 };
    // Do pé até o gol, a marca do 3D fica mais perto que a do 2D.
    const y = e.bola.y < 0.03 ? e.bola.y : 0.03 + ((e.bola.y - 0.03) * (MARCA_DO_PENALTI.y - 0.03)) / 0.095;
    return { pos: { x: e.bola.x, y }, altura: e.bolaAltura };
  }

  /** O quadro da Timeline com cada um no seu lugar do 3D. */
  estado(e: EstadoQuadro, t: number): EstadoQuadro {
    const b = this.bola(t);
    const jogadores: JogadorNoQuadro[] = e.jogadores
      .filter((j) => this.vaga.has(chave(j.slot)))
      .map((j) => {
        const [pos, antes] = [this.lugar(j.slot, t), this.lugar(j.slot, Math.max(this.tl.duracaoDoJogo, t - DT))];
        return { ...j, pos, vel: { x: (pos.x - antes.x) / DT, y: (pos.y - antes.y) / DT }, olhar: b.pos };
      });
    const f = suave(emVivo(t - this.tl.disputa!.inicio) / ARRUMA);
    const doJogo = this.ultimo.juiz;
    const juiz = e.juiz && doJogo && f < 1 ? { ...e.juiz, pos: mistura(doJogo.pos, e.juiz.pos, f), vel: { x: (e.juiz.pos.x - doJogo.pos.x) / emJogo(ARRUMA), y: (e.juiz.pos.y - doJogo.pos.y) / emJogo(ARRUMA) } } : e.juiz;
    return { ...e, jogadores, bola: b.pos, bolaAltura: b.altura, juiz };
  }

  /** Está na fila, esperando a vez (abraçado com os companheiros)? */
  naFila(j: JogadorNoQuadro, t: number): boolean {
    return this.vaga.get(chave(j.slot))! >= 0 && Math.abs(j.pos.y - FILA) < 0.006 && t < this.fimDasCobrancas;
  }

  private chute(k: number): ChuteNoGol {
    const d = this.tl.disputa!;
    return { sai: instanteDaCobranca(d, k, F_CHUTE_PENALTI), chega: instanteDaCobranca(d, k, F_RESOLUCAO_PENALTI), alto: alturaDoChute(this.tl.resultado.seed, 500 + k), gol: d.cobrancas[k]!.convertida };
  }

  /** Quanto a bola sobe além da altura da Timeline (só no gol e na defesa). */
  subida(t: number): number {
    const d = this.tl.disputa!;
    const k = Math.floor((t - this.comeco) / this.passo);
    if (!d.cobrancas[k]) return 0;
    const como = resultadoDaCobranca(d, k, this.tl.resultado.seed);
    return como === 'GOL' || como === 'DEFESA' ? subidaDoChute(this.chute(k), t) : 0;
  }

  /** O chute de quem cobra e o voo do goleiro. */
  gestos(t: number): Map<string, Gesto> {
    const mapa = new Map<string, Gesto>();
    const d = this.tl.disputa!;
    const u = (t - this.comeco) / this.passo;
    for (const k of [Math.floor(u) - 1, Math.floor(u)]) {
      const c = d.cobrancas[k];
      if (!c) continue;
      const pega = resultadoDaCobranca(d, k, this.tl.resultado.seed) === 'DEFESA';
      mapa.set(chave(c.cobrador), { tipo: 'CHUTE', slot: c.cobrador, contato: instanteDaCobranca(d, k, F_CHUTE_PENALTI), lado: 1, alto: 0 });
const chute = this.chute(k);
      const lado = this.batida(k).cai;
      const { defesa, contato } = montarDefesa(
        { ...chute, pega },
        // Vencido, ele cai para onde a Timeline manda.
        { bola: (x) => this.bola(x).pos, goleiro: (x) => ({ x: NO_GOL.x + (x < chute.chega ? 0 : lado * 0.03), y: NO_GOL.y }) },
        null,
      );
      mapa.set(chave(c.goleiro), { tipo: 'DEFESA', slot: c.goleiro, contato, lado, alto: 0, defesa });
    }
    return mapa;
  }

  festa(t: number): FestaDaDisputa | null {
    const d = this.tl.disputa!;
    if (t >= this.fimDasCobrancas) return { s: emVivo(t - this.fimDasCobrancas), lado: d.vencedor, rede: false, dura: emVivo(FIM_PENALTIS) + 9, fim: true };
    const k = Math.floor((t - this.comeco) / this.passo);
    const c = d.cobrancas[k];
    const s = c ? emVivo(t - instanteDaCobranca(d, k)) : -1;
    if (!c || s < 0) return null;
    const gol = c.convertida;
    return { s, lado: gol ? c.lado : c.goleiro.lado, rede: gol, dura: emVivo(this.passo * (1 - F_RESOLUCAO_PENALTI)) - 0.35, fim: false };
  }

  /** Quanto a câmera já saiu do jogo (0 a 1), quanto está nas cobranças e quanto está na festa do fim. */
  momento(t: number): { chegou: number; cobranca: number; fim: number } {
    const d = this.tl.disputa!;
    return {
      chegou: suave(emVivo(t - d.inicio) / 2.6),
      cobranca: suave((t - this.comeco + emJogo(1.3)) / emJogo(1.8)),
      fim: suave(emVivo(t - this.fimDasCobrancas - emJogo(0.2)) / 1.5),
    };
  }
}

const cenas = new WeakMap<Timeline, CenaDaDisputa>();
export function cenaDaDisputa(tl: Timeline): CenaDaDisputa {
  let c = cenas.get(tl);
  if (!c) cenas.set(tl, (c = new CenaDaDisputa(tl)));
  return c;
}

/** A bola em qualquer instante, com a disputa. `sobe`: quanto o chute no gol vai acima da altura da Timeline (unidades do mundo). */
export function bolaEm(tl: Timeline, t: number): { pos: Ponto; altura: number; cabeca: number; sobe: number } {
  if (naDisputa(tl, t)) return { ...cenaDaDisputa(tl).bola(t), cabeca: 0, sobe: cenaDaDisputa(tl).subida(t) };
  return { ...tl.bolaNoInstante(limitar(t, 0, tl.duracaoDoJogo)), sobe: subidaDaBola(tl, t) };
}
