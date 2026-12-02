import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MOEDAS, TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { lancar } from '../src/carteira.js';
import { processarComentario } from '../src/coletar.js';
import { consultarJogador } from '../src/consultaJogador.js';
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
});
