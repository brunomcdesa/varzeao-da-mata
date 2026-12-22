/**
 * Escalação com onze em campo (T4, ADR-0148): 11 lugares nas vagas da Formação da T4, com o
 * mesmo rodízio da T3 (Craque, Limite de Partidas Fora, Presença, Resenha no Clássico, corte da
 * Formação, fixados primeiro). Vaga sem inscrito da Posição: primeiro o par vizinho, depois as
 * outras Posições de linha (COBERTURA_DA_VAGA_T4), por último o Jogador da Base. Todo mundo
 * que sobra vai para o Banco. As Habilidades novas nascem na virada (habilidadesNaViradaT4).
 */
import {
  COBERTURA_DA_VAGA_T4,
  FIXADOS_T4,
  FORMACAO_PADRAO_T4,
  POSICOES_T4,
  habilidadesDoPerfilT4,
  ovrT4,
  posicoesDaFormacaoT4,
  type Canto,
  type Escalacao,
  type FormacaoT4,
  type HabilidadesT4,
  type ItensEquipados,
  type PosicaoT4,
  type TimeId,
} from '@liga/shared';
import type { JogadorT4 } from '@liga/sim';
import type { Banco } from './banco.js';
import { LIMITE_FORA, lerDisponiveis, lerItens, ordemDoRodizio, type EscalacaoMontada, type RegrasDaEscalacao } from './escalacao.js';
import { OVR_BASE, habilidadesT4De } from './regras.js';

interface DisponivelT4 {
  id: string;
  username: string;
  apelido: string | null;
  numero: number | null;
  itens: ItensEquipados | null;
  feminina: boolean;
  posicao: PosicaoT4;
  ovr: number;
  habilidades: HabilidadesT4;
  jogos: number;
  ultimo: Date | null;
  inscritoEm: Date;
  fora: number;
  especializacao: string | null;
  canto: Canto | null;
}

/** Regras da Escalação da T4: as da T3, com a Formação de 11. */
export type RegrasDaEscalacaoT4 = Omit<RegrasDaEscalacao, 'formacao'> & { formacao?: FormacaoT4 };

export async function montarEscalacaoT4(
  banco: Banco,
  o: {
    time: TimeId;
    temporadaId: number;
    /** O 4-4-2 da Temporada (ADR-0203): mede quem a Formação escolhida cortou. */
    formacaoPadrao?: FormacaoT4;
    corte: Date;
    craque?: string | null;
    regras: RegrasDaEscalacaoT4;
    resenha?: ReadonlySet<string>;
    classico?: boolean;
    inscritosAte?: Date;
  },
): Promise<EscalacaoMontada> {
  const inscritosAte = o.inscritosAte && o.inscritosAte < o.corte ? o.inscritosAte : o.corte;
  const disponiveis = (await lerDisponiveis(banco, o, inscritosAte))
    .map((r): DisponivelT4 => {
      const posicao = r.posicao as PosicaoT4;
      return {
        id: r.id,
        username: r.username,
        apelido: r.apelido,
        numero: r.numero,
        itens: lerItens(r.itens),
        feminina: r.feminina === true,
        posicao,
        ovr: r.ovr,
        habilidades: habilidadesT4De(posicao, r.ovr, r.habilidades as Partial<HabilidadesT4> | string | null),
        jogos: Number(r.jogos),
        ultimo: r.ultimo ? new Date(r.ultimo) : null,
        inscritoEm: new Date(r.inscrito_em),
        fora: Number(r.fora),
        especializacao: r.especializacao,
        canto: r.canto,
      };
    })
    .filter((d) => !o.regras.suspensos.has(d.id));

  const limite = new Set(disponiveis.filter((d) => d.fora >= LIMITE_FORA).map((d) => d.id));
  const prioridade = new Set([...(o.classico ? (o.resenha ?? []) : []), ...o.regras.confirmados, ...(o.regras.cortados ?? [])]);
  // Até 5 fixados (ADR-0148), na ordem em que foram escolhidos.
  const fixados = new Set([...(o.regras.fixados ?? [])].slice(0, FIXADOS_T4));
  const ordem = (a: DisponivelT4, b: DisponivelT4) =>
    Number(fixados.has(b.id)) - Number(fixados.has(a.id)) || ordemDoRodizio(a as never, b as never, o.craque ?? null, prioridade, limite);
  const porPosicao = new Map<PosicaoT4, DisponivelT4[]>();
  for (const d of disponiveis) porPosicao.set(d.posicao, [...(porPosicao.get(d.posicao) ?? []), d]);
  for (const l of porPosicao.values()) l.sort(ordem);

  const padrao = o.formacaoPadrao ?? FORMACAO_PADRAO_T4;
  const formacao = o.regras.formacao ?? padrao;
  const vagas = posicoesDaFormacaoT4(formacao);
  // Quem a 4-4-2 teria posto em campo, para saber quem a Formação cortou (ADR-0044).
  const noPadrao = new Set(
    POSICOES_T4.flatMap((p) => (porPosicao.get(p) ?? []).slice(0, posicoesDaFormacaoT4(padrao).filter((x) => x === p).length).map((d) => d.id)),
  );
  const escolhidos: (DisponivelT4 | null)[] = vagas.map((p) => porPosicao.get(p)?.shift() ?? null);
  const foraDePosicao = new Set<number>();
  vagas.forEach((p, lugar) => {
    if (escolhidos[lugar]) return;
    for (const origem of COBERTURA_DA_VAGA_T4[p]) {
      const d = porPosicao.get(origem)?.shift();
      if (d) {
        escolhidos[lugar] = d;
        foraDePosicao.add(lugar);
        return;
      }
    }
  });

  const resenha = o.resenha ?? new Set<string>();
  const doJogador = (d: DisponivelT4, vaga: PosicaoT4, fora: boolean): JogadorT4 => ({
    jogadorId: d.id,
    posicao: vaga,
    // Fora de posição, o OVR sai pelos pesos da vaga da T4.
    ovr: fora ? ovrT4(vaga, d.habilidades) : d.ovr,
    habilidades: d.habilidades,
    ...(fora ? { posicaoDeOrigem: d.posicao } : {}),
    ...(d.especializacao && !fora ? { especializacao: d.especializacao as NonNullable<JogadorT4['especializacao']> } : {}),
    ...(d.canto ? { canto: d.canto } : {}),
    ...(resenha.has(d.id) ? { resenha: true } : {}),
  });
  const jogadores: JogadorT4[] = vagas.map((vaga, lugar) => {
    const d = escolhidos[lugar];
    return d ? doJogador(d, vaga, foraDePosicao.has(lugar)) : { jogadorId: null, posicao: vaga, ovr: OVR_BASE, habilidades: habilidadesDoPerfilT4(vaga, OVR_BASE) };
  });
  const emCampo = new Set(escolhidos.flatMap((d) => (d ? [d.id] : [])));
  const cortados = [...noPadrao].filter((id) => !emCampo.has(id));
  // Banco: todos que sobraram, na ordem da fila do rodízio (goleiro reserva incluído).
  const reservas = POSICOES_T4.flatMap((p) => porPosicao.get(p) ?? []).sort((a, b) => ordemDoRodizio(a as never, b as never, o.craque ?? null, prioridade, limite));
  const doBanco = reservas.map((r) => doJogador(r, r.posicao, false));
  const escalacao = { time: o.time, jogadores, ...(doBanco.length ? { banco: doBanco } : {}) } as unknown as Escalacao;
  return {
    escalacao,
    cortados,
    nomes: escolhidos.map((d) => (d ? `@${d.username}` : null)),
    apelidos: escolhidos.map((d) => d?.apelido ?? null),
    numeros: escolhidos.map((d) => d?.numero ?? null),
    itens: escolhidos.map((d) => d?.itens ?? null),
    femininas: escolhidos.map((d) => d?.feminina ?? false),
    ...(doBanco.length
      ? {
          nomesDoBanco: reservas.map((r) => `@${r.username}`),
          apelidosDoBanco: reservas.map((r) => r.apelido),
          numerosDoBanco: reservas.map((r) => r.numero),
          itensDoBanco: reservas.map((r) => r.itens),
          femininasDoBanco: reservas.map((r) => r.feminina),
        }
      : {}),
  };
}
