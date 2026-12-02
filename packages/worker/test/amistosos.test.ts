import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MOEDAS, TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { chaveDoPar, criarAmistososDoDia, criarAmistososPendentes, montarAmistosos, refazerAmistososDoDia } from '../src/amistosos.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { avancarCopa } from '../src/copa.js';
import { rodarPartida } from '../src/partida.js';
import { dadosDoResumo, fecharRodada } from '../src/resumo.js';
import { tabela } from '../src/tabela.js';
import { suspensos } from '../src/temporada2.js';
import { storiesDoDia } from '../src/storiesDoDia.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

const series = { A: TIMES_FUNDADORES, B: TIMES_NOVOS };

interface Jogo {
  id: number;
  rodada_id: number;
  hora: number;
  mandante: TimeId;
  visitante: TimeId;
  amistoso: boolean;
  etapa: string | null;
}
const jogos = async (temporadaId: number): Promise<Jogo[]> =>
  (
    await banco.query<Jogo>(
      `SELECT p.id, p.rodada_id, ((extract(hour from p.apito_inicial AT TIME ZONE 'UTC')::int + 21) % 24) AS hora,
              p.mandante_id AS mandante, p.visitante_id AS visitante, p.amistoso, p.copa_etapa AS etapa
       FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 ORDER BY p.apito_inicial, p.id`,
      [temporadaId],
    )
  ).rows;
const perdedor = async (id: number): Promise<TimeId> => {
  const r = (await banco.query<{ resultado: { vencedor: 'mandante' | 'visitante'; times: Record<string, TimeId> } }>(`SELECT resultado FROM partida WHERE id = $1`, [id])).rows[0]!.resultado;
  return r.times[r.vencedor === 'mandante' ? 'visitante' : 'mandante']!;
};

describe('Amistosos: montagem do dia (ADR-0129)', () => {
  it('Clássico primeiro, sem repetir o último adversário, manda a melhor campanha', () => {
    const a = montarAmistosos({
      livres: ['ONC', 'LEA', 'TAT', 'ARA', 'SAG', 'BOT'],
      ultimo: new Map<TimeId, TimeId>([['TAT', 'ARA'], ['ARA', 'TAT']]),
      ordem: ['LEA', 'ARA', 'ONC', 'TAT', 'SAG', 'BOT'],
      horas: [11, 12, 13],
      seed: 7,
    });
    expect(a).toHaveLength(3);
    // Onça × Leão é Clássico: os dois livres jogam entre si, e o Leão (melhor campanha) manda.
    expect(a).toContainEqual(expect.objectContaining({ mandante: 'LEA', visitante: 'ONC' }));
    // Tatu e Arara acabaram de se enfrentar: não repetem.
    expect(a.some((x) => [x.mandante, x.visitante].sort().join() === 'ARA,TAT')).toBe(false);
    expect(a.map((x) => x.hora)).toEqual([11, 12, 13]);
    // A mesma semente dá os mesmos pares.
    expect(montarAmistosos({ livres: ['ONC', 'LEA', 'TAT', 'ARA', 'SAG', 'BOT'], ultimo: new Map([['TAT', 'ARA'], ['ARA', 'TAT']]), ordem: ['LEA', 'ARA', 'ONC', 'TAT', 'SAG', 'BOT'], horas: [11, 12, 13], seed: 7 })).toEqual(a);
  });

  it('faltando horário, dois por horário; sobrando, um por horário', () => {
    const quatro = montarAmistosos({ livres: ['TAT', 'CAP', 'SAG', 'PRE', 'TUC', 'ARA', 'TAM', 'JAC'], ultimo: new Map(), ordem: [], horas: [15, 16], seed: 1 });
    expect(quatro.map((x) => x.hora)).toEqual([15, 15, 16, 16]);
    const um = montarAmistosos({ livres: ['TAT', 'CAP'], ultimo: new Map(), ordem: [], horas: [11, 12, 17, 18], seed: 1 });
    expect(um).toHaveLength(1);
    expect(montarAmistosos({ livres: ['TAT'], ultimo: new Map(), ordem: [], horas: [11], seed: 1 })).toEqual([]);
  });
});

describe('Rodízio dos Amistosos (ADR-0138)', () => {
  const livres: TimeId[] = ['TUC', 'ARA', 'TAT', 'CAP', 'SAG', 'PRE', 'BOT', 'LEA'];
  it('Clássico que já se enfrentou na Temporada (Copa, Liga ou Amistoso) não tem prioridade', () => {
    const encontros = { total: new Map([[chaveDoPar('PRE', 'SAG'), 1]]), amistosos: new Map<string, number>() };
    const a = montarAmistosos({ livres, ultimo: new Map(), ordem: [], horas: [11, 12, 13, 14], seed: 5, encontros });
    expect(a.some((x) => chaveDoPar(x.mandante, x.visitante) === chaveDoPar('PRE', 'SAG'))).toBe(false);
    // Inédito na Temporada: o Clássico vem primeiro.
    const b = montarAmistosos({ livres, ultimo: new Map(), ordem: [], horas: [11, 12, 13, 14], seed: 5, encontros: { total: new Map(), amistosos: new Map() } });
    expect(b.some((x) => chaveDoPar(x.mandante, x.visitante) === chaveDoPar('PRE', 'SAG'))).toBe(true);
  });

  it('Clássico que já foi Amistoso na Temporada não repete; quem menos se enfrentou joga junto', () => {
    const encontros = { total: new Map([[chaveDoPar('TUC', 'ARA'), 1]]), amistosos: new Map([[chaveDoPar('TUC', 'ARA'), 1]]) };
    const a = montarAmistosos({ livres, ultimo: new Map(), ordem: [], horas: [11, 12, 13, 14], seed: 5, encontros });
    expect(a).toHaveLength(4);
    expect(a.some((x) => chaveDoPar(x.mandante, x.visitante) === chaveDoPar('TUC', 'ARA'))).toBe(false);
  });

  it('dia após dia, ninguém repete adversário enquanto houver par inédito', () => {
    const total = new Map<string, number>();
    const amistosos = new Map<string, number>();
    const ultimo = new Map<TimeId, TimeId>();
    for (let dia = 0; dia < 4; dia++) {
      const a = montarAmistosos({ livres, ultimo, ordem: [], horas: [11, 12, 13, 14], seed: 100 + dia, encontros: { total, amistosos } });
      for (const x of a) {
        const k = chaveDoPar(x.mandante, x.visitante);
        expect(amistosos.get(k) ?? 0).toBe(0);
        amistosos.set(k, 1);
        total.set(k, 1);
        ultimo.set(x.mandante, x.visitante);
        ultimo.set(x.visitante, x.mandante);
      }
    }
  });
});

describe('Amistosos nos dias da Copa (ADR-0129)', () => {
  it('dia das Quartas: quem caiu nas Oitavas joga às 15h e 16h; não entra na Copa, na Tabela nem no Craque', async () => {
    for (const [i, t] of [...TIMES_FUNDADORES, ...TIMES_NOVOS].entries()) {
      await processarComentario(banco, { igCommentId: `c${i}`, igMediaId: 'm', igUserId: `u${i}`, username: `u${i}`, texto: `ENTRO ${t} ATA`, comentadoEm: new Date('2026-11-20T12:00:00Z') }, { rodadaEmVotacao: null });
    }
    const t = await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    const oitavas = (await jogos(t)).filter((j) => j.etapa === 'OITAVAS');
    expect(oitavas.every((j) => !j.amistoso)).toBe(true);
    // Dia 1 (Oitavas): os 16 jogam, ninguém fica livre.
    expect(await criarAmistososDoDia(banco, oitavas[0]!.rodada_id)).toBe(0);
    for (const [k, j] of oitavas.entries()) await rodarPartida(banco, j.id, { seed: 100 + k });
    const fora = new Set(await Promise.all(oitavas.map((j) => perdedor(j.id))));
    expect(await avancarCopa(banco, t)).toBe('QUARTAS_CRIADAS');

    expect(await criarAmistososPendentes(banco, new Date('2026-11-30T22:00:00Z'))).toBe(4);
    // Idempotente: o dia que já tem Amistosos não ganha outros.
    expect(await criarAmistososPendentes(banco, new Date('2026-11-30T22:00:00Z'))).toBe(0);
    const dia2 = (await jogos(t)).filter((j) => j.amistoso);
    expect(dia2.map((j) => j.hora)).toEqual([15, 15, 16, 16]);
    expect(new Set(dia2.flatMap((j) => [j.mandante, j.visitante]))).toEqual(fora);

    // O Amistoso roda como qualquer Partida; a Copa segue sem olhar para ele.
    for (const [k, j] of dia2.entries()) await rodarPartida(banco, j.id, { seed: 300 + k });
    const quartas = (await jogos(t)).filter((j) => j.etapa === 'QUARTAS');
    for (const [k, j] of quartas.entries()) await rodarPartida(banco, j.id, { seed: 200 + k });
    expect(await avancarCopa(banco, t)).toBe('SEMIFINAIS_CRIADAS');
    // As Semifinais (17h e 18h) não ganham Amistoso no mesmo dia.
    expect(await criarAmistososPendentes(banco, new Date('2026-12-01T15:00:00Z'))).toBe(0);
    expect((await tabela(banco, t, 'A')).every((l) => l.jogos === 0)).toBe(true);

    // Moedas pela metade: gol 2 e assistência 1 no Amistoso.
    const lancamentos = (
      await banco.query<{ tipo: string; valor: number; descricao: string }>(
        `SELECT tipo, valor, descricao FROM lancamento_moedas WHERE referencia = ANY($1) AND tipo IN ('GOL', 'ASSISTENCIA')`,
        [dia2.map((j) => `p${j.id}`)],
      )
    ).rows;
    for (const l of lancamentos) {
      expect(l.descricao).toContain('no Amistoso');
      if (l.tipo === 'GOL') expect(l.valor % MOEDAS.GOL_NO_AMISTOSO).toBe(0);
    }

    // Cartão fica no Amistoso: ninguém chega suspenso nele.
    for (const j of dia2) expect((await suspensos(banco, j.mandante, j.id)).size).toBe(0);

    // O Resumo do dia: cartela própria e fora dos Candidatos a Craque.
    await fecharRodada(banco, dia2[0]!.rodada_id);
    const resumo = await dadosDoResumo(banco, dia2[0]!.rodada_id);
    expect(resumo.amistosos).toHaveLength(4);
    expect(resumo.placares.some((p) => fora.has(p.mandante) && fora.has(p.visitante))).toBe(false);
    const doAmistoso = new Set(
      (await banco.query<{ id: string }>(`SELECT e.jogador_id::text AS id FROM escalacao e JOIN partida p ON p.id = e.partida_id WHERE p.amistoso AND e.jogador_id IS NOT NULL`)).rows.map((r) => r.id),
    );
    const candidatos = (await banco.query<{ id: string }>(`SELECT jogador_id::text AS id FROM candidato WHERE rodada_id = $1`, [dia2[0]!.rodada_id])).rows;
    expect(candidatos.length).toBeGreaterThan(0);
    expect(candidatos.some((c) => doAmistoso.has(c.id))).toBe(false);
  });

  it('não cria Amistoso em horário que já passou ou sem 1 hora de antecedência', async () => {
    const t = await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    const oitavas = (await jogos(t)).filter((j) => j.etapa === 'OITAVAS');
    for (const [k, j] of oitavas.entries()) await rodarPartida(banco, j.id, { seed: 100 + k });
    await avancarCopa(banco, t);
    // Dia 2, 14h30 de Brasília: só o das 16h ainda dá tempo.
    const rodada = (await jogos(t)).find((j) => j.etapa === 'QUARTAS')!.rodada_id;
    const dia = (await banco.query<{ d: string }>(`SELECT to_char(data, 'YYYY-MM-DD') AS d FROM rodada WHERE id = $1`, [rodada])).rows[0]!.d;
    expect(await criarAmistososDoDia(banco, rodada, new Date(`${dia}T17:30:00Z`))).toBe(4);
    expect((await jogos(t)).filter((j) => j.amistoso).map((j) => j.hora)).toEqual([16, 16, 16, 16]);
    // Stories do dia (ADR-0126, adendo): os Amistosos vão na mesma lista, marcados, e não há arte separada.
    const stories = await storiesDoDia(banco, dia);
    expect(stories.find((x) => x.arquivo === '1-amistosos-de-hoje.jpg')).toBeUndefined();
    const lista = stories.find((x) => x.arquivo === '1-jogos-de-hoje.jpg');
    const marcados = lista && lista.tipo === 'JOGOS_DE_HOJE' ? lista.jogos.filter((j) => j.amistoso) : [];
    expect(marcados.map((j) => j.fase)).toEqual(['Amistoso', 'Amistoso', 'Amistoso', 'Amistoso']);
  });

  it('refazer os Amistosos do dia (ADR-0138): simulação não grava; com gravar apaga e cria de novo; depois do Corte, recusa', async () => {
    const t = await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 4, series });
    const oitavas = (await jogos(t)).filter((j) => j.etapa === 'OITAVAS');
    for (const [k, j] of oitavas.entries()) await rodarPartida(banco, j.id, { seed: 100 + k });
    await avancarCopa(banco, t);
    await criarAmistososPendentes(banco, new Date('2026-11-30T22:00:00Z'));
    const rodada = (await jogos(t)).find((j) => j.amistoso)!.rodada_id;
    const dia = (await banco.query<{ d: string }>(`SELECT to_char(data, 'YYYY-MM-DD') AS d FROM rodada WHERE id = $1`, [rodada])).rows[0]!.d;
    const ids = (await jogos(t)).filter((j) => j.amistoso).map((j) => j.id);
    await banco.query(`INSERT INTO presenca (partida_id, jogador_id, confirmado_em) SELECT $1, id, now() FROM jogador LIMIT 1`, [ids[0]]).catch(() => undefined);

    const sim = await refazerAmistososDoDia(banco, dia, new Date(`${dia}T12:00:00Z`), { gravar: false });
    expect(sim.recusa).toBeUndefined();
    expect(sim.depois).toHaveLength(4);
    expect((await jogos(t)).filter((j) => j.amistoso).map((j) => j.id)).toEqual(ids);

    const feito = await refazerAmistososDoDia(banco, dia, new Date(`${dia}T12:00:00Z`), { gravar: true });
    expect(feito.depois).toHaveLength(4);
    const novos = (await jogos(t)).filter((j) => j.amistoso);
    expect(novos.map((j) => j.hora)).toEqual([15, 15, 16, 16]);
    expect(novos.some((j) => ids.includes(j.id))).toBe(false);

    const tarde = await refazerAmistososDoDia(banco, dia, new Date(`${dia}T17:40:00Z`), { gravar: true });
    expect(tarde.recusa).toContain('Corte');
  });
});
