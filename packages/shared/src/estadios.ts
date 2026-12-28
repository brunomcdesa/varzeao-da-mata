/**
 * O Estádio de cada Time (ADR-0231): só visual. Vale nos jogos com mando, os dos pontos corridos;
 * Copa, Mundial, Supercopa e Amistosos são no Campo do Varzeão. Só os 20 Times da T5 têm um: Time
 * guardado que entrar na Liga ganha o seu aqui e nos dois desenhos do renderer.
 */
import type { TimeId } from './index.js';
import { temPontosCorridos } from './pontosCorridos.js';

export const CAMPO_NEUTRO = 'Campo do Varzeão';

export interface Estadio {
  nome: string;
  /** Como se diz que o jogo é lá: "na Pedra da Onça". */
  em: 'no' | 'na' | 'nas';
  /** A Marca do Estádio: o que só existe ali, em uma frase. */
  marca: string;
}

export const ESTADIOS: Readonly<Partial<Record<TimeId, Estadio>>> = {
  CAP: { nome: 'Termas da Capivara', em: 'nas', marca: 'a lagoa de água quente, com a capivara de molho e uma laranja na cabeça' },
  ONC: { nome: 'Pedra da Onça', em: 'na', marca: 'a pedreira onde a onça vigia o jogo deitada' },
  TAT: { nome: 'Buraco do Tatu', em: 'no', marca: 'os montes de terra com as tocas e o casco à mostra' },
  TAM: { nome: 'Cupinzeirão', em: 'no', marca: 'os cupinzeiros altos e a trilha de formigas' },
  PRE: { nome: 'Recanto da Preguiça', em: 'no', marca: 'o galho grande com a preguiça pendurada' },
  SAG: { nome: 'Cipoal do Sagui', em: 'no', marca: 'os cipós com os saguis no balanço' },
  TUC: { nome: 'Arena do Bicão', em: 'na', marca: 'o tucano gigante de bico aberto' },
  ARA: { nome: 'Paredão das Araras', em: 'no', marca: 'o paredão de pedra vermelha com as araras nos ninhos' },
  JAC: { nome: 'Lagoa do Jacaré', em: 'na', marca: 'a lagoa com o jacaré de olho para fora e as vitórias-régias' },
  SUC: { nome: 'Nó da Sucuri', em: 'no', marca: 'a sucuri enrolada no tronco' },
  LOB: { nome: 'Colina do Guará', em: 'na', marca: 'a colina de capim dourado com o lobo-guará no alto' },
  LEA: { nome: 'Trono do Leão', em: 'no', marca: 'o trono de pedra com o leão coroado' },
  BOT: { nome: 'Porto do Boto', em: 'no', marca: 'o trapiche com o boto saltando e o chapéu branco' },
  TAR: { nome: 'Praia do Casco', em: 'na', marca: 'a praia de rio com o casco gigante e os ovos na areia' },
  COR: { nome: 'Mirante da Coruja', em: 'no', marca: 'a torre de vigia com os olhos acesos' },
  BES: { nome: 'Tronco Blindado', em: 'no', marca: 'o tronco caído com o besouro de carapaça metálica' },
  GAT: { nome: 'Beco do Gato Preto', em: 'no', marca: 'o muro de tijolo com o gato de olho aceso' },
  RAT: { nome: 'Queijão do Rato', em: 'no', marca: 'o queijo gigante cheio de buracos' },
  ESC: { nome: 'Areal do Escorpião', em: 'no', marca: 'a areia com os cactos e o ferrão levantado' },
  ARN: { nome: 'Teia da Aranha', em: 'na', marca: 'a teia esticada entre os troncos, com a aranha no meio' },
};

export const TIMES_DOS_ESTADIOS = Object.keys(ESTADIOS) as TimeId[];

/** O Estádio da Partida: o do mandante, só nos pontos corridos (T5 em diante). null = Campo do Varzeão. */
export function estadioDaPartida(p: { temporada: number; fase: 'LIGA' | 'MATA_MATA'; mandante: TimeId; amistoso?: boolean; copa?: string | null }): TimeId | null {
  return temPontosCorridos(p.temporada) && p.fase === 'LIGA' && !p.amistoso && !p.copa && ESTADIOS[p.mandante] ? p.mandante : null;
}
