/**
 * As pernas pisam de verdade: cada pé encosta num ponto do chão e fica preso nele enquanto o corpo passa por cima; só
 * depois sai para o próximo passo. O ritmo vem de quanto o boneco andou no mundo, e não da velocidade da Timeline:
 * quem desvia, contorna ou é empurrado também dá passos.
 */
import { limitar, suave } from './medidas.js';

/** Do chão ao tornozelo, coxa e canela (unidades do boneco). */
export const TORNOZELO = 0.09;
const [COXA, CANELA] = [0.47, 0.44];
const ESTICADA = COXA + CANELA - 0.006;
/** Do tornozelo à ponta do pé, por onde ele sai do chão. */
const PONTA = 0.15;
/** Quanto o pé pode ficar longe do lugar dele com o boneco parado antes de dar um passinho. */
const FOLGA_PARADO = 0.24;

/** Quanto o corpo anda num ciclo (dois passos) e em que parte dele cada pé está no chão. */
export function marcha(v: number, deLado = 0): { ciclo: number; apoio: number; pisada: number } {
  // De lado, passos curtos: a perna não abre tanto.
  const curto = 1 - 0.38 * deLado;
  const ciclo = (v < 5 ? 0.6 + 0.42 * v : 2.7 + 0.27 * (v - 5)) * curto;
  const pisada = Math.min(ciclo * 0.62, (0.74 + 0.02 * v) * curto);
  return { ciclo, apoio: pisada / ciclo, pisada };
}

export interface Pe {
  /** Onde está o tornozelo, no mundo, e quanto a ponta aponta para baixo (rad). */
  x: number;
  y: number;
  z: number;
  ponta: number;
  noChao: boolean;
}
interface Perna extends Pe {
  lado: 1 | -1;
  /** Onde pisou, ou de onde saiu. */
  px: number;
  pz: number;
}

const resto = (x: number): number => x - Math.floor(x);

export class Passos {
  /** 0 a 1: no 0, o pé esquerdo pisa; no 0,5, o direito. */
  fase = 0;
  readonly pes: [Perna, Perna] = [this.nova(-1), this.nova(1)];
  /** Velocidade de verdade no mundo (u/s) e quanto ela está mudando. */
  vx = 0;
  vz = 0;
  ax = 0;
  az = 0;
  /** 0 = anda para a frente ou para trás; 1 = de lado. */
  private deLado = 0;
  private x = NaN;
  private z = NaN;

  private nova(lado: 1 | -1): Perna {
    return { lado, x: 0, y: TORNOZELO, z: 0, px: 0, pz: 0, ponta: 0, noChao: true };
  }

  get v(): number {
    return Math.hypot(this.vx, this.vz);
  }

  /**
   * Anda `dt` s até (x, z), olhando para `rumo`. `abre`: distância de cada pé ao meio do corpo. `toque`: daqui a quantos
   * segundos ele chuta com a direita (o pé esquerdo procura estar no chão nessa hora).
   */
  andar(x: number, z: number, rumo: number, dt: number, abre = 0.19, toque: number | null = null): void {
    const [s, c] = [Math.sin(rumo), Math.cos(rumo)];
    const saltou = Number.isNaN(this.x) || dt <= 0 || Math.hypot(x - this.x, z - this.z) > Math.max(1.2, dt * 45);
    if (saltou) {
      if (dt === 0 && x === this.x && z === this.z) return;
      [this.x, this.z, this.vx, this.vz, this.ax, this.az, this.fase] = [x, z, 0, 0, 0, 0, 0.1];
      for (const p of this.pes) {
        p.px = p.x = x + p.lado * abre * c;
        p.pz = p.z = z - p.lado * abre * s;
        [p.y, p.ponta, p.noChao] = [TORNOZELO, 0, true];
      }
      return;
    }
    const [dx, dz] = [x - this.x, z - this.z];
    [this.x, this.z] = [x, z];
    const k = 1 - Math.exp(-dt * 22);
    const [ax, az] = [(dx / dt - this.vx) * k, (dz / dt - this.vz) * k];
    this.vx += ax;
    this.vz += az;
    const m = 1 - Math.exp(-dt * 9);
    this.ax += (ax / dt - this.ax) * m;
    this.az += (az / dt - this.az) * m;
    const v = this.v;
    const [ux, uz] = v > 0.05 ? [this.vx / v, this.vz / v] : [0, 0];
    this.deLado += (Math.abs(ux * c - uz * s) - this.deLado) * m;
    const { ciclo, apoio, pisada } = marcha(v, this.deLado);

    const casa = (p: Perna): [number, number] => [x + p.lado * abre * c, z - p.lado * abre * s];
    // Parado, só mexe o pé que ficou longe do lugar (ou o que ainda está no ar).
    const longe = this.pes.some((p) => !p.noChao || Math.hypot(p.px - casa(p)[0], p.pz - casa(p)[1]) > FOLGA_PARADO);
    let ritmo = v / ciclo;
    if (v < 1.2) ritmo = longe ? Math.max(ritmo, 1.5) : v < 0.25 ? 0 : ritmo;
    if (toque !== null && toque > 0.02 && ritmo > 0) {
      const erro = resto(apoio * 0.45 - (this.fase + toque * ritmo) + 0.5) - 0.5;
      ritmo *= 1 + limitar(erro / (toque * ritmo), -0.4, 0.5);
    }
    this.fase = resto(this.fase + Math.min(0.45, ritmo * dt));

    const forca = suave((v - 1) / 5);
    for (const p of this.pes) {
      const f = resto(this.fase + (p.lado < 0 ? 0 : 0.5));
      const [hx, hz] = casa(p);
      if (f < apoio) {
        // Pisou: daqui até sair, o ponto não muda.
        if (!p.noChao) [p.px, p.pz, p.noChao] = [hx + ux * pisada * 0.46, hz + uz * pisada * 0.46, true];
        const sai = suave((f / apoio - 0.5) / 0.5) * (0.35 + 0.45 * forca) * limitar(v / 1.5);
        // O calcanhar levanta e a ponta fica.
        p.ponta = sai;
        p.y = TORNOZELO + PONTA * Math.sin(sai);
        const volta = PONTA * (1 - Math.cos(sai));
        [p.x, p.z] = [p.px + s * volta, p.pz + c * volta];
        continue;
      }
      if (p.noChao) [p.px, p.pz, p.noChao] = [p.x, p.z, false];
      const u = (f - apoio) / (1 - apoio);
      // Até pisar, o corpo ainda anda o que falta do ciclo.
      const falta = ritmo > 0 ? Math.min((1 - f) / ritmo, 0.8) * v : 0;
      const [cx, cz] = [hx + ux * (falta + pisada * 0.46), hz + uz * (falta + pisada * 0.46)];
      const e = suave(u);
      [p.x, p.z] = [p.px + (cx - p.px) * e, p.pz + (cz - p.pz) * e];
      // O joelho puxa o pé para cima mais cedo na corrida.
      const alto = Math.sin(Math.PI * u ** (1 - 0.3 * forca));
      const solta = PONTA * Math.sin((0.35 + 0.45 * forca) * limitar(v / 1.5)) * (1 - suave(u / 0.5));
      p.y = TORNOZELO + solta + alto * (0.07 + 0.05 * limitar(v / 2) + 0.3 * forca + 0.1 * suave((v - 6) / 5));
      p.ponta = (0.35 + 0.45 * forca) * limitar(v / 1.5) * (1 - suave(u / 0.75)) - 0.28 * forca * suave((u - 0.5) / 0.4);
    }
  }

  /** O quadril sobe no voo e desce no apoio. */
  sobe(): number {
    const { apoio } = marcha(this.v, this.deLado);
    return Math.cos(4 * Math.PI * (this.fase - apoio / 2 - 0.25)) * (0.015 + 0.075 * suave((this.v - 1) / 7));
  }

  /**
   * A fase da corrida para os braços: sen = -1 com a perna esquerda toda à frente. `atraso`: s que o corpo leva para
   * chegar na pose; a fase vai adiantada nisso, para o braço bater junto com a perna contrária.
   */
  bracos(atraso = 0): number {
    const ritmo = (this.v / marcha(this.v, this.deLado).ciclo) * 2 * Math.PI;
    return Math.atan(ritmo * atraso) + this.fase * 2 * Math.PI - Math.PI / 2 + marcha(this.v, this.deLado).apoio * 0.6;
  }
}

/** Até que altura o quadril pode estar para a perna alcançar um pé a `longe` de distância no chão. */
export const alcance = (longe: number, alto: number): number => alto + Math.sqrt(Math.max(0.09, ESTICADA ** 2 - longe ** 2));

/**
 * Os ângulos da perna (coxa para a frente, coxa para o lado e joelho) que põem o tornozelo em (x, y, z) a partir do
 * quadril, com o joelho para a frente.
 */
export function dobrar(x: number, y: number, z: number): { q: number; r: number; j: number } {
  const d = limitar(Math.hypot(x, y, z), 0.25, ESTICADA);
  const j = Math.acos(limitar((d * d - COXA ** 2 - CANELA ** 2) / (2 * COXA * CANELA), -1, 1));
  const Y = COXA + CANELA * Math.cos(j);
  const Z = -CANELA * Math.sin(j);
  const n = d / (Math.hypot(x, y, z) || 1);
  const r = Math.asin(limitar((x * n) / Y, -0.8, 0.8));
  // Y aponta para baixo: a perna reta é (0, -Y, Z).
  const q = Math.atan2(z * n, -y * n) - Math.atan2(Z, Y * Math.cos(r));
  return { q: -Math.atan2(Math.sin(q), Math.cos(q)), r, j };
}
