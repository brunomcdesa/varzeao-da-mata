/**
 * Virada da Temporada (ADR-0225): dois Reels que saem sozinhos toda vez que uma Temporada acaba. O
 * Fim da Temporada, na noite da decisão da Liga, e a Abertura da próxima, na noite seguinte, com ela
 * já criada. Aqui ficam as datas e as regras puras; os dados saem do banco na hora de gravar.
 */
import { temPontosCorridos } from './pontosCorridos.js';
import { DISPAROS_ANTES_MIN, type ReelsProgramado } from './programados.js';

export const PRIMEIRA_TEMPORADA_COM_VIRADA_AUTOMATICA = 4;

/** Horas de Brasília. O Resumo sai às 19h nos dois dias; o Fim vem depois dele e a Abertura, depois do Craque. */
export const HORA_DO_FIM_DA_TEMPORADA = 20;
export const HORA_DA_ABERTURA = 21;

/** Se tudo atrasar (a reserva do GitHub às vezes leva horas), ainda sai até 3 horas depois. */
const TENTAR_ATE_MIN = 180;
/** Números na agenda da borda: longe dos Programados com data marcada (2001 em diante). */
const PRIMEIRO_REF = 3000;

export type TipoDaVirada = 'FIM' | 'ABERTURA';

/** Horário de Brasília (UTC−3, sem horário de verão) em UTC. */
const emBrasilia = (dia: string, somar: number, hora: number): string => {
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d + somar, hora + 3)).toISOString();
};

/** O dia do jogo que decide a Liga, a partir do dia da última Rodada: ela mesma nos pontos corridos; antes, a Final, 2 dias depois. */
export const diasAteADecisao = (temporada: number): number => (temPontosCorridos(temporada) ? 0 : 2);

/** Os dois Reels da virada da `temporada`, decidida em `diaDaDecisao` (AAAA-MM-DD). */
export function reelsDaVirada(temporada: number, diaDaDecisao: string): ReelsProgramado[] {
  if (temporada < PRIMEIRA_TEMPORADA_COM_VIRADA_AUTOMATICA) return [];
  return [
    { id: idDaVirada('FIM', temporada), ref: PRIMEIRO_REF + temporada * 2, publicarEm: emBrasilia(diaDaDecisao, 0, HORA_DO_FIM_DA_TEMPORADA), tentarAteMin: TENTAR_ATE_MIN },
    { id: idDaVirada('ABERTURA', temporada + 1), ref: PRIMEIRO_REF + temporada * 2 + 1, publicarEm: emBrasilia(diaDaDecisao, 1, HORA_DA_ABERTURA), tentarAteMin: TENTAR_ATE_MIN },
  ];
}

const PREFIXO: Record<TipoDaVirada, string> = { FIM: 'fim-da-temporada-', ABERTURA: 'abertura-da-temporada-' };
export const idDaVirada = (tipo: TipoDaVirada, temporada: number): string => `${PREFIXO[tipo]}${temporada}`;

/** O que o id diz: "fim-da-temporada-4" é o Fim da Temporada 4. Null se não é da virada. */
export function viradaDoId(id: string): { tipo: TipoDaVirada; temporada: number } | null {
  for (const tipo of ['FIM', 'ABERTURA'] as const) {
    const n = id.startsWith(PREFIXO[tipo]) ? Number(id.slice(PREFIXO[tipo].length)) : NaN;
    if (Number.isInteger(n) && n > 0) return { tipo, temporada: n };
  }
  return null;
}

/**
 * Se a borda dispara o workflow `programados` neste minuto por causa da virada. Ela não sabe em que
 * dia a Temporada acaba: dispara todo dia, e o job sai sem fazer nada quando não é dia de virada.
 */
export function dispararViradaAgora(agora: Date): boolean {
  const minutoDoDia = Math.floor(agora.getTime() / 60_000 - 3 * 60) % 1440;
  return [HORA_DO_FIM_DA_TEMPORADA, HORA_DA_ABERTURA].some((h) => DISPAROS_ANTES_MIN.some((antes) => h * 60 - antes === minutoDoDia));
}

/** Uma Temporada nunca dura menos que isto, da decisão de uma à da seguinte (dias). */
const MENOR_TEMPORADA_DIAS = 26;
/** Quantas Temporadas cabem na retrospectiva sem o Reels passar de um minuto e meio. */
export const TEMPORADAS_NA_RETROSPECTIVA = 4;

/** É a última decisão do ano (a próxima só cai no ano que vem)? O Fim da Temporada vira a Retrospectiva. */
export function ehUltimaDecisaoDoAno(diaDaDecisao: string): boolean {
  return emBrasilia(diaDaDecisao, MENOR_TEMPORADA_DIAS, 12).slice(0, 4) !== diaDaDecisao.slice(0, 4);
}

export interface NovidadeDaTemporada {
  titulo: string;
  apoio: string;
}

/**
 * O que estreia em cada Temporada, para a Abertura contar sem entrar em detalhe: quem explica são os
 * Reels de novidades. Temporada sem nada aqui fica sem a cartela.
 */
export const NOVIDADES_DA_TEMPORADA: Readonly<Record<number, readonly NovidadeDaTemporada[]>> = {
  5: [
    { titulo: 'Mundial da Mata', apoio: 'o novo torneio abre a Temporada' },
    { titulo: 'Novo formato de Liga', apoio: 'muda o jeito de ser campeão' },
    { titulo: 'Novidades em campo', apoio: 'e mais escolhas para o Técnico' },
    { titulo: 'Novo jeito de assistir', apoio: 'no Ao Vivo e no Replay' },
  ],
  6: [
    { titulo: 'Novidade no meio do jogo', apoio: 'em todas as Partidas' },
    { titulo: 'Novo jeito de decidir', apoio: 'nos jogos de mata-mata' },
  ],
};
