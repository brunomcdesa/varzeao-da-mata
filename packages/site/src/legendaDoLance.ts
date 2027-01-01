/**
 * Legenda do lance: uma frase curta do que está na tela agora, para acompanhar sem som.
 * Só fala do que já aconteceu ou está acontecendo: o desfecho entra quando a jogada se resolve,
 * nunca antes. Sai do tempo de jogo, então é igual no Ao Vivo, no Replay e depois de pular.
 */
import { VELOCIDADE_AO_VIVO, lugarDoSeguido, type Timeline } from '@liga/renderer';
import { FALA_DO_TIME } from '@liga/shared';
import type { Lado, Lance, PassoT5, SlotRef } from '@liga/sim';
import { textoDoLance } from './textoDoLance.js';

type Nomes = Record<Lado, (string | null)[]>;
export interface LegendaDoLance {
  lado: Lado | null;
  texto: string;
  /** TOQUE entre os lances, JOGADA em andamento, GOL DESFECHO depois que se resolve ou PENALTIS na disputa. */
  tipo: 'TOQUE' | 'JOGADA' | 'GOL' | 'DESFECHO' | 'PENALTIS';
}

/** De quanto em quanto tempo a frase do toque de bola pode trocar (s de jogo). */
const PASSO_DO_TOQUE = 2 * VELOCIDADE_AO_VIVO;
/** Quanto o desfecho fica na tela (s de jogo), mesmo que a bola já ande de novo. */
const DESFECHO_NA_TELA = 4 * VELOCIDADE_AO_VIVO;

export function legendaDoLance(tl: Timeline, t: number, nomes: Nomes): LegendaDoLance {
  const r = tl.resultado;
  const quem = (s: SlotRef | undefined, em = t) => (s ? (nomes[s.lado][tl.ocupanteEm(s, em)] ?? 'Jogador da Base') : '');
  if (t > tl.duracaoDoJogo) {
    // O placar da disputa até agora: só as cobranças que já se resolveram.
    const pen = tl.estado(t).penaltis;
    const time = (l: Lado) => FALA_DO_TIME[r.times[l]].curto;
    return { lado: null, texto: pen ? `Pênaltis: ${time('mandante')} ${pen.placar.mandante} × ${pen.placar.visitante} ${time('visitante')}` : 'Disputa de pênaltis', tipo: 'PENALTIS' };
  }
  if (t >= tl.duracaoDoJogo) return { lado: null, texto: 'Fim de jogo', tipo: 'DESFECHO' };
  const parada = tl.pausaEm(t);
  if (parada) return { lado: null, texto: parada.tipo === 'INTERVALO' ? 'Intervalo' : parada.tipo === 'PRORROGACAO' ? 'Empate nos 90 minutos: vem a prorrogação' : 'Os Times trocam de lado', tipo: 'TOQUE' };
  let atual: number | null = null;
  for (let i = 0; i < tl.janelas.length; i++) {
    const j = tl.janelas[i]!;
    if (t < j.inicio) break;
    if (t < Math.max(j.fim, j.resolucao + DESFECHO_NA_TELA)) atual = i;
  }
  if (atual !== null) {
    const j = tl.janelas[atual]!;
    if (t >= j.resolucao) return { lado: donoDoDesfecho(j.lance), texto: textoDoLance(r, nomes, atual), tipo: j.lance.tipo === 'GOL' ? 'GOL' : 'DESFECHO' };
    // T5 (ADR-0214): na construção, o passo que está na tela (a tentativa, nunca o resultado).
    const passo = tl.passoDaConstrucao(atual, t);
    if (passo) return { lado: j.lance.ataque, texto: textoDoPasso(passo, quem), tipo: 'JOGADA' };
    // O passe já chegou (a bola está no pé de quem finaliza, como na tela).
    const f = j.lance.finalizador;
    if (f && !j.lance.bolaParada && !j.lance.rebote && j.lance.criador && f.indice !== j.lance.criador.indice) {
      // Depois de receber, continua valendo até o lance se resolver (a bola sai do pé no chute).
      for (let q = t; q > j.inicio; q -= 4) {
        const [b, p] = [tl.bolaNoInstante(q).pos, tl.posicaoNoInstante(f, q)];
        if (Math.hypot(b.x - p.x, b.y - p.y) < 0.05) return { lado: j.lance.ataque, texto: `${quem(f)} recebe de ${quem(j.lance.criador)}`, tipo: 'JOGADA' };
      }
    }
    return { lado: j.lance.ataque, texto: emAndamento(j.lance, quem), tipo: 'JOGADA' };
  }
  const troca = tl.trocaEm(t);
  if (troca) return { lado: troca.lado, texto: `Sai ${nomes[troca.lado][troca.saiu] ?? 'Jogador da Base'}, entra ${nomes[troca.lado][troca.ocupante] ?? 'Jogador da Base'}`, tipo: 'TOQUE' };
  // Toque de bola: os passes saem a cada 0,75 s, rápido demais para ler nome por nome. A frase diz
  // que Time está com a bola e em que parte do campo, e só troca de 2 em 2 segundos.
  const passo = Math.floor(t / PASSO_DO_TOQUE) * PASSO_DO_TOQUE;
  const agora = tl.bolaNoToque(t);
  const antes = tl.bolaNoToque(passo);
  const b = antes && antes.tipo !== 'PARADA' && antes.lado === agora?.lado ? antes : agora;
  if (b && b.tipo !== 'PARADA') {
    const time = FALA_DO_TIME[r.times[b.lado]].curto;
    // O mandante ataca para cima (y = 0); `avanco` vai de 0 (o próprio gol) a 1 (o gol do rival).
    const avanco = b.lado === 'mandante' ? 1 - b.bola.y : b.bola.y;
    const onde = avanco < 0.36 ? 'na defesa' : avanco < 0.64 ? 'no meio de campo' : 'no ataque';
    return { lado: b.lado, texto: `${time.charAt(0).toUpperCase()}${time.slice(1)} troca passes ${onde}`, tipo: 'TOQUE' };
  }
  return { lado: null, texto: t < 60 ? 'Começa o jogo' : b ? 'Bola parada' : 'Segue o jogo', tipo: 'TOQUE' };
}

/** Um passo da construção (T5): quem tem a bola e o que tenta. */
function textoDoPasso(p: PassoT5, quem: (s: SlotRef | undefined) => string): string {
  if (p.tipo === 'TOQUE') return `${quem(p.de)} toca para ${quem(p.para)}`;
  if (p.tipo === 'CONDUCAO') return `${quem(p.de)} conduz, ${quem(p.marcador)} acompanha`;
  return `${quem(p.de)} parte para cima de ${quem(p.marcador)}`;
}

/** De quem é o desfecho: do ataque no gol e no chute para fora; da defesa no desarme, no bloqueio, na defesa e na falta. */
const donoDoDesfecho = (l: Lance): Lado => (l.tipo === 'FALTA' && l.falta ? l.falta.autor.lado : l.tipo !== 'GOL' && l.tipo !== 'FORA' && l.defensor ? l.defensor.lado : l.ataque);

/** A jogada antes de se resolver: quem conduz e por onde, sem contar como termina. */
function emAndamento(l: Lance, quem: (s: SlotRef | undefined) => string): string {
  const criador = quem(l.criador);
  const cobra = quem(l.finalizador ?? l.criador);
  switch (l.bolaParada) {
    case 'ESCANTEIO':
      return `Escanteio: ${criador} na cobrança`;
    case 'PENALTI':
      return `Pênalti! ${cobra} na bola`;
    case 'FALTA_DIRETA':
      return `Falta perigosa: ${cobra} ajeita a bola`;
    case 'FALTA_CRUZADA':
    case 'FALTA_CURTA':
      return `Falta: ${criador} na cobrança`;
    case 'LATERAL':
      return `Lateral cobrado, ${criador} recebe`;
  }
  if (l.rebote) return `Rebote! ${quem(l.finalizador)} vai na sobra`;
  if (l.contraAtaque) return `Contra-ataque com ${criador}!`;
  const x = l as Lance & { rota?: 'MEIO' | 'LADO' | 'LANCAMENTO'; flanco?: 'ESQUERDA' | 'DIREITA' };
  if (x.rota === 'LADO') return `${criador} dispara pela ${x.flanco === 'DIREITA' ? 'direita' : 'esquerda'}`;
  if (x.rota === 'LANCAMENTO') return `${criador} procura o lançamento`;
  return `${criador} conduz e procura o passe`;
}

export interface SituacaoDoSeguido {
  emCampo: boolean;
  gols: number;
  assistencias: number;
  finalizacoes: number;
  defesas: number;
  desarmes: number;
}

/** O que quem está sendo seguido já fez até `t` (nada do que ainda vai acontecer). */
export function situacaoDoSeguido(tl: Timeline, t: number, s: { lado: Lado; ocupante: number }): SituacaoDoSeguido {
  const x: SituacaoDoSeguido = { emCampo: lugarDoSeguido(tl, Math.min(t, tl.duracaoDoJogo), s) !== null, gols: 0, assistencias: 0, finalizacoes: 0, defesas: 0, desarmes: 0 };
  for (const { lance: l, resolucao } of tl.janelas) {
    if (t < resolucao) break;
    const ele = (q: SlotRef | undefined) => !!q && q.lado === s.lado && tl.ocupanteEm(q, resolucao) === s.ocupante;
    if (l.tipo === 'FALTA') continue;
    if (ele(l.finalizador) && l.tipo !== 'DESARME') x.finalizacoes++;
    if (l.tipo === 'GOL' && ele(l.finalizador)) x.gols++;
    if (l.tipo === 'GOL' && !l.rebote && ele(l.criador) && !ele(l.finalizador)) x.assistencias++;
    if (l.tipo === 'DEFESA' && ele(l.defensor)) x.defesas++;
    if ((l.tipo === 'DESARME' || l.tipo === 'BLOQUEIO') && ele(l.defensor)) x.desarmes++;
  }
  return x;
}
