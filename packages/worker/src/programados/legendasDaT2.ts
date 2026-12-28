/** Reels da virada T1 → T2: dados e legendas. História: já foram ao ar e não mudam. */
import { FALA_DO_TIME, GRUPOS_DA_A_DE_16, MOEDAS, NOME_DO_GRUPO, PISO_DA_TEMPORADA_1, REELS_PROGRAMADOS, RODADAS_DO_BONUS_T1, type TimeId } from '@liga/shared';
import type { DadosDoAgradecimentoT1, DadosDoAgradecimentoT2, DadosDoPerfilDoTime, DadosDoRebalanceamentoT2 } from '@liga/renderer';
import { PARAMETROS_T2 } from '@liga/sim';
import type { Banco } from '../banco.js';
import { TIME_PRIMO } from '../rebalanceamento.js';
import { numerosDaTemporada1 } from '../recompensaT1.js';
import { diaEscrito, horaNoMesmoDiaDepois, lista } from './datas.js';
import { numerosDaTemporada } from './numeros.js';

/**
 * Dados do Reels de agradecimento (ADR-0047), lidos na hora de gravar: números da T1 e a
 * Recompensa. O Rebalanceamento fica fora (ADR-0058): o formato novo das Séries é contado na
 * Abertura da T2. Se a Abertura sai depois, no mesmo dia, o Reels chama para ela.
 */
export async function dadosDoAgradecimentoT1(banco: Banco, o: { publicarEm?: string } = {}): Promise<DadosDoAgradecimentoT1> {
  const numeros = await numerosDaTemporada1(banco);
  const nosso = Date.parse(o.publicarEm ?? REELS_PROGRAMADOS.find((p) => p.id === 'agradecimento-t1')?.publicarEm ?? '');
  const abertura = Date.parse(REELS_PROGRAMADOS.find((p) => p.id === 'abertura-t2')?.publicarEm ?? '');
  const aberturaAs = horaNoMesmoDiaDepois(nosso, abertura);
  return {
    ...numeros,
    piso: PISO_DA_TEMPORADA_1,
    rodadasDoBonus: RODADAS_DO_BONUS_T1,
    multiplicadorDoBonus: PARAMETROS_T2.multiplicadorBonusT1,
    ...(aberturaAs !== undefined ? { aberturaAs } : {}),
  };
}

/** Legenda do Reels de agradecimento da Temporada 1 (ADR-0047). */
export function legendaDoAgradecimentoT1(d?: Pick<DadosDoAgradecimentoT1, 'aberturaAs'>): string {
  const bonus = Math.round((PARAMETROS_T2.multiplicadorBonusT1 - 1) * 100);
  return [
    '🏆 Fim da Temporada 1! Obrigado a cada um que comentou, se inscreveu e acreditou no Varzeão desde o começo.',
    '',
    '🎖️ Quem jogou a T1 ganha o Selo Temporada 1 na página de Carreira.',
    `📈 Ninguém da T1 começa a T2 com OVR abaixo de ${PISO_DA_TEMPORADA_1}.`,
    `⚡ Nas ${RODADAS_DO_BONUS_T1} primeiras Rodadas da T2, suas Habilidades sobem ${bonus}% mais rápido (e soma com a Resenha).`,
    d?.aberturaAs !== undefined ? `👀 Hoje, às ${d.aberturaAs}h, sai a Abertura da Temporada 2. Ativa as notificações!` : '👀 A Temporada 2 vem aí, com muita novidade. Ativa as notificações!',
    '',
    '#varzeaodamata #futebol #varzea',
  ].join('\n');
}

export function legendaDaAbertura(temporada: number, estreia: string): string {
  return [
    `⚽ Vem aí a Temporada ${temporada} do Varzeão da Mata!`,
    '',
    `A Série A cresce para 16 times, em dois grupos de 8 (os clássicos juntos):`,
    `🟫 ${NOME_DO_GRUPO.CHAO}: ${lista(GRUPOS_DA_A_DE_16.CHAO)}`,
    `🌳 ${NOME_DO_GRUPO.COPA}: ${lista(GRUPOS_DA_A_DE_16.COPA)}`,
    'Todos contra todos no grupo. Os 2 primeiros de cada grupo vão pra semifinal (1º de um × 2º do outro).',
    `Os 4 últimos de cada grupo caem e formam a Série B, que estreia na Temporada ${temporada + 1}.`,
    'Quem entra agora escolhe o time (até 2 goleiros e 4 em cada posição por time). Posição cheia, vai para outro time na mesma posição.',
    '',
    'Pra jogar, comente:',
    '👉 ENTRO + TIME + POSIÇÃO',
    'Ex.: ENTRO JACARÉ ATACANTE',
    '',
    `🏁 Estreia ${diaEscrito(estreia).texto}. 8 jogos por dia, um por hora, das 11h às 18h. 7 rodadas, semifinal e final.`,
    'Amanhã sai um Reels pra cada novidade. Tabela e jogadores no link da bio.',
    '',
    '#futebol #varzea #jogo #liga',
  ].join('\n');
}

/**
 * Dados do Reels do Rebalanceamento (ADR-0067), lidos na hora de gravar: quantos mudaram de Time
 * e quantos ficaram nos fundadores no momento do Rebalanceamento. Sem o Rebalanceamento feito, não
 * grava (o job tenta de novo na próxima chamada).
 */
export async function dadosDoRebalanceamentoT2(banco: Banco, estreia: string): Promise<DadosDoRebalanceamentoT2> {
  const r = (
    await banco.query<{ temporada_id: number; feito_em: Date | string; movidos: number }>(
      `SELECT r.temporada_id, r.feito_em, r.movidos FROM rebalanceamento r JOIN temporada t ON t.id = r.temporada_id WHERE t.numero = 2`,
    )
  ).rows[0];
  if (!r) throw new Error('O Rebalanceamento da T2 ainda não rodou: o Reels dele espera.');
  const fundadores = Object.keys(TIME_PRIMO);
  const ficaram = Number(
    (
      await banco.query<{ n: string }>(`SELECT count(*) AS n FROM jogador WHERE NOT banido AND time_id = ANY($1) AND inscrito_em <= $2`, [fundadores, new Date(r.feito_em).toISOString()])
    ).rows[0]!.n,
  );
  const primeiro = (
    await banco.query<{ apito_inicial: Date | string }>(
      `SELECT p.apito_inicial FROM partida p JOIN rodada x ON x.id = p.rodada_id WHERE x.temporada_id = $1 ORDER BY p.apito_inicial LIMIT 1`,
      [r.temporada_id],
    )
  ).rows[0];
  const primeiroJogoAs = primeiro ? (new Date(primeiro.apito_inicial).getUTCHours() + 21) % 24 : 11;
  return {
    movidos: Number(r.movidos),
    ficaram,
    primos: Object.entries(TIME_PRIMO).map(([de, para]) => [de as TimeId, para!] as const),
    estreia,
    primeiroJogoAs,
  };
}

/** Legenda do Reels do Rebalanceamento (ADR-0067). */
export function legendaDoRebalanceamentoT2(d: DadosDoRebalanceamentoT2): string {
  return [
    '🔄 Rebalanceamento da Temporada 2: como ficaram os Times!',
    '',
    'Cada Time da T1 fica com uma Escalação inteira (1 goleiro, 2 zagueiros, 2 meias e 2 atacantes): ficam os mais antigos de cada posição.',
    'Quem saiu foi para o Time Primo, um dos Times que chegaram. Primo cheio na posição? Outro Time novo, na mesma posição.',
    `📊 ${d.movidos} mudaram de Time e ${d.ficaram} ficaram.`,
    '⭐ Quem joga nos Times que chegaram vira Fundador: Selo na Carreira e escolhe a camisa primeiro.',
    '🔁 Até a estreia, trocar de Time não gasta a Transferência.',
    '',
    `🏁 Estreia ${diaEscrito(d.estreia).texto}, primeiro jogo às ${d.primeiroJogoAs}h. Confere o seu Time no link da bio.`,
    '',
    '#futebol #varzea #jogo #liga',
  ].join('\n');
}

/** Legendas dos Reels de Novidades da T2 (ADR-0063). */
export function legendaDasNovidades(id: string, estreia: string, publicarEm: string): string {
  const { texto, amanha } = diaEscrito(estreia, publicarEm);
  const estreiaTxt = `🏁 Estreia ${amanha ? 'amanhã, ' : ''}${texto}. Série A com 16 times em 2 grupos, um jogo por hora, das 11h às 18h.`;
  const fim = ['', estreiaTxt, 'Tabela, jogadores e o seu painel no link da bio.', '', '#futebol #varzea #jogo #liga'];
  const corpo: Record<string, string[]> = {
    'novidades-campo': [
      '⚽ Novidades da Temporada 2 (1/4): dentro de campo!',
      '',
      '🟨 Juiz em campo, falta e cartão (o vermelho expulsa; dois amarelos na temporada dão suspensão)',
      '🎯 Pênalti, falta com barreira e jogada ensaiada',
      '🚩 Escanteio e lateral',
      '📣 Arquibancada nas cores do time, com grito de guerra depois do gol',
      '🌧️ Sol, chuva ou lama, e segundo uniforme quando as camisas se confundem',
      '🔁 Substituição no intervalo: quem está indo mal sai e entra um reserva do Banco',
      '🎙️ Cinco Narradores, cada um com a sua voz',
      '',
      'Às 14h: o Capitão.',
    ],
    'novidades-capitao': [
      '©️ Novidades da Temporada 2 (2/4): o Capitão!',
      '',
      'O Capitão é o jogador com mais partidas pelo time (com Vínculo no site).',
      'Antes de cada jogo, até o Corte, ele escolhe pelo site:',
      '👉 a Postura, em segredo: Ofensiva, Equilibrada ou Defensiva',
      '👉 a Formação: 2-2-2, 2-3-1, 3-2-1 ou 3-1-2',
      '',
      'Cada Formação tem a sua jogada: Tabela (2-3-1), Cobertura (3-2-1) e Ligação direta (3-1-2).',
      '',
      'Às 16h: o seu Jogador.',
    ],
    'novidades-jogador': [
      '🧑 Novidades da Temporada 2 (3/4): o seu Jogador!',
      '',
      'Com o Vínculo (código na DM da Liga), você escolhe pelo site:',
      '🏷️ Apelido: aparece no jogo e o Narrador fala nos lances',
      '👕 Número da camisa: de 1 a 99, sem repetir no Time, nas costas do seu Jogador',
      '⭐ Especialização: 3 por posição, melhora uma coisa e piora outra',
      '💪 Treino: a habilidade que sobe mais rápido',
      '🥅 Canto do pênalti, de batedor e de goleiro',
      '',
      '✅ Comente CONFIRMO (ou confirme no site) até o Corte e passe na frente no rodízio.',
      '💬 Resenha: comentou no Reels do último jogo do seu time? Habilidades 50% mais rápido; no Clássico, ainda passa na frente.',
      '🏆 Seleção da Rodada: Muralha, Carrapato, Garçom e Matador, a maior Nota de cada posição.',
      '',
      'Às 18h: o Site e o App.',
    ],
    'novidades-site': [
      '📱 Novidades da Temporada 2 (4/4): Site e App!',
      '',
      '📲 App: instale o site no celular, com ícone e tela cheia (sem loja)',
      '🔔 Avisos dos seus times: Escalação, 5 min antes do Apito Inicial, gols e fim de jogo',
      '👀 Ao Vivo com Público e Reações: ⚽ 🔥 😱 👏',
      '📖 Página de Carreira, temporada por temporada, com troféus e o Selo da Temporada 1',
    ],
  };
  const linhas = corpo[id];
  if (!linhas) throw new Error(`Novidades sem legenda: ${id}`);
  return [...linhas, ...fim].join('\n');
}

/**
 * Dados do Reels do Perfil do Time (ADR-0100), lidos na hora de gravar: os Perfis do Time
 * oficiais, do mais antigo para o mais novo, e os Times da Série A que ainda não têm perfil.
 */
export async function dadosDoPerfilDoTime(banco: Banco): Promise<DadosDoPerfilDoTime> {
  const perfis = (await banco.query<{ time_id: TimeId; usuario: string }>(`SELECT time_id, usuario FROM perfil_do_time ORDER BY oficial_desde, time_id`)).rows.map((l) => ({ time: l.time_id, usuario: l.usuario }));
  const daLiga = [...GRUPOS_DA_A_DE_16.CHAO, ...GRUPOS_DA_A_DE_16.COPA];
  return { perfis, semPerfil: daLiga.filter((t) => !perfis.some((p) => p.time === t)) };
}

/** Legenda do Reels do Perfil do Time (ADR-0100). Aqui o @ aparece: é texto, não fala. */
export function legendaDoPerfilDoTime(d: DadosDoPerfilDoTime): string {
  const exemplos = d.perfis.map((p) => `${FALA_DO_TIME[p.time].curto}: @${p.usuario}`);
  return [
    '📲 O seu Time pode ter perfil oficial no Instagram!',
    '',
    ...(exemplos.length ? ['Já tem Time com perfil, criado pelos próprios Jogadores:', ...exemplos.map((e) => `👉 ${e}`), ''] : []),
    '✅ Pra ser oficial:',
    '1. @varzeao_da_mata na bio',
    '2. Nome e bicho do Time (o escudo pode ser o seu)',
    '3. Não se passar pela Liga (nada de selo de verificado falso)',
    '4. Respeito aos rivais (provocação de Clássico pode!)',
    '',
    '📩 Criou? Manda DM pro @varzeao_da_mata. Um perfil por Time: vale o primeiro que pedir.',
    '',
    '🎁 O perfil oficial ganha link na página do Time no site e no App, é seguido pela Liga, pode aparecer nos Stories e entra de colaborador em todo Reels de jogo do Time.',
    '',
    '#varzeaodamata #futebol #varzea',
  ].join('\n');
}

/** Legenda do Reels da Mudança de Endereço (ADR-0104). */
export function legendaDaMudancaDeEndereco(): string {
  return [
    '📍 O Varzeão da Mata tem endereço novo: varzeaodamata.com.br',
    '',
    'O site e o App agora ficam lá. O endereço antigo ainda abre e mostra o aviso da mudança.',
    '',
    '📲 Já tinha o App?',
    '1. Abra varzeaodamata.com.br',
    '2. Instale o App de novo (menu ⋮ → Instalar app)',
    '3. Refaça o Vínculo com o código da DM da Liga',
    '4. Reative os Avisos no sininho',
    '',
    '✅ Seu Jogador, seu Time e sua Carreira continuam iguais. Só mudou o endereço.',
    '',
    '✨ E o App está de cara nova no celular:',
    '👉 Abas embaixo: Rodada, Jogos, Tabela, Times e Mais',
    '👉 Sino dos Avisos na barra de cima',
    '👉 Subabas nas telas do Time, do Jogador e da Partida, pra rolar menos',
    '',
    'Link novo na bio.',
    '',
    '#futebol #varzea #jogo #liga',
  ].join('\n');
}

/** Dados do Reels de Fim da Temporada 2 (ADR-0117), lidos na hora de gravar. */
export async function dadosDoAgradecimentoT2(banco: Banco, o: { publicarEm?: string; copaEm?: string } = {}): Promise<DadosDoAgradecimentoT2> {
  const numeros = await numerosDaTemporada(banco, 2);
  // A legenda diz que as Moedas "já estão na sacola": o Bônus de largada é pago quando a T3 nasce.
  if (!(await banco.query(`SELECT 1 FROM temporada WHERE numero = 3`)).rows.length) {
    throw new Error('A Temporada 3 ainda não nasceu (o Bônus de largada ainda não foi pago): o Reels de Fim da T2 espera.');
  }
  const nosso = Date.parse(o.publicarEm ?? REELS_PROGRAMADOS.find((p) => p.id === 'agradecimento-t2')?.publicarEm ?? '');
  const aberturaAs = horaNoMesmoDiaDepois(nosso, Date.parse(REELS_PROGRAMADOS.find((p) => p.id === 'abertura-t3')?.publicarEm ?? ''));
  return { ...numeros, ...(aberturaAs !== undefined ? { aberturaAs } : {}), ...(o.copaEm ? { copaEm: o.copaEm } : {}) };
}

/** Legenda do Reels de Fim da Temporada 2 (ADR-0117). */
export function legendaDoAgradecimentoT2(d: DadosDoAgradecimentoT2): string {
  const bonus = MOEDAS.BONUS_POR_TEMPORADA;
  const copa = d.copaEm ? ` E a Copa começa ${diaEscrito(d.copaEm).texto}!` : '';
  return [
    '🏆 Fim da Temporada 2! Obrigado a cada um que comentou, confirmou Presença, escolheu a Formação e torceu pelo seu Time.',
    '',
    `📊 ${d.jogadores} Jogadores em campo, ${d.jogos} jogos e ${d.gols} gols, tudo nos comentários de vocês.`,
    `🪙 Presente: na Temporada 3 chegam as Moedas, e quem jogou já começa com ${bonus} Moedas por Temporada jogada (jogou a T1 e a T2: ${2 * bonus}). Já estão na sua sacola, no site e no App, para gastar na Loja do boneco.`,
    d.aberturaAs !== undefined ? `👀 Hoje, às ${d.aberturaAs}h, sai a Abertura da Temporada 3.${copa} Ativa as notificações!` : `👀 A Temporada 3 vem aí.${copa} Ativa as notificações!`,
    '',
    '#varzeaodamata #futebol #varzea',
  ].join('\n');
}
