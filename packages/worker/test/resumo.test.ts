import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { rodarPartida } from '../src/partida.js';
import { destaquesDaRodadaNoBanco } from '../src/destaques.js';
import { dadosDoResumo, fecharRodada } from '../src/resumo.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let n = 0;

beforeEach(async () => {
  banco = await bancoDeTeste();
  await criarTemporada(banco, { numero: 1, primeiraRodada: '2026-11-07', seed: 9 });
  // Dois Jogadores por Time, inscritos antes da Rodada 1, e um depois do Resumo.
  for (const t of TIMES) {
    for (const pos of ['ATA', 'GOL']) {
      const id = `${t}-${pos}`.toLowerCase();
      await processarComentario(
        banco,
        { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: id, username: id, texto: `ENTRO ${t} ${pos}`, comentadoEm: new Date('2026-11-06T12:00:00Z') },
        { rodadaEmVotacao: null },
      );
    }
  }
  await processarComentario(
    banco,
    { igCommentId: 'tarde', igMediaId: 'm', igUserId: 'tarde', username: 'tarde', texto: 'ENTRO TATU MEI', comentadoEm: new Date('2026-11-07T23:00:00Z') },
    { rodadaEmVotacao: null },
  );
});
afterEach(async () => {
  await banco.fechar();
});

describe('Resumo da Rodada', () => {
  it('junta placares, tabela, Novos Contratados e os 5 Candidatos a Craque', async () => {
    const rodada = (await banco.query<{ id: number }>(`SELECT id FROM rodada WHERE numero = 1`)).rows[0]!.id;
    const ids = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE rodada_id = $1`, [rodada])).rows;
    for (const { id } of ids) await rodarPartida(banco, id, { seed: id * 13 });
    await fecharRodada(banco, rodada);
    await fecharRodada(banco, rodada); // idempotente

    const d = await dadosDoResumo(banco, rodada);
    expect(d.rodada).toBe(1);
    expect(d.placares.map((p) => p.hora)).toEqual([12, 14, 16, 18]);
    expect(d.tabela).toHaveLength(8);
    expect(d.totalNovos).toBe(16); // o "tarde" entrou depois das 19h
    expect(d.candidatos).toHaveLength(5);
    const notas = d.candidatos.map((c) => c.nota);
    expect([...notas].sort((a, b) => b - a)).toEqual(notas);
    const golsNaRodada = d.placares.reduce((s, p) => s + p.golsMandante + p.golsVisitante, 0);
    expect(d.candidatos.reduce((s, c) => s + c.gols, 0)).toBeLessThanOrEqual(golsNaRodada);
  });

  it('quem jogou fora de posição aparece pela vaga, com a Posição do cadastro (ADR-0134)', async () => {
    const rodada = (await banco.query<{ id: number }>(`SELECT id FROM rodada WHERE numero = 1`)).rows[0]!.id;
    const ids = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE rodada_id = $1`, [rodada])).rows;
    for (const { id } of ids) await rodarPartida(banco, id, { seed: id * 13 });
    // Um atacante que ocupou a vaga de meia: a Nota foi pela vaga.
    const { id: atacante } = (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE username = 'onc-ata'`)).rows[0]!;
    await banco.query(
      `UPDATE partida SET resultado = jsonb_set(resultado, '{desempenhos}',
         (SELECT jsonb_agg(CASE WHEN d->>'jogadorId' = $2 THEN d || '{"posicao":"MEI","nota":9.9}'::jsonb ELSE d END) FROM jsonb_array_elements(resultado->'desempenhos') d))
       WHERE rodada_id = $1`,
      [rodada, atacante],
    );
    await banco.query(`UPDATE escalacao SET nota = 9.9 WHERE jogador_id = $1`, [atacante]);
    await fecharRodada(banco, rodada);

    const d = await dadosDoResumo(banco, rodada);
    const c = d.candidatos.find((x) => x.username === 'onc-ata')!;
    expect(c).toMatchObject({ posicao: 'MEI', posicaoDeOrigem: 'ATA', nota: 9.9 });
    expect(d.candidatos.filter((x) => x.username !== 'onc-ata').every((x) => x.posicaoDeOrigem === undefined)).toBe(true);

    // Na Seleção ele concorre como meia (Garçom), marcado como atacante de cadastro.
    await banco.query(`UPDATE jogador SET apelido = 'Rafinha' WHERE username = 'onc-ata'`);
    const selecao = await destaquesDaRodadaNoBanco(banco, rodada, 2, false);
    expect(selecao.find((x) => x.posicao === 'MEI')).toMatchObject({ username: 'onc-ata', apelido: 'Rafinha', posicaoDeOrigem: 'ATA' });
    expect(selecao.find((x) => x.posicao === 'ATA')!.posicaoDeOrigem).toBeUndefined();
  });

  it('Amistoso fica fora da Seleção da Rodada, como no Craque (ADR-0129)', async () => {
    const rodada = (await banco.query<{ id: number }>(`SELECT id FROM rodada WHERE numero = 1`)).rows[0]!.id;
    const ids = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE rodada_id = $1 ORDER BY id`, [rodada])).rows;
    for (const { id } of ids) await rodarPartida(banco, id, { seed: id * 13 });
    await banco.query(`UPDATE partida SET amistoso = true WHERE id = $1`, [ids[0]!.id]);
    const { atacante } = (
      await banco.query<{ atacante: string }>(
        `SELECT j.username AS atacante FROM escalacao e JOIN jogador j ON j.id = e.jogador_id WHERE e.partida_id = $1 AND j.posicao = 'ATA' LIMIT 1`,
        [ids[0]!.id],
      )
    ).rows[0]!;
    // A maior Nota da Rodada é a do atacante do Amistoso.
    await banco.query(
      `UPDATE partida SET resultado = jsonb_set(resultado, '{desempenhos}',
         (SELECT jsonb_agg(CASE WHEN d->>'jogadorId' = (SELECT id::text FROM jogador WHERE username = $2) THEN d || '{"nota":10}'::jsonb ELSE d END) FROM jsonb_array_elements(resultado->'desempenhos') d))
       WHERE id = $1`,
      [ids[0]!.id, atacante],
    );

    const selecao = await destaquesDaRodadaNoBanco(banco, rodada, 2, false);
    expect(selecao.map((x) => x.username)).not.toContain(atacante);
  });
});
