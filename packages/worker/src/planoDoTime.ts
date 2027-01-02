/**
 * Plano do Time (ADRs 0111 e 0112): o que o Técnico decide (Postura, Formação e titulares
 * fixados), a Sugestão do Capitão (vale nos campos que o Técnico não decidiu até o Corte) e o
 * que fica sempre com o Capitão (Batedores, cobradores de escanteio, Marcação individual,
 * Grito da Temporada e Chamada da Presença).
 */
import { PRESSAO_PADRAO, PRESSOES, temPontosCorridos, type Pressao, ESTREIA_NA, FALA_DO_TIME, FORMACAO_PADRAO, FORMACAO_PADRAO_T4, POSTURAS, VAGAS_DA_FORMACAO_T4, ehRodadaDaCopa, ehRodadaDaSupercopa, ehRodadaDoMundial, ehFormacao, ehFormacaoT4, FIXADOS_T4, onzeEmCampo, gritoDoTime, temTecnicoObrigatorio, type EstreiaDoNovato, type Formacao, type FormacaoT4, type PosicaoT4, type Postura, type TimeId, formacaoValeNaTemporada, formacaoPadraoDoOnze, nomeDaFormacaoT4 } from '@liga/shared';
import { avisarPessoas } from './avisosPessoais.js';
import type { Banco } from './banco.js';
import { fimDaInscricaoNaPartida } from './escalacao.js';
import { MAXIMO_DE_FIXADOS, cargoDe, marcarDecisao, quemDecide, tecnicoDoTime } from './tecnico.js';
import { capitaoDaPartida, proximaPartidaDoTime, suspensos } from './temporada2.js';

export interface LinhaDoPlano {
  postura: Postura;
  pressao: Pressao;
  formacao: Formacao;
  fixados: string[];
  escanteio: string[];
  marcacao: { marcador: string; alvo: string } | null;
}

type Campo = 'postura' | 'formacao' | 'fixados' | 'pressao';
interface Sugestao {
  postura?: Postura;
  pressao?: Pressao;
  formacao?: Formacao;
  fixados?: string[];
}

/** A Partida é da T4 em diante: só o Técnico decide o Plano (ADR-0158). */
export async function tecnicoObrigatorioNaPartida(b: Banco, partidaId: number): Promise<boolean> {
  const numero = (await b.query<{ numero: number }>(`SELECT t.numero FROM partida p JOIN rodada ro ON ro.id = p.rodada_id JOIN temporada t ON t.id = ro.temporada_id WHERE p.id = $1`, [partidaId])).rows[0]?.numero ?? 0;
  return temTecnicoObrigatorio(numero);
}

/**
 * O Plano que vale na Escalação: o campo que o Técnico decidiu; senão a Sugestão do Capitão
 * (quando o Time tem Técnico); senão o que foi escolhido antes (Capitão sem Técnico) ou o padrão.
 */
export async function planosDaPartida(b: Banco, partidaId: number): Promise<Map<TimeId, LinhaDoPlano>> {
  return (await planosDasPartidas(b, [partidaId])).get(partidaId) ?? new Map();
}

/** O Plano de várias Partidas numa consulta só (o site exporta centenas de uma vez). */
async function planosDasPartidas(b: Banco, ids: readonly number[]): Promise<Map<number, Map<TimeId, LinhaDoPlano>>> {
  const linhas = (
    await b.query<{ partida_id: number; numero: number; time_id: TimeId; postura: Postura | null; pressao: Pressao | null; formacao: Formacao | null; fixados: string[] | null; escanteio: string[] | null; marcacao: { marcador: string; alvo: string } | null; sugestao: Sugestao | null; do_tecnico: Campo[] | null }>(
      `SELECT po.partida_id, t.numero, po.time_id, po.postura, po.pressao, po.formacao, po.fixados, po.escanteio, po.marcacao, po.sugestao, po.do_tecnico
       FROM postura po JOIN partida p ON p.id = po.partida_id JOIN rodada ro ON ro.id = p.rodada_id JOIN temporada t ON t.id = ro.temporada_id
       WHERE po.partida_id = ANY($1::int[])`,
      [ids],
    )
  ).rows;
  const r = new Map<number, Map<TimeId, LinhaDoPlano>>();
  for (const l of linhas) {
    const soTecnico = temTecnicoObrigatorio(l.numero);
    const daPartida = r.get(l.partida_id) ?? new Map<TimeId, LinhaDoPlano>();
    r.set(l.partida_id, daPartida);
    const doTecnico = new Set(l.do_tecnico ?? []);
    const sug = l.sugestao ?? {};
    // Da T4 em diante (ADR-0158) só vale o que o Técnico decidiu; antes, vale a Sugestão e a escolha do Capitão.
    const vale = <K extends Campo>(c: K, coluna: LinhaDoPlano[K] | null | undefined): LinhaDoPlano[K] | undefined =>
      doTecnico.has(c) ? (coluna ?? undefined) : soTecnico ? undefined : ((sug[c] as LinhaDoPlano[K] | undefined) ?? coluna ?? undefined);
    daPartida.set(l.time_id, {
      postura: vale('postura', l.postura) ?? 'EQUILIBRADA',
      pressao: vale('pressao', l.pressao) ?? PRESSAO_PADRAO,
      formacao: vale('formacao', l.formacao) ?? FORMACAO_PADRAO,
      fixados: (vale('fixados', l.fixados) ?? []).map(String),
      escanteio: (l.escanteio ?? []).map(String),
      marcacao: l.marcacao ?? null,
    });
  }
  return r;
}

/** A Pressão (ADR-0208) entra na simulação só na Liga em pontos corridos (T5 em diante), fora de Amistoso. */
export const pressaoNaPartida = (p: { temporada: number; fase: string; amistoso: boolean }): boolean =>
  temPontosCorridos(p.temporada) && p.fase === 'LIGA' && !p.amistoso;

/**
 * Formação e Postura que valem em cada lado (ADR-0203), públicas a partir da Escalação. Iguais às
 * da simulação: sem escolha, Equilibrada e a Formação padrão (4-4-2 com 11 em campo). A Pressão
 * (ADR-0240) só sai onde a simulação a usa (`pressaoNaPartida`).
 */
export async function planosPublicosDasPartidas(
  b: Banco,
  partidas: readonly { id: number; mandante: TimeId; visitante: TimeId; temporada: number; fase: string; amistoso: boolean }[],
): Promise<Map<number, Record<'mandante' | 'visitante', { formacao: Formacao | FormacaoT4; postura: Postura; pressao?: Pressao }>>> {
  const planos = await planosDasPartidas(b, partidas.map((p) => p.id));
  const de = (p: (typeof partidas)[number], t: TimeId) => {
    const pl = planos.get(p.id)?.get(t);
    const f = pl?.formacao;
    const formacao = onzeEmCampo(p.temporada) ? (ehFormacaoT4(f) ? f : FORMACAO_PADRAO_T4) : ehFormacao(f) ? f : FORMACAO_PADRAO;
    return { formacao, postura: pl?.postura ?? 'EQUILIBRADA', ...(pressaoNaPartida(p) ? { pressao: pl?.pressao ?? PRESSAO_PADRAO } : {}) };
  };
  return new Map(partidas.map((p) => [p.id, { mandante: de(p, p.mandante), visitante: de(p, p.visitante) }]));
}

const iso = (d: Date) => d.toISOString();

/** Quem pode mexer no Plano do Time e em quais campos, no próximo jogo. */
export async function papelNoTime(
  b: Banco,
  pessoaId: string,
  agora: Date,
  comVinculo: ReadonlySet<string>,
): Promise<{ time: TimeId; partidaId: number; tecnico: boolean; capitao: boolean; temTecnico: boolean } | null> {
  const cargo = await cargoDe(b, pessoaId);
  const time = cargo?.time ?? (await b.query<{ time_id: TimeId }>(`SELECT time_id FROM jogador WHERE id = $1 AND NOT banido`, [pessoaId])).rows[0]?.time_id;
  if (!time) return null;
  const p = await proximaPartidaDoTime(b, time, agora);
  if (!p) return null;
  const temTecnico = !!(await tecnicoDoTime(b, time));
  const capitao = !cargo && (await capitaoDaPartida(b, p.id, time, comVinculo)) === pessoaId;
  return { time, partidaId: p.id, tecnico: !!cargo, capitao, temTecnico };
}

async function gravar(b: Banco, partidaId: number, time: TimeId, coluna: string, valor: unknown, quem: string, agora: Date, doTecnico?: Campo): Promise<void> {
  await b.query(
    `INSERT INTO postura (partida_id, time_id, ${coluna}, capitao_id, escolhida_em${doTecnico ? ', do_tecnico' : ''}) VALUES ($1, $2, $3, $4, $5${doTecnico ? `, '["${doTecnico}"]'::jsonb` : ''})
     ON CONFLICT (partida_id, time_id) DO UPDATE SET ${coluna} = EXCLUDED.${coluna}, escolhida_em = EXCLUDED.escolhida_em${
       doTecnico ? `, do_tecnico = (SELECT jsonb_agg(DISTINCT x) FROM jsonb_array_elements_text(postura.do_tecnico || '["${doTecnico}"]'::jsonb) x)` : ''
     }`,
    [partidaId, time, typeof valor === 'string' ? valor : JSON.stringify(valor), quem, iso(agora)],
  );
}

async function gravarSugestao(b: Banco, partidaId: number, time: TimeId, campo: Campo, valor: unknown, agora: Date): Promise<void> {
  await b.query(
    `INSERT INTO postura (partida_id, time_id, sugestao, escolhida_em) VALUES ($1, $2, jsonb_build_object($3::text, $4::jsonb), $5)
     ON CONFLICT (partida_id, time_id) DO UPDATE SET sugestao = coalesce(postura.sugestao, '{}'::jsonb) || jsonb_build_object($3::text, $4::jsonb)`,
    [partidaId, time, campo, JSON.stringify(valor), iso(agora)],
  );
}

export interface ResultadoDoPlano {
  ok: boolean;
  mensagem: string;
}

/**
 * Quem foi titular fixado no jogo anterior do Time (ADR-0111): fica um jogo sem poder ser fixado
 * (uma vez a cada 2 jogos, Liga, Copa e Amistoso na mesma conta). Nesse jogo, joga pela Presença normal.
 */
/** O Amistoso conta como qualquer jogo: fixar nele gasta a vez, e a vez vale nele (ADR-0191). */
export async function fixadosNoJogoAnterior(b: Banco, time: TimeId, partidaId: number): Promise<Set<string>> {
  const r = await b.query<{ id: string }>(
    `WITH esta AS (SELECT apito_inicial FROM partida WHERE id = $2),
          anterior AS (
            SELECT p.id FROM partida p, esta
             WHERE (p.mandante_id = $1 OR p.visitante_id = $1) AND p.id <> $2 AND p.status <> 'PENDENTE' AND p.apito_inicial < esta.apito_inicial
             ORDER BY p.apito_inicial DESC LIMIT 1)
     SELECT e.jogador_id::text AS id FROM escalacao e JOIN anterior a ON a.id = e.partida_id WHERE e.time_id = $1 AND e.fixado`,
    [time, partidaId],
  );
  return new Set(r.rows.map((l) => l.id));
}

/** Do Elenco, quem chegou depois do limite da Partida (Copa ou Mata-mata) e onde estreia. */
export async function novatosDaPartida(b: Banco, time: TimeId, partidaId: number): Promise<{ ids: Set<string>; estreia: EstreiaDoNovato }> {
  const p = (
    await b.query<{ temporada_id: number; rodada: number; fase: 'LIGA' | 'MATA_MATA'; amistoso: boolean }>(
      `SELECT r.temporada_id, r.numero AS rodada, r.fase, p.amistoso FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE p.id = $1`,
      [partidaId],
    )
  ).rows[0];
  const ate = p ? await fimDaInscricaoNaPartida(b, p, time) : null;
  const estreia: EstreiaDoNovato = p && (ehRodadaDaSupercopa(p.rodada) || ehRodadaDoMundial(p.rodada)) ? 'COPA' : p && ehRodadaDaCopa(p.rodada) ? 'LIGA' : 'TEMPORADA';
  if (!ate) return { ids: new Set(), estreia };
  const r = await b.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE time_id = $1 AND NOT banido AND inscrito_em > $2`, [time, ate.toISOString()]);
  return { ids: new Set(r.rows.map((l) => l.id)), estreia };
}

/** A Formação de 11 do plano: a escolhida pelo Técnico ou a padrão (4-4-2). */
async function formacaoT4DoPlano(b: Banco, partidaId: number, time: TimeId, numero: number): Promise<FormacaoT4> {
  const f: unknown = (await planosDaPartida(b, partidaId)).get(time)?.formacao;
  return formacaoValeNaTemporada(f, numero) ? f : formacaoPadraoDoOnze(numero);
}

const NA_VAGA: Record<PosicaoT4, [string, string]> = {
  GOL: ['goleiro', 'goleiros'], ZAG: ['zagueiro', 'zagueiros'], LAT: ['lateral', 'laterais'], VOL: ['volante', 'volantes'], MEI: ['meia', 'meias'], PON: ['ponta', 'pontas'], ATA: ['atacante', 'atacantes'],
};
/** Fixados além das vagas da Formação (11 em campo): o que sobra iria para o Banco. null = todos cabem. */
async function semVagaNaFormacao(b: Banco, ids: readonly string[], formacao: FormacaoT4): Promise<string | null> {
  const n = (await b.query<{ posicao: PosicaoT4; n: string }>(`SELECT posicao, count(*) AS n FROM jogador WHERE id::text = ANY($1) GROUP BY posicao`, [ids])).rows;
  const partes = n.flatMap((l) => {
    const vagas = VAGAS_DA_FORMACAO_T4[formacao][l.posicao];
    if (Number(l.n) <= vagas) return [];
    const [um, varios] = NA_VAGA[l.posicao];
    return [vagas === 0 ? `não tem vaga de ${um}` : `tem ${vagas} ${vagas === 1 ? 'vaga' : 'vagas'} de ${um} e você fixou ${l.n} ${varios}`];
  });
  return partes.length ? `A ${nomeDaFormacaoT4(formacao)} ${partes.join(' e ')}.` : null;
}

/**
 * Postura, Formação ou titulares fixados: o Técnico decide; com Técnico, o Capitão sugere;
 * sem Técnico, o Capitão decide (nunca fixa a si mesmo).
 */
export async function decidirPlano(
  b: Banco,
  pessoaId: string,
  campo: Campo,
  valor: unknown,
  agora: Date,
  comVinculo: ReadonlySet<string>,
): Promise<ResultadoDoPlano> {
  const papel = await papelNoTime(b, pessoaId, agora, comVinculo);
  if (!papel) return { ok: false, mensagem: 'Não há jogo do seu Time aberto para escolher agora.' };
  if (!papel.tecnico && !papel.capitao) return { ok: false, mensagem: 'Só o Técnico ou o Capitão do Time mexem no plano.' };
  if (!papel.tecnico && (await tecnicoObrigatorioNaPartida(b, papel.partidaId))) return { ok: false, mensagem: 'Só o Técnico mexe no plano. Sem Técnico, o Time joga no padrão.' };
  let v: unknown = valor;
  if (campo === 'postura' && !(POSTURAS as readonly string[]).includes(String(valor))) return { ok: false, mensagem: 'Postura desconhecida.' };
  if (campo === 'pressao') {
    if (!(PRESSOES as readonly string[]).includes(String(valor))) return { ok: false, mensagem: 'Pressão desconhecida.' };
    // Só na Liga em pontos corridos (T5, ADR-0208), e só o Técnico decide.
    const numero = (await b.query<{ numero: number }>(`SELECT t.numero FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id WHERE p.id = $1`, [papel.partidaId])).rows[0]?.numero;
    if (!temPontosCorridos(numero ?? 0)) return { ok: false, mensagem: 'A Pressão vale a partir da Temporada 5.' };
    if (!papel.tecnico) return { ok: false, mensagem: 'Só o Técnico escolhe a Pressão.' };
  }
  // Onze em campo (T4, ADR-0148): Formações de 11 e até 5 fixados; até a T3, as de 7 e 3.
  const numero = (await b.query<{ numero: number }>(`SELECT t.numero FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id WHERE p.id = $1`, [papel.partidaId])).rows[0]?.numero ?? 0;
  const onze = onzeEmCampo(numero);
  // As 4 Formações novas só da T5 em diante (ADR-0212).
  if (campo === 'formacao' && !(onze ? formacaoValeNaTemporada(String(valor), numero) : ehFormacao(String(valor)))) return { ok: false, mensagem: 'Formação desconhecida.' };
  if (campo === 'fixados') {
    const ids = Array.isArray(valor) ? [...new Set(valor.map(String))] : [];
    const maximo = onze ? FIXADOS_T4 : MAXIMO_DE_FIXADOS;
    if (ids.length > maximo) return { ok: false, mensagem: `Fixe no máximo ${maximo} titulares.` };
    if (papel.capitao && ids.includes(pessoaId)) return { ok: false, mensagem: 'O Capitão não fixa a si mesmo.' };
    if (ids.length) {
      const doTime = (await b.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE time_id = $1 AND NOT banido AND id::text = ANY($2)`, [papel.time, ids])).rows;
      if (doTime.length !== ids.length) return { ok: false, mensagem: 'Só dá para fixar Jogadores do Time.' };
      const fora = await suspensos(b, papel.time, papel.partidaId);
      if (ids.some((id) => fora.has(id))) return { ok: false, mensagem: 'Jogador suspenso não pode ser fixado.' };
      const descanso = await fixadosNoJogoAnterior(b, papel.time, papel.partidaId);
      if (ids.some((id) => descanso.has(id)))
        return { ok: false, mensagem: 'Quem foi fixado no jogo anterior só pode ser fixado de novo no próximo. Neste jogo, ele joga pela Presença.' };
      const novatos = await novatosDaPartida(b, papel.time, papel.partidaId);
      if (ids.some((id) => novatos.ids.has(id)))
        return { ok: false, mensagem: `Quem chegou depois do prazo deste jogo ${ESTREIA_NA[novatos.estreia]}: não pode ser fixado agora.` };
      if (onze) {
        const sobra = await semVagaNaFormacao(b, ids, await formacaoT4DoPlano(b, papel.partidaId, papel.time, numero));
        if (sobra) return { ok: false, mensagem: `${sobra} Tire alguém ou mude a Formação.` };
      }
    }
    v = ids;
  }
  const nome = campo === 'postura' ? 'Postura' : campo === 'pressao' ? 'Pressão' : campo === 'formacao' ? 'Formação' : 'Titulares fixados';
  if (papel.tecnico) {
    await gravar(b, papel.partidaId, papel.time, campo, v, pessoaId, agora, campo);
    await marcarDecisao(b, pessoaId, agora);
    // Trocou a Formação com titulares já fixados: avisa quem ficou sem vaga.
    if (campo === 'formacao' && onze) {
      const fixados = (await planosDaPartida(b, papel.partidaId)).get(papel.time)?.fixados ?? [];
      const sobra = fixados.length ? await semVagaNaFormacao(b, fixados, v as FormacaoT4) : null;
      if (sobra) return { ok: true, mensagem: `Formação salva. Atenção: ${sobra} Quem sobrar fica no Banco: confira os titulares fixados.` };
    }
    return { ok: true, mensagem: `${nome} salvo para o próximo jogo.` };
  }
  if (papel.temTecnico) {
    await gravarSugestao(b, papel.partidaId, papel.time, campo, v, agora);
    return { ok: true, mensagem: `Sugestão enviada ao Técnico. Se ele não decidir até o Corte, vale a sua.` };
  }
  await gravar(b, papel.partidaId, papel.time, campo, v, pessoaId, agora);
  return { ok: true, mensagem: `${nome} salvo para o próximo jogo.` };
}

/**
 * Lados cujo Técnico ativo decidiu a Postura para a Partida (ADR-0158): só eles podem ganhar o
 * bônus tático do ciclo de Posturas. Vale da T4 em diante; antes, ninguém ganha.
 */
export async function tecnicoDecidiuPostura(b: Banco, partidaId: number, mandante: TimeId, visitante: TimeId): Promise<{ mandante?: true; visitante?: true }> {
  const r: { mandante?: true; visitante?: true } = {};
  if (!(await tecnicoObrigatorioNaPartida(b, partidaId))) return r;
  for (const [lado, time] of [['mandante', mandante], ['visitante', visitante]] as const) {
    if (!(await tecnicoDoTime(b, time))) continue;
    const l = (await b.query<{ do_tecnico: Campo[] | null }>(`SELECT do_tecnico FROM postura WHERE partida_id = $1 AND time_id = $2`, [partidaId, time])).rows[0];
    if (l?.do_tecnico?.includes('postura')) r[lado] = true;
  }
  return r;
}

/** Cobradores de escanteio (ADR-0112): 1 e 1 reserva, só o Capitão. */
export async function decidirEscanteio(b: Banco, pessoaId: string, ids: string[], agora: Date, comVinculo: ReadonlySet<string>): Promise<ResultadoDoPlano> {
  const papel = await papelNoTime(b, pessoaId, agora, comVinculo);
  if (!papel?.capitao) return { ok: false, mensagem: 'Só o Capitão escolhe os cobradores.' };
  const lista = [...new Set(ids.map(String))].slice(0, 2);
  if (lista.length) {
    const linha = (await b.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE time_id = $1 AND NOT banido AND posicao <> 'GOL' AND id::text = ANY($2)`, [papel.time, lista])).rows;
    if (linha.length !== lista.length) return { ok: false, mensagem: 'Escolha Jogadores de linha do Time.' };
  }
  await gravar(b, papel.partidaId, papel.time, 'escanteio', lista, pessoaId, agora);
  return { ok: true, mensagem: lista.length ? 'Cobradores de escanteio salvos.' : 'Escanteio volta ao sorteio.' };
}

/** Marcação individual (ADR-0112): um zagueiro ou meia do Time num rival de linha, em segredo. */
export async function decidirMarcacao(b: Banco, pessoaId: string, valor: string, agora: Date, comVinculo: ReadonlySet<string>): Promise<ResultadoDoPlano> {
  const papel = await papelNoTime(b, pessoaId, agora, comVinculo);
  if (!papel?.capitao) return { ok: false, mensagem: 'Só o Capitão escolhe a Marcação.' };
  if (!valor) {
    await gravar(b, papel.partidaId, papel.time, 'marcacao', null, pessoaId, agora);
    return { ok: true, mensagem: 'Sem Marcação individual no próximo jogo.' };
  }
  const [marcador, alvo] = valor.split(':');
  const rival = (await b.query<{ mandante_id: TimeId; visitante_id: TimeId }>(`SELECT mandante_id, visitante_id FROM partida WHERE id = $1`, [papel.partidaId])).rows[0]!;
  const adversario = rival.mandante_id === papel.time ? rival.visitante_id : rival.mandante_id;
  const m = (await b.query<{ posicao: string }>(`SELECT posicao FROM jogador WHERE id::text = $1 AND time_id = $2 AND NOT banido`, [marcador ?? '', papel.time])).rows[0];
  if (!m || (m.posicao !== 'ZAG' && m.posicao !== 'MEI')) return { ok: false, mensagem: 'O marcador tem que ser um zagueiro ou meia do Time.' };
  const a = (await b.query<{ posicao: string }>(`SELECT posicao FROM jogador WHERE id::text = $1 AND time_id = $2 AND NOT banido`, [alvo ?? '', adversario])).rows[0];
  if (!a || a.posicao === 'GOL') return { ok: false, mensagem: 'O alvo tem que ser um Jogador de linha do adversário.' };
  await gravar(b, papel.partidaId, papel.time, 'marcacao', { marcador, alvo }, pessoaId, agora);
  return { ok: true, mensagem: 'Marcação individual salva. Fica em segredo até o jogo.' };
}

/** Grito da Temporada (ADR-0112): o Capitão escolhe 1 das 3 opções, na Janela. */
export async function escolherGrito(b: Banco, pessoaId: string, opcao: number, agora: Date, comVinculo: ReadonlySet<string>): Promise<ResultadoDoPlano> {
  if (![0, 1, 2].includes(opcao)) return { ok: false, mensagem: 'Opção de Grito desconhecida.' };
  const papel = await papelNoTime(b, pessoaId, agora, comVinculo);
  if (!papel?.capitao) return { ok: false, mensagem: 'Só o Capitão escolhe o Grito.' };
  const t = (
    await b.query<{ id: number; primeiro: Date | string | null }>(
      `SELECT t.id, (SELECT min(p.apito_inicial) FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = t.id AND (p.copa_etapa IS NULL OR p.copa_etapa NOT IN ('SUPERCOPA', 'MUNDIAL'))) AS primeiro
         FROM temporada t WHERE t.status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO') ORDER BY t.status = 'EM_ANDAMENTO' DESC, t.numero LIMIT 1`,
    )
  ).rows[0];
  if (!t || (t.primeiro && agora.getTime() >= new Date(t.primeiro).getTime() - 20 * 60_000)) return { ok: false, mensagem: 'O Grito se escolhe na Janela, antes do primeiro jogo.' };
  await b.query(
    `INSERT INTO grito_da_temporada (temporada_id, time_id, opcao, capitao_id, escolhido_em) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (temporada_id, time_id) DO UPDATE SET opcao = EXCLUDED.opcao, capitao_id = EXCLUDED.capitao_id, escolhido_em = EXCLUDED.escolhido_em`,
    [t.id, papel.time, opcao, pessoaId, iso(agora)],
  );
  return { ok: true, mensagem: 'Grito da Temporada escolhido.' };
}

/** Chamada da Presença (ADR-0112): uma por jogo; quem manda os Avisos é o job (`chamadasPendentes`). */
export async function chamarPresenca(b: Banco, pessoaId: string, agora: Date, comVinculo: ReadonlySet<string>): Promise<ResultadoDoPlano> {
  const papel = await papelNoTime(b, pessoaId, agora, comVinculo);
  if (!papel?.capitao) return { ok: false, mensagem: 'Só o Capitão faz a Chamada da Presença.' };
  const r = await b.query(`INSERT INTO chamada_da_presenca (partida_id, time_id, capitao_id, feita_em) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING partida_id`, [
    papel.partidaId,
    papel.time,
    pessoaId,
    iso(agora),
  ]);
  if (!r.rows.length) return { ok: false, mensagem: 'A Chamada deste jogo já foi feita.' };
  // Aviso pessoal para o Elenco (quem tem Vínculo e Avisos ligados).
  const elenco = (await b.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE time_id = $1 AND NOT banido AND id::text <> $2`, [papel.time, pessoaId])).rows.map((j) => j.id);
  const jogo = (await b.query<{ mandante_id: TimeId; visitante_id: TimeId }>(`SELECT mandante_id, visitante_id FROM partida WHERE id = $1`, [papel.partidaId])).rows[0];
  const rival = jogo ? (jogo.mandante_id === papel.time ? jogo.visitante_id : jogo.mandante_id) : null;
  await avisarPessoas(b, elenco, (id) => ({
    tipo: 'CHAMADA',
    titulo: 'Chamada da Presença',
    corpo: `O Capitão chamou o Elenco${rival ? ` para o jogo contra ${FALA_DO_TIME[rival].artigo} ${FALA_DO_TIME[rival].curto}` : ''}. Confirme a Presença antes do Corte.`,
    url: `#/jogador/${id}`,
  }));
  return { ok: true, mensagem: 'Chamada feita: o Elenco recebe o Aviso para confirmar a Presença.' };
}

/** Quem decide no Time de uma pessoa (para o painel do site). */
export { quemDecide };

/**
 * Capitão em campo na Partida (ADR-0112): cobradores de escanteio e Marcação individual de cada
 * lado, para a simulação (VERSAO_SIM_T3 22). Sem escolha, o lado fica de fora e vale o sorteio.
 */
export async function capitaoEmCampo(
  b: Banco,
  partidaId: number,
  mandante: TimeId,
  visitante: TimeId,
): Promise<{ escanteio: Partial<Record<'mandante' | 'visitante', string[]>>; marcacao: Partial<Record<'mandante' | 'visitante', { marcador: string; alvo: string }>> }> {
  const planos = await planosDaPartida(b, partidaId);
  const escanteio: Partial<Record<'mandante' | 'visitante', string[]>> = {};
  const marcacao: Partial<Record<'mandante' | 'visitante', { marcador: string; alvo: string }>> = {};
  for (const [lado, time] of [['mandante', mandante], ['visitante', visitante]] as const) {
    const p = planos.get(time);
    if (p?.escanteio.length) escanteio[lado] = p.escanteio;
    if (p?.marcacao) marcacao[lado] = { marcador: String(p.marcacao.marcador), alvo: String(p.marcacao.alvo) };
  }
  return { escanteio, marcacao };
}

/** Grito da Temporada de cada lado da Partida (ADR-0112), já em texto; lado sem escolha fica de fora. */
export async function gritosDaPartida(b: Banco, partidaId: number): Promise<Partial<Record<'mandante' | 'visitante', string>>> {
  const linhas = (
    await b.query<{ mandante_id: TimeId; visitante_id: TimeId; time_id: TimeId; opcao: number }>(
      `SELECT p.mandante_id, p.visitante_id, g.time_id, g.opcao
         FROM partida p JOIN rodada r ON r.id = p.rodada_id
         JOIN grito_da_temporada g ON g.temporada_id = r.temporada_id AND g.time_id IN (p.mandante_id, p.visitante_id)
        WHERE p.id = $1`,
      [partidaId],
    )
  ).rows;
  const r: Partial<Record<'mandante' | 'visitante', string>> = {};
  for (const l of linhas) r[l.time_id === l.mandante_id ? 'mandante' : 'visitante'] = gritoDoTime(l.time_id, l.opcao);
  return r;
}
