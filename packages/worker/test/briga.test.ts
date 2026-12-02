import { describe, expect, it } from 'vitest';
import { brigaDaPartida, brigaDoTime, etapaDa, necessidadeNaBriga, necessidadeNoRebaixamento, situacoesNaBriga, situacoesNoRebaixamento, textoDaNecessidade, textoDaNecessidadeNoRebaixamento, valeAPermanencia, type BrigaPeloMataMata, type PartidaParaBriga, type TimeId } from '@liga/shared';
import { aberturaDaBriga, desfechoDaBriga, falaDosGarantidos, falasDaNecessidade, seAcabarAssim } from '../../renderer/src/narracao.js';
import { faixaDaBriga, plaquinhasDaBriga } from '../../renderer/src/desenho.js';
import { selosDaCapa } from '../../renderer/src/video.js';
import { subtituloDaPartida } from '../src/partida.js';

const linha = (time: TimeId, pontos: number, vitorias: number, saldo = 0) => ({ time, pontos, vitorias, saldo, golsPro: 10 + saldo });
/** Antes do jogo das 14h da última Rodada: Arara e Capivara já garantidas, Sagui e Tucano fora. */
const briga: BrigaPeloMataMata = {
  serie: null,
  tabela: [linha('ARA', 15, 5, 8), linha('CAP', 13, 4, 5), linha('ONC', 10, 3, 2), linha('TAT', 9, 3, 1), linha('TAM', 8, 2, 0), linha('PRE', 6, 2, -2), linha('SAG', 3, 1, -6), linha('TUC', 1, 0, -8)],
  depois: [
    { mandante: 'CAP', visitante: 'SAG', hora: 16 },
    { mandante: 'TAM', visitante: 'PRE', hora: 18 },
  ],
};
const times = { mandante: 'ONC', visitante: 'TAT' } as const;

describe('Briga pelo Mata-mata (ADR-0053)', () => {
  it('antes do Apito: garantidos, eliminados e quem ainda briga', () => {
    const s = situacoesNaBriga(briga, times, null);
    expect(s.get('ARA')).toBe('GARANTIDO');
    expect(s.get('CAP')).toBe('GARANTIDO');
    expect(s.get('ONC')).toBe('DEPENDE');
    expect(s.get('TAT')).toBe('DEPENDE');
    expect(s.get('TAM')).toBe('DEPENDE');
    expect(s.get('SAG')).toBe('ELIMINADO');
    expect(s.get('TUC')).toBe('ELIMINADO');
  });

  it('do que cada Time precisa', () => {
    expect(textoDaNecessidade(necessidadeNaBriga(briga, times, 'mandante'))).toBe('Empate basta');
    expect(textoDaNecessidade(necessidadeNaBriga(briga, times, 'visitante'))).toBe('Vencendo, classifica');
  });

  it('se acabar assim: com o placar exato desta Partida', () => {
    const s = situacoesNaBriga(briga, times, { mandante: 0, visitante: 1 });
    expect(s.get('TAT')).toBe('GARANTIDO');
    expect(s.get('ONC')).toBe('DEPENDE');
    expect(situacoesNaBriga(briga, times, { mandante: 1, visitante: 1 }).get('TAT')).toBe('DEPENDE');
  });

  it('nunca chama de garantido quem ainda pode cair pelo desempate', () => {
    // Duas vagas, três Times empatados em pontos e vitórias, e um deles ainda joga.
    const b: BrigaPeloMataMata = {
      serie: null,
      tabela: [linha('ARA', 12, 4, 9), linha('CAP', 9, 3, 1), linha('ONC', 9, 3, 2), linha('TAT', 9, 3, 3), linha('TAM', 9, 3, 4), linha('PRE', 0, 0)],
      depois: [{ mandante: 'TAM', visitante: 'PRE', hora: 18 }],
    };
    const s = situacoesNaBriga(b, { mandante: 'ONC', visitante: 'TAT' }, { mandante: 0, visitante: 0 });
    // ONC e TAT com 10: TAM pode chegar a 12 e ARA tem 12; os empatados em 10 não têm saldo conhecido de TAM.
    expect(s.get('ONC')).not.toBe('ELIMINADO');
    expect(s.get('CAP')).toBe('DEPENDE');
  });

  it('sem Partidas depois, o desempate por saldo é exato', () => {
    const b: BrigaPeloMataMata = {
      serie: null,
      tabela: [linha('ARA', 12, 4, 9), linha('CAP', 12, 4, 8), linha('ONC', 9, 3, 2), linha('TAT', 9, 3, 3), linha('TAM', 9, 3, 1), linha('PRE', 0, 0)],
      depois: [],
    };
    const s = situacoesNaBriga(b, { mandante: 'PRE', visitante: 'TAM' }, { mandante: 0, visitante: 0 });
    // TAM fica com 10 pontos, 3 vitórias; ONC e TAT com 9 → TAM é 3º.
    expect(s.get('TAM')).toBe('GARANTIDO');
    expect(s.get('TAT')).toBe('GARANTIDO');
    expect(s.get('ONC')).toBe('ELIMINADO');
  });

  it('só existe na última Rodada da Fase de Liga e conta só o que foi jogado antes', () => {
    const p = (id: number, rodada: number, m: TimeId, v: TimeId, hora: number, gols: [number, number] | null): PartidaParaBriga => ({
      id, fase: 'LIGA', rodada, mandante: m, visitante: v, apito: Date.UTC(2026, 10, rodada, hora + 3), hora, gols: gols ? { mandante: gols[0], visitante: gols[1] } : null,
    });
    const partidas = [p(1, 6, 'ARA', 'CAP', 12, [2, 0]), p(2, 7, 'ARA', 'ONC', 12, [1, 0]), p(3, 7, 'CAP', 'TAT', 14, [3, 3]), p(4, 7, 'ONC', 'TAM', 16, [0, 0])];
    const fundadores: TimeId[] = ['CAP', 'ONC', 'TAT', 'TAM', 'PRE', 'SAG', 'TUC', 'ARA'];
    expect(brigaDaPartida(partidas[0]!, partidas, fundadores, null)).toBeNull();
    const b = brigaDaPartida(partidas[2]!, partidas, fundadores, null)!;
    expect(b.tabela.find((l) => l.time === 'ARA')).toMatchObject({ pontos: 6, vitorias: 2 });
    // O jogo das 16h já simulado conta como "falta", não como resultado.
    expect(b.depois).toEqual([{ mandante: 'ONC', visitante: 'TAM', hora: 16 }]);
  });

  it('a última Rodada é a da própria Série: na T2, a 14 na B e a 15 na A (ADR-0058)', () => {
    const p = (id: number, rodada: number, m: TimeId, v: TimeId, hora: number, gols: [number, number] | null): PartidaParaBriga => ({
      id, fase: 'LIGA', rodada, mandante: m, visitante: v, apito: Date.UTC(2026, 11, rodada, hora + 3), hora, gols: gols ? { mandante: gols[0], visitante: gols[1] } : null,
    });
    const daB = [p(1, 13, 'QUA', 'GAM', 11, [1, 0]), p(2, 14, 'JAB', 'TEI', 11, null), p(3, 14, 'ARI', 'ANT', 12, null)];
    const timesDaB: TimeId[] = ['QUA', 'GAM', 'JAB', 'TEI', 'ARI', 'ANT', 'SER', 'BUG'];
    expect(brigaDaPartida(daB[1]!, daB, timesDaB, 'B')).not.toBeNull();
    // A 13 é a penúltima da B: com a reta final (ADR-0141), também tem Briga.
    expect(brigaDaPartida(daB[0]!, daB, timesDaB, 'B')).toMatchObject({ rodada: 13, ultimaRodada: 14 });
    const daA = [p(4, 14, 'CAP', 'ONC', 15, [0, 0]), p(5, 15, 'TAT', 'TAM', 15, null)];
    const timesDaA: TimeId[] = ['CAP', 'ONC', 'TAT', 'TAM', 'PRE', 'SAG', 'TUC', 'ARA', 'JAC', 'SUC', 'LOB', 'LEA', 'BOT', 'TAR', 'COR', 'BES'];
    expect(brigaDaPartida(daA[0]!, daA, timesDaA, 'A')).toMatchObject({ rodada: 14, ultimaRodada: 15 });
    expect(brigaDaPartida(daA[1]!, daA, timesDaA, 'A')).not.toBeNull();
  });

  it('etapas do Mata-mata: T1 com Semifinais na 8 e Final na 9; da T2, 16 e 17 (ADR-0058)', () => {
    expect([etapaDa('MATA_MATA', 8), etapaDa('MATA_MATA', 9)]).toEqual(['SEMIFINAL', 'FINAL']);
    expect([etapaDa('MATA_MATA', 16), etapaDa('MATA_MATA', 17)]).toEqual(['SEMIFINAL', 'FINAL']);
    expect(etapaDa('LIGA', 9)).toBe('LIGA');
  });

  it('o Narrador fala dos garantidos, do que cada Time precisa e do desfecho', () => {
    expect(falaDosGarantidos(briga, times)).toBe('A Arara e a Capivara já estão garantidas no Mata-mata! Será que Onça e Tatu também garantem?');
    expect(falasDaNecessidade(briga, times)).toEqual(['Um empate já basta pra Onça!', 'O Tatu depende só de si: vencendo, está no Mata-mata!']);
    expect(seAcabarAssim(briga, times, { mandante: 0, visitante: 1 }, { mandante: 0, visitante: 0 })).toBe(
      'Se terminar assim, o Tatu está no Mata-mata, e a Onça ainda depende dos outros jogos!',
    );
    expect(desfechoDaBriga(briga, times, { mandante: 2, visitante: 0 })).toEqual(['A Onça está no Mata-mata e vai brigar pelo título!', 'O Tatu agora depende dos outros jogos.']);
    expect(desfechoDaBriga(briga, times, { mandante: 0, visitante: 1 })).toEqual(['O Tatu está no Mata-mata e vai brigar pelo título!', 'A Onça agora depende dos outros jogos.']);
  });

  it('as plaquinhas mostram o mesmo que o Narrador fala', () => {
    expect(plaquinhasDaBriga(briga, times, { mandante: 0, visitante: 0 }, false, true).mandante.texto).toBe('Empate basta');
    expect(plaquinhasDaBriga(briga, times, { mandante: 0, visitante: 1 }, false).visitante.texto).toBe('Assim: classifica');
    expect(plaquinhasDaBriga(briga, times, { mandante: 0, visitante: 1 }, true).mandante.texto).toBe('Depende dos outros');
  });
});

/**
 * Grupo do Barro antes do jogo das 14h da última Rodada (ADR-0115): Lobo-guará e Capivara garantidos,
 * 4 caem. Tamanduá × Sucuri já estão fora do Mata-mata e brigam para não cair.
 */
const doBarro: BrigaPeloMataMata = {
  serie: null,
  grupo: 'CHAO',
  vagas: 2,
  caem: 4,
  tabela: [linha('LOB', 15, 5, 8), linha('CAP', 14, 4, 5), linha('ONC', 10, 3, 2), linha('JAC', 9, 3, 1), linha('TAM', 7, 2, 0), linha('SUC', 6, 2, -2), linha('LEA', 6, 1, -6), linha('TAT', 1, 0, -8)],
  depois: [
    { mandante: 'JAC', visitante: 'LEA', hora: 16 },
    { mandante: 'ONC', visitante: 'TAT', hora: 18 },
  ],
};
const contraAQueda = { mandante: 'TAM', visitante: 'SUC' } as const;

describe('Briga contra o Rebaixamento (ADR-0115)', () => {
  it('Salvo, Rebaixado e ameaçado com a mesma conta de certo de verdade', () => {
    const s = situacoesNoRebaixamento(doBarro, contraAQueda, null)!;
    expect(s.get('LOB')).toBe('GARANTIDO');
    expect(s.get('TAM')).toBe('DEPENDE');
    expect(s.get('LEA')).toBe('ELIMINADO');
    expect(s.get('TAT')).toBe('ELIMINADO');
    // Sem ninguém caindo (Série B, T1): não há briga contra a queda.
    expect(situacoesNoRebaixamento(briga, times, null)).toBeNull();
    expect(textoDaNecessidadeNoRebaixamento(necessidadeNoRebaixamento(doBarro, contraAQueda, 'mandante')!)).toBe('Vence e torce');
  });

  it('a plaquinha de quem está fora do Mata-mata fala da queda', () => {
    expect(plaquinhasDaBriga(doBarro, contraAQueda, { mandante: 0, visitante: 0 }, false, true).mandante.texto).toBe('Vence e torce');
    const vencendo = plaquinhasDaBriga(doBarro, contraAQueda, { mandante: 1, visitante: 0 }, false);
    expect(vencendo.mandante).toEqual({ texto: 'Assim: ameaçado', tipo: 'DEPENDE' });
    expect(vencendo.visitante).toEqual({ texto: 'Assim: cai', tipo: 'ELIMINADO' });
    expect(plaquinhasDaBriga(doBarro, contraAQueda, { mandante: 1, visitante: 1 }, true).mandante).toEqual({ texto: 'Rebaixado', tipo: 'ELIMINADO' });
    // Quem já caiu antes do Apito Inicial.
    expect(plaquinhasDaBriga(doBarro, { mandante: 'LEA', visitante: 'TAT' }, { mandante: 0, visitante: 0 }, false).visitante.texto).toBe('Já rebaixado');
  });

  it('quem ainda briga pelo Mata-mata segue nele, e passa para a queda quando o placar o tira', () => {
    // Sem ninguém caindo, nada muda (ADR-0053).
    expect(plaquinhasDaBriga(briga, times, { mandante: 0, visitante: 1 }, false).visitante.texto).toBe('Assim: classifica');
    const comQueda: BrigaPeloMataMata = { ...briga, caem: 2 };
    expect(plaquinhasDaBriga(comQueda, times, { mandante: 0, visitante: 0 }, false, true).mandante.texto).toBe('Empate basta');
    // Salvo de qualquer jeito: o "fora" continua sendo do Mata-mata.
    expect(situacoesNoRebaixamento(comQueda, times, null)!.get('TAT')).toBe('GARANTIDO');
    expect(brigaDoTime(comQueda, times, 'visitante', { mandante: 3, visitante: 0 })).toBe('MATA_MATA');
  });

  it('abertura, viga e Narrador do jogo que só vale a permanência', () => {
    expect(valeAPermanencia(doBarro, contraAQueda)).toBe(true);
    expect(valeAPermanencia(briga, times)).toBe(false);
    expect(aberturaDaBriga(doBarro, contraAQueda)).toBe('Última Rodada da Fase de Liga, valendo a permanência na Série A!');
    expect(faixaDaBriga(doBarro, contraAQueda)).toBe('Última Rodada · Grupo do Barro · Caem os quatro últimos');
    expect(falaDosGarantidos(doBarro, contraAQueda)).toBe(
      'O Lobo-guará e a Capivara já estão garantidos no Mata-mata! O Tamanduá está fora do Mata-mata e agora briga pra não cair! A Sucuri está fora do Mata-mata e agora briga pra não cair!',
    );
    expect(falasDaNecessidade(doBarro, contraAQueda)).toEqual([
      'O Tamanduá precisa vencer e ainda torcer pelos outros resultados pra não cair!',
      'A Sucuri precisa vencer e ainda torcer pelos outros resultados pra não cair!',
    ]);
    expect(seAcabarAssim(doBarro, contraAQueda, { mandante: 1, visitante: 0 })).toBe('Se terminar assim, o Tamanduá ainda corre risco de cair, e a Sucuri cai pra Série B!');
    // Com o 0 × 0 os dois já caíam: depois do gol, só o Tamanduá mudou.
    expect(seAcabarAssim(doBarro, contraAQueda, { mandante: 1, visitante: 0 }, { mandante: 0, visitante: 0 })).toBe('Se terminar assim, o Tamanduá ainda corre risco de cair!');
    expect(desfechoDaBriga(doBarro, contraAQueda, { mandante: 1, visitante: 1 })).toEqual(['O Tamanduá está rebaixado pra Série B.', 'A Sucuri está rebaixada pra Série B.']);
  });
});

describe('Reta final: a Briga nas 3 últimas Rodadas (ADR-0141)', () => {
  const T: TimeId[] = ['CAP', 'ONC', 'TAT', 'TAM', 'PRE', 'SAG', 'TUC', 'ARA'];
  /** Turno único de 8 (método do círculo), 4 jogos por Rodada às 11h, 12h, 13h e 14h. */
  const turno = (dia0: number, jogadasAte: number): PartidaParaBriga[] => {
    const roda = [...T];
    const ps: PartidaParaBriga[] = [];
    for (let r = 1; r <= 7; r++) {
      for (let k = 0; k < 4; k++) {
        const hora = 11 + k;
        ps.push({
          id: r * 10 + k, fase: 'LIGA', rodada: r, mandante: roda[k]!, visitante: roda[7 - k]!, hora,
          apito: dia0 + r * 86_400_000 + (hora + 3) * 3_600_000,
          gols: r <= jogadasAte ? { mandante: (r + k) % 3, visitante: k % 2 } : null,
        });
      }
      roda.splice(1, 0, roda.pop()!);
    }
    return ps;
  };
  const dez = Date.UTC(2026, 11, 3);

  it('vale da Rodada 5 em diante, com "Rodada 5 de 7"; antes disso, não', () => {
    const ps = turno(dez, 4);
    const r5 = ps.find((p) => p.rodada === 5)!;
    const b = brigaDaPartida(r5, ps, T, null)!;
    expect(b).toMatchObject({ rodada: 5, ultimaRodada: 7 });
    expect(b.depois).toHaveLength(11);
    expect(brigaDaPartida(ps.find((p) => p.rodada === 4)!, ps, T, null)).toBeNull();
    expect(faixaDaBriga(b, { mandante: r5.mandante, visitante: r5.visitante })).toMatch(/^Rodada 5 de 7 · /);
    expect(subtituloDaPartida(5, 'LIGA', new Date(r5.apito), 7)).toBe('Rodada 5 de 7, jogo das 11h');
    expect(selosDaCapa({ classico: false, times: { mandante: r5.mandante, visitante: r5.visitante } } as never, { briga: b })).toEqual(['Reta final']);
    expect(aberturaDaBriga(b)).toBe('Rodada 5 de 7, reta final da Fase de Liga, e a briga pelo Mata-mata esquenta!');
  });

  it('antes da última Rodada, só para Partidas novas (Replay antigo não muda); a última segue valendo', () => {
    const ps = turno(Date.UTC(2026, 10, 20), 4);
    expect(brigaDaPartida(ps.find((p) => p.rodada === 5)!, ps, T, null)).toBeNull();
    const ultima = ps.find((p) => p.rodada === 7)!;
    expect(brigaDaPartida(ultima, ps, T, null)).not.toBeNull();
  });

  it('acima de 12 jogos em aberto, a Partida fica sem Briga (teto da conta exata)', () => {
    const ps = turno(dez, 4);
    // A Rodada 5 inteira em aberto mais um jogo a mais "atrasado" da Rodada 4.
    const atrasado = { ...ps.find((p) => p.rodada === 4)!, gols: null, apito: dez + 10 * 86_400_000 };
    const com = ps.map((p) => (p.id === atrasado.id ? atrasado : p));
    expect(brigaDaPartida(com.find((p) => p.rodada === 5)!, com, T, null)).toBeNull();
  });

  it('a conta da Rodada 5 (3^12) sai rápido e fica guardada para o desenho de cada quadro', () => {
    const ps = turno(dez, 4);
    const r5 = ps.find((p) => p.rodada === 5)!;
    const b = brigaDaPartida(r5, ps, T, null)!;
    const times = { mandante: r5.mandante, visitante: r5.visitante };
    const t0 = performance.now();
    const s = situacoesNaBriga(b, times, null);
    expect(performance.now() - t0).toBeLessThan(5000);
    const t1 = performance.now();
    expect(situacoesNaBriga(b, times, null)).toBe(s);
    expect(performance.now() - t1).toBeLessThan(5);
  });

  it('o Narrador e as plaquinhas falam de antecedência: "já garante", "segue na briga"', () => {
    // Tatu com 12 pontos e os rivais longe: vencendo a Rodada 6, garante com antecedência.
    const b: BrigaPeloMataMata = {
      serie: null, rodada: 6, ultimaRodada: 7,
      tabela: [
        { time: 'TAT', pontos: 15, vitorias: 5, saldo: 8, golsPro: 10 },
        { time: 'CAP', pontos: 12, vitorias: 4, saldo: 4, golsPro: 8 },
        { time: 'ONC', pontos: 6, vitorias: 2, saldo: 0, golsPro: 5 },
        { time: 'TAM', pontos: 6, vitorias: 2, saldo: 0, golsPro: 5 },
        { time: 'PRE', pontos: 3, vitorias: 1, saldo: -2, golsPro: 3 },
        { time: 'SAG', pontos: 3, vitorias: 1, saldo: -2, golsPro: 3 },
        { time: 'TUC', pontos: 3, vitorias: 1, saldo: -3, golsPro: 3 },
        { time: 'ARA', pontos: 0, vitorias: 0, saldo: -5, golsPro: 1 },
      ],
      depois: [{ mandante: 'ONC', visitante: 'TAM', hora: 12 }, { mandante: 'PRE', visitante: 'SAG', hora: 13 }, { mandante: 'TUC', visitante: 'ARA', hora: 14 },
        { mandante: 'TAT', visitante: 'ONC', hora: 11 }, { mandante: 'CAP', visitante: 'TAM', hora: 12 }, { mandante: 'PRE', visitante: 'ARA', hora: 13 }, { mandante: 'SAG', visitante: 'TUC', hora: 14 }],
      vagas: 2,
    };
    const times = { mandante: 'CAP' as TimeId, visitante: 'TUC' as TimeId };
    expect(seAcabarAssim(b, times, { mandante: 1, visitante: 1 }, { mandante: 0, visitante: 1 })).toBe('Se terminar assim, a Capivara já garante vaga no Mata-mata, e o Tucano fica sem chance de Mata-mata!');
    expect(desfechoDaBriga(b, times, { mandante: 1, visitante: 1 })[0]).toBe('A Capivara garantiu vaga no Mata-mata com antecedência!');
    expect(plaquinhasDaBriga(b, times, { mandante: 0, visitante: 1 }, true).mandante.texto).toBe('Segue na briga');
    expect(desfechoDaBriga(b, times, { mandante: 0, visitante: 1 })[0]).toBe('A Capivara segue na briga pelo Mata-mata.');
  });
});
