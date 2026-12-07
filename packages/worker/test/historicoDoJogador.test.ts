import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { historicoDoJogador } from '../src/historicoDoJogador.js';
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

  it('avisa quando o @ não existe', async () => {
    expect(await historicoDoJogador(banco, 'ninguem')).toEqual(['Nenhum Jogador @ninguem.']);
  });
});
