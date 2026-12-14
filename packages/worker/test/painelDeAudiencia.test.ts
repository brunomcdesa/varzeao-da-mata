import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { nomeDaRodada, TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { arrumarOrigens, lerPainelDeAudiencia } from '../src/painelDeAudiencia.js';
import { avisarApoio, decidirApoioAvulso, registrarApoioManual } from '../src/apoioAvulso.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let n = 0;
const AGORA = new Date('2026-12-05T20:00:00Z');
const comentar = (user: string, texto: string, quando = AGORA) =>
  processarComentario(banco, { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: `ig-${user}`, username: user, texto, comentadoEm: quando }, { rodadaEmVotacao: null, comVinculo: new Set(), responder: async () => undefined });
const idDe = async (user: string) => (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador_todos WHERE username = $1`, [user])).rows[0]!.id;
const site = (d: string, recorte: string, valor: string, paginas: number, visitas: number, fechado = true) =>
  banco.query(`INSERT INTO audiencia_site_dia (dia, recorte, valor, paginas, visitas, fechado) VALUES ($1, $2, $3, $4, $5, $6)`, [d, recorte, valor, paginas, visitas, fechado]);
const temporada3 = () => criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });

beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

describe('painel de audiência (ADR-0120)', () => {
  it('banco vazio: tudo zerado, sem erro de consulta, e o Instagram indisponível', async () => {
    const p = await lerPainelDeAudiencia(banco, AGORA);
    expect(p.site.serie).toEqual([]);
    expect(p.site.resumo).toMatchObject({ visitas7d: 0, visitas30d: 0, diasCobertos: 0, primeiroDia: null, ultimoDia: null, melhorDia: null });
    expect(p.aoVivo.resumo).toEqual({ partidasMedidas: 0, maiorPico: 0, mediaDosPicos: 0, entradas: 0 });
    expect(p.participacao).toMatchObject({ jogadores: 0, ativos: { jogadores: 0, provisorio: true }, engajados: { jogadores: 0, provisorio: true } });
    expect(p.uso.moedas).toMatchObject({ ganhas: 0, gastas: 0, compras: 0, topItens: [] });
    expect(p.uso.tecnicos).toMatchObject({ ativos: 0, decisoesDePedidos: 0 });
    expect(p.uso.app).toEqual({ aparelhosComAvisos: 0, aparelhosComJogador: 0 });
    expect(p.instagram.disponivel).toBe(false);
    expect(p.geradoEm).toBe(AGORA.toISOString());
  });

  it('site: série por dia, janelas a partir do último dia coletado e melhor dia; ignora o que passa de 90 dias', async () => {
    await site('2026-12-04', 'total', '', 900, 170);
    await site('2026-12-03', 'total', '', 1200, 250);
    await site('2026-11-20', 'total', '', 500, 80);
    await site('2026-08-01', 'total', '', 999, 999);
    const { site: s } = await lerPainelDeAudiencia(banco, AGORA);
    expect(s.serie.map((l) => l.dia)).toEqual(['2026-11-20', '2026-12-03', '2026-12-04']);
    expect(s.resumo).toMatchObject({ visitas7d: 420, visitas30d: 500, paginas30d: 2600, diasCobertos: 3, primeiroDia: '2026-11-20', ultimoDia: '2026-12-04' });
    expect(s.resumo.melhorDia).toMatchObject({ dia: '2026-12-03', visitas: 250 });
  });

  it('os 7 dias vão até o último dia coletado, mesmo que hoje e ontem ainda faltem', async () => {
    for (let d = 20; d <= 28; d++) await site(`2026-11-${d}`, 'total', '', 10, 10);
    const { site: s } = await lerPainelDeAudiencia(banco, AGORA);
    expect(s.resumo).toMatchObject({ visitas7d: 70, ultimoDia: '2026-11-28' });
  });

  it('origens: vazio vira "Direto", o próprio site some, Instagram e Facebook se juntam', async () => {
    await site('2026-12-04', 'origem', '', 100, 40);
    await site('2026-12-04', 'origem', '(sem valor)', 50, 10);
    await site('2026-12-04', 'origem', 'l.instagram.com', 300, 120);
    await site('2026-12-04', 'origem', 'www.instagram.com', 10, 5);
    await site('2026-12-04', 'origem', 'm.facebook.com', 4, 4);
    await site('2026-12-04', 'origem', 'varzeaodamata.com.br', 900, 300);
    await site('2026-12-04', 'origem', 'varzeao-da-mata.pages.dev', 152, 152);
    await site('2026-12-04', 'total', '', 1, 1);
    await site('2026-12-04', 'pais', 'BR', 880, 168);
    const { site: s } = await lerPainelDeAudiencia(banco, AGORA);
    expect(s.origens.map((o) => [o.nome, o.visitas, o.paginas])).toEqual([
      ['Instagram', 125, 310],
      ['Direto', 50, 150],
      ['Facebook', 4, 4],
    ]);
    expect([...(s.origens[0]!.hosts ?? [])].sort()).toEqual(['l.instagram.com', 'www.instagram.com']);
    expect(s.paises).toEqual([{ nome: 'BR', paginas: 880, visitas: 168 }]);
  });

  it('arrumarOrigens é puro: junta canais, esconde o próprio site e deixa o resto como veio', () => {
    const l = (nome: string, v: number) => ({ nome, paginas: v, visitas: v });
    const r = arrumarOrigens([l('WWW.varzeaodamata.com.br', 1), l('google.com', 2), l('com.google.android.googlequicksearchbox', 3), l('www.google.com.br', 1), l('bing.com', 1), l('blog.exemplo.com', 7)]);
    expect(r.map((x) => [x.nome, x.visitas])).toEqual([['blog.exemplo.com', 7], ['Google', 6], ['Bing', 1]]);
  });

  it('Ao Vivo: junta com a Partida, dá o nome da rodada, o dia em Brasília e resume pico e entradas', async () => {
    await temporada3();
    const [a, b] = (await banco.query<{ id: number }>(`SELECT id FROM partida ORDER BY apito_inicial, id LIMIT 2`)).rows;
    await banco.query(`INSERT INTO audiencia_ao_vivo (partida_id, pico, entradas, media, primeira_conexao, fim) VALUES ($1, 12, 30, 7.50, '2026-12-01T20:00:00Z', '2026-12-01T20:05:00Z')`, [a!.id]);
    await banco.query(`INSERT INTO audiencia_ao_vivo (partida_id, pico, entradas, media, primeira_conexao, fim) VALUES ($1, 4, 6, 2, '2026-12-03T02:00:00Z', '2026-12-03T02:05:00Z')`, [b!.id]);
    const { aoVivo } = await lerPainelDeAudiencia(banco, AGORA);
    expect(aoVivo.resumo).toEqual({ partidasMedidas: 2, maiorPico: 12, mediaDosPicos: 8, entradas: 36 });
    expect(aoVivo.partidas[0]).toMatchObject({ partida: b!.id, pico: 4, media: 2, temporada: 3, dia: '2026-12-02' });
    expect(aoVivo.partidas[0]!.mandante).toMatch(/^[A-Z]{3}$/);
    expect(aoVivo.partidas[1]).toMatchObject({ partida: a!.id, pico: 12, media: 7.5, dia: '2026-12-01' });
    const r = (await banco.query<{ numero: number; fase: 'LIGA' | 'MATA_MATA' }>(`SELECT r.numero, r.fase FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE p.id = $1`, [a!.id])).rows[0]!;
    expect(aoVivo.partidas[1]!.nomeRodada).toBe(nomeDaRodada(r.fase, r.numero));
  });

  it('Ao Vivo: o resumo conta todas as partidas, mesmo quando a tabela mostra só as mais recentes', async () => {
    await banco.query(
      `INSERT INTO audiencia_ao_vivo (partida_id, pico, entradas, media, primeira_conexao, fim)
       SELECT g, 2, 3, 1, '2026-12-01T20:00:00Z', timestamptz '2026-11-01T20:05:00Z' + g * interval '1 hour' FROM generate_series(1, 230) g`,
    );
    const { aoVivo } = await lerPainelDeAudiencia(banco, AGORA);
    expect(aoVivo.resumo).toEqual({ partidasMedidas: 230, maiorPico: 2, mediaDosPicos: 2, entradas: 690 });
    expect(aoVivo.partidas).toHaveLength(200);
  });

  it('Ao Vivo de Partida que não existe mais continua aparecendo (sem chave estrangeira)', async () => {
    await banco.query(`INSERT INTO audiencia_ao_vivo (partida_id, pico, entradas, media, primeira_conexao, fim) VALUES (999, 3, 3, 1, '2026-12-01T20:00:00Z', '2026-12-01T20:05:00Z')`);
    const { aoVivo } = await lerPainelDeAudiencia(banco, AGORA);
    expect(aoVivo.partidas).toMatchObject([{ partida: 999, mandante: null, rodada: null, nomeRodada: null, pico: 3 }]);
  });

  it('participação: jogadores, escalados, engajados, inscrições por semana e votos por origem', async () => {
    await temporada3();
    for (const u of ['ana', 'beto', 'caio', 'duda']) await comentar(u, 'ENTRO Onça atacante');
    const [ana, beto, caio] = [await idDe('ana'), await idDe('beto'), await idDe('caio')];
    const partida = (await banco.query<{ id: number; rodada_id: number }>(`SELECT id, rodada_id FROM partida ORDER BY apito_inicial LIMIT 1`)).rows[0]!;
    await banco.query(`UPDATE partida SET apito_inicial = '2026-11-28T15:00:00Z' WHERE id = $1`, [partida.id]);
    await banco.query(`INSERT INTO escalacao (partida_id, time_id, lugar, jogador_id, posicao, ovr_antes) VALUES ($1, 'ONC', 1, $2, 'ATA', 50)`, [partida.id, beto]);
    await banco.query(`INSERT INTO voto (rodada_id, ig_user_id, jogador_id, votado_em) VALUES ($1, 'ig-caio', $2, '2026-12-02T12:00:00Z')`, [partida.rodada_id, ana]);
    await banco.query(`INSERT INTO voto (rodada_id, ig_user_id, jogador_id, votado_em) VALUES ($1, 'ig-ana', $2, '2026-09-02T12:00:00Z')`, [partida.rodada_id, caio]);
    await banco.query(`INSERT INTO voto_site (rodada_id, dispositivo, jogador_id, votado_em) VALUES ($1, 'aparelho-1', $2, '2026-12-02T12:00:00Z')`, [partida.rodada_id, beto]);
    const { participacao } = await lerPainelDeAudiencia(banco, AGORA);
    expect(participacao.jogadores).toBe(4);
    expect(participacao.ativos).toEqual({ dias: 30, jogadores: 2, provisorio: true });
    expect(participacao.engajados).toEqual({ dias: 30, jogadores: 1, provisorio: true });
    expect(participacao.inscricoesPorSemana).toEqual([{ semana: '2026-11-30', jogadores: 4 }]);
    const rodada = (await banco.query<{ numero: number; fase: 'LIGA' | 'MATA_MATA' }>(`SELECT numero, fase FROM rodada WHERE id = $1`, [partida.rodada_id])).rows[0]!;
    expect(participacao.votos).toEqual([{ temporada: 3, rodada: rodada.numero, nomeRodada: nomeDaRodada(rodada.fase, rodada.numero), votos: 3, pelaInstagram: 2, peloSite: 1 }]);
  });

  it('banido não entra na contagem', async () => {
    await temporada3();
    await comentar('ana', 'ENTRO Onça atacante');
    await comentar('beto', 'ENTRO Onça atacante');
    await banco.query(`UPDATE jogador_todos SET banido = true WHERE username = 'beto'`);
    expect((await lerPainelDeAudiencia(banco, AGORA)).participacao.jogadores).toBe(1);
  });

  it('uso do jogo: moedas e Loja', async () => {
    await temporada3();
    await comentar('ana', 'ENTRO Onça atacante');
    const ana = await idDe('ana');
    const dentro = '2026-12-01T12:00:00Z';
    await banco.query(`INSERT INTO lancamento_moedas (jogador_id, tipo, referencia, valor, descricao, criado_em) VALUES ($1, 'SALARIO', 'r1', 10, 'salário', $2)`, [ana, dentro]);
    await banco.query(`INSERT INTO lancamento_moedas (jogador_id, tipo, referencia, valor, descricao, criado_em) VALUES ($1, 'COMPRA', 'c1', -30, 'Gorro', $2)`, [ana, dentro]);
    await banco.query(`INSERT INTO lancamento_moedas (jogador_id, tipo, referencia, valor, descricao, criado_em) VALUES ($1, 'COMPRA', 'velha', -99, 'Antiga', '2026-09-01T12:00:00Z')`, [ana]);
    await banco.query(`INSERT INTO item_do_jogador (jogador_id, codigo, comprado_em) VALUES ($1, 'gorro-de-natal', $2)`, [ana, dentro]);
    const { uso, participacao } = await lerPainelDeAudiencia(banco, AGORA);
    expect(uso.moedas).toMatchObject({ ganhas: 10, gastas: 30, compras: 1, compradores: 1, itensComprados: 1, jogadoresComItens: 1, topItens: [{ item: 'gorro-de-natal', jogadores: 1 }] });
    expect(participacao.engajados.jogadores).toBe(1);
  });

  it('uso do jogo: aparelhos do App', async () => {
    await temporada3();
    await comentar('ana', 'ENTRO Onça atacante');
    const ana = await idDe('ana');
    await banco.query(`INSERT INTO aviso_aparelho (endpoint, p256dh, auth, times, jogador_id) VALUES ('https://push.exemplo.com/a', 'B', 'A', '{}', $1)`, [ana]);
    await banco.query(`INSERT INTO aviso_aparelho (endpoint, p256dh, auth, times) VALUES ('https://push.exemplo.com/b', 'B', 'A', '{}')`);
    expect((await lerPainelDeAudiencia(banco, AGORA)).uso.app).toEqual({ aparelhosComAvisos: 2, aparelhosComJogador: 1 });
  });

  it('Apoios (ADR-0167): só somados; Temporada atual, total, média, Faixa, avisos e por dia em Brasília', async () => {
    const vazio = await lerPainelDeAudiencia(banco, AGORA);
    expect(vazio.apoios).toMatchObject({ temporada: null, total: { arrecadadoCentavos: 0, apoios: 0, apoiadores: 0, ticketMedioCentavos: 0 }, comFaixa: 0, avisos: { esperando: 0, expirados30d: 0, recusados30d: 0 } });
    expect(vazio.apoios!.porDia).toHaveLength(30);

    await temporada3();
    await registrarApoioManual(banco, { username: 'ana', valorCentavos: 2000, agora: new Date('2026-12-04T12:00:00Z'), gravar: true });
    // 02h UTC do dia 05 ainda é dia 04 em Brasília.
    await registrarApoioManual(banco, { username: 'ana', valorCentavos: 1000, agora: new Date('2026-12-05T02:00:00Z'), gravar: true });
    await registrarApoioManual(banco, { username: 'bia', valorCentavos: 500, agora: new Date('2026-12-05T15:00:00Z'), gravar: true });
    await avisarApoio(banco, { username: 'caio', valorCentavos: 100, nomePagador: 'Caio C' }, new Date('2026-12-05T16:00:00Z'));
    await avisarApoio(banco, { username: 'davi', valorCentavos: 100, nomePagador: 'Davi D' }, new Date('2026-12-05T16:00:00Z'));
    const id = (await banco.query<{ id: string }>(`SELECT id::text AS id FROM apoio_avulso WHERE username = 'davi'`)).rows[0]!.id;
    await decidirApoioAvulso(banco, Number(id), 'RECUSADO', new Date('2026-12-05T17:00:00Z'));

    const a = (await lerPainelDeAudiencia(banco, AGORA)).apoios!;
    expect(a.temporada).toBe(3);
    expect(a.temporadaAtual).toEqual({ arrecadadoCentavos: 3500, apoios: 3, apoiadores: 2 });
    expect(a.total).toEqual({ arrecadadoCentavos: 3500, apoios: 3, apoiadores: 2, ticketMedioCentavos: 1167 });
    expect(a.comFaixa).toBe(1);
    expect(a.avisos).toEqual({ esperando: 1, expirados30d: 0, recusados30d: 1 });
    expect(a.porDia.at(-1)).toEqual({ dia: '2026-12-05', apoios: 1, centavos: 500 });
    expect(a.porDia.at(-2)).toEqual({ dia: '2026-12-04', apoios: 2, centavos: 3000 });
    expect(JSON.stringify(a)).not.toContain('ana');
  });
});
