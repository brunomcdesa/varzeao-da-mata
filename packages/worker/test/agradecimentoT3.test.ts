import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { REELS_PROGRAMADOS, TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { rodarPartida } from '../src/partida.js';
import { dadosDoAgradecimentoT3, legendaDoAgradecimentoT3 } from '../src/programados.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

const series = { A: TIMES_FUNDADORES, B: TIMES_NOVOS };
async function inscrever(time: TimeId, posicao: string, quem: string): Promise<string> {
  await processarComentario(banco, { igCommentId: `c-${quem}`, igMediaId: 'm', igUserId: quem, username: quem, texto: `ENTRO ${time} ${posicao}`, comentadoEm: new Date('2026-11-10T12:00:00Z') }, { rodadaEmVotacao: null });
  return (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!.id;
}

describe('Reels de Fim da Temporada 3 (ADR-0163)', () => {
  it('espera todos os resultados e conta jogos, gols, jogadores e os Times participantes', async () => {
    const t3 = await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 9, series });
    const jogador = await inscrever('ONC', 'ATA', 'jogador-t3');
    const partidas = (
      await banco.query<{ id: number }>(
        `SELECT p.id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 ORDER BY p.apito_inicial`,
        [t3],
      )
    ).rows;
    await expect(dadosDoAgradecimentoT3(banco)).rejects.toThrow('ainda não tem jogos');

    const primeira = await rodarPartida(banco, partidas[0]!.id, { seed: 5 });
    expect(primeira.resultado.desempenhos.some((d) => d.jogadorId === jogador)).toBe(true);
    await expect(dadosDoAgradecimentoT3(banco)).rejects.toThrow('jogo(s) sem resultado');
    await banco.query(`UPDATE partida SET gols_mandante = 1, gols_visitante = 0 WHERE id <> $1 AND rodada_id IN (SELECT id FROM rodada WHERE temporada_id = $2)`, [partidas[0]!.id, t3]);

    const dados = await dadosDoAgradecimentoT3(banco);
    expect(dados.jogadores).toBe(1);
    expect(dados.jogos).toBe(partidas.length);
    expect(dados.gols).toBe(partidas.length - 1 + primeira.resultado.gols.mandante + primeira.resultado.gols.visitante);
    expect(dados.times).toHaveLength(16);
    expect(new Set(dados.times).size).toBe(16);
  });

  it('monta uma legenda curta com os números e a chamada para a T4', () => {
    const legenda = legendaDoAgradecimentoT3({ jogadores: 184, jogos: 59, gols: 231, times: [...TIMES_FUNDADORES, ...TIMES_NOVOS] });
    expect(legenda).toContain('184 Jogadores em campo, 59 jogos e 231 gols');
    expect(legenda).toContain('onze em campo');
    expect(legenda).not.toMatch(/campeão|undefined|NaN|@/i);
    expect(legenda.length).toBeLessThan(2200);
    expect(REELS_PROGRAMADOS.some((p) => p.id === 'agradecimento-t3')).toBe(false);
  });
});
