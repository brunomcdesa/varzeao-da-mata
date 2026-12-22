/**
 * Job `resumo` (18h10): fecha a Rodada com os Candidatos a Craque e junta o que o Reels
 * do Resumo da Rodada mostra: placares, tabela, Novos Contratados e Candidatos.
 */
import { type EtapaDaCopa, type PremioDoMundial, edicaoDoMundial, nomeDaFaseDoMundial, RODADA_DA_FINAL_DO_MUNDIAL, CANDIDATOS_POR_SERIE, CLASSIFICAM_POR_GRUPO, GRUPOS, PRIMEIRA_TEMPORADA_COM_PONTOS_CORRIDOS, SERIES, VAGAS_NO_MATA_MATA, chancesDaTabela, chancesNosPontosCorridos, resumoMostraChances, etapaDa, numeroDoCandidato, rotuloDoCandidato, timesQueCaem, timesQueTrocamDeSerie, tituloGarantido, type Posicao, type Serie, type TimeId } from '@liga/shared';
import { premiadosDoMundial } from './mundial.js';
import { destinosDoResumo } from './copa.js';
import type { Banco } from './banco.js';
import { FUSO_BRASILIA } from './calendario.js';
import type { DadosDoResumo } from '@liga/renderer';
import { destaquesDaRodadaNoBanco } from './destaques.js';
import { SQL_RODADA_DA_FINAL, SQL_RODADA_DECISIVA, ehDePontosCorridos, gruposDaTemporada, seriesDaTemporada } from './series.js';
import { tabela } from './tabela.js';

/** Candidatos a Craque por Série em cada Rodada. */
export const CANDIDATOS_POR_RODADA = CANDIDATOS_POR_SERIE;
/** Horário do Resumo da Rodada (Brasília): marca a virada de um dia de Inscrições para o outro. */
export const HORA_DO_RESUMO = 19;

export type { DadosDoResumo } from '@liga/renderer';

/**
 * A vaga em que o Candidato jogou na Rodada (a do jogo de maior Nota, fora os Amistosos). A Nota
 * é calculada pela vaga, então a cartela mostra a vaga, e não a Posição do cadastro (ADR-0134).
 */
const SQL_VAGA_NA_RODADA = `(SELECT d->>'posicao' FROM partida p
    CROSS JOIN LATERAL jsonb_array_elements(p.resultado->'desempenhos') d
   WHERE p.rodada_id = c.rodada_id AND NOT p.amistoso AND d->>'jogadorId' = j.id::text
   ORDER BY (d->>'nota')::numeric DESC, p.apito_inicial LIMIT 1)`;

/** Posição mostrada na cartela: a vaga, com a do cadastro quando ele jogou fora dela. */
function vagaDoCandidato(cadastro: Posicao, vaga: Posicao | null): { posicao: Posicao; posicaoDeOrigem?: Posicao } {
  return vaga && vaga !== cadastro ? { posicao: vaga, posicaoDeOrigem: cadastro } : { posicao: cadastro };
}

/** Para concorrer a Craque da Temporada é preciso ter jogado pelo menos isso. */
export const MIN_JOGOS_CRAQUE_DA_TEMPORADA = 3;

async function ehFinal(banco: Banco, rodadaId: number): Promise<{ final: boolean; copa: boolean; temporadaId: number; mundial: boolean }> {
  const r = (await banco.query<{ fase: 'LIGA' | 'MATA_MATA'; numero: number; temporada_id: number; decisiva: boolean }>(`SELECT r.fase, r.numero, r.temporada_id, ${SQL_RODADA_DECISIVA()} AS decisiva FROM rodada r WHERE r.id = $1`, [rodadaId])).rows[0]!;
  const etapa = etapaDa(r.fase, r.numero);
  // A Supercopa (ADR-0118) segue a Copa: uma lista só de Candidatos, das duas Séries.
  // Nos pontos corridos (ADR-0187), a que decide é a última Rodada da Liga.
  return { final: r.decisiva, copa: etapa === 'COPA' || etapa === 'SUPERCOPA', temporadaId: r.temporada_id, mundial: etapa === 'MUNDIAL' };
}

/** As Séries que jogaram na Rodada (A, ou A e B). */
async function seriesDaRodada(banco: Banco, rodadaId: number): Promise<Serie[]> {
  const tem = new Set((await banco.query<{ serie: Serie }>(`SELECT DISTINCT serie FROM partida WHERE rodada_id = $1 AND NOT amistoso`, [rodadaId])).rows.map((r) => r.serie));
  return SERIES.filter((x) => tem.has(x));
}

/** Gols do Jogador na Rodada ($1), sem Amistoso: desempate dos Candidatos (ADR-0188). */
const golsNaRodada = (jogador: string) => `(SELECT coalesce(sum((d->>'gols')::int), 0) FROM partida g
           CROSS JOIN LATERAL jsonb_array_elements(g.resultado->'desempenhos') d
          WHERE g.rodada_id = $1 AND NOT g.amistoso AND d->>'jogadorId' = ${jogador}::text)`;

/**
 * Candidatos a Craque, em cada Série: as 5 maiores Notas da Rodada entre Jogadores (a Base
 * não concorre). Na Final, os Candidatos são a Craque da Temporada: as 5 maiores notas médias
 * da Temporada na Série entre quem jogou nela pelo menos MIN_JOGOS_CRAQUE_DA_TEMPORADA vezes
 * (só jogos da Série: a Copa não conta, ADR-0088). No dia da Copa, uma lista só com as 5 maiores
 * Notas do dia, das duas Séries juntas (guardada como Série A, votada só pelo número).
 * Nota igual: quem fez mais gols na Rodada fica na frente (ADR-0188).
 */
export async function fecharRodada(banco: Banco, rodadaId: number): Promise<void> {
  const { final, copa, temporadaId, mundial } = await ehFinal(banco, rodadaId);
  // Mundial da Mata (ADR-0207): sem Craque; os prêmios individuais saem na Final.
  if (mundial) return;
  if (copa) {
    await banco.query(
      `INSERT INTO candidato (rodada_id, jogador_id, nota, serie)
       SELECT $1, e.jogador_id, max(e.nota), 'A'
       FROM escalacao e JOIN partida p ON p.id = e.partida_id
       WHERE p.rodada_id = $1 AND NOT p.amistoso AND e.jogador_id IS NOT NULL AND e.nota IS NOT NULL
       GROUP BY e.jogador_id
       ORDER BY max(e.nota) DESC, ${golsNaRodada('e.jogador_id')} DESC, e.jogador_id
       LIMIT $2
       ON CONFLICT DO NOTHING`,
      [rodadaId, CANDIDATOS_POR_RODADA],
    );
    await numerarCandidatos(banco, rodadaId, 'A');
    return;
  }
  for (const serie of await seriesDaRodada(banco, rodadaId)) {
    if (final) {
      await banco.query(
        `INSERT INTO candidato (rodada_id, jogador_id, nota, serie)
         SELECT $1, e.jogador_id, round(avg(e.nota), 2), $5
         FROM escalacao e JOIN partida p ON p.id = e.partida_id JOIN rodada r ON r.id = p.rodada_id
         WHERE r.temporada_id = $2 AND p.serie = $5 AND p.copa_etapa IS NULL AND NOT p.amistoso AND e.jogador_id IS NOT NULL AND e.nota IS NOT NULL
         GROUP BY e.jogador_id
         HAVING count(*) >= $4
         ORDER BY avg(e.nota) DESC, count(*) DESC, e.jogador_id
         LIMIT $3
         ON CONFLICT DO NOTHING`,
        [rodadaId, temporadaId, CANDIDATOS_POR_RODADA, MIN_JOGOS_CRAQUE_DA_TEMPORADA, serie],
      );
    } else {
      await banco.query(
        `INSERT INTO candidato (rodada_id, jogador_id, nota, serie)
         SELECT $1, e.jogador_id, max(e.nota), $3
         FROM escalacao e JOIN partida p ON p.id = e.partida_id
         WHERE p.rodada_id = $1 AND p.serie = $3 AND NOT p.amistoso AND e.jogador_id IS NOT NULL AND e.nota IS NOT NULL
         GROUP BY e.jogador_id
         ORDER BY max(e.nota) DESC, ${golsNaRodada('e.jogador_id')} DESC, e.jogador_id
         LIMIT $2
         ON CONFLICT DO NOTHING`,
        [rodadaId, CANDIDATOS_POR_RODADA, serie],
      );
    }
    await numerarCandidatos(banco, rodadaId, serie);
  }
}

/**
 * Número de cada Candidato na votação (1 = maior nota da Série), o que se comenta para votar.
 * Na B, o número guardado vai de 6 a 10 (o público vê B1 a B5).
 */
async function numerarCandidatos(banco: Banco, rodadaId: number, serie: Serie): Promise<void> {
  await banco.query(
    `UPDATE candidato c SET numero = x.n + $3
     FROM (SELECT jogador_id, row_number() OVER (ORDER BY nota DESC, ${golsNaRodada('candidato.jogador_id')} DESC, jogador_id) AS n FROM candidato WHERE rodada_id = $1 AND serie = $2) x
     WHERE c.rodada_id = $1 AND c.jogador_id = x.jogador_id`,
    [rodadaId, serie, numeroDoCandidato(serie, 0)],
  );
}

function horaBrasilia(d: Date): number {
  return (d.getUTCHours() + FUSO_BRASILIA + 24) % 24;
}

export async function dadosDoResumo(banco: Banco, rodadaId: number, o: { maxNovos?: number } = {}): Promise<DadosDoResumo> {
  const r = (
    await banco.query<{ temporada_id: number; temporada: number; numero: number; fase: 'LIGA' | 'MATA_MATA'; data: string | Date }>(
      `SELECT r.temporada_id, t.numero AS temporada, r.numero, r.fase, r.data FROM rodada r JOIN temporada t ON t.id = r.temporada_id WHERE r.id = $1`,
      [rodadaId],
    )
  ).rows[0];
  if (!r) throw new Error(`Rodada ${rodadaId} não existe`);

  const { final } = await ehFinal(banco, rodadaId);
  const todosOsPlacares = (
    await banco.query<{ mandante_id: TimeId; visitante_id: TimeId; gols_mandante: number; gols_visitante: number; penaltis: { placar: { mandante: number; visitante: number } } | null; apito_inicial: string | Date; serie: Serie; amistoso: boolean; copa_etapa: EtapaDaCopa | 'SUPERCOPA' | null }>(
      `SELECT mandante_id, visitante_id, gols_mandante, gols_visitante, penaltis, apito_inicial, serie, amistoso, copa_etapa
       FROM partida WHERE rodada_id = $1 AND gols_mandante IS NOT NULL ORDER BY (copa_etapa IS NULL AND serie = 'B'), apito_inicial`,
      [rodadaId],
    )
  ).rows;
  // Amistosos (ADR-0129): cartela própria, fora dos placares da disputa.
  const amistosos = todosOsPlacares
    .filter((p) => p.amistoso)
    .map((p) => ({ mandante: p.mandante_id, visitante: p.visitante_id, golsMandante: p.gols_mandante, golsVisitante: p.gols_visitante, penaltis: null, hora: horaBrasilia(new Date(p.apito_inicial)) }));
  const placares = todosOsPlacares.filter((p) => !p.amistoso).map((p) => ({
    mandante: p.mandante_id,
    visitante: p.visitante_id,
    golsMandante: p.gols_mandante,
    golsVisitante: p.gols_visitante,
    penaltis: p.penaltis ? p.penaltis.placar : null,
    hora: horaBrasilia(new Date(p.apito_inicial)),
    serie: p.serie,
    // Copa (ADR-0137) e Supercopa: identificam a etapa para o Resumo separar e nomear os placares.
    ...(p.copa_etapa ? { etapa: p.copa_etapa } : {}),
  }));
  // Na Copa (ADR-0088) e na Supercopa (ADR-0118), as duas Séries jogam juntas: o Resumo do dia não se divide por Série.
  const supercopa = etapaDa(r.fase, r.numero) === 'SUPERCOPA';
  const ehMundial = etapaDa(r.fase, r.numero) === 'MUNDIAL';
  const copa = etapaDa(r.fase, r.numero) === 'COPA' || supercopa || ehMundial;
  if (copa) for (const p of placares) delete (p as { serie?: Serie }).serie;
  const series = await seriesDaTemporada(banco, r.temporada_id);
  const comSeries = !copa && series.B.length > 0;
  // Copa de 20 Times (ADR-0093): os dias têm outros nomes ("Fase do Clássico" no lugar de "Oitavas de Clássico").
  const copaDeVinte = series.A.length + series.B.length >= 20;

  // Novos Contratados: inscritos desde o Resumo anterior (19h do dia anterior) até este.
  const dia = typeof r.data === 'string' ? r.data.slice(0, 10) : r.data.toISOString().slice(0, 10);
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  const ate = new Date(Date.UTC(a, m - 1, d, HORA_DO_RESUMO - FUSO_BRASILIA));
  // Desde o Resumo anterior (o dia de Rodada anterior, de qualquer Temporada; com a Copa, a
  // Rodada 1 não é mais o primeiro dia). Sem dia anterior (o primeiro da Liga), desde sempre.
  const anterior = (await banco.query<{ data: string | Date | null }>(`SELECT max(data) AS data FROM rodada WHERE data < $1`, [dia])).rows[0]?.data;
  const diaAnterior = anterior ? (typeof anterior === 'string' ? anterior.slice(0, 10) : anterior.toISOString().slice(0, 10)) : null;
  const desde = diaAnterior
    ? (([a0, m0, d0]) => new Date(Date.UTC(a0!, m0! - 1, d0!, HORA_DO_RESUMO - FUSO_BRASILIA)))(diaAnterior.split('-').map(Number))
    : new Date(0);
  const novos = (
    await banco.query<{ username: string; time_id: TimeId; posicao: Posicao }>(
      `SELECT username, time_id, posicao FROM jogador
       WHERE NOT banido AND inscrito_em > $1 AND inscrito_em <= $2 ORDER BY inscrito_em`,
      [desde.toISOString(), ate.toISOString()],
    )
  ).rows;

  const candidatos = (
    await banco.query<{ username: string; apelido: string | null; time_id: TimeId; posicao: Posicao; vaga: Posicao | null; nota: string; gols: string; numero: number | null; serie: Serie }>(
      `SELECT j.username, j.apelido, j.time_id, j.posicao, c.nota, c.numero, c.serie,
              -- Na Final os Candidatos são pela média da Temporada: fica a Posição do cadastro.
              CASE WHEN $2 THEN NULL ELSE ${SQL_VAGA_NA_RODADA} END AS vaga,
              -- Gols pelos desempenhos (com Substituição, o lugar em campo teve dois Jogadores, ADR-0061).
              (SELECT coalesce(sum((d->>'gols')::int), 0) FROM partida p
                 CROSS JOIN LATERAL jsonb_array_elements(p.resultado->'desempenhos') d
                WHERE (p.rodada_id = c.rodada_id OR ($2 AND p.rodada_id IN (SELECT id FROM rodada WHERE temporada_id = $3)))
                  AND NOT p.amistoso AND d->>'jogadorId' = j.id::text) AS gols
       FROM candidato c JOIN jogador_todos j ON j.id = c.jogador_id
       WHERE c.rodada_id = $1 ORDER BY c.numero NULLS LAST, c.nota DESC, j.id`,
      [rodadaId, final, r.temporada_id],
    )
  ).rows.map((c, i) => ({ numero: c.numero ?? i + 1, rotulo: rotuloDoCandidato(c.numero ?? i + 1, comSeries), ...(comSeries ? { serie: c.serie } : {}), username: c.username, apelido: c.apelido ?? null, time: c.time_id, ...vagaDoCandidato(c.posicao, c.vaga), nota: Number(c.nota), gols: Number(c.gols) }));

  const max = o.maxNovos ?? 12;
  const campeoes = final
    ? (await banco.query<{ campeao_id: TimeId | null; campeao_b_id: TimeId | null }>(`SELECT campeao_id, campeao_b_id FROM temporada WHERE id = $1`, [r.temporada_id])).rows[0]
    : undefined;
  const campeao = campeoes?.campeao_id;
  const campeaoB = campeoes?.campeao_b_id;
  // Último dia da Copa (ou a Supercopa): o vencedor da Final da Copa (ou da Supercopa), pelos pênaltis se precisou.
  const vencedorDa = async (etapa: 'FINAL' | 'SUPERCOPA') =>
    (
      await banco.query<{ t: TimeId | null }>(
        `SELECT resultado->'times'->>(resultado->>'vencedor') AS t FROM partida WHERE rodada_id = $1 AND copa_etapa = $2 AND resultado IS NOT NULL`,
        [rodadaId, etapa],
      )
    ).rows[0]?.t ?? null;
  const campeaoCopa = copa && !supercopa && !ehMundial ? await vencedorDa('FINAL') : null;
  const campeaoSupercopa = supercopa ? await vencedorDa('SUPERCOPA') : null;
  // Anúncio do Craque da Rodada anterior, um por Série (ADR-0017).
  const craqueAnterior = await anuncioDoCraque(banco, r.temporada_id, r.numero, 'A');
  const craqueAnteriorB = comSeries ? await anuncioDoCraque(banco, r.temporada_id, r.numero, 'B') : null;
  // Resumo das Semifinais (ADR-0048): a Final de cada Série, criada logo antes deste Resumo.
  const jogosDaFinal =
    etapaDa(r.fase, r.numero) === 'SEMIFINAL'
      ? (
          await banco.query<{ mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date; serie: Serie }>(
            `SELECT p.mandante_id, p.visitante_id, p.apito_inicial, p.serie FROM partida p JOIN rodada f ON f.id = p.rodada_id
             WHERE f.temporada_id = $1 AND f.fase = 'MATA_MATA' AND f.numero = ${SQL_RODADA_DA_FINAL('f')} AND NOT p.amistoso ORDER BY p.serie, p.apito_inicial`,
            [r.temporada_id],
          )
        ).rows.map((p) => ({ mandante: p.mandante_id, visitante: p.visitante_id, hora: horaBrasilia(new Date(p.apito_inicial)), ...(comSeries ? { serie: p.serie } : {}) }))
      : [];
  // Copa (ADR-0137): a Final da Copa (ou as Semifinais, na de 20) já marcada para amanhã ganha a cartela dos Finalistas.
  const proximosDaCopa =
    copa && !supercopa && !ehMundial
      ? (
          await banco.query<{ mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date; copa_etapa: EtapaDaCopa }>(
            `SELECT p.mandante_id, p.visitante_id, p.apito_inicial, p.copa_etapa FROM partida p JOIN rodada f ON f.id = p.rodada_id
             WHERE f.temporada_id = $1 AND f.fase = 'MATA_MATA' AND f.numero = $2 AND p.copa_etapa IN ('SEMIFINAL', 'FINAL') AND p.gols_mandante IS NULL AND NOT p.amistoso
             ORDER BY p.apito_inicial`,
            [r.temporada_id, r.numero + 1],
          )
        ).rows
      : [];
  const etapaSeguinte = proximosDaCopa.length && proximosDaCopa.every((p) => p.copa_etapa === proximosDaCopa[0]!.copa_etapa) ? proximosDaCopa[0]!.copa_etapa : null;
  if (etapaSeguinte) jogosDaFinal.push(...proximosDaCopa.map((p) => ({ mandante: p.mandante_id, visitante: p.visitante_id, hora: horaBrasilia(new Date(p.apito_inicial)) })));
  // Fase do Clássico (ADR-0182): quem vai direto às Quartas e os jogos da Repescagem.
  const destinosDaCopa = placares.some((p) => p.etapa === 'CLASSICO') ? await destinosDoResumo(banco, r.temporada_id) : null;
  const mundial = ehMundial ? await mundialDoResumo(banco, r.temporada_id, r.temporada, r.numero) : null;
  if (mundial?.jogos.length) jogosDaFinal.push(...mundial.jogos);
  const tabelaA = await tabela(banco, r.temporada_id, 'A');
  // Com Grupos (T2, ADR-0064): uma tabela por Grupo, com os 4 últimos de cada na zona de queda.
  const grupos = await gruposDaTemporada(banco, r.temporada_id);
  const tabelasDosGrupos = grupos ? await Promise.all(GRUPOS.map(async (grupo) => ({ grupo, tabela: await tabela(banco, r.temporada_id, 'A', grupo) }))) : null;
  const caem = timesQueCaem({ temSerieB: comSeries, porGrupo: !!grupos, temporada: r.temporada });
  // Seleção da Rodada (ADR-0041), a partir da T2.
  const destaques = await destaquesDaRodadaNoBanco(banco, rodadaId, r.temporada, comSeries);
  // Chances da reta final (ADR-0099): da metade da Fase de Liga até a última Rodada ("Fim da Fase de Liga").
  const { chances, fim: fimDaFaseDeLiga } = await chancesDoResumo(banco, r.temporada_id, r.fase, r.numero, { comSeries, caemNaA: caem });
  // Pontos corridos (ADR-0187): a tabela marca acesso e queda, e o título certo antes do fim ganha cartela.
  const corridos = !copa && (await ehDePontosCorridos(banco, r.temporada_id)) ? { rodadas: await ultimaRodadaDaLiga(banco, r.temporada_id), sobem: comSeries ? timesQueTrocamDeSerie(r.temporada) : 0, ultima: final } : null;
  const jaCampeao = corridos && !final ? await titulosDaRodada(banco, r.temporada_id, r.numero, comSeries, placares) : [];
  return {
    ...(corridos ? { corridos } : {}),
    ...(jaCampeao.length ? { jaCampeao } : {}),
    ...(final ? { votacao: 'TEMPORADA' as const } : {}),
    ...(campeao ? { campeao } : {}),
    ...(campeaoB ? { campeaoB } : {}),
    ...(campeaoCopa ? { campeaoCopa } : {}),
    ...(campeaoSupercopa ? { campeaoSupercopa } : {}),
    ...(mundial ? { mundial: mundial.dados } : {}),
    ...(jogosDaFinal.length ? { final: jogosDaFinal } : {}),
    ...(etapaSeguinte ? { proximaEtapa: etapaSeguinte } : {}),
    ...(destinosDaCopa ? { destinosDaCopa } : {}),
    ...(amistosos.length ? { amistosos } : {}),
    temporada: r.temporada,
    rodada: r.numero,
    fase: r.fase,
    ...(copaDeVinte ? { copaDeVinte } : {}),
    placares,
    tabela: tabelaA,
    ...(caem ? { caem } : {}),
    ...(tabelasDosGrupos ? { grupos: tabelasDosGrupos } : {}),
    ...(comSeries ? { tabelaB: await tabela(banco, r.temporada_id, 'B') } : {}),
    novosContratados: novos.slice(0, max).map((n) => ({ username: n.username, time: n.time_id, posicao: n.posicao })),
    totalNovos: novos.length,
    candidatos,
    ...(destaques.length ? { destaques } : {}),
    ...(chances.length ? { chances, ...(fimDaFaseDeLiga ? { fimDaFaseDeLiga: true } : {}) } : {}),
    ...(craqueAnterior ? { craqueDaRodada: craqueAnterior } : {}),
    ...(craqueAnteriorB ? { craqueDaRodadaB: craqueAnteriorB } : {}),
  };
}

/** O número da última Rodada da Liga da Temporada (0 sem calendário). */
async function ultimaRodadaDaLiga(banco: Banco, temporadaId: number): Promise<number> {
  return Number((await banco.query<{ n: number | null }>(`SELECT max(numero) AS n FROM rodada WHERE temporada_id = $1 AND fase = 'LIGA'`, [temporadaId])).rows[0]?.n ?? 0);
}

/**
 * Pontos corridos (ADR-0187): quem garantiu o título nesta Rodada, com Rodadas por jogar. Compara
 * a conta de agora com a de antes dos jogos do dia, para a cartela sair uma vez só.
 */
async function titulosDaRodada(banco: Banco, temporadaId: number, rodada: number, comSeries: boolean, placares: DadosDoResumo['placares']): Promise<NonNullable<DadosDoResumo['jaCampeao']>> {
  const abertos = (
    await banco.query<{ mandante_id: TimeId; visitante_id: TimeId; serie: Serie; numero: number }>(
      `SELECT p.mandante_id, p.visitante_id, p.serie, r.numero FROM partida p JOIN rodada r ON r.id = p.rodada_id
       WHERE r.temporada_id = $1 AND r.fase = 'LIGA' AND NOT p.amistoso AND p.gols_mandante IS NULL`,
      [temporadaId],
    )
  ).rows;
  const lista: NonNullable<DadosDoResumo['jaCampeao']> = [];
  for (const serie of comSeries ? SERIES : (['A'] as const)) {
    const daSerie = abertos.filter((p) => p.serie === serie);
    const faltam = daSerie.map((p) => ({ mandante: p.mandante_id, visitante: p.visitante_id }));
    const agora = await tabela(banco, temporadaId, serie);
    const time = tituloGarantido(agora, faltam);
    if (!time) continue;
    const hoje = placares.filter((p) => (p.serie ?? 'A') === serie);
    const antes = agora.map((l) => {
      const x = { ...l };
      for (const p of hoje) {
        if (p.mandante !== l.time && p.visitante !== l.time) continue;
        const [pro, contra] = p.mandante === l.time ? [p.golsMandante, p.golsVisitante] : [p.golsVisitante, p.golsMandante];
        x.golsPro -= pro;
        x.saldo -= pro - contra;
        if (pro > contra) (x.pontos -= 3), x.vitorias--;
        else if (pro === contra) x.pontos--;
      }
      return x;
    });
    if (tituloGarantido(antes, [...faltam, ...hoje])) continue;
    lista.push({ ...(comSeries ? { serie } : {}), time, faltam: new Set(daSerie.filter((p) => p.numero > rodada).map((p) => p.numero)).size });
  }
  return lista;
}

/**
 * Chances da reta final (ADR-0099) para o Resumo: um bloco por Grupo (T2) ou por Série. Na A,
 * vão às Semifinais 2 por Grupo (ou 4 na Série) e caem os da zona de queda; na B, ninguém cai
 * pela tabela (sobem os finalistas do Mata-mata), então só conta a Semifinal. Nos pontos corridos
 * (ADR-0187): título e queda na A, título e acesso na B. Vazio fora da reta;
 * `fim` na última Rodada da Fase de Liga.
 */
export async function chancesDoResumo(
  banco: Banco,
  temporadaId: number,
  fase: 'LIGA' | 'MATA_MATA',
  rodada: number,
  o: { comSeries: boolean; caemNaA: number },
): Promise<{ chances: NonNullable<DadosDoResumo['chances']>; fim: boolean }> {
  const ultima = await ultimaRodadaDaLiga(banco, temporadaId);
  if (!resumoMostraChances(fase, rodada, ultima)) return { chances: [], fim: false };
  const fim = rodada === ultima;
  const corridos = await ehDePontosCorridos(banco, temporadaId);
  // Pontos corridos (ADR-0187): na última Rodada, a cartela é a de quem sobe e quem cai.
  if (corridos && fim) return { chances: [], fim: false };
  const faltam = (
    await banco.query<{ mandante_id: TimeId; visitante_id: TimeId; serie: Serie }>(
      `SELECT p.mandante_id, p.visitante_id, p.serie FROM partida p JOIN rodada r ON r.id = p.rodada_id
       WHERE r.temporada_id = $1 AND r.fase = 'LIGA' AND p.gols_mandante IS NULL ORDER BY p.apito_inicial`,
      [temporadaId],
    )
  ).rows;
  const doBloco = (times: readonly TimeId[], serie: Serie) =>
    faltam.filter((p) => p.serie === serie && times.includes(p.mandante_id) && times.includes(p.visitante_id)).map((p) => ({ mandante: p.mandante_id, visitante: p.visitante_id }));
  const grupos = await gruposDaTemporada(banco, temporadaId);
  if (grupos) {
    const chances = await Promise.all(
      GRUPOS.map(async (grupo) => {
        const t = await tabela(banco, temporadaId, 'A', grupo);
        const times = chancesDaTabela(t, doBloco(grupos[grupo], 'A'), { classificam: CLASSIFICAM_POR_GRUPO, caem: o.caemNaA });
        return { grupo, classificam: CLASSIFICAM_POR_GRUPO, caem: o.caemNaA, times };
      }),
    );
    return { chances, fim };
  }
  const series = await seriesDaTemporada(banco, temporadaId);
  const blocos: NonNullable<DadosDoResumo['chances']> = [];
  for (const serie of SERIES) {
    if (!series[serie].length) continue;
    const t = await tabela(banco, temporadaId, serie);
    const caem = serie === 'A' ? o.caemNaA : 0;
    if (corridos) {
      const sobem = serie === 'B' ? timesQueTrocamDeSerie(PRIMEIRA_TEMPORADA_COM_PONTOS_CORRIDOS) : 0;
      blocos.push({ ...(o.comSeries ? { serie } : {}), corridos: true, classificam: sobem || 1, caem, times: chancesNosPontosCorridos(t, doBloco(series[serie], serie), { sobem, caem }) });
      continue;
    }
    const times = chancesDaTabela(t, doBloco(series[serie], serie), { classificam: VAGAS_NO_MATA_MATA, caem });
    blocos.push({ ...(o.comSeries ? { serie } : {}), classificam: VAGAS_NO_MATA_MATA, caem, times });
  }
  return { chances: blocos, fim };
}

/**
 * Craque da Rodada anterior, para o anúncio no Resumo (a votação fechou no Corte do primeiro
 * jogo do dia, e o eleito já jogou com vaga garantida). Nota e gols são os daquela Rodada.
 */
async function anuncioDoCraque(banco: Banco, temporadaId: number, numero: number, serie: Serie): Promise<DadosDoResumo['craqueDaRodada'] | null> {
  // A Rodada anterior pela data (a Copa, ADR-0088, numera 101 a 103 e vem antes da Rodada 1).
  const anterior = (
    await banco.query<{ id: number; numero: number; fase: 'LIGA' | 'MATA_MATA' }>(
      `SELECT id, numero, fase FROM rodada WHERE temporada_id = $1 AND data < (SELECT data FROM rodada WHERE temporada_id = $1 AND numero = $2) ORDER BY data DESC LIMIT 1`,
      [temporadaId, numero],
    )
  ).rows[0];
  if (!anterior) return null;
  const eleito = await craqueDaRodada(banco, anterior.id, serie);
  if (!eleito) return null;
  const x = (
    await banco.query<{ username: string; apelido: string | null; time_id: TimeId; posicao: Posicao; vaga: Posicao | null; nota: string; votos: string; gols: string }>(
      `SELECT j.username, j.apelido, j.time_id, j.posicao, c.nota, ${SQL_VAGA_NA_RODADA} AS vaga,
              (SELECT count(*) FROM voto_total v WHERE v.rodada_id = c.rodada_id AND v.jogador_id = c.jogador_id) AS votos,
              (SELECT coalesce(sum((d->>'gols')::int), 0) FROM partida p
                 CROSS JOIN LATERAL jsonb_array_elements(p.resultado->'desempenhos') d
                WHERE p.rodada_id = c.rodada_id AND NOT p.amistoso AND d->>'jogadorId' = j.id::text) AS gols
       FROM candidato c JOIN jogador_todos j ON j.id = c.jogador_id WHERE c.rodada_id = $1 AND c.jogador_id = $2`,
      [anterior.id, eleito.id],
    )
  ).rows[0];
  if (!x) return null;
  return { rodada: anterior.numero, fase: anterior.fase, username: x.username, apelido: x.apelido ?? null, time: x.time_id, ...vagaDoCandidato(x.posicao, x.vaga), nota: Number(x.nota), gols: Number(x.gols), votos: Number(x.votos) };
}

/** Rodada com Candidatos cuja Rodada seguinte ainda não começou: é a que está em votação. */
export async function rodadaEmVotacao(b: Banco): Promise<number | null> {
  const r = (
    await b.query<{ id: number }>(
      `SELECT r.id FROM rodada r JOIN temporada t ON t.id = r.temporada_id
       WHERE EXISTS (SELECT 1 FROM candidato c WHERE c.rodada_id = r.id)
         AND NOT EXISTS (SELECT 1 FROM rodada s JOIN partida p ON p.rodada_id = s.id
                         WHERE s.temporada_id = r.temporada_id AND p.status <> 'PENDENTE'
                           AND s.data = (SELECT min(x.data) FROM rodada x WHERE x.temporada_id = r.temporada_id AND x.data > r.data))
         -- a votação da Final (Craque da Temporada) fecha quando o Craque é decidido
         AND NOT (${SQL_RODADA_DECISIVA()} AND t.craque_jogador_id IS NOT NULL)
         -- e nenhuma votação passa para a Temporada seguinte
         AND NOT EXISTS (SELECT 1 FROM temporada n JOIN rodada nr ON nr.temporada_id = n.id JOIN partida np ON np.rodada_id = nr.id
                         WHERE n.numero > t.numero AND np.status <> 'PENDENTE')
       ORDER BY r.data DESC, r.numero DESC LIMIT 1`,
    )
  ).rows[0];
  return r?.id ?? null;
}

/** Craque da Rodada de uma Série: o Candidato dela mais votado (empate: maior Nota). */
export async function craqueDaRodada(b: Banco, rodadaId: number, serie: Serie = 'A'): Promise<{ id: string; username: string } | null> {
  const r = (
    await b.query<{ id: string; username: string }>(
      `SELECT j.id::text AS id, j.username FROM candidato c JOIN jogador_todos j ON j.id = c.jogador_id
       LEFT JOIN voto_total v ON v.rodada_id = c.rodada_id AND v.jogador_id = c.jogador_id
       WHERE c.rodada_id = $1 AND c.serie = $2 GROUP BY j.id, j.username, c.nota ORDER BY count(v.eleitor) DESC, c.nota DESC, j.id LIMIT 1`,
      [rodadaId, serie],
    )
  ).rows[0];
  return r ?? null;
}

/**
 * Mundial da Mata (ADR-0207) no Resumo do dia: a fase de hoje, os jogos de amanhã (criados logo
 * antes deste Resumo) e, na Final, o campeão e os prêmios individuais.
 */
async function mundialDoResumo(banco: Banco, temporadaId: number, temporada: number, rodada: number): Promise<{ dados: NonNullable<DadosDoResumo['mundial']>; jogos: { mandante: TimeId; visitante: TimeId; hora: number }[] }> {
  const proximos = (
    await banco.query<{ mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date }>(
      `SELECT p.mandante_id, p.visitante_id, p.apito_inicial FROM partida p JOIN rodada f ON f.id = p.rodada_id
       WHERE f.temporada_id = $1 AND f.numero = $2 AND p.copa_etapa = 'MUNDIAL' ORDER BY p.apito_inicial`,
      [temporadaId, rodada - 1],
    )
  ).rows;
  const campeao = rodada === RODADA_DA_FINAL_DO_MUNDIAL ? (await banco.query<{ c: TimeId | null }>(`SELECT campeao_mundial_id AS c FROM temporada WHERE id = $1`, [temporadaId])).rows[0]?.c ?? null : null;
  const premios = campeao ? await premiadosDoMundial(banco, temporadaId) : [];
  const quem = premios.length
    ? new Map(
        (await banco.query<{ id: string; username: string; apelido: string | null; posicao: Posicao }>(`SELECT id::text AS id, username, apelido, posicao FROM jogador_todos WHERE id = ANY($1)`, [premios.map((x) => x.jogadorId)])).rows.map(
          (j) => [j.id, j] as const,
        ),
      )
    : new Map();
  const legenda = (premio: PremioDoMundial, v: number) =>
    premio === 'CHUTEIRA' ? (v === 1 ? '1 gol' : `${v} gols`) : premio === 'GARCOM' ? (v === 1 ? '1 assistência' : `${v} assistências`) : premio === 'MURALHA' ? (v === 1 ? '1 desarme' : `${v} desarmes`) : `${String(v).replace('.', ',')} gol${v === 1 ? '' : 's'} sofrido${v === 1 ? '' : 's'} por jogo`;
  return {
    jogos: proximos.map((p) => ({ mandante: p.mandante_id, visitante: p.visitante_id, hora: horaBrasilia(new Date(p.apito_inicial)) })),
    dados: {
      edicao: edicaoDoMundial(temporada),
      fase: nomeDaFaseDoMundial(rodada),
      ...(proximos.length ? { proxima: nomeDaFaseDoMundial(rodada - 1) } : {}),
      ...(campeao ? { campeao } : {}),
      ...(premios.length
        ? {
            premios: premios.flatMap((x) => {
              const j = quem.get(x.jogadorId);
              return j ? [{ premio: x.premio, username: j.username, apelido: j.apelido, time: x.time, posicao: j.posicao, valor: x.numero, legenda: legenda(x.premio, x.numero) }] : [];
            }),
          }
        : {}),
    },
  };
}
