/**
 * Dados públicos do site (job `coletar`, passo 5): liga.json, jogadores.json e um
 * partidas/<id>.json por Partida já escalada ou aberta ao Palpite (ADR-0215).
 *
 * Regra de ouro: nada revela o resultado antes do Apito Inicial. A Partida é simulada no
 * Corte (30 min antes), então placar, lances, Notas, Candidatos e até o OVR que mudou só
 * aparecem depois do Apito (o lance a lance) ou do fim do Ao Vivo (placar, tabela, Card).
 * Escalações aparecem assim que existem (a partir do Corte).
 */
import { RODADA_DA_SUPERCOPA, timesQueTrocamDeSerie, tituloGarantido, temPontosCorridos, IDENTIDADE, TIMES, brigaDaPartida, brigaNosCorridos, estrelasDosTimes, type PartidaParaBriga, duracaoAoVivoMs, temIntervalo, temPartidaLonga, mataMataDaPartida, rotuloDoCandidato, type Serie, ehClassico, etapaDa, type EscalacaoPublica, type Estatisticas, type JogadorPublico, type JogadorResumido, type TecnicoPublico, type TimePublico, type TemporadaNaHistoria, type LigaPublica, type PartidaNoCalendario, type PartidaPublica, type Posicao, type RodadaPublica, type SituacaoPartida, type TimeId, type Grupo, type Habilidades, type Aparencia, type Especializacao, type HabilidadeId, type EtapaDaCopa, temMoedas, temRegrasT2, temRegrasT3, perfilDoJuiz, timesQueCaem, GRUPOS, GRUPOS_DA_A_DE_16, NOME_DO_GRUPO, CLASSIFICAM_POR_GRUPO, grupoDoTime, destaquesDaRodada, destaquesDaTemporada, type Destaque, type ItensEquipados, type CartoesNoJogo, amarelosQueContam, estaPendurado, situacaoDosCartoes, suspensaoPeloJogo, temEstatisticasDaPartida } from '@liga/shared';
import { lerItens } from './escalacao.js';
import { perfisDosTimes } from './perfilDoTime.js';
import { fundadorDe } from './rebalanceamento.js';
import { apoiadores } from './apoiador.js';
import { comSeloT1, subiramPeloPiso } from './recompensaT1.js';
import { ajustesDeOvr } from './aMao.js';
import { TEMPORADA_DOS_DESTAQUES, desempenhosDasPartidas } from './destaques.js';
import type { ResultadoPartida } from '@liga/sim';
import { quemDecide, semTime, tecnicosAtivos } from './tecnico.js';
import { destinosNaCopa } from './copa.js';
import type { Banco } from './banco.js';
import { viradaDoTurno } from './coletar.js';
import { gruposDaTemporada, seriesAtivas, seriesDaTemporada, type GruposDaTemporada, type SeriesDaTemporada } from './series.js';
import { travaDaSupercopa } from './supercopa.js';
import { classificar } from './tabela.js';
import { horaDeBrasilia } from './briga.js';
import { habilidadesDe } from './regras.js';
import { beirasDasPartidas, bracadeiraDosJogadores } from './beiraDoCampo.js';
import { uniformesAtuais, uniformesDasPartidas } from './uniforme.js';
import { mundialParaOSite } from './mundial.js';
import { edicaoDoMundial, proximaTemporadaComMundial, temMundial, type TituloDoMundial, RODADA_DA_FINAL_DO_MUNDIAL, type PremioDoMundial, type TipoTrofeu, CORTE_MINUTOS, gritoDoTime, ovrDasHabilidades, temTecnicoObrigatorio, treinoJogavel } from '@liga/shared';
import { comGanhosDeTreino, ganhosDeTreinoDesde, resumoDosTreinos, type ResumoDoTreino } from './treino.js';
import { faseDaLoja } from './loja.js';
import { capitaoDaPartida, capitaoSemPartida, proximaPartidaDoTime, tamanhoDosElencos } from './temporada2.js';
import { planosPublicosDasPartidas } from './planoDoTime.js';

/** Duração do Ao Vivo de uma Partida (5 min; 7 no Mata-mata, por causa dos pênaltis). */
export const DURACAO_AO_VIVO_MS = duracaoAoVivoMs('LIGA');

interface LinhaPartida {
  id: number;
  rodada_id: number;
  rodada: number;
  fase: 'LIGA' | 'MATA_MATA';
  data: string | Date;
  apito_inicial: string | Date;
  mandante_id: TimeId;
  visitante_id: TimeId;
  status: string;
  resultado: ResultadoPartida | null;
  video_url: string | null;
  narracao_url: string | null;
  vantagem_do_empate: 'mandante' | 'visitante' | null;
  serie: Serie;
  copa_etapa: EtapaDaCopa | 'SUPERCOPA' | 'MUNDIAL' | null;
  amistoso: boolean;
  temporada_id: number;
}

/** Itens da Escalação (ADR-0101) para a página pública da Partida. */
const itensDaLinha = (e: { itens: ItensEquipados | string | null }) => {
  const i = lerItens(e.itens);
  return i ? { itens: i } : {};
};

interface LinhaEscalacao {
  partida_id: number;
  time_id: TimeId;
  lugar: number;
  jogador_id: string | null;
  posicao: Posicao;
  ovr_antes: number;
  habilidades_antes: Habilidades | string | null;
  username: string | null;
  /** Apelido na hora da Escalação (ADR-0014). */
  apelido: string | null;
  /** Número da camisa na hora da Escalação (ADR-0075). */
  numero: number | null;
  /** Itens equipados na hora da Escalação (ADR-0101). */
  itens: ItensEquipados | string | null;
  /** Capitão em campo (T2, ADR-0020). */
  capitao: boolean;
  fixado?: boolean;
  /** Banco (ADR-0061). */
  reserva: boolean;
  /** Cartões na Partida (T2, ADR-0021): só lidos depois que o Ao Vivo acabou. */
  amarelos: number | null;
  expulso: boolean | null;
  /** Fora de posição (ADR-0044): a Posição de inscrição de quem ocupou a vaga. */
  posicao_de_origem: Posicao | null;
}

/** De qual conta é a Partida (Cartões, ADR-0088 e ADR-0118): da Série, da Copa ou da Supercopa. */
type Competicao = 'SERIE' | 'COPA' | 'SUPERCOPA' | 'MUNDIAL' | 'AMISTOSO';
// Amistoso (ADR-0129): o cartão fica nele, como numa competição à parte.
const competicaoDe = (p: { copa_etapa: EtapaDaCopa | 'SUPERCOPA' | 'MUNDIAL' | null; amistoso?: boolean }): Competicao => (p.amistoso ? 'AMISTOSO' : !p.copa_etapa ? 'SERIE' : p.copa_etapa === 'SUPERCOPA' ? 'SUPERCOPA' : p.copa_etapa === 'MUNDIAL' ? 'MUNDIAL' : 'COPA');

export interface ExportacaoDoSite {
  /** Caminho relativo → conteúdo JSON. */
  arquivos: Map<string, unknown>;
}

interface LinhaTemporada {
  id: number;
  numero: number;
  status: string;
  inicio: string | Date;
  campeao_id: TimeId | null;
  campeao_copa_id: TimeId | null;
  craque_jogador_id: string | null;
  craque_b_jogador_id: string | null;
  craque_revelado_em: string | Date | null;
}

type LinhaCandidato = { rodada_id: number; jogador_id: string; username: string; apelido: string | null; time_id: TimeId; posicao: Posicao; nota: string; numero: number | null; votos: string; serie: Serie };

const diaTexto = (d: string | Date) => (typeof d === 'string' ? d.slice(0, 10) : d.toISOString().slice(0, 10));

function estatisticasVazias(): Estatisticas {
  return { jogos: 0, gols: 0, assistencias: 0, desarmes: 0, defesas: 0, golsSofridos: 0, dribles: 0, bloqueios: 0, notaMedia: null, melhorNota: null, vitorias: 0, empates: 0, derrotas: 0 };
}

export async function exportarSite(banco: Banco, agora = new Date(), o: { vinculos?: ReadonlySet<string> } = {}): Promise<ExportacaoDoSite> {
  const arquivos = new Map<string, unknown>();
  const temporadas = (
    await banco.query<LinhaTemporada>(
      `SELECT id, numero, status, inicio, campeao_id, campeao_copa_id, craque_jogador_id::text AS craque_jogador_id, craque_b_jogador_id::text AS craque_b_jogador_id, craque_revelado_em FROM temporada ORDER BY numero`,
    )
  ).rows;
  // As Séries de cada Temporada (ADR-0017); Temporada sem Série B mostra tudo como antes.
  const seriesDe = new Map<number, SeriesDaTemporada>();
  for (const t of temporadas) seriesDe.set(t.id, await seriesDaTemporada(banco, t.id));
  const comSeries = (temporadaId: number) => (seriesDe.get(temporadaId)?.B.length ?? 0) > 0;
  const gruposDe = new Map<number, GruposDaTemporada | null>();
  for (const t of temporadas) gruposDe.set(t.id, await gruposDaTemporada(banco, t.id));
  const timesDaSerie = (temporadaId: number, serie: Serie) => seriesDe.get(temporadaId)?.[serie] ?? [];
  const linhaParaBriga = (p: LinhaPartida): PartidaParaBriga => {
    const a = new Date(p.apito_inicial);
    return { id: p.id, fase: p.fase, rodada: p.rodada, mandante: p.mandante_id, visitante: p.visitante_id, apito: a.getTime(), hora: horaDeBrasilia(a), gols: p.resultado ? { ...p.resultado.gols } : null };
  };
  // A Temporada "atual" é a que aceita Inscrição (ADR-0084): a em andamento ou, entre o fim de uma
  // e o início da próxima, a nova já na Pré-temporada. O site vira para ela assim que ela é criada
  // (e não só no dia da estreia); a que acabou segue na História. Sem isso, cai na última que já
  // começou.
  const hojeBrasilia = new Date(agora.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
  const inicioDe = (t: LinhaTemporada) => (t.inicio instanceof Date ? t.inicio.toISOString() : String(t.inicio)).slice(0, 10);
  const ativaInscricao = await seriesAtivas(banco);
  const temporada =
    temporadas.find((t) => t.numero === ativaInscricao.numero) ?? [...temporadas].reverse().find((t) => inicioDe(t) <= hojeBrasilia) ?? temporadas.at(-1);
  // Na Pré-temporada o site anuncia o dia da estreia (aviso no Início e nas páginas Jogos e Tabela).
  const seguinte = temporada && temporada.status === 'PRE_TEMPORADA' ? temporada : temporadas.at(-1) !== temporada ? temporadas.at(-1) : undefined;
  // A Temporada que aceita Inscrição agora (ADR-0068): na Pré-temporada, já a próxima. O site
  // lista os Times dela, e não só os da atual.
  const ativaLinha = temporadas.find((t) => t.numero === ativaInscricao.numero);
  // Na ordem de sempre (fundadores, depois os novos), como na Abertura, e não na alfabética do banco.
  const naOrdem = (ts: readonly TimeId[]) => [...ts].sort((x, y) => TIMES.indexOf(x) - TIMES.indexOf(y));
  const gruposDaAtiva = ativaLinha ? (gruposDe.get(ativaLinha.id) ?? null) : null;
  const ativa = ativaInscricao.numero === null
    ? null
    : {
        numero: ativaInscricao.numero,
        times: naOrdem([...ativaInscricao.series.A, ...ativaInscricao.series.B]),
        // Cada Grupo na ordem da Abertura (GRUPOS_DA_A_DE_16).
        grupos: gruposDaAtiva ? (Object.fromEntries(GRUPOS.map((g) => [g, [...gruposDaAtiva[g]].sort((x, y) => GRUPOS_DA_A_DE_16[g].indexOf(x) - GRUPOS_DA_A_DE_16[g].indexOf(y))])) as Record<Grupo, TimeId[]>) : null,
      };
  const numeroDa = new Map(temporadas.map((t) => [t.id, t.numero]));
  const perfis = await perfisDosTimes(banco);
  // Técnico e Fila de espera (ADR-0111).
  const tecnicos = new Map((await tecnicosAtivos(banco)).map((t) => [t.time, t]));
  const filas = new Map<string, Partial<Record<Posicao, number>>>();
  for (const f of (await banco.query<{ time_id: TimeId; posicao: Posicao; n: string }>(`SELECT time_id, posicao, count(*) AS n FROM fila_espera WHERE status = 'ESPERANDO' GROUP BY time_id, posicao`)).rows) {
    filas.set(f.time_id, { ...(filas.get(f.time_id) ?? {}), [f.posicao]: Number(f.n) });
  }
  // Quem decide no Time sem Técnico (ADR-0152): só quando a exportação conhece os Vínculos.
  const decisores = new Map<TimeId, NonNullable<TimePublico['decide']>>();
  if (o.vinculos) {
    for (const id of TIMES) {
      if (tecnicos.has(id)) continue;
      if (temTecnicoObrigatorio(temporada?.numero ?? 0)) {
        decisores.set(id, { tipo: 'PADRAO' });
        continue;
      }
      const d = await quemDecide(banco, id, agora, o.vinculos);
      const p = d ? (await banco.query<{ username: string; apelido: string | null }>(`SELECT username, apelido FROM jogador WHERE id = $1`, [d.jogadorId])).rows[0] : undefined;
      decisores.set(id, d && p ? { tipo: 'CAPITAO', id: d.jogadorId, username: p.username, apelido: p.apelido } : { tipo: 'NINGUEM' });
    }
  }
  // Uniforme montado (ADR-0153): o que vale no próximo jogo escalado.
  const uniformes = await uniformesAtuais(banco);
  const times = TIMES.map((id) => ({
    id,
    nome: IDENTIDADE[id].nome,
    sigla: IDENTIDADE[id].sigla,
    primaria: IDENTIDADE[id].primaria,
    secundaria: IDENTIDADE[id].secundaria,
    ...(perfis.has(id) ? { instagram: perfis.get(id)! } : {}),
    ...(tecnicos.has(id) ? { tecnico: { id: tecnicos.get(id)!.jogadorId, username: tecnicos.get(id)!.username, apelido: tecnicos.get(id)!.apelido } } : {}),
    ...(filas.has(id) ? { fila: filas.get(id)! } : {}),
    ...(decisores.has(id) ? { decide: decisores.get(id)! } : {}),
    ...(uniformes.has(id) ? { uniforme: uniformes.get(id)! } : {}),
  }));

  // Todas as Partidas de todas as Temporadas: a carreira dos Jogadores atravessa Temporadas.
  const todas = (
    await banco.query<LinhaPartida & { temporada_id: number; resumo_status: string; escalada_em: string | Date | null }>(
      `SELECT p.id, p.rodada_id, r.temporada_id, r.numero AS rodada, r.fase, r.data, r.resumo_status, p.apito_inicial, p.mandante_id, p.visitante_id, p.status, p.resultado, p.video_url, p.narracao_url, p.vantagem_do_empate, p.serie, p.copa_etapa, p.amistoso, p.escalada_em
       FROM partida p JOIN rodada r ON r.id = p.rodada_id ORDER BY p.apito_inicial, p.serie`,
    )
  ).rows;
  const partidas = temporada ? todas.filter((p) => p.temporada_id === temporada.id) : [];
  const apito = (p: LinhaPartida) => new Date(p.apito_inicial);
  // Partida longa a partir da T4 (ADR-0161): a duração do Ao Vivo depende da Temporada.
  const fimDoAoVivo = (p: LinhaPartida) => apito(p).getTime() + duracaoAoVivoMs(p.fase, numeroDa.get(p.temporada_id));
  const revelada = (p: LinhaPartida) => p.resultado !== null && apito(p).getTime() <= agora.getTime();
  // Encerrada: o Ao Vivo já acabou. Placar no calendário, tabela e estatísticas só contam
  // Partidas encerradas, para não estragar o Ao Vivo de quem está assistindo.
  const encerrada = (p: LinhaPartida) => revelada(p) && fimDoAoVivo(p) <= agora.getTime();
  const situacao = (p: LinhaPartida): SituacaoPartida =>
    !revelada(p) ? 'AGENDADA' : agora.getTime() < fimDoAoVivo(p) ? 'AO_VIVO' : 'ENCERRADA';

  const escalacoes = (
    await banco.query<LinhaEscalacao>(
      `SELECT e.partida_id, e.time_id, e.lugar, e.jogador_id::text AS jogador_id, e.posicao, e.ovr_antes, e.habilidades_antes, j.username, e.apelido, e.numero, e.itens, e.capitao, e.reserva, e.posicao_de_origem, e.fixado, e.amarelos, e.expulso
       FROM escalacao e LEFT JOIN jogador_todos j ON j.id = e.jogador_id ORDER BY e.partida_id, e.lugar`,
    )
  ).rows;
  const escalacoesDe = new Map<number, LinhaEscalacao[]>();
  for (const e of escalacoes) escalacoesDe.set(e.partida_id, [...(escalacoesDe.get(e.partida_id) ?? []), e]);
  // Cartões (ADR-0116): os jogos de cada Jogador, em ordem, só das Partidas já encerradas
  // (não estraga o Ao Vivo). Servem para Suspensão e Pendurado no site. Copa e Séries contam
  // em separado (ADR-0088): `copa` diz de qual das duas é o jogo.
  const cartoesDe = new Map<string, (CartoesNoJogo & { partidaId: number; temporadaId: number; apito: number; time: TimeId; comp: Competicao })[]>();
  // A Supercopa (ADR-0118) é uma conta à parte que não vale nada: nem suspende nem deixa pendurado.
  const partidasEmOrdem = new Map(todas.map((p) => [p.id, p]));
  for (const e of [...escalacoes].sort((x, y) => new Date(partidasEmOrdem.get(x.partida_id)?.apito_inicial ?? 0).getTime() - new Date(partidasEmOrdem.get(y.partida_id)?.apito_inicial ?? 0).getTime())) {
    const p = partidasEmOrdem.get(e.partida_id);
    if (!e.jogador_id || !p || !encerrada(p)) continue;
    const l = cartoesDe.get(e.jogador_id) ?? [];
    l.push({ partidaId: p.id, temporadaId: p.temporada_id, apito: apito(p).getTime(), time: e.time_id, comp: competicaoDe(p), amarelos: e.amarelos ?? 0, expulso: e.expulso ?? false });
    cartoesDe.set(e.jogador_id, l);
  }
  const jogosNaTemporada = (jogadorId: string, temporadaId: number, comp: Competicao, antesDe = Infinity) =>
    (cartoesDe.get(jogadorId) ?? []).filter((c) => c.temporadaId === temporadaId && c.comp === comp && c.apito < antesDe);
  /** A última Partida encerrada do Time na Temporada (na Copa ou nas Séries) antes de `antesDe`. */
  const anteriorDoTime = (time: TimeId, temporadaId: number, comp: Competicao, antesDe: number) =>
    [...todas].reverse().find((p) => p.temporada_id === temporadaId && competicaoDe(p) === comp && (p.mandante_id === time || p.visitante_id === time) && apito(p).getTime() < antesDe && encerrada(p)) ?? null;
  // Time pelo qual cada Jogador jogou em cada Rodada e em cada Temporada (o último da Temporada).
  // A História e os troféus mostram esse Time, não o atual: quem foi remanejado no Rebalanceamento
  // ou trocou na Janela continua no Time em que jogou (ADR-0077).
  const timeNaRodada = new Map<string, TimeId>(); // `${rodadaId}:${jogadorId}`
  const timeNaTemporada = new Map<string, TimeId>(); // `${temporadaId}:${jogadorId}`
  {
    const partidaPorId = new Map(todas.map((p) => [p.id, p]));
    const emOrdem = escalacoes
      .filter((e) => e.jogador_id && partidaPorId.has(e.partida_id))
      .sort((x, y) => new Date(partidaPorId.get(x.partida_id)!.apito_inicial).getTime() - new Date(partidaPorId.get(y.partida_id)!.apito_inicial).getTime());
    for (const e of emOrdem) {
      const p = partidaPorId.get(e.partida_id)!;
      timeNaRodada.set(`${p.rodada_id}:${e.jogador_id}`, e.time_id);
      timeNaTemporada.set(`${p.temporada_id}:${e.jogador_id}`, e.time_id);
    }
  }
  const apitoDaPartida = new Map<number, Date>();
  const encerradaPorId = new Map<number, boolean>();
  for (const p of todas) {
    apitoDaPartida.set(p.id, apito(p));
    encerradaPorId.set(p.id, encerrada(p));
  }
  const placarDe = (r: ResultadoPartida) => ({ mandante: r.gols.mandante, visitante: r.gols.visitante, ...(r.penaltis ? { penaltis: r.penaltis.placar } : {}) });

  /** Aberta ao Palpite (ADR-0089): da T3 em diante, até o Corte. */
  const aceitaPalpite = (p: LinhaPartida) => temMoedas(numeroDa.get(p.temporada_id) ?? 0) && agora.getTime() < apito(p).getTime() - CORTE_MINUTOS * 60_000;

  // ---- calendário da Temporada atual
  const calendario: PartidaNoCalendario[] = partidas.map((p) => {
    const r = encerrada(p) ? p.resultado! : null;
    return {
      id: p.id,
      rodada: p.rodada,
      fase: p.fase,
      apito: apito(p).toISOString(),
      mandante: p.mandante_id,
      visitante: p.visitante_id,
      situacao: situacao(p),
      classico: ehClassico(p.mandante_id, p.visitante_id),
      escalada: escalacoesDe.has(p.id),
      ...(p.vantagem_do_empate ? { vantagemDoEmpate: true } : {}),
      ...(r && p.fase === 'MATA_MATA' && r.vencedor && !p.amistoso ? { classificado: r.times[r.vencedor] } : {}),
      ...(r ? { placar: placarDe(r) } : {}),
      ...(temporada && comSeries(temporada.id) ? { serie: p.serie } : {}),
      ...(p.copa_etapa && p.copa_etapa !== 'SUPERCOPA' && p.copa_etapa !== 'MUNDIAL' ? { copa: p.copa_etapa } : {}),
      ...(p.amistoso ? { amistoso: true as const } : {}),
      ...(temPartidaLonga(numeroDa.get(p.temporada_id)) ? { longa: true as const } : {}),
      ...(temIntervalo(numeroDa.get(p.temporada_id)) ? { intervalo: true as const } : {}),
      ...(aceitaPalpite(p) ? { palpite: true as const } : {}),
    };
  });
  /** Pontos corridos (ADR-0187): T5 em diante. */
  const corridosNa = (temporadaId: number) => temPontosCorridos(numeroDa.get(temporadaId) ?? 0);
  /** A última Rodada da Liga de cada Temporada: nos pontos corridos, é ela que decide. */
  const ultimaDaLiga = new Map<number, number>();
  for (const p of todas) if (p.fase === 'LIGA') ultimaDaLiga.set(p.temporada_id, Math.max(ultimaDaLiga.get(p.temporada_id) ?? 0, p.rodada));
  const tabelaDa = (ps: LinhaPartida[], temporadaId: number, serie: Serie = 'A') =>
    classificar(
      ps.filter((p) => p.fase === 'LIGA' && p.serie === serie && encerrada(p)).map((p) => ({ mandante: p.mandante_id, visitante: p.visitante_id, gm: p.resultado!.gols.mandante, gv: p.resultado!.gols.visitante })),
      seriesDe.get(temporadaId)?.[serie],
      { pontosCorridos: corridosNa(temporadaId) },
    );

  // ---- rodadas de todas as Temporadas (para os troféus); o site mostra só as da atual.
  // Candidatos só quando todas as Partidas do dia acabaram; Craque da Rodada quando a
  // primeira Partida do dia seguinte começa. Na Final, a votação é a Craque da Temporada.
  const rodadasPorTemporada = new Map<number, RodadaPublica[]>();
  const bases = [...new Map(todas.map((p) => [p.rodada_id, p])).values()];
  // Os Candidatos de todas as Rodadas numa consulta só: uma por Rodada atrasava a exportação.
  const candidatosDe = new Map<number, LinhaCandidato[]>();
  for (const c of (
    await banco.query<LinhaCandidato>(
      `SELECT c.rodada_id, c.jogador_id::text AS jogador_id, j.username, j.apelido, j.time_id, j.posicao, c.nota, c.numero, c.serie, count(v.eleitor) AS votos
       FROM candidato c JOIN jogador_todos j ON j.id = c.jogador_id
       LEFT JOIN voto_total v ON v.rodada_id = c.rodada_id AND v.jogador_id = c.jogador_id
       GROUP BY c.rodada_id, c.jogador_id, j.username, j.apelido, j.time_id, j.posicao, c.nota, c.numero, c.serie, j.id
       ORDER BY c.rodada_id, c.numero NULLS LAST, c.nota DESC, j.id`,
    )
  ).rows) {
    const lista = candidatosDe.get(c.rodada_id);
    if (lista) lista.push(c);
    else candidatosDe.set(c.rodada_id, [c]);
  }
  for (const base of bases) {
    const doDia = todas.filter((p) => p.rodada_id === base.rodada_id);
    const daTemporada = todas.filter((p) => p.temporada_id === base.temporada_id);
    const ehAFinal = corridosNa(base.temporada_id) ? base.fase === 'LIGA' && base.rodada === ultimaDaLiga.get(base.temporada_id) : etapaDa(base.fase, base.rodada) === 'FINAL';
    // A Rodada seguinte pela data (a Copa numera 101 a 103 e vem antes da Rodada 1).
    const proximaRodada = daTemporada.find((p) => diaTexto(p.data) > diaTexto(base.data));
    const votacaoFechada = !ehAFinal && (proximaRodada ? apito(proximaRodada).getTime() <= agora.getTime() : false);
    const candidatos = doDia.every(encerrada) ? (candidatosDe.get(base.rodada_id) ?? []) : [];
    // O Craque de cada Série: o Candidato dela mais votado (empate: maior Nota).
    const vencedorDa = (serie: Serie) => {
      const daSerie = candidatos.filter((c) => c.serie === serie);
      return votacaoFechada && daSerie.length ? [...daSerie].sort((a, b) => Number(b.votos) - Number(a.votos) || Number(b.nota) - Number(a.nota))[0]! : null;
    };
    const vencedor = vencedorDa('A');
    const vencedorB = vencedorDa('B');
    const timeDoCandidato = (c: { jogador_id: string; time_id: TimeId }) => timeNaRodada.get(`${base.rodada_id}:${c.jogador_id}`) ?? c.time_id;
    // No dia da Copa (ADR-0088), uma lista só de Candidatos, votada pelo número.
    const series = comSeries(base.temporada_id) && etapaDa(base.fase, base.rodada) !== 'COPA' && etapaDa(base.fase, base.rodada) !== 'SUPERCOPA';
    const lista = rodadasPorTemporada.get(base.temporada_id) ?? [];
    lista.push({
      id: base.rodada_id,
      numero: base.rodada,
      fase: base.fase,
      data: diaTexto(base.data),
      resumoPublicado: base.resumo_status === 'PUBLICADO',
      votacao: ehAFinal ? 'TEMPORADA' : 'RODADA',
      candidatos: candidatos.map((c, i) => ({
        numero: c.numero ?? i + 1,
        ...(series ? { rotulo: rotuloDoCandidato(c.numero ?? i + 1, true), serie: c.serie } : {}),
        jogadorId: c.jogador_id, username: c.username, apelido: c.apelido ?? null, time: timeDoCandidato(c), posicao: c.posicao, nota: Number(c.nota) })),
      craque: vencedor ? { jogadorId: vencedor.jogador_id, username: vencedor.username, apelido: vencedor.apelido ?? null, time: timeDoCandidato(vencedor) } : null,
      ...(series ? { craqueB: vencedorB ? { jogadorId: vencedorB.jogador_id, username: vencedorB.username, apelido: vencedorB.apelido ?? null, time: timeDoCandidato(vencedorB) } : null } : {}),
    });
    rodadasPorTemporada.set(base.temporada_id, lista);
  }

  // ---- jogadores (e os Técnicos ativos, ADR-0122: a Carreira deles se monta igual; saem no fim
  // para o tecnicos.json, porque o jogadores.json é só de quem joga)
  const idsDosTecnicos = new Set([...tecnicos.values()].map((t) => t.jogadorId));
  // Sem Time (ADR-0140): pendurou, deixou o cargo e não voltou ao Elenco; sai no sem-time.json.
  const idsSemTime = new Set(await semTime(banco));
  const jogadores = (
    await banco.query<{ id: string; username: string; time_id: TimeId; posicao: Posicao; ovr: number; habilidades: Habilidades | string | null; inscrito_em: string | Date; visual: Aparencia | string | null; numero: number | null; itens: ItensEquipados | string | null; apelido: string | null; apelido_em: string | Date | null; especializacao: Especializacao | null; treino: HabilidadeId | null }>(
      `SELECT id::text AS id, username, time_id, posicao, ovr, habilidades, inscrito_em, visual, numero, itens, apelido, apelido_em, especializacao, treino FROM jogador_todos
        WHERE NOT banido AND (papel = 'JOGADOR' OR id = ANY($1::bigint[])) ORDER BY id`,
      [[...idsDosTecnicos, ...idsSemTime]],
    )
  ).rows;
  // Só a Transferência da Temporada conta: a troca da Janela não gasta (ADR-0022, ADR-0096).
  const virada = temporada ? await viradaDoTurno(banco, temporada.id) : null;
  const turnoAtual = virada && agora.getTime() >= virada.getTime() ? 2 : 1;
  const transferiram = new Set(
    (
      await banco.query<{ jogador_id: string }>(
        // Pontos corridos (ADR-0187): só as do turno de agora.
        `SELECT t.jogador_id::text AS jogador_id FROM transferencia t JOIN temporada tp ON tp.id = t.temporada_id WHERE tp.status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO') AND NOT t.janela
           AND NOT t.gratis AND t.turno = $1`,
        [turnoAtual],
      )
    ).rows.map((r) => r.jogador_id),
  );
  const comRegrasT2 = temporada !== undefined && temRegrasT2(temporada.numero);
  // Treino jogável (ADR-0159): na T4 o foco some e entra o resumo dos Treinos na Carreira.
  const comTreinoJogavel = temporada !== undefined && treinoJogavel(temporada.numero);
  const treinosDe = comTreinoJogavel ? await resumoDosTreinos(banco, agora) : new Map<string, ResumoDoTreino>();
  // Fundadores (ADR-0036): só existem a partir da T2, e só aparecem no site da T2.
  const fundadores = comRegrasT2 ? await fundadorDe(banco) : new Map<string, { time: TimeId; temporada: number }>();
  // Selo da Temporada 1 (ADR-0047): também só no site da T2.
  const seloT1 = comRegrasT2 ? await comSeloT1(banco) : new Set<string>();
  const pisoT1 = comRegrasT2 ? await subiramPeloPiso(banco) : new Map<string, { antes: number; depois: number }>();
  // Conquistas (ADR-0090): selos públicos, só do que já apareceu (fim do Ao Vivo), a partir da T3.
  const conquistasDe = new Map<string, { codigo: string; temporada: number }[]>();
  if (temporada && temMoedas(temporada.numero)) {
    for (const c of (await banco.query<{ jogador_id: string; codigo: string; temporada: number }>(`SELECT jogador_id::text AS jogador_id, codigo, temporada FROM conquista WHERE em <= $1 ORDER BY em`, [agora.toISOString()])).rows) {
      const l = conquistasDe.get(c.jogador_id) ?? [];
      l.push({ codigo: c.codigo, temporada: c.temporada });
      conquistasDe.set(c.jogador_id, l);
    }
  }
  // Selo de Apoiador (ADR-0108): a partir da T3, pelo @.
  const apoioDe = temporada && temMoedas(temporada.numero) ? await apoiadores(banco) : new Map<string, { ativo: boolean; temporadas: number[] }>();
  // Braçadeira (ADR-0112): jogos como Capitão em campo, a partir da Rodada 4 da T3.
  const bracadeiraDe = await bracadeiraDosJogadores(banco);
  const ajustes = await ajustesDeOvr(banco, agora);
  const porJogador = new Map<string, JogadorPublico>();
  const premiosMundiais = (
    await banco.query<{ temporada_id: number; premio: PremioDoMundial; jogador_id: string; time_id: TimeId; numero: string }>(
      `SELECT temporada_id, premio, jogador_id::text AS jogador_id, time_id, numero FROM premio_mundial ORDER BY array_position(ARRAY['CHUTEIRA','GARCOM','MURALHA','LUVA'], premio), jogador_id`,
    )
  ).rows;
  const resumido = (id: string): JogadorResumido | null => {
    const j = porJogador.get(id);
    return j ? { jogadorId: j.id, username: j.username, apelido: j.apelido ?? null, time: j.time, posicao: j.posicao } : null;
  };
  // Treino feito com jogo pendente (ADR-0242): entra por cima das Habilidades de antes da Partida.
  const escaladaEm = new Map(todas.flatMap((p) => (p.escalada_em && !encerrada(p) ? [[p.id, new Date(p.escalada_em)] as const] : [])));
  const ganhosDe = escaladaEm.size ? await ganhosDeTreinoDesde(banco, new Date(Math.min(...[...escaladaEm.values()].map((d) => d.getTime())))) : new Map<string, never>();
  for (const j of jogadores) {
    const minhas = escalacoes.filter((e) => e.jogador_id === j.id && apitoDaPartida.has(e.partida_id)).sort((a, b) => apitoDaPartida.get(a.partida_id)!.getTime() - apitoDaPartida.get(b.partida_id)!.getTime());
    const oculta = minhas.find((e) => !encerradaPorId.get(e.partida_id));
    const desde = oculta && escaladaEm.get(oculta.partida_id);
    const visiveis = oculta
      ? comGanhosDeTreino(
          habilidadesDe(j.posicao, oculta.ovr_antes, oculta.habilidades_antes),
          desde ? (ganhosDe.get(j.id) ?? []).filter((g) => g.em > desde) : [],
        )
      : null;
    porJogador.set(j.id, {
      id: j.id,
      username: j.username,
      apelido: j.apelido ?? null,
      apelidoTrocadoEm: j.apelido_em ? new Date(j.apelido_em).toISOString() : null,
      time: j.time_id,
      posicao: j.posicao,
      // OVR antes da primeira Partida ainda não encerrada; senão o atual. Sempre o da Posição
      // dele, pelas Habilidades: fora de posição, o da vaga fica só na Partida (ADR-0101).
      ovr: oculta ? ovrPelasHabilidades(j.posicao, oculta.ovr_antes, oculta.habilidades_antes && visiveis) : j.ovr,
      ovrInicial: minhas[0] ? ovrPelasHabilidades(j.posicao, minhas[0].ovr_antes, minhas[0].habilidades_antes) : j.ovr,
      habilidades: visiveis ?? habilidadesDe(j.posicao, j.ovr, j.habilidades),
      habilidadesIniciais: minhas[0] ? habilidadesDe(j.posicao, minhas[0].ovr_antes, minhas[0].habilidades_antes) : habilidadesDe(j.posicao, j.ovr, j.habilidades),
      inscritoEm: new Date(j.inscrito_em).toISOString(),
      transferenciaUsada: transferiram.has(j.id),
      visual: j.visual ? (typeof j.visual === 'string' ? (JSON.parse(j.visual) as Aparencia) : j.visual) : null,
      numero: j.numero ?? null,
      ...(lerItens(j.itens) ? { itens: lerItens(j.itens)! } : {}),
      // Temporada 2 (ADR-0023): só aparece quando a Temporada atual tem as regras novas.
      ...(comRegrasT2 ? { especializacao: j.especializacao ?? null, ...(comTreinoJogavel ? {} : { treino: j.treino ?? null }) } : {}),
      ...(treinosDe.has(j.id) ? { treinos: treinosDe.get(j.id)! } : {}),
      ...(fundadores.has(j.id) ? { fundador: fundadores.get(j.id)! } : {}),
      ...(seloT1.has(j.id) ? { seloT1: true as const } : {}),
      ...(apoioDe.has(j.username.toLowerCase()) ? { apoiador: apoioDe.get(j.username.toLowerCase())! } : {}),
      ...(bracadeiraDe.has(j.id) ? { bracadeira: bracadeiraDe.get(j.id)! } : {}),
      ...(conquistasDe.has(j.id) ? { conquistas: conquistasDe.get(j.id)! } : {}),
      ...(pisoT1.has(j.id) ? { pisoT1: pisoT1.get(j.id)! } : {}),
      ...estatisticasVazias(),
      vezesCandidato: 0,
      craqueDaRodada: 0,
      craqueDaTemporada: 0,
      titulos: 0,
      reiDoClassico: 0,
      temporadas: 0,
      nestaTemporada: estatisticasVazias(),
      trofeus: [],
      historico: [],
    });
  }
  const somar = (e: Estatisticas, d: ResultadoPartida['desempenhos'][number], r: ResultadoPartida) => {
    e.jogos++;
    e.gols += d.gols;
    e.assistencias += d.assistencias;
    e.desarmes += d.desarmes;
    e.defesas += d.defesas;
    e.golsSofridos += d.golsSofridos;
    e.dribles += d.dribles ?? 0;
    e.bloqueios += d.bloqueios ?? 0;
    if (r.gols.mandante === r.gols.visitante) e.empates++; // decidido nos pênaltis: conta como empate
    else if (r.vencedor === d.slot.lado) e.vitorias++;
    else e.derrotas++;
  };
  const notasDaTemporada = new Map<string, number[]>();
  const jogouPor = new Set<string>(); // `${temporadaId}:${time}:${jogadorId}`
  const temporadasDe = new Map<string, Set<number>>();
  for (const p of todas.filter(encerrada)) {
    const r = p.resultado!;
    const numero = numeroDa.get(p.temporada_id)!;
    for (const d of r.desempenhos) {
      if (d.jogadorId === null) continue;
      const j = porJogador.get(d.jogadorId);
      if (!j) continue;
      // Amistoso (ADR-0129): linha própria na Carreira; o OVR do histórico segue valendo.
      if (p.amistoso) {
        somar((j.amistosos ??= estatisticasVazias()), d, r);
        j.historico.push({
          partidaId: p.id, temporada: numero, rodada: p.rodada, fase: p.fase, nota: d.nota, ovr: ovrNoHistorico(d, escalacoesDe.get(p.id) ?? []), habilidades: d.habilidadesDepois ?? habilidadesDe(d.posicao, d.ovrDepois, null), gols: d.gols,
          rival: r.times[d.slot.lado === 'mandante' ? 'visitante' : 'mandante'], emCasa: d.slot.lado === 'mandante', pro: r.gols[d.slot.lado], contra: r.gols[d.slot.lado === 'mandante' ? 'visitante' : 'mandante'],
          time: r.times[d.slot.lado], assistencias: d.assistencias, amistoso: true,
        });
        continue;
      }
      somar(j, d, r);
      if (p.temporada_id === temporada?.id) {
        somar(j.nestaTemporada, d, r);
        notasDaTemporada.set(j.id, [...(notasDaTemporada.get(j.id) ?? []), d.nota]);
      }
      // Título da Série: só quem jogou pela Série (a Copa tem o Título dela, ADR-0088).
      if (!p.copa_etapa) jogouPor.add(`${p.temporada_id}:${r.times[d.slot.lado]}:${j.id}`);
      temporadasDe.set(j.id, (temporadasDe.get(j.id) ?? new Set()).add(p.temporada_id));
      const outro = d.slot.lado === 'mandante' ? 'visitante' : 'mandante';
      j.historico.push({
        // Fora de posição, o gráfico segue o OVR da Posição dele, não o da vaga (ADR-0098).
        partidaId: p.id, temporada: numero, rodada: p.rodada, fase: p.fase, nota: d.nota, ovr: ovrNoHistorico(d, escalacoesDe.get(p.id) ?? []), habilidades: d.habilidadesDepois ?? habilidadesDe(d.posicao, d.ovrDepois, null), gols: d.gols,
        rival: r.times[outro], emCasa: d.slot.lado === 'mandante', pro: r.gols[d.slot.lado], contra: r.gols[outro],
        time: r.times[d.slot.lado], assistencias: d.assistencias,
        ...(comSeries(p.temporada_id) ? { serie: p.serie } : {}),
        // Cartões só existem nas Partidas da T2 (ADR-0021).
        ...(d.amarelos ? { amarelos: d.amarelos } : {}),
        ...(d.expulso ? { expulso: true } : {}),
      });
    }
    if (r.classico && r.decisivo && !p.amistoso) {
      // Com Substituição, o lugar teve dois Jogadores: vale o Jogador do decisivo (ADR-0061).
      const id = r.decisivoJogadorId !== undefined ? r.decisivoJogadorId : r.desempenhos.find((d) => d.slot.lado === r.decisivo!.lado && d.slot.indice === r.decisivo!.indice)?.jogadorId;
      const j = id ? porJogador.get(id) : undefined;
      if (j) {
        j.reiDoClassico++;
        j.trofeus.push({ tipo: 'REI_DO_CLASSICO', temporada: numero, rodada: p.rodada, fase: p.fase, time: r.times[r.decisivo.lado], partidaId: p.id });
      }
    }
  }
  // T2: o Capitão atual de cada Time (o do próximo jogo aberto; sem jogo aberto, o da última
  // Escalação), com a faixa "C" no site para todo mundo (ADR-0020).
  if (comRegrasT2 && temporada) {
    const maoDesde = new Map(
      (await banco.query<{ time_id: TimeId; escolhido_em: Date | string }>(`SELECT time_id, escolhido_em FROM capitao_a_mao`)).rows.map((r) => [r.time_id, new Date(r.escolhido_em)]),
    );
    for (const time of TIMES) {
      const proxima = await proximaPartidaDoTime(banco, time, agora);
      let id = proxima ? await capitaoDaPartida(banco, proxima.id, time, o.vinculos ?? new Set()) : null;
      if (!proxima) {
        const ultima = [...escalacoes].reverse().find((e) => e.time_id === time && e.capitao && partidas.some((p) => p.id === e.partida_id));
        id = ultima?.jogador_id ?? null;
        // Capitão à mão (ADR-0079) posto depois da última Escalação: sem jogo aberto, o site já
        // mostra a escolha do dono (senão ela só apareceria quando o Time tivesse jogo de novo).
        const mao = maoDesde.get(time);
        const apitoDaUltima = ultima ? partidasEmOrdem.get(ultima.partida_id)?.apito_inicial : undefined;
        if (mao && (!apitoDaUltima || mao > new Date(apitoDaUltima))) id = await capitaoSemPartida(banco, time, o.vinculos ?? new Set());
      }
      const j = id ? porJogador.get(id) : undefined;
      if (j && j.time === time) j.capitao = true;
    }
  }
  // Cartões (ADR-0116): Suspenso ou Pendurado para o próximo jogo do Time, no Elenco e na Carreira.
  if (comRegrasT2 && temporada) {
    for (const j of porJogador.values()) {
      if (idsDosTecnicos.has(j.id) || idsSemTime.has(j.id)) continue;
      // A conta é a da competição do próximo jogo do Time (Copa ou Séries); sem próximo, a do último.
      // Amistoso (ADR-0129): não cumpre nem dá Suspensão; vale o próximo jogo oficial.
      const doTime = partidas.filter((p) => !p.amistoso && (p.mandante_id === j.time || p.visitante_id === j.time));
      const proximo = doTime.find((p) => !encerrada(p));
      const haProximo = !!proximo;
      const referencia = proximo ?? [...doTime].reverse().find((p) => encerrada(p));
      const comp = referencia ? competicaoDe(referencia) : 'SERIE';
      if (comp === 'SUPERCOPA') continue;
      const ultimo = anteriorDoTime(j.time, temporada.id, comp, Infinity);
      const c = situacaoDosCartoes(jogosNaTemporada(j.id, temporada.id, comp), ultimo?.id ?? null, haProximo);
      if (c) j.cartoes = c;
    }
  }
  const media = (ns: number[]) => (ns.length ? Math.round((ns.reduce((s, n) => s + n, 0) / ns.length) * 100) / 100 : null);
  for (const j of porJogador.values()) {
    // Amistoso (ADR-0129): as notas dele ficam na linha própria.
    const oficiais = j.historico.filter((h) => !h.amistoso).map((h) => h.nota);
    j.notaMedia = media(oficiais);
    j.melhorNota = oficiais.length ? Math.max(...oficiais) : null;
    if (j.amistosos) {
      const notasA = j.historico.filter((h) => h.amistoso).map((h) => h.nota);
      j.amistosos.notaMedia = media(notasA);
      j.amistosos.melhorNota = notasA.length ? Math.max(...notasA) : null;
    }
    const notas = notasDaTemporada.get(j.id) ?? [];
    j.nestaTemporada.notaMedia = media(notas);
    j.nestaTemporada.melhorNota = notas.length ? Math.max(...notas) : null;
    j.temporadas = temporadasDe.get(j.id)?.size ?? 0;
    // OVR à mão (ADR-0079): o último ajuste vira a base, e cada ajuste é um degrau no gráfico,
    // depois do último jogo que ele tinha jogado.
    const meus = ajustes.get(j.id);
    if (meus?.length) {
      const ultimo = meus.at(-1)!;
      j.base = { ovr: ultimo.ovr, habilidades: ultimo.habilidades };
      j.degraus = meus.map((a) => ({ jogo: j.historico.filter((h) => apitoDaPartida.get(h.partidaId)!.getTime() < a.em.getTime()).length, ovr: a.ovr }));
    }
  }
  for (const [temporadaId, rodadas] of rodadasPorTemporada) {
    const numero = numeroDa.get(temporadaId)!;
    for (const r of rodadas) {
      for (const c of r.candidatos) {
        const j = porJogador.get(c.jogadorId);
        if (j && r.votacao === 'RODADA') j.vezesCandidato++;
      }
      for (const [craque, serie] of [[r.craque, 'A'], [r.craqueB ?? null, 'B']] as const) {
        const j = craque ? porJogador.get(craque.jogadorId) : undefined;
        if (j && craque) {
          j.craqueDaRodada++;
          j.trofeus.push({ tipo: 'CRAQUE_RODADA', temporada: numero, rodada: r.numero, fase: r.fase, time: craque.time, ...(serie === 'B' ? { serie } : {}) });
        }
      }
    }
  }

  // Seleção da Rodada e da Temporada (ADR-0041), da T2 em diante: da Rodada depois que o Resumo dela foi ao
  // ar; da Temporada depois do anúncio do Craque da Temporada (o mesmo Reels).
  for (const t of temporadas) {
    if (t.numero < TEMPORADA_DOS_DESTAQUES) continue;
    const series = comSeries(t.id);
    // Amistoso (ADR-0129): fora da Seleção.
    const ps = todas.filter((p) => p.temporada_id === t.id && p.resultado && encerrada(p) && !p.amistoso);
    const dar = (tipo: 'SELECAO_RODADA' | 'SELECAO_TEMPORADA', destaques: Destaque[], desempenhos: ReturnType<typeof desempenhosDasPartidas>, rodada?: Pick<LinhaPartida, 'rodada' | 'fase'>) => {
      for (const d of destaques) {
        const j = porJogador.get(d.jogadorId);
        const time = [...desempenhos].reverse().find((x) => x.jogadorId === d.jogadorId && x.posicao === d.posicao)?.time;
        if (!j || !time) continue;
        j.trofeus.push({ tipo, temporada: t.numero, posicao: d.posicao, time, ...(rodada ? { rodada: rodada.rodada, fase: rodada.fase } : {}), ...(d.serie === 'B' ? { serie: d.serie } : {}) });
      }
    };
    for (const rodadaId of new Set(ps.map((p) => p.rodada_id))) {
      const doDia = ps.filter((p) => p.rodada_id === rodadaId);
      if (doDia[0]!.resumo_status !== 'PUBLICADO') continue;
      const ds = desempenhosDasPartidas(doDia.map((p) => ({ resultado: p.resultado!, serie: p.serie })), series && !doDia[0]!.copa_etapa);
      dar('SELECAO_RODADA', destaquesDaRodada(ds), ds, doDia[0]!);
    }
    if (t.craque_revelado_em) {
      // Só jogos da Série: a Copa fica fora da Seleção da Temporada (ADR-0088).
      const ds = desempenhosDasPartidas(ps.filter((p) => !p.copa_etapa).map((p) => ({ resultado: p.resultado!, serie: p.serie })), series);
      dar('SELECAO_TEMPORADA', destaquesDaTemporada(ds, t.numero), ds);
    }
  }

  // ---- história das Temporadas: campeão (Final encerrada), vice, Craque (depois do anúncio), artilheiro
  const historia: TemporadaNaHistoria[] = [];
  for (const t of temporadas) {
    const resumidoNa = (id: string): JogadorResumido | null => {
      const r = resumido(id);
      return r ? { ...r, time: timeNaTemporada.get(`${t.id}:${id}`) ?? r.time } : null;
    };
    // Amistoso (ADR-0129): fora da história da Temporada (Final, artilheiro, campeões).
    const ps = todas.filter((p) => p.temporada_id === t.id && !p.amistoso);
    // A Final de cada Série (com duas Séries, as duas no mesmo dia: B às 16h, A às 18h).
    const desfecho = (serie: Serie) => {
      const corridos = corridosNa(t.id);
      const daLiga = ps.filter((p) => p.fase === 'LIGA' && p.serie === serie);
      const acabou = corridos && daLiga.length > 0 && daLiga.every(encerrada);
      const ordem = acabou ? tabelaDa(ps, t.id, serie).map((l) => l.time) : [];
      const final = corridos ? undefined : ps.find((p) => etapaDa(p.fase, p.rodada) === 'FINAL' && p.serie === serie);
      const rf = final && encerrada(final) ? final.resultado : null;
      const campeao = ordem[0] ?? (rf?.vencedor ? rf.times[rf.vencedor] : null);
      const vice = ordem[1] ?? (rf?.vencedor ? rf.times[rf.vencedor === 'mandante' ? 'visitante' : 'mandante'] : null);
      if (campeao) {
        for (const j of porJogador.values()) {
          if (jogouPor.has(`${t.id}:${campeao}:${j.id}`)) {
            j.titulos++;
            j.trofeus.push({ tipo: 'CAMPEAO', temporada: t.numero, time: campeao, ...(final ? { partidaId: final.id } : {}), ...(serie === 'B' ? { serie } : {}) });
          }
        }
      }
      return { final, rf, campeao, vice };
    };
    const craqueDa = (serie: Serie, id: string | null) => {
      const revelado = id && t.craque_revelado_em && new Date(t.craque_revelado_em).getTime() <= agora.getTime() ? id : null;
      const craque = revelado ? resumidoNa(revelado) : null;
      if (craque) {
        const j = porJogador.get(craque.jogadorId)!;
        j.craqueDaTemporada++;
        j.trofeus.push({ tipo: 'CRAQUE_TEMPORADA', temporada: t.numero, time: craque.time, ...(serie === 'B' ? { serie } : {}) });
      }
      return craque;
    };
    const { final, rf, campeao, vice } = desfecho('A');
    // Copa (ADR-0088): o Título é de quem entrou em campo pelo campeão na Copa.
    const finalDaCopa = ps.find((p) => p.copa_etapa === 'FINAL');
    const rfCopa = finalDaCopa && encerrada(finalDaCopa) ? finalDaCopa.resultado : null;
    const campeaoCopa = rfCopa?.vencedor ? rfCopa.times[rfCopa.vencedor] : null;
    if (campeaoCopa) {
      const naCopa = new Set(
        ps.filter((p) => p.copa_etapa && p.copa_etapa !== 'SUPERCOPA' && p.copa_etapa !== 'MUNDIAL' && encerrada(p)).flatMap((p) => p.resultado!.desempenhos.filter((d) => d.jogadorId && p.resultado!.times[d.slot.lado] === campeaoCopa).map((d) => d.jogadorId!)),
      );
      for (const id of naCopa) {
        const j = porJogador.get(id);
        if (!j) continue;
        j.titulos++;
        j.trofeus.push({ tipo: 'CAMPEAO_COPA', temporada: t.numero, time: campeaoCopa, partidaId: finalDaCopa!.id });
      }
    }
    // Supercopa (ADR-0118): o Título é de quem entrou em campo pelo campeão nela.
    const jogoDaSupercopa = ps.find((p) => p.copa_etapa === 'SUPERCOPA');
    const rfSupercopa = jogoDaSupercopa && encerrada(jogoDaSupercopa) ? jogoDaSupercopa.resultado : null;
    const campeaoSupercopa = rfSupercopa?.vencedor ? rfSupercopa.times[rfSupercopa.vencedor] : null;
    if (campeaoSupercopa && rfSupercopa) {
      for (const d of rfSupercopa.desempenhos) {
        const j = d.jogadorId && rfSupercopa.times[d.slot.lado] === campeaoSupercopa ? porJogador.get(d.jogadorId) : undefined;
        if (!j) continue;
        j.titulos++;
        j.trofeus.push({ tipo: 'CAMPEAO_SUPERCOPA', temporada: t.numero, time: campeaoSupercopa, partidaId: jogoDaSupercopa!.id });
      }
    }
    // Mundial da Mata (ADR-0211): o Título é de quem jogou o Mundial pelo campeão; os prêmios, de cada premiado.
    const jogosDoMundial = ps.filter((p) => p.copa_etapa === 'MUNDIAL');
    const finalDoMundial = jogosDoMundial.find((p) => p.rodada === RODADA_DA_FINAL_DO_MUNDIAL) ?? null;
    const rfMundial = finalDoMundial && encerrada(finalDoMundial) ? finalDoMundial.resultado : null;
    const campeaoMundial = rfMundial?.vencedor ? rfMundial.times[rfMundial.vencedor] : null;
    const premiosDoMundial = premiosMundiais.filter((x) => x.temporada_id === t.id);
    if (campeaoMundial) {
      const noMundial = new Set(jogosDoMundial.filter(encerrada).flatMap((p) => p.resultado!.desempenhos.filter((d) => d.jogadorId && p.resultado!.times[d.slot.lado] === campeaoMundial).map((d) => d.jogadorId!)));
      for (const id of noMundial) {
        const j = porJogador.get(id);
        if (!j) continue;
        j.titulos++;
        j.trofeus.push({ tipo: 'CAMPEAO_MUNDIAL', temporada: t.numero, time: campeaoMundial, partidaId: finalDoMundial!.id });
      }
      for (const x of premiosDoMundial) porJogador.get(x.jogador_id)?.trofeus.push({ tipo: TROFEU_DO_PREMIO[x.premio], temporada: t.numero, time: x.time_id, partidaId: finalDoMundial!.id });
    }
    const craque = craqueDa('A', t.craque_jogador_id);
    const b = comSeries(t.id) ? desfecho('B') : null;
    const craqueB = b ? craqueDa('B', t.craque_b_jogador_id) : null;
    // Artilheiro: mais gols na Temporada (desempate: menos jogos, depois quem se inscreveu antes).
    const gols = new Map<string, { gols: number; assistencias: number; jogos: number }>();
    for (const p of ps.filter(encerrada)) {
      for (const d of p.resultado!.desempenhos) {
        if (!d.jogadorId) continue;
        const g = gols.get(d.jogadorId) ?? { gols: 0, assistencias: 0, jogos: 0 };
        g.gols += d.gols;
        g.assistencias += d.assistencias;
        g.jogos++;
        gols.set(d.jogadorId, g);
      }
    }
    const [topo] = [...gols.entries()].filter(([, g]) => g.gols > 0).sort((a, b) => b[1].gols - a[1].gols || a[1].jogos - b[1].jogos || Number(a[0]) - Number(b[0]));
    const artilheiro = topo && resumidoNa(topo[0]) ? { ...resumidoNa(topo[0])!, gols: topo[1].gols } : null;
    // Mais assistências (ADR-0113): o mesmo desempate do artilheiro.
    const [topoAssist] = [...gols.entries()].filter(([, g]) => g.assistencias > 0).sort((a, b) => b[1].assistencias - a[1].assistencias || a[1].jogos - b[1].jogos || Number(a[0]) - Number(b[0]));
    const assistente = topoAssist && resumidoNa(topoAssist[0]) ? { ...resumidoNa(topoAssist[0])!, assistencias: topoAssist[1].assistencias } : null;
    // Melhor goleiro: maior nota média com pelo menos 3 jogos no gol.
    const goleiros = new Map<string, { notas: number[]; defesas: number; sofridos: number }>();
    for (const p of ps.filter(encerrada)) {
      for (const d of p.resultado!.desempenhos) {
        if (!d.jogadorId || d.posicao !== 'GOL') continue;
        const g = goleiros.get(d.jogadorId) ?? { notas: [], defesas: 0, sofridos: 0 };
        g.notas.push(d.nota);
        g.defesas += d.defesas;
        g.sofridos += d.golsSofridos;
        goleiros.set(d.jogadorId, g);
      }
    }
    const mediaDe = (ns: number[]) => ns.reduce((s, n) => s + n, 0) / ns.length;
    const [melhorGoleiro] = [...goleiros.entries()]
      .filter(([, g]) => g.notas.length >= 3)
      .sort((a, b) => mediaDe(b[1].notas) - mediaDe(a[1].notas) || a[1].sofridos / a[1].notas.length - b[1].sofridos / b[1].notas.length || Number(a[0]) - Number(b[0]));
    const goleiro =
      melhorGoleiro && resumidoNa(melhorGoleiro[0])
        ? { ...resumidoNa(melhorGoleiro[0])!, notaMedia: Math.round(mediaDe(melhorGoleiro[1].notas) * 100) / 100, jogos: melhorGoleiro[1].notas.length, defesas: melhorGoleiro[1].defesas, golsSofridos: melhorGoleiro[1].sofridos }
        : null;
    // Melhor zagueiro e melhor meia (ADR-0113): a regra do Carrapato e do Garçom (ADR-0041), em todas as
    // Temporadas e já durante a Temporada (como o goleiro). Com duas Séries, os da A.
    const porPosicao = destaquesDaTemporada(desempenhosDasPartidas(ps.filter((p) => p.resultado && encerrada(p)).map((p) => ({ resultado: p.resultado!, serie: p.serie })), comSeries(t.id)), t.numero);
    const daPosicao = (posicao: 'ZAG' | 'MEI') => {
      const d = porPosicao.find((x) => x.posicao === posicao && (x.serie ?? 'A') === 'A');
      const r = d ? resumidoNa(d.jogadorId) : null;
      return d && r ? { r: { ...r, posicao }, d } : null;
    };
    const zag = daPosicao('ZAG');
    const mei = daPosicao('MEI');
    const zagueiro = zag ? { ...zag.r, notaMedia: zag.d.nota, jogos: zag.d.jogos, desarmes: zag.d.numero.valor } : null;
    const meia = mei ? { ...mei.r, notaMedia: mei.d.nota, jogos: mei.d.jogos, assistencias: mei.d.numero.valor } : null;
    historia.push({
      numero: t.numero,
      status: t.status,
      inicio: diaTexto(t.inicio),
      campeao,
      vice,
      final: final && rf ? { partidaId: final.id, mandante: final.mandante_id, visitante: final.visitante_id, placar: placarDe(rf) } : null,
      craque,
      artilheiro,
      assistente,
      goleiro,
      zagueiro,
      meia,
      tabela: tabelaDa(ps, t.id, 'A'),
      ...(jogoDaSupercopa
        ? {
            supercopa: {
              campeao: campeaoSupercopa,
              partidaId: jogoDaSupercopa.id,
              mandante: jogoDaSupercopa.mandante_id,
              visitante: jogoDaSupercopa.visitante_id,
              placar: rfSupercopa ? placarDe(rfSupercopa) : null,
            },
          }
        : {}),
      ...(jogosDoMundial.length
        ? {
            mundial: {
              edicao: edicaoDoMundial(t.numero),
              campeao: campeaoMundial,
              final: finalDoMundial ? { partidaId: finalDoMundial.id, mandante: finalDoMundial.mandante_id, visitante: finalDoMundial.visitante_id, placar: rfMundial ? placarDe(rfMundial) : null } : null,
              premios: campeaoMundial ? premiosDoMundial.map((x) => ({ premio: x.premio, jogadorId: x.jogador_id, username: porJogador.get(x.jogador_id)?.username ?? '', time: x.time_id, numero: Number(x.numero) })) : [],
            },
          }
        : {}),
      ...(finalDaCopa
        ? {
            copa: {
              campeao: campeaoCopa,
              vice: rfCopa?.vencedor ? rfCopa.times[rfCopa.vencedor === 'mandante' ? 'visitante' : 'mandante'] : null,
              final: rfCopa ? { partidaId: finalDaCopa.id, mandante: finalDaCopa.mandante_id, visitante: finalDaCopa.visitante_id, placar: placarDe(rfCopa) } : null,
            },
          }
        : {}),
      ...(b
        ? {
            serieB: {
              campeao: b.campeao,
              vice: b.vice,
              final: b.final && b.rf ? { partidaId: b.final.id, mandante: b.final.mandante_id, visitante: b.final.visitante_id, placar: placarDe(b.rf) } : null,
              craque: craqueB,
              tabela: tabelaDa(ps, t.id, 'B'),
            },
          }
        : {}),
    });
  }
  for (const j of porJogador.values()) j.trofeus.sort((a, b) => b.temporada - a.temporada || (b.rodada ?? 99) - (a.rodada ?? 99));

  const atual = historia.find((h) => h.numero === temporada?.numero);
  /** Pontos corridos (ADR-0187): quantos caem e sobem, e quem já garantiu o título antes do fim. */
  const pontosCorridosDaLiga = (): Pick<LigaPublica, 'caem' | 'pontosCorridos'> => {
    if (!temporada || !temPontosCorridos(temporada.numero)) return {};
    const garantidoNa = (serie: Serie): TimeId | null => {
      const daSerie = todas.filter((p) => p.temporada_id === temporada.id && p.fase === 'LIGA' && p.serie === serie && !p.amistoso);
      if (!daSerie.length) return null;
      const faltam = daSerie.filter((p) => !encerrada(p)).map((p) => ({ mandante: p.mandante_id, visitante: p.visitante_id }));
      const linhas = tabelaDa(daSerie, temporada.id, serie);
      return faltam.length ? tituloGarantido(linhas, faltam) : (linhas[0]?.time ?? null);
    };
    const n = timesQueTrocamDeSerie(temporada.numero);
    return {
      caem: comSeries(temporada.id) ? n : 0,
      pontosCorridos: { rodadas: ultimaDaLiga.get(temporada.id) ?? 0, sobem: n, campeao: garantidoNa('A'), campeaoB: comSeries(temporada.id) ? garantidoNa('B') : null },
    };
  };
  /** O Mundial da Mata que abre a Temporada `numero` (ADR-0232): a chave dele ou a corrida até lá. */
  const mundialDoSite = async (numero: number) => {
    if (!temporada) return null;
    const daTemporada = (n: number) => todas.filter((p) => !p.amistoso && numeroDa.get(p.temporada_id) === n);
    // O Título só aparece depois do Ao Vivo do jogo que decide: nada de estragar a Final.
    const decidido = (n: number, tipo: TituloDoMundial) => {
      const ps = daTemporada(n).filter((p) =>
        tipo === 'SUPERCOPA'
          ? p.copa_etapa === 'SUPERCOPA'
          : tipo === 'COPA'
            ? p.copa_etapa === 'FINAL'
            : !p.copa_etapa && p.serie === tipo && (temPontosCorridos(n) ? p.fase === 'LIGA' : etapaDa(p.fase, p.rodada) === 'FINAL'),
      );
      return ps.every(encerrada);
    };
    // Só a Temporada atual pode ter Título em aberto; no Mundial que a abre, o ciclo já fechou.
    const ultima = temporada.numero === numero ? undefined : temporada;
    const disputados: TituloDoMundial[] = ultima
      ? [
          ...(daTemporada(ultima.numero).some((p) => p.copa_etapa === 'SUPERCOPA') ? (['SUPERCOPA'] as const) : []),
          'A',
          ...(daTemporada(ultima.numero).some((p) => p.copa_etapa && p.copa_etapa !== 'SUPERCOPA' && p.copa_etapa !== 'MUNDIAL') ? (['COPA'] as const) : []),
          ...(comSeries(ultima.id) ? (['B'] as const) : []),
        ]
      : [];
    // A História já segue o relógio: o campeão está lá assim que o Ao Vivo da Final dele termina.
    const h = ultima && historia.find((x) => x.numero === ultima.numero);
    const campeaoDe: Record<TituloDoMundial, TimeId | null | undefined> = { SUPERCOPA: h?.supercopa?.campeao, A: h?.campeao, COPA: h?.copa?.campeao, B: h?.serieB?.campeao };
    const confirmados = disputados.flatMap((tipo) => (campeaoDe[tipo] ? [{ time: campeaoDe[tipo]!, tipo, temporada: temporada.numero }] : []));
    return mundialParaOSite(banco, numero, decidido, temporada.numero, disputados, confirmados);
  };
  const atualNumero = temporada?.numero ?? 0;
  const mundial = await mundialDoSite(temMundial(atualNumero) ? atualNumero : proximaTemporadaComMundial(atualNumero));
  const mundialDecidido = temMundial(atualNumero) && !!historia.find((h) => h.numero === atualNumero)?.mundial?.campeao;
  const proximoMundial = mundialDecidido ? await mundialDoSite(proximaTemporadaComMundial(atualNumero)) : null;
  const trava = ativaLinha ? await travaDaSupercopa(banco, ativaLinha.id, agora) : null;
  const liga: LigaPublica = {
    ...(mundial ? { mundial } : {}),
    ...(proximoMundial ? { proximoMundial } : {}),
    atualizadoEm: agora.toISOString(),
    temporada: temporada ? { numero: temporada.numero, status: temporada.status } : null,
    times,
    tabela: atual?.tabela ?? [],
    ...pontosCorridosDaLiga(),
    // Grupos da T2 (ADR-0064): uma tabela por Grupo; caem os 4 últimos de cada.
    ...(temporada && gruposDe.get(temporada.id)
      ? {
          caem: timesQueCaem({ temSerieB: false, porGrupo: true }),
          grupos: GRUPOS.map((grupo) => {
            const times = gruposDe.get(temporada.id)![grupo];
            const doGrupo = todas.filter((p) => p.temporada_id === temporada.id && times.includes(p.mandante_id) && times.includes(p.visitante_id));
            return {
              grupo,
              nome: NOME_DO_GRUPO[grupo],
              tabela: classificar(
                doGrupo.filter((p) => p.fase === 'LIGA' && encerrada(p)).map((p) => ({ mandante: p.mandante_id, visitante: p.visitante_id, gm: p.resultado!.gols.mandante, gv: p.resultado!.gols.visitante })),
                times,
              ),
            };
          }),
        }
      : {}),
    ...(atual?.serieB && temporada ? { tabelaB: atual.serieB.tabela, series: { A: [...seriesDe.get(temporada.id)!.A], B: [...seriesDe.get(temporada.id)!.B] } } : {}),
    calendario,
    // Copa em andamento (ADR-0088): o site esconde Transferência, Convite e Troca casada.
    ...(temporadas.some((t) => {
      const primeiro = todas.filter((p) => p.temporada_id === t.id && p.copa_etapa && p.copa_etapa !== 'SUPERCOPA' && p.copa_etapa !== 'MUNDIAL').map((p) => apito(p).getTime());
      return !t.campeao_copa_id && primeiro.length > 0 && agora.getTime() >= Math.min(...primeiro) - CORTE_MINUTOS * 60_000;
    })
      ? { trocasFechadasNaCopa: true }
      : {}),
    // Times travados pelo Mundial ou pela Supercopa (ADR-0237 e ADR-0239).
    ...(trava ? { travaDaSupercopa: { times: trava.times, daSupercopa: trava.daSupercopa, noMundial: trava.noMundial, ...(trava.inscritosAte ? { inscritosAte: trava.inscritosAte.toISOString() } : {}), apito: trava.apito.toISOString() } } : {}),
    // Ranking de Palpites (ADR-0089): só Partidas já encerradas (o fim do Ao Vivo passou).
    ...(temporada && temMoedas(temporada.numero) ? { palpites: await rankingDePalpites(banco, temporada.id, agora) } : {}),
    ...(temporada && temMoedas(temporada.numero) ? { faseDaLoja: await faseDaLoja(banco, agora) } : {}),
    rodadas: temporada ? (rodadasPorTemporada.get(temporada.id) ?? []) : [],
    campeao: atual?.campeao ?? null,
    craqueDaTemporada: atual?.craque ?? null,
    ...(atual?.serieB ? { campeaoB: atual.serieB.campeao, craqueDaTemporadaB: atual.serieB.craque } : {}),
    temporadas: [...historia].reverse(),
    estrelas: estrelasDosTimes(historia.map((h) => ({ numero: h.numero, campeao: h.campeao, campeaoB: h.serieB?.campeao ?? null, campeaoCopa: h.copa?.campeao ?? null, campeaoSupercopa: h.supercopa?.campeao ?? null, campeaoMundial: h.mundial?.campeao ?? null }))),
    proximaTemporada: seguinte ? { numero: seguinte.numero, inicio: inicioDe(seguinte) } : null,
    ativa,
  };
  arquivos.set('liga.json', liga);
  arquivos.set('jogadores.json', [...porJogador.values()].filter((j) => !idsDosTecnicos.has(j.id) && !idsSemTime.has(j.id)));
  arquivos.set(
    'sem-time.json',
    [...idsSemTime].flatMap((id): JogadorPublico[] => {
      const j = porJogador.get(id);
      if (!j) return [];
      const { capitao: _c, cartoes: _k, ...resto } = j;
      return [{ ...resto, semTime: true }];
    }),
  );
  // Técnicos (ADR-0122): o boneco, o Time que treinam e a Carreira de quando jogavam.
  arquivos.set(
    'tecnicos.json',
    [...tecnicos.values()].flatMap((t): TecnicoPublico[] => {
      const j = porJogador.get(t.jogadorId);
      if (!j) return [];
      const { capitao: _c, cartoes: _k, ...resto } = j;
      return [{ ...resto, time: t.time, tecnicoDesde: t.desde }];
    }),
  );

  const elencos = await tamanhoDosElencos(banco);
  // Grito da Temporada (ADR-0112): opção de cada Time em cada Temporada.
  const gritosEscolhidos = new Map(
    (await banco.query<{ temporada_id: number; time_id: TimeId; opcao: number }>(`SELECT temporada_id, time_id, opcao FROM grito_da_temporada`)).rows.map((g) => [`${g.temporada_id}:${g.time_id}`, g.opcao]),
  );
  const gritosDe = (temporadaId: number, mandante: TimeId, visitante: TimeId) => {
    const r: Partial<Record<'mandante' | 'visitante', string>> = {};
    for (const [lado, t] of [['mandante', mandante], ['visitante', visitante]] as const) {
      const o = gritosEscolhidos.get(`${temporadaId}:${t}`);
      if (o !== undefined) r[lado] = gritoDoTime(t, o);
    }
    return Object.keys(r).length ? { gritos: r } : {};
  };
  // Marcação individual (ADR-0112): sai depois do Apito, só com marcador e alvo em campo.
  const marcacoesDe = new Map<string, { marcador: string; alvo: string }>();
  for (const m of (await banco.query<{ partida_id: number; time_id: TimeId; marcacao: { marcador?: unknown; alvo?: unknown } | null }>(`SELECT partida_id, time_id, marcacao FROM postura WHERE marcacao IS NOT NULL`)).rows) {
    if (m.marcacao?.marcador && m.marcacao.alvo) marcacoesDe.set(`${m.partida_id}:${m.time_id}`, { marcador: String(m.marcacao.marcador), alvo: String(m.marcacao.alvo) });
  }
  const marcacoesDaPartida = (p: { id: number; mandante_id: TimeId; visitante_id: TimeId }, linhas: LinhaEscalacao[] | undefined) => {
    const r: Partial<Record<'mandante' | 'visitante', { marcador: string; alvo: string }>> = {};
    for (const [lado, time, rival] of [['mandante', p.mandante_id, p.visitante_id], ['visitante', p.visitante_id, p.mandante_id]] as const) {
      const m = marcacoesDe.get(`${p.id}:${time}`);
      const emCampo = (t: TimeId, id: string) => (linhas ?? []).some((e) => e.time_id === t && !e.reserva && e.jogador_id === id);
      if (m && emCampo(time, m.marcador) && emCampo(rival, m.alvo)) r[lado] = m;
    }
    return Object.keys(r).length ? { marcacoes: r } : {};
  };
  // Beira do campo (ADR-0111): o Técnico congelado em cada Partida escalada da T3.
  const beiras = await beirasDasPartidas(banco, todas.filter((p) => escalacoesDe.has(p.id)).map((p) => p.id));
  const uniformesDe = await uniformesDasPartidas(banco, todas.filter((p) => escalacoesDe.has(p.id)).map((p) => p.id));
  // Formação, Postura (ADR-0203) e Pressão (ADR-0240): públicas desde a Escalação.
  const planosDe = await planosPublicosDasPartidas(
    banco,
    todas
      .map((p) => ({ id: p.id, mandante: p.mandante_id, visitante: p.visitante_id, temporada: numeroDa.get(p.temporada_id) ?? 0, fase: p.fase, amistoso: p.amistoso }))
      .filter((p) => escalacoesDe.has(p.id) && temRegrasT2(p.temporada)),
  );
  // ---- uma página por Partida escalada (de todas as Temporadas: o histórico aponta para elas) e,
  // antes do Corte, por Partida que aceita Palpite (ADR-0215): só o confronto, sem Escalação.
  // Copa de 20 (ADR-0182): para onde vai o vencedor de cada jogo.
  const destinos: Awaited<ReturnType<typeof destinosNaCopa>> = new Map();
  for (const id of new Set(todas.filter((p) => p.copa_etapa === 'CLASSICO').map((p) => p.temporada_id))) for (const [k, v] of await destinosNaCopa(banco, id)) destinos.set(k, v);
  for (const p of todas) {
    const linhas = escalacoesDe.get(p.id);
    // Cartões (ADR-0116): só nas Temporadas com Cartões (T2 em diante).
    const daCopa = competicaoDe(p);
    const comCartoes = temRegrasT2(numeroDa.get(p.temporada_id) ?? 0) && daCopa !== 'SUPERCOPA' && daCopa !== 'AMISTOSO';
    const apitoDaP = apito(p).getTime();
    // Mundial da Mata (ADR-0211): amarelo não pendura; só o vermelho tira do jogo seguinte.
    const pendurado = (e: LinhaEscalacao) => (comCartoes && daCopa !== 'MUNDIAL' && e.jogador_id && estaPendurado(jogosNaTemporada(e.jogador_id, p.temporada_id, daCopa, apitoDaP)) ? { pendurado: true as const } : {});
    /** Quem cumpre Suspensão nesta Partida: saiu do jogo anterior do Time, já encerrado. */
    const suspensosDe = (time: TimeId, doTime: LinhaEscalacao[]): NonNullable<EscalacaoPublica['fora']> => {
      if (!comCartoes) return [];
      const anterior = anteriorDoTime(time, p.temporada_id, daCopa, apitoDaP);
      if (!anterior) return [];
      const escalados = new Set(doTime.map((e) => e.jogador_id));
      return (escalacoesDe.get(anterior.id) ?? []).flatMap((e) => {
        if (e.time_id !== time || !e.jogador_id || escalados.has(e.jogador_id)) return [];
        const jogos = jogosNaTemporada(e.jogador_id, p.temporada_id, daCopa, apito(anterior).getTime() + 1);
        const ultimo = jogos.at(-1);
        if (!ultimo || ultimo.partidaId !== anterior.id) return [];
        const motivo = daCopa === 'MUNDIAL' ? suspensaoPeloJogo([], { amarelos: 0, expulso: ultimo.expulso }) : suspensaoPeloJogo(jogos.slice(0, -1), ultimo);
        if (!motivo) return [];
        const atual = porJogador.get(e.jogador_id);
        return [{ jogadorId: e.jogador_id, username: atual?.username ?? e.username ?? '', apelido: atual?.apelido ?? e.apelido ?? null, posicao: atual?.posicao ?? e.posicao, motivo, amarelos: amarelosQueContam(jogos) }];
      });
    };
    const de = (time: TimeId): EscalacaoPublica => {
      const doTime = (linhas ?? []).filter((e) => e.time_id === time);
      const banco = doTime.filter((e) => e.reserva).map((e) => ({ lugar: e.lugar, posicao: e.posicao, jogadorId: e.jogador_id, username: e.username, apelido: e.apelido ?? null, numero: e.numero ?? null, ...itensDaLinha(e), ovr: ovrPelasHabilidades(e.posicao, e.ovr_antes, e.habilidades_antes), habilidades: habilidadesDe(e.posicao, e.ovr_antes, e.habilidades_antes), ...pendurado(e) }));
      const fora = suspensosDe(time, doTime);
      return {
        time,
        jogadores: doTime
          .filter((e) => !e.reserva)
          .map((e) => ({ lugar: e.lugar, posicao: e.posicao, jogadorId: e.jogador_id, username: e.username, apelido: e.apelido ?? null, numero: e.numero ?? null, ...itensDaLinha(e), ovr: ovrPelasHabilidades(e.posicao, e.ovr_antes, e.habilidades_antes), habilidades: habilidadesDe(e.posicao, e.ovr_antes, e.habilidades_antes), ...(e.capitao ? { capitao: true as const } : {}), ...(e.fixado ? { fixado: true as const } : {}), ...pendurado(e) })),
        ...(banco.length ? { banco } : {}),
        ...(fora.length ? { fora } : {}),
      };
    };
    if (!linhas && !revelada(p) && !aceitaPalpite(p)) continue;
    const publica: PartidaPublica = {
      id: p.id,
      rodada: p.rodada,
      fase: p.fase,
      apito: apito(p).toISOString(),
      mandante: p.mandante_id,
      visitante: p.visitante_id,
      classico: ehClassico(p.mandante_id, p.visitante_id),
      situacao: situacao(p),
      escalacoes: linhas ? { mandante: de(p.mandante_id), visitante: de(p.visitante_id) } : null,
      ...(temPartidaLonga(numeroDa.get(p.temporada_id)) ? { longa: true as const } : {}),
      ...(temIntervalo(numeroDa.get(p.temporada_id)) ? { intervalo: true as const } : {}),
      // Estatísticas da Partida (ADR-0158): a partir da T4; o site conta pelos lances do resultado.
      ...(temEstatisticasDaPartida(numeroDa.get(p.temporada_id) ?? 0) ? { estatisticas: true as const } : {}),
      resultado: revelada(p) ? p.resultado : null,
      video: encerrada(p) && p.video_url?.startsWith('http') ? p.video_url : null,
      narracao: revelada(p) && p.narracao_url?.startsWith('http') ? p.narracao_url : null,
      ...(() => {
        if (p.amistoso) return { amistoso: true as const };
        const mm = mataMataDaPartida({ fase: p.fase, rodada: p.rodada, temporada: temporadas.find((t) => t.id === p.temporada_id)?.numero ?? 0, serie: p.serie, comSeries: comSeries(p.temporada_id), copa: p.copa_etapa });
        // Destino na Copa de 20 (ADR-0182): só depois do Apito, junto com o Ao Vivo.
        const destino = mm?.copa && revelada(p) ? destinos.get(p.id) : undefined;
        return mm ? { mataMata: destino ? { ...mm, destino } : mm } : {};
      })(),
      // Última Rodada (ADR-0053): só depois do Apito, junto com o Ao Vivo.
      ...(() => {
        if (!revelada(p)) return {};
        const daSerie = todas.filter((x) => x.temporada_id === p.temporada_id && x.serie === p.serie).map(linhaParaBriga);
        // Pontos corridos (ADR-0187): a mesma Briga do job da Partida.
        if (corridosNa(p.temporada_id)) {
          const trocam = comSeries(p.temporada_id) ? timesQueTrocamDeSerie(numeroDa.get(p.temporada_id) ?? 0) : 0;
          const b = brigaNosCorridos(linhaParaBriga(p), daSerie, timesDaSerie(p.temporada_id, p.serie), comSeries(p.temporada_id) ? p.serie : null, p.serie === 'B' ? { sobem: trocam, caem: 0 } : { sobem: 0, caem: trocam });
          return b ? { briga: b } : {};
        }
        // Com Grupos (T2, ADR-0064): a Briga é dentro do Grupo, com 2 vagas.
        const grupos = gruposDe.get(p.temporada_id) ?? null;
        const grupo = grupoDoTime(grupos, p.mandante_id);
        const b =
          grupos && grupo
            ? brigaDaPartida(linhaParaBriga(p), daSerie.filter((x) => grupos[grupo].includes(x.mandante) && grupos[grupo].includes(x.visitante)), grupos[grupo], null, { grupo, vagas: CLASSIFICAM_POR_GRUPO, caem: timesQueCaem({ temSerieB: false, porGrupo: true }) })
            : brigaDaPartida(linhaParaBriga(p), daSerie, timesDaSerie(p.temporada_id, p.serie), comSeries(p.temporada_id) ? p.serie : null, {
                // Rebaixamento (ADR-0115): só a Série A tem quem cai.
                caem: p.serie === 'A' ? timesQueCaem({ temSerieB: comSeries(p.temporada_id), porGrupo: false, temporada: numeroDa.get(p.temporada_id) ?? 0 }) : 0,
              });
        return b ? { briga: b } : {};
      })(),
      ...(p.copa_etapa && p.copa_etapa !== 'SUPERCOPA' && p.copa_etapa !== 'MUNDIAL' ? { copa: p.copa_etapa } : {}),
      ...(temMoedas(temporadas.find((t) => t.id === p.temporada_id)?.numero ?? 0) ? { palpite: true as const } : {}),
      // Perfil do Juiz (T3, ADR-0094): aparece com a Escalação; sai do id da Partida, igual na simulação.
      ...(linhas && temRegrasT3(temporadas.find((t) => t.id === p.temporada_id)?.numero ?? 0) ? { juiz: perfilDoJuiz(p.id) } : {}),
      ...(beiras.get(p.id) ? { tecnicos: beiras.get(p.id)!.tecnicos } : {}),
      ...(uniformesDe.get(p.id) ? { uniformes: uniformesDe.get(p.id)! } : {}),
      ...(planosDe.get(p.id) ? { planos: planosDe.get(p.id)! } : {}),
      ...(revelada(p) ? marcacoesDaPartida(p, linhas) : {}),
      // Arquibancada (T2): só nas Partidas simuladas com as regras da Temporada 2.
      ...(revelada(p) && (p.resultado as { postura?: unknown } | null)?.postura != null
        ? { torcida: { mandante: elencos.get(p.mandante_id) ?? 0, visitante: elencos.get(p.visitante_id) ?? 0 }, ...gritosDe(p.temporada_id, p.mandante_id, p.visitante_id) }
        : {}),
    };
    arquivos.set(`partidas/${p.id}.json`, publica);
  }
  return { arquivos };
}

/** Grava a exportação numa pasta (o job publica a mesma estrutura no R2). */
export async function escreverSite(exportacao: ExportacaoDoSite, pasta: string): Promise<string[]> {
  const { mkdir, writeFile } = await import('node:fs/promises');
  const { dirname, join } = await import('node:path');
  const escritos: string[] = [];
  for (const [caminho, conteudo] of exportacao.arquivos) {
    const destino = join(pasta, caminho);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, JSON.stringify(conteudo));
    escritos.push(caminho);
  }
  return escritos;
}

/** Os 20 melhores Palpiteiros da Temporada: pontos somados (além do teto do dia) e acertos. */
async function rankingDePalpites(banco: Banco, temporadaId: number, agora: Date): Promise<NonNullable<LigaPublica['palpites']>> {
  const linhas = (
    await banco.query<{ jogador_id: string; username: string; apelido: string | null; pontos: string; acertos: string; apito: Date | string; fase: 'LIGA' | 'MATA_MATA'; temporada: number }>(
      `SELECT x.jogador_id::text AS jogador_id, j.username, j.apelido, x.pontos::text AS pontos, (x.pontos > 0)::int::text AS acertos, p.apito_inicial AS apito, r.fase, tp.numero AS temporada
       FROM palpite x JOIN partida p ON p.id = x.partida_id JOIN rodada r ON r.id = p.rodada_id JOIN temporada tp ON tp.id = r.temporada_id JOIN jogador_todos j ON j.id = x.jogador_id
       WHERE r.temporada_id = $1 AND x.pontos IS NOT NULL AND NOT j.banido`,
      [temporadaId],
    )
  ).rows.filter((l) => new Date(l.apito).getTime() + duracaoAoVivoMs(l.fase, l.temporada) <= agora.getTime());
  const soma = new Map<string, { jogadorId: string; username: string; apelido: string | null; pontos: number; acertos: number }>();
  for (const l of linhas) {
    const a = soma.get(l.jogador_id) ?? { jogadorId: l.jogador_id, username: l.username, apelido: l.apelido, pontos: 0, acertos: 0 };
    a.pontos += Number(l.pontos);
    a.acertos += Number(l.acertos);
    soma.set(l.jogador_id, a);
  }
  return [...soma.values()].filter((a) => a.pontos > 0).sort((a, b) => b.pontos - a.pontos || b.acertos - a.acertos || Number(a.jogadorId) - Number(b.jogadorId)).slice(0, 20);
}

/**
 * OVR do Jogador depois da Partida, para o histórico (ADR-0098): fora de posição, o das
 * Habilidades com os pesos da Posição dele; na Posição, o que a simulação gravou.
 */
export function ovrNoHistorico(
  d: { jogadorId: string | null; posicao: Posicao; posicaoDeOrigem?: Posicao; ovrDepois: number; habilidadesDepois?: Habilidades },
  linhas: readonly Pick<LinhaEscalacao, 'jogador_id' | 'posicao' | 'posicao_de_origem'>[],
): number {
  const linha = linhas.find((l) => l.jogador_id !== null && l.jogador_id === d.jogadorId);
  const posicao = linha?.posicao_de_origem ?? d.posicaoDeOrigem ?? linha?.posicao ?? d.posicao;
  return posicao === d.posicao || !d.habilidadesDepois ? d.ovrDepois : ovrDasHabilidades(posicao, d.habilidadesDepois);
}

/**
 * OVR de uma linha da Escalação para o site (ADR-0101): o das Habilidades gravadas, com os pesos
 * da Posição em que ele jogou. Corrige o `ovr_antes` antigo de quem foi escalado logo depois de um
 * jogo fora de posição (ADR-0098), que ficou com o OVR da vaga. Sem Habilidades gravadas, o gravado.
 */
export function ovrPelasHabilidades(posicao: Posicao, ovr: number, habilidades: Habilidades | string | null): number {
  return habilidades ? ovrDasHabilidades(posicao, habilidadesDe(posicao, ovr, habilidades)) : ovr;
}

/** O troféu de cada prêmio individual do Mundial da Mata (ADR-0211). */
const TROFEU_DO_PREMIO: Record<PremioDoMundial, TipoTrofeu> = { CHUTEIRA: 'CHUTEIRA_DE_OURO', GARCOM: 'GARCOM_DE_OURO', MURALHA: 'MURALHA_DE_OURO', LUVA: 'LUVA_DE_OURO' };
