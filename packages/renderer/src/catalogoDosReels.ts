/**
 * Catálogo dos Reels de cartelas: para cada um, como montar o roteiro, narrar e desenhar. O gravador
 * (Node) e a página de gravação (navegador) leem daqui. Reels novo = um módulo e uma entrada aqui.
 */
import { NARRADOR_DA_ABERTURA, RoteiroDaAberturaAutomatica, desenharQuadroDaAberturaAutomatica, narracaoDaAberturaAutomatica, type DadosDaAberturaAutomatica } from './aberturaDaTemporada.js';
import { RoteiroAberturaDaTemporada, desenharQuadroAbertura, narracaoDaAbertura, type DadosDaAberturaDaTemporada } from './aberturaTemporada.js';
import { NARRADOR_DO_AGRADECIMENTO, RoteiroAgradecimentoT1, desenharQuadroAgradecimentoT1, narracaoDoAgradecimentoT1, type DadosDoAgradecimentoT1 } from './agradecimentoT1.js';
import { RoteiroAgradecimentoT2, desenharQuadroAgradecimentoT2, narracaoDoAgradecimentoT2, type DadosDoAgradecimentoT2 } from './agradecimentoT2.js';
import { RoteiroAgradecimentoT3, desenharQuadroAgradecimentoT3, narracaoDoAgradecimentoT3, type DadosDoAgradecimentoT3 } from './agradecimentoT3.js';
import { RoteiroAnuncio, desenharQuadroAnuncio, narracaoDoAnuncio, type TelaDoSite } from './anuncio.js';
import { NARRADOR_DOS_AMISTOSOS, RoteiroAmistosos, desenharQuadroAmistosos, narracaoDosAmistosos } from './anuncioDosAmistosos.js';
import { RoteiroApresentacao, desenharQuadroApresentacao, narracaoDaApresentacao, type DadosDaApresentacao } from './apresentacao.js';
import { NARRADOR_DA_CHAVE_DO_MUNDIAL, RoteiroChaveDoMundial, desenharQuadroChaveDoMundial, narracaoDaChaveDoMundial, type DadosDaChaveDoMundial } from './chaveDoMundial.js';
import { definirEstrelas } from './escudos.js';
import { NARRADOR_DA_EXPLICACAO_DO_MUNDIAL, RoteiroExplicacaoDoMundial, desenharQuadroExplicacaoDoMundial, narracaoDaExplicacaoDoMundial, type DadosDaExplicacaoDoMundial } from './explicacaoDoMundial.js';
import { RoteiroExplicacao, desenharQuadroExplicacao, narracaoDaExplicacao, type DadosDaExplicacao } from './explicacaoEscalacao.js';
import { RoteiroExplicacaoOvr, desenharQuadroExplicacaoOvr, narracaoDaExplicacaoOvr, type DadosDaExplicacaoOvr } from './explicacaoOvr.js';
import { NARRADOR_DO_FIM_DA_TEMPORADA, RoteiroDoFimDaTemporada, desenharQuadroDoFimDaTemporada, narracaoDoFimDaTemporada, type DadosDoFimDaTemporada } from './fimDaTemporada.js';
import { NARRADOR_DA_MUDANCA_DE_ENDERECO, RoteiroMudancaDeEndereco, desenharQuadroMudancaDeEndereco, narracaoDaMudancaDeEndereco } from './mudancaDeEndereco.js';
import type { EventoSonoro, Fala } from './narracao.js';
import { RoteiroNovidades, desenharQuadroNovidades, narracaoDasNovidades, type DadosDasNovidades } from './novidades.js';
import { RoteiroNovidadesT5, desenharQuadroNovidadesT5, narracaoDasNovidadesT5, prepararNovidadesT5, type DadosDasNovidadesT5 } from './novidadesT5.js';
import { NARRADOR_DO_PERFIL_DO_TIME, RoteiroPerfilDoTime, desenharQuadroPerfilDoTime, narracaoDoPerfilDoTime, type DadosDoPerfilDoTime } from './perfilDoTime.js';
import { NARRADOR_DO_REBALANCEAMENTO, RoteiroRebalanceamentoT2, desenharQuadroRebalanceamentoT2, narracaoDoRebalanceamentoT2, type DadosDoRebalanceamentoT2 } from './rebalanceamentoT2.js';
import { RoteiroResumo, desenharQuadroResumo, narracaoDoResumo, type DadosDoResumo } from './resumo.js';
import type { Segmento } from './roteiro.js';
import type { MinimosDaNarracao, RoteiroEmSequencia } from './roteiroDeCartelas.js';
import { definirAparencias, definirItens } from './sprites.js';

/** O que cada Reels recebe (`null`: o conteúdo é fixo). */
export interface DadosDosReels {
  RESUMO: DadosDoResumo;
  APRESENTACAO: DadosDaApresentacao;
  ABERTURA: DadosDaAberturaDaTemporada;
  ANUNCIO: null;
  EXPLICACAO: DadosDaExplicacao;
  EXPLICACAO_OVR: DadosDaExplicacaoOvr;
  AGRADECIMENTO_T1: DadosDoAgradecimentoT1;
  AGRADECIMENTO_T2: DadosDoAgradecimentoT2;
  AGRADECIMENTO_T3: DadosDoAgradecimentoT3;
  REBALANCEAMENTO_T2: DadosDoRebalanceamentoT2;
  PERFIL_DO_TIME: DadosDoPerfilDoTime;
  MUDANCA_DE_ENDERECO: null;
  AMISTOSOS: null;
  MUNDIAL: DadosDaExplicacaoDoMundial;
  CHAVE_DO_MUNDIAL: DadosDaChaveDoMundial;
  NOVIDADES: DadosDasNovidades;
  NOVIDADES_T5: DadosDasNovidadesT5;
  FIM_DA_TEMPORADA: DadosDoFimDaTemporada;
  ABERTURA_AUTOMATICA: DadosDaAberturaAutomatica;
}
export type TipoDeReels = keyof DadosDosReels;

/** Imagens que a página de gravação carrega. */
export interface RecursosDosReels {
  escudo: CanvasImageSource;
  telas: Partial<Record<TelaDoSite, HTMLImageElement>>;
  emojis: HTMLImageElement[];
  imagem3d: HTMLImageElement;
}

/** Fala com a voz de um Narrador próprio (sem ele, vale o do Reels). */
export type FalaDoReels = Fala & { narrador?: string };

export interface ReelsDeCartelas<D, R extends RoteiroEmSequencia<Segmento> = RoteiroEmSequencia<Segmento>> {
  /** Como aparece no registro da gravação. */
  nome(dados: D): string;
  /** Narrador do Reels (id em `NARRADORES`); sem ele, a voz padrão do Locutor. */
  narrador?: string;
  roteiro(dados: D, minimos?: MinimosDaNarracao): R;
  narrar(roteiro: R): FalaDoReels[];
  /** Sons do Reels; sem isto, um apito no começo e outro no fim. */
  eventos?(roteiro: R): EventoSonoro[];
  /** Ajustes da página antes do primeiro quadro (estrelas nos escudos, visual dos bonecos, imagens próprias). */
  aoPreparar?(dados: D): void | Promise<void>;
  desenhar(ctx: CanvasRenderingContext2D, roteiro: R, t: number, recursos: RecursosDosReels): void;
}

/** Prende o tipo do roteiro dentro da entrada; por fora, todas têm a mesma cara. */
function reels<D, R extends RoteiroEmSequencia<Segmento>>(entrada: ReelsDeCartelas<D, R>): ReelsDeCartelas<D> {
  return entrada as unknown as ReelsDeCartelas<D>;
}

export const APITOS_DO_REELS = (r: { duracao: number }): EventoSonoro[] => [
  { tipo: 'APITO_FINAL', t: 0.1 },
  { tipo: 'APITO_FINAL', t: r.duracao - 1.2 },
];

export const CATALOGO_DOS_REELS: { readonly [K in TipoDeReels]: ReelsDeCartelas<DadosDosReels[K]> } = {
  RESUMO: reels({
    nome: (d: DadosDoResumo) => `Resumo da Rodada ${d.rodada}`,
    roteiro: (d, m) => new RoteiroResumo(d, m),
    narrar: narracaoDoResumo,
    eventos: () => [{ tipo: 'APITO_FINAL', t: 0.1 }],
    aoPreparar: (d) => {
      definirAparencias(d.aparencias ?? {});
      definirItens(d.itens ?? {});
      definirEstrelas(d.estrelas ?? {});
    },
    desenhar: desenharQuadroResumo,
  }),
  APRESENTACAO: reels({
    nome: () => 'Apresentação da Liga',
    roteiro: (d: DadosDaApresentacao, m) => new RoteiroApresentacao(d, m),
    narrar: narracaoDaApresentacao,
    desenhar: desenharQuadroApresentacao,
  }),
  ABERTURA: reels({
    nome: (d: DadosDaAberturaDaTemporada) => `Abertura da Temporada ${d.temporada}`,
    roteiro: (d, m) => new RoteiroAberturaDaTemporada(d, m),
    narrar: narracaoDaAbertura,
    aoPreparar: (d) => definirEstrelas(d.estrelas ?? {}),
    desenhar: desenharQuadroAbertura,
  }),
  ANUNCIO: reels({
    nome: () => 'Anúncio: vínculo pela DM',
    roteiro: (_: null, m) => new RoteiroAnuncio(m),
    narrar: narracaoDoAnuncio,
    desenhar: desenharQuadroAnuncio,
  }),
  EXPLICACAO: reels({
    nome: () => 'Explicação da Escalação',
    roteiro: (d: DadosDaExplicacao, m) => new RoteiroExplicacao(d, m),
    narrar: narracaoDaExplicacao,
    desenhar: desenharQuadroExplicacao,
  }),
  EXPLICACAO_OVR: reels({
    nome: () => 'Explicação do OVR',
    roteiro: (d: DadosDaExplicacaoOvr, m) => new RoteiroExplicacaoOvr(d, m),
    narrar: narracaoDaExplicacaoOvr,
    desenhar: desenharQuadroExplicacaoOvr,
  }),
  AGRADECIMENTO_T1: reels({
    nome: () => 'Agradecimento da Temporada 1',
    narrador: NARRADOR_DO_AGRADECIMENTO,
    roteiro: (d: DadosDoAgradecimentoT1, m) => new RoteiroAgradecimentoT1(d, m),
    narrar: narracaoDoAgradecimentoT1,
    desenhar: desenharQuadroAgradecimentoT1,
  }),
  AGRADECIMENTO_T2: reels({
    nome: () => 'Fim da Temporada 2',
    narrador: NARRADOR_DO_AGRADECIMENTO,
    roteiro: (d: DadosDoAgradecimentoT2, m) => new RoteiroAgradecimentoT2(d, m),
    narrar: narracaoDoAgradecimentoT2,
    desenhar: desenharQuadroAgradecimentoT2,
  }),
  AGRADECIMENTO_T3: reels({
    nome: () => 'Fim da Temporada 3',
    narrador: NARRADOR_DO_AGRADECIMENTO,
    roteiro: (d: DadosDoAgradecimentoT3, m) => new RoteiroAgradecimentoT3(d, m),
    narrar: narracaoDoAgradecimentoT3,
    desenhar: desenharQuadroAgradecimentoT3,
  }),
  REBALANCEAMENTO_T2: reels({
    nome: () => 'Rebalanceamento da Temporada 2',
    narrador: NARRADOR_DO_REBALANCEAMENTO,
    roteiro: (d: DadosDoRebalanceamentoT2, m) => new RoteiroRebalanceamentoT2(d, m),
    narrar: narracaoDoRebalanceamentoT2,
    desenhar: desenharQuadroRebalanceamentoT2,
  }),
  PERFIL_DO_TIME: reels({
    nome: () => 'Perfil do Time',
    narrador: NARRADOR_DO_PERFIL_DO_TIME,
    roteiro: (d: DadosDoPerfilDoTime, m) => new RoteiroPerfilDoTime(d, m),
    narrar: narracaoDoPerfilDoTime,
    desenhar: desenharQuadroPerfilDoTime,
  }),
  MUDANCA_DE_ENDERECO: reels({
    nome: () => 'Mudança de Endereço',
    narrador: NARRADOR_DA_MUDANCA_DE_ENDERECO,
    roteiro: (_: null, m) => new RoteiroMudancaDeEndereco(m),
    narrar: narracaoDaMudancaDeEndereco,
    desenhar: desenharQuadroMudancaDeEndereco,
  }),
  AMISTOSOS: reels({
    nome: () => 'Amistosos',
    narrador: NARRADOR_DOS_AMISTOSOS,
    roteiro: (_: null, m) => new RoteiroAmistosos(m),
    narrar: narracaoDosAmistosos,
    desenhar: desenharQuadroAmistosos,
  }),
  MUNDIAL: reels({
    nome: () => 'Mundial da Mata',
    narrador: NARRADOR_DA_EXPLICACAO_DO_MUNDIAL,
    roteiro: (d: DadosDaExplicacaoDoMundial, m) => new RoteiroExplicacaoDoMundial(d, m),
    narrar: narracaoDaExplicacaoDoMundial,
    desenhar: desenharQuadroExplicacaoDoMundial,
  }),
  CHAVE_DO_MUNDIAL: reels({
    nome: () => 'Chave do Mundial da Mata',
    narrador: NARRADOR_DA_CHAVE_DO_MUNDIAL,
    roteiro: (d: DadosDaChaveDoMundial, m) => new RoteiroChaveDoMundial(d, m),
    narrar: narracaoDaChaveDoMundial,
    desenhar: desenharQuadroChaveDoMundial,
  }),
  NOVIDADES: reels({
    nome: (d: DadosDasNovidades) => `Novidades (${d.reels})`,
    roteiro: (d, m) => new RoteiroNovidades(d, m),
    narrar: narracaoDasNovidades,
    eventos: (r) => r.eventos(),
    desenhar: desenharQuadroNovidades,
  }),
  NOVIDADES_T5: reels({
    nome: (d: DadosDasNovidadesT5) => `Novidades da T5 (${d.reels})`,
    roteiro: (d, m) => new RoteiroNovidadesT5(d, m),
    narrar: narracaoDasNovidadesT5,
    aoPreparar: prepararNovidadesT5,
    desenhar: desenharQuadroNovidadesT5,
  }),
  FIM_DA_TEMPORADA: reels({
    nome: (d: DadosDoFimDaTemporada) => `${d.retrospectiva ? `Retrospectiva ${d.retrospectiva.ano} e fim` : 'Fim'} da Temporada ${d.temporada.numero}`,
    narrador: NARRADOR_DO_FIM_DA_TEMPORADA,
    roteiro: (d, m) => new RoteiroDoFimDaTemporada(d, m),
    narrar: narracaoDoFimDaTemporada,
    desenhar: desenharQuadroDoFimDaTemporada,
  }),
  ABERTURA_AUTOMATICA: reels({
    nome: (d: DadosDaAberturaAutomatica) => `Abertura da Temporada ${d.temporada}`,
    narrador: NARRADOR_DA_ABERTURA,
    roteiro: (d, m) => new RoteiroDaAberturaAutomatica(d, m),
    narrar: narracaoDaAberturaAutomatica,
    aoPreparar: (d) => definirEstrelas(d.estrelas ?? {}),
    desenhar: desenharQuadroDaAberturaAutomatica,
  }),
};
