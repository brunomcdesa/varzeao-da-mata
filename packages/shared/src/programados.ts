/**
 * Reels Programados (ADR-0051): Reels de anúncio com dia e hora marcados, que saem sozinhos.
 * A borda dispara o workflow `programados` 90 e 60 minutos antes de cada um; o job grava o vídeo,
 * cria o container e põe na agenda, e a borda publica na hora.
 */
export interface ReelsProgramado {
  /** Identificador estável (também o nome do vídeo e da marca de "já agendado"). */
  id: string;
  /** Número na agenda da borda (tipo APRESENTACAO): único entre os Programados. */
  ref: number;
  /** Quando publicar, em UTC. */
  publicarEm: string;
  /** Desde quantos minutos antes o job já grava e agenda (padrão: GRAVAR_DESDE_MIN). */
  gravarDesdeMin?: number;
  /** Até quantos minutos depois do horário o job ainda tenta (padrão: TENTAR_ATE_MIN). */
  tentarAteMin?: number;
}

export const REELS_PROGRAMADOS: readonly ReelsProgramado[] = [
  // Agradecimento a quem jogou a T1, com a Recompensa (ADR-0047; o Rebalanceamento fica fora, ADR-0058): terça
  // 17/11, 20h de Brasília, depois do Resumo da Temporada (19h).
  { id: 'agradecimento-t1', ref: 2002, publicarEm: '2026-11-17T23:00:00Z' },
  // Abertura da Temporada 2: terça 17/11, 21h de Brasília, depois do Resumo da Temporada (19h)
  // e do Agradecimento (20h).
  { id: 'abertura-t2', ref: 2001, publicarEm: '2026-11-18T00:00:00Z' },
  // Rebalanceamento da T2 (ADR-0067): quarta 18/11, 10h de Brasília, antes das Novidades. O
  // Rebalanceamento roda na terça, quando a T2 nasce.
  { id: 'rebalanceamento-t2', ref: 2007, publicarEm: '2026-11-18T13:00:00Z' },
  // Novidades da T2 (ADR-0063): quarta 18/11, um Reels por tema, nos horários dos jogos da T1
  // (12h, 14h, 16h e 18h de Brasília).
  { id: 'novidades-campo', ref: 2003, publicarEm: '2026-11-18T15:00:00Z' },
  { id: 'novidades-capitao', ref: 2004, publicarEm: '2026-11-18T17:00:00Z' },
  { id: 'novidades-jogador', ref: 2005, publicarEm: '2026-11-18T19:00:00Z' },
  { id: 'novidades-site', ref: 2006, publicarEm: '2026-11-18T21:00:00Z' },
  // Perfil do Time (ADR-0100): segunda 23/11, 11h de Brasília, logo depois de aprovado (o dono pediu
  // para postar assim que subisse; a gravação foi disparada à mão).
  { id: 'perfil-do-time', ref: 2008, publicarEm: '2026-11-23T14:00:00Z' },
  // Mudança de Endereço (ADR-0104): o site e o App foram para varzeaodamata.com.br. Segunda 23/11,
  // 22h10 de Brasília, logo depois de aprovado (o dono pediu para postar já; gravação disparada à mão).
  { id: 'mudanca-de-endereco', ref: 2015, publicarEm: '2026-11-24T01:10:00Z' },
  // Fim da Temporada 2 (ADR-0117): sábado 28/11, 20h de Brasília, entre o Resumo da Temporada 2
  // (19h) e a Abertura da T3 (21h). O Bônus de largada já está pago: a T3 nasce no sábado, por volta das 18h10, quando sai o Craque da Temporada.
  { id: 'agradecimento-t2', ref: 2017, publicarEm: '2026-11-28T23:00:00Z' },
  // Abertura da Temporada 3, com a Copa (ADRs 0088 e 0092): sábado 28/11, 21h de Brasília, depois
  // do Resumo da Temporada 2 (19h). A T3 nasce no sábado, por volta das 18h10, quando sai o Craque da Temporada.
  { id: 'abertura-t3', ref: 2009, publicarEm: '2026-11-29T00:00:00Z' },
  // Técnico e Interesse (ADR-0111): domingo 29/11, 10h de Brasília, antes das Novidades da T3,
  // com a Janela da T3 ainda aberta (fecha no Corte do primeiro jogo da Copa, segunda 30/11).
  { id: 'novidades-t3-tecnico', ref: 2016, publicarEm: '2026-11-29T13:00:00Z' },
  // Novidades da T3 (ADR-0092): domingo 29/11, véspera da Copa, às 12h, 14h, 16h e 18h.
  { id: 'novidades-t3-campo', ref: 2010, publicarEm: '2026-11-29T15:00:00Z' },
  { id: 'novidades-t3-loja', ref: 2011, publicarEm: '2026-11-29T17:00:00Z' },
  { id: 'novidades-t3-palpite', ref: 2012, publicarEm: '2026-11-29T19:00:00Z' },
  { id: 'novidades-t3-capitao', ref: 2013, publicarEm: '2026-11-29T21:00:00Z' },
  // Segunda fase da Loja (ADR-0101): abre no dia da Rodada 4 da Liga da T3 (domingo 06/12), às 10h.
  { id: 'novidades-t3-loja2', ref: 2014, publicarEm: '2026-12-06T13:00:00Z' },
  // Amistosos (ADR-0129): segunda 30/11, 20h de Brasília, véspera dos primeiros Amistosos (dia das
  // Quartas da Copa), depois do Resumo do dia (19h).
  { id: 'amistosos', ref: 2018, publicarEm: '2026-11-30T23:00:00Z' },
  // T4 (ADRs 0157 e 0158): Técnico, Uniforme, Loja, Loja 2 e Treino no dia da abertura
  // da T4 (Supercopa às 18h), às 10h, 12h, 14h, 16h e 17h.
  { id: 'novidades-t4-tecnico', ref: 2023, publicarEm: '2026-12-13T13:00:00Z' },
  { id: 'novidades-t4-uniforme', ref: 2019, publicarEm: '2026-12-13T15:00:00Z' },
  { id: 'novidades-t4-loja', ref: 2020, publicarEm: '2026-12-13T17:00:00Z' },
  { id: 'novidades-t4-loja2', ref: 2021, publicarEm: '2026-12-13T19:00:00Z' },
  { id: 'novidades-t4-treino', ref: 2022, publicarEm: '2026-12-13T20:00:00Z' },
  // Onze em campo (ADR-0148) e Partida longa (ADR-0161): fora da série, no mesmo domingo 13/12. O Onze
  // às 11h, logo depois do Técnico (10h); a Partida longa à 1 da tarde, entre o Uniforme (12h) e a Loja
  // (14h). Valem para a Supercopa das 18h, a primeira Partida de 11 contra 11 e de 10 min.
  { id: 'novidades-t4-onze', ref: 2025, publicarEm: '2026-12-13T14:00:00Z' },
  { id: 'novidades-t4-partida-longa', ref: 2024, publicarEm: '2026-12-13T16:00:00Z' },
  // Expansão da Liga: domingo 13/12, às 11h30 de Brasília, após a aprovação da prévia.
  { id: 'novidades-t4-expansao', ref: 2026, publicarEm: '2026-12-13T14:30:00Z' },
  // Apoio por Pix (ADR-0167, ADR-0168): segunda 14/12, ao meio-dia de Brasília, depois da aprovação da prévia.
  { id: 'novidades-t4-apoie', ref: 2027, publicarEm: '2026-12-14T15:00:00Z' },
  // Mural de ideias (ADR-0196): quarta 16/12, 19h30 de Brasília, depois do Resumo do dia (19h).
  { id: 'novidades-t4-ideias', ref: 2028, publicarEm: '2026-12-16T22:30:00Z' },
  // Mundial da Mata (ADR-0211): segunda 28/12, 19h30 de Brasília, depois do Resumo da Rodada 9 (19h), a
  // última da Fase de Liga da T4: as Transferências já fecharam; a Inscrição vale até a Final.
  { id: 'mundial-da-mata', ref: 2029, publicarEm: '2026-12-28T22:30:00Z' },
  // Ano Novo: quinta 31/12, 23h59 de Brasília, o "+1" do juiz. Pode ser agendado à mão desde a manhã.
  { id: 'ano-novo-2027', ref: 2036, publicarEm: '2027-01-01T02:59:00Z', gravarDesdeMin: 720 },
  // Novidades da T5 (ADR-0230): sexta 01/01, das 9h às 13h de Brasília, depois da Abertura (31/12, 21h) e
  // antes do primeiro jogo do Mundial (15h), quando as Formações novas e as câmeras passam a valer.
  { id: 'novidades-t5-conta', ref: 2034, publicarEm: '2027-01-01T12:00:00Z' },
  { id: 'novidades-t5-liga', ref: 2030, publicarEm: '2027-01-01T13:00:00Z' },
  { id: 'novidades-t5-campo', ref: 2031, publicarEm: '2027-01-01T14:00:00Z' },
  { id: 'novidades-t5-assistir', ref: 2032, publicarEm: '2027-01-01T15:00:00Z' },
  { id: 'novidades-t5-loja', ref: 2033, publicarEm: '2027-01-01T16:00:00Z' },
  // Chave do Mundial (ADR-0211): quinta 31/12, 16h50 de Brasília, logo depois de aprovado (o dono
  // pediu para postar já; gravação disparada à mão).
  { id: 'chave-do-mundial', ref: 2035, publicarEm: '2026-12-31T19:50:00Z' },
];

/** O job grava a partir de 2 h antes e ainda tenta até 1 h depois do horário. */
export const GRAVAR_DESDE_MIN = 120;
export const TENTAR_ATE_MIN = 60;
/** Minutos antes do horário em que a borda dispara o workflow (o segundo é a reserva). */
export const DISPAROS_ANTES_MIN = [90, 60] as const;

/** Programados que o job deve gravar e agendar agora. */
export function programadosDaVez(agora: Date, lista: readonly ReelsProgramado[] = REELS_PROGRAMADOS): ReelsProgramado[] {
  const t = agora.getTime();
  return lista.filter((p) => {
    const em = Date.parse(p.publicarEm);
    return t >= em - (p.gravarDesdeMin ?? GRAVAR_DESDE_MIN) * 60_000 && t < em + (p.tentarAteMin ?? TENTAR_ATE_MIN) * 60_000;
  });
}

/** Se a borda dispara o workflow `programados` neste minuto. */
export function dispararProgramadosAgora(agora: Date, lista: readonly ReelsProgramado[] = REELS_PROGRAMADOS): boolean {
  const minuto = Math.floor(agora.getTime() / 60_000);
  return lista.some((p) => DISPAROS_ANTES_MIN.some((antes) => Math.floor(Date.parse(p.publicarEm) / 60_000) - antes === minuto));
}

/** Começo da legenda do Reels de ideias (ADR-0196): a coleta não lê os comentários desse post. */
export const MARCA_DO_MURAL_DE_IDEIAS = '💡 Manda sua ideia pro Varzeão';
