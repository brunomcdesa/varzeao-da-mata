/**
 * O que acontece entre os bonecos quando ninguém está decidindo o lance: quem passa com a bola perto de um rival
 * contorna (ou ginga), e o rival dá o bote e erra; ninguém fica na linha de um chute no gol; e quem cobra escanteio ou
 * lateral espera atrás da bola, de frente para o campo. Tudo sai do tempo de jogo; quem ganha a bola é sempre a Timeline.
 */
import { ruido } from '../pixel.js';
import type { EstadoQuadro, JogadorNoQuadro, Timeline } from '../timeline.js';
import { chutesNoGol } from './defesas.js';
import { soltaABola, viagem } from '../dribles.js';
import { poseDoGesto, type Gesto } from './gestos.js';
import { COMPRIMENTO, FUNDO, LARGURA, emJogo, emVivo, limitar, mundoX, mundoZ, suave, velocidade } from './medidas.js';

const chave = (j: Pick<JogadorNoQuadro, 'slot'>): string => `${j.slot.lado}${j.slot.indice}`;

/** Um rival perto do caminho de quem leva a bola. */
export interface Passagem {
  /** O instante em que ficam mais perto (s de jogo). */
  t: number;
  dono: JogadorNoQuadro;
  marcador: JogadorNoQuadro;
  /** De quem leva a bola para o marcador, no mundo (tamanho 1). */
  x: number;
  z: number;
  /** Quanto cada um sai do lugar: quem leva a bola se afasta, o marcador chega. */
  contorna: number;
  chega: number;
  ginga: boolean;
}

interface Cobranca {
  quem: string;
  /** A bola parada, no mundo, e o instante em que ela sai. */
  x: number;
  z: number;
  sai: number;
  /** Onde a Timeline põe quem cobra, no mundo. */
  px: number;
  pz: number;
  /** Num lance curto, a Timeline não o traz a tempo: ele aperta o passo. */
  atrasado: boolean;
}

/** Espaço entre os dois na hora em que um passa pelo outro. */
export const ESPACO_DO_DUELO = 2;
const PERTO = 3.6;
const BLOCO = 60;
const PASSO = 2;
/** Quanto antes a bola já tem que ser do mesmo Jogador (passos de 0,1 s de Ao Vivo); depois, basta um passo. */
const COM_ELA = 3;

const sobeEDesce = (s: number, sobe: number, fica: number, desce: number): number => suave((s + sobe) / sobe) * (1 - suave((s - fica) / desce));

export class Duelos {
  private readonly blocos = new Map<number, Passagem[]>();
  private cobrancas: Cobranca[] | null = null;
  constructor(private readonly tl: Timeline) {}

  /** As passagens que ainda aparecem em `t`. */
  passagens(t: number): Passagem[] {
    const n = Math.floor(t / BLOCO);
    return [n - 1, n, n + 1].flatMap((k) => (k < 0 || Math.abs(t - (k + 0.5) * BLOCO) > BLOCO / 2 + emJogo(1.5) ? [] : this.bloco(k))).filter((p) => Math.abs(p.t - t) < emJogo(1.5));
  }

  private bloco(n: number): Passagem[] {
    let b = this.blocos.get(n);
    if (!b) this.blocos.set(n, (b = this.procurar(n * BLOCO, (n + 1) * BLOCO)));
    return b;
  }

  private procurar(de: number, ate: number): Passagem[] {
    const { tl } = this;
    const quadros: { t: number; e: EstadoQuadro; dono: JogadorNoQuadro | null }[] = [];
    for (let t = de - (COM_ELA + 1) * PASSO; t <= ate + (COM_ELA + 1) * PASSO; t += PASSO) {
      if (t < 0 || t > tl.duracaoDoJogo) { quadros.push({ t, e: quadros[0]?.e ?? tl.estado(0), dono: null }); continue; }
      const e = tl.estado(t);
      let [dono, menor] = [null as JogadorNoQuadro | null, 1];
      if (e.bolaAltura < 0.02 && !e.pausa) for (const j of e.jogadores) {
        const d = Math.hypot(mundoX(j.pos) - mundoX(e.bola), mundoZ(j.pos) - mundoZ(e.bola));
        if (!j.saindo && j.posicao !== 'GOL' && d < menor) [dono, menor] = [j, d];
      }
      quadros.push({ t, e, dono });
    }
    const longe = (k: number, marcador: string): number => {
      const { e, dono } = quadros[k]!;
      const m = e.jogadores.find((j) => !j.saindo && chave(j) === marcador);
      return dono && m ? Math.hypot(mundoX(m.pos) - mundoX(dono.pos), mundoZ(m.pos) - mundoZ(dono.pos)) : Infinity;
    };
    const saida: Passagem[] = [];
    for (let k = COM_ELA + 1; k < quadros.length - COM_ELA - 1; k++) {
      const { t, e, dono } = quadros[k]!;
      if (!dono || t < de || t >= ate || velocidade(dono.vel) < 2) continue;
      let dele = true;
      for (let i = -COM_ELA; i <= 1; i++) if (!quadros[k + i]!.dono || chave(quadros[k + i]!.dono!) !== chave(dono)) dele = false;
      if (!dele) continue;
      for (const m of e.jogadores) {
        if (m.saindo || m.posicao === 'GOL' || m.slot.lado === dono.slot.lado) continue;
        const d = longe(k, chave(m));
        if (d > PERTO || longe(k - 1, chave(m)) < d || longe(k + 1, chave(m)) <= d) continue;
        // Correndo lado a lado não é passagem.
        // Aqui a Timeline já desenhou um drible.
        const nele = (y: JogadorNoQuadro) => tl.dribles.some((x) => Math.abs(x.t - t) < emJogo(1.4) && [x.dono, x.marcador].some((q) => q.lado === y.slot.lado && q.indice === y.slot.indice));
        if (nele(dono) || nele(m)) continue;
        if (velocidade({ x: dono.vel.x - m.vel.x, y: dono.vel.y - m.vel.y }) < 2.5) continue;
        if (saida.some((p) => (chave(p.marcador) === chave(m) && t - p.t < emJogo(1.6)) || t - p.t < emJogo(0.55))) continue;
        const sorte = ruido(Math.round(t) % 997, m.slot.indice, 61);
        let [x, z] = [mundoX(m.pos) - mundoX(dono.pos), mundoZ(m.pos) - mundoZ(dono.pos)];
        // Um por cima do outro: o marcador fica de um dos lados do caminho.
        if (d < 0.35) [x, z] = [dono.vel.y * COMPRIMENTO * (sorte < 0.5 ? 1 : -1), -dono.vel.x * LARGURA * (sorte < 0.5 ? 1 : -1)];
        const n = Math.hypot(x, z) || 1;
        [x, z] = [x / n, z / n];
        // O espaço que falta vem de quem leva a bola; o que sobra, o marcador encurta.
        const cabe = Math.max(0, x > 0 ? mundoX(dono.pos) + LARGURA / 2 - 0.6 : LARGURA / 2 - 0.6 - mundoX(dono.pos)) / Math.max(0.15, Math.abs(x));
        const chega = limitar(d - ESPACO_DO_DUELO + 0.35, 0.35, 1.6);
        const quer = Math.max(0.25, ESPACO_DO_DUELO - d + chega);
        const contorna = Math.min(quer, cabe);
        saida.push({ t, dono, marcador: m, x, z, contorna, chega: chega - (quer - contorna), ginga: sorte > 0.45 && d < 2 });
      }
    }
    return saida;
  }

  /** Onde a bola para na beira do campo para uma cobrança, e quem cobra. */
  private asCobrancas(): Cobranca[] {
    if (this.cobrancas) return this.cobrancas;
    const { tl } = this;
    const saida: Cobranca[] = [];
    let parada = 0;
    for (let t = 2; t < tl.duracaoDoJogo; t += 2) {
      const [a, b] = [tl.bolaNoInstante(t - 2), tl.bolaNoInstante(t)];
      const naBeira = Math.abs(mundoX(b.pos)) > LARGURA / 2 - 1.3;
      if (naBeira && Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y) < 1e-4) { parada++; continue; }
      if (parada >= 3) {
        const [x, z] = [mundoX(a.pos), mundoZ(a.pos)];
        let [quem, menor, px, pz] = ['', 1.6, x, z];
        for (const j of tl.estado(t - 2).jogadores) {
          const d = Math.hypot(mundoX(j.pos) - x, mundoZ(j.pos) - z);
          if (!j.saindo && d < menor) [quem, menor, px, pz] = [chave(j), d, mundoX(j.pos), mundoZ(j.pos)];
        }
        const atrasado = !quem;
        const lance = atrasado ? tl.janelas.find((j) => j.inicio <= t && t <= j.resolucao)?.lance : undefined;
        if (lance?.bolaParada === 'ESCANTEIO') {
          const p = tl.posicaoNoInstante(lance.criador, t - 2);
          [quem, px, pz] = [chave({ slot: lance.criador }), mundoX(p), mundoZ(p)];
        }
        if (quem) saida.push({ quem, x, z, sai: t - 2, px, pz, atrasado });
      }
      parada = 0;
    }
    return (this.cobrancas = saida);
  }

  /** Quanto cada um sai do lugar da Timeline em `t` (x e z, no mundo); `bola` é o que vale também para ela. */
  private desvios(e: EstadoQuadro, t: number): { de: Map<string, [number, number]>; bola: [number, number]; olha: Map<string, [number, number]> } {
    const de = new Map<string, [number, number]>();
    const olha = new Map<string, [number, number]>();
    const bola: [number, number] = [0, 0];
    const soma = (k: string, x: number, z: number) => {
      const d = de.get(k) ?? [0, 0];
      de.set(k, [d[0] + x, d[1] + z]);
    };
    for (const p of this.passagens(t)) {
      const s = emVivo(t - p.t);
      const f = -p.contorna * sobeEDesce(s, 0.38, 0.05, 0.35);
      soma(chave(p.dono), p.x * f, p.z * f);
      bola[0] += p.x * f;
      bola[1] += p.z * f;
      const c = -p.chega * sobeEDesce(s, 0.42, 0.25, 1);
      soma(chave(p.marcador), p.x * c, p.z * c);
    }
    for (const c of chutesNoGol(this.tl)) {
      const f = suave(emVivo(t - c.sai) / 0.8 + 1.1) * (1 - suave(emVivo(t - c.chega) / 0.9));
      if (f <= 0) continue;
      const [a, b] = [this.tl.bolaNoInstante(c.sai).pos, this.tl.bolaNoInstante(c.chega).pos];
      const [ax, az, bx, bz] = [mundoX(a), mundoZ(a), mundoX(b), mundoZ(b)];
      const n = Math.hypot(bx - ax, bz - az) || 1;
      const [ux, uz] = [(bx - ax) / n, (bz - az) / n];
      for (const j of e.jogadores) {
        if (j.saindo || j.posicao === 'GOL') continue;
        const [x, z] = [mundoX(j.pos) - ax, mundoZ(j.pos) - az];
        const ao = x * ux + z * uz;
        // Quem chuta está no começo da linha; daí para a frente, ela fica livre.
        const vale = suave((ao - 0.9) / 1.2) * (1 - suave((ao - n - 0.5) / 1));
        if (vale <= 0) continue;
        const antes = this.tl.posicaoNoInstante(j.slot, c.sai);
        const lado = (mundoX(antes) - ax) * -uz + (mundoZ(antes) - az) * ux >= 0 ? 1 : -1;
        const falta = LINHA_LIVRE - (x * -uz + z * ux) * lado;
        if (falta > 0) soma(chave(j), -uz * lado * falta * f * vale, ux * lado * falta * f * vale);
      }
    }
    for (const c of this.asCobrancas()) {
      const s = emVivo(t - c.sai);
      if (s < -8 || s > 3) continue;
      const j = e.jogadores.find((x) => !x.saindo && chave(x) === c.quem);
      if (!j) continue;
      const [x, z] = [mundoX(j.pos), mundoZ(j.pos)];
      const f = c.atrasado
        ? suave((s + 2.3) / 2.2) * (1 - suave((s - 0.25) / 2.6))
        : (1 - suave((Math.hypot(x - c.x, z - c.z) - 1) / 6)) * (1 - suave((s - 0.25) / 0.8));
      if (f <= 0) continue;
      // Do outro lado da bola em relação à área (escanteio) ou ao campo (lateral).
      const escanteio = Math.abs(c.z) > FUNDO - 1.6;
      const [mx, mz] = escanteio ? [0 - c.x, Math.sign(c.z) * (FUNDO - 7) - c.z] : [-c.x, 0];
      const n = Math.hypot(mx, mz) || 1;
      const atras = escanteio ? 0.75 : 0.45;
      soma(c.quem, (c.x - (mx / n) * atras - c.px) * f, (c.z - (mz / n) * atras - c.pz) * f);
      if (c.atrasado ? f > 0.9 : Math.hypot(x - c.x, z - c.z) < 2) olha.set(c.quem, [c.x + (mx / n) * 9, c.z + (mz / n) * 9]);
    }
    return { de, bola, olha };
  }

  /** O quadro da Timeline com os bonecos reagindo uns aos outros. */
  estado(e: EstadoQuadro, t: number): EstadoQuadro {
    if (e.pausa) return e;
    const agora = this.desvios(e, t);
    if (!agora.de.size) return e;
    const antes = this.desvios(e, t - DT);
    const jogadores = e.jogadores.map((j) => {
      const d = j.saindo ? undefined : agora.de.get(chave(j));
      if (!d) return j;
      const a = antes.de.get(chave(j)) ?? [0, 0];
      const o = agora.olha.get(chave(j));
      return {
        ...j,
        pos: { x: j.pos.x + d[0] / LARGURA, y: j.pos.y + d[1] / COMPRIMENTO },
        vel: { x: j.vel.x + (d[0] - a[0]) / LARGURA / DT, y: j.vel.y + (d[1] - a[1]) / COMPRIMENTO / DT },
        ...(o ? { olhar: { x: 0.5 + o[0] / LARGURA, y: 0.5 + o[1] / COMPRIMENTO } } : {}),
      };
    });
    return { ...e, jogadores, bola: { x: e.bola.x + agora.bola[0] / LARGURA, y: e.bola.y + agora.bola[1] / COMPRIMENTO } };
  }

  /** O bote do marcador e a ginga de quem passa, para quem não está em outro gesto. */
  gestos(t: number, mapa: Map<string, Gesto>): Map<string, Gesto> {
    for (const p of this.passagens(t)) {
      const [m, d] = [chave(p.marcador), chave(p.dono)];
      if (!mapa.has(m)) mapa.set(m, { tipo: 'BOTE', slot: p.marcador.slot, contato: p.t - emJogo(0.04), lado: 1, alto: 0 });
      if (!p.ginga || mapa.has(d) || Math.abs(emVivo(t - p.t)) > 0.8) continue;
      // Finge para o lado do marcador e sai para o outro.
      const r = Math.atan2(p.dono.vel.x * LARGURA, p.dono.vel.y * COMPRIMENTO);
      mapa.set(d, { tipo: 'GINGA', slot: p.dono.slot, contato: p.t - emJogo(0.12), lado: -p.x * Math.cos(r) + p.z * Math.sin(r) >= 0 ? 1 : -1, alto: 0 });
    }
    for (const d of this.tl.dribles) {
      if (Math.abs(emVivo(t - d.t)) > 1.1) continue;
      const [m, q] = [`${d.marcador.lado}${d.marcador.indice}`, `${d.dono.lado}${d.dono.indice}`];
      const base = { lado: d.finge, alto: 0 };
      const dono: Gesto = d.tipo === 'ELASTICO' ? { ...base, tipo: 'ELASTICO', slot: d.dono, contato: d.t } : d.tipo === 'PEDALADA' ? { ...base, tipo: 'GINGA', slot: d.dono, contato: d.t - 1 } : { ...base, tipo: d.tipo === 'CHAPEU' ? 'CAVADINHA' : 'TOQUINHO', slot: d.dono, contato: viagem(d)[0] };
      const marcador: Gesto = { ...base, tipo: d.tipo === 'CANETA' ? 'CANETADO' : d.tipo === 'CHAPEU' ? 'ENCOBERTO' : 'BOTE', slot: d.marcador, contato: d.t };
      const domina: Gesto | null = soltaABola(d.tipo) ? { ...base, tipo: 'DOMINIO', slot: d.dono, contato: viagem(d)[1] } : null;
      const dele = poseDoGesto(dono, t) ? dono : domina && poseDoGesto(domina, t) ? domina : null;
      if (!mapa.has(q) && dele) mapa.set(q, dele);
      if (!mapa.has(m) && poseDoGesto(marcador, t)) mapa.set(m, marcador);
    }
    return mapa;
  }
}

/** Meia largura da linha do chute no gol que fica sem ninguém. */
const LINHA_LIVRE = 1.05;
const DT = 1;
