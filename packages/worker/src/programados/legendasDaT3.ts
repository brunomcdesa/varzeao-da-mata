/** Reels da T3: dados e legendas. História: já foram ao ar e não mudam. */
import { DIAS_DA_COPA, MOEDAS, MOEDAS_DO_NIVEL, PRECO_DO_ITEM, type TimeId } from '@liga/shared';
import type { DadosDoAgradecimentoT3 } from '@liga/renderer';
import type { Banco } from '../banco.js';
import { somarDias } from '../calendario.js';
import { diaEscrito, lista } from './datas.js';
import { numerosDaTemporada, timesDaTemporada } from './numeros.js';

/** Legenda da Abertura da T3 (ADRs 0088 e 0092): as duas Séries, a Copa e as datas. */
export function legendaDaAberturaT3(serieA: readonly TimeId[], serieB: readonly TimeId[], estreia: string): string {
  const copa = diaEscrito(estreia);
  const liga = diaEscrito(somarDias(estreia, DIAS_DA_COPA));
  return [
    '⚽ Vem aí a Temporada 3 do Varzeão da Mata!',
    '',
    'Agora são duas séries de 8 times:',
    `🥇 Série A: ${lista(serieA)}`,
    `🥈 Série B: ${lista(serieB)}`,
    'Todos contra todos em 7 rodadas. Os 4 primeiros vão pra semifinal. No fim, os 2 últimos da A caem e os 2 finalistas da B sobem.',
    '',
    '🏆 Mas antes tem Copa! Os 16 times juntos, em mata-mata, em 3 dias. As oitavas são clássicos. Jogo único, pênaltis no empate.',
    `💚 O campeão ganha a estrela verde no escudo e ${MOEDAS.TITULO_COPA} Moedas pra cada jogador que entrou em campo.`,
    '',
    'Pra jogar, comente:',
    '👉 ENTRO + TIME + POSIÇÃO',
    'Ex.: ENTRO CAPIVARA ATACANTE',
    '',
    `🏁 A Copa começa ${copa.texto}. A Fase de Liga começa ${liga.texto}: Série B das 11h às 14h e Série A das 15h às 18h.`,
    'Amanhã sai um Reels pra cada novidade. Tabela e jogadores no link da bio.',
    '',
    '#futebol #varzea #jogo #liga',
  ].join('\n');
}

/** Legendas dos Reels de Novidades da T3 (ADR-0092). */
export function legendaDasNovidadesT3(id: string, estreia: string, publicarEm: string): string {
  const copa = diaEscrito(estreia, publicarEm);
  const liga = diaEscrito(somarDias(estreia, DIAS_DA_COPA));
  const fim = ['', `🏁 A Copa começa ${copa.amanha ? 'amanhã, ' : ''}${copa.texto}. A Fase de Liga, ${liga.texto}.`, 'Tabela, jogadores e o seu painel no link da bio.', '', '#futebol #varzea #jogo #liga'];
  const corpo: Record<string, string[]> = {
    'novidades-t3-campo': [
      '⚽ Novidades da Temporada 3 (2/5): dentro de campo!',
      '',
      '🥅 Bola na trave',
      '🔁 Rebote: o goleiro defende e começa a briga do atacante com o zagueiro',
      '🚀 Chute de longe do meia e do zagueiro',
      '✨ Gol de placa, em câmera lenta no Reels',
      '⏱️ Pressão final nos 15 minutos finais para quem perde por 1 ou 2 (e no empate do mata-mata e da Copa)',
      '➕ Acréscimos, de 1 a 4 minutos',
      '🟥 Perfil do Juiz: Rigoroso, Normal ou Deixa jogar, mostrado na Escalação',
      '',
      'Às 14h: Salário e Loja.',
    ],
    'novidades-t3-loja': [
      '💰 Novidades da Temporada 3 (3/5): Salário e Loja!',
      '',
      `Todo jogador do elenco recebe ${MOEDAS.SALARIO} Moedas por rodada, jogando ou não (sem Vínculo também acumula).`,
      `Prêmios: gol ${MOEDAS.GOL}, assistência ${MOEDAS.ASSISTENCIA}, Seleção da Rodada ${MOEDAS.SELECAO_RODADA}, Craque da Rodada ${MOEDAS.CRAQUE_RODADA}, título ${MOEDAS.TITULO_A} (A), ${MOEDAS.TITULO_B} (B) e ${MOEDAS.TITULO_COPA} (Copa).`,
      `Quem já jogou ganha ${MOEDAS.BONUS_POR_TEMPORADA} Moedas por temporada jogada.`,
      '',
      `🛍️ Na Loja (a sacola no topo do site e do App, com Vínculo): chuteira colorida, munhequeira, faixa na cabeça e luva do goleiro. Básico ${PRECO_DO_ITEM.BASICO}, dourado ${PRECO_DO_ITEM.RARO}.`,
      'O item é seu para sempre e vale a partir do próximo jogo. Moeda só compra visual.',
      'No meio da temporada: penteados, barba e comemoração de gol.',
      '',
      'Às 16h: Palpite e Conquistas.',
    ],
    'novidades-t3-palpite': [
      '🎯 Novidades da Temporada 3 (4/5): Palpite e Conquistas!',
      '',
      `Palpite no placar, na página de cada partida, até o Corte: resultado certo ${MOEDAS.PALPITE_RESULTADO} Moedas, placar exato ${MOEDAS.PALPITE_EXATO} (até ${MOEDAS.TETO_DO_PALPITE_POR_DIA} por dia). Ranking dos Palpiteiros no site.`,
      '',
      `🏅 Conquistas: marcos da carreira que viram selo e pagam Moedas (fácil ${MOEDAS_DO_NIVEL.FACIL}, média ${MOEDAS_DO_NIVEL.MEDIA}, difícil ${MOEDAS_DO_NIVEL.DIFICIL}).`,
      'O que você fez na T1 e na T2 dá o selo; Moedas, pelo que fizer da T3 em diante.',
      '',
      'Às 18h: Capitão e Batedores.',
    ],
    'novidades-t3-loja2': [
      '✂️ Chegou a segunda fase da Loja do Varzeão!',
      '',
      `Penteados novos: cabelo longo, raspado, tranças e topete. Barbas: bigode, cavanhaque e barba cheia. ${PRECO_DO_ITEM.BASICO} Moedas cada, na cor do cabelo que você já escolheu.`,
      `🎉 Comemoração de gol: aviãozinho, mortal, joelhada ou dancinha. Item raro, ${PRECO_DO_ITEM.RARO} Moedas. Aparece no gol, no Ao Vivo, no Replay e no Reels.`,
      '',
      'Tá tudo na sacola no topo do site e do App, com Vínculo. Vale a partir do próximo jogo.',
    ],
    'novidades-t3-tecnico': [
      '📋 Novidades da Temporada 3 (1/5): chegou o Técnico!',
      '',
      'Cada Time pode ter um Técnico: um seguidor que não joga e cuida do Time de fora do campo. Para virar Técnico, peça na DM (vale o primeiro pedido de cada Time). Quem já joga pode pendurar as chuteiras pelo site.',
      'O Técnico decide a Postura, a Formação e até 3 titulares fixados, que entram mesmo sem Presença. Cada Jogador só pode ser fixado uma vez a cada 2 jogos do Time: no jogo seguinte, ele joga pela Presença, como todo mundo.',
      '',
      '🔁 Quero jogar aqui: peça a transferência com TRANSFERIR no comentário ou no botão da página do Time. O Técnico tem 24 horas (ou até o Corte) para responder; sem resposta, vale como aceito. Recusou? Não gasta a sua troca. Agora na Janela, o pedido precisa ser aceito até a Janela fechar: durante a Copa ninguém troca de time, e o pedido que sobrar cai (dá para pedir de novo depois da Final da Copa).',
      '✉️ Convite: o Técnico chama quem tem Vínculo. Aceitou, troca na hora.',
      '🤝 Posição cheia? Troca casada entre dois da mesma Posição, ou a Fila de espera por ordem de chegada.',
      '',
      '©️ Sem Técnico, o Capitão assume tudo. Com Técnico, o Capitão fica com a Braçadeira, os Batedores, o cobrador de escanteio, a Marcação individual e o Grito da Temporada.',
      '',
      '⏳ A Janela de transferências vai até o Corte do primeiro jogo da Copa (segunda, 30/11, às 10h30). Durante a Copa ninguém troca de time; as trocas voltam depois da Final da Copa.',
      '',
      'Ao meio-dia: Dentro de campo.',
    ],
    'novidades-t3-capitao': [
      '©️ Novidades da Temporada 3 (5/5): Capitão e Batedores!',
      '',
      'O Capitão escolhe a ordem dos 5 primeiros batedores da disputa de pênaltis até o Corte (e, se o Time não tem Técnico, também a Formação e a Postura).',
      'Quem não está em campo é pulado; depois dos 5, segue a ordem automática.',
      'E agora dá para escolher tudo também na página do Time. Os companheiros com Vínculo veem o plano; os rivais, não.',
      '',
      '⏳ Capitão que passa 3 jogos do Time sem escolher nada perde a faixa para o próximo da lista que está ativo. Só confirmar a Presença não conta. Com o Técnico é igual: 3 jogos parado e ele perde o cargo.',
    ],
  };
  const linhas = corpo[id];
  if (!linhas) throw new Error(`Novidades sem legenda: ${id}`);
  // A Loja nova sai no meio da Temporada: sem a chamada da Copa.
  if (id === 'novidades-t3-loja2') return [...linhas, '', 'Link na bio.', '', '#futebol #varzea #jogo #liga'].join('\n');
  return [...linhas, ...fim].join('\n');
}

/** Legenda do Reels dos Amistosos (ADR-0129). */
export function legendaDosAmistosos(): string {
  return [
    '🤝 Novidade: Amistosos no Varzeão da Mata!',
    '',
    'Nos dias da Copa e do Mata-mata, todo time sem jogo oficial no dia faz um Amistoso. Caiu na Copa? Ficou fora do Mata-mata? Seu time segue em campo.',
    '',
    `✅ Habilidades sobem (metade do jogo oficial), gol vale ${MOEDAS.GOL_NO_AMISTOSO} Moedas e assistência ${MOEDAS.ASSISTENCIA_NO_AMISTOSO}, e o Palpite vale`,
    '❌ Não conta na Tabela, na Artilharia nem no Craque, e o cartão fica no Amistoso',
    '📺 Ao Vivo e Replay no site e no App, Reels de cada Amistoso e a aba Amistosos em Jogos',
    '',
    'Os primeiros já são amanhã. Link na bio.',
    '',
    '#varzeaodamata #amistoso #futebol #varzea',
  ].join('\n');
}

/** Números e Times do Reels de Fim da Temporada 3, incluindo Copa e Fase de Liga. */
export async function dadosDoAgradecimentoT3(banco: Banco): Promise<DadosDoAgradecimentoT3> {
  return { ...(await numerosDaTemporada(banco, 3)), times: await timesDaTemporada(banco, 3) };
}

/** Legenda do Reels de Fim da Temporada 3. */
export function legendaDoAgradecimentoT3(d: DadosDoAgradecimentoT3): string {
  return [
    '🏆 Fim da Temporada 3! Obrigado a cada um que comentou, confirmou Presença, palpitou, escolheu a Formação e torceu pelo seu Time.',
    '',
    `📊 ${d.jogadores} Jogadores em campo, ${d.jogos} jogos e ${d.gols} gols, tudo nos comentários de vocês.`,
    '⚽ Na Temporada 4 são onze em campo, com novas Posições e Formações.',
    '👀 A T4 vem aí. Quer jogar? Comente ENTRO, o Time e a Posição!',
    '',
    '#varzeaodamata #futebol #varzea',
  ].join('\n');
}
