import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { REELS_PROGRAMADOS, TIMES_FUNDADORES, TIMES_NOVOS, estruturaDaLiga } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada, somarDias } from '../src/calendario.js';
import { dadosDaChaveDoMundial, dadosDaExplicacaoDoMundial } from '../src/mundial.js';
import { legendaDaExplicacaoDoMundial } from '../src/programados.js';
import { programadoDoCatalogo } from '../src/programados/catalogo.js';
import { legendaDaChaveDoMundial } from '../src/programados/chaveDoMundial.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

const series = { A: TIMES_FUNDADORES, B: TIMES_NOVOS };

/** Os campeões de verdade até o fim da Fase de Liga da T4. */
async function cicloDaT4(): Promise<number> {
  const passada = (numero: number, a: string, b: string | null, copa: string | null) =>
    banco.query(`INSERT INTO temporada (numero, inicio, status, campeao_id, campeao_b_id, campeao_copa_id) VALUES ($1, $2, 'ENCERRADA', $3, $4, $5)`, [numero, `2026-0${numero}-01`, a, b, copa]);
  await passada(1, 'ONC', null, null);
  await passada(2, 'ARA', null, null);
  await passada(3, 'BOT', 'TUC', 'JAC');
  const t4 = await criarTemporada(banco, { numero: 4, primeiraRodada: '2026-12-15', seed: 5, series });
  await banco.query(`UPDATE temporada SET campeao_copa_id = 'PRE', campeao_supercopa_id = 'JAC' WHERE id = $1`, [t4]);
  return t4;
}

describe('Reels do Mundial da Mata (ADR-0211): dados do banco e legenda', () => {
  it('garantidos em ordem de ranking, Séries da T4 em aberto e chave de 8', async () => {
    await cicloDaT4();
    const d = await dadosDaExplicacaoDoMundial(banco, 5);
    expect(d.garantidos.map((g) => `${g.time} ${g.pontos}`)).toEqual(['JAC 7', 'PRE 3', 'BOT 3', 'ARA 3', 'ONC 3', 'TUC 2']);
    expect(d.garantidos[0]!.titulos).toEqual(['COPA', 'SUPERCOPA']);
    expect(d).toMatchObject({ edicao: 1, temporada: 4, emAberto: ['A', 'B'], vagas: 8 });
  });

  it('os dias batem com o Mundial que a T5 cria de verdade', async () => {
    const t4 = await cicloDaT4();
    const d = await dadosDaExplicacaoDoMundial(banco, 5);
    const ligas = (await banco.query<{ n: number }>(`SELECT max(numero)::int AS n FROM rodada WHERE temporada_id = $1 AND fase = 'LIGA'`, [t4])).rows[0]!.n;
    const final = d.decisao;
    const ultima = (await banco.query<{ d: string }>(`SELECT to_char(max(data), 'YYYY-MM-DD') AS d FROM rodada WHERE temporada_id = $1 AND fase = 'LIGA'`, [t4])).rows[0]!.d;
    expect(final).toBe(somarDias(ultima, 2));
    await banco.query(`INSERT INTO rodada (temporada_id, numero, fase, data) VALUES ($1, $2, 'MATA_MATA', $3)`, [t4, estruturaDaLiga(ligas).rodadaDaFinal, final]);
    await banco.query(`UPDATE temporada SET status = 'ENCERRADA', campeao_id = 'CAP', campeao_b_id = 'LEA' WHERE id = $1`, [t4]);
    // A mesma conta do job do Craque da Temporada: Final + 4 + os 3 dias do Mundial.
    const t5 = await criarTemporada(banco, { numero: 5, primeiraRodada: somarDias(final, 7), seed: 9, series });
    const dia = (await banco.query<{ d: string }>(`SELECT to_char(min(r.data), 'YYYY-MM-DD') AS d FROM rodada r JOIN partida p ON p.rodada_id = r.id WHERE r.temporada_id = $1 AND p.copa_etapa = 'MUNDIAL'`, [t5])).rows[0]!.d;
    expect(d.comeca).toBe(dia);
  });

  it('sai segunda 28/12 às 19h30, depois do Resumo da Rodada 9, com a legenda completa', async () => {
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'mundial-da-mata')!;
    expect(p.publicarEm).toBe('2026-12-28T22:30:00Z');
    expect(REELS_PROGRAMADOS.filter((x) => x.ref === p.ref)).toHaveLength(1);
    await cicloDaT4();
    const l = legendaDaExplicacaoDoMundial({ ...(await dadosDaExplicacaoDoMundial(banco, 5)), comeca: '2027-01-01', decisao: '2026-12-30' });
    for (const x of ['1º Mundial da Mata', 'Jacaré, Preguiça, Boto, Arara, Onça, Tucano', 'campeão da Série A e campeão da Série B', 'Começa sexta, 01/01', 'Final domingo, 03/01, às 18h', 'até quarta, 30/12, 30 min antes da Final da Série A', '60 Moedas', '20 Moedas']) expect(l).toContain(x);
    expect(l.length).toBeLessThan(2200);
    expect(l).not.toMatch(/undefined|NaN|@/);
  });

  it('chave do Mundial: só com os campeões definidos; ranking, folga e jogos da 1ª edição', async () => {
    const t4 = await cicloDaT4();
    await expect(dadosDaChaveDoMundial(banco, 5)).rejects.toThrow('falta campeão');
    await banco.query(`UPDATE temporada SET campeao_id = 'ONC', campeao_b_id = 'ARN' WHERE id = $1`, [t4]);
    // Sai antes de a T5 nascer: a entrada não pode depender dela.
    expect(programadoDoCatalogo('chave-do-mundial').temporada).toBe(4);
    const d = await dadosDaChaveDoMundial(banco, 5);
    expect(d.ranking.map((l) => `${l.time} ${l.pontos}`)).toEqual(['JAC 7', 'ONC 6', 'PRE 3', 'BOT 3', 'ARA 3', 'ARN 2', 'TUC 2']);
    expect(d.ranking[1]!.titulos).toEqual([{ tipo: 'A', temporada: 1 }, { tipo: 'A', temporada: 4 }]);
    const l = legendaDaChaveDoMundial({ ...d, comeca: '2027-01-01' });
    for (const x of ['1º Jacaré: 7', 'Jacaré folga', '16h: Boto × Arara', '17h: Onça × Tucano', '18h: Preguiça × Aranha', 'sexta, 01/01']) expect(l).toContain(x);
    expect(l.length).toBeLessThan(2200);
    expect(l).not.toMatch(/undefined|NaN|@/);
  });
});
