import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { diaPorExtenso, faseDoJogo, jogosDoDia, storiesDoDia, vagasDaLiga, vagasLivres } from '../src/storiesDoDia.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

let n = 0;
async function jogador(time: TimeId, posicao: string, banido = false): Promise<void> {
  n++;
  await banco.query(`INSERT INTO jogador (ig_user_id, username, time_id, posicao, ovr, banido, inscrito_em) VALUES ($1, $2, $3, $4, 60, $5, now())`, [`ig${n}`, `j${n}`, time, posicao, banido]);
}

describe('Stories do dia (ADR-0126)', () => {
  it('vagas livres = Limite por Posição menos o Elenco, nunca negativo', () => {
    expect(vagasLivres({ GOL: 1, ZAG: 4, ATA: 6 })).toEqual({ GOL: 1, ZAG: 0, MEI: 4, ATA: 0 });
  });

  it('fase e dia por extenso', () => {
    expect(faseDoJogo('LIGA', 7, null)).toBe('Rodada 7');
    expect(faseDoJogo('MATA_MATA', 8, null)).toBe('Mata-mata');
    expect(faseDoJogo('LIGA', 1, 'OITAVAS')).toBe('Copa · Oitavas');
    expect(faseDoJogo('MATA_MATA', 102, null, true)).toBe('Amistoso');
    expect(diaPorExtenso('2026-11-30')).toBe('Segunda, 30/11');
  });

  it('na T2: os jogos do dia em ordem, um Próximo jogo por Partida e as Vagas por Grupo (banido não conta)', async () => {
    await criarTemporada(banco, { numero: 2, primeiraRodada: '2026-11-18', seed: 8, series: { A: [...TIMES_FUNDADORES, ...TIMES_NOVOS], B: [] } });
    await jogador('ONC', 'GOL');
    await jogador('ONC', 'GOL');
    await jogador('ONC', 'ATA');
    await jogador('ONC', 'ATA', true);

    const stories = await storiesDoDia(banco, '2026-11-18');
    const lista = stories[0]!;
    expect(lista.tipo).toBe('JOGOS_DE_HOJE');
    if (lista.tipo !== 'JOGOS_DE_HOJE') return;
    expect(lista.jogos).toHaveLength(8);
    expect(lista.jogos.map((j) => j.hora)).toEqual([11, 12, 13, 14, 15, 16, 17, 18]);
    expect(lista.dia).toBe('Quarta, 18/11 · Rodada 1');
    expect(lista.jogos.every((j) => j.grupo)).toBe(true);
    expect(stories.filter((s) => s.tipo === 'PROXIMO_JOGO')).toHaveLength(8);

    const vagas = await vagasDaLiga(banco);
    expect(vagas.map((v) => v.rotulo)).toEqual(['Grupo do Barro', 'Grupo do Galho']);
    const onca = vagas.flatMap((v) => v.times).find((t) => t.time === 'ONC')!;
    expect(onca.livres).toEqual({ GOL: 0, ZAG: 4, MEI: 4, ATA: 3 });
    expect(stories.filter((s) => s.tipo === 'VAGAS')).toHaveLength(2);
  });

  it('Amistoso sai marcado, sem Grupo, e a fase dele é "Amistoso"', async () => {
    await criarTemporada(banco, { numero: 2, primeiraRodada: '2026-11-18', seed: 8, series: { A: [...TIMES_FUNDADORES, ...TIMES_NOVOS], B: [] } });
    await banco.query(`UPDATE partida SET amistoso = true WHERE id = (SELECT min(p.id) FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE (p.apito_inicial AT TIME ZONE 'America/Sao_Paulo')::date = '2026-11-18')`);
    const [amistoso, oficial] = (await jogosDoDia(banco, '2026-11-18'));
    expect(amistoso).toMatchObject({ amistoso: true, fase: 'Amistoso', grupo: null });
    expect(oficial).toMatchObject({ amistoso: false, fase: 'Rodada 1' });
  });

  it('dia sem jogo: só as Vagas', async () => {
    await criarTemporada(banco, { numero: 2, primeiraRodada: '2026-11-18', seed: 8, series: { A: [...TIMES_FUNDADORES, ...TIMES_NOVOS], B: [] } });
    expect((await storiesDoDia(banco, '2026-11-10')).map((s) => s.tipo)).toEqual(['VAGAS', 'VAGAS']);
  });
});
