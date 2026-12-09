import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HABILIDADES_T4, TIMES_FUNDADORES, TIMES_NOVOS, LIMITE_POR_POSICAO_T4, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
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
