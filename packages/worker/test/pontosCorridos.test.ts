import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MOEDAS, TIMES_DA_EXPANSAO, TIMES_FUNDADORES, TIMES_NOVOS, ordemDaUltimaRodada, ordenarPontosCorridos, timesQueCaem, tituloGarantido, turnoDaRodada, type BrigaPeloMataMata, type LigaPublica, type LinhaDaBriga, type PartidaPublica, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { brigaDe } from '../src/briga.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario, transferirJogador } from '../src/coletar.js';
import { ajustarUltimaRodada, avancarMataMata, campeao } from '../src/mataMata.js';
import { atualizarConquistas, pagarRodada, pagarTitulos } from '../src/moedas.js';
import { legendaDoResumo } from '../src/jobs.js';
import { dadosDoResumo, fecharRodada, rodadaEmVotacao } from '../src/resumo.js';
import { seriesDaTemporada } from '../src/series.js';
import { exportarSite } from '../src/site.js';
import { timesDaSupercopa } from '../src/supercopa.js';
import { tabela } from '../src/tabela.js';
import { rodarPartida } from '../src/partida.js';
import { VERSAO_SIM_T5 } from '@liga/sim';
import { RoteiroResumo, narracaoDoResumo } from '@liga/renderer';
import { bancoDeTeste } from './banco-de-teste.js';

const A = [...TIMES_FUNDADORES, ...TIMES_DA_EXPANSAO.slice(0, 2)] as TimeId[];
const B = [...TIMES_NOVOS, ...TIMES_DA_EXPANSAO.slice(2)] as TimeId[];
const linha = (time: TimeId, pontos: number, vitorias = 0, saldo = 0, golsPro = 0): LinhaDaBriga => ({ time, pontos, vitorias, saldo, golsPro });

describe('regras puras dos pontos corridos (ADR-0187)', () => {
  it('3 sobem e 3 caem a partir da T5; antes, 2', () => {
    expect(timesQueCaem({ temSerieB: true, porGrupo: false, temporada: 5 })).toBe(3);
    expect(timesQueCaem({ temSerieB: true, porGrupo: false, temporada: 4 })).toBe(2);
    expect(timesQueCaem({ temSerieB: true, porGrupo: false })).toBe(2);
  });

  it('desempata por confronto direto (pontos e saldo) depois dos gols marcados', () => {
    const iguais = [linha('ARA', 10, 3, 2, 8), linha('TUC', 10, 3, 2, 8), linha('ONC', 10, 3, 3, 8)];
    const ordem = (jogos: Parameters<typeof ordenarPontosCorridos>[1]) => ordenarPontosCorridos(iguais, jogos).map((l) => l.time);
    expect(ordem([{ mandante: 'TUC', visitante: 'ARA', gm: 1, gv: 0 }])).toEqual(['ONC', 'TUC', 'ARA']);
    // Uma vitória para cada: vale o saldo entre eles; o jogo contra a Onça não conta.
    expect(
      ordem([
        { mandante: 'TUC', visitante: 'ARA', gm: 1, gv: 0 },
        { mandante: 'ARA', visitante: 'TUC', gm: 3, gv: 0 },
        { mandante: 'ONC', visitante: 'ARA', gm: 9, gv: 0 },
      ]),
    ).toEqual(['ONC', 'ARA', 'TUC']);
  });

  it('empate total vai para o sorteio: sempre o mesmo com os mesmos placares, e a sigla não decide', () => {
    const primeiros = new Set<TimeId>();
    for (let k = 0; k < 20; k++) {
      const jogos = [{ mandante: 'ARA', visitante: 'TUC', gm: 1, gv: 1 }, { mandante: 'ONC', visitante: 'CAP', gm: k, gv: 0 }] as const;
      const a = ordenarPontosCorridos([linha('ARA', 1), linha('TUC', 1)], jogos);
      expect(ordenarPontosCorridos([linha('TUC', 1), linha('ARA', 1)], [...jogos].reverse())).toEqual(a);
      primeiros.add(a[0]!.time);
    }
    expect(primeiros.size).toBe(2);
    expect(ordenarPontosCorridos([linha('TUC', 0), linha('ARA', 0)], []).map((l) => l.time)).toEqual(['ARA', 'TUC']);
  });

  it('o título só é garantido quando ninguém mais alcança', () => {
    const faltam = [{ mandante: 'ONC', visitante: 'CAP' }, { mandante: 'TAT', visitante: 'TAM' }] as const;
    expect(tituloGarantido([linha('ONC', 10, 3), linha('CAP', 6, 2), linha('TAT', 3), linha('TAM', 0)], faltam)).toBe('ONC');
    expect(tituloGarantido([linha('ONC', 10, 3), linha('CAP', 8, 2), linha('TAT', 3), linha('TAM', 0)], faltam)).toBeNull();
    // Alcança em pontos e em vitórias: ainda depende do saldo.
    expect(tituloGarantido([linha('ONC', 9, 3), linha('CAP', 3, 1), linha('TAT', 6, 2), linha('TAM', 0)], faltam)).toBeNull();
    // Alcança em pontos, mas nunca em vitórias: garantido pela conta exata.
    expect(tituloGarantido([linha('ONC', 9, 3), linha('CAP', 3, 1), linha('TAT', 6, 1), linha('TAM', 0)], faltam)).toBe('ONC');
  });

  it('na última Rodada, o jogo do líder é o último, e antes dele o de quem ainda briga', () => {
    const t = [linha('ONC', 40, 12), linha('CAP', 38, 11), linha('TAT', 30, 9), linha('TAM', 25, 8), linha('PRE', 24, 7), linha('SAG', 23, 7), linha('TUC', 15, 4), linha('ARA', 14, 4), linha('GAT', 8, 2), linha('RAT', 3, 1)] as LinhaDaBriga[];
    const jogos = [{ mandante: 'ONC', visitante: 'RAT' }, { mandante: 'TUC', visitante: 'GAT' }, { mandante: 'CAP', visitante: 'PRE' }, { mandante: 'TAT', visitante: 'SAG' }, { mandante: 'TAM', visitante: 'ARA' }] as { mandante: TimeId; visitante: TimeId }[];
    const ordem = ordemDaUltimaRodada(t, jogos, 'A').map((j) => j.mandante);
    expect(ordem.slice(-2)).toEqual(['CAP', 'ONC']);
    // Tucano e Arara brigam contra a queda: depois do jogo que não vale nada.
    expect(ordem[0]).toBe('TAT');
  });

  it('turnos: 1 até a 9, 2 da 10 em diante', () => {
    expect([1, 9, 10, 18].map((r) => turnoDaRodada(r, 18))).toEqual([1, 1, 2, 2]);
  });
});

describe('Temporada em pontos corridos no banco (ADR-0187)', () => {
  let banco: Banco;
  let t: number;
  beforeEach(async () => {
    banco = await bancoDeTeste();
    t = await criarTemporada(banco, { numero: 5, primeiraRodada: '2027-01-03', seed: 7, series: { A, B } });
  });
  afterEach(async () => {
    await banco.fechar();
  });

  type Jogo = { id: number; rodada_id: number; mandante: TimeId; visitante: TimeId; serie: 'A' | 'B'; apito: Date; numero: number };
  const jogosDa = async (numero?: number) =>
    (
      await banco.query<Jogo>(
        `SELECT p.id, p.rodada_id, p.mandante_id AS mandante, p.visitante_id AS visitante, p.serie, p.apito_inicial AS apito, r.numero FROM partida p JOIN rodada r ON r.id = p.rodada_id
         WHERE r.temporada_id = $1 AND r.fase = 'LIGA' AND ($2::int IS NULL OR r.numero = $2) ORDER BY p.apito_inicial, p.id`,
        [t, numero ?? null],
      )
    ).rows;
  /** Vence sempre quem vem antes na lista da Série: a tabela final é a ordem dela. */
  const forca = (x: TimeId) => (A.includes(x) ? A.indexOf(x) : B.indexOf(x));
  const jogar = async (j: Jogo) => {
    const [gm, gv] = forca(j.mandante) < forca(j.visitante) ? [1, 0] : [0, 1];
    await banco.query(`UPDATE partida SET status = 'SIMULADA', gols_mandante = $2, gols_visitante = $3, resultado = $4 WHERE id = $1`, [
      j.id, gm, gv, JSON.stringify({ times: { mandante: j.mandante, visitante: j.visitante }, gols: { mandante: gm, visitante: gv }, vencedor: gm ? 'mandante' : 'visitante', desempenhos: [], lances: [] }),
    ]);
  };
  const jogarAte = async (n: number) => {
    for (const j of await jogosDa()) if (j.numero <= n) await jogar(j);
  };

  it('18 Rodadas depois da Copa, uma por dia, e cada par joga em casa e fora', async () => {
    const jogos = await jogosDa();
    expect(jogos).toHaveLength(180);
    expect(Math.max(...jogos.map((j) => j.numero))).toBe(18);
    expect(new Set(jogos.map((j) => `${j.mandante}x${j.visitante}`)).size).toBe(180);
    for (const j of jogos) expect(jogos.some((x) => x.mandante === j.visitante && x.visitante === j.mandante && Math.abs(x.numero - j.numero) === 9)).toBe(true);
    const dias = new Set(jogos.map((j) => new Date(j.apito).toISOString().slice(0, 10)));
    expect([...dias].sort()[0]).toBe('2027-01-08');
    expect([...dias].sort().at(-1)).toBe('2027-01-25');
  });

  it('sem Semifinais: com a 18ª jogada a Temporada encerra, e o 1º de cada tabela é o campeão', async () => {
    await jogarAte(17);
    expect(await avancarMataMata(banco, t)).toBe('NADA');
    expect(await campeao(banco, t)).toBeNull();
    for (const j of await jogosDa(18)) await jogar(j);
    expect((await tabela(banco, t, 'A')).map((l) => l.time)).toEqual(A);
    expect(await avancarMataMata(banco, t)).toBe('TEMPORADA_ENCERRADA');
    expect(await avancarMataMata(banco, t)).toBe('NADA');
    expect((await banco.query(`SELECT status, campeao_id, campeao_b_id FROM temporada WHERE id = $1`, [t])).rows[0]).toEqual({ status: 'ENCERRADA', campeao_id: A[0], campeao_b_id: B[0] });
    expect((await banco.query(`SELECT 1 FROM rodada WHERE temporada_id = $1 AND fase = 'MATA_MATA' AND numero < 100`, [t])).rows).toHaveLength(0);

    // A virada: caem os 3 últimos da A e sobem os 3 primeiros da B. Campeão nos dois: o vice é o 2º da tabela.
    await banco.query(`UPDATE temporada SET campeao_copa_id = $2 WHERE id = $1`, [t, A[0]]);
    expect(await timesDaSupercopa(banco, 6)).toEqual([A[0], A[1]]);
    const t6 = await criarTemporada(banco, { numero: 6, primeiraRodada: '2027-01-30', seed: 8 });
    const s = await seriesDaTemporada(banco, t6);
    expect([...s.A].sort()).toEqual([...A.slice(0, 7), ...B.slice(0, 3)].sort());
    expect([...s.B].sort()).toEqual([...B.slice(3), ...A.slice(7)].sort());
  });

  it('na véspera, o jogo do líder de cada Série vai para o último horário dela; depois disso nada muda', async () => {
    await jogarAte(16);
    const vespera = new Date('2027-01-24T22:00:00Z');
    expect(await ajustarUltimaRodada(banco, t, vespera)).toBe(false);
    await jogarAte(17);
    const antes = (await jogosDa(18)).map((j) => new Date(j.apito).toISOString());
    await ajustarUltimaRodada(banco, t, vespera);
    const depois = await jogosDa(18);
    expect(depois.map((j) => new Date(j.apito).toISOString())).toEqual(antes);
    for (const [serie, lider, hora] of [['A', A[0]!, '21:00'], ['B', B[0]!, '16:00']] as const) {
      const ultimo = depois.filter((j) => j.serie === serie).at(-1)!;
      expect([ultimo.mandante, ultimo.visitante]).toContain(lider);
      expect(new Date(ultimo.apito).toISOString()).toBe(`2027-01-25T${hora}:00.000Z`);
    }
    expect(await ajustarUltimaRodada(banco, t, vespera)).toBe(false);
    expect(await ajustarUltimaRodada(banco, t, new Date('2027-01-25T11:30:00Z'))).toBe(false);
  });

  it('Salário de 5 na Liga e 10 na Copa; o Título paga 50 e a votação da última Rodada é a da Temporada', async () => {
    await processarComentario(banco, { igCommentId: 'c', igMediaId: 'm', igUserId: 'u', username: 'zeca', texto: `ENTRO ${A[0]} ATACANTE`, comentadoEm: new Date('2027-01-01T12:00:00Z') }, { rodadaEmVotacao: null });
    const id = (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE username = 'zeca'`)).rows[0]!.id;
    const salarios = async () => (await banco.query<{ valor: number }>(`SELECT valor FROM lancamento_moedas WHERE jogador_id = $1 AND tipo = 'SALARIO' ORDER BY id`, [id])).rows.map((x) => Number(x.valor));
    const copa = (await banco.query<{ id: number }>(`SELECT r.id FROM rodada r WHERE r.temporada_id = $1 AND r.fase = 'MATA_MATA' ORDER BY r.data LIMIT 1`, [t])).rows[0]!.id;
    await banco.transacao((b) => pagarRodada(b, copa));
    const [primeira] = await jogosDa(1);
    await banco.transacao((b) => pagarRodada(b, primeira!.rodada_id));
    expect(await salarios()).toEqual([MOEDAS.SALARIO, 5]);

    // Três Partidas de verdade do Time, para concorrer a Craque da Temporada; o resto, de mentira.
    const dele = (await jogosDa()).filter((j) => [j.mandante, j.visitante].includes(A[0]!)).slice(0, 3);
    for (const j of dele) await rodarPartida(banco, j.id, { seed: 5 });
    for (const j of dele) await banco.query(`UPDATE partida SET gols_mandante = $2, gols_visitante = $3 WHERE id = $1`, [j.id, j.mandante === A[0] ? 9 : 0, j.visitante === A[0] ? 9 : 0]);
    for (const j of await jogosDa()) if (!dele.some((d) => d.id === j.id)) await jogar(j);
    const ultima = (await jogosDa(18))[0]!.rodada_id;
    await fecharRodada(banco, ultima);
    const nota = (await banco.query<{ nota: string; media: string }>(`SELECT c.nota, (SELECT round(avg(e.nota), 2) FROM escalacao e WHERE e.jogador_id = c.jogador_id) AS media FROM candidato c WHERE c.rodada_id = $1 AND c.jogador_id = $2`, [ultima, id])).rows[0]!;
    expect(Number(nota.nota)).toBe(Number(nota.media));
    expect(await rodadaEmVotacao(banco)).toBe(ultima);

    expect(await avancarMataMata(banco, t)).toBe('TEMPORADA_ENCERRADA');
    await banco.transacao((b) => pagarTitulos(b, t));
    await atualizarConquistas(banco);
    expect((await banco.query(`SELECT valor FROM lancamento_moedas WHERE jogador_id = $1 AND tipo = 'TITULO'`, [id])).rows.map((x) => Number((x as { valor: number }).valor))).toEqual([50]);
    expect((await banco.query(`SELECT 1 FROM conquista WHERE jogador_id = $1 AND codigo = 'PRIMEIRO_TITULO'`, [id])).rows).toHaveLength(1);
  });

  it('metade do ganho de Habilidade na Liga, sem o Ganho maior e com a Jogada em passos em toda Partida, na versão da T5 (ADR-0207, ADR-0214)', async () => {
    const [liga] = await jogosDa(1);
    const copa = (await banco.query<{ id: number }>(`SELECT p.id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.copa_etapa = 'CLASSICO' ORDER BY p.id LIMIT 1`, [t])).rows[0]!;
    const versao = async (id: number) => {
      await rodarPartida(banco, id, { seed: 3 });
      return (await banco.query<{ versao_sim: number }>(`SELECT versao_sim FROM partida WHERE id = $1`, [id])).rows[0]!.versao_sim;
    };
    expect(await versao(liga!.id)).toBe(VERSAO_SIM_T5);
    expect(await versao(copa.id)).toBe(VERSAO_SIM_T5);
  });

  it('Estádio do mandante na Liga, no vídeo e no site; a Copa fica no Campo do Varzeão (ADR-0231)', async () => {
    const [liga] = await jogosDa(1);
    const copa = (await banco.query<{ id: number }>(`SELECT p.id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.copa_etapa = 'CLASSICO' ORDER BY p.id LIMIT 1`, [t])).rows[0]!;
    const noVideo = async (id: number) => {
      let estadio: TimeId | undefined;
      await rodarPartida(banco, id, { seed: 3, gravar: { gravador: async (d) => void (estadio = d.estadio), saida: 'x.mp4' } });
      return estadio;
    };
    expect(await noVideo(liga!.id)).toBe(liga!.mandante);
    expect(await noVideo(copa.id)).toBeUndefined();
    const { arquivos } = await exportarSite(banco, new Date('2027-01-26T01:00:00Z'));
    expect((arquivos.get(`partidas/${liga!.id}.json`) as PartidaPublica).estadio).toBe(liga!.mandante);
    expect(arquivos.get(`partidas/${copa.id}.json`)).not.toHaveProperty('estadio');
  });

  it('uma Transferência por turno, sem acumular', async () => {
    await processarComentario(banco, { igCommentId: 'c', igMediaId: 'm', igUserId: 'u', username: 'zeca', texto: `ENTRO ${A[0]} ATACANTE`, comentadoEm: new Date('2027-01-01T12:00:00Z') }, { rodadaEmVotacao: null });
    const id = (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE username = 'zeca'`)).rows[0]!.id;
    // Copa já decidida: as trocas reabrem.
    await banco.query(`UPDATE temporada SET campeao_copa_id = $2 WHERE id = $1`, [t, A[5]]);
    const trocar = async (time: TimeId, quando: string) => transferirJogador(banco, id, { times: [time] }, { quando: new Date(quando), ref: quando, semAceite: true });
    expect((await trocar(A[1]!, '2027-01-10T12:00:00Z')).resultado).toBe('TRANSFERIDO');
    const negada = await trocar(A[2]!, '2027-01-12T12:00:00Z');
    expect(negada.resultado).toBe('TRANSFERENCIA_USADA');
    expect(negada.mensagem).toContain('segundo turno');
    expect((await trocar(A[2]!, '2027-01-18T12:00:00Z')).resultado).toBe('TRANSFERIDO');
    expect((await trocar(A[3]!, '2027-01-19T12:00:00Z')).mensagem).toContain('próxima temporada');
  });

  it('Resumo: Chances de título, acesso e queda da metade em diante, sem Semifinal', async () => {
    await jogarAte(8);
    expect((await dadosDoResumo(banco, (await jogosDa(8))[0]!.rodada_id)).chances).toBeUndefined();
    await jogarAte(9);
    const d = await dadosDoResumo(banco, (await jogosDa(9))[0]!.rodada_id);
    expect(d.corridos).toEqual({ rodadas: 18, sobem: 3, ultima: false });
    expect(d.jaCampeao).toBeUndefined();
    const [a, b] = d.chances!;
    expect([a!.corridos, a!.serie, a!.caem, b!.corridos, b!.serie, b!.caem, b!.classificam]).toEqual([true, 'A', 3, true, 'B', 0, 3]);
    expect(a!.times.reduce((s, x) => s + x.semifinal, 0)).toBeCloseTo(1, 1);
    expect(b!.times.reduce((s, x) => s + x.acesso!, 0)).toBeCloseTo(3, 1);
    expect(a!.times[0]!.semifinal).toBeGreaterThan(a!.times[2]!.semifinal);
    expect(a!.times[9]!.queda).toBeGreaterThan(0.5);
  });

  it('Resumo: o título garantido sai uma vez só, na Rodada em que ele é certo', async () => {
    // O 1º de cada Série ganha todas; o 2º perde só dele. Descobre a Rodada pela conta dos pontos.
    const vezes: { rodada: number; serie: string | undefined; time: TimeId; faltam: number }[] = [];
    for (let n = 1; n <= 17; n++) {
      for (const j of await jogosDa(n)) await jogar(j);
      const d = await dadosDoResumo(banco, (await jogosDa(n))[0]!.rodada_id);
      for (const j of d.jaCampeao ?? []) vezes.push({ rodada: n, serie: j.serie, time: j.time, faltam: j.faltam });
      if (d.jaCampeao?.length) {
        expect(legendaDoResumo(d)).toContain('já é campeão da Série');
        expect(d.chances!.find((c) => c.serie === d.jaCampeao![0]!.serie)!.times[0]!.certezaSemifinal).toBe('GARANTIDO');
      }
    }
    expect(vezes.map((v) => v.serie).sort()).toEqual(['A', 'B']);
    for (const v of vezes) {
      expect(v.time).toBe(v.serie === 'A' ? A[0] : B[0]);
      expect(v.faltam).toBe(18 - v.rodada);
    }
  });

  it('Resumo da última Rodada: campeões, quem sobe e quem cai, sem Chances e sem Final', async () => {
    await jogarAte(18);
    await avancarMataMata(banco, t);
    const ultima = (await jogosDa(18))[0]!.rodada_id;
    await fecharRodada(banco, ultima);
    const d = await dadosDoResumo(banco, ultima);
    expect([d.campeao, d.campeaoB, d.votacao, d.corridos!.ultima, d.chances, d.jaCampeao]).toEqual([A[0], B[0], 'TEMPORADA', true, undefined, undefined]);
    const cartelas = new RoteiroResumo(d).segmentos.map((s) => s.cartela);
    expect(cartelas).toContain('ACESSO');
    expect(cartelas).not.toContain('CHANCES');
    const textos = [...narracaoDoResumo(new RoteiroResumo(d)).map((f) => f.texto), legendaDoResumo(d)].join('\n');
    expect(textos).not.toMatch(/Semifinal|Mata-mata|Final/i);
    expect(textos).toContain('Sobem para a Série A');
    expect(legendaDoResumo(d)).toContain('Quem é o Craque da Temporada');
  });

  it('a Briga da Partida sai do banco e do site, com o acesso na B e a queda na A', async () => {
    await jogarAte(17);
    const ultimos = await jogosDa(18);
    const daA = ultimos.find((j) => j.serie === 'A')!;
    const daB = ultimos.find((j) => j.serie === 'B')!;
    expect(await brigaDe(banco, daA.id)).toMatchObject({ serie: 'A', caem: 3, corridos: { sobem: 0 } });
    expect(await brigaDe(banco, daB.id)).toMatchObject({ serie: 'B', corridos: { sobem: 3 } });
    expect(await brigaDe(banco, (await jogosDa(3))[0]!.id)).toBeNull();
    for (const j of ultimos) await jogar(j);
    const derradeiro = ultimos.filter((j) => j.serie === 'A').at(-1)!;
    expect((await brigaDe(banco, derradeiro.id))!.corridos!.jogados).toHaveLength(89);
    const site = await exportarSite(banco, new Date('2027-01-26T01:00:00Z'));
    const publica = [...site.arquivos].find(([nome]) => nome.endsWith(`/${derradeiro.id}.json`))![1] as { briga?: BrigaPeloMataMata };
    // A ordem dos placares muda entre os dois (a conta não depende dela).
    const emOrdem = (b: BrigaPeloMataMata) => ({ ...b, corridos: { ...b.corridos!, jogados: b.corridos!.jogados!.map((x) => `${x.mandante} ${x.gm}x${x.gv} ${x.visitante}`).sort() } });
    expect(emOrdem(publica.briga!)).toEqual(emOrdem((await brigaDe(banco, derradeiro.id))!));
  });

  it('o site mostra o campeão assim que o título é certo, e o vice e a História sem Final', async () => {
    const ligaEm = async (quando: string) => (await exportarSite(banco, new Date(quando))).arquivos.get('liga.json') as LigaPublica;
    await jogarAte(16);
    const l = await ligaEm('2027-01-23T23:00:00Z');
    expect(l.caem).toBe(3);
    // 16 vitórias do 1º contra 15 - 2 do 2º: faltam 2 Rodadas e ele já não alcança.
    const [um, dois] = l.tabela;
    expect(l.pontosCorridos).toEqual({ rodadas: 18, sobem: 3, campeao: um!.pontos > dois!.pontos + 6 ? A[0] : null, campeaoB: l.pontosCorridos!.campeaoB });
    await jogarAte(18);
    await avancarMataMata(banco, t);
    const fim = await ligaEm('2027-01-26T01:00:00Z');
    expect(fim.pontosCorridos).toMatchObject({ campeao: A[0], campeaoB: B[0] });
    const h = fim.temporadas.find((x) => x.numero === 5)!;
    expect([h.campeao, h.vice, h.final, h.serieB!.campeao, h.serieB!.vice]).toEqual([A[0], A[1], null, B[0], B[1]]);
  });
});
