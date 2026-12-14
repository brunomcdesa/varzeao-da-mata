/**
 * Números do painel de audiência (ADR-0120): tudo que o painel mostra, lido do banco.
 * O site (Cloudflare), o Ao Vivo (Durable Object), a participação (Jogadores e votos) e o uso do
 * jogo (moedas, Técnicos, presença...) já estão aqui; o Instagram entra depois, quando o job de
 * insights existir.
 *
 * Só leitura e só agregados: nada que identifique alguém sai daqui (LGPD).
 */
import { nomeDaRodada } from '@liga/shared';
import { VALOR_DO_ITEM_CENTAVOS } from './apoiador.js';
import type { Banco } from './banco.js';

const DIA_MS = 86_400_000;
const DIAS_DA_SERIE = 90;
/** Janela dos resumos, contada para trás a partir do último dia coletado. */
const DIAS_DOS_RESUMOS = 30;
const SEMANAS_DE_INSCRICAO = 12;
const PARTIDAS_NA_TABELA = 200;
/** Período dos números de uso do jogo e de "ativos". */
export const DIAS_DO_JOGADOR_ATIVO = 30;
/** O site se mede a si mesmo: cliques internos e o endereço antigo não são origem. */
export const DOMINIOS_PROPRIOS = ['varzeaodamata.com.br', 'www.varzeaodamata.com.br', 'varzeao-da-mata.pages.dev'];

export interface DiaDoSite {
  dia: string;
  paginas: number;
  visitas: number;
  /** Dia (UTC) ainda sujeito a revisão da coleta. */
  fechado: boolean;
}

export interface LinhaDeRanking {
  nome: string;
  paginas: number;
  visitas: number;
  /** Quando a linha junta vários endereços (Instagram, Google...), quais são. */
  hosts?: string[];
}

export interface PartidaAoVivo {
  partida: number;
  temporada: number | null;
  rodada: number | null;
  nomeRodada: string | null;
  mandante: string | null;
  visitante: string | null;
  pico: number;
  entradas: number;
  media: number;
  fim: string;
  /** Dia do jogo no horário de Brasília (AAAA-MM-DD), para agrupar. */
  dia: string;
}

export interface VotosDaRodada {
  temporada: number;
  rodada: number;
  nomeRodada: string;
  votos: number;
  pelaInstagram: number;
  peloSite: number;
}

export interface UsoDoJogo {
  dias: number;
  moedas: { ganhas: number; gastas: number; compras: number; compradores: number; palpites: number; palpitadores: number; conquistas: number; itensComprados: number; jogadoresComItens: number; topItens: { item: string; jogadores: number }[] };
  tecnicos: { ativos: number; times: number; pedidosParaSerTecnico: number; decisoesDePedidos: number; convitesFeitos: number; trocasCasadasFeitas: number };
  elenco: { pedidosDeTransferencia: number; transferenciasAceitas: number; convites: number; convitesAceitos: number; trocasCasadas: number; trocasCasadasFeitas: number; transferenciasPeloComentario: number; filaDeEspera: number };
  capitao: { jogadoresConfirmaramPresenca: number; confirmacoesDePresenca: number; posturasEscolhidas: number; chamadasDaPresenca: number; gritosEscolhidos: number };
  app: { aparelhosComAvisos: number; aparelhosComJogador: number };
}

export interface PainelDeAudiencia {
  geradoEm: string;
  site: {
    serie: DiaDoSite[];
    resumo: { visitas7d: number; visitas30d: number; paginas30d: number; diasCobertos: number; primeiroDia: string | null; ultimoDia: string | null; melhorDia: DiaDoSite | null };
    origens: LinhaDeRanking[];
    paises: LinhaDeRanking[];
  };
  aoVivo: {
    resumo: { partidasMedidas: number; maiorPico: number; mediaDosPicos: number; entradas: number };
    partidas: PartidaAoVivo[];
  };
  participacao: {
    jogadores: number;
    /** Provisório: a definição ainda é do dono. "Escalado": jogou (a liga escala os Jogadores sozinha). */
    ativos: { dias: number; jogadores: number; provisorio: true };
    /** Provisório: fez ao menos uma ação (votou, palpitou, confirmou Presença, comprou, pediu troca...). */
    engajados: { dias: number; jogadores: number; provisorio: true };
    inscricoesPorSemana: { semana: string; jogadores: number }[];
    votos: VotosDaRodada[];
  };
  uso: UsoDoJogo;
  /** Apoio por Pix (ADR-0167): só números somados, sem @ nem valor de cada pessoa. */
  apoios: ApoiosDoPainel | null;
  instagram: { disponivel: false; motivo: string };
}

export interface ApoiosDoPainel {
  /** Temporada atual (a dos Apoios aprovados agora). */
  temporada: number | null;
  temporadaAtual: { arrecadadoCentavos: number; apoios: number; apoiadores: number };
  total: { arrecadadoCentavos: number; apoios: number; apoiadores: number; ticketMedioCentavos: number };
  /** Apoiadores que somaram o valor da Faixa da Mata numa Temporada (ADR-0169). */
  comFaixa: number;
  avisos: { esperando: number; expirados30d: number; recusados30d: number };
  /** Apoios aprovados por dia (Brasília), últimos 30 dias, com os dias vazios. */
  porDia: { dia: string; apoios: number; centavos: number }[];
}

const dia = (d: Date) => d.toISOString().slice(0, 10);
const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const somaDias = (d: string, n: number) => dia(new Date(Date.parse(`${d}T00:00:00Z`) + n * DIA_MS));
const n0 = (v: unknown) => Number(v ?? 0);

/** As origens que valem juntar: o mesmo canal chega por vários endereços. */
const FAMILIAS: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)facebook\.com$|^fb\.com$|(^|\.)fb\.me$/, 'Facebook'],
  [/(^|\.)google\.[a-z.]+$|googlequicksearchbox/, 'Google'],
  [/(^|\.)bing\.com$/, 'Bing'],
  [/(^|\.)whatsapp\.com$|^wa\.me$/, 'WhatsApp'],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'X (Twitter)'],
  [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)youtube\.com$|^youtu\.be$/, 'YouTube'],
];

/** Origem vazia é acesso direto; o próprio site some; endereços do mesmo canal se juntam. */
export function arrumarOrigens(linhas: LinhaDeRanking[], proprios: string[] = DOMINIOS_PROPRIOS): LinhaDeRanking[] {
  const somados = new Map<string, LinhaDeRanking>();
  for (const l of linhas) {
    const bruto = l.nome.trim().toLowerCase();
    if (proprios.includes(bruto)) continue;
    const direto = bruto === '' || bruto === '(sem valor)';
    const familia = direto ? undefined : FAMILIAS.find(([re]) => re.test(bruto))?.[1];
    const nome = direto ? 'Direto' : (familia ?? l.nome.trim());
    const atual = somados.get(nome) ?? { nome, paginas: 0, visitas: 0, hosts: [] as string[] };
    const hosts = familia ? [...(atual.hosts ?? []), l.nome.trim()] : atual.hosts;
    somados.set(nome, { nome, paginas: atual.paginas + l.paginas, visitas: atual.visitas + l.visitas, ...(hosts?.length ? { hosts } : {}) });
  }
  return [...somados.values()].sort((a, b) => b.visitas - a.visitas || b.paginas - a.paginas);
}

/** Recorte do site nos últimos 30 dias coletados (a partir do último dia que existe no banco). */
async function ranking(banco: Banco, recorte: 'origem' | 'pais'): Promise<LinhaDeRanking[]> {
  const r = await banco.query<{ nome: string; paginas: number; visitas: number }>(
    `SELECT valor AS nome, sum(paginas)::int AS paginas, sum(visitas)::int AS visitas
       FROM audiencia_site_dia
      WHERE recorte = $1 AND dia > (SELECT max(dia) FROM audiencia_site_dia WHERE recorte = 'total') - $2::int
      GROUP BY valor`,
    [recorte, DIAS_DOS_RESUMOS],
  );
  return r.rows.map((l) => ({ nome: l.nome, paginas: n0(l.paginas), visitas: n0(l.visitas) }));
}

function nomeDaRodadaSeguro(fase: string | null, numero: number | null): string | null {
  if (!fase || numero === null || (fase !== 'LIGA' && fase !== 'MATA_MATA')) return null;
  try {
    return nomeDaRodada(fase, numero);
  } catch {
    return `Rodada ${numero}`;
  }
}

/** Jogadores que fizeram ao menos uma ação no período (cada tabela é uma ação que exige querer fazer). */
const ENGAJADOS = `
  SELECT count(*)::int AS n FROM jogador j
   WHERE NOT j.banido AND j.id IN (
     SELECT j2.id FROM jogador j2 JOIN voto v ON v.ig_user_id = j2.ig_user_id WHERE v.votado_em >= $1::timestamptz
     UNION SELECT jogador_id FROM palpite WHERE feito_em >= $1::timestamptz
     UNION SELECT jogador_id FROM presenca WHERE confirmado_em >= $1::timestamptz
     UNION SELECT jogador_id FROM transferencia WHERE feita_em >= $1::timestamptz
     UNION SELECT jogador_id FROM lancamento_moedas WHERE tipo = 'COMPRA' AND criado_em >= $1::timestamptz
     UNION SELECT jogador_id FROM pedido_transferencia WHERE pedido_em >= $1::timestamptz
     UNION SELECT autor_id FROM convite WHERE criado_em >= $1::timestamptz
     UNION SELECT autor_id FROM troca_casada WHERE criada_em >= $1::timestamptz
   )`;

/** Todo o uso do jogo numa consulta só (um pedido ao banco). */
const USO = `
  SELECT
    (SELECT coalesce(sum(valor), 0) FROM lancamento_moedas WHERE tipo <> 'COMPRA' AND valor > 0 AND criado_em >= $1::timestamptz)::int AS moedas_ganhas,
    (SELECT coalesce(sum(abs(valor)), 0) FROM lancamento_moedas WHERE tipo = 'COMPRA' AND criado_em >= $1::timestamptz)::int AS moedas_gastas,
    (SELECT count(*) FROM lancamento_moedas WHERE tipo = 'COMPRA' AND criado_em >= $1::timestamptz)::int AS compras,
    (SELECT count(DISTINCT jogador_id) FROM lancamento_moedas WHERE tipo = 'COMPRA' AND criado_em >= $1::timestamptz)::int AS compradores,
    (SELECT count(*) FROM palpite WHERE feito_em >= $1::timestamptz)::int AS palpites,
    (SELECT count(DISTINCT jogador_id) FROM palpite WHERE feito_em >= $1::timestamptz)::int AS palpitadores,
    (SELECT count(*) FROM conquista WHERE em >= $1::timestamptz)::int AS conquistas,
    (SELECT count(*) FROM item_do_jogador)::int AS itens_comprados,
    (SELECT count(DISTINCT jogador_id) FROM item_do_jogador)::int AS jogadores_com_itens,
    (SELECT count(*) FROM tecnico WHERE status = 'ATIVO')::int AS tecnicos_ativos,
    (SELECT count(*) FROM time)::int AS times,
    (SELECT count(*) FROM tecnico WHERE pedido_em >= $1::timestamptz)::int AS pedidos_tecnico,
    (SELECT count(*) FROM pedido_transferencia WHERE decidido_em >= $1::timestamptz AND decisor_id IN (SELECT jogador_id FROM tecnico WHERE status IN ('ATIVO', 'SAIU')))::int AS decisoes_tecnico,
    (SELECT count(*) FROM convite WHERE criado_em >= $1::timestamptz AND autor_id IN (SELECT jogador_id FROM tecnico WHERE status IN ('ATIVO', 'SAIU')))::int AS convites_tecnico,
    (SELECT count(*) FROM troca_casada WHERE criada_em >= $1::timestamptz AND autor_id IN (SELECT jogador_id FROM tecnico WHERE status IN ('ATIVO', 'SAIU')))::int AS trocas_tecnico,
    (SELECT count(*) FROM pedido_transferencia WHERE pedido_em >= $1::timestamptz)::int AS pedidos_transferencia,
    (SELECT count(*) FROM pedido_transferencia WHERE pedido_em >= $1::timestamptz AND status = 'ACEITO')::int AS transferencias_aceitas,
    (SELECT count(*) FROM convite WHERE criado_em >= $1::timestamptz)::int AS convites,
    (SELECT count(*) FROM convite WHERE criado_em >= $1::timestamptz AND status = 'ACEITO')::int AS convites_aceitos,
    (SELECT count(*) FROM troca_casada WHERE criada_em >= $1::timestamptz)::int AS trocas,
    (SELECT count(*) FROM troca_casada WHERE criada_em >= $1::timestamptz AND status = 'FEITA')::int AS trocas_feitas,
    (SELECT count(*) FROM transferencia WHERE feita_em >= $1::timestamptz)::int AS transferencias_comentario,
    (SELECT count(*) FROM fila_espera WHERE status = 'ESPERANDO')::int AS fila,
    (SELECT count(DISTINCT jogador_id) FROM presenca WHERE confirmado_em >= $1::timestamptz)::int AS presenca_jogadores,
    (SELECT count(*) FROM presenca WHERE confirmado_em >= $1::timestamptz)::int AS presenca_confirmacoes,
    (SELECT count(*) FROM postura WHERE escolhida_em >= $1::timestamptz)::int AS posturas,
    (SELECT count(*) FROM chamada_da_presenca WHERE feita_em >= $1::timestamptz)::int AS chamadas,
    (SELECT count(*) FROM grito_da_temporada WHERE escolhido_em >= $1::timestamptz)::int AS gritos,
    (SELECT count(*) FROM aviso_aparelho)::int AS aparelhos,
    (SELECT count(*) FROM aviso_aparelho WHERE jogador_id IS NOT NULL)::int AS aparelhos_com_jogador`;

export async function lerPainelDeAudiencia(banco: Banco, agora: Date = new Date(), proprios: string[] = DOMINIOS_PROPRIOS): Promise<PainelDeAudiencia> {
  const desdeSerie = dia(new Date(agora.getTime() - DIAS_DA_SERIE * DIA_MS));
  const desdeUso = new Date(agora.getTime() - DIAS_DO_JOGADOR_ATIVO * DIA_MS).toISOString();
  const desdeInscricoes = new Date(agora.getTime() - SEMANAS_DE_INSCRICAO * 7 * DIA_MS).toISOString();

  const [serieBruta, origensBrutas, paisesBrutos, resumoAoVivo, partidasBrutas, jogadores, escalados, engajados, inscricoes, votos, uso, itens] = await Promise.all([
    banco.query<{ dia: string; paginas: number; visitas: number; fechado: boolean }>(
      `SELECT dia::text AS dia, paginas, visitas, fechado FROM audiencia_site_dia WHERE recorte = 'total' AND dia >= $1::date ORDER BY dia`,
      [desdeSerie],
    ),
    ranking(banco, 'origem'),
    ranking(banco, 'pais'),
    banco.query<{ partidas: number; maior: number; media: string; entradas: number }>(
      `SELECT count(*)::int AS partidas, coalesce(max(pico), 0)::int AS maior, coalesce(round(avg(pico)::numeric, 1), 0) AS media, coalesce(sum(entradas), 0)::int AS entradas FROM audiencia_ao_vivo`,
    ),
    banco.query<{ partida: number; pico: number; entradas: number; media: string; fim: Date | string; mandante: string | null; visitante: string | null; rodada: number | null; fase: string | null; temporada: number | null }>(
      `SELECT a.partida_id AS partida, a.pico, a.entradas, a.media, a.fim, p.mandante_id AS mandante, p.visitante_id AS visitante, r.numero AS rodada, r.fase, t.numero AS temporada
         FROM audiencia_ao_vivo a
         LEFT JOIN partida p ON p.id = a.partida_id
         LEFT JOIN rodada r ON r.id = p.rodada_id
         LEFT JOIN temporada t ON t.id = r.temporada_id
        ORDER BY a.fim DESC LIMIT ${PARTIDAS_NA_TABELA}`,
    ),
    banco.query<{ n: number }>(`SELECT count(*)::int AS n FROM jogador WHERE NOT banido`),
    banco.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM jogador j
        WHERE NOT j.banido AND (
          EXISTS (SELECT 1 FROM escalacao e JOIN partida p ON p.id = e.partida_id
                   WHERE e.jogador_id = j.id AND p.apito_inicial >= $1::timestamptz AND p.apito_inicial <= $2::timestamptz)
          OR EXISTS (SELECT 1 FROM voto v WHERE v.ig_user_id = j.ig_user_id AND v.votado_em >= $1::timestamptz))`,
      [desdeUso, agora.toISOString()],
    ),
    banco.query<{ n: number }>(ENGAJADOS, [desdeUso]),
    banco.query<{ semana: string; jogadores: number }>(
      `SELECT date_trunc('week', inscrito_em AT TIME ZONE 'America/Sao_Paulo')::date::text AS semana, count(*)::int AS jogadores
         FROM jogador WHERE NOT banido AND inscrito_em >= $1::timestamptz GROUP BY 1 ORDER BY 1`,
      [desdeInscricoes],
    ),
    banco.query<{ temporada: number; rodada: number; fase: string; votos: number; ig: number; site: number }>(
      `SELECT t.numero AS temporada, r.numero AS rodada, r.fase, count(*)::int AS votos,
              count(*) FILTER (WHERE v.eleitor LIKE 'ig:%')::int AS ig, count(*) FILTER (WHERE v.eleitor LIKE 'site:%')::int AS site
         FROM voto_total v JOIN rodada r ON r.id = v.rodada_id JOIN temporada t ON t.id = r.temporada_id
        GROUP BY t.numero, r.id, r.numero, r.fase ORDER BY r.id DESC LIMIT 20`,
    ),
    banco.query<Record<string, number>>(USO, [desdeUso]),
    banco.query<{ item: string; jogadores: number }>(`SELECT codigo AS item, count(*)::int AS jogadores FROM item_do_jogador GROUP BY codigo ORDER BY count(*) DESC, codigo LIMIT 6`),
  ]);
  // Se o papel só de leitura ainda não enxerga a tabela nova, o resto do painel continua de pé.
  const apoios = await lerApoiosDoPainel(banco, agora).catch(() => null);

  // ---- Site: as janelas contam a partir do último dia que existe (hoje e ontem ainda não foram coletados).
  const serie: DiaDoSite[] = serieBruta.rows.map((l) => ({ dia: l.dia, paginas: n0(l.paginas), visitas: n0(l.visitas), fechado: l.fechado }));
  const ultimoDia = serie.at(-1)?.dia ?? null;
  const janela = (dias: number) => (ultimoDia ? serie.filter((l) => l.dia > somaDias(ultimoDia, -dias)) : []);
  const melhorDia = serie.reduce<DiaDoSite | null>((m, l) => (m === null || l.visitas > m.visitas ? l : m), null);
  const trintaDias = janela(DIAS_DOS_RESUMOS);

  // ---- Ao Vivo
  const r = resumoAoVivo.rows[0];
  const partidas: PartidaAoVivo[] = partidasBrutas.rows.map((l) => {
    const fim = new Date(l.fim);
    return {
      partida: l.partida,
      temporada: l.temporada,
      rodada: l.rodada,
      nomeRodada: nomeDaRodadaSeguro(l.fase, l.rodada),
      mandante: l.mandante,
      visitante: l.visitante,
      pico: l.pico,
      entradas: l.entradas,
      media: n0(l.media),
      fim: fim.toISOString(),
      dia: dia(new Date(fim.getTime() - 3 * 3_600_000)),
    };
  });

  // ---- Uso do jogo
  const u = uso.rows[0] ?? {};
  const x = (k: string) => n0(u[k]);

  return {
    geradoEm: agora.toISOString(),
    site: {
      serie,
      resumo: {
        visitas7d: soma(janela(7).map((l) => l.visitas)),
        visitas30d: soma(trintaDias.map((l) => l.visitas)),
        paginas30d: soma(trintaDias.map((l) => l.paginas)),
        diasCobertos: trintaDias.length,
        primeiroDia: serie[0]?.dia ?? null,
        ultimoDia,
        melhorDia,
      },
      origens: arrumarOrigens(origensBrutas, proprios).slice(0, 15),
      paises: [...paisesBrutos]
        .map((l) => ({ ...l, nome: l.nome.trim() === '' ? '(sem valor)' : l.nome }))
        .sort((a, b) => b.visitas - a.visitas || b.paginas - a.paginas)
        .slice(0, 15),
    },
    aoVivo: {
      resumo: { partidasMedidas: n0(r?.partidas), maiorPico: n0(r?.maior), mediaDosPicos: n0(r?.media), entradas: n0(r?.entradas) },
      partidas,
    },
    participacao: {
      jogadores: jogadores.rows[0]?.n ?? 0,
      ativos: { dias: DIAS_DO_JOGADOR_ATIVO, jogadores: escalados.rows[0]?.n ?? 0, provisorio: true },
      engajados: { dias: DIAS_DO_JOGADOR_ATIVO, jogadores: engajados.rows[0]?.n ?? 0, provisorio: true },
      inscricoesPorSemana: inscricoes.rows,
      votos: votos.rows.map((v) => ({ temporada: v.temporada, rodada: v.rodada, nomeRodada: nomeDaRodadaSeguro(v.fase, v.rodada) ?? `Rodada ${v.rodada}`, votos: v.votos, pelaInstagram: v.ig, peloSite: v.site })),
    },
    uso: {
      dias: DIAS_DO_JOGADOR_ATIVO,
      moedas: {
        ganhas: x('moedas_ganhas'),
        gastas: x('moedas_gastas'),
        compras: x('compras'),
        compradores: x('compradores'),
        palpites: x('palpites'),
        palpitadores: x('palpitadores'),
        conquistas: x('conquistas'),
        itensComprados: x('itens_comprados'),
        jogadoresComItens: x('jogadores_com_itens'),
        topItens: itens.rows.map((i) => ({ item: i.item, jogadores: n0(i.jogadores) })),
      },
      tecnicos: { ativos: x('tecnicos_ativos'), times: x('times'), pedidosParaSerTecnico: x('pedidos_tecnico'), decisoesDePedidos: x('decisoes_tecnico'), convitesFeitos: x('convites_tecnico'), trocasCasadasFeitas: x('trocas_tecnico') },
      elenco: { pedidosDeTransferencia: x('pedidos_transferencia'), transferenciasAceitas: x('transferencias_aceitas'), convites: x('convites'), convitesAceitos: x('convites_aceitos'), trocasCasadas: x('trocas'), trocasCasadasFeitas: x('trocas_feitas'), transferenciasPeloComentario: x('transferencias_comentario'), filaDeEspera: x('fila') },
      capitao: { jogadoresConfirmaramPresenca: x('presenca_jogadores'), confirmacoesDePresenca: x('presenca_confirmacoes'), posturasEscolhidas: x('posturas'), chamadasDaPresenca: x('chamadas'), gritosEscolhidos: x('gritos') },
      app: { aparelhosComAvisos: x('aparelhos'), aparelhosComJogador: x('aparelhos_com_jogador') },
    },
    apoios,
    instagram: { disponivel: false, motivo: 'Falta liberar a permissão de insights do Instagram na Meta.' },
  };
}

/** Os números do Apoio por Pix para o painel (ADR-0167): só leitura, só somados. */
export async function lerApoiosDoPainel(banco: Banco, agora: Date): Promise<ApoiosDoPainel> {
  const desde30 = new Date(agora.getTime() - 30 * DIA_MS).toISOString();
  const hojeBr = dia(new Date(agora.getTime() - 3 * 3_600_000));
  const primeiroDia = somaDias(hojeBr, -29);
  const [temp, totais, porTemporada, faixa, avisos, porDia] = await Promise.all([
    banco.query<{ n: number | null }>(`SELECT max(numero) AS n FROM temporada`),
    banco.query<{ centavos: string; apoios: number; apoiadores: number }>(
      `SELECT coalesce(sum(valor_centavos), 0) AS centavos, count(*)::int AS apoios, count(DISTINCT username)::int AS apoiadores FROM apoio_avulso WHERE situacao = 'APROVADO'`,
    ),
    banco.query<{ temporada: number; centavos: string; apoios: number; apoiadores: number }>(
      `SELECT temporada, coalesce(sum(valor_centavos), 0) AS centavos, count(*)::int AS apoios, count(DISTINCT username)::int AS apoiadores
         FROM apoio_avulso WHERE situacao = 'APROVADO' GROUP BY temporada`,
    ),
    banco.query<{ n: number }>(
      `SELECT count(DISTINCT username)::int AS n FROM (
         SELECT username FROM apoio_avulso WHERE situacao = 'APROVADO' GROUP BY username, temporada HAVING sum(valor_centavos) >= $1) x`,
      [VALOR_DO_ITEM_CENTAVOS],
    ),
    banco.query<{ esperando: number; expirados: number; recusados: number }>(
      `SELECT count(*) FILTER (WHERE situacao = 'PENDENTE')::int AS esperando,
              count(*) FILTER (WHERE situacao = 'EXPIRADO' AND decidido_em >= $1::timestamptz)::int AS expirados,
              count(*) FILTER (WHERE situacao = 'RECUSADO' AND decidido_em >= $1::timestamptz)::int AS recusados
         FROM apoio_avulso`,
      [desde30],
    ),
    banco.query<{ dia: string; apoios: number; centavos: string }>(
      `SELECT (decidido_em AT TIME ZONE 'America/Sao_Paulo')::date::text AS dia, count(*)::int AS apoios, sum(valor_centavos) AS centavos
         FROM apoio_avulso WHERE situacao = 'APROVADO' AND (decidido_em AT TIME ZONE 'America/Sao_Paulo')::date >= $1::date GROUP BY 1`,
      [primeiroDia],
    ),
  ]);
  const temporada = temp.rows[0]?.n ?? null;
  const t = porTemporada.rows.find((l) => l.temporada === temporada);
  const tot = totais.rows[0];
  const total = { arrecadadoCentavos: n0(tot?.centavos), apoios: n0(tot?.apoios), apoiadores: n0(tot?.apoiadores) };
  const porDiaMapa = new Map(porDia.rows.map((l) => [l.dia, l]));
  const av = avisos.rows[0];
  return {
    temporada,
    temporadaAtual: { arrecadadoCentavos: n0(t?.centavos), apoios: n0(t?.apoios), apoiadores: n0(t?.apoiadores) },
    total: { ...total, ticketMedioCentavos: total.apoios ? Math.round(total.arrecadadoCentavos / total.apoios) : 0 },
    comFaixa: faixa.rows[0]?.n ?? 0,
    avisos: { esperando: n0(av?.esperando), expirados30d: n0(av?.expirados), recusados30d: n0(av?.recusados) },
    porDia: Array.from({ length: 30 }, (_, i) => {
      const d = somaDias(primeiroDia, i);
      const l = porDiaMapa.get(d);
      return { dia: d, apoios: n0(l?.apoios), centavos: n0(l?.centavos) };
    }),
  };
}
