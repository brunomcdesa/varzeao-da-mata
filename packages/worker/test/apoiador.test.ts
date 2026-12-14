import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ITEM_DE_APOIADOR, ITENS_A_VENDA, TIMES_FUNDADORES, TIMES_NOVOS, type JogadorPublico, type TimeId } from '@liga/shared';
import { apoiadores, creditosDaTemporada, normalizarArroba, selosDeApoiador } from '../src/apoiador.js';
import { registrarApoioManual } from '../src/apoioAvulso.js';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { carteiraDoJogador, saldo } from '../src/carteira.js';
import { processarComentario } from '../src/coletar.js';
import { exportarSite } from '../src/site.js';
import { aplicarEscolha } from '../src/temporada2.js';
import { bancoDeTeste } from './banco-de-teste.js';

describe('Selo de Apoiador (ADR-0108), puro', () => {
  it('períodos antigos do Apoia-se viram histórico (nunca "ativo"), sem repetir Temporada', () => {
    const selos = selosDeApoiador(
      [
        { username: 'ana', nivel: 5, temporada_inicio: 3, temporada_fim: 3 },
        { username: 'ana', nivel: 15, temporada_inicio: 3, temporada_fim: 4 },
        { username: 'bia', nivel: 5, temporada_inicio: 4, temporada_fim: null },
      ],
      5,
    );
    expect(selos.get('ana')).toEqual({ ativo: false, temporadas: [3, 4] });
    expect(selos.get('bia')).toEqual({ ativo: false, temporadas: [4, 5] });
  });

  it('o @ fica sem @, sem espaços e minúsculo', () => {
    expect(normalizarArroba('  @@Rafa.Gol ')).toBe('rafa.gol');
  });

  it('o Item de Apoiador não está à venda', () => {
    expect(ITEM_DE_APOIADOR.exclusivo).toBe('APOIADOR');
    expect(ITENS_A_VENDA.some((i) => i.codigo === ITEM_DE_APOIADOR.codigo)).toBe(false);
  });
});

describe('Apoiador no banco (ADR-0108)', () => {
  let banco: Banco;
  beforeEach(async () => {
    banco = await bancoDeTeste();
  });
  afterEach(async () => {
    await banco.fechar();
  });

  let n = 0;
  async function inscrever(time: TimeId, posicao: string, quem: string): Promise<string> {
    await processarComentario(banco, { igCommentId: `ap${++n}`, igMediaId: 'm', igUserId: quem, username: quem, texto: `ENTRO ${time} ${posicao}`, comentadoEm: new Date('2026-11-10T12:00:00Z') }, { rodadaEmVotacao: null });
    return (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!.id;
  }
  const series = { A: TIMES_FUNDADORES, B: TIMES_NOVOS };
  const dia = (d: string) => new Date(`${d}T15:00:00Z`);

  const apoiar = (username: string, valorCentavos: number, agora: Date, gravar = true) => registrarApoioManual(banco, { username, valorCentavos, agora, gravar });

  it('workflow apoiador (ADR-0168): sem gravar não muda nada; gravado dá o Selo como histórico', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    await inscrever('CAP', 'ATA', 'torcedor');
    const simulado = await apoiar('@Torcedor', 500, dia('2026-11-24'), false);
    expect(simulado).toMatchObject({ username: 'torcedor', valorCentavos: 500, temporada: 3, gravado: false, jogador: true });
    expect((await apoiadores(banco)).size).toBe(0);
    expect((await apoiar('torcedor', 500, dia('2026-11-24'))).gravado).toBe(true);
    await apoiar('torcedor', 300, dia('2026-11-25'));
    expect((await apoiadores(banco)).get('torcedor')).toEqual({ ativo: false, temporadas: [3] });
  });

  it('só vale a partir da T3: Apoio durante a T2 conta como da T3, e o Selo não aparece no site da T2', async () => {
    await criarTemporada(banco, { numero: 2, primeiraRodada: '2026-11-19', seed: 4, series });
    await inscrever('CAP', 'ATA', 'adiantado');
    await apoiar('adiantado', 1500, dia('2026-11-24'));
    expect((await apoiadores(banco)).get('adiantado')).toEqual({ ativo: false, temporadas: [3] });
    expect(await creditosDaTemporada(banco, 2)).toEqual([]);
    expect(await creditosDaTemporada(banco, 3)).toEqual(['adiantado']);
    const { arquivos } = await exportarSite(banco, dia('2026-11-24'));
    expect((arquivos.get('jogadores.json') as JogadorPublico[]).find((x) => x.username === 'adiantado')!.apoiador).toBeUndefined();
  });

  it('recusa valor zerado e @ inválido', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    await expect(apoiar('x', 0, dia('2026-11-24'))).rejects.toThrow('valor');
    await expect(apoiar('com espaço', 500, dia('2026-11-24'))).rejects.toThrow('@');
  });

  it('quem não joga entra nos créditos da Temporada, em ordem alfabética', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    await inscrever('CAP', 'ATA', 'zeca');
    expect((await apoiar('so_torce', 500, dia('2026-11-24'))).jogador).toBe(false);
    await apoiar('zeca', 1500, dia('2026-11-24'));
    expect(await creditosDaTemporada(banco, 3)).toEqual(['so_torce', 'zeca']);
    expect(await creditosDaTemporada(banco, 2)).toEqual([]);
  });

  it('o Selo aparece no site a partir da T3, sem o valor do Apoio', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    await inscrever('CAP', 'ATA', 'selado');
    await apoiar('selado', 1500, dia('2026-11-24'));
    const { arquivos } = await exportarSite(banco, dia('2026-11-24'));
    const j = (arquivos.get('jogadores.json') as JogadorPublico[]).find((x) => x.username === 'selado')!;
    expect(j.apoiador).toEqual({ ativo: false, temporadas: [3] });
    const texto = JSON.stringify(j);
    expect(texto).not.toContain('valor');
    expect(texto).not.toContain('1500');
  });

  it('Item de Apoiador: não se compra; quem soma R$ 30 na Temporada é dono a partir da Rodada 4, e fica para sempre', async () => {
    const t = await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    const fiel = await inscrever('CAP', 'ATA', 'fiel');
    const basico = await inscrever('ONC', 'ATA', 'basico');
    const rodada4 = (await banco.query<{ d: string }>(`SELECT to_char(data, 'YYYY-MM-DD') AS d FROM rodada WHERE temporada_id = $1 AND fase = 'LIGA' AND numero = 4`, [t])).rows[0]!.d;
    const antes = new Date('2026-11-29T12:00:00Z');
    const depois = new Date(`${rodada4}T13:00:00Z`);
    const codigo = ITEM_DE_APOIADOR.codigo;

    // R$ 20 + R$ 10 na mesma Temporada somam R$ 30 (ADR-0169); R$ 29,99 não chega.
    await apoiar('fiel', 2000, dia('2026-11-24'));
    await apoiar('fiel', 1000, dia('2026-11-25'));
    await apoiar('basico', 2999, dia('2026-11-24'));
    expect((await carteiraDoJogador(banco, fiel, antes)).loja?.donos).not.toContain(codigo);

    // O Item fica mesmo sem Apoio nas Temporadas seguintes.
    expect((await carteiraDoJogador(banco, fiel, depois)).loja?.donos).toContain(codigo);
    expect((await carteiraDoJogador(banco, basico, depois)).loja?.donos).not.toContain(codigo);

    const escolher = (id: string, tipo: 'COMPRA' | 'EQUIPAR', quando: Date) => aplicarEscolha(banco, id, { tipo, valor: codigo }, quando, async () => new Set());
    expect((await escolher(basico, 'COMPRA', depois)).mensagem).toBe('Esse Item não está na Loja.');
    expect((await escolher(basico, 'EQUIPAR', depois)).ok).toBe(false);
    expect((await escolher(fiel, 'EQUIPAR', antes)).ok).toBe(false);
    expect((await escolher(fiel, 'EQUIPAR', depois)).ok).toBe(true);
    expect((await carteiraDoJogador(banco, fiel, depois)).loja?.equipados).toEqual({ [ITEM_DE_APOIADOR.encaixe]: codigo });
    // Sem passar pelo extrato: nada é cobrado.
    expect(await saldo(banco, fiel, depois)).toBe(0);
  });
});
