/**
 * Jogada em passos (T5, ADR-0214): a construção antes da rota. Cada passo da simulação (toque,
 * condução, drible, contra o marcador mais perto) vira um trecho no começo da janela do lance; a
 * jogada de sempre (rota, desarme ou falta) é comprimida no resto. O passe cortado tem um final
 * próprio: o marcador intercepta e afasta a bola.
 *
 * Não muda nada do resultado: só desenha os `passos` que a sim já decidiu.
 */
import type { Lado, Lance, LanceT4, PassoT5, SlotRef } from '@liga/sim';
import { FISICA_DE_GENTE, F_RESOLUCAO_CHUTE, F_RESOLUCAO_DESARME, golAlvo, sentido, type Plano, type Ponto, type QuadroAtor, type TrechoBola } from './jogada.js';

/** Segundos de jogo de cada passo da construção. */
export const DURACAO_PASSO = 45;
/** Segundos de jogo do final do passe cortado (o marcador domina e afasta). */
export const DURACAO_DO_CORTE = 40;

const passosDe = (lance: Lance): readonly PassoT5[] => (lance as LanceT4).passos ?? [];
const mesmo = (a: SlotRef, b: SlotRef) => a.lado === b.lado && a.indice === b.indice;
const chave = (s: SlotRef) => `${s.lado}:${s.indice}`;
const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const lerpP = (a: Ponto, b: Ponto, f: number): Ponto => ({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) });
const noCampo = (p: Ponto): Ponto => ({ x: Math.min(0.95, Math.max(0.05, p.x)), y: Math.min(0.95, Math.max(0.05, p.y)) });

/** O passe da construção foi cortado: o lance acaba na interceptação (sem a jogada de sempre). */
export const terminaNoCorte = (lance: Lance): boolean => {
  const p = passosDe(lance);
  return p.length > 0 && !p.at(-1)!.ok && p.at(-1)!.tipo === 'TOQUE';
};

/** Quem está com a bola no começo do lance: o primeiro do passo, ou o criador. */
export const primeiroComBola = (lance: Lance): SlotRef => passosDe(lance)[0]?.de ?? lance.criador;

/** Passos que entram antes da jogada de sempre: os certos (o errado é a própria jogada), ou todos no corte. */
const passosDaConstrucao = (lance: Lance): readonly PassoT5[] => {
  const p = passosDe(lance);
  return terminaNoCorte(lance) || !p.length || p.at(-1)!.ok ? p : p.slice(0, -1);
};

/** Segundos de jogo que o lance quer na Timeline: a construção e a jogada (ou o final do corte). */
export function duracaoDesejada(lance: Lance, duracaoDaJogada: number): number {
  if (lance.rebote) return DURACAO_DO_REBOTE;
  const n = passosDaConstrucao(lance).length;
  if (!n) return duracaoDaJogada;
  return n * DURACAO_PASSO + (terminaNoCorte(lance) ? DURACAO_DO_CORTE : duracaoDaJogada);
}

/**
 * Rebote no onze (ADR-0225): o goleiro espalma, a bola voa para longe dele e cai no caminho do atacante, que já vem
 * chegando. Tempos do Rebote em frações da janela dele: a bola chega ao pé, o chute sai e o lance se resolve.
 */
const DURACAO_DO_REBOTE = 62;
const RES_DO_REBOTE = { chute: 0.45, afasta: 0.4 };
/** Na defesa: até quando a bola espalmada voa (o goleiro toca nela em F_RESOLUCAO_CHUTE). */
const CAI_A_SOBRA = 0.93;

/** Onde a bola espalmada cai: na área, longe do goleiro, do lado de onde o atacante vem. */
export function pontoDaSobra(rebote: Lance, bases: Record<Lado, readonly Ponto[]>): Ponto {
  const { lado, indice } = rebote.finalizador!;
  const x = bases[lado][indice]!.x;
  const vem = Math.abs(x - 0.5) > 0.05 ? Math.sign(x - 0.5) : rebote.numero % 2 ? 1 : -1;
  return { x: 0.5 + vem * (0.09 + (rebote.numero % 3) * 0.02), y: golAlvo(lado) - sentido(lado) * 0.15 };
}

/** A defesa que vira Rebote: a bola espalmada e os dois da disputa correndo para onde ela cai. */
export function comEspalmada(plano: Plano, rebote: Lance, sobra: Ponto): Plano {
  const s = sentido(rebote.ataque);
  const lado = Math.sign(sobra.x - 0.5);
  const afasta = rebote.tipo === 'DESARME';
  const [atacante, zagueiro] = [rebote.finalizador!, rebote.marcador ?? rebote.defensor];
  // Quem perde a corrida chega um passo depois.
  const atras = { x: sobra.x + lado * 0.02, y: sobra.y - s * (afasta ? 0.045 : 0.012) };
  const marca = afasta ? { x: sobra.x - lado * 0.02, y: sobra.y + s * 0.02 } : { x: sobra.x - lado * 0.06, y: sobra.y + s * 0.035 };
  const atores = [...plano.atores];
  for (const [slot, chega] of [[atacante, atras], [zagueiro, marca]] as const) {
    const i = atores.findIndex((a) => mesmo(a.slot, slot));
    // Quem estava na jogada faz a parte dele antes; o outro entra na área junto com o chute.
    const antes: QuadroAtor[] = i < 0 ? [[0, null], [0.3, null], [0.7, { x: chega.x, y: chega.y - s * 0.06 }]] : atores[i]!.quadros.filter(([f]) => f <= F_RESOLUCAO_CHUTE);
    const novo = { slot, quadros: [...antes, [CAI_A_SOBRA, chega] as QuadroAtor, [1, chega] as QuadroAtor] };
    if (i < 0) atores.push(novo);
    else atores[i] = novo;
  }
  const bola: TrechoBola[] = plano.bola.filter((b) => b.de < F_RESOLUCAO_CHUTE);
  const fim = bola.at(-1);
  const luva = fim?.tipo === 'VOO' && 'ponto' in fim.destino ? fim.destino.ponto : { x: 0.5, y: golAlvo(rebote.ataque) - s * 0.035 };
  bola.push({ de: F_RESOLUCAO_CHUTE, ate: CAI_A_SOBRA, tipo: 'VOO', origem: { ponto: luva }, destino: { ponto: sobra }, altura: 0.3 });
  bola.push({ de: CAI_A_SOBRA, ate: 1, tipo: 'PARADA', ponto: sobra });
  return { ...plano, atores, bola };
}

/** O Rebote no ritmo do onze: começa com os dois já na bola, e o chute (ou o chutão da zaga) sai na hora. */
export function reboteRapido(plano: Plano, rebote: Lance): Plano {
  const afasta = rebote.tipo === 'DESARME';
  // [fração do plano da T3, fração nova]: chega na bola, chuta (ou dá o bote) e resolve.
  const marcos = afasta ? [[0, 0], [F_RESOLUCAO_DESARME - 0.04, 0.12], [F_RESOLUCAO_DESARME, RES_DO_REBOTE.afasta], [1, 1]] : [[0, 0], [0.42, 0.04], [0.5, 0.2], [F_RESOLUCAO_CHUTE, RES_DO_REBOTE.chute], [1, 1]];
  const em = (f: number): number => {
    const k = Math.max(1, marcos.findIndex(([de]) => f <= de!));
    const [[a, x], [b, y]] = [marcos[k - 1]!, marcos[k]!] as [[number, number], [number, number]];
    return lerp(x, y, Math.min(1, Math.max(0, (f - a) / (b - a))));
  };
  const chegaNaBola = afasta ? F_RESOLUCAO_DESARME - 0.04 : 0.42;
  return {
    ...plano,
    // Eles já vêm correndo da defesa: a parte em que ainda estavam no lugar da Formação sai.
    atores: plano.atores.map((a) =>
      mesmo(a.slot, rebote.finalizador!) || mesmo(a.slot, rebote.marcador ?? rebote.defensor)
        ? { slot: a.slot, quadros: a.quadros.filter(([f, p]) => p && f >= chegaNaBola).map(([f, p], k) => [k ? em(f) : Math.min(0.08, em(f)), p] as QuadroAtor).concat(a.quadros.filter(([f, p]) => !p && f === 1)) }
        : { slot: a.slot, quadros: a.quadros.map(([f, p]) => [em(f), p] as QuadroAtor) },
    ),
    bola: plano.bola.map((b) => ({ ...b, de: em(b.de), ate: em(b.ate) })),
    acoes: plano.acoes.map((a) => ({ ...a, de: em(a.de), ate: em(a.ate) })),
  };
}

/** Abaixo desta parte do tempo que o lance quer, os primeiros passos da construção não são desenhados. */
const APERTO = 0.6;

/**
 * Lance apertado entre outros dois: em vez de espremer a construção inteira (a bola cruzaria o campo num piscar), ela
 * começa mais tarde, já nos últimos passos. O desfecho é o mesmo.
 */
export function noTempoQueTem(lance: Lance, duracao: number, duracaoDaJogada: number): Lance {
  // Um passo por vez: com menos passos, os lances vizinhos também ganham tempo (`encaixarJogadas`).
  const sobra = passosDaConstrucao(lance).length > (terminaNoCorte(lance) ? 1 : 0);
  return sobra && duracao < duracaoDesejada(lance, duracaoDaJogada) * APERTO ? ({ ...lance, passos: passosDe(lance).slice(1) } as Lance) : lance;
}

/** Fração da janela em que a jogada de sempre começa (0 sem passos). */
export function fracaoDaConstrucao(lance: Lance, duracaoDaJogada: number): number {
  const n = passosDaConstrucao(lance).length;
  if (!n) return 0;
  if (terminaNoCorte(lance)) return 1;
  return (n * DURACAO_PASSO) / duracaoDesejada(lance, duracaoDaJogada);
}

/** Fração da janela em que o lance se resolve: o corte do passe, ou a resolução da jogada comprimida. */
export function fracaoDaResolucao(lance: Lance, duracaoDaJogada: number, fDaJogada: number): number {
  if (lance.rebote) return lance.tipo === 'DESARME' ? RES_DO_REBOTE.afasta : RES_DO_REBOTE.chute;
  const n = passosDaConstrucao(lance).length;
  if (!n) return fDaJogada;
  if (terminaNoCorte(lance)) return ((n - 1) * DURACAO_PASSO + 14 + 7) / duracaoDesejada(lance, duracaoDaJogada);
  const k = fracaoDaConstrucao(lance, duracaoDaJogada);
  return k + fDaJogada * (1 - k);
}

/** Quanto, no mínimo, a construção leva a bola para a frente (1 = tudo). */
const AVANCO_MINIMO = 0.25;

/**
 * Põe a construção na frente do plano. `entrada` é onde a bola está no começo do lance.
 * Sem passos, devolve o plano como está.
 */
export function comConstrucao(lance: Lance, plano: Plano, bases: Record<Lado, Ponto[]>, entrada: Ponto, saida: Ponto, duracaoDaJogada: number, avanco = 1): Plano {
  const passos = passosDaConstrucao(lance);
  if (!passos.length) return plano;
  const corte = terminaNoCorte(lance);
  const total = duracaoDesejada(lance, duracaoDaJogada);
  const F = (seg: number) => Math.min(1, seg / total);
  const atq = lance.ataque;
  const dir = sentido(atq);
  const alvo = golAlvo(atq);
  /** Para a frente (rumo ao gol atacado) `d` em altura de campo. */
  const frente = (p: Ponto, d: number): Ponto => noCampo({ x: p.x, y: p.y + dir * d * (d > 0 ? avanco : 1) });
  const quadros = new Map<string, QuadroAtor[]>();
  const onde = new Map<string, Ponto>();
  const pos = (s: SlotRef): Ponto => onde.get(chave(s)) ?? frente(bases[s.lado][s.indice]!, s.lado === atq ? 0.04 : -0.02);
  const ir = (s: SlotRef, f: number, p: Ponto) => {
    const q = quadros.get(chave(s)) ?? [[0, null] as QuadroAtor];
    if (q.length === 1 && f > 0.02) q.push([Math.max(0.001, f - 0.06), pos(s)]);
    q.push([f, p]);
    quadros.set(chave(s), q);
    onde.set(chave(s), p);
  };
  const bola: TrechoBola[] = [];
  const acoes: Plano['acoes'] = [];
  const primeiro = passos[0]!.de;
  bola.push({ de: 0, ate: F(6), tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: primeiro }, altura: 0 });
  ir(primeiro, F(6), pos(primeiro));
  let tau = 0;
  let comBola = primeiro;
  for (const p of passos) {
    const a = tau, b = tau + DURACAO_PASSO;
    const quem = pos(p.de);
    // O marcador sai da linha dele e encosta em quem tem a bola.
    const encosta = lerpP(pos(p.marcador), lerpP(quem, { x: 0.5, y: alvo }, 0.12), 0.75);
    if (p.tipo === 'TOQUE') {
      const para = p.para!;
      // Quem recebe se mexe para a frente e para o lado, longe do marcador (oferece o passe).
      const recebe = frente({ x: pos(para).x + (pos(para).x < quem.x ? -0.03 : 0.03), y: pos(para).y }, 0.04);
      const sai = a + 14;
      bola.push({ de: F(Math.max(a, 6)), ate: F(sai), tipo: 'POSSE', ator: p.de });
      ir(p.marcador, F(sai), encosta);
      acoes.push({ slot: p.de, de: F(sai - 1), ate: F(sai + 1.2), acao: 'PASSE' });
      if (p.ok) {
        const chega = Math.min(b - 6, sai + Math.max(6, Math.hypot(recebe.x - quem.x, recebe.y - quem.y) / 0.025));
        ir(para, F(chega), recebe);
        bola.push({ de: F(sai), ate: F(chega), tipo: 'VOO', origem: { ator: p.de }, destino: { ator: para }, altura: 0 });
        bola.push({ de: F(chega), ate: F(b), tipo: 'POSSE', ator: para });
        ir(para, F(b), frente(recebe, 0.03));
        ir(p.marcador, F(b), lerpP(encosta, pos(para), 0.3));
        comBola = para;
      } else {
        // Cortado: o marcador entra na linha do passe e fica com a bola; depois afasta.
        const corta = lerpP(quem, recebe, 0.45);
        const chega = sai + 7;
        ir(p.marcador, F(chega), corta);
        ir(para, F(chega), recebe);
        bola.push({ de: F(sai), ate: F(chega), tipo: 'VOO', origem: { ator: p.de }, destino: { ator: p.marcador }, altura: 0 });
        acoes.push({ slot: p.marcador, de: F(chega - 2), ate: F(chega + 1), acao: 'PASSE' });
        const domina = chega + 12;
        const fim = b + DURACAO_DO_CORTE;
        bola.push({ de: F(chega), ate: F(domina), tipo: 'POSSE', ator: p.marcador });
        ir(p.marcador, F(domina), frente(corta, -0.03));
        bola.push({ de: F(domina), ate: F(fim - 8), tipo: 'VOO', origem: { ator: p.marcador }, destino: { ponto: saida }, altura: 0.35 });
        acoes.push({ slot: p.marcador, de: F(domina - 1), ate: F(domina + 1.2), acao: 'PASSE' });
        bola.push({ de: F(fim - 8), ate: 1, tipo: 'PARADA', ponto: saida });
        ir(p.de, F(chega + 6), frente(quem, -0.02));
        comBola = p.marcador;
      }
    } else {
      // Condução: leva a bola para a frente, o marcador acompanha ao lado e fica para trás.
      // Drible: ginga para um lado, o marcador vai no corpo e é deixado para trás.
      const avanca = (p.tipo === 'CONDUCAO' ? 0.1 : 0.07) * avanco;
      const ginga = p.tipo === 'DRIBLE' ? (quem.x < 0.5 ? 0.05 : -0.05) : 0;
      const meio = noCampo({ x: quem.x + ginga * 0.6, y: quem.y + dir * avanca * 0.5 });
      const fim = noCampo({ x: quem.x + ginga, y: quem.y + dir * avanca });
      bola.push({ de: F(Math.max(a, 6)), ate: F(b), tipo: 'POSSE', ator: p.de });
      ir(p.de, F(a + DURACAO_PASSO * 0.5), meio);
      ir(p.de, F(b), fim);
      ir(p.marcador, F(a + DURACAO_PASSO * 0.45), lerpP(encosta, meio, 0.7));
      ir(p.marcador, F(b), frente(meio, -0.03));
      if (p.tipo === 'DRIBLE') acoes.push({ slot: p.marcador, de: F(a + DURACAO_PASSO * 0.42), ate: F(a + DURACAO_PASSO * 0.56), acao: 'CARRINHO' });
      comBola = p.de;
    }
    tau = b;
  }
  const atoresDaConstrucao = [...quadros.entries()].map(([k, q]) => {
    const [lado, indice] = k.split(':');
    return { slot: { lado: lado as Lado, indice: Number(indice) }, quadros: q };
  });
  if (corte) {
    // O lance acaba no corte: todo mundo volta para a formação no fim.
    for (const a of atoresDaConstrucao) a.quadros.push([1, null]);
    return { estilo: 'DESARME', atores: atoresDaConstrucao, bola, acoes };
  }

  // A construção não passa do lugar onde a jogada começa: senão quem tem a bola voltaria para recomeçar.
  const comeca = plano.atores.find((a) => mesmo(a.slot, comBola))?.quadros.find(([, p]) => p)?.[1];
  if (comeca && avanco > AVANCO_MINIMO && (pos(comBola).y - comeca.y) * dir > 0.02) return comConstrucao(lance, plano, bases, entrada, saida, duracaoDaJogada, avanco - 0.15);

  // A jogada de sempre, comprimida em [k, 1].
  const k = fracaoDaConstrucao(lance, duracaoDaJogada);
  const R = (f: number) => k + f * (1 - k);
  const criador = lance.criador;
  const bolaDaJogada: TrechoBola[] = plano.bola.map((t) => ({ ...t, de: R(t.de), ate: R(t.ate) }) as TrechoBola);
  // A bola que vinha da entrada para o criador agora vem de quem terminou a construção.
  const i0 = bolaDaJogada.findIndex((t) => t.de <= k + 1e-9);
  const t0 = bolaDaJogada[i0];
  const acoesDaJogada = plano.acoes.map((x) => ({ ...x, de: R(x.de), ate: R(x.ate) }));
  if (t0 && t0.tipo === 'VOO' && 'ponto' in t0.origem) {
    if (mesmo(comBola, criador) || !('ator' in t0.destino)) bolaDaJogada[i0] = { de: t0.de, ate: t0.ate, tipo: 'POSSE', ator: comBola };
    else {
      bolaDaJogada[i0] = { ...t0, origem: { ator: comBola } };
      acoesDaJogada.push({ slot: comBola, de: t0.de - 0.005, ate: t0.de + 0.015, acao: 'PASSE' });
    }
  } else if (t0 && t0.tipo === 'POSSE' && !mesmo(t0.ator, comBola)) {
    // A jogada começa com a bola no pé do criador: quem terminou a construção toca para ele.
    const ate = Math.min(t0.ate, t0.de + (1 - k) * 0.08);
    bolaDaJogada.splice(i0, 1, { de: t0.de, ate, tipo: 'VOO', origem: { ator: comBola }, destino: { ator: t0.ator }, altura: 0 }, { ...t0, de: ate });
    acoesDaJogada.push({ slot: comBola, de: t0.de - 0.005, ate: t0.de + 0.015, acao: 'PASSE' });
  }
  const porChave = new Map(atoresDaConstrucao.map((a) => [chave(a.slot), a]));
  const atores: Plano['atores'] = [];
  for (const a of plano.atores) {
    const q = a.quadros.map(([f, p]): QuadroAtor => [R(f), p]);
    const antes = porChave.get(chave(a.slot));
    if (antes) {
      porChave.delete(chave(a.slot));
      // Continua de onde parou na construção, em vez de voltar à formação antes.
      if (q[0] && q[0][1] === null) q[0] = [q[0][0], onde.get(chave(a.slot)) ?? null];
      atores.push({ slot: a.slot, quadros: [...antes.quadros.filter(([f]) => f < k), ...q] });
    } else atores.push({ slot: a.slot, quadros: q });
  }
  // Quem só estava na construção volta para a formação durante a jogada.
  for (const a of porChave.values()) atores.push({ slot: a.slot, quadros: [...a.quadros, [Math.min(1, k + (1 - k) * 0.25), null]] });
  return { ...plano, atores, bola: [...bola, ...bolaDaJogada], acoes: [...acoes, ...acoesDaJogada] };
}


/**
 * O passo da construção na tela no instante `t` (s de jogo), dentro da janela do lance; null fora
 * da construção. Serve à Legenda do lance (o que está acontecendo, sem contar o desfecho).
 */
export function passoNoInstante(lance: Lance, janela: { inicio: number; fim: number }, t: number, duracaoDaJogada: number): PassoT5 | null {
  const passos = passosDaConstrucao(lance);
  if (!passos.length || t < janela.inicio || t >= janela.fim) return null;
  const porPasso = ((janela.fim - janela.inicio) * DURACAO_PASSO) / duracaoDesejada(lance, duracaoDaJogada);
  const i = Math.floor((t - janela.inicio) / porPasso);
  return passos[i] ?? null;
}

/** Os passos da construção na tela, com o começo e o fim de cada um (s de jogo). */
export function passosNoTempo(lance: Lance, janela: { inicio: number; fim: number }, duracaoDaJogada: number): { passo: PassoT5; inicio: number; fim: number }[] {
  const porPasso = ((janela.fim - janela.inicio) * DURACAO_PASSO) / duracaoDesejada(lance, duracaoDaJogada);
  return passosDaConstrucao(lance).map((passo, i) => ({ passo, inicio: janela.inicio + i * porPasso, fim: janela.inicio + (i + 1) * porPasso }));
}

/**
 * Velocidade média até a bola solta, contando do fim do lance anterior (campo/s). É mais que a disparada porque quem
 * busca sai antes, assim que se livra do que fazia (`Timeline.compromissos`).
 */
const BUSCA = FISICA_DE_GENTE.sprint * 1.35;

/**
 * Bola solta (T5): no plano antigo, a bola parada num ponto "voava" sozinha até o pé de quem ia
 * jogar, sem ninguém chutar. Aqui ela fica onde está e quem vai jogar corre até ela; a posse começa
 * quando ele chega (o resto da jogada não muda). Se não dá tempo de chegar, a bola só rola ao
 * encontro dele no fim. `duracao` = segundos de jogo da janela; `naFormacao` = onde o Jogador
 * sem trajetória está (a posição normal, com o bloco subindo ou recuando).
 */
let BOLA_BUSCADA = true;
/** Só para prévias: desligar a bola buscada para comparar com o antes. */
export const definirBolaBuscada = (ligada: boolean): void => {
  BOLA_BUSCADA = ligada;
};

export function comBolaBuscada(plano: Plano, duracao: number, naFormacao: (s: SlotRef, f: number) => Ponto): Plano {
  if (!BOLA_BUSCADA) return plano;
  if (!plano.bola.some((b) => b.tipo === 'VOO' && 'ponto' in b.origem && 'ator' in b.destino)) return { ...plano, bola: semSobreposicao(plano.bola) };
  const bola = [...plano.bola];
  const atores = plano.atores.map((a) => ({ slot: a.slot, quadros: [...a.quadros] }));
  const ondeEsta = (s: SlotRef, f: number): Ponto => {
    const q = atores.find((a) => mesmo(a.slot, s))?.quadros.filter(([fx, p]) => fx <= f && p) ?? [];
    return q.at(-1)?.[1] ?? naFormacao(s, f);
  };
  for (let k = 0; k < bola.length; k++) {
    const b = bola[k]!;
    if (b.tipo !== 'VOO' || !('ponto' in b.origem) || !('ator' in b.destino)) continue;
    const X = b.destino.ator;
    const P0 = b.origem.ponto;
    // Alguém chuta dali (saída de bola, cobrança, arremesso): é passe de verdade, não bola solta.
    const margem = Math.max(0.03, (b.ate - b.de) * 0.5);
    if (plano.acoes.some((a) => !mesmo(a.slot, X) && (a.acao === 'PASSE' || a.acao === 'CHUTE' || a.acao === 'ARREMESSO') && a.de <= b.de + margem && a.ate >= b.de - margem)) continue;
    const inicio = ondeEsta(X, b.de);
    const d = Math.hypot(inicio.x - P0.x, inicio.y - P0.y);
    const proximo = bola[k + 1];
    // O trecho seguinte sai de quem busca (posse ou passe dele): a busca pode avançar sobre ele.
    const seguePosse = (proximo?.tipo === 'POSSE' && mesmo(proximo.ator, X)) || (proximo?.tipo === 'VOO' && 'ator' in proximo.origem && mesmo(proximo.origem.ator, X));
    const limite = seguePosse ? Math.max(b.ate, proximo!.de + (proximo!.ate - proximo!.de) * (proximo!.tipo === 'POSSE' ? 0.6 : 0.4)) : b.ate;
    // Folga: quem busca pode não estar onde o plano acha (o bloco se mexe).
    const precisa = b.de + ((d + 0.08) / BUSCA + 1) / duracao;
    const chega = Math.min(limite, Math.max(b.ate, precisa));
    // Não dá tempo: a bola fica parada a maior parte e rola ao encontro dele no fim.
    const rola = chega < precisa ? b.de + (chega - b.de) * 0.6 : chega;
    const novos: TrechoBola[] = [{ de: b.de, ate: rola, tipo: 'PARADA', ponto: P0 }];
    if (rola < chega) novos.push({ de: rola, ate: chega, tipo: 'VOO', origem: { ponto: P0 }, destino: { ator: X }, altura: 0 });
    bola.splice(k, 1, ...novos);
    k += novos.length - 1;
    if (seguePosse) {
      if (proximo!.tipo === 'VOO') bola.splice(k + 1, 0, { de: chega, ate: Math.max(chega, proximo!.de), tipo: 'POSSE', ator: X, buscada: true });
      const i = proximo!.tipo === 'VOO' ? k + 2 : k + 1;
      bola[i] = { ...proximo!, de: Math.max(chega, proximo!.de), ...(proximo!.tipo === 'POSSE' ? { buscada: true as const } : {}) } as TrechoBola;
      if (proximo!.tipo === 'VOO' && chega >= proximo!.de) bola.splice(k + 1, 1);
    }
    // Quem vai jogar corre até a bola (chega um pouco atrás dela, no sentido de quem ataca).
    const ator = atores.find((a) => mesmo(a.slot, X));
    const destino = { x: P0.x, y: P0.y - sentido(X.lado) * 0.012 };
    const busca: QuadroAtor[] = [[b.de, inicio], [Math.min(chega, b.de + 0.004), destino], [chega, destino]];
    if (ator) {
      const antes = ator.quadros.filter(([f]) => f < b.de);
      const depois = ator.quadros.filter(([f]) => f > chega);
      ator.quadros = [...antes, ...busca, ...depois];
      if (!depois.length) ator.quadros.push([Math.min(1, chega + 0.1), null]);
    } else atores.push({ slot: X, quadros: [[Math.max(0, b.de - 0.001), null], ...busca, [Math.min(1, chega + 0.1), null]] });
  }
  return { ...plano, bola: semSobreposicao(bola), atores };
}

/**
 * Um trecho da bola nunca começa antes de o anterior acabar (o anterior é encurtado: a bola só anda
 * mais rápido). E a bola não passa de um pé para outro sem viajar: a posse de outro Jogador começa
 * com a bola rolando até ele (o bote, o desarme).
 */
export function semSobreposicao(bola: readonly TrechoBola[]): TrechoBola[] {
  const r: TrechoBola[] = [];
  for (const b of bola) {
    const ant = r.at(-1);
    if (ant && ant.ate > b.de) {
      if (b.de <= ant.de) r.pop();
      else r[r.length - 1] = { ...ant, ate: b.de } as TrechoBola;
    }
    const antes = r.at(-1);
    if (antes?.tipo === 'POSSE' && b.tipo === 'POSSE' && !mesmo(antes.ator, b.ator) && b.ate - b.de > 1e-4) {
      const meio = b.de + (b.ate - b.de) * 0.35;
      r.push({ de: b.de, ate: meio, tipo: 'VOO', origem: { ator: antes.ator }, destino: { ator: b.ator }, altura: 0 });
      r.push({ ...b, de: meio });
      continue;
    }
    r.push(b);
  }
  return r;
}
