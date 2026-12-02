import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MOEDAS, TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { lancar } from '../src/carteira.js';
import { processarComentario } from '../src/coletar.js';
import { consultarJogador } from '../src/consultaJogador.js';
import { aprovarTecnico, conferirInatividade } from '../src/tecnico.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

describe('consultar-jogador (só leitura)', () => {
  it('mostra Time, Série da Temporada atual, saldo e o extrato, marcando o que ainda não está visível', async () => {
    await processarComentario(banco, { igCommentId: 'c1', igMediaId: 'm', igUserId: 'u1', username: 'Eu_Gui__x', texto: 'ENTRO ONCA ATA', comentadoEm: new Date('2026-11-20T12:00:00Z') }, { rodadaEmVotacao: null });
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    const id = (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE username = 'Eu_Gui__x'`)).rows[0]!.id;
    const agora = new Date('2026-12-01T22:00:00Z');
    await lancar(banco, { jogadorId: id, tipo: 'SALARIO', referencia: 'r1', valor: MOEDAS.SALARIO, descricao: 'Salário do dia', visivelEm: new Date('2026-12-01T21:07:00Z') });
    await lancar(banco, { jogadorId: id, tipo: 'SALARIO', referencia: 'r2', valor: MOEDAS.SALARIO, descricao: 'Salário do dia', visivelEm: new Date('2026-12-02T21:07:00Z') });

    const linhas = (await consultarJogador(banco, '@eu_gui__x', agora)).join('\n');
    expect(linhas).toContain('@Eu_Gui__x');
    expect(linhas).toContain('ONC, ATA');
    expect(linhas).toContain('Temporada 3: Time na Série A (recebe Salário)');
    expect(linhas).toContain(`Saldo agora: ${MOEDAS.SALARIO} Moedas`);
    expect(linhas).toContain('Extrato (2):');
    expect(linhas.match(/\[ainda não visível\]/g)).toHaveLength(1);
  });

  it('sem o @ exato, sugere os parecidos (sublinhados repetidos são comuns)', async () => {
    await processarComentario(banco, { igCommentId: 'c1', igMediaId: 'm', igUserId: 'u1', username: 'eu_guixhezzx_', texto: 'ENTRO ONCA ATA', comentadoEm: new Date('2026-11-20T12:00:00Z') }, { rodadaEmVotacao: null });
    expect(await consultarJogador(banco, 'guixhezzx', new Date())).toEqual(['Nenhum Jogador @guixhezzx.', 'Parecidos: @eu_guixhezzx_']);
  });

  it('quem foi Técnico: mostra o cargo e, jogo a jogo, se o Técnico decidiu o plano e o que contou na inatividade (ADR-0143)', async () => {
    await processarComentario(banco, { igCommentId: 'c1', igMediaId: 'm', igUserId: 'u1', username: 'foco', texto: 'ENTRO PREGUICA MEIA', comentadoEm: new Date('2026-11-20T12:00:00Z') }, { rodadaEmVotacao: null });
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    const pre = new Date('2026-11-28T12:00:00Z');
    await aprovarTecnico(banco, { username: 'foco', time: 'PRE', agora: pre, naJanela: true });
    const jogos = (await banco.query<{ id: number; apito_inicial: Date }>(`SELECT id, apito_inicial FROM partida WHERE 'PRE' IN (mandante_id, visitante_id) ORDER BY apito_inicial LIMIT 5`)).rows;
    // Decidiu só para o 1º jogo (não conta, ADR-0144); o 2º, o 3º e o 4º passam sem decisão, e o 3º vira Amistoso.
    const antes = new Date(jogos[0]!.apito_inicial.getTime() - 3_600_000);
    await banco.query(`INSERT INTO postura (partida_id, time_id, formacao, postura, capitao_id, escolhida_em, do_tecnico) SELECT $1, 'PRE', '2-3-1', 'OFENSIVA', id, $2, '["formacao","postura"]'::jsonb FROM jogador_todos WHERE username = 'foco'`, [jogos[0]!.id, antes.toISOString()]);
    await banco.query(`UPDATE tecnico SET decidiu_em = $1`, [antes.toISOString()]);
    await banco.query(`UPDATE partida SET amistoso = true WHERE id = $1`, [jogos[2]!.id]);
    await banco.query(`UPDATE partida SET resultado = '{}'::jsonb WHERE id = ANY($1)`, [jogos.slice(0, 4).map((j) => j.id)]);
    const agora = new Date(jogos[3]!.apito_inicial.getTime() + 3_600_000);

    const ativo = (await consultarJogador(banco, 'foco', agora)).join('\n');
    expect(ativo).toMatch(/Técnico \(1 registro\):/);
    expect(ativo).toMatch(/PRE ATIVO: .*última decisão/);
    expect(ativo).toMatch(new RegExp(`p${jogos[0]!.id} .*Técnico decidiu formacao\\+postura \\(2-3-1, OFENSIVA`));
    expect(ativo).toMatch(new RegExp(`p${jogos[2]!.id} Amistoso .*sem decisão do Técnico \\(plano padrão\\) \\[contou na inatividade\\]`));
    expect(ativo).toMatch(new RegExp(`p${jogos[4]!.id} .*\\[a jogar\\]`));
    expect(ativo).not.toMatch(new RegExp(`p${jogos[0]!.id} .*contou na inatividade`));
    expect(ativo).toContain('Jogos sem decisão desde a última: 3 de 3');

    await conferirInatividade(banco, agora);
    const saiu = (await consultarJogador(banco, 'foco', agora)).join('\n');
    expect(saiu).toMatch(/PRE SAIU: .*saiu .*\(INATIVO\)/);
    expect(saiu).not.toContain('Jogos sem decisão desde a última');
  });

  it('quem nunca foi Técnico não ganha a seção do cargo', async () => {
    await processarComentario(banco, { igCommentId: 'c1', igMediaId: 'm', igUserId: 'u1', username: 'gui', texto: 'ENTRO ONCA ATA', comentadoEm: new Date('2026-11-20T12:00:00Z') }, { rodadaEmVotacao: null });
    expect((await consultarJogador(banco, 'gui', new Date())).join('\n')).not.toContain('Técnico (');
  });
});
