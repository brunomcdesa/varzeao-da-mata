/**
 * Briga nos pontos corridos (ADR-0187): título nas duas Séries, acesso na B e queda na A. É a
 * mesma ideia da Briga pelo Mata-mata (ADR-0053 e ADR-0115), com a conta de "certo de verdade",
 * e vale quando a Briga da Partida traz `corridos`.
 */
import { RODADAS_DA_RETA_FINAL, brigaDaPartida, certezasNaTabela, type BrigaPeloMataMata, type JogoEmAberto, type LadoDaBriga, type LinhaDaBriga, type Necessidade, type PartidaParaBriga, type ResultadoDaPartida, type SituacaoNaBriga } from './briga.js';
import { certezasPorPontos } from './chances.js';
import { ordenarPontosCorridos } from './pontosCorridos.js';
import type { TimeId } from './index.js';

type Times = Record<LadoDaBriga, TimeId>;
type Placar = Record<LadoDaBriga, number>;
export type BrigaDosCorridos = 'TITULO' | 'ACESSO' | 'QUEDA';
type Situacoes = Map<TimeId, SituacaoNaBriga>;

/** Com mais jogos em aberto que isso, a conta é só pelos pontos (3 resultados por jogo pesam). */
const MAXIMO_NA_CONTA_EXATA = 10;
const RESULTADOS: readonly ResultadoDaPartida[] = ['mandante', 'empate', 'visitante'];
const MEMORIA = new WeakMap<BrigaPeloMataMata, Map<string, Situacoes>>();

function jogar(tabela: readonly LinhaDaBriga[], times: Times, gm: number, gv: number): LinhaDaBriga[] {
  return tabela.map((l) => {
    if (l.time !== times.mandante && l.time !== times.visitante) return l;
    const [pro, contra] = l.time === times.mandante ? [gm, gv] : [gv, gm];
    return { ...l, golsPro: l.golsPro + pro, saldo: l.saldo + pro - contra, vitorias: l.vitorias + (pro > contra ? 1 : 0), pontos: l.pontos + (pro > contra ? 3 : pro === contra ? 1 : 0) };
  });
}

/** Vagas de cada briga: 1 no título, as do acesso na B e as de quem fica na A. */
const vagasDa = (b: BrigaPeloMataMata, q: BrigaDosCorridos): number => (q === 'TITULO' ? 1 : q === 'ACESSO' ? b.corridos!.sobem : b.tabela.length - (b.caem ?? 0));

/** A segunda briga da tabela: acesso na B, queda na A; null se ninguém sobe nem cai. */
export const outraBriga = (b: BrigaPeloMataMata): 'ACESSO' | 'QUEDA' | null => (b.corridos?.sobem ? 'ACESSO' : b.caem ? 'QUEDA' : null);

/**
 * A situação de cada Time numa briga: GARANTIDO é campeão, subiu ou está salvo; ELIMINADO é sem
 * título, fora do acesso ou rebaixado. Sem `placar`, antes do Apito Inicial; com ele, "se acabar assim".
 */
export function situacoesNosCorridos(b: BrigaPeloMataMata, times: Times, qual: BrigaDosCorridos, placar: Placar | null, resultado?: ResultadoDaPartida): Situacoes {
  const doB = MEMORIA.get(b) ?? new Map<string, Situacoes>();
  MEMORIA.set(b, doB);
  const chave = `${times.mandante}|${times.visitante}|${qual}|${placar ? `${placar.mandante}x${placar.visitante}` : '-'}|${resultado ?? '-'}`;
  const pronta = doB.get(chave);
  if (pronta) return pronta;
  const vagas = vagasDa(b, qual);
  // Resultado sem placar conta como 1 a 0 (ou 0 a 0) só para os pontos: este jogo segue em aberto na conta exata.
  const tabela = placar ? jogar(b.tabela, times, placar.mandante, placar.visitante) : b.tabela;
  const aberto: JogoEmAberto[] = placar ? [] : [{ ...times, ...(resultado ? { fixo: RESULTADOS.indexOf(resultado) } : {}) }];
  const faltam: JogoEmAberto[] = [...aberto, ...b.depois];
  let r: Situacoes;
  if (!faltam.length) {
    // Tudo jogado: a ordem de verdade, com confronto direto e sorteio.
    const jogos = [...(b.corridos!.jogados ?? []), { mandante: times.mandante, visitante: times.visitante, gm: placar!.mandante, gv: placar!.visitante }];
    r = new Map(ordenarPontosCorridos(tabela, jogos).map((l, k) => [l.time, k < vagas ? 'GARANTIDO' : 'ELIMINADO']));
  } else if (faltam.filter((j) => j.fixo === undefined).length <= MAXIMO_NA_CONTA_EXATA) {
    r = certezasNaTabela(tabela, faltam, vagas);
  } else {
    const fixa = resultado ? jogar(tabela, times, resultado === 'mandante' ? 1 : 0, resultado === 'visitante' ? 1 : 0) : tabela;
    r = new Map([...certezasPorPontos(fixa, resultado ? b.depois : faltam, vagas)].map(([t, s]) => [t, s ?? 'DEPENDE']));
  }
  doB.set(chave, r);
  return r;
}

export interface FocoDoTime {
  briga: BrigaDosCorridos;
  /** Antes do Apito Inicial e, com placar, "se acabar assim". */
  antes: SituacaoNaBriga;
  agora: SituacaoNaBriga;
}

/**
 * De qual briga o Time está falando: do título enquanto ele pode ser campeão (ou já é); depois, do
 * acesso (B) ou da queda (A). Quem perde o título neste jogo e já subiu ou está salvo fala do título.
 */
export function focoDoTime(b: BrigaPeloMataMata, times: Times, lado: LadoDaBriga, placar: Placar | null): FocoDoTime {
  const t = times[lado];
  const titulo = { antes: situacoesNosCorridos(b, times, 'TITULO', null).get(t)!, agora: situacoesNosCorridos(b, times, 'TITULO', placar).get(t)! };
  const outra = outraBriga(b);
  if (!outra || titulo.antes === 'GARANTIDO' || (titulo.antes === 'DEPENDE' && titulo.agora !== 'ELIMINADO')) return { briga: 'TITULO', ...titulo };
  const o = { antes: situacoesNosCorridos(b, times, outra, null).get(t)!, agora: situacoesNosCorridos(b, times, outra, placar).get(t)! };
  return titulo.antes === 'DEPENDE' && o.antes === 'GARANTIDO' ? { briga: 'TITULO', ...titulo } : { briga: outra, ...o };
}

export function necessidadeNosCorridos(b: BrigaPeloMataMata, times: Times, lado: LadoDaBriga, qual: BrigaDosCorridos): Necessidade {
  const s = (r: ResultadoDaPartida) => situacoesNosCorridos(b, times, qual, null, r).get(times[lado])!;
  return { vitoria: s(lado), empate: s('empate'), derrota: s(lado === 'mandante' ? 'visitante' : 'mandante') };
}

/** O que a Partida vale: a maior briga em aberto entre os dois Times, ou null (cumpre tabela). */
export function oQueValeNosCorridos(b: BrigaPeloMataMata, times: Times): BrigaDosCorridos | null {
  const focos = (['mandante', 'visitante'] as const).map((l) => focoDoTime(b, times, l, null)).filter((f) => f.antes === 'DEPENDE').map((f) => f.briga);
  return focos.includes('TITULO') ? 'TITULO' : (focos[0] ?? null);
}

/** O campeão já certo, antes do Apito Inicial ou com este placar; null enquanto está em aberto. */
export function campeaoNosCorridos(b: BrigaPeloMataMata, times: Times, placar: Placar | null): TimeId | null {
  return [...situacoesNosCorridos(b, times, 'TITULO', placar)].find(([, s]) => s === 'GARANTIDO')?.[0] ?? null;
}

/**
 * A Briga de uma Partida da Liga de pontos corridos: nas 3 últimas Rodadas, todas; antes disso, só
 * a que pode dar o título a um dos dois Times.
 */
export function brigaNosCorridos(alvo: PartidaParaBriga, partidas: readonly PartidaParaBriga[], times: readonly TimeId[], serie: 'A' | 'B' | null, o: { sobem: number; caem: number }): BrigaPeloMataMata | null {
  const b = brigaDaPartida(alvo, partidas, times, serie, { ...(o.caem ? { caem: o.caem } : {}), corridos: { sobem: o.sobem } });
  if (!b || (b.rodada ?? Infinity) > (b.ultimaRodada ?? 0) - RODADAS_DA_RETA_FINAL) return b;
  const dois = { mandante: alvo.mandante, visitante: alvo.visitante };
  const daOTitulo = campeaoNosCorridos(b, dois, null) === null && (['mandante', 'visitante'] as const).some((l) => necessidadeNosCorridos(b, dois, l, 'TITULO').vitoria === 'GARANTIDO');
  return daOTitulo ? b : null;
}
