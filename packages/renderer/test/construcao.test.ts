import { describe, expect, it } from 'vitest';
import { REGUA, viagem } from '../src/dribles.js';
import { FISICA_DE_GENTE, sentido, type TrechoBola } from '../src/jogada.js';
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, VERSAO_SIM_T4, type EscalacaoT4, type LanceT4, type ResultadoPartida } from '@liga/sim';
import { DURACAO_DO_CORTE, DURACAO_PASSO, duracaoDesejada, fracaoDaConstrucao, primeiroComBola, terminaNoCorte } from '../src/construcao.js';
import { DURACAO_JOGADA, Timeline } from '../src/timeline.js';

/** Jogada em passos (T5, ADR-0214): a construção desenhada antes da jogada. */
const esc = (time: TimeId): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4('4-4-2').map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr: 70, habilidades: habilidadesDoPerfilT4(p, 70) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: 67, habilidades: habilidadesDoPerfilT4(p, 67) })),
});
const e = { mandante: esc('ONC'), visitante: esc('CAP') };
const escalacoes = e as unknown as Record<'mandante' | 'visitante', Escalacao>;
const jogo = (seed: number) =>
  simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: '4-4-2' as FormacaoT4, visitante: '4-4-2' as FormacaoT4 }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', t5: true }) as unknown as ResultadoPartida;

describe('Construção da jogada no desenho (T5, ADR-0214)', () => {
  it('a duração pedida: um passo a mais = DURACAO_PASSO a mais; o corte troca a jogada pelo final curto', () => {
    const base = { numero: 1, minuto: 10, ataque: 'mandante', criador: { lado: 'mandante', indice: 5 }, tipo: 'DESARME', defensor: { lado: 'visitante', indice: 6 } } as LanceT4;
    expect(duracaoDesejada(base, DURACAO_JOGADA)).toBe(DURACAO_JOGADA);
    expect(fracaoDaConstrucao(base, DURACAO_JOGADA)).toBe(0);
    const de = { lado: 'mandante', indice: 5 } as const, para = { lado: 'mandante', indice: 7 } as const, marcador = { lado: 'visitante', indice: 8 } as const;
    const dois = { ...base, tipo: 'GOL', passos: [{ tipo: 'TOQUE', de, para, marcador, ok: true }, { tipo: 'DRIBLE', de: para, marcador, ok: true }] } as LanceT4;
    expect(duracaoDesejada(dois, DURACAO_JOGADA)).toBe(2 * DURACAO_PASSO + DURACAO_JOGADA);
    expect(primeiroComBola(dois)).toEqual(de);
    const corte = { ...base, passos: [{ tipo: 'TOQUE', de, para, marcador, ok: false }] } as LanceT4;
    expect(terminaNoCorte(corte)).toBe(true);
    expect(duracaoDesejada(corte, DURACAO_JOGADA)).toBe(DURACAO_PASSO + DURACAO_DO_CORTE);
    // Drible errado: o passo errado é a própria jogada (o desarme de sempre).
    const dribleErrado = { ...base, passos: [{ tipo: 'TOQUE', de, para, marcador, ok: true }, { tipo: 'DRIBLE', de: para, marcador, ok: false }] } as LanceT4;
    expect(terminaNoCorte(dribleErrado)).toBe(false);
    expect(duracaoDesejada(dribleErrado, DURACAO_JOGADA)).toBe(DURACAO_PASSO + DURACAO_JOGADA);
  });

  it('a bola nunca teleporta e a jogada com passos dura mais que a sem passos', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const r = jogo(seed);
      const t = new Timeline(r, escalacoes);
      let antes = t.estado(0).bola;
      let maior = 0;
      for (let s = 0.5; s < t.duracao; s += 0.5) {
        const b = t.estado(s).bola;
        maior = Math.max(maior, Math.hypot(b.x - antes.x, b.y - antes.y));
        antes = b;
      }
      // Meio segundo de jogo: nem o chute mais forte anda um quinto do campo.
      expect(maior).toBeLessThan(0.2);
    }
  });

  it('o primeiro a tocar na bola na construção é quem a sim diz', () => {
    const r = jogo(2);
    const t = new Timeline(r, escalacoes);
    let vistos = 0;
    r.lances.forEach((l, i) => {
      // Num lance apertado, os primeiros passos não são desenhados (ADR-0219).
      const p = (t.janelas[i]!.lance as LanceT4).passos;
      if (!p?.length) return;
      expect((l as LanceT4).passos!.slice(-p.length)).toEqual(p);
      const plano = t.planos[i]!;
      const posse = plano.bola.find((b) => b.tipo === 'POSSE');
      expect(posse && 'ator' in posse ? posse.ator : null).toEqual(p[0]!.de);
      vistos++;
    });
    expect(vistos).toBeGreaterThan(5);
  });

  it('no passe cortado, o marcador fica com a bola e ela termina parada', () => {
    let vistos = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const r = jogo(seed);
      const t = new Timeline(r, escalacoes);
      r.lances.forEach((l, i) => {
        if (!terminaNoCorte(l)) return;
        const ultimo = (l as LanceT4).passos!.at(-1)!;
        const plano = t.planos[i]!;
        expect(plano.bola.some((b) => b.tipo === 'POSSE' && b.ator.lado === ultimo.marcador.lado && b.ator.indice === ultimo.marcador.indice)).toBe(true);
        expect(plano.bola.at(-1)!.tipo).toBe('PARADA');
        vistos++;
      });
    }
    expect(vistos).toBeGreaterThan(0);
  });

  it('sem a T5 (mesmo jogo, versão da T4) não há construção desenhada', () => {
    const r = { ...jogo(3), versaoSim: VERSAO_SIM_T4 } as ResultadoPartida;
    const t5 = new Timeline(jogo(3), escalacoes);
    const t4 = new Timeline(r, escalacoes);
    expect(t4.planos.map((p) => p.bola.length)).not.toEqual(t5.planos.map((p) => p.bola.length));
    const i = r.lances.findIndex((l) => (l as LanceT4).passos && !terminaNoCorte(l));
    expect(t4.janelas[i]!.fim - t4.janelas[i]!.inicio).toBeLessThan(t5.janelas[i]!.fim - t5.janelas[i]!.inicio + 1e-9);
  });
});

describe('Bola solta buscada (T5, ADR-0214)', () => {
  it('a bola solta não voa sozinha até o pé: só sai de um ponto quando alguém chuta dali', () => {
    for (let seed = 1; seed <= 3; seed++) {
      const tl = new Timeline(jogo(seed), escalacoes) as unknown as { faixas: { inicio: number; fim: number; plano: import('../src/jogada.js').Plano }[]; bolaEm: (t: number, i: number) => { pos: { x: number; y: number } } };
      tl.faixas.forEach((fx, idx) => {
        fx.plano.bola.forEach((b) => {
          if (b.tipo !== 'VOO' || !('ponto' in b.origem) || !('ator' in b.destino)) return;
          const t0 = fx.inicio + b.de * (fx.fim - fx.inicio), t1 = fx.inicio + b.ate * (fx.fim - fx.inicio);
          const a = tl.bolaEm(t0 + 0.01, idx).pos, c = tl.bolaEm(t1 - 0.01, idx).pos;
          if (Math.hypot(a.x - c.x, a.y - c.y) < 0.05) return;
          const chutou = fx.plano.acoes.some((x) => ['PASSE', 'CHUTE', 'ARREMESSO'].includes(x.acao) && Math.abs(x.de - b.de) < 0.05);
          expect(chutou).toBe(true);
        });
      });
    }
  });

  it('quem vai jogar chega na bola parada antes de levá-la (sem a bola pular para o pé)', () => {
    for (let seed = 1; seed <= 3; seed++) {
      const tl = new Timeline(jogo(seed), escalacoes) as unknown as { faixas: { inicio: number; fim: number; plano: import('../src/jogada.js').Plano }[]; bolaEm: (t: number, i: number) => { pos: { x: number; y: number } } };
      tl.faixas.forEach((fx, idx) => {
        fx.plano.bola.forEach((b, k) => {
          if (b.tipo !== 'POSSE' || !b.buscada || fx.plano.bola[k - 1]?.tipo !== 'PARADA') return;
          for (let f = b.de; f < b.ate; f += 0.01) {
            const t = fx.inicio + f * (fx.fim - fx.inicio);
            const a = tl.bolaEm(t, idx).pos, c = tl.bolaEm(t + 0.5, idx).pos;
            expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeLessThan(0.05);
          }
        });
      });
    }
  });
});

describe('Corridas em velocidade de gente (ADR-0218)', () => {
  it('ninguém atravessa o campo num instante, e quem finaliza chega na hora', () => {
    let chutes = 0;
    for (let seed = 1; seed <= 3; seed++) {
      const tl = new Timeline(jogo(seed), escalacoes);
      let antes = tl.estado(0);
      for (let t = 0.5; t < tl.duracaoDoJogo; t += 0.5) {
        const e = tl.estado(t);
        e.jogadores.forEach((j, k) => {
          const a = antes.jogadores[k];
          if (!a || a.slot.lado !== j.slot.lado || a.slot.indice !== j.slot.indice || j.saindo || a.saindo || j.ocupante !== undefined) return;
          const v = Math.hypot(j.pos.x - a.pos.x, j.pos.y - a.pos.y) / 0.5;
          // A folga é do balanço do corpo nos dribles.
          if (v >= FISICA_DE_GENTE.sprint * 1.4) expect.fail(`t ${t}: ${v}`);
        });
        antes = e;
      }
      for (const j of tl.janelas) {
        const F = j.lance.finalizador;
        const chute = F && tl.acoesPerto(j.resolucao - 10, 40).find((a) => a.acao === 'CHUTE' && a.slot.lado === F.lado && a.slot.indice === F.indice && a.sai !== undefined);
        if (!F || !chute) continue;
        const [p, b] = [tl.posicaoNoInstante(F, chute.sai!), tl.bolaNoInstante(chute.sai!).pos];
        expect(Math.hypot(p.x - b.x, p.y - b.y)).toBeLessThan(0.05);
        expect(Math.abs(p.y - (F.lado === 'mandante' ? 0 : 1)), 'no campo de ataque').toBeLessThan(0.5);
        chutes++;
      }
    }
    expect(chutes).toBeGreaterThan(20);
  });
});

describe('Bola e dribles (ADR-0219)', () => {
  const jogos = [1, 2, 3].map((s) => new Timeline(jogo(s), escalacoes));
  const longe = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot((a.x - b.x) * REGUA.x, (a.y - b.y) * REGUA.y);

  it('quem leva a bola não volta de costas para recomeçar o lance', () => {
    for (const tl of jogos) for (const fx of (tl as unknown as { faixas: { inicio: number; fim: number; plano: { bola: TrechoBola[] } }[] }).faixas)
      for (const b of fx.plano.bola) {
        if (b.tipo !== 'POSSE' || b.buscada || tl.escalacoes[b.ator.lado].jogadores[b.ator.indice]!.posicao === 'GOL') continue;
        const [de, ate] = [b.de, b.ate].map((f) => fx.inicio + f * (fx.fim - fx.inicio)) as [number, number];
        let frente = -Infinity;
        // Quem recebe voltando ainda freia; daí em diante, só para a frente.
        for (let t = de + 8; t < ate; t += 1) {
          const y: number = tl.posicaoNoInstante(b.ator, t).y * sentido(b.ator.lado);
          if (frente - y > 0.03) expect.fail(`t ${t}: voltou ${(frente - y) * 60}`);
          frente = Math.max(frente, y);
        }
      }
  });

  it('a bola nunca pula: no ar ou no chão, dá para ver o caminho dela', () => {
    for (const tl of jogos) {
      const rapidas: number[] = [];
      for (let t = 0.5; t < tl.duracaoDoJogo; t += 0.5) if (longe(tl.bolaNoInstante(t).pos, tl.bolaNoInstante(t - 0.5).pos) > 2.2) rapidas.push(t);
      expect(rapidas.length, rapidas.join(' ')).toBeLessThan(4);
    }
  });

  it('na caneta a bola passa reta entre as pernas, e no chapéu bem acima do marcador', () => {
    let [canetas, chapeus] = [0, 0];
    for (const seed of [12, 13, 19]) {
      const tl = new Timeline(jogo(seed), escalacoes);
      for (const d of tl.dribles) {
        if (d.tipo !== 'CANETA' && d.tipo !== 'CHAPEU') continue;
        const marcador = (t: number) => tl.estado(t).jogadores.find((j) => j.slot.lado === d.marcador.lado && j.slot.indice === d.marcador.indice)!.pos;
        if (longe(marcador(d.t), d.plantado) > 0.6) continue;
        const [a, b, c] = [-5, 0, 5].map((x) => tl.bolaNoInstante(d.t + x)) as [ReturnType<Timeline['bolaNoInstante']>, ReturnType<Timeline['bolaNoInstante']>, ReturnType<Timeline['bolaNoInstante']>];
        // Passa pelo meio dele, sem mudar de direção.
        expect(longe(b.pos, marcador(d.t))).toBeLessThan(0.7);
        const [u, v] = [{ x: (b.pos.x - a.pos.x) * REGUA.x, y: (b.pos.y - a.pos.y) * REGUA.y }, { x: (c.pos.x - b.pos.x) * REGUA.x, y: (c.pos.y - b.pos.y) * REGUA.y }];
        expect((u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y))).toBeGreaterThan(0.98);
        if (d.tipo === 'CANETA') { expect(b.altura).toBe(0); canetas++; }
        else { expect(b.altura).toBeGreaterThan(1); chapeus++; }
        // Quem dribla vai por fora, sem atravessar o marcador.
        for (let t = d.t - 8; t <= d.t + 5; t += 1) expect(longe(tl.estado(t).jogadores.find((j) => j.slot.lado === d.dono.lado && j.slot.indice === d.dono.indice)!.pos, marcador(t)), `${seed} ${d.tipo} ${t - d.t}`).toBeGreaterThan(0.9);
      }
    }
    expect(canetas).toBeGreaterThan(0);
    expect(chapeus).toBeGreaterThan(0);
  });

  it('os dribles variam, com o marcador no lugar e a bola saindo do pé e voltando a ele', () => {
    const tipos = new Set<string>();
    for (const tl of jogos) for (const d of tl.dribles) {
      tipos.add(d.tipo);
      expect(d.dono.lado).not.toBe(d.marcador.lado);
      expect(longe(tl.posicaoNoInstante(d.marcador, d.t), d.plantado), `${d.tipo} ${d.t}`).toBeLessThan(1.6);
      const [bola, dono] = [tl.bolaNoInstante(d.t), tl.posicaoNoInstante(d.dono, d.t)];
      // Na caneta, a bola passa entre as pernas; no chapéu, por cima da cabeça.
      if (d.tipo === 'CANETA' || d.tipo === 'CHAPEU') expect(longe(bola.pos, d.plantado)).toBeLessThan(0.3);
      expect(bola.altura > 0.5).toBe(d.tipo === 'CHAPEU');
      expect(longe(bola.pos, dono)).toBeLessThan(3.6);
      for (const t of [viagem(d)[0], viagem(d)[1]]) expect(longe(tl.bolaNoInstante(t).pos, tl.posicaoNoInstante(d.dono, t))).toBeLessThan(1.2);
    }
    expect(tipos.size).toBeGreaterThanOrEqual(4);
  });

  it('o lance respira: quem não está nele não se amontoa em volta da bola (ADR-0220)', () => {
    for (const tl of jogos) {
      const perto: number[] = [];
      for (const j of tl.janelas) {
        if (j.lance.bolaParada || !['TABELA', 'INDIVIDUAL'].includes(tl.planos[tl.janelas.indexOf(j)]!.estilo)) continue;
        for (let t = j.inicio + (j.fim - j.inicio) * 0.3; t < j.resolucao; t += 4) {
          const e = tl.estado(t);
          perto.push(e.jogadores.filter((x) => longe(x.pos, e.bola) < 8).length);
        }
      }
      expect(perto.length).toBeGreaterThan(20);
      expect(perto.reduce((a, b) => a + b, 0) / perto.length).toBeLessThan(3.8);
      expect(perto.filter((n) => n > 6).length / perto.length).toBeLessThan(0.05);
    }
  });

  it('num lance apertado, a construção perde passos em vez de ser espremida', () => {
    for (const tl of jogos) for (const j of tl.janelas) {
      if (primeiroComBola(j.lance) && ((j.lance as LanceT4).passos?.filter((p) => p.ok).length ?? 0) > 0 && !terminaNoCorte(j.lance)) expect(j.fim - j.inicio).toBeGreaterThanOrEqual(duracaoDesejada(j.lance, DURACAO_JOGADA) * 0.59);
    }
  });
});
