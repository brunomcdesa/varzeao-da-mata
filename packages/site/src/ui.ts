/** Peças pequenas de interface: HTML seguro, escudos e bonecos em pixel art, rótulos. */
import { ALTURA_DAS_ESTRELAS, ALTURA_ESCUDO, ALTURA_SPRITE, LARGURA_ESCUDO, LARGURA_SPRITE, escudo, estrelasDoEscudo, filaDeEstrelas, sprite, spriteDoTecnico, visualDoJogador, uniformeAgora, aparencia, type Pose } from '@liga/renderer';
import { FALA_DO_TIME, IDENTIDADE, formacaoDasPosicoesT4, lugaresPorPosicaoT4, nomeDoClassico, type ForcaDoTime, type ItensEquipados, type Posicao, type PosicaoT4, type TimeId, type SituacaoDosCartoes } from '@liga/shared';

/** Trecho de HTML já escapado. */
export class Html {
  constructor(readonly s: string) {}
  toString(): string {
    return this.s;
  }
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v: unknown) => String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]!);

function valor(v: unknown): string {
  if (v instanceof Html) return v.s;
  if (Array.isArray(v)) return v.map(valor).join('');
  if (v === null || v === undefined || v === false) return '';
  return esc(v);
}

/** html`<p>${texto}</p>`: interpolações são escapadas; Html e listas de Html entram como estão. */
export function html(partes: TemplateStringsArray, ...vals: unknown[]): Html {
  let s = partes[0]!;
  vals.forEach((v, i) => (s += valor(v) + partes[i + 1]!));
  return new Html(s);
}

const imagens = new Map<string, string>();
function paraDataUrl(chave: string, desenhar: () => HTMLCanvasElement | OffscreenCanvas, w: number, h: number): string {
  const pronta = imagens.get(chave);
  if (pronta) return pronta;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(desenhar(), 0, 0);
  const url = c.toDataURL('image/png');
  imagens.set(chave, url);
  return url;
}

/** Abaixo desta escala o escudo é ícone de lista: a estrela viraria um borrão e invadiria a linha de cima. */
export const ESCALA_MINIMA_DAS_ESTRELAS = 1.5;

/**
 * Escudo em pixel art; `escala` multiplica os 20×24 pixels originais. Com Título, as estrelas
 * (ADR-0060) vão na mesma imagem, acima do escudo, com margem negativa: o escudo ocupa o mesmo
 * lugar na página, com ou sem estrela. Com `reservar`, a imagem cresce para cima em vez de
 * invadir o que está acima (escudo sozinho logo abaixo de um título).
 */
export function escudoImg(time: TimeId, escala = 2, classe = '', o: { reservar?: boolean } = {}): Html {
  const fila = escala >= ESCALA_MINIMA_DAS_ESTRELAS ? filaDeEstrelas(time) : [];
  const alt = IDENTIDADE[time].nome + (fila.length ? ` (${fila.length} ${fila.length === 1 ? 'Título' : 'Títulos'})` : '');
  if (!fila.length) {
    const src = paraDataUrl(`escudo-${time}`, () => escudo(time), LARGURA_ESCUDO, ALTURA_ESCUDO);
    return html`<img class="pixel escudo ${classe}" src="${src}" width="${LARGURA_ESCUDO * escala}" height="${ALTURA_ESCUDO * escala}" alt="${alt}" />`;
  }
  const estrelas = estrelasDoEscudo(time)!;
  const w = Math.max(LARGURA_ESCUDO, estrelas.width);
  const h = ALTURA_ESCUDO + ALTURA_DAS_ESTRELAS;
  const src = paraDataUrl(`escudo-${time}-${fila.join(',')}`, () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.drawImage(estrelas, Math.round((w - estrelas.width) / 2), 0);
    g.drawImage(escudo(time), Math.round((w - LARGURA_ESCUDO) / 2), ALTURA_DAS_ESTRELAS);
    return c;
  }, w, h);
  const lado = (((w - LARGURA_ESCUDO) / 2) * escala).toFixed(2);
  const estilo = `${o.reservar ? '' : `margin-top:-${ALTURA_DAS_ESTRELAS * escala}px;`}margin-left:-${lado}px;margin-right:-${lado}px`;
  return html`<img class="pixel escudo com-estrelas ${classe}" src="${src}" width="${w * escala}" height="${h * escala}" style="${estilo}" alt="${alt}" />`;
}

/** Boneco do Jogador com o uniforme do Time (o mesmo do vídeo, pelo @). */
export function bonecoImg(time: TimeId, posicao: Posicao, username: string | null, escala = 3, pose: Pose = 'FRENTE_PARADO', classe = ''): Html {
  const nome = username ? `@${username}` : `base-${time}-${posicao}`;
  const v = visualDoJogador(time, posicao, nome, uniformeAgora(time));
  const src = paraDataUrl(`boneco-${pose}-${time}-${posicao}-${nome}-${v.pele}-${v.cabelo}-${v.penteado ?? ''}-${v.boneco ?? ''}-${v.modelo ?? ''}${v.camisa}${v.detalhe}${v.calcao}${v.meiao}`, () => sprite(pose, v), LARGURA_SPRITE, ALTURA_SPRITE);
  return html`<img class="pixel boneco ${classe}" src="${src}" width="${LARGURA_SPRITE * escala}" height="${ALTURA_SPRITE * escala}" alt="" />`;
}

/**
 * O boneco do Técnico (ADR-0122): o mesmo da beira do campo, de agasalho do Time (ou Terno) e com
 * os Itens da Loja do Técnico, parado.
 */
export function bonecoDoTecnicoImg(time: TimeId, username: string, itens: ItensEquipados | null | undefined, escala = 3, classe = ''): Html {
  const nome = `@${username}`;
  const a = aparencia(nome);
  const chaveItens = itens ? Object.entries(itens).sort().map(([k, v]) => `${k}:${v}`).join(',') : '';
  const src = paraDataUrl(`tecnico-${time}-${nome}-${a.pele}-${a.cabelo}-${chaveItens}`, () => spriteDoTecnico('PARADO', time, nome, itens), LARGURA_SPRITE, ALTURA_SPRITE);
  return html`<img class="pixel boneco boneco-tecnico ${classe}" src="${src}" width="${LARGURA_SPRITE * escala}" height="${ALTURA_SPRITE * escala}" alt="" />`;
}

export const NOME_DA_POSICAO: Record<Posicao, string> = { GOL: 'Goleiro', ZAG: 'Zagueiro', LAT: 'Lateral', VOL: 'Volante', MEI: 'Meia', PON: 'Ponta', ATA: 'Atacante' };
/** Plural da Posição: "Lateral" vira "Laterais", o resto leva "s" ("Pontas", "Volantes"). */
export const pluralDaPosicao = (p: Posicao): string => (p === 'LAT' ? 'Laterais' : `${NOME_DA_POSICAO[p]}s`);
export const POSICOES_EM_ORDEM: Posicao[] = ['GOL', 'ZAG', 'MEI', 'ATA'];
/** As Posições da T4 em diante (11 em campo, ADR-0148), da defesa para o ataque. */
export const POSICOES_DO_ONZE_EM_ORDEM: Posicao[] = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'];
/** A lista de Posições da Temporada: 7 com 11 em campo, 4 antes. */
export const posicoesDaTemporada = (onze: boolean): Posicao[] => (onze ? POSICOES_DO_ONZE_EM_ORDEM : POSICOES_EM_ORDEM);

export const curto = (t: TimeId) => FALA_DO_TIME[t].curto;

export function timeLink(t: TimeId, escala = 1): Html {
  return html`<a class="time-link" href="#/time/${t}">${escudoImg(t, escala)}<span>${curto(t)}</span></a>`;
}

export function jogadorLink(id: string | null, username: string | null, apelido?: string | null): Html {
  if (!id || !username) return html`<span class="base" title="Jogador da Base: completa a vaga sem inscrito">Base</span>`;
  return apelido ? html`<a class="arroba" href="#/jogador/${id}" title="@${username}">${apelido}</a>` : html`<a class="arroba" href="#/jogador/${id}">@${username}</a>`;
}

export function rotuloClassico(a: TimeId, b: TimeId): string | null {
  return nomeDoClassico(a, b);
}

/** Cor de texto legível sobre a cor do Time. */
export function tintaSobre(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const luz = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luz > 0.58 ? '#24170E' : '#FFFFFF';
}

export const nota = (n: number | null) => (n === null ? '–' : n.toFixed(1).replace('.', ','));

/** Taça em pixel art (9×10), em SVG para escalar sem borrar. */
const TACA = ['.xxxxxxx.', 'xxxxxxxxx', 'x.xxxxx.x', 'x.xxxxx.x', '.xxxxxxx.', '..xxxxx..', '...xxx...', '....x....', '...xxx...', '..xxxxx..'];
export function taca(tamanho = 36, classe = ''): Html {
  const rects = TACA.flatMap((linha, y) => [...linha].map((c, x) => (c === 'x' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : ''))).join('');
  return new Html(`<svg class="taca ${classe}" viewBox="0 0 9 10" width="${tamanho}" height="${Math.round((tamanho * 10) / 9)}" shape-rendering="crispEdges" aria-hidden="true" fill="currentColor">${rects}</svg>`);
}

/** Número da camisa escolhido pelo dono (ADR-0013): um quadradinho logo depois do @. */
export function camisaNum(numero: number | null | undefined): Html {
  return numero ? html`<span class="camisa-num" title="Camisa ${numero}" aria-label="camisa ${numero}">${numero}</span>` : html``;
}

/** O @ com a camisa ao lado, sempre na mesma linha. */
/** Faixa de Capitão (T2, ADR-0020): um "C" ao lado do nome. */
export const faixaC = (capitao: boolean | undefined): Html => (capitao ? html`<abbr class="faixa-capitao" title="Capitão">C</abbr>` : html``);
/** O nome com a faixa "C" na mesma linha (dentro de listas em grade). */
export const comFaixa = (conteudo: Html, capitao: boolean | undefined): Html => (capitao ? html`<span class="com-faixa">${conteudo}${faixaC(true)}</span>` : conteudo);

export function comCamisa(conteudo: Html | string, numero: number | null | undefined): Html {
  return numero ? html`<span class="com-camisa"><span class="com-camisa-nome">${conteudo}</span>${camisaNum(numero)}</span>` : html`${conteudo}`;
}

/** Barra de 40 a 99 (a faixa de OVR da Liga), em %. */
const nivel = (v: number) => Math.round(Math.max(0, Math.min(1, (v - 40) / 59)) * 100);

/** Força do Time (ADR-0028): OVR grande e barras de Ataque, Meio e Defesa. */
export function forcaHtml(f: ForcaDoTime, rotulo = 'OVR do Time'): Html {
  const setores: [string, string, number][] = [
    ['ATA', 'Ataque', f.ataque],
    ['MEI', 'Meio', f.meio],
    ['DEF', 'Defesa', f.defesa],
  ];
  return html`<div class="forca" role="group" aria-label="${rotulo}: ${f.ovr}">
    <span class="forca-ovr"><b>${f.ovr}</b><small>OVR</small></span>
    <dl class="forca-setores">${setores.map(
      ([sigla, nome, v]) => html`<div><dt title="${nome}">${sigla}</dt><dd><span class="forca-barra" aria-hidden="true"><span style="width:${nivel(v)}%"></span></span><b>${v}</b></dd></div>`,
    )}</dl>
  </div>`;
}

/** Duas forças frente a frente (Partida): mandante à esquerda, visitante à direita. */
export function duelaDeForcas(m: ForcaDoTime, v: ForcaDoTime, nomes: [string, string]): Html {
  const linhas: [string, number, number][] = [
    ['OVR', m.ovr, v.ovr],
    ['Ataque', m.ataque, v.ataque],
    ['Meio', m.meio, v.meio],
    ['Defesa', m.defesa, v.defesa],
  ];
  return html`<table class="duelo-forca">
    <caption class="sr">Força em campo: ${nomes[0]} contra ${nomes[1]}</caption>
    <thead><tr><th scope="col" class="lado-nome m">${nomes[0]}</th><th></th><th scope="col" class="lado-nome v">${nomes[1]}</th></tr></thead>
    <tbody>${linhas.map(
      ([nome, a, b]) => html`<tr class="${nome === 'OVR' ? 'geral' : ''}">
        <td class="lado m ${a > b ? 'melhor' : ''}"><b>${a}</b><span class="forca-barra" aria-hidden="true"><span style="width:${nivel(a)}%"></span></span></td>
        <th scope="row">${nome}</th>
        <td class="lado v ${b > a ? 'melhor' : ''}"><span class="forca-barra" aria-hidden="true"><span style="width:${nivel(b)}%"></span></span><b>${b}</b></td>
      </tr>`,
    )}</tbody>
  </table>`;
}

/** Forma recente: os últimos jogos do Time (mais antigo à esquerda), V/E/D. */
export function formaHtml(forma: ('V' | 'E' | 'D')[]): Html {
  if (!forma.length) return html`<span class="forma vazia">–</span>`;
  const nome = { V: 'Vitória', E: 'Empate', D: 'Derrota' };
  return html`<span class="forma" role="img" aria-label="Últimos jogos: ${forma.map((r) => nome[r]).join(', ')}">${forma.map((r) => html`<span class="forma-${r.toLowerCase()}" title="${nome[r]}">${r}</span>`)}</span>`;
}

/** x (0 a 1) de cada Jogador numa linha do campinho com `n` Jogadores daquela Posição. */
export function xDoCampinho(posicao: Posicao, n: number, onze = false): number[] {
  if (n <= 1) return [0.5];
  // 11 em campo (T4): laterais e pontas abertos nas beiradas, o resto espalhado no meio.
  if (onze) {
    if (posicao === 'LAT' || posicao === 'PON') return n === 2 ? [0.14, 0.86] : Array.from({ length: n }, (_, i) => 0.14 + (0.72 * i) / (n - 1));
    if (n === 2) return posicao === 'ATA' ? [0.33, 0.67] : posicao === 'ZAG' ? [0.36, 0.64] : [0.32, 0.68];
    return Array.from({ length: n }, (_, i) => 0.24 + (0.52 * i) / (n - 1));
  }
  if (n === 2) return posicao === 'ATA' ? [0.36, 0.64] : [0.28, 0.72];
  return Array.from({ length: n }, (_, i) => 0.2 + (0.6 * i) / (n - 1));
}

export interface NoCampinho {
  posicao: Posicao;
  time: TimeId;
  username: string | null;
  apelido?: string | null;
  ovr: number;
  href?: string;
  /** Confirmou Presença (ADR-0216): ganha o ✓ no rótulo. */
  confirmou?: boolean;
}

/**
 * Escalação desenhada no campinho. Cada linha se espalha pelo número de Jogadores que tem nela,
 * então qualquer Formação (2-2-2, 2-3-1, 3-2-1, 3-1-2; ADR-0044) fica no lugar certo.
 * `metade`: só um Time, de baixo para cima; sem ela, dois Times frente a frente (o de cima
 * ataca para baixo).
 */
export function campinho(baixo: NoCampinho[], cima?: NoCampinho[]): Html {
  const meia = !cima;
  // Com 11 em campo (alguém de LAT, VOL ou PON), as linhas se repartem pelo campo e o boneco encolhe um pouco.
  const onze = [...baixo, ...(cima ?? [])].some((j) => j.posicao === 'LAT' || j.posicao === 'VOL' || j.posicao === 'PON');
  // Dois Times: cada um no seu campo, sem se encostar no meio. Um Time: o campo inteiro dele.
  const linhas: Record<Posicao, number> = meia ? { GOL: 0.88, ZAG: 0.66, LAT: 0.62, VOL: 0.55, MEI: 0.44, PON: 0.26, ATA: 0.2 } : { GOL: 0.95, ZAG: 0.83, LAT: 0.8, VOL: 0.77, MEI: 0.71, PON: 0.62, ATA: 0.59 };
  const lugar = (j: NoCampinho, x: number, y: number, topo: boolean) => {
    if (topo) y = 1 - y;
    const nome = j.username ? j.apelido || `@${j.username}` : 'Base';
    const corpo = html`${bonecoImg(j.time, j.posicao, j.username, meia ? (onze ? 1.6 : 2) : 1.5)}<span class="nc-rotulo">${j.confirmou ? html`<span class="nc-visto" role="img" aria-label="Confirmou Presença">✓</span>` : ''}<span class="nc-nome">${nome}</span><span class="nc-ovr">${j.ovr}</span></span>`;
    return html`<li class="no-campinho" style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%">${j.href ? html`<a href="${j.href}">${corpo}</a>` : corpo}</li>`;
  };
  const time = (js: NoCampinho[], topo: boolean) => {
    const vistos: Record<string, number> = {};
    const formacao = onze ? formacaoDasPosicoesT4(js.map((j) => j.posicao)) : null;
    const lugares = formacao ? lugaresPorPosicaoT4(formacao) : null;
    const total = (p: Posicao) => js.filter((j) => j.posicao === p).length;
    const ys = onze && !lugares ? linhasDoOnze(js) : linhas;
    return js.map((j) => {
      const k = (vistos[j.posicao] = (vistos[j.posicao] ?? -1) + 1);
      // Onze numa Formação da T4: o desenho da Formação (linhas pelos números dela, ADR-0163).
      if (lugares) {
        const v = j.posicao === 'GOL' ? null : lugares[j.posicao as PosicaoT4]?.[k];
        const { gol, defesa, frente } = meia ? LINHAS_DO_ONZE_EM_MEIO_CAMPO : LINHAS_DO_ONZE_EM_DOIS_TIMES;
        if (j.posicao === 'GOL' || v) return lugar(j, v?.x ?? 0.5, v ? frente + (defesa - frente) * v.y : gol, topo);
      }
      return lugar(j, xDoCampinho(j.posicao, total(j.posicao), onze)[k] ?? 0.5, ys[j.posicao], topo);
    });
  };
  return html`<div class="campinho ${meia ? 'meio-campo' : ''}${onze ? ' onze' : ''}"><ul aria-label="Escalação no campo">${time(baixo, false)}${cima ? time(cima, true) : ''}</ul></div>`;
}

/** Altura (0 a 1, de cima para baixo) do goleiro, da linha de trás e da linha da frente no campinho de 11. */
const LINHAS_DO_ONZE_EM_MEIO_CAMPO = { gol: 0.88, defesa: 0.67, frente: 0.18 };
const LINHAS_DO_ONZE_EM_DOIS_TIMES = { gol: 0.95, defesa: 0.84, frente: 0.6 };

/**
 * Linhas do campinho com 11 em campo fora de uma Formação conhecida: goleiro, defesa (zagueiros e laterais), volantes, meias e
 * ataque (atacantes e pontas). Só as linhas que a Formação usa, repartidas por igual no campo.
 */
function linhasDoOnze(js: NoCampinho[]): Record<Posicao, number> {
  const linhaDe: Record<Posicao, number> = { GOL: 0, ZAG: 1, LAT: 1, VOL: 2, MEI: 3, PON: 4, ATA: 4 };
  const usadas = [...new Set(js.map((j) => linhaDe[j.posicao]))].sort((a, b) => a - b);
  const y = (linha: number) => (usadas.length < 2 ? 0.5 : 0.88 - (0.88 - 0.17) * (usadas.indexOf(linha) / (usadas.length - 1)));
  // Pontas um pouco atrás do centroavante, como no 4-3-3.
  return { GOL: y(0), ZAG: y(1), LAT: y(1), VOL: y(2), MEI: y(3), PON: y(4) + 0.04, ATA: y(4) };
}

/** Cartãozinho em pixel (ADR-0116), ao lado dos selos de Suspensão e Pendurado. */
export function cartaozinho(cor: 'amarelo' | 'vermelho'): Html {
  return html`<span class="cartaozinho ${cor}" aria-hidden="true"></span>`;
}

/** Cartão que o Jogador levou nesta Partida, na Escalação. No segundo amarelo, os dois cartões. */
export function cartaoNoJogo(d: { amarelos?: number; expulso?: boolean } | undefined): Html | '' {
  if (d?.expulso) {
    const segundo = (d.amarelos ?? 0) >= 2;
    return html`<small class="cartao-no-jogo vermelho" title="${segundo ? 'Expulso pelo segundo amarelo' : 'Expulso com vermelho direto'}">${segundo ? cartaozinho('amarelo') : ''}${cartaozinho('vermelho')}Expulso</small>`;
  }
  if (d?.amarelos) return html`<small class="cartao-no-jogo amarelo">${cartaozinho('amarelo')}Levou amarelo</small>`;
  return '';
}

/**
 * Selo de Cartões no Elenco (ADR-0116): "Suspenso" (fora do próximo jogo do Time) ou
 * "Pendurado" (com um amarelo na série: mais um e fica fora do jogo seguinte).
 */
export function seloDosCartoes(c: SituacaoDosCartoes | undefined): Html | '' {
  if (c?.suspenso) {
    const porque = c.suspenso === 'EXPULSAO' ? 'expulso no último jogo' : `${c.amarelos}º amarelo no último jogo`;
    return html` <span class="selo-cartao suspenso" title="Fora do próximo jogo: ${porque}">${cartaozinho(c.suspenso === 'EXPULSAO' ? 'vermelho' : 'amarelo')}Suspenso</span>`;
  }
  if (c?.pendurado) return html` <span class="selo-cartao pendurado" title="${c.amarelos} amarelo${c.amarelos === 1 ? '' : 's'} na Temporada: mais um e fica fora do jogo seguinte">${cartaozinho('amarelo')}Pendurado</span>`;
  return '';
}
