import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { historicoDoJogador } from '../src/historicoDoJogador.js';
import { atividadeDaLiga } from '../src/atividadeDaLiga.js';
import { AgendaNaMemoria } from '../src/nuvem.js';
import { rodarPartida } from '../src/partida.js';
import { aprovarTecnico, proporTroca, resolverPrazos } from '../src/tecnico.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let n = 0;
const PRE = new Date('2026-11-28T12:00:00Z');
const comentar = (user: string, texto: string) =>
  processarComentario(
    banco,
    { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: `ig-${user}`, username: user, texto, comentadoEm: PRE },
    { rodadaEmVotacao: null, comVinculo: new Set(), responder: async () => undefined },
  );
const idDe = async (user: string) => (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador_todos WHERE username = $1`, [user])).rows[0]!.id;

beforeEach(async () => {
  banco = await bancoDeTeste();
  await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
});
afterEach(async () => {
  await banco.fechar();
});

describe('historico-do-jogador', () => {
  it('mostra a Troca casada com quem propôs, as respostas dos Times e a Transferência que ela gerou', async () => {
    for (let k = 0; k < 4; k++) await comentar(`onc${k}`, 'ENTRO Onça atacante');
    for (let k = 0; k < 4; k++) await comentar(`tat${k}`, 'ENTRO Tatu atacante');
    const onc = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const tat = await aprovarTecnico(banco, { username: 'dona.cida', time: 'TAT', agora: PRE, naJanela: true });
    const v = new Set([onc.jogadorId, tat.jogadorId]);
    expect(await proporTroca(banco, { autorId: onc.jogadorId, jogadorA: await idDe('onc0'), jogadorB: await idDe('tat0'), agora: PRE, comVinculo: v, trocaUsada: async () => false })).toMatchObject({ ok: true });
    await resolverPrazos(banco, new Date('2026-11-29T13:00:00Z'));
    const texto = (await historicoDoJogador(banco, '@TAT0')).join('\n');
    expect(texto).toMatch(/Trocas casadas \(1\)/);
    expect(texto).toMatch(/FEITA: @onc0 \(ONC\) ⇄ @tat0 \(TAT\), ATA; proposta por @seu\.tonho/);
    expect(texto).toMatch(/TAT em silêncio/);
    expect(texto).toMatch(/Transferências \(1\):\n {2}.* TAT ATA → ONC ATA/);
  });

  it('mostra o OVR e as Habilidades Partida a Partida e avisa quando o OVR de hoje não é o do último jogo', async () => {
    for (const pos of ['goleiro', 'zagueiro', 'meia', 'atacante']) await comentar(`onc.${pos}`, `ENTRO Onça ${pos}`);
    const partida = (
      await banco.query<{ id: number }>(`SELECT id FROM partida WHERE (mandante_id = 'ONC' OR visitante_id = 'ONC') AND NOT amistoso ORDER BY apito_inicial LIMIT 1`)
    ).rows[0]!.id;
    await rodarPartida(banco, partida, { seed: 7 });
    const e = (await banco.query<{ ovr_antes: number; ovr_depois: number }>(`SELECT e.ovr_antes, e.ovr_depois FROM escalacao e JOIN jogador_todos j ON j.id = e.jogador_id WHERE j.username = 'onc.atacante'`)).rows[0]!;
    let texto = (await historicoDoJogador(banco, 'onc.atacante')).join('\n');
    expect(texto).toMatch(/Partidas \(1 jogadas\):/);
    expect(texto).toMatch(/T3 R\d+ \d{4}-\d\d-\d\d/);
    expect(texto).toContain(`OVR ${e.ovr_antes} → ${e.ovr_depois}`);
    expect(texto).toMatch(/OVR \d+ → \d+ · (Habilidades sem mudança|(FIN|PAS|DRI|DEF|GOL) [+-])/);
    expect(texto).not.toMatch(/ATENÇÃO/);

    await banco.query(`UPDATE jogador_todos SET ovr = ovr - 5 WHERE username = 'onc.atacante'`);
    texto = (await historicoDoJogador(banco, 'onc.atacante')).join('\n');
    expect(texto).toContain(`ATENÇÃO: OVR de hoje (${e.ovr_depois - 5}) diferente do que saiu do último jogo (${e.ovr_depois})`);

    // Reserva que não entrou não tem desempenho: aparece no Banco, não como Partida pendente.
    await banco.query(`UPDATE escalacao e SET reserva = true, entrou = false, ovr_depois = NULL FROM jogador_todos j WHERE j.id = e.jogador_id AND j.username = 'onc.atacante'`);
    texto = (await historicoDoJogador(banco, 'onc.atacante')).join('\n');
    expect(texto).toMatch(/Partidas \(0 jogadas\):\n {2}T3 R\d+ .*: no Banco, não entrou/);
  });

  it('mostra a Atividade: só o que a pessoa fez, a última ação e o Vínculo', async () => {
    await comentar('onc.meia', 'ENTRO Onça meia');
    await comentar('onc.outra', 'ENTRO Onça zagueiro');
    const id = await idDe('onc.meia');
    let texto = (await historicoDoJogador(banco, 'onc.meia')).join('\n');
    expect(texto).toMatch(/Comentários lidos: 1 \(última em 2026-11-28 12:00 UTC\)/);
    expect(texto).toContain('Presenças confirmadas: 0\n');
    expect(texto).toContain('Vínculo: não consultado');
    expect(texto).toMatch(/ÚLTIMA AÇÃO: 2026-11-28 12:00 UTC \(Comentários lidos\)/);

    const partida = (await banco.query<{ id: number }>(`SELECT id FROM partida LIMIT 1`)).rows[0]!.id;
    await banco.query(`INSERT INTO presenca (partida_id, jogador_id, confirmado_em) VALUES ($1, $2, '2026-11-29T10:00:00Z'), ($1, $3, '2026-11-29T20:00:00Z')`, [partida, id, await idDe('onc.outra')]);
    // Moedas recebidas não são ação da pessoa.
    await banco.query(`INSERT INTO lancamento_moedas (jogador_id, tipo, referencia, valor, descricao, criado_em) VALUES ($1, 'SALARIO', 'r1', 10, 'Salário do dia', '2026-12-01T10:00:00Z')`, [id]);
    const agenda = new AgendaNaMemoria();
    await agenda.gravar('vinculo/sessao/a', { jogadorId: id, username: 'onc.meia', vinculadoEm: '2026-11-28T13:00:00Z' });
    await agenda.gravar('vinculo/sessao/b', { jogadorId: '999', username: 'x', vinculadoEm: '2026-11-30T13:00:00Z' });
    const antes = await agenda.listar('');
    texto = (await historicoDoJogador(banco, 'onc.meia', agenda)).join('\n');
    expect(texto).toContain('Compras: 0\n');
    expect(texto).toContain('Vínculo: 1 navegador(es), o mais novo em 2026-11-28 13:00 UTC');
    expect(texto).toMatch(/ÚLTIMA AÇÃO: 2026-11-29 10:00 UTC \(Presenças confirmadas\)/);
    expect(await agenda.listar('')).toEqual(antes); // só leitura
  });

  it('Atividade da Liga: os mais parados primeiro e as Posições em falta', async () => {
    for (const u of ['zz.ativo', 'aa.parado']) await comentar(u, 'ENTRO Onça zagueiro');
    const partida = (await banco.query<{ id: number }>(`SELECT id FROM partida LIMIT 1`)).rows[0]!.id;
    await banco.query(`INSERT INTO presenca (partida_id, jogador_id, confirmado_em) VALUES ($1, $2, '2026-11-30T12:00:00Z')`, [partida, await idDe('zz.ativo')]);
    const agenda = new AgendaNaMemoria();
    await agenda.gravar('vinculo/sessao/a', { jogadorId: await idDe('zz.ativo') });
    const l = await atividadeDaLiga(banco, agenda, new Date('2026-12-08T12:00:00Z'));
    expect(l[2]).toMatch(/^10 \| 1 \| @aa\.parado \| ONC ZAG \d+ \| .* \| não$/);
    expect(l[3]).toMatch(/^8 \| 2 \| @zz\.ativo \| ONC ZAG \d+ \| .* \| sim$/);
    expect(l.find((x) => x.startsWith('  ONC'))).toMatch(/ZAG 2\/2 .*FALTA 1 GOL/);
  });

  it('avisa quando o @ não existe', async () => {
    expect(await historicoDoJogador(banco, 'ninguem')).toEqual(['Nenhum Jogador @ninguem.']);
  });
});
