import { readFile } from 'node:fs/promises';
import { habilidadesDoPerfilT4, ovrExatoT4, type HabilidadesT4 } from '@liga/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Banco } from '../src/banco.js';
import { processarComentario, type Comentario } from '../src/coletar.js';
import { bancoDeTeste } from './banco-de-teste.js';

const comentario = (texto: string): Comentario => ({
  igCommentId: 'c1',
  igMediaId: 'reels-1',
  igUserId: 'u1',
  username: 'bruninho',
  texto,
  comentadoEm: new Date(Date.UTC(2026, 10, 6, 12, 0, 0)),
});

describe('Migração do OVR com as 8 Habilidades (ADR-0170)', () => {
  let banco: Banco;
  beforeEach(async () => {
    banco = await bancoDeTeste();
  });
  afterEach(async () => {
    await banco.fechar();
  });

  it('soma a diferença em todas as Habilidades e o OVR exato não cai', async () => {
    await processarComentario(banco, comentario('ENTRO ONCA ATA'), { rodadaEmVotacao: null });
    // Atacante com peso antigo: FIN 0,55, DRI 0,2, VEL 0,15, PAS 0,1.
    const antes: HabilidadesT4 = { ...habilidadesDoPerfilT4('ATA', 70) };
    const antigo = 0.55 * antes.FIN + 0.2 * antes.DRI + 0.15 * antes.VEL + 0.1 * antes.PAS;
    antes.GOL = 20;
    await banco.query(`UPDATE jogador SET posicao = 'ATA', habilidades = $1`, [JSON.stringify(antes)]);
    await banco.query(await readFile(new URL('../migracoes/051_ovr_com_8_habilidades.sql', import.meta.url), 'utf8'));
    const { rows } = await banco.query<{ habilidades: HabilidadesT4 }>(`SELECT habilidades FROM jogador`);
    const depois = rows[0]!.habilidades;
    expect(ovrExatoT4('ATA', depois)).toBeCloseTo(antigo, 0);
    expect(depois.FIN).toBeGreaterThan(antes.FIN);
  });
});
