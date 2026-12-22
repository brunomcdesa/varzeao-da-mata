/**
 * Roteiro do Reels de uma Partida: decide quais trechos da Timeline entram no vídeo e
 * converte tempo de vídeo (segundos de MP4) em tempo de jogo.
 *
 * O Ao Vivo mostra os 90 minutos em 4 min 30 s; o Reels mostra só os melhores momentos.
 * Assim como a Timeline, tudo é função pura do tempo: o quadro N do vídeo é sempre igual,
 * em qualquer máquina, e pode ser renderizado fora de ordem.
 */
import type { TipoLance } from '@liga/sim';
import { INTRO_PENALTIS } from './penaltis.js';
import { type Pausa, type Timeline } from './timeline.js';
import { DURACAO_TROCA } from './substituicao.js';

/** Segundos de vídeo da disputa de pênaltis: abertura, cada cobrança e o fim. */
export const VIDEO_PENALTIS = { intro: 2.4, cobranca: 3, fim: 3 };

/** TROCA: a Substituição do intervalo (ADR-0061), com a placa do juiz. */
/** PAUSA (T6, ADR-0210): a cartela do Intervalo e a da Prorrogação. */
/** NUMEROS (ADR-0158, T4): cartela com as Estatísticas da Partida, logo antes do FIM. */
export type TipoSegmento = 'ABERTURA' | 'LANCE' | 'TROCA' | 'PAUSA' | 'PENALTIS' | 'NUMEROS' | 'FIM';

export interface Segmento {
  tipo: TipoSegmento;
  /** Início e fim no tempo de vídeo (s). */
  inicio: number;
  fim: number;
  /** Em LANCE e TROCA: trecho de jogo mostrado (s de jogo); em LANCE, também o índice do lance. */
  jogoInicio?: number;
  jogoFim?: number;
  /** Só em LANCE: instante de jogo da resolução (chute chegando ou desarme). */
  jogoResolucao?: number;
  /** Só em LANCE: instante de vídeo da resolução. */
  resolucao?: number;
  lance?: number;
  /** Só em PAUSA: a parada mostrada. */
  pausa?: Pausa;
}

export interface QuadroRoteiro {
  segmento: Segmento;
  /** Instante de jogo a desenhar. Na ABERTURA é 0; no FIM, o apito final. */
  tJogo: number;
  /** 0 → 1 dentro do segmento. */
  progresso: number;
  /** 0 = imagem limpa; 1 = tela preta. Usado nos cortes entre segmentos. */
  escurecer: number;
}

export interface OpcoesRoteiro {
  /** Segundos de vídeo por tipo de lance; 0 tira o tipo do vídeo. */
  duracaoLance?: Partial<Record<TipoLance, number>>;
  duracaoAbertura?: number;
  duracaoFim?: number;
  /** Mostra todos os escanteios (Ao Vivo). No Reels, só os que viraram gol. */
  bolasParadas?: boolean;
  /** Teto do vídeo. Se passar, os lances menos importantes saem primeiro. */
  duracaoMaxima?: number;
  /** Duração do escurecimento em cada corte (s de vídeo, metade para cada lado). */
  corte?: number;
  /**
   * Durações mínimas por trecho (índice em `segmentos`), para a narração caber inteira.
   * Num LANCE: `antes` = até a resolução, `depois` = da resolução ao fim. Nas cartelas,
   * só `antes` (a duração toda). Calculadas por `exigenciasDaNarracao`.
   */
  minimos?: Record<number, { antes?: number; depois?: number }>;
  /** Estatísticas da Partida (ADR-0158, a partir da T4): cartela NUMEROS antes do FIM. */
  numeros?: boolean;
}

/** Segundos da cartela NUMEROS (ADR-0158) sem fala; com fala, estica para ela caber. */
export const DURACAO_NUMEROS = 3;

const PADRAO: Required<Omit<OpcoesRoteiro, 'duracaoLance' | 'minimos' | 'bolasParadas' | 'numeros'>> & { duracaoLance: Record<TipoLance, number> } = {
  duracaoLance: { GOL: 8, DEFESA: 5, BLOQUEIO: 5, FORA: 4, DESARME: 0, FALTA: 4 },
  duracaoAbertura: 3,
  duracaoFim: 4,
  duracaoMaxima: 75,
  corte: 0.3,
};

/**
 * Fração do trecho de vídeo usada até a resolução. O resto é para o gol, a defesa ou o
 * desarme respirarem: a comemoração e o letreiro ficam mais tempo na tela.
 */
const PIVO: Record<TipoLance, number> = { GOL: 0.55, DEFESA: 0.62, BLOQUEIO: 0.62, FORA: 0.65, DESARME: 0.6, FALTA: 0.55 };

/** Ordem de corte quando o vídeo passa do teto: primeiro some o menos importante. */
const PRIORIDADE: TipoLance[] = ['DESARME', 'FALTA', 'FORA', 'BLOQUEIO', 'DEFESA', 'GOL'];

/**
 * Trecho de jogo que cada tipo de lance mostra, em frações da janela do lance
 * (0 = início da jogada, resolução ≈ 0,78 para chutes). O destaque do gol continua
 * depois da janela, por isso o GOL estende além de 1.
 */
const RECORTE: Record<TipoLance, { de: number; extraDepois: number }> = {
  GOL: { de: 0.18, extraDepois: 45 },
  DEFESA: { de: 0.22, extraDepois: 22 },
  BLOQUEIO: { de: 0.22, extraDepois: 20 },
  FORA: { de: 0.28, extraDepois: 14 },
  DESARME: { de: 0.25, extraDepois: 15 },
  // Falta (T2): o bote, o apito e o cartão; a cobrança vem no lance seguinte.
  FALTA: { de: 0.32, extraDepois: 20 },
};

/**
 * Tempo a mais (s de vídeo) depois do apito numa falta com cartão, para o juiz chegar, levantar
 * o cartão e o lance quase parar com o cartão gigante na tela (ADR-0074).
 */
export const TEMPO_DO_CARTAO = 2;

/** T3 (ADR-0094): o Gol de placa passa este tanto mais devagar até a bola entrar. */
export const CAMERA_LENTA_DO_GOL_DE_PLACA = 1.7;

/** Quanto a Substituição dura no Reels (s de vídeo), antes de esticar para a fala caber. */
const DURACAO_TROCA_NO_VIDEO = 3.5;
/** Quanto a cartela do Intervalo e a da Prorrogação ficam no Reels (s de vídeo). */
export const DURACAO_PAUSA_NO_VIDEO = 3;

export class Roteiro {
  readonly segmentos: Segmento[];
  readonly duracao: number;
  private readonly corte: number;

  constructor(
    readonly timeline: Timeline,
    opcoes: OpcoesRoteiro = {},
  ) {
    const o = { ...PADRAO, ...opcoes, duracaoLance: { ...PADRAO.duracaoLance, ...opcoes.duracaoLance } };
    this.corte = o.corte;

    const lances = timeline.resultado.lances;
    // Escanteio que não virou gol fica só no Ao Vivo (bolasParadas); o de gol entra sempre.
    let escolhidos = lances
      .map((l, i) => i)
      .filter((i) => o.duracaoLance[lances[i]!.tipo] > 0 && (o.bolasParadas || lances[i]!.bolaParada !== 'ESCANTEIO' || lances[i]!.tipo === 'GOL'));
    // T3 (ADR-0094): o Rebote mostra junto o chute que o goleiro soltou, num trecho só.
    const soltouParaORebote = new Set(escolhidos.filter((i) => i > 0 && lances[i]!.rebote && lances[i - 1]!.tipo === 'DEFESA').map((i) => i - 1));
    escolhidos = escolhidos.filter((i) => !soltouParaORebote.has(i));
    // Intervalo e Prorrogação (T6, ADR-0210); a virada de lado da Prorrogação não vai ao Reels.
    const paradas = timeline.pausas.filter((p) => p.tipo !== 'VIRADA');
    const total = (lista: number[]) =>
      o.duracaoAbertura + paradas.length * DURACAO_PAUSA_NO_VIDEO + o.duracaoFim + (opcoes.numeros ? DURACAO_NUMEROS : 0) + lista.reduce((s, i) => s + o.duracaoLance[lances[i]!.tipo], 0);

    // Falta (T2) que vira gol (pênalti ou cobrança) ou dá vermelho fica junto com o gol:
    // sem ela o pênalti apareceria do nada e o expulso sumiria sem explicação.
    const fixa = (i: number) => lances[i]!.tipo === 'FALTA' && (lances[i + 1]?.tipo === 'GOL' || lances[i]!.falta?.cartao === 'VERMELHO');
    // Acima do teto, corta do fim para o começo dentro de cada tipo, do menos importante ao mais.
    for (const tipo of PRIORIDADE) {
      if (tipo === 'GOL') break; // gol nunca sai do vídeo
      while (total(escolhidos) > o.duracaoMaxima) {
        const ultimo = [...escolhidos].reverse().find((i) => lances[i]!.tipo === tipo && !fixa(i));
        if (ultimo === undefined) break;
        escolhidos = escolhidos.filter((i) => i !== ultimo);
      }
    }

    const minimo = (indice: number) => opcoes.minimos?.[indice] ?? {};
    const segmentos: Segmento[] = [];
    let cursor = 0;
    segmentos.push({ tipo: 'ABERTURA', inicio: 0, fim: (cursor += Math.max(o.duracaoAbertura, minimo(0).antes ?? 0)) });
    // Substituição (ADR-0061): um trecho com a troca, antes do primeiro lance do 2º tempo.
    const trocas = timeline.trocas;
    let trocaMostrada = !trocas.length;
    const mostrarTroca = () => {
      if (trocaMostrada) return;
      trocaMostrada = true;
      const t = Math.min(...trocas.map((x) => x.t));
      const inicio = cursor;
      cursor += Math.max(DURACAO_TROCA_NO_VIDEO, minimo(segmentos.length).antes ?? 0);
      segmentos.push({ tipo: 'TROCA', inicio, fim: cursor, jogoInicio: t, jogoFim: t + DURACAO_TROCA });
    };
    const primeiroDoSegundoTempo = Math.min(...trocas.map((x) => x.antesDoLance));
    /** As cartelas das paradas que já passaram em `t` (s de jogo), na ordem; a troca sai antes da Prorrogação. */
    const mostrarParadas = (t: number) => {
      while (paradas.length && t >= paradas[0]!.fim) {
        const pausa = paradas.shift()!;
        if (pausa.tipo === 'PRORROGACAO') mostrarTroca();
        const inicio = cursor;
        cursor += Math.max(DURACAO_PAUSA_NO_VIDEO, minimo(segmentos.length).antes ?? 0);
        segmentos.push({ tipo: 'PAUSA', inicio, fim: cursor, jogoInicio: pausa.inicio, jogoFim: pausa.fim, pausa });
      }
    };
    for (const i of escolhidos) {
      mostrarParadas(timeline.janelas[i]!.inicio);
      if (i >= primeiroDoSegundoTempo) mostrarTroca();
      const lance = lances[i]!;
      const janela = timeline.janelas[i]!;
      const recorte = RECORTE[lance.tipo];
      // Gol de bola parada: o Reels mostra desde a cobrança (lateral ou escanteio).
      const de = lance.bolaParada === 'LATERAL' ? 0 : lance.bolaParada === 'ESCANTEIO' ? 0.2 : recorte.de;
      // T5 (ADR-0214): o recorte conta da jogada; a construção antes dela entra só com fala longa.
      const inicioDaJogada = janela.inicioDaJogada ?? janela.inicio;
      let jogoInicio = inicioDaJogada + (janela.fim - inicioDaJogada) * de;
      const soltou = lance.rebote && soltouParaORebote.has(i - 1) ? timeline.janelas[i - 1]! : null;
      if (soltou) jogoInicio = soltou.inicio + (soltou.fim - soltou.inicio) * RECORTE.DEFESA.de;
      const fimDoTempo = timeline.fimDoTempoEm(janela.inicio);
      let jogoFim = Math.min(fimDoTempo, janela.resolucao + recorte.extraDepois);
      const base = o.duracaoLance[lance.tipo];
      const m = minimo(segmentos.length);
      const antes = Math.max(base * PIVO[lance.tipo] + (soltou ? o.duracaoLance.DEFESA * PIVO.DEFESA : 0), m.antes ?? 0);
      // Falta com cartão (ADR-0074): mais tempo depois do apito para a pausa com o cartão gigante.
      const doCartao = lance.falta?.cartao ? TEMPO_DO_CARTAO : 0;
      const depois = Math.max(base * (1 - PIVO[lance.tipo]) + doCartao, m.depois ?? 0);
      // Fala longa (ADR-0071): em vez de câmera lenta, mostra mais da jogada na velocidade de
      // sempre. A construção começa antes e o lance respira mais depois, sem entrar em outro
      // lance. Bola parada começa na cobrança, então ali só o depois cresce.
      const livre = timeline.trechoLivre(i);
      const escalaAntes = antes / (base * PIVO[lance.tipo] + (soltou ? o.duracaoLance.DEFESA * PIVO.DEFESA : 0));
      if (escalaAntes > 1 && !lance.bolaParada && !soltou) jogoInicio = Math.max(livre.de, Math.min(jogoInicio, janela.resolucao - (janela.resolucao - jogoInicio) * escalaAntes));
      const escalaDepois = depois / (base * (1 - PIVO[lance.tipo]));
      if (escalaDepois > 1) jogoFim = Math.max(jogoFim, Math.min(livre.ate, fimDoTempo, janela.resolucao + (jogoFim - janela.resolucao) * escalaDepois));
      const inicio = cursor;
      // T3: o Gol de placa passa em câmera lenta até a bola entrar (o trecho de jogo é o mesmo).
      const resolucao = inicio + antes * (lance.golDePlaca ? CAMERA_LENTA_DO_GOL_DE_PLACA : 1);
      const fim = (cursor = resolucao + depois);
      segmentos.push({ tipo: 'LANCE', inicio, fim, jogoInicio, jogoFim, jogoResolucao: janela.resolucao, resolucao, lance: i });
    }
    mostrarParadas(Infinity);
    mostrarTroca();
    const d = timeline.disputa;
    if (d) {
      const base = VIDEO_PENALTIS.intro + d.cobrancas.length * VIDEO_PENALTIS.cobranca + VIDEO_PENALTIS.fim;
      const inicio = cursor;
      cursor += Math.max(base, minimo(segmentos.length).antes ?? 0);
      segmentos.push({ tipo: 'PENALTIS', inicio, fim: cursor, jogoInicio: d.inicio, jogoFim: d.fim });
    }
    if (opcoes.numeros) segmentos.push({ tipo: 'NUMEROS', inicio: cursor, fim: (cursor += Math.max(DURACAO_NUMEROS, minimo(segmentos.length).antes ?? 0)) });
    segmentos.push({ tipo: 'FIM', inicio: cursor, fim: (cursor += Math.max(o.duracaoFim, minimo(segmentos.length).antes ?? 0)) });

    this.segmentos = segmentos;
    this.duracao = cursor;
  }

  /**
   * Pontos (vídeo, jogo) da disputa: a abertura, o fim de cada cobrança e o fim, cada um na
   * sua velocidade; se o trecho foi esticado para a narração caber, tudo estica junto.
   */
  nosDosPenaltis(s: Segmento): [number, number][] {
    const d = this.timeline.disputa!;
    const base = VIDEO_PENALTIS.intro + d.cobrancas.length * VIDEO_PENALTIS.cobranca + VIDEO_PENALTIS.fim;
    const escala = (s.fim - s.inicio) / base;
    const nos: [number, number][] = [[s.inicio, d.inicio], [s.inicio + VIDEO_PENALTIS.intro * escala, d.inicio + INTRO_PENALTIS]];
    d.cobrancas.forEach((_, k) => nos.push([s.inicio + (VIDEO_PENALTIS.intro + (k + 1) * VIDEO_PENALTIS.cobranca) * escala, d.inicio + INTRO_PENALTIS + (k + 1) * d.passo]));
    nos.push([s.fim, d.fim]);
    return nos;
  }

  jogoDosPenaltis(s: Segmento, tVideo: number): number {
    const nos = this.nosDosPenaltis(s);
    for (let k = 1; k < nos.length; k++) {
      const [va, ja] = nos[k - 1]!;
      const [vb, jb] = nos[k]!;
      if (tVideo <= vb) return ja + ((jb - ja) * (tVideo - va)) / (vb - va || 1);
    }
    return nos[nos.length - 1]![1];
  }

  /** Inverso: instante de vídeo de um instante de jogo da disputa. */
  videoDosPenaltis(s: Segmento, tJogo: number): number {
    const nos = this.nosDosPenaltis(s);
    for (let k = 1; k < nos.length; k++) {
      const [va, ja] = nos[k - 1]!;
      const [vb, jb] = nos[k]!;
      if (tJogo <= jb) return va + ((vb - va) * (tJogo - ja)) / (jb - ja || 1);
    }
    return s.fim;
  }

  /** Quantos quadros o vídeo tem a `fps` quadros por segundo. */
  totalQuadros(fps: number): number {
    return Math.ceil(this.duracao * fps);
  }

  quadroEm(tVideoBruto: number): QuadroRoteiro {
    const tVideo = Math.min(Math.max(tVideoBruto, 0), this.duracao - 1e-9);
    const segmento = this.segmentos.find((s) => tVideo < s.fim) ?? this.segmentos[this.segmentos.length - 1]!;
    const progresso = (tVideo - segmento.inicio) / (segmento.fim - segmento.inicio);

    let tJogo = 0;
    if (segmento.tipo === 'LANCE') {
      // Duas velocidades: construção da jogada até a resolução, depois o lance "respira".
      const pivo = (segmento.resolucao! - segmento.inicio) / (segmento.fim - segmento.inicio);
      tJogo =
        progresso < pivo
          ? segmento.jogoInicio! + (segmento.jogoResolucao! - segmento.jogoInicio!) * (progresso / pivo)
          : segmento.jogoResolucao! + (segmento.jogoFim! - segmento.jogoResolucao!) * ((progresso - pivo) / (1 - pivo));
    }
    else if (segmento.tipo === 'TROCA') tJogo = segmento.jogoInicio! + (segmento.jogoFim! - segmento.jogoInicio!) * progresso;
    else if (segmento.tipo === 'PAUSA') tJogo = segmento.jogoInicio!;
    else if (segmento.tipo === 'PENALTIS') tJogo = this.jogoDosPenaltis(segmento, tVideo);
    else if (segmento.tipo === 'FIM' || segmento.tipo === 'NUMEROS') tJogo = this.timeline.duracao;

    // Escurece nas bordas de cada corte (não no começo nem no fim do vídeo).
    const meio = this.corte / 2;
    const ehPrimeiro = segmento.inicio === 0;
    const ehUltimo = segmento.fim >= this.duracao;
    const entrada = ehPrimeiro ? 1 : Math.min(1, (tVideo - segmento.inicio) / meio);
    const saida = ehUltimo ? 1 : Math.min(1, (segmento.fim - tVideo) / meio);
    const escurecer = 1 - Math.min(entrada, saida);

    return { segmento, tJogo, progresso, escurecer };
  }
}
