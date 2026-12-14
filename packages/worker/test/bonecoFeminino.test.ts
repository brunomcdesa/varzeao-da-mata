import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { rodarPartida } from '../src/partida.js';
import { aplicarPerfil } from '../src/perfil.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let temporada: number;
let n = 0;

async function inscrever(id: string, texto: string) {
  await processarComentario(
    banco,
    { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: id, username: id, texto, comentadoEm: new Date(Date.UTC(2026, 10, 6, 10)) },
    { rodadaEmVotacao: null },
  );
}
const idDe = async (u: string) => (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE username = $1`, [u])).rows[0]!.id;
const primeiraPartida = async () =>
  (
    await banco.query<{ id: number }>(
      `SELECT p.id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND r.numero = 1 AND 'CAP' IN (p.mandante_id, p.visitante_id) ORDER BY p.apito_inicial LIMIT 1`,
      [temporada],
    )
  ).rows[0]!.id;
const VISUAL = { pele: '#C68B59', cabelo: '#4A2E19', penteado: 'RABO' };

beforeEach(async () => {
  banco = await bancoDeTeste();
  // Boneco feminino só a partir da T4 (ADR-0156).
  temporada = await criarTemporada(banco, { numero: 4, primeiraRodada: '2026-11-07', seed: 3 });
});
afterEach(async () => {
  await banco.fechar();
});

describe('Boneco feminino (ADR-0156)', () => {
  it('antes da T4, o Boneco feminino e os penteados novos são recusados; o Masculino passa', async () => {
    await banco.query(`UPDATE temporada SET numero = 3 WHERE id = $1`, [temporada]);
    await inscrever('bia', 'ENTRO CAPIVARA GOL');
    const id = await idDe('bia');
    const fem = await banco.transacao((b) => aplicarPerfil(b, id, { visual: { pele: '#C68B59', cabelo: '#4A2E19', penteado: 'CURTO', boneco: 'FEMININO' } }));
    expect(fem.ok).toBe(false);
    const rabo = await banco.transacao((b) => aplicarPerfil(b, id, { visual: { ...VISUAL } }));
    expect(rabo.ok).toBe(false);
    const masc = await banco.transacao((b) => aplicarPerfil(b, id, { visual: { pele: '#C68B59', cabelo: '#4A2E19', penteado: 'CURTO', boneco: 'MASCULINO' } }));
    expect(masc.ok).toBe(true);
  }, 30_000);

  it('Partida da T3 nunca narra no feminino, mesmo com o visual feminino gravado', async () => {
    await banco.query(`UPDATE temporada SET numero = 3 WHERE id = $1`, [temporada]);
    await inscrever('bia', 'ENTRO CAPIVARA GOL');
    await banco.query(`UPDATE jogador SET visual = $1 WHERE username = 'bia'`, [JSON.stringify({ ...VISUAL, boneco: 'FEMININO' })]);
    const r = await rodarPartida(banco, await primeiraPartida(), { seed: 11 });
    const lado = r.dados.resultado.times.mandante === 'CAP' ? 'mandante' : 'visitante';
    expect(r.dados.femininas![lado].some(Boolean)).toBe(false);
  }, 30_000);

  it('o Meu Personagem salva o Boneco feminino e os penteados novos; Boneco inválido é recusado', async () => {
    await inscrever('bia', 'ENTRO CAPIVARA GOL');
    const id = await idDe('bia');
    const ok = await banco.transacao((b) => aplicarPerfil(b, id, { visual: { ...VISUAL, boneco: 'FEMININO' } }));
    expect(ok.ok).toBe(true);
    const visual = (await banco.query<{ visual: unknown }>(`SELECT visual FROM jogador WHERE id = $1`, [id])).rows[0]!.visual;
    expect(typeof visual === 'string' ? JSON.parse(visual) : visual).toEqual({ ...VISUAL, boneco: 'FEMININO' });

    const ruim = await banco.transacao((b) => aplicarPerfil(b, id, { visual: { ...VISUAL, boneco: 'OUTRO' } }));
    expect(ruim.ok).toBe(false);

    // Voltar para o masculino tira o Boneco do visual.
    await banco.transacao((b) => aplicarPerfil(b, id, { visual: { ...VISUAL, boneco: 'MASCULINO' } }));
    const depois = (await banco.query<{ visual: unknown }>(`SELECT visual FROM jogador WHERE id = $1`, [id])).rows[0]!.visual;
    expect(typeof depois === 'string' ? JSON.parse(depois) : depois).toEqual(VISUAL);
  }, 30_000);

  it('a Escalação guarda o Boneco da época do jogo e o vídeo recebe; trocar depois não muda a Partida', async () => {
    await inscrever('bia', 'ENTRO CAPIVARA GOL');
    await inscrever('zeca', 'ENTRO CAPIVARA ATA');
    const bia = await idDe('bia');
    await banco.transacao((b) => aplicarPerfil(b, bia, { visual: { ...VISUAL, boneco: 'FEMININO' } }));
    const id = await primeiraPartida();
    const r = await rodarPartida(banco, id, { seed: 11 });
    const lado = r.dados.resultado.times.mandante === 'CAP' ? 'mandante' : 'visitante';
    const doNome = (d: typeof r.dados, u: string) => d.femininas![lado][d.nomes[lado].indexOf(`@${u}`)];
    expect(doNome(r.dados, 'bia')).toBe(true);
    expect(doNome(r.dados, 'zeca')).toBe(false);
    expect(r.dados.femininas![lado]).toHaveLength(r.dados.nomes[lado].length);

    await banco.transacao((b) => aplicarPerfil(b, bia, { visual: VISUAL }));
    const de_novo = await rodarPartida(banco, id, { seed: 11 });
    expect(doNome(de_novo.dados, 'bia')).toBe(true);
  }, 30_000);

  it('migração 047: quem tinha o Coque grátis volta ao Curto; o resto do visual fica', async () => {
    await inscrever('bia', 'ENTRO CAPIVARA GOL');
    await banco.query(`UPDATE jogador SET visual = $1 WHERE username = 'bia'`, [JSON.stringify({ ...VISUAL, penteado: 'COQUE', boneco: 'FEMININO' })]);
    await banco.query(readFileSync(new URL('../migracoes/047_sem_coque_gratis.sql', import.meta.url), 'utf8'));
    const v = (await banco.query<{ visual: unknown }>(`SELECT visual FROM jogador WHERE username = 'bia'`)).rows[0]!.visual;
    expect(typeof v === 'string' ? JSON.parse(v) : v).toEqual({ ...VISUAL, penteado: 'CURTO', boneco: 'FEMININO' });
  }, 30_000);
});
