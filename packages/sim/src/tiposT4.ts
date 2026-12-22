/**
 * Tipos da simulação com onze em campo (T4, ADR-0160). Ficam ao lado dos de 7 em campo: até a
 * T3 nada daqui vale. O Lance é o mesmo da T3, com os campos das rotas novas.
 */
import type { Canto, Especializacao, EspecializacaoNovaT4, FormacaoT4, HabilidadeT4, HabilidadesT4, JogadaT5, PerfilDoJuiz, PosicaoT4, Postura, Pressao, TimeId } from '@liga/shared';
import type { Cobranca, Fase, Lado, Lance, SlotRef } from './tipos.js';

export interface JogadorT4 {
  jogadorId: string | null;
  /** A vaga na Formação (titulares) ou a Posição de inscrição (Banco). */
  posicao: PosicaoT4;
  ovr: number;
  habilidades: HabilidadesT4;
  especializacao?: Especializacao | EspecializacaoNovaT4;
  /** Fora de posição: a Posição de inscrição (`posicao` é a vaga). */
  posicaoDeOrigem?: PosicaoT4;
  canto?: Canto;
  /** Resenha (ADR-0034): ganhos maiores. */
  resenha?: boolean;
}

export interface EscalacaoT4 {
  time: TimeId;
  /** Os 11 titulares, na ordem das vagas da Formação (posicoesDaFormacaoT4). */
  jogadores: JogadorT4[];
  /** Reservas, na ordem da fila. */
  banco?: JogadorT4[];
}

export interface EntradaPartidaT4 {
  mandante: EscalacaoT4;
  visitante: EscalacaoT4;
  seed: number;
  fase: Fase;
  formacao: Record<Lado, FormacaoT4>;
  postura: Record<Lado, Postura>;
  /** Pressão sem a bola (T5, ADR-0208). Sem ela, vale Normal e nada muda. */
  pressao?: Partial<Record<Lado, Pressao>>;
  juiz: PerfilDoJuiz;
  /** Lados cujo Técnico decidiu a Postura até o Corte (ADR-0158): só eles podem ganhar o Bônus tático. */
  tecnicoDecidiu?: { mandante?: true; visitante?: true };
  /** Amistoso (ADR-0129): metade do ganho; o Clássico não dobra. */
  amistoso?: boolean;
  /** Pontos corridos (T5, ADR-0187): multiplica o ganho de Habilidade (0,5 nas Partidas da Liga). */
  escalaDoGanho?: number;
  /** Regras da T5 em qualquer Partida dela (Liga, Copa, Supercopa): as Jogadas das Formações (ADR-0212). */
  regrasT5?: true;
  /** T5 (ADR-0207): sem o Ganho maior da T2 (os ganhos valem 1 vez; o ganho ainda encolhe a partir de 70). */
  semGanhoMaior?: true;
  /** T6 (ADR-0210): a Postura muda no Intervalo pelo placar e o Mata-mata empatado vai à Prorrogação. */
  intervalo?: true;
  /** T5 (ADR-0214): jogada em passos, em toda Partida de onze da Temporada (Liga, Copa e Amistoso). */
  t5?: true;
}

/**
 * Um passo da construção da jogada (T5, ADR-0214): quem está com a bola escolhe tocar, conduzir ou
 * driblar, contra o marcador mais perto. `ok` = deu certo (a jogada segue); senão o lance acaba ali.
 */
export interface PassoT5 {
  tipo: 'TOQUE' | 'CONDUCAO' | 'DRIBLE';
  de: SlotRef;
  /** Toque: quem recebeu (ou para quem ia, se foi cortado). */
  para?: SlotRef;
  marcador: SlotRef;
  ok: boolean;
}

export type RotaT4 = 'MEIO' | 'LADO' | 'LANCAMENTO';

export interface LanceT4 extends Lance {
  /** T5 (ADR-0214): os passos da construção, em ordem, antes da rota (ou até a bola ser perdida). */
  passos?: PassoT5[];
  /** Por onde a jogada nasceu (ADR-0160). Bola parada e Rebote não têm rota. */
  rota?: RotaT4;
  /** Lado e Lançamento: a corrida na Velocidade (`corredor` × `marcador`). */
  corrida?: { corredor: SlotRef; marcador: SlotRef; venceu: boolean };
  /** Lado: de que lado do campo (de quem ataca). */
  flanco?: 'ESQUERDA' | 'DIREITA';
  /** Lado: cruzou para a área (o `finalizador` cabeceou) ou cortou para dentro. */
  cruzamento?: true;
  corte?: true;
  /** Lançamento: quem lançou (é o `criador`). */
  lancamento?: true;
  /** Meio: o volante que marcou o criador (`defensor` quando desarmou). */
  volante?: SlotRef;
  /** A Jogada da Formação que decidiu o lance (T5, ADR-0212), e o lado que a fez (a Cobertura e a Blitz são de quem defende). */
  jogada?: { tipo: JogadaT5; lado: Lado };
}

export interface DesempenhoT4 {
  slot: SlotRef;
  jogadorId: string | null;
  posicao: PosicaoT4;
  gols: number;
  assistencias: number;
  desarmes: number;
  defesas: number;
  golsSofridos: number;
  bloqueios: number;
  dribles: number;
  corridas: number;
  cruzamentos: number;
  possesGanhas: number;
  nota: number;
  ovrAntes: number;
  deltaOvr: number;
  ovrDepois: number;
  habilidadesAntes: HabilidadesT4;
  habilidadesDepois: HabilidadesT4;
  deltaHabilidades: Record<HabilidadeT4, number>;
  substituicao?: 'SAIU' | 'ENTROU';
  posicaoDeOrigem?: PosicaoT4;
  faltas: number;
  amarelos: number;
  expulso?: boolean;
}

export interface SubstituicaoT4 {
  lado: Lado;
  /** Lugar em campo (índice da vaga). */
  lugar: number;
  /** Índice do reserva no Banco. */
  banco: number;
  saiu: string | null;
  entrou: string | null;
  notaNaJanela: number;
  /** O primeiro lance (índice em `lances`) com o reserva em campo. */
  antesDoLance: number;
  minuto: number;
  /** INTERVALO, 60 ou 75. */
  janela: 'INTERVALO' | 60 | 75;
  foraDePosicao?: true;
}

export interface ResultadoPartidaT4 {
  versaoSim: number;
  seed: number;
  times: Record<Lado, TimeId>;
  classico: boolean;
  gols: Record<Lado, number>;
  penaltis?: { placar: Record<Lado, number>; cobrancas: Cobranca[] };
  vencedor: Lado | null;
  lances: LanceT4[];
  desempenhos: DesempenhoT4[];
  decisivo: SlotRef | null;
  decisivoJogadorId: string | null;
  postura: Record<Lado, Postura>;
  formacao: Record<Lado, FormacaoT4>;
  ritmo: number;
  substituicoes: SubstituicaoT4[];
  juiz: PerfilDoJuiz;
  acrescimos: number;
  longa: true;
  onze: true;
  /** T6 (ADR-0210): o jogo para no Intervalo e os Times trocam de lado. */
  intervalo?: true;
  /** T6: a Postura de cada Time no 2º tempo (`postura` é a do Corte). */
  posturaNoSegundoTempo?: Record<Lado, Postura>;
  /** T6: houve Prorrogação; os gols dos 90 minutos (`gols` já soma os da Prorrogação). */
  prorrogacao?: { tempoNormal: Record<Lado, number> };
}
