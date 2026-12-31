/** Legenda do Reels que explica a chave do Mundial da Mata (ADR-0211). */
import { FALA_DO_TIME, MINIMO_DO_MUNDIAL, chaveDoMundial, horariosDaFaseDoMundial } from '@liga/shared';
import type { DadosDaChaveDoMundial } from '@liga/renderer';
import { diaEscrito } from './datas.js';

export function legendaDaChaveDoMundial(d: DadosDaChaveDoMundial): string {
  const curto = (t: keyof typeof FALA_DO_TIME) => FALA_DO_TIME[t].curto;
  const pares = chaveDoMundial(d.ranking.map((l) => l.time));
  const horas = horariosDaFaseDoMundial(pares.filter((p) => p[1]).length);
  let k = 0;
  return [
    `🌍 Entenda a chave do ${d.edicao}º Mundial da Mata!`,
    '',
    'Não tem sorteio de confronto nem escolha: quem monta a chave são os Títulos das últimas 4 Temporadas.',
    '',
    '📊 Supercopa 4 pontos, Série A e Copa 3, Série B 2.',
    '⚖️ Empate em pontos: mais Títulos, depois o Título mais recente (se ainda empatar, sorteio).',
    '',
    ...d.ranking.map((l, i) => `${i + 1}º ${curto(l.time)}: ${l.pontos}`),
    '',
    '🔢 A chave fecha com 4, 8 ou 16 vagas, e o melhor pega o pior. Vaga sem Time vira folga, a partir do 1º do ranking:',
    '• 8 Times: ninguém folga',
    '• 7 Times: folga o 1º',
    '• 6 Times: folgam o 1º e o 2º',
    '• 5 Times: folgam do 1º ao 3º',
    `• Menos de ${MINIMO_DO_MUNDIAL} campeões: entram vices até fechar ${MINIMO_DO_MUNDIAL}`,
    '',
    `🗓️ Quartas, ${diaEscrito(d.comeca).texto}:`,
    ...pares.map(([a, b]) => (b ? `⚽ ${horas[k++]}h: ${curto(a)} × ${curto(b)}` : `✅ ${curto(a)} folga e já está na Semifinal`)),
    '',
    'A chave completa está no site, em Jogos, aba Mundial (link na bio). Quem leva? 👇',
    '',
    '#varzeaodamata #mundialdamata #futebol #varzea',
  ].join('\n');
}
