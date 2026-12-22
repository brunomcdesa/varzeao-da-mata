/**
 * Prévia do Mundial da Mata (ADR-0211), sem voz: o Resumo do dia das Quartas (placares e as
 * Semifinais de amanhã), o Resumo da Final (campeão com a estrela branca e os prêmios) e o fim do
 * Reels de uma Semifinal e da Final. Dados de exemplo.
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-mundial.ts <pasta>
 */
import { resolve } from 'node:path';
import type { MataMataDaPartida, TimeId } from '@liga/shared';
import { aberturaDoMataMata, desfechoDoMataMata } from '../src/narracao.js';
import { RoteiroResumo, narracaoDoResumo, type DadosDoResumo } from '../src/resumo.js';
import { gravarReels, gravarResumo } from './gravacao.js';
import { partidaT2 } from './partidasDasNovidades.js';

const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-mundial');
const estrelas = { TAT: { ouro: 1, prata: 0, supercopa: 1 }, ONC: { ouro: 2, prata: 0 }, CAP: { ouro: 1, prata: 0 }, SAG: { ouro: 0, prata: 0, bronze: 1 }, JAC: { ouro: 0, prata: 0, bronze: 1 }, LOB: { ouro: 0, prata: 1 } };
const base = { temporada: 5, fase: 'MATA_MATA' as const, tabela: [], novosContratados: [], totalNovos: 0, candidatos: [], estrelas };

async function resumo(nome: string, dados: DadosDoResumo): Promise<void> {
  const r = new RoteiroResumo(dados);
  for (const f of narracaoDoResumo(r)) console.log(`${nome}: ${f.texto}`);
  await gravarResumo(dados, { saida: resolve(pasta, `${nome}/${nome}.mp4`), previa: resolve(pasta, nome), instantes: r.segmentos.map((s) => Math.round((s.inicio + (s.fim - s.inicio) * 0.85) * 10) / 10) });
}

// 1) Dia das Quartas: 2 jogos (TAT e ONC de folga) e as Semifinais de amanhã.
await resumo('quartas', {
  ...base,
  rodada: 93,
  placares: [
    { mandante: 'SAG', visitante: 'JAC', golsMandante: 2, golsVisitante: 1, penaltis: null, hora: 17, etapa: 'MUNDIAL' },
    { mandante: 'CAP', visitante: 'LOB', golsMandante: 1, golsVisitante: 1, penaltis: { mandante: 4, visitante: 3 }, hora: 18, etapa: 'MUNDIAL' },
  ],
  final: [
    { mandante: 'TAT', visitante: 'SAG', hora: 17 },
    { mandante: 'ONC', visitante: 'CAP', hora: 18 },
  ],
  mundial: { edicao: 1, fase: 'Quartas', proxima: 'Semifinal' },
});

// 2) Dia da Final: campeão, estrela branca e os 4 prêmios.
const premio = (premio: 'CHUTEIRA' | 'GARCOM' | 'MURALHA' | 'LUVA', username: string, time: TimeId, posicao: 'ATA' | 'MEI' | 'ZAG' | 'GOL', valor: number, legenda: string) => ({ premio, username, time, posicao, valor, legenda });
await resumo('final', {
  ...base,
  rodada: 91,
  placares: [{ mandante: 'TAT', visitante: 'ONC', golsMandante: 2, golsVisitante: 1, penaltis: null, hora: 18, etapa: 'MUNDIAL' }],
  estrelas: { ...estrelas, TAT: { ...estrelas.TAT, mundial: 1 } },
  mundial: {
    edicao: 1,
    fase: 'Final',
    campeao: 'TAT',
    premios: [
      premio('CHUTEIRA', 'thiago.10', 'TAT', 'ATA', 4, '4 gols'),
      premio('GARCOM', 'duda10', 'ONC', 'MEI', 3, '3 assistências'),
      premio('MURALHA', 'ze.zagueiro', 'TAT', 'ZAG', 9, '9 desarmes'),
      premio('LUVA', 'muralha_da_onca', 'ONC', 'GOL', 0.67, '0,67 gol sofrido por jogo'),
    ],
  },
});

// 3) Fim do Reels: uma Semifinal e a Final.
for (const [nome, mataMata, subtitulo] of [
  ['semi', { etapa: 'SEMIFINAL', temporada: 5, serie: null, mundial: 'Semifinal' }, 'Mundial · Semifinal'],
  ['final-reels', { etapa: 'FINAL', temporada: 5, serie: null, mundial: 'Final' }, 'Mundial · Final'],
] as [string, MataMataDaPartida, string][]) {
  let p = partidaT2(1, 'TAT', 'ONC', { t3: 'NORMAL' });
  for (let s = 2; p.resultado.gols.mandante <= p.resultado.gols.visitante; s++) p = partidaT2(s, 'TAT', 'ONC', { t3: 'NORMAL' });
  p.resultado.vencedor = 'mandante';
  console.log(`Reels ${nome}:`, aberturaDoMataMata(mataMata, 'TAT', 'ONC', 1), '|', desfechoDoMataMata(mataMata, 'TAT', 'mandante'));
  await gravarReels({ ...p, mataMata, subtitulo, estrelas: { TAT: { ouro: 1, prata: 0, supercopa: 1, ...(nome === 'final-reels' ? { mundial: 1 } : {}) } } }, { saida: resolve(pasta, `${nome}/${nome}.mp4`), previa: resolve(pasta, nome) });
}
