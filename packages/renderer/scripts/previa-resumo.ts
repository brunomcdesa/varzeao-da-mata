/**
 * Prévia do Resumo da Rodada com dados de exemplo, sem voz e sem vídeo (só quadros-chave).
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-resumo.ts <pasta> [--series]
 *
 * Com --series, a Rodada tem Série A e Série B (ADR-0017). Com --t2, no formato da T2 (ADR-0058):
 * A com 16 Times (8 jogos, dois por horário) e B com os 8 Times novos. Com --fim, mostra o
 * anúncio do fim da Temporada (campeão e Craque, e os da Série B com --series). Com --so-a, a T2
 * só com a Série A de 16 em dois Grupos (ADR-0064): um jogo por hora e uma tabela por Grupo.
 * Com --vinte (T4, ADR-0093 e ADR-0148), 20 Times e as 7 Posições: o dia da Fase do Clássico, com 10
 * jogos; com --vinte --liga, uma Rodada da Liga com as duas Séries de 10 e as Chances; com
 * --vinte --fim, a Seleção da Temporada.
 * Com --fim --apoiadores, o Resumo da Temporada com os créditos dos Apoiadores (ADR-0108).
 */
import { resolve } from 'node:path';
import { GRUPOS_DA_A_DE_16, TIMES_DA_SERIE_B, TIMES_FUNDADORES as FUNDADORES, TIMES_NOVOS as NOVOS, PENTEADOS, chancesDaTabela, rotuloDoCandidato, type Posicao, type Serie, type TimeId } from '@liga/shared';
import { estimarDuracao } from '../src/aoVivo.js';
import { RoteiroResumo, narracaoDoResumo, type DadosDoResumo } from '../src/resumo.js';
import { gravarResumo } from './gravacao.js';

const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-resumo');
const t2 = process.argv.includes('--t2');
const soA = process.argv.includes('--so-a');
const comSeries = !soA && (t2 || process.argv.includes('--series'));
// Na T2 (ADR-0058): A com os 16 e B com os 8 Times novos. Com --so-a (ADR-0062), só a A de 16.
const TIMES_FUNDADORES = t2 || soA ? [...FUNDADORES, ...NOVOS] : FUNDADORES;
const TIMES_NOVOS = t2 ? TIMES_DA_SERIE_B : NOVOS;

const linhas = (times: readonly TimeId[]) =>
  times.map((time, i) => ({ time, jogos: 3, pontos: 9 - i, vitorias: 3 - Math.floor(i / 3), saldo: 5 - i }));
const placares = (times: readonly TimeId[], serie: Serie) =>
  (soA ? [11, 12, 13, 14, 15, 16, 17, 18] : times.length > 8 ? [15, 15, 16, 16, 17, 17, 18, 18] : [12, 14, 16, 18]).map((hora, k) => ({ mandante: times[k * 2]!, visitante: times[k * 2 + 1]!, golsMandante: (k + 2) % 4, golsVisitante: k % 3, penaltis: null, hora, serie }));
const nomes = ['rafa.gol', 'bia_mata', 'duda10', 'leo.varzea', 'malu_fc', 'gui_oficial', 'nanda.jr', 'pedrinho', 'lari_gol', 'thiago.10'];
// O primeiro é um atacante que jogou na vaga de meia (ADR-0134): aparece pela vaga.
const posicoes: Posicao[] = ['MEI', 'MEI', 'GOL', 'ZAG', 'ATA'];
const candidatos = (times: readonly TimeId[], serie: Serie, base: number) =>
  posicoes.map((posicao, k) => {
    const numero = base + k + 1;
    return { numero, rotulo: rotuloDoCandidato(numero, comSeries), serie, username: nomes[numero - 1]!, time: times[k]!, posicao, ...(k === 0 ? { posicaoDeOrigem: 'ATA' as const } : {}), nota: k === 0 ? 10 : 9.1 - k * 0.4, gols: k === 0 ? 3 : posicao === 'ATA' ? 2 : 0 };
  });

// Destaques por Posição (ADR-0041): um por Posição em cada Série.
const destaques = (times: readonly TimeId[], serie: Serie): NonNullable<DadosDoResumo['destaques']> => [
  { posicao: 'GOL', serie, username: serie === 'A' ? 'muralha_da_onca' : 'goleirao.jac', time: times[1]!, nota: 9.3, numero: { valor: 7, legenda: 'defesas' } },
  { posicao: 'ZAG', serie, username: serie === 'A' ? 'ze.zagueiro' : 'xandao_zag', time: times[2]!, nota: 8.4, numero: { valor: 5, legenda: 'desarmes' } },
  { posicao: 'MEI', serie, username: serie === 'A' ? 'rafa.gol' : 'meio.campo', time: times[0]!, nota: 10, numero: { valor: 1, legenda: 'assistência' }, ...(serie === 'A' ? { posicaoDeOrigem: 'ATA' as const } : {}) },
  { posicao: 'ATA', serie, username: serie === 'A' ? 'thiago.10' : 'fa_do_jacare', time: times[4]!, nota: 8.6, numero: { valor: 3, legenda: 'gols' } },
];

const dados: DadosDoResumo = {
  temporada: 2,
  rodada: 3,
  fase: 'LIGA',
  placares: [...placares(TIMES_FUNDADORES, 'A'), ...(comSeries ? placares(TIMES_NOVOS, 'B') : [])],
  tabela: linhas(TIMES_FUNDADORES),
  ...(soA ? { caem: 4, grupos: (['CHAO', 'COPA'] as const).map((grupo) => ({ grupo, tabela: linhas(GRUPOS_DA_A_DE_16[grupo]) })) } : {}),
  ...(comSeries ? { tabelaB: linhas(TIMES_NOVOS) } : {}),
  novosContratados: [
    { username: 'fa_do_jacare', time: 'JAC', posicao: 'ATA' },
    { username: 'coruja.noturna', time: 'COR', posicao: 'GOL' },
  ],
  totalNovos: 2,
  candidatos: [...candidatos(TIMES_FUNDADORES, 'A', 0), ...(comSeries ? candidatos(TIMES_NOVOS, 'B', 5) : [])],
  destaques: [...destaques(TIMES_FUNDADORES, 'A'), ...(comSeries ? destaques(TIMES_NOVOS, 'B') : [])],
};

const craque = (username: string, time: TimeId, posicao: Posicao) => ({ username, time, posicao, notaMedia: 8.4, gols: 9, jogos: 9, votos: 41 });
const fim: DadosDoResumo = {
  temporada: 2,
  rodada: 9,
  fase: 'MATA_MATA',
  placares: [],
  tabela: [],
  novosContratados: [],
  totalNovos: 0,
  candidatos: [],
  campeao: 'ONC',
  ...(comSeries ? { campeaoB: 'COR' as TimeId, craqueDaTemporadaB: craque('coruja.noturna', 'COR', 'ATA') } : {}),
  craqueDaTemporada: craque('rafa.gol', 'CAP', 'MEI'),
  fimDaTemporada: {
    artilheiro: { username: 'rafa.gol', time: 'PRE', posicao: 'ATA', gols: 11 },
    proxima: { numero: 3, inicio: '2026-12-01' },
    // Com --apoiadores, os créditos dos Apoiadores (ADR-0108).
    ...(process.argv.includes('--apoiadores')
      ? { apoiadores: ['ana_da_mata', 'bia.gol', 'caio.varzea', 'duda10', 'edu_torcedor', 'fefe.fc', 'gui_oficial', 'helo.onca', 'iago.capivara', 'juju_zag', 'leo.varzea', 'malu_fc', 'nanda.jr', 'pedrinho'] }
      : {}),
  },
  destaques: [...destaques(TIMES_FUNDADORES, 'A'), ...(comSeries ? destaques(TIMES_NOVOS, 'B') : [])].map((d) => ({ ...d, nota: d.nota - 1.2 })),
};

// Resumo das Semifinais (ADR-0048): placares das Semifinais e a cartela "A Final".
const semis: DadosDoResumo = {
  ...dados,
  rodada: 8,
  fase: 'MATA_MATA',
  placares: [
    { mandante: 'ONC', visitante: 'TUC', golsMandante: 2, golsVisitante: 1, penaltis: null, hora: 14, ...(comSeries ? { serie: 'A' as Serie } : {}) },
    { mandante: 'CAP', visitante: 'TAT', golsMandante: 1, golsVisitante: 1, penaltis: { mandante: 4, visitante: 3 }, hora: 16, ...(comSeries ? { serie: 'A' as Serie } : {}) },
    ...(comSeries
      ? [
          { mandante: 'JAC' as TimeId, visitante: 'COR' as TimeId, golsMandante: 3, golsVisitante: 0, penaltis: null, hora: 14, serie: 'B' as Serie },
          { mandante: 'BOT' as TimeId, visitante: 'SUC' as TimeId, golsMandante: 0, golsVisitante: 2, penaltis: null, hora: 16, serie: 'B' as Serie },
        ]
      : []),
  ],
  tabela: [],
  final: [{ mandante: 'ONC', visitante: 'CAP', hora: 18, ...(comSeries ? { serie: 'A' as Serie } : {}) }, ...(comSeries ? [{ mandante: 'JAC' as TimeId, visitante: 'SUC' as TimeId, hora: 18, serie: 'B' as Serie }] : [])],
};

// Com --amistosos (ADR-0129): o Resumo das Semifinais com a cartela dos Amistosos do dia.
const comAmistosos: DadosDoResumo = {
  ...semis,
  amistosos: [
    { mandante: 'TAM', visitante: 'ARA', golsMandante: 3, golsVisitante: 1, penaltis: null, hora: 11 },
    { mandante: 'PRE', visitante: 'SAG', golsMandante: 1, golsVisitante: 1, penaltis: null, hora: 12 },
  ],
};
// Com --copa (ADR-0137): o dia de Quartas e Semifinais da Copa, uma cartela de placares por etapa e a Final da Copa.
const jogoDaCopa = (mandante: TimeId, visitante: TimeId, golsMandante: number, golsVisitante: number, hora: number, etapa: 'QUARTAS' | 'SEMIFINAL') =>
  ({ mandante, visitante, golsMandante, golsVisitante, penaltis: golsMandante === golsVisitante ? { mandante: 4, visitante: 2 } : null, hora, etapa });
const copa: DadosDoResumo = {
  ...dados,
  temporada: 3,
  rodada: 102,
  fase: 'MATA_MATA',
  tabela: [],
  destaques: [],
  placares: [
    jogoDaCopa('ONC', 'TUC', 2, 1, 11, 'QUARTAS'),
    jogoDaCopa('CAP', 'TAT', 1, 1, 12, 'QUARTAS'),
    jogoDaCopa('ARA', 'BOT', 0, 2, 13, 'QUARTAS'),
    jogoDaCopa('LEA', 'COR', 3, 2, 14, 'QUARTAS'),
    jogoDaCopa('ONC', 'CAP', 2, 0, 16, 'SEMIFINAL'),
    jogoDaCopa('BOT', 'LEA', 1, 2, 17, 'SEMIFINAL'),
  ],
  final: [{ mandante: 'ONC', visitante: 'LEA', hora: 18 }],
  proximaEtapa: 'FINAL',
};
// Com --vinte: 20 Times, Séries de 10 e a Seleção com as 7 Posições (T4).
const VINTE_A: TimeId[] = ['ONC', 'CAP', 'JAC', 'LOB', 'PRE', 'ARA', 'SAG', 'TUC', 'TAT', 'TAM'];
const VINTE_B: TimeId[] = ['GAT', 'RAT', 'ESC', 'ARN', 'LEA', 'SUC', 'TAR', 'BOT', 'BES', 'COR'];
const selecaoDaT4 = (times: readonly TimeId[], serie?: Serie): NonNullable<DadosDoResumo['destaques']> =>
  (
    [
      ['GOL', 'muralha_da_onca', 9, 'defesas'],
      ['ZAG', 'ze.zagueiro', 5, 'desarmes'],
      ['LAT', 'lateral.da.mata_oficial', 4, 'desarmes'],
      ['VOL', 'volante10', 6, 'desarmes'],
      ['MEI', 'bia_mata', 2, 'assistências'],
      ['PON', 'liso.da.ponta', 3, 'participações em gol'],
      ['ATA', 'thiago.10', 3, 'gols'],
    ] as const
  ).map(([posicao, username, valor, legenda], k) => ({ posicao, ...(serie ? { serie } : {}), username, time: times[k]!, nota: 9.6 - k * 0.2, numero: { valor, legenda }, ...(posicao === 'LAT' ? { posicaoDeOrigem: 'ZAG' as const } : {}) }));
const candidatosDaT4 = (times: readonly TimeId[], base: number, serie?: Serie): DadosDoResumo['candidatos'] =>
  (['PON', 'LAT', 'VOL', 'GOL', 'ATA'] as const).map((posicao, k) => ({ numero: base + k + 1, rotulo: rotuloDoCandidato(base + k + 1, !!serie), ...(serie ? { serie } : {}), username: nomes[base + k]!, time: times[k]!, posicao, ...(k === 1 ? { posicaoDeOrigem: 'ZAG' as const } : {}), nota: 9.6 - k * 0.3, gols: posicao === 'PON' ? 2 : posicao === 'ATA' ? 1 : 0 }));
const CLASSICOS: [TimeId, TimeId][] = [['ONC', 'LEA'], ['CAP', 'SUC'], ['JAC', 'TAT'], ['LOB', 'TAM'], ['PRE', 'TAR'], ['ARA', 'BOT'], ['SAG', 'BES'], ['TUC', 'COR'], ['GAT', 'RAT'], ['ESC', 'ARN']];
const aparenciasDaT4: DadosDoResumo['aparencias'] = { bia_mata: { pele: '#8D5524', cabelo: '#2B1B12', penteado: PENTEADOS.at(-1)!, boneco: 'FEMININO' } };
const jogosDaSerie = (times: readonly TimeId[], serie: Serie, h0: number) => Array.from({ length: 5 }, (_, k) => ({ mandante: times[k * 2]!, visitante: times[k * 2 + 1]!, golsMandante: (k + 2) % 4, golsVisitante: k % 3, penaltis: null, hora: h0 + k, serie }));
const chancesDaSerie = (times: readonly TimeId[], serie: Serie): NonNullable<DadosDoResumo['chances']>[number] => {
  const tabela = linhas(times).map((l, k) => ({ ...l, jogos: 6, pontos: 16 - k, golsPro: 12 - k }));
  const faltam = [0, 1, 2].flatMap((r) => Array.from({ length: 5 }, (_, k) => ({ mandante: times[k]!, visitante: times[5 + ((k + r) % 5)]! })));
  const caem = serie === 'A' ? 2 : 0;
  return { serie, classificam: 4, caem, times: chancesDaTabela(tabela, faltam, { classificam: 4, caem }) };
};
const vinteCopa: DadosDoResumo = {
  ...dados,
  temporada: 4,
  rodada: 101,
  fase: 'MATA_MATA',
  tabela: [],
  copaDeVinte: true,
  aparencias: aparenciasDaT4!,
  novosContratados: [
    { username: 'ponta.nova', time: 'GAT', posicao: 'PON' },
    { username: 'lateral_esquerdo', time: 'ESC', posicao: 'LAT' },
    { username: 'bia_mata', time: 'RAT', posicao: 'VOL' },
  ],
  totalNovos: 3,
  placares: CLASSICOS.map(([mandante, visitante], k) => {
    const [gm, gv] = [(k + 1) % 4, k % 3];
    return { mandante, visitante, golsMandante: gm, golsVisitante: gv, penaltis: gm === gv ? { mandante: 4, visitante: 3 } : null, hora: 9 + k, etapa: 'CLASSICO' as const };
  }),
  candidatos: candidatosDaT4(VINTE_A, 0),
  destaques: selecaoDaT4(VINTE_A),
  // Ranking da Copa (ADR-0182): quem vai direto às Quartas e a Repescagem.
  destinosDaCopa: {
    direto: ['COR', 'PRE', 'ONC', 'BOT', 'JAC', 'CAP'],
    repescagem: [{ mandante: 'SAG', visitante: 'ESC', hora: 17 }, { mandante: 'TAM', visitante: 'RAT', hora: 18 }],
  },
};
// Com --vinte --t5 (ADR-0186): a ordem é a do saldo de gols no Clássico.
const vinteCopaT5: DadosDoResumo = { ...vinteCopa, temporada: 5, destinosDaCopa: { direto: ['JAC', 'BES', 'RAT', 'CAP', 'BOT', 'TAM'], repescagem: [{ mandante: 'PRE', visitante: 'ESC', hora: 17 }, { mandante: 'ONC', visitante: 'TUC', hora: 18 }] } };
const vinteLiga: DadosDoResumo = {
  ...vinteCopa,
  destinosDaCopa: undefined as never,
  rodada: 6,
  fase: 'LIGA',
  caem: 2,
  placares: [...jogosDaSerie(VINTE_A, 'A', 14), ...jogosDaSerie(VINTE_B, 'B', 9)],
  tabela: linhas(VINTE_A),
  tabelaB: linhas(VINTE_B),
  chances: [chancesDaSerie(VINTE_A, 'A'), chancesDaSerie(VINTE_B, 'B')],
  candidatos: [...candidatosDaT4(VINTE_A, 0, 'A'), ...candidatosDaT4(VINTE_B, 5, 'B')],
  destaques: [...selecaoDaT4(VINTE_A, 'A'), ...selecaoDaT4(VINTE_B, 'B')],
};
const vinteFim: DadosDoResumo = { ...fim, temporada: 4, campeaoB: 'GAT', craqueDaTemporadaB: craque('bia_mata', 'GAT', 'LAT'), aparencias: aparenciasDaT4!, destaques: [...selecaoDaT4(VINTE_A, 'A'), ...selecaoDaT4(VINTE_B, 'B')] };
const vinte = process.argv.includes('--fim') ? vinteFim : process.argv.includes('--liga') ? vinteLiga : process.argv.includes('--t5') ? vinteCopaT5 : vinteCopa;
const escolhidos = process.argv.includes('--vinte') ? vinte : process.argv.includes('--copa') ? copa : process.argv.includes('--fim') ? fim : process.argv.includes('--amistosos') ? comAmistosos : process.argv.includes('--semis') ? semis : dados;
// Alguns com apelido, outros sem (fica o @), como na Liga (ADR-0237).
const APELIDOS: Record<string, string> = { muralha_da_onca: 'Paredão', 'lateral.da.mata_oficial': 'Foguetinho', volante10: 'Tonhão', bia_mata: 'Bia', 'thiago.10': 'Thiaguinho', 'rafa.gol': 'Rafinha', 'ponta.nova': 'Juca', fa_do_jacare: 'Jacarezinho' };
const comApelido = <T extends { username: string }>(j: T): T => ({ ...j, ...(APELIDOS[j.username] ? { apelido: APELIDOS[j.username] } : {}) });
escolhidos.destaques = escolhidos.destaques?.map(comApelido) ?? [];
escolhidos.novosContratados = escolhidos.novosContratados.map(comApelido);
if (escolhidos.fimDaTemporada?.artilheiro) escolhidos.fimDaTemporada.artilheiro = comApelido(escolhidos.fimDaTemporada.artilheiro);
// Um quadro no fim de cada cartela (as do Resumo têm todas o mesmo tipo de segmento).
const fimDasCartelas = new RoteiroResumo(escolhidos).segmentos.map((s) => Math.round((s.inicio + (s.fim - s.inicio) * 0.85) * 10) / 10);
for (const f of narracaoDoResumo(new RoteiroResumo(escolhidos))) console.log(`  ${estimarDuracao(f.texto).toFixed(1).padStart(5)} s  ${f.texto}`);
await gravarResumo(escolhidos, { saida: resolve(pasta, 'resumo.mp4'), previa: pasta, instantes: [2, ...fimDasCartelas] } /* t-002.0 = capa do Reels (CAPA_DO_RESUMO_MS) */);
