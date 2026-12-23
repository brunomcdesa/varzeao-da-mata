/**
 * Gestos dos bonecos da Visão 3D: que pose cada junta tem em cada instante. Só contas (sem three.js),
 * tudo tirado do tempo de jogo, para o Ao Vivo, o Replay e um salto na barra darem a mesma cena.
 */
import type { SlotRef } from '@liga/sim';
import type { AcaoNoTempo, Timeline } from '../timeline.js';
import { LARGURA, COMPRIMENTO, alturaDaBola, emJogo, emVivo, limitar, suave } from './medidas.js';

/** q quadril, j joelho, o ombro (frente/trás), a ombro (abre), c cotovelo (E/D); t tronco, h cabeça; y, dx, dz e r movem o corpo todo. */
export const JUNTAS = ['qE', 'qD', 'jE', 'jD', 'oE', 'oD', 'aE', 'aD', 'cE', 'cD', 'gE', 'gD', 'pE', 'pD', 'tx', 'ty', 'hx', 'hz', 'y', 'rx', 'ry', 'rz', 'dx', 'dz'] as const;
export type Junta = (typeof JUNTAS)[number];
export type Pose = Partial<Record<Junta, number>>;
type Chaves = [number, Pose][];

export type TipoDeGesto = 'CHUTE' | 'PASSE' | 'CABECEIO' | 'DEFESA' | 'QUEDA' | 'CARRINHO' | 'ARREMESSO';
export interface Gesto {
  tipo: TipoDeGesto;
  slot: SlotRef;
  /** Instante do toque na bola (s de jogo). */
  contato: number;
  /** Para que lado do campo (x) o goleiro pula: -1 ou 1. */
  lado: number;
  /** Altura do salto. */
  alto: number;
}

/** Quadros-chave de cada gesto, em s de Ao Vivo antes e depois do toque na bola. */
export function chaves(g: Pick<Gesto, 'tipo' | 'lado' | 'alto'>): Chaves {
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
    case 'DEFESA': {
      const chao: Pose = { rz: -d * 1.5, dx: d * 1.7, y: 0.35, aE: 2.7, aD: 2.7, jE: 0.8, jD: 0.3 };
      return [
        [-0.55, {}],
        [-0.3, { qE: -0.6, jE: 1.2, qD: -0.6, jD: 1.2, y: -0.22, dx: -d * 0.15, tx: 0.3, aE: 0.8, aD: 0.8 }],
        [-0.14, { rz: -d * 0.6, dx: d * 0.5, y: h * 0.6, aE: 1.9, aD: 1.9, jE: 0.6, jD: 0.6 }],
        [0, { rz: -d * 1.35, dx: d * 1.2, y: h, aE: 2.9, aD: 2.9, qE: d * 0.2, jE: 0.5 }],
        [0.28, chao],
        [1, chao],
        [1.35, { rx: 0.2, y: -0.25, qE: -1.2, qD: -0.4, jE: 1.7, jD: 1.6, tx: 0.5, dx: d * 0.8 }],
        [1.7, {}],
      ];
    }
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
  return { pose: entre(k, tau), peso: Math.min(1, (tau - ini) / 0.12, (fim - tau) / 0.15) };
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
      // Nunca antes de a bola sair do pé de quem chuta: o goleiro espera o chute para voar.
      const contato = this.maisPerto(a, Math.min(a.inicio + emJogo(0.2), a.fim), a.fim + 4);
      const bola = tl.bolaNoInstante(contato);
      const [de, ate] = [tl.posicaoNoInstante(a.slot, a.inicio - 2), tl.posicaoNoInstante(a.slot, a.fim)];
      // Vai para onde a Timeline o leva (no pênalti pode ser o canto errado); parado, para o lado da bola.
      const anda = (ate.x - de.x) * LARGURA;
      const lado = Math.abs(anda) > 0.3 ? Math.sign(anda) : bola.pos.x >= de.x ? 1 : -1;
      return { ...base, tipo: 'DEFESA', contato, lado, alto: limitar(alturaDaBola(bola.altura) - 0.3, 0.45, 1.3) };
    }
    if (a.acao !== 'CHUTE' && a.acao !== 'PASSE' && a.acao !== 'CABECEIO' && a.acao !== 'ARREMESSO') return null;
    const contato = a.sai ?? this.maisPerto(a, a.inicio, a.fim);
    return { ...base, tipo: a.acao, contato, alto: a.acao === 'CABECEIO' ? 0.55 : 0 };
  }

  /** Quando a bola passa mais perto de quem faz a ação. */
  private maisPerto(a: AcaoNoTempo, de: number, ate: number): number {
    let [melhor, menor] = [de, Infinity];
    for (let k = 0; k <= 24; k++) {
      const t = de + ((ate - de) * k) / 24;
      const [b, p] = [this.tl.bolaNoInstante(t).pos, this.tl.posicaoNoInstante(a.slot, t)];
      const d = Math.hypot((b.x - p.x) * LARGURA, (b.y - p.y) * COMPRIMENTO);
      if (d < menor) [melhor, menor] = [t, d];
    }
    return melhor;
  }
}

/** Quanto o boneco anda (unidades) num ciclo inteiro das pernas: a passada cresce com a velocidade, e o pé não patina. */
export const passada = (v: number): number => 1.8 + 0.25 * v;

/**
 * Corrida ou caminhada. `fase` em radianos; `v`, velocidade; `frente` e `lateral`, para onde anda em
 * relação ao rumo do corpo (1 = para a frente, -1 = de costas).
 */
export function correr(fase: number, v: number, frente: number): Pose {
  const [s, c] = [Math.sin(fase), Math.cos(fase)];
  const forca = limitar(v / 5);
  const abre = 0.35 + 0.65 * forca;
  const sentido = frente >= 0 ? 1 : -0.7;
  const dobra = 0.6 + 1.1 * forca;
  return {
    qE: s * abre * sentido - 0.1 * forca,
    qD: -s * abre * sentido - 0.1 * forca,
    jE: 0.15 + Math.max(0, -c * sentido) * dobra,
    jD: 0.15 + Math.max(0, c * sentido) * dobra,
    oE: -s * abre * 1.1,
    oD: s * abre * 1.1,
    aE: 0.2,
    aD: 0.2,
    gE: 0.3,
    gD: 0.3,
    cE: -0.45 - 1.0 * forca,
    cD: -0.45 - 1.0 * forca,
    tx: 0.05 + 0.2 * forca * Math.max(0, frente),
    ty: s * 0.17 * forca,
    hx: -0.08 * forca,
    y: Math.abs(c) * (0.04 + 0.13 * forca),
  };
}

/** Parado: respira; o goleiro em perigo fica na base, de luvas abertas. */
export function parado(s: number, goleiroEmPerigo: boolean, semente: number): Pose {
  if (goleiroEmPerigo) {
    return { qE: -0.55, qD: -0.55, jE: 1, jD: 1, aE: 0.9, aD: 0.9, oE: -0.5, oD: -0.5, cE: -0.7, cD: -0.7, tx: 0.3, hx: -0.2, y: -0.14 + Math.abs(Math.sin(s * 9)) * 0.05 };
  }
  // Peso numa perna só, trocando devagar, joelhos soltos e braços relaxados.
  const r = Math.sin(s * 3 + semente);
  const lado = Math.sin(s * 0.45 + semente * 2);
  return {
    pE: 0.13 + lado * 0.04, pD: 0.13 - lado * 0.04, qE: -0.1 - Math.max(0, lado) * 0.16, qD: -0.1 - Math.max(0, -lado) * 0.16, jE: 0.16 + Math.max(0, lado) * 0.26, jD: 0.16 + Math.max(0, -lado) * 0.26,
    aE: 0.17 + r * 0.03, aD: 0.17 + r * 0.03, oE: 0.06, oD: 0.06, gE: 0.35, gD: 0.35, cE: -0.42, cD: -0.42, dx: -lado * 0.03, tx: 0.05, ty: lado * 0.08, hz: -lado * 0.04, y: -0.012 + r * 0.008,
  };
}

/** Os companheiros de quem marcou pulam de braços para cima. */
export function comemorar(s: number, semente: number): Pose {
  const p = Math.abs(Math.sin(s * 7 + semente));
  return { aE: 2.7, aD: 2.7, cE: -0.4 - p * 0.6, cD: -0.4 - p * 0.6, y: p * 0.6, jE: (1 - p) * 0.9, jD: (1 - p) * 0.9, qE: -(1 - p) * 0.4, qD: -(1 - p) * 0.4 };
}

/** Juiz com o braço levantado (apito, cartão ou placa). */
export const BRACO_LEVANTADO: Pose = { oD: -3, aD: 0.15, hx: -0.15, aE: 0.15 };
