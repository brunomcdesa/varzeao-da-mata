/**
 * Gestos dos bonecos da Visão 3D: que pose cada junta tem em cada instante. Só contas (sem three.js),
 * tudo tirado do tempo de jogo, para o Ao Vivo, o Replay e um salto na barra darem a mesma cena.
 */
import type { SlotRef } from '@liga/sim';
import type { AcaoNoTempo, Timeline } from '../timeline.js';
import { COM_A_BOLA, chavesDaDefesa, chutesNoGol, montarDefesa, type Defesa } from './defesas.js';
import { LARGURA, COMPRIMENTO, alturaDaBola, emJogo, emVivo, limitar, suave } from './medidas.js';

/** s estica o braço (a defesa no limite); q quadril, j joelho, o ombro (frente/trás), a ombro (abre), c cotovelo (E/D); t tronco, h cabeça; y, dx, dz e r movem o corpo todo. */
export const JUNTAS = ['qE', 'qD', 'jE', 'jD', 'oE', 'oD', 'aE', 'aD', 'cE', 'cD', 'gE', 'gD', 'pE', 'pD', 'tx', 'ty', 'tz', 'hx', 'hy', 'hz', 'y', 'rx', 'ry', 'rz', 'dx', 'dz', 'sE', 'sD'] as const;
export type Junta = (typeof JUNTAS)[number];
export type Pose = Partial<Record<Junta, number>>;
type Chaves = [number, Pose][];

export type TipoDeGesto = 'CHUTE' | 'PASSE' | 'CABECEIO' | 'DEFESA' | 'QUEDA' | 'CARRINHO' | 'ARREMESSO' | 'GINGA' | 'DOMINIO' | 'REPOE' | 'BOTE' | 'TOQUINHO' | 'CAVADINHA' | 'ELASTICO' | 'CANETADO' | 'ENCOBERTO';
export interface Gesto {
  tipo: TipoDeGesto;
  slot: SlotRef;
  /** Instante do toque na bola (s de jogo). */
  contato: number;
  /** Para que lado do campo (x) o goleiro pula, ou para que lado do corpo é a ginga: -1 ou 1. */
  lado: number;
  /** Altura do salto. */
  alto: number;
  /** Na DEFESA: que defesa é. */
  defesa?: Defesa;
}

/** Quadros-chave de cada gesto, em s de Ao Vivo antes e depois do toque na bola. */
export function chaves(g: Pick<Gesto, 'tipo' | 'lado' | 'alto' | 'defesa'>): Chaves {
  const [d, h] = [g.lado, g.alto];
  switch (g.tipo) {
    case 'CHUTE':
      return [
        [-0.55, {}],
        [-0.38, { qE: -0.6, jE: 0.5, qD: 0.4, jD: 0.6, tx: 0.2, aE: 0.8 }],
        [-0.16, { qD: 1.2, jD: 1.9, qE: -0.35, jE: 0.35, tx: 0.05, ty: -0.45, aE: 1.5, aD: 0.6, oD: 0.8, cD: -0.6 }],
        [0, { qD: -0.75, jD: 0.15, qE: 0.1, jE: 0.4, tx: 0.2, ty: 0.15, aE: 1.3, aD: 0.7, hx: 0.3 }],
        [0.2, { qD: -1.9, jD: 0.1, qE: 0.3, tx: -0.3, ty: 0.55, y: 0.3, aE: 1.1, oD: -0.9, oE: 0.7 }],
        [0.48, { qD: -0.5, jD: 0.5, qE: -0.3, jE: 0.6, tx: 0.2 }],
        [0.75, {}],
      ];
    case 'PASSE':
      return [
        [-0.35, {}],
        [-0.14, { qD: 0.6, jD: 0.8, tx: 0.1, ty: -0.2, aE: 0.7 }],
        [0, { qD: -0.55, jD: 0.2, tx: 0.1, ty: 0.15, aE: 0.8 }],
        [0.16, { qD: -0.95, jD: 0.15, ty: 0.25, aE: 0.6 }],
        [0.4, {}],
      ];
    case 'CABECEIO':
      return [
        [-0.62, {}],
        [-0.42, { qE: -0.8, jE: 1.5, qD: -0.8, jD: 1.5, tx: 0.45, y: -0.25, oE: 0.9, oD: 0.9 }],
        [-0.18, { y: h * 0.75, tx: -0.45, hx: -0.4, oE: -0.9, oD: -0.9, aE: 1, aD: 1, jE: 1.1, jD: 0.7, cE: -0.8, cD: -0.8 }],
        [0, { y: h, tx: 0.45, hx: 0.6, oE: 0.5, oD: 0.5, aE: 1.3, aD: 1.3, jE: 0.6, jD: 0.6 }],
        [0.28, { y: h * 0.4, tx: 0.35, hx: 0.3, aE: 0.9, aD: 0.9 }],
        [0.48, { qE: -0.6, jE: 1.2, qD: -0.6, jD: 1.2, y: -0.18, tx: 0.3, aE: 0.5, aD: 0.5 }],
        [0.75, {}],
      ];
    case 'DEFESA':
      return chavesDaDefesa(g.defesa!);
    case 'BOTE':
      // Abaixa, estica o pé na bola, não acha nada e se recompõe.
      return [
        [-0.45, {}],
        [-0.22, { qE: -0.7, qD: -0.6, jE: 1.15, jD: 1.2, y: -0.2, tx: 0.42, hx: -0.25, aE: 0.9, aD: 0.9, cE: -0.5, cD: -0.5 }],
        [0, { qD: -1.25, jD: 0.12, pD: 0.18, qE: 0.45, jE: 0.95, y: -0.3, tx: 0.3, ty: -0.25, hx: 0.1, aE: 1.35, aD: 1.1, oE: -0.5, oD: 0.5, cE: -0.3, cD: -0.3 }],
        [0.16, { qD: -1.05, jD: 0.3, pD: 0.3, qE: 0.55, jE: 1.15, y: -0.34, tx: 0.48, ty: 0.2, aE: 1.5, aD: 1.4, rz: -0.12 }],
        [0.45, { qD: -0.5, jD: 0.8, qE: -0.2, jE: 0.7, y: -0.14, tx: 0.35, aE: 0.7, aD: 0.7 }],
        [0.8, {}],
      ];
    case 'REPOE':
      // O goleiro repõe com a mão, por baixo.
      return [
        [-0.4, COM_A_BOLA],
        [-0.17, { oD: 0.95, aD: 0.3, cD: -0.15, oE: -0.7, aE: 0.35, cE: -0.5, tx: 0.3, ty: -0.45, qE: -0.55, jE: 0.6, qD: 0.35, jD: 0.5 }],
        [0, { oD: -0.75, aD: 0.12, cD: -0.1, oE: 0.3, aE: 0.5, tx: 0.55, ty: 0.25, qE: -0.95, jE: 1.05, qD: 0.5, jD: 0.9, y: -0.2 }],
        [0.2, { oD: -1.7, aD: 0.15, oE: 0.5, aE: 0.5, tx: 0.3, ty: 0.35, qE: -0.6, jE: 0.7, qD: 0.3, jD: 0.7, y: -0.08 }],
        [0.5, {}],
      ];
    case 'QUEDA':
      return [
        [-0.12, {}],
        [0.08, { rx: 0.45, y: 0.45, oE: -1.6, oD: -2.2, aE: 1, aD: 0.6, qD: 0.9, jD: 1.3, dz: 0.3 }],
        [0.34, { rx: 1.5, y: 0.4, oE: -2.6, oD: -2.6, cE: -0.5, qD: 0.2, jE: 0.9, jD: 0.4, dz: 0.9 }],
        [0.6, { rx: 1.45, rz: 0.5, y: 0.45, oE: -0.4, oD: -0.4, aE: 0.6, jE: 1.8, qE: -0.8, hx: -0.3, dz: 1 }],
        [1.3, { rx: 1.5, rz: 0.9, y: 0.45, qE: -1.3, jE: 2.1, oE: -1.2, oD: -1.2, cE: -1.4, cD: -1.4, dz: 1 }],
        [2.1, { rx: 1.5, rz: 0.7, y: 0.45, qE: -1.1, jE: 1.9, dz: 1 }],
        [2.7, {}],
      ];
    case 'CARRINHO': {
      const chao: Pose = { rx: -1.2, y: 0.12, qD: -0.45, jD: 0.05, qE: 0.3, jE: 1.9, oE: 0.9, aE: 1.3, aD: 0.8, tx: 0.3, hx: 0.4 };
      return [
        [-0.45, {}],
        [-0.22, { rx: -0.45, qD: -0.8, qE: 0.3, jE: 0.9, y: 0.05 }],
        [0, { ...chao, dz: 0.3 }],
        [0.45, { ...chao, dz: 0.7 }],
        [0.75, { rx: -0.4, y: 0.1, qE: -0.8, jE: 1.6, dz: 0.5 }],
        [1.05, {}],
      ];
    }
    case 'GINGA':
      // Drible (T5): passa o pé por cima da bola com o corpo caindo para um lado e arranca para o outro.
      return [
        [-0.75, {}],
        [-0.5, { qE: -0.5, qD: -0.5, jE: 0.95, jD: 0.95, y: -0.12, tx: 0.3, aE: 0.8, aD: 0.8, rz: -d * 0.1 }],
        [-0.28, { rz: d * 0.26, dx: -d * 0.3, ty: d * 0.45, y: -0.14, tx: 0.3, hx: 0.15, aE: 1.15, aD: 1.15, ...(d > 0 ? { qE: -0.95, pE: 0.6, jE: 0.6, qD: -0.4, jD: 1 } : { qD: -0.95, pD: 0.6, jD: 0.6, qE: -0.4, jE: 1 }) }],
        [-0.06, { rz: -d * 0.28, dx: d * 0.25, ty: -d * 0.5, y: -0.16, tx: 0.42, aE: 1, aD: 1, ...(d > 0 ? { qE: 0.45, pE: 0.45, jE: 0.35, qD: -0.7, jD: 1.1 } : { qD: 0.45, pD: 0.45, jD: 0.35, qE: -0.7, jE: 1.1 }) }],
        [0.22, { rz: -d * 0.14, tx: 0.5, hx: -0.2 }],
        [0.5, {}],
      ];
    case 'TOQUINHO':
      // Caneta e drible da vaca: um toque curto com o bico, e sai correndo para o lado.
      return [
        [-0.32, {}],
        [-0.13, { qD: 0.45, jD: 1, qE: -0.3, jE: 0.5, y: -0.08, tx: 0.2, aE: 0.8, aD: 0.6 }],
        [0, { qD: -0.7, jD: 0.2, qE: -0.1, jE: 0.4, tx: 0.15, hx: 0.25, aE: 1.05, aD: 0.8 }],
        [0.14, { qD: -0.95, jD: 0.45, tx: 0.25, rz: -d * 0.22, dx: d * 0.12, aE: 1.1, aD: 0.9 }],
        [0.42, {}],
      ];
    case 'ELASTICO':
      // Empurra a bola para fora com um lado do pé e, sem tirá-lo dela, puxa de volta com o outro.
      return [
        [-0.72, {}],
        [-0.5, { qE: -0.45, qD: -0.45, jE: 0.9, jD: 0.9, y: -0.12, tx: 0.3, aE: 0.9, aD: 0.9 }],
        [-0.3, { rz: d * 0.2, dx: -d * 0.22, ty: d * 0.35, y: -0.15, tx: 0.32, hx: 0.3, aE: 1.25, aD: 1.25, ...(d > 0 ? { qE: -0.75, pE: 0.65, jE: 0.35, qD: -0.35, jD: 0.9 } : { qD: -0.75, pD: 0.65, jD: 0.35, qE: -0.35, jE: 0.9 }) }],
        [-0.12, { rz: -d * 0.26, dx: d * 0.2, ty: -d * 0.45, y: -0.15, tx: 0.38, hx: 0.25, aE: 1.1, aD: 1.1, ...(d > 0 ? { qE: -0.85, pE: -0.4, jE: 0.3, qD: -0.3, jD: 0.95 } : { qD: -0.85, pD: -0.4, jD: 0.3, qE: -0.3, jE: 0.95 }) }],
        [0.12, { rz: -d * 0.12, tx: 0.45 }],
        [0.4, {}],
      ];
    case 'CAVADINHA':
      // Chapéu: o pé entra por baixo da bola e a levanta, com o corpo para trás.
      return [
        [-0.36, {}],
        [-0.16, { qD: 0.35, jD: 1.05, qE: -0.35, jE: 0.6, y: -0.12, tx: 0.3, hx: 0.3, aE: 0.8, aD: 0.7 }],
        [0, { qD: -0.6, jD: 0.15, qE: -0.2, jE: 0.5, y: -0.1, tx: 0.05, hx: 0.2, aE: 1.1, aD: 0.9 }],
        [0.16, { qD: -1.25, jD: 0.5, qE: 0.05, jE: 0.25, tx: -0.18, hx: -0.3, aE: 1.25, aD: 1.1 }],
        [0.36, { qD: -0.4, jD: 0.6, tx: 0.2, hx: -0.45, aE: 0.8, aD: 0.8 }],
        [0.6, {}],
      ];
    case 'CANETADO':
      // Vai no bote com as pernas abertas, fecha tarde, olha para trás e se vira.
      return [
        [-0.6, {}],
        [-0.3, { pE: 0.4, pD: 0.4, qE: -0.35, qD: -0.3, jE: 0.55, jD: 0.5, y: -0.08, tx: 0.3, aE: 0.8, aD: 0.8, cE: -0.4, cD: -0.4 }],
        [0, { pE: 0.52, pD: 0.52, qE: -0.3, qD: -0.3, jE: 0.5, jD: 0.5, y: -0.08, tx: 0.32, hx: 0.45, aE: 1, aD: 1, cE: -0.3, cD: -0.3 }],
        [0.17, { pE: 0.05, pD: 0.05, qE: -0.35, qD: -0.35, jE: 0.7, jD: 0.7, y: -0.09, tx: 0.42, hx: 0.6, aE: 0.55, aD: 0.55, cE: -0.5, cD: -0.5 }],
        [0.4, { ty: 0.7 * d, tx: 0.1, hx: 0, jE: 0.35, jD: 0.35, qE: -0.15, qD: -0.15, aE: 0.5, aD: 0.5 }],
        [0.75, {}],
      ];
    case 'ENCOBERTO':
      // Recua um passo com a cabeça para trás, seguindo a bola que passa longe por cima.
      return [
        [-0.5, {}],
        [-0.25, { qE: -0.3, qD: 0.15, jE: 0.55, jD: 0.45, y: -0.06, tx: 0.05, hx: -0.35, aE: 0.5, aD: 0.5, cE: -0.4, cD: -0.4 }],
        [0, { qE: -0.15, qD: 0.3, jE: 0.4, jD: 0.5, y: -0.05, tx: -0.22, hx: -0.75, aE: 0.75, aD: 0.75, cE: -0.3, cD: -0.3 }],
        [0.25, { ty: 0.5 * d, tx: -0.1, hx: -0.6, jE: 0.4, jD: 0.4, qE: -0.15, qD: -0.1, aE: 0.6, aD: 0.6 }],
        [0.6, {}],
      ];
    case 'DOMINIO':
      // Amortece com o pé de dentro, olhando a bola.
      return [
        [-0.32, {}],
        [-0.06, { qD: -0.75, jD: 0.45, pD: 0.32, qE: -0.2, jE: 0.4, tx: 0.12, hx: 0.3, aE: 0.95, aD: 0.7 }],
        [0.1, { qD: -0.3, jD: 0.6, pD: 0.2, qE: -0.3, jE: 0.5, tx: 0.2, hx: 0.35, aE: 0.8, aD: 0.6 }],
        [0.32, {}],
      ];
    case 'ARREMESSO':
      return [
        [-0.6, {}],
        [-0.3, { oE: -2.9, oD: -2.9, cE: -1, cD: -1, tx: -0.3 }],
        [0, { oE: -2.2, oD: -2.2, cE: -0.2, cD: -0.2, tx: 0.35 }],
        [0.35, {}],
      ];
  }
}

function entre(k: Chaves, tau: number): Pose {
  let i = 0;
  while (i < k.length - 2 && tau > k[i + 1]![0]) i++;
  const [t0, a] = k[i]!;
  const [t1, b] = k[i + 1]!;
  const f = suave((tau - t0) / (t1 - t0));
  const p: Pose = {};
  for (const n of JUNTAS) p[n] = (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * f;
  return p;
}

/** A pose do gesto no instante `t` (s de jogo) e o quanto ela vale (0 a 1), ou null fora dele. */
export function poseDoGesto(g: Gesto, t: number): { pose: Pose; peso: number } | null {
  const k = chaves(g);
  const tau = emVivo(t - g.contato);
  const [ini, fim] = [k[0]![0], k[k.length - 1]![0]];
  if (tau <= ini || tau >= fim) return null;
  // Quem agarrou só larga a bola na reposição: uma pose emenda na outra.
  const [entra, sai] = [g.tipo !== 'REPOE', g.defesa?.segura == null];
  return { pose: entre(k, tau), peso: Math.min(1, entra ? (tau - ini) / 0.12 : 1, sai ? (fim - tau) / 0.15 : 1) };
}

/** Até quanto antes e depois do toque um gesto aparece (s de jogo). */
const FOLGA = emJogo(2.8);

/** Gestos da Partida, calculados aos poucos e guardados: cada ação da Timeline vira um gesto. */
export class Gestos {
  private readonly guardados = new Map<string, Gesto | null>();
  constructor(private readonly tl: Timeline) {}

  /** O gesto de cada lugar em `t`; se dois se encontram, vale o de toque mais próximo. */
  em(t: number): Map<string, Gesto> {
    const mapa = new Map<string, Gesto>();
    for (const a of this.tl.acoesPerto(t, FOLGA)) {
      const g = this.gestoDe(a);
      if (!g || !poseDoGesto(g, t)) continue;
      const k = `${a.slot.lado}${a.slot.indice}`;
      const outro = mapa.get(k);
      if (!outro || Math.abs(g.contato - t) < Math.abs(outro.contato - t)) mapa.set(k, g);
    }
    // Os passos da construção da T5: a ginga do drible e o domínio de quem recebe.
    for (const { passo: p, inicio, fim } of this.tl.passosPerto(t, FOLGA)) {
      const [quem, tipo] = p.tipo === 'DRIBLE' ? [p.de, 'GINGA' as const] : p.tipo === 'TOQUE' && p.ok && p.para ? [p.para, 'DOMINIO' as const] : [null, null];
      if (tipo === 'GINGA' && this.tl.dribles.some((d) => d.t > inicio && d.t < fim && d.dono.lado === quem!.lado && d.dono.indice === quem!.indice)) continue;
      if (!quem || mapa.has(`${quem.lado}${quem.indice}`)) continue;
      const k = `${quem.lado}${quem.indice}|${tipo}|${inicio.toFixed(2)}`;
      let g = this.guardados.get(k);
      if (!g) {
        const base = { slot: quem, alto: 0, lado: Math.sin(inicio) >= 0 ? 1 : -1 };
        const contato = tipo === 'GINGA' ? inicio + (fim - inicio) * 0.44 : this.maisPerto(quem, inicio + (fim - inicio) * 0.35, fim);
        this.guardados.set(k, (g = { ...base, tipo, contato }));
      }
      if (poseDoGesto(g, t)) mapa.set(`${quem.lado}${quem.indice}`, g);
    }
    return mapa;
  }

  private gestoDe(a: AcaoNoTempo): Gesto | null {
    const k = `${a.slot.lado}${a.slot.indice}|${a.acao}|${a.inicio.toFixed(2)}`;
    let g = this.guardados.get(k);
    if (g === undefined) this.guardados.set(k, (g = this.montar(a)));
    return g;
  }

  private montar(a: AcaoNoTempo): Gesto | null {
    const { tl } = this;
    const goleiro = tl.escalacoes[a.slot.lado].jogadores[a.slot.indice]?.posicao === 'GOL';
    const base = { slot: a.slot, lado: 1, alto: 0 };
    if (a.acao === 'CARRINHO') return { ...base, tipo: 'CARRINHO', contato: a.inicio + 3 };
    if (a.acao === 'MERGULHO' && !goleiro) return { ...base, tipo: 'QUEDA', contato: a.inicio + 1.5 };
    if (a.acao === 'MERGULHO') {
      const c = chutesNoGol(tl).find((x) => Math.abs(x.chega - a.fim) < emJogo(0.8));
      const [bola, dele] = [(t: number) => tl.bolaNoInstante(t).pos, (t: number) => tl.posicaoNoInstante(a.slot, t)];
      // Bola para fora: ele vai, e ela passa.
      const chute = c ? { ...c, pega: !c.gol } : { sai: a.inicio - emJogo(0.15), chega: Math.max(a.inicio + emJogo(0.2), a.fim - 6), alto: limitar(alturaDaBola(tl.bolaNoInstante(a.fim - 6).altura), 0.3, 2.4), pega: false, fora: true };
      // Defesa que vira Rebote (ADR-0225) é sempre espalmada: ele nunca segura a bola.
      const espalma = c && tl.janelas.some((j, i) => j.resolucao === c.chega && tl.janelas[i + 1]?.lance.rebote);
      const solta = c && !c.gol && !espalma ? this.quandoSolta(a.slot, c.chega) : null;
      const { defesa, contato } = montarDefesa(chute, { bola, goleiro: dele }, solta);
      return { ...base, tipo: 'DEFESA', contato, defesa };
    }
    if (a.acao !== 'CHUTE' && a.acao !== 'PASSE' && a.acao !== 'CABECEIO' && a.acao !== 'ARREMESSO') return null;
    const contato = a.sai ?? this.maisPerto(a.slot, a.inicio, a.fim);
    // Goleiro que estava com a bola na mão repõe com a mão.
    if (a.acao === 'PASSE' && goleiro && chutesNoGol(tl).some((c) => !c.gol && c.chega < contato && Math.abs((this.quandoSolta(a.slot, c.chega) ?? -99) - contato) < emJogo(0.25))) return { ...base, tipo: 'REPOE', contato };
    return { ...base, tipo: a.acao, contato, alto: a.acao === 'CABECEIO' ? 0.55 : 0 };
  }

  /** Até quando o goleiro fica com a bola depois da defesa, ou null se ela nem parou na mão dele. */
  private quandoSolta(slot: SlotRef, chega: number): number | null {
    for (let t = chega; t < chega + emJogo(4); t += 0.5) {
      const [b, p] = [this.tl.bolaNoInstante(t).pos, this.tl.posicaoNoInstante(slot, t)];
      if (Math.hypot((b.x - p.x) * LARGURA, (b.y - p.y) * COMPRIMENTO) > 1.2) return t - chega > emJogo(0.3) ? t - 0.5 : null;
    }
    return chega + emJogo(4);
  }

  /** Quando a bola passa mais perto de um Jogador. */
  private maisPerto(slot: SlotRef, de: number, ate: number): number {
    let [melhor, menor] = [de, Infinity];
    for (let k = 0; k <= 24; k++) {
      const t = de + ((ate - de) * k) / 24;
      const [b, p] = [this.tl.bolaNoInstante(t).pos, this.tl.posicaoNoInstante(slot, t)];
      const d = Math.hypot((b.x - p.x) * LARGURA, (b.y - p.y) * COMPRIMENTO);
      if (d < menor) [melhor, menor] = [t, d];
    }
    return melhor;
  }
}

/** Que pernas (esquerda, direita) o gesto tira do chão: 1 = segue a pose; 0 = continua pisando. */
export function pernasLivres(g: Pick<Gesto, 'tipo' | 'lado'>): [number, number] {
  switch (g.tipo) {
    case 'CHUTE':
    case 'PASSE':
    case 'DOMINIO':
    case 'BOTE':
      return [0, 1];
    case 'GINGA':
      return g.lado > 0 ? [1, 0] : [0, 1];
    case 'ARREMESSO':
    case 'REPOE':
      return [0, 0];
    default:
      return [1, 1];
  }
}

/** Disparada (T5, ADR-0213): 50 px por s do 2D, em unidades do mundo. */
const DISPARADA = 7.5;

/** Para onde o corpo olha: devagar, ou recuando sem pressa, para a bola; correndo, para onde vai (o `rumoDaT5` do 2D). */
export const olhaABola = (v: number, vai: number, olha: number): boolean => v < 4.5 || (v < 11.25 && Math.cos(vai - olha) < 0);

/** O jeito de correr de cada um: quanto o braço vai, quanto o cotovelo abre, quanto o tronco gira e cai para a frente. */
export interface JeitoDeCorrer {
  braco: number;
  abre: number;
  gira: number;
  cai: number;
}
export const jeitoDe = (n: number): JeitoDeCorrer => {
  const r = (k: number) => Math.sin(n * 127.1 + k * 311.7) * 0.5 + 0.5;
  return { braco: 0.82 + 0.36 * r(1), abre: 0.32 * r(2), gira: 0.75 + 0.5 * r(3), cai: 0.12 * r(4) - 0.05 };
};
const COMUM: JeitoDeCorrer = { braco: 1, abre: 0.12, gira: 1, cai: 0 };

/**
 * Corrida ou caminhada, do quadril para cima (as pernas são dos `Passos`; as daqui valem quando o pé está solto).
 * `fase` em radianos: sen = -1 com a perna esquerda toda à frente. `v`, velocidade; `frente` e `lateral`, para onde
 * anda em relação ao rumo do corpo (frente: 1 = para a frente, -1 = de costas; lateral: 1 = para a direita dele).
 */
export function correr(fase: number, v: number, frente: number, lateral = 0, jeito: JeitoDeCorrer = COMUM): Pose {
  const [s, c] = [Math.sin(fase), Math.cos(fase)];
  const forca = suave(v / 7);
  const dispara = suave((v - DISPARADA * 0.75) / (DISPARADA * 0.5)) * Math.max(0, frente);
  // De lado, a perna abre e fecha em vez de ir à frente e atrás.
  const deLado = suave((Math.abs(lateral) - 0.5) / 0.4);
  const reto = 1 - deLado * 0.75;
  const abre = (0.32 + 0.6 * forca + 0.2 * dispara) * reto;
  const sentido = frente >= 0 ? 1 : -0.7;
  const dobra = 0.5 + 1.2 * forca + 0.35 * dispara;
  const costas = Math.max(0, -frente) * forca;
  const base = deLado + costas;
  // Braço contrário à perna. Vai mais para trás do que para a frente; o cotovelo fecha na frente e abre atrás.
  const vai = (0.34 + 0.62 * forca + 0.24 * dispara) * jeito.braco * reto;
  const [oE, oD] = [-s * vai + 0.16 * forca, s * vai + 0.16 * forca];
  const cotovelo = 0.35 + 1.15 * forca + 0.1 * dispara;
  const fecha = (0.14 + 0.3 * forca) * reto;
  // Quadril e ombros giram ao contrário um do outro, e a cabeça desfaz o giro: continua olhando para a frente.
  const quadril = -s * (0.09 + 0.13 * forca + 0.05 * dispara) * reto * sentido;
  const ombros = s * (0.1 + 0.17 * forca + 0.1 * dispara) * jeito.gira * reto;
  // O corpo passa para cima do pé que está no chão.
  const peso = Math.cos(fase + 0.35);
  const tomba = peso * (0.055 - 0.02 * forca);
  const cai = 0.04 + (0.17 * forca + jeito.cai * forca) * Math.max(0, frente) + 0.14 * dispara + 0.12 * base;
  return {
    qE: s * abre * sentido - 0.1 * forca - Math.max(0, -s) * 0.3 * dispara - 0.2 * base,
    qD: -s * abre * sentido - 0.1 * forca - Math.max(0, s) * 0.3 * dispara - 0.2 * base,
    jE: 0.15 + Math.max(0, -c * sentido) * dobra * (1 - deLado * 0.5) + 0.35 * base,
    jD: 0.15 + Math.max(0, c * sentido) * dobra * (1 - deLado * 0.5) + 0.35 * base,
    pE: 0.04 + deLado * 0.3 * forca * (1 + s),
    pD: 0.04 + deLado * 0.3 * forca * (1 + s),
    oE,
    oD,
    aE: 0.14 + 0.1 * forca + jeito.abre * forca + 0.4 * base,
    aD: 0.14 + 0.1 * forca + jeito.abre * forca + 0.4 * base,
    // O punho vem para o meio do peito quando o braço está na frente.
    gE: 0.25 + Math.max(0, s) * 0.35 * forca,
    gD: 0.25 + Math.max(0, -s) * 0.35 * forca,
    cE: -cotovelo - s * fecha,
    cD: -cotovelo + s * fecha,
    tx: cai + Math.abs(c) * 0.035 * forca,
    ty: ombros - quadril,
    tz: -tomba * 0.8,
    hx: -cai * 0.75,
    hy: -ombros * 0.85,
    hz: tomba * 0.4,
    ry: quadril,
    rz: tomba * 0.55,
    dx: peso * (0.035 - 0.02 * forca),
    y: Math.abs(c) * (0.04 + 0.13 * forca + 0.05 * dispara) - 0.05 * base,
  };
}

/** Marcando de perto quem tem a bola: baixo, braços abertos, pronto para o bote. */
export const naMarcacao = (p: Pose, f: number): Pose =>
  f <= 0 ? p : { ...p, y: (p.y ?? 0) - 0.09 * f, qE: (p.qE ?? 0) - 0.4 * f, qD: (p.qD ?? 0) - 0.4 * f, jE: (p.jE ?? 0) + 0.65 * f, jD: (p.jD ?? 0) + 0.65 * f, pE: (p.pE ?? 0) + 0.12 * f, pD: (p.pD ?? 0) + 0.12 * f, tx: (p.tx ?? 0) + 0.2 * f, hx: (p.hx ?? 0) - 0.15 * f, aE: (p.aE ?? 0) + 0.6 * f, aD: (p.aD ?? 0) + 0.6 * f };

/** Parado: respira; o goleiro em perigo fica na base, de luvas abertas. */
export function parado(s: number, goleiroEmPerigo: boolean, semente: number, cansado = 0): Pose {
  if (goleiroEmPerigo) {
    return { qE: -0.55, qD: -0.55, jE: 1, jD: 1, aE: 0.9, aD: 0.9, oE: -0.5, oD: -0.5, cE: -0.7, cD: -0.7, tx: 0.3, hx: -0.2, y: -0.14 + Math.abs(Math.sin(s * 9)) * 0.05 };
  }
  // Peso numa perna só, trocando devagar, joelhos soltos e braços relaxados.
  const r = Math.sin(s * (3 + 1.6 * cansado) + semente);
  const lado = Math.sin(s * 0.45 + semente * 2);
  // Olha em volta de vez em quando, sem virar o corpo.
  const hy = 0.38 * suave((Math.sin(s * 0.7 + semente * 3) - 0.55) / 0.3) * (Math.sin(semente * 9) > 0 ? 1 : -1);
  // Cansado, apoia as mãos nos joelhos e puxa o ar; ou põe as mãos na cintura.
  if (cansado > 0.55 && Math.sin(semente * 5) > 0.15)
    return { pE: 0.16, pD: 0.16, qE: -0.62, qD: -0.62, jE: 0.62, jD: 0.62, y: -0.1 + r * 0.012, tx: 0.86 + r * 0.05, hx: -0.42 - r * 0.05, oE: -0.98, oD: -0.98, aE: 0.12, aD: 0.12, gE: 0.1, gD: 0.1, cE: -0.22, cD: -0.22 };
  if (Math.sin(semente * 7 + Math.floor(s / 9) * 2.4) > 0.72 - 0.5 * cansado)
    return { pE: 0.17, pD: 0.13, qE: -0.1 - Math.max(0, lado) * 0.16, qD: -0.1 - Math.max(0, -lado) * 0.16, jE: 0.16 + Math.max(0, lado) * 0.26, jD: 0.16 + Math.max(0, -lado) * 0.26, oE: 0.14, oD: 0.14, aE: 0.63, aD: 0.63, gE: 1.04, gD: 1.04, cE: -1.52, cD: -1.52, tx: 0.03 + r * 0.02, hy, hz: -lado * 0.04, dx: -lado * 0.04, y: -0.012 + r * 0.008 };
  return {
    pE: 0.13 + lado * 0.04, pD: 0.13 - lado * 0.04, qE: -0.1 - Math.max(0, lado) * 0.16, qD: -0.1 - Math.max(0, -lado) * 0.16, jE: 0.16 + Math.max(0, lado) * 0.26, jD: 0.16 + Math.max(0, -lado) * 0.26,
    aE: 0.17 + r * 0.03, aD: 0.17 + r * 0.03, oE: 0.06, oD: 0.06, gE: 0.35, gD: 0.35, cE: -0.42, cD: -0.42, dx: -lado * 0.03, tx: 0.05, ty: lado * 0.08, hy, hz: -lado * 0.04, y: -0.012 + r * 0.008,
  };
}

/** Os companheiros de quem marcou pulam de braços para cima. */
export function comemorar(s: number, semente: number): Pose {
  const p = Math.abs(Math.sin(s * 7 + semente));
  return { aE: 2.7, aD: 2.7, cE: -0.4 - p * 0.6, cD: -0.4 - p * 0.6, y: p * 0.6, jE: (1 - p) * 0.9, jD: (1 - p) * 0.9, qE: -(1 - p) * 0.4, qD: -(1 - p) * 0.4 };
}

/** Na fila da disputa de pênaltis: braços nos ombros dos companheiros. */
export const abracado = (s: number, semente: number): Pose => ({ ...parado(s, false, semente), aE: 1.32, aD: 1.32, oE: 0.25, oD: 0.25, cE: -0.35, cD: -0.35, gE: 0, gD: 0 });

/** Juiz com o braço levantado (apito, cartão ou placa). */
export const BRACO_LEVANTADO: Pose = { oD: -3, aD: 0.15, hx: -0.15, aE: 0.15 };
