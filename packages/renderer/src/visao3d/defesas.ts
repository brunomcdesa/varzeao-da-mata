/**
 * Defesas da Visão 3D: a que altura vai cada chute no gol, que defesa o goleiro faz (encaixa, ajoelha, voa, vai na
 * rasteira, defende com o pé ou espalma por cima) e o que acontece depois. Quando e para onde a bola vai é sempre da
 * Timeline: aqui só se escolhe o desenho. A altura é sorteada igual para gol e defesa, para não contar o fim antes da hora.
 */
import type { SlotRef } from '@liga/sim';
import { ruido } from '../pixel.js';
import type { Ponto, Timeline } from '../timeline.js';
import type { Pose } from './gestos.js';
import { alturaDaBola, emJogo, emVivo, limitar, mundoX, mundoZ, suave } from './medidas.js';

/** Um chute que vai no gol: sai do pé em `sai`, resolve em `chega` (s de jogo) e chega à altura `alto` (centro da bola). */
export interface ChuteNoGol {
  sai: number;
  chega: number;
  alto: number;
  gol: boolean;
}

export type TipoDeDefesa = 'PEITO' | 'JOELHO' | 'POR_CIMA' | 'PE' | 'RASTEIRA' | 'VOO';

export interface Defesa {
  tipo: TipoDeDefesa;
  /** Para que lado do corpo é a bola: 1 = lado D, -1 = lado E. */
  lado: number;
  /** Para onde ele fica virado: o campo. */
  rumo: number;
  /** Quanto ele se estica (0 a 1). */
  estica: number;
  /** Uma mão só, a de cima. */
  umaMao: boolean;
  /** Tempo de voo da bola (s de Ao Vivo): o goleiro só salta depois do chute. */
  voo: number;
  /** Onde a mão (ou o pé) encontra a bola, no mundo. Sem `toca`, o `x` é onde vão parar os pés dele. */
  alvo: { x: number; y: number; z: number };
  toca: boolean;
  /** Segurou: até quando fica com a bola (s de Ao Vivo depois do toque). */
  segura: number | null;
}

/** Altura do chute no gol: rasteiro, à meia altura ou no alto. */
export function alturaDoChute(seed: number, n: number): number {
  const [qual, quanto] = [ruido(seed % 9973, n, 41), ruido(seed % 9973, n, 43)];
  return qual < 0.32 ? 0.3 : qual < 0.7 ? 1 + quanto * 0.7 : 2 + quanto * 0.65;
}

const chutes = new WeakMap<Timeline, ChuteNoGol[]>();
/** Os chutes no gol da Partida (sem a disputa de pênaltis). */
export function chutesNoGol(tl: Timeline): ChuteNoGol[] {
  let c = chutes.get(tl);
  if (!c) {
    c = tl.janelas.flatMap((j, n) => {
      if (j.lance.tipo !== 'GOL' && j.lance.tipo !== 'DEFESA') return [];
      const saidas = tl.acoesPerto(j.resolucao, 0.1 + emJogo(1.5)).filter((a) => (a.acao === 'CHUTE' || a.acao === 'CABECEIO') && a.sai !== undefined && a.sai < j.resolucao);
      if (!saidas.length) return [];
      return [{ sai: Math.max(...saidas.map((a) => a.sai!)), chega: j.resolucao, alto: alturaDoChute(tl.resultado.seed, n), gol: j.lance.tipo === 'GOL' }];
    });
    chutes.set(tl, c);
  }
  return c;
}

/** Quanto a bola de um chute no gol sobe além da altura da Timeline, `t` em s de jogo. */
export function subidaDoChute(c: ChuteNoGol, t: number): number {
  const cheia = c.alto - alturaDaBola(0);
  if (t <= c.sai) return 0;
  if (t < c.chega) return cheia * (1 - (1 - (t - c.sai) / (c.chega - c.sai)) ** 2);
  // Na rede ou na luva, cai com a gravidade; espalmada, ainda sobe um pouco.
  const s = emVivo(t - c.chega);
  return Math.max(0, cheia + (c.gol ? 0 : 1.6 * s) - 8 * s * s);
}
export const subidaDaBola = (tl: Timeline, t: number): number => {
  const c = chutesNoGol(tl).find((x) => t > x.sai && t < x.chega + emJogo(1.2));
  return c ? subidaDoChute(c, t) : 0;
};

/** Do pé à luva de um goleiro esticado (unidades do mundo). */
const ALCANCE = 2.2;

interface Cena {
  /** Onde a bola está em cada instante. */
  bola: (t: number) => Ponto;
  goleiro: (t: number) => Ponto;
}

/** A defesa (ou a tentativa) do goleiro num chute. `alto` nulo: a bola não ia no gol. Devolve também o instante do toque. */
export function montarDefesa(c: { sai: number; chega: number; alto: number; pega: boolean; fora?: boolean }, cena: Cena, solta: number | null): { defesa: Defesa; contato: number } {
  const g0 = cena.goleiro(c.sai);
  const fundo = g0.y < 0.5 ? -1 : 1;
  // Bola que passa: o instante em que ela cruza a linha do goleiro.
  let contato = c.chega;
  if (!c.pega) for (let k = 0; k <= 16; k++) {
    const t = c.sai + ((c.chega - c.sai) * k) / 16;
    if (mundoZ(cena.bola(t)) * fundo >= mundoZ(cena.goleiro(t)) * fundo) { contato = Math.max(t, c.sai + (c.chega - c.sai) * 0.6); break; }
  }
  const b = cena.bola(contato);
  const falta = mundoX(b) - mundoX(g0);
  let lado = Math.sign(falta) || 1;
  let longe = Math.abs(falta);
  /** Vencido: para onde vão os pés dele, para o corpo sair do caminho da bola. */
  let pes = 0;
  if (c.fora) pes = limitar(longe - ALCANCE, 0.4, 2.4);
  else if (!c.pega && longe >= ALCANCE + 0.4) {
    // Pulou certo e chegou atrasado: a bola já passou.
    pes = Math.max(0.7, longe - ALCANCE - 0.1);
    contato += emJogo(0.1);
  } else if (!c.pega) {
    // Bola perto do corpo: ele escolheu o outro canto e sai da frente dela.
    lado = -lado;
    pes = Math.max(1.1, 1.5 - longe);
    longe = 2;
  }
  const segura = c.pega && solta !== null ? emVivo(solta - contato) : null;
  const baixa = c.alto < 0.75;
  // Espalmada: o pé na bola rasteira, a ponta dos dedos na bola alta.
  const espalma = c.pega && segura === null;
  const tipo: TipoDeDefesa =
    espalma && baixa && longe > 0.2 && longe < 2 ? 'PE'
    : espalma && c.alto > 1.9 && longe < 1.1 ? 'POR_CIMA'
    : c.pega && longe < 0.7 ? (baixa ? 'JOELHO' : 'PEITO')
    : baixa ? 'RASTEIRA' : 'VOO';
  return {
    contato,
    defesa: {
      tipo,
      lado: lado * (fundo < 0 ? 1 : -1),
      rumo: fundo < 0 ? 0 : Math.PI,
      estica: limitar((longe - 0.8) / 1.4),
      umaMao: segura === null && c.alto > 1.3,
      voo: limitar(emVivo(contato - c.sai), 0.2, 0.6),
      alvo: { x: mundoX(g0) + lado * (c.pega ? longe : pes), y: c.pega ? c.alto : Math.max(0.3, c.alto - 0.35), z: mundoZ(b) },
      toca: c.pega,
      segura,
    },
  };
}

/** Pose escrita pelo lado da bola: `N` é o braço ou a perna do lado dela, `F` o outro. */
type PoseDeLado = Partial<Record<`${'q' | 'j' | 'o' | 'a' | 'c' | 'g' | 'p' | 's'}${'N' | 'F'}`, number>> & Pose & { cai?: number; vira?: number };
function deLado(b: number, p: PoseDeLado): Pose {
  const saida: Record<string, number> = {};
  for (const [k, v] of Object.entries(p)) {
    if (k === 'cai') saida.rz = -b * v;
    else if (k === 'vira') saida.ty = b * v;
    else saida[k.length === 2 && k[1] === 'N' ? k[0] + (b > 0 ? 'D' : 'E') : k.length === 2 && k[1] === 'F' ? k[0] + (b > 0 ? 'E' : 'D') : k] = v;
  }
  return saida as Pose;
}

/** Bola no colo, em pé: os dois braços fechados no peito. */
export const COM_A_BOLA: Pose = { oE: -0.75, oD: -0.75, aE: 0.12, aD: 0.12, gE: 0.5, gD: 0.5, cE: -1.55, cD: -1.55, qE: -0.12, qD: -0.12, jE: 0.25, jD: 0.25, tx: 0.12 };
/** Na base: joelhos dobrados, luvas abertas. */
const BASE: Pose = { qE: -0.6, qD: -0.6, jE: 1.1, jD: 1.1, pE: 0.22, pD: 0.22, y: -0.17, tx: 0.35, hx: -0.25, oE: -0.55, oD: -0.55, aE: 0.75, aD: 0.75, cE: -0.75, cD: -0.75 };

/** A pose no instante do toque: é por ela que a Visão 3D põe a luva na bola. */
export function poseDoToque(d: Defesa): Pose {
  const [b, e] = [d.lado, d.estica];
  switch (d.tipo) {
    case 'PEITO': {
      // Os braços sobem até a altura da bola.
      const sobe = limitar((d.alvo.y - 0.9) / 1.4);
      return { oE: -1.05 - 1.35 * sobe, oD: -1.05 - 1.35 * sobe, aE: 0.12, aD: 0.12, gE: 0.35, gD: 0.35, cE: -0.45, cD: -0.45, qE: -0.35, qD: -0.1, jE: 0.6, jD: 0.45, y: -0.06, tx: 0.22 - 0.2 * sobe, hx: 0.1 - 0.35 * sobe };
    }
    case 'JOELHO':
      return deLado(b, { qF: -1.45, jF: 1.75, qN: 0.12, jN: 1.75, pN: 0.25, y: -0.42, tx: 0.75, hx: 0.15, oN: -0.85, oF: -0.85, aN: 0.1, aF: 0.1, gN: 0.35, gF: 0.35, cN: -0.25, cF: -0.25 });
    case 'POR_CIMA':
      return deLado(b, { oN: -2.75, oF: -2.75, sN: 0.4, sF: 0.4, aN: 0.15, aF: 0.15, cN: -0.2, cF: -0.2, tx: -0.22, hx: -0.4, qN: -0.15, jN: 0.9, qF: 0.35, jF: 1.2, y: 0.2 });
    case 'PE':
      return deLado(b, { pN: 1.05 + 0.25 * e, qN: -0.35, jN: 0.05, pF: 0.25, qF: -0.95, jF: 1.95, y: -0.4, cai: -0.12, tx: 0.3, vira: 0.2, oN: -0.4, oF: -0.4, aN: 1.35, aF: 1.35, cN: -0.25, cF: -0.25, hx: 0.25 });
    case 'RASTEIRA':
      // Perto, cai sentado sobre a perna e leva as mãos à frente do peito; longe, se estica inteiro.
      return deLado(b, { cai: 1.2 + 0.2 * e, y: 0.22, oN: -1.6 - 1.25 * e, oF: -1.6 - 1.15 * e, sN: 0.15 + 0.35 * e, sF: 0.15 + 0.35 * e, aN: 0.12, aF: 0.1, gN: 0.3, gF: 0.35, cN: -0.12, cF: -0.2, qN: -0.75 * (1 - e) - 0.1, jN: 1.3 - 0.8 * e, qF: 0.15, jF: 0.35, pF: 0.35, vira: -0.15, hx: -0.15, hz: b * 0.2 });
    case 'VOO':
      // O braço de cima passa da cabeça, a perna de baixo dobra e a de cima chuta o ar.
      return deLado(b, {
        cai: 0.72 + 0.6 * e, oN: d.umaMao ? -0.7 : -1.6 - 1.2 * e, aN: d.umaMao ? 0.7 : 0.12, gN: 0.3, cN: d.umaMao ? -1.1 : -0.15, sN: d.umaMao ? 0 : 0.25 + 0.3 * e, sF: d.umaMao ? 0.55 : 0.25 + 0.3 * e, oF: -1.95 - 1 * e, aF: 0.1, gF: d.umaMao ? 0 : 0.35, cF: -0.08,
        qN: -0.75, jN: 1.45, qF: 0.35, jF: 0.55, pF: 0.3, tx: -0.12, vira: -0.3, hx: 0.1, hz: b * 0.3, y: 0.1,
      });
  }
}

/** Do meio das mãos até o centro da bola: a luva para na beira dela, no sentido em que o goleiro se estica. */
export function daMaoParaABola(d: Defesa): { x: number; y: number; z: number } {
  const campo = Math.cos(d.rumo);
  if (d.tipo === 'PE') return { x: 0, y: 0, z: 0.2 * campo };
  if (d.tipo === 'PEITO' || d.tipo === 'JOELHO') return { x: 0, y: 0, z: 0.16 * campo };
  if (d.tipo === 'POR_CIMA') return { x: 0, y: 0.26, z: 0.1 * campo };
  const cai = -(poseDoToque(d).rz ?? 0) * campo;
  const e = 0.12 + 0.22 * d.estica;
  return { x: Math.sin(cai) * e, y: d.tipo === 'RASTEIRA' ? 0 : Math.cos(cai) * e, z: 0.12 * campo };
}

/** Chaves da defesa: base, impulso, toque, queda e a volta (de pé rápido, ou agarrado com a bola). */
export function chavesDaDefesa(d: Defesa): [number, Pose][] {
  const [b, v] = [d.lado, d.voo];
  const toque = poseDoToque(d);
  const emPe = d.tipo === 'PEITO' || d.tipo === 'JOELHO' || d.tipo === 'POR_CIMA' || d.tipo === 'PE';
  const antes: [number, Pose][] = [
    [-v - 0.22, {}],
    // O pulinho de quem espera o chute, e os pés no chão quando a bola sai.
    [-v - 0.08, { ...BASE, y: 0.12, jE: 0.7, jD: 0.7 }],
    [-v * 0.82, BASE],
  ];
  if (!emPe) antes.push([-v * 0.45, deLado(b, { ...BASE, cai: 0.32, y: -0.22, qN: -0.95, jN: 1.35, pN: 0.45, qF: -0.2, jF: 0.55, pF: 0.4, vira: 0.2 })]);
  const golpe: [number, Pose][] = [...antes, [0, toque]];
  if (d.segura !== null) {
    // Agarrou: puxa a bola para o peito, cai por cima dela e levanta a tempo de repor.
    const k = limitar((d.segura - 0.1) / 0.85, 0.4, 1);
    if (emPe) return [...golpe, [0.05, toque], [0.05 + 0.2 * k, { ...COM_A_BOLA, tx: 0.42, hx: 0.3, y: -0.12, jE: 0.7, jD: 0.7, qE: -0.45, qD: -0.45 }], [0.05 + 0.55 * k, COM_A_BOLA], [d.segura + 0.3, COM_A_BOLA]];
    const deitado = deLado(b, { cai: 1.45, y: 0.36, oN: -0.95, oF: -0.95, aN: 0.12, aF: 0.12, gN: 0.5, gF: 0.5, cN: -1.5, cF: -1.5, qN: -1.1, jN: 1.6, qF: -0.7, jF: 1.2, tx: 0.45, hx: 0.3 });
    return [...golpe, [0.05, toque], [0.05 + 0.24 * k, deitado], [0.05 + 0.42 * k, deitado], [0.05 + 0.68 * k, deLado(b, { ...COM_A_BOLA, qF: -1.4, jF: 1.7, qN: 0.1, jN: 1.7, y: -0.42, tx: 0.35 })], [0.05 + 0.95 * k, COM_A_BOLA], [d.segura + 0.3, COM_A_BOLA]];
  }
  if (d.tipo === 'PE') return [...golpe, [0.12, { ...toque, y: -0.46 }], [0.4, BASE], [0.75, {}]];
  if (d.tipo === 'POR_CIMA') return [...golpe, [0.1, { ...toque, tx: -0.35 }], [0.3, { ...BASE, tx: 0.45 }], [0.65, {}]];
  if (emPe) return [...golpe, [0.12, { ...toque, tx: 0.05 }], [0.4, BASE], [0.7, {}]];
  const chao = deLado(b, { cai: 1.52, y: 0.34, oN: -2.5, oF: -1.7, aN: 0.15, aF: 0.2, gF: 0.3, cN: -0.2, cF: -0.7, qN: -0.4, jN: 0.9, qF: 0.1, jF: 0.35, pF: 0.18, hz: b * 0.25 });
  const joelho = deLado(b, { cai: 0.25, qF: -1.35, jF: 1.7, qN: 0.05, jN: 1.75, y: -0.42, tx: 0.5, oN: -0.5, aN: 0.7, cN: -0.2, oF: -0.9, aF: 0.2, cF: -0.7 });
  // Espalmou: levanta num pulo para a sobra. Vencido: fica no chão, soca a grama e senta.
  if (d.toca) return [...golpe, [0.1, toque], [0.3, chao], [0.48, { ...chao, hz: 0, hx: -0.3 }], [0.78, joelho], [1.05, BASE], [1.3, {}]];
  return [...golpe, [0.08, toque], [0.28, chao], [0.7, { ...chao, hx: 0.35 }], [1.35, { ...chao, hx: 0.45, oE: -1.2, oD: -1.2, aE: 0.5, aD: 0.5, cE: -1.2, cD: -1.2 }], [1.75, { ...joelho, hx: 0.45 }], [2.15, {}]];
}

/** Quanto o corpo já está no lugar da defesa (`fica`, 0 a 1) e do salto (`sobe`, 0 a 1), `tau` em s de Ao Vivo do toque. */
export function lugarDaDefesa(d: Defesa, tau: number): { fica: number; sobe: number } {
  const levanta = d.segura !== null ? [d.segura - 0.25, d.segura + 0.15] : d.toca ? [0.62, 1.15] : [1.4, 2.1];
  const sai = d.voo * 0.55;
  return {
    fica: suave((tau + d.voo * 0.9) / (d.voo * 0.9)) * (1 - suave((tau - levanta[0]!) / (levanta[1]! - levanta[0]!))),
    sobe: tau < 0 ? 1 - limitar(-tau / sai) ** 2 : 1 - limitar((tau - 0.04) / 0.24) ** 2,
  };
}
