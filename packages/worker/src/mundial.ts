/**
 * Mundial da Mata (ADR-0211): a cada 4 Temporadas, os campeões do ciclo num mata-mata nos
 * primeiros dias da Pré-temporada seguinte, antes da Supercopa. Mora no Mata-mata da Temporada que
 * ele abre (Rodadas 91 a 95, `copa_etapa = 'MUNDIAL'`). Uma fase por dia, Final às 18h, jogo único
 * com pênaltis; manda quem está mais alto no ranking. O campeão ganha a estrela branca e 60 Moedas
 * (quem jogou o Mundial por ele e o Técnico ativo); Chuteira, Garçom, Muralha e Luva de Ouro, 20.
 */
import {
  chaveDoMundial,
  cicloDoMundial,
  diasAteADecisao,
  diasDoMundial,
  edicaoDoMundial,
  duracaoAoVivoMs,
  horariosDaFaseDoMundial,
  MOEDAS,
  NOME_DO_PREMIO_DO_MUNDIAL,
  premiosDoMundial,
  rankingDoMundial,
  RODADA_DA_FINAL_DO_MUNDIAL,
  rodadaDoMundial,
  temMoedas,
  temMundial,
  temPontosCorridos,
  timesDoMundial,
  vagasDaChave,
  type MundialPublico,
  type NumerosNoMundial,
  type PremioDoMundial,
  type TimeId,
  type TituloConquistado,
  type TituloDoMundial,
} from '@liga/shared';
import type { DadosDaChaveDoMundial, DadosDaExplicacaoDoMundial } from '@liga/renderer';
import type { ResultadoPartida } from '@liga/sim';
import type { Banco } from './banco.js';
import { apitoInicial, somarDias } from './calendario.js';
import { lancar } from './carteira.js';
import { SQL_RODADA_DA_FINAL } from './series.js';
import { tabela } from './tabela.js';

/** Semente do sorteio do desempate do ranking: fixa por edição. */
const semente = (numero: number) => numero * 7919;

interface LinhaDaTemporada {
  id: number;
  numero: number;
  a: TimeId | null;
  b: TimeId | null;
  copa: TimeId | null;
  supercopa: TimeId | null;
}

/** Quem perdeu o jogo que decidiu o Título (o vice). Nos pontos corridos, o 2º da tabela. */
async function viceDe(b: Banco, t: LinhaDaTemporada, tipo: TituloDoMundial, campeao: TimeId): Promise<TimeId | null> {
  if ((tipo === 'A' || tipo === 'B') && temPontosCorridos(t.numero)) {
    return (await tabela(b, t.id, tipo)).map((l) => l.time).find((x) => x !== campeao) ?? null;
  }
  const filtro =
    tipo === 'SUPERCOPA'
      ? `p.copa_etapa = 'SUPERCOPA'`
      : tipo === 'COPA'
        ? `p.copa_etapa = 'FINAL'`
        : `p.copa_etapa IS NULL AND NOT p.amistoso AND r.fase = 'MATA_MATA' AND r.numero = ${SQL_RODADA_DA_FINAL()} AND (p.serie = '${tipo}' OR $2::int = 1)`;
  const p = (
    await b.query<{ mandante_id: TimeId; visitante_id: TimeId }>(
      `SELECT p.mandante_id, p.visitante_id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND $2::int > 0 AND ${filtro} AND (p.mandante_id = $3 OR p.visitante_id = $3) LIMIT 1`,
      [t.id, t.numero, campeao],
    )
  ).rows[0];
  return p ? (p.mandante_id === campeao ? p.visitante_id : p.mandante_id) : null;
}

/** Os Títulos (e os vices deles) das Temporadas do ciclo do Mundial que abre a Temporada `numero`. */
export async function titulosDoCiclo(b: Banco, numero: number): Promise<{ campeoes: TituloConquistado[]; vices: TituloConquistado[] }> {
  const temporadas = (
    await b.query<LinhaDaTemporada>(
      `SELECT id, numero, campeao_id AS a, campeao_b_id AS b, campeao_copa_id AS copa, campeao_supercopa_id AS supercopa FROM temporada WHERE numero = ANY($1) ORDER BY numero`,
      [cicloDoMundial(numero)],
    )
  ).rows;
  const campeoes: TituloConquistado[] = [];
  const vices: TituloConquistado[] = [];
  for (const t of temporadas) {
    for (const tipo of ['SUPERCOPA', 'A', 'COPA', 'B'] as const) {
      const campeao = t[tipo === 'SUPERCOPA' ? 'supercopa' : tipo === 'COPA' ? 'copa' : tipo === 'A' ? 'a' : 'b'];
      if (!campeao) continue;
      campeoes.push({ time: campeao, tipo, temporada: t.numero });
      const vice = await viceDe(b, t, tipo, campeao);
      if (vice) vices.push({ time: vice, tipo, temporada: t.numero });
    }
  }
  return { campeoes, vices };
}

/** Os Times do Mundial que abre a Temporada `numero`, em ordem de ranking (vazio se ela não abre com Mundial). */
export async function timesDoMundialNoBanco(b: Banco, numero: number): Promise<TimeId[]> {
  if (!temMundial(numero)) return [];
  const { campeoes, vices } = await titulosDoCiclo(b, numero);
  const times = timesDoMundial(campeoes, vices, semente(numero));
  return times.length >= 2 ? times : [];
}

/**
 * O Mundial para o site (ADR-0232): o ranking com os Títulos de cada Time e o que ainda está em aberto.
 * `decidido` diz se o Título já pode aparecer (o Ao Vivo do jogo que decide acabou); o que não pode
 * conta como em aberto. `confirmados` são os campeões da Temporada em andamento, que o banco só grava
 * no fechamento dela (`atual`, com os Títulos em `disputados`): cada vaga se preenche assim que a Final dela acaba. Os vices só completam a chave quando não falta mais nenhum Título.
 */
export async function mundialParaOSite(b: Banco, numero: number, decidido: (temporada: number, tipo: TituloDoMundial) => boolean, atual: number, disputados: readonly TituloDoMundial[], confirmados: readonly TituloConquistado[] = []): Promise<MundialPublico | null> {
  if (!temMundial(numero)) return null;
  const { campeoes: todos, vices } = await titulosDoCiclo(b, numero);
  const doBanco = todos.filter((t) => decidido(t.temporada, t.tipo));
  const campeoes = [...doBanco, ...confirmados.filter((c) => !doBanco.some((t) => t.temporada === c.temporada && t.tipo === c.tipo))];
  const emAberto = disputados.filter((tipo) => !campeoes.some((t) => t.temporada === atual && t.tipo === tipo)).map((tipo) => ({ tipo, temporada: atual }));
  const porVir = cicloDoMundial(numero).filter((n) => n > atual);
  const dosCampeoes = rankingDoMundial(campeoes, semente(numero));
  const ordem = emAberto.length || porVir.length ? dosCampeoes.map((l) => l.time) : timesDoMundial(campeoes, vices, semente(numero));
  const dosVices = rankingDoMundial(vices, semente(numero) + 1);
  const ranking = ordem.map((time) => {
    const campeao = dosCampeoes.find((l) => l.time === time);
    const l = campeao ?? dosVices.find((x) => x.time === time)!;
    const titulos = (campeao ? campeoes : vices).filter((t) => t.time === time).map(({ tipo, temporada }) => ({ tipo, temporada }));
    return { time, pontos: l.pontos, recente: l.recente, ...(campeao ? {} : { vice: true as const }), titulos };
  });
  return ranking.length ? { edicao: edicaoDoMundial(numero), temporada: numero, ranking, emAberto, porVir } : null;
}

/** Quantos dias o Mundial que abre a Temporada `numero` ocupa (0 se não tem). */
export async function diasDoMundialNoBanco(b: Banco, numero: number): Promise<number> {
  const times = await timesDoMundialNoBanco(b, numero);
  return times.length ? diasDoMundial(times.length) : 0;
}

/**
 * Dados do Reels que explica o Mundial que abre a Temporada `numero`, com a última do ciclo ainda em
 * jogo: quem já tem Título, as Séries sem campeão e os dias. O Mundial começa 2 dias depois do jogo
 * que decide a Liga (no dia do meio sai o Craque e nasce a Temporada nova); até a T4, esse jogo é a
 * Final, 2 dias depois da última Rodada.
 */
export async function dadosDaExplicacaoDoMundial(b: Banco, numero: number): Promise<DadosDaExplicacaoDoMundial> {
  const { campeoes } = await titulosDoCiclo(b, numero);
  const t = (
    await b.query<{ id: number; a: TimeId | null; b: TimeId | null; fim: string | null }>(
      `SELECT t.id, t.campeao_id AS a, t.campeao_b_id AS b, (SELECT to_char(max(r.data), 'YYYY-MM-DD') FROM rodada r WHERE r.temporada_id = t.id AND r.fase = 'LIGA') AS fim FROM temporada t WHERE t.numero = $1`,
      [numero - 1],
    )
  ).rows[0];
  if (!t?.fim) throw new Error(`Mundial: a Temporada ${numero - 1} não tem Fase de Liga marcada`);
  const garantidos = rankingDoMundial(campeoes, semente(numero)).map((l) => ({
    time: l.time,
    pontos: l.pontos,
    titulos: campeoes.filter((c) => c.time === l.time).map((c) => c.tipo),
  }));
  const emAberto = (['A', 'B'] as const).filter((s) => !(s === 'A' ? t.a : t.b));
  const decisao = somarDias(t.fim, diasAteADecisao(numero - 1));
  return {
    edicao: edicaoDoMundial(numero),
    temporada: numero - 1,
    garantidos,
    emAberto,
    vagas: vagasDaChave(garantidos.length + emAberto.length),
    comeca: somarDias(decisao, 2),
    decisao,
  };
}

/** Dados do Reels que explica a chave do Mundial que abre a Temporada `numero`: só com a lista de campeões fechada. */
export async function dadosDaChaveDoMundial(b: Banco, numero: number): Promise<DadosDaChaveDoMundial> {
  const { edicao, emAberto, comeca } = await dadosDaExplicacaoDoMundial(b, numero);
  if (emAberto.length) throw new Error(`Mundial: ainda falta campeão da Série ${emAberto.join(' e ')}`);
  const { campeoes } = await titulosDoCiclo(b, numero);
  const ranking = rankingDoMundial(campeoes, semente(numero)).map((l) => ({
    time: l.time,
    pontos: l.pontos,
    titulos: campeoes.filter((c) => c.time === l.time).map(({ tipo, temporada }) => ({ tipo, temporada })),
  }));
  return { edicao, comeca, ranking };
}

async function inserirFase(b: Banco, temporadaId: number, vagas: number, dia: string, pares: readonly (readonly [TimeId, TimeId])[], ranking: readonly TimeId[]): Promise<void> {
  const rodadaId = (
    await b.query<{ id: number }>(`INSERT INTO rodada (temporada_id, numero, fase, data) VALUES ($1, $2, 'MATA_MATA', $3) RETURNING id`, [temporadaId, rodadaDoMundial(vagas), dia])
  ).rows[0]!.id;
  const horarios = horariosDaFaseDoMundial(pares.length);
  for (const [k, [x, y]] of pares.entries()) {
    // Manda quem está mais alto no ranking.
    const [m, v] = ranking.indexOf(x) <= ranking.indexOf(y) ? [x, y] : [y, x];
    const serie = (await b.query<{ serie: 'A' | 'B' }>(`SELECT serie FROM serie_do_time WHERE temporada_id = $1 AND time_id = $2`, [temporadaId, m])).rows[0]?.serie ?? 'A';
    await b.query(`INSERT INTO partida (rodada_id, mandante_id, visitante_id, apito_inicial, serie, copa_etapa) VALUES ($1, $2, $3, $4, $5, 'MUNDIAL')`, [
      rodadaId,
      m,
      v,
      apitoInicial(dia, horarios[k]!).toISOString(),
      serie,
    ]);
  }
}

/**
 * Cria a 1ª fase do Mundial que abre a Temporada (no nascimento dela), terminando na véspera da
 * Supercopa: `primeiroDia` é o dia da 1ª fase. Devolve quantos dias ele ocupa (0 = não tem).
 */
export async function criarMundial(b: Banco, temporadaId: number, numero: number, primeiroDia: string): Promise<number> {
  const ranking = await timesDoMundialNoBanco(b, numero);
  if (!ranking.length) return 0;
  const chave = chaveDoMundial(ranking);
  const jogos = chave.filter((p): p is readonly [TimeId, TimeId] => p[1] !== null);
  await inserirFase(b, temporadaId, vagasDaChave(ranking.length), primeiroDia, jogos, ranking);
  return diasDoMundial(ranking.length);
}

interface JogoDoMundial {
  id: number;
  rodada: number;
  dia: string;
  apito: Date | string;
  mandante_id: TimeId;
  visitante_id: TimeId;
  resultado: ResultadoPartida | null;
}

async function jogosDoMundial(b: Banco, temporadaId: number): Promise<JogoDoMundial[]> {
  return (
    await b.query<JogoDoMundial>(
      `SELECT p.id, r.numero AS rodada, to_char(r.data, 'YYYY-MM-DD') AS dia, p.apito_inicial AS apito, p.mandante_id, p.visitante_id, p.resultado
       FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.copa_etapa = 'MUNDIAL' ORDER BY p.apito_inicial`,
      [temporadaId],
    )
  ).rows;
}

export type PassoDoMundial = 'NADA' | 'FASE_CRIADA' | 'MUNDIAL_ENCERRADO';

/** Onde o Mundial está: a chave de cada fase (com folga na 1ª) e quem já passou. */
export async function chaveNoBanco(b: Banco, temporadaId: number, numero: number): Promise<{ ranking: TimeId[]; fases: { vagas: number; pares: (readonly [TimeId, TimeId | null])[]; vencedores: (TimeId | null)[] }[] } | null> {
  const jogos = await jogosDoMundial(b, temporadaId);
  if (!jogos.length) return null;
  const ranking = await timesDoMundialNoBanco(b, numero);
  const fases: { vagas: number; pares: (readonly [TimeId, TimeId | null])[]; vencedores: (TimeId | null)[] }[] = [];
  let pares: (readonly [TimeId, TimeId | null])[] = chaveDoMundial(ranking);
  let vagas = vagasDaChave(ranking.length);
  for (;;) {
    const daFase = jogos.filter((j) => j.rodada === rodadaDoMundial(vagas));
    const vencedores = pares.map(([x, y]) => {
      if (y === null) return x;
      const j = daFase.find((q) => (q.mandante_id === x && q.visitante_id === y) || (q.mandante_id === y && q.visitante_id === x));
      return j?.resultado?.vencedor ? (j.resultado.times[j.resultado.vencedor] as TimeId) : null;
    });
    fases.push({ vagas, pares, vencedores });
    if (vagas === 2 || vencedores.some((v) => v === null) || !jogos.some((j) => j.rodada === rodadaDoMundial(vagas / 2))) break;
    pares = Array.from({ length: vencedores.length / 2 }, (_, i) => [vencedores[2 * i]!, vencedores[2 * i + 1]!] as const);
    vagas /= 2;
  }
  return { ranking, fases };
}

/**
 * Avança o Mundial da Temporada: com a fase do dia toda jogada, cria a seguinte no dia seguinte
 * (ou, se era a Final, grava o campeão e paga o Título e os prêmios). Os jobs `escalar` e
 * `resumo` chamam antes de procurar Partidas.
 */
export async function avancarMundial(banco: Banco, temporadaId: number, numero: number): Promise<PassoDoMundial> {
  return banco.transacao(async (b) => {
    const c = await chaveNoBanco(b, temporadaId, numero);
    if (!c) return 'NADA';
    const ultima = c.fases[c.fases.length - 1]!;
    if (ultima.vencedores.some((v) => v === null)) return 'NADA';
    if (ultima.vagas === 2) {
      const campeao = ultima.vencedores[0]!;
      const r = await b.query(`UPDATE temporada SET campeao_mundial_id = $2 WHERE id = $1 AND campeao_mundial_id IS NULL RETURNING id`, [temporadaId, campeao]);
      if (!r.rows.length) return 'NADA';
      await fecharMundial(b, temporadaId, numero, campeao);
      return 'MUNDIAL_ENCERRADO';
    }
    const jogos = await jogosDoMundial(b, temporadaId);
    const diaDaFase = jogos.filter((j) => j.rodada === rodadaDoMundial(ultima.vagas)).map((j) => j.dia)[0]!;
    const pares = Array.from({ length: ultima.vencedores.length / 2 }, (_, i) => [ultima.vencedores[2 * i]!, ultima.vencedores[2 * i + 1]!] as const);
    await inserirFase(b, temporadaId, ultima.vagas / 2, somarDias(diaDaFase, 1), pares, c.ranking);
    return 'FASE_CRIADA';
  });
}

/** Avança o Mundial que ainda não tem campeão (se houver). */
export async function avancarMundialPendente(banco: Banco): Promise<PassoDoMundial> {
  const t = (
    await banco.query<{ id: number; numero: number }>(
      `SELECT t.id, t.numero FROM temporada t WHERE t.campeao_mundial_id IS NULL
         AND EXISTS (SELECT 1 FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = t.id AND p.copa_etapa = 'MUNDIAL')
       ORDER BY t.numero LIMIT 1`,
    )
  ).rows[0];
  return t ? avancarMundial(banco, t.id, t.numero) : 'NADA';
}

/** Os números de cada Jogador no Mundial da Temporada (só jogos do Mundial, sem Jogador da Base). */
export async function numerosNoMundial(b: Banco, temporadaId: number): Promise<NumerosNoMundial[]> {
  const jogos = (await jogosDoMundial(b, temporadaId)).filter((j) => j.resultado);
  const por = new Map<string, NumerosNoMundial & { somaNotas: number }>();
  for (const j of jogos) {
    for (const d of j.resultado!.desempenhos) {
      if (!d.jogadorId) continue;
      const time = j.resultado!.times[d.slot.lado] as TimeId;
      const n = por.get(d.jogadorId) ?? { jogadorId: d.jogadorId, time, jogos: 0, notaMedia: 0, somaNotas: 0, gols: 0, assistencias: 0, desarmes: 0, jogosNoGol: 0, golsSofridos: 0, defesas: 0 };
      n.time = time;
      n.jogos++;
      n.somaNotas += d.nota;
      n.notaMedia = n.somaNotas / n.jogos;
      n.gols += d.gols;
      n.assistencias += d.assistencias;
      n.desarmes += d.desarmes + (d.bloqueios ?? 0);
      if (d.posicao === 'GOL') {
        n.jogosNoGol++;
        n.golsSofridos += d.golsSofridos;
        n.defesas += d.defesas;
      }
      por.set(d.jogadorId, n);
    }
  }
  return [...por.values()].map(({ somaNotas: _, ...n }) => n);
}

/** O número que aparece embaixo do nome do premiado: gols, assistências, desarmes ou gols sofridos por jogo. */
export function numeroDoPremio(premio: PremioDoMundial, n: NumerosNoMundial): number {
  return premio === 'CHUTEIRA' ? n.gols : premio === 'GARCOM' ? n.assistencias : premio === 'MURALHA' ? n.desarmes : Math.round((n.golsSofridos / n.jogosNoGol) * 100) / 100;
}

/** Campeão e prêmios: grava os premiados e paga (60 pelo Título, 20 por prêmio). */
async function fecharMundial(b: Banco, temporadaId: number, numero: number, campeao: TimeId): Promise<void> {
  const jogos = (await jogosDoMundial(b, temporadaId)).filter((j) => j.resultado);
  const final = jogos.find((j) => j.rodada === RODADA_DA_FINAL_DO_MUNDIAL)!;
  const visivelEm = new Date(new Date(final.apito).getTime() + duracaoAoVivoMs('MATA_MATA', numero));
  const numeros = await numerosNoMundial(b, temporadaId);
  const premios = premiosDoMundial(numeros);
  for (const [premio, vencedores] of Object.entries(premios) as [PremioDoMundial, NumerosNoMundial[]][]) {
    for (const n of vencedores) {
      await b.query(`INSERT INTO premio_mundial (temporada_id, premio, jogador_id, time_id, numero) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`, [temporadaId, premio, n.jogadorId, n.time, numeroDoPremio(premio, n)]);
      if (temMoedas(numero)) {
        await lancar(b, { jogadorId: n.jogadorId, tipo: 'PREMIO_MUNDIAL', referencia: `m${temporadaId}:${premio}`, valor: MOEDAS.PREMIO_MUNDIAL, descricao: NOME_DO_PREMIO_DO_MUNDIAL[premio], visivelEm });
      }
    }
  }
  if (!temMoedas(numero)) return;
  const jogaram = new Set(jogos.flatMap((j) => j.resultado!.desempenhos.filter((d) => d.jogadorId && j.resultado!.times[d.slot.lado] === campeao).map((d) => d.jogadorId!)));
  const tecnicos = (await b.query<{ id: string }>(`SELECT jogador_id::text AS id FROM tecnico WHERE time_id = $1 AND status = 'ATIVO'`, [campeao])).rows.map((x) => x.id);
  for (const id of new Set([...jogaram, ...tecnicos])) {
    await lancar(b, { jogadorId: id, tipo: 'TITULO_MUNDIAL', referencia: `m${temporadaId}`, valor: MOEDAS.TITULO_MUNDIAL, descricao: 'Título do Mundial da Mata', visivelEm });
  }
}

/** Os premiados do Mundial da Temporada, para o Resumo da Final e o site. */
export async function premiadosDoMundial(b: Banco, temporadaId: number): Promise<{ premio: PremioDoMundial; jogadorId: string; time: TimeId; numero: number }[]> {
  return (
    await b.query<{ premio: PremioDoMundial; jogador_id: string; time_id: TimeId; numero: string }>(
      `SELECT premio, jogador_id::text AS jogador_id, time_id, numero FROM premio_mundial WHERE temporada_id = $1 ORDER BY array_position(ARRAY['CHUTEIRA','GARCOM','MURALHA','LUVA'], premio), jogador_id`,
      [temporadaId],
    )
  ).rows.map((r) => ({ premio: r.premio, jogadorId: r.jogador_id, time: r.time_id, numero: Number(r.numero) }));
}
