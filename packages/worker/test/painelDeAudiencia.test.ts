import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { arrumarOrigens, lerPainelDeAudiencia } from '../src/painelDeAudiencia.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let n = 0;
const AGORA = new Date('2026-12-05T20:00:00Z');
const comentar = (user: string, texto: string, quando = AGORA) =>
  processarComentario(banco, { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: `ig-${user}`, username: user, texto, comentadoEm: quando }, { rodadaEmVotacao: null, comVinculo: new Set(), responder: async () => undefined });
const idDe = async (user: string) => (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador_todos WHERE username = $1`, [user])).rows[0]!.id;
const site = (d: string, recorte: string, valor: string, paginas: number, visitas: number, fechado = true) =>
  banco.query(`INSERT INTO audiencia_site_dia (dia, recorte, valor, paginas, visitas, fechado) VALUES ($1, $2, $3, $4, $5, $6)`, [d, recorte, valor, paginas, visitas, fechado]);

beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

describe('painel de audiência (ADR-0120)', () => {
  it('banco vazio: tudo zerado e o Instagram marcado como indisponível', async () => {
    const p = await lerPainelDeAudiencia(banco, AGORA);
    expect(p.site.serie).toEqual([]);
    expect(p.site.resumo).toMatchObject({ visitas7d: 0, visitas30d: 0, melhorDia: null, ultimoDia: null });
    expect(p.aoVivo.resumo).toEqual({ partidasMedidas: 0, maiorPico: 0, mediaDosPicos: 0, entradas: 0 });
    expect(p.participacao).toMatchObject({ jogadores: 0, ativos: { jogadores: 0, provisorio: true } });
    expect(p.instagram.disponivel).toBe(false);
    expect(p.geradoEm).toBe(AGORA.toISOString());
  });

  it('site: série por dia, resumos de 7 e 30 dias e melhor dia; ignora o que passa de 90 dias', async () => {
    await site('2026-12-04', 'total', '', 900, 170);
    await site('2026-12-03', 'total', '', 1200, 250);
    await site('2026-11-20', 'total', '', 500, 80);
    await site('2026-08-01', 'total', '', 999, 999);
    const { site: s } = await lerPainelDeAudiencia(banco, AGORA);
    expect(s.serie.map((l) => l.dia)).toEqual(['2026-11-20', '2026-12-03', '2026-12-04']);
    expect(s.resumo).toMatchObject({ visitas7d: 420, visitas30d: 500, paginas30d: 2600, ultimoDia: '2026-12-04' });
    expect(s.resumo.melhorDia).toMatchObject({ dia: '2026-12-03', visitas: 250 });
  });

  it('origens: vazio vira "Direto", o próprio domínio some e nomes repetidos se somam', async () => {
    await site('2026-12-04', 'origem', '', 100, 40);
    await site('2026-12-04', 'origem', '(sem valor)', 50, 10);
    await site('2026-12-04', 'origem', 'l.instagram.com', 300, 120);
    await site('2026-12-04', 'origem', 'varzeaodamata.com.br', 900, 300);
    await site('2026-12-04', 'pais', 'BR', 880, 168);
    const { site: s } = await lerPainelDeAudiencia(banco, AGORA);
    expect(s.origens).toEqual([
      { nome: 'l.instagram.com', paginas: 300, visitas: 120 },
      { nome: 'Direto', paginas: 150, visitas: 50 },
    ]);
    expect(s.paises).toEqual([{ nome: 'BR', paginas: 880, visitas: 168 }]);
  });

  it('arrumarOrigens é puro e não perde linhas de fora do domínio', () => {
    expect(arrumarOrigens([{ nome: 'WWW.varzeaodamata.com.br', paginas: 1, visitas: 1 }, { nome: 'google.com', paginas: 2, visitas: 1 }])).toEqual([{ nome: 'google.com', paginas: 2, visitas: 1 }]);
  });

  it('Ao Vivo: junta com a Partida, mostra o time e resume pico e entradas', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    const [a, b] = (await banco.query<{ id: number }>(`SELECT id FROM partida ORDER BY apito_inicial, id LIMIT 2`)).rows;
    await banco.query(`INSERT INTO audiencia_ao_vivo (partida_id, pico, entradas, media, primeira_conexao, fim) VALUES ($1, 12, 30, 7.50, '2026-12-01T20:00:00Z', '2026-12-01T20:05:00Z')`, [a!.id]);
    await banco.query(`INSERT INTO audiencia_ao_vivo (partida_id, pico, entradas, media, primeira_conexao, fim) VALUES ($1, 4, 6, 2, '2026-12-03T20:00:00Z', '2026-12-03T20:05:00Z')`, [b!.id]);
    const { aoVivo } = await lerPainelDeAudiencia(banco, AGORA);
    expect(aoVivo.resumo).toEqual({ partidasMedidas: 2, maiorPico: 12, mediaDosPicos: 8, entradas: 36 });
    expect(aoVivo.partidas[0]).toMatchObject({ partida: b!.id, pico: 4, media: 2, temporada: 3 });
    expect(aoVivo.partidas[0]!.mandante).toMatch(/^[A-Z]{3}$/);
    expect(aoVivo.partidas[1]).toMatchObject({ partida: a!.id, pico: 12, media: 7.5 });
  });

  it('Ao Vivo de Partida que não existe mais continua aparecendo (sem chave estrangeira)', async () => {
    await banco.query(`INSERT INTO audiencia_ao_vivo (partida_id, pico, entradas, media, primeira_conexao, fim) VALUES (999, 3, 3, 1, '2026-12-01T20:00:00Z', '2026-12-01T20:05:00Z')`);
    const { aoVivo } = await lerPainelDeAudiencia(banco, AGORA);
    expect(aoVivo.partidas).toMatchObject([{ partida: 999, mandante: null, rodada: null, pico: 3 }]);
  });

  it('participação: jogadores, ativos (jogou ou votou em 30 dias), inscrições por semana e votos por origem', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    for (const u of ['ana', 'beto', 'caio', 'duda']) await comentar(u, 'ENTRO Onça atacante');
    const [ana, beto, caio] = [await idDe('ana'), await idDe('beto'), await idDe('caio')];
    // Beto jogou há uma semana; Caio só votou; Duda não fez nada. Ana votou há 3 meses (não conta).
    const partida = (await banco.query<{ id: number; rodada_id: number }>(`SELECT id, rodada_id FROM partida ORDER BY apito_inicial LIMIT 1`)).rows[0]!;
    await banco.query(`UPDATE partida SET apito_inicial = '2026-11-28T15:00:00Z' WHERE id = $1`, [partida.id]);
    await banco.query(`INSERT INTO escalacao (partida_id, time_id, lugar, jogador_id, posicao, ovr_antes) VALUES ($1, 'ONC', 1, $2, 'ATA', 50)`, [partida.id, beto]);
    await banco.query(`INSERT INTO voto (rodada_id, ig_user_id, jogador_id, votado_em) VALUES ($1, 'ig-caio', $2, '2026-12-02T12:00:00Z')`, [partida.rodada_id, ana]);
    await banco.query(`INSERT INTO voto (rodada_id, ig_user_id, jogador_id, votado_em) VALUES ($1, 'ig-ana', $2, '2026-09-02T12:00:00Z')`, [partida.rodada_id, caio]);
    await banco.query(`INSERT INTO voto_site (rodada_id, dispositivo, jogador_id, votado_em) VALUES ($1, 'aparelho-1', $2, '2026-12-02T12:00:00Z')`, [partida.rodada_id, beto]);
    const { participacao } = await lerPainelDeAudiencia(banco, AGORA);
    expect(participacao.jogadores).toBe(4);
    expect(participacao.ativos).toEqual({ dias: 30, jogadores: 2, provisorio: true });
    expect(participacao.inscricoesPorSemana).toEqual([{ semana: '2026-11-30', jogadores: 4 }]);
    const rodada = (await banco.query<{ numero: number; fase: string }>(`SELECT numero, fase FROM rodada WHERE id = $1`, [partida.rodada_id])).rows[0]!;
    expect(participacao.votos).toEqual([{ temporada: 3, rodada: rodada.numero, fase: rodada.fase, votos: 3, pelaInstagram: 2, peloSite: 1 }]);
  });

  it('banido não entra na contagem', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    await comentar('ana', 'ENTRO Onça atacante');
    await comentar('beto', 'ENTRO Onça atacante');
    await banco.query(`UPDATE jogador_todos SET banido = true WHERE username = 'beto'`);
    expect((await lerPainelDeAudiencia(banco, AGORA)).participacao.jogadores).toBe(1);
  });
});
