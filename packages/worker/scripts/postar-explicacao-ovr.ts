/**
 * Reels que explica o OVR (de onde vem, o que faz subir, a Resenha e como jogar mais), com as
 * regras da Temporada 1, em dois passos, para conferir antes:
 *
 *   pnpm postar-explicacao-ovr --gravar [--copia arquivo.mp4] [--time CAP]   grava com a voz do Narrador
 *   pnpm postar-explicacao-ovr --postar --video <link do R2>                 publica com a legenda
 *   pnpm postar-explicacao-ovr --so-legenda
 *
 * Os números do vídeo vêm das regras do jogo (não do banco).
 */
import { TIMES, type TimeId } from '@liga/shared';
import { PARAMETROS } from '@liga/sim';
import { CORTE_MINUTOS } from '../src/index.js';
import { reelsAMao, sair } from './postarReels.js';

const BONUS = Math.round((PARAMETROS.multiplicadorResenha - 1) * 100);

const LEGENDA = [
  '📈 Quer ver o seu OVR subir? A partir de agora ele pesa mais em cada lance!',
  '',
  'Como funciona:',
  '🧮 O OVR é a média das suas 5 Habilidades (Finalização, Passe, Drible, Defesa e Goleiro), com o peso da sua posição.',
  '⚽ Cada ação no jogo mexe numa Habilidade: gol sobe Finalização, assistência sobe Passe, desarme e bloqueio sobem Defesa, defesa sobe Goleiro.',
  '📉 Chute pra fora, bola perdida e gol sofrido fazem cair.',
  '🔒 Só evolui quem joga (ficou fora? não perde nada), no máximo 2 pontos por Habilidade por jogo. No Clássico vale em dobro.',
  '',
  `🆕 NOVIDADE, a Resenha: comente no Reels do último jogo do seu time, até ${CORTE_MINUTOS} min antes do próximo jogo. Se você for escalado, suas Habilidades sobem ${BONUS}% mais rápido nesse jogo. Um comentário basta.`,
  '',
  'Para jogar mais vezes:',
  '🎯 Escolha uma posição com vaga (menos fila no rodízio).',
  '🔄 Use a sua Transferência: comente TRANSFERIR + time ou posição (uma por temporada).',
  '⭐ O Craque da Rodada tem lugar garantido no jogo seguinte: peça votos no Resumo da Rodada.',
  '',
  'Suas Habilidades e o seu histórico estão no site (link na bio).',
  '',
  '#varzeaodamata #futebol #varzea',
].join('\n');

await reelsAMao({
  nome: 'explicacao-ovr',
  capaEmMs: 2500,
  opcoes: { time: 'CAP' },
  lerDados: async (opcoes) => {
    const time = opcoes.time!.toUpperCase() as TimeId;
    return TIMES.includes(time) ? time : sair(`Time desconhecido: ${time}`);
  },
  legenda: LEGENDA,
  gravar: (g, time, o) => g.gravarExplicacaoOvr({ time, multiplicadorResenha: PARAMETROS.multiplicadorResenha, corteMinutos: CORTE_MINUTOS }, o),
});
