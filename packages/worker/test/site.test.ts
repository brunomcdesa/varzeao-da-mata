import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES, type JogadorPublico, type LigaPublica, type PartidaPublica, type TecnicoPublico } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { rodarPartida } from '../src/partida.js';
import { fecharRodada } from '../src/resumo.js';
import { DURACAO_AO_VIVO_MS, exportarSite } from '../src/site.js';
import { definirPerfilDoTime } from '../src/perfilDoTime.js';
import { aprovarTecnico, deixarCargo, tecnicoDoTime } from '../src/tecnico.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let n = 0;
let partidas: { id: number; apito: Date }[];
let rodada: number;

beforeEach(async () => {
  banco = await bancoDeTeste();
  await criarTemporada(banco, { numero: 1, primeiraRodada: '2026-11-07', seed: 9 });
  for (const t of TIMES) {
    for (const pos of ['ATA', 'GOL', 'MEI']) {
      const id = `${t}-${pos}`.toLowerCase();
      await processarComentario(
        banco,
        { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: id, username: id, texto: `ENTRO ${t} ${pos}`, comentadoEm: new Date('2026-11-06T12:00:00Z') },
        { rodadaEmVotacao: null },
      );
    }
  }
  rodada = (await banco.query<{ id: number }>(`SELECT id FROM rodada WHERE numero = 1`)).rows[0]!.id;
  partidas = (
    await banco.query<{ id: number; apito_inicial: string | Date }>(`SELECT id, apito_inicial FROM partida WHERE rodada_id = $1 ORDER BY apito_inicial`, [rodada])
  ).rows.map((p) => ({ id: p.id, apito: new Date(p.apito_inicial) }));
  for (const { id } of partidas) await rodarPartida(banco, id, { seed: id * 7 });
  await fecharRodada(banco, rodada);
});
afterEach(async () => {
  await banco.fechar();
});

const minuto = 60_000;

async function exportar(agora: Date) {
  const { arquivos } = await exportarSite(banco, agora);
  return {
    liga: arquivos.get('liga.json') as LigaPublica,
    jogadores: arquivos.get('jogadores.json') as JogadorPublico[],
    tecnicos: arquivos.get('tecnicos.json') as TecnicoPublico[],
    semTime: arquivos.get('sem-time.json') as JogadorPublico[],
    partida: (id: number) => arquivos.get(`partidas/${id}.json`) as PartidaPublica | undefined,
  };
}

describe('dados públicos do site', () => {
  it('Time sem Técnico mostra que ninguém decide, mesmo com Capitão com Vínculo (ADR-0152, ADR-0158)', async () => {
    const agora = new Date(partidas[0]!.apito.getTime() + 4 * 60 * minuto);
    await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora, naJanela: true });
    // Vínculo só para os atacantes, menos o do Tatu.
    const vinculos = new Set(
      (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE username LIKE '%-ata' AND username <> 'tat-ata'`)).rows.map((x) => x.id),
    );
    const liga = (await exportarSite(banco, agora, { vinculos })).arquivos.get('liga.json') as LigaPublica;
    const time = (id: string) => liga.times.find((x) => x.id === id)!;
    expect(time('ONC').decide).toBeUndefined();
    expect(time('TAT').decide).toEqual({ tipo: 'NINGUEM' });
    // O Capitão com Vínculo não decide mais: o Time joga no padrão (ADR-0158).
    expect(time('CAP').decide).toEqual({ tipo: 'NINGUEM' });
    // Sem os Vínculos (publicação do fim do Ao Vivo), não afirma nada.
    expect((await exportar(agora)).liga.times.find((x) => x.id === 'TAT')!.decide).toBeUndefined();
  });

  it('Chance de vitória sai junto com a Escalação, no calendário e na Partida (ADR-0142)', async () => {
    const p = partidas[0]!;
    const antesDoApito = (await exportar(new Date(p.apito.getTime() - 5 * minuto)));
    const c = antesDoApito.partida(p.id)!.chance!;
    expect(c.mandante + c.empate + c.visitante).toBe(100);
    expect(antesDoApito.liga.calendario.find((x) => x.id === p.id)!.chance).toEqual(c);
    // Partida sem Escalação: sem Chance.
    await banco.query(`UPDATE partida SET chance_de_vitoria = NULL WHERE id = $1`, [partidas[1]!.id]);
    expect((await exportar(new Date(p.apito.getTime() - 5 * minuto))).liga.calendario.find((x) => x.id === partidas[1]!.id)!.chance).toBeUndefined();
  });

  it('Sem Time sai do jogadores.json e vai para o sem-time.json, com a Carreira (ADR-0140)', async () => {
    const depois = new Date(partidas.at(-1)!.apito.getTime() + DURACAO_AO_VIVO_MS + minuto);
    await aprovarTecnico(banco, { username: 'onc-ata', time: 'ONC', agora: depois, naJanela: true });
    // Sai do cargo sem voltar (como quem ficou com a Posição cheia).
    await deixarCargo(banco, (await tecnicoDoTime(banco, 'ONC'))!.id, 'TIRADO', depois);
    const { jogadores, tecnicos, semTime } = await exportar(new Date(depois.getTime() + minuto));
    expect(jogadores.some((j) => j.username === 'onc-ata')).toBe(false);
    expect(tecnicos.some((j) => j.username === 'onc-ata')).toBe(false);
    expect(semTime.map((j) => [j.username, j.posicao, j.semTime, j.jogos])).toEqual([['onc-ata', 'ATA', true, 1]]);
  });

  it('Técnicos saem do jogadores.json e vão para o tecnicos.json, com boneco e Carreira (ADR-0122)', async () => {
    const depois = new Date(partidas.at(-1)!.apito.getTime() + DURACAO_AO_VIVO_MS + minuto);
    const antes = (await exportar(depois)).jogadores.find((j) => j.username === 'onc-ata')!;
    expect(antes.jogos).toBe(1);
    await banco.query(`UPDATE jogador_todos SET itens = $2 WHERE username = $1`, ['onc-ata', JSON.stringify({ BONE: 'BONE_DO_TIME' })]);
    const quando = new Date(depois.getTime() + minuto);
    await aprovarTecnico(banco, { username: 'onc-ata', time: 'ONC', agora: quando, naJanela: true });
    await aprovarTecnico(banco, { username: 'seu.tonho', time: 'TAT', agora: quando, naJanela: true });
    const { liga, jogadores, tecnicos } = await exportar(new Date(quando.getTime() + minuto));
    // jogadores.json continua só de quem joga.
    expect(jogadores.some((j) => j.username === 'onc-ata' || j.username === 'seu.tonho')).toBe(false);
    expect(tecnicos.map((t) => [t.username, t.time])).toEqual([
      ['onc-ata', 'ONC'],
      ['seu.tonho', 'TAT'],
    ]);
    const onc = tecnicos[0]!;
    expect(onc.id).toBe(liga.times.find((t) => t.id === 'ONC')!.tecnico!.id);
    expect(onc.tecnicoDesde).toBe(quando.toISOString());
    // A Carreira de quando jogava e os Itens (o boneco da beira do campo).
    expect(onc.jogos).toBe(1);
    expect(onc.historico).toHaveLength(1);
    expect(onc.itens).toEqual({ BONE: 'BONE_DO_TIME' });
    expect(onc).not.toHaveProperty('capitao');
    expect(onc).not.toHaveProperty('cartoes');
    // Quem nunca jogou também aparece, sem números.
    expect(tecnicos[1]!.jogos).toBe(0);
  });

  it('o Perfil do Time oficial vai para o site; Time sem perfil não ganha o campo (ADR-0100)', async () => {
    await definirPerfilDoTime(banco, 'TAM', '@tamanduaofc', { gravar: true });
    const { liga } = await exportar(new Date('2026-11-07T12:00:00Z'));
    expect(liga.times.find((t) => t.id === 'TAM')!.instagram).toBe('tamanduaofc');
    expect(liga.times.find((t) => t.id === 'ONC')).not.toHaveProperty('instagram');
  });

  it('antes do Apito: escalação aparece, resultado e OVR novo não', async () => {
    const p1 = partidas[0]!;
    const { liga, jogadores, partida } = await exportar(new Date(p1.apito.getTime() - 10 * minuto));
    expect(liga.calendario.every((p) => p.situacao === 'AGENDADA' && !p.placar)).toBe(true);
    expect(liga.tabela.every((l) => l.pontos === 0)).toBe(true);
    expect(liga.rodadas[0]!.candidatos).toEqual([]);
    const pub = partida(p1.id)!;
    expect(pub.escalacoes!.mandante.jogadores).toHaveLength(7);
    expect(pub.resultado).toBeNull();
    // Ninguém mostra estatística nem OVR diferente do inicial.
    for (const j of jogadores) {
      expect(j.jogos).toBe(0);
      expect(j.ovr).toBe(j.ovrInicial);
    }
    expect(JSON.stringify(liga) + JSON.stringify(jogadores) + JSON.stringify(pub)).not.toMatch(/"nota"|"lances"/);
  });

  it('durante o Ao Vivo só a Partida que começou é revelada', async () => {
    const p1 = partidas[0]!;
    const { liga, partida } = await exportar(new Date(p1.apito.getTime() + 2 * minuto));
    expect(liga.calendario.find((p) => p.id === p1.id)!.situacao).toBe('AO_VIVO');
    // O placar final não aparece no calendário enquanto o Ao Vivo roda; o lance a lance sim.
    expect(liga.calendario.filter((p) => p.placar)).toHaveLength(0);
    expect(liga.tabela.every((l) => l.jogos === 0)).toBe(true);
    expect(partida(p1.id)!.resultado).not.toBeNull();
    expect(partida(partidas[1]!.id)!.resultado).toBeNull();
  });

  it('depois da Rodada: tabela, estatísticas e Candidatos batem', async () => {
    const ultima = partidas[3]!;
    const { liga, jogadores } = await exportar(new Date(ultima.apito.getTime() + DURACAO_AO_VIVO_MS + minuto));
    expect(liga.calendario.filter((p) => p.situacao === 'ENCERRADA')).toHaveLength(4);
    const golsDaRodada = liga.calendario.reduce((s, p) => s + (p.placar ? p.placar.mandante + p.placar.visitante : 0), 0);
    const golsDaTabela = liga.tabela.reduce((s, l) => s + l.golsPro, 0);
    expect(golsDaTabela).toBe(golsDaRodada);
    expect(jogadores.reduce((s, j) => s + j.gols, 0)).toBeLessThanOrEqual(golsDaRodada);
    expect(liga.rodadas[0]!.candidatos).toHaveLength(5);
    expect(liga.rodadas[0]!.craque).toBeNull(); // votação ainda aberta
    const jogou = jogadores.filter((j) => j.jogos > 0);
    expect(jogou.length).toBe(24);
    for (const j of jogou) {
      expect(j.vitorias + j.empates + j.derrotas).toBe(j.jogos);
      expect(j.ovr).toBe(j.historico.at(-1)!.ovr);
    }
    expect(jogadores.reduce((s, j) => s + j.vezesCandidato, 0)).toBe(5);
  });
});

describe('Time da época na História (ADR-0077)', () => {
  it('quem muda de Time depois continua no Time em que jogou nos Candidatos e na História', async () => {
    const depois = new Date(partidas[partidas.length - 1]!.apito.getTime() + DURACAO_AO_VIVO_MS + minuto);
    const antes = await exportar(depois);
    const candidatos = antes.liga.rodadas[0]!.candidatos.map((c) => [c.jogadorId, c.time]);
    const artilheiro = antes.liga.temporadas.find((t) => t.numero === 1)!.artilheiro!;
    expect(candidatos.length).toBeGreaterThan(0);
    // Rebalanceamento ou Janela: todo mundo vai para um Time que não existia na T1.
    await banco.query(`UPDATE jogador SET time_id = 'JAC'`);
    const agora = await exportar(depois);
    expect(agora.jogadores.every((j) => j.time === 'JAC')).toBe(true);
    expect(agora.liga.rodadas[0]!.candidatos.map((c) => [c.jogadorId, c.time])).toEqual(candidatos);
    expect(agora.liga.temporadas.find((t) => t.numero === 1)!.artilheiro!.time).toBe(artilheiro.time);
    expect(artilheiro.time).not.toBe('JAC');
  });
});

describe('Melhor zagueiro e melhor meia na História (ADR-0113)', () => {
  it('meia de maior nota média com 3+ jogos; sem zagueiro inscrito (só a Base), fica vazio', async () => {
    const vazio = await exportar(new Date(partidas.at(-1)!.apito.getTime() + DURACAO_AO_VIVO_MS + minuto));
    // Com 1 Rodada ninguém tem 3 jogos.
    expect(vazio.liga.temporadas.find((t) => t.numero === 1)!.meia).toBeNull();
    let ultimo = partidas.at(-1)!.apito;
    for (const numero of [2, 3]) {
      const r = (await banco.query<{ id: number }>(`SELECT id FROM rodada WHERE numero = $1`, [numero])).rows[0]!.id;
      const ps = (await banco.query<{ id: number; apito_inicial: string | Date }>(`SELECT id, apito_inicial FROM partida WHERE rodada_id = $1 ORDER BY apito_inicial`, [r])).rows;
      for (const p of ps) {
        await rodarPartida(banco, p.id, { seed: p.id * 7 });
        ultimo = new Date(p.apito_inicial);
      }
    }
    const { liga, jogadores } = await exportar(new Date(ultimo.getTime() + DURACAO_AO_VIVO_MS + minuto));
    const t1 = liga.temporadas.find((t) => t.numero === 1)!;
    expect(t1.zagueiro).toBeNull();
    const meia = t1.meia!;
    expect(meia.posicao).toBe('MEI');
    expect(meia.jogos).toBeGreaterThanOrEqual(3);
    const media = (j: JogadorPublico) => j.historico.reduce((s, h) => s + h.nota, 0) / j.historico.length;
    const meias = jogadores.filter((j) => j.posicao === 'MEI' && j.historico.length >= 3);
    const melhor = Math.max(...meias.map(media));
    expect(meia.notaMedia).toBeCloseTo(melhor, 2);
    expect(meia.assistencias).toBe(jogadores.find((j) => j.id === meia.jogadorId)!.assistencias);
    // Mais assistências: o maior número da Temporada.
    expect(t1.assistente!.assistencias).toBe(Math.max(...jogadores.map((j) => j.assistencias)));
  });
});
