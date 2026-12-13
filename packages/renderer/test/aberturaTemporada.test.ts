import { describe, expect, it } from 'vitest';
import { DADOS_DA_ABERTURA_T2, RoteiroAberturaDaTemporada, narracaoDaAbertura } from '../src/aberturaTemporada.js';

const roteiro = (extra: Partial<typeof DADOS_DA_ABERTURA_T2> = {}) => new RoteiroAberturaDaTemporada({ ...DADOS_DA_ABERTURA_T2, ...extra, estreia: '2026-11-19' });

describe('Reels de Abertura da Temporada', () => {
  it('tem as sete cartelas, na ordem', () => {
    expect(roteiro().segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'SERIES', 'ACESSO', 'NOVIDADES', 'ENTRAR', 'AGENDA', 'CHAMADA']);
  });

  it('T2 em dois Grupos de 8: fala os Grupos, as Semifinais cruzadas, os 4 que caem de cada Grupo e um jogo por hora (ADR-0064)', () => {
    const falas = narracaoDaAbertura(roteiro()).map((f) => f.texto).join(' ');
    for (const nome of ['Jacaré', 'Sucuri', 'Lobo-guará', 'Leão', 'Boto', 'Tartaruga', 'Coruja', 'Besouro', 'Capivara', 'Preguiça']) expect(falas).toContain(nome);
    for (const nome of ['Quati', 'Gambá', 'Jabuti', 'Teiú', 'Ariranha', 'Anta', 'Seriema', 'Bugio']) expect(falas).not.toContain(nome);
    expect(falas).toContain('A Série A cresce para dezesseis times, em dois grupos. No Grupo do Barro: Capivara');
    expect(falas).toContain('No Grupo do Galho: Preguiça');
    expect(falas).toContain('Os dois primeiros de cada grupo vão pra semifinal: o primeiro de um contra o segundo do outro');
    expect(falas).toContain('os quatro últimos de cada grupo caem e formam a Série B, que estreia na Temporada 3');
    expect(falas).toContain('Posição cheia, você vai para outro time.');
    expect(falas).toContain('na quinta, dia dezenove');
    expect(falas).toContain('oito jogos por dia, um por hora, das onze da manhã às seis da tarde. Sete rodadas, depois semifinal e final');
    expect(falas).not.toContain('@');
  });

  it('com Série B na Temporada, segue o texto das duas Séries', () => {
    const falas = narracaoDaAbertura(roteiro({ serieB: ['QUA', 'GAM', 'JAB', 'TEI', 'ARI', 'ANT', 'SER', 'BUG'], caem: 0, grupos: [], horarios: { B: [11, 12, 13, 14], A: [15, 16, 17, 18] }, jogosPorHorarioDaA: 2 }))
      .map((f) => f.texto)
      .join(' ');
    expect(falas).toContain('vinte e quatro times');
    expect(falas).toContain('A Série B joga das onze da manhã às duas da tarde');
  });

  it('só anuncia o Rebalanceamento quando há hora marcada', () => {
    const comB = { serieB: ['QUA', 'GAM', 'JAB', 'TEI', 'ARI', 'ANT', 'SER', 'BUG'] as const, caem: 0, grupos: [] };
    const com = narracaoDaAbertura(roteiro({ ...comB, horaDoRebalanceamento: 16 }))[3]!.texto;
    const sem = narracaoDaAbertura(roteiro({ ...comB, horaDoRebalanceamento: null }))[3]!.texto;
    expect(com).toContain('hoje, às quatro da tarde');
    expect(sem).not.toContain('hoje');
  });

  it('estica a cartela até a fala caber', () => {
    expect(roteiro().segmentos[1]!.fim - roteiro().segmentos[1]!.inicio).toBe(9);
    const longo = new RoteiroAberturaDaTemporada({ ...DADOS_DA_ABERTURA_T2, estreia: '2026-11-19' }, { 1: { antes: 12 } });
    expect(longo.segmentos[1]!.fim - longo.segmentos[1]!.inicio).toBeCloseTo(12.6);
  });
});

describe('Abertura da T3 (ADR-0088)', async () => {
  const { dadosDaAberturaT3 } = await import('../src/aberturaTemporada.js');
  const t3 = new RoteiroAberturaDaTemporada(
    dadosDaAberturaT3({ serieA: ['CAP', 'ONC', 'TAT', 'JAC', 'PRE', 'SAG', 'ARA', 'BOT'], serieB: ['TAM', 'SUC', 'LOB', 'LEA', 'TUC', 'COR', 'BES', 'TAR'], estreia: '2026-11-28', estreiaDaLiga: '2026-12-01' }),
  );
  it('tem a cartela da Copa logo depois do Sobe e desce', () => {
    expect(t3.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'SERIES', 'ACESSO', 'COPA', 'NOVIDADES', 'ENTRAR', 'AGENDA', 'CHAMADA']);
  });
  it('fala as duas Séries, a Copa com o prêmio e as duas datas', () => {
    const falas = narracaoDaAbertura(t3).map((f) => f.texto).join(' ');
    expect(falas).toContain('Na Série A: Capivara');
    expect(falas).toContain('E estreia a Série B, com Tamanduá');
    expect(falas).toContain('os dois últimos da Série A caem, e os dois finalistas da Série B sobem');
    expect(falas).toContain('As oitavas são clássicos, como Onça contra Leão');
    expect(falas).toContain('estrela verde no escudo e quarenta moedas');
    expect(falas).toContain('A Copa começa no sábado, dia vinte e oito');
    expect(falas).toContain('a fase de liga começa na terça, dia primeiro');
    expect(falas).toContain('salário e loja, palpite e conquistas');
    expect(falas).not.toContain('@');
  });
});

describe('Abertura da T4 (ADR-0118)', async () => {
  const { dadosDaAberturaT4 } = await import('../src/aberturaTemporada.js');
  const t4 = new RoteiroAberturaDaTemporada(dadosDaAberturaT4({
    serieA: ['ONC', 'CAP'],
    serieB: ['TAT', 'JAC'],
    supercopa: { mandante: 'ONC', visitante: 'TAT', dia: '2026-12-13', estreiaDaCopa: '2026-12-15', estreiaDaLiga: '2026-12-18' },
  }));
  it('abre com Supercopa e informa que a Janela só abre depois dela', () => {
    expect(t4.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'SUPERCOPA', 'JANELA', 'ONZE', 'AGENDA', 'CHAMADA']);
    const falas = narracaoDaAbertura(t4).map((f) => f.texto).join(' ');
    expect(falas).toContain('domingo, dia treze, às seis da tarde');
    expect(falas).toContain('Onça, contra o campeão da Copa, Tatu');
    expect(falas).toContain('Janela de Transferências fica fechada até o fim da Supercopa');
    expect(falas).toContain('onze contra onze');
    expect(falas).toContain('terça, dia quinze');
    expect(falas).toContain('sexta, dia dezoito');
  });
});
