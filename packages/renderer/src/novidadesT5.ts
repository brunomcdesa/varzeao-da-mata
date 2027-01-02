/**
 * Os cinco Reels de novidades da T5 (ADR-0230): a Conta da Liga, o formato da Liga, o que muda em campo, o jeito de
 * assistir e a Loja de verão. Cada Reels é uma lista de cenas, e cada cena traz a fala e o desenho.
 */
import {
  DESCRICAO_DA_JOGADA_T5, FOLGA_DO_TETO, FORMACOES_DA_ESTREIA_DA_T5, HORA_DA_SUPERCOPA, ITEM_POR_CODIGO, JOGADA_DA_FORMACAO_T5, LINHAS_DA_ESTREIA_DA_T5, LINHAS_DA_FORMACAO_T4, NOME_DA_JOGADA_T5, PRECO_DO_ITEM,
  nomeDaFormacaoT4, type BeiraDaLoja, type Item, type ItensEquipados, type JogadaT5, type TimeId,
} from '@liga/shared';
import { boneco, dataDa, entre, horaFalada, uniforme } from './apresentacao.js';
import { COR_DO_EFEITO } from './comemoracoesT4.js';
import { CAIXA_DA_T5, type ComemoracaoDaT5 } from './comemoracoesT5.js';
import { desenharQuadroDoSite } from './efeitosDoSite.js';
import type { Fala } from './narracao.js';
import { COLUNAS, COR, LINHAS, Pincel } from './pixel.js';
import { RoteiroEmSequencia, emSequencia, escurecerTela, type MinimosDaNarracao } from './roteiroDeCartelas.js';
import type { Segmento } from './roteiro.js';
import { quadroDaComemoracao, vestir } from './sprites.js';
import { desenharBeira } from './tecnico.js';
import { MEIO, TelaDeCartela, VERDE } from './telaDeCartela.js';
import { Timeline, VELOCIDADE_AO_VIVO } from './timeline.js';
import type { PartidaParaVideo } from './video.js';

/** Na ordem em que saem. */
export const REELS_DA_T5 = ['CONTA', 'LIGA', 'CAMPO', 'ASSISTIR', 'LOJA'] as const;
export type ReelsDaT5 = (typeof REELS_DA_T5)[number];

/** Um lance de uma Partida de exemplo com a Jogada pedida. */
export interface LanceDeExemplo {
  jogada: JogadaT5;
  partida: PartidaParaVideo;
  /** Instante do desfecho, em s de jogo. */
  chave: number;
}

/** Folha com os quadros de um lance na Visão 3D (`scripts/folha-3d.ts`). */
export interface FolhaDeQuadros {
  /** data: URL da imagem. */
  imagem: string;
  colunas: number;
  quadros: number;
  fps: number;
}

/** Fotos das telas do site (`packages/site/scripts/telas-da-conta.mjs`), 290 × 500 pontos. */
export const TELAS_DA_CONTA = ['entrar', 'email', 'vincular', 'codigo', 'migrar', 'jogadores'] as const;
export type TelaDaConta = (typeof TELAS_DA_CONTA)[number];
const [LARGURA_DA_TELA, ALTURA_DA_TELA] = [290, 500];

export interface DadosDasNovidadesT5 {
  reels: ReelsDaT5;
  /** Primeiro dia da Liga, AAAA-MM-DD. */
  ligaEm: string;
  /** Hora (Brasília) do primeiro jogo do Mundial, no dia destes Reels. */
  mundialAs: number;
  /** Só no CONTA: data: URL de cada tela. */
  telas?: Record<TelaDaConta, string>;
  /** Só no CAMPO. */
  lances?: readonly LanceDeExemplo[];
  /** Só no ASSISTIR. */
  gol3d?: FolhaDeQuadros;
}

/** O que a cena precisa para se desenhar. */
interface Quadro {
  ctx: CanvasRenderingContext2D;
  /** Segundos desde o começo da cena. */
  t: number;
  tVideo: number;
  escudo?: CanvasImageSource | undefined;
}

interface Cena {
  id: string;
  /** Duração mínima (s); a narração estica. */
  base: number;
  fala: string;
  animado?: boolean;
  desenhar(q: Quadro): void;
}

const NARRADOR: Record<ReelsDaT5, string> = { CONTA: 'RITA', LIGA: 'BETO', CAMPO: 'TURBO', ASSISTIR: 'RITA', LOJA: 'ZE' };
const TITULO: Record<ReelsDaT5, string> = { CONTA: 'Conta da Liga', LIGA: 'Novo formato de Liga', CAMPO: 'Novidades em campo', ASSISTIR: 'Novo jeito de assistir', LOJA: 'Loja de verão' };

// ---------------------------------------------------------------- peças

/** Texto de apoio. Com número, vai na letra grande: na de texto, o 5 e o 2 pequenos parecem S e 8. */
function apoio(tela: TelaDeCartela, txt: string, y: number, tamanho: number, o: { x?: number; largura?: number; cor?: string } = {}): void {
  if (/\d/.test(txt)) tela.display(txt, y, tamanho + 4, { largura: 226, ...o });
  else tela.texto(txt, y, tamanho, o);
}

/** Cena de cartela: o conteúdo em cima do campinho, com o selo da série no alto. */
function cartela(d: DadosDasNovidadesT5, id: string, base: number, fala: string, conteudo: (tela: TelaDeCartela) => void, animado = false): Cena {
  return {
    id, base, fala, animado,
    desenhar: ({ ctx, t, tVideo, escudo }) => {
      const tela = new TelaDeCartela(ctx, t, tVideo, escudo);
      apoio(tela, `Novidades da T5 · ${REELS_DA_T5.indexOf(d.reels) + 1}/${REELS_DA_T5.length}`, 14, 9, { cor: VERDE });
      conteudo(tela);
    },
  };
}

/** Tábuas com nome e apoio, uma embaixo da outra, centradas na altura. */
function tabuas(tela: TelaDeCartela, itens: readonly (readonly [nome: string, detalhe: string])[], cada = 1.6): void {
  const passo = Math.min(92, 372 / itens.length);
  const y0 = 262 - (passo * itens.length) / 2;
  itens.forEach(([nome, detalhe], k) => {
    const y = y0 + k * passo;
    tela.surge(0.4 + k * cada, () => {
      tela.pin.tabua(14, y, 242, passo - 8);
      tela.display(nome, y + passo * 0.31, 25, { largura: 222, cor: COR.amarelo });
      apoio(tela, detalhe, y + passo * 0.64, 14, { largura: 224 });
    }, { dy: 12 });
  });
}

const abertura = (d: DadosDasNovidadesT5, fala: string): Cena =>
  cartela(d, 'abertura', 4.5, fala, (tela) => {
    tela.surge(0, () => tela.escudoGrandeDaLiga(104, 92), { dur: 0.5 });
    tela.surge(0.35, () => tela.display('Novidades da', 184, 30, { espessura: 1.5 }));
    tela.surge(0.55, () => tela.display('Temporada 5', 222, 44, { cor: COR.amarelo, espessura: 1.5 }));
    tela.surge(1.1, () => {
      tela.pin.tabua(22, 262, 226, 50);
      tela.display(TITULO[d.reels], 288, 30, { largura: 208 });
    });
    tela.surge(1.6, () => tela.fila(['ONC', 'CAP', 'TUC', 'BOT', 'JAC', 'ARA'], 350, 3));
  }, true);

const chamada = (d: DadosDasNovidadesT5, fala: string, grande: string, detalhe: string): Cena =>
  cartela(d, 'chamada', 5, fala, (tela) => {
    tela.surge(0, () => tela.escudoGrandeDaLiga(120, 100));
    tela.surge(0.4, () => {
      tela.pin.tabua(14, 210, 242, 84);
      tela.display(grande, 240, 34 * tela.pulso(0.03), { cabe: grande, largura: 216, cor: COR.amarelo, espessura: 1.5 });
      apoio(tela, detalhe, 274, 15);
    });
    tela.surge(1, () => tela.display('Link na bio', 336, 24));
    tela.surge(1.3, () => tela.fila(['PRE', 'SUC', 'TAM', 'RAT', 'LEA', 'GAT'], 380, 3));
  }, true);

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const diaDaLiga = (d: DadosDasNovidadesT5) => {
  const { dia, semana } = dataDa({ estreia: d.ligaEm });
  const [, m, dd] = d.ligaEm.split('-');
  return { falado: `${semana}, dia ${dia === 1 ? 'primeiro' : dia}`, escrito: `${maiuscula(semana)}, ${dd}/${m}` };
};

/** As imagens dos dados, prontas para desenhar. */
const imagens = new Map<string, HTMLImageElement>();
/** Carrega as imagens antes do primeiro desenho. */
export async function prepararNovidadesT5(d: DadosDasNovidadesT5): Promise<void> {
  const urls: Record<string, string> = { ...d.telas, ...(d.gol3d ? { gol3d: d.gol3d.imagem } : {}) };
  await Promise.all(Object.entries(urls).map(async ([nome, url]) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    imagens.set(nome, img);
  }));
}

// ---------------------------------------------------------------- 1. Conta da Liga

/** Uma tela do site no celular, a partir de `de` (s), com um toque em `toque` (em pontos da tela). */
interface PassoNoCelular {
  tela: TelaDaConta;
  de: number;
  toque?: { x: number; y: number; em: number };
}

const CELULAR = { x: 38, y: 68, w: 194 };
/** O celular com as telas de verdade; uma troca pela outra com um esmaecer rápido. */
const noCelular = (titulo: string, legenda: string, passos: readonly PassoNoCelular[]) => (tela: TelaDeCartela): void => {
  tela.titulo(titulo);
  const { pin, t } = tela;
  const { ctx, px } = pin;
  const { x, y, w } = CELULAR;
  const escala = (w - 10) / LARGURA_DA_TELA;
  const h = Math.round(ALTURA_DA_TELA * escala);
  tela.surge(0.2, () => {
    pin.placa(x, y, w, h + 22, { fundo: '#1E1E1E', luz: '#3A3A3A', sombra: '#000000' });
    pin.r(MEIO - 10, y + 5, 20, 3, '#3A3A3A');
    for (const p of passos) {
      const img = imagens.get(p.tela);
      if (!img || t < p.de) continue;
      ctx.save();
      ctx.globalAlpha *= p === passos[0] ? 1 : entre(t, p.de, p.de + 0.25);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (x + 5) * px, (y + 12) * px, (w - 10) * px, h * px);
      ctx.restore();
      if (p.toque) dedo(tela, x + 5 + p.toque.x * escala, y + 12 + p.toque.y * escala, p.toque.em);
    }
  });
  tela.surge(0.8, () => apoio(tela, legenda, y + h + 34, 13, { cor: VERDE }));
};

/** O toque: o quadradinho chega, aperta (fica amarelo) e some. */
function dedo(tela: TelaDeCartela, x: number, y: number, em: number): void {
  const { pin, t } = tela;
  const chega = entre(t, em - 0.5, em);
  const sai = entre(t, em + 0.35, em + 0.7);
  if (chega <= 0 || sai >= 1) return;
  const lado = t > em ? 10 : 12;
  const [px, py] = [Math.round(x - lado / 2), Math.round(y + (1 - chega) * 30 - lado / 2)];
  pin.ctx.save();
  pin.ctx.globalAlpha *= chega * (1 - sai);
  pin.r(px - 1, py - 1, lado + 2, lado + 2, COR.contorno);
  pin.r(px, py, lado, lado, t > em ? COR.amarelo : '#FFFFFF');
  pin.ctx.restore();
}

const cenasDaConta = (d: DadosDasNovidadesT5): Cena[] => [
  abertura(d, 'Novidades da temporada cinco: chegou a Conta da Liga! Com ela, o seu jogador fica com você em qualquer celular.'),
  cartela(d, 'criar', 10, 'Pra criar a sua, abre o site ou o app, vai em mais, e entrar na Liga. Escolhe o Google, ou põe o seu e-mail. Nesse caso, chega um link: é só tocar. Não tem senha!',
    noCelular('1. Crie a sua conta', 'Mais → Entrar na Liga', [{ tela: 'entrar', de: 0, toque: { x: 145, y: 366, em: 6.4 } }, { tela: 'email', de: 7 }])),
  cartela(d, 'vincular', 10, 'Agora, liga o seu jogador à conta. Na página dele, toca em vincular pela DM. Manda o código na DM da Liga, pelo Instagram do jogador, e toca em já mandei. Pronto! É uma vez só.',
    noCelular('2. Ligue o seu Jogador', 'Só uma vez para cada @', [{ tela: 'vincular', de: 0, toque: { x: 99, y: 301, em: 4.4 } }, { tela: 'codigo', de: 5, toque: { x: 75, y: 385, em: 9 } }])),
  cartela(d, 'migrar', 8, 'Já tinha vínculo? Melhor ainda. Entra pelo mesmo navegador, e o seu jogador vem junto, sem mandar DM de novo.',
    noCelular('Já tinha Vínculo?', 'Entre pelo mesmo navegador', [{ tela: 'migrar', de: 0 }])),
  cartela(d, 'jogadores', 7, 'Tem mais de um jogador? Põe todos na mesma conta, e troca com um toque.',
    noCelular('Mais de um Jogador', 'Troque em Minha conta', [{ tela: 'jogadores', de: 0, toque: { x: 241, y: 264, em: 4.5 } }])),
  cartela(d, 'instagram', 7, 'Uma dica: se você abrir o site por dentro do Instagram, o Google não funciona. Usa o e-mail, ou abre no navegador do celular.', (tela) => {
    tela.titulo('Abriu pelo Instagram?');
    tabuas(tela, [['O Google não abre lá', 'é regra do próprio Google'], ['Use o e-mail', 'o link abre em qualquer navegador'], ['Ou abra no navegador', 'nos três pontinhos da tela']], 1.8);
  }),
  chamada(d, 'Já está valendo! Cria a sua conta e leva o seu jogador com você.', 'Já está valendo', 'Mais → Entrar na Liga'),
];

// ---------------------------------------------------------------- 2. formato da Liga

/** As dez colocações de cada Série: quem é campeão, quem sobe e quem cai. */
function colocacoes(tela: TelaDeCartela): void {
  tela.titulo('Quem sobe e quem cai');
  const series = [
    { nome: 'Série A', x: 12, estrela: 'ouro', faixa: (n: number) => (n === 1 ? ['campeão', COR.amarelo] : n >= 8 ? ['cai', '#FF9C8A'] : null) },
    { nome: 'Série B', x: 138, estrela: 'prata', faixa: (n: number) => (n === 1 ? ['campeão e sobe', '#D7DEE6'] : n <= 3 ? ['sobe', '#7FD36B'] : null) },
  ] as const;
  series.forEach((s, k) => {
    tela.surge(0.4 + k * 0.5, () => {
      tela.pin.tabua(s.x, 78, 120, 30);
      tela.display(s.nome, 94, 20, { x: s.x + 66, largura: 84, cor: COR.amarelo });
      tela.estrela(s.estrela, s.x + 8, 86, 1.8);
    });
    for (let n = 1; n <= 10; n++) {
      const y = 114 + (n - 1) * 31;
      const f = s.faixa(n);
      tela.surge(0.8 + k * 0.5 + n * 0.08, () => {
        tela.pin.r(s.x, y, 120, 27, COR.contorno);
        tela.pin.r(s.x + 1, y + 1, 118, 25, f ? COR.madeira : COR.madeiraEscura);
        if (f) tela.pin.r(s.x + 1, y + 1, 4, 25, f[1]!);
        tela.display(String(n), y + 14, 18, { x: s.x + 20, largura: 20 });
        if (f) tela.texto(f[0]!, y + 14, 13, { x: s.x + 74, largura: 82, cor: f[1]! });
      }, { dy: 6 });
    }
  });
}

const cenasDaLiga = (d: DadosDasNovidadesT5): Cena[] => [
  abertura(d, 'Novidades da temporada cinco: a Liga tem um novo formato! Agora é em pontos corridos.'),
  cartela(d, 'formato', 8, 'São dez times em cada série, e todo mundo joga contra todo mundo, duas vezes: turno e returno. Dá dezoito rodadas, uma por dia.', (tela) => {
    tela.titulo('Todos contra todos');
    tabuas(tela, [['10 Times', 'em cada Série'], ['Turno e returno', 'cada rival, duas vezes'], ['18 Rodadas', 'uma por dia']]);
  }),
  cartela(d, 'campeao', 7, 'E a Liga não tem mais semifinal nem final: quem somar mais pontos é o campeão. Mata-mata agora é na Copa, na Supercopa e no Mundial.', (tela) => {
    tela.titulo('Quem é o campeão?');
    tela.surge(0.4, () => {
      tela.pin.tabua(14, 84, 242, 130);
      tela.estrela('ouro', MEIO - 24, 96, 7 * tela.pulso(0.02));
      tela.display('Quem somar mais pontos', 184, 26, { largura: 222, cor: COR.amarelo });
    });
    tela.surge(2.2, () => {
      tela.pin.tabua(14, 236, 242, 62);
      tela.display('Sem Semifinal nem Final', 258, 22, { largura: 222 });
      tela.texto('na Liga, todo jogo conta igual', 282, 14);
    });
    tela.surge(4.2, () => {
      tela.pin.tabua(14, 320, 242, 62);
      tela.display('Mata-mata continua', 342, 22, { largura: 222 });
      tela.texto('na Copa, na Supercopa e no Mundial', 366, 14);
    });
  }),
  cartela(d, 'sobe-e-desce', 8, 'E agora são três: os três primeiros da Série B sobem, e os três últimos da Série A caem.', colocacoes),
  cartela(d, 'empate', 9, 'Empatou em pontos? Vale quem tem mais vitórias. Depois, saldo de gols, gols marcados e confronto direto.', (tela) => {
    tela.titulo('Empatou em pontos?');
    tabuas(tela, [['1. Vitórias', 'quem ganhou mais jogos'], ['2. Saldo de gols', 'feitos menos sofridos'], ['3. Gols marcados', 'ataque faz diferença'], ['4. Confronto direto', 'os jogos entre os empatados']], 1.5);
  }),
  cartela(d, 'ultima-rodada', 8, `Na última rodada, quem lidera a Série A joga por último, às ${horaFalada(HORA_DA_SUPERCOPA, true)}. E agora dá pra pedir uma transferência em cada turno.`, (tela) => {
    tela.titulo('E tem mais');
    tabuas(tela, [['Última Rodada', `o líder da Série A joga às ${HORA_DA_SUPERCOPA}h`], ['Uma Transferência por turno', 'até a Rodada 9 e da 10 em diante'], ['5 Moedas por Rodada', 'no fim, as mesmas 90 da Liga']], 2);
  }),
  cartela(d, 'teto', 9, 'E os elencos ficam mais parelhos. Cada time tem um teto: a média da Liga, mais quatro jogadores. Time cheio? Quem se inscreve vai pra um time que precisa daquela posição.', (tela) => {
    tela.titulo('Teto do Elenco');
    tabuas(tela, [[`Média da Liga + ${FOLGA_DO_TETO}`, 'é o máximo de cada Time'], ['Time cheio?', 'o novato vai para quem precisa'], ['Ninguém sai', 'quem já está no Time fica']], 2.4);
  }),
  chamada(d, `A Liga começa ${diaDaLiga(d).falado}! Escolhe o seu time e vem somar pontos.`, 'A Liga começa', diaDaLiga(d).escrito),
];

// ---------------------------------------------------------------- 3. em campo

const COR_DA_LINHA: Readonly<Record<string, string>> = { GOL: '#2B2B2B', ZAG: '#5B8FD9', LAT: '#5B8FD9', VOL: '#A5CF8E', MEI: '#A5CF8E', PON: '#D9534F', ATA: '#D9534F' };

function asDezFormacoes(tela: TelaDeCartela): void {
  tela.titulo('10 Formações');
  FORMACOES_DA_ESTREIA_DA_T5.forEach((f, k) => {
    const x = 5 + (k % 4) * 66 + (k >= 8 ? 66 : 0);
    const y = 82 + Math.floor(k / 4) * 124;
    tela.surge(0.3 + k * 0.3, () => {
      const { pin } = tela;
      pin.tabua(x, y, 62, 116);
      pin.r(x + 5, y + 5, 52, 72, COR.contorno);
      pin.r(x + 6, y + 6, 50, 70, COR.grama);
      pin.r(x + 6, y + 7, 50, 1, COR.cal);
      const ponto = (px: number, py: number, posicao: string) => {
        pin.r(Math.round(px) - 3, Math.round(py) - 3, 6, 6, COR.contorno);
        pin.r(Math.round(px) - 2, Math.round(py) - 2, 4, 4, COR_DA_LINHA[posicao]!);
      };
      ponto(x + 31, y + 71, 'GOL');
      const linhas = LINHAS_DA_ESTREIA_DA_T5[f] ?? LINHAS_DA_FORMACAO_T4[f];
      const alto = 56 / linhas.length;
      linhas.forEach((linha, l) => linha.forEach((p, i) => ponto(x + 31 + (i - (linha.length - 1) / 2) * 10, y + 64 - alto * (l + 0.5), p)));
      tela.display(nomeDaFormacaoT4(f), y + 88, 15, { x: x + 31, largura: 54, cor: COR.amarelo });
      tela.texto(NOME_DA_JOGADA_T5[JOGADA_DA_FORMACAO_T5[f]!], y + 104, 9, { x: x + 31, largura: 56, cor: VERDE });
    }, { dy: 10 });
  });
}

/** As Timelines dos lances de exemplo, montadas uma vez. */
const timelines = new WeakMap<PartidaParaVideo, Timeline>();
function timelineDe(p: PartidaParaVideo): Timeline {
  const pronta = timelines.get(p) ?? new Timeline(p.resultado, p.escalacoes);
  timelines.set(p, pronta);
  return pronta;
}
/** Quanto do lance passa antes do desfecho, em s de vídeo. */
const ANTES_DO_DESFECHO = 5;

/** Cena com o lance de verdade, no ritmo do Ao Vivo, e o nome da Jogada embaixo. */
function cenaDoLance({ jogada, partida, chave }: LanceDeExemplo, fala: string): Cena {
  return {
    id: jogada.toLowerCase(), base: 8.5, fala,
    desenhar: ({ ctx, t }) => {
      const tl = timelineDe(partida);
      const instante = Math.max(0, chave + (t - ANTES_DO_DESFECHO) * VELOCIDADE_AO_VIVO);
      desenharQuadroDoSite(ctx, tl, instante, { times: partida.resultado.times, nomes: partida.nomes, ...(partida.apelidos ? { apelidos: partida.apelidos } : {}) });
      const pin = new Pincel(ctx);
      const nome = NOME_DA_JOGADA_T5[jogada];
      pin.tabua(20, 440, 230, 32);
      pin.texto(nome, MEIO, 456, pin.caber(nome, 206, 24, "'Jersey 10', monospace"), "'Jersey 10', monospace", COR.amarelo, { contorno: COR.contorno });
    },
  };
}
const FALA_DO_LANCE: Partial<Record<JogadaT5, string>> = {
  JOGO_DE_ALA: 'No três quatro três, é o jogo de ala: o lateral corre o corredor inteiro e cruza.',
  CHEGADA: 'No quatro três três dois, a chegada: um meia aparece na área pra finalizar.',
  BLITZ: 'E no quatro dois quatro, o blitz: o time aperta a saída e rouba a bola lá na frente. Mas deixa espaço atrás.',
};

/** Os três níveis da Pressão: onde fica a linha do Time. */
function pressao(tela: TelaDeCartela): void {
  tela.titulo('Pressão');
  const niveis = [
    ['Alta', 'sobe e rouba perto do gol', 0.24, '#D9534F'],
    ['Normal', 'como sempre foi', 0.5, '#F2C14E'],
    ['Baixa', 'espera atrás, bem fechado', 0.76, '#5B8FD9'],
  ] as const;
  niveis.forEach(([nome, detalhe, altura, cor], k) => {
    const y = 78 + k * 112;
    tela.surge(0.4 + k * 1.4, () => {
      const { pin } = tela;
      pin.tabua(14, y, 242, 104);
      pin.r(24, y + 10, 76, 84, COR.contorno);
      pin.r(25, y + 11, 74, 82, COR.grama);
      pin.r(25, y + 52, 74, 1, COR.cal);
      pin.r(48, y + 11, 28, 9, COR.gramaFaixa);
      pin.r(48, y + 84, 28, 9, COR.gramaFaixa);
      const linha = y + 14 + altura * 70 + Math.round(Math.sin(tela.t * 3 + k));
      for (let i = 0; i < 4; i++) {
        pin.r(33 + i * 17, linha - 3, 7, 7, COR.contorno);
        pin.r(34 + i * 17, linha - 2, 5, 5, cor);
      }
      tela.display(nome, y + 38, 28, { x: 178, largura: 136, cor: COR.amarelo });
      apoio(tela, detalhe, y + 68, 13, { x: 178, largura: 142 });
    }, { dy: 12 });
  });
  tela.surge(4.8, () => tela.texto('Só na Liga: o Técnico escolhe no site', 432, 14, { cor: VERDE }));
}

const cenasDoCampo = (d: DadosDasNovidadesT5): Cena[] => [
  abertura(d, 'Novidades da temporada cinco: dentro de campo! Tem mais formação, e cada uma com a sua jogada.'),
  cartela(d, 'formacoes', 8, 'Agora são dez formações. Quatro são novas, pedidas no Mural de ideias: o quatro três três dois, o três quatro três, o cinco quatro um e o quatro dois quatro.', asDezFormacoes),
  ...(d.lances ?? []).map((l) => cenaDoLance(l, FALA_DO_LANCE[l.jogada] ?? DESCRICAO_DA_JOGADA_T5[l.jogada])),
  cartela(d, 'jogadas', 8, 'Qualquer time pode tentar qualquer jogada, mas a da sua formação sai bem mais. E o nome aparece na tela, embaixo do placar.', (tela) => {
    tela.titulo('Como funciona');
    tabuas(tela, [['Uma Jogada por Formação', 'são dez no total'], ['A sua sai mais', 'as outras, de vez em quando'], ['O nome aparece', 'embaixo do placar, na hora do lance']], 2);
  }),
  cartela(d, 'pressao', 9, 'E o técnico ganha mais uma escolha na Liga: a pressão. Alta, pra roubar a bola lá em cima. Normal. Ou baixa, pra esperar atrás. A alta ganha do toque curto, e sofre com a bola longa. A baixa é o contrário.', pressao),
  chamada(d, `Técnico, já vai pensando no plano! Começa hoje, no Mundial, às ${horaFalada(d.mundialAs, true)}.`, 'Começa hoje', `no Mundial da Mata, às ${d.mundialAs}h`),
];

// ---------------------------------------------------------------- 4. assistir


const MOLDURA = { x: 25, y: 70, w: 220, h: 330 };
function golEm3d(d: DadosDasNovidadesT5): (tela: TelaDeCartela) => void {
  return (tela) => {
    tela.titulo('Agora em 3D');
    const { x, y, w, h } = MOLDURA;
    tela.pin.r(x - 3, y - 3, w + 6, h + 6, COR.contorno);
    tela.pin.r(x - 2, y - 2, w + 4, h + 4, COR.madeiraLuz);
    const g = d.gol3d;
    const folha = imagens.get('gol3d');
    if (g && folha) {
      const k = Math.floor(tela.t * g.fps) % g.quadros;
      const lw = folha.width / g.colunas;
      const lh = folha.height / Math.ceil(g.quadros / g.colunas);
      const { ctx, px } = tela.pin;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(folha, (k % g.colunas) * lw, Math.floor(k / g.colunas) * lh, lw, lh, x * px, y * px, w * px, h * px);
      ctx.imageSmoothingEnabled = false;
    }
    tela.surge(1, () => apoio(tela, 'Imagem da Visão 3D do site', 422, 14, { cor: VERDE }));
  };
}

const cenasDeAssistir = (d: DadosDasNovidadesT5): Cena[] => [
  abertura(d, 'Novidades da temporada cinco: um novo jeito de assistir! O Varzeão agora também é em três dê.'),
  ...(d.gol3d ? [cartela(d, 'gol-3d', 9, 'Olha só! É o mesmo jogo, visto de dentro do campo. E depois do gol, ele passa de novo, bem devagar.', golEm3d(d))] : []),
  cartela(d, 'cameras', 9, 'E dá pra escolher a câmera. Em dois dê, ou três dê. Na TV, ou na tática, que mostra o campo inteiro. E dá pra seguir um jogador: a câmera vai atrás dele o jogo todo.', (tela) => {
    tela.titulo('Escolha a câmera');
    tabuas(tela, [['2D ou 3D', 'o pixel de sempre continua'], ['TV ou Tática', 'de perto ou o campo inteiro'], ['Seguir um Jogador', 'a câmera vai atrás da sua camisa']], 2.4);
  }),
  cartela(d, 'como', 8, 'É só abrir a partida no site ou no app, e tocar em três dê, embaixo do jogo. Vale no ao vivo e no replay, até dos jogos antigos.', (tela) => {
    tela.titulo('Como ver');
    tabuas(tela, [['1. Abra a Partida', 'no site ou no App'], ['2. Toque em 3D', 'nos botões embaixo do jogo'], ['No Ao Vivo e no Replay', 'até dos jogos antigos']], 2);
  }),
  chamada(d, `Libera hoje, no apito do primeiro jogo do Mundial, às ${horaFalada(d.mundialAs, true)}. Vem ver!`, 'Libera hoje', `às ${d.mundialAs}h, na estreia do Mundial`),
];

// ---------------------------------------------------------------- 5. Loja

const itemDaLoja = (codigo: string): Item => ITEM_POR_CODIGO.get(codigo)!;
const preco = (codigo: string) => `${PRECO_DO_ITEM[itemDaLoja(codigo).raridade]} Moedas`;

/** Uma linha por Item: o boneco com ele, o nome e o preço. */
function vitrine(tela: TelaDeCartela, itens: readonly (readonly [codigo: string, time: TimeId, nota: string])[]): void {
  const passo = Math.min(112, 356 / itens.length);
  itens.forEach(([codigo, time, nota], k) => {
    const y = 76 + k * passo;
    const item = itemDaLoja(codigo);
    tela.surge(0.4 + k * 1.3, () => {
      tela.pin.tabua(14, y, 242, passo - 8);
      const escala = Math.floor((passo - 20) / 16);
      const roupa = { ...uniforme(time, 'ATA', `loja-${codigo}`), ...vestir({ [item.encaixe]: codigo } as ItensEquipados, false) };
      boneco(tela.pin, Math.floor(tela.t * 1.5) % 4 === 3 ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO', roupa, 58 - escala * 6, y + (passo - 8 - escala * 16) / 2, escala);
      tela.display(item.nome, y + passo * 0.26, 22, { x: 172, largura: 150, cor: COR.amarelo });
      apoio(tela, preco(codigo), y + passo * 0.5, 14, { x: 172, largura: 150 });
      apoio(tela, nota, y + passo * 0.71, 12, { x: 172, largura: 150, cor: VERDE });
    }, { dy: 12 });
  });
}

function beiraDoCampo(tela: TelaDeCartela): void {
  tela.titulo('Para o Técnico');
  (['BEIRA_GUARDA_SOL', 'BEIRA_COOLER'] as const).forEach((codigo, k) => {
    const y = 84 + k * 166;
    const item = itemDaLoja(codigo);
    tela.surge(0.4 + k * 1.8, () => {
      const { ctx, px } = tela.pin;
      tela.pin.tabua(14, y, 242, 154);
      tela.pin.r(24, y + 12, 104, 130, COR.contorno);
      tela.pin.r(25, y + 13, 102, 128, COR.gramaFaixa);
      ctx.save();
      ctx.translate(30 * px, (y + 18) * px);
      desenharBeira(ctx as CanvasRenderingContext2D, item.estilo as BeiraDaLoja, 92 * px, 118 * px);
      ctx.restore();
      tela.display(item.nome, y + 56, 26, { x: 191, largura: 116, cor: COR.amarelo });
      apoio(tela, preco(codigo), y + 88, 15, { x: 191, largura: 116 });
    }, { dy: 12 });
  });
  tela.surge(4, () => tela.texto('Aparecem do lado dele, na beira do campo', 432, 14, { cor: VERDE }));
}

type QuemComemora = readonly (readonly [ComemoracaoDaT5, TimeId])[];
/** Um ciclo da comemoração (s): o tempo da festa do gol no jogo (ADR-0228). */
const CICLO_DA_FESTA = 3.1;

/** Uma placa com a comemoração acontecendo, o nome e o preço. */
function comemoracao(tela: TelaDeCartela, qual: ComemoracaoDaT5, time: TimeId, x: number, y: number, w: number, h: number): void {
  const { pin } = tela;
  const meio = x + w / 2;
  const alto = h - 54;
  pin.tabua(x, y, w, h);
  pin.r(x + 6, y + 6, w - 12, alto + 2, COR.contorno);
  pin.r(x + 7, y + 7, w - 14, alto, COR.grama);
  const caixa = CAIXA_DA_T5[qual];
  const e = Math.max(1, Math.floor(Math.min((w - 16) / caixa.w, (alto - 2) / caixa.h)));
  const q = quadroDaComemoracao(qual, Math.min(0.999, ((tela.t % CICLO_DA_FESTA) / CICLO_DA_FESTA) * 1.2), time);
  const x0 = Math.round(meio - (caixa.x + caixa.w / 2) * e);
  const y0 = Math.round(y + 7 + alto / 2 - (caixa.y + caixa.h / 2) * e);
  const efeito = (pontos: readonly (readonly [number, number, string])[] = []) => pontos.forEach(([px, py, cor]) => pin.r(x0 + px * e, y0 + (py - q.pulo) * e, e, e, COR_DO_EFEITO[cor]!));
  efeito(q.efeito?.atras);
  boneco(pin, q.pose, uniforme(time, 'ATA', `comemora-${qual}`), x0, y0 - q.pulo * e, e);
  efeito(q.efeito?.frente);
  const codigo = `COMEMORACAO_${qual}`;
  tela.display(itemDaLoja(codigo).nome, y + h - 32, w > 150 ? 24 : 19, { x: meio, largura: w - 14, cor: COR.amarelo });
  apoio(tela, preco(codigo), y + h - 13, w > 150 ? 14 : 12, { x: meio, largura: w - 14 });
}

/** Duas grandes, uma embaixo da outra. */
const duasComemoracoes = (titulo: string, quem: QuemComemora) => (tela: TelaDeCartela): void => {
  tela.titulo(titulo);
  quem.forEach(([qual, time], k) => tela.surge(0.3 + k * 0.6, () => comemoracao(tela, qual, time, 14, 72 + k * 196, 242, 188), { dy: 12 }));
};

/** Quatro em grade. */
const quatroComemoracoes = (titulo: string, quem: QuemComemora) => (tela: TelaDeCartela): void => {
  tela.titulo(titulo);
  quem.forEach(([qual, time], k) => tela.surge(0.3 + k * 0.4, () => comemoracao(tela, qual, time, 12 + (k % 2) * 126, 76 + Math.floor(k / 2) * 178, 120, 170), { dy: 12 }));
};

const cenasDaLoja = (d: DadosDasNovidadesT5): Cena[] => [
  abertura(d, 'Novidades da temporada cinco: chegou o verão na loja!'),
  cartela(d, 'verao', 9, 'Óculos escuros, protetor no nariz e chapéu de pescador. Vinte moedas cada, e só em janeiro!', (tela) => {
    tela.titulo('Só em janeiro');
    vitrine(tela, [['ROSTO_OCULOS', 'ONC', 'só em janeiro'], ['ROSTO_PROTETOR', 'ARA', 'só em janeiro'], ['CHAPEU_PESCADOR', 'JAC', 'só em janeiro']]);
  }),
  cartela(d, 'comemoracoes-ja', 11, 'E tem comemoração nova! O boxe na bandeirinha: ele bate, mas ela revida. E o peixinho, que volta com um peixe na cabeça. Cem moedas cada.', duasComemoracoes('Já na Loja', [['BOXE', 'TUC'], ['PEIXINHO', 'JAC']])),
  cartela(d, 'tecnico', 8, 'O técnico também entrou no clima: guarda-sol e cooler, na beira do campo. Todo mundo vê durante o jogo.', beiraDoCampo),
  cartela(d, 'comemoracoes-epicas', 11, 'Na rodada quatro da Liga, chegam as épicas: o pulo do trovão, que racha o chão. E o robô, que entra em curto-circuito. Duzentas moedas cada.', duasComemoracoes('Na Rodada 4 da Liga', [['TROVAO', 'LEA'], ['ROBO', 'CAP']])),
  cartela(d, 'comemoracoes-mais', 7, 'E no mesmo dia: o surfe, a selfie, o que frio, e a meditação.', quatroComemoracoes('E mais quatro', [['SURFE', 'JAC'], ['SELFIE', 'ONC'], ['FRIO', 'ARA'], ['MEDITACAO', 'PRE']])),
  cartela(d, 'exclusivos', 8, 'Tem também a faixa da temporada cinco, que só sai nesta temporada. E, na rodada quatro, a coroa do colecionador, só pra quem tem três títulos.', (tela) => {
    tela.titulo('Pra poucos');
    vitrine(tela, [['FAIXA_T5', 'CAP', 'só na Temporada 5'], ['CHAPEU_COROA', 'BOT', 'Rodada 4, com 3 Títulos']]);
  }),
  chamada(d, 'A loja é a sacola, no topo do site e do app. É só visual: em campo, todo mundo é igual!', 'Já na Loja', 'na sacola, no topo do site e do App'),
];

// ---------------------------------------------------------------- roteiro

const CENAS: Record<ReelsDaT5, (d: DadosDasNovidadesT5) => Cena[]> = { CONTA: cenasDaConta, LIGA: cenasDaLiga, CAMPO: cenasDoCampo, ASSISTIR: cenasDeAssistir, LOJA: cenasDaLoja };

type SegmentoDaT5 = Segmento & { cena: Cena };

export class RoteiroNovidadesT5 extends RoteiroEmSequencia<SegmentoDaT5> {
  constructor(
    readonly dados: DadosDasNovidadesT5,
    minimos: MinimosDaNarracao = {},
  ) {
    super(emSequencia(CENAS[dados.reels](dados), (cena, i) => Math.max(cena.base, (minimos[i]?.antes ?? 0) + 0.4), (cena, tempo) => ({ tipo: 'ABERTURA', cena, ...tempo })));
  }
}

export const narracaoDasNovidadesT5 = (roteiro: RoteiroNovidadesT5): (Fala & { narrador: string })[] =>
  roteiro.segmentos.map(({ cena, inicio, fim }, i) => ({
    id: `novidades-t5-${roteiro.dados.reels.toLowerCase()}-${i}`,
    texto: cena.fala, inicio: inicio + 0.35, limite: fim, tom: cena.animado ? 'animado' : 'normal', segmento: i, parte: 'antes', narrador: NARRADOR[roteiro.dados.reels],
  }));

export function desenharQuadroNovidadesT5(ctx: CanvasRenderingContext2D, roteiro: RoteiroNovidadesT5, tVideo: number, o: { escudo?: CanvasImageSource } = {}): void {
  const q = roteiro.em(tVideo);
  ctx.clearRect(0, 0, COLUNAS * 4, LINHAS * 4);
  q.segmento.cena.desenhar({ ctx, t: q.tempo, tVideo, escudo: o.escudo });
  escurecerTela(ctx, q.escurecer);
}
