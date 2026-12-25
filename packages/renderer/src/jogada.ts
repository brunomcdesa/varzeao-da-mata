/**
 * Coreografia de cada lance: transforma "quem criou, quem finalizou, quem defendeu" (da sim)
 * numa jogada animável, com trajetória de cada envolvido e da bola.
 *
 * O estilo (tabela, chute de longe, lançamento, cruzamento, individual) é sorteado com o
 * seed da Partida e o número do lance. Não muda o resultado da sim, só a forma de mostrar,
 * e é sempre o mesmo para a mesma Partida: Ao Vivo, Replay e Reels mostram a mesma jogada.
 *
 * Tempo: `f` vai de 0 a 1 dentro da janela do lance. Espaço: coordenadas do campo (0–1),
 * mas os planos são escritos em "profundidade", a distância até o gol atacado.
 */
import { criarRng, type Lado, type Lance, type LanceT4, type SlotRef } from '@liga/sim';
import type { Escalacao } from '@liga/shared';

export interface Ponto {
  x: number;
  y: number;
}

export type EstiloJogada = 'TABELA' | 'CHUTE_DE_LONGE' | 'LANCAMENTO' | 'CRUZAMENTO' | 'INDIVIDUAL' | 'CORTE' | 'DESARME' | 'ESCANTEIO' | 'FALTA' | 'PENALTI' | 'FALTA_DIRETA' | 'FALTA_CURTA' | 'REBOTE';

export type AcaoJogador = 'PARADO' | 'CORRENDO' | 'PASSE' | 'CHUTE' | 'CABECEIO' | 'MERGULHO' | 'CARRINHO' | 'COMEMORANDO' | 'ARREMESSO';

/** Onde a bola sai ou chega: um ponto fixo ou um Jogador (na posição dele naquele instante). */
export type Alvo = { ponto: Ponto } | { ator: SlotRef };

export type TrechoBola =
  /** `buscada` (T5): a posse começa numa bola solta; a bola espera até quem joga encostar nela. */
  | { de: number; ate: number; tipo: 'POSSE'; ator: SlotRef; buscada?: true }
  /** `saiDaCabeca` e `chegaNaCabeca`: numa ponta do voo a bola está na cabeça de quem cabeceia, e não no pé. */
  | { de: number; ate: number; tipo: 'VOO'; origem: Alvo; destino: Alvo; altura: number; chute?: boolean; saiDaCabeca?: true; chegaNaCabeca?: true }
  | { de: number; ate: number; tipo: 'PARADA'; ponto: Ponto };

/** Quadro-chave de um Jogador; `null` = a posição normal dele na formação naquele instante. */
export type QuadroAtor = [f: number, pos: Ponto | null];

export interface Plano {
  estilo: EstiloJogada;
  atores: { slot: SlotRef; quadros: QuadroAtor[] }[];
  bola: TrechoBola[];
  acoes: { slot: SlotRef; de: number; ate: number; acao: AcaoJogador }[];
}

/** Fração da janela em que a jogada se resolve (bola chega ao gol, ou desarme). */
export const F_RESOLUCAO_CHUTE = 0.78;
export const F_RESOLUCAO_DESARME = 0.6;

export const MEIO: Ponto = { x: 0.5, y: 0.5 };
export const sentido = (lado: Lado): number => (lado === 'mandante' ? -1 : 1);
export const golAlvo = (ataque: Lado): number => (ataque === 'mandante' ? 0.02 : 0.98);

const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;

const PESOS: [EstiloJogada, number][] = [
  ['TABELA', 0.24],
  ['CHUTE_DE_LONGE', 0.2],
  ['LANCAMENTO', 0.16],
  ['CRUZAMENTO', 0.2],
  ['INDIVIDUAL', 0.2],
];
/** T3 (ADR-0094): os mesmos pesos sem o chute de longe, que agora só aparece quando é de verdade. */
const PESOS_T3: [EstiloJogada, number][] = PESOS.filter(([e]) => e !== 'CHUTE_DE_LONGE').map(([e, p]) => [e, p / 0.8]);

/**
 * Continuidade entre lances: de onde a bola vem (`entrada`) e para onde ela vai no fim
 * (`saida`). Só depois de gol a bola volta ao meio; senão quem ficou com ela entrega para
 * quem começa o próximo ataque (ou dá o chutão e o outro time recupera).
 */
/**
 * Corridas: a coreografia de cada lance diz para onde o boneco quer ir; a física decide como
 * ele chega lá, com velocidade e aceleração máximas, contínua entre os lances (sem teleporte).
 * Unidades: campo por segundo de jogo (no Ao Vivo, 1 s de jogo = 1/20 s de vídeo).
 */
export const FISICA = {
  /** Passo da integração (s de jogo). */
  dt: 0.25,
  /** Disparada de quem está na jogada (coreografia). */
  sprint: 0.016,
  /** Trote de quem volta ou acompanha a formação. */
  trote: 0.008,
  /** Aceleração máxima (campo/s²). */
  aceleracao: 0.004,
  /** Tempo para "chegar" ao alvo: abaixo dessa distância/tempo, desacelera sem passar do ponto. */
  chegada: 1.5,
  /** Freada: a velocidade a `d` do alvo é no máximo `freada` × √d, para parar nele em vez de passar e voltar. */
  freada: Infinity,
};

/**
 * Ritmo novo: velocidade de gente (ADR-0220). O campo inteiro leva uns 5 s de Ao Vivo em disparada (antes, 3), e arrancar ou
 * frear leva tempo. Para chegar na hora, quem vai jogar sai antes (`Timeline.compromissos`).
 */
export const FISICA_DE_GENTE: typeof FISICA = { ...FISICA, sprint: 0.0105, trote: 0.0055, aceleracao: 0.002, freada: 0.054 };

export interface Continuidade {
  /** O próximo lance é bola parada: quem vai cobrar já corre para a bola no fim deste. */
  cobrancaSeguinte?: { slot: SlotRef; ponto: Ponto };
  /** Duração do lance em segundos de jogo (para dar tempo de o cobrador chegar à bola parada). */
  duracao?: number;
  entrada?: Ponto;
  /** Disparada desta Partida (campo por s de jogo). */
  sprint?: number;
  saida?: Ponto;
  /** T5 (ADR-0206): o volante que a sim já sorteou na criação do Meio entra na jogada. */
  movimentoDaT5?: boolean;
  /** O próximo lance é escanteio: a defesa ou o bloqueio manda a bola para a linha de fundo, aqui. */
  escanteio?: Ponto;
  /** Ritmo novo (ADR-0045): no gol, a bola fica na rede (quem sofreu vai buscá-la no toque de bola). */
  golFicaNaRede?: boolean;
  /**
   * Temporada 3 (ADR-0094): o estilo "chute de longe" só aparece no Chute de longe de verdade
   * (as Partidas antigas guardam o sorteio de antes).
   */
  t3?: boolean;
  /** T3: o próximo lance é Rebote; a defesa solta a bola aqui, na frente do gol. */
  rebote?: Ponto;
}

/** T3: onde a bola sobra no Rebote (na frente do gol atacado; o lado sai do número do lance). */
export function pontoDoRebote(lance: Lance): Ponto {
  const x = 0.5 + ((lance.numero % 3) - 1) * 0.07;
  return { x, y: golAlvo(lance.ataque) - sentido(lance.ataque) * 0.075 };
}

/** T3: o pé da trave do lado do chute (o gol vai de 0,41 a 0,59). */
const TRAVE = { esquerda: 0.405, direita: 0.595 };

/** Bandeirinha do escanteio do lance (o lado sai do número do lance: sempre o mesmo). */
export function pontoDoEscanteio(lance: Lance): Ponto {
  const y = lance.ataque === 'mandante' ? 0.012 : 0.988;
  return { x: lance.numero % 2 === 0 ? 0.015 : 0.985, y };
}

/** Bolas paradas de falta (Temporada 2, ADR-0024). */
export const COBRANCAS_DE_FALTA: ReadonlySet<string> = new Set(['PENALTI', 'FALTA_DIRETA', 'FALTA_CRUZADA', 'FALTA_CURTA']);

/**
 * Onde quem sofreu a falta cai: do lado do campo em que ele joga, na área, na entrada dela ou
 * longe, como a simulação marcou. O bote e a cobrança usam este mesmo ponto.
 */
export function localDaFalta(falta: Lance, bases: Record<Lado, Ponto[]>): Ponto {
  const local = falta.falta?.local ?? 'LONGE';
  const V = falta.finalizador ?? falta.criador;
  // Um desvio pequeno, sempre o mesmo para o lance, para as faltas não caírem todas no mesmo lugar.
  const desvio = (((falta.numero * 7) % 5) - 2) * 0.02;
  const x = lerp(bases[V.lado][V.indice]!.x, 0.5, local === 'AREA' ? 0.55 : 0.3) + desvio;
  const prof = local === 'AREA' ? 0.12 : local === 'ENTRADA' ? 0.21 : 0.33;
  return { x: Math.min(0.94, Math.max(0.06, x)), y: golAlvo(falta.ataque) - sentido(falta.ataque) * prof };
}

/**
 * Onde a falta é cobrada: a marca, no pênalti; nas outras, exatamente onde ela foi (`falta`, o
 * lance anterior). Sem o lance da falta, um ponto fixo pelo número do lance.
 */
export function pontoDaFalta(cobranca: Lance, falta?: Lance, bases?: Record<Lado, Ponto[]>): Ponto {
  if (cobranca.bolaParada !== 'PENALTI' && falta?.tipo === 'FALTA' && bases) return localDaFalta(falta, bases);
  const alvo = golAlvo(cobranca.ataque);
  const dir = sentido(cobranca.ataque);
  const lado = cobranca.numero % 3 === 0 ? 0.5 : cobranca.numero % 2 === 0 ? 0.36 : 0.64;
  if (cobranca.bolaParada === 'PENALTI') return { x: 0.5, y: alvo - dir * 0.11 };
  if (cobranca.bolaParada === 'FALTA_DIRETA') return { x: lado, y: alvo - dir * 0.21 };
  return { x: lado < 0.5 ? 0.24 : lado > 0.5 ? 0.76 : 0.3, y: alvo - dir * 0.33 };
}

/** Onde o lateral é cobrado: na linha lateral do lado do criador, na altura dele. */
export function pontoDoLateral(lance: Lance, bases: Record<Lado, Ponto[]>): Ponto {
  const b = bases[lance.criador.lado][lance.criador.indice]!;
  return { x: b.x < 0.5 ? 0.012 : 0.988, y: Math.min(0.85, Math.max(0.15, b.y)) };
}

/**
 * Quem cobra a bola parada: no escanteio, o criador (é dele a assistência); no lateral, o
 * companheiro de linha mais perto do ponto da cobrança (o desenho escolhe; o resultado não muda).
 */
export function cobradorDaBolaParada(lance: Lance, bases: Record<Lado, Ponto[]>, escalacoes: Record<Lado, Escalacao>): SlotRef {
  if (lance.bolaParada !== 'LATERAL') return lance.criador;
  const linha = pontoDoLateral(lance, bases);
  const lado = lance.criador.lado;
  let melhor: SlotRef = lance.cobrador ?? lance.criador;
  let menor = Infinity;
  escalacoes[lado].jogadores.forEach((j, indice) => {
    if (j.posicao === 'GOL' || indice === lance.criador.indice) return;
    const b = bases[lado][indice]!;
    const d = Math.hypot(b.x - linha.x, b.y - linha.y);
    if (d < menor) {
      menor = d;
      melhor = { lado, indice };
    }
  });
  return melhor;
}

/** Onde o cobrador fica para cobrar (ao lado da bola). */
export function pontoDoCobrador(lance: Lance, bases: Record<Lado, Ponto[]>, falta?: Lance): Ponto {
  // T2: pênalti e faltas. O cobrador espera atrás da bola, do lado oposto ao gol.
  if (lance.bolaParada && COBRANCAS_DE_FALTA.has(lance.bolaParada)) {
    const p = pontoDaFalta(lance, falta, bases);
    if (lance.bolaParada === 'FALTA_CRUZADA') return p;
    return { x: p.x - (p.x < 0.5 ? -1 : 1) * 0.01, y: p.y - sentido(lance.ataque) * 0.035 };
  }
  if (lance.bolaParada === 'ESCANTEIO') {
    const canto = pontoDoEscanteio(lance);
    const lado = canto.x < 0.5 ? -1 : 1;
    return { x: canto.x - lado * 0.01, y: canto.y + sentido(lance.ataque) * 0.008 };
  }
  const linha = pontoDoLateral(lance, bases);
  return { x: linha.x + (linha.x < 0.5 ? 0.015 : -0.015), y: linha.y };
}

export function montarPlano(lance: Lance, bases: Record<Lado, Ponto[]>, escalacoes: Record<Lado, Escalacao>, seed: number, cont: Continuidade = {}): Plano {
  let plano = comLateral(lance, comJogadaDaFormacao(lance, montarJogada(lance, bases, escalacoes, seed, cont), bases), bases, escalacoes, cont);
  // A bola parada do próximo lance: o cobrador já sai correndo para a bola no fim deste.
  const c = cont.cobrancaSeguinte;
  if (c) {
    const atual = plano.atores.find((a) => a.slot.lado === c.slot.lado && a.slot.indice === c.slot.indice);
    const quadros: QuadroAtor[] = (atual?.quadros ?? []).filter(([f]) => f <= 0.78);
    if (!quadros.length) quadros.push([0, null], [0.7, null]);
    quadros.push([1, c.ponto]);
    plano = { ...plano, atores: [...plano.atores.filter((a) => a !== atual), { slot: c.slot, quadros }] };
  }
  return comBolaNaCabeca(plano);
}

/** Cabeceio: o voo que chega a quem está cabeceando (ou sai dele) toca na cabeça, e não no pé. */
function comBolaNaCabeca(plano: Plano): Plano {
  const cabeceia = (a: Alvo, f: number) =>
    'ator' in a && plano.acoes.some((x) => x.acao === 'CABECEIO' && x.slot.lado === a.ator.lado && x.slot.indice === a.ator.indice && f >= x.de - 1e-6 && f <= x.ate + 1e-6);
  return {
    ...plano,
    bola: plano.bola.map((b): TrechoBola =>
      b.tipo !== 'VOO' ? b : { ...b, ...(cabeceia(b.origem, b.de) ? { saiDaCabeca: true as const } : {}), ...(cabeceia(b.destino, b.ate) ? { chegaNaCabeca: true as const } : {}) },
    ),
  };
}

/**
 * Lateral: um companheiro vai até a linha lateral e cobra com as duas mãos para o criador. A
 * jogada toda é empurrada para depois da cobrança (a resolução fica onde estava).
 */
function comLateral(lance: Lance, plano: Plano, bases: Record<Lado, Ponto[]>, escalacoes: Record<Lado, Escalacao>, cont: Continuidade): Plano {
  if (lance.bolaParada !== 'LATERAL') return plano;
  const linha = cont.entrada ?? MEIO;
  const L = cobradorDaBolaParada(lance, bases, escalacoes);
  // Só cobra depois de chegar à linha (na velocidade da física), com 2 s segurando a bola.
  const dur = cont.duracao ?? 240;
  const baseL = bases[L.lado][L.indice]!;
  const T = Math.min(0.3, Math.max(0.12, (Math.hypot(baseL.x - linha.x, baseL.y - linha.y) / ((cont.sprint ?? FISICA.sprint) * 0.85) + 5) / dur));
  const chegaL = T - 2 / dur;
  const R = lance.tipo === 'DESARME' ? F_RESOLUCAO_DESARME : F_RESOLUCAO_CHUTE;
  const g = (f: number) => (f <= R ? T + (f * (R - T)) / R : f);
  const [primeiro, ...resto] = plano.bola;
  const chegada = g(primeiro?.ate ?? 0.08);
  const mover = (b: TrechoBola): TrechoBola => ({ ...b, de: g(b.de), ate: g(b.ate) });
  // Quem já estava perto da linha espera ali; os outros esperam na posição normal.
  const perto: Ponto = { x: linha.x + (linha.x < 0.5 ? 0.015 : -0.015), y: linha.y };
  // Se o cobrador também tem papel na jogada (tabela, por exemplo), ele cobra e depois segue o papel.
  const papel = plano.atores.find((x) => x.slot.lado === L.lado && x.slot.indice === L.indice);
  const depois = (papel?.quadros ?? []).map(([f, pos]): QuadroAtor => [f === 0 ? 0 : g(f), pos]).filter(([f]) => f > T + 0.04);
  // Ele já vinha correndo para a linha no fim do lance anterior.
  const quadrosL: QuadroAtor[] = [[0, perto], [chegaL, perto], [T + 0.01, perto], ...(depois.length ? depois : [[T + 0.16, null] as QuadroAtor])];
  return {
    ...plano,
    bola: [
      { de: 0, ate: T, tipo: 'PARADA', ponto: linha },
      { de: T, ate: chegada, tipo: 'VOO', origem: { ponto: perto }, destino: { ator: lance.criador }, altura: 0.3 },
      ...resto.map(mover),
    ],
    atores: [
      ...plano.atores
        .filter((x) => !(x.slot.lado === L.lado && x.slot.indice === L.indice))
        .map((x) => ({ ...x, quadros: x.quadros.map(([f, pos]): QuadroAtor => [f === 0 ? 0 : g(f), pos]) })),
      { slot: L, quadros: quadrosL },
    ],
    acoes: [...plano.acoes.map((x) => ({ ...x, de: g(x.de), ate: g(x.ate) })), { slot: L, de: chegaL, ate: T + 0.005, acao: 'ARREMESSO' }],
  };
}

function montarJogada(lance: Lance, bases: Record<Lado, Ponto[]>, escalacoes: Record<Lado, Escalacao>, seed: number, cont: Continuidade): Plano {
  const entrada = cont.entrada ?? MEIO;
  const saida = cont.saida ?? MEIO;
  const rng = criarRng(((seed >>> 0) * 31 + lance.numero * 7919) >>> 0);
  const atq = lance.ataque;
  const def: Lado = atq === 'mandante' ? 'visitante' : 'mandante';
  const alvo = golAlvo(atq);
  const dir = sentido(atq);
  /** Ponto a `prof` do gol atacado (0 = linha do gol, 0,5 = meio-campo). */
  const P = (x: number, prof: number): Ponto => ({ x: Math.min(0.96, Math.max(0.04, x)), y: alvo - dir * prof });
  const C = lance.criador;
  const cx = bases[C.lado][C.indice]!.x;

  // T3: no Rebote desarmado, o zagueiro chega primeiro na sobra e afasta.
  if (lance.rebote && lance.tipo === 'DESARME') return planoReboteAfastado(lance, entrada, saida);
  // T4 (ADR-0160): cruzamento cortado pelo zagueiro, como o lançamento interceptado.
  const t4 = lance as LanceT4;
  if (t4.cruzamento && ((lance.tipo === 'BLOQUEIO' && !lance.finalizador) || lance.tipo === 'DESARME')) return planoCruzamentoCortado(lance, P, cx, rng.next());
  if (lance.tipo === 'DESARME' && lance.bolaParada !== 'ESCANTEIO' && lance.bolaParada !== 'FALTA_CRUZADA') {
    // Ligação direta interceptada (ADR-0044): o zagueiro rival corta o lançamento no ar.
    if (lance.jogadaDaFormacao === 'LIGACAO_DIRETA' && !lance.finalizador) return planoInterceptacao(lance, P, cx, rng.next());
    if (cont.movimentoDaT5 && t4.rota === 'MEIO' && t4.volante && !lance.finalizador && !lance.drible && lance.defensor.lado === def && lance.defensor.indice === t4.volante.indice) return planoDesarmeNaTabela(lance, P, cx, bases, rng.next());
    return lance.drible && lance.finalizador ? planoDesarmeNoDrible(lance, P, cx, bases, rng.next()) : planoDesarme(lance, P, cx, rng.next());
  }
  // Temporada 2: a falta (a jogada para, a bola fica no lugar da cobrança) e as cobranças.
  if (lance.tipo === 'FALTA') return planoFalta(lance, planoDoBote(lance, P, cx, bases), saida);
  if (lance.bolaParada === 'PENALTI' || lance.bolaParada === 'FALTA_DIRETA' || lance.bolaParada === 'FALTA_CURTA') {
    return planoCobranca(lance, bases, escalacoes, entrada, saida, rng.next(), cont);
  }

  const F = lance.finalizador!;
  const fx = bases[F.lado][F.indice]!.x;
  const bloqueio = lance.tipo === 'BLOQUEIO';
  // No BLOQUEIO quem para a jogada é o marcador; o goleiro só assiste.
  const G = bloqueio ? goleiroDe(escalacoes[def], def) : lance.defensor;
  let sorteio = rng.next();
  let estilo: EstiloJogada = 'INDIVIDUAL';
  for (const [e, p] of cont.t3 ? PESOS_T3 : PESOS) {
    if (sorteio < p) {
      estilo = e;
      break;
    }
    sorteio -= p;
  }
  // Jogada da Formação (ADR-0044): a Tabela e a Ligação direta aparecem com o desenho delas.
  if (lance.jogadaDaFormacao === 'TABELA' && lance.apoio) estilo = 'TABELA';
  else if (lance.jogadaDaFormacao === 'LIGACAO_DIRETA') estilo = 'LANCAMENTO';
  // Drible certo é sempre jogada individual; chute marcado nunca é (não passou pelo zagueiro).
  if (lance.drible === true) estilo = 'INDIVIDUAL';
  else if (lance.drible === false && estilo === 'INDIVIDUAL') estilo = 'TABELA';
  // T4 (ADR-0160): a rota decide o desenho. Lado: cruzamento ou corte para dentro; Lançamento:
  // bola longa para o atacante; Meio: tabela ou jogada individual (o drible manda, como antes).
  if (t4.rota === 'LADO') estilo = t4.cruzamento ? 'CRUZAMENTO' : 'CORTE';
  else if (t4.rota === 'LANCAMENTO') estilo = 'LANCAMENTO';
  else if (t4.rota === 'MEIO' && (estilo === 'CRUZAMENTO' || estilo === 'LANCAMENTO')) estilo = lance.drible === true ? 'INDIVIDUAL' : 'TABELA';
  // T3: o Chute de longe e o Rebote têm o desenho deles.
  if (lance.chuteDeLonge) estilo = 'CHUTE_DE_LONGE';
  if (lance.rebote) estilo = 'REBOTE';

  const atores = new Map<string, QuadroAtor[]>();
  const bola: TrechoBola[] = [];
  const acoes: Plano['acoes'] = [];
  const ator = (s: SlotRef, q: QuadroAtor[]) => atores.set(`${s.lado}:${s.indice}`, q);
  const acao = (slot: SlotRef, de: number, ate: number, a: AcaoJogador) => acoes.push({ slot, de, ate, acao: a });
  const passe = (de: number, ate: number, a: SlotRef, b: SlotRef, altura = 0) => {
    bola.push({ de, ate, tipo: 'VOO', origem: { ator: a }, destino: { ator: b }, altura });
    acao(a, de - 0.01, de + 0.025, 'PASSE');
  };
  const posse = (de: number, ate: number, s: SlotRef) => bola.push({ de, ate, tipo: 'POSSE', ator: s });
  // A falta de longe cruzada é coreografada como o escanteio, só que do lugar da falta.
  if (lance.bolaParada === 'ESCANTEIO' || lance.bolaParada === 'FALTA_CRUZADA') return planoEscanteio();

  // A bola chega ao criador de onde o lance anterior a deixou (do meio, só depois de gol).
  // No Rebote ela está solta na área: quem chega nela é o finalizador.
  if (estilo !== 'REBOTE') bola.push({ de: 0, ate: 0.08, tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: C }, altura: 0 });

  // Destino do chute, que depende do resultado do lance.
  const r = rng.next();
  let destino: Ponto;
  let alturaChute: number;
  if (lance.tipo === 'GOL') destino = P(0.5 + (r * 2 - 1) * 0.085, -0.012);
  else if (lance.tipo === 'DEFESA') destino = P(0.5 + (r * 2 - 1) * 0.08, 0.035);
  else destino = r < 0.5 ? P(r < 0.25 ? 0.33 : 0.67, -0.01) : P(0.44 + r * 0.12, -0.01);
  // T3: na Trave, o chute vai no pé do poste e volta para o campo.
  if (lance.trave) destino = P(r < 0.5 ? TRAVE.esquerda : TRAVE.direita, 0.004);
  const porCima = lance.tipo === 'FORA' && r >= 0.5 && !lance.trave;

  let inicioChute: number;
  let finalizacao: Ponto; // onde o finalizador está quando chuta
  const lateral = cx < 0.5 ? -1 : 1;

  // Zagueiros do Time que defende (para a marcação dupla).
  const zagueiros: SlotRef[] = escalacoes[def].jogadores.flatMap((j, indice) => (j.posicao === 'ZAG' ? [{ lado: def, indice }] : []));
  const mesmoSlot = (a: SlotRef, b: SlotRef) => a.lado === b.lado && a.indice === b.indice;

  if (lance.dobra?.passe) {
    // Marcação dupla com passe (ADR-0045): o criador acha o companheiro (A), os dois zagueiros
    // fecham nele, e A toca para o finalizador, que entra livre na área e bate.
    const A = lance.dobra.sobre;
    const ax = bases[A.lado][A.indice]!.x;
    const cerco = P(lerp(ax, 0.5, 0.3), 0.21);
    const fArea = lerp(fx, 0.5, 0.5);
    finalizacao = P(fArea, 0.11);
    ator(C, [[0, null], [0.08, P(cx, 0.5)], [0.25, P(cx, 0.42)], [0.45, null]]);
    ator(A, [[0, null], [0.2, P(ax, 0.36)], [0.33, P(ax, 0.33)], [0.55, cerco], [0.62, cerco], [0.8, null]]);
    ator(F, [[0, null], [0.3, P(fx, 0.3)], [0.62, P(lerp(fx, fArea, 0.6), 0.16)], [0.7, finalizacao], [0.78, finalizacao], [0.95, P(fArea, 0.15)], [1, null]]);
    zagueiros.slice(0, 2).forEach((z, k) => {
      const lado = k === 0 ? 1 : -1;
      const ponto = { x: cerco.x + lado * 0.028, y: cerco.y + dir * 0.03 };
      ator(z, [[0, null], [0.36, null], [0.56, ponto], [0.7, ponto], [0.88, null]]);
    });
    // Tabela da Formação (2-3-1): toca e recebe do apoio antes de achar A.
    const apoio = lance.apoio && lance.apoio.indice !== A.indice && lance.apoio.indice !== F.indice ? lance.apoio : null;
    if (apoio) {
      const px = bases[apoio.lado][apoio.indice]!.x;
      ator(apoio, [[0, null], [0.11, P(lerp(px, cx, 0.35), 0.44)], [0.23, P(lerp(px, cx, 0.3), 0.42)], [0.4, null]]);
      posse(0.08, 0.11, C);
      passe(0.11, 0.15, C, apoio);
      passe(0.15, 0.19, apoio, C);
      posse(0.19, 0.25, C);
    } else posse(0.08, 0.25, C);
    passe(0.25, 0.33, C, A);
    posse(0.33, 0.6, A);
    passe(0.6, 0.68, A, F);
    posse(0.68, 0.7, F);
    inicioChute = 0.7;
    alturaChute = porCima ? 0.6 : 0.06;
  } else switch (estilo) {
    case 'REBOTE': {
      // T3: a bola sobrou na frente do gol; o finalizador chega antes do zagueiro e bate de perto.
      finalizacao = { x: entrada.x, y: entrada.y + dir * 0.005 };
      ator(F, [[0, null], [0.22, P(lerp(fx, entrada.x, 0.6), 0.14)], [0.42, finalizacao], [0.78, finalizacao], [0.95, P(entrada.x, 0.12)], [1, null]]);
      if (lance.marcador) {
        const M = lance.marcador;
        const atrasado: Ponto = { x: entrada.x + lateral * 0.035, y: entrada.y + dir * 0.03 };
        ator(M, [[0, null], [0.25, null], [0.48, atrasado], [0.56, atrasado], [0.8, P(atrasado.x, 0.06)], [1, null]]);
        acao(M, 0.44, 0.54, 'CARRINHO');
      }
      bola.push({ de: 0, ate: 0.42, tipo: 'PARADA', ponto: entrada });
      posse(0.42, 0.5, F);
      inicioChute = 0.5;
      alturaChute = porCima ? 0.5 : 0.05;
      break;
    }
    case 'TABELA': {
      const cMeio = lerp(cx, 0.5, 0.5);
      const fArea = lerp(fx, 0.5, 0.5);
      finalizacao = P(fArea, 0.11);
      ator(C, [[0, null], [0.08, P(cx, 0.5)], [0.22, P(cx, 0.4)], [0.3, P(cx, 0.37)], [0.42, P(cMeio, 0.25)], [0.5, P(cMeio, 0.24)], [0.68, null]]);
      ator(F, [[0, null], [0.22, P(fx, 0.33)], [0.34, P(fx, 0.32)], [0.54, P(fArea, 0.12)], [0.68, finalizacao], [0.78, finalizacao], [0.95, P(fArea, 0.15)], [1, null]]);
      // Tabela da Formação (2-3-1): a parede é o outro meia (o apoio), não o finalizador.
      const A = lance.apoio && lance.apoio.indice !== F.indice ? lance.apoio : F;
      if (A !== F) {
        const ax = bases[A.lado][A.indice]!.x;
        ator(A, [[0, null], [0.14, P(lerp(ax, cx, 0.3), 0.4)], [0.3, P(lerp(ax, cx, 0.35), 0.35)], [0.42, P(ax, 0.34)], [0.6, null]]);
      }
      // T5 (ADR-0206): o volante da criação (o duelo de Passe × Marcação que a sim já fez) vai no criador
      // para cortar a tabela, chega atrasado e fica para trás. Se tivesse vencido, o lance seria DESARME.
      if (cont.movimentoDaT5 && t4.rota === 'MEIO' && t4.volante && lance.tipo !== 'DESARME') {
        const lado = cx < 0.5 ? 1 : -1;
        ator(t4.volante, [[0, null], [0.12, P(cx + lado * 0.1, 0.46)], [0.3, P(cx + lado * 0.03, 0.38)], [0.46, P(lerp(cx, 0.5, 0.2) + lado * 0.06, 0.35)], [0.72, null]]);
        // A tentativa: o volante estica o pé no passe do criador e erra a bola.
        acao(t4.volante, 0.27, 0.36, 'CARRINHO');
        // Mais um adversário fecha a linha de passe entre o criador e o apoio.
        const ax = bases[A.lado][A.indice]!.x;
        const linha = P(lerp(cx, ax, 0.5), 0.36);
        const fecha = escalacoes[def].jogadores
          .flatMap((j, indice) => (['VOL', 'MEI', 'ZAG', 'LAT'].includes(j.posicao) && !mesmoSlot({ lado: def, indice }, t4.volante!) ? [{ lado: def, indice } as SlotRef] : []))
          .sort((a, b) => Math.hypot(bases[def][a.indice]!.x - linha.x, bases[def][a.indice]!.y - linha.y) - Math.hypot(bases[def][b.indice]!.x - linha.x, bases[def][b.indice]!.y - linha.y))[0];
        if (fecha) ator(fecha, [[0, null], [0.16, P(linha.x + lado * 0.07, 0.42)], [0.4, linha], [0.5, P(linha.x - lado * 0.02, 0.34)], [0.74, null]]);
      }
      posse(0.08, 0.22, C);
      passe(0.22, 0.3, C, A);
      passe(0.3, 0.4, A, C); // de primeira
      posse(0.4, 0.44, C);
      passe(0.44, 0.54, C, F);
      posse(0.54, 0.68, F);
      inicioChute = 0.68;
      alturaChute = porCima ? 0.6 : 0.06;
      break;
    }
    case 'CHUTE_DE_LONGE': {
      const fLonge = lerp(fx, 0.5, 0.5);
      finalizacao = P(fLonge, 0.31);
      if (mesmoSlot(C, F)) {
        // T3: quem criou arrisca sozinho: conduz até a entrada da área e solta a bomba.
        const cLonge = P(lerp(cx, 0.5, 0.45), 0.31);
        finalizacao = cLonge;
        ator(C, [[0, null], [0.08, P(cx, 0.52)], [0.38, P(lerp(cx, 0.5, 0.3), 0.38)], [0.56, cLonge], [0.78, cLonge], [0.92, P(cLonge.x, 0.28)], [1, null]]);
        posse(0.08, 0.56, C);
        inicioChute = 0.56;
        alturaChute = porCima ? 0.7 : 0.22;
        break;
      }
      ator(C, [[0, null], [0.08, P(cx, 0.52)], [0.35, P(cx, 0.42)], [0.5, P(cx, 0.42)], [0.72, null]]);
      ator(F, [[0, null], [0.3, P(fx, 0.37)], [0.43, P(fLonge, 0.33)], [0.6, finalizacao], [0.78, finalizacao], [0.92, P(fLonge, 0.28)], [1, null]]);
      posse(0.08, 0.35, C);
      passe(0.35, 0.43, C, F);
      posse(0.43, 0.6, F);
      inicioChute = 0.6;
      alturaChute = porCima ? 0.7 : 0.22;
      break;
    }
    case 'LANCAMENTO': {
      const fArea = lerp(fx, 0.5, 0.5);
      finalizacao = P(fArea, 0.12);
      ator(C, [[0, null], [0.1, P(cx, 0.66)], [0.3, P(cx, 0.66)], [0.5, null]]);
      ator(F, [[0, null], [0.15, P(fx, 0.42)], [0.28, P(fx, 0.4)], [0.47, P(lerp(fx, 0.5, 0.3), 0.24)], [0.7, finalizacao], [0.78, finalizacao], [0.95, P(fArea, 0.15)], [1, null]]);
      posse(0.08, 0.28, C);
      passe(0.28, 0.47, C, F, 0.45); // bola longa por cima
      posse(0.47, 0.7, F);
      inicioChute = 0.7;
      alturaChute = porCima ? 0.6 : 0.06;
      break;
    }
    case 'CORTE': {
      // T4: o ponta (ou o lateral) conduz pela beirada, corta para dentro e bate.
      const ponta = lateral < 0 ? 0.1 : 0.9;
      const dentro = P(lerp(ponta, 0.5, 0.55), 0.16);
      finalizacao = dentro;
      ator(C, [[0, null], [0.08, P(cx, 0.48)], [0.34, P(lerp(cx, ponta, 0.7), 0.3)], [0.52, P(ponta, 0.2)], [0.68, dentro], [0.78, dentro], [0.95, P(dentro.x, 0.15)], [1, null]]);
      posse(0.08, 0.68, C);
      inicioChute = 0.68;
      alturaChute = porCima ? 0.6 : 0.08;
      if (lance.marcador && !mesmoSlot(lance.marcador, C)) {
        const M = lance.marcador;
        ator(M, [[0, null], [0.28, null], [0.5, P(ponta - lateral * 0.04, 0.22)], [0.62, P(lerp(ponta, 0.5, 0.38), 0.19)], [0.85, null]]);
        acao(M, 0.56, 0.66, 'CARRINHO');
      }
      break;
    }
    case 'CRUZAMENTO': {
      const ponta = lateral < 0 ? 0.08 : 0.92;
      const cabeca = 0.5 - lateral * 0.04;
      finalizacao = P(cabeca, 0.08);
      ator(C, [[0, null], [0.08, P(cx, 0.5)], [0.3, P(lerp(cx, ponta, 0.6), 0.34)], [0.54, P(ponta, 0.15)], [0.6, P(ponta, 0.14)], [0.78, null]]);
      ator(F, [[0, null], [0.3, P(fx, 0.3)], [0.56, P(lerp(fx, cabeca, 0.6), 0.2)], [0.7, finalizacao], [0.78, finalizacao], [0.95, P(cabeca, 0.12)], [1, null]]);
      posse(0.08, 0.56, C);
      passe(0.56, 0.7, C, F, 0.5); // cruzamento
      // T4: os companheiros também entram na área, e não só quem cabeceia.
      if (t4.cruzamento) for (const x of invadirArea(ponta, [C, F, ...(lance.marcador ? [lance.marcador] : []), lance.defensor], 0.68)) ator(x.slot, x.quadros);
      inicioChute = 0.7;
      alturaChute = porCima ? 0.5 : 0.04;
      break;
    }
    default: {
      // INDIVIDUAL: o finalizador recebe, passa pelo zagueiro e bate.
      const fArea = lerp(fx, 0.5, 0.42);
      finalizacao = P(fArea, 0.13);
      ator(C, [[0, null], [0.08, P(cx, 0.5)], [0.3, P(cx, 0.4)], [0.45, P(cx, 0.42)], [0.62, null]]);
      ator(F, [[0, null], [0.3, P(fx, 0.33)], [0.38, P(fx, 0.3)], [0.6, P(lerp(fx, 0.5, 0.25), 0.18)], [0.71, finalizacao], [0.78, finalizacao], [0.95, P(fArea, 0.16)], [1, null]]);
      posse(0.08, 0.3, C);
      passe(0.3, 0.38, C, F);
      posse(0.38, 0.71, F);
      inicioChute = 0.71;
      alturaChute = porCima ? 0.6 : 0.07;
      // O marcador (ou o zagueiro mais próximo) tenta o bote e fica para trás.
      // T5 (ADR-0206): na criação do Meio, quem tenta o bote é o volante que a sim já sorteou.
      const zag = (cont.movimentoDaT5 && t4.rota === 'MEIO' ? t4.volante : undefined) ?? lance.marcador ?? zagueiroMaisProximo(escalacoes[def], bases[def], def, fx);
      if (zag) {
        const bote = P(lerp(fx, 0.5, 0.25) + lateral * 0.05, 0.2);
        ator(zag, [[0, null], [0.4, null], [0.58, bote], [0.66, P(bote.x - lateral * 0.03, 0.22)], [0.8, P(bote.x, 0.16)], [1, null]]);
        acao(zag, 0.55, 0.64, 'CARRINHO');
      }
      // Cobertura (3-2-1, ADR-0044): o zagueiro da sobra chega e também fica para trás.
      if (lance.cobertura) {
        const S = lance.cobertura;
        const corte = P(finalizacao.x + lateral * 0.035, 0.15);
        ator(S, [[0, null], [0.42, null], [0.66, corte], [0.74, P(corte.x + lateral * 0.02, 0.13)], [0.9, P(corte.x, 0.12)], [1, null]]);
        acao(S, 0.64, 0.71, 'CARRINHO');
      }
    }
  }

  // Marcação dupla sem passe (ADR-0045): o outro zagueiro também fecha no finalizador.
  if (lance.dobra && !lance.dobra.passe && lance.marcador) {
    // Nunca o zagueiro da sobra do 3-2-1 (ADR-0044), que já tem o papel dele na jogada.
    const segundo = zagueiros.find((z) => !mesmoSlot(z, lance.marcador!) && !(lance.cobertura && mesmoSlot(z, lance.cobertura)));
    if (segundo) {
      const ponto: Ponto = { x: finalizacao.x - lateral * 0.03, y: finalizacao.y + dir * 0.035 };
      ator(segundo, [[0, null], [Math.max(0.1, inicioChute - 0.28), null], [Math.max(0.12, inicioChute - 0.04), ponto], [0.86, ponto], [1, null]]);
    }
  }

  // Chute marcado: o marcador fecha o espaço entre o finalizador e o gol.
  if (lance.marcador && lance.drible === false) {
    const M = lance.marcador;
    const frente: Ponto = { x: finalizacao.x + lateral * 0.012, y: finalizacao.y + dir * 0.045 };
    ator(M, [[0, null], [Math.max(0.1, inicioChute - 0.25), null], [inicioChute, frente], [0.86, frente], [1, null]]);
    if (bloqueio) {
      // Segura um instante e bate: a bola explode no marcador, que sai jogando.
      posse(inicioChute, F_RESOLUCAO_CHUTE - 0.045, F);
      const chute = F_RESOLUCAO_CHUTE - 0.045;
      bola.push({ de: chute, ate: F_RESOLUCAO_CHUTE, tipo: 'VOO', origem: { ator: F }, destino: { ator: M }, altura: 0.05, chute: true });
      acao(F, chute - 0.015, chute + 0.03, 'CHUTE');
      acao(M, chute - 0.01, F_RESOLUCAO_CHUTE + 0.05, 'CARRINHO');
      if (cont.escanteio) {
        // Desviou para a linha de fundo: escanteio.
        bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.9, tipo: 'VOO', origem: { ator: M }, destino: { ponto: cont.escanteio }, altura: 0.3 });
        bola.push({ de: 0.9, ate: 1, tipo: 'PARADA', ponto: cont.escanteio });
        return fechar();
      }
      const sobra: Ponto = { x: frente.x - lateral * 0.04, y: frente.y - dir * 0.05 };
      bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.83, tipo: 'VOO', origem: { ator: M }, destino: { ponto: sobra }, altura: 0.25 });
      bola.push({ de: 0.83, ate: 0.88, tipo: 'VOO', origem: { ponto: sobra }, destino: { ator: M }, altura: 0 });
      bola.push({ de: 0.88, ate: 1, tipo: 'VOO', origem: { ator: M }, destino: { ponto: saida }, altura: 0.55 });
      acao(M, 0.87, 0.91, 'PASSE');
      return fechar();
    }
    acao(M, inicioChute - 0.03, inicioChute + 0.05, 'CARRINHO');
  }

  // T4: na corrida vencida (Lado e Lançamento), o marcador vem atrás de quem disparou.
  if (t4.corrida?.venceu && !atores.has(`${t4.corrida.marcador.lado}:${t4.corrida.marcador.indice}`)) {
    const q = atores.get(`${t4.corrida.corredor.lado}:${t4.corrida.corredor.indice}`);
    if (q) {
      const atras = q.filter(([f]) => f <= 0.62).map(([f, p]): QuadroAtor => [f, p ? { x: p.x + lateral * 0.025, y: p.y - dir * 0.05 } : null]);
      ator(t4.corrida.marcador, [...atras, [0.82, null]]);
    }
  }

  // O chute.
  bola.push({ de: inicioChute, ate: F_RESOLUCAO_CHUTE, tipo: 'VOO', origem: { ator: F }, destino: { ponto: destino }, altura: alturaChute, chute: true });
  acao(F, inicioChute - 0.015, inicioChute + 0.03, estilo === 'CRUZAMENTO' || estilo === 'ESCANTEIO' ? 'CABECEIO' : 'CHUTE');

  // O goleiro: acompanha a bola (posição normal) e, no chute, mergulha.
  const linha = P(0.5, 0.03);
  const mergulho: Ponto =
    lance.tipo === 'DEFESA'
      ? destino
      : lance.tipo === 'GOL'
        ? { x: lerp(linha.x, destino.x, r < 0.5 ? 0.55 : -0.6), y: linha.y } // às vezes cai para o lado errado
        : { x: lerp(linha.x, destino.x, 0.4), y: linha.y };
  ator(G, [[0, null], [inicioChute, null], [F_RESOLUCAO_CHUTE, mergulho], [0.9, lance.tipo === 'DEFESA' ? P(0.5, 0.06) : mergulho], [1, null]]);
  if (!porCima || lance.tipo !== 'FORA') acao(G, inicioChute + (F_RESOLUCAO_CHUTE - inicioChute) * 0.45, F_RESOLUCAO_CHUTE + 0.06, 'MERGULHO');

  // Depois da finalização.
  if (lance.tipo === 'GOL') {
    bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.9, tipo: 'PARADA', ponto: destino });
    bola.push(cont.golFicaNaRede ? { de: 0.9, ate: 1, tipo: 'PARADA', ponto: destino } : { de: 0.9, ate: 1, tipo: 'VOO', origem: { ponto: destino }, destino: { ponto: MEIO }, altura: 0.3 });
    acao(F, F_RESOLUCAO_CHUTE + 0.01, 0.97, 'COMEMORANDO');
    acao(C, F_RESOLUCAO_CHUTE + 0.04, 0.95, 'COMEMORANDO');
  } else if (lance.tipo === 'DEFESA' && cont.rebote) {
    // T3: o goleiro espalma para a frente e a bola fica solta na área (Rebote no próximo lance).
    bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.9, tipo: 'VOO', origem: { ponto: destino }, destino: { ponto: cont.rebote }, altura: 0.12 });
    bola.push({ de: 0.9, ate: 1, tipo: 'PARADA', ponto: cont.rebote });
  } else if (lance.tipo === 'DEFESA' && cont.escanteio) {
    // Espalmou para a linha de fundo: escanteio.
    bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.9, tipo: 'VOO', origem: { ponto: destino }, destino: { ponto: cont.escanteio }, altura: 0.35 });
    bola.push({ de: 0.9, ate: 1, tipo: 'PARADA', ponto: cont.escanteio });
  } else if (lance.tipo === 'DEFESA') {
    bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.9, tipo: 'POSSE', ator: G });
    bola.push({ de: 0.9, ate: 1, tipo: 'VOO', origem: { ator: G }, destino: { ponto: saida }, altura: 0.6 });
    acao(G, 0.88, 0.92, 'PASSE');
  } else if (lance.trave) {
    // T3: bate no poste e volta; o goleiro fica com ela.
    const volta: Ponto = { x: destino.x + (destino.x < 0.5 ? 0.05 : -0.05), y: destino.y - dir * 0.09 };
    bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.85, tipo: 'VOO', origem: { ponto: destino }, destino: { ponto: volta }, altura: 0.08 });
    bola.push({ de: 0.85, ate: 0.9, tipo: 'VOO', origem: { ponto: volta }, destino: { ator: G }, altura: 0 });
    bola.push({ de: 0.9, ate: 1, tipo: 'VOO', origem: { ator: G }, destino: { ponto: saida }, altura: 0.6 });
    acao(G, 0.88, 0.92, 'PASSE');
  } else {
    bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.86, tipo: 'PARADA', ponto: destino });
    bola.push({ de: 0.86, ate: 0.9, tipo: 'VOO', origem: { ponto: destino }, destino: { ator: G }, altura: 0 });
    bola.push({ de: 0.9, ate: 1, tipo: 'VOO', origem: { ator: G }, destino: { ponto: saida }, altura: 0.6 });
    acao(G, 0.88, 0.92, 'PASSE');
  }

  return fechar();

  function fechar(): Plano {
    return {
      estilo,
      atores: [...atores].map(([k, quadros]) => {
        const [lado, i] = k.split(':');
        return { slot: { lado: lado as Lado, indice: Number(i) }, quadros };
      }),
      bola,
      acoes,
    };
  }

  /** O meia passa para o finalizador, que parte para o drible e é desarmado pelo marcador. */
  function planoDesarmeNoDrible(l: Lance, Pt: typeof P, x: number, b: Record<Lado, Ponto[]>, sorte: number): Plano {
    const Fd = l.finalizador!;
    const D = l.defensor;
    const fxd = b[Fd.lado][Fd.indice]!.x;
    const lat = x < 0.5 ? -1 : 1;
    // Cobertura (ADR-0044): o finalizador passa pelo marcador e o zagueiro da sobra desarma mais à frente.
    const cobertura = l.cobertura !== undefined && l.marcador !== undefined;
    const bote = Pt(lerp(fxd, 0.5, 0.3) + (sorte - 0.5) * 0.1, cobertura ? 0.16 : 0.21);
    const passou = Pt(bote.x - lat * 0.05, 0.25);
    return {
      estilo: 'DESARME',
      atores: [
        { slot: l.criador, quadros: [[0, null], [0.08, Pt(x, 0.5)], [0.3, Pt(x, 0.42)], [0.6, null]] },
        {
          slot: Fd,
          quadros: cobertura
            ? [[0, null], [0.3, Pt(fxd, 0.33)], [0.36, Pt(fxd, 0.31)], [0.46, passou], [F_RESOLUCAO_DESARME, Pt(bote.x - lat * 0.02, 0.18)], [0.72, Pt(bote.x - lat * 0.04, 0.2)], [0.9, null]]
            : [[0, null], [0.3, Pt(fxd, 0.33)], [0.36, Pt(fxd, 0.31)], [F_RESOLUCAO_DESARME, Pt(bote.x - lat * 0.02, 0.23)], [0.72, Pt(bote.x - lat * 0.04, 0.25)], [0.9, null]],
        },
        { slot: D, quadros: [[0, null], [0.36, null], [F_RESOLUCAO_DESARME, bote], [0.75, Pt(bote.x, cobertura ? 0.22 : 0.27)], [1, null]] },
        ...(cobertura ? [{ slot: l.marcador!, quadros: [[0, null], [0.32, null], [0.45, Pt(passou.x + lat * 0.03, 0.26)], [0.6, Pt(passou.x + lat * 0.05, 0.28)], [0.85, null]] as QuadroAtor[] }] : []),
        // Marcação dupla (ADR-0045): o outro zagueiro chega junto no bote.
        ...(l.dobra && !cobertura
          ? escalacoes[D.lado].jogadores.flatMap((j, indice): Plano['atores'] =>
              j.posicao === 'ZAG' && indice !== D.indice
                ? [{ slot: { lado: D.lado, indice }, quadros: [[0, null], [0.36, null], [F_RESOLUCAO_DESARME - 0.02, Pt(bote.x + lat * 0.035, 0.2)], [0.75, Pt(bote.x + lat * 0.03, 0.24)], [1, null]] }]
                : [],
            ).slice(0, 1)
          : []),
      ],
      bola: [
        { de: 0, ate: 0.08, tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: l.criador }, altura: 0 },
        { de: 0.08, ate: 0.3, tipo: 'POSSE', ator: l.criador },
        { de: 0.3, ate: 0.36, tipo: 'VOO', origem: { ator: l.criador }, destino: { ator: Fd }, altura: 0 },
        { de: 0.36, ate: F_RESOLUCAO_DESARME, tipo: 'POSSE', ator: Fd },
        { de: F_RESOLUCAO_DESARME, ate: 0.75, tipo: 'POSSE', ator: D },
        { de: 0.75, ate: 0.95, tipo: 'VOO', origem: { ator: D }, destino: { ponto: saida }, altura: 0.45 },
        { de: 0.95, ate: 1, tipo: 'PARADA', ponto: saida },
      ],
      acoes: [
        { slot: l.criador, de: 0.29, ate: 0.315, acao: 'PASSE' },
        ...(cobertura ? [{ slot: l.marcador!, de: 0.42, ate: 0.5, acao: 'CARRINHO' as const }] : []),
        { slot: D, de: F_RESOLUCAO_DESARME - 0.05, ate: F_RESOLUCAO_DESARME + 0.04, acao: 'CARRINHO' },
        { slot: D, de: 0.74, ate: 0.77, acao: 'PASSE' },
      ],
    };
  }

  /**
   * Ligação direta interceptada (ADR-0044): o zagueiro que lança fica atrás; a bola longa sai
   * para o ataque e o 1º zagueiro rival corta no ar, no meio do caminho.
   */
  /**
   * T4: quem entra na área num cruzamento, além dos que já estão na jogada: os atacantes, o ponta
   * do outro lado e um meia na sobra, com os zagueiros livres na marcação. Sem isso, a bola era
   * cruzada para uma área vazia.
   */
  function invadirArea(ponta: number, emCena: readonly SlotRef[], chegada: number): Plano['atores'] {
    const usado = (lado: Lado, indice: number) => emCena.some((x) => x.lado === lado && x.indice === indice);
    const longe = ponta < 0.5 ? 1 : -1;
    const lugares: Record<'ATA' | 'PON' | 'MEI', [number, number][]> = {
      ATA: [[0.5 - longe * 0.03, 0.07], [0.5 + longe * 0.09, 0.08]],
      PON: [[0.5 + longe * 0.19, 0.085]],
      MEI: [[0.5 + longe * 0.03, 0.15]],
    };
    const marcas: [number, number][] = [];
    const r: Plano['atores'] = [];
    const corre = (slot: SlotRef, x: number, prof: number) =>
      r.push({ slot, quadros: [[0, null], [0.1, null], [chegada * 0.65, P(x, prof + 0.12)], [chegada, P(x, prof)], [chegada + 0.08, P(x, prof)], [1, null]] });
    escalacoes[atq].jogadores.forEach((j, indice) => {
      if (usado(atq, indice) || (j.posicao !== 'ATA' && j.posicao !== 'PON' && j.posicao !== 'MEI')) return;
      // Ponta do lado da jogada fica para o apoio; só o do outro lado fecha na segunda trave.
      if (j.posicao === 'PON' && (bases[atq][indice]!.x - 0.5) * longe < 0) return;
      const lugar = lugares[j.posicao].shift();
      if (!lugar) return;
      corre({ lado: atq, indice }, ...lugar);
      if (j.posicao !== 'MEI') marcas.push(lugar);
    });
    escalacoes[def].jogadores.forEach((j, indice) => {
      if (usado(def, indice) || j.posicao !== 'ZAG') return;
      const m = marcas.shift();
      if (m) corre({ lado: def, indice }, m[0] - longe * 0.035, m[1] - 0.02);
    });
    return r;
  }

  /** T4: o ponta vai até a linha de fundo e cruza; o zagueiro sobe e corta de cabeça, com gente na área. */
  function planoCruzamentoCortado(l: Lance, Pt: typeof P, x: number, sorte: number): Plano {
    const D = l.defensor;
    const ponta = x < 0.5 ? 0.08 : 0.92;
    const linhaDeFundo = Pt(ponta, 0.14);
    const corteX = 0.5 + (x < 0.5 ? -1 : 1) * (0.02 + sorte * 0.06);
    const corte = Pt(corteX, 0.065);
    // Perdeu a disputa no alto (DESARME) resolve antes do cruzamento cortado (BLOQUEIO).
    // Na disputa perdida no alto (DESARME) a jogada resolve antes: os tempos até o corte encolhem.
    const R = l.tipo === 'DESARME' ? F_RESOLUCAO_DESARME : F_RESOLUCAO_CHUTE;
    const f = (x: number) => (x * R) / F_RESOLUCAO_CHUTE;
    const Fc = l.finalizador;
    const emCena = [l.criador, D, ...(Fc ? [Fc] : [])];
    return {
      estilo: 'DESARME',
      atores: [
        { slot: l.criador, quadros: [[0, null], [0.08, Pt(x, 0.48)], [f(0.32), Pt(lerp(x, ponta, 0.6), 0.32)], [f(0.56), linhaDeFundo], [f(0.62), linhaDeFundo], [0.85, null]] },
        { slot: D, quadros: [[0, null], [f(0.4), null], [f(0.62), Pt(corteX, 0.085)], [R, corte], [0.9, Pt(corteX, 0.12)], [1, null]] },
        // Quem disputa no alto chega junto, por trás do zagueiro.
        ...(Fc ? [{ slot: Fc, quadros: [[0, null], [f(0.25), null], [f(0.5), Pt(corteX, 0.2)], [R, Pt(corteX + (x < 0.5 ? 0.03 : -0.03), 0.085)], [0.88, Pt(corteX, 0.1)], [1, null]] as QuadroAtor[] }] : []),
        ...invadirArea(ponta, emCena, R - 0.04),
      ],
      bola: [
        { de: 0, ate: 0.08, tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: l.criador }, altura: 0 },
        { de: 0.08, ate: f(0.6), tipo: 'POSSE', ator: l.criador },
        { de: f(0.6), ate: R, tipo: 'VOO', origem: { ator: l.criador }, destino: { ator: D }, altura: 0.5 },
        // Desviou para a linha de fundo: o escanteio do próximo lance.
        { de: R, ate: 0.95, tipo: 'VOO', origem: { ator: D }, destino: { ponto: cont.escanteio ?? saida }, altura: 0.5 },
        { de: 0.95, ate: 1, tipo: 'PARADA', ponto: cont.escanteio ?? saida },
      ],
      acoes: [
        { slot: l.criador, de: f(0.6) - 0.01, ate: f(0.6) + 0.02, acao: 'PASSE' },
        { slot: D, de: R - 0.03, ate: R + 0.03, acao: 'CABECEIO' },
        ...(Fc ? [{ slot: Fc, de: R - 0.03, ate: R + 0.02, acao: 'CABECEIO' as const }] : []),
      ],
    };
  }

  function planoInterceptacao(l: Lance, Pt: typeof P, x: number, sorte: number): Plano {
    const D = l.defensor;
    const lancador = Pt(x, 0.68);
    const corteX = lerp(x, 0.5, 0.5) + (sorte - 0.5) * 0.14;
    const corte = Pt(corteX, 0.33);
    return {
      estilo: 'DESARME',
      atores: [
        { slot: l.criador, quadros: [[0, null], [0.1, lancador], [0.4, lancador], [0.6, null]] },
        { slot: D, quadros: [[0, null], [0.3, null], [0.5, Pt(corteX, 0.31)], [F_RESOLUCAO_DESARME, corte], [0.75, Pt(corteX, 0.38)], [1, null]] },
      ],
      bola: [
        { de: 0, ate: 0.08, tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: l.criador }, altura: 0 },
        { de: 0.08, ate: 0.32, tipo: 'POSSE', ator: l.criador },
        { de: 0.32, ate: F_RESOLUCAO_DESARME, tipo: 'VOO', origem: { ator: l.criador }, destino: { ator: D }, altura: 0.45 },
        { de: F_RESOLUCAO_DESARME, ate: 0.75, tipo: 'POSSE', ator: D },
        { de: 0.75, ate: 0.95, tipo: 'VOO', origem: { ator: D }, destino: { ponto: saida }, altura: 0.45 },
        { de: 0.95, ate: 1, tipo: 'PARADA', ponto: saida },
      ],
      acoes: [
        { slot: l.criador, de: 0.31, ate: 0.34, acao: 'PASSE' },
        { slot: D, de: F_RESOLUCAO_DESARME - 0.03, ate: F_RESOLUCAO_DESARME + 0.03, acao: 'CABECEIO' },
        { slot: D, de: 0.74, ate: 0.77, acao: 'PASSE' },
      ],
    };
  }

  /**
   * Escanteio: o criador vai até a bandeirinha e cruza; o finalizador (atacante ou zagueiro que
   * subiu) cabeceia contra o goleiro, ou o zagueiro marcador chega antes e afasta (DESARME).
   */
  function planoEscanteio(): Plano {
    const canto = entrada;
    const lado = canto.x < 0.5 ? -1 : 1;
    const Fe = lance.finalizador!;
    const Z = lance.marcador ?? lance.defensor;
    const Ge = goleiroDe(escalacoes[def], def);
    // Na falta cruzada, de onde ela foi (a bola já está lá); no escanteio, ao lado da bandeirinha.
    const cobranca: Ponto = lance.bolaParada === 'FALTA_CRUZADA' ? canto : pontoDoCobrador(lance, bases);
    const cabeca = P(0.5 + lado * (0.05 + rng.next() * 0.06), 0.09);
    const fx0 = bases[Fe.lado][Fe.indice]!.x;
    // A bola só é cobrada depois de o cobrador chegar à bandeirinha (na velocidade da física).
    const dur = cont.duracao ?? 240;
    const baseC = bases[C.lado][C.indice]!;
    const cobra = Math.min(0.52, Math.max(0.3, (Math.hypot(baseC.x - cobranca.x, baseC.y - cobranca.y) / ((cont.sprint ?? FISICA.sprint) * 0.85) + 6) / dur));
    const chega = cobra - 3 / dur;
    // Ele já vinha correndo para a bandeirinha no fim do lance anterior.
    ator(C, [[0, cobranca], [chega, cobranca], [cobra + 0.02, cobranca], [cobra + 0.2, null]]);
    // Todo mundo vai para a área enquanto a bola espera na bandeirinha: os atacantes, um
    // zagueiro que sobe e um meia na entrada da área; quem defende marca de perto e os
    // atacantes do outro time ficam na meia-lua. Depois voltam devagar às posições.
    const usados = new Set([C, Fe, Z, Ge].map((x) => `${x.lado}:${x.indice}`));
    const ida = 0.06;
    const pronto = 0.24;
    const volta = 0.86;
    const vagas = [0.36, 0.64, 0.46, 0.56, 0.3, 0.7];
    let k = 0;
    let zagueiroQueSobe = escalacoes[atq].jogadores.some((j, i) => j.posicao === 'ZAG' && Fe.indice === i) ? 1 : 0;
    const marcas: Ponto[] = [];
    escalacoes[atq].jogadores.forEach((j, i) => {
      if (usados.has(`${atq}:${i}`) || j.posicao === 'GOL') return;
      if (j.posicao === 'ZAG' && zagueiroQueSobe++ > 0) return; // um zagueiro fica atrás
      const ponto = j.posicao === 'MEI' ? P(0.5 - lado * 0.08, 0.24) : P(vagas[k++ % vagas.length]!, 0.11 + (k % 2) * 0.03);
      if (j.posicao !== 'MEI') marcas.push(ponto);
      ator({ lado: atq, indice: i }, [[0, null], [ida, null], [pronto, ponto], [volta - 0.08, ponto], [1, null]]);
    });
    marcas.push(cabeca);
    let m = 0;
    escalacoes[def].jogadores.forEach((j, i) => {
      if (usados.has(`${def}:${i}`) || j.posicao === 'GOL') return;
      const ponto =
        j.posicao === 'ATA'
          ? P(0.5 + (m++ % 2 === 0 ? -0.1 : 0.1), 0.27)
          : (() => {
              const alvoM = marcas.shift() ?? P(0.5, 0.08);
              return { x: alvoM.x + lado * 0.015, y: alvoM.y + dir * 0.022 };
            })();
      ator({ lado: def, indice: i }, [[0, null], [ida, null], [pronto, ponto], [volta - 0.08, ponto], [1, null]]);
    });
    ator(Fe, [[0, null], [0.2, P(lerp(fx0, 0.5, 0.5), 0.17)], [0.45, P(cabeca.x - lado * 0.05, 0.15)], [0.68, cabeca], [0.82, cabeca], [0.95, P(cabeca.x, 0.13)], [1, null]]);
    acao(C, cobra - 0.01, cobra + 0.03, 'PASSE');
    bola.push({ de: 0, ate: cobra, tipo: 'PARADA', ponto: canto });
    if (lance.tipo === 'DESARME') {
      // A zaga chega antes e afasta de cabeça.
      const corte: Ponto = { x: cabeca.x, y: cabeca.y + dir * 0.025 };
      ator(Ge, [[0, null], [ida, null], [pronto, P(0.5 + lado * 0.02, 0.03)], [0.8, P(0.5, 0.03)], [1, null]]);
      ator(Z, [[0, null], [0.2, P(cabeca.x + lado * 0.03, 0.12)], [F_RESOLUCAO_DESARME, corte], [0.8, corte], [1, null]]);
      bola.push({ de: cobra, ate: F_RESOLUCAO_DESARME, tipo: 'VOO', origem: { ponto: canto }, destino: { ator: Z }, altura: 0.55 });
      bola.push({ de: F_RESOLUCAO_DESARME, ate: 0.85, tipo: 'VOO', origem: { ator: Z }, destino: { ponto: saida }, altura: 0.6 });
      bola.push({ de: 0.85, ate: 1, tipo: 'PARADA', ponto: saida });
      acao(Z, F_RESOLUCAO_DESARME - 0.03, F_RESOLUCAO_DESARME + 0.03, 'CABECEIO');
      acao(Fe, F_RESOLUCAO_DESARME - 0.03, F_RESOLUCAO_DESARME + 0.02, 'CABECEIO');
      estilo = 'ESCANTEIO';
      return fecharEscanteio();
    }
    // O cruzamento chega na cabeça do finalizador; o marcador sobe junto, sem alcançar.
    ator(Z, [[0, null], [0.2, P(cabeca.x + lado * 0.03, 0.12)], [0.68, { x: cabeca.x + lado * 0.015, y: cabeca.y + dir * 0.02 }], [0.85, P(cabeca.x, 0.12)], [1, null]]);
    acao(Z, 0.66, 0.71, 'CABECEIO');
    bola.push({ de: cobra, ate: 0.7, tipo: 'VOO', origem: { ponto: canto }, destino: { ator: Fe }, altura: 0.55 });
    const r2 = rng.next();
    const alvoCabeceio: Ponto =
      lance.tipo === 'GOL' ? P(0.5 + (r2 * 2 - 1) * 0.08, -0.012) : lance.tipo === 'DEFESA' ? P(0.5 + (r2 * 2 - 1) * 0.07, 0.035) : P(0.5 + (r2 < 0.5 ? -1 : 1) * 0.12, -0.01);
    bola.push({ de: 0.7, ate: F_RESOLUCAO_CHUTE, tipo: 'VOO', origem: { ator: Fe }, destino: { ponto: alvoCabeceio }, altura: lance.tipo === 'FORA' ? 0.35 : 0.08, chute: true });
    acao(Fe, 0.68, 0.74, 'CABECEIO');
    const linhaG = P(0.5, 0.03);
    const mergulho: Ponto = lance.tipo === 'DEFESA' ? alvoCabeceio : { x: lerp(linhaG.x, alvoCabeceio.x, lance.tipo === 'GOL' ? 0.5 : 0.35), y: linhaG.y };
    // O goleiro espera a cobrança perto da linha, entre as traves, e só sai para defender.
    const espera = P(0.5 + lado * 0.02, 0.03);
    ator(Ge, [[0, null], [ida, null], [pronto, espera], [0.68, espera], [F_RESOLUCAO_CHUTE, mergulho], [0.9, lance.tipo === 'DEFESA' ? P(0.5, 0.06) : mergulho], [1, null]]);
    acao(Ge, 0.72, F_RESOLUCAO_CHUTE + 0.06, 'MERGULHO');
    if (lance.tipo === 'GOL') {
      bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.9, tipo: 'PARADA', ponto: alvoCabeceio });
      bola.push(cont.golFicaNaRede ? { de: 0.9, ate: 1, tipo: 'PARADA', ponto: alvoCabeceio } : { de: 0.9, ate: 1, tipo: 'VOO', origem: { ponto: alvoCabeceio }, destino: { ponto: MEIO }, altura: 0.3 });
      acao(Fe, F_RESOLUCAO_CHUTE + 0.01, 0.97, 'COMEMORANDO');
      acao(C, F_RESOLUCAO_CHUTE + 0.04, 0.95, 'COMEMORANDO');
    } else if (lance.tipo === 'DEFESA') {
      bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.9, tipo: 'POSSE', ator: Ge });
      bola.push({ de: 0.9, ate: 1, tipo: 'VOO', origem: { ator: Ge }, destino: { ponto: saida }, altura: 0.6 });
      acao(Ge, 0.88, 0.92, 'PASSE');
    } else {
      bola.push({ de: F_RESOLUCAO_CHUTE, ate: 0.86, tipo: 'PARADA', ponto: alvoCabeceio });
      bola.push({ de: 0.86, ate: 0.9, tipo: 'VOO', origem: { ponto: alvoCabeceio }, destino: { ator: Ge }, altura: 0 });
      bola.push({ de: 0.9, ate: 1, tipo: 'VOO', origem: { ator: Ge }, destino: { ponto: saida }, altura: 0.6 });
      acao(Ge, 0.88, 0.92, 'PASSE');
    }
    estilo = 'ESCANTEIO';
    return fecharEscanteio();
  }

  function fecharEscanteio(): Plano {
    return {
      estilo: 'ESCANTEIO',
      atores: [...atores].map(([k, quadros]) => {
        const [lado, i] = k.split(':');
        return { slot: { lado: lado as Lado, indice: Number(i) }, quadros };
      }),
      bola,
      acoes,
    };
  }

  /**
   * O bote da falta (T2): acontece onde o simulador marcou a falta (na área, na entrada da
   * área ou longe), para o pênalti e a cobrança saírem de onde o lance foi parado.
   */
  function planoDoBote(l: Lance, Pt: typeof P, x: number, b: Record<Lado, Ponto[]>): Plano {
    // Quem sofre cai aqui, e é daqui que a falta é cobrada.
    const queda = localDaFalta(l, b);
    const prof = Math.abs(queda.y - golAlvo(l.ataque));
    const V = l.finalizador ?? l.criador;
    const D = l.defensor;
    const vx = b[V.lado][V.indice]!.x;
    const lat = vx < 0.5 ? -1 : 1;
    const bote = Pt(queda.x + lat * 0.02, prof + 0.01);
    const passe = l.finalizador !== null && l.finalizador !== undefined;
    const atores: Plano['atores'] = [
      { slot: V, quadros: [[0, null], [passe ? 0.3 : 0.08, Pt(vx, passe ? prof + 0.12 : 0.5)], [F_RESOLUCAO_DESARME, queda], [0.75, queda], [0.9, null]] },
      { slot: D, quadros: [[0, null], [0.36, null], [F_RESOLUCAO_DESARME, bote], [0.75, Pt(bote.x + lat * 0.02, prof + 0.02)], [1, null]] },
    ];
    if (passe) atores.unshift({ slot: l.criador, quadros: [[0, null], [0.08, Pt(x, 0.5)], [0.3, Pt(x, 0.42)], [0.6, null]] });
    return {
      estilo: 'DESARME',
      atores,
      bola: passe
        ? [
            { de: 0, ate: 0.08, tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: l.criador }, altura: 0 },
            { de: 0.08, ate: 0.3, tipo: 'POSSE', ator: l.criador },
            { de: 0.3, ate: 0.36, tipo: 'VOO', origem: { ator: l.criador }, destino: { ator: V }, altura: 0 },
            { de: 0.36, ate: F_RESOLUCAO_DESARME, tipo: 'POSSE', ator: V },
          ]
        : [
            { de: 0, ate: 0.08, tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: V }, altura: 0 },
            { de: 0.08, ate: F_RESOLUCAO_DESARME, tipo: 'POSSE', ator: V },
          ],
      acoes: [
        ...(passe ? [{ slot: l.criador, de: 0.29, ate: 0.315, acao: 'PASSE' as const }] : []),
        { slot: D, de: F_RESOLUCAO_DESARME - 0.05, ate: F_RESOLUCAO_DESARME + 0.04, acao: 'CARRINHO' },
      ],
    };
  }

  /**
   * T5 (ADR-0206): o volante corta a tabela. O criador toca para o apoio, o volante chega na frente,
   * pega a bola no meio do passe e sai jogando.
   */
  function planoDesarmeNaTabela(l: Lance, Pt: typeof P, x: number, b: Record<Lado, Ponto[]>, sorte: number): Plano {
    const D = l.defensor;
    const atqLado = l.ataque;
    const apoio = escalacoes[atqLado].jogadores
      .flatMap((j, indice) => (['MEI', 'ATA', 'PON'].includes(j.posicao) && indice !== l.criador.indice ? [indice] : []))
      .sort((i, j) => Math.abs(b[atqLado][i]!.x - x) - Math.abs(b[atqLado][j]!.x - x))[0];
    const A: SlotRef | null = apoio === undefined ? null : { lado: atqLado, indice: apoio };
    const ax = A ? b[A.lado][A.indice]!.x : lerp(x, 0.5, 0.5);
    const lado = x < ax ? 1 : -1;
    const corte = Pt(lerp(x, ax, 0.55) + (sorte - 0.5) * 0.04, 0.33);
    // A bola bate no pé dele e sai desviada para o lado de dentro; ele a domina e sai conduzindo.
    const desvio = Pt(corte.x + lado * 0.045, 0.36);
    const longe = Pt(desvio.x, 0.43);
    const f = F_RESOLUCAO_DESARME;
    return {
      estilo: 'DESARME',
      atores: [
        { slot: l.criador, quadros: [[0, null], [0.08, Pt(x, 0.5)], [0.3, Pt(x, 0.44)], [0.7, null]] },
        ...(A ? [{ slot: A, quadros: [[0, null], [0.18, Pt(ax, 0.34)], [f - 0.04, Pt(lerp(ax, corte.x, 0.3), 0.33)], [0.8, null]] as QuadroAtor[] }] : []),
        // Antecipação: ele lê o passe, solta a marcação cedo, entra na linha de passe e chega na frente do apoio.
        { slot: D, quadros: [[0, null], [0.1, Pt(corte.x + lado * 0.12, 0.47)], [0.3, Pt(corte.x + lado * 0.04, 0.38)], [0.48, corte], [f, corte], [0.68, desvio], [0.82, longe], [1, null]] },
      ],
      bola: [
        { de: 0, ate: 0.08, tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: l.criador }, altura: 0 },
        { de: 0.08, ate: 0.4, tipo: 'POSSE', ator: l.criador },
        { de: 0.4, ate: f, tipo: 'VOO', origem: { ator: l.criador }, destino: { ponto: corte }, altura: 0 },
        { de: f, ate: 0.68, tipo: 'VOO', origem: { ponto: corte }, destino: { ponto: desvio }, altura: 0.06 },
        { de: 0.68, ate: 0.8, tipo: 'POSSE', ator: D },
        { de: 0.8, ate: 0.96, tipo: 'VOO', origem: { ator: D }, destino: { ponto: saida }, altura: 0.45 },
        { de: 0.96, ate: 1, tipo: 'PARADA', ponto: saida },
      ],
      acoes: [
        { slot: l.criador, de: 0.39, ate: 0.42, acao: 'PASSE' },
        // Corta de pé, sem carrinho: o toque na bola é um pequeno chute.
        { slot: D, de: f - 0.02, ate: f + 0.03, acao: 'CHUTE' },
        { slot: D, de: 0.79, ate: 0.82, acao: 'PASSE' },
      ],
    };
  }

  function planoDesarme(l: Lance, Pt: typeof P, x: number, sorte: number): Plano {
    const D = l.defensor;
    const roubo = Pt(lerp(x, 0.5, 0.3) + (sorte - 0.5) * 0.12, 0.3);
    const longe = Pt(roubo.x, 0.4);
    return {
      estilo: 'DESARME',
      atores: [
        { slot: l.criador, quadros: [[0, null], [0.08, Pt(x, 0.5)], [0.58, Pt(roubo.x - 0.02, 0.31)], [0.7, Pt(roubo.x - 0.03, 0.29)], [0.85, null]] },
        { slot: D, quadros: [[0, null], [0.3, null], [F_RESOLUCAO_DESARME, roubo], [0.75, longe], [1, null]] },
      ],
      bola: [
        { de: 0, ate: 0.08, tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: l.criador }, altura: 0 },
        { de: 0.08, ate: F_RESOLUCAO_DESARME, tipo: 'POSSE', ator: l.criador },
        { de: F_RESOLUCAO_DESARME, ate: 0.75, tipo: 'POSSE', ator: D },
        { de: 0.75, ate: 0.95, tipo: 'VOO', origem: { ator: D }, destino: { ponto: saida }, altura: 0.45 },
        { de: 0.95, ate: 1, tipo: 'PARADA', ponto: saida },
      ],
      acoes: [
        { slot: D, de: F_RESOLUCAO_DESARME - 0.05, ate: F_RESOLUCAO_DESARME + 0.04, acao: 'CARRINHO' },
        { slot: D, de: 0.74, ate: 0.77, acao: 'PASSE' },
      ],
    };
  }
}

/**
 * Jogada da Formação (ADR-0044) depois da coreografia de base:
 * - Ligação direta: quem lança é um zagueiro; ele fica lá atrás e a bola vai por cima.
 * - Tabela fora do estilo TABELA (drible, desarme na criação): troca rápida com o apoio antes.
 */
export function comJogadaDaFormacao(lance: Lance, plano: Plano, bases: Record<Lado, Ponto[]>): Plano {
  const C = lance.criador;
  const eh = (s: SlotRef, t: SlotRef) => s.lado === t.lado && s.indice === t.indice;
  const alvo = golAlvo(lance.ataque);
  const dir = sentido(lance.ataque);
  const P = (x: number, prof: number): Ponto => ({ x: Math.min(0.96, Math.max(0.04, x)), y: alvo - dir * prof });
  const cx = bases[C.lado][C.indice]!.x;

  if (lance.jogadaDaFormacao === 'LIGACAO_DIRETA' && lance.finalizador) {
    const lancador = P(cx, 0.68);
    const primeiroPasse = plano.bola.findIndex((b) => b.tipo === 'VOO' && 'ator' in b.origem && eh(b.origem.ator, C));
    const bola = plano.bola.map((b, i) => (i === primeiroPasse && b.tipo === 'VOO' ? { ...b, altura: Math.max(b.altura, 0.45) } : b));
    const ate = primeiroPasse >= 0 ? plano.bola[primeiroPasse]!.de : 0.3;
    const atores = plano.atores.map((a) => (eh(a.slot, C) ? { ...a, quadros: [[0, null], [0.1, lancador], [ate + 0.04, lancador], [Math.min(0.9, ate + 0.25), null]] as QuadroAtor[] } : a));
    return { ...plano, bola, atores };
  }

  const A = lance.apoio;
  // No estilo TABELA a parede já é o apoio (ou o finalizador, quando o apoio é quem chuta).
  if (!A || plano.estilo === 'TABELA') return plano;
  // A posse do criador logo no começo vira toca e recebe com o apoio.
  const i = plano.bola.findIndex((b) => b.tipo === 'POSSE' && eh(b.ator, C) && b.de <= 0.1);
  const posse = plano.bola[i];
  if (!posse || posse.tipo !== 'POSSE' || posse.ate - posse.de < 0.16) return plano;
  const t0 = posse.de + 0.03;
  const t1 = t0 + 0.06;
  const t2 = t1 + 0.06;
  const ax = bases[A.lado][A.indice]!.x;
  const bola: TrechoBola[] = [
    ...plano.bola.slice(0, i),
    { de: posse.de, ate: t0, tipo: 'POSSE', ator: C },
    { de: t0, ate: t1, tipo: 'VOO', origem: { ator: C }, destino: { ator: A }, altura: 0 },
    { de: t1, ate: t2, tipo: 'VOO', origem: { ator: A }, destino: { ator: C }, altura: 0 },
    { de: t2, ate: posse.ate, tipo: 'POSSE', ator: C },
    ...plano.bola.slice(i + 1),
  ];
  return {
    ...plano,
    bola,
    atores: [...plano.atores, { slot: A, quadros: [[0, null], [t0, P(lerp(ax, cx, 0.35), 0.44)], [t2 + 0.04, P(lerp(ax, cx, 0.3), 0.42)], [t2 + 0.2, null]] }],
    acoes: [...plano.acoes, { slot: C, de: t0 - 0.01, ate: t0 + 0.02, acao: 'PASSE' }, { slot: A, de: t1 - 0.01, ate: t1 + 0.02, acao: 'PASSE' }],
  };
}

function goleiroDe(esc: Escalacao, lado: Lado): SlotRef {
  return { lado, indice: Math.max(0, esc.jogadores.findIndex((j) => j.posicao === 'GOL')) };
}

function zagueiroMaisProximo(esc: Escalacao, bases: Ponto[], lado: Lado, x: number): SlotRef | null {
  let melhor: SlotRef | null = null;
  let dist = Infinity;
  esc.jogadores.forEach((j, indice) => {
    if (j.posicao !== 'ZAG') return;
    const d = Math.abs(bases[indice]!.x - (1 - x));
    if (d < dist) {
      dist = d;
      melhor = { lado, indice };
    }
  });
  return melhor;
}


/**
 * Falta (T2): a jogada até o bote é a do desarme; no bote, quem tinha a bola cai, o juiz apita e
 * a bola rola até o lugar da cobrança e para.
 */
function planoFalta(lance: Lance, desarme: Plano, saida: Ponto): Plano {
  const vitima = lance.finalizador ?? lance.criador;
  const R = F_RESOLUCAO_DESARME;
  return {
    estilo: 'FALTA',
    atores: desarme.atores,
    bola: [
      ...desarme.bola.filter((b) => b.ate <= R + 1e-9),
      { de: R, ate: 0.7, tipo: 'VOO', origem: { ator: vitima }, destino: { ponto: saida }, altura: 0 },
      { de: 0.7, ate: 1, tipo: 'PARADA', ponto: saida },
    ],
    acoes: [
      ...desarme.acoes.filter((a) => a.acao !== 'PASSE' || a.de < R),
      { slot: vitima, de: R - 0.01, ate: 0.84, acao: 'MERGULHO' },
    ],
  };
}

/**
 * Cobranças de falta da T2 (ADR-0024): pênalti (o Canto decide para onde vão a bola e o
 * goleiro), chute direto por cima da Barreira e toque curto para o chute de longe.
 */
function planoCobranca(lance: Lance, bases: Record<Lado, Ponto[]>, escalacoes: Record<Lado, Escalacao>, ponto: Ponto, saida: Ponto, sorte: number, cont: Continuidade): Plano {
  const atq = lance.ataque;
  const def: Lado = atq === 'mandante' ? 'visitante' : 'mandante';
  const alvo = golAlvo(atq);
  const dir = sentido(atq);
  const P = (x: number, prof: number): Ponto => ({ x: Math.min(0.96, Math.max(0.04, x)), y: alvo - dir * prof });
  const C = lance.criador;
  const F = lance.finalizador ?? C;
  const G = goleiroDe(escalacoes[def], def);
  const chave = (s: SlotRef) => `${s.lado}:${s.indice}`;
  const atores = new Map<string, QuadroAtor[]>();
  const acoes: Plano['acoes'] = [];
  const bola: TrechoBola[] = [];
  const ator = (s: SlotRef, q: QuadroAtor[]) => atores.set(chave(s), q);
  const acao = (slot: SlotRef, de: number, ate: number, a: AcaoJogador) => acoes.push({ slot, de, ate, acao: a });
  const R = F_RESOLUCAO_CHUTE;
  const lado = ponto.x < 0.5 ? -1 : 1;

  // Para onde vai o chute e para onde o goleiro pula.
  const xCanto = (c?: string) => (c === 'ESQUERDA' ? 0.43 : c === 'DIREITA' ? 0.57 : 0.5);
  let destino: Ponto;
  if (lance.bolaParada === 'PENALTI') {
    const x = xCanto(lance.canto?.cobrador);
    destino = lance.tipo === 'FORA' ? P(x + (x === 0.5 ? 0.09 : (x - 0.5) * 1.8), -0.012) : P(x, lance.tipo === 'DEFESA' ? 0.02 : -0.012);
  } else if (lance.tipo === 'GOL') destino = P(0.5 + (sorte < 0.5 ? -1 : 1) * (0.05 + sorte * 0.04), -0.012);
  else if (lance.tipo === 'DEFESA') destino = P(0.5 + (sorte * 2 - 1) * 0.06, 0.03);
  else destino = P(0.5 + (sorte < 0.5 ? -1 : 1) * 0.13, -0.01);
  const linhaG = P(0.5, 0.025);
  const mergulho: Ponto =
    lance.bolaParada === 'PENALTI' ? P(xCanto(lance.canto?.goleiro), 0.03) : lance.tipo === 'DEFESA' ? destino : { x: lerp(linhaG.x, destino.x, 0.45), y: linhaG.y };

  // Quem não cobra nem defende espera em volta da área e volta devagar no fim.
  const ida = 0.05;
  const pronto = 0.22;
  const volta = 0.88;
  const ocupados = new Set([chave(C), chave(F), chave(G), ...(lance.barreira ?? []).map(chave)]);
  const espera = (lado2: Lado, i: number, k: number): Ponto =>
    lance.bolaParada === 'PENALTI' ? P(0.32 + ((k * 0.09) % 0.36), 0.25 + (k % 2) * 0.03) : P(0.5 + (k % 2 ? 1 : -1) * (0.1 + (k % 3) * 0.06), lado2 === atq ? 0.12 + (k % 2) * 0.04 : 0.1 + (k % 3) * 0.02);
  let k = 0;
  for (const l of ['mandante', 'visitante'] as const) {
    escalacoes[l].jogadores.forEach((j, i) => {
      const s = { lado: l, indice: i };
      if (ocupados.has(chave(s)) || j.posicao === 'GOL') return;
      // Os zagueiros de quem cobra e os atacantes de quem defende ficam no meio do caminho.
      if ((l === atq && j.posicao === 'ZAG') || (l === def && j.posicao === 'ATA')) return;
      const e = espera(l, i, k++);
      ator(s, [[0, null], [ida, null], [pronto, e], [volta - 0.06, e], [1, null]]);
    });
  }

  // O cobrador fica do lado da bola oposto ao gol: abaixo dela quando o gol atacado está no
  // alto da tela e acima quando está embaixo (P cresce para longe do gol: alvo - dir * prof).
  // Longe o bastante para o boneco não esconder a bola enquanto toma distância.
  const atras = { x: ponto.x - lado * 0.01, y: ponto.y - dir * 0.06 };
  const linhaDoChute = (p: Ponto) => ({ x: p.x, y: p.y - dir * 0.014 });
  if (lance.bolaParada === 'FALTA_CURTA') {
    // Toque curto para o lado e chute de longe.
    const chute = P(ponto.x - lado * 0.08, 0.3);
    ator(C, [[0, null], [0.18, atras], [0.42, atras], [0.48, linhaDoChute(ponto)], [0.62, null]]);
    ator(F, [[0, null], [0.2, P(chute.x, 0.36)], [0.5, P(chute.x, 0.34)], [0.6, chute], [R, chute], [0.92, P(chute.x, 0.28)], [1, null]]);
    bola.push({ de: 0, ate: 0.48, tipo: 'PARADA', ponto });
    bola.push({ de: 0.48, ate: 0.6, tipo: 'VOO', origem: { ponto }, destino: { ator: F }, altura: 0 });
    acao(C, 0.46, 0.5, 'PASSE');
    bola.push({ de: 0.6, ate: R, tipo: 'VOO', origem: { ator: F }, destino: { ponto: destino }, altura: lance.tipo === 'FORA' ? 0.6 : 0.25, chute: true });
    acao(F, 0.58, 0.63, 'CHUTE');
  } else {
    // Pênalti e chute direto: o cobrador ajeita a bola, toma distância e bate.
    ator(C, [[0, null], [0.2, atras], [0.52, atras], [0.6, linhaDoChute(ponto)], [R, linhaDoChute(ponto)], [0.9, linhaDoChute(ponto)], [1, null]]);
    bola.push({ de: 0, ate: 0.6, tipo: 'PARADA', ponto });
    const bloqueio = lance.tipo === 'BLOQUEIO' && lance.barreira?.length;
    if (bloqueio) {
      bola.push({ de: 0.6, ate: 0.68, tipo: 'VOO', origem: { ponto }, destino: { ator: lance.defensor }, altura: 0.15, chute: true });
      bola.push({ de: 0.68, ate: 0.9, tipo: 'VOO', origem: { ator: lance.defensor }, destino: { ponto: saida }, altura: 0.5 });
      bola.push({ de: 0.9, ate: 1, tipo: 'PARADA', ponto: saida });
    } else {
      bola.push({ de: 0.6, ate: R, tipo: 'VOO', origem: { ponto }, destino: { ponto: destino }, altura: lance.bolaParada === 'PENALTI' ? (lance.tipo === 'FORA' ? 0.3 : 0.05) : 0.55, chute: true });
    }
    acao(C, 0.58, 0.63, 'CHUTE');
    // Barreira: os defensores em fila entre a bola e o gol; pulam na hora do chute.
    (lance.barreira ?? []).forEach((b, i, todos) => {
      const meio = (todos.length - 1) / 2;
      // Do lado do gol: o gol atacado fica no sentido `dir` a partir da bola.
      const lugar = { x: lerp(ponto.x, 0.5, 0.35) + (i - meio) * 0.03, y: ponto.y + dir * 0.075 };
      ator(b, [[0, null], [ida, null], [pronto, lugar], [0.7, lugar], [volta, lugar], [1, null]]);
      acao(b, 0.6, 0.66, 'CABECEIO');
    });
    if (bloqueio) return fechar();
  }

  // Goleiro: no pênalti espera parado na linha e pula para o canto dele na batida.
  ator(G, [[0, null], [pronto, linhaG], [0.6, linhaG], [R, mergulho], [0.9, lance.tipo === 'DEFESA' ? P(0.5, 0.06) : mergulho], [1, null]]);
  if (lance.tipo !== 'FORA' || lance.bolaParada === 'PENALTI') acao(G, 0.62, R + 0.06, 'MERGULHO');
  if (lance.tipo === 'GOL') {
    bola.push({ de: R, ate: 0.9, tipo: 'PARADA', ponto: destino });
    bola.push(cont.golFicaNaRede ? { de: 0.9, ate: 1, tipo: 'PARADA', ponto: destino } : { de: 0.9, ate: 1, tipo: 'VOO', origem: { ponto: destino }, destino: { ponto: MEIO }, altura: 0.3 });
    acao(F, R + 0.01, 0.97, 'COMEMORANDO');
  } else if (lance.tipo === 'DEFESA' && cont.escanteio) {
    bola.push({ de: R, ate: 0.9, tipo: 'VOO', origem: { ponto: destino }, destino: { ponto: cont.escanteio }, altura: 0.35 });
    bola.push({ de: 0.9, ate: 1, tipo: 'PARADA', ponto: cont.escanteio });
  } else if (lance.tipo === 'DEFESA') {
    bola.push({ de: R, ate: 0.9, tipo: 'POSSE', ator: G });
    bola.push({ de: 0.9, ate: 1, tipo: 'VOO', origem: { ator: G }, destino: { ponto: saida }, altura: 0.6 });
    acao(G, 0.88, 0.92, 'PASSE');
  } else {
    bola.push({ de: R, ate: 0.86, tipo: 'PARADA', ponto: destino });
    bola.push({ de: 0.86, ate: 0.9, tipo: 'VOO', origem: { ponto: destino }, destino: { ator: G }, altura: 0 });
    bola.push({ de: 0.9, ate: 1, tipo: 'VOO', origem: { ator: G }, destino: { ponto: saida }, altura: 0.6 });
    acao(G, 0.88, 0.92, 'PASSE');
  }
  return fechar();

  function fechar(): Plano {
    const estilo: EstiloJogada = lance.bolaParada === 'PENALTI' ? 'PENALTI' : lance.bolaParada === 'FALTA_DIRETA' ? 'FALTA_DIRETA' : 'FALTA_CURTA';
    return {
      estilo,
      atores: [...atores].map(([kk, quadros]) => {
        const [l, i] = kk.split(':');
        return { slot: { lado: l as Lado, indice: Number(i) }, quadros };
      }),
      bola,
      acoes,
    };
  }
}

/**
 * T3 (ADR-0094): Rebote afastado. A bola sobrou na área, o atacante corre para ela, mas o
 * zagueiro chega primeiro e dá o chutão.
 */
function planoReboteAfastado(lance: Lance, sobra: Ponto, saida: Ponto): Plano {
  const F = lance.finalizador!;
  const Z = lance.defensor;
  const dir = sentido(lance.ataque);
  const quase: Ponto = { x: sobra.x + 0.03, y: sobra.y - dir * 0.03 };
  return {
    estilo: 'REBOTE',
    atores: [
      { slot: F, quadros: [[0, null], [0.3, null], [F_RESOLUCAO_DESARME, quase], [0.75, quase], [1, null]] },
      { slot: Z, quadros: [[0, null], [0.2, null], [F_RESOLUCAO_DESARME - 0.04, sobra], [0.75, sobra], [1, null]] },
    ],
    bola: [
      { de: 0, ate: F_RESOLUCAO_DESARME - 0.04, tipo: 'PARADA', ponto: sobra },
      { de: F_RESOLUCAO_DESARME - 0.04, ate: F_RESOLUCAO_DESARME + 0.02, tipo: 'POSSE', ator: Z },
      { de: F_RESOLUCAO_DESARME + 0.02, ate: 0.95, tipo: 'VOO', origem: { ator: Z }, destino: { ponto: saida }, altura: 0.6 },
      { de: 0.95, ate: 1, tipo: 'PARADA', ponto: saida },
    ],
    acoes: [
      { slot: Z, de: F_RESOLUCAO_DESARME - 0.08, ate: F_RESOLUCAO_DESARME, acao: 'CARRINHO' },
      { slot: Z, de: F_RESOLUCAO_DESARME + 0.01, ate: F_RESOLUCAO_DESARME + 0.04, acao: 'PASSE' },
    ],
  };
}
