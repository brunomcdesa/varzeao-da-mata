import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ITEM_DE_APOIADOR, TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import { apoiadores, creditosDaTemporada, temItemDeApoiador } from '../src/apoiador.js';
import { avisarApoio, avisosPendentes, decidirApoioAvulso, registrarApoioManual, validarAviso, VALIDADE_DO_AVISO_MS } from '../src/apoioAvulso.js';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { bancoDeTeste } from './banco-de-teste.js';

describe('Apoio (ADR-0167), puro', () => {
  it('limpa o @ e o nome; aceita qualquer valor acima de zero', () => {
    expect(validarAviso({ username: ' @Rafa.Gol ', valorCentavos: 1, nomePagador: '  Rafael   S ' })).toEqual({ ok: true, aviso: { username: 'rafa.gol', valorCentavos: 1, nomePagador: 'Rafael S' } });
  });
  it('recusa @ inválido, valor zerado, quebrado ou alto demais e nome vazio', () => {
    expect(validarAviso({ username: 'com espaço', valorCentavos: 500, nomePagador: 'Ana' }).ok).toBe(false);
    expect(validarAviso({ username: 'ana', valorCentavos: 0, nomePagador: 'Ana' }).ok).toBe(false);
    expect(validarAviso({ username: 'ana', valorCentavos: 5.5, nomePagador: 'Ana' }).ok).toBe(false);
    expect(validarAviso({ username: 'ana', valorCentavos: 2_000_000, nomePagador: 'Ana' }).ok).toBe(false);
    expect(validarAviso({ username: 'ana', valorCentavos: 500, nomePagador: ' ' }).ok).toBe(false);
  });
});

describe('Apoio no banco (ADR-0167, ADR-0168)', () => {
  let banco: Banco;
  beforeEach(async () => {
    banco = await bancoDeTeste();
  });
  afterEach(async () => {
    await banco.fechar();
  });

  let n = 0;
  async function inscrever(time: TimeId, posicao: string, quem: string): Promise<string> {
    await processarComentario(banco, { igCommentId: `av${++n}`, igMediaId: 'm', igUserId: quem, username: quem, texto: `ENTRO ${time} ${posicao}`, comentadoEm: new Date('2026-11-10T12:00:00Z') }, { rodadaEmVotacao: null });
    return (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!.id;
  }
  const series = { A: TIMES_FUNDADORES, B: TIMES_NOVOS };
  const dia = (d: string) => new Date(`${d}T15:00:00Z`);

  it('aprovado: Selo como histórico, créditos da Temporada, nome apagado e Aviso no App; R$ 3 não dá o Item', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    const id = await inscrever('CAP', 'ATA', 'pixeiro');
    await banco.query(`INSERT INTO aviso_aparelho (jogador_id, endpoint, p256dh, auth, times) VALUES ($1, 'https://x', 'p', 'a', '{}')`, [id]);
    expect((await avisarApoio(banco, { username: '@Pixeiro', valorCentavos: 300, nomePagador: 'Pedro P' }, dia('2026-12-02'))).ok).toBe(true);
    const [p] = await avisosPendentes(banco, dia('2026-12-02'));
    expect(p).toMatchObject({ username: 'pixeiro', valorCentavos: 300, nomePagador: 'Pedro P', jogador: true });
    expect((await apoiadores(banco)).size).toBe(0);

    expect(await decidirApoioAvulso(banco, p!.id, 'APROVADO', dia('2026-12-03'))).toBe(true);
    expect(await decidirApoioAvulso(banco, p!.id, 'APROVADO', dia('2026-12-03'))).toBe(false);
    expect((await apoiadores(banco)).get('pixeiro')).toEqual({ ativo: false, temporadas: [3] });
    expect(await creditosDaTemporada(banco, 3)).toEqual(['pixeiro']);
    expect(await temItemDeApoiador(banco, id)).toBe(false);
    expect(ITEM_DE_APOIADOR.exclusivo).toBe('APOIADOR');
    expect((await banco.query(`SELECT nome_pagador FROM apoio_avulso`)).rows).toEqual([{ nome_pagador: null }]);
    expect((await banco.query(`SELECT tipo FROM aviso_pessoal WHERE jogador_id = $1`, [id])).rows).toEqual([{ tipo: 'APOIO' }]);
  });

  it('Item de Apoiador: Pix aprovados somam dentro da Temporada, não entre Temporadas', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    const dividido = await inscrever('CAP', 'ATA', 'dividido');
    const somado = await inscrever('ONC', 'ATA', 'somado');
    await avisarApoio(banco, { username: 'somado', valorCentavos: 2000, nomePagador: 'Sol S' }, dia('2026-12-02'));
    await decidirApoioAvulso(banco, (await avisosPendentes(banco, dia('2026-12-02')))[0]!.id, 'APROVADO', dia('2026-12-02'));
    await registrarApoioManual(banco, { username: 'somado', valorCentavos: 1000, agora: dia('2026-12-03'), gravar: true });
    await registrarApoioManual(banco, { username: 'dividido', valorCentavos: 2000, agora: dia('2026-12-03'), gravar: true });
    await criarTemporada(banco, { numero: 4, primeiraRodada: '2026-12-20', seed: 4, series });
    await registrarApoioManual(banco, { username: 'dividido', valorCentavos: 1000, agora: dia('2026-12-21'), gravar: true });
    expect(await temItemDeApoiador(banco, somado)).toBe(true);
    expect(await temItemDeApoiador(banco, dividido)).toBe(false);
    expect((await apoiadores(banco)).get('dividido')).toEqual({ ativo: false, temporadas: [3, 4] });
    expect(await creditosDaTemporada(banco, 3)).toEqual(['dividido', 'somado']);
  });

  it('recusado não conta; quem não joga entra só nos créditos', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    await avisarApoio(banco, { username: 'so_torce', valorCentavos: 100, nomePagador: 'Ana B' }, dia('2026-12-02'));
    await avisarApoio(banco, { username: 'falso', valorCentavos: 100, nomePagador: 'Zé C' }, dia('2026-12-02'));
    const [a, b] = await avisosPendentes(banco, dia('2026-12-02'));
    expect(a!.jogador).toBe(false);
    await decidirApoioAvulso(banco, a!.id, 'APROVADO', dia('2026-12-02'));
    await decidirApoioAvulso(banco, b!.id, 'RECUSADO', dia('2026-12-02'));
    expect(await creditosDaTemporada(banco, 3)).toEqual(['so_torce']);
    expect((await banco.query(`SELECT count(*)::int AS n FROM apoio_avulso WHERE nome_pagador IS NOT NULL`)).rows[0]).toEqual({ n: 0 });
  });

  it('sem decisão, expira em 7 dias, apaga o nome e não pode mais ser aprovado', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    const avisado = dia('2026-12-02');
    await avisarApoio(banco, { username: 'esquecido', valorCentavos: 500, nomePagador: 'Edu E' }, avisado);
    const id = (await avisosPendentes(banco, avisado))[0]!.id;
    const depois = new Date(avisado.getTime() + VALIDADE_DO_AVISO_MS + 60_000);
    expect(await avisosPendentes(banco, depois)).toEqual([]);
    expect(await decidirApoioAvulso(banco, id, 'APROVADO', depois)).toBe(false);
    expect((await banco.query(`SELECT situacao, nome_pagador FROM apoio_avulso`)).rows).toEqual([{ situacao: 'EXPIRADO', nome_pagador: null }]);
  });

  it('no máximo 3 avisos pendentes por @', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    for (let i = 0; i < 3; i++) expect((await avisarApoio(banco, { username: 'insistente', valorCentavos: 100, nomePagador: 'Ivo I' }, dia('2026-12-02'))).ok).toBe(true);
    expect((await avisarApoio(banco, { username: 'insistente', valorCentavos: 100, nomePagador: 'Ivo I' }, dia('2026-12-02'))).ok).toBe(false);
  });
});
