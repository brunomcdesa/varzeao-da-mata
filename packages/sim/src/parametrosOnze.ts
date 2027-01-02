/**
 * Botões da simulação com onze em campo (T4, ADR-0160), calibrados por `scripts/calibrar-onze.ts`
 * para a média de gols, faltas e cartões ficar perto da T3 (Partida longa, ADR-0161).
 * Mudar qualquer valor muda resultados de seeds antigas: exige subir VERSAO_SIM_T4.
 */
import type { FormacaoT4, JogadaT5, PosicaoT4 } from '@liga/shared';

export const PARAMETROS_ONZE = {
  /** Lances de ataque: o Ritmo da T3 vezes 1,6 (Partida longa, ADR-0161). */
  fatorLances: 1.6,
  /** Peso da Habilidade contra a sorte em cada Duelo (ADR-0200). O motor de 7 segue com 0,35. */
  forcaHabilidade: 0.45,
  /**
   * Ritmo com onze em campo (ADR-0193): sorteio de `ritmoDe` a `ritmoAte` (o meio sai mais), mais o
   * jeito dos dois Times (Postura e Formação) e o Clássico, entre `ritmoMinimo` e `ritmoMaximo`.
   */
  ritmoDe: 14,
  ritmoAte: 28,
  ritmoMinimo: 14,
  ritmoMaximo: 34,
  ritmoDaPostura: { OFENSIVA: 2, EQUILIBRADA: 0, DEFENSIVA: -2 },
  ritmoDaFormacao: { '4-4-2': 0, '4-3-3': 1, '3-5-2': 0, '4-2-3-1': 0, '5-3-2': -1, '4-1-2-1-2': 0, '4-4-2 (T5)': 0, '4-3-3 (2)': 0, '3-4-3': 1, '5-4-1': -1, '4-2-4': 1, '4-3-2-1': 0, '4-2-1-3': 1, '3-4-2-1': 0, '4-4-1-1': 0, '4-2-2-2': 0, '4-1-4-1': 0 } as Readonly<Record<FormacaoT4, number>>,
  ritmoNoClassico: 2,
  /** Divisão das rotas (Meio, Lado, Lançamento) antes da Formação e da Postura. */
  rotas: { MEIO: 0.55, LADO: 0.3, LANCAMENTO: 0.15 },
  /** Formação: quanto sai de uma rota para outra. */
  rotaComPontas: 0.05,
  rotaNoLosango: 0.1,
  rotaNo352: 0.1,
  /** Postura: Ofensiva vai mais pelo Lado, Defensiva lança mais. */
  rotaPostura: { OFENSIVA: { LADO: 0.04, LANCAMENTO: 0 }, EQUILIBRADA: { LADO: 0, LANCAMENTO: 0 }, DEFENSIVA: { LADO: -0.03, LANCAMENTO: 0.05 } },
  /**
   * Postura (ADR-0191): a Ofensiva fica mais com a bola e ataca mais, mas deixa espaço: o rival
   * contra-ataca mais e cada ataque dele é mais perigoso. A Defensiva, o contrário. `posturaAtaque`
   * soma à chance de quem ataca; `posturaDefesa`, à chance do rival de quem tem a Postura.
   * Calibrado por `scripts/calibrar-postura-onze.ts` para nenhuma vencer mais que a outra.
   */
  posturaPosse: { OFENSIVA: 0.06, EQUILIBRADA: 0, DEFENSIVA: -0.06 },
  posturaExposta: { OFENSIVA: 0.15, EQUILIBRADA: 0, DEFENSIVA: -0.1 },
  posturaAtaque: { OFENSIVA: 0.03, EQUILIBRADA: 0, DEFENSIVA: -0.03 },
  posturaDefesa: { OFENSIVA: 0.065, EQUILIBRADA: 0, DEFENSIVA: -0.06 },
  /** Os dois Times com a mesma Postura: o que soma à chance de cada ataque. */
  posturaIgual: { OFENSIVA: 0.03, EQUILIBRADA: 0, DEFENSIVA: -0.05 },
  /**
   * Jogadas da T5 (ADR-0212): `chance` de a Jogada entrar quando o lance chega no ponto dela e
   * `bonus` somado ao duelo que ela decide. A Blitz e o Contragolpe mexem na posse e no
   * contra-ataque; `blitzExposta` é o espaço que a Blitz deixa atrás.
   * Calibrado por `scripts/calibrar-formacoes-t5.ts` para nenhuma Formação vencer sozinha.
   */
  jogadas: {
    BOLA_NA_AREA: { chance: 1, bonus: 0.1 },
    UM_CONTRA_UM: { chance: 1, bonus: 0.08 },
    LIGACAO_DIRETA: { chance: 1, bonus: 0.15 },
    ENFIADA: { chance: 0.3, bonus: 0.08 },
    COBERTURA: { chance: 0.5, bonus: 0 },
    TABELA: { chance: 0.3, bonus: 0.08 },
    CHEGADA: { chance: 0.5, bonus: 0.15 },
    JOGO_DE_ALA: { chance: 0.5, bonus: 0.06 },
    CONTRAGOLPE: { chance: 0.15, bonus: 0.06 },
    BLITZ: { chance: 0.25, bonus: 0.08 },
  } as Readonly<Record<JogadaT5, { chance: number; bonus: number }>>,
  blitzExposta: 0.08,
  /**
   * Rebote (T5 em diante, ADR-0225): chance de a defesa soltar a bola, a disputa da sobra (Finalização ×
   * Defesa) e o chute de quem ganhou. O `desconto` sai dos chutes com a bola rolando, para a média de
   * gols ficar igual à de antes do Rebote (`scripts/calibrar-rebote.ts`).
   */
  rebote: { chance: 0.28, disputa: 0.42, chute: 0.42, desconto: 0.02, quemChega: { ATA: 3, PON: 2, MEI: 1 } },
  /** Jogada de outra Formação (ADR-0212): sai nesta fração da chance que tem na Formação dela. */
  jogadaForaDaFormacao: 0.25,
  /** Cobertura: o zagueiro que cobre (Marcação) contra quem passou (Velocidade). */
  baseCobertura: 0.4,
  /** Posse: volante com a bola (Passe) contra o volante rival (Marcação). */
  basePosse: 0.5,
  basePosseNaSaida: 0.8,
  /** Meio: criador (Passe) contra o volante (Marcação) ou, sem volante, o zagueiro (Defesa). */
  baseCriacaoVolante: 0.42,
  baseCriacaoZagueiro: 0.4,
  /** Meio: quem finaliza (atacante, meia ou ponta). */
  finalizaNoMeio: { ATA: 0.7, MEI: 0.2, PON: 0.1 },
  /** Finalizador contra o zagueiro: drible ou chute marcado (como até a T3). */
  baseDrible: 0.56,
  baseChuteMarcado: 0.68,
  /** Chute contra o goleiro: depois de driblar (livre) e depois de chute marcado. */
  baseChuteLivre: 0.6,
  baseChuteApertado: 0.48,
  /** Lado: corrida do ponta (ou lateral) contra o lateral rival, na Velocidade. */
  baseCorrida: 0.55,
  /** Lado: chance de o lateral Ala apoiar (ele corre no lugar do ponta). */
  apoioDoAla: 0.3,
  /** Lado: chance de cortar para dentro (senão cruza), e quanto a diferença Drible − Cruzamento puxa. */
  chanceCorte: 0.3,
  escalaCorte: 0.01,
  corteDoLateral: 0.05,
  /** Cruzamento (Cruzamento) contra o zagueiro (Defesa) que tenta cortar. */
  baseCruzamento: 0.58,
  /** Quem cabeceia o cruzamento. */
  cabeceiaNoCruzamento: { ATA: 0.75, PON: 0.12, MEI: 0.13 },
  /** Cabeceio: disputa com o zagueiro e depois contra o goleiro. */
  baseDisputaCabeceio: 0.56,
  baseCabeceio: 0.48,
  /** Corte: Drible contra o lateral, depois chute apertado. */
  baseCorte: 0.5,
  /** Lançamento: quem lança (Passe, base difícil) e a corrida do atacante contra o zagueiro. */
  baseLancamento: 0.42,
  baseCorridaLancamento: 0.5,
  chanceZagueiroLanca: 0.35,
  /** Contra-ataque: chance e a corrida de quem sai (Velocidade) contra quem recompõe (Velocidade). */
  chanceContraAtaque: 0.3,
  /**
   * Pressão do Time sem a bola (T5, ADR-0208). Alta rouba mais a posse e atrapalha a saída curta
   * (Meio), mas deixa a defesa exposta: a bola longa e o contra-ataque custam mais. Baixa é o inverso.
   */
  pressao: {
    /** Soma à chance de quem tem a bola ganhar a posse: o que o rival que defende tira dela (alta tira, baixa dá). */
    posse: { BAIXA: -0.03, NORMAL: 0, ALTA: 0.04 },
    /** Soma à base da criação do Meio (Passe × Marcação) de quem ataca: a pressão do rival complica. */
    criacao: { BAIXA: -0.05, NORMAL: 0, ALTA: 0.08 },
    /** Soma à corrida do atacante no Lançamento: linha alta cede espaço nas costas. */
    lancamento: { BAIXA: -0.2, NORMAL: 0, ALTA: 0.35 },
    /** Soma à chance de contra-ataque de quem recuperou a bola contra a pressão do rival. */
    contra: { BAIXA: -0.08, NORMAL: 0, ALTA: 0.11 },
    /** Quem ganhou a posse contra uma pressão alta sai em contra-ataque com esta chance (o espaço nas costas). */
    contraVencida: 0.1,
  },
  baseRecomposicao: 0.6,
  /** Faltas por desarme (já com a Partida longa) e onde acontecem. */
  chanceFaltaNoMeio: 0.14,
  chanceFaltaNoDrible: 0.18,
  chanceFaltaNaCorrida: 0.11,
  meioNaEntrada: 0.4,
  dribleNaArea: 0.4,
  chanceAmarelo: 0.25,
  chanceAmareloNoPenalti: 0.35,
  chanceVermelhoNoPenalti: 0.12,
  baseFaltaDireta: 0.25,
  /** Escanteio depois de defesa ou bloqueio. */
  chanceEscanteio: 0.21,
  chanceZagueiroCabeceia: 0.25,
  baseCruzamentoEscanteio: 0.55,
  baseCabeceioEscanteio: 0.46,
  /** Trocas (ADR-0160): Nota parcial para sair, e faltas de quem tem amarelo. */
  notaParaSair: 5,
  faltasComAmareloParaSair: 2,
  trocasPorJanela: 2,
  /** Evolução: pontos por ação multiplicados por isto, pela Posição (ganho por jogo perto da T3; goleiro 0,55, era 0,9, ADR-0205). */
  escalaDosPontos: { GOL: 0.55, ZAG: 0.45, LAT: 0.46, VOL: 0.22, MEI: 1.9, PON: 0.55, ATA: 1.25 } as Readonly<Record<PosicaoT4, number>>,
  /** Nota: cada desarme do volante e do zagueiro vale esta fração. */
  pesoDoDesarme: 0.5,
} as const;

/**
 * Jogada em passos (T5, ADR-0214): antes da rota, quem está com a bola faz de 0 a `maxPassos`
 * escolhas (tocar, conduzir ou driblar) contra o marcador mais perto. Cada uma pode dar errado
 * (o lance acaba ali, em desarme ou falta); cada passo certo dá `bonusPorPasso` à jogada (até
 * `bonusMaximo`). Calibrado por `scripts/calibrar-onze.ts` (T5=1) para a média de gols, faltas e
 * Notas continuar a da T4. Mudar qualquer valor exige subir VERSAO_SIM_T5.
 */
export const PARAMETROS_PASSOS = {
  /** Mais lances que a T4: os que acabam na construção não tiram ataques do jogo. */
  fatorLances: 1.18,
  /** Na Nota, cada corte ou desarme na construção vale esta fração de um desarme. */
  pesoDoCorteNoMeio: 0.25,
  maxPassos: 3,
  /** Chance de ir direto para a rota sem nenhum passo, e de parar depois de cada passo certo. */
  vaiDireto: 0.2,
  paraDepoisDoPasso: 0.35,
  /** Peso de cada escolha: a Habilidade de quem tem a bola dividida por 70, vezes isto. */
  pesoToque: 1,
  pesoConducao: 0.55,
  pesoDrible: 0.45,
  /** A Postura puxa a escolha: a Ofensiva dribla e conduz mais; a Defensiva toca mais. */
  posturaToque: { OFENSIVA: 0.9, EQUILIBRADA: 1, DEFENSIVA: 1.15 },
  posturaArrisca: { OFENSIVA: 1.2, EQUILIBRADA: 1, DEFENSIVA: 0.8 },
  /** Soma à chance de cada passo de quem ataca (calibrado por `calibrar-postura-onze.ts` T5=1). */
  posturaNaConstrucao: { OFENSIVA: 0.04, EQUILIBRADA: 0, DEFENSIVA: -0.02 },
  /** Bases dos Duelos: toque (Passe × Marcação), condução (Velocidade × Marcação), drible (Drible × Marcação). */
  baseToque: 0.86,
  baseConducao: 0.78,
  baseDrible: 0.66,
  /** Quanto cada um vale de progresso e o bônus à chance da jogada por progresso. */
  progresso: { TOQUE: 0.5, CONDUCAO: 1, DRIBLE: 2 },
  bonusPorPasso: 0.01,
  bonusMaximo: 0.03,
  /** Falta quando a condução ou o drible dá errado (vezes o Perfil do Juiz). */
  chanceFaltaNoPasso: 0.05,
  /** Bola roubada na construção: a chance de contra-ataque vezes isto (a defesa ainda está montada). */
  contraDoMeio: 0.5,
  /** Quanto a Posição de quem termina com a bola puxa a rota (soma ao peso de cada uma). */
  rotaDoPortador: {
    LAT: { LADO: 0.25 },
    PON: { LADO: 0.3 },
    ZAG: { LANCAMENTO: 0.25 },
    VOL: { LANCAMENTO: 0.08 },
    MEI: { MEIO: 0.15 },
    ATA: { MEIO: 0.1 },
  } as Readonly<Partial<Record<PosicaoT4, Partial<Record<'MEIO' | 'LADO' | 'LANCAMENTO', number>>>>>,
  /** Quanto cada Posição arrisca (conduzir ou driblar) em vez de tocar: o zagueiro quase só toca. */
  arriscaDaPosicao: { GOL: 0, ZAG: 0.15, LAT: 0.8, VOL: 0.35, MEI: 1, PON: 1.4, ATA: 1.2 } as Readonly<Record<PosicaoT4, number>>,
  /** Para quem vai o toque (peso por Posição). */
  recebeToque: { ZAG: 0.4, LAT: 1, VOL: 1, MEI: 1.3, PON: 0.9, ATA: 0.5 } as Readonly<Partial<Record<PosicaoT4, number>>>,
} as const;

/**
 * Especializações na T4 (ADR-0160): soma à chance de quem ataca no Duelo indicado. As chaves
 * `contra*` são do defensor, do ponto de vista do ataque (negativo = defende melhor).
 */
export const ESPECIALIZACAO_ONZE: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  // Posições de sempre (ADR-0023), com os efeitos de sempre.
  ARTILHEIRO: { escolhaDrible: -0.15, drible: -0.04, chuteMarcado: 0.04, finalizacao: 0.03 },
  DRIBLADOR: { escolhaDrible: 0.15, drible: 0.05, chuteMarcado: -0.04 },
  OPORTUNISTA: { finalizacao: -0.02, pesoFinalizador: 1.8 },
  ARMADOR: { criacao: 0.05, posse: 0.03 },
  VOLANTE: { criacao: -0.04, contraPosse: -0.04 },
  MEIA_ATACANTE: { criacao: -0.02, pesoFinalizador: 1.5 },
  XERIFE: { contraDrible: -0.05, contraChuteMarcado: 0.04 },
  BLOQUEADOR: { contraDrible: 0.04, contraChuteMarcado: -0.05 },
  ANTECIPACAO: { contraCriacao: -0.05, contraDrible: 0.03, contraChuteMarcado: 0.03 },
  PAREDAO: { contraChuteApertado: -0.05, contraChuteLivre: 0.04 },
  GATO: { contraChuteApertado: 0.04, contraChuteLivre: -0.05 },
  PEGADOR_DE_PENALTI: { contraPenalti: -0.08, contraChuteApertado: 0.02, contraChuteLivre: 0.02 },
  // Posições novas da T4.
  ALA: { corrida: 0.04, apoio: 0.3, contraCorrida: 0.04 },
  LATERAL_FIXO: { contraCorrida: -0.05, apoio: -1, corrida: -0.02 },
  CONSTRUTOR: { posse: 0.04, lancamento: 0.05, cruzamento: -0.04 },
  CABECA_DE_AREA: { contraCriacao: -0.05, posse: -0.03 },
  VOLANTE_PASSADOR: { posse: 0.05, lancamento: 0.04, contraCriacao: 0.03 },
  CARREGADOR: { contraAtaque: 0.06, contraCriacao: 0.03 },
  PONTA_DRIBLADOR: { escolhaCorte: 0.15, corte: 0.04, cruzamento: -0.04 },
  CRUZADOR: { cruzamento: 0.05, escolhaCorte: -0.15 },
  PONTA_ARTILHEIRO: { pesoCabeceio: 2, corrida: -0.03 },
};

/** Pontos de Habilidade por ação na T4 (cada Habilidade nova sobe com a sua ação). */
export const ACOES_ONZE = {
  // Jogada em passos (T5, ADR-0214): passos certos valem pouco; erros e cortes, um pouco mais.
  toqueCerto: { hab: 'PAS', valor: 0.01 },
  toqueCortado: { hab: 'PAS', valor: -0.05 },
  interceptou: { hab: 'MAR', valor: 0.05 },
  conduziu: { hab: 'VEL', valor: 0.02 },
  conducaoDesarmada: { hab: 'VEL', valor: -0.05 },
  dribleNoMeio: { hab: 'DRI', valor: 0.05 },
  dribleNoMeioDesarmado: { hab: 'DRI', valor: -0.06 },
  segurouNoMeio: { hab: 'MAR', valor: 0.05 },
  gol: { hab: 'FIN', valor: 0.75 },
  chuteDefendido: { hab: 'FIN', valor: -0.42 },
  chuteFora: { hab: 'FIN', valor: -0.4 },
  chuteBloqueado: { hab: 'FIN', valor: -0.3 },
  cabeceioGanho: { hab: 'FIN', valor: 0.15 },
  assistencia: { hab: 'PAS', valor: 0.85 },
  assistenciaDeCruzamento: { hab: 'CRU', valor: 0.85 },
  ganhouPosse: { hab: 'PAS', valor: 0.2 },
  perdeuPosse: { hab: 'PAS', valor: -0.15 },
  roubouPosse: { hab: 'MAR', valor: 0.3 },
  criou: { hab: 'PAS', valor: 0.3 },
  desarmadoNaCriacao: { hab: 'PAS', valor: -0.36 },
  lancou: { hab: 'PAS', valor: 0.3 },
  lancamentoCortado: { hab: 'PAS', valor: -0.3 },
  driblou: { hab: 'DRI', valor: 0.4 },
  desarmadoNoDrible: { hab: 'DRI', valor: -0.4 },
  cortou: { hab: 'DRI', valor: 0.4 },
  corteDesarmado: { hab: 'DRI', valor: -0.35 },
  cruzou: { hab: 'CRU', valor: 0.35 },
  cruzamentoCortado: { hab: 'CRU', valor: -0.3 },
  ganhouCorrida: { hab: 'VEL', valor: 0.35 },
  perdeuCorrida: { hab: 'VEL', valor: -0.3 },
  segurouCorrida: { hab: 'VEL', valor: 0.35 },
  desarmeNoMeio: { hab: 'MAR', valor: 0.5 },
  superadoNoMeio: { hab: 'MAR', valor: -0.3 },
  desarme: { hab: 'DEF', valor: 0.5 },
  foiDriblado: { hab: 'DEF', valor: -0.3 },
  bloqueio: { hab: 'DEF', valor: 0.5 },
  golSofridoZagueiro: { hab: 'DEF', valor: -0.2 },
  defesa: { hab: 'GOL', valor: 0.28 },
  golSofridoGoleiro: { hab: 'GOL', valor: -0.4 },
  semSofrerGol: { hab: 'GOL', valor: 0.4 },
  penaltiConvertido: { hab: 'FIN', valor: 0.5 },
  penaltiPerdido: { hab: 'FIN', valor: -0.6 },
  penaltiPego: { hab: 'GOL', valor: 1 },
} as const;
export type AcaoOnze = keyof typeof ACOES_ONZE;

/** Pesos da Nota na T4. */
export const PESOS_NOTA_ONZE = {
  base: 6,
  gol: 1.2,
  /** Bônus por gol do 3º em diante, para quem faz muitos gols ficar na frente (ADR-0188). */
  golDoTerceiroEmDiante: 0.5,
  assistencia: 0.8,
  desarme: 0.35,
  defesa: 0.45,
  bloqueio: 0.4,
  drible: 0.3,
  corrida: 0.15,
  cruzamento: 0.25,
  posse: 0.1,
  /** Multiplica desarme e bloqueio do zagueiro (ADR-0189). */
  acaoDoZagueiro: 1.5,
  /** Cartões e pênalti perdido baixam a Nota (ADR-0189). O vermelho já inclui o 2º amarelo. */
  amarelo: -0.3,
  vermelho: -1.5,
  penaltiPerdido: -0.7,
  golSofridoGoleiro: -0.5,
  golSofridoDefesa: -0.2,
  vitoria: 0.5,
  derrota: -0.5,
} as const;

/** Expectativa da Nota por Posição (reta pelo OVR, referência 65), calibrada por `calibrar-onze`. */
export const EXPECTATIVA_ONZE: Readonly<Record<PosicaoT4, { intercepto: number; inclinacao: number }>> = {
  GOL: { intercepto: 0.057, inclinacao: 0.0519 },
  ZAG: { intercepto: 0.274, inclinacao: 0.0391 },
  LAT: { intercepto: 0.244, inclinacao: 0.0506 },
  VOL: { intercepto: 1.601, inclinacao: 0.0439 },
  MEI: { intercepto: 0.585, inclinacao: 0.0562 },
  PON: { intercepto: 0.601, inclinacao: 0.0538 },
  ATA: { intercepto: 1.129, inclinacao: 0.0798 },
};

/**
 * Somado à expectativa pela Formação do Time (ADR-0189): o atacante sozinho do 4-2-3-1 recebe mais
 * bolas que a dupla do 4-4-2, então se espera mais dele. O zagueiro
 * entra com a conta do `acaoDoZagueiro`, para a Nota média dele não subir.
 */
export const EXPECTATIVA_DA_FORMACAO: Readonly<Partial<Record<FormacaoT4, Partial<Record<PosicaoT4, number>>>>> = {
  '4-4-2': { GOL: 0.01, ZAG: 0.88, LAT: -0.27, MEI: 0.62, PON: -0.03, ATA: -0.5 },
  '4-3-3': { GOL: 0.04, ZAG: 0.33, LAT: -0.26, VOL: 0.41, MEI: -0.21, PON: 0.01, ATA: 0.52 },
  '4-2-3-1': { GOL: 0.02, ZAG: 0.33, LAT: -0.28, VOL: -0.77, MEI: 0.05, PON: 0, ATA: 0.72 },
  '4-1-2-1-2': { GOL: 0, ZAG: 0.34, LAT: 0.1, VOL: 0.41, MEI: -0.29, ATA: -0.27 },
  '3-5-2': { GOL: 0.04, ZAG: -0.03, LAT: 0.26, VOL: 0.44, MEI: -0.27, ATA: -0.35 },
  '5-3-2': { GOL: 0.02, ZAG: -0.01, LAT: 0.29, VOL: -0.76, MEI: 0.15, ATA: -0.13 },
  // As da T5 (ADR-0212), acertadas do mesmo jeito.
  '4-4-2 (T5)': { GOL: 0.01, ZAG: 0.88, LAT: -0.27, VOL: -0.77, PON: -0.03, ATA: -0.5 },
  '4-3-3 (2)': { GOL: 0.06, ZAG: 0.9, LAT: -0.27, MEI: 0.21, PON: -0.07, ATA: 0.65 },
  '3-4-3': { GOL: 0.01, ZAG: 0.39, LAT: -0.39, VOL: 0.41, MEI: 0.72, PON: -0.08, ATA: 0.63 },
  '5-4-1': { GOL: -0.01, ZAG: -0.03, LAT: -0.31, VOL: 0.33, PON: -0.03, ATA: 0.83 },
  '4-2-4': { GOL: 0.03, ZAG: 0.37, LAT: -0.29, VOL: 0.61, MEI: 0.17, PON: 0.02, ATA: -0.34 },
};

/**
 * O mesmo ajuste na T5 (ADR-0212): com as Jogadas, cada Formação joga diferente da T4, então a
 * T5 tem a sua tabela, acertada por `scripts/calibrar-formacoes-t5.ts`. A T4 segue com a de cima.
 */
export const EXPECTATIVA_DA_FORMACAO_T5: Readonly<Partial<Record<FormacaoT4, Partial<Record<PosicaoT4, number>>>>> = {
  ...EXPECTATIVA_DA_FORMACAO,
  '4-4-2 (T5)': { GOL: -0.04, ZAG: 0.16, LAT: -0.36, VOL: -0.46, PON: -0.06, ATA: -0.45 },
  '4-3-3': { GOL: 0.05, ZAG: 0.31, LAT: -0.2, VOL: 0.48, MEI: -0.09, PON: 0.02, ATA: 0.56 },
  '3-5-2': { GOL: 0.06, ZAG: -0.14, LAT: 0.34, VOL: 0.55, MEI: -0.19, ATA: -0.33 },
  '4-2-3-1': { GOL: 0.04, ZAG: 0.23, LAT: -0.24, VOL: -0.92, MEI: 0.16, PON: -0.08, ATA: 1.14 },
  '5-3-2': { GOL: -0.03, ZAG: -0.11, LAT: 0.34, VOL: -0.97, MEI: 0.17, ATA: -0.19 },
  '4-1-2-1-2': { GOL: 0.08, ZAG: 0.2, LAT: 0.19, VOL: 0.5, MEI: -0.16, ATA: -0.24 },
  '4-3-3 (2)': { GOL: 0.05, ZAG: 0.84, LAT: -0.22, MEI: 0.49, PON: -0.17, ATA: 0.13 },
  '3-4-3': { GOL: 0.25, ZAG: 0.29, LAT: 0.15, MEI: 0.87, PON: -0.4, ATA: 0.68 },
  '5-4-1': { GOL: 0.06, ZAG: 0.3, LAT: -0.28, MEI: 0.65, PON: -0.27, ATA: 0.3 },
  '4-2-4': { GOL: 0, ZAG: 0.3, LAT: -0.26, VOL: 0.46, MEI: 0.17, PON: -0.04, ATA: -0.3 },
  '4-3-2-1': { GOL: 0.08, ZAG: 0.39, LAT: 0.33, VOL: 0.35, MEI: -0.46, ATA: 1.03 },
  '4-2-1-3': { GOL: 0.18, ZAG: 0.33, LAT: -0.18, VOL: -0.82, MEI: 0.23, PON: 0.09, ATA: 1.13 },
  '3-4-2-1': { GOL: 0.14, ZAG: -0.14, LAT: 0.41, VOL: -0.9, MEI: -0.05, ATA: 0.98 },
  '4-4-1-1': { GOL: 0.23, ZAG: 0.88, LAT: -0.2, MEI: 0.25, PON: -0.11, ATA: 0.77 },
  '4-2-2-2': { GOL: 0.16, ZAG: 0.32, LAT: 0.27, VOL: -0.93, MEI: 0.35, ATA: -0.6 },
  '4-1-4-1': { GOL: 0.11, ZAG: 0.27, LAT: -0.35, VOL: 0.46, MEI: -0.12, PON: -0.08, ATA: 0.62 },
};

/**
 * T5 (ADR-0214): somado à expectativa da Nota pela Formação, para a Nota média de cada Posição na
 * Jogada em passos continuar a da T4. Calibrado por `scripts/calibrar-nota-t5.ts`.
 */
export const AJUSTE_DA_EXPECTATIVA_T5: Readonly<Partial<Record<FormacaoT4, Partial<Record<PosicaoT4, number>>>>> = {
  '4-4-2 (T5)': { GOL: -0.05, ZAG: -0.08, LAT: -0.02, VOL: 0.02, PON: 0.03, ATA: 0.12 },
  '4-3-3': { GOL: -0.09, ZAG: -0.11, LAT: -0.04, VOL: 0.27, MEI: 0.03, PON: 0.16, ATA: -0.04 },
  '3-5-2': { GOL: -0.02, ZAG: -0.09, LAT: -0.02, VOL: 0.14, MEI: -0.02, ATA: -0.11 },
  '4-2-3-1': { GOL: 0.01, ZAG: -0.04, LAT: 0.03, VOL: 0.22, MEI: 0.1, PON: 0.08, ATA: -0.14 },
  '5-3-2': { GOL: -0.02, ZAG: -0.02, LAT: 0.02, VOL: 0.21, MEI: 0.24, ATA: 0.03 },
  '4-1-2-1-2': { GOL: 0.02, ZAG: -0.05, LAT: 0.07, VOL: 0.36, MEI: 0, ATA: -0.03 },
  '4-3-3 (2)': { GOL: -0.06, ZAG: -0.13, LAT: -0.05, MEI: 0.13, PON: -0.05, ATA: -0.18 },
  '3-4-3': { GOL: 0.02, ZAG: -0.05, LAT: -0.03, MEI: 0.20, PON: 0.02, ATA: -0.14 },
  '5-4-1': { GOL: -0.10, ZAG: -0.09, LAT: -0.04, MEI: 0.24, PON: -0.03, ATA: -0.03 },
  '4-2-4': { GOL: -0.07, ZAG: -0.05, LAT: 0.01, VOL: 0.25, MEI: 0.09, PON: 0.1, ATA: -0.1 },
  '4-3-2-1': { GOL: 0.00, ZAG: -0.05, LAT: -0.00, VOL: 0.28, MEI: 0.01, ATA: 0.03 },
  '4-2-1-3': { GOL: -0.07, ZAG: -0.15, LAT: -0.06, VOL: 0.23, MEI: -0.06, PON: 0.03, ATA: -0.22 },
  '3-4-2-1': { GOL: -0.03, ZAG: -0.01, LAT: -0.01, VOL: 0.24, MEI: -0.00, ATA: 0.05 },
  '4-4-1-1': { GOL: -0.04, ZAG: -0.07, LAT: -0.02, MEI: 0.18, PON: 0.01, ATA: -0.03 },
  '4-2-2-2': { GOL: -0.10, ZAG: -0.10, LAT: -0.01, VOL: 0.24, MEI: -0.06, ATA: -0.04 },
  '4-1-4-1': { GOL: -0.06, ZAG: -0.07, LAT: -0.04, VOL: 0.21, MEI: -0.02, PON: 0.07, ATA: -0.04 },
};

/** T5 (ADR-0214): multiplica `escalaDosPontos`, para o ganho por jogo de cada Posição continuar o da T4. */
export const AJUSTE_DO_GANHO_T5: Readonly<Record<PosicaoT4, number>> = { GOL: 1.01, ZAG: 1.08, LAT: 0.99, VOL: 0.86, MEI: 0.71, PON: 0.92, ATA: 0.95 };
