/**
 * Stories do dia (ADR-0126): chamadas para os jogos (Jogos de hoje e Próximo jogo) e o mapa das
 * Vagas por Posição de cada Grupo. Imagens 1080 × 1920 para o Stories do Instagram, com espaço
 * livre para o dono colar as menções aos perfis dos Times.
 */
import { NOME_DO_GRUPO, POSICOES, POSICOES_T4, type Grupo, type Posicao, type TimeId } from '@liga/shared';
import { DOURADO, SITE, VERDE, comMargem, nomeCurto, paragrafo, topo, type OpcoesDestaque } from './destaquesDoPerfil.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharEscudo } from './desenho.js';
import { COLUNAS, COR, Pincel } from './pixel.js';

export interface JogoDoDia {
  /** Hora de Brasília do Apito Inicial. */
  hora: number;
  mandante: TimeId;
  visitante: TimeId;
  grupo?: Grupo | null;
  /** Nome do Clássico ("Clássico da Mata"), quando for. */
  classico?: string | null;
  /** Rodada ou fase ("Rodada 7", "Copa · Final", "Amistoso"). */
  fase?: string | null;
  /** Amistoso (ADR-0129): fora da competição, aparece apagado e com selo próprio. */
  amistoso?: boolean;
}

const CINZA = '#9DB59A';

/** Selo de cada jogo: "AMISTOSO" (apagado) ou a fase oficial, e o Clássico quando houver. */
function seloDoJogo(j: JogoDoDia): string {
  return [j.fase, j.classico].filter(Boolean).join(' · ').toUpperCase();
}

export interface VagasDoTime {
  time: TimeId;
  /** Vagas livres por Posição (Limite por Posição menos o Elenco). */
  livres: Readonly<Record<Posicao, number>>;
}

const VERMELHO = '#E5604D';
const CX = COLUNAS / 2;

/** "Rodada 7 · Grupo do Barro" ou o que houver. */
function linhaDoJogo(j: JogoDoDia): string {
  return [j.fase, j.grupo ? NOME_DO_GRUPO[j.grupo] : null].filter(Boolean).join(' · ');
}

function rodape(pin: Pincel, txt: string, y = 392): void {
  pin.placa(18, y - 11, COLUNAS - 36, 22, { fundo: COR.mataMedia, sombra: COR.mata });
  pin.texto(txt, CX, y, pin.caber(txt, COLUNAS - 50, 11, FONTE_TEXTO, 700), FONTE_TEXTO, VERDE, { peso: 700 });
}

const ALTURA_DO_TITULO = 16;
/** Espaço útil da lista, da faixa do título até o rodapé. */
const ESPACO_DA_LISTA = 236;
/** Abaixo desta altura por linha, a linha fica compacta (sem o selo embaixo dos nomes). */
const PASSO_COMPACTO = 26;

/** Altura de cada linha da lista, descontando os títulos dos blocos. */
export function passoDaLista(n: number, titulos = 0): number {
  return Math.min(40, Math.floor((ESPACO_DA_LISTA - titulos * ALTURA_DO_TITULO) / Math.max(1, n)));
}

/** Blocos da lista: um por competição (Copa, Mata-mata, Rodada…) e, por último, os Amistosos. */
export function blocosDaLista(jogos: readonly JogoDoDia[]): { titulo: string; jogos: JogoDoDia[] }[] {
  const blocos: { titulo: string; jogos: JogoDoDia[] }[] = [];
  for (const j of jogos.filter((x) => !x.amistoso)) {
    const titulo = (j.fase ?? 'Jogos').toUpperCase();
    const b = blocos.find((x) => x.titulo === titulo);
    if (b) b.jogos.push(j);
    else blocos.push({ titulo, jogos: [j] });
  }
  const amistosos = jogos.filter((x) => x.amistoso);
  if (amistosos.length) blocos.push({ titulo: 'AMISTOSOS', jogos: amistosos });
  return blocos;
}

/** Lista dos jogos do dia, um por linha (até 12). Com Amistoso e jogo oficial no mesmo dia, cada um ganha seu bloco. */
export function desenharJogosDeHoje(ctx: CanvasRenderingContext2D, jogos: readonly JogoDoDia[], dia: string, o: OpcoesDestaque = {}, titulo = 'Jogos de hoje'): void {
  comMargem(ctx, (pin) => {
  let y = topo(pin, titulo, dia, o) + 2;
  const blocos = blocosDaLista(jogos.slice(0, 12));
  const comTitulos = blocos.length > 1;
  const passo = passoDaLista(blocos.reduce((t, b) => t + b.jogos.length, 0), comTitulos ? blocos.length : 0);
  const compacto = passo < PASSO_COMPACTO;
  for (const bloco of blocos) {
    if (comTitulos) {
      const amistoso = bloco.titulo === 'AMISTOSOS';
      pin.texto(bloco.titulo, CX, y + ALTURA_DO_TITULO / 2 - 1, pin.caber(bloco.titulo, 200, 10, FONTE_DISPLAY), FONTE_DISPLAY, amistoso ? CINZA : DOURADO);
      y += ALTURA_DO_TITULO;
    }
  for (const j of bloco.jogos) {
    const h = passo - (compacto ? 3 : 4);
    const amistoso = !!j.amistoso;
    pin.placa(10, y, COLUNAS - 20, h, amistoso ? { fundo: COR.mata, sombra: COR.mata } : { fundo: COR.mataClara, sombra: COR.mata, contorno: DOURADO });
    const meio = y + h / 2;
    const hh = Math.min(18, h - 4);
    pin.placa(14, meio - hh / 2, 30, hh, amistoso ? { fundo: COR.mataMedia, sombra: COR.mata, degrau: 1 } : { fundo: DOURADO, sombra: '#C99500', degrau: 1 });
    pin.texto(`${j.hora}h`, 29, meio, compacto ? 10 : 12, FONTE_DISPLAY, amistoso ? CINZA : COR.tinta);
    const e = Math.min(1.1, (h - 4) / 24);
    desenharEscudo(pin, j.mandante, 50, meio - 12 * e, e, { estrelas: false });
    desenharEscudo(pin, j.visitante, COLUNAS - 14 - 20 * e, meio - 12 * e, e, { estrelas: false });
    const nome = (t: TimeId) => nomeCurto(t).toUpperCase();
    const larg = CX - 80;
    // O título do bloco já diz a competição: na linha fica só o nome do Clássico.
    const selo = compacto ? '' : comTitulos ? (j.classico ?? '').toUpperCase() : seloDoJogo(j);
    const tam = compacto ? 10 : 12;
    const yNome = selo ? meio - 4 : meio;
    const corNome = amistoso ? CINZA : '#FFFFFF';
    pin.texto(nome(j.mandante), CX + 18 - 12, yNome, pin.caber(nome(j.mandante), larg, tam, FONTE_DISPLAY), FONTE_DISPLAY, corNome, { alinhar: 'right' });
    pin.texto('×', CX + 18, yNome, tam - 1, FONTE_DISPLAY, DOURADO);
    pin.texto(nome(j.visitante), CX + 18 + 12, yNome, pin.caber(nome(j.visitante), larg, tam, FONTE_DISPLAY), FONTE_DISPLAY, corNome, { alinhar: 'left' });
    if (selo) pin.texto(selo, CX + 18, meio + 7, pin.caber(selo, 150, 6.5, FONTE_TEXTO, 700), FONTE_TEXTO, amistoso ? CINZA : DOURADO, { peso: 700 });
    y += passo;
  }
  }
  rodape(pin, `Ao Vivo no site e no App: ${SITE}`);
  });
}

/** Um jogo só, grande: para marcar os perfis dos dois Times no Story. */
export function desenharProximoJogo(ctx: CanvasRenderingContext2D, j: JogoDoDia, quando: string, o: OpcoesDestaque = {}): void {
  comMargem(ctx, (pin) => {
  const y = topo(pin, 'Próximo jogo', j.grupo ? NOME_DO_GRUPO[j.grupo] : 'Varzeão da Mata', o);
  pin.placa(CX - 70, y + 6, 140, 34, { fundo: DOURADO, sombra: '#C99500' });
  pin.texto(quando, CX, y + 23, pin.caber(quando, 128, 22, FONTE_DISPLAY), FONTE_DISPLAY, COR.tinta);
  const e = 3.4;
  const topoEscudo = y + 64;
  desenharEscudo(pin, j.mandante, CX - 18 - 20 * e, topoEscudo, e);
  desenharEscudo(pin, j.visitante, CX + 18, topoEscudo, e);
  pin.texto('×', CX, topoEscudo + 12 * e, 26, FONTE_DISPLAY, DOURADO, { contorno: COR.mata });
  const base = topoEscudo + 24 * e + 14;
  for (const [t, x] of [[j.mandante, CX - 18 - 10 * e], [j.visitante, CX + 18 + 10 * e]] as const) {
    const n = nomeCurto(t).toUpperCase();
    pin.texto(n, x, base, pin.caber(n, 20 * e + 20, 18, FONTE_DISPLAY), FONTE_DISPLAY, '#FFFFFF', { contorno: COR.mata });
  }
  let yy = base + 16;
  if (j.fase) {
    const f = j.fase.toUpperCase();
    pin.placa(CX - 74, yy, 148, 20, j.amistoso ? { fundo: COR.mata, sombra: COR.mata } : { fundo: DOURADO, sombra: '#C99500' });
    pin.texto(f, CX, yy + 10, pin.caber(f, 136, 13, FONTE_DISPLAY), FONTE_DISPLAY, j.amistoso ? CINZA : COR.tinta);
    yy += 26;
  }
  if (j.classico) {
    pin.placa(CX - 74, yy, 148, 20, { fundo: COR.mataClara, sombra: COR.mata, contorno: DOURADO });
    pin.texto(j.classico, CX, yy + 10, pin.caber(j.classico, 136, 13, FONTE_DISPLAY), FONTE_DISPLAY, DOURADO);
    yy += 26;
  }
  // Faixa vazia de propósito: é onde entram as menções aos perfis dos Times.
  paragrafo(pin, 'Chama a torcida!', CX, Math.max(yy + 8, 336), 230, 12, COR.placa, { peso: 700 });
  rodape(pin, `Ao Vivo no site e no App: ${SITE}`);
  });
}

/** Colunas e altura das linhas das Vagas: 7 Posições na T4 e linhas menores com mais de 8 Times. */
export function layoutDasVagas(times: readonly VagasDoTime[]): { posicoes: readonly Posicao[]; alto: number; passo: number } {
  const posicoes = times.some((v) => v.livres.LAT + v.livres.VOL + v.livres.PON > 0) ? POSICOES_T4 : POSICOES;
  return times.length > 8 ? { posicoes, alto: 19, passo: 20.5 } : { posicoes, alto: 24, passo: 27 };
}

/** Vagas livres por Posição em cada Time de um Grupo (ou Série), até 10 Times (Expansão). */
export function desenharVagas(ctx: CanvasRenderingContext2D, rotulo: string, times: readonly VagasDoTime[], o: OpcoesDestaque = {}): void {
  comMargem(ctx, (pin) => {
  let y = topo(pin, 'Vagas abertas', rotulo, o);
  const { posicoes, alto, passo } = layoutDasVagas(times);
  const onze = posicoes.length > POSICOES.length;
  const colunas = (i: number) => (onze ? 83 + i * 27 : 104 + i * 40);
  const largura = onze ? 24 : 30;
  posicoes.forEach((p, i) => pin.texto(p, colunas(i), y + 6, 11, FONTE_DISPLAY, DOURADO));
  y += 14;
  const aperto = times.length > 8;
  const meio = alto / 2;
  for (const v of times) {
    pin.placa(10, y, COLUNAS - 20, alto, { fundo: COR.mataMedia, sombra: COR.mata });
    desenharEscudo(pin, v.time, 14, y + (aperto ? 1.5 : 2), aperto ? 0.64 : 0.84, { estrelas: false });
    const n = nomeCurto(v.time).toUpperCase();
    const larguraDoNome = onze ? 35 : 50;
    pin.texto(n, 34, y + meio, pin.caber(n, larguraDoNome, 11, FONTE_DISPLAY), FONTE_DISPLAY, '#FFFFFF', { alinhar: 'left' });
    posicoes.forEach((p, i) => {
      const livre = v.livres[p];
      const x = colunas(i);
      if (livre > 0) {
        pin.placa(x - largura / 2, y + (aperto ? 2 : 3), largura, alto - (aperto ? 4 : 6), { fundo: VERDE, sombra: '#6FB35C', degrau: 1 });
        pin.texto(String(livre), x, y + meio, 13, FONTE_DISPLAY, COR.tinta);
      } else {
        pin.placa(x - largura / 2, y + (aperto ? 2 : 3), largura, alto - (aperto ? 4 : 6), { fundo: COR.mata, sombra: COR.mata, degrau: 1 });
        pin.texto('CHEIO', x, y + meio, onze ? 9 : 10, FONTE_DISPLAY, VERMELHO);
      }
    });
    y += passo;
  }
  paragrafo(pin, 'Número = vagas livres. Comente em qualquer Reels:', CX, y + 5, 236, 9.5, COR.placa);
  rodape(pin, 'ENTRO + TIME + POSIÇÃO');
  });
}

/** Um confronto ainda sem Times: os dois lados são "vencedor de A × B". */
export interface ConfrontoADefinir {
  hora: number;
  lados: readonly [readonly [TimeId, TimeId], readonly [TimeId, TimeId]];
}

/** Chave do dia (Semis da Copa ou do Mata-mata antes de as fases anteriores acabarem). */
export function desenharChave(ctx: CanvasRenderingContext2D, titulo: string, subtitulo: string, confrontos: readonly ConfrontoADefinir[], o: OpcoesDestaque = {}): void {
  comMargem(ctx, (pin) => {
  let y = topo(pin, titulo, subtitulo, o) + 4;
  for (const c of confrontos.slice(0, 2)) {
    pin.placa(10, y, COLUNAS - 20, 102, { fundo: COR.mataMedia, sombra: COR.mata, contorno: DOURADO });
    pin.placa(CX - 24, y - 8, 48, 18, { fundo: DOURADO, sombra: '#C99500' });
    pin.texto(`${c.hora}h`, CX, y + 1, 14, FONTE_DISPLAY, COR.tinta);
    c.lados.forEach(([a, b], i) => {
      const ly = y + 18 + i * 44;
      pin.texto('Vencedor de', CX, ly, 7.5, FONTE_TEXTO, COR.placa, { peso: 700 });
      const meio = ly + 18;
      desenharEscudo(pin, a, 20, meio - 12, 1, { estrelas: false });
      desenharEscudo(pin, b, COLUNAS - 20 - 20, meio - 12, 1, { estrelas: false });
      const na = nomeCurto(a).toUpperCase();
      const nb = nomeCurto(b).toUpperCase();
      pin.texto(na, 46, meio, pin.caber(na, CX - 62, 12, FONTE_DISPLAY), FONTE_DISPLAY, '#FFFFFF', { alinhar: 'left' });
      pin.texto(nb, COLUNAS - 46, meio, pin.caber(nb, CX - 62, 12, FONTE_DISPLAY), FONTE_DISPLAY, '#FFFFFF', { alinhar: 'right' });
      pin.texto('ou', CX, meio, 9, FONTE_TEXTO, DOURADO, { peso: 700 });
      if (i === 0) pin.texto('×', CX, ly + 36, 13, FONTE_DISPLAY, DOURADO);
    });
    y += 116;
  }
  rodape(pin, `Ao Vivo no site e no App: ${SITE}`);
  });
}

/** Os jogos grandes de um dia (Semis, Final) num Story só, com Times já definidos. */
export function desenharDecisivos(ctx: CanvasRenderingContext2D, titulo: string, subtitulo: string, jogos: readonly JogoDoDia[], o: OpcoesDestaque = {}): void {
  comMargem(ctx, (pin) => {
  let y = topo(pin, titulo, subtitulo, o) + 4;
  for (const j of jogos.slice(0, 2)) {
    pin.placa(10, y, COLUNAS - 20, 102, { fundo: COR.mataMedia, sombra: COR.mata, contorno: DOURADO });
    pin.placa(CX - 24, y - 8, 48, 18, { fundo: DOURADO, sombra: '#C99500' });
    pin.texto(`${j.hora}h`, CX, y + 1, 14, FONTE_DISPLAY, COR.tinta);
    const e = 2.2;
    const te = y + 16;
    desenharEscudo(pin, j.mandante, CX - 26 - 20 * e, te, e, { estrelas: false });
    desenharEscudo(pin, j.visitante, CX + 26, te, e, { estrelas: false });
    pin.texto('×', CX, te + 12 * e, 18, FONTE_DISPLAY, DOURADO, { contorno: COR.mata });
    const base = te + 24 * e + 9;
    for (const [t, x] of [[j.mandante, CX - 26 - 10 * e], [j.visitante, CX + 26 + 10 * e]] as const) {
      const n = nomeCurto(t).toUpperCase();
      pin.texto(n, x, base, pin.caber(n, 80, 13, FONTE_DISPLAY), FONTE_DISPLAY, '#FFFFFF', { contorno: COR.mata });
    }
    if (j.classico) pin.texto(j.classico.toUpperCase(), CX, y + 96, 7, FONTE_TEXTO, DOURADO, { peso: 700 });
    y += 116;
  }
  rodape(pin, `Ao Vivo no site e no App: ${SITE}`);
  });
}

export type StoryDoDia =
  | { tipo: 'JOGOS_DE_HOJE'; dia: string; jogos: JogoDoDia[]; /** Amistosos (ADR-0129): "Amistosos de hoje". */ titulo?: string }
  | { tipo: 'PROXIMO_JOGO'; quando: string; jogo: JogoDoDia }
  | { tipo: 'VAGAS'; rotulo: string; times: VagasDoTime[] }
  | { tipo: 'DECISIVOS'; titulo: string; subtitulo: string; jogos: JogoDoDia[] }
  | { tipo: 'CHAVE'; titulo: string; subtitulo: string; confrontos: ConfrontoADefinir[] };

export function desenharStoryDoDia(ctx: CanvasRenderingContext2D, s: StoryDoDia, o: OpcoesDestaque = {}): void {
  if (s.tipo === 'JOGOS_DE_HOJE') desenharJogosDeHoje(ctx, s.jogos, s.dia, o, s.titulo);
  else if (s.tipo === 'PROXIMO_JOGO') desenharProximoJogo(ctx, s.jogo, s.quando, o);
  else if (s.tipo === 'DECISIVOS') desenharDecisivos(ctx, s.titulo, s.subtitulo, s.jogos, o);
  else if (s.tipo === 'CHAVE') desenharChave(ctx, s.titulo, s.subtitulo, s.confrontos, o);
  else desenharVagas(ctx, s.rotulo, s.times.slice(0, 10), o);
}
