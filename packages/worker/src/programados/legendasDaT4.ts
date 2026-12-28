/** Reels da T4: legendas. */
import { CORTE_MINUTOS, FALA_DO_TIME, HORA_DA_SUPERCOPA, MARCA_DO_MURAL_DE_IDEIAS, MOEDAS, PRECO_DO_ITEM } from '@liga/shared';
import type { DadosDaAberturaDaTemporada, DadosDaExplicacaoDoMundial } from '@liga/renderer';
import { somarDias } from '../calendario.js';
import { diaEscrito } from './datas.js';

/** Legenda da Abertura da T4 (ADR-0118): Supercopa primeiro e Janela fechada até o fim dela. */
export function legendaDaAberturaT4(s: NonNullable<DadosDaAberturaDaTemporada['supercopa']>): string {
  const supercopa = diaEscrito(s.dia);
  const copa = diaEscrito(s.estreiaDaCopa);
  const liga = diaEscrito(s.estreiaDaLiga);
  return [
    '⚽ A Temporada 4 do Varzeão da Mata começa com a Supercopa!',
    '',
    `🏆 ${FALA_DO_TIME[s.mandante].curto} (campeão da Série A) × ${FALA_DO_TIME[s.visitante].curto} (campeão da Copa).`,
    `📅 ${supercopa.texto}, às ${HORA_DA_SUPERCOPA}h. Jogo único, com pênaltis no empate.`,
    '',
    '🔒 A Janela de Transferências fica fechada até o fim da Supercopa. Trocas, Convites e pedidos de transferência só depois do apito final.',
    '⚽ A T4 já começa com onze contra onze.',
    '',
    `🏁 A Copa começa ${copa.texto}. A Fase de Liga, ${liga.texto}.`,
    'Assista ao vivo e acompanhe tabela, jogadores e novidades no link da bio.',
    '',
    '#futebol #varzea #jogo #liga',
  ].join('\n');
}

/** Legendas dos Reels de Uniforme, Loja e Treino da T4 (ADR-0157). */
export function legendaDasNovidadesT4(id: string): string {
  const fim = ['', 'Link na bio.', '', '#futebol #varzea #jogo #liga'];
  const corpo: Record<string, string[]> = {
    'novidades-t4-tecnico': [
      '🧢 Novidades da Temporada 4 (1/4): agora todo Time precisa de um Técnico!',
      '',
      'Só o Técnico decide Postura, Formação, titulares fixados, Pedidos, Convites e Uniforme. Sem Técnico, o Time joga no padrão: Postura Equilibrada, Formação de sempre e nada fixado.',
      'O Capitão continua em campo: Braçadeira, Batedores, escanteio, Marcação e Grito. Ele não sugere mais o plano.',
      '',
      '⚔️ Bônus tático: Ofensiva vence Equilibrada, que vence Defensiva, que vence Ofensiva. Postura que vence a do rival: +2 em todo duelo (uns 3 a 4 pontos de vitória). Só vale se o Técnico decidir a Postura até o Corte. Sem Técnico, sem bônus e sem castigo.',
      'Para ser Técnico, peça o Vínculo de Técnico. O painel fica na aba Escalação do Time, no site e no App.',
      '',
      'Às 12h: o Uniforme.',
    ],
    'novidades-t4-uniforme': [
      '👕 Novidades da Temporada 4 (2/4): agora o uniforme é do Time!',
      '',
      'Quem monta é o Técnico (sem Técnico, o Capitão do próximo jogo), na aba Uniforme da página do Time, no site e no App.',
      '7 modelos: Clássica, Lisa, Listras em pé, Listras deitadas, Faixa diagonal, Meio a meio e Mangas e gola.',
      'A principal do Uniforme 1 é a cor do escudo. 2ª cor, calção e meião numa paleta de 18 cores.',
      'Dá para montar também o Uniforme 2 (principal livre) e a cor do goleiro.',
      '',
      'Vale a partir do próximo jogo escalado. Nas costas, o miolo fica liso para o número aparecer. O Replay nunca muda.',
      '',
      'Às 14h: a Loja nova.',
    ],
    'novidades-t4-loja': [
      '🛍️ Novidades da Temporada 4 (3/4): Loja nova!',
      '',
      `Cabelo pintado (platinado, vermelho, azul, verde e rosa), cortes moicano, black power, coque, mullet e dreads, barbas costeleta e por fazer: ${PRECO_DO_ITEM.BASICO} Moedas cada.`,
      `Meião arriado, segunda pele em 7 cores e a Faixa da T4 (só nesta Temporada). Raros (${PRECO_DO_ITEM.RARO}): cordão de ouro e chuteira bicolor.`,
      '🧤 Goleiro: calça, boné e luva bicolor. 📋 Técnico: chapéu de palha, viseira, agasalho retrô, garrafa de café e megafone.',
      '',
      `Na Rodada 4: comemorações novas, Imitar o bicho e os épicos (${PRECO_DO_ITEM.EPICO}): Rastro de fogo e Itens de Conquista.`,
      '',
      'Tá tudo na sacola no topo do site e do App, com Vínculo.',
      '',
      'Às 16h: o que chega na Rodada 4.',
    ],
    'novidades-t4-loja2': [
      '🎉 Novidades da Temporada 4 (4/4): na Rodada 4 (segunda, 21/12), chega a segunda fase da Loja!',
      '',
      `Comemorações novas: coraçãozinho, pedir silêncio, continência e arqueiro. E o Imitar o bicho: cada Time com o seu gesto. Raras, ${PRECO_DO_ITEM.RARO} Moedas.`,
      `🔥 Rastro de fogo: no chute que vira gol, a bola deixa fogo pelo caminho. Épico, ${PRECO_DO_ITEM.EPICO} Moedas.`,
      `🏅 Itens de Conquista (épicos, ${PRECO_DO_ITEM.EPICO}): Chuteira do Artilheiro (20 gols), Faixa do Campeão (1 Título) e Luva da Muralha (jogo sem sofrer gol).`,
      '',
      'Vai juntando as Moedas: abre tudo na Rodada 4, na sacola no topo do site e do App, com Vínculo.',
      '',
      'Às 17h: o Treino jogável.',
    ],
    'novidades-t4-treino': [
      '🏋️ Novidades da Temporada 4 (4/4): o Treino agora é jogável!',
      '',
      'Escolha uma Habilidade (qualquer uma, para qualquer Posição) e faça 6 toques na zona verde: Finalização, Passe, Drible, Velocidade, Cruzamento, Defesa, Marcação e Goleiro.',
      'A Habilidade sobe na hora, sem precisar jogar. Nota Ouro (todos Perfeitos) leva o ganho inteiro; Prata, Bronze e Completou levam menos.',
      'Só 1 Treino vale por dia (o dia vira à meia-noite); os outros são prática. Quanto maior a Habilidade, menor a zona verde.',
      '🏅 7 dias seguidos com Ouro dão a Conquista Treino de Ouro.',
      '',
      'Treino é no site e no App, com Vínculo.',
      '',
      '⚽ A Temporada 4 abre hoje, às 18h, com a Supercopa.',
    ],
    'novidades-t4-onze': [
      '🏟️ Novidades da Temporada 4: agora são onze em campo!',
      '',
      'Até a Temporada 3 cada Time jogava com 7. Agora são 11 contra 11, em todo jogo.',
      '📍 Posições novas: Lateral, Volante e Ponta, com as Habilidades novas Cruzamento, Velocidade e Marcação.',
      '📋 6 Formações: 4-4-2, 4-3-3, 3-5-2, 4-2-3-1, 5-3-2 e 4-1-2-1-2. Quem escolhe é o Técnico (sem Técnico, o Capitão), no site e no App.',
      '',
      'Pra entrar, comente ENTRO + Time + Posição. Quem já joga troca para uma Posição nova na Janela, sem gastar a Transferência. Agora são 30 vagas por Time.',
      '',
      '⚽ A Temporada 4 abre hoje, às 18h, com a Supercopa, já com onze contra onze. À 1 da tarde: a Partida longa.',
    ],
    'novidades-t4-partida-longa': [
      '⏱️ Novidades da Temporada 4: a Partida ficou mais longa!',
      '',
      'Liga e Amistosos ao vivo: de 5 para 8 minutos. Mata-mata, Copa e Supercopa: de 7 para 10 minutos, já com os pênaltis.',
      'Mais lances por jogo e o relógio anda mais devagar. A média de gols, faltas e cartões é a mesma.',
      'Pro seu Jogador: a evolução das Habilidades e a Nota continuam iguais, e o Narrador tem mais para contar.',
      '',
      '⚽ A Supercopa abre a Temporada 4 hoje, às 18h, já com a Partida longa. Chama a galera e vem assistir ao vivo!',
    ],
    'novidades-t4-expansao': [
      '🐾 A Liga cresceu! Na Temporada 4 chegam quatro times novos à Série B: Gato Preto, Rato, Escorpião e Aranha.',
      '',
      'Desta vez ninguém caiu da Série A. A Liga atingiu o limite de ocupação e, no modelo especial de expansão, os dois finalistas da Série B conquistaram o acesso. Com quatro novos times na B e dois promovidos, as duas Séries ficam com dez times.',
      '',
      'Parabéns à Capivara e ao Tucano pelo acesso à Série A! Boas-vindas aos quatro novos times.',
      '',
      'Depois desta expansão, voltam a valer duas vagas de acesso e duas de rebaixamento.',
    ],
    'novidades-t4-ideias': [
      `${MARCA_DO_MURAL_DE_IDEIAS}!`,
      '',
      'Liga em 3D, comemorações viajadas, Copa das Regiões, desafio de pênaltis, ranking de torcidas... ou uma ideia só sua.',
      '',
      '💬 Comenta, curte as que você apoia e responde as dos outros, com respeito.',
      '📌 Aqui os comentários são só para ideias: não vale como Inscrição nem Transferência.',
      '',
      'Nada disso está prometido: é conversa aberta.',
    ],
    'novidades-t4-apoie': [
      '💛 Apoie o Varzeão da Mata com Pix!',
      '',
      'O Varzeão é de graça e vai continuar de graça. O seu Pix, de qualquer valor, ajuda a pagar a voz dos Narradores, o site, o App e o endereço da Liga.',
      '',
      '🏅 Quem apoia ganha o Selo de Apoiador na Carreira e o @ nos créditos do Resumo da Temporada.',
      '🌿 Somando R$ 30 na mesma Temporada, ganha a Faixa da Mata, o Item de Apoiador, para o boneco usar em campo.',
      '',
      '📲 Como: página Apoie, no site e no App. Escolha o valor, pague pelo QR Code ou copia e cola e avise com o seu @. A conferência sai em até 7 dias.',
      '',
      '⚖️ Apoio é só visual: o Pix não compra OVR, Habilidade, Escalação, Transferência nem Moedas.',
      '',
      'Obrigado a todo mundo que faz o Varzeão acontecer!',
    ],
  };
  const linhas = corpo[id];
  if (!linhas) throw new Error(`Novidades sem legenda: ${id}`);
  return [...linhas, ...fim].join('\n');
}

/** Legenda do Reels que explica o Mundial da Mata (ADR-0211). */
export function legendaDaExplicacaoDoMundial(d: DadosDaExplicacaoDoMundial): string {
  const dias = Math.round(Math.log2(d.vagas));
  return [
    `🌍 Vem aí o ${d.edicao}º Mundial da Mata, o torneio mais raro do Varzeão!`,
    '',
    'A cada 4 Temporadas, todo Time campeão no período entra num mata-mata.',
    `✅ Já garantidos: ${d.garantidos.map((g) => FALA_DO_TIME[g.time].curto).join(', ')}.`,
    ...(d.emAberto.length ? [`❓ Em aberto: ${d.emAberto.map((s) => `campeão da Série ${s}`).join(' e ')} da Temporada ${d.temporada} (${diaEscrito(d.decisao).texto}).`] : []),
    '',
    `🗓️ Começa ${diaEscrito(d.comeca).texto}, uma fase por dia. Final ${diaEscrito(somarDias(d.comeca, dias - 1)).texto}, às 18h. Jogo único, empate vai para os pênaltis.`,
    '📊 Ranking da chave: Supercopa 4 pontos, Série A e Copa 3, Série B 2.',
    `👕 Só joga o Elenco do fim da Temporada ${d.temporada}. As Transferências já fecharam, mas a Inscrição continua aberta: ainda não joga? Comente ENTRO + Time + Posição até ${diaEscrito(d.decisao).texto}, ${CORTE_MINUTOS} min antes da Final da Série A.`,
    '',
    `⭐ O campeão leva a estrela branca no escudo e ${MOEDAS.TITULO_MUNDIAL} Moedas para quem jogou e para o Técnico.`,
    `🏅 Chuteira, Garçom, Muralha e Luva de Ouro valem ${MOEDAS.PREMIO_MUNDIAL} Moedas cada.`,
    '',
    'Quem leva? Comente o seu palpite! 👇',
    '',
    '#varzeaodamata #mundialdamata #futebol #varzea',
  ].join('\n');
}
