/**
 * Ao Vivo e Replay no navegador: o mesmo renderer do vídeo, no "tempo de relógio".
 * Ao Vivo segue o relógio (90 min de jogo em 4 min 30 s, ninguém adianta); o Replay deixa
 * pausar, pular e acelerar. Os dois têm os efeitos de momento do Reels (ADR-0095).
 */
import { DURACAO_JOGO, Timeline, VELOCIDADE_AO_VIVO, desenharQuadroDoSite, penduradosDaEscalacao, timelineDaPartida, type SuspensaoNaPartida, type VisaoDoSite } from '@liga/renderer';
import { ehJogoDeNatal, type EscalacaoPublica, type PartidaPublica } from '@liga/shared';
import type { Lado, ResultadoPartida } from '@liga/sim';
import { Tela3D, type Recado } from './tela3d.js';
import { escudoImg, html } from './ui.js';
import { legendaDoLance, situacaoDoSeguido, type SituacaoDoSeguido } from './legendaDoLance.js';

/** O que os botões de visão mudam na transmissão em andamento. */
export interface TransmissaoComVisao {
  irPara(t: number): void;
  verComo(visao: VisaoDoSite): void;
  seguir(quem: { lado: Lado; ocupante: number } | null): void;
  /** Liga ou desliga a Visão 3D; `avisar` conta se abriu ou se voltou ao 2D. */
  em3d(sim: boolean, avisar: (r: Recado) => void): void;
  /** Para o cartão de quem está sendo seguido. */
  aoVivoDoSeguido(avisar: (s: SituacaoDoSeguido | null) => void): void;
}

export interface Transmissao {
  parar(): void;
}

// Titulares e, depois deles, o Banco (ADR-0061): o reserva que entra usa o nome dele.
const todos = (e: EscalacaoPublica) => [...[...e.jogadores].sort((a, b) => a.lugar - b.lugar), ...[...(e.banco ?? [])].sort((a, b) => a.lugar - b.lugar)];
const nomesDe = (e: EscalacaoPublica) => todos(e).map((j) => (j.username ? `@${j.username}` : null));
const apelidosDe = (e: EscalacaoPublica) => todos(e).map((j) => j.apelido ?? null);
const numerosDe = (e: EscalacaoPublica) => todos(e).map((j) => j.numero ?? null);
const itensDe = (e: EscalacaoPublica) => todos(e).map((j) => j.itens ?? null);

export const montarTimeline = (p: PartidaPublica): Timeline | null => timelineDaPartida(p);

/** Segundos de jogo agora, para uma Partida ao vivo. */
export const tempoAoVivo = (apito: string, fim = DURACAO_JOGO, agora = Date.now()) => Math.min(fim, ((agora - Date.parse(apito)) / 1000) * VELOCIDADE_AO_VIVO);

export function transmitir(
  raiz: HTMLElement,
  p: PartidaPublica,
  timeline: Timeline,
  o: { aoVivo: boolean; aoMudar?: ((t: number) => void) | undefined; aoAcabar?: (() => void) | undefined },
): Transmissao & TransmissaoComVisao {
  const canvas = raiz.querySelector<HTMLCanvasElement>('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const botao = raiz.querySelector<HTMLButtonElement>('[data-acao="tocar"]');
  const barra = raiz.querySelector<HTMLInputElement>('input[type="range"]');
  const velocidades = [...raiz.querySelectorAll<HTMLButtonElement>('[data-velocidade]')];
  const nomes: Record<Lado, (string | null)[]> = { mandante: nomesDe(p.escalacoes!.mandante), visitante: nomesDe(p.escalacoes!.visitante) };
  // O apelido da época do jogo (ADR-0014) aparece escrito; o boneco segue pelo @.
  const apelidos: Record<Lado, (string | null)[]> = { mandante: apelidosDe(p.escalacoes!.mandante), visitante: apelidosDe(p.escalacoes!.visitante) };
  // O número da camisa da época do jogo (ADR-0075), nas costas do boneco.
  const numeros: Record<Lado, (number | null)[]> = { mandante: numerosDe(p.escalacoes!.mandante), visitante: numerosDe(p.escalacoes!.visitante) };
  // Os Itens da Loja da época do jogo (ADR-0101): a Escalação guardou os equipados no Corte.
  const itens = { mandante: itensDe(p.escalacoes!.mandante), visitante: itensDe(p.escalacoes!.visitante) };
  // Cartões (ADR-0116): quem chegou pendurado, para o cartão gigante dizer "Fora do próximo jogo".
  const suspensao: SuspensaoNaPartida = {
    pendurados: { mandante: penduradosDaEscalacao(p.escalacoes!.mandante), visitante: penduradosDaEscalacao(p.escalacoes!.visitante) },
    ...(p.mataMata?.etapa === 'FINAL' ? { semProximoJogo: true } : {}),
  };
  // Braçadeira (ADR-0112): o lugar do Capitão em campo; só a partir da T3 (com Técnicos ou não).
  const capitaoDe = (e: EscalacaoPublica) => e.jogadores.findIndex((j) => j.capitao);
  const capitaes = p.tecnicos
    ? Object.fromEntries((['mandante', 'visitante'] as const).map((l) => [l, capitaoDe(p.escalacoes![l])]).filter(([, k]) => (k as number) >= 0))
    : undefined;
  // Arquibancada natalina (ADR-0177): pelo dia do Apito Inicial, igual no Ao Vivo e no Replay.
  const natal = ehJogoDeNatal(p.apito);
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Visão tática e Seguir um Jogador: só mudam o desenho deste aparelho.
  let visao: VisaoDoSite = 'TV';
  let seguindo: { lado: Lado; ocupante: number } | null = null;
  let avisarSeguido: ((s: SituacaoDoSeguido | null) => void) | null = null;
  const formacoes = timeline.resultado.formacao;
  // Legenda do lance: o que está na tela, por escrito (para ver sem som).
  const elLegenda = raiz.querySelector<HTMLElement>('[data-legenda-do-lance]');
  const comoChama = (l: Lado, k: number) => apelidos[l][k] || nomes[l][k];
  const chamados = { mandante: nomes.mandante.map((_, k) => comoChama('mandante', k) ?? null), visitante: nomes.visitante.map((_, k) => comoChama('visitante', k) ?? null) };
  let legendaNaTela = '';
  const escrever = () => {
    if (!elLegenda) return;
    const x = legendaDoLance(timeline, t, chamados);
    const chave = `${x.lado}|${x.texto}`;
    if (chave === legendaNaTela) return;
    legendaNaTela = chave;
    elLegenda.dataset.tipo = x.tipo;
    elLegenda.innerHTML = String(html`${x.lado ? escudoImg(timeline.resultado.times[x.lado], 1) : ''}<span>${x.texto}</span>`);
  };

  const FIM = timeline.duracao;
  let t = o.aoVivo ? tempoAoVivo(p.apito, FIM) : 0;
  let tocando = o.aoVivo || !reduzido;
  let velocidade = VELOCIDADE_AO_VIVO;
  let ultimo = performance.now();
  let quadroId = 0;
  let acabou = false;

  const marcar = () => {
    botao?.setAttribute('aria-pressed', String(tocando));
    if (botao) botao.textContent = tocando ? 'Pausar' : t >= FIM ? 'Ver de novo' : 'Tocar';
  };

  const opcoesDoQuadro = () => ({ times: timeline.resultado.times, nomes, apelidos, numeros, itens, semMovimento: reduzido, suspensao, natal, estadio: p.estadio ?? null, visao, seguindo, ...(formacoes ? { formacoes } : {}), ...(p.briga ? { briga: p.briga } : {}), ...(p.gritos ? { gritos: p.gritos } : {}), ...(p.tecnicos ? { tecnicos: p.tecnicos, capitaes } : {}), ...(p.uniformes ? { uniformes: p.uniformes } : {}) });
  let avisar3d: ((r: Recado) => void) | null = null;
  const tela3d = new Tela3D(canvas, timeline, opcoesDoQuadro, (r) => avisar3d?.(r));

  function quadro(agora: number): void {
    const dt = (agora - ultimo) / 1000;
    ultimo = agora;
    if (o.aoVivo) t = tempoAoVivo(p.apito, FIM);
    else if (tocando) t = Math.min(FIM, t + dt * velocidade);
    if (t >= FIM && tocando && !o.aoVivo) {
      tocando = false;
      marcar();
    }
    // Efeitos de momento do Reels (ADR-0095); quem pediu menos movimento fica sem tremor e clarão.
    const opcoes = opcoesDoQuadro();
    if (visao === 'TATICA' || !tela3d.desenhar(ctx, t, agora)) desenharQuadroDoSite(ctx, timeline, t, opcoes);
    if (barra) barra.value = String(Math.round(t));
    escrever();
    if (seguindo) avisarSeguido?.(situacaoDoSeguido(timeline, t, seguindo));
    o.aoMudar?.(t);
    if (t >= FIM && !acabou) {
      acabou = true;
      o.aoAcabar?.();
    }
    quadroId = requestAnimationFrame(quadro);
  }

  botao?.addEventListener('click', () => {
    if (!tocando && t >= FIM) {
      t = 0;
      acabou = false;
    }
    tocando = !tocando;
    ultimo = performance.now();
    marcar();
  });
  barra?.addEventListener('input', () => {
    t = Number(barra.value);
    acabou = t >= FIM;
  });
  for (const b of velocidades) {
    b.addEventListener('click', () => {
      velocidade = Number(b.dataset.velocidade);
      for (const outro of velocidades) outro.setAttribute('aria-pressed', String(outro === b));
    });
  }
  if (barra) barra.max = String(FIM);
  marcar();

  // Narração: um áudio do jogo inteiro, no tempo do Ao Vivo (s de jogo ÷ VELOCIDADE_AO_VIVO).
  // Só toca na velocidade do Ao Vivo; o navegador exige um clique para ligar o som.
  const botaoNarracao = raiz.querySelector<HTMLButtonElement>('[data-acao="narracao"]');
  let audio: HTMLAudioElement | null = null;
  let narrando = false;
  const sincronizar = () => {
    if (!audio || !narrando) return;
    const deveTocar = (o.aoVivo || (tocando && velocidade === VELOCIDADE_AO_VIVO)) && t < FIM + 8 * VELOCIDADE_AO_VIVO;
    if (!deveTocar) {
      if (!audio.paused) audio.pause();
      return;
    }
    const alvo = t / VELOCIDADE_AO_VIVO;
    // No fim o relógio para em FIM, mas a última fala continua: não puxa o áudio de volta.
    if (t < FIM && Math.abs(audio.currentTime - alvo) > 0.35) audio.currentTime = alvo;
    if (audio.paused && audio.currentTime < (audio.duration || Infinity)) void audio.play().catch(() => {});
  };
  botaoNarracao?.addEventListener('click', () => {
    narrando = !narrando;
    if (narrando && !audio && p.narracao) {
      audio = new Audio(p.narracao);
      audio.preload = 'auto';
    }
    if (!narrando) audio?.pause();
    botaoNarracao.setAttribute('aria-pressed', String(narrando));
    botaoNarracao.textContent = narrando ? '🔇 Desligar narração' : '🔊 Ligar narração';
    sincronizar();
  });
  const idSinc = setInterval(sincronizar, 250);
  void document.fonts.ready.then(() => (quadroId = requestAnimationFrame(quadro)));

  return {
    parar: () => {
      cancelAnimationFrame(quadroId);
      clearInterval(idSinc);
      tela3d.desligar();
      audio?.pause();
    },
    verComo(v) {
      visao = v;
    },
    em3d(sim, avisar) {
      avisar3d = avisar;
      if (sim) void tela3d.ligar();
      else tela3d.desligar();
    },
    seguir(quem) {
      seguindo = quem;
      avisarSeguido?.(quem ? situacaoDoSeguido(timeline, t, quem) : null);
    },
    aoVivoDoSeguido(avisar) {
      avisarSeguido = avisar;
    },
    irPara(novo: number) {
      if (o.aoVivo) return;
      t = novo;
      acabou = false;
      tocando = true;
      ultimo = performance.now();
      marcar();
    },
  };
}
