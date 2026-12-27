import { describe, expect, it } from 'vitest';
import { NOVIDADES_DA_TEMPORADA, TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import { RoteiroDaAberturaAutomatica, narracaoDaAberturaAutomatica, type DadosDaAberturaAutomatica } from '../src/aberturaDaTemporada.js';
import { estimarDuracao } from '../src/aoVivo.js';
import { RoteiroDoFimDaTemporada, narracaoDoFimDaTemporada, type DadosDoFimDaTemporada, type TemporadaNoReels } from '../src/fimDaTemporada.js';

const t = (numero: number): TemporadaNoReels => ({ numero, campeoes: [{ titulo: 'A', time: 'ONC' }, { titulo: 'COPA', time: 'JAC' }], artilheiro: { username: 'fulano_10', apelido: 'Foden Jr', time: 'COR', total: 13 } });
const fim: DadosDoFimDaTemporada = { numeros: { jogadores: 285, jogos: 139, gols: 590 }, times: [...TIMES_FUNDADORES], temporada: t(5), proxima: { aberturaAs: 21 } };
const retrospectiva: DadosDoFimDaTemporada = {
  ...fim,
  temporada: t(4),
  retrospectiva: { ano: 2026, quantas: 4, temporadas: [1, 2, 3, 4].map(t), totais: { jogadores: 290, jogos: 327, gols: 1230 }, recordes: { garcom: { username: 'beltrano', time: 'BOT', total: 25 } } },
  proxima: { aberturaAs: 21, mundialEm: '2027-01-01' },
};
const abertura: DadosDaAberturaAutomatica = {
  temporada: 5, serieA: TIMES_FUNDADORES, serieB: TIMES_NOVOS, subiram: ['TUC'], cairam: ['ONC', 'JAC'], trocam: 3, rodadas: 18, ligaEm: '2027-01-11', copaEm: '2027-01-06',
  mundial: { edicao: 1, times: ['JAC', 'ONC', 'BOT', 'PRE', 'ARA', 'TUC', 'TAM'], comeca: '2027-01-01', final: '2027-01-03' },
  supercopa: { mandante: 'ONC', visitante: 'PRE', dia: '2027-01-04' },
  novidades: NOVIDADES_DA_TEMPORADA[5]!,
};
const simples: DadosDaAberturaAutomatica = { temporada: 7, serieA: TIMES_FUNDADORES, serieB: TIMES_NOVOS, subiram: [], cairam: [], trocam: 3, rodadas: 18, ligaEm: '2027-03-01', novidades: [] };

describe('Fim da Temporada (ADR-0223)', () => {
  it('numa Temporada comum: agradece, mostra os números e os campeões e chama a Abertura', () => {
    const r = new RoteiroDoFimDaTemporada(fim);
    expect(r.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'NUMEROS', 'TEMPORADA', 'OBRIGADO', 'PROXIMA']);
    const falas = narracaoDoFimDaTemporada(r).map((f) => f.texto).join(' ');
    for (const x of ['temporada cinco', '285 jogadores em campo', 'Jacaré na Copa', 'Foden Jr', 'abertura da temporada seis']) expect(falas).toContain(x);
    expect(falas).not.toMatch(/Feliz|Mundial/);
  });

  it('a última do ano vira Retrospectiva: uma cartela por Temporada, os totais e os recordes que houver', () => {
    const r = new RoteiroDoFimDaTemporada(retrospectiva);
    expect(r.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'NUMEROS', 'TEMPORADA', 'TEMPORADA', 'TEMPORADA', 'TEMPORADA', 'HISTORIA', 'RECORDES', 'OBRIGADO', 'PROXIMA']);
    const falas = narracaoDoFimDaTemporada(r).map((f) => f.texto);
    expect(falas[6]).toContain('327 jogos e 1230 gols');
    // Sem apelido, a voz não tenta ler o @.
    expect(falas[7]).toContain('um jogador');
    expect(falas[7]).not.toContain('beltrano');
    expect(falas[9]).toMatch(/Mundial da Mata, dia primeiro.*Feliz 2027/);
  });
});

describe('Duração com a voz (ADR-0223)', () => {
  it('até a Retrospectiva mais cheia (4 Temporadas com os 5 Títulos) cabe nos 90 s da aba Reels', () => {
    const cheia = (numero: number): TemporadaNoReels => ({ ...t(numero), campeoes: (['A', 'B', 'COPA', 'SUPERCOPA', 'MUNDIAL'] as const).map((titulo) => ({ titulo, time: 'TAM' })), artilheiro: recorde });
    const recorde = { username: 'x', apelido: 'Pedrofarodegol', time: 'TAM', total: 134 } as const;
    const dados: DadosDoFimDaTemporada = { ...retrospectiva, temporada: cheia(13), retrospectiva: { ...retrospectiva.retrospectiva!, quantas: 13, temporadas: [10, 11, 12, 13].map(cheia), recordes: { artilheiro: recorde, garcom: recorde, maisJogos: recorde } } };
    const base = new RoteiroDoFimDaTemporada(dados);
    const comVoz = new RoteiroDoFimDaTemporada(dados, narracaoDoFimDaTemporada(base).map((f) => ({ antes: 0.35 + estimarDuracao(f.texto) })));
    expect(comVoz.duracao).toBeLessThanOrEqual(90);
  });
});

describe('Abertura automática (ADR-0223)', () => {
  it('a da T5 conta o Mundial, a Supercopa, as Séries, os pontos corridos e as novidades', () => {
    const r = new RoteiroDaAberturaAutomatica(abertura);
    expect(r.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'MUNDIAL', 'SUPERCOPA', 'SERIES', 'LIGA', 'NOVIDADES', 'AGENDA', 'CHAMADA']);
    const falas = narracaoDaAberturaAutomatica(r).map((f) => f.texto).join(' ');
    for (const x of ['temporada cinco', 'Sete times num mata-mata', 'Jogo único', 'Subiu para a Série A', 'Caíram para a Série B', 'dezoito rodadas', 'dez Formações', 'Comenta ENTRO']) expect(falas).toContain(x);
  });

  it('sem Mundial, Supercopa, trocas nem novidades, as cartelas somem', () => {
    const r = new RoteiroDaAberturaAutomatica(simples);
    expect(r.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'SERIES', 'LIGA', 'AGENDA', 'CHAMADA']);
    expect(narracaoDaAberturaAutomatica(r).map((f) => f.texto).join(' ')).not.toMatch(/Mundial|Supercopa|Subi|Cai|Copa|novidade/);
  });
});

describe('Os dois roteiros', () => {
  it.each([
    ['fim', () => new RoteiroDoFimDaTemporada(fim), (m: { antes: number }[]) => new RoteiroDoFimDaTemporada(fim, m), narracaoDoFimDaTemporada],
    ['retrospectiva', () => new RoteiroDoFimDaTemporada(retrospectiva), (m: { antes: number }[]) => new RoteiroDoFimDaTemporada(retrospectiva, m), narracaoDoFimDaTemporada],
    ['abertura', () => new RoteiroDaAberturaAutomatica(abertura), (m: { antes: number }[]) => new RoteiroDaAberturaAutomatica(abertura, m), narracaoDaAberturaAutomatica],
  ] as const)('%s: uma fala por cartela, dentro dela, sem valor vazio nem @, e a cartela estica com a voz', (_, criar, comVoz, narrar) => {
    const r = criar();
    const falas = narrar(r as never);
    expect(falas).toHaveLength(r.segmentos.length);
    falas.forEach((f, i) => {
      expect(f.texto).not.toMatch(/undefined|NaN|null|@/);
      expect(f.inicio).toBeGreaterThanOrEqual(r.segmentos[i]!.inicio);
      expect(f.limite).toBe(r.segmentos[i]!.fim);
    });
    expect(r.duracao).toBeLessThanOrEqual(90);
    expect(comVoz([{ antes: 20 }]).segmentos[0]!.fim).toBeGreaterThanOrEqual(20);
  });
});
