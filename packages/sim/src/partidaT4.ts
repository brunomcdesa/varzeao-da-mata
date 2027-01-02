/**
 * Simulação com onze em campo (T4, ADR-0160). Caminho próprio, ao lado do de 7 em campo (que
 * continua igual até a T3). Três rotas de ataque: Meio (criador × volante, finalizador ×
 * zagueiro, chute × goleiro), Lado (corrida na Velocidade, cruzamento ou corte) e Lançamento
 * (Passe difícil e corrida do atacante). Já nasce Partida longa (ADR-0161): Ao Vivo de 8 min.
 */
import {
  HABILIDADE_MAX,
  HABILIDADE_MIN,
  HABILIDADES_T4,
  LIMITE_DELTA_HABILIDADE,
  LIMITE_DELTA_HABILIDADE_CLASSICO,
  MULTIPLICADOR_CLASSICO,
  COBERTURA_DA_VAGA_T4,
  JANELAS_DE_TROCA_T4,
  TROCAS_T4,
  ehClassico,
  ovrExatoT4,
  posicoesDaFormacaoT4,
  chaveDaVariacaoT5,
  lugaresDoOnzeT4,
  X_DA_BORDA_T4,
  variacoesDaFormacaoT5,
  JOGADA_DA_FORMACAO_T5,
  type JogadaT5,
  type FormacaoT4,
  type HabilidadeT4,
  type HabilidadesT4,
  type PosicaoT4,
  type Postura,
  type Pressao,
} from '@liga/shared';
import { duelo as dueloDe } from './duelo.js';
import { fatorDeGanho } from './evolucao.js';
import { EXPECTATIVA_DA_VARIACAO_T5 } from './expectativaDasVariacoes.js';
import { PARAMETROS, PARAMETROS_T2, PARAMETROS_T3, PRORROGACAO, VERSAO_SIM_T4, VERSAO_SIM_T5, VERSAO_SIM_T6 } from './parametros.js';
import { ACOES_ONZE, ESPECIALIZACAO_ONZE, EXPECTATIVA_DA_FORMACAO, AJUSTE_DA_EXPECTATIVA_T5, AJUSTE_DO_GANHO_T5, EXPECTATIVA_DA_FORMACAO_T5, EXPECTATIVA_ONZE, PARAMETROS_ONZE as P, PARAMETROS_PASSOS as PP, PESOS_NOTA_ONZE, type AcaoOnze } from './parametrosOnze.js';
import { chanceDeDriblar, chanceDeFora, chanceDePenalti } from './partida.js';
import { criarRng, type Rng } from './rng.js';
import type { Cobranca, Lado, SlotRef } from './tipos.js';
import type { DesempenhoT4, EntradaPartidaT4, JogadorT4, LanceT4, PassoT5, ResultadoPartidaT4, RotaT4, SubstituicaoT4 } from './tiposT4.js';

const LADOS: readonly Lado[] = ['mandante', 'visitante'];

/** Duelo com onze em campo: a Habilidade pesa mais que no motor de 7 (ADR-0200). */
const duelo = (rng: Rng, ataque: number, defesa: number, base: number) => dueloDe(rng, ataque, defesa, base, P.forcaHabilidade);
const outro = (l: Lado): Lado => (l === 'mandante' ? 'visitante' : 'mandante');
const limitar = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const umaCasa = (x: number) => Math.round(x * 10) / 10;

interface Conta {
  gols: number;
  assistencias: number;
  desarmes: number;
  defesas: number;
  golsSofridos: number;
  bloqueios: number;
  dribles: number;
  corridas: number;
  cruzamentos: number;
  possesGanhas: number;
  faltas: number;
  amarelos: number;
  expulso: boolean;
  /** Pênaltis perdidos com a bola rolando (a disputa no fim não conta, ADR-0189). */
  penaltisPerdidos: number;
  lances: number;
  /** T5 (ADR-0214): dos desarmes e dribles, quantos foram na construção (valem menos na Nota). */
  cortesNoMeio?: number;
  driblesNoMeio?: number;
}
const contaZerada = (): Conta => ({ gols: 0, assistencias: 0, desarmes: 0, defesas: 0, golsSofridos: 0, bloqueios: 0, dribles: 0, corridas: 0, cruzamentos: 0, possesGanhas: 0, faltas: 0, amarelos: 0, expulso: false, penaltisPerdidos: 0, lances: 0, cortesNoMeio: 0, driblesNoMeio: 0 });
const pontosZerados = (): Record<HabilidadeT4, number> => Object.fromEntries(HABILIDADES_T4.map((h) => [h, 0])) as Record<HabilidadeT4, number>;

/**
 * Nota da Partida na T4: base + ações − expectativa da Posição pelo OVR e pela Formação do Time
 * (ADR-0189), vezes a fração jogada.
 */
export function notaOnze(posicao: PosicaoT4, ovr: number, c: Conta, resultado: 'vitoria' | 'empate' | 'derrota', fracao = 1, formacao?: FormacaoT4, t5 = false, passos = false, variacao?: string): number {
  const N = PESOS_NOTA_ONZE;
  const defensiva = posicao === 'ZAG' || posicao === 'LAT' || posicao === 'VOL';
  const daZaga = posicao === 'ZAG' ? N.acaoDoZagueiro : 1;
  const contribuicao =
    c.gols * N.gol +
    Math.max(0, c.gols - 2) * N.golDoTerceiroEmDiante +
    c.assistencias * N.assistencia +
    (c.desarmes - (c.cortesNoMeio ?? 0) * (1 - PP.pesoDoCorteNoMeio)) * N.desarme * (defensiva ? P.pesoDoDesarme : 1) * daZaga +
    c.defesas * N.defesa +
    c.bloqueios * N.bloqueio * daZaga +
    (c.dribles - (c.driblesNoMeio ?? 0) * (1 - PP.pesoDoCorteNoMeio)) * N.drible +
    c.corridas * N.corrida +
    c.cruzamentos * N.cruzamento +
    (c.possesGanhas * N.posse) / (passos ? PP.fatorLances : 1) +
    (c.expulso ? N.vermelho : c.amarelos * N.amarelo) +
    c.penaltisPerdidos * N.penaltiPerdido +
    c.golsSofridos * (posicao === 'GOL' ? N.golSofridoGoleiro : posicao === 'ZAG' || posicao === 'LAT' ? N.golSofridoDefesa : 0) +
    (resultado === 'vitoria' ? N.vitoria : resultado === 'derrota' ? N.derrota : 0);
  const e = EXPECTATIVA_ONZE[posicao];
  const daVariacao = variacao ? EXPECTATIVA_DA_VARIACAO_T5[variacao]?.[posicao] : undefined;
  const daFormacao = daVariacao ?? (formacao ? ((t5 ? EXPECTATIVA_DA_FORMACAO_T5 : EXPECTATIVA_DA_FORMACAO)[formacao]?.[posicao] ?? 0) + (passos ? (AJUSTE_DA_EXPECTATIVA_T5[formacao]?.[posicao] ?? 0) : 0) : 0);
  const esperado = (e.intercepto + e.inclinacao * (ovr - 65) + daFormacao) * fracao;
  return umaCasa(limitar(N.base + contribuicao - esperado, 0, 10));
}

/** Rotas de ataque pela Formação e pela Postura (ADR-0160). */
export function chancesDasRotas(temPontas: boolean, losango: boolean, tresZagueiros352: boolean, postura: keyof typeof P.rotaPostura): Record<RotaT4, number> {
  const r = { ...P.rotas } as Record<RotaT4, number>;
  if (temPontas) (r.LADO += P.rotaComPontas), (r.MEIO -= P.rotaComPontas);
  if (losango) (r.MEIO += P.rotaNoLosango), (r.LADO -= P.rotaNoLosango);
  if (tresZagueiros352) (r.LANCAMENTO += P.rotaNo352), (r.MEIO -= P.rotaNo352);
  const pp = P.rotaPostura[postura];
  r.LADO += pp.LADO;
  r.LANCAMENTO += pp.LANCAMENTO;
  r.MEIO -= pp.LADO + pp.LANCAMENTO;
  return r;
}

/** As Posições dos 11 lugares: as da Formação ou, na T5, as da variação que a Escalação trouxe (ADR-0243). */
function vagasDoOnze(entrada: EntradaPartidaT4, lado: Lado): PosicaoT4[] {
  const daFormacao = posicoesDaFormacaoT4(entrada.formacao[lado]);
  const escaladas = entrada[lado].jogadores.map((j) => j.posicao);
  if (!entrada.regrasT5 || !variacoesDaFormacaoT5(entrada.formacao[lado]).some((v) => v.join() === escaladas.join())) return daFormacao;
  return escaladas;
}

/** Ritmo da Partida com onze em campo (ADR-0193): o sorteio e o jeito dos dois Times. */
export function ritmoDoOnze(seed: number, postura: Record<Lado, Postura>, formacao: Record<Lado, FormacaoT4>, classico: boolean): number {
  const r = criarRng(((seed >>> 0) ^ 0x2545f491) >>> 0);
  const sorteio = P.ritmoDe + Math.round(((r.next() + r.next()) / 2) * (P.ritmoAte - P.ritmoDe));
  const jeito = LADOS.reduce((s, l) => s + P.ritmoDaPostura[postura[l]] + P.ritmoDaFormacao[formacao[l]], 0);
  return limitar(sorteio + jeito + (classico ? P.ritmoNoClassico : 0), P.ritmoMinimo, P.ritmoMaximo);
}

/**
 * T6 (ADR-0210): a Postura que o Técnico pede na parada, pelo placar. Perdendo, solta o Time um
 * degrau; ganhando por 2 ou mais, segura um degrau; senão, fica a do Corte.
 */
export function posturaPeloPlacar(doCorte: Postura, saldo: number): Postura {
  const degraus: Postura[] = ['DEFENSIVA', 'EQUILIBRADA', 'OFENSIVA'];
  const passo = saldo < 0 ? 1 : saldo >= 2 ? -1 : 0;
  return degraus[limitar(degraus.indexOf(doCorte) + passo, 0, 2)]!;
}

export function simularPartidaT4(entrada: EntradaPartidaT4): ResultadoPartidaT4 {
  const rng = criarRng(entrada.seed >>> 0);
  const rngBP = criarRng(((entrada.seed >>> 0) ^ 0x5bd1e995) >>> 0);
  const rngRebote = criarRng(((entrada.seed >>> 0) ^ 0x3c6ef372) >>> 0);
  const rngTroca = criarRng(((entrada.seed >>> 0) ^ 0x2c1b3c6d) >>> 0);
  const times = { mandante: entrada.mandante.time, visitante: entrada.visitante.time };
  const classico = ehClassico(times.mandante, times.visitante) && !entrada.amistoso;
  const juiz = entrada.juiz;
  const fatorFalta = PARAMETROS_T3.juizFalta[juiz];
  const fatorCartao = PARAMETROS_T3.juizCartao[juiz];
  const esc = { mandante: entrada.mandante, visitante: entrada.visitante };
  const elenco: Record<Lado, JogadorT4[]> = { mandante: [...esc.mandante.jogadores, ...(esc.mandante.banco ?? [])], visitante: [...esc.visitante.jogadores, ...(esc.visitante.banco ?? [])] };
  const vagas: Record<Lado, PosicaoT4[]> = { mandante: vagasDoOnze(entrada, 'mandante'), visitante: vagasDoOnze(entrada, 'visitante') };
  for (const lado of LADOS) {
    if (esc[lado].jogadores.length !== 11) throw new Error(`Escalação da T4 com ${esc[lado].jogadores.length} titulares (${lado})`);
  }
  // Vaga flexível (ADR-0243): a Nota esperada e o flanco de cada lugar são os da variação.
  const variou = (lado: Lado) => vagas[lado].join() !== posicoesDaFormacaoT4(entrada.formacao[lado]).join();
  const variacao: Record<Lado, string | undefined> = {
    mandante: variou('mandante') ? chaveDaVariacaoT5(entrada.formacao.mandante, vagas.mandante) : undefined,
    visitante: variou('visitante') ? chaveDaVariacaoT5(entrada.formacao.visitante, vagas.visitante) : undefined,
  };
  /** Quem está na beirada do campo em cada flanco, na variação: o meia aberto ou de ala leva a bola quando não há ponta nem lateral ali. */
  const alturaNaVariacao: Record<Lado, number[]> = { mandante: [], visitante: [] };
  const naBeirada: Record<Lado, Set<number>> = { mandante: new Set(), visitante: new Set() };
  const naVariacao: Record<Lado, ('ESQUERDA' | 'DIREITA')[] | null> = { mandante: null, visitante: null };
  for (const lado of LADOS) {
    if (!variacao[lado]) continue;
    const lugares = lugaresDoOnzeT4(vagas[lado], entrada.formacao[lado])!;
    naVariacao[lado] = lugares.map((v) => (v && v.x > 0.5 ? 'DIREITA' : 'ESQUERDA'));
    alturaNaVariacao[lado] = lugares.map((v) => v?.y ?? 1);
    lugares.forEach((v, i) => v && X_DA_BORDA_T4.some((x) => x === v.x) && naBeirada[lado].add(i));
  }
  // Quem ocupa cada lugar (vaga da Formação): índice no elenco; muda nas trocas.
  const ocupante: Record<Lado, number[]> = { mandante: vagas.mandante.map((_, i) => i), visitante: vagas.visitante.map((_, i) => i) };
  const conta: Record<Lado, Conta[]> = { mandante: elenco.mandante.map(contaZerada), visitante: elenco.visitante.map(contaZerada) };
  const pontos: Record<Lado, Record<HabilidadeT4, number>[]> = { mandante: elenco.mandante.map(pontosZerados), visitante: elenco.visitante.map(pontosZerados) };
  const entrouNoLance: Record<Lado, Map<number, number>> = { mandante: new Map(), visitante: new Map() };
  const saiuNoLance: Record<Lado, Map<number, number>> = { mandante: new Map(), visitante: new Map() };
  const expulsoDoLugar: Record<Lado, Set<number>> = { mandante: new Set(), visitante: new Set() };

  const quem = (s: SlotRef) => ocupante[s.lado][s.indice]!;
  const jog = (s: SlotRef) => elenco[s.lado][quem(s)]!;
  const c = (s: SlotRef) => conta[s.lado][quem(s)]!;
  const hab = (s: SlotRef, h: HabilidadeT4) => jog(s).habilidades[h];
  const mod = (s: SlotRef | undefined, k: string) => (s ? (ESPECIALIZACAO_ONZE[jog(s).especializacao ?? '']?.[k] ?? 0) : 0);
  const acao = (s: SlotRef, a: AcaoOnze) => {
    const x = ACOES_ONZE[a];
    pontos[s.lado][quem(s)]![x.hab as HabilidadeT4] += x.valor;
  };
  const emCampo = (lado: Lado): SlotRef[] => vagas[lado].flatMap((_, i) => (expulsoDoLugar[lado].has(i) ? [] : [{ lado, indice: i }]));
  const daPos = (lado: Lado, ...ps: PosicaoT4[]): SlotRef[] => {
    for (const p of ps) {
      const l = emCampo(lado).filter((s) => vagas[lado][s.indice] === p);
      if (l.length) return l;
    }
    return [];
  };
  const linha = (lado: Lado) => emCampo(lado).filter((s) => vagas[lado][s.indice] !== 'GOL');
  const goleiro = (lado: Lado): SlotRef => daPos(lado, 'GOL')[0] ?? linha(lado)[0]!;
  const um = (r: Rng, l: SlotRef[], fallback: () => SlotRef[]): SlotRef => {
    const lista = l.length ? l : fallback();
    if (!lista.length) throw new Error('Time sem ninguém em campo');
    return r.pick(lista);
  };
  /** O lateral (ou ponta) de um flanco: o primeiro da Posição é o da esquerda, o segundo o da direita. */
  const doFlanco = (lado: Lado, pos: PosicaoT4, flanco: 'ESQUERDA' | 'DIREITA', frente = false): SlotRef | undefined => {
    // Com variação pode não haver ninguém da Posição nesse flanco (um lateral de um lado, um ponta do outro).
    const lados = naVariacao[lado];
    // Dois laterais no mesmo flanco (4-4-1-1 com lateral aberto): ataca o da frente, marca o de trás.
    const y = alturaNaVariacao[lado];
    if (lados) return daPos(lado, pos).filter((s) => lados[s.indice] === flanco).sort((a, b) => (y[a.indice]! - y[b.indice]!) * (frente ? 1 : -1))[0];
    const todos = vagas[lado].map((p, i) => ({ p, i })).filter((x) => x.p === pos);
    const alvo = todos[flanco === 'ESQUERDA' ? 0 : 1] ?? todos[0];
    if (!alvo || expulsoDoLugar[lado].has(alvo.i)) return daPos(lado, pos)[0];
    return { lado, indice: alvo.i };
  };
  const espelho = (f: 'ESQUERDA' | 'DIREITA') => (f === 'ESQUERDA' ? 'DIREITA' : 'ESQUERDA');
  const escolherPeso = (r: Rng, pesos: [SlotRef[], number][]): SlotRef | undefined => {
    const validos = pesos.filter(([l, p]) => l.length && p > 0);
    const total = validos.reduce((s, [, p]) => s + p, 0);
    let x = r.next() * total;
    for (const [l, p] of validos) {
      if ((x -= p) <= 0) return r.pick(l);
    }
    return validos.at(-1)?.[0][0];
  };

  // A Postura de agora: a do Corte e, na T6, a que o placar pede em cada parada (ADR-0210).
  let postura = entrada.postura;
  /** Último minuto do tempo em andamento: a bola parada não passa dele. */
  let fimDoTempo = 90;
  const pressaoDoTime: Record<Lado, Pressao> = { mandante: entrada.pressao?.mandante ?? 'NORMAL', visitante: entrada.pressao?.visitante ?? 'NORMAL' };
  // Posturas iguais já aparecem no Ritmo: aqui somam menos, para dois Ofensivos não virarem chuva de gols (ADR-0193).
  const ataqueP = (lado: Lado) =>
    postura.mandante === postura.visitante ? P.posturaIgual[postura[lado]] : P.posturaAtaque[postura[lado]] + P.posturaDefesa[postura[outro(lado)]];
  const gols: Record<Lado, number> = { mandante: 0, visitante: 0 };
  const golsEmOrdem: { lado: Lado; autor: SlotRef; jogadorId: string | null }[] = [];
  const lances: LanceT4[] = [];
  let pressionando: ReadonlySet<Lado> = new Set();
  const quemPressiona = (minuto: number): ReadonlySet<Lado> => {
    if (minuto <= (minuto > 90 ? PRORROGACAO.pressaoDesde : PARAMETROS_T3.pressaoDesde)) return new Set();
    const s = new Set<Lado>();
    for (const lado of LADOS) {
      const deficit = gols[outro(lado)] - gols[lado];
      if ((deficit >= 1 && deficit <= PARAMETROS_T3.pressaoDeficitMaximo) || (deficit === 0 && entrada.fase === 'MATA_MATA')) s.add(lado);
    }
    return s;
  };
  const pressao = (lado: Lado) => (pressionando.has(lado) && !pressionando.has(outro(lado)) ? PARAMETROS_T3.pressaoAtaque : 0);
  /** Bônus tático (ADR-0158): o lado com Técnico que decidiu a Postura e escolheu a que vence a do rival. */
  const vantagemTatica = (lado: Lado): number =>
    // Sempre pelas Posturas do Corte: a mudança pelo placar é automática e não dá nem tira o Bônus.
    entrada.tecnicoDecidiu?.[lado] && PARAMETROS_T3.posturaVence[entrada.postura[lado]] === entrada.postura[outro(lado)] ? PARAMETROS_T3.bonusTatico : 0;
  /** Jogada em passos (T5, ADR-0214): bônus da construção do lance em andamento (só de quem ataca nele). */
  let bonusDaConstrucao: { lado: Lado; valor: number } | null = null;
  /**
   * Construção (T5): a Postura de quem ataca (`posturaNaConstrucao`) no lugar da exposição do rival,
   * que já pesa nos Duelos da rota.
   */
  const ajDaConstrucao = (ataque: Lado) =>
    PP.posturaNaConstrucao[postura[ataque]] + pressao(ataque) + vantagemTatica(ataque) - vantagemTatica(outro(ataque));
  const aj = (ataque: Lado) =>
    ataqueP(ataque) + pressao(ataque) + vantagemTatica(ataque) - vantagemTatica(outro(ataque)) + (bonusDaConstrucao?.lado === ataque ? bonusDaConstrucao.valor : 0);

  // ── Faltas e cartões ──────────────────────────────────────────────────────────────────
  const cartaoPara = (autor: SlotRef, noPenalti: boolean): { cartao?: 'AMARELO' | 'VERMELHO'; segundoAmarelo?: boolean } => {
    const k = c(autor);
    k.faltas++;
    if (noPenalti && rngBP.chance(P.chanceVermelhoNoPenalti * fatorCartao)) {
      k.expulso = true;
      expulsoDoLugar[autor.lado].add(autor.indice);
      return { cartao: 'VERMELHO' };
    }
    if (rngBP.chance((noPenalti ? P.chanceAmareloNoPenalti : P.chanceAmarelo) * fatorCartao)) {
      k.amarelos++;
      if (k.amarelos >= 2) {
        k.expulso = true;
        expulsoDoLugar[autor.lado].add(autor.indice);
        return { cartao: 'VERMELHO', segundoAmarelo: true };
      }
      return { cartao: 'AMARELO' };
    }
    return {};
  };

  /** Passos da construção ainda não presos a um lance: vão no primeiro lance fechado depois deles. */
  let passosPendentes: PassoT5[] | null = null;
  // Jogadas da T5 (ADR-0212): qualquer Formação faz qualquer uma, mas a da própria Formação sai
  // bem mais (as outras, numa fração dela). Fora da T5, `entra` não sorteia nada: a T4 joga igual.
  const t5 = entrada.regrasT5 === true;
  const jogadaDe = (lado: Lado): JogadaT5 | null => (t5 ? JOGADA_DA_FORMACAO_T5[entrada.formacao[lado]] : null);
  const chanceDa = (lado: Lado, j: JogadaT5, propria: number) => (jogadaDe(lado) === j ? propria : propria * P.jogadaForaDaFormacao);
  const entra = (lado: Lado, j: JogadaT5): boolean => t5 && rng.chance(chanceDa(lado, j, P.jogadas[j].chance));
  const bonusDa = (j: JogadaT5, vale: boolean) => (vale ? P.jogadas[j].bonus : 0);
  let jogadaDoLance: LanceT4['jogada'] | null = null;
  const marcar = (lado: Lado, tipo: JogadaT5) => {
    jogadaDoLance ??= { tipo, lado };
  };
  const fechar = (l: LanceT4) => {
    if (passosPendentes) {
      l.passos = passosPendentes;
      passosPendentes = null;
    }
    lances.push(jogadaDoLance && !l.jogada ? { ...l, jogada: jogadaDoLance } : l);
    jogadaDoLance = null;
  };
  let recuperou: Lado | null = null;
  /** T5: a bola foi roubada na construção (o contra-ataque sai menos: a defesa ainda está montada). */
  let recuperouNoMeio = false;
  const defendeu = (lado: Lado, noMeio = false) => {
    recuperou = lado;
    recuperouNoMeio = noMeio;
  };

  /** Chute contra o goleiro. Devolve o tipo do lance. */
  const chutarNoGol = (base: Omit<LanceT4, 'tipo' | 'defensor'>, finalizador: SlotRef, chance: number, assistente: SlotRef | null, cruzamento: boolean): void => {
    const ataque = finalizador.lado;
    const defesa = outro(ataque);
    const g = goleiro(defesa);
    c(finalizador).lances++;
    // Rebote (ADR-0225): só com a bola rolando, e um Rebote não solta outro.
    const podeSoltar = t5 && !base.bolaParada && !base.rebote;
    if (!duelo(rng, hab(finalizador, 'FIN'), hab(g, 'GOL'), chance - (podeSoltar ? P.rebote.desconto : 0) + aj(ataque) + mod(finalizador, 'finalizacao'))) {
      acao(finalizador, 'chuteDefendido');
      acao(g, 'defesa');
      c(g).defesas++;
      fechar({ ...base, tipo: 'DEFESA', defensor: g });
      defendeu(defesa);
      if (podeSoltar && rngRebote.chance(P.rebote.chance)) rebote(base.minuto, finalizador);
      else talvezEscanteio(base.minuto, ataque);
      return;
    }
    if (rng.chance(chanceDeFora(hab(finalizador, 'FIN')))) {
      acao(finalizador, 'chuteFora');
      fechar({ ...base, tipo: 'FORA', defensor: g, ...(rngBP.chance(PARAMETROS_T3.chanceTrave) ? { trave: true as const } : {}) });
      defendeu(defesa);
      return;
    }
    gols[ataque]++;
    c(finalizador).gols++;
    acao(finalizador, 'gol');
    if (assistente) {
      c(assistente).assistencias++;
      acao(assistente, cruzamento ? 'assistenciaDeCruzamento' : 'assistencia');
    }
    acao(g, 'golSofridoGoleiro');
    c(g).golsSofridos++;
    for (const z of daPos(defesa, 'ZAG')) {
      acao(z, 'golSofridoZagueiro');
      c(z).golsSofridos++;
    }
    for (const z of daPos(defesa, 'LAT')) c(z).golsSofridos++;
    golsEmOrdem.push({ lado: ataque, autor: finalizador, jogadorId: jog(finalizador).jogadorId });
    fechar({ ...base, tipo: 'GOL', defensor: g });
    recuperou = null;
  };

  /**
   * Rebote (ADR-0225, como na T3): o goleiro soltou a bola. Um atacante (Finalização) disputa a sobra
   * com um zagueiro (Defesa); se ganha, chuta de novo, sem assistência; se perde, a zaga afasta.
   */
  function rebote(minuto: number, chutou: SlotRef): void {
    const ataque = chutou.lado;
    const defesa = outro(ataque);
    const W = P.rebote.quemChega;
    const atacante =
      escolherPeso(rngRebote, [
        [daPos(ataque, 'ATA'), W.ATA],
        [daPos(ataque, 'PON'), W.PON],
        [daPos(ataque, 'MEI'), W.MEI],
      ]) ?? um(rngRebote, linha(ataque), () => linha(ataque));
    const z = um(rngRebote, daPos(defesa, 'ZAG', 'LAT', 'VOL'), () => linha(defesa));
    const base = { numero: lances.length + 1, minuto, ataque, criador: chutou, finalizador: atacante, marcador: z, rebote: true as const };
    if (!duelo(rngRebote, hab(atacante, 'FIN'), hab(z, 'DEF'), P.rebote.disputa)) {
      acao(z, 'desarme');
      c(z).desarmes++;
      fechar({ ...base, tipo: 'DESARME', defensor: z });
      defendeu(defesa);
      return;
    }
    chutarNoGol(base, atacante, P.rebote.chute + mod(goleiro(defesa), 'contraChuteApertado'), null, false);
  }

  /** Escanteio (depois de defesa ou bloqueio): cobrador com o melhor Cruzamento, cabeceio. */
  function talvezEscanteio(minuto: number, ataque: Lado): void {
    if (!rngBP.chance(P.chanceEscanteio)) return;
    const defesa = outro(ataque);
    const min = Math.min(fimDoTempo, minuto + 1);
    const cobradores = linha(ataque).filter((s) => ['PON', 'LAT', 'MEI'].includes(vagas[ataque][s.indice]!));
    const cobrador = [...(cobradores.length ? cobradores : linha(ataque))].sort((a, b) => hab(b, 'CRU') - hab(a, 'CRU'))[0]!;
    const z = um(rngBP, daPos(defesa, 'ZAG', 'LAT', 'VOL'), () => linha(defesa));
    // Quem vai cabecear (o desenho mostra ele na área mesmo quando o zagueiro afasta).
    const zagueiroSobe = rngBP.chance(P.chanceZagueiroCabeceia);
    const cab = zagueiroSobe ? um(rngBP, daPos(ataque, 'ZAG'), () => linha(ataque)) : um(rngBP, daPos(ataque, 'ATA', 'PON', 'MEI'), () => linha(ataque));
    const base = { numero: lances.length + 1, minuto: min, ataque, criador: cobrador, finalizador: cab, marcador: z, bolaParada: 'ESCANTEIO' as const };
    if (!duelo(rngBP, hab(cobrador, 'CRU'), hab(z, 'DEF'), P.baseCruzamentoEscanteio)) {
      acao(z, 'desarme');
      c(z).desarmes++;
      fechar({ ...base, tipo: 'DESARME', defensor: z });
      defendeu(defesa);
      return;
    }
    chutarNoGol(base, cab, P.baseCabeceioEscanteio, cobrador, true);
  }

  /** Falta: lance FALTA e a cobrança logo em seguida. */
  const falta = (minuto: number, ataque: Lado, criador: SlotRef, autor: SlotRef, local: 'AREA' | 'ENTRADA' | 'LONGE', vitima: SlotRef): void => {
    const defesa = outro(ataque);
    const cartao = cartaoPara(autor, local === 'AREA');
    fechar({ numero: lances.length + 1, minuto, ataque, criador, tipo: 'FALTA', defensor: autor, falta: { autor, local, ...cartao } });
    const g = goleiro(defesa);
    if (local === 'AREA') {
      const batedor = [...linha(ataque)].sort((a, b) => hab(b, 'FIN') - hab(a, 'FIN'))[0] ?? vitima;
      const base = { numero: lances.length + 1, minuto, ataque, criador: batedor, finalizador: batedor, bolaParada: 'PENALTI' as const };
      if (rngBP.chance(chanceDePenalti(hab(batedor, 'FIN'), hab(g, 'GOL')) + mod(g, 'contraPenalti'))) {
        gols[ataque]++;
        c(batedor).gols++;
        acao(batedor, 'penaltiConvertido');
        c(g).golsSofridos++;
        golsEmOrdem.push({ lado: ataque, autor: batedor, jogadorId: jog(batedor).jogadorId });
        fechar({ ...base, tipo: 'GOL', defensor: g });
      } else {
        acao(batedor, 'penaltiPerdido');
        c(batedor).penaltisPerdidos++;
        const pegou = rngBP.chance(PARAMETROS.penaltiDefendido);
        if (pegou) (acao(g, 'penaltiPego'), c(g).defesas++);
        fechar({ ...base, tipo: pegou ? 'DEFESA' : 'FORA', defensor: g });
        defendeu(defesa);
      }
      return;
    }
    if (local === 'ENTRADA') {
      const batedor = [...linha(ataque)].sort((a, b) => hab(b, 'FIN') - hab(a, 'FIN'))[0] ?? vitima;
      chutarNoGol({ numero: lances.length + 1, minuto, ataque, criador: batedor, finalizador: batedor, bolaParada: 'FALTA_DIRETA' }, batedor, P.baseFaltaDireta, null, false);
      return;
    }
    // Longe: cruzamento na área, como o escanteio.
    const cobrador = [...linha(ataque)].sort((a, b) => hab(b, 'CRU') - hab(a, 'CRU'))[0]!;
    const z = um(rngBP, daPos(defesa, 'ZAG'), () => linha(defesa));
    const cab = um(rngBP, daPos(ataque, 'ATA', 'ZAG'), () => linha(ataque));
    const base = { numero: lances.length + 1, minuto, ataque, criador: cobrador, finalizador: cab, marcador: z, bolaParada: 'FALTA_CRUZADA' as const };
    if (!duelo(rngBP, hab(cobrador, 'CRU'), hab(z, 'DEF'), PARAMETROS_T2.baseCruzamentoFalta)) {
      acao(z, 'desarme');
      c(z).desarmes++;
      fechar({ ...base, tipo: 'DESARME', defensor: z });
      defendeu(defesa);
      return;
    }
    chutarNoGol(base, cab, PARAMETROS_T2.baseCabeceioFalta, cobrador, true);
  };

  /** Finalizador contra o zagueiro (drible ou chute marcado) e depois o goleiro, como até a T3. */
  const finalizarMarcado = (base: Omit<LanceT4, 'tipo' | 'defensor'>, criador: SlotRef, finalizador: SlotRef, semMarcador: boolean, extra = 0): void => {
    const ataque = finalizador.lado;
    const defesa = outro(ataque);
    if (semMarcador) {
      chutarNoGol({ ...base, finalizador }, finalizador, P.baseChuteLivre + mod(goleiro(defesa), 'contraChuteLivre'), criador, false);
      return;
    }
    const z = um(rng, daPos(defesa, 'ZAG'), () => daPos(defesa, 'LAT', 'VOL'));
    const pDrible = limitar(chanceDeDriblar(hab(finalizador, 'DRI'), hab(finalizador, 'FIN')) + mod(finalizador, 'escolhaDrible'), 0.05, 0.95);
    const drible = rng.chance(pDrible);
    const b = { ...base, finalizador, marcador: z, drible };
    if (drible) {
      if (!duelo(rng, hab(finalizador, 'DRI'), hab(z, 'DEF'), P.baseDrible + aj(ataque) + extra + mod(finalizador, 'drible') + mod(z, 'contraDrible'))) {
        acao(finalizador, 'desarmadoNoDrible');
        if (rng.chance(P.chanceFaltaNoDrible * fatorFalta)) {
          falta(base.minuto, ataque, criador, z, rng.chance(P.dribleNaArea) ? 'AREA' : 'ENTRADA', finalizador);
          return;
        }
        acao(z, 'desarme');
        c(z).desarmes++;
        fechar({ ...b, tipo: 'DESARME', defensor: z });
        defendeu(defesa);
        return;
      }
      acao(finalizador, 'driblou');
      acao(z, 'foiDriblado');
      c(finalizador).dribles++;
      chutarNoGol(b, finalizador, P.baseChuteLivre + mod(goleiro(defesa), 'contraChuteLivre'), criador, false);
      return;
    }
    if (!duelo(rng, hab(finalizador, 'FIN'), hab(z, 'DEF'), P.baseChuteMarcado + aj(ataque) + extra + mod(finalizador, 'chuteMarcado') + mod(z, 'contraChuteMarcado'))) {
      acao(finalizador, 'chuteBloqueado');
      acao(z, 'bloqueio');
      c(z).bloqueios++;
      fechar({ ...b, tipo: 'BLOQUEIO', defensor: z });
      defendeu(defesa);
      talvezEscanteio(base.minuto, ataque);
      return;
    }
    chutarNoGol(b, finalizador, P.baseChuteApertado + mod(goleiro(defesa), 'contraChuteApertado'), criador, false);
  };

  /** De que lado do campo joga um lateral ou ponta: o primeiro da Posição é o da esquerda. */
  const flancoDe = (s: SlotRef): 'ESQUERDA' | 'DIREITA' => {
    const lados = naVariacao[s.lado];
    if (lados) return lados[s.indice]!;
    const pos = vagas[s.lado][s.indice]!;
    const mesmos = vagas[s.lado].map((p, i) => ({ p, i })).filter((x) => x.p === pos);
    return mesmos.length > 1 && mesmos[1]!.i === s.indice ? 'DIREITA' : 'ESQUERDA';
  };

  /** T5: o rival mais perto de quem tem a bola, pela Posição dele. */
  const marcadorDe = (r: Rng, s: SlotRef): SlotRef => {
    const defesa = outro(s.lado);
    const pos = vagas[s.lado][s.indice]!;
    if (pos === 'LAT' || pos === 'PON') {
      const f = espelho(flancoDe(s));
      const m = (pos === 'LAT' ? doFlanco(defesa, 'PON', f) : undefined) ?? doFlanco(defesa, 'LAT', f);
      if (m) return m;
    }
    // Quem pressiona: o zagueiro e o volante, pelo atacante e pelo meia rival; o meia, pelo volante; o atacante, pelo zagueiro.
    const deQuem: Record<string, PosicaoT4[]> = { ZAG: ['ATA'], VOL: ['MEI', 'ATA'], MEI: ['VOL', 'MEI'], ATA: ['ZAG'] };
    const l = daPos(defesa, ...(deQuem[pos] ?? ['VOL', 'MEI']));
    return um(r, l.length ? l : daPos(defesa, 'VOL', 'MEI'), () => linha(defesa));
  };

  /**
   * Jogada em passos (T5, ADR-0214): de 0 a `maxPassos` escolhas de quem tem a bola, pelas
   * Habilidades dele e pela Postura. Devolve quem ficou com a bola e o progresso, ou null se a
   * bola foi perdida (o lance já foi fechado: desarme ou falta).
   */
  const construir = (minuto: number, ataque: Lado, inicial: SlotRef): { portador: SlotRef; progresso: number } | null => {
    const defesa = outro(ataque);
    const passos: PassoT5[] = [];
    let portador = inicial;
    let progresso = 0;
    const segue = (): { portador: SlotRef; progresso: number } => {
      if (passos.length) passosPendentes = passos;
      return { portador, progresso };
    };
    if (rng.chance(PP.vaiDireto)) return segue();
    for (let k = 0; k < PP.maxPassos; k++) {
      if (k > 0 && rng.chance(PP.paraDepoisDoPasso)) break;
      const pe = postura[ataque];
      const arrisca = PP.arriscaDaPosicao[vagas[ataque][portador.indice]!];
      const pesos: [PassoT5['tipo'], number][] = [
        ['TOQUE', PP.pesoToque * PP.posturaToque[pe] * (hab(portador, 'PAS') / 70)],
        ['CONDUCAO', PP.pesoConducao * arrisca * PP.posturaArrisca[pe] * (hab(portador, 'VEL') / 70)],
        ['DRIBLE', PP.pesoDrible * arrisca * PP.posturaArrisca[pe] * (hab(portador, 'DRI') / 70) * (1 + mod(portador, 'escolhaDrible'))],
      ];
      const total = pesos.reduce((a, [, w]) => a + Math.max(0, w), 0);
      let x = rng.next() * total;
      const tipo = pesos.find(([, w]) => (x -= Math.max(0, w)) <= 0)?.[0] ?? 'TOQUE';
      const marcador = marcadorDe(rng, portador);
      if (tipo === 'TOQUE') {
        const companheiros = linha(ataque).filter((s) => s.indice !== portador.indice);
        const porPos = new Map<PosicaoT4, SlotRef[]>();
        for (const s of companheiros) porPos.set(vagas[ataque][s.indice]!, [...(porPos.get(vagas[ataque][s.indice]!) ?? []), s]);
        const para = escolherPeso(rng, [...porPos].map(([pos, l]) => [l, PP.recebeToque[pos] ?? 0.5] as [SlotRef[], number])) ?? companheiros[0]!;
        const ok = duelo(rng, hab(portador, 'PAS'), hab(marcador, 'MAR'), PP.baseToque + ajDaConstrucao(ataque) + mod(portador, 'posse') + mod(marcador, 'contraPosse'));
        passos.push({ tipo, de: portador, para, marcador, ok });
        if (!ok) {
          acao(portador, 'toqueCortado');
          acao(marcador, 'interceptou');
          c(marcador).desarmes++;
          c(marcador).cortesNoMeio = (c(marcador).cortesNoMeio ?? 0) + 1;
          passosPendentes = passos;
          fechar({ numero: lances.length + 1, minuto, ataque, criador: portador, tipo: 'DESARME', defensor: marcador });
          defendeu(defesa, true);
          return null;
        }
        acao(portador, 'toqueCerto');
        portador = para;
      } else {
        const habAtaque = tipo === 'CONDUCAO' ? hab(portador, 'VEL') : hab(portador, 'DRI');
        const base = tipo === 'CONDUCAO' ? PP.baseConducao : PP.baseDrible + mod(portador, 'drible') + mod(marcador, 'contraDrible');
        const ok = duelo(rng, habAtaque, hab(marcador, 'MAR'), base + ajDaConstrucao(ataque));
        passos.push({ tipo, de: portador, marcador, ok });
        if (!ok) {
          acao(portador, tipo === 'CONDUCAO' ? 'conducaoDesarmada' : 'dribleNoMeioDesarmado');
          if (rng.chance(PP.chanceFaltaNoPasso * fatorFalta)) {
            passosPendentes = passos;
            falta(minuto, ataque, portador, marcador, rng.chance(P.meioNaEntrada) ? 'ENTRADA' : 'LONGE', portador);
            return null;
          }
          acao(marcador, 'segurouNoMeio');
          c(marcador).desarmes++;
          c(marcador).cortesNoMeio = (c(marcador).cortesNoMeio ?? 0) + 1;
          passosPendentes = passos;
          fechar({ numero: lances.length + 1, minuto, ataque, criador: portador, tipo: 'DESARME', defensor: marcador });
          defendeu(defesa, true);
          return null;
        }
        if (tipo === 'DRIBLE') {
          acao(portador, 'dribleNoMeio');
          c(portador).dribles++;
          c(portador).driblesNoMeio = (c(portador).driblesNoMeio ?? 0) + 1;
        } else acao(portador, 'conduziu');
      }
      progresso += PP.progresso[tipo];
    }
    return segue();
  };

  /**
   * Cobertura (5-3-2): o atacante passou do marcador, mas outro zagueiro chega na cobertura.
   * Devolve true se a Cobertura fechou o lance.
   */
  const cobriu = (base: Omit<LanceT4, 'tipo' | 'defensor'>, corredor: SlotRef, defesa: Lado, batido?: SlotRef): boolean => {
    if (!entra(defesa, 'COBERTURA')) return false;
    const quem = daPos(defesa, 'ZAG').filter((s) => !batido || s.indice !== batido.indice);
    if (!quem.length) return false;
    const cob = rng.pick(quem);
    if (!duelo(rng, hab(cob, 'MAR'), hab(corredor, 'VEL'), P.baseCobertura)) return false;
    marcar(defesa, 'COBERTURA');
    acao(cob, 'desarme');
    c(cob).desarmes++;
    fechar({ ...base, tipo: 'DESARME', defensor: cob });
    defendeu(defesa);
    return true;
  };

  const jogarLance = (minuto: number): void => {
    // 1. Posse: volante com a bola (Passe) contra o volante rival (Marcação); sem volante, o meia.
    const ultimo = lances[lances.length - 1];
    jogadaDoLance = null;
    const sorteado: Lado = rng.chance(0.5) ? 'mandante' : 'visitante';
    const comBola: Lado = ultimo?.tipo === 'GOL' ? outro(ultimo.ataque) : sorteado;
    const sai = um(rng, daPos(comBola, 'VOL', 'MEI'), () => linha(comBola));
    const rival = um(rng, daPos(outro(comBola), 'VOL', 'MEI'), () => linha(outro(comBola)));
    const empurrao = (l: Lado) => (pressionando.has(l) && !pressionando.has(outro(l)) ? PARAMETROS_T3.pressaoPosse * (postura[l] === 'DEFENSIVA' ? 0.5 : 1) : 0);
    const baseP = (ultimo?.tipo === 'GOL' ? P.basePosseNaSaida : P.basePosse) + empurrao(comBola) - empurrao(outro(comBola)) + P.posturaPosse[postura[comBola]] - P.posturaPosse[postura[outro(comBola)]] - P.pressao.posse[pressaoDoTime[outro(comBola)]] + mod(sai, 'posse') + mod(rival, 'contraPosse');
    let ataque: Lado;
    let pressaoVencida = false;
    // Blitz (4-2-4): pressiona a saída do rival.
    const blitz = entra(outro(comBola), 'BLITZ');
    if (duelo(rng, hab(sai, 'PAS'), hab(rival, 'MAR'), baseP - bonusDa('BLITZ', blitz))) {
      ataque = comBola;
      pressaoVencida = pressaoDoTime[outro(comBola)] === 'ALTA';
      acao(sai, 'ganhouPosse');
      c(sai).possesGanhas++;
    } else {
      ataque = outro(comBola);
      if (blitz) marcar(ataque, 'BLITZ');
      acao(rival, 'roubouPosse');
      acao(sai, 'perdeuPosse');
      c(rival).possesGanhas++;
    }
    const defesa = outro(ataque);
    // 2. Contra-ataque: quem acabou de recuperar sai rápido; a defesa recompõe na Velocidade?
    let semMarcador = false;
    let contraAtaque: LanceT4['contraAtaque'];
    // Contra-ataque de quem recuperou a bola; ou, contra uma pressão alta (ADR-0208), de quem a venceu na posse.
    // Contragolpe (ADR-0212): a Formação dele sai sempre assim, as outras de vez em quando. Blitz: a
    // Formação dele fica sempre exposta atrás; as outras, quando tentaram o Blitz e não roubaram.
    const contragolpe = t5 && recuperou === ataque && rng.chance(chanceDa(ataque, 'CONTRAGOLPE', 1));
    const exposta = jogadaDe(defesa) === 'BLITZ' || (blitz && defesa === outro(comBola)) ? P.blitzExposta : 0;
    const chanceContra =
      recuperou === ataque
        ? (P.chanceContraAtaque + P.posturaExposta[postura[defesa]] + (pressionando.has(defesa) ? PARAMETROS_T3.pressaoContra : 0) + P.pressao.contra[pressaoDoTime[defesa]] + exposta + (contragolpe ? P.jogadas.CONTRAGOLPE.chance : 0)) * (recuperouNoMeio ? PP.contraDoMeio : 1)
        : pressaoVencida
          ? P.pressao.contraVencida + P.posturaExposta[postura[defesa]] + exposta
          : exposta;
    if (chanceContra > 0 && ultimo?.tipo !== 'GOL' && rng.chance(chanceContra)) {
      if (contragolpe) marcar(ataque, 'CONTRAGOLPE');
      const corredor = um(rng, daPos(ataque, 'PON', 'ATA', 'MEI'), () => linha(ataque));
      const volta = um(rng, daPos(defesa, 'VOL', 'ZAG'), () => linha(defesa));
      const recomposto = duelo(rng, hab(volta, 'VEL'), hab(corredor, 'VEL'), P.baseRecomposicao - bonusDa('CONTRAGOLPE', contragolpe) - mod(corredor, 'contraAtaque') - mod(sai.lado === ataque ? sai : rival, 'contraAtaque'));
      contraAtaque = { recomposto, adiantados: 3 };
      semMarcador = !recomposto;
    }
    recuperou = null;
    const ca = contraAtaque ? { contraAtaque } : {};
    bonusDaConstrucao = null;

    // 2b. Jogada em passos (T5, ADR-0214): quem tem a bola toca, conduz ou dribla antes da rota.
    let portador: SlotRef | null = null;
    if (entrada.t5 && !contraAtaque) {
      const r = construir(minuto, ataque, sai.lado === ataque ? sai : rival);
      if (!r) return;
      portador = r.portador;
      if (r.progresso > 0) bonusDaConstrucao = { lado: ataque, valor: Math.min(PP.bonusMaximo, r.progresso * PP.bonusPorPasso) };
    }
    const posDoPortador = portador ? vagas[ataque][portador.indice]! : null;

    // 3. Rota.
    const f = entrada.formacao[ataque];
    const chances = chancesDasRotas(daPos(ataque, 'PON').length > 0, f === '4-1-2-1-2', f === '3-5-2', postura[ataque]);
    if (posDoPortador) {
      // T5: a Posição de quem terminou com a bola puxa a rota (o lateral abre no lado, o zagueiro lança).
      const puxa = PP.rotaDoPortador[posDoPortador] ?? {};
      const soma = 1 + (puxa.MEIO ?? 0) + (puxa.LADO ?? 0) + (puxa.LANCAMENTO ?? 0);
      for (const k of ['MEIO', 'LADO', 'LANCAMENTO'] as const) chances[k] = (chances[k] + (puxa[k] ?? 0)) / soma;
    }
    const x = rng.next();
    const rota: RotaT4 = x < chances.MEIO ? 'MEIO' : x < chances.MEIO + chances.LADO ? 'LADO' : 'LANCAMENTO';
    /** T5: quem terminou a construção começa a rota, se a Posição dele cabe nela. */
    const portadorNa = (...ps: PosicaoT4[]): SlotRef | null => (portador && posDoPortador && ps.includes(posDoPortador) ? portador : null);

    if (rota === 'MEIO') {
      const criador = portadorNa('MEI', 'VOL') ?? (sai.lado === ataque && vagas[ataque][sai.indice] === 'MEI' ? sai : um(rng, daPos(ataque, 'MEI', 'VOL'), () => linha(ataque)));
      const volante = daPos(defesa, 'VOL');
      const marcador = volante.length ? rng.pick(volante) : um(rng, daPos(defesa, 'ZAG'), () => linha(defesa));
      const contraVolante = volante.length > 0;
      const base = { numero: lances.length + 1, minuto, ataque, criador, rota, ...ca, ...(contraVolante ? { volante: marcador } : {}) };
      // Tabela (losango), Enfiada (4-2-3-1: o meia acha o atacante) e Chegada (4-3-3 (2): outro meia infiltra).
      const tabela = entra(ataque, 'TABELA');
      const enfiada = vagas[ataque][criador.indice] === 'MEI' && daPos(ataque, 'ATA').length > 0 && entra(ataque, 'ENFIADA');
      const quemChega = daPos(ataque, 'MEI').filter((s) => s.indice !== criador.indice);
      const chegada = quemChega.length > 0 && entra(ataque, 'CHEGADA');
      if (tabela) marcar(ataque, 'TABELA');
      if (enfiada) marcar(ataque, 'ENFIADA');
      if (chegada) marcar(ataque, 'CHEGADA');
      if (!semMarcador) {
        const ok = duelo(
          rng,
          hab(criador, 'PAS'),
          contraVolante ? hab(marcador, 'MAR') : hab(marcador, 'DEF'),
          (contraVolante ? P.baseCriacaoVolante : P.baseCriacaoZagueiro) - P.pressao.criacao[pressaoDoTime[defesa]] + aj(ataque) + bonusDa('TABELA', tabela) + bonusDa('ENFIADA', enfiada) + bonusDa('CHEGADA', chegada) + mod(criador, 'criacao') + mod(marcador, 'contraCriacao'),
        );
        if (!ok) {
          acao(criador, 'desarmadoNaCriacao');
          if (rng.chance(P.chanceFaltaNoMeio * fatorFalta)) {
            falta(minuto, ataque, criador, marcador, rng.chance(P.meioNaEntrada) ? 'ENTRADA' : 'LONGE', criador);
            return;
          }
          acao(marcador, contraVolante ? 'desarmeNoMeio' : 'desarme');
          c(marcador).desarmes++;
          fechar({ ...base, tipo: 'DESARME', defensor: marcador });
          defendeu(defesa);
          return;
        }
        acao(criador, 'criou');
        if (contraVolante) acao(marcador, 'superadoNoMeio');
      }
      const peso = (pos: PosicaoT4) => P.finalizaNoMeio[pos as keyof typeof P.finalizaNoMeio] ?? 0;
      const candidatos: [SlotRef[], number][] = (['ATA', 'MEI', 'PON'] as PosicaoT4[]).map((pos) => [daPos(ataque, pos).filter((s) => s.indice !== criador.indice), peso(pos)]);
      const finalizador = enfiada
        ? rng.pick(daPos(ataque, 'ATA'))
        : chegada
          ? rng.pick(quemChega)
          : (escolherPeso(rng, candidatos) ?? um(rng, linha(ataque).filter((s) => s.indice !== criador.indice), () => linha(ataque)));
      finalizarMarcado(base, criador, finalizador, semMarcador, bonusDa('CHEGADA', chegada));
      return;
    }

    if (rota === 'LADO') {
      const daLateral = portadorNa('LAT', 'PON');
      const flanco: 'ESQUERDA' | 'DIREITA' = daLateral ? flancoDe(daLateral) : rng.chance(0.5) ? 'ESQUERDA' : 'DIREITA';
      const ponta = doFlanco(ataque, 'PON', flanco);
      const lateral = doFlanco(ataque, 'LAT', flanco, true);
      // Jogo de ala (3-4-3): o lateral vira ala e leva a bola pelo corredor.
      const ala = lateral !== null && lateral !== undefined && entra(ataque, 'JOGO_DE_ALA');
      const apoia = ala || (ponta && lateral && rng.chance(Math.max(0, mod(lateral, 'apoio'))));
      const corredor = (apoia ? lateral : ponta ?? lateral) ?? daPos(ataque, 'MEI').find((s) => naBeirada[ataque].has(s.indice) && naVariacao[ataque]![s.indice] === flanco) ?? um(rng, daPos(ataque, 'MEI', 'ATA'), () => linha(ataque));
      if (ala) marcar(ataque, 'JOGO_DE_ALA');
      const marcadorDoLado = doFlanco(defesa, 'LAT', espelho(flanco)) ?? um(rng, daPos(defesa, 'ZAG', 'VOL'), () => linha(defesa));
      const base = { numero: lances.length + 1, minuto, ataque, criador: corredor, rota, flanco, ...ca };
      if (!semMarcador) {
        const venceu = duelo(rng, hab(corredor, 'VEL'), hab(marcadorDoLado, 'VEL'), P.baseCorrida + aj(ataque) + bonusDa('JOGO_DE_ALA', ala) + mod(corredor, 'corrida') + mod(marcadorDoLado, 'contraCorrida'));
        const corrida = { corredor, marcador: marcadorDoLado, venceu };
        if (!venceu) {
          acao(corredor, 'perdeuCorrida');
          if (rng.chance(P.chanceFaltaNaCorrida * fatorFalta)) {
            falta(minuto, ataque, corredor, marcadorDoLado, 'LONGE', corredor);
            return;
          }
          acao(marcadorDoLado, 'segurouCorrida');
          c(marcadorDoLado).desarmes++;
          c(marcadorDoLado).corridas++;
          fechar({ ...base, corrida, tipo: 'DESARME', defensor: marcadorDoLado });
          defendeu(defesa);
          return;
        }
        acao(corredor, 'ganhouCorrida');
        c(corredor).corridas++;
        Object.assign(base, { corrida });
        if (cobriu(base, corredor, defesa)) return;
      }
      // Cortar para dentro ou cruzar.
      const ehLateral = vagas[ataque][corredor.indice] === 'LAT';
      // Um contra um (4-3-3): o ponta parte para cima e corta mais.
      const umContraUm = !ehLateral && vagas[ataque][corredor.indice] === 'PON' && entra(ataque, 'UM_CONTRA_UM');
      const pCorte = ehLateral
        ? P.corteDoLateral
        : limitar(P.chanceCorte + (hab(corredor, 'DRI') - hab(corredor, 'CRU')) * P.escalaCorte + mod(corredor, 'escolhaCorte') + (umContraUm ? 0.25 : 0), 0.05, umContraUm ? 0.9 : 0.85);
      if (rng.chance(pCorte)) {
        if (umContraUm) marcar(ataque, 'UM_CONTRA_UM');
        const b = { ...base, corte: true as const, finalizador: corredor, marcador: marcadorDoLado };
        if (!duelo(rng, hab(corredor, 'DRI'), hab(marcadorDoLado, 'DEF'), P.baseCorte + aj(ataque) + bonusDa('UM_CONTRA_UM', umContraUm) + mod(corredor, 'corte'))) {
          acao(corredor, 'corteDesarmado');
          if (rng.chance(P.chanceFaltaNoDrible * fatorFalta)) {
            falta(minuto, ataque, corredor, marcadorDoLado, rng.chance(P.dribleNaArea) ? 'AREA' : 'ENTRADA', corredor);
            return;
          }
          acao(marcadorDoLado, 'desarme');
          c(marcadorDoLado).desarmes++;
          fechar({ ...b, tipo: 'DESARME', defensor: marcadorDoLado });
          defendeu(defesa);
          return;
        }
        acao(corredor, 'cortou');
        c(corredor).dribles++;
        chutarNoGol(b, corredor, P.baseChuteApertado + mod(goleiro(defesa), 'contraChuteApertado'), null, false);
        return;
      }
      const z = um(rng, daPos(defesa, 'ZAG'), () => linha(defesa));
      const b = { ...base, cruzamento: true as const };
      // Bola na área (4-4-2 da T5): cruzamento para a dupla de ataque.
      const naArea = entra(ataque, 'BOLA_NA_AREA');
      if (naArea) marcar(ataque, 'BOLA_NA_AREA');
      if (!duelo(rng, hab(corredor, 'CRU'), hab(z, 'DEF'), P.baseCruzamento + aj(ataque) + bonusDa('BOLA_NA_AREA', naArea) + bonusDa('JOGO_DE_ALA', ala) + mod(corredor, 'cruzamento'))) {
        acao(corredor, 'cruzamentoCortado');
        acao(z, 'bloqueio');
        c(z).bloqueios++;
        fechar({ ...b, tipo: 'BLOQUEIO', defensor: z });
        defendeu(defesa);
        talvezEscanteio(minuto, ataque);
        return;
      }
      acao(corredor, 'cruzou');
      c(corredor).cruzamentos++;
      const opostos = daPos(ataque, 'PON').filter((s) => s.indice !== corredor.indice);
      const W = P.cabeceiaNoCruzamento;
      const cab =
        escolherPeso(rng, [
          [daPos(ataque, 'ATA'), W.ATA],
          [opostos, W.PON * Math.max(1, ...opostos.map((s) => mod(s, 'pesoCabeceio')))],
          [daPos(ataque, 'MEI'), W.MEI],
        ]) ?? um(rng, linha(ataque).filter((s) => s.indice !== corredor.indice), () => linha(ataque));
      const zc = um(rng, daPos(defesa, 'ZAG'), () => linha(defesa));
      const bc = { ...b, finalizador: cab, marcador: zc };
      if (!duelo(rng, hab(cab, 'FIN'), hab(zc, 'DEF'), P.baseDisputaCabeceio + aj(ataque) + bonusDa('BOLA_NA_AREA', naArea))) {
        acao(zc, 'desarme');
        c(zc).desarmes++;
        fechar({ ...bc, tipo: 'DESARME', defensor: zc });
        defendeu(defesa);
        return;
      }
      acao(cab, 'cabeceioGanho');
      chutarNoGol(bc, cab, P.baseCabeceio, corredor, true);
      return;
    }

    // LANCAMENTO: o volante ou o zagueiro (ou o lateral Construtor) lança; o atacante corre.
    const construtores = daPos(ataque, 'LAT').filter((s) => mod(s, 'lancamento') > 0);
    const lancador =
      portadorNa('ZAG', 'VOL', 'MEI') ??
      (rng.chance(P.chanceZagueiroLanca) ? um(rng, [...daPos(ataque, 'ZAG'), ...construtores], () => linha(ataque)) : um(rng, daPos(ataque, 'VOL', 'MEI'), () => linha(ataque)));
    const atacante = um(rng, daPos(ataque, 'ATA', 'PON'), () => linha(ataque));
    const zl = um(rng, daPos(defesa, 'ZAG'), () => linha(defesa));
    const base = { numero: lances.length + 1, minuto, ataque, criador: lancador, rota, lancamento: true as const, ...ca };
    // Ligação direta (3-5-2): o zagueiro lança direto.
    const ligacao = vagas[ataque][lancador.indice] === 'ZAG' && entra(ataque, 'LIGACAO_DIRETA');
    if (ligacao) marcar(ataque, 'LIGACAO_DIRETA');
    if (!duelo(rng, hab(lancador, 'PAS'), hab(zl, 'MAR'), P.baseLancamento + aj(ataque) + bonusDa('LIGACAO_DIRETA', ligacao) + mod(lancador, 'lancamento'))) {
      acao(lancador, 'lancamentoCortado');
      acao(zl, 'desarme');
      c(zl).desarmes++;
      fechar({ ...base, tipo: 'DESARME', defensor: zl });
      defendeu(defesa);
      return;
    }
    acao(lancador, 'lancou');
    const venceu = semMarcador || duelo(rng, hab(atacante, 'VEL'), hab(zl, 'VEL'), P.baseCorridaLancamento + P.pressao.lancamento[pressaoDoTime[defesa]] + aj(ataque) + bonusDa('LIGACAO_DIRETA', ligacao) + mod(atacante, 'corrida'));
    const corrida = { corredor: atacante, marcador: zl, venceu };
    if (!venceu) {
      acao(atacante, 'perdeuCorrida');
      acao(zl, 'segurouCorrida');
      c(zl).desarmes++;
      fechar({ ...base, corrida, finalizador: atacante, tipo: 'DESARME', defensor: zl });
      defendeu(defesa);
      return;
    }
    acao(atacante, 'ganhouCorrida');
    c(atacante).corridas++;
    if (!semMarcador && cobriu({ ...base, corrida }, atacante, defesa, zl)) return;
    chutarNoGol({ ...base, corrida, finalizador: atacante, marcador: zl }, atacante, P.baseChuteLivre + mod(goleiro(defesa), 'contraChuteLivre'), lancador, false);
  };

  // ── Trocas (até 5: intervalo, 60' e 75'; até 2 por janela) ─────────────────────────────
  const substituicoes: SubstituicaoT4[] = [];
  const usadosDoBanco: Record<Lado, Set<number>> = { mandante: new Set(), visitante: new Set() };
  const resultadoAgora = (lado: Lado) => (gols[lado] > gols[outro(lado)] ? 'vitoria' : gols[lado] < gols[outro(lado)] ? 'derrota' : 'empate');
  const trocar = (janela: 'INTERVALO' | 60 | 75, minuto: number, lancesJogados: number, total: number) => {
    for (const lado of LADOS) {
      const banco = esc[lado].banco ?? [];
      if (!banco.length) continue;
      const feitas = substituicoes.filter((s) => s.lado === lado).length;
      let vagasDeTroca = Math.min(P.trocasPorJanela, TROCAS_T4 - feitas);
      const candidatos = emCampo(lado)
        .filter((s) => vagas[lado][s.indice] !== 'GOL' && !entrouNoLance[lado].has(quem(s)))
        .map((s) => {
          const k = c(s);
          const nota = notaOnze(vagas[lado][s.indice]!, jog(s).ovr, k, resultadoAgora(lado), lancesJogados / total, entrada.formacao[lado], t5, !!entrada.t5, variacao[lado]);
          return { s, nota, motivo: nota < P.notaParaSair || (k.amarelos > 0 && k.faltas >= P.faltasComAmareloParaSair) };
        })
        .filter((x) => x.motivo)
        .sort((a, b) => a.nota - b.nota);
      for (const { s, nota } of candidatos) {
        if (vagasDeTroca <= 0) break;
        const vaga = vagas[lado][s.indice]!;
        const livres = banco.map((j, i) => ({ j, i })).filter(({ i }) => !usadosDoBanco[lado].has(i));
        const daVaga = livres.find(({ j }) => j.posicao === vaga);
        const cobre = daVaga ?? COBERTURA_DA_VAGA_T4[vaga].map((p) => livres.find(({ j }) => j.posicao === p)).find(Boolean);
        if (!cobre) continue;
        usadosDoBanco[lado].add(cobre.i);
        const saiu = quem(s);
        const entra = esc[lado].jogadores.length + cobre.i;
        saiuNoLance[lado].set(saiu, lancesJogados);
        entrouNoLance[lado].set(entra, lancesJogados);
        ocupante[lado][s.indice] = entra;
        substituicoes.push({
          lado,
          lugar: s.indice,
          banco: cobre.i,
          saiu: elenco[lado][saiu]!.jogadorId,
          entrou: cobre.j.jogadorId,
          notaNaJanela: nota,
          antesDoLance: lances.length,
          minuto,
          janela,
          ...(cobre.j.posicao !== vaga ? { foraDePosicao: true as const } : {}),
        });
        vagasDeTroca--;
      }
    }
    void rngTroca;
  };

  // ── Ritmo, Acréscimos e o jogo ─────────────────────────────────────────────────────────
  const ritmoBase = ritmoDoOnze(entrada.seed, postura, entrada.formacao, classico);
  const total = Math.round(ritmoBase * P.fatorLances * (entrada.t5 ? PP.fatorLances : 1));
  const rngA = criarRng(((entrada.seed >>> 0) ^ 0x7feb352d) >>> 0);
  const acrescimos = 1 + rngA.int(PARAMETROS_T3.acrescimosMaximo);
  const nosAcrescimos = Math.min(Math.round(acrescimos * (P.fatorLances / 2)), total - 1);
  const noTempo = total - nosAcrescimos;
  const janelas = JANELAS_DE_TROCA_T4.map((j) => ({ j, minuto: j === 'INTERVALO' ? 45 : j, feita: false }));
  const posturaDaParada = (): Record<Lado, Postura> => ({
    mandante: posturaPeloPlacar(entrada.postura.mandante, gols.mandante - gols.visitante),
    visitante: posturaPeloPlacar(entrada.postura.visitante, gols.visitante - gols.mandante),
  });
  let segundoTempo = false;
  if (entrada.intervalo) fimDoTempo = 45;
  for (let n = 1; n <= total; n++) {
    const noAcrescimo = n > noTempo;
    const minuto = noAcrescimo ? 90 : Math.min(90, Math.floor(((n - 1 + (rng.int(3) + 0.5) / 3) * 90) / noTempo) + 1);
    for (const w of janelas) {
      if (!w.feita && minuto > w.minuto) {
        w.feita = true;
        trocar(w.j, w.minuto, n - 1, total);
      }
    }
    if (entrada.intervalo && !segundoTempo && minuto > 45) {
      segundoTempo = true;
      recuperou = null;
      fimDoTempo = 90;
      postura = posturaDaParada();
    }
    pressionando = quemPressiona(minuto);
    const antes = lances.length;
    jogarLance(minuto);
    const acrescimo = noAcrescimo ? Math.min(acrescimos, Math.ceil(((n - noTempo) * acrescimos) / nosAcrescimos)) : 0;
    for (const l of lances.slice(antes)) {
      if (pressionando.has(l.ataque)) l.pressao = true;
      if (acrescimo) l.acrescimo = acrescimo;
    }
  }
  const posturaNoSegundoTempo = postura;

  // ── Prorrogação (T6, ADR-0210): dois tempos de 15, no mesmo ritmo dos 90 minutos ───────────
  const tempoNormal = entrada.intervalo && entrada.fase === 'MATA_MATA' && gols.mandante === gols.visitante ? { ...gols } : null;
  let jogadosNoTotal = total;
  if (tempoNormal) {
    const porTempo = Math.max(1, Math.round((noTempo * PRORROGACAO.minutosPorTempo) / 90));
    for (const tempo of [0, 1]) {
      const de = 90 + tempo * PRORROGACAO.minutosPorTempo;
      fimDoTempo = de + PRORROGACAO.minutosPorTempo;
      postura = posturaDaParada();
      recuperou = null;
      for (let n = 1; n <= porTempo; n++) {
        const minuto = Math.min(fimDoTempo, de + Math.floor(((n - 1 + (rng.int(3) + 0.5) / 3) * PRORROGACAO.minutosPorTempo) / porTempo) + 1);
        pressionando = quemPressiona(minuto);
        const antes = lances.length;
        jogarLance(minuto);
        for (const l of lances.slice(antes)) if (pressionando.has(l.ataque)) l.pressao = true;
      }
    }
    jogadosNoTotal += 2 * porTempo;
  }
  lances.forEach((l, i) => (l.numero = i + 1));

  // ── Pênaltis (Mata-mata empatado) ──────────────────────────────────────────────────────
  let vencedor: Lado | null = gols.mandante > gols.visitante ? 'mandante' : gols.visitante > gols.mandante ? 'visitante' : null;
  let penaltis: ResultadoPartidaT4['penaltis'];
  let decisivoPenalti: SlotRef | null = null;
  if (vencedor === null && entrada.fase === 'MATA_MATA') {
    const ordem = (lado: Lado) => [...linha(lado)].sort((a, b) => hab(b, 'FIN') - hab(a, 'FIN'));
    const fila = { mandante: ordem('mandante'), visitante: ordem('visitante') };
    const placar = { mandante: 0, visitante: 0 };
    const cobrancas: Cobranca[] = [];
    for (let k = 0; k < 40 && vencedor === null; k++) {
      for (const lado of LADOS) {
        const cob = fila[lado][k % fila[lado].length]!;
        const g = goleiro(outro(lado));
        const convertida = rngBP.chance(chanceDePenalti(hab(cob, 'FIN'), hab(g, 'GOL')) + mod(g, 'contraPenalti'));
        acao(cob, convertida ? 'penaltiConvertido' : 'penaltiPerdido');
        if (!convertida && rngBP.chance(PARAMETROS.penaltiDefendido)) acao(g, 'penaltiPego');
        if (convertida) placar[lado]++;
        cobrancas.push({ lado, cobrador: cob, goleiro: g, convertida, ...(convertida ? {} : { defendida: true }) });
      }
      const restam = Math.max(0, 4 - k);
      if (k < 5) {
        if (placar.mandante > placar.visitante + restam) vencedor = 'mandante';
        else if (placar.visitante > placar.mandante + restam) vencedor = 'visitante';
      } else if (placar.mandante !== placar.visitante) vencedor = placar.mandante > placar.visitante ? 'mandante' : 'visitante';
    }
    vencedor ??= 'mandante';
    penaltis = { placar, cobrancas };
    decisivoPenalti = [...cobrancas].reverse().find((x) => x.lado === vencedor && x.convertida)?.cobrador ?? null;
  }

  // ── Desempenhos: Nota e evolução ───────────────────────────────────────────────────────
  for (const lado of LADOS) {
    if (gols[outro(lado)] === 0) {
      const g = goleiro(lado);
      acao(g, 'semSofrerGol');
    }
  }
  const resultadoDe = (lado: Lado): 'vitoria' | 'empate' | 'derrota' => (vencedor === null ? 'empate' : vencedor === lado ? 'vitoria' : 'derrota');
  const desempenhos: DesempenhoT4[] = [];
  for (const lado of LADOS) {
    const titulares = esc[lado].jogadores.length;
    elenco[lado].forEach((j, i) => {
      const entrou = entrouNoLance[lado].get(i);
      if (i >= titulares && entrou === undefined) return;
      const lugar = i < titulares ? i : substituicoes.find((s) => s.lado === lado && s.banco === i - titulares)!.lugar;
      const posicao = vagas[lado][lugar]!;
      const saiu = saiuNoLance[lado].get(i);
      const jogados = (saiu ?? jogadosNoTotal) - (entrou ?? 0);
      const k = conta[lado][i]!;
      const nota = notaOnze(posicao, j.ovr, k, resultadoDe(lado), jogados / total, entrada.formacao[lado], t5, !!entrada.t5, variacao[lado]);
      // Evolução (ADR-0160): só sobe (regra da T3); ganho maior da T2, Clássico e Amistoso.
      const antes = j.habilidades;
      const depois = { ...antes };
      const delta = pontosZerados();
      const daBase = j.jogadorId === null;
      const mult = classico ? MULTIPLICADOR_CLASSICO : 1;
      const teto = classico ? LIMITE_DELTA_HABILIDADE_CLASSICO : LIMITE_DELTA_HABILIDADE;
      const ganhos = (entrada.semGanhoMaior ? 1 : PARAMETROS_T2.multiplicadorGanho) + (j.resenha ? PARAMETROS.multiplicadorResenha - 1 : 0);
      const escala = P.escalaDosPontos[posicao] * (entrada.amistoso ? PARAMETROS_T3.escalaDoGanhoNoAmistoso : 1) * (entrada.t5 ? AJUSTE_DO_GANHO_T5[posicao] : 1);
      // Pontos corridos (ADR-0187): reduz o ganho já limitado, para o teto da Partida também cair.
      const daLiga = entrada.escalaDoGanho ?? 1;
      if (!daBase) {
        for (const h of HABILIDADES_T4) {
          const p = pontos[lado][i]![h] * mult;
          if (p <= 0) continue;
          const bruto = p * ganhos * escala * fatorDeGanho(antes[h], PARAMETROS_T2.referenciaGanho);
          const d = umaCasa(limitar(bruto, 0, teto) * daLiga);
          depois[h] = umaCasa(limitar(antes[h] + d, HABILIDADE_MIN, HABILIDADE_MAX));
          delta[h] = umaCasa(depois[h] - antes[h]);
        }
      }
      const origem = j.posicao !== posicao ? j.posicao : undefined;
      const ovrAntes = j.ovr;
      // OVR da vaga (fora de posição, o worker grava o da Posição de inscrição). Só sobe.
      const ovrDepois = daBase ? ovrAntes : Math.max(ovrAntes, Math.round(ovrExatoT4(posicao, depois as HabilidadesT4)));
      desempenhos.push({
        slot: { lado, indice: lugar },
        jogadorId: j.jogadorId,
        posicao,
        gols: k.gols,
        assistencias: k.assistencias,
        desarmes: k.desarmes,
        defesas: k.defesas,
        golsSofridos: k.golsSofridos,
        bloqueios: k.bloqueios,
        dribles: k.dribles,
        corridas: k.corridas,
        cruzamentos: k.cruzamentos,
        possesGanhas: k.possesGanhas,
        nota,
        ovrAntes,
        deltaOvr: ovrDepois - ovrAntes,
        ovrDepois,
        habilidadesAntes: antes,
        habilidadesDepois: depois,
        deltaHabilidades: delta,
        ...(saiu !== undefined ? { substituicao: 'SAIU' as const } : entrou !== undefined ? { substituicao: 'ENTROU' as const } : {}),
        ...(origem ? { posicaoDeOrigem: origem } : {}),
        faltas: k.faltas,
        amarelos: k.amarelos,
        ...(k.expulso ? { expulso: true } : {}),
      });
    });
  }

  // Gol da vitória: o gol que deixou o vencedor à frente do placar final do perdedor.
  let decisivo: SlotRef | null = decisivoPenalti;
  let decisivoJogadorId: string | null = null;
  if (vencedor && !penaltis) {
    const perdedor = gols[outro(vencedor)];
    const doVencedor = golsEmOrdem.filter((g) => g.lado === vencedor);
    const g = doVencedor[perdedor];
    if (g) (decisivo = g.autor), (decisivoJogadorId = g.jogadorId);
  }

  return {
    versaoSim: entrada.intervalo ? VERSAO_SIM_T6 : entrada.escalaDoGanho === undefined && !entrada.semGanhoMaior && !t5 && !entrada.t5 ? VERSAO_SIM_T4 : VERSAO_SIM_T5,
    seed: entrada.seed,
    times,
    classico,
    gols,
    ...(penaltis ? { penaltis } : {}),
    vencedor,
    lances,
    desempenhos,
    decisivo,
    decisivoJogadorId,
    postura: entrada.postura,
    formacao: entrada.formacao,
    ritmo: total,
    substituicoes,
    juiz,
    acrescimos,
    longa: true,
    onze: true,
    ...(entrada.intervalo ? { intervalo: true as const, posturaNoSegundoTempo } : {}),
    ...(tempoNormal ? { prorrogacao: { tempoNormal } } : {}),
  };
}
