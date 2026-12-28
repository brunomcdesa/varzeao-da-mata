/**
 * Página de gravação do Reels (modo quadro a quadro). Não tem relógio nem animação própria:
 * quem controla é o script de gravação, que chama `varzea.preparar` e depois pede cada
 * quadro pelo número. O quadro N é sempre igual, então dá para regravar só um trecho.
 */
import jersey400 from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';
import pixelify500 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-500-normal.woff2';
import pixelify600 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2';
import pixelify700 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2';
import escudoDaLigaPng from '../../../docs/marca/escudo.png';
import { TIMES, type TimeId } from '@liga/shared';
import { ALTURA_ESCUDO, LARGURA_ESCUDO, definirEstrelas, escudo as escudoDoTime } from '../src/escudos.js';
import type { VarzeaApi } from './api.js';
import { definirAparencias, definirItens } from '../src/sprites.js';
import telaBusca from './telas/1-busca.png';
import telaConvite from './telas/2-convite.png';
import telaCodigo from './telas/3-codigo.png';
import telaVinculado from './telas/4-vinculado.png';
import telaTransferencia from './telas/5-transferencia.png';
import telaPedido from './telas/6-pedido.png';
import telaFeito from './telas/7-feito.png';
import telaVisual from './telas/8-visual.png';
import telaVisualEscolhido from './telas/8b-visual-escolhido.png';
import telaCamisa from './telas/9-visual-escolhido.png';
import telaCard from './telas/11-card.png';
import ideias3dJpg from './ideias-3d.jpg';
import emojiGol from './emojis/gol.png';
import emojiFogo from './emojis/fogo.png';
import emojiSusto from './emojis/susto.png';
import emojiPalmas from './emojis/palmas.png';
import type { TelaDoSite } from '../src/anuncio.js';
import { CATALOGO_DOS_REELS, type DadosDosReels, type RecursosDosReels, type TipoDeReels } from '../src/catalogoDosReels.js';
import type { MinimosDaNarracao } from '../src/roteiroDeCartelas.js';
import { desenharStoryDoDia, type StoryDoDia } from '../src/storiesDoDia.js';
import { desenharCapaDoDestaque, desenharStory, type CampeaoNoDestaque, type Destaque, type Story } from '../src/destaquesDoPerfil.js';
import { Roteiro, Timeline, desenharCapa, desenharQuadroVideo, type OpcoesVideo, type PartidaParaVideo } from '../src/index.js';

const FONTES: [string, string, string][] = [
  ['Jersey 10', '400', jersey400],
  ['Pixelify Sans', '500', pixelify500],
  ['Pixelify Sans', '600', pixelify600],
  ['Pixelify Sans', '700', pixelify700],
];

const canvas = document.getElementById('video') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

interface SegmentoDaPrevia {
  tipo: string;
  inicio: number;
  fim: number;
  resolucao?: number;
}

/** O que está pronto para gravar: uma Partida ou um Reels de cartelas. */
interface Cena {
  duracao: number;
  totalQuadros(fps: number): number;
  /** Desenha o instante `t` (s de vídeo). */
  desenhar(t: number): void;
  segmentos(): SegmentoDaPrevia[];
  /** Capa própria (só a Partida tem). */
  desenharCapa?(): void;
}

let cena: Cena | null = null;
let fps = 30;

const cenaPronta = (): Cena => {
  if (!cena) throw new Error('chame varzea.preparar antes');
  return cena;
};

function montarCena(nova: Cena, quadrosPorSegundo: number): { duracao: number; totalQuadros: number } {
  cena = nova;
  fps = quadrosPorSegundo;
  return { duracao: nova.duracao, totalQuadros: nova.totalQuadros(fps) };
}

const emojis: HTMLImageElement[] = [emojiGol, emojiFogo, emojiSusto, emojiPalmas].map((src) => Object.assign(new Image(), { src }));
const emojisProntos = Promise.all(emojis.map((img) => img.decode()));
const URL_DAS_TELAS: Record<TelaDoSite, string> = { busca: telaBusca, convite: telaConvite, codigo: telaCodigo, vinculado: telaVinculado, transferencia: telaTransferencia, pedido: telaPedido, feito: telaFeito, visual: telaVisual, visualEscolhido: telaVisualEscolhido, camisa: telaCamisa, card: telaCard };
const telas: Partial<Record<TelaDoSite, HTMLImageElement>> = {};
const telasProntas = Promise.all(
  (Object.entries(URL_DAS_TELAS) as [TelaDoSite, string][]).map(
    ([nome, url]) =>
      new Promise<void>((ok, erro) => {
        const img = new Image();
        img.onload = () => ok();
        img.onerror = () => erro(new Error(`tela ${nome} não carregou`));
        img.src = url;
        telas[nome] = img;
      }),
  ),
);

const imagem3d = new Image();
imagem3d.src = ideias3dJpg;
const escudo = new Image();
const escudoPronto = new Promise<void>((ok, erro) => {
  escudo.onload = () => ok();
  escudo.onerror = () => erro(new Error('escudo não carregou'));
  escudo.src = escudoDaLigaPng;
});

const fontesProntas = Promise.all(
  FONTES.map(async ([familia, peso, url]) => {
    const f = new FontFace(familia, `url(${url})`, { weight: peso });
    await f.load();
    document.fonts.add(f);
  }),
);

async function preparar(dados: PartidaParaVideo, quadrosPorSegundo = 30): Promise<{ duracao: number; totalQuadros: number }> {
  await Promise.all([fontesProntas, escudoPronto]);
  definirAparencias(dados.aparencias ?? {});
  definirItens(dados.itensAtuais ?? {});
  definirEstrelas(dados.estrelas ?? {});
  const roteiro = new Roteiro(new Timeline(dados.resultado, dados.escalacoes), dados.roteiro);
  const opcoes: OpcoesVideo = {
    times: dados.resultado.times,
    nomes: dados.nomes,
    ...(dados.apelidos ? { apelidos: dados.apelidos } : {}),
    ...(dados.numeros ? { numeros: dados.numeros } : {}),
    ...(dados.itens ? { itens: dados.itens } : {}),
    ...(dados.uniformes ? { uniformes: dados.uniformes } : {}),
    ...(dados.gritos ? { gritos: dados.gritos } : {}),
    ...(dados.natal ? { natal: true } : {}),
    ...(dados.estadio ? { estadio: dados.estadio } : {}),
    ...(dados.tecnicos ? { tecnicos: dados.tecnicos } : {}),
    ...(dados.capitaes ? { capitaes: dados.capitaes } : {}),
    ...(dados.suspensao ? { suspensao: dados.suspensao } : {}),
    escudo,
    ...(dados.subtitulo ? { subtitulo: dados.subtitulo } : {}),
    ...(dados.mataMata ? { mataMata: dados.mataMata } : {}),
    ...(dados.briga ? { briga: dados.briga } : {}),
    ...(dados.grupo ? { grupo: dados.grupo } : {}),
    ...(dados.amistoso ? { amistoso: true } : {}),
  };
  return montarCena(
    {
      duracao: roteiro.duracao,
      totalQuadros: (f) => roteiro.totalQuadros(f),
      desenhar: (t) => desenharQuadroVideo(ctx, roteiro, t, opcoes),
      segmentos: () => roteiro.segmentos.map((s) => ({ tipo: s.tipo, inicio: s.inicio, fim: s.fim, ...(s.resolucao !== undefined ? { resolucao: s.resolucao } : {}) })),
      desenharCapa: () => desenharCapa(ctx, roteiro.timeline.resultado, opcoes),
    },
    quadrosPorSegundo,
  );
}

const recursos: RecursosDosReels = { escudo, telas, emojis, imagem3d };

/** Prepara um Reels de cartelas do catálogo. */
async function prepararReels<K extends TipoDeReels>(tipo: K, dados: DadosDosReels[K], minimos: MinimosDaNarracao = {}, quadrosPorSegundo = 30): Promise<{ duracao: number; totalQuadros: number }> {
  await Promise.all([fontesProntas, escudoPronto, telasProntas, emojisProntos, imagem3d.decode()]);
  const reels = CATALOGO_DOS_REELS[tipo];
  await reels.aoPreparar?.(dados);
  const roteiro = reels.roteiro(dados, minimos);
  return montarCena(
    {
      duracao: roteiro.duracao,
      totalQuadros: (f) => roteiro.totalQuadros(f),
      desenhar: (t) => reels.desenhar(ctx, roteiro, t, recursos),
      segmentos: () => roteiro.segmentos.map((s) => ({ tipo: nomeDoSegmento(s), inicio: s.inicio, fim: s.fim })),
    },
    quadrosPorSegundo,
  );
}

/** O nome da cartela (ou da cena, nas Novidades), para o arquivo da prévia. */
function nomeDoSegmento(s: object): string {
  const { cartela, cena: daNovidade } = s as { cartela?: string; cena?: { id: string } };
  return cartela ?? daNovidade?.id ?? '';
}

function desenhar(n: number): void {
  cenaPronta().desenhar(n / fps);
}

/** Desenha `quantos` quadros a partir de `inicio` e devolve cada um como JPEG em base64. */
function capturar(inicio: number, quantos: number, qualidade = 0.92): string[] {
  const saida: string[] = [];
  for (let n = inicio; n < inicio + quantos; n++) {
    desenhar(n);
    saida.push(canvas.toDataURL('image/jpeg', qualidade).slice('data:image/jpeg;base64,'.length));
  }
  return saida;
}

function capa(qualidade = 0.95): string {
  const { desenharCapa: daCena } = cenaPronta();
  if (!daCena) throw new Error('só a Partida tem capa');
  daCena();
  return canvas.toDataURL('image/jpeg', qualidade).slice('data:image/jpeg;base64,'.length);
}

/** Segmentos do roteiro (para a prévia escolher quadros-chave). */
function segmentos(): SegmentoDaPrevia[] {
  return cenaPronta().segmentos();
}

/** Escudo de um Time ampliado, em PNG base64 (para exportar as artes). */
function escudoPng(time: TimeId, escala: number): string {
  const c = document.createElement('canvas');
  c.width = LARGURA_ESCUDO * escala;
  c.height = ALTURA_ESCUDO * escala;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(escudoDoTime(time), 0, 0, c.width, c.height);
  return c.toDataURL('image/png').slice('data:image/png;base64,'.length);
}

/** Capa de destaque num canvas quadrado próprio (o do vídeo é 9:16). */
async function capaDoDestaque(id: Destaque): Promise<string> {
  await Promise.all([fontesProntas, escudoPronto]);
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1080;
  desenharCapaDoDestaque(c.getContext('2d')!, id, { escudo });
  return c.toDataURL('image/png').slice('data:image/png;base64,'.length);
}

async function storyDoDestaque(story: Story, campeao?: CampeaoNoDestaque): Promise<string> {
  await Promise.all([fontesProntas, escudoPronto]);
  desenharStory(ctx, story, { escudo, ...(campeao ? { campeao } : {}) });
  return canvas.toDataURL('image/jpeg', 0.95).slice('data:image/jpeg;base64,'.length);
}

async function storyDoDia(story: StoryDoDia): Promise<string> {
  await Promise.all([fontesProntas, escudoPronto]);
  desenharStoryDoDia(ctx, story, { escudo });
  return canvas.toDataURL('image/jpeg', 0.95).slice('data:image/jpeg;base64,'.length);
}

const api: VarzeaApi = { preparar, prepararReels, desenhar, capturar, capa, segmentos, escudoPng, capaDoDestaque, storyDoDestaque, storyDoDia, times: () => [...TIMES] };
window.varzea = api;
