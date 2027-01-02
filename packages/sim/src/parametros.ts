import type { Posicao } from '@liga/shared';
/**
 * Botões de calibração do motor. Mudar qualquer valor muda resultados de seeds
 * antigas, então exige subir VERSAO_SIM (ADR-0002).
 */
/** Temporada 2. A Temporada 1 usa VERSAO_SIM_T1 (abaixo). */
/**
 * 20: ações principais protegem o OVR (ADR-0105; a 19 é a da T3). 18: segundo Clássico de cada Time da A de 16
 * (ADR-0066), que muda quais Partidas valem o dobro.
 */
export const VERSAO_SIM = 20;

export const PARAMETROS = {
  /** Lances de ataque de referência: a média das retas de EXPECTATIVA da Nota (ADR-0004). */
  lances: 20,
  /**
   * Ritmo (VERSAO_SIM 5, ADR-0016): os lances de ataque variam por Partida, numa curva em sino
   * entre `ritmoMinimo` e `ritmoMaximo`. Jogo travado tem poucos, jogo aberto tem muitos; cada
   * Duelo continua decidido pelas Habilidades.
   */
  ritmoMinimo: 6,
  ritmoMaximo: 34,
  /** Quantos pontos de Habilidade de diferença equivalem a "1 unidade" na curva logística. */
  escalaDuelo: 12,
  /** Peso da Habilidade contra a sorte em cada Duelo (0 = moeda). ADR-0033: 0,35 (era 0,20). */
  forcaHabilidade: 0.35,
  /**
   * Trava de goleada (ADR-0033): o Time que ataca com `travaDesde` gols de vantagem ou mais tira
   * o pé. Cada gol de vantagem a partir daí tira `travaPasso` da base da criação, do drible e do
   * chute marcado. Bola parada não muda.
   */
  travaDesde: 2,
  travaPasso: 0.06,
  /** Resenha (ADR-0034): ganhos de Habilidade de quem comentou no Reels do último jogo do Time. */
  multiplicadorResenha: 1.5,
  /** Chance de um meia (em vez de atacante) finalizar a jogada. */
  chanceMeiaFinaliza: 0.3,
  /** Base da posse: o meia com a bola (Passe) contra o meia rival (Defesa). */
  basePosse: 0.5,
  /** Duelo de Posse na saída de bola depois do gol: quem sofreu tem a bola e a vantagem (ADR-0045). */
  basePosseNaSaida: 0.8,
  /** Marcação dupla (ADR-0045): chance de o 1º zagueiro dobrar no finalizador. */
  chanceMarcacaoDupla: 0.25,
  /** Quanto a dobra tira da chance do finalizador no duelo com a zaga. */
  penalidadeMarcacaoDupla: 0.15,
  /** Duelo do passe (Passe × Defesa) para achar o companheiro livre na dobra. */
  baseSaidaDaDobra: 0.35,
  /** Base da criação: meia (Passe) contra o 1º zagueiro (Defesa). */
  baseCriacao: 0.52,
  /** Base do drible: finalizador (Drible) contra o marcador (Defesa). */
  baseDrible: 0.6,
  /** Base do chute marcado: finalizador (Finalização) contra o marcador (Defesa) que tenta bloquear. */
  baseChuteMarcado: 0.72,
  /** Quanto a diferença Drible − Finalização puxa a escolha entre driblar e chutar marcado. */
  escalaEscolha: 20,
  /** Base do chute contra o goleiro depois de driblar (livre) e depois de chutar marcado. */
  baseChuteLivre: 0.62,
  baseChuteApertado: 0.5,
  /** Chance de a bola que passou do goleiro ir pra fora: 38% com Finalização 50, 25% com 90. */
  foraMaximo: 0.38,
  foraMinimo: 0.25,
  /** Chance de converter um pênalti quando cobrador (Finalização) e goleiro (Goleiro) se igualam. */
  penaltiBase: 0.75,
  /** Quanto a vantagem no Duelo cobrador × goleiro desloca a chance de gol no pênalti. */
  pesoPenalti: 0.5,
  /** Pênalti perdido: chance de ter sido defesa (o resto vai pra fora). */
  penaltiDefendido: 0.65,
  /** Chance de uma defesa ou bloqueio virar escanteio (lance extra). */
  chanceEscanteio: 0.45,
  /** Escanteio: chance de quem cabeceia ser um zagueiro que subiu (senão, um atacante). */
  chanceZagueiroCabeceia: 0.25,
  /** Escanteio: cruzamento do cobrador (Passe) contra o zagueiro (Defesa) que tenta afastar. */
  baseCruzamento: 0.55,
  /** Escanteio: cabeceio (Finalização) contra o goleiro (Goleiro). */
  baseCabeceio: 0.48,
  /** Chance de um lance começar com lateral (só o desenho). */
  chanceLateral: 0.35,
  /**
   * Contra-ataque: quando um time perde a bola (desarme ou defesa do goleiro) e o próximo ataque
   * é do rival, chance de ser contra-ataque com 3 adiantados; cada adiantado a mais soma.
   */
  chanceContraAtaque: 0.35,
  chanceContraPorAdiantado: 0.1,
  /** Recomposição: 1º zagueiro (Defesa) contra o criador (Drible); cada adiantado a mais pesa. */
  baseRecomposicao: 0.62,
  recomposicaoPorAdiantado: 0.1,
  /** Com tantos adiantados (escanteio), sem recompor o marcador também fica para trás. */
  adiantadosSemMarcador: 5,
} as const;

/**
 * Regras da Temporada 2 (VERSAO_SIM 20 com as ações principais que protegem, ADR-0105; 18 com o segundo Clássico, ADR-0066; 17 com a Substituição, ADR-0061; 16 com o Ganho maior, ADR-0056; 15 com os pontos por ação da T2, ADR-0055; 14 com o Bônus da Temporada 1, ADR-0047; 13 com o ritmo do ADR-0045; 11 com a Formação, ADR-0044; 10
 * antes dela; 8 antes do ADR-0033). Só valem com `entrada.t2`; sem elas, a Partida sai com as
 * regras da Temporada 1 (VERSAO_SIM_T1, a 12; era a 9). A 12/13 trouxe a saída de bola de quem
 * sofreu o gol, os lances até o 90' e a marcação dupla (ADR-0045).
 */
export const VERSAO_SIM_T1 = 12;

/**
 * Temporada 3 (ADRs 0091 e 0094): Trave, Rebote, Chute de longe, Pressão final, Acréscimos,
 * Perfil do Juiz, Gol de placa e Batedores. Só com `entrada.t3`; a T2 segue na VERSAO_SIM.
 * 21 com as ações principais que protegem o OVR (ADR-0105); 19 antes. 22 com o Capitão em campo:
 * cobradores de escanteio, pênalti do primeiro Batedor e Marcação individual (ADR-0112).
 * 24 com o bônus tático do Técnico (ADR-0158).
 */
export const VERSAO_SIM_T3 = 24;

/**
 * Temporada 4 (ADR-0161): Partida longa. Só com `entrada.t4` (junto com `t3`).
 * 25 com o OVR pesando as 8 Habilidades (ADR-0173). 27 com o bônus de muitos gols na Nota
 * (ADR-0188). 28 com cartão e pênalti perdido na Nota, esperado pela
 * Formação e desarme do zagueiro valendo mais (ADR-0189). 30 com o Bônus tático (faltava no motor
 * do onze), a Postura mexendo na posse e nos contra-ataques e o Ritmo mínimo maior (ADR-0191).
 * 32 com o Ritmo pela Postura, pela Formação e pelo Clássico (ADR-0193). 34 com mais peso da
 * Habilidade no onze (ADR-0200). 36 com o goleiro ganhando menos Habilidade por jogo (ADR-0205). 38 com a Pressão sem a bola, da T5 (ADR-0208).
 * 40 conhece as Formações e as Jogadas da T5 (ADR-0212); o jogo da T4 não muda.
 */
export const VERSAO_SIM_T4 = 40;

/**
 * Temporada 5 (ADR-0187): o jogo da T4 com o ganho de Habilidade menor na Liga de pontos corridos.
 * Tem tudo da 40 (par = T4, ímpar = T5); da 37 em diante, toda Partida da T5 vem sem o Ganho maior
 * da T2 (ADR-0207); da 43 em diante, as Formações e as Jogadas da T5 (ADR-0212); da 47 em diante,
 * a Jogada em passos (ADR-0214) em toda Partida de onze da T5 (`t5`). A 26, a 29 e a 31 nunca foram
 * usadas; a 35 e a 41 eram versões da Jogada em passos que não chegaram a jogar. 51 com o Rebote no
 * onze (ADR-0225). 55 com as 15 Formações e as vagas flexíveis (ADR-0238).
 */
export const VERSAO_SIM_T5 = 55;

/**
 * Temporada 6 (ADR-0210): Intervalo com mudança de Postura e Prorrogação. Só com `intervalo`.
 * Ímpar, como a T5, para manter o movimento de quem está fora do lance (ADR-0202). 45 com as
 * Jogadas da T5 (ADR-0212). 49 com a Jogada em passos (ADR-0214). 53 com o Rebote no onze (ADR-0225).
 * 57 com as 15 Formações e as vagas flexíveis (ADR-0238).
 */
export const VERSAO_SIM_T6 = 57;

/** Prorrogação (T6, ADR-0210): dois tempos de 15 minutos; a Pressão final só no fim do segundo. */
export const PRORROGACAO = { minutosPorTempo: 15, pressaoDesde: 110 } as const;

/**
 * Partida longa (T4, ADR-0161): o Ao Vivo vai de 5 para 8 min e a Partida ganha lances de ataque
 * na mesma proporção. Para a média de gols ficar perto de 4, a criação fica mais difícil (os
 * lances a mais viram desarme, bloqueio, defesa ou chute pra fora, decididos pelas Habilidades).
 * A chance de falta por lance cai, para as faltas e os cartões por jogo ficarem iguais (os
 * escanteios por jogo já ficam iguais sem ajuste). A Nota e a evolução por jogo são normalizadas.
 * Calibrado por `scripts/calibrar-t4.ts`.
 */
export const PARAMETROS_T4 = {
  /** Lances de ataque: o Ritmo da T3 vezes 8/5. */
  fatorLances: 1.6,
  /** Somado à base da criação (meia × zagueiro) em todo lance. */
  ajusteCriacao: -0.21,
  /** Multiplica a chance de falta por lance. */
  fatorFalta: 0.5,
  /** Na Nota, cada desarme vale esta fração (a criação mais difícil dá mais desarmes ao zagueiro). */
  pesoDoDesarmeNaNota: 0.5,
  /** Multiplica o ganho de Habilidade da Partida, pela Posição em campo (ganho por jogo igual ao da T3; goleiro 0,6, ADR-0205). */
  escalaDoGanho: { GOL: 0.6, ZAG: 0.28, MEI: 1.33, ATA: 0.98 } as Readonly<Record<Posicao, number>>,
} as const;

export const PARAMETROS_T2 = {
  /**
   * Substituição (ADR-0061, VERSAO_SIM 17): no intervalo, sai quem tem Nota parcial abaixo deste
   * valor, até `trocasPorTime`, piores primeiro. Só com reservas no Banco.
   */
  notaParaSair: 5,
  trocasPorTime: 2,
  /**
   * Postura (ADR-0020): o que soma à chance de quem ataca, pela Postura de quem ataca e de quem
   * defende. Ofensiva ataca melhor e defende pior; Defensiva, o contrário. Não dá vantagem de
   * graça: muda o tamanho do placar e a chance de surpresa.
   */
  posturaAtaque: { OFENSIVA: 0.03, EQUILIBRADA: 0, DEFENSIVA: -0.03 },
  posturaDefesa: { OFENSIVA: 0.04, EQUILIBRADA: 0, DEFENSIVA: -0.03 },
  /** Postura puxa o Ritmo: lances a mais (ou a menos) por Time. */
  posturaRitmo: { OFENSIVA: 1, EQUILIBRADA: 0, DEFENSIVA: -1 },
  /** Faltas (ADR-0024): chance de um desarme ser falta, na criação e no drible. */
  chanceFaltaNaCriacao: 0.17,
  chanceFaltaNoDrible: 0.24,
  /** Onde: falta na criação é na entrada da área com esta chance (senão, longe). */
  criacaoNaEntrada: 0.4,
  /** Falta no drible: dentro da área (pênalti) com esta chance (senão, na entrada). */
  dribleNaArea: 0.4,
  /** Cartões (ADR-0021): amarelo numa falta comum e no pênalti; vermelho no pênalti do último homem. */
  chanceAmarelo: 0.25,
  chanceAmareloNoPenalti: 0.35,
  chanceVermelhoNoPenalti: 0.12,
  /** Chute direto: Finalização do cobrador contra a Defesa da barreira, depois contra o goleiro. */
  baseBarreira: 0.55,
  baseFaltaDireta: 0.25,
  /** Jogada ensaiada: cruzamento para cabeçada (como o escanteio) ou toque curto para chute de longe. */
  chanceCruzada: 0.55,
  baseCruzamentoFalta: 0.45,
  baseCabeceioFalta: 0.42,
  baseChuteDeLonge: 0.2,
  /** Canto (ADR-0023): o pênalti fica mais difícil se o goleiro acerta o canto, mais fácil se erra. */
  cantoAcertado: 0.62,
  cantoErrado: 1.19,
  /** Pênalti perdido: chance de ter sido defesa quando o goleiro acertou ou errou o canto. */
  defendidoNoCanto: 0.85,
  defendidoForaDoCanto: 0.25,
  /** Treino (ADR-0023): ganhos na Habilidade de foco. */
  multiplicadorTreino: 1.5,
  /**
   * Bônus da Temporada 1 (ADR-0047, VERSAO_SIM 14): ganhos de todas as Habilidades nas primeiras
   * Rodadas da T2 para quem tem o Selo da Temporada 1. Soma com a Resenha (1,5 e 1,5 viram 2); o
   * teto por Partida continua o mesmo.
   */
  multiplicadorBonusT1: 1.5,
  /**
   * Ganho maior (ADR-0056): os ganhos de Habilidade de todo Jogador na T2. As perdas não mudam.
   * Soma com a Resenha e o Bônus da T1 (cada um soma o que passa de 1); o teto por Partida fica.
   */
  multiplicadorGanho: 1.5,
  /** Ganho maior (ADR-0056): na T2 o ganho só começa a encolher a partir de 70 (na T1, 62). */
  referenciaGanho: 70,
  /**
   * Formação (ADR-0044): o custo de cada desenho, do mesmo jeito que a Postura (soma à chance de
   * quem ataca). O 2-3-1 expõe a defesa; o 3-2-1 perde força no ataque; o 3-1-2 perde a posse.
   */
  formacaoAtaque: { '2-2-2': 0, '2-3-1': 0, '3-2-1': -0.05, '3-1-2': 0 },
  formacaoDefesa: { '2-2-2': 0, '2-3-1': 0.04, '3-2-1': 0, '3-1-2': 0 },
  /** Soma à chance do meia com a bola na posse, pela Formação de cada lado (o rival entra com sinal trocado). */
  formacaoPosse: { '2-2-2': 0, '2-3-1': 0.02, '3-2-1': 0, '3-1-2': -0.01 },
  /** Postura + Formação somam, mas cada lado (ataque e defesa) fica entre −limite e +limite. */
  limiteTatico: 0.06,
  /** Tabela (2-3-1): chance de o criador tabelar com outro meia, e quanto a tabela soma à criação. */
  chanceTabela: 0.35,
  bonusTabela: 0.07,
  /** 2-3-1: com três meias, um deles aparece mais para chutar de fora. */
  meiaFinalizaNoTresMeias: 0.1,
  /** Cobertura (3-2-1): chance de o 3º zagueiro chegar depois do drible, e a base do Duelo (Drible × Defesa). */
  chanceCobertura: 0.7,
  baseCobertura: 0.55,
  /**
   * Ligação direta (3-1-2): chance de um zagueiro lançar direto (fora do contra-ataque), a base do
   * lançamento (Passe × Defesa do 1º zagueiro rival) e quanto o 2 contra 1 soma contra o marcador.
   */
  chanceLigacao: 0.35,
  baseLigacao: 0.62,
  bonusLigacao: 0.12,
} as const;

/**
 * Especialização (ADR-0023): quanto cada uma soma à chance de quem ataca em cada Duelo.
 * Positivo ajuda o ataque; para quem defende, o sinal já está do ponto de vista do ataque.
 */
export const ESPECIALIZACAO = {
  // ATA
  ARTILHEIRO: { escolhaDrible: -0.15, drible: -0.04, chuteMarcado: 0.04, finalizacao: 0.03 },
  DRIBLADOR: { escolhaDrible: 0.15, drible: 0.05, chuteMarcado: -0.04 },
  OPORTUNISTA: { pesoFinalizador: 1.8, finalizacao: -0.02, fora: 0.04 },
  // MEI (com a bola: posse e criação; sem a bola: defesa da posse)
  ARMADOR: { criacao: 0.05, defesaPosse: 0.04 },
  VOLANTE: { criacao: -0.04, defesaPosse: -0.05 },
  MEIA_ATACANTE: { criacao: -0.02, chanceMeiaFinaliza: 0.2 },
  // ZAG (do ponto de vista do ataque)
  XERIFE: { contraDrible: -0.05, contraChuteMarcado: 0.04 },
  BLOQUEADOR: { contraDrible: 0.04, contraChuteMarcado: -0.05 },
  ANTECIPACAO: { contraCriacao: -0.05, contraDrible: 0.03, contraChuteMarcado: 0.03 },
  // GOL (do ponto de vista do ataque)
  PAREDAO: { contraChuteApertado: -0.05, contraChuteLivre: 0.04 },
  GATO: { contraChuteApertado: 0.04, contraChuteLivre: -0.05 },
  PEGADOR_DE_PENALTI: { contraPenalti: -0.08, contraChuteApertado: 0.02, contraChuteLivre: 0.02 },
  // T4 (ADR-0160): os efeitos entram com os lances do Lado, do Lançamento e da Posse.
  ALA: {},
  LATERAL_FIXO: {},
  CONSTRUTOR: {},
  CABECA_DE_AREA: {},
  VOLANTE_PASSADOR: {},
  CARREGADOR: {},
  PONTA_DRIBLADOR: {},
  CRUZADOR: {},
  PONTA_ARTILHEIRO: {},
} as const;

/** Pesos que convertem ações em pontos de Nota da Partida. */
export const PESOS_NOTA = {
  base: 6,
  gol: 1.2,
  assistencia: 0.8,
  desarme: 0.35,
  defesa: 0.45,
  bloqueio: 0.4,
  drible: 0.3,
  golSofridoGoleiro: -0.5,
  golSofridoZagueiro: -0.2,
  vitoria: 0.5,
  derrota: -0.5,
} as const;

/**
 * Temporada 3 (ADR-0094), calibrado por `scripts/calibrar-t3.ts` para a média de gols e de
 * Goleadas ficar perto da T2.
 */
export const PARAMETROS_T3 = {
  /** Amistoso (ADR-0129, VERSAO_SIM_T3 23): fração do ganho das Habilidades que fica. */
  escalaDoGanhoNoAmistoso: 0.5,
  /**
   * Marcação individual (ADR-0112): chance de o marcador ser quem duela com o alvo (quando ele
   * está em campo na mesma linha), a vantagem dele nesses duelos e quanto mais falta ele faz.
   */
  marcacaoChance: 0.7,
  marcacaoBonus: 0.15,
  marcacaoFalta: 1.6,
  /** Trave: parte dos chutes que vão para fora bate no poste (só o desenho e a fala; não muda o placar). */
  chanceTrave: 0.2,
  /** Rebote: chance de a defesa do goleiro (em jogada) soltar a bola. */
  chanceRebote: 0.28,
  /** Rebote: atacante (Finalização) contra zagueiro (Defesa) na sobra, e o chute de quem ganhou. */
  baseDisputaRebote: 0.42,
  baseChuteRebote: 0.42,
  /**
   * Chute de longe: chance de quem criou arriscar em vez de seguir a jogada, mais a Postura e a
   * Finalização (por ponto acima de 60), entre os limites. Parte dos chutes é de um zagueiro.
   */
  chanceChuteDeLonge: 0.1,
  chuteDeLongePorPonto: 0.003,
  chuteDeLongeMinimo: 0.03,
  chuteDeLongeMaximo: 0.22,
  chuteDeLongePostura: { OFENSIVA: 0.04, EQUILIBRADA: 0, DEFENSIVA: -0.03 },
  /**
   * Bônus tático (ADR-0158, VERSAO_SIM_T3 24): ciclo de Posturas Ofensiva > Equilibrada >
   * Defensiva > Ofensiva. O Time com Técnico que decidiu a Postura e escolheu a que vence a do
   * rival soma isto à chance dele em todo duelo (ataque e defesa). Sem Técnico, nunca soma.
   */
  bonusTatico: 0.02,
  posturaVence: { OFENSIVA: 'EQUILIBRADA', EQUILIBRADA: 'DEFENSIVA', DEFENSIVA: 'OFENSIVA' } as const,
  chanceZagueiroArrisca: 0.15,
  /** Chute de longe contra o goleiro, e quanto a mais vai para fora. */
  baseChuteDeLonge: 0.27,
  foraNoChuteDeLonge: 0.1,
  /** Gol de placa: Chute de longe que entrou com chance de passar do goleiro até este valor. */
  placaAte: 0.24,
  /** Gol de placa: parte dos gols de quem driblou a marcação dupla. */
  placaNaDobra: 0.35,
  /** Pressão final: a partir deste minuto, quem perde por 1 ou 2 (ou empata no Mata-mata) se lança. */
  pressaoDesde: 75,
  pressaoDeficitMaximo: 2,
  /** Soma à posse de quem pressiona (metade na Postura Defensiva) e ao ataque dele. */
  pressaoPosse: 0.12,
  pressaoAtaque: 0.03,
  /** Contra-ataque contra quem pressiona: chance a mais e um adiantado a mais. */
  pressaoContra: 0.12,
  /** Acréscimos: de 1 a 4 minutos; um lance do Ritmo a cada 2 minutos (arredondado) passa para eles. */
  acrescimosMaximo: 4,
  /** Perfil do Juiz: multiplica a chance de Falta e a de Cartão. */
  juizFalta: { RIGOROSO: 1.3, NORMAL: 1, DEIXA_JOGAR: 0.7 },
  juizCartao: { RIGOROSO: 1.45, NORMAL: 1, DEIXA_JOGAR: 0.55 },
} as const;
