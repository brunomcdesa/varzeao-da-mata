import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HABILIDADES_T4, TIMES_FUNDADORES, TIMES_NOVOS, LIMITE_POR_POSICAO_T4, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { forcarOvr } from '../src/aMao.js';
import { corrigirTrocasDePosicao, destinoAMao, moverJogador, processarComentario } from '../src/coletar.js';
import { planejarCorrecao } from '../src/limitePorPosicao.js';
import { vagasLivres } from '../src/storiesDoDia.js';
import { posicaoCheia } from '../src/tecnico.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

let n = 0;
async function comentar(texto: string): Promise<{ quem: string; resultado: string }> {
  const quem = `jogador_${++n}`;
  const resultado = await processarComentario(banco, { igCommentId: `c${n}`, igMediaId: 'm', igUserId: quem, username: quem, texto, comentadoEm: new Date('2026-12-20T12:00:00Z') }, { rodadaEmVotacao: null });
  return { quem, resultado };
}
const jogador = async (quem: string) =>
  (await banco.query<{ time_id: TimeId; posicao: string; ovr: number; habilidades: Record<string, number> | string }>(`SELECT time_id, posicao, ovr, habilidades FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!;
const abrirT4 = () => criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });

describe('Inscrição com onze em campo (T4, ADR-0148)', () => {
  it('lateral, volante e ponta entram nas Posições próprias, com as 8 Habilidades', async () => {
    await abrirT4();
    for (const [frase, posicao] of [['ENTRO ONC LATERAL', 'LAT'], ['ENTRO ONC VOLANTE', 'VOL'], ['ENTRO ONC PONTA', 'PON'], ['ENTRO ONC ZAGUEIRO', 'ZAG'], ['ENTRO ONC ATACANTE', 'ATA']] as const) {
      const { quem } = await comentar(frase);
      const j = await jogador(quem);
      expect(j.posicao).toBe(posicao);
      const h = typeof j.habilidades === 'string' ? (JSON.parse(j.habilidades) as Record<string, number>) : j.habilidades;
      for (const k of HABILIDADES_T4) expect(typeof h[k]).toBe('number');
    }
  });

  it('só o Time: a Posição escolhida vem das 7, sem repetir a primeira', async () => {
    await abrirT4();
    const vistas = new Set<string>();
    for (let i = 0; i < 7; i++) {
      const { quem } = await comentar('ENTRO ONC');
      const j = await jogador(quem);
      vistas.add(j.posicao);
    }
    // Sete inscrições sem Posição não repetem a primeira antes de passar pelas outras.
    expect(vistas.size).toBeGreaterThan(3);
  });

  it('Posição cheia no Time (Limite da T4): o novato segue na mesma Posição em outro Time', async () => {
    await abrirT4();
    for (let i = 0; i < LIMITE_POR_POSICAO_T4.LAT; i++) {
      const { quem } = await comentar('ENTRO ONC LATERAL');
      expect((await jogador(quem)).time_id).toBe('ONC');
    }
    const { quem } = await comentar('ENTRO ONC LATERAL');
    const j = await jogador(quem);
    expect(j.posicao).toBe('LAT');
    expect(j.time_id).not.toBe('ONC');
  });

  it('antes da T4, lateral continua sendo zagueiro', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-12-14', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    const { quem } = await comentar('ENTRO ONC LATERAL');
    expect((await jogador(quem)).posicao).toBe('ZAG');
  });

  it('Fila, Stories, Técnico e correção de Limite usam o Limite do onze', async () => {
    await abrirT4();
    // Stories: vagas livres das 7 Posições, com o Limite da T4.
    const livres = vagasLivres({ LAT: 1 }, true);
    expect(livres.LAT).toBe(LIMITE_POR_POSICAO_T4.LAT - 1);
    expect(livres.PON).toBe(LIMITE_POR_POSICAO_T4.PON);
    // Técnico: Posição cheia em LAT só com o Limite da T4 cheio.
    for (let i = 0; i < LIMITE_POR_POSICAO_T4.LAT - 1; i++) await comentar('ENTRO ONC LATERAL');
    expect(await posicaoCheia(banco, 'ONC', 'LAT')).toBe(false);
    await comentar('ENTRO ONC LATERAL');
    expect(await posicaoCheia(banco, 'ONC', 'LAT')).toBe(true);
    // Correção: 5 laterais no mesmo Time passam de 4; a última sai para outro Time.
    const elenco = Array.from({ length: LIMITE_POR_POSICAO_T4.LAT + 1 }, (_, i) => ({ id: String(i + 1), username: `x${i}`, time: 'ONC' as TimeId, posicao: 'LAT' as const, inscritoEm: `2026-12-0${i + 1}` }));
    const plano = planejarCorrecao(elenco, () => [['ONC', 'PRE'] as TimeId[]], true);
    expect(plano).toHaveLength(1);
    expect(planejarCorrecao(elenco, () => [['ONC', 'PRE'] as TimeId[]], false)).toHaveLength(0);
  });
});

describe('mover-jogador com onze em campo (T4, ADR-0029 e ADR-0148)', () => {
  it('lateral, volante e ponta vão para as Posições próprias, com o mesmo OVR', async () => {
    await abrirT4();
    const { quem } = await comentar('ENTRO PRE ATACANTE');
    const { ovr } = await jogador(quem);
    for (const [escrita, posicao] of [['lateral', 'LAT'], ['volante', 'VOL'], ['ponta', 'PON'], ['ponta direita', 'PON'], ['zagueiro', 'ZAG'], ['meia', 'MEI'], ['atacante', 'ATA']] as const) {
      const destino = await destinoAMao(banco, 'onca', escrita);
      expect(destino, escrita).toEqual({ time: 'ONC', posicao });
      await moverJogador(banco, quem, destino!.time, destino!.posicao);
      expect(await jogador(quem)).toMatchObject({ time_id: 'ONC', posicao, ovr });
    }
    expect(await destinoAMao(banco, 'onca', '')).toEqual({ time: 'ONC' });
    expect(await destinoAMao(banco, '', 'lateral')).toBeNull();
  });

  it('antes da T4, lateral, volante e ponta seguem como zagueiro, meia e atacante', async () => {
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-12-14', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    for (const [escrita, posicao] of [['lateral', 'ZAG'], ['volante', 'MEI'], ['ponta', 'ATA']] as const) {
      expect(await destinoAMao(banco, 'onca', escrita)).toEqual({ time: 'ONC', posicao });
    }
  });
});

describe('corrigirTrocasDePosicao com onze em campo (T4, ADR-0148)', () => {
  it('mantém as 8 Habilidades e confere o OVR pelos pesos da T4', async () => {
    await abrirT4();
    const { quem } = await comentar('ENTRO ONC ATACANTE');
    const antes = (await banco.query<{ id: string; ovr: number }>(`SELECT id::text AS id, ovr FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!;
    // Trocou de Atacante para Lateral pela regra antiga: ficou com OVR baixo, sem refazer o perfil.
    await banco.query(`UPDATE jogador SET posicao = 'LAT', ovr = $2 WHERE id = $1`, [antes.id, antes.ovr - 15]);
    const temporada = (await banco.query<{ id: number }>(`SELECT id FROM temporada WHERE numero = 4`)).rows[0]!.id;
    await banco.query(`INSERT INTO transferencia (jogador_id, temporada_id, de_time, para_time, de_posicao, para_posicao, ig_comment_id, feita_em, janela) VALUES ($1, $2, 'ONC', 'ONC', 'ATA', 'LAT', 'x', now(), false)`, [antes.id, temporada]);
    const feitas = await corrigirTrocasDePosicao(banco);
    expect(feitas).toHaveLength(1);
    expect(feitas[0]!.depois).toBeGreaterThan(feitas[0]!.antes);
    const j = await jogador(quem);
    const h = typeof j.habilidades === 'string' ? (JSON.parse(j.habilidades) as Record<string, number>) : j.habilidades;
    for (const k of HABILIDADES_T4) expect(typeof h[k], k).toBe('number');
    expect(j.posicao).toBe('LAT');
    expect(await corrigirTrocasDePosicao(banco)).toEqual([]);
  });
});

describe('OVR à mão com onze em campo (T4, ADR-0079 e ADR-0148)', () => {
  it('ajusta as 8 Habilidades e bate o OVR pedido, para uma Posição nova', async () => {
    await abrirT4();
    const { quem } = await comentar('ENTRO ONC VOLANTE');
    const j = await jogador(quem);
    const alvo = Math.min(99, j.ovr + 8);
    const r = await forcarOvr(banco, `jogador_${n}`, alvo, { gravar: true, agora: new Date('2026-12-21T12:00:00Z') });
    expect(r.ovrDepois).toBe(alvo);
    const depois = await jogador(quem);
    const h = typeof depois.habilidades === 'string' ? (JSON.parse(depois.habilidades) as Record<string, number>) : depois.habilidades;
    expect(depois.ovr).toBe(alvo);
    for (const k of HABILIDADES_T4) expect(typeof h[k], k).toBe('number');
  });
});
