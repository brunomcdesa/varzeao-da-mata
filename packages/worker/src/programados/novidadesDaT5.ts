/** Novidades da T5 (ADR-0230): as datas do calendário e a legenda de cada um dos cinco Reels. */
import { FOLGA_DO_TETO, FORMACOES_NOVAS_T5, HORA_DA_SUPERCOPA, MOEDAS, nomeDaFormacaoT4 } from '@liga/shared';
import { REELS_DA_T5, type ReelsDaT5 } from '@liga/renderer';
import type { Banco } from '../banco.js';
import { diaEscrito, emBrasilia } from './datas.js';

export const idDaT5 = (r: ReelsDaT5): string => `novidades-t5-${r.toLowerCase()}`;
export function reelsDaT5(id: string): ReelsDaT5 {
  const r = REELS_DA_T5.find((x) => idDaT5(x) === id);
  if (!r) throw new Error(`Não é um Reels de novidades da T5: ${id}`);
  return r;
}

export interface DatasDasNovidadesT5 {
  /** Primeiro dia da Liga, AAAA-MM-DD. */
  ligaEm: string;
  /** Hora (Brasília) do primeiro jogo da Temporada, no Mundial. */
  mundialAs: number;
}

/** Lidas do banco: a T5 nasce na véspera, com o calendário inteiro. */
export async function datasDasNovidadesT5(b: Banco): Promise<DatasDasNovidadesT5> {
  const r = (
    await b.query<{ liga: string | null; primeiro: string | Date | null }>(
      `SELECT (SELECT to_char(min(r.data), 'YYYY-MM-DD') FROM rodada r WHERE r.temporada_id = t.id AND r.fase = 'LIGA' AND r.numero = 1) AS liga,
              (SELECT min(p.apito_inicial) FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = t.id AND NOT p.amistoso) AS primeiro
         FROM temporada t WHERE t.numero = 5`,
    )
  ).rows[0];
  if (!r?.liga || !r.primeiro) throw new Error('A Temporada 5 ainda não tem calendário');
  return { ligaEm: r.liga, mundialAs: emBrasilia(new Date(r.primeiro).getTime()).getUTCHours() };
}

const CORPO: Record<ReelsDaT5, (d: DatasDasNovidadesT5) => string[]> = {
  CONTA: () => [
    '🔑 Chegou a Conta da Liga! O seu Jogador fica com você em qualquer celular, no site e no App.',
    '',
    '1️⃣ Crie a conta: Mais → Entrar na Liga. Use o Google ou um link no e-mail, sem senha.',
    '2️⃣ Ligue o seu Jogador: na página dele, toque em Vincular pela DM e mande o código na nossa DM pelo Instagram do Jogador. É uma vez só.',
    '',
    '♻️ Já tinha Vínculo? Entre pelo mesmo navegador e ele vem junto, sem nova DM.',
    '👥 Dá para ter mais de um Jogador na mesma conta.',
    '📱 Abriu pelo Instagram? Use o e-mail: lá dentro o Google não funciona.',
    '',
    'A conta é de graça, e nunca pedimos senha.',
  ],
  LIGA: (d) => [
    '🏆 A Liga da Temporada 5 é em pontos corridos!',
    '',
    '🔁 10 Times por Série, todos contra todos, turno e returno: 18 Rodadas, uma por dia.',
    '🥇 Sem Semifinal nem Final: quem somar mais pontos é o campeão da Série.',
    '⬆️ Sobem os 3 primeiros da Série B. ⬇️ Caem os 3 últimos da Série A.',
    '⚖️ Desempate: vitórias, saldo de gols, gols marcados e confronto direto.',
    `⏰ Na última Rodada, o líder da Série A joga por último, às ${HORA_DA_SUPERCOPA}h.`,
    '🔄 Uma Transferência por turno: até a Rodada 9 e da 10 em diante. Não acumula.',
    `👥 Teto do Elenco: a média de Jogadores por Time mais ${FOLGA_DO_TETO}. Com o Time cheio, o novato vai para quem precisa.`,
    '',
    `🗓️ A Liga começa ${diaEscrito(d.ligaEm).texto}.`,
  ],
  CAMPO: (d) => [
    '⚽ Agora são 10 Formações, e cada uma tem a sua Jogada!',
    '',
    `🆕 Novas: ${FORMACOES_NOVAS_T5.map(nomeDaFormacaoT4).join(', ')}, pedidas no Mural de ideias.`,
    '✨ A Jogada da sua Formação sai mais, e o nome dela aparece embaixo do placar.',
    '🔥 Na Liga, o Técnico também escolhe a Pressão: Alta, Normal ou Baixa. Fica em segredo até o Corte.',
    '',
    `As Formações valem a partir de hoje, no Mundial da Mata, às ${d.mundialAs}h.`,
  ],
  ASSISTIR: (d) => [
    '🎥 O Varzeão agora também é em 3D!',
    '',
    '🕹️ 2D ou 3D: o pixel de sempre continua.',
    '📺 TV ou Tática: de perto, ou o campo inteiro.',
    '👀 Seguir um Jogador: a câmera vai atrás dele o jogo todo.',
    '⏪ No Ao Vivo e no Replay, até dos jogos antigos.',
    '',
    `Libera hoje, às ${d.mundialAs}h, no apito do primeiro jogo do Mundial. É só abrir a Partida no site ou no App.`,
  ],
  LOJA: () => [
    '☀️ Chegou o verão na Loja!',
    '',
    '🕶️ Só em janeiro: Óculos escuros, Protetor no nariz e Chapéu de pescador.',
    '🥊 Comemorações novas: Boxe na bandeirinha e Peixinho.',
    '⛱️ Para o Técnico: Guarda-sol e Cooler, na beira do campo.',
    '🎽 Faixa da T5, só nesta Temporada.',
    '⚡ Na Rodada 4 da Liga: Pulo do trovão, Robô, Surfe, Selfie, Que frio! e Meditação, mais a Coroa do Colecionador para quem tem 3 Títulos.',
    '',
    `Dá para comprar com as Moedas do jogo (${MOEDAS.SALARIO_NOS_PONTOS_CORRIDOS} por Rodada da Liga). É só visual: não muda nada em campo.`,
    '🛍️ A Loja é a sacola no topo do site e do App.',
  ],
};

export function legendaDasNovidadesT5(r: ReelsDaT5, d: DatasDasNovidadesT5): string {
  return [`Novidades da Temporada 5 (${REELS_DA_T5.indexOf(r) + 1}/${REELS_DA_T5.length})`, '', ...CORPO[r](d), '', 'Link na bio.', '', '#varzeaodamata #futebol #varzea #pixelart'].join('\n');
}

/** Reels dos Estádios dos Times (ADR-0231). */
export function legendaDosEstadios(d: Pick<DatasDasNovidadesT5, 'ligaEm'>): string {
  return [
    '🏟️ Agora todo Time do Varzeão tem casa!',
    '',
    '20 Times, 20 Estádios, cada um com a sua marca atrás do gol: no Reels, no Ao Vivo, no Replay e em 3D.',
    '🏠 Vale nos jogos da Liga, na casa do mandante. Copa, Supercopa, Mundial e Amistosos seguem no Campo do Varzeão.',
    '⚖️ É só visual: não muda nada em campo.',
    '',
    '💡 A ideia mais curtida do Mural, de @aranha_futebol_clube. Valeu!',
    '',
    `🗓️ Os Estádios abrem na Rodada 1, ${diaEscrito(d.ligaEm).texto}.`,
    '💬 Qual é o mais bonito?',
    '',
    'Link na bio.',
    '',
    '#varzeaodamata #futebol #varzea #pixelart',
  ].join('\n');
}
