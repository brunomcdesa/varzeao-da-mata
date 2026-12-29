/** Montagem da chave do Mundial da Mata e o motivo de cada posição (ADR-0232), sem depender da página. */
import {
  PONTOS_DO_TITULO,
  ehRodadaDoMundial,
  nomeDaFaseDoMundial,
  ordemDaChave,
  rodadaDoMundial,
  vagasDaChave,
  type LigaPublica,
  type MundialPublico,
  type PartidaNoCalendario,
  type TimeId,
  type TituloDoMundial,
} from '@liga/shared';
import { situacaoAgora } from './calendario.js';

/**
 * Um lado de um jogo: o Time, a folga (ninguém), a vaga de um Título em aberto ou o vencedor de um
 * jogo da fase anterior.
 */
export type LadoDaChave = { tipo: 'TIME'; time: TimeId; posicao: number } | { tipo: 'FOLGA' } | { tipo: 'EM_ABERTO'; posicao: number } | { tipo: 'VENCEDOR'; de: string };

export interface JogoDaChave {
  titulo: string;
  a: LadoDaChave;
  b: LadoDaChave;
  partida?: PartidaNoCalendario;
  /** Quem passou, só depois do fim do Ao Vivo (ou já na folga). */
  vencedor: { time: TimeId; posicao: number } | null;
}

export interface FaseDaChave {
  nome: string;
  rodada: number;
  jogos: JogoDaChave[];
}

/** O jogo acabou para quem está vendo? */
export const acabou = (p: PartidaNoCalendario | undefined, agora = Date.now()): boolean => !!p?.placar && !!p.classificado && situacaoAgora(p, agora) === 'ENCERRADA';

const NOME_DO_JOGO: Record<number, string> = { 2: 'Final', 4: 'Semi', 8: 'Quartas', 16: 'Oitavas' };

/** Falta campeão no ciclo: a chave ainda muda. */
export const ehParcial = (m: MundialPublico): boolean => m.emAberto.length > 0 || m.porVir.length > 0;

/** Os jogos deste Mundial: só existem na Temporada que ele abre (o próximo não tem nenhum). */
export const jogosDoMundial = (l: Pick<LigaPublica, 'calendario' | 'temporada'>, m: MundialPublico): PartidaNoCalendario[] =>
  l.temporada?.numero === m.temporada ? l.calendario.filter((p) => p.fase === 'MATA_MATA' && ehRodadaDoMundial(p.rodada)) : [];

/** Todas as fases, da primeira à Final. O que ainda não tem dono diz de onde ele vem. */
export function fasesDoMundial(l: Pick<LigaPublica, 'calendario' | 'temporada'>, m: MundialPublico, agora = Date.now()): FaseDaChave[] {
  const posicaoDe = (t: TimeId) => m.ranking.findIndex((x) => x.time === t) + 1;
  const marcados = jogosDoMundial(l, m);
  const vagas = vagasDaChave(m.ranking.length + m.emAberto.length);
  const lado = (posicao: number): LadoDaChave => {
    const x = m.ranking[posicao - 1];
    if (x) return { tipo: 'TIME', time: x.time, posicao };
    return ehParcial(m) && posicao <= Math.max(m.ranking.length + m.emAberto.length, m.porVir.length ? vagas : 0) ? { tipo: 'EM_ABERTO', posicao } : { tipo: 'FOLGA' };
  };
  const ordem = ordemDaChave(vagas);
  let lados = ordem.map(lado);
  const fases: FaseDaChave[] = [];
  for (let v = vagas; v >= 2; v /= 2) {
    const rodada = rodadaDoMundial(v);
    const nome = nomeDaFaseDoMundial(rodada);
    const daFase = marcados.filter((p) => p.rodada === rodada);
    const jogos = Array.from({ length: v / 2 }, (_, k): JogoDaChave => {
      // Quem está mais alto no ranking vem em cima (e manda o jogo).
      const peso = (x: LadoDaChave) => ('posicao' in x ? x.posicao : 99);
      const [a, b] = [lados[2 * k]!, lados[2 * k + 1]!].sort((x, y) => (x.tipo === 'VENCEDOR' || y.tipo === 'VENCEDOR' ? 0 : peso(x) - peso(y))) as [LadoDaChave, LadoDaChave];
      const partida = a.tipo === 'TIME' && b.tipo === 'TIME' ? daFase.find((p) => [p.mandante, p.visitante].includes(a.time) && [p.mandante, p.visitante].includes(b.time)) : undefined;
      // Com Título em aberto a chave ainda muda: ninguém passa de fase por enquanto.
      const vencedor =
        a.tipo === 'TIME' && b.tipo === 'FOLGA' && !ehParcial(m)
          ? { time: a.time, posicao: a.posicao }
          : acabou(partida, agora)
            ? { time: partida!.classificado!, posicao: posicaoDe(partida!.classificado!) }
            : null;
      return { titulo: v === 2 ? 'Final' : `${NOME_DO_JOGO[v] ?? nome} ${k + 1}`, a, b, ...(partida ? { partida } : {}), vencedor };
    });
    fases.push({ nome, rodada, jogos });
    lados = jogos.map((j): LadoDaChave => (j.vencedor ? { tipo: 'TIME', ...j.vencedor } : { tipo: 'VENCEDOR', de: j.titulo }));
  }
  return fases;
}

export const NOME_DO_TITULO: Record<TituloDoMundial, string> = { SUPERCOPA: 'Supercopa', A: 'Série A', COPA: 'Copa', B: 'Série B' };

/** "Série A da T3"; antes da Série B existir (T1 e T2), o Título é o da Liga. */
export const nomeDoTitulo = (t: { tipo: TituloDoMundial; temporada: number }): string => (t.tipo === 'A' && t.temporada < 3 ? `Liga da T${t.temporada}` : `${NOME_DO_TITULO[t.tipo]} da T${t.temporada}`);

/** "Copa da T3 (3) + Copa da T4 (3)": a conta dos pontos; do vice, os Títulos que ele perdeu. */
export const contaDosPontos = (x: MundialPublico['ranking'][number]): string => x.titulos.map((t) => `${x.vice ? 'Vice da ' : ''}${nomeDoTitulo(t)} (${PONTOS_DO_TITULO[t.tipo]})`).join(' + ');

/** Por que este Time está na frente do seguinte com os mesmos pontos; null se os pontos já decidem. */
export function desempate(m: MundialPublico, i: number): 'TITULOS' | 'RECENTE' | 'SORTEIO' | null {
  const [x, y] = [m.ranking[i], m.ranking[i + 1]];
  if (!x || !y || x.pontos !== y.pontos || !!x.vice !== !!y.vice) return null;
  return x.titulos.length !== y.titulos.length ? 'TITULOS' : x.recente !== y.recente ? 'RECENTE' : 'SORTEIO';
}
