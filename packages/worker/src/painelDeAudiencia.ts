/**
 * Números do painel de audiência (ADR-0120): tudo que o painel mostra, lido do banco numa
 * leitura só. O site (Cloudflare), o Ao Vivo (Durable Object) e a participação (Jogadores e
 * votos) já estão aqui; o Instagram entra depois, quando o job de insights existir.
 *
 * Só leitura e só agregados: nada que identifique alguém sai daqui (LGPD).
 */
import type { Banco } from './banco.js';

const DIA_MS = 86_400_000;
const DIAS_DA_SERIE = 90;
const DIAS_DOS_RANKINGS = 30;
const SEMANAS_DE_INSCRICAO = 12;
/** "Jogador ativo" provisório até o dono definir: jogou (foi escalado) ou votou neste período. */
export const DIAS_DO_JOGADOR_ATIVO = 30;
/** O site se mede a si mesmo: cliques internos não são origem. */
export const DOMINIOS_PROPRIOS = ['varzeaodamata.com.br', 'www.varzeaodamata.com.br'];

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
}

export interface PartidaAoVivo {
  partida: number;
  temporada: number | null;
  rodada: number | null;
  fase: string | null;
  mandante: string | null;
  visitante: string | null;
  pico: number;
  entradas: number;
  media: number;
  fim: string;
}

export interface VotosDaRodada {
  temporada: number;
  rodada: number;
  fase: string;
  votos: number;
  pelaInstagram: number;
  peloSite: number;
}

export interface PainelDeAudiencia {
  geradoEm: string;
  site: {
    serie: DiaDoSite[];
    resumo: { visitas7d: number; visitas30d: number; paginas30d: number; melhorDia: DiaDoSite | null; ultimoDia: string | null };
    origens: LinhaDeRanking[];
    paises: LinhaDeRanking[];
  };
  aoVivo: {
    resumo: { partidasMedidas: number; maiorPico: number; mediaDosPicos: number; entradas: number };
    partidas: PartidaAoVivo[];
  };
  participacao: {
    jogadores: number;
    /** Provisório: a definição ainda é do dono (ver DIAS_DO_JOGADOR_ATIVO). */
    ativos: { dias: number; jogadores: number; provisorio: true };
    inscricoesPorSemana: { semana: string; jogadores: number }[];
    votos: VotosDaRodada[];
  };
  instagram: { disponivel: false; motivo: string };
}

const dia = (d: Date) => d.toISOString().slice(0, 10);
const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Origem vazia é acesso direto; o próprio domínio não conta; nomes iguais se somam. */
export function arrumarOrigens(linhas: LinhaDeRanking[], proprios: string[] = DOMINIOS_PROPRIOS): LinhaDeRanking[] {
  const somados = new Map<string, LinhaDeRanking>();
  for (const l of linhas) {
    const bruto = l.nome.trim().toLowerCase();
    if (proprios.includes(bruto)) continue;
    const nome = bruto === '' || bruto === '(sem valor)' ? 'Direto' : l.nome.trim();
    const atual = somados.get(nome) ?? { nome, paginas: 0, visitas: 0 };
    somados.set(nome, { nome, paginas: atual.paginas + l.paginas, visitas: atual.visitas + l.visitas });
  }
  return [...somados.values()].sort((a, b) => b.visitas - a.visitas || b.paginas - a.paginas);
}

async function ranking(banco: Banco, recorte: 'origem' | 'pais', desde: string): Promise<LinhaDeRanking[]> {
  const r = await banco.query<{ nome: string; paginas: number; visitas: number }>(
    `SELECT valor AS nome, sum(paginas)::int AS paginas, sum(visitas)::int AS visitas
       FROM audiencia_site_dia WHERE recorte = $1 AND dia >= $2::date GROUP BY valor`,
    [recorte, desde],
  );
  return r.rows.map((l) => ({ nome: l.nome, paginas: Number(l.paginas), visitas: Number(l.visitas) }));
}

export async function lerPainelDeAudiencia(banco: Banco, agora: Date = new Date(), proprios: string[] = DOMINIOS_PROPRIOS): Promise<PainelDeAudiencia> {
  const desdeSerie = dia(new Date(agora.getTime() - DIAS_DA_SERIE * DIA_MS));
  const desdeRankings = dia(new Date(agora.getTime() - DIAS_DOS_RANKINGS * DIA_MS));
  const desdeAtivos = new Date(agora.getTime() - DIAS_DO_JOGADOR_ATIVO * DIA_MS).toISOString();
  const desdeInscricoes = new Date(agora.getTime() - SEMANAS_DE_INSCRICAO * 7 * DIA_MS).toISOString();

  const [serieBruta, origensBrutas, paisesBrutos, partidasBrutas, jogadores, ativos, inscricoes, votos] = await Promise.all([
    banco.query<{ dia: string; paginas: number; visitas: number; fechado: boolean }>(
      `SELECT dia::text AS dia, paginas, visitas, fechado FROM audiencia_site_dia WHERE recorte = 'total' AND dia >= $1::date ORDER BY dia`,
      [desdeSerie],
    ),
    ranking(banco, 'origem', desdeRankings),
    ranking(banco, 'pais', desdeRankings),
    banco.query<{ partida: number; pico: number; entradas: number; media: string; fim: Date | string; mandante: string | null; visitante: string | null; rodada: number | null; fase: string | null; temporada: number | null }>(
      `SELECT a.partida_id AS partida, a.pico, a.entradas, a.media, a.fim, p.mandante_id AS mandante, p.visitante_id AS visitante, r.numero AS rodada, r.fase, t.numero AS temporada
         FROM audiencia_ao_vivo a
         LEFT JOIN partida p ON p.id = a.partida_id
         LEFT JOIN rodada r ON r.id = p.rodada_id
         LEFT JOIN temporada t ON t.id = r.temporada_id
        ORDER BY a.fim DESC LIMIT 60`,
    ),
    banco.query<{ n: number }>(`SELECT count(*)::int AS n FROM jogador WHERE NOT banido`),
    banco.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM jogador j
        WHERE NOT j.banido AND (
          EXISTS (SELECT 1 FROM escalacao e JOIN partida p ON p.id = e.partida_id
                   WHERE e.jogador_id = j.id AND p.apito_inicial >= $1::timestamptz AND p.apito_inicial <= $2::timestamptz)
          OR EXISTS (SELECT 1 FROM voto v WHERE v.ig_user_id = j.ig_user_id AND v.votado_em >= $1::timestamptz))`,
      [desdeAtivos, agora.toISOString()],
    ),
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
  ]);

  const serie: DiaDoSite[] = serieBruta.rows.map((l) => ({ dia: l.dia, paginas: Number(l.paginas), visitas: Number(l.visitas), fechado: l.fechado }));
  const visitasDesde = (d: string) => soma(serie.filter((l) => l.dia >= d).map((l) => l.visitas));
  const melhorDia = serie.reduce<DiaDoSite | null>((m, l) => (m === null || l.visitas > m.visitas ? l : m), null);

  const partidas: PartidaAoVivo[] = partidasBrutas.rows.map((l) => ({
    partida: l.partida,
    temporada: l.temporada,
    rodada: l.rodada,
    fase: l.fase,
    mandante: l.mandante,
    visitante: l.visitante,
    pico: l.pico,
    entradas: l.entradas,
    media: Number(l.media),
    fim: new Date(l.fim).toISOString(),
  }));
  const picos = partidas.map((p) => p.pico);

  return {
    geradoEm: agora.toISOString(),
    site: {
      serie,
      resumo: {
        visitas7d: visitasDesde(dia(new Date(agora.getTime() - 7 * DIA_MS))),
        visitas30d: visitasDesde(desdeRankings),
        paginas30d: soma(serie.filter((l) => l.dia >= desdeRankings).map((l) => l.paginas)),
        melhorDia,
        ultimoDia: serie.at(-1)?.dia ?? null,
      },
      origens: arrumarOrigens(origensBrutas, proprios).slice(0, 15),
      paises: paisesBrutosArrumados(paisesBrutos),
    },
    aoVivo: {
      resumo: {
        partidasMedidas: partidas.length,
        maiorPico: picos.length ? Math.max(...picos) : 0,
        mediaDosPicos: picos.length ? Math.round((soma(picos) / picos.length) * 10) / 10 : 0,
        entradas: soma(partidas.map((p) => p.entradas)),
      },
      partidas,
    },
    participacao: {
      jogadores: jogadores.rows[0]?.n ?? 0,
      ativos: { dias: DIAS_DO_JOGADOR_ATIVO, jogadores: ativos.rows[0]?.n ?? 0, provisorio: true },
      inscricoesPorSemana: inscricoes.rows,
      votos: votos.rows.map((v) => ({ temporada: v.temporada, rodada: v.rodada, fase: v.fase, votos: v.votos, pelaInstagram: v.ig, peloSite: v.site })),
    },
    instagram: { disponivel: false, motivo: 'Falta liberar a permissão de insights do Instagram na Meta.' },
  };
}

function paisesBrutosArrumados(linhas: LinhaDeRanking[]): LinhaDeRanking[] {
  return [...linhas]
    .map((l) => ({ ...l, nome: l.nome.trim() === '' ? '(sem valor)' : l.nome }))
    .sort((a, b) => b.visitas - a.visitas || b.paginas - a.paginas)
    .slice(0, 15);
}
