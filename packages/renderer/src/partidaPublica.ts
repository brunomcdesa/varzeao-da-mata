/**
 * A Timeline de uma Partida como ela sai no JSON público (Ao Vivo, Replay e os Avisos do App).
 * Fica aqui para o site e a borda montarem exatamente os mesmos instantes de lance.
 */
import { duracaoAoVivoDaPartidaMs, habilidadesDoPerfil, type Escalacao, type EscalacaoPublica, type MomentosDoAoVivo, type PartidaPublica } from '@liga/shared';
import type { ResultadoPartida } from '@liga/sim';
import { Timeline, VELOCIDADE_AO_VIVO } from './timeline.js';

export const paraEscalacao = (e: EscalacaoPublica): Escalacao => ({
  time: e.time,
  jogadores: [...e.jogadores]
    .sort((a, b) => a.lugar - b.lugar)
    .map((j) => ({ jogadorId: j.jogadorId, posicao: j.posicao, ovr: j.ovr, habilidades: j.habilidades ?? habilidadesDoPerfil(j.posicao, j.ovr) })),
  // Banco (ADR-0061): a Timeline precisa dele para mostrar quem entrou no intervalo.
  ...(e.banco?.length
    ? { banco: [...e.banco].sort((a, b) => a.lugar - b.lugar).map((j) => ({ jogadorId: j.jogadorId, posicao: j.posicao, ovr: j.ovr, habilidades: j.habilidades ?? habilidadesDoPerfil(j.posicao, j.ovr) })) }
    : {}),
});

/** Os da Escalação na ordem do "ocupante" (titulares e depois o Banco), para nomes e apelidos (ADR-0061). */
export const todosDaEscalacao = (e: EscalacaoPublica) => [...[...e.jogadores].sort((a, b) => a.lugar - b.lugar), ...[...(e.banco ?? [])].sort((a, b) => a.lugar - b.lugar)];

export function timelineDaPartida(p: Pick<PartidaPublica, 'resultado' | 'escalacoes' | 'torcida'>): Timeline | null {
  if (!p.resultado || !p.escalacoes) return null;
  return new Timeline(p.resultado as ResultadoPartida, { mandante: paraEscalacao(p.escalacoes.mandante), visitante: paraEscalacao(p.escalacoes.visitante) }, p.torcida ? { torcida: p.torcida } : {});
}

/**
 * Em que instante do Ao Vivo cada gol aparece na tela, o fim do Ao Vivo e o placar final.
 * É o que a borda usa para os Avisos do App (ADR-0042).
 */
export function momentosDoAoVivo(p: Pick<PartidaPublica, 'resultado' | 'escalacoes' | 'torcida' | 'fase'> & { longa?: boolean; intervalo?: boolean }): MomentosDoAoVivo | null {
  const tl = timelineDaPartida(p);
  if (!tl) return null;
  const placar = { mandante: 0, visitante: 0 };
  const gols: MomentosDoAoVivo['gols'] = [];
  for (const j of [...tl.janelas].sort((a, b) => a.resolucao - b.resolucao)) {
    if (j.lance.tipo !== 'GOL') continue;
    placar[j.lance.ataque]++;
    gols.push({ lado: j.lance.ataque, emMs: Math.round((j.resolucao / VELOCIDADE_AO_VIVO) * 1000), placar: { ...placar } });
  }
  const r = p.resultado as ResultadoPartida;
  return {
    gols,
    // Partida longa (ADR-0161): o resultado da T4 já diz; o campo da Partida vale também.
    fimMs: duracaoAoVivoDaPartidaMs({ fase: p.fase, longa: p.longa || (p.resultado as ResultadoPartida).longa === true, intervalo: p.intervalo || (p.resultado as ResultadoPartida).intervalo === true }),
    placar: { mandante: r.gols.mandante, visitante: r.gols.visitante },
    ...(r.penaltis ? { penaltis: { mandante: r.penaltis.placar.mandante, visitante: r.penaltis.placar.visitante } } : {}),
  };
}
