import { describe, expect, it } from 'vitest';
import { Timeline } from '@liga/renderer';
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao } from '@liga/shared';
import { simularPartidaT4 } from '@liga/sim';
import { legendaDoLance, situacaoDoSeguido } from '../src/legendaDoLance.js';
import { resumoDoSeguido } from '../src/visaoDoReplay.js';

const esc = (time: 'ONC' | 'CAP', ovr: number) =>
  ({ time, jogadores: posicoesDaFormacaoT4('4-4-2').map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr, habilidades: habilidadesDoPerfilT4(posicao, ovr) })), banco: [] }) as unknown as Escalacao;
const partida = (seed: number) => {
  const e = { mandante: esc('ONC', 72), visitante: esc('CAP', 70) };
  const r = simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } } as unknown as Parameters<typeof simularPartidaT4>[0]);
  return new Timeline(r as unknown as ConstructorParameters<typeof Timeline>[0], e);
};
const nomes = { mandante: Array.from({ length: 11 }, (_, k) => `onça${k}`), visitante: Array.from({ length: 11 }, (_, k) => `capi${k}`) };

describe('Legenda do lance (ADR-0179)', () => {
  const jogos = [11, 12, 13].map(partida);

  it('nunca conta o desfecho antes de a jogada se resolver', () => {
    for (const tl of jogos)
      for (const j of tl.janelas)
        for (let t = j.inicio; t < j.resolucao; t += 3) {
          const x = legendaDoLance(tl, t, nomes);
          // O desfecho do lance anterior pode ainda estar na tela; o deste, nunca.
          if (x.tipo === 'JOGADA') expect(x.texto).not.toMatch(/gol |defende|desarma|para fora|corta|bloque/i);
        }
  });

  it('nos pênaltis mostra o placar da disputa, sem adiantar a cobrança', () => {
    const e = { mandante: esc('ONC', 70), visitante: esc('CAP', 70) };
    const r = Array.from({ length: 200 }, (_, seed) =>
      simularPartidaT4({ ...e, seed, fase: 'MATA_MATA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } } as unknown as Parameters<typeof simularPartidaT4>[0]),
    ).find((x) => x.penaltis)!;
    const tl = new Timeline(r as unknown as ConstructorParameters<typeof Timeline>[0], e);
    const em = (t: number) => legendaDoLance(tl, t, nomes);
    expect(em(tl.duracaoDoJogo + 1)).toEqual({ lado: null, texto: 'Pênaltis: Onça 0 × 0 Capivara', tipo: 'PENALTIS' });
    const placar = { mandante: 0, visitante: 0 };
    const frase = () => `Pênaltis: Onça ${placar.mandante} × ${placar.visitante} Capivara`;
    r.penaltis!.cobrancas.forEach((c, k) => {
      expect(em(tl.instanteDaCobranca(k) - 1).texto).toBe(frase());
      if (c.convertida) placar[c.lado]++;
      expect(em(tl.instanteDaCobranca(k) + 1).texto).toBe(frase());
    });
    expect(em(tl.duracao).texto).toBe(`Pênaltis: Onça ${r.penaltis!.placar.mandante} × ${r.penaltis!.placar.visitante} Capivara`);
  });

  it('na resolução diz o que aconteceu, com o escudo de quem fez', () => {
    for (const tl of jogos)
      for (const j of tl.janelas) {
        const x = legendaDoLance(tl, j.resolucao, nomes);
        expect(x.tipo).toBe(j.lance.tipo === 'GOL' ? 'GOL' : 'DESFECHO');
        if (j.lance.tipo === 'GOL') expect(x).toMatchObject({ lado: j.lance.ataque, texto: expect.stringMatching(/^Gol/) });
        if (j.lance.tipo === 'DESARME' && j.lance.defensor) expect(x.lado).toBe(j.lance.defensor.lado);
      }
  });

  it('T5 (ADR-0214): na construção diz o passo que está na tela, sem contar se deu certo', () => {
    const e = { mandante: esc('ONC', 72), visitante: esc('CAP', 70) };
    const r = simularPartidaT4({ ...e, seed: 21, fase: 'LIGA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', t5: true } as unknown as Parameters<typeof simularPartidaT4>[0]);
    const tl = new Timeline(r as unknown as ConstructorParameters<typeof Timeline>[0], e);
    let vistos = 0;
    tl.janelas.forEach((j, i) => {
      if (!j.inicioDaJogada) return;
      for (let t = j.inicio + 8; t < j.inicioDaJogada; t += 6) {
        const passo = tl.passoDaConstrucao(i, t);
        if (!passo || t >= j.resolucao) continue;
        const x = legendaDoLance(tl, t, nomes);
        expect(x.tipo).toBe('JOGADA');
        expect(x.texto).toMatch(/toca para|conduz|parte para cima/);
        expect(x.texto).not.toMatch(/corta|desarma|rouba|intercepta/i);
        vistos++;
      }
    });
    expect(vistos).toBeGreaterThan(10);
  });

  it('no toque de bola diz o Time que está com ela, e sempre há frase', () => {
    for (const tl of jogos)
      for (let t = 0; t <= tl.duracao; t += 11) {
        const x = legendaDoLance(tl, t, nomes);
        expect(x.texto.length).toBeGreaterThan(3);
        expect(x.texto).not.toMatch(/undefined|null/);
        const b = tl.bolaNoToque(t);
        if (/troca passes/.test(x.texto)) expect(x.lado).toBe(b!.lado);
      }
  });

  it('o cartão de quem é seguido soma até agora, e no fim bate com o placar', () => {
    const tl = jogos.find((x) => x.janelas.some((j) => j.lance.tipo === 'GOL'))!;
    const soma = (t: number) => (['mandante', 'visitante'] as const).flatMap((lado) => Array.from({ length: 11 }, (_, ocupante) => situacaoDoSeguido(tl, t, { lado, ocupante }).gols)).reduce((a, b) => a + b, 0);
    expect(soma(0)).toBe(0);
    const p = tl.placarEm(tl.duracaoDoJogo);
    expect(soma(tl.duracaoDoJogo)).toBe(p.mandante + p.visitante);
  });

  it('o resumo do cartão tem singular, plural e avisa quem está fora', () => {
    const zero = { emCampo: true, gols: 0, assistencias: 0, finalizacoes: 0, defesas: 0, desarmes: 0 };
    expect(resumoDoSeguido(zero)).toBe('Ainda sem lances');
    expect(resumoDoSeguido({ ...zero, gols: 1, finalizacoes: 2 })).toBe('Até aqui: 1 gol · 2 finalizações');
    expect(resumoDoSeguido({ ...zero, emCampo: false, desarmes: 1 })).toBe('Fora de campo agora. Até aqui: 1 desarme');
  });
});
