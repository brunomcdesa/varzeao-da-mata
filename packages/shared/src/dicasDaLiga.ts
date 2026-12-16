/**
 * Boas-vindas guiadas e Dicas da Liga (ADR-0192), a partir da T5 com a Conta da Liga (ADR-0190).
 * Na primeira entrada, quem ainda não mexeu no boneco passa pelos passos (boneco, camisa,
 * apelido, confira); depois, e para quem já personalizou, aparecem as Dicas. A caixinha de Dicas
 * fica para reler e ganha dicas novas a cada Temporada (`desde` = a Temporada em que a dica entrou).
 */
import { contaDaLiga } from './conta.js';

export interface DicaDaLiga {
  id: string;
  titulo: string;
  texto: string;
  /** Temporada em que a dica entrou: nela, aparece como NOVA. */
  desde: number;
}

export const DICAS_DA_LIGA: readonly DicaDaLiga[] = [
  { id: 'pontos-corridos', titulo: 'Liga em pontos corridos', texto: 'Na T5 não tem Semifinal nem Final da Liga: são 18 Rodadas em turno e returno, e quem somar mais pontos é campeão.', desde: 5 },
  { id: 'seguir-no-replay', titulo: 'Siga o seu Jogador no Replay', texto: 'No Ao Vivo e no Replay, escolha a sua camisa para a câmera acompanhar você e leia a legenda de cada lance.', desde: 5 },
  { id: 'conta', titulo: 'Sua Conta da Liga', texto: 'Entre com a mesma conta em qualquer celular, no App ou no navegador, e o seu Jogador vem junto. Dá para ter mais de um @ na mesma conta.', desde: 5 },
  { id: 'ovr', titulo: 'Como o OVR sobe', texto: 'Suas ações na Partida mexem nas Habilidades. O Treino do dia também ajuda: até 1 ponto por Rodada.', desde: 4 },
  { id: 'capitao-tecnico', titulo: 'Capitão e Técnico', texto: 'O Técnico escolhe Formação e Postura. Sem Técnico, o Capitão cuida do Time.', desde: 4 },
  { id: 'moedas', titulo: 'Moedas e Loja', texto: 'Você ganha Salário por Rodada e prêmios por gol, assistência e Seleção. Moedas só compram visual.', desde: 4 },
  { id: 'apoio', titulo: 'Apoie a Liga', texto: 'Um Pix de qualquer valor ajuda a Liga e dá o Selo de Apoiador.', desde: 4 },
];

/** As Dicas que valem na Temporada, com as novas primeiro. */
export function dicasDaTemporada(temporada: number): DicaDaLiga[] {
  return DICAS_DA_LIGA.filter((d) => d.desde <= temporada).sort((a, b) => Number(b.desde === temporada) - Number(a.desde === temporada));
}

export const dicaNova = (d: DicaDaLiga, temporada: number): boolean => d.desde === temporada;

/** Se a Temporada traz Dica nova (e a caixinha já existe): é quando sai o Aviso no App. */
export const temDicaNova = (temporada: number): boolean => contaDaLiga(temporada) && DICAS_DA_LIGA.some((d) => d.desde === temporada);

/** Quem ainda não mexeu no boneco, na camisa nem no apelido passa pelos passos; os outros vão direto às Dicas. */
export function precisaDosPassos(j: { visual?: unknown; numero?: number | null; apelido?: string | null }): boolean {
  return !j.visual && !j.numero && !j.apelido;
}
