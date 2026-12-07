import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IDENTIDADE, TIMES_FUNDADORES, TIMES_NOVOS, codigoDoUniforme, erroDoUniforme, uniformeDoCodigo, uniformePadrao, type TimeId, type UniformeDoTime } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { escalarPartida } from '../src/escalacao.js';
import { aprovarTecnico } from '../src/tecnico.js';
import { aplicarEscolha } from '../src/temporada2.js';
import { congelarUniformes, uniformesAtuais, uniformesDasPartidas, vetarUniforme } from '../src/uniforme.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

const PRETO = '#1A1A1A';
const BRANCO = '#F2EFE6';
const AMARELO = '#F2C705';
const VERDE = '#2E8B57';
const onca = (): UniformeDoTime => ({
  uniforme1: { modelo: 'LISTRAS_VERTICAIS', camisa: IDENTIDADE.ONC.primaria, detalhe: PRETO, calcao: PRETO, meiao: AMARELO },
  uniforme2: { modelo: 'MANGAS', camisa: BRANCO, detalhe: IDENTIDADE.ONC.primaria, calcao: BRANCO, meiao: BRANCO },
  goleiro: VERDE,
});

describe('Uniforme montado: regras (ADR-0153)', () => {
  it('o código curto vai e volta, e cabe na escolha do site', () => {
    const c = codigoDoUniforme('ONC', onca());
    expect(c.length).toBeLessThanOrEqual(30);
    expect(uniformeDoCodigo('ONC', c)).toEqual(onca());
    const padrao = uniformePadrao('ONC');
    expect(uniformeDoCodigo('ONC', codigoDoUniforme('ONC', padrao))).toEqual(padrao);
    expect(uniformeDoCodigo('ONC', 'xyz')).toBeNull();
  });
  it('principal do escudo no Uniforme 1, cores da paleta, Uniforme 2 e goleiro bem diferentes', () => {
    expect(erroDoUniforme('ONC', onca())).toBeNull();
    expect(erroDoUniforme('ONC', uniformePadrao('ONC'))).toBeNull();
    const u = onca();
    expect(erroDoUniforme('ONC', { ...u, uniforme1: { ...u.uniforme1, camisa: BRANCO } })).toBe('A cor principal do Uniforme 1 é a do escudo.');
    expect(erroDoUniforme('ONC', { ...u, uniforme1: { ...u.uniforme1, detalhe: '#123456' } })).toBe('Escolha as cores da paleta.');
    expect(erroDoUniforme('ONC', { ...u, uniforme1: { ...u.uniforme1, detalhe: IDENTIDADE.ONC.primaria } })).toBe('A 2ª cor tem que ser diferente da principal.');
    expect(erroDoUniforme('ONC', { ...u, uniforme2: { ...u.uniforme2!, camisa: AMARELO } })).toBe('Muito parecido com o Uniforme 1. Escolha uma principal bem diferente.');
    expect(erroDoUniforme('ONC', { ...u, goleiro: '#E7B73C' })).toBe('O goleiro precisa de uma cor bem diferente da camisa do Time.');
  });
});

describe('Uniforme montado no banco (ADR-0153)', () => {
  const series = { A: TIMES_FUNDADORES, B: TIMES_NOVOS };
  let n = 0;
  async function inscrever(time: TimeId, posicao: string, quem: string): Promise<string> {
    await processarComentario(banco, { igCommentId: `u${++n}`, igMediaId: 'm', igUserId: quem, username: quem, texto: `ENTRO ${time} ${posicao}`, comentadoEm: new Date('2026-12-10T12:00:00Z') }, { rodadaEmVotacao: null });
    return (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!.id;
  }
  const agora = new Date('2026-12-14T12:00:00Z');
  const montar = (id: string, u: UniformeDoTime, time: TimeId = 'ONC', q = agora) => aplicarEscolha(banco, id, { tipo: 'UNIFORME', valor: codigoDoUniforme(time, u) }, q, async () => new Set());

  it('antes da T4 não abre', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-12-16', seed: 4, series });
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: new Date('2026-12-10T12:00:00Z'), naJanela: true });
    expect((await montar(tec.jogadorId, onca())).mensagem).toBe('O uniforme montado chega na Temporada 4.');
  });

  it('só o Técnico monta; salva, congela na Escalação e o dono veta a última troca', async () => {
    const t = await criarTemporada(banco, { numero: 4, primeiraRodada: '2026-12-16', seed: 4, series });
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: new Date('2026-12-10T12:00:00Z'), naJanela: true });
    const jog = await inscrever('ONC', 'ATA', 'jogador.onca');
    expect((await montar(jog, onca())).mensagem).toBe('Só o Técnico monta o uniforme (sem Técnico, o Capitão).');
    expect((await montar(tec.jogadorId, { ...onca(), goleiro: '#E7B73C' })).ok).toBe(false);
    const r = await montar(tec.jogadorId, onca());
    expect(r).toMatchObject({ ok: true, mensagem: 'Uniforme salvo. Vale a partir do próximo jogo escalado.' });
    expect((await uniformesAtuais(banco)).get('ONC')).toEqual(onca());
    // Congela na Escalação: trocar depois não muda a Partida já escalada.
    const p = (await banco.query<{ id: number }>(`SELECT p.id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND 'ONC' IN (p.mandante_id, p.visitante_id) ORDER BY p.apito_inicial LIMIT 1`, [t])).rows[0]!;
    await escalarPartida(banco, p.id);
    const segundo = { ...onca(), uniforme1: { ...onca().uniforme1, modelo: 'LISA' as const } };
    expect((await montar(tec.jogadorId, segundo)).ok).toBe(true);
    const lado = (await uniformesDasPartidas(banco, [p.id])).get(p.id)!;
    expect(Object.values(lado)).toEqual([onca()]);
    // Veto: volta ao anterior (o das listras); de novo, ao de sempre.
    expect(await vetarUniforme(banco, 'ONC', false)).toContain('voltaria para o uniforme anterior');
    expect((await uniformesAtuais(banco)).get('ONC')?.uniforme1.modelo).toBe('LISA');
    await vetarUniforme(banco, 'ONC', true);
    expect((await uniformesAtuais(banco)).get('ONC')).toEqual(onca());
    await vetarUniforme(banco, 'ONC', true);
    expect((await uniformesAtuais(banco)).has('ONC')).toBe(false);
    expect(await vetarUniforme(banco, 'ONC', true)).toContain('nada a vetar');
  });

  it('Time que nunca montou não congela nada (fica o de sempre)', async () => {
    const t = await criarTemporada(banco, { numero: 4, primeiraRodada: '2026-12-16', seed: 4, series });
    const p = (await banco.query<{ id: number }>(`SELECT p.id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 LIMIT 1`, [t])).rows[0]!;
    await congelarUniformes(banco, p.id, ['ONC', 'CAP'], 4);
    expect((await uniformesDasPartidas(banco, [p.id])).size).toBe(0);
  });
});
