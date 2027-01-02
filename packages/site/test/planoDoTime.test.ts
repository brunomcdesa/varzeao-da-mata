import { afterEach, describe, expect, it } from 'vitest';
import { escalacaoProvavel, habilidadesDoPerfil, ovrDasHabilidades, type Posicao } from '@liga/shared';
import { blocoDoPlano, capitaniaAindaVale, capitaniaNoPainel, definirOnzeNoSite, planoDaCapitania } from '../src/planoDoTime.js';
import { xDoCampinho } from '../src/ui.js';

const j = (id: string, posicao: Posicao, ovr = 66, jogos = 0) => ({ id, posicao, ovr, jogos, inscritoEm: `2026-11-0${id.length}T00:00:00.000Z`, habilidades: habilidadesDoPerfil(posicao, ovr) });
const elenco = [j('g', 'GOL'), j('z1', 'ZAG'), j('z2', 'ZAG'), j('m1', 'MEI'), j('m2', 'MEI'), j('m3', 'MEI'), j('a1', 'ATA'), j('a2', 'ATA')];

describe('campinho em qualquer Formação (ADR-0044)', () => {
  it('cada linha se espalha pelo número de Jogadores nela', () => {
    expect(xDoCampinho('MEI', 1)).toEqual([0.5]);
    expect(xDoCampinho('ATA', 1)).toEqual([0.5]);
    expect(xDoCampinho('ZAG', 2)).toEqual([0.28, 0.72]);
    expect(xDoCampinho('ZAG', 3)).toEqual([0.2, 0.5, 0.8]);
  });
});

describe('escalação provável na Formação (ADR-0086)', () => {
  it('sem Formação, segue o 2-2-2', () => {
    expect(escalacaoProvavel(elenco).map((l) => l.posicao)).toEqual(['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA']);
  });

  it('titular fixado pelo Técnico entra na frente do rodízio (ADR-0111)', () => {
    // a1 jogou menos e entraria; com a2 fixado no 2-3-1 (uma vaga de atacante), entra o a2.
    const comJogos = elenco.map((x) => (x.id === 'a2' ? { ...x, jogos: 5 } : x));
    expect(escalacaoProvavel(comJogos, null, '2-3-1').find((l) => l.posicao === 'ATA')!.jogador!.id).toBe('a1');
    expect(escalacaoProvavel(comJogos, null, '2-3-1', ['a2']).find((l) => l.posicao === 'ATA')!.jogador!.id).toBe('a2');
  });

  it('no 2-3-1, entram os três meias e um atacante', () => {
    const p = escalacaoProvavel(elenco, null, '2-3-1');
    expect(p.map((l) => l.jogador?.id)).toEqual(['g', 'z1', 'z2', 'm1', 'm2', 'm3', 'a1']);
  });

  it('no 3-1-2 com só dois zagueiros, um meia cobre a vaga fora de posição, com o OVR da vaga', () => {
    const p = escalacaoProvavel(elenco, null, '3-1-2');
    const terceiro = p[3]!;
    expect(terceiro).toMatchObject({ posicao: 'ZAG', posicaoDeOrigem: 'MEI' });
    expect(terceiro.ovr).toBe(ovrDasHabilidades('ZAG', terceiro.jogador!.habilidades));
    expect(p.filter((l) => !l.jogador)).toHaveLength(0);
  });

  it('ninguém de linha vai para o gol: sem goleiro, a vaga é da Base', () => {
    const p = escalacaoProvavel(elenco.slice(1), null, '3-2-1');
    expect(p[0]).toMatchObject({ posicao: 'GOL', jogador: null, ovr: null });
  });
});

describe('Plano do Capitão na página do Time (ADR-0086)', () => {
  const agora = new Date('2026-11-19T12:00:00.000Z');
  const jogo = { apito: '2026-11-19T18:00:00.000Z', adversario: 'ONC' as const };

  it('mostra a Formação, a jogada, a Postura e o Capitão', () => {
    const s = blocoDoPlano({ eu: false, capitao: 'fulano', postura: 'OFENSIVA', formacao: '2-3-1', jogo }, 'x', agora).s;
    expect(s).toContain('<strong>2-3-1</strong>');
    expect(s).toContain('Tabela');
    expect(s).toContain('Postura <strong>Ofensiva</strong>');
    expect(s).toContain('@fulano');
    expect(s).toContain('hoje às 15h, contra a Onça');
  });

  it('sem escolha vale Equilibrada no 2-2-2; o Capitão ganha o link do painel', () => {
    expect(planoDaCapitania({ eu: true, capitao: null, postura: '?', formacao: undefined })).toEqual({ postura: 'EQUILIBRADA', formacao: '2-2-2' });
    const s = blocoDoPlano({ eu: true, capitao: 'eu', postura: 'EQUILIBRADA' }, 'abc', agora).s;
    expect(s).toContain('href="#/jogador/abc"');
  });
});

describe('capitania guardada no navegador (ADR-0094)', () => {
  const apito = '2026-11-21T14:00:00.000Z';
  const c = { eu: true, capitao: 'eu', postura: 'OFENSIVA', formacao: '3-2-1', jogo: { apito, adversario: 'ONC' as const } };
  it('vale até o Corte do jogo dela (30 min antes do Apito Inicial)', () => {
    expect(capitaniaAindaVale(c, Date.parse('2026-11-21T13:29:00Z'))).toBe(true);
    expect(capitaniaAindaVale(c, Date.parse('2026-11-21T13:30:00Z'))).toBe(false);
    expect(capitaniaAindaVale(c, Date.parse('2026-11-21T15:00:00Z'))).toBe(false);
  });
  it('sem jogo ou sem capitania, não vale', () => {
    expect(capitaniaAindaVale({ ...c, jogo: null }, 0)).toBe(false);
    expect(capitaniaAindaVale(null, 0)).toBe(false);
  });
});

describe('Batedores e escolhas na página do Time (ADR-0091)', () => {
  const agora = new Date('2026-11-30T12:00:00.000Z');
  const jogo = { apito: '2026-11-30T18:00:00.000Z', adversario: 'ONC' as const };
  const elenco = [
    { id: '1', nome: 'Bruninho', posicao: 'ATA' as const },
    { id: '2', nome: '@zag_10', posicao: 'ZAG' as const },
    { id: '3', nome: 'Paredão', posicao: 'GOL' as const },
  ];

  it('quem é do Time vê os Batedores em ordem; sem escolha, a ordem automática', () => {
    const com = blocoDoPlano({ eu: false, capitao: 'fulano', postura: 'EQUILIBRADA', jogo, elenco, batedores: ['2', '1', '99'] }, 'x', agora, 'Capivara').s;
    expect(com).toContain('Batedores <strong>1.\u00a0@zag_10 · 2.\u00a0Bruninho</strong>');
    expect(com).not.toContain('data-tipo="BATEDORES"');
    const sem = blocoDoPlano({ eu: false, capitao: 'fulano', postura: 'EQUILIBRADA', jogo, elenco, batedores: [] }, 'x', agora).s;
    expect(sem).toContain('Batedores <strong>ordem automática</strong>');
  });

  it('o Capitão escolhe ali mesmo: Postura, Formação e Batedores (cinco listas, com o escolhido marcado)', () => {
    const s = blocoDoPlano({ eu: true, capitao: 'eu', postura: 'OFENSIVA', formacao: '3-2-1', jogo, elenco, batedores: ['3'] }, 'x', agora, 'Capivara').s;
    expect(s).toContain('Você é o Capitão do Capivara');
    for (const tipo of ['POSTURA', 'FORMACAO', 'BATEDORES']) expect(s).toContain(`data-tipo="${tipo}"`);
    expect(s.match(/name="batedor"/g)).toHaveLength(5);
    expect(s).toContain('<option value="3" selected>Paredão (GOL)</option>');
    // Na T2 (sem Elenco na capitania) não há Batedores.
    const t2 = blocoDoPlano({ eu: true, capitao: 'eu', postura: 'OFENSIVA', jogo }, 'x', agora).s;
    expect(t2).not.toContain('data-tipo="BATEDORES"');
    expect(t2).not.toContain('Batedores');
  });
});

describe('seletor de Formação do Capitão na T4 (ADR-0148)', () => {
  it('até a T3 lista as 4 Formações de 7 em campo; na T4, as 6 de 11', async () => {
    const { definirOnzeNoSite, formacoesDaTemporada } = await import('../src/planoDoTime.js');
    definirOnzeNoSite(false);
    expect(formacoesDaTemporada()).toEqual(['2-2-2', '2-3-1', '3-2-1', '3-1-2']);
    definirOnzeNoSite(true);
    expect(formacoesDaTemporada()).toEqual(['4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2', '4-1-2-1-2']);
    definirOnzeNoSite(false);
  });

  it('Formação de outra Temporada não vale: cai na padrão (2-2-2 até a T3, 4-4-2 na T4)', async () => {
    const { definirOnzeNoSite, formacaoValendo } = await import('../src/planoDoTime.js');
    definirOnzeNoSite(false);
    expect(formacaoValendo('4-3-3')).toBe('2-2-2');
    expect(formacaoValendo('2-3-1')).toBe('2-3-1');
    definirOnzeNoSite(true);
    expect(formacaoValendo('2-3-1')).toBe('4-4-2');
    expect(formacaoValendo('5-3-2')).toBe('5-3-2');
    definirOnzeNoSite(false);
  });

  it('da T5 em diante, mais as 4 Formações do Mural de ideias (ADR-0212); na T4 elas caem na 4-4-2', async () => {
    const { definirOnzeNoSite, formacoesDaTemporada, formacaoValendo, nomeNaTela, descricaoDaFormacao } = await import('../src/planoDoTime.js');
    definirOnzeNoSite(true, 5);
    expect(formacoesDaTemporada()).toEqual(['4-4-2 (T5)', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2', '4-1-2-1-2', '4-3-3 (2)', '3-4-3', '5-4-1', '4-2-4', '4-3-2-1', '4-2-1-3', '3-4-2-1', '4-4-1-1', '4-2-2-2', '4-1-4-1']);
    expect(formacaoValendo('3-4-3')).toBe('3-4-3');
    // O 4-4-2 da T4 não vale na T5: cai no 4-4-2 dela, com dois volantes, que aparece como "4-4-2".
    expect(formacaoValendo('4-4-2')).toBe('4-4-2 (T5)');
    expect(nomeNaTela('4-4-2 (T5)')).toBe('4-4-2');
    // Toda Formação tem Jogada na T5; na T4, só as três de antes.
    expect(descricaoDaFormacao('4-2-4')).toMatchObject({ nome: '4-2-4', jogada: 'Blitz' });
    expect(descricaoDaFormacao('4-2-4').linha).toContain('Pressiona a saída');
    expect(descricaoDaFormacao('4-4-2 (T5)')).toMatchObject({ nome: '4-4-2', jogada: 'Bola na área' });
    expect(descricaoDaFormacao('3-5-2').jogada).toBe('Ligação direta');
    definirOnzeNoSite(true, 4);
    expect(formacoesDaTemporada()).toHaveLength(6);
    expect(formacaoValendo('3-4-3')).toBe('4-4-2');
    expect(descricaoDaFormacao('4-3-3').jogada).toBeNull();
    definirOnzeNoSite(false);
  });

  it('cada Formação da T4 tem descrição e desenha 11 vagas, com laterais e pontas nas bordas', async () => {
    const { DESCRICAO_DA_FORMACAO_T4, FORMACOES_T4 } = await import('@liga/shared');
    const { vagasDoOnze } = await import('../src/formacao.js');
    for (const f of FORMACOES_T4) {
      expect(DESCRICAO_DA_FORMACAO_T4[f].linha.length).toBeGreaterThan(10);
      const v = vagasDoOnze(f);
      expect(v).toHaveLength(11);
      expect(v.filter((x) => x.posicao === 'LAT').map((x) => x.x)).toEqual([5, 43]);
      for (const x of v) expect(x.x).toBeGreaterThanOrEqual(5), expect(x.x).toBeLessThanOrEqual(43);
    }
  });
});

describe('capitania no painel do Jogador (ADR-0158)', () => {
  const elenco = [{ id: '1', nome: 'Bruninho', posicao: 'ATA' as const }];
  const c = { eu: true, capitao: 'eu', postura: 'OFENSIVA', jogo: { apito: '2026-12-30T21:00:00.000Z', adversario: 'ARA' as const }, elenco, batedores: [] };
  afterEach(() => definirOnzeNoSite(false));

  it('da T4 em diante o Capitão só escolhe os Batedores; Postura e Formação são do Técnico', () => {
    definirOnzeNoSite(true, 5);
    const s = capitaniaNoPainel(c, 'ONC').s;
    expect(s).not.toContain('data-tipo="POSTURA"');
    expect(s).not.toContain('data-tipo="FORMACAO"');
    expect(s).toContain('data-tipo="BATEDORES"');
    expect(s).toContain('href="#/time/ONC"');
    const outro = capitaniaNoPainel({ ...c, eu: false }, 'ONC').s;
    expect(outro).toContain('só o Técnico escolhe');
    expect(outro).not.toContain('Só ele escolhe');
    expect(outro).not.toContain('<form');
  });

  it('até a T3 o Capitão escolhe os três', () => {
    definirOnzeNoSite(false, 3);
    const s = capitaniaNoPainel(c, 'ONC').s;
    for (const tipo of ['POSTURA', 'FORMACAO', 'BATEDORES']) expect(s).toContain(`data-tipo="${tipo}"`);
  });
});
