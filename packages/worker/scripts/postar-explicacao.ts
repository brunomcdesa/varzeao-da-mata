/**
 * Reels que explica a Escalação (rodízio por Posição), em dois passos, para conferir antes:
 *
 *   pnpm postar-explicacao --gravar [--copia arquivo.mp4] [--exemplo CAP]   grava com os Elencos de agora
 *   pnpm postar-explicacao --postar --video <link do R2>                      publica com a legenda
 *   pnpm postar-explicacao --so-legenda
 *
 * Os números dos Elencos são lidos do banco na hora de gravar; o vídeo mostra "situação em
 * <dia> às <hora>" e a legenda avisa que eles mudam a cada Inscrição.
 */
import { TIMES, TIMES_FUNDADORES, type Posicao, type TimeId } from '@liga/shared';
import { contarElencos, exemploPadrao } from '@liga/renderer/explicacao';
import { comBanco, reelsAMao, sair } from './postarReels.js';

const LEGENDA = [
  '🤔 Se inscreveu e ficou fora do jogo? Não é bug: é o rodízio!',
  '',
  'Como funciona a Escalação:',
  '⚽ Cada time joga com 7: 1 goleiro, 2 zagueiros, 2 meias e 2 atacantes. A disputa é dentro da sua posição.',
  '⏰ A Escalação fecha 30 min antes do jogo. Se inscreveu depois? Entra no próximo jogo do seu time.',
  '🔁 Entra primeiro o Craque da Rodada anterior. Depois, quem jogou menos na temporada. Empatou? Quem está há mais tempo sem jogar.',
  '🆕 Chegou agora? Com 0 jogos, você entra antes de quem já jogou.',
  '🔄 Transferiu? Seus jogos vão junto para o time novo.',
  '',
  '📊 Os números do vídeo mostram a situação no momento da postagem. Os elencos mudam a cada inscrição: confira no site (link na bio).',
  '',
  'Quer jogar mais? Comenta ENTRO + time + uma posição com vaga 👇',
  '',
  '#varzeaodamata #futebol #varzea',
].join('\n');

await reelsAMao({
  nome: 'explicacao-escalacao',
  capaEmMs: 2000,
  opcoes: { exemplo: undefined },
  lerDados: (opcoes) =>
    comBanco(async (banco) => {
      const temporada = (await banco.query<{ numero: number }>(`SELECT numero FROM temporada WHERE status <> 'ENCERRADA' ORDER BY numero DESC LIMIT 1`)).rows[0]?.numero ?? sair('Nenhuma Temporada em andamento.');
      const jogadores = (await banco.query<{ time: TimeId; posicao: Posicao }>(`SELECT time_id AS time, posicao FROM jogador WHERE NOT banido`)).rows;
      const elencos = contarElencos(jogadores, temporada >= 2 ? [...TIMES] : [...TIMES_FUNDADORES]);
      const exemplo = (opcoes.exemplo?.toUpperCase() as TimeId | undefined) ?? exemploPadrao(elencos);
      console.log(`Temporada ${temporada} · ${jogadores.length} Jogadores · exemplo ${exemplo}`);
      for (const [t, e] of Object.entries(elencos)) console.log(`  ${t}  GOL ${e.GOL}  ZAG ${e.ZAG}  MEI ${e.MEI}  ATA ${e.ATA}`);
      return { temporada, rodadas: 7, situacaoEm: new Date().toISOString(), elencos, exemplo };
    }),
  legenda: LEGENDA,
  gravar: (g, dados, o) => g.gravarExplicacao(dados, o),
});
