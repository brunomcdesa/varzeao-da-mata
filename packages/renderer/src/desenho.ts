/**
 * Desenha um EstadoQuadro num canvas 9:16 (1080×1920 no vídeo; qualquer tamanho no site,
 * pois tudo é medido na grade lógica de 270 colunas de pixel.ts).
 *
 * Linguagem visual: várzea em pixel art. Placar de tábua com plaquinhas penduradas,
 * campo com terrão e cal, mata em volta e faixa de torcida no gol.
 */
import { COR_DO_EFEITO } from './comemoracoesT4.js';
import { FALA_DO_TIME, IDENTIDADE, NOME_DA_JOGADA_T5, NOME_DO_GRUPO, NOME_DO_PERFIL_DO_JUIZ, POR_EXTENSO, brigaDoTime, nomeDaRodadaDaBriga, ehUltimaRodada, necessidadeNaBriga, necessidadeNoRebaixamento, valeAPermanencia, situacoesNaBriga, situacoesNoRebaixamento, textoDaNecessidade, textoDaNecessidadeNoRebaixamento, type BrigaPeloMataMata, type ItensEquipados, type Posicao, type PosicaoT4, type SituacaoNaBriga, type TimeId, type UniformeDoTime, type PecasDoUniforme } from '@liga/shared';
import type { Lado } from '@liga/sim';
import { desenharTecnicos, type TecnicoNoJogo } from './tecnico.js';
import { CAMPO, cenario } from './cenario.js';
import { desenharEstadio } from './estadios.js';
import { COLUNAS, COR, LINHAS, Pincel, contraste, ruido } from './pixel.js';
import { ALTURA_DAS_ESTRELAS, ALTURA_ESCUDO, LARGURA_ESCUDO, escudo, estrelasDoEscudo } from './escudos.js';
import { ALTURA_SPRITE, LARGURA_SPRITE, MAO_DO_APITO, aparencia, escolherPose, escolherPoseT5, espelharNoSprite, passosPorSegundo, SALTO_DO_CABECEIO, itensDe, quadroDaComemoracao, sprite, vestir, type Pose, type Visual } from './sprites.js';
import { VELOCIDADE_AO_VIVO, type CartaoNoJogo, type EstadoQuadro, type JogadorNoQuadro, type Ponto } from './timeline.js';
import { visualDoJuiz, type JuizNoQuadro } from './juiz.js';
import { desenharArquibancada, desenharCartao, desenharClimaNoAr, desenharClimaNoChao, desenharCloseDaTorcida } from './arquibancada.js';
import { segundoUniforme } from './clima.js';
import type { SuspensaoNaPartida } from './suspensao.js';
import { faixaNosCorridos, plaquinhasNosCorridos } from './brigaCorridos.js';

export interface OpcoesDesenho {
  times: Record<Lado, TimeId>;
  /** @ de cada lugar da Escalação; null = Jogador da Base. */
  nomes: Record<Lado, (string | null)[]>;
  /** Apelido de cada lugar (ADR-0014): o que aparece escrito. Sem ele, o @. O boneco segue pelo @. */
  apelidos?: Record<Lado, (string | null)[]>;
  /** Número da camisa de cada lugar, escolhido pelo dono (null = camisa lisa). Só aparece de costas. */
  numeros?: Record<Lado, (number | null)[]>;
  /** Itens equipados de cada lugar na hora da Escalação (ADR-0101). Sem isso, os de agora. */
  itens?: Record<Lado, (ItensEquipados | null)[]>;
  /** Uniforme montado de cada lado, congelado na Escalação (ADR-0153). Sem ele, o de sempre. */
  uniformes?: Partial<Record<Lado, UniformeDoTime>>;
  /** Fonte dos números e letreiros (precisa estar carregada na página). Padrão: Jersey 10. */
  fonteDisplay?: string;
  /** Fonte dos nomes. Padrão: Pixelify Sans. */
  fonteTexto?: string;
  /** Última Rodada da Fase de Liga (ADR-0053): faixa "Última Rodada" e situação de cada Time. */
  briga?: BrigaPeloMataMata | null;
  /** Reels (ADR-0072): câmera que segue a jogada. No site (ADR-0095), parada no campo inteiro, só para o tremor. Sem ela, nada de efeito de momento. */
  camera?: Camera;
  /** Reels (ADR-0072): posições anteriores da bola (da mais antiga à mais nova), para o rastro. */
  rastro?: { pos: Ponto; altura: number; cabeca?: number }[];
  /** Reels (ADR-0074): sem o letreiro do lance (o cartão gigante já está na tela). */
  semLetreiro?: boolean;
  /** Grito da Temporada de cada lado (ADR-0112). Sem ele, o Grito de guerra de sempre. */
  gritos?: Partial<Record<Lado, string>>;
  /**
   * Técnico de cada lado (ADR-0111), como a Escalação guardou. Presente (mesmo vazio) a partir da
   * T3: desenha a área técnica; o lado sem Técnico fica com a beira vazia.
   */
  tecnicos?: Partial<Record<Lado, TecnicoNoJogo>>;
  /** Capitão de cada lado (ADR-0112): o lugar dele na Escalação, para a Braçadeira. */
  capitaes?: Partial<Record<Lado, number>>;
  /** Cartões (ADR-0116): quem chegou pendurado, para o cartão gigante dizer "Fora do próximo jogo". */
  suspensao?: SuspensaoNaPartida | null;
  /** Arquibancada natalina: gorros e pisca-pisca (ADR-0177, jogos de 18 a 25/12). */
  natal?: boolean;
  /** De quem é o Estádio (ADR-0231): o mandante, nos jogos com mando. Sem ele, o Campo do Varzeão. */
  estadio?: TimeId | null;
  /** Seguir um Jogador: quem a câmera acompanha (ocupante), com a marca no chão e a seta em cima. */
  seguindo?: { lado: Lado; ocupante: number } | null;
}

/**
 * Câmera do Reels (ADR-0072): centro (grade lógica) e zoom. `tremor` desloca a imagem no gol
 * (grade lógica) e `flash` (0 a 1) clareia a tela no instante do gol.
 */
export interface Camera {
  cx: number;
  cy: number;
  zoom: number;
  tremor?: Ponto;
  flash?: number;
  /** Onze em campo (T4): escala do boneco no campo (sem ela, ESCALA_BONECO). */
  escalaBoneco?: number;
}

/** Tamanho do pixel do boneco em pixels lógicos. */
export const ESCALA_BONECO = 1.5;
/**
 * Escala do boneco no quadro que está sendo desenhado. Onze em campo (T4, ADR-0148): a câmera
 * pode pedir bonecos menores no campo (`Camera.escalaBoneco`) para o campo parecer maior e os
 * bonecos ficarem, na tela, do tamanho de sempre, com mais espaço entre eles.
 */
let escalaAtual = ESCALA_BONECO;

export const FONTE_DISPLAY = '"Jersey 10", sans-serif';
export const FONTE_TEXTO = '"Pixelify Sans", sans-serif';

/** Escurece tudo menos um círculo de luz, em degraus de pixel (a comemoração do gol, ADR-0228). */
export function desenharHolofote(pin: Pincel, c: Ponto, raio: number, forca: number): void {
  if (forca <= 0.01) return;
  const { ctx, px } = pin;
  const passo = 3;
  ctx.save();
  ctx.fillStyle = `rgba(12,14,30,${(forca / 2).toFixed(3)})`;
  for (const r of [raio, raio * 1.35]) {
    ctx.beginPath();
    for (let y = 0; y < LINHAS; y += passo) {
      const dy = y + passo / 2 - c.y;
      const meia = Math.abs(dy) < r ? Math.round(Math.sqrt(r * r - dy * dy) / passo) * passo : 0;
      const [a, b] = [Math.max(0, Math.min(COLUNAS, Math.round(c.x) - meia)), Math.max(0, Math.min(COLUNAS, Math.round(c.x) + meia))];
      if (a > 0) ctx.rect(0, y * px, a * px, passo * px);
      if (b < COLUNAS) ctx.rect(b * px, y * px, (COLUNAS - b) * px, passo * px);
    }
    ctx.fill();
  }
  ctx.restore();
}

/** Ponto do campo (0–1) na grade lógica. */
export const noCampo = (p: Ponto): Ponto => ({ x: CAMPO.x + p.x * CAMPO.w, y: CAMPO.y + p.y * CAMPO.h });

export function desenharQuadro(ctx: CanvasRenderingContext2D, estado: EstadoQuadro, o: OpcoesDesenho): void {
  const pin = new Pincel(ctx);
  const texto = o.fonteTexto ?? FONTE_TEXTO;

  ctx.imageSmoothingEnabled = false;
  // Câmera (Reels, ADR-0072): o campo e tudo que está nele passam pela câmera; placar e letreiros não.
  const cam = o.camera;
  escalaAtual = cam?.escalaBoneco ?? ESCALA_BONECO;
  // Sombra e nomes acompanham o boneco menor (campo maior).
  const k = escalaAtual / ESCALA_BONECO;
  const naTela = (p: Ponto): Ponto => (cam ? { x: (p.x - cam.cx) * cam.zoom + COLUNAS / 2 + (cam.tremor?.x ?? 0), y: (p.y - cam.cy) * cam.zoom + LINHAS / 2 + (cam.tremor?.y ?? 0) } : p);
  ctx.save();
  if (cam) {
    // Fundo da mata atrás de tudo, para o tremor não mostrar borda vazia.
    pin.r(0, 0, COLUNAS, LINHAS, COR.mata);
    const origem = naTela({ x: 0, y: 0 });
    ctx.translate(Math.round(origem.x * pin.px), Math.round(origem.y * pin.px));
    ctx.scale(cam.zoom, cam.zoom);
  }
  ctx.drawImage(cenario(), 0, 0, COLUNAS * pin.px, LINHAS * pin.px);
  if (o.estadio) desenharEstadio(pin, o.estadio);
  if (cam) desenharRedeBalancando(pin, estado);
  // Temporada 2 (ADR-0019): Arquibancada nas laterais e lama ou poças no gramado.
  if (estado.t2) {
    desenharArquibancada(pin, estado, o.times, o.natal, o.estadio);
    desenharTecnicos(pin, estado, o.times, o.tecnicos, escalaAtual);
    desenharClimaNoChao(pin, estado);
  }

  // Sombras primeiro, depois Jogadores de cima para baixo (quem está mais embaixo fica na frente).
  const fase = Math.floor(estado.t / 1.1);
  const ordem = [...estado.jogadores].sort((a, b) => a.pos.y - b.pos.y);
  // O juiz (T2, ADR-0054) entra na mesma ordem de profundidade, com a sua sombra.
  const juiz = estado.juiz;
  if (estado.t5) {
    // T5 (ADR-0213): sombra oval que encolhe e clareia quando o boneco sobe.
    for (const j of ordem) desenharSombraT5(pin, noCampo(j.pos), k, puloT5(j, estado.t));
    if (juiz) desenharSombraT5(pin, noCampo(juiz.pos), k, 0);
  } else {
    for (const p of [...ordem.map((j) => noCampo(j.pos)), ...(juiz ? [noCampo(juiz.pos)] : [])]) {
      pin.r(p.x - 6 * k, p.y - k, 12 * k, 3 * k, 'rgba(0,0,0,0.28)');
    }
  }
  const seguido = o.seguindo ? ordem.find((j) => ehOSeguido(j, o)) : undefined;
  if (seguido) desenharMarcaDoSeguido(pin, noCampo(seguido.pos), k);
  const bolaChao = noCampo(estado.bola);
  const giro = estado.t5 ? giroDaBola(estado) : undefined;
  if (giro) desenharSombraDaBolaT5(pin, bolaChao, Math.max(estado.bolaAltura, estado.bolaNaCabeca ?? 0));
  else pin.r(bolaChao.x - 3, bolaChao.y, 6, 2, 'rgba(0,0,0,0.35)');
  if (estado.t5) for (const j of ordem) desenharPoeiraT5(pin, j, estado.t);
  else if (cam) for (const j of ordem) if (j.acao === 'CARRINHO') desenharPoeira(pin, j, estado.t);
  if (o.rastro) {
    // Rastro de fogo (ADR-0224): em todo chute de quem tem o Item; no gol, maior.
    const { chute } = estado;
    const autor = chute && estado.jogadores.find((j) => !j.saindo && j.slot.lado === chute.de.lado && j.slot.indice === chute.de.indice);
    desenharRastro(pin, o.rastro, autor && visualDe(autor, o, estado).rastroDeFogo ? (chute.gol ? 'GOL' : 'CHUTE') : null);
  }

  const naCabeca = estado.bolaNaCabeca ?? 0;
  const bolaAlta = estado.bolaAltura > 0.08 || naCabeca > 0.1;
  if (!bolaAlta) desenharBola(pin, bolaChao, 0, giro);
  let juizDesenhado = !juiz;
  for (const j of ordem) {
    if (!juizDesenhado && juiz!.pos.y < j.pos.y) {
      desenharJuiz(pin, juiz!, o, fase, estado);
      juizDesenhado = true;
    }
    desenharJogador(pin, j, o, fase, estado);
  }
  if (!juizDesenhado) desenharJuiz(pin, juiz!, o, fase, estado);
  // Comemoração em destaque (ADR-0228): o resto do campo escurece e quem marcou fica por cima de todos.
  const festa = estado.festa && estado.festa.peso > 0 ? estado.festa : undefined;
  const autor = festa && ordem.find((j) => !j.saindo && j.slot.lado === festa.slot.lado && j.slot.indice === festa.slot.indice);
  if (festa && autor) {
    const p = noCampo(autor.pos);
    desenharHolofote(pin, { x: p.x, y: p.y - 9 * k }, 36 * k, 0.34 * festa.peso);
    desenharJogador(pin, autor, o, fase, estado);
  }
  // Sem câmera, os @ vão junto com o campo. Com câmera (Reels), saem depois, no tamanho de sempre.
  // Na disputa de pênaltis, só o nome de quem está na área (cobrador e goleiro): a roda fica limpa.
  const comNome = ordem.filter((j) => (festa && festa.peso > 0.4 ? j === autor : !estado.penaltis || j.pos.y < 0.3));
  if (!cam) for (const j of comNome) desenharNome(pin, j, o, texto, noCampo(j.pos), 6, estado.cartoes);
  if (bolaAlta) desenharBola(pin, { x: bolaChao.x, y: bolaChao.y - naCabeca * (estado.t5 ? ALTURA_DO_CABECEIO_T5 : ALTURA_DO_CABECEIO) * escalaAtual }, estado.bolaAltura, giro);
  if (juiz) desenharCartaoDoJuiz(pin, juiz);
  if (estado.t2) desenharCartao(pin, estado, noCampo);
  ctx.restore();
  // Reels (ADR-0073): o @ de todos, no tamanho de sempre, logo abaixo do boneco já com zoom.
  if (cam) for (const j of comNome) desenharNome(pin, j, o, texto, naTela(noCampo(j.pos)), 4 + 2 * cam.zoom * k, estado.cartoes);
  if (cam && seguido) {
    desenharSetaDoSeguido(pin, naTela(noCampo(seguido.pos)), ALTURA_SPRITE * escalaAtual * cam.zoom, estado.t);
    if (!estado.destaque) desenharSetaDaBola(pin, naTela(bolaChao));
  }
  escalaAtual = ESCALA_BONECO;
  if (estado.t2) desenharClimaNoAr(pin, estado);
  if (cam?.flash) pin.r(0, 0, COLUNAS, LINHAS, `rgba(255,250,235,${(0.45 * cam.flash).toFixed(3)})`);

  desenharPlacarELetreiros(pin, estado, o);
}

/** O que fica por cima do campo, igual na visão TV e na Visão 3D: placar, letreiros e close da torcida. */
export function desenharPlacarELetreiros(pin: Pincel, estado: EstadoQuadro, o: OpcoesDesenho): void {
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  desenharPlacar(pin, estado, o, display, texto);
  if (estado.penaltis) desenharFaixaDosPenaltis(pin, estado, o, display, texto);
  if (estado.destaque && !o.semLetreiro) desenharDestaque(pin, estado, o, display, texto);
  else if (estado.trocas) desenharLetreiroDaTroca(pin, estado, o, display, texto);
  if (estado.t2) desenharCloseDaTorcida(pin, estado, o.times, texto, lugarDoLetreiroDoGol(estado.destaque?.golEmCima ?? true), o.gritos, o.natal);
}

export function visualDe(j: JogadorNoQuadro, o: OpcoesDesenho, e?: EstadoQuadro): Visual {
  const quem = j.ocupante ?? j.slot.indice;
  const nome = o.nomes[j.slot.lado][quem] ?? `base-${j.slot.lado}-${quem}`;
  const v = {
    ...visualDoJogador(o.times[j.slot.lado], j.posicao, nome, o.uniformes?.[j.slot.lado]),
    numero: o.numeros?.[j.slot.lado][quem] ?? null,
    ...(o.itens ? vestir(o.itens[j.slot.lado][quem], j.posicao === 'GOL') : {}),
    // Braçadeira (ADR-0112): o Capitão da Escalação (reserva que entra não herda).
    ...(o.capitaes?.[j.slot.lado] === quem ? { bracadeira: true } : {}),
  };
  // T2: o visitante usa o segundo uniforme quando as camisas se confundem (o goleiro não muda).
  if (e?.t2?.segundoUniforme === j.slot.lado && j.posicao !== 'GOL') {
    // Uniforme 2 montado (ADR-0153); sem ele, o automático de sempre.
    const u2 = o.uniformes?.[j.slot.lado]?.uniforme2;
    if (u2) return { ...v, ...pecasNoBoneco(u2) };
    const rival = o.times[j.slot.lado === 'mandante' ? 'visitante' : 'mandante'];
    return { ...v, ...segundoUniforme(o.times[j.slot.lado], rival), modelo: 'CLASSICA' };
  }
  return v;
}

/**
 * Uniformes montados agora (ADR-0153), por Time: só para os bonecos do site fora da Partida (Card,
 * Elenco, Loja). A Partida usa o congelado na Escalação (OpcoesDesenho.uniformes), nunca este.
 */
const uniformesAgora = new Map<TimeId, UniformeDoTime>();
export function definirUniformes(lista: Partial<Record<TimeId, UniformeDoTime>>): void {
  uniformesAgora.clear();
  for (const [t, u] of Object.entries(lista)) if (u) uniformesAgora.set(t as TimeId, u);
}
export const uniformeAgora = (time: TimeId): UniformeDoTime | null => uniformesAgora.get(time) ?? null;

const pecasNoBoneco = (p: PecasDoUniforme): Pick<Visual, 'camisa' | 'detalhe' | 'calcao' | 'meiao' | 'modelo'> => ({ camisa: p.camisa, detalhe: p.detalhe, calcao: p.calcao, meiao: p.meiao, modelo: p.modelo });

/**
 * Uniforme do Time (goleiro com as cores invertidas) e pele/cabelo fixos pelo @ ("@rafa"). Com o
 * uniforme montado (ADR-0153), a linha veste o Uniforme 1 e o goleiro a cor dele, sempre lisa,
 * com a luva na cor principal do Time.
 */
export function visualDoJogador(time: TimeId, posicao: PosicaoT4, nome: string, uniforme?: UniformeDoTime | null): Visual {
  const id = IDENTIDADE[time];
  const goleiro = posicao === 'GOL';
  const pecas = !uniforme
    ? { camisa: goleiro ? id.secundaria : id.primaria, detalhe: goleiro ? id.primaria : id.secundaria, calcao: goleiro ? '#2B2B2B' : id.secundaria, meiao: goleiro ? id.secundaria : id.primaria }
    : !goleiro
      ? pecasNoBoneco(uniforme.uniforme1)
      : uniforme.goleiro
        ? { camisa: uniforme.goleiro, detalhe: uniforme.uniforme1.camisa, calcao: '#2B2B2B', meiao: uniforme.goleiro, modelo: 'LISA' as const }
        : { camisa: id.secundaria, detalhe: id.primaria, calcao: '#2B2B2B', meiao: id.secundaria };
  return { ...pecas, ...aparencia(nome), ...itensDe(nome, goleiro) };
}

const ehOSeguido = (j: JogadorNoQuadro, o: OpcoesDesenho): boolean => !!o.seguindo && !j.saindo && j.slot.lado === o.seguindo.lado && (j.ocupante ?? j.slot.indice) === o.seguindo.ocupante;

/** Anel amarelo no chão, embaixo de quem a câmera segue. */
function desenharMarcaDoSeguido(pin: Pincel, p: Ponto, k: number): void {
  const [w, h] = [20 * k, 8 * k];
  const e = Math.max(1, 1.5 * k);
  const [x, y] = [p.x - w / 2, p.y - h / 2 + k];
  pin.r(x + 3 * k, y, w - 6 * k, e, COR.amarelo);
  pin.r(x + 3 * k, y + h - e, w - 6 * k, e, COR.amarelo);
  pin.r(x, y + 2 * k, e, h - 4 * k, COR.amarelo);
  pin.r(x + w - e, y + 2 * k, e, h - 4 * k, COR.amarelo);
  pin.r(x + e, y + e, 2 * k, e, COR.amarelo);
  pin.r(x + w - e - 2 * k, y + e, 2 * k, e, COR.amarelo);
  pin.r(x + e, y + h - 2 * e, 2 * k, e, COR.amarelo);
  pin.r(x + w - e - 2 * k, y + h - 2 * e, 2 * k, e, COR.amarelo);
}

/** Seta em cima da cabeça de quem a câmera segue (grade da tela). */
export function desenharSetaDoSeguido(pin: Pincel, p: Ponto, altura: number, t: number): void {
  const y = p.y - altura - 11 + (Math.floor(t / 10) % 2);
  for (const [dx, dy, w] of [[-5, 0, 11], [-4, 2, 9], [-3, 4, 7], [-2, 6, 5]] as const) pin.r(p.x + dx, y + dy, w, 3, COR.contorno);
  for (const [dx, dy, w] of [[-4, 1, 9], [-3, 2, 7], [-2, 4, 5], [-1, 6, 3]] as const) pin.r(p.x + dx, y + dy, w, 2, COR.amarelo);
}

/** Bola fora da tela (a câmera está no Jogador): uma bolinha na beira mostra para que lado ela está. */
export function desenharSetaDaBola(pin: Pincel, p: Ponto): void {
  if (p.x >= 0 && p.x <= COLUNAS && p.y >= 62 && p.y <= LINHAS) return;
  const x = Math.min(COLUNAS - 13, Math.max(13, p.x));
  const y = Math.min(LINHAS - 13, Math.max(76, p.y));
  pin.r(x - 10, y - 8, 20, 16, COR.contorno);
  pin.r(x - 8, y - 10, 16, 20, COR.contorno);
  pin.r(x - 8, y - 8, 16, 16, COR.amarelo);
  desenharBola(pin, { x, y: y + 5 }, 0);
}

function desenharJogador(pin: Pincel, j: JogadorNoQuadro, o: OpcoesDesenho, fase: number, e?: EstadoQuadro): void {
  const p = noCampo(j.pos);
  const olhar = { x: j.olhar.x - j.pos.x, y: j.olhar.y - j.pos.y };
  const visual = visualDe(j, o, e);
  // Comemoração de gol da Loja (ADR-0101): só quem marcou, no começo do destaque do gol.
  const gol = e?.destaque?.tipo === 'GOL' && !e.destaque.penalti ? e.destaque : null;
  const comemora = visual.comemoracao && gol && j.acao === 'COMEMORANDO' && gol.protagonista.lado === j.slot.lado && gol.protagonista.indice === j.slot.indice && gol.progresso < FIM_DA_COMEMORACAO;
  // T5 (ADR-0228): a comemoração dura mais, e o jogo espera.
  const festa = e?.festa?.slot.lado === j.slot.lado && e.festa.slot.indice === j.slot.indice && !j.saindo ? e.festa : null;
  if (festa && visual.comemoracao && festa.f >= 0) return desenharComemoracao(pin, j, visual, Math.min(1, festa.f * 1.2), o.times[j.slot.lado]);
  if (comemora && !e?.t5) return desenharComemoracao(pin, j, visual, gol.progresso / FIM_DA_COMEMORACAO, o.times[j.slot.lado]);
  const escolha = e?.t5 ? poseT5(j, e.t) : escolherPose(j.acao, j.vel, olhar, fase + j.slot.indice);
  const { pose, pulo } = escolha;
  // De costas, com número, o sprite já vem virado: espelhar o canvas inverteria o número.
  const noSprite = espelharNoSprite(pose, visual.numero, escolha.espelhar);
  const espelhar = escolha.espelhar && !noSprite;
  const img = sprite(pose, visual, noSprite);
  // 1 pixel do boneco = 1,5 pixel lógico (6 px no vídeo de 1080).
  const s = pin.px * escalaAtual;
  const x = Math.round(p.x * pin.px - (LARGURA_SPRITE / 2) * s);
  const y = Math.round((p.y + 1) * pin.px - ALTURA_SPRITE * s - pulo * s);
  const c = pin.ctx;
  c.save();
  if (espelhar) {
    c.translate(x + LARGURA_SPRITE * s, y);
    c.scale(-1, 1);
    c.drawImage(img, 0, 0, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
  } else {
    c.drawImage(img, x, y, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
  }
  c.restore();
}

/** Parte do destaque do gol que a comemoração da Loja ocupa (o destaque dura 75 s de jogo: uns 20 s, cerca de 1 s no vídeo). */
const FIM_DA_COMEMORACAO = 0.27;

function desenharComemoracao(pin: Pincel, j: JogadorNoQuadro, visual: Visual, f: number, time: TimeId): void {
  const q = quadroDaComemoracao(visual.comemoracao!, f, time);
  const p = noCampo(j.pos);
  const img = sprite(q.pose, visual);
  const s = pin.px * escalaAtual;
  const c = pin.ctx;
  c.save();
  // Gira em volta do meio do boneco, que fica no lugar de sempre (o pé em `p`).
  c.translate(Math.round(p.x * pin.px), Math.round((p.y + 1) * pin.px - (ALTURA_SPRITE / 2) * s - q.pulo * s));
  if (q.angulo) c.rotate(q.angulo);
  if (q.espelhar) c.scale(-1, 1);
  // Imitar o bicho (ADR-0155): o efeito em volta, em pixels do boneco a partir do canto dele.
  const efeito = (pontos: readonly (readonly [number, number, string])[]) => {
    for (const [x, y, cor] of pontos) {
      c.fillStyle = COR_DO_EFEITO[cor] ?? '#ffffff';
      c.fillRect((x - LARGURA_SPRITE / 2) * s, (y - ALTURA_SPRITE / 2) * s, s, s);
    }
  };
  if (q.efeito) efeito(q.efeito.atras);
  c.drawImage(img, (-LARGURA_SPRITE / 2) * s, (-ALTURA_SPRITE / 2) * s, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
  if (q.efeito) efeito(q.efeito.frente);
  c.restore();
}

/** Canto superior esquerdo do boneco na grade lógica (o pé fica em `p`). */
function cantoDoBoneco(pin: Pincel, p: Ponto, pulo: number): { x: number; y: number; s: number } {
  const s = pin.px * escalaAtual;
  return { x: Math.round(p.x * pin.px - (LARGURA_SPRITE / 2) * s), y: Math.round((p.y + 1) * pin.px - ALTURA_SPRITE * s - pulo * s), s };
}

/** O juiz: corre como os Jogadores e, na falta, vira de frente com o braço levantado. */
function desenharJuiz(pin: Pincel, j: JuizNoQuadro, o: OpcoesDesenho, fase: number, e: EstadoQuadro): void {
  const p = noCampo(j.pos);
  const visual = visualDoJuiz(o.times, e.t2?.segundoUniforme ?? null, j.seed);
  const gesto = j.acao === 'APITO' || j.acao === 'CARTAO' || j.acao === 'PLACA';
  const olhar = { x: j.olhar.x - j.pos.x, y: j.olhar.y - j.pos.y };
  const { pose, espelhar, pulo } = gesto
    ? { pose: 'FRENTE_APITO' as Pose, espelhar: false, pulo: 0 }
    : e.t5
      ? escolherPoseT5(j.acao === 'CORRENDO' ? 'CORRENDO' : 'PARADO', j.vel, olhar, passoDaCorrida(j.vel, e.t, 0.21), undefined, { velocidadeNaTela: naTelaPorSegundo(j.vel) })
      : escolherPose(j.acao === 'CORRENDO' ? 'CORRENDO' : 'PARADO', j.vel, olhar, fase + 3);
  const img = sprite(pose, visual);
  const { x, y, s } = cantoDoBoneco(pin, p, pulo);
  const c = pin.ctx;
  c.save();
  if (espelhar) {
    c.translate(x + LARGURA_SPRITE * s, y);
    c.scale(-1, 1);
    c.drawImage(img, 0, 0, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
  } else {
    c.drawImage(img, x, y, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
  }
  c.restore();
}

/** Cartão na mão levantada do juiz, desenhado por cima de todos (não some atrás de ninguém). */
function desenharCartaoDoJuiz(pin: Pincel, j: JuizNoQuadro): void {
  if (j.acao === 'PLACA') return desenharPlacaDoJuiz(pin, j);
  if (j.acao !== 'CARTAO' || !j.cartao) return;
  const { x, y } = cantoDoBoneco(pin, noCampo(j.pos), 0);
  {
    const mx = x / pin.px + MAO_DO_APITO.x * escalaAtual - 1.5;
    const my = y / pin.px + MAO_DO_APITO.y * escalaAtual - 9;
    pin.r(mx - 1, my - 1, 7, 10, COR.contorno);
    pin.r(mx, my, 5, 8, j.cartao === 'VERMELHO' ? '#D7263D' : '#F6D02F');
    pin.r(mx, my, 5, 1, 'rgba(255,255,255,0.5)');
  }
}

/**
 * Placa de Substituição (ADR-0061) na mão levantada do juiz: preta, com a seta verde (entra)
 * em cima e a vermelha (sai) embaixo.
 */
function desenharPlacaDoJuiz(pin: Pincel, j: JuizNoQuadro): void {
  const { x, y } = cantoDoBoneco(pin, noCampo(j.pos), 0);
  const mx = x / pin.px + MAO_DO_APITO.x * escalaAtual - 5;
  const my = y / pin.px + MAO_DO_APITO.y * escalaAtual - 15;
  pin.r(mx - 1, my - 1, 14, 16, COR.contorno);
  pin.r(mx, my, 12, 14, '#1E1E1E');
  // Seta verde para cima (entra) e vermelha para baixo (sai).
  for (let k = 0; k < 3; k++) pin.r(mx + 6 - k, my + 1 + k, 1 + 2 * k, 1, '#3DDC64');
  pin.r(mx + 5, my + 4, 3, 2, '#3DDC64');
  pin.r(mx + 5, my + 8, 3, 2, '#FF4D4D');
  for (let k = 0; k < 3; k++) pin.r(mx + 6 - k, my + 12 - k, 1 + 2 * k, 1, '#FF4D4D');
}

/** O nome escrito na tela: o apelido, senão o @ (null = Jogador da Base). */
export function rotulo(o: Pick<OpcoesDesenho, 'nomes' | 'apelidos'>, lado: Lado, indice: number): string | null {
  return o.apelidos?.[lado]?.[indice] || o.nomes[lado][indice] || null;
}

/** O @ embaixo do boneco: `p` é o pé na tela (grade lógica) e `abaixo`, a distância até o texto. */
export function desenharNome(pin: Pincel, j: JogadorNoQuadro, o: OpcoesDesenho, fonte: string, p: Ponto, abaixo: number, cartoes?: CartaoNoJogo[], tamanho = 6.5): void {
  const quem = j.ocupante ?? j.slot.indice;
  const nome = rotulo(o, j.slot.lado, quem) ?? 'Base';
  pin.texto(nome, p.x, p.y + abaixo, tamanho, fonte, '#FFFFFF', { contorno: 'rgba(20,14,8,0.9)', peso: 600, espessura: 0.5 });
  // Quem levou cartão carrega um cartãozinho antes do @ até o fim do jogo (ADR-0074).
  const dele = cartoes?.filter((c) => c.lado === j.slot.lado && c.ocupante === quem);
  if (!dele?.length) return;
  const cor = dele.some((c) => c.cartao === 'VERMELHO') ? 'VERMELHO' : 'AMARELO';
  pin.ctx.font = `600 ${tamanho * pin.px}px ${fonte}`;
  const meia = pin.ctx.measureText(nome).width / pin.px / 2;
  desenharCartaozinho(pin, p.x - meia - 6, p.y + abaixo - 3, cor, 1.5);
}

/** Cartãozinho (3×4 na escala 1) com contorno, para o placar e o @ (ADR-0074). */
function desenharCartaozinho(pin: Pincel, x: number, y: number, cartao: 'AMARELO' | 'VERMELHO', escala: number): void {
  const w = 3 * escala;
  const h = 4 * escala;
  pin.r(x - 0.5, y - 0.5, w + 1, h + 1, COR.contorno);
  pin.r(x, y, w, h, cartao === 'VERMELHO' ? '#D7263D' : '#F6D02F');
  pin.r(x, y, w, Math.max(0.5, escala * 0.5), 'rgba(255,255,255,0.5)');
}

/** Os cartões de cada Time embaixo do placar, do lado do Time (ADR-0074). */
function desenharCartoesNoPlacar(pin: Pincel, e: EstadoQuadro): void {
  if (!e.cartoes?.length) return;
  for (const lado of ['mandante', 'visitante'] as Lado[]) {
    const lista = e.cartoes.filter((c) => c.lado === lado).slice(0, 6);
    if (!lista.length) continue;
    const centro = COLUNAS / 2 + (lado === 'mandante' ? -73 : 73);
    const passo = 9;
    const x0 = centro - ((lista.length - 1) * passo) / 2 - 2;
    lista.forEach((c, k) => desenharCartaozinho(pin, x0 + k * passo, 46, c.cartao, 2));
  }
}

/** Reels (ADR-0072): rastro curto da bola quando ela anda rápido (passe longo, chute). */
/** Do mais velho (rabo, vermelho-escuro) ao mais novo (perto da bola, amarelo-claro). */
const FOGO = ['#7A1F2B', '#D8322A', '#F08A1C', '#F7C531', '#FFF2A8'];
function desenharRastro(pin: Pincel, rastro: { pos: Ponto; altura: number; cabeca?: number }[], fogo: 'CHUTE' | 'GOL' | null = null): void {
  for (let k = 1; k < rastro.length; k++) {
    const a = noCampo(rastro[k - 1]!.pos);
    const b = noCampo(rastro[k]!.pos);
    if (Math.hypot(b.x - a.x, b.y - a.y) < 2.5) continue;
    const h = rastro[k]!.altura * 34 + (rastro[k]!.cabeca ?? 0) * ALTURA_DO_CABECEIO * escalaAtual;
    if (fogo) {
      // Rastro de fogo: maior e cheio, com uma brasa no meio do caminho.
      const [chama, brasa] = fogo === 'GOL' ? [7, 5] : [5, 3];
      const cor = FOGO[Math.min(FOGO.length - 1, Math.floor((k * FOGO.length) / rastro.length))]!;
      pin.r(b.x - chama / 2, b.y - 3 - chama / 2 - h, chama, chama, cor);
      pin.r((a.x + b.x) / 2 - brasa / 2, (a.y + b.y) / 2 - 3 - brasa / 2 - h, brasa, brasa, FOGO[Math.max(0, Math.floor((k * FOGO.length) / rastro.length) - 1)]!);
      continue;
    }
    const alpha = 0.12 + (0.3 * k) / rastro.length;
    pin.r(b.x - 1.5, b.y - 4.5 - h, 3, 3, `rgba(255,255,255,${alpha.toFixed(2)})`);
  }
}

/** Reels (ADR-0072): poeira de terra no carrinho, saindo de trás de quem desliza. */
function desenharPoeira(pin: Pincel, j: JogadorNoQuadro, t: number): void {
  const p = noCampo(j.pos);
  const v = Math.hypot(j.vel.x, j.vel.y) || 1;
  const tras = { x: -j.vel.x / v, y: -j.vel.y / v };
  for (let k = 0; k < 7; k++) {
    const n = ruido(k, Math.floor(t * 2), j.slot.indice + (j.slot.lado === 'mandante' ? 0 : 7));
    const d = 3 + k * 1.6 + n * 2;
    const lado = (ruido(k, 3, Math.floor(t)) - 0.5) * 6;
    pin.r(p.x + tras.x * d - tras.y * lado, p.y - 1 + tras.y * d + tras.x * lado * 0.5, 2, 2, k % 2 ? 'rgba(168,93,55,0.55)' : 'rgba(214,170,120,0.5)');
  }
}

/** Reels (ADR-0072): a rede estufa e balança logo depois do gol. */
function desenharRedeBalancando(pin: Pincel, e: EstadoQuadro): void {
  const d = e.destaque;
  if (!d || d.tipo !== 'GOL' || d.progresso > 0.2) return;
  const f = 1 - d.progresso / 0.2;
  const estufa = Math.round(4 * f * (0.6 + 0.4 * Math.abs(Math.sin(d.progresso * 90))));
  if (estufa <= 0) return;
  const topo = e.bola.y < 0.5;
  const gw = Math.round(CAMPO.w * 0.24);
  const gx = CAMPO.x + Math.round((CAMPO.w - gw) / 2);
  // A rede estufa mais no meio que nos cantos (onde está presa na trave).
  for (let x = 0; x < gw; x++) {
    const meio = Math.sin((x / gw) * Math.PI);
    const extra = Math.round(estufa * meio);
    for (let y = 0; y < 6 + extra; y++) {
      const yy = topo ? CAMPO.y - 1 - y : CAMPO.y + CAMPO.h + y;
      pin.r(gx + x, yy, 1, 1, (x + y) % 2 === 0 ? '#DDE5D8' : COR.mataMedia);
    }
  }
  pin.r(gx - 1, topo ? CAMPO.y - 6 : CAMPO.y + CAMPO.h, 1, 6, '#FFFFFF');
  pin.r(gx + gw, topo ? CAMPO.y - 6 : CAMPO.y + CAMPO.h, 1, 6, '#FFFFFF');
}

const BOLA = [' WW ', 'WKWW', 'WWKW', ' WW '];

/** Altura da testa de quem pula para cabecear, em pixels do boneco. */
const ALTURA_DO_CABECEIO = 15.5;
/** T5: o salto do cabeceio vai mais alto (SALTO_DO_CABECEIO), e a bola encontra a testa lá em cima. */
const ALTURA_DO_CABECEIO_T5 = 11.5 + SALTO_DO_CABECEIO;

/** Velocidade na tela (pixels lógicos por s de Ao Vivo) de um deslocamento por s de jogo. */
const naTelaPorSegundo = (vel: Ponto): number => Math.hypot(vel.x * CAMPO.w, vel.y * CAMPO.h) * VELOCIDADE_AO_VIVO;

/** T5 (ADR-0213): fase da corrida em passos, no ritmo da velocidade; `desvio` separa os Jogadores. */
function passoDaCorrida(vel: Ponto, t: number, desvio: number): number {
  return (t / VELOCIDADE_AO_VIVO) * passosPorSegundo(naTelaPorSegundo(vel)) + desvio;
}

/** T5: a pose do Jogador (ADR-0213), a mesma para o boneco e para a sombra. */
function poseT5(j: JogadorNoQuadro, t: number): ReturnType<typeof escolherPoseT5> {
  const olhar = { x: j.olhar.x - j.pos.x, y: j.olhar.y - j.pos.y };
  const passo = passoDaCorrida(j.vel, t, j.slot.indice * 0.37 + (j.slot.lado === 'visitante' ? 0.5 : 0));
  return escolherPoseT5(j.acao, j.vel, olhar, passo, j.progressoAcao, { velocidadeNaTela: naTelaPorSegundo(j.vel), goleiro: j.posicao === 'GOL' });
}

/** T5: altura do pulo (em pixels do boneco) só para a sombra. */
function puloT5(j: JogadorNoQuadro, t: number): number {
  return Math.max(0, poseT5(j, t).pulo);
}

/** T5: poeira do carrinho (o deslize inteiro) e da queda do goleiro (logo que bate no chão). */
function desenharPoeiraT5(pin: Pincel, j: JogadorNoQuadro, t: number): void {
  const p = j.progressoAcao;
  if (p === undefined) return;
  if (j.acao === 'CARRINHO' && p >= 0.15) desenharPoeira(pin, j, t);
  if (j.acao === 'MERGULHO' && j.posicao === 'GOL' && p >= 0.72 && p < 0.9) {
    const c = noCampo(j.pos);
    for (let k = 0; k < 6; k++) {
      const n = ruido(k, 7, j.slot.indice);
      const abre = (p - 0.72) / 0.18;
      pin.r(c.x + (k - 2.5) * 3 * (0.6 + abre), c.y - 1 - n * 3 * abre, 2, 2, k % 2 ? 'rgba(168,93,55,0.5)' : 'rgba(214,170,120,0.45)');
    }
  }
}

/** T5: sombra oval em pixel (3 linhas), menor e mais clara com o boneco no alto. */
function desenharSombraT5(pin: Pincel, p: Ponto, k: number, pulo: number): void {
  const f = 1 - Math.min(0.4, pulo * 0.07);
  const cor = `rgba(0,0,0,${(0.3 * f).toFixed(3)})`;
  const meio = Math.round(6 * k * f);
  const ponta = Math.round(4 * k * f);
  const lin = Math.max(1, Math.round(k));
  pin.r(Math.round(p.x) - ponta, Math.round(p.y) - lin, ponta * 2, lin, cor);
  pin.r(Math.round(p.x) - meio, Math.round(p.y), meio * 2, lin, cor);
  pin.r(Math.round(p.x) - ponta, Math.round(p.y) + lin, ponta * 2, lin, cor);
}

/** T5: sombra da bola, que encolhe e clareia com a altura (ajuda a ler o lance alto). */
function desenharSombraDaBolaT5(pin: Pincel, chao: Ponto, altura: number): void {
  const a = Math.min(1, Math.max(0, altura));
  const w = Math.round(6 - 3 * a);
  const cor = `rgba(0,0,0,${(0.35 * (1 - 0.5 * a)).toFixed(3)})`;
  const x = Math.round(chao.x);
  const y = Math.round(chao.y);
  pin.r(x - Math.floor(w / 2) + 1, y, w - 2, 1, cor);
  pin.r(x - Math.floor(w / 2), y + 1, w, 1, cor);
}

/** T5: giro da bola (quadro de 0 a 3, ou null parada) e rastro no chute forte. */
interface GiroDaBola {
  quadro: number | null;
  /** Direção do rastro (unitária, na tela) quando a bola vai forte. */
  rastro: Ponto | null;
}

function giroDaBola(e: EstadoQuadro): GiroDaBola {
  const v = e.bolaVel ?? { x: 0, y: 0 };
  const tela = naTelaPorSegundo(v);
  const giros = tela < 8 ? 0 : tela < 60 ? 6 : tela < 150 ? 10 : 14;
  const quadro = giros ? Math.floor((e.t / VELOCIDADE_AO_VIVO) * giros) % 4 : null;
  const d = { x: v.x * CAMPO.w, y: v.y * CAMPO.h };
  const n = Math.hypot(d.x, d.y);
  return { quadro, rastro: tela >= 150 && n > 0 ? { x: d.x / n, y: d.y / n } : null };
}

/** Quadros do giro da bola (T5): a mancha preta passa de cima para baixo e troca de diagonal. */
const BOLA_GIRANDO = [
  [' WW ', 'WKKW', 'WWWW', ' WW '],
  [' WW ', 'WKWW', 'WWKW', ' WW '],
  [' WW ', 'WWWW', 'WKKW', ' WW '],
  [' WW ', 'WWKW', 'WKWW', ' WW '],
];

/** Bola da T5: tamanho em degraus inteiros (o pixel não fica torto ao subir), giro e rastro. */
function desenharBolaT5(pin: Pincel, chao: Ponto, altura: number, giro: GiroDaBola): void {
  const passo = altura > 0.7 ? 2.5 : altura > 0.35 ? 2 : 1.5;
  const S = Math.max(1, Math.round(passo * pin.px));
  const X = Math.round(chao.x * pin.px) - 2 * S;
  const Y = Math.round((chao.y - altura * 34) * pin.px) - 3 * S;
  const c = pin.ctx;
  if (giro.rastro) {
    // Duas "bolas fantasma" atrás, cada vez mais fracas: o chute forte.
    for (const [d, a] of [[2.2, 0.4], [4.4, 0.18]] as const) {
      c.fillStyle = `rgba(255,255,255,${a})`;
      const rx = X - Math.round(giro.rastro.x * d * S);
      const ry = Y - Math.round(giro.rastro.y * d * S);
      c.fillRect(rx + S, ry, 2 * S, 4 * S);
      c.fillRect(rx, ry + S, 4 * S, 2 * S);
    }
  }
  const desenho = BOLA_GIRANDO[giro.quadro ?? 1]!;
  desenho.forEach((linha, y) => {
    for (let x = 0; x < 4; x++) {
      const ch = linha[x];
      if (ch === ' ') continue;
      c.fillStyle = ch === 'K' ? COR.contorno : '#FFFFFF';
      c.fillRect(X + x * S, Y + y * S, S, S);
    }
  });
}

export function desenharBola(pin: Pincel, chao: Ponto, altura: number, giro?: GiroDaBola): void {
  if (giro) return desenharBolaT5(pin, chao, altura, giro);
  const s = 1.5 * (1 + altura * 0.6);
  const x0 = chao.x - 2 * s;
  const y0 = chao.y - 3 * s - altura * 34;
  BOLA.forEach((linha, y) => {
    for (let x = 0; x < 4; x++) {
      const ch = linha[x];
      if (ch === ' ') continue;
      const cor = ch === 'K' ? COR.contorno : '#FFFFFF';
      const c = pin.ctx;
      c.fillStyle = cor;
      c.fillRect((x0 + x * s) * pin.px, (y0 + y * s) * pin.px, Math.ceil(s * pin.px), Math.ceil(s * pin.px));
    }
  });
}

/**
 * Escudo do Time em pixel art, com `escala` pixels lógicos por pixel do escudo. As estrelas de
 * Título vão por cima, fora da caixa do escudo; `estrelas: false` as tira (cartela que já tem
 * título logo acima do escudo, como a do Campeão).
 */
export function desenharEscudo(pin: Pincel, time: TimeId, x: number, y: number, escala = 1, o: { estrelas?: boolean } = {}): void {
  pin.ctx.imageSmoothingEnabled = false;
  pin.ctx.drawImage(escudo(time), Math.round(x * pin.px), Math.round(y * pin.px), LARGURA_ESCUDO * escala * pin.px, ALTURA_ESCUDO * escala * pin.px);
  if (o.estrelas !== false) desenharEstrelas(pin, time, x + (LARGURA_ESCUDO * escala) / 2, y, escala);
}

/**
 * Abaixo desta altura na tela (pixels do vídeo) o escudo é ícone de lista, como na Tabela:
 * a estrela viraria um ponto e invadiria a linha de cima. Equivale ao mínimo do site.
 */
export const ALTURA_MINIMA_COM_ESTRELAS = 72;

/** Estrelas de Título do Time centradas em `cx`, logo acima do topo do escudo (ADR-0060). */
export function desenharEstrelas(pin: Pincel, time: TimeId, cx: number, topoDoEscudo: number, escala = 1): void {
  if (ALTURA_ESCUDO * escala * pin.px < ALTURA_MINIMA_COM_ESTRELAS) return;
  const img = estrelasDoEscudo(time);
  if (!img) return;
  const w = img.width * escala;
  pin.ctx.imageSmoothingEnabled = false;
  pin.ctx.drawImage(img, Math.round((cx - w / 2) * pin.px), Math.round((topoDoEscudo - ALTURA_DAS_ESTRELAS * escala) * pin.px), w * pin.px, img.height * escala * pin.px);
}

/** Plaquinha de número pendurada num prego, como nos placares de várzea. */
export function plaquinha(pin: Pincel, cx: number, topo: number, w: number, h: number, valor: string, fonte: string): void {
  pin.r(cx, topo - 3, 1, 3, COR.placaSombra); // prego
  pin.r(cx - 1, topo - 3, 3, 1, COR.contorno);
  pin.placa(cx - w / 2, topo, w, h, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
  pin.r(cx, topo + 2, 1, 1, COR.contorno); // furo
  pin.texto(valor, cx + 0.5, topo + h / 2 + 2, h - 4, fonte, COR.tinta);
}

/** Tábua do placar: siglas nas cores dos Times e os gols em plaquinhas. */
export function desenharTabuaDoPlacar(
  pin: Pincel,
  cx: number,
  y: number,
  escala: number,
  times: Record<Lado, TimeId>,
  placar: Record<Lado, number>,
  display: string,
): void {
  const w = 216 * escala;
  const h = 36 * escala;
  const x = cx - w / 2;
  // cordas
  for (const rx of [x + 24 * escala, x + w - 24 * escala]) {
    for (let yy = 0; yy < y + 2; yy++) pin.r(rx + (yy % 4 < 2 ? 0 : 1), yy, 1, 1, COR.corda);
  }
  pin.tabua(x, y, w, h);
  const lados: Lado[] = ['mandante', 'visitante'];
  lados.forEach((lado, i) => {
    const id = IDENTIDADE[times[lado]];
    const pw = 54 * escala;
    const ph = 24 * escala;
    const px = i === 0 ? x + 8 * escala : x + w - 8 * escala - pw;
    const py = y + 6 * escala;
    pin.placa(px, py, pw, ph, { fundo: id.primaria, sombra: id.secundaria, degrau: 2 });
    pin.r(px + 2, py + ph - 4 * escala, pw - 4, 2 * escala, id.secundaria);
    // Escudo na ponta de fora da plaquinha; a sigla ocupa o resto.
    const ew = LARGURA_ESCUDO * escala;
    const ex = i === 0 ? px - 4 * escala : px + pw - ew + 4 * escala;
    desenharEscudo(pin, times[lado], ex, py - 2 * escala, escala);
    const siglaX = i === 0 ? px + ew - 2 * escala + (pw - ew) / 2 : px + (pw - ew) / 2 + 2 * escala;
    pin.texto(id.sigla, siglaX, py + ph / 2 - 0.5 * escala, 18 * escala, display, contraste(id.primaria));
    // número
    const nx = cx + (i === 0 ? -17 : 17) * escala;
    plaquinha(pin, nx, y + 5 * escala, 22 * escala, 27 * escala, String(placar[lado]), display);
  });
  pin.texto('x', cx, y + 18 * escala, 12 * escala, display, COR.placa);
}

export function desenharPlacar(pin: Pincel, e: EstadoQuadro, o: OpcoesDesenho, display: string, texto: string): void {
  desenharTabuaDoPlacar(pin, COLUNAS / 2, 8, 1, o.times, e.placar, display);
  desenharCartoesNoPlacar(pin, e);
  if (e.penaltis) {
    desenharMarcasDePenalti(pin, e, display, texto);
    return;
  }
  // T3: nos Acréscimos o relógio mostra 90+n (ADR-0094).
  const rotulo = e.encerrada ? 'Fim de jogo' : e.pausa ? (e.pausa.tipo === 'INTERVALO' ? 'Intervalo' : e.pausa.tipo === 'PRORROGACAO' ? 'Vai pra prorrogação' : 'Troca de lado') : e.minuto > 90 ? `${e.minuto}' · prorrogação` : e.acrescimo ? `90+${e.acrescimo}'` : `${e.minuto}'`;
  pin.texto(rotulo, COLUNAS / 2, 52, 9, texto, COR.amarelo, { contorno: COR.mata, peso: 700 });
  if (!e.encerrada) desenharMarcasDaT3(pin, e, texto);
  if (o.briga) desenharBriga(pin, o.briga, e, o, texto);
}

/**
 * T3 (ADR-0094): a placa dos Acréscimos (o "+3" luminoso ao lado do relógio), a Pressão final
 * (embaixo do placar, do lado de quem se lança) e o Perfil do Juiz no começo da Partida.
 */
function desenharMarcasDaT3(pin: Pincel, e: EstadoQuadro, texto: string): void {
  const placa = e.placaDosAcrescimos;
  if (placa) {
    const sobe = Math.min(1, placa.progresso / 0.08);
    const desce = placa.progresso > 0.9 ? (placa.progresso - 0.9) / 0.1 : 0;
    const y = 46 + Math.round((1 - suave(sobe)) * 8 + suave(desce) * 8);
    if (sobe > 0.2 && desce < 0.8) {
      const x = COLUNAS / 2 + 22;
      pin.r(x - 1, y - 1, 30, 14, COR.contorno);
      pin.r(x, y, 28, 12, '#1E2A22');
      pin.texto(`+${placa.minutos}`, x + 14, y + 6.5, 9, texto, '#3DDC64', { peso: 700 });
    }
  }
  for (const lado of e.pressao ?? []) {
    const x = COLUNAS / 2 + (lado === 'mandante' ? -62 : 62);
    pin.texto('pressão!', x, 52, 7.5, texto, '#FF9F43', { contorno: COR.mata, peso: 700 });
  }
  // Jogada da Formação (T5, ADR-0212): o nome dela, do lado de quem fez, enquanto o lance dura.
  if (e.jogada) {
    const x = COLUNAS / 2 + (e.jogada.lado === 'mandante' ? -62 : 62);
    const y = e.pressao?.includes(e.jogada.lado) ? 62 : 52;
    const nome = `${NOME_DA_JOGADA_T5[e.jogada.tipo]}!`;
    pin.texto(nome, x, y, pin.caber(nome, 96, 7.5, texto, 700), texto, COR.amarelo, { contorno: COR.mata, peso: 700 });
  }
  const juiz = e.placaDoJuiz;
  if (juiz) {
    const entra = Math.min(1, juiz.progresso / 0.08);
    const sai = juiz.progresso > 0.88 ? (juiz.progresso - 0.88) / 0.12 : 0;
    if (entra > 0.3 && sai < 0.7) {
      const rotulo = `Juiz: ${NOME_DO_PERFIL_DO_JUIZ[juiz.perfil]}`;
      const w = 104;
      const x = COLUNAS / 2 - w / 2;
      const y = 60 - Math.round(suave(sai) * 8);
      pin.tabua(x, y, w, 16);
      pin.texto(rotulo, COLUNAS / 2, y + 8, 8.5, texto, juiz.perfil === 'RIGOROSO' ? '#FF6B5B' : juiz.perfil === 'DEIXA_JOGAR' ? '#3DDC64' : COR.placa, { peso: 700 });
    }
  }
}

export type TipoDaPlaquinhaDaBriga = 'GARANTIDO' | 'ELIMINADO' | 'DEPENDE';

/**
 * O que a plaquinha de cada Time diz na última Rodada (ADR-0053). Quem já estava decidido antes
 * do Apito Inicial fica "Já garantido" ou "Já eliminado"; os outros seguem o placar: "Assim:
 * classifica / fora / depende" durante o jogo e "Classificado / Eliminado / Depende…" no fim.
 *
 * Rebaixamento (ADR-0115): quando alguém cai desta tabela e o Time está fora do Mata-mata (antes
 * do jogo ou com o placar de agora) sem estar Salvo, a plaquinha passa a falar da queda: "Já
 * rebaixado", "Empate salva", "Assim: salvo / cai / ameaçado" e, no fim, "Salvo / Rebaixado".
 */
export function plaquinhasDaBriga(
  b: BrigaPeloMataMata,
  times: Record<Lado, TimeId>,
  placar: Record<Lado, number>,
  encerrada: boolean,
  /** Começo de jogo (0 × 0 até os 10'): a plaquinha diz do que o Time precisa. */
  comeco = false,
): Record<Lado, { texto: string; tipo: TipoDaPlaquinhaDaBriga }> {
  if (b.corridos) return plaquinhasNosCorridos(b, times, placar, encerrada, comeco);
  const antes = situacoesNaBriga(b, times, null);
  const agora = situacoesNaBriga(b, times, placar);
  const quedaAntes = situacoesNoRebaixamento(b, times, null);
  const quedaAgora = situacoesNoRebaixamento(b, times, placar);
  const hora = b.depois.length === 1 ? `das ${b.depois[0]!.hora}h` : null;
  // Reta final (ADR-0141): antes da última Rodada, no apito final quem não decidiu segue na briga.
  const depende = !ehUltimaRodada(b) ? 'Segue na briga' : hora ? `Depende ${hora}` : 'Depende dos outros';
  const queda = (lado: Lado) => {
    const t = times[lado];
    const qa = quedaAntes!.get(t)!;
    if (qa === 'ELIMINADO') return { texto: 'Já rebaixado', tipo: qa };
    if (comeco) return { texto: textoDaNecessidadeNoRebaixamento(necessidadeNoRebaixamento(b, times, lado)!), tipo: 'DEPENDE' as const };
    const s: SituacaoNaBriga = quedaAgora!.get(t)!;
    const txt = encerrada
      ? { GARANTIDO: 'Salvo', ELIMINADO: 'Rebaixado', DEPENDE: hora ? `Ameaçado até ${hora.slice(4)}` : 'Ameaçado' }[s]
      : { GARANTIDO: 'Assim: salvo', ELIMINADO: 'Assim: cai', DEPENDE: 'Assim: ameaçado' }[s];
    return { texto: txt, tipo: s };
  };
  const uma = (lado: Lado) => {
    const t = times[lado];
    const a = antes.get(t)!;
    if (a === 'GARANTIDO') return { texto: 'Já garantido', tipo: a };
    // Fora do Mata-mata (antes, ou assim que o placar tira) e ainda com risco de cair: fala da queda.
    if (brigaDoTime(b, times, lado, comeco ? null : placar) === 'REBAIXAMENTO') return queda(lado);
    if (a === 'ELIMINADO') return { texto: 'Já eliminado', tipo: a };
    if (comeco) return { texto: textoDaNecessidade(necessidadeNaBriga(b, times, lado)), tipo: 'DEPENDE' as const };
    const s: SituacaoNaBriga = agora.get(t)!;
    const txt = encerrada
      ? { GARANTIDO: 'Classificado', ELIMINADO: 'Eliminado', DEPENDE: depende }[s]
      : { GARANTIDO: 'Assim: classifica', ELIMINADO: 'Assim: fora', DEPENDE: 'Assim: depende' }[s];
    return { texto: txt, tipo: s };
  };
  return { mandante: uma('mandante'), visitante: uma('visitante') };
}

/** "Última Rodada · Garantidos: Arara" (só os já garantidos antes do Apito Inicial). */
export function faixaDaBriga(b: BrigaPeloMataMata, times: Record<Lado, TimeId>): string {
  if (b.corridos) return faixaNosCorridos(b, times);
  const antes = situacoesNaBriga(b, times, null);
  const garantidos = [...antes].filter(([, s]) => s === 'GARANTIDO').map(([t]) => FALA_DO_TIME[t].curto);
  const serie = b.grupo ? ` · ${NOME_DO_GRUPO[b.grupo]}` : b.serie ? ` da Série ${b.serie}` : '';
  // Jogo que só vale a permanência (ADR-0115): a viga lembra quantos caem.
  const rodada = nomeDaRodadaDaBriga(b);
  if (valeAPermanencia(b, times)) return `${rodada}${serie} · Caem os ${POR_EXTENSO[b.caem!] ?? b.caem} últimos`;
  return garantidos.length ? `${rodada}${serie} · Garantidos: ${garantidos.join(', ')}` : `${rodada}${serie} · ${b.vagas ?? 4} primeiros vão pro Mata-mata`;
}

const COR_DA_BRIGA: Record<TipoDaPlaquinhaDaBriga, { fundo: string; sombra: string; tinta: string }> = {
  GARANTIDO: { fundo: '#3E9B3A', sombra: '#2A6E27', tinta: '#FFFFFF' },
  ELIMINADO: { fundo: '#B8442F', sombra: '#82301F', tinta: '#FFFFFF' },
  DEPENDE: { fundo: COR.amarelo, sombra: '#C99500', tinta: COR.tinta },
};

/** Viga no topo (de onde a tábua pende) com a faixa, e uma plaquinha embaixo de cada Time. */
function desenharBriga(pin: Pincel, b: BrigaPeloMataMata, e: EstadoQuadro, o: OpcoesDesenho, texto: string): void {
  pin.r(0, 0, COLUNAS, 9, COR.madeiraEscura);
  pin.r(0, 8, COLUNAS, 1, COR.contorno);
  const faixa = faixaDaBriga(b, o.times);
  pin.texto(faixa, COLUNAS / 2, 4.5, pin.caber(faixa, COLUNAS - 12, 6.5, texto, 700), texto, COR.amarelo, { peso: 700 });
  const p = plaquinhasDaBriga(b, o.times, e.placar, e.encerrada, e.placar.mandante + e.placar.visitante === 0 && e.minuto <= 10);
  const w = 78;
  for (const lado of ['mandante', 'visitante'] as const) {
    const x = lado === 'mandante' ? 29 : COLUNAS - 29 - w;
    const c = COR_DA_BRIGA[p[lado].tipo];
    pin.placa(x, 46, w, 12, { fundo: c.fundo, sombra: c.sombra, degrau: 1 });
    pin.texto(p[lado].texto, x + w / 2, 51.5, pin.caber(p[lado].texto, w - 6, 7, texto, 700), texto, c.tinta, { peso: 700 });
  }
}

/**
 * Placar dos pênaltis embaixo da tábua: uma bolinha por cobrança de cada Time (verde = gol,
 * vermelho = perdeu, vazia = falta bater), com o placar da disputa no meio.
 */
function desenharMarcasDePenalti(pin: Pincel, e: EstadoQuadro, display: string, texto: string): void {
  const p = e.penaltis!;
  // Embaixo do campo: a parte de cima é onde ficam o gol, o goleiro e o cobrador.
  const y = 448;
  pin.tabua(20, y, 230, 22);
  const lados: Lado[] = ['mandante', 'visitante'];
  for (const lado of lados) {
    const minhas = p.marcas.filter((m) => m.lado === lado);
    const vagas = Math.max(5, minhas.length + (p.vencedor ? 0 : 1));
    const visiveis = Math.min(vagas, 7);
    const marcas = minhas.slice(-visiveis);
    for (let k = 0; k < visiveis; k++) {
      const x = lado === 'mandante' ? 28 + k * 10 : COLUNAS - 28 - 7 - (visiveis - 1 - k) * 10;
      const m = marcas[k];
      const cor = !m ? null : m.resultado === 'GOL' ? '#5FD35A' : '#E5482F';
      pin.r(x, y + 7, 7, 7, COR.contorno);
      pin.r(x + 1, y + 8, 5, 5, cor ?? COR.madeiraEscura);
      if (cor) pin.r(x + 2, y + 9, 2, 2, 'rgba(255,255,255,0.45)');
    }
  }
  const rotulo = e.encerrada ? 'Fim' : 'Pênaltis';
  pin.texto(`${p.placar.mandante} x ${p.placar.visitante}`, COLUNAS / 2, y + 9, 13, display, COR.amarelo, { contorno: COR.contorno });
  pin.texto(rotulo, COLUNAS / 2, y + 19, 5.5, texto, COR.placa, { peso: 700 });
}

/**
 * Faixa de torcida tremulando: colunas de 1 pixel deslocadas por uma onda, listras nas
 * cores do Time e franja embaixo. `abertura` (0–1) desenrola da esquerda para a direita.
 */
export function faixaDeTorcida(
  pin: Pincel,
  y: number,
  h: number,
  cores: { primaria: string; secundaria: string },
  fase: number,
  abertura: number,
  x0 = 0,
  x1 = COLUNAS,
): (x: number) => number {
  const onda = (x: number) => Math.round(Math.sin(x * 0.075 + fase) * 3 + Math.sin(x * 0.021 + fase * 0.6) * 2);
  const ate = x0 + (x1 - x0) * abertura;
  for (let x = x0; x < ate; x++) {
    const dy = onda(x);
    const sombra = Math.sin(x * 0.075 + fase + 0.9) > 0.55; // dobra do tecido
    pin.r(x, y + dy - 1, 1, h + 2, COR.contorno);
    pin.r(x, y + dy, 1, h, sombra ? escurecer(cores.primaria) : cores.primaria);
    pin.r(x, y + dy + 2, 1, 3, cores.secundaria);
    pin.r(x, y + dy + h - 5, 1, 3, cores.secundaria);
    if (x % 4 < 2) pin.r(x, y + dy + h, 1, 3, cores.secundaria); // franja
  }
  return onda;
}

function escurecer(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * 0.82).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

const TITULO = { GOL: 'Goooool!', DEFESA: 'Defesaça!', BLOQUEIO: 'Bloqueou!', DESARME: 'Desarme!', FORA: 'Pra fora!', FALTA: 'Falta!' } as const;
const TITULO_PENALTI = { GOL: 'Converteu!', DEFESA: 'Pegou!', BLOQUEIO: 'Bloqueou!', DESARME: 'Desarme!', FORA: 'Pra fora!', FALTA: 'Falta!' } as const;

/** Letreiro de um destaque menor (T2: falta, cartão, pênalti e barreira têm o seu). */
function tituloDoDestaque(d: NonNullable<EstadoQuadro['destaque']>): string {
  if (d.trave) return 'Na trave!';
  if (d.tipo === 'FALTA') return d.cartao === 'VERMELHO' ? 'Expulso!' : d.cartao === 'AMARELO' ? 'Amarelo!' : 'Falta!';
  if (d.bolaParada === 'PENALTI') return d.tipo === 'DEFESA' ? 'Pegou o pênalti!' : d.tipo === 'FORA' ? 'Pênalti pra fora!' : TITULO_PENALTI[d.tipo];
  if (d.bolaParada === 'FALTA_DIRETA' && d.tipo === 'BLOQUEIO') return 'Na barreira!';
  return (d.penalti ? TITULO_PENALTI : TITULO)[d.tipo];
}

/** Letreiros grandes da disputa: "Pênaltis!" na abertura e o vencedor no fim. */
function desenharFaixaDosPenaltis(pin: Pincel, e: EstadoQuadro, o: OpcoesDesenho, display: string, texto: string): void {
  const p = e.penaltis!;
  if (p.fase === 'COBRANCA') return;
  const vencedor = p.fase === 'FIM' ? p.vencedor : null;
  const cores = vencedor ? IDENTIDADE[o.times[vencedor]] : { primaria: COR.madeira, secundaria: COR.amarelo };
  const abre = Math.min(1, p.progresso / 0.18);
  const some = p.fase === 'INTRO' && p.progresso > 0.85 ? (p.progresso - 0.85) / 0.15 : 0;
  const y = 196 - Math.round(some * some * 260);
  const onda = faixaDeTorcida(pin, y, 66, cores, e.t / 9, abre);
  if (abre < 0.6) return;
  const titulo = vencedor ? FALA_CURTA(o.times[vencedor]) : 'Pênaltis!';
  const tam = pin.caber(titulo, 236, vencedor ? 40 : 56, display);
  const cor = vencedor ? contraste(cores.primaria) : COR.amarelo;
  pin.texto(titulo, COLUNAS / 2, y + 30 + onda(COLUNAS / 2), tam, display, cor, { contorno: COR.contorno });
  if (vencedor) {
    const sub = `vence nos pênaltis, ${p.placar[vencedor]} a ${p.placar[vencedor === 'mandante' ? 'visitante' : 'mandante']}`;
    pin.tabua(COLUNAS / 2 - 100, y + 74 + onda(COLUNAS / 2), 200, 24);
    pin.texto(sub, COLUNAS / 2, y + 86 + onda(COLUNAS / 2), pin.caber(sub, 186, 10, texto, 700), texto, COR.placa, { peso: 700 });
  }
}
const FALA_CURTA = (t: TimeId) => FALA_DO_TIME[t].curto;

/**
 * Letreiro da Substituição (ADR-0061): placa de madeira com o escudo, "Substituição" e, para
 * cada troca, quem sai (▼ vermelho) e quem entra (▲ verde), pelo nome escrito do jogo.
 */
export function desenharLetreiroDaTroca(pin: Pincel, e: EstadoQuadro, o: OpcoesDesenho, display: string, texto: string): void {
  const { lista, progresso: p } = e.trocas!;
  const entra = Math.min(1, p / 0.12);
  const sai = p > 0.88 ? (p - 0.88) / 0.12 : 0;
  const desloc = (1 - suave(entra)) * -COLUNAS + suave(sai) * COLUNAS;
  const w = 210;
  const h = 30 + lista.length * 26;
  const x = (COLUNAS - w) / 2 + desloc;
  const y = e.bola.y < 0.5 ? 470 - h : 66;
  pin.tabua(x, y, w, h);
  pin.texto('Substituição', x + w / 2, y + 15, 22, display, COR.amarelo, { contorno: COR.contorno });
  lista.forEach((tr, k) => {
    const ly = y + 30 + k * 26;
    desenharEscudo(pin, o.times[tr.lado], x + 6, ly + 1, 0.8);
    const quemSai = rotulo(o, tr.lado, tr.saiu) ?? 'Base';
    const quemEntra = rotulo(o, tr.lado, tr.ocupante) ?? 'Base';
    pin.texto('▼', x + 30, ly + 6, 9, texto, '#FF6B5B', { peso: 700 });
    pin.texto(quemSai, x + 38, ly + 6, pin.caber(quemSai, w - 46, 9.5, texto, 700), texto, COR.placa, { peso: 700, alinhar: 'left' });
    pin.texto('▲', x + 30, ly + 18, 9, texto, '#3DDC64', { peso: 700 });
    pin.texto(quemEntra, x + 38, ly + 18, pin.caber(quemEntra, w - 46, 9.5, texto, 700), texto, COR.placa, { peso: 700, alinhar: 'left' });
  });
}

/**
 * Letreiro do gol: a faixa, a tag com o autor e a torcida ficam na metade da tela oposta à do gol,
 * para nunca cobrir a comemoração. `faixa`, `tag` e `torcida` são o alto de cada um.
 */
const ALTURA_DA_FAIXA_DO_GOL = 46;
export function lugarDoLetreiroDoGol(golEmCima: boolean): { faixa: number; tag: number; torcida: number; sai: 1 | -1 } {
  const faixa = golEmCima ? 268 : 68;
  return { faixa, tag: faixa + 54, torcida: faixa + 82, sai: golEmCima ? 1 : -1 };
}

export function desenharDestaque(pin: Pincel, e: EstadoQuadro, o: OpcoesDesenho, display: string, texto: string): void {
  const d = e.destaque!;
  const id = IDENTIDADE[o.times[d.lado]];
  const nome = rotulo(o, d.protagonista.lado, d.ocupante ?? d.protagonista.indice) ?? 'Jogador da Base';
  const p = d.progresso;

  if (d.tipo === 'GOL' && !d.penalti) {
    const abre = Math.min(1, p / 0.12);
    const some = p > 0.86 ? (p - 0.86) / 0.14 : 0;
    const lugar = lugarDoLetreiroDoGol(d.golEmCima ?? true);
    const desliza = lugar.sai * Math.round(some * some * 260);
    const y = lugar.faixa + desliza;
    const fase = p * 38;
    const onda = faixaDeTorcida(pin, y, ALTURA_DA_FAIXA_DO_GOL, id, fase, abre);
    if (abre >= 0.6) {
      // T3: o Gol de placa ganha letreiro próprio (ADR-0094).
      const titulo = d.golDePlaca ? 'Gol de placa!' : TITULO.GOL;
      const tam = pin.caber(titulo, 240, 46, display);
      pin.ctx.font = `400 ${tam * pin.px}px ${display}`;
      const larguras = [...titulo].map((ch) => pin.ctx.measureText(ch).width / pin.px);
      let x = COLUNAS / 2 - larguras.reduce((s, w) => s + w, 0) / 2;
      const cor = contraste(id.primaria);
      [...titulo].forEach((ch, i) => {
        const cx = x + larguras[i]! / 2;
        pin.texto(ch, cx, y + ALTURA_DA_FAIXA_DO_GOL / 2 + onda(Math.round(cx)), tam, display, cor, cor === '#FFFFFF' ? { contorno: COR.contorno } : {});
        x += larguras[i]!;
      });
    }
    // Tag de madeira com o autor, pendurada embaixo da faixa.
    if (p > 0.08) {
      pin.ctx.font = `700 ${11 * pin.px}px ${texto}`;
      const largura = Math.min(230, pin.ctx.measureText(nome).width / pin.px + 46);
      const ty = lugar.tag + desliza + onda(COLUNAS / 2);
      pin.r(COLUNAS / 2 - 1, ty - 6, 2, 6, COR.corda);
      pin.tabua(COLUNAS / 2 - largura / 2, ty, largura, 24);
      desenharEscudo(pin, o.times[d.lado], COLUNAS / 2 - largura / 2 + 6, ty + 2, 0.85);
      pin.texto(nome, COLUNAS / 2 + 11, ty + 12, pin.caber(nome, largura - 40, 11, texto, 700), texto, COR.placa, { peso: 700 });
    }
    return;
  }

  // Lances menores: placa de madeira que entra pelo lado, longe de onde a bola está.
  const entra = Math.min(1, p / 0.1);
  const sai = p > 0.85 ? (p - 0.85) / 0.15 : 0;
  const desloc = (1 - suave(entra)) * -COLUNAS + suave(sai) * COLUNAS;
  const embaixo = e.bola.y < 0.5 || !!d.penalti;
  const w = 176;
  const h = 46;
  const x = (COLUNAS - w) / 2 + desloc;
  // Nos pênaltis a tábua de marcas ocupa o pé da tela: o letreiro sobe um pouco.
  const y = d.penalti ? 392 : embaixo ? 404 : 70;
  pin.tabua(x, y, w, h);
  desenharEscudo(pin, o.times[d.lado], x + 8, y + 9, 1.15);
  pin.texto(tituloDoDestaque(d), x + w / 2 + 14, y + 17, 22, display, COR.amarelo, { contorno: COR.contorno });
  pin.texto(nome, x + w / 2 + 14, y + 34, pin.caber(nome, w - 50, 8, texto, 600), texto, COR.placa, { peso: 600 });
}

const suave = (f: number) => f * f * (3 - 2 * f);
