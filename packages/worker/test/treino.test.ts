import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  avaliarToque,
  conferirToques,
  diaDoTreino,
  dificuldade,
  ganhoDoTreino,
  ovrDasHabilidades,
  montarSessao,
  notaDosToques,
  sequenciaDeDias,
  type SessaoDoTreino,
} from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { processarComentario, type Comentario } from '../src/coletar.js';
import { criarTemporada } from '../src/calendario.js';
import { escalarPartida, montarEscalacao } from '../src/escalacao.js';
import { simular } from '../src/partida.js';
import { exportarSite } from '../src/site.js';
import { avisarHoraDoTreino, comecarTreino, concluirTreino, resumoDosTreinos, treinosDoJogador } from '../src/treino.js';
import { bancoDeTeste } from './banco-de-teste.js';

/** Tempo que cai no meio da barra (Perfeito) ou numa ponta (Erro), no toque `i`. */
const perfeito = (s: SessaoDoTreino, i: number) => s.travessiaMs[i]! / 2;
const bom = (s: SessaoDoTreino, i: number) => s.travessiaMs[i]! * (0.5 + s.zona);
const erro = (s: SessaoDoTreino, i: number) => s.travessiaMs[i]! * 0.97;

describe('Treino jogável: regras puras (ADR-0159)', () => {
  it('a sessão sai igual da mesma semente', () => {
    expect(montarSessao('FIN', 68, 42)).toEqual(montarSessao('FIN', 68, 42));
    expect(montarSessao('FIN', 68, 42).travessiaMs).not.toEqual(montarSessao('FIN', 68, 43).travessiaMs);
    expect(montarSessao('FIN', 68, 42).travessiaMs).toHaveLength(6);
  });

  it('a dificuldade sobe com a Habilidade', () => {
    expect(dificuldade(80).zona).toBeLessThan(dificuldade(68).zona);
    expect(dificuldade(80).travessiaMs).toBeLessThan(dificuldade(68).travessiaMs);
    expect(dificuldade(20).zona).toBe(0.16);
    expect(dificuldade(99).zona).toBe(0.06);
  });

  it('o toque vale pela posição do marcador, e é Erro se rápido ou lento demais', () => {
    const s = montarSessao('FIN', 68, 7);
    expect(avaliarToque(s, 0, perfeito(s, 0))).toBe('PERFEITO');
    // Na volta, o meio da barra também é Perfeito.
    expect(avaliarToque(s, 0, s.travessiaMs[0]! * 1.5)).toBe('PERFEITO');
    expect(avaliarToque(s, 0, bom(s, 0))).toBe('BOM');
    expect(avaliarToque(s, 0, erro(s, 0))).toBe('ERRO');
    expect(avaliarToque(s, 0, 100)).toBe('ERRO');
    expect(avaliarToque(s, 0, s.travessiaMs[0]! * 6.5)).toBe('ERRO');
  });

  it('Ouro só com todos Perfeitos; Prata a partir de 60%; Bronze a partir de 35%', () => {
    expect(notaDosToques(Array(6).fill('PERFEITO'))).toBe('OURO');
    expect(notaDosToques([...Array(5).fill('PERFEITO'), 'BOM'])).toBe('PRATA');
    expect(notaDosToques(['PERFEITO', 'BOM', 'PERFEITO', 'ERRO', 'BOM', 'PERFEITO'])).toBe('PRATA');
    expect(notaDosToques(['PERFEITO', 'BOM', 'BOM', 'BOM', 'ERRO', 'ERRO'])).toBe('BRONZE');
    expect(notaDosToques(['PERFEITO', 'BOM', 'BOM', 'ERRO', 'ERRO', 'ERRO'])).toBe('COMPLETOU');
    expect(notaDosToques(['BOM', 'BOM', 'ERRO', 'ERRO', 'ERRO', 'ERRO'])).toBe('COMPLETOU');
  });

  it('o ganho é até 1 ponto, encolhe acima de 70 e nunca passa de 99', () => {
    expect(ganhoDoTreino('OURO', 68)).toBe(1);
    expect(ganhoDoTreino('PRATA', 68)).toBe(0.8);
    expect(ganhoDoTreino('COMPLETOU', 50)).toBe(0.4);
    expect(ganhoDoTreino('OURO', 80)).toBe(0.7);
    expect(ganhoDoTreino('OURO', 98.9)).toBe(0.1);
    expect(ganhoDoTreino('OURO', 99)).toBe(0);
  });

  it('toques que terminam antes do relógio do servidor não valem', () => {
    const s = montarSessao('FIN', 68, 3);
    const tempos = s.travessiaMs.map((p) => p / 2);
    const soma = tempos.reduce((a, b) => a + b, 0);
    expect(conferirToques(s, tempos, soma + 500)).toBeNull();
    expect(conferirToques(s, tempos, soma - 2000)).toBe('RAPIDO_DEMAIS');
    expect(conferirToques(s, tempos.slice(1), soma)).toBe('QUANTIDADE');
  });

  it('o dia vira à meia-noite de Brasília e a sequência conta dias seguidos', () => {
    expect(diaDoTreino(new Date('2027-01-10T02:59:00Z'))).toBe('2027-01-09');
    expect(diaDoTreino(new Date('2027-01-10T03:00:00Z'))).toBe('2027-01-10');
    expect(sequenciaDeDias(['2027-01-08', '2027-01-09', '2027-01-10'], '2027-01-10')).toBe(3);
    // Hoje ainda sem Treino não quebra a de ontem.
    expect(sequenciaDeDias(['2027-01-08', '2027-01-09'], '2027-01-10')).toBe(2);
    expect(sequenciaDeDias(['2027-01-07', '2027-01-09'], '2027-01-09')).toBe(1);
  });

  it('o dia em que o Treino ficou fora do ar não quebra a sequência nem soma (ADR-0235)', () => {
    expect(sequenciaDeDias(['2026-12-28', '2026-12-29', '2026-12-31'], '2026-12-31')).toBe(3);
    expect(sequenciaDeDias(['2026-12-28', '2026-12-29'], '2026-12-31')).toBe(2);
    expect(sequenciaDeDias(['2026-12-29', '2026-12-30', '2026-12-31'], '2026-12-31')).toBe(3);
    expect(sequenciaDeDias(['2026-12-28', '2026-12-31'], '2026-12-31')).toBe(1);
    // Ouro: quem treinou no dia 30 abaixo de Ouro quebrou a sequência normalmente.
    const todos = ['2026-12-29', '2026-12-30', '2026-12-31'];
    expect(sequenciaDeDias(['2026-12-29', '2026-12-31'], '2026-12-31', todos)).toBe(1);
  });
});

let banco: Banco;
const comentario = (texto: string): Comentario => ({
  igCommentId: 'c1',
  igMediaId: 'reels-1',
  igUserId: 'u1',
  username: 'bruninho',
  texto,
  comentadoEm: new Date(Date.UTC(2026, 10, 6, 12, 0, 0)),
});
const jogadorId = async () => (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE username = 'bruninho'`)).rows[0]!.id;
const habilidade = async (id: string, h: string) =>
  Number((await banco.query<{ v: string }>(`SELECT habilidades->>$2 AS v FROM jogador WHERE id = $1`, [id, h])).rows[0]!.v);

beforeEach(async () => {
  banco = await bancoDeTeste();
  expect(await processarComentario(banco, comentario('ENTRO ONCA ATA'), { rodadaEmVotacao: null })).toBe('INSCRITO');
});
afterEach(async () => {
  await banco.fechar();
});

const agora = new Date('2027-01-10T15:00:00Z');
const depois = (ms: number) => new Date(agora.getTime() + ms);

describe('Treino jogável no banco (ADR-0159)', () => {
  it('só abre a partir da Pré-temporada da T4', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (3, '2026-12-01', 'EM_ANDAMENTO')`);
    const id = await jogadorId();
    expect(await comecarTreino(banco, id, 'FIN', agora)).toEqual({ ok: false, mensagem: 'O Treino abre na Pré-temporada da T4.' });
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2027-01-15', 'PRE_TEMPORADA')`);
    expect((await comecarTreino(banco, id, 'FIN', agora)).ok).toBe(true);
  });

  it('segue aberto entre o fim de uma Temporada e a criação da próxima (ADR-0235)', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2026-12-15', 'ENCERRADA')`);
    const id = await jogadorId();
    const c = await comecarTreino(banco, id, 'FIN', agora, 11);
    if (!c.ok) throw new Error(c.mensagem);
    const fim = await concluirTreino(banco, id, c.sessaoId, c.sessao.travessiaMs.map((_, i) => perfeito(c.sessao, i)), depois(20_000));
    expect(fim).toMatchObject({ ok: true, vale: true, nota: 'OURO' });
  });

  it('a primeira sessão concluída do dia sobe a Habilidade; as outras são só prática', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2027-01-15', 'PRE_TEMPORADA')`);
    const id = await jogadorId();
    const c = await comecarTreino(banco, id, 'FIN', agora, 11);
    if (!c.ok) throw new Error(c.mensagem);
    expect(c.vale).toBe(true);
    const antes = c.valor;
    const tempos = c.sessao.travessiaMs.map((_, i) => perfeito(c.sessao, i));
    const fim = await concluirTreino(banco, id, c.sessaoId, tempos, depois(20_000));
    if (!fim.ok) throw new Error(fim.mensagem);
    expect(fim.nota).toBe('OURO');
    expect(fim.vale).toBe(true);
    expect(fim.ganho).toBe(ganhoDoTreino('OURO', antes));
    expect(await habilidade(id, 'FIN')).toBeCloseTo(antes + fim.ganho, 5);
    expect(fim.sequencia).toBe(1);

    // Segunda sessão no mesmo dia: não vale.
    const c2 = await comecarTreino(banco, id, 'FIN', depois(60_000), 12);
    if (!c2.ok) throw new Error(c2.mensagem);
    expect(c2.vale).toBe(false);
    const fim2 = await concluirTreino(banco, id, c2.sessaoId, c2.sessao.travessiaMs.map((_, i) => perfeito(c2.sessao, i)), depois(90_000));
    if (!fim2.ok) throw new Error(fim2.mensagem);
    expect(fim2).toMatchObject({ vale: false, ganho: 0 });
    expect(await habilidade(id, 'FIN')).toBeCloseTo(antes + fim.ganho, 5);

    // No dia seguinte, vale de novo.
    const amanha = new Date('2027-01-11T12:00:00Z');
    const c3 = await comecarTreino(banco, id, 'VEL', amanha, 13);
    if (!c3.ok) throw new Error(c3.mensagem);
    expect(c3.vale).toBe(true);
  });

  it('7 dias seguidos com Ouro dão a Conquista com 30 Moedas e o Bônus de Ouro, que cai num treino abaixo de Ouro', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2027-01-15', 'PRE_TEMPORADA')`);
    const id = await jogadorId();
    // Dias 0 a 8 com Ouro, dia 9 sem acertar nada, dia 10 com Ouro de novo.
    for (let k = 0; k < 11; k++) {
      const dia = new Date(Date.UTC(2027, 0, 10 + k, 15));
      const c = await comecarTreino(banco, id, 'PAS', dia, 100 + k);
      if (!c.ok) throw new Error(c.mensagem);
      const fim = await concluirTreino(banco, id, c.sessaoId, c.sessao.travessiaMs.map((_, i) => (k === 9 ? 160 : perfeito(c.sessao, i))), new Date(dia.getTime() + 20_000));
      if (!fim.ok) throw new Error(fim.mensagem);
      const tem = (await banco.query(`SELECT pagou FROM conquista WHERE jogador_id = $1 AND codigo = 'TREINO_DE_OURO'`, [id])).rows as { pagou: boolean }[];
      expect(tem).toEqual(k < 6 ? [] : [{ pagou: true }]);
      expect(fim.bonus).toBe(k === 7 || k === 8);
      expect(fim.ganho).toBe(ganhoDoTreino(fim.nota, fim.antes, fim.bonus));
    }
    const pagos = (await banco.query(`SELECT valor FROM lancamento_moedas WHERE jogador_id = $1 AND referencia = 'TREINO_DE_OURO'`, [id])).rows;
    expect(pagos).toEqual([{ valor: 30 }]);
  });

  it('pode treinar qualquer Habilidade, inclusive as da T4 e fora da Posição', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2027-01-15', 'PRE_TEMPORADA')`);
    const id = await jogadorId();
    for (const h of ['GOL', 'CRU', 'MAR']) expect((await comecarTreino(banco, id, h, agora)).ok).toBe(true);
    expect(await comecarTreino(banco, id, 'XYZ', agora)).toEqual({ ok: false, mensagem: 'Habilidade desconhecida.' });
  });

  it('recusa toques rápidos demais, sessão expirada e sessão de outro Jogador', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2027-01-15', 'PRE_TEMPORADA')`);
    const id = await jogadorId();
    const c = await comecarTreino(banco, id, 'FIN', agora, 21);
    if (!c.ok) throw new Error(c.mensagem);
    const tempos = c.sessao.travessiaMs.map((_, i) => perfeito(c.sessao, i));
    expect(await concluirTreino(banco, id, c.sessaoId, tempos, depois(500))).toEqual({ ok: false, mensagem: 'Toques rápidos demais para valer.' });
    expect(await concluirTreino(banco, '999999', c.sessaoId, tempos, depois(20_000))).toEqual({ ok: false, mensagem: 'Sessão de Treino não encontrada.' });
    expect(await concluirTreino(banco, id, c.sessaoId, tempos, depois(11 * 60_000))).toEqual({ ok: false, mensagem: 'A sessão expirou. Comece outro Treino.' });
  });

  it('a Nota sai dos tempos, não do que o celular disser', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2027-01-15', 'PRE_TEMPORADA')`);
    const id = await jogadorId();
    const c = await comecarTreino(banco, id, 'FIN', agora, 31);
    if (!c.ok) throw new Error(c.mensagem);
    const s = c.sessao;
    const tempos = [perfeito(s, 0), bom(s, 1), perfeito(s, 2), erro(s, 3), bom(s, 4), perfeito(s, 5)];
    const fim = await concluirTreino(banco, id, c.sessaoId, tempos, depois(30_000));
    if (!fim.ok) throw new Error(fim.mensagem);
    expect(fim.toques).toEqual(['PERFEITO', 'BOM', 'PERFEITO', 'ERRO', 'BOM', 'PERFEITO']);
    expect(fim.nota).toBe('PRATA');
    const carreira = await treinosDoJogador(banco, id, depois(30_000));
    expect(carreira).toMatchObject({ sequencia: 1, sequenciaDeOuro: 0, treinouHoje: true });
    expect(carreira.sessoes[0]).toMatchObject({ dia: '2027-01-10', habilidade: 'FIN', nota: 'PRATA' });
  });
});

describe('Foco de Treino só até a T3 (ADR-0159)', () => {
  const regras = { suspensos: new Set<string>(), confirmados: new Set<string>() };
  const focoNaEscalacao = async (numero: number) => {
    const temporadaId = (await banco.query<{ id: number }>(`INSERT INTO temporada (numero, inicio, status) VALUES ($1, '2027-01-01', 'EM_ANDAMENTO') RETURNING id`, [numero])).rows[0]!.id;
    const m = await montarEscalacao(banco, { time: 'ONC', temporadaId, corte: new Date('2027-02-01T00:00:00Z'), t2: regras });
    const id = await jogadorId();
    return m.escalacao.jogadores.find((j) => j.jogadorId === id)?.treino ?? null;
  };

  it('na T3 o foco vai para a Escalação; na T4 não', async () => {
    await banco.query(`UPDATE jogador SET treino = 'FIN' WHERE username = 'bruninho'`);
    expect(await focoNaEscalacao(3)).toBe('FIN');
    await banco.query(`DELETE FROM temporada`);
    expect(await focoNaEscalacao(4)).toBeNull();
  });
});

describe('Hora do Treino e Carreira (ADR-0159)', () => {
  const pendentes = async () => (await banco.query<{ n: string }>(`SELECT count(*) AS n FROM aviso_pessoal WHERE tipo = 'TREINO'`)).rows[0]!.n;

  it('o Aviso vai só para quem ligou e ainda não treinou, uma vez por dia', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2027-01-15', 'PRE_TEMPORADA')`);
    const id = await jogadorId();
    const as19 = new Date('2027-01-10T22:00:00Z');
    await banco.query(`INSERT INTO aviso_aparelho (endpoint, p256dh, auth, times, jogador_id) VALUES ('https://push.exemplo.com/a', 'B', 'A', '{}', $1)`, [id]);
    expect(await avisarHoraDoTreino(banco, as19)).toBe(0);
    await banco.query(`UPDATE aviso_aparelho SET aviso_treino = true`);
    expect(await avisarHoraDoTreino(banco, as19)).toBe(1);
    expect(await avisarHoraDoTreino(banco, as19)).toBe(0);
    expect(Number(await pendentes())).toBe(1);
    // No dia seguinte, quem já treinou não recebe.
    const amanha = new Date('2027-01-11T22:00:00Z');
    const c = await comecarTreino(banco, id, 'FIN', new Date('2027-01-11T15:00:00Z'), 5);
    if (!c.ok) throw new Error(c.mensagem);
    await concluirTreino(banco, id, c.sessaoId, c.sessao.travessiaMs.map((_, i) => perfeito(c.sessao, i)), new Date('2027-01-11T15:00:30Z'));
    expect(await avisarHoraDoTreino(banco, amanha)).toBe(0);
  });

  it('a Carreira recebe a sequência e os últimos Treinos que valeram', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2027-01-15', 'PRE_TEMPORADA')`);
    const id = await jogadorId();
    for (let k = 0; k < 2; k++) {
      const dia = new Date(Date.UTC(2027, 0, 10 + k, 15));
      const c = await comecarTreino(banco, id, k ? 'VEL' : 'FIN', dia, 50 + k);
      if (!c.ok) throw new Error(c.mensagem);
      await concluirTreino(banco, id, c.sessaoId, c.sessao.travessiaMs.map((_, i) => perfeito(c.sessao, i)), new Date(dia.getTime() + 30_000));
    }
    const r = (await resumoDosTreinos(banco, new Date('2027-01-11T20:00:00Z'))).get(id)!;
    expect(r.sequencia).toBe(2);
    expect(r.ultimos.map((u) => [u.dia, u.habilidade, u.nota])).toEqual([['2027-01-11', 'VEL', 'OURO'], ['2027-01-10', 'FIN', 'OURO']]);
  });
});

describe('Treino com jogo pendente (ADR-0241)', () => {
  const treinar = async (id: string, habilidade: string, em: Date) => {
    const c = await comecarTreino(banco, id, habilidade, em, 11);
    if (!c.ok) throw new Error(c.mensagem);
    const fim = await concluirTreino(banco, id, c.sessaoId, c.sessao.travessiaMs.map((_, i) => perfeito(c.sessao, i)), new Date(em.getTime() + 20_000));
    if (!fim.ok) throw new Error(fim.mensagem);
    return fim;
  };
  const noSite = async (id: string, em: Date) =>
    ((await exportarSite(banco, em)).arquivos.get('jogadores.json') as { id: string; posicao: 'ATA'; ovr: number; habilidades: Record<string, number> }[]).find((j) => j.id === id)!;
  const min = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);

  for (const quando of ['antes', 'depois'] as const) {
    it(`feito ${quando} da simulação, aparece logo no site, sem a evolução da Partida, e não se perde`, async () => {
      const t4 = await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-12', seed: 8 });
      const id = await jogadorId();
      const p = (
        await banco.query<{ id: number; apito_inicial: Date | string }>(
          `SELECT p.id, p.apito_inicial FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND 'ONC' IN (p.mandante_id, p.visitante_id) ORDER BY p.apito_inicial LIMIT 1`,
          [t4],
        )
      ).rows[0]!;
      const apito = new Date(p.apito_inicial);
      // Treino da véspera: já está na Escalação e não pode contar de novo.
      await treinar(id, 'PAS', min(apito, -24 * 60));
      const escalada = await escalarPartida(banco, p.id);
      await banco.query(`UPDATE partida SET escalada_em = $2 WHERE id = $1`, [p.id, min(apito, -30).toISOString()]);
      const antes = await noSite(id, min(apito, -29));

      if (quando === 'depois') await simular(banco, p.id, escalada, { seed: 5 });
      const fim = await treinar(id, 'FIN', min(apito, -20));
      if (quando === 'antes') await simular(banco, p.id, escalada, { seed: 5 });
      expect(fim.ganho).toBeGreaterThan(0);

      const pendente = await noSite(id, min(apito, -10));
      const esperadas = { ...antes.habilidades, FIN: Math.round((antes.habilidades.FIN! + fim.ganho) * 10) / 10 };
      expect(pendente.habilidades).toEqual(esperadas);
      expect(pendente.ovr).toBe(ovrDasHabilidades('ATA', esperadas as never));

      // Depois do jogo: a evolução da Partida mais o Treino.
      const e = (await banco.query<{ h: Record<string, number> }>(`SELECT habilidades_depois AS h FROM escalacao WHERE partida_id = $1 AND jogador_id = $2`, [p.id, id])).rows[0]!;
      const final = await noSite(id, min(apito, 24 * 60));
      expect(final.habilidades.FIN).toBeCloseTo(e.h.FIN! + fim.ganho, 5);
      expect(final.habilidades.PAS).toBe(e.h.PAS);
      expect(final.ovr).toBe(ovrDasHabilidades('ATA', final.habilidades as never));
    });
  }
});
