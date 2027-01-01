import { describe, expect, it } from 'vitest';
import { nomeDaRodada } from '@liga/shared';
import { RODAPE, RoteiroResumo, dadosDaSerie, gradeDaSelecao, gradeDosPlacares, narracaoDoResumo, passoDasChances, posicaoNaCartela, type DadosDoResumo } from '../src/resumo.js';
import { exigenciasDaNarracao } from '../src/narracao.js';

const base: DadosDoResumo = {
  temporada: 1,
  rodada: 1,
  fase: 'LIGA',
  placares: [
    { mandante: 'TAT', visitante: 'TAM', golsMandante: 0, golsVisitante: 2, penaltis: null, hora: 12 },
    { mandante: 'PRE', visitante: 'CAP', golsMandante: 2, golsVisitante: 2, penaltis: null, hora: 18 },
  ],
  tabela: [
    { time: 'TAM', jogos: 1, pontos: 3, vitorias: 1, saldo: 2 },
    { time: 'ONC', jogos: 1, pontos: 3, vitorias: 1, saldo: 1 },
    { time: 'TUC', jogos: 1, pontos: 3, vitorias: 1, saldo: 1 },
    { time: 'CAP', jogos: 1, pontos: 1, vitorias: 0, saldo: 0 },
  ],
  novosContratados: [{ username: 'rafa', time: 'CAP', posicao: 'ATA' }],
  totalNovos: 1,
  candidatos: [{ username: 'rafa', time: 'CAP', posicao: 'ATA', nota: 8.1, gols: 2 }],
};

describe('Resumo da Rodada', () => {
  it('tem as cartelas na ordem e pula as que não têm conteúdo', () => {
    expect(new RoteiroResumo(base).segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'PLACARES', 'TABELA', 'NOVOS', 'CANDIDATOS', 'CHAMADA', 'COMPARTILHE']);
    const semNovos = new RoteiroResumo({ ...base, novosContratados: [], totalNovos: 0, candidatos: [] });
    expect(semNovos.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'PLACARES', 'TABELA', 'CHAMADA', 'COMPARTILHE']);
  });

  it('abre com o anúncio do Craque da Rodada anterior, narrado sem @', () => {
    const craqueDaRodada = { rodada: 2, fase: 'LIGA' as const, username: 'eofamoso__2k', apelido: 'Famoso', time: 'TUC' as const, posicao: 'MEI' as const, nota: 8.4, gols: 1, votos: 12 };
    const r = new RoteiroResumo({ ...base, craqueDaRodada });
    expect(r.segmentos.map((s) => s.cartela).slice(0, 3)).toEqual(['ABERTURA', 'CRAQUE', 'PLACARES']);
    const falas = narracaoDoResumo(r).map((f) => f.texto);
    expect(falas[1]).toBe('O Craque da Rodada 2, eleito pela torcida com 12 votos, é Famoso, meia do Tucano!');
    const semApelido = narracaoDoResumo(new RoteiroResumo({ ...base, craqueDaRodada: { ...craqueDaRodada, apelido: null, votos: 0 } })).map((f) => f.texto);
    expect(semApelido[1]).toBe('Ninguém votou, então o Craque da Rodada 2 ficou com a maior nota: o meia do Tucano!');
    expect(falas.join(' ')).not.toContain('@');
  });

  it('com Série B, anuncia o Craque da Rodada de cada Série (ADR-0017)', () => {
    const c = { rodada: 2, fase: 'LIGA' as const, username: 'eofamoso__2k', apelido: null, time: 'TUC' as const, posicao: 'MEI' as const, nota: 8.4, gols: 1, votos: 12 };
    const r = new RoteiroResumo({ ...base, tabelaB: [], craqueDaRodada: c, craqueDaRodadaB: { ...c, time: 'COR', votos: 3 } });
    expect(r.segmentos.filter((s) => s.cartela === 'CRAQUE').map((s) => s.serie)).toEqual(['A', 'B']);
    const falas = narracaoDoResumo(r).map((f) => f.texto);
    expect(falas[2]).toBe('Na Série B: O Craque da Rodada 2, eleito pela torcida com 3 votos, é o meia da Coruja!');
  });

  it('narra placares e a ponta da tabela, sem falar @', () => {
    const falas = narracaoDoResumo(new RoteiroResumo(base)).map((f) => f.texto);
    expect(falas[1]).toBe('Tamanduá venceu o Tatu por 2 a 0. Preguiça e Capivara empataram em 2 a 2.');
    expect(falas[2]).toBe('Na tabela, Tamanduá, Onça e Tucano dividem a ponta com 3 pontos.');
    expect(falas.join(' ')).not.toContain('@');
  });

  it('cada cartela estica para a fala caber', () => {
    const r = new RoteiroResumo(base);
    const falas = narracaoDoResumo(r);
    const minimos = exigenciasDaNarracao(r, falas, () => 9);
    const esticado = new RoteiroResumo(base, minimos);
    for (const s of esticado.segmentos) expect(s.fim - s.inicio).toBeGreaterThanOrEqual(9.3);
  });
});

describe('Seleção da Rodada no Resumo (ADR-0041)', () => {
  const destaques: NonNullable<DadosDoResumo['destaques']> = [
    { posicao: 'GOL', username: 'muro', time: 'ONC', nota: 9.1, numero: { valor: 6, legenda: 'defesas' } },
    { posicao: 'ZAG', username: 'zaga', time: 'TAT', nota: 8.0, numero: { valor: 4, legenda: 'desarmes' } },
    { posicao: 'MEI', username: 'meio', time: 'CAP', nota: 7.7, numero: { valor: 2, legenda: 'assistências' } },
    { posicao: 'ATA', username: 'rafa', time: 'CAP', nota: 8.1, numero: { valor: 2, legenda: 'gols' } },
  ];

  it('sem Destaques (T1) o Resumo não muda', () => {
    expect(new RoteiroResumo(base).segmentos.some((s) => s.cartela === 'POSICOES')).toBe(false);
  });

  it('a cartela entra antes dos Candidatos, e o Narrador fala pela Posição e pelo Time, nunca pelo @', () => {
    const r = new RoteiroResumo({ ...base, destaques });
    const cartelas = r.segmentos.map((s) => s.cartela);
    expect(cartelas.indexOf('POSICOES')).toBe(cartelas.indexOf('CANDIDATOS') - 1);
    const fala = narracaoDoResumo(r).find((f) => r.segmentos[f.segmento!]!.cartela === 'POSICOES')!.texto;
    expect(fala).toContain('Muralha: o goleiro');
    expect(fala).toContain('Matador: o atacante');
    for (const d of destaques) expect(fala).not.toContain(d.username);
  });

  const falaDe = (d: DadosDoResumo, cartela: string) => {
    const r = new RoteiroResumo(d);
    return narracaoDoResumo(r).find((f) => r.segmentos[f.segmento!]!.cartela === cartela)!.texto;
  };

  it('fala o apelido na Seleção; sem apelido falável, a Posição e o Time (ADR-0237)', () => {
    const com = destaques.map((d, i) => ({ ...d, apelido: ['Paredão', null, '123', 'Rafinha'][i]! }));
    expect(falaDe({ ...base, destaques: com }, 'POSICOES')).toBe(
      'A Seleção da Rodada, a maior nota de cada posição! Muralha: Paredão, goleiro da Onça. Carrapato: o zagueiro do Tatu. Garçom: o meia da Capivara. Matador: Rafinha, atacante da Capivara.',
    );
    const sete = [...com, ...com.slice(0, 3)];
    expect(falaDe({ ...base, placares: [], candidatos: [], fimDaTemporada: {}, destaques: sete }, 'POSICOES')).toBe(
      'A Seleção da Temporada! Goleiro da Onça, Paredão. Zagueiro do Tatu. Meia da Capivara. Atacante da Capivara, Rafinha. Goleiro da Onça, Paredão. Zagueiro do Tatu. Meia da Capivara.',
    );
  });

  it('fala o apelido do melhor goleiro e dos novos contratados (ADR-0237)', () => {
    expect(falaDe({ ...base, placares: [], candidatos: [], fimDaTemporada: { goleiro: { username: 'muro', apelido: 'Paredão', time: 'ONC', notaMedia: 8 } } }, 'DESTAQUES')).toBe('E o melhor goleiro foi Paredão, da Onça, nota média 8,0.');
    const novo = (apelido: string | null) => ({ username: 'x', apelido, time: 'CAP' as const, posicao: 'ATA' as const });
    expect(falaDe({ ...base, novosContratados: [novo('Juca')] }, 'NOVOS')).toBe('Chegou um novo contratado na Liga: Juca. Boas-vindas!');
    expect(falaDe({ ...base, novosContratados: [novo('Juca'), novo(null), novo('Lelê')], totalNovos: 5 }, 'NOVOS')).toBe('Chegaram 5 novos contratados na Liga: Juca, Lelê e mais 3. Sejam bem-vindos!');
    expect(falaDe(base, 'NOVOS')).toBe('Chegou um novo contratado na Liga. Seja bem-vindo!');
  });

  it('com Série B, uma cartela por Série', () => {
    const comB = [...destaques.map((d) => ({ ...d, serie: 'A' as const })), { ...destaques[0]!, serie: 'B' as const, time: 'JAC' as const }];
    const r = new RoteiroResumo({ ...base, tabelaB: base.tabela, destaques: comB });
    expect(r.segmentos.filter((s) => s.cartela === 'POSICOES').map((s) => s.serie)).toEqual(['A', 'B']);
  });

  it('no Resumo da Temporada, os Destaques da Temporada vêm depois do artilheiro', () => {
    const r = new RoteiroResumo({ ...base, placares: [], candidatos: [], fimDaTemporada: { artilheiro: { username: 'rafa', time: 'CAP', posicao: 'ATA', gols: 9 } }, destaques });
    const cartelas = r.segmentos.map((s) => s.cartela);
    expect(cartelas.indexOf('POSICOES')).toBe(cartelas.indexOf('DESTAQUES') + 1);
  });
});

describe('Créditos dos Apoiadores (ADR-0108)', () => {
  const fim = { ...base, placares: [], candidatos: [] };
  it('a cartela só entra no Resumo da Temporada com Apoiadores, antes da chamada', () => {
    const com = new RoteiroResumo({ ...fim, fimDaTemporada: { apoiadores: ['ana', 'bia'] } }).segmentos.map((s) => s.cartela);
    expect(com.indexOf('APOIADORES')).toBe(com.indexOf('CHAMADA') - 1);
    expect(new RoteiroResumo({ ...fim, fimDaTemporada: { apoiadores: [] } }).segmentos.map((s) => s.cartela)).not.toContain('APOIADORES');
    expect(new RoteiroResumo(base).segmentos.map((s) => s.cartela)).not.toContain('APOIADORES');
  });

  it('o Narrador agradece sem falar @ nem valor', () => {
    const r = new RoteiroResumo({ ...fim, fimDaTemporada: { apoiadores: ['ana_mata', 'bia.gol', 'caio'] } });
    const fala = narracaoDoResumo(r).find((f) => r.segmentos[f.segmento!]?.cartela === 'APOIADORES')!.texto;
    expect(fala).toContain('3 apoiadores');
    expect(fala).not.toMatch(/@|ana_mata|R\$/);
  });
});

describe('Posição na cartela (ADR-0134)', () => {
  it('mostra a vaga e, fora de posição, a Posição do cadastro', async () => {
    const { posicaoNaCartela } = await import('../src/resumo.js');
    expect(posicaoNaCartela({ posicao: 'ATA' })).toBe('atacante');
    expect(posicaoNaCartela({ posicao: 'MEI', posicaoDeOrigem: 'ATA' })).toBe('meia (é atacante)');
    expect(posicaoNaCartela({ posicao: 'ZAG', posicaoDeOrigem: 'ZAG' })).toBe('zagueiro');
  });
});

describe('Resumo do dia da Copa com duas etapas (ADR-0137)', () => {
  const jogo = (mandante: 'ONC' | 'TAT' | 'CAP' | 'ARA', visitante: 'ONC' | 'TAT' | 'CAP' | 'ARA', etapa: 'QUARTAS' | 'SEMIFINAL', hora: number) =>
    ({ mandante, visitante, golsMandante: 2, golsVisitante: 1, penaltis: null, hora, etapa });
  const dados: DadosDoResumo = {
    temporada: 3, rodada: 102, fase: 'MATA_MATA', tabela: [], novosContratados: [], totalNovos: 0, candidatos: [],
    placares: [jogo('ONC', 'TAT', 'QUARTAS', 11), jogo('CAP', 'ARA', 'QUARTAS', 12), jogo('ONC', 'CAP', 'SEMIFINAL', 15)],
    final: [{ mandante: 'ONC', visitante: 'TAT', hora: 18 }],
    proximaEtapa: 'FINAL',
  };

  it('uma cartela de placares por etapa, e a Final da Copa marcada', () => {
    const r = new RoteiroResumo(dados);
    const p = r.segmentos.filter((s) => s.cartela === 'PLACARES');
    expect(p.map((s) => s.etapa)).toEqual(['QUARTAS', 'SEMIFINAL']);
    expect(r.segmentos.some((s) => s.cartela === 'FINALISTAS')).toBe(true);
    expect(dadosDaSerie(dados, undefined, 'SEMIFINAL').placares).toHaveLength(1);
  });

  it('o Narrador diz a etapa de cada placar e quem vai à Final da Copa', () => {
    const falas = narracaoDoResumo(new RoteiroResumo(dados)).map((f) => f.texto);
    expect(falas[0]).toBe('Fim das Quartas de final e das Semifinais da Copa! Bora pro resumo!');
    expect(falas.some((t) => t.startsWith('Nas Quartas de final: '))).toBe(true);
    expect(falas.some((t) => t.startsWith('Nas Semifinais: '))).toBe(true);
    expect(falas.some((t) => t.startsWith('Tá definida a Final da Copa: '))).toBe(true);
  });
});

describe('Resumo da Supercopa', () => {
  it('nomeia a cartela e narra os placares sem etapa indefinida', () => {
    const dados: DadosDoResumo = {
      temporada: 4, rodada: 100, fase: 'MATA_MATA', tabela: [], novosContratados: [], totalNovos: 0, candidatos: [],
      placares: [{ mandante: 'BOT', visitante: 'JAC', golsMandante: 1, golsVisitante: 1, penaltis: { mandante: 3, visitante: 4 }, hora: 18, etapa: 'SUPERCOPA' }],
      campeaoSupercopa: 'JAC',
    };
    const r = new RoteiroResumo(dados);
    expect(r.segmentos.find((s) => s.cartela === 'PLACARES')?.etapa).toBe('SUPERCOPA');
    expect(narracaoDoResumo(r).map((f) => f.texto)).toContain('Na Supercopa: Boto e Jacaré empataram, e a decisão foi nos pênaltis.');
  });
});

describe('Amistosos antes dos placares da disputa (ADR-0139)', () => {
  it('a cartela dos Amistosos vem antes da dos placares, e o jogo que vale fecha o dia', () => {
    const d: DadosDoResumo = {
      temporada: 3, rodada: 103, fase: 'MATA_MATA', tabela: [], novosContratados: [], totalNovos: 0, candidatos: [],
      placares: [{ mandante: 'ONC', visitante: 'LEA', golsMandante: 2, golsVisitante: 1, penaltis: null, hora: 18, etapa: 'FINAL' }],
      amistosos: [{ mandante: 'TAM', visitante: 'ARA', golsMandante: 3, golsVisitante: 1, penaltis: null, hora: 11 }],
      campeaoCopa: 'ONC',
    };
    const c = new RoteiroResumo(d).segmentos.map((s) => s.cartela);
    expect(c.slice(0, 4)).toEqual(['ABERTURA', 'AMISTOSOS', 'PLACARES', 'CAMPEAO']);
  });
});

describe('Resumo com 20 Times e as 7 Posições (ADR-0093, ADR-0148)', () => {
  const selecao: NonNullable<DadosDoResumo['destaques']> = (['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as const).map((posicao, k) => ({
    posicao, username: `j${k}`, time: 'ONC', nota: 8, numero: { valor: 1, legenda: 'gol' },
  }));

  it('os 10 placares, as 7 Posições da Seleção e as Séries de 10 nas Chances cabem na tela', () => {
    for (const n of [5, 6, 7, 8, 9, 10]) {
      const g = gradeDosPlacares(n);
      expect(g.topo + n * g.alto).toBeLessThanOrEqual(RODAPE);
    }
    for (const n of [1, 4, 5, 6, 7]) {
      const g = gradeDaSelecao(n);
      expect(g.topo + n * g.alto).toBeLessThanOrEqual(RODAPE);
    }
    // Cada bloco começa 176 abaixo do outro, com 22 de cabeçalho.
    expect(22 + 10 * passoDasChances(2, 10)).toBeLessThanOrEqual(176);
    expect(passoDasChances(2, 8)).toBe(19);
  });

  it('o Narrador fala a Seleção das 7 Posições em uma frase, e as mulheres no feminino (ADR-0156)', () => {
    const aparencias = { j0: { pele: '#8D5524', cabelo: '#2B1B12', boneco: 'FEMININO' as const } };
    const dados = { ...base, destaques: selecao, aparencias };
    const fala = narracaoDoResumo(new RoteiroResumo(dados)).map((f) => f.texto).join(' ');
    expect(fala).toContain('A Seleção da Rodada! Goleira da Onça, zagueiro da Onça, lateral da Onça, volante da Onça, meia da Onça, ponta da Onça e atacante da Onça.');
    expect(posicaoNaCartela({ posicao: 'LAT', posicaoDeOrigem: 'ZAG' }, true)).toBe('lateral (é zagueira)');
  });

  it('a Copa de 20 tem os nomes dela', () => {
    expect(nomeDaRodada('MATA_MATA', 101, true)).toBe('Copa: Fase do Clássico');
    expect([104, 105, 106, 107].map((n) => nomeDaRodada('MATA_MATA', n, true))).toEqual(['Copa: Repescagem', 'Copa: Quartas de final', 'Copa: Semifinais', 'Copa: Final']);
    expect([102, 103].map((n) => nomeDaRodada('MATA_MATA', n))).toEqual(['Copa: Quartas e Semifinais', 'Copa: Final']);
    expect(nomeDaRodada('MATA_MATA', 101)).toBe('Copa: Oitavas de Clássico');
  });
});
