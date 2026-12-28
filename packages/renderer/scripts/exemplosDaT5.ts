/**
 * O que os Reels de novidades da T5 mostram do jogo: um lance de cada Jogada, de Partidas de exemplo
 * (sempre as mesmas, com apelidos inventados), e a folha de quadros da Visão 3D.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JOGADA_DA_FORMACAO_T5, QUATRO_QUATRO_DOIS_T5, habilidadesDoPerfilT4, posicoesDaFormacaoT4, type FormacaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type LanceT4 } from '@liga/sim';
import { TELAS_DA_CONTA, type DadosDasNovidadesT5, type LanceDeExemplo, type ReelsDaT5, type TelaDaConta } from '../src/novidadesT5.js';
import { Timeline } from '../src/timeline.js';
import type { PartidaParaVideo } from '../src/video.js';

/** Como a folha foi montada (`folha-3d.ts`). */
export const FOLHA_3D = { colunas: 12, quadros: 132, fps: 15, arquivo: fileURLToPath(new URL('../video/gol-3d.jpg', import.meta.url)) } as const;

const APELIDOS = ['Rafa', 'Bia', 'Duda', 'Leo', 'Malu', 'Gui', 'Nanda', 'Pedrinho', 'Lari', 'Thiago', 'Carol', 'Vini', 'Ju', 'Digo', 'Mel', 'Caio', 'Babi', 'Tuca', 'Fefe', 'Nico', 'Zeca', 'Lulu'];

const escalacao = (time: TimeId, f: FormacaoT4): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfilT4(posicao, 70) })),
});

/** Uma Partida de 11 com as regras da T5. */
export function partidaDaT5(seed: number, mandante: readonly [TimeId, FormacaoT4], visitante: readonly [TimeId, FormacaoT4]): PartidaParaVideo {
  const escalacoes = { mandante: escalacao(...mandante), visitante: escalacao(...visitante) };
  const resultado = simularPartidaT4({ ...escalacoes, seed, fase: 'LIGA', formacao: { mandante: mandante[1], visitante: visitante[1] }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true });
  const [a, b] = [APELIDOS.slice(0, 11), APELIDOS.slice(11)];
  return { resultado, escalacoes, nomes: { mandante: a, visitante: b }, apelidos: { mandante: a, visitante: b } } as unknown as PartidaParaVideo;
}

/** O primeiro gol que saiu da Jogada da Formação. */
function lanceDaFormacao(f: FormacaoT4, time: TimeId, rival: TimeId): LanceDeExemplo {
  const jogada = JOGADA_DA_FORMACAO_T5[f]!;
  for (let seed = 1; seed < 200; seed++) {
    const partida = partidaDaT5(seed, [time, f], [rival, QUATRO_QUATRO_DOIS_T5]);
    const tl = new Timeline(partida.resultado, partida.escalacoes);
    const j = tl.janelas.find(({ lance }) => {
      const l = lance as unknown as LanceT4;
      return l.jogada?.tipo === jogada && l.jogada.lado === 'mandante' && l.tipo === 'GOL';
    });
    if (j) return { jogada, partida, chave: j.resolucao };
  }
  throw new Error(`Nenhum lance de exemplo com ${jogada}`);
}

const dataUrl = (arquivo: string, tipo: 'png' | 'jpeg') => `data:image/${tipo};base64,${readFileSync(arquivo).toString('base64')}`;
const telasDaConta = () =>
  Object.fromEntries(TELAS_DA_CONTA.map((t) => [t, dataUrl(fileURLToPath(new URL(`../video/telas-da-conta/${t}.png`, import.meta.url)), 'png')])) as Record<TelaDaConta, string>;

export function dadosDasNovidadesT5(reels: ReelsDaT5, quando: Pick<DadosDasNovidadesT5, 'ligaEm' | 'mundialAs'>): DadosDasNovidadesT5 {
  const { arquivo, ...folha } = FOLHA_3D;
  return {
    reels,
    ...quando,
    ...(reels === 'CONTA' ? { telas: telasDaConta() } : {}),
    ...(reels === 'CAMPO' ? { lances: [lanceDaFormacao('3-4-3', 'TUC', 'ONC'), lanceDaFormacao('4-3-3 (2)', 'CAP', 'JAC'), lanceDaFormacao('4-2-4', 'ARA', 'LEA')] } : {}),
    ...(reels === 'ASSISTIR' ? { gol3d: { ...folha, imagem: dataUrl(arquivo, 'jpeg') } } : {}),
  };
}
