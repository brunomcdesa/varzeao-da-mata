import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, tetoDoElenco, timesQuePrecisam, type Posicao, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { moverJogador, noTetoDoElenco, processarComentario, transferirJogador } from '../src/coletar.js';
import { convidar, entrarNaFila, resolverPrazos, responderConvite } from '../src/tecnico.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let respostas: string[];
const TODOS = [...TIMES_FUNDADORES, ...TIMES_NOVOS] as TimeId[];
beforeEach(async () => {
  banco = await bancoDeTeste();
  respostas = [];
});
afterEach(async () => {
  await banco.fechar();
});

const quando = new Date('2026-12-28T12:00:00Z');
const abrir = (numero: number) => criarTemporada(banco, { numero, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
let n = 0;
async function por(time: TimeId, posicao: Posicao, quantos = 1): Promise<string> {
  let id = '';
  for (let i = 0; i < quantos; i++) {
    const quem = `gente_${++n}`;
    id = (
      await banco.query<{ id: string }>(
        `INSERT INTO jogador (ig_user_id, username, time_id, posicao, ovr, inscrito_em) VALUES ($1, $1, $2, $3, 65, $4) RETURNING id::text AS id`,
        [quem, time, posicao, quando.toISOString()],
      )
    ).rows[0]!.id;
  }
  return id;
}
async function entrar(texto: string) {
  const quem = `novato_${++n}`;
  await processarComentario(
    banco,
    { igCommentId: `c${n}`, igMediaId: 'm', igUserId: quem, username: quem, texto, comentadoEm: quando },
    { rodadaEmVotacao: null, responder: async (_id, t) => void respostas.push(t) },
  );
  return (await banco.query<{ id: string; time_id: TimeId; posicao: Posicao }>(`SELECT id::text AS id, time_id, posicao FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!;
}
/** Todos com 2 meias e 2 atacantes; a Onça no teto (16 Times), sem goleiro; o Tatu sem volante e menor. */
async function ligaDesigual() {
  for (const t of TODOS) if (t !== 'ONC' && t !== 'TAT') { await por(t, 'MEI', 2); await por(t, 'VOL', 2); }
  await por('TAT', 'MEI', 1);
  await por('JAC', 'ATA', 1);
  await por('ONC', 'MEI', 5);
  await por('ONC', 'VOL', 3);
  await por('ONC', 'ZAG', 4);
}

describe('Teto do Elenco (ADR-0227)', () => {
  it('é a média da Liga mais 4, e sobe quando a Liga cresce', () => {
    expect(tetoDoElenco([24, 22, 16, 7, 8, 7])).toBe(18);
    expect(tetoDoElenco([20, 20])).toBe(24);
  });

  it('recebe primeiro quem não tem ninguém na Posição e, entre eles, o menor Elenco', () => {
    const v = (time: string, elenco: number, naPosicao: number) => ({ time, elenco, naPosicao });
    const ordem = timesQuePrecisam([v('A', 7, 1), v('B', 12, 0), v('C', 9, 0), v('D', 18, 1), v('E', 18, 0), v('F', 5, 4)], 4, 18).map((x) => x.time);
    // D está no teto; F está com a Posição cheia; E só entra porque não tem ninguém nela.
    expect(ordem).toEqual(['C', 'B', 'E', 'A']);
  });

  it('Inscrição: Time no teto manda o novato para o menor Elenco sem ninguém na Posição, em qualquer Série', async () => {
    await abrir(5);
    await ligaDesigual();
    expect(await noTetoDoElenco(banco, 'ONC', 'VOL')).toBe(true);
    const j = await entrar('ENTRO ONC VOLANTE');
    expect(j).toMatchObject({ time_id: 'TAT', posicao: 'VOL' });
    expect(respostas[0]).toContain('já está completo');
  });

  it('Inscrição: no teto, ainda entra na Posição em que o Time não tem ninguém', async () => {
    await abrir(5);
    await ligaDesigual();
    expect(await entrar('ENTRO ONC GOLEIRO')).toMatchObject({ time_id: 'ONC', posicao: 'GOL' });
  });

  it('Inscrição: abaixo do teto, vale o Time pedido', async () => {
    await abrir(5);
    await ligaDesigual();
    expect((await entrar('ENTRO JAC VOLANTE')).time_id).toBe('JAC');
  });

  it('na T4 não há teto (ADR-0171)', async () => {
    await abrir(4);
    await ligaDesigual();
    expect((await entrar('ENTRO ONC VOLANTE')).time_id).toBe('ONC');
  });

  it('Transferência para Time no teto não acontece, não gasta e diz quem precisa; a Troca casada passa', async () => {
    await abrir(5);
    await ligaDesigual();
    const id = await por('JAC', 'VOL');
    const r = await transferirJogador(banco, id, { times: ['ONC'] }, { quando, ref: 'x', semAceite: true });
    expect(r.resultado).toBe('DESTINO_CHEIO');
    expect(r.mensagem).toContain('Não gastou');
    expect(r.mensagem).toMatch(/precisam de volante: Tatu/);
    expect((await banco.query(`SELECT 1 FROM transferencia`)).rows).toHaveLength(0);
    expect((await transferirJogador(banco, id, { times: ['ONC'] }, { quando, ref: 'x', semAceite: true, ignorarLimite: true })).resultado).toBe('TRANSFERIDO');
  });

  it('mudar de Posição no próprio Time e a mudança do dono ignoram o teto', async () => {
    await abrir(5);
    await ligaDesigual();
    const daOnca = (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE time_id = 'ONC' AND posicao = 'ZAG' LIMIT 1`)).rows[0]!.id;
    expect((await transferirJogador(banco, daOnca, { times: ['ONC'], posicao: 'VOL' }, { quando, ref: 'y' })).resultado).toBe('TRANSFERIDO');
    await por('JAC', 'MEI');
    expect((await moverJogador(banco, `gente_${n}`, 'ONC')).para).toBe('ONC');
  });

  it('a Fila de um Time no teto espera, com o lugar guardado', async () => {
    const temporadaId = await abrir(5);
    await ligaDesigual();
    await entrarNaFila(banco, { time: 'ONC', posicao: 'VOL', jogadorId: null, igUserId: 'fila1', username: 'fila1', ref: 'f', agora: quando, temporadaId });
    await resolverPrazos(banco, quando);
    expect((await banco.query<{ status: string }>(`SELECT status FROM fila_espera`)).rows[0]!.status).toBe('ESPERANDO');
  });

  it('Convite: no teto nem nasce; se o Time chega ao teto depois, a resposta diz que o Elenco está completo', async () => {
    await abrir(5);
    await ligaDesigual();
    const autor = (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE time_id = 'ONC' LIMIT 1`)).rows[0]!.id;
    await banco.query(`INSERT INTO tecnico (jogador_id, time_id, status, pedido_em, aprovado_em, decidiu_em) VALUES ($1, 'ONC', 'ATIVO', $2, $2, $2)`, [autor, quando.toISOString()]);
    const alvo = await por('JAC', 'VOL');
    const comVinculo = new Set([autor, alvo]);
    const r = await convidar(banco, { autorId: autor, jogadorId: alvo, agora: quando, comVinculo });
    expect(r.ok).toBe(false);
    expect(r.mensagem).toContain('Elenco do seu Time já está completo');
    const c = (
      await banco.query<{ id: number }>(
        `INSERT INTO convite (time_id, autor_id, jogador_id, posicao, criado_em, expira_em) VALUES ('ONC', $1, $2, 'VOL', $3, $4) RETURNING id`,
        [autor, alvo, quando.toISOString(), new Date(quando.getTime() + 86400_000).toISOString()],
      )
    ).rows[0]!.id;
    const aceite = await responderConvite(banco, alvo, c, true, quando);
    expect(aceite.ok).toBe(false);
    expect(aceite.mensagem).toMatch(/^Não deu: o elenco da Onça já está completo \(\d+ jogadores\)\.$/);
  });
});
