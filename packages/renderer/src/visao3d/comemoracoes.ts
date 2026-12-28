/**
 * Comemorações de gol da Visão 3D. Quem equipou uma Comemoração da Loja faz a dela, virada para a
 * câmera; os outros correm e socam o ar. Os objetos (presente, prancha, bicho…) ficam em `aderecos.ts`.
 * Só contas: tudo sai do tempo desde o gol.
 */
import type { ComemoracaoDaLoja, TimeId } from '@liga/shared';
import { correr, type Pose } from './gestos.js';
import { FESTA_DO_GOL } from '../timeline.js';
import { emVivo, limitar, suave } from './medidas.js';

/** Também as de gestos reais da Loja da T5 (ADR próprio), que ainda não estão no catálogo. */
export type ComemoracaoEm3D = ComemoracaoDaLoja | 'TROVAO' | 'ROBO' | 'BOXE' | 'PEIXINHO';

/** s de Ao Vivo depois do gol em que a Comemoração da Loja começa e acaba (antes dela, corre festejando). */
export const COMEMORA = { de: 0.65, ate: 2.7 };
/** Na T5 o jogo espera, e ela dura mais (ADR-0228). */
export const comemoraEm = (t5: boolean): { de: number; ate: number } => (t5 ? { de: emVivo(FESTA_DO_GOL.de), ate: emVivo(FESTA_DO_GOL.ate) } : COMEMORA);

const onda = (s: number, vezes: number, fase = 0) => Math.sin(s * Math.PI * 2 * vezes + fase);
const rampa = (f: number, de: number, ate: number) => suave((f - de) / (ate - de));
const juntar = (a: Pose, b: Pose, f: number): Pose => {
  const p: Pose = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Pose>) p[k] = (a[k] ?? 0) * (1 - f) + (b[k] ?? 0) * f;
  return p;
};

/** Frações da comemoração em que cada virada acontece (os objetos usam as mesmas). */
export const CAI_O_TROVAO = 0.42;
export const VIRA_LATA = 0.4;
export const ROBO_EM_CURTO = 0.74;
export const BANDEIRA_DEVOLVE = 0.6;

const BRACOS_PARA_CIMA: Pose = { aE: 2.6, aD: 2.6, cE: -0.35, cD: -0.35, hx: -0.2 };
/** Gira o corpo em volta do quadril, e não do pé. */
const girar = (rx: number, h = 0.95): Pose => ({ rx, y: h - h * Math.cos(rx), dz: -h * Math.sin(rx) });
const AGACHADO: Pose = { qE: -1.25, qD: -1.25, jE: 1.9, jD: 1.9, y: -0.36, tx: 0.45, oE: 0.5, oD: 0.5, aE: 0.3, aD: 0.3 };
const DE_JOELHOS: Pose = { jE: 1.5, jD: 1.5, y: -0.36 };

/** O gesto de cada bicho no "Imitar o bicho"; o efeito em volta diz o resto. */
type GestoDeBicho = 'GARRA' | 'UIVO' | 'ASAS' | 'BOCA' | 'BOLINHA' | 'CASCO' | 'ABRACO' | 'PREGUICA' | 'PULINHO' | 'COBRA' | 'SALTO' | 'SENTA';
const GESTO_DO_BICHO: Partial<Record<TimeId, GestoDeBicho>> = {
  LEA: 'UIVO', LOB: 'UIVO', CAP: 'SENTA', TAT: 'BOLINHA', TAM: 'ABRACO', PRE: 'PREGUICA', SAG: 'PULINHO', BUG: 'PULINHO',
  TUC: 'BOCA', JAC: 'BOCA', ARA: 'ASAS', COR: 'ASAS', BES: 'ASAS', SUC: 'COBRA', BOT: 'SALTO', TAR: 'CASCO', JAB: 'CASCO',
} as Partial<Record<TimeId, GestoDeBicho>>;

function bicho(g: GestoDeBicho, f: number, s: number): Pose {
  const e = rampa(f, 0, 0.12);
  switch (g) {
    case 'GARRA': {
      const [a, b] = [onda(s, 1.3), onda(s, 1.3, Math.PI)];
      return { oE: -1.7 - a * 0.6, oD: -1.7 - b * 0.6, aE: 0.5, aD: 0.5, cE: -1.2 + a * 0.6, cD: -1.2 + b * 0.6, qE: -0.5, qD: -0.5, jE: 0.8, jD: 0.8, pE: 0.3, pD: 0.3, y: -0.1, tx: 0.3, ty: a * 0.35, hx: -0.2 };
    }
    case 'UIVO':
      return { aE: 0.6 + e * 0.5, aD: 0.6 + e * 0.5, oE: 0.4, oD: 0.4, cE: -0.5, cD: -0.5, tx: -0.35 * e, hx: -0.65 * e, pE: 0.22, pD: 0.22, y: Math.abs(onda(s, 1)) * 0.05 };
    case 'ASAS': {
      const b = onda(s, 2.2);
      return { aE: 1.6 + b * 0.75, aD: 1.6 + b * 0.75, cE: -0.25, cD: -0.25, qE: -0.35 + b * 0.2, qD: -0.35 + b * 0.2, jE: 0.7, jD: 0.7, y: 0.18 + b * -0.14, tx: 0.15 };
    }
    case 'BOCA': {
      // Os dois braços à frente, um em cima do outro, abrem e fecham.
      const b = Math.abs(onda(s, 0.9));
      return { ry: 0.55, oE: -1.55 - b * 0.75, oD: -1.45 + b * 0.55, gE: 0.4, gD: 0.4, cE: -0.1, cD: -0.1, aE: -0.12, aD: -0.12, qE: -0.35, qD: 0.2, jE: 0.4, jD: 0.2, tx: 0.2 };
    }
    case 'BOLINHA':
      return f < 0.2 ? juntar({}, AGACHADO, f / 0.2) : f < 0.85 ? { ...girar(((f - 0.2) / 0.65) * Math.PI * 4, 0.45), qE: -2, qD: -2, jE: 2.2, jD: 2.2, tx: 0.9, hx: 0.6, oE: -1, oD: -1, cE: -1.6, cD: -1.6, gE: 0.6, gD: 0.6 } : BRACOS_PARA_CIMA;
    case 'CASCO': {
      const b = Math.max(0, onda(s, 0.7, 1.2));
      return { ...DE_JOELHOS, ry: 2.5 * e, qE: -1.1, qD: -1.1, jE: 2.3, jD: 2.3, y: -0.46, tx: 1 - b * 0.6, hx: 0.5 - b * 1, oE: -0.9, oD: -0.9, cE: -0.5, cD: -0.5 };
    }
    case 'ABRACO': {
      const b = 0.5 + 0.5 * onda(s, 0.8, -1.5);
      return { oE: -1.45 * b, oD: -1.45 * b, aE: 1.7 * (1 - b) + 0.1, aD: 1.7 * (1 - b) + 0.1, gE: b, gD: b, cE: -0.3 - b * 0.9, cD: -0.3 - b * 0.9, tx: b * 0.2, pE: 0.2, pD: 0.2 };
    }
    case 'PREGUICA':
      return { aE: 2.7, aD: 2.2 + 0.4 * onda(s, 0.35), cE: -0.7, cD: -1.1, rz: 0.13 * onda(s, 0.35), tx: -0.2, hx: -0.3, hz: 0.25 * onda(s, 0.35) };
    case 'PULINHO': {
      const p = Math.abs(onda(s, 1.6));
      return { y: p * 0.5, qE: -0.7 * p, qD: -0.7 * p, jE: 1.5 * p, jD: 1.5 * p, pE: 0.3, pD: 0.3, aE: 1.1, aD: 1.1, cE: -2 + p * 0.5, cD: -2 + p * 0.5, hz: onda(s, 0.8) * 0.25 };
    }
    case 'COBRA': {
      const b = onda(s, 0.9);
      return { oE: -2.9, oD: -2.9, aE: -0.12, aD: -0.12, rz: b * 0.16, ty: b * 0.5, hz: -b * 0.25, dx: b * 0.18, jE: 0.35, jD: 0.35, qE: -0.2, qD: -0.2, y: -0.03 };
    }
    case 'SALTO': {
      const p = Math.abs(onda(s, 0.65));
      return { y: p * 0.95, oE: -2.95, oD: -2.95, aE: -0.1, aD: -0.1, tx: 0.25 - p * 0.45, qE: 0.3 * p, qD: 0.3 * p, jE: 0.5 * p, jD: 0.5 * p };
    }
    case 'SENTA':
      return { y: -0.62 * e, qE: -1.5 * e, qD: -1.5 * e, pE: 0.35, pD: 0.35, jE: 0.45, jD: 0.45, oE: -0.9, oD: -0.9, gE: 0.6, gD: 0.6, cE: -1.3 + 0.15 * onda(s, 1), cD: -1.3 - 0.15 * onda(s, 1), tx: 0.05, hz: 0.12 * onda(s, 0.5) };
  }
}

/** A pose da Comemoração da Loja: `f` de 0 a 1 dentro dela e `s` em segundos desde que começou. */
export function poseDaComemoracao(c: ComemoracaoEm3D, f: number, s: number, time: TimeId): Pose {
  const e = rampa(f, 0, 0.12);
  switch (c) {
    case 'AVIAOZINHO': {
      const b = onda(s, 0.55);
      return { ...correr(s * 15, 5, 1), aE: 1.55, aD: 1.55, oE: 0, oD: 0, cE: 0, cD: 0, rz: b * 0.42, ry: -b * 0.7, dx: -Math.cos(s * Math.PI * 1.1) * 0.75 + 0.75, tx: 0.3, hx: -0.25 };
    }
    case 'MORTAL': {
      if (f < 0.16) return juntar({}, AGACHADO, rampa(f, 0, 0.14));
      if (f < 0.56) {
        const voo = (f - 0.16) / 0.4;
        const g = girar(-voo * Math.PI * 2);
        const grupo = Math.sin(voo * Math.PI);
        return { ...g, y: g.y! + Math.sin(voo * Math.PI) * 1.5, qE: -1.9 * grupo, qD: -1.9 * grupo, jE: 2.2 * grupo, jD: 2.2 * grupo, oE: -2.6 + grupo * 1.7, oD: -2.6 + grupo * 1.7, cE: -1 * grupo, cD: -1 * grupo, tx: 0.4 * grupo };
      }
      if (f < 0.68) return AGACHADO;
      return { ...BRACOS_PARA_CIMA, y: Math.abs(onda(s, 1)) * 0.12, pE: 0.2, pD: 0.2 };
    }
    case 'JOELHADA': {
      if (f < 0.14) return correr(s * 15, 6, 1);
      const d = rampa(f, 0.14, 0.7);
      return { ...DE_JOELHOS, pE: 0.22, pD: 0.22, dz: -1.7 + 1.9 * d, tx: -0.28, hx: -0.4, aE: 1.9, aD: 1.9, gE: -1.4, gD: -1.4, cE: -0.8 + 0.35 * onda(s, 1.6), cD: -0.8 - 0.35 * onda(s, 1.6) };
    }
    case 'DANCINHA': {
      const [b, d] = [onda(s, 1.1), Math.abs(onda(s, 1.1))];
      return { rz: b * 0.12, dx: b * 0.24, y: -0.1 + d * 0.08, qE: -0.45 - Math.max(0, b) * 0.6, qD: -0.45 - Math.max(0, -b) * 0.6, jE: 0.8 + Math.max(0, b) * 0.7, jD: 0.8 + Math.max(0, -b) * 0.7, pE: 0.2, pD: 0.2, aE: 1.5 + b * 0.6, aD: 1.5 - b * 0.6, gE: -1.5, gD: -1.5, cE: -1.4, cD: -1.4, ty: b * 0.4, hz: -b * 0.22 };
    }
    case 'CORACAO':
      // As mãos se juntam na frente do peito, balançando.
      return { oE: -1.52 * e, oD: -1.52 * e, aE: 0.11 * e, aD: 0.11 * e, gE: 1.21 * e, gD: 1.21 * e, cE: -1.39 * e, cD: -1.39 * e, rz: 0.1 * onda(s, 0.6), hz: 0.16 * onda(s, 0.6), pE: 0.12, pD: 0.12 };
    case 'SILENCIO':
      // Mão na boca e a outra na cintura.
      return { oD: -1.73 * e, aD: -0.25 * e, gD: 0.72 * e, cD: -0.88 * e, oE: 0.14 * e, aE: 0.63 * e, gE: 1.04 * e, cE: -1.52 * e, hx: 0.12, hz: 0.1 * onda(s, 0.4), ry: 0.12 * onda(s, 0.4), pE: 0.14, pD: 0.14 };
    case 'CONTINENCIA':
      return { oD: -2.7 * e, aD: 0.47 * e, gD: 1.38 * e, cD: -0.83 * e, aE: 0.05, cE: -0.05, tx: -0.08, hx: -0.06, y: 0 };
    case 'ARQUEIRO': {
      // Um braço esticado para o lado, o outro puxa a corda até o peito e solta.
      const puxa = f > 0.72 ? 0 : rampa(f, 0.15, 0.5);
      return { ry: -0.35 * e, aD: 1.6 * e, oD: 0, cD: 0, ...(f > 0.72 ? { aE: 1.5, cE: -0.4, gE: -1.4 } : { oE: -1.5 * e, aE: (-0.45 + puxa * 0.75) * e, gE: 1.25 * e, cE: -0.5 - puxa * 1.3 }), pE: 0.3, pD: 0.3, hz: -0.12 * e };
    }
    case 'PRESENTE':
      if (f < 0.5) return { ...AGACHADO, oE: -0.9, oD: -0.9, gE: 0.4, gD: 0.4, cE: -0.5 + 0.2 * onda(s, 4), cD: -0.5 - 0.2 * onda(s, 4), aE: 0.1, aD: 0.1 };
      return { ...BRACOS_PARA_CIMA, aE: 2.75, aD: 2.75, y: Math.abs(onda(s, 1.2)) * 0.25 };
    case 'SURFE': {
      const b = onda(s, 0.7);
      return { ry: 0.85, y: 0.28 + 0.1 * onda(s, 0.7, 1), pE: 0.5, pD: 0.5, qE: -0.45, qD: -0.45, jE: 0.75, jD: 0.75, rz: b * 0.14, aE: 1.5 + b * 0.35, aD: 1.5 - b * 0.35, cE: -0.3, cD: -0.3, tx: 0.18, ty: -0.45, hx: -0.1 };
    }
    case 'SELFIE':
      return { oD: -2.55 * e, aD: 0.58 * e, cD: -0.05, oE: 0.14 * e, aE: 0.63 * e, gE: 1.04 * e, cE: -1.52 * e, hz: 0.2, rz: -0.07, ty: -0.2, hx: -0.12, pE: 0.1, pD: 0.1 };
    case 'FRIO': {
      const t = onda(s, 11) * 0.05;
      return { oE: -0.85, oD: -0.85, gE: 1.15, gD: 1.15, cE: -1.75, cD: -1.65, aE: 0.1, aD: 0.1, tx: 0.28, hx: 0.15, qE: -0.3, qD: -0.3, jE: 0.55, jD: 0.55, y: -0.06, dx: t, hz: t * 2 };
    }
    case 'MEDITACAO':
      return { y: (-0.4 + 0.75 * rampa(f, 0.2, 0.9)) * e + 0.05 * onda(s, 0.5), qE: -1.45 * e, qD: -1.45 * e, pE: 0.75 * e, pD: 0.75 * e, jE: 2.2 * e, jD: 2.2 * e, aE: 0.45 * e, aD: 0.45 * e, oE: -0.5 * e, oD: -0.5 * e, cE: -0.75 * e, cD: -0.75 * e, hx: 0.1 };
    case 'TROVAO': {
      // Agacha, salta girando de braços no alto e cai de base aberta, rachando o chão.
      if (f < 0.12) return juntar({}, AGACHADO, rampa(f, 0, 0.1));
      if (f < CAI_O_TROVAO) {
        const voo = (f - 0.12) / (CAI_O_TROVAO - 0.12);
        return { y: Math.sin(voo * Math.PI) * 1.25, ry: suave(voo) * Math.PI * 2, aE: 2.8, aD: 2.8, cE: -0.2, cD: -0.2, qE: -0.5, qD: 0.15, jE: 1.1, jD: 0.7, hx: -0.2 };
      }
      const bate = 1 - rampa(f, CAI_O_TROVAO, CAI_O_TROVAO + 0.12);
      return { ry: Math.PI * 2, pE: 0.52, pD: 0.52, qE: -0.3, qD: -0.3, jE: 0.5 + bate * 0.7, jD: 0.5 + bate * 0.7, y: -0.2 - bate * 0.18, tx: 0.05 + bate * 0.45, hx: -0.35, aE: 0.75, aD: 0.75, oE: 0.45, oD: 0.45, cE: -0.35, cD: -0.35 };
    }
    case 'ROBO': {
      // Troca de posição em trancos, com os braços em ângulo reto.
      const n = Math.floor(s * 3.2);
      const tranco = rampa((s * 3.2) % 1, 0, 0.22);
      const lado = (k: number) => (k % 2 ? 1 : -1);
      const b = lado(n - 1) + (lado(n) - lado(n - 1)) * tranco;
      const curto = f > ROBO_EM_CURTO ? 0.05 * onda(s, 13) : 0;
      return { aE: 1.5, aD: 1.5, gE: -0.75 + b * 0.78, gD: -0.75 - b * 0.78, cE: -1.55, cD: -1.55, ty: b * 0.38, hz: curto, rz: curto, y: -0.05 - 0.05 * (1 - Math.abs(b)), qE: -0.2 - Math.max(0, b) * 0.5, jE: 0.3 + Math.max(0, b) * 0.7, qD: -0.2 - Math.max(0, -b) * 0.5, jD: 0.3 + Math.max(0, -b) * 0.7, pE: 0.12, pD: 0.12 };
    }
    case 'BOXE': {
      // Bate na bandeirinha, um braço de cada vez, até ela devolver.
      const leva = rampa(f, BANDEIRA_DEVOLVE, BANDEIRA_DEVOLVE + 0.14);
      const [a, b] = [Math.max(0, onda(s, 2.1)), Math.max(0, onda(s, 2.1, Math.PI))];
      const guarda: Pose = { ry: 0.75, oE: -0.95 - a * 0.65, oD: -0.95 - b * 0.65, cE: -1.9 + a * 1.8, cD: -1.9 + b * 1.8, gE: 0.35, gD: 0.35, aE: 0.05, aD: 0.05, qE: -0.45, qD: 0.1, jE: 0.5, jD: 0.45, pE: 0.15, pD: 0.15, tx: 0.18, ty: (b - a) * 0.4, hx: 0.05, y: -0.05 + 0.05 * Math.abs(onda(s, 2.1)) };
      const caido: Pose = { ry: 0.75, rx: -1.5, y: 0.24 + Math.sin(leva * Math.PI) * 0.5, dz: -0.3, aE: 1.5, aD: 1.5, qE: -0.35 - 0.7 * Math.sin(leva * Math.PI), qD: -0.15, jE: 0.6, jD: 0.2, pE: 0.3, pD: 0.3, hx: 0.25 };
      return juntar(guarda, caido, leva);
    }
    case 'PEIXINHO': {
      // Mergulha no gramado que virou água, some e sai com o peixe na cabeça.
      if (f < 0.12) return juntar({}, AGACHADO, rampa(f, 0, 0.1));
      if (f < 0.42) {
        const voo = (f - 0.12) / 0.3;
        return { rx: 0.5 + voo * 1.9, y: Math.sin(Math.min(1, voo * 1.35) * Math.PI) * 1.5 + 0.7 - rampa(voo, 0.55, 1) * 3, dz: -0.75 + voo * 0.6, oE: -2.9, oD: -2.9, aE: 0.05, aD: 0.05, hx: -0.1 };
      }
      if (f < 0.55) return { y: -2.4, dz: 0 };
      const sai = rampa(f, 0.55, 0.68);
      return { y: -2.4 + sai * 1.75 + 0.05 * onda(s, 0.8), aE: 1.35 + 0.15 * onda(s, 1.6), aD: 1.35 + 0.15 * onda(s, 1.6, 2), cE: -0.9, cD: -0.9, gE: -1.4, gD: -1.4, hz: 0.12 * onda(s, 0.8) };
    }
    case 'BICHO':
      return bicho(GESTO_DO_BICHO[time] ?? 'GARRA', f, s);
  }
}

/** Quem marcou, em todos os instantes: corre festejando e, na hora dela, faz a Comemoração da Loja. */
export function comemorarOGol(c: ComemoracaoEm3D | undefined, s: number, time: TimeId, v: number, quando = COMEMORA): Pose {
  // Sem Item: corre e soca o ar, com um salto no meio.
  const corre = correr(s * 14, Math.max(4, v), 1);
  const f = (s - quando.de) / (quando.ate - quando.de);
  if (c && f >= 0 && f < 1) return juntar({ ...corre, ...BRACOS_PARA_CIMA }, poseDaComemoracao(c, f, s - quando.de, time), rampa(f, 0, 0.08));
  if (s < quando.de) return { ...corre, aE: 1.9, aD: 1.9, cE: -0.5, cD: -0.5, hx: -0.15 };
  const salto = limitar(((s - 0.5) % 0.9) / 0.6);
  const alto = Math.sin(salto * Math.PI);
  return { y: alto * 0.75, oD: -2.9, aD: 0.1, cD: -1.4 + alto * 1.35, aE: 0.5, oE: 0.2, cE: -1.7, qE: -0.2 - alto * 1.1, jE: 0.4 + alto * 1.3, qD: 0.1 + alto * 0.35, jD: 0.3 + alto * 0.5, hx: -0.25, ty: -0.25 };
}
