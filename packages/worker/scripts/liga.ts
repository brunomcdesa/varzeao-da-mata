/**
 * A Liga rodando no seu computador, sem Instagram e sem servidor.
 *
 *   pnpm liga temporada [--inicio 2026-11-07]        cria a Temporada (7 Rodadas, 12h/14h/16h/18h)
 *   USUARIO=fulano pnpm liga consultar-jogador     só leitura: Time, Temporadas jogadas, saldo e extrato de Moedas
 *   USUARIO=fulano pnpm liga historico-do-jogador  só leitura: Atividade (última ação da pessoa); OVR e Habilidades jogo a jogo; Transferências, Convites e Trocas casadas, com prazos, respostas e Avisos
 *   pnpm liga historico-do-jogador                 (sem USUARIO) só leitura: Atividade da Liga inteira, dos mais parados aos mais ativos, e Posições em falta por Time
 *   USUARIO=fulano pnpm liga remover               remove um Jogador que ainda não jogou
 *   USUARIO=fulano TIME=onca POSICAO=zagueiro pnpm liga mover   muda o Time à mão (ADR-0029)
 *   DE=velho PARA=novo pnpm liga troca-de-conta [--gravar]   passa o Jogador para outra conta (ADR-0125)
 *   pnpm liga rebalancear [--gravar]                Rebalanceamento da T2 (ADR-0036); sem --gravar só mostra o plano
 *   pnpm liga limite-por-posicao [--gravar]         Move o excedente do Limite por Posição (ADR-0080); sem --gravar só mostra
 *   USUARIO=fulano VALOR=15,00 pnpm liga apoiador [--gravar]   Apoio (ADR-0168): registra aprovado um Pix achado no extrato sem aviso
 *   pnpm liga recuperar-fila [--gravar]             inscreve quem saiu da Fila de espera na virada (ADR-0172); sem --gravar só mostra
 *   USUARIO=fulano pnpm liga tirar-da-fila [--gravar]   tira alguém da Fila de espera; sem --gravar só mostra
 *   pnpm liga recompensa-t1 [--gravar]              Selo e Piso da Temporada 1 (ADR-0047); sem --gravar só mostra quem sobe
 *   USUARIO=fulano pnpm liga capitao [--gravar]     Capitão à mão do Time do Jogador (ADR-0079)
 *   TIME=onca pnpm liga capitao [--gravar]          tira o Capitão à mão: a faixa volta à regra de mais Partidas
 *   TIME=onca pnpm liga vetar-uniforme [--gravar]   volta o uniforme do Time ao de antes da última troca (ADR-0153)
 *   USUARIO=fulano OVR=72 pnpm liga ovr [--gravar]  OVR à mão (ADR-0079): todas as Habilidades na mesma proporção
 *   USUARIO=fulano pnpm liga vincular-conta        liga o Jogador da DM (id provisório) à conta do Instagram
 *   USUARIO=fulano pnpm liga link-de-vinculo       manda na DM um link que vincula o navegador ao Jogador (ADR-0082)
 *   USUARIO=fulano TIME=onca pnpm liga tecnico [--gravar]  aprova o Técnico do Time e manda o link de Vínculo na DM (ADR-0111)
 *   TIME=onca pnpm liga tecnico [--gravar]          tira o Técnico do Time
 *   pnpm liga webhook-mensagens [--gravar]         mostra (e com --gravar faz) a inscrição da conta no webhook `messages` (ADR-0083)
 *   pnpm liga corrigir-trocas-de-posicao            devolve o OVR de quem trocou de posição pela regra antiga (ADR-0030)
 *   pnpm liga corrigir-ovr-fora-de-posicao          devolve o OVR da Posição a quem ficou com o da vaga (ADR-0098)
 *   TIME=jacare USUARIO=jacareacc pnpm liga perfil-do-time [--gravar]  Perfil do Time oficial (ADR-0100); sem USUARIO, tira
 *   pnpm liga afastar-perfis-do-time [--gravar]     tira do jogo os Jogadores que são Perfil do Time (ADR-0145)
 *   USUARIO=jacareacc pnpm liga testar-colaborador  cria (sem publicar) um Reels com colaborador, para conferir a permissão (ADR-0100)
 *   pnpm liga comentarios                          os comentários lidos e o resultado de cada um
 *   pnpm liga ideias                               só leitura: comentários e curtidas do Reels de ideias (ADR-0196)
 *   pnpm liga refazer-amistosos [--dia AAAA-MM-DD] [--gravar]  refaz os Amistosos do dia com o rodízio (ADR-0138)
 *   pnpm liga stories-do-dia [--dia AAAA-MM-DD] [--video] --previa pasta   artes de Stories: jogos do dia e Vagas (ADR-0126)
 *   pnpm liga mudar-inicio-da-liga --inicio 2026-12-20 [--gravar]  muda o 1º dia da Fase de Liga (ADR-0178); sem --gravar só mostra
 *   pnpm liga mudar-inicio --inicio 2026-11-08      antecipa/adia a Temporada (antes do 1º jogo)
 *   pnpm liga inscricoes-de-teste [--quantidade 40]  "comentários" ENTRO de seguidores fictícios
 *   pnpm liga comentar --de rafa "ENTRO CAPIVARA ATA"
 *   pnpm liga jogar [--rodada N] [--sem-video]       roda as Partidas da próxima Rodada (e grava os Reels)
 *   pnpm liga resumo [--rodada N] [--previa pasta]   grava o Reels do Resumo da Rodada
 *   pnpm liga site [--agora 2026-11-07T21:00:00Z]    exporta os JSON do site (packages/site/public/dados)
 *   pnpm liga tabela | elencos | status
 *
 * O banco fica em .cache/liga-local (PGlite). Com DATABASE_URL definida, usa esse Postgres.
 * Os vídeos vão para ~/varzeao-videos (mude com --pasta). Chaves de voz vêm do .env da raiz.
 */
import { vetarUniforme } from '../src/uniforme.js';
import { corrigirOvrForaDePosicao, trocasDepoisDeJogoFora } from '../src/foraDePosicao.js';
import { refazerAmistososDoDia } from '../src/amistosos.js';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { FALA_DO_TIME, IDENTIDADE, lerValorEmReais, TIMES, type Posicao, type TimeId } from '@liga/shared';
import { trocasFechadasAgora } from '../src/coletar.js';
import { mudarInicioDaLiga } from '../src/calendario.js';
import { recuperarFila, tirarDaFila } from '../src/recuperarFila.js';
import { criarRng } from '@liga/sim';
import {
  conectar,
  prepararBanco,
  criarTemporada,
  dadosDoResumo,
  escreverSite,
  exportarSite,
  craqueDaRodada,
  fecharRodada,
  processarComentario,
  destinoAMao,
  moverJogador,
  rebalancear,
  recompensarT1,
  forcarCapitao,
  tirarCapitao,
  forcarOvr,
  habilidadesNoLog,
  avisoDoRemanejado,
  corrigirLimitePorPosicao,
  avisoDaCorrecao,
  vincularConta,
  criarLinkDeVinculo,
  mensagemDoLink,
  nuvemDoAmbiente,
  corrigirTrocasDePosicao,
  jogadorPeloUsername,
  interpretar,
  rodadaEmVotacao,
  rodarPartida,
  definirPerfilDoTime,
  afastarPerfisDoTime,
  type PerfilDoTimeAfastado,
  tirarPerfilDoTime,
  tokenGuardado,
  lerMuralDeIdeias,
  tabelaDoMural,
  Instagram,
  tabela,
  aprovarTecnico,
  janelaDoTecnico,
  tecnicoDoTime,
  deixarCargo,
  voltarDoCargo,
  desfazerTecnico,
  citacoes,
  type Banco,
  type DadosDoVideo,
} from '../src/index.js';
import { registrarApoioManual } from '../src/apoioAvulso.js';
import { trocarDeConta } from '../src/trocaDeConta.js';
import { consultarJogador } from '../src/consultaJogador.js';
import { atividadeDaLiga } from '../src/atividadeDaLiga.js';
import { historicoDoJogador } from '../src/historicoDoJogador.js';
import { KV } from '../src/nuvem.js';
import { bancoLocal } from './banco-local.js';

const raizRepo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
try {
  process.loadEnvFile(join(raizRepo, '.env'));
} catch {
  /* sem .env */
}

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    inicio: { type: 'string' },
    seed: { type: 'string' },
    quantidade: { type: 'string', default: '40' },
    de: { type: 'string' },
    rodada: { type: 'string' },
    'sem-video': { type: 'boolean', default: false },
    pasta: { type: 'string', default: join(homedir(), 'varzeao-videos') },
    previa: { type: 'string' },
    agora: { type: 'string' },
    dia: { type: 'string' },
    video: { type: 'boolean', default: false },
    gravar: { type: 'boolean', default: false },
  },
});
const [comando, ...resto] = positionals;

const hojeEmBrasilia = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
const amanha = () => new Date(Date.now() - 3 * 3600_000 + 24 * 3600_000).toISOString().slice(0, 10);
const nomeCurto = (t: TimeId) => FALA_DO_TIME[t].curto;

async function temporadaAtual(b: Banco): Promise<{ id: number; numero: number; inicio: string }> {
  const t = (await b.query<{ id: number; numero: number; inicio: string | Date }>(`SELECT id, numero, inicio FROM temporada ORDER BY numero DESC LIMIT 1`)).rows[0];
  if (!t) throw new Error('Nenhuma Temporada. Rode: pnpm liga temporada');
  return { id: t.id, numero: t.numero, inicio: new Date(t.inicio).toISOString().slice(0, 10) };
}

async function main(): Promise<void> {
  const banco = process.env.DATABASE_URL ? conectar() : await bancoLocal(join(raizRepo, '.cache/liga-local'));
  try {
    if (process.env.DATABASE_URL) await prepararBanco(banco); // cria as tabelas no banco de produção
    switch (comando) {
      case 'temporada': {
        const numero = ((await banco.query<{ n: number | null }>(`SELECT max(numero) AS n FROM temporada`)).rows[0]!.n ?? 0) + 1;
        const inicio = args.inicio ?? amanha();
        const seed = args.seed ? Number(args.seed) : Math.floor(Math.random() * 2 ** 31);
        await criarTemporada(banco, { numero, primeiraRodada: inicio, seed });
        console.log(`Temporada ${numero} criada: 7 Rodadas a partir de ${inicio}.`);
        await mostrarCalendario(banco);
        break;
      }

      case 'mudar-inicio': {
        // Antecipa ou adia a Temporada atual enquanto nenhum jogo saiu do lugar.
        const t = await temporadaAtual(banco);
        if (!args.inicio || !/^\d{4}-\d{2}-\d{2}$/.test(args.inicio)) throw new Error('Use: pnpm liga mudar-inicio --inicio AAAA-MM-DD');
        const andou = (await banco.query<{ n: string }>(
          `SELECT count(*) AS n FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.status <> 'PENDENTE'`, [t.id],
        )).rows[0]!.n;
        if (Number(andou) > 0) throw new Error('A Temporada já tem jogos escalados ou jogados; não dá para mudar o início.');
        const dias = Math.round((Date.parse(`${args.inicio}T12:00:00Z`) - Date.parse(`${t.inicio}T12:00:00Z`)) / 86400_000);
        await banco.transacao(async (b) => {
          await b.query(`UPDATE temporada SET inicio = $2 WHERE id = $1`, [t.id, args.inicio]);
          await b.query(`UPDATE rodada SET data = data + $2::int WHERE temporada_id = $1`, [t.id, dias]);
          await b.query(`UPDATE partida p SET apito_inicial = p.apito_inicial + make_interval(days => $2::int) FROM rodada r WHERE r.id = p.rodada_id AND r.temporada_id = $1`, [t.id, dias]);
        });
        console.log(`Temporada ${t.numero}: início de ${t.inicio} para ${args.inicio} (${dias > 0 ? '+' : ''}${dias} dias).`);
        await mostrarCalendario(banco);
        break;
      }

      case 'mudar-inicio-da-liga': {
        // Fase de Liga em outro dia (ADR-0178), sem mexer na Copa. Sem --gravar, desfaz e só mostra.
        const t = await temporadaAtual(banco);
        if (!args.inicio || !/^\d{4}-\d{2}-\d{2}$/.test(args.inicio)) throw new Error('Use: pnpm liga mudar-inicio-da-liga --inicio AAAA-MM-DD [--gravar]');
        const inicio = args.inicio;
        const SIMULACAO = new Error('simulação');
        await banco
          .transacao(async (b) => {
            const r = await mudarInicioDaLiga(b, t.id, inicio);
            console.log(`Temporada ${t.numero}: Fase de Liga de ${r.antes} para ${inicio} (${r.dias > 0 ? '+' : ''}${r.dias} dias).`);
            const dias = (await b.query<{ numero: number; dia: string; jogos: number }>(
              `SELECT r.numero, to_char(r.data, 'DD/MM') AS dia, count(p.id)::int AS jogos FROM rodada r JOIN partida p ON p.rodada_id = r.id WHERE r.temporada_id = $1 GROUP BY r.id ORDER BY r.data`, [t.id],
            )).rows;
            for (const d of dias) console.log(`  ${d.dia}  Rodada ${d.numero}, ${d.jogos} jogo(s)`);
            if (!args.gravar) throw SIMULACAO;
          })
          .catch((e) => { if (e !== SIMULACAO) throw e; });
        console.log(args.gravar ? 'Gravado.' : 'SIMULAÇÃO: nada foi gravado.');
        break;
      }

      case 'inscricoes-de-teste': {
        const t = await temporadaAtual(banco);
        const rng = criarRng(Date.now() >>> 0);
        const NOMES = ['rafa', 'bia', 'duda', 'leo', 'malu', 'gui', 'nanda', 'pedrinho', 'lari', 'thiago', 'carol', 'vini', 'ju', 'digo', 'manu', 'caio', 'lu', 'beto', 'dani', 'gabi', 'joao', 'ana', 'enzo', 'lara', 'davi', 'mel', 'theo', 'iris', 'noah', 'cris'];
        const FRASES = ['ENTRO {T} {P}', 'entro na {t} de {p}', 'Entro {t} {p} 🔥', 'entro pro {t} como {p}', 'ENTRO {P} {T}!!'];
        const POS: [Posicao, string][] = [['GOL', 'goleiro'], ['ZAG', 'zagueiro'], ['ZAG', 'zaga'], ['MEI', 'meia'], ['MEI', 'volante'], ['ATA', 'atacante'], ['ATA', 'centroavante']];
        // Comentados na Pré-temporada, antes do Corte da primeira Partida.
        const quando = new Date(`${t.inicio}T00:00:00-03:00`).getTime() - 12 * 3600_000;
        const contagem: Record<string, number> = {};
        for (let i = 0; i < Number(args.quantidade); i++) {
          const nome = `${rng.pick(NOMES)}${rng.pick(['_', '.', ''])}${rng.pick([String(rng.int(99)), rng.pick(['fc', 'oficial', 'jr', 'mata'])])}`;
          const time = rng.pick([...TIMES]);
          const [, p] = rng.pick(POS);
          const texto = rng
            .pick(FRASES)
            .replace('{T}', nomeCurto(time).toUpperCase())
            .replace('{t}', nomeCurto(time))
            .replace('{P}', p.toUpperCase())
            .replace('{p}', p);
          const r = await processarComentario(
            banco,
            { igCommentId: randomUUID(), igMediaId: 'teste', igUserId: `teste-${nome}`, username: nome, texto, comentadoEm: new Date(quando + i * 60_000) },
            { rodadaEmVotacao: null },
          );
          contagem[r] = (contagem[r] ?? 0) + 1;
        }
        console.log('Resultados:', contagem);
        await mostrarElencos(banco);
        break;
      }

      case 'comentar': {
        if (!args.de || !resto.length) throw new Error('uso: pnpm liga comentar --de usuario "ENTRO CAPIVARA ATA"');
        const r = await processarComentario(
          banco,
          { igCommentId: randomUUID(), igMediaId: 'teste', igUserId: `teste-${args.de}`, username: args.de, texto: resto.join(' '), comentadoEm: new Date() },
          { rodadaEmVotacao: await rodadaEmVotacao(banco) },
        );
        console.log(r);
        break;
      }

      case 'jogar': {
        const t = await temporadaAtual(banco);
        const statusAlvo = args['sem-video'] ? 'SIMULADA' : 'RENDERIZADA';
        const rodada = (
          await banco.query<{ id: number; numero: number }>(
            args.rodada
              ? `SELECT id, numero FROM rodada WHERE temporada_id = $1 AND numero = $2`
              : `SELECT r.id, r.numero FROM rodada r WHERE r.temporada_id = $1 AND EXISTS (
                   SELECT 1 FROM partida p WHERE p.rodada_id = r.id AND p.status NOT IN ('${statusAlvo}', 'AGENDADA', 'PUBLICADA')
                     AND ('${statusAlvo}' = 'RENDERIZADA' OR p.status IN ('PENDENTE', 'ESCALADA')))
                 ORDER BY r.numero LIMIT 1`,
            args.rodada ? [t.id, Number(args.rodada)] : [t.id],
          )
        ).rows[0];
        if (!rodada) return console.log('Todas as Rodadas da Fase de Liga já foram jogadas.');

        const anterior = (await banco.query<{ id: number }>(`SELECT id FROM rodada WHERE temporada_id = $1 AND numero = $2`, [t.id, rodada.numero - 1])).rows[0];
        const craque = anterior ? await craqueDaRodada(banco, anterior.id) : null;
        if (craque) console.log(`Craque da Rodada ${rodada.numero - 1}: @${craque.username} (lugar garantido)`);

        const gravador = args['sem-video'] ? null : (await import('@liga/renderer/gravacao')).gravarReels;
        const partidas = (await banco.query<{ id: number; mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date }>(
          `SELECT id, mandante_id, visitante_id, apito_inicial FROM partida WHERE rodada_id = $1 ORDER BY apito_inicial`,
          [rodada.id],
        )).rows;
        console.log(`\nRodada ${rodada.numero}`);
        for (const p of partidas) {
          const hora = (new Date(p.apito_inicial).getUTCHours() + 21) % 24;
          const saida = join(resolve(args.pasta!), `t${t.numero}-r${rodada.numero}-${hora}h-${p.mandante_id}x${p.visitante_id}.mp4`);
          const r = await rodarPartida(banco, p.id, {
            craque: craque?.id ?? null,
            ...(gravador ? { gravar: { gravador: (d: DadosDoVideo, s: string) => gravador(d, { saida: s }).then(() => {}), saida } } : {}),
          });
          const g = r.resultado.gols;
          console.log(
            `  ${hora}h  ${IDENTIDADE[p.mandante_id].sigla} ${g.mandante} x ${g.visitante} ${IDENTIDADE[p.visitante_id].sigla}` +
              (r.resultado.classico ? '  (Clássico)' : '') +
              (r.video ? `  → ${r.video.replace('file://', '')}` : ''),
          );
        }
        await fecharRodada(banco, rodada.id);
        console.log(`\nRodada ${rodada.numero} encerrada. Para o Resumo: pnpm liga resumo`);
        await mostrarTabela(banco, t.id);
        break;
      }

      case 'resumo': {
        const t = await temporadaAtual(banco);
        const rodada = (
          await banco.query<{ id: number; numero: number }>(
            args.rodada
              ? `SELECT id, numero FROM rodada WHERE temporada_id = $1 AND numero = $2`
              : `SELECT r.id, r.numero FROM rodada r WHERE r.temporada_id = $1 AND EXISTS (SELECT 1 FROM candidato c WHERE c.rodada_id = r.id) ORDER BY r.numero DESC LIMIT 1`,
            args.rodada ? [t.id, Number(args.rodada)] : [t.id],
          )
        ).rows[0];
        if (!rodada) throw new Error('Nenhuma Rodada encerrada ainda. Rode: pnpm liga jogar');
        await fecharRodada(banco, rodada.id);
        const dados = await dadosDoResumo(banco, rodada.id);
        const { gravarResumo } = await import('@liga/renderer/gravacao');
        const saida = join(resolve(args.pasta!), `t${t.numero}-r${rodada.numero}-resumo.mp4`);
        await gravarResumo(dados, { saida, ...(args.previa ? { previa: resolve(args.previa) } : {}) });
        break;
      }

      case 'site': {
        // --agora simula outro instante: útil localmente, onde as Partidas são jogadas antes do Apito.
        const agora = args.agora ? new Date(args.agora) : new Date();
        const pasta = join(raizRepo, 'packages/site/public/dados');
        const escritos = await escreverSite(await exportarSite(banco, agora), pasta);
        console.log(`${escritos.length} arquivos em ${pasta} (situação em ${agora.toISOString()})`);
        break;
      }

      case 'recuperar-fila': {
        // Quem saiu da Fila de espera na virada da Temporada (ADR-0172). Sem --gravar só mostra.
        const plano = await recuperarFila(banco, { agora: new Date(), gravar: args.gravar });
        for (const r of plano) {
          const para = r.destino ? `${r.destino.posicao} do ${r.destino.time}` : 'sem vaga: volta para a Fila';
          console.log(`@${r.username}: pediu ${r.pedido.posicao} do ${r.pedido.time} → ${para}${r.destino && args.gravar ? (r.inscrito ? ' (inscrito)' : ' (NÃO inscrito)') : ''}`);
        }
        console.log(`${plano.length} na lista.${args.gravar ? '' : ' Simulação: nada foi gravado.'}`);
        break;
      }

      case 'tirar-da-fila': {
        const usuario = (process.env.USUARIO ?? '').trim();
        if (!usuario) throw new Error('Use: USUARIO=fulano pnpm liga tirar-da-fila [--gravar]');
        const f = await tirarDaFila(banco, usuario, { gravar: args.gravar });
        if (!f) throw new Error(`@${usuario.replace(/^@/, '')} não está em nenhuma Fila.`);
        console.log(`@${f.username}: ${args.gravar ? 'saiu' : 'sairia'} da Fila de ${f.posicao} do ${f.time}.${args.gravar ? '' : ' Simulação: nada foi gravado.'}`);
        break;
      }

      case 'inscrever': {
        // Inscrição pedida pela DM (não por comentário): mesmas regras do ENTRO. Time cheio
        // realoca no mais vazio, na mesma posição. Sem resposta automática (é DM).
        const usuario = (process.env.USUARIO ?? '').replace(/^@/, '').trim();
        const pedido = `ENTRO ${process.env.TIME ?? ''} ${process.env.POSICAO ?? ''}`.trim();
        if (!usuario || !process.env.TIME) throw new Error('Use: USUARIO=fulano TIME=onca POSICAO=atacante pnpm liga inscrever');
        // Já joga (inscrito pelo comentário)? Não cria outro Jogador com o mesmo @: use o mover.
        const existente = await jogadorPeloUsername(banco, usuario);
        if (existente) throw new Error(`@${usuario} já joga: é ${existente.posicao} do ${existente.time_id} (id ${existente.id}). Para mudar de Time, use o mover-jogador.`);
        const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
        const ig = process.env.IG_USER_ID && token ? new Instagram({ userId: process.env.IG_USER_ID, token }) : null;
        const id = (await ig?.idNaDm(usuario).catch(() => null)) ?? null;
        console.log(id ? `@${usuario} achado na DM (id ${id}).` : `@${usuario} não achado na DM: inscrevendo com id provisório.`);
        const r = await processarComentario(
          banco,
          { igCommentId: `dm-${randomUUID()}`, igMediaId: 'dm', igUserId: id ?? `dm-${usuario.toLowerCase()}`, username: usuario, texto: pedido, comentadoEm: new Date() },
          // FORCAR=true: escolha do dono, ignora o equilíbrio de Elencos (ADR-0029).
          { rodadaEmVotacao: null, forcar: process.env.FORCAR === 'true' },
        );
        const j = (await banco.query<{ time_id: string; posicao: string; ovr: number }>(`SELECT time_id, posicao, ovr FROM jogador WHERE lower(username) = lower($1)`, [usuario])).rows[0];
        console.log(`Resultado: ${r}${j ? ` → ${j.posicao} do ${j.time_id}, OVR ${j.ovr}` : ''}`);
        if (r !== 'INSCRITO' && r !== 'REALOCADO') process.exitCode = 1;
        break;
      }

      case 'stories-do-dia': {
        // Stories do dia (ADR-0126): só lê o banco e gera as imagens; nada é postado.
        const dia = args.dia ?? hojeEmBrasilia();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error('Use: pnpm liga stories-do-dia --dia AAAA-MM-DD --previa pasta');
        const { storiesDoDia } = await import('../src/storiesDoDia.js');
        const stories = await storiesDoDia(banco, dia);
        for (const s of stories) {
          if (s.tipo === 'PROXIMO_JOGO') console.log(`  ${s.jogo.hora}h ${nomeCurto(s.jogo.mandante)} × ${nomeCurto(s.jogo.visitante)}${s.jogo.classico ? ` (${s.jogo.classico})` : ''} [${s.jogo.fase ?? ''}]`);
          if (s.tipo === 'VAGAS') {
            console.log(`Vagas · ${s.rotulo}`);
            for (const v of s.times) console.log(`  ${nomeCurto(v.time).padEnd(16)} ${Object.entries(v.livres).map(([p, n]) => `${p} ${n}`).join('  ')}`);
          }
        }
        const total = stories.flatMap((s) => (s.tipo === 'VAGAS' ? s.times : [])).reduce((t, v) => t + Object.values(v.livres).reduce((a, b) => a + b, 0), 0);
        console.log(`Vagas livres na Liga: ${total}`);
        const { exportarStoriesDoDia } = await import('@liga/renderer/gravacao');
        await exportarStoriesDoDia(args.previa ?? join(args.pasta, `stories-${dia}`), stories, args.video);
        break;
      }

      case 'perfil-do-time': {
        // Perfil do Time (ADR-0100): reconhece o Instagram do Time pedido pela DM. Com USUARIO,
        // vira oficial; sem USUARIO, tira. TROCAR=true passa por cima de quem pediu primeiro.
        const timeTexto = (process.env.TIME ?? '').trim();
        const pedido = interpretar(`ENTRO ${timeTexto} ATA`);
        if (!timeTexto || pedido.tipo !== 'INSCRICAO') throw new Error('Use: TIME=jacare USUARIO=jacareacc pnpm liga perfil-do-time (sem USUARIO, tira)');
        const usuario = (process.env.USUARIO ?? '').trim();
        const r = usuario
          ? await definirPerfilDoTime(banco, pedido.time, usuario, { gravar: args.gravar, trocar: process.env.TROCAR === 'true' })
          : await tirarPerfilDoTime(banco, pedido.time, { gravar: args.gravar });
        console.log(`${nomeCurto(r.time)}: Perfil do Time @${r.antes ?? '—'} → @${r.depois ?? '—'}.${r.gravado ? ' Gravado.' : ' SIMULAÇÃO: nada foi gravado.'}`);
        if (r.depois) console.log('Daqui em diante o perfil é convidado como colaborador nos Reels das Partidas do Time e aparece na página do Time.');
        // ADR-0145: se o perfil já tinha virado Jogador, sai agora.
        if (r.depois) for (const a of await afastarPerfisDoTime(banco, { gravar: r.gravado, usuario: r.depois })) console.log(linhaDoAfastado(a, r.gravado));
        break;
      }

      case 'afastar-perfis-do-time': {
        // ADR-0145: todo Jogador cujo @ é ou já foi Perfil do Time sai do jogo.
        const r = await afastarPerfisDoTime(banco, { gravar: !!args.gravar });
        if (!r.length) console.log('Nenhum Perfil do Time está jogando.');
        for (const a of r) console.log(linhaDoAfastado(a, !!args.gravar));
        if (r.length && !args.gravar) console.log('SIMULAÇÃO: nada foi gravado.');
        break;
      }

      case 'testar-colaborador': {
        // Confere se a conta consegue criar Reels com colaborador (ADR-0100) SEM publicar nada:
        // cria um container com o vídeo de uma Partida já postada e o @ convidado, espera o
        // Instagram processar e para aí. O container nunca publicado vence sozinho em 24 h.
        const usuario = (process.env.USUARIO ?? '').replace(/^@/, '').trim();
        if (!usuario) throw new Error('Use: USUARIO=jacareacc pnpm liga testar-colaborador');
        const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
        if (!process.env.IG_USER_ID || !token) throw new Error('Instagram não configurado (IG_USER_ID e token).');
        const ig = new Instagram({ userId: process.env.IG_USER_ID, token });
        console.log(`Login do token: ${ig.login === 'UNIFICADO' ? 'unificado (EAA…, Facebook Login), o que tem colaboradores' : 'do Instagram (IG…): a Meta só oferece colaboradores no login unificado'}`);
        const v = (await banco.query<{ id: number; video_url: string }>(`SELECT id, video_url FROM partida WHERE video_url IS NOT NULL ORDER BY apito_inicial DESC LIMIT 1`)).rows[0];
        if (!v) throw new Error('Nenhuma Partida com vídeo para usar no teste.');
        try {
          const container = await ig.criarReels({ videoUrl: v.video_url, legenda: 'Teste de colaborador (não publicado)', colaboradores: [usuario] });
          await ig.esperarContainer(container);
          console.log(`OK: container ${container} com @${usuario} de colaborador ficou pronto (vídeo da Partida ${v.id}). Nada foi publicado.`);
        } catch (e) {
          console.log(`FALHOU: ${(e as Error).message}`);
          process.exitCode = 1;
        }
        break;
      }

      case 'responder': {
        // Responde um comentário no Instagram, à mão (workflow responder-comentario). Só com a
        // aprovação do dono: o texto vai a público.
        const comentario = (process.env.COMENTARIO_ID ?? '').trim();
        const texto = (process.env.TEXTO ?? '').trim();
        if (!/^\d+$/.test(comentario) || !texto) throw new Error('Use: COMENTARIO_ID=123 TEXTO="..." pnpm liga responder');
        const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
        if (!process.env.IG_USER_ID || !token) throw new Error('Instagram não configurado (IG_USER_ID e token).');
        const id = await new Instagram({ userId: process.env.IG_USER_ID, token }).responder(comentario, texto);
        console.log(`Respondido: ${comentario} → resposta ${id}`);
        break;
      }

      case 'troca-de-conta': {
        // Troca de Conta (ADR-0125): o Jogador passa inteiro (mesmo id, todo o histórico) para a
        // conta nova do seguidor. A antiga deixa de ser Jogador e fica livre.
        const de = (process.env.DE ?? '').replace(/^@/, '').trim();
        const para = (process.env.PARA ?? '').replace(/^@/, '').trim();
        if (!de || !para) throw new Error('Use: DE=velho PARA=novo pnpm liga troca-de-conta [--gravar]');
        const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
        const ig = process.env.IG_USER_ID && token ? new Instagram({ userId: process.env.IG_USER_ID, token }) : null;
        const igNovo = (await ig?.idNaDm(para).catch(() => null)) ?? null;
        const r = await trocarDeConta(banco, de, para, { gravar: args.gravar, igUserIdNovo: igNovo, ...(process.env.ID ? { id: process.env.ID } : {}) });
        console.log(`@${r.de} → @${r.para}: ${r.posicao} do ${r.time}, OVR ${r.ovr}, Jogador ${r.jogadorId} (mesmo id, todo o histórico vai junto).`);
        console.log(r.idProvisorio ? `@${r.para} não achado na DM: fica com id provisório e o primeiro comentário do @ novo assume o Jogador.` : `Conta nova achada na DM (id ${igNovo}).`);
        if (r.apoios) console.log(`${r.apoios} período(s) de Apoio vão junto para @${r.para}.`);
        console.log(r.gravado ? `Gravado. @${r.de} deixou de ser Jogador e pode se inscrever de novo como novato.` : 'SIMULAÇÃO: nada foi gravado. Rode de novo com "gravar" marcado.');
        break;
      }

      case 'mover': {
        // Muda o Time (e a posição, se vier) à mão, sem gastar a Transferência (ADR-0029).
        const usuario = (process.env.USUARIO ?? '').replace(/^@/, '').trim();
        const pedido = await destinoAMao(banco, process.env.TIME ?? '', process.env.POSICAO ?? '');
        if (!usuario || !pedido) throw new Error('Use: USUARIO=fulano TIME=onca POSICAO=zagueiro pnpm liga mover');
        // Ferramenta do dono: vale mesmo durante a Copa (ADR-0088), mas avisa.
        const atual = (await banco.query<{ time_id: TimeId }>(`SELECT time_id FROM jogador WHERE lower(username) = lower($1)`, [usuario])).rows.map((x) => x.time_id);
        const fechadas = await trocasFechadasAgora(banco, new Date(), [pedido.time, ...atual]);
        if (fechadas) console.log(`Atenção: ${fechadas === 'COPA' ? 'a Copa está em andamento' : 'um dos Times está travado até o fim da Supercopa'}, e para os Jogadores essa troca está fechada. A mudança à mão vale mesmo assim.`);
        const r = await moverJogador(banco, usuario, pedido.time, pedido.posicao, process.env.ID || undefined);
        console.log(`Movido: @${usuario} de ${r.de} para ${r.posicao} do ${r.para}, OVR ${r.ovr}.${r.perdeuCamisa ? ' A camisa já tinha dono no Time novo e foi liberada.' : ''}`);
        break;
      }

      case 'rebalancear': {
        // Rebalanceamento da T2 (ADR-0036). Sem --gravar é a simulação: mostra o plano e os avisos.
        const r = await rebalancear(banco, { gravar: args.gravar });
        console.log(`Temporada ${r.temporada}: ${r.plano.remanejados.length} Jogador(es) remanejado(s).${r.gravado ? '' : ' SIMULAÇÃO: nada foi gravado.'}`);
        for (const x of r.plano.remanejados) {
          console.log(`  @${x.jogador.username}: ${x.jogador.posicao} ${nomeCurto(x.jogador.time)} → ${nomeCurto(x.para)}${x.noPrimo ? '' : ' (Time Primo cheio na posição)'}`);
        }
        console.log('Elencos depois:');
        for (const [time, elenco] of Object.entries(r.plano.elencos)) {
          const conta = (['GOL', 'ZAG', 'MEI', 'ATA'] as Posicao[]).map((p) => `${p} ${elenco.filter((j) => j.posicao === p).length}`).join(' · ');
          console.log(`  ${nomeCurto(time as TimeId).padEnd(17)} ${String(elenco.length).padStart(2)}  (${conta})`);
        }
        console.log('Rascunhos dos avisos (só saem com aprovação):');
        for (const x of r.plano.remanejados) console.log(`  ${avisoDoRemanejado(x)}`);
        if (r.gravado) console.log(`Gravado. ${r.fundadores} Fundador(es) marcados.`);
        break;
      }

      case 'limite-por-posicao': {
        // Correção do Limite por Posição (ADR-0080). Sem --gravar é a simulação.
        const r = await corrigirLimitePorPosicao(banco, { gravar: args.gravar });
        console.log(`${r.correcoes.length} Jogador(es) acima do Limite por Posição.${r.gravado ? '' : ' SIMULAÇÃO: nada foi gravado.'}`);
        for (const c of r.correcoes) console.log(`  @${c.jogador.username} (id ${c.jogador.id}, inscrito em ${c.jogador.inscritoEm}): ${c.jogador.posicao} ${nomeCurto(c.jogador.time)} → ${nomeCurto(c.para)}`);
        console.log('Rascunhos dos avisos (só saem com aprovação):');
        for (const c of r.correcoes) console.log(`  ${avisoDaCorrecao(c)}`);
        break;
      }

      case 'apoiador': {
        // Apoio (ADR-0168): registra já aprovado um Pix que chegou sem aviso no site. Sem --gravar é a simulação.
        const usuario = process.env.USUARIO ?? '';
        const valor = lerValorEmReais(process.env.VALOR ?? '');
        if (!usuario.trim() || !valor) throw new Error('Use: USUARIO=fulano VALOR=15,00 pnpm liga apoiador [--gravar]');
        const r = await registrarApoioManual(banco, { username: usuario, valorCentavos: valor, agora: new Date(), gravar: args.gravar });
        const reais = (r.valorCentavos / 100).toFixed(2).replace('.', ',');
        console.log(`@${r.username}: Apoio de R$ ${reais} na T${r.temporada}.${r.gravado ? ' Gravado.' : ' SIMULAÇÃO: nada foi gravado.'}`);
        if (!r.jogador) console.log(`@${r.username} não joga na Liga: entra só nos créditos do Resumo da Temporada. Confira o @ exato (sublinhados repetidos são comuns).`);
        break;
      }

      case 'recompensa-t1': {
        // Recompensa da Temporada 1 (ADR-0047). Sem --gravar é a simulação: mostra quem sobe pelo Piso.
        const r = await recompensarT1(banco, { gravar: args.gravar });
        const sobem = r.recompensados.filter((x) => x.ovrDepois > x.ovrAntes);
        console.log(`Selo da Temporada 1 para ${r.recompensados.length} Jogador(es); ${sobem.length} sobem pelo Piso.${r.gravado ? '' : ' SIMULAÇÃO: nada foi gravado.'}`);
        for (const x of sobem) console.log(`  @${x.username} (${x.posicao}): OVR ${x.ovrAntes} → ${x.ovrDepois}`);
        if (r.gravado) console.log('Gravado.');
        break;
      }

      case 'capitao': {
        // Capitão à mão (ADR-0079). Com USUARIO, ele leva a faixa do Time dele; só com TIME, tira.
        const usuario = (process.env.USUARIO ?? '').replace(/^@/, '').trim();
        const timeTexto = (process.env.TIME ?? '').trim();
        let r;
        if (usuario) {
          r = await forcarCapitao(banco, usuario, { gravar: args.gravar, ...(process.env.ID ? { id: process.env.ID } : {}) });
        } else if (timeTexto) {
          const pedido = interpretar(`ENTRO ${timeTexto} ATA`);
          if (pedido.tipo !== 'INSCRICAO') throw new Error(`Time "${timeTexto}" não reconhecido.`);
          r = await tirarCapitao(banco, pedido.time, { gravar: args.gravar });
        } else {
          throw new Error('Use: USUARIO=fulano pnpm liga capitao (põe a faixa) ou TIME=onca pnpm liga capitao (tira)');
        }
        console.log(`${nomeCurto(r.time)}: faixa com @${r.antes ?? '—'} → @${r.depois ?? '—'}.${r.gravado ? ' Gravado.' : ' SIMULAÇÃO: nada foi gravado.'}`);
        console.log('Suspenso ou sem Vínculo num jogo, a faixa segue a regra de sempre naquele jogo.');
        break;
      }

      case 'vetar-uniforme': {
        // Veto do uniforme montado (ADR-0153): volta ao de antes da última troca.
        const timeTexto = (process.env.TIME ?? '').trim();
        const pedido = interpretar(`ENTRO ${timeTexto} ATA`);
        if (pedido.tipo !== 'INSCRICAO') throw new Error(`Time "${timeTexto}" não reconhecido. Use: TIME=onca pnpm liga vetar-uniforme`);
        console.log(await vetarUniforme(banco, pedido.time, args.gravar));
        if (!args.gravar) console.log('SIMULAÇÃO: nada foi gravado.');
        break;
      }

      case 'ovr': {
        // OVR à mão (ADR-0079): todas as Habilidades na mesma proporção até o OVR pedido.
        const usuario = (process.env.USUARIO ?? '').replace(/^@/, '').trim();
        const alvo = Number(process.env.OVR);
        if (!usuario || !process.env.OVR) throw new Error('Use: USUARIO=fulano OVR=72 pnpm liga ovr');
        const r = await forcarOvr(banco, usuario, alvo, { gravar: args.gravar, ...(process.env.ID ? { id: process.env.ID } : {}) });
        console.log(`@${r.username} (${r.posicao}): OVR ${r.ovrAntes} → ${r.ovrDepois}.${r.gravado ? ' Gravado.' : ' SIMULAÇÃO: nada foi gravado.'}`);
        console.log(`  ${habilidadesNoLog(r.habilidadesAntes, r.habilidadesDepois)}`);
        break;
      }

      case 'vincular-conta': {
        // Jogador inscrito com id provisório (DM) passa a ser da conta do Instagram dele.
        const usuario = (process.env.USUARIO ?? '').trim();
        if (!usuario) throw new Error('Use: USUARIO=fulano pnpm liga vincular-conta');
        const r = await vincularConta(banco, usuario);
        console.log(`Vinculado: Jogador ${r.id} (@${usuario.replace(/^@/, '')}) agora é da conta ${r.para} (era ${r.de}).`);
        break;
      }

      case 'webhook-mensagens': {
        // Inscrição da conta da Liga no campo `messages` do webhook (ADR-0083): sem ela a Meta
        // não abre a janela de 24 h e a Liga não consegue mandar DM pela API.
        const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
        if (!process.env.IG_USER_ID || !token) throw new Error('Instagram não configurado (IG_USER_ID e token).');
        const ig = new Instagram({ userId: process.env.IG_USER_ID, token });
        if (args.gravar) console.log(`Inscrição no campo messages: ${(await ig.inscreverMensagens()) ? 'feita' : 'a Meta não confirmou'}.`);
        const inscricoes = await ig.inscricoesDoWebhook();
        if (!inscricoes.length) console.log('A conta não está inscrita em nenhum app.');
        for (const i of inscricoes) console.log(`App ${i.app}: ${i.campos.length ? i.campos.join(', ') : 'nenhum campo'}.`);
        if (!inscricoes.some((i) => i.campos.includes('messages'))) process.exitCode = 1;
        break;
      }

      case 'tecnico': {
        // Técnico (ADR-0111): com USUARIO, aprova (o primeiro pedido de cada Time) e manda o link
        // de Vínculo na DM; sem USUARIO, tira o Técnico do Time. Sem --gravar, só mostra.
        const usuario = (process.env.USUARIO ?? '').replace(/^@/, '').trim();
        const time = citacoes(process.env.TIME ?? '').times[0];
        if (!time) throw new Error('Use: USUARIO=fulano TIME=onca pnpm liga tecnico [--gravar]  (sem USUARIO, tira o Técnico do Time)');
        const atual = await tecnicoDoTime(banco, time);
        if (process.env.DESFAZER === 'true') {
          // Aprovado sem querer (ADR-0130): volta a jogar na hora, na mesma Posição, e o Time fica sem Técnico.
          if (!atual) throw new Error(`O ${nomeCurto(time)} não tem Técnico.`);
          const capitao = process.env.CAPITAO === 'true';
          if (!args.gravar) {
            console.log(`Desfaria: @${atual.username} volta a jogar no ${nomeCurto(time)} (mesma Posição)${capitao ? ' com a faixa de Capitão' : ''}, e o Time fica sem Técnico. Rode com --gravar.`);
            break;
          }
          const d = await banco.transacao((b) => desfazerTecnico(b, { time, agora: new Date(), capitao }));
          console.log(
            `@${d.username} voltou a jogar no ${nomeCurto(time)} (${d.posicao}${d.numero !== null ? `, camisa ${d.numero}` : ', sem número: escolhe no site'})${d.capitao ? ', com a faixa de Capitão' : ''}. O ${nomeCurto(time)} está sem Técnico.`,
          );
          if (d.acimaDoLimite) console.log(`Aviso: o ${nomeCurto(time)} ficou acima do Limite por Posição em ${d.posicao}.`);
          break;
        }
        if (!usuario) {
          if (!atual) throw new Error(`O ${nomeCurto(time)} não tem Técnico.`);
          console.log(`${args.gravar ? 'Tirando' : 'Tiraria'} @${atual.username} do cargo de Técnico do ${nomeCurto(time)}.`);
          if (args.gravar) {
            const v = await banco.transacao(async (b) => {
              await deixarCargo(b, atual.id, 'TIRADO', new Date());
              return voltarDoCargo(b, atual.jogadorId, new Date());
            });
            // ADR-0140: quem pendurou volta ao Time de onde saiu, se a Posição tiver vaga; senão fica Sem Time.
            if (v?.voltou) console.log(`@${v.username} voltou a jogar no ${nomeCurto(v.time)} (${v.posicao}${v.numero !== null ? `, camisa ${v.numero}` : ''}).`);
            else if (v) console.log(`@${v.username} ficou Sem Time (${v.posicao} cheia no ${nomeCurto(v.time)}): use o mover-jogador.`);
          }
          break;
        }
        // Com Supercopa (ADR-0118), a Janela só abre quando ela termina.
        const naJanela = await janelaDoTecnico(banco, new Date());
        const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
        const ig = process.env.IG_USER_ID && token ? new Instagram({ userId: process.env.IG_USER_ID, token }) : null;
        const ultima = ig ? await ig.ultimaMensagemDe(usuario).catch(() => null) : null;
        if (!args.gravar) {
          console.log(`Aprovaria @${usuario} como Técnico do ${nomeCurto(time)}${atual ? ` (hoje: @${atual.username})` : ''}. ${ultima ? 'Achado na DM.' : 'Não achado na DM (o link não sairia).'} Rode com --gravar.`);
          break;
        }
        const a = await banco.transacao((b) => aprovarTecnico(b, { username: usuario, igUserId: ultima?.id ?? null, time, agora: new Date(), naJanela }));
        console.log(`@${usuario} é o Técnico do ${nomeCurto(time)}${a.pendurou ? ' (pendurou as chuteiras)' : a.novo ? ' (nunca jogou)' : ''}.`);
        // O link de Vínculo vai na DM (nunca no log: o repositório é público).
        const nuvem = nuvemDoAmbiente();
        if (!nuvem || !ig || !ultima) {
          console.log('Link de Vínculo não enviado (sem Cloudflare/Instagram ou sem mensagem recente na DM). Rode o link-de-vinculo depois.');
          break;
        }
        if (Date.now() - ultima.em.getTime() > 24 * 3600_000) {
          console.log('Passou das 24 h desde a última mensagem dele na DM: o link não pode sair. Peça uma mensagem e rode o link-de-vinculo.');
          break;
        }
        const site = process.env.SITE_URL || 'https://varzeaodamata.com.br';
        const link = await criarLinkDeVinculo(nuvem.agenda, { id: a.jogadorId, username: usuario }, { site, agora: new Date() });
        try {
          await ig.enviarDm(ultima.id, `Pronto, @${usuario}! Você é o Técnico do ${nomeCurto(time)}. Abra este link no celular para cuidar do Time pelo site (vale 24 h, uma vez só): ${link.url}`);
          console.log('Link de Vínculo enviado na DM.');
        } catch (e) {
          await nuvem.agenda.apagar(link.chave);
          console.log(`A DM não saiu (${(e as Error).message}). O link foi apagado; rode o link-de-vinculo depois.`);
        }
        break;
      }

      case 'link-de-vinculo': {
        // Link de Vínculo (ADR-0082): a Liga manda na DM um link de uso único (24 h). O link
        // nunca aparece no log: o repositório é público e quem abre o link vincula o navegador.
        const usuario = (process.env.USUARIO ?? '').replace(/^@/, '').trim();
        if (!usuario) throw new Error('Use: USUARIO=fulano pnpm liga link-de-vinculo');
        const achados = (await banco.query<{ id: string; username: string }>(
          `SELECT id::text AS id, username FROM jogador_todos WHERE lower(username) = lower($1) AND NOT banido AND ($2::text IS NULL OR id::text = $2) ORDER BY id`, [usuario, process.env.ID || null],
        )).rows;
        if (achados.length > 1) throw new Error(`Há ${achados.length} Jogadores @${usuario} (ids ${achados.map((x) => x.id).join(', ')}): informe o ID.`);
        const j = achados[0];
        if (!j) throw new Error(`Nenhum Jogador @${usuario}.`);
        const nuvem = nuvemDoAmbiente();
        if (!nuvem) throw new Error('Cloudflare não configurada (CF_ACCOUNT_ID, CF_API_TOKEN, CF_KV_NAMESPACE_ID e R2).');
        const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
        if (!process.env.IG_USER_ID || !token) throw new Error('Instagram não configurado (IG_USER_ID e token).');
        const ig = new Instagram({ userId: process.env.IG_USER_ID, token });
        // O id é o do remetente das mensagens (como na confirmação da borda), e a janela de 24 h
        // da Meta conta da última mensagem dele.
        const ultima = await ig.ultimaMensagemDe(j.username);
        const quando = (d: Date | string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(d));
        if (!ultima) throw new Error(`Não achei mensagem de @${j.username} na DM da Liga. Peça para ele mandar uma mensagem primeiro (a Meta só deixa a Liga escrever para quem escreveu nas últimas 24 h).`);
        console.log(`Última mensagem de @${j.username} na DM: ${quando(ultima.em)}. Id do remetente ${ultima.id === ultima.idNaConversa ? 'igual ao' : 'diferente do'} da conversa.`);
        if (Date.now() - ultima.em.getTime() > 24 * 3600_000) throw new Error(`Passou das 24 h desde a última mensagem de @${j.username}. Peça para ele mandar uma mensagem na DM e rode de novo.`);
        const destino = ultima.id;
        const site = process.env.SITE_URL || 'https://varzeaodamata.com.br';
        const link = await criarLinkDeVinculo(nuvem.agenda, j, { site, agora: new Date() });
        try {
          await ig.enviarDm(destino, mensagemDoLink(j.username, link.url));
        } catch (e) {
          await nuvem.agenda.apagar(link.chave); // não deixa um link válido que ninguém recebeu
          throw new Error(`A DM não saiu (${(e as Error).message}). O link foi apagado.`);
        }
        console.log(`Link de Vínculo enviado na DM de @${j.username} (Jogador ${j.id}). Vale até ${quando(link.expiraEm)}, uma vez só.`);
        break;
      }

      case 'corrigir-trocas-de-posicao': {
        // Quem trocou de posição pela regra antiga volta ao OVR de antes da troca (ADR-0030).
        const feitas = await corrigirTrocasDePosicao(banco);
        for (const f of feitas) console.log(`Corrigido: @${f.username} OVR ${f.antes} → ${f.depois}.`);
        console.log(`${feitas.length} Jogador(es) corrigido(s).`);
        break;
      }

      case 'corrigir-ovr-fora-de-posicao': {
        // Quem ficou com o OVR da vaga depois de jogar fora de posição volta ao da Posição dele (ADR-0098).
        const feitas = await corrigirOvrForaDePosicao(banco);
        for (const f of feitas) console.log(`Corrigido: @${f.username} OVR ${f.antes} → ${f.depois}.`);
        console.log(`${feitas.length} Jogador(es) corrigido(s).`);
        // Só leitura: troca de posição logo depois de um jogo fora de posição (decisão do dono).
        const trocas = await trocasDepoisDeJogoFora(banco);
        for (const t of trocas) console.log(`Verificar: @${t.username} trocou de ${t.de} para ${t.para} com OVR ${t.ovrNaTroca} (o certo era ${t.ovrCerto}).`);
        console.log(`${trocas.length} troca(s) de posição para verificar.`);
        break;
      }

      case 'consultar-jogador': {
        for (const l of await consultarJogador(banco, process.env.USUARIO ?? '', new Date())) console.log(l);
        break;
      }

      case 'historico-do-jogador': {
        // Só o KV (Vínculo): esta consulta não precisa das chaves do R2.
        const { CF_ACCOUNT_ID: contaId, CF_KV_NAMESPACE_ID: namespaceId, CF_API_TOKEN: token } = process.env;
        const agenda = contaId && namespaceId && token ? new KV({ contaId, namespaceId, token }) : null;
        const usuario = (process.env.USUARIO ?? '').trim();
        for (const l of usuario ? await historicoDoJogador(banco, usuario, agenda) : await atividadeDaLiga(banco, agenda)) console.log(l);
        break;
      }

      case 'remover': {
        // Remove um Jogador que ainda não jogou (cadastro feito por engano).
        const usuario = (process.env.USUARIO ?? '').replace(/^@/, '').toLowerCase();
        if (!usuario) throw new Error('Use: USUARIO=fulano pnpm liga remover');
        // Com ID: remove exatamente esse Jogador (quando há dois com o mesmo @).
        const achados = (await banco.query<{ id: string; username: string; time_id: string; posicao: string }>(
          `SELECT id::text AS id, username, time_id, posicao FROM jogador WHERE lower(username) = $1 AND ($2::text IS NULL OR id::text = $2)`, [usuario, process.env.ID || null],
        )).rows;
        if (achados.length > 1) throw new Error(`Há ${achados.length} Jogadores @${usuario} (ids ${achados.map((x) => x.id).join(', ')}): informe o ID.`);
        const j = achados[0];
        if (!j) throw new Error(`Nenhum Jogador @${usuario}.`);
        const usos = (await banco.query<{ n: string }>(
          `SELECT (SELECT count(*) FROM escalacao WHERE jogador_id = $1) + (SELECT count(*) FROM candidato WHERE jogador_id = $1) AS n`, [j.id],
        )).rows[0]!.n;
        if (Number(usos) > 0) throw new Error(`@${j.username} já foi escalado; não dá para remover sem apagar histórico. Se é Perfil do Time, use o workflow afastar-perfis-do-time.`);
        await banco.transacao(async (b) => {
          await b.query(`DELETE FROM voto WHERE jogador_id = $1`, [j.id]);
          await b.query(`DELETE FROM voto_site WHERE jogador_id = $1`, [j.id]);
          await b.query(`DELETE FROM jogador WHERE id = $1`, [j.id]);
        });
        console.log(`Removido: @${j.username} (${j.posicao} do ${j.time_id}).`);
        break;
      }

      case 'refazer-amistosos': {
        // Amistosos (ADR-0138): apaga os do dia (todos ainda antes do Corte) e cria de novo com o rodízio.
        const agora = new Date();
        const dia = typeof args.dia === 'string' && args.dia ? args.dia : new Date(agora.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
        const r = await refazerAmistososDoDia(banco, dia, agora, { gravar: !!args.gravar });
        const linha = (a: { hora: number; mandante: TimeId; visitante: TimeId }) => `  ${a.hora}h ${nomeCurto(a.mandante)} × ${nomeCurto(a.visitante)}`;
        console.log(`Amistosos de ${dia} antes:`);
        r.antes.forEach((a) => console.log(linha(a)));
        if (r.recusa) {
          console.log(r.recusa);
          process.exitCode = 1;
          break;
        }
        console.log(`Depois${args.gravar ? '' : ' (SIMULAÇÃO: nada foi gravado)'}:`);
        r.depois.forEach((a) => console.log(linha(a)));
        break;
      }

      case 'ideias': {
        // Mural de ideias (ADR-0196): a coleta ignora esse Reels; aqui só se lê, nada é gravado.
        const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
        if (!process.env.IG_USER_ID || !token) throw new Error('Instagram não configurado (IG_USER_ID e token).');
        const ig = new Instagram({ userId: process.env.IG_USER_ID, token });
        const mural = await lerMuralDeIdeias(ig, { desde: new Date('2026-12-13T00:00:00Z'), contaDaLiga: (await ig.eu()).username });
        console.log(mural ? tabelaDoMural(mural) : 'Reels de ideias não encontrado.');
        if (!mural) process.exitCode = 1;
        break;
      }

      case 'comentarios': {
        // Comentários lidos e o que o leitor fez com cada um (sem @ de quem comentou).
        // Com --usuario, só os comentários dessa pessoa (e aí mostra o @).
        const de = process.env.USUARIO?.replace(/^@/, '').toLowerCase() || null;
        const r = await banco.query<{ ig_comment_id: string; username: string; texto: string; tipo: string | null; resultado: string | null; comentado_em: Date }>(
          `SELECT ig_comment_id, username, texto, tipo, resultado, comentado_em FROM comando WHERE ($1::text IS NULL OR lower(username) = $1) ORDER BY comentado_em DESC LIMIT 300`,
          [de],
        );
        for (const c of r.rows) console.log(`${new Date(c.comentado_em).toISOString().slice(5, 16)}  ${(c.resultado ?? '?').padEnd(15)} ${de ? `@${c.username} [${c.ig_comment_id}] ` : ''}${JSON.stringify(c.texto)}`);
        console.log(`${r.rows.length} comentário(s).`);
        break;
      }
      case 'tabela':
        await mostrarTabela(banco, (await temporadaAtual(banco)).id);
        break;
      case 'elencos':
        await mostrarElencos(banco);
        break;
      case 'status':
        await mostrarCalendario(banco);
        break;
      default:
        console.log('Comandos: temporada, inscricoes-de-teste, comentar, jogar, resumo, site, tabela, elencos, status (veja o topo de scripts/liga.ts)');
    }
  } finally {
    await banco.fechar();
  }
}

async function mostrarTabela(b: Banco, temporadaId: number): Promise<void> {
  console.log('\n   Time        P  J  V  E  D  SG');
  (await tabela(b, temporadaId)).forEach((l, i) =>
    console.log(
      `${String(i + 1).padStart(2)} ${nomeCurto(l.time).padEnd(10)} ${String(l.pontos).padStart(2)} ${String(l.jogos).padStart(2)} ${String(l.vitorias).padStart(2)} ${String(l.empates).padStart(2)} ${String(l.derrotas).padStart(2)} ${String(l.saldo).padStart(3)}`,
    ),
  );
}

async function mostrarElencos(b: Banco): Promise<void> {
  const linhas = (await b.query<{ time_id: TimeId; posicao: Posicao; n: string }>(`SELECT time_id, posicao, count(*) AS n FROM jogador WHERE NOT banido GROUP BY 1, 2`)).rows;
  console.log('\n   Time        GOL ZAG MEI ATA  total');
  for (const t of TIMES) {
    const de = (p: Posicao) => Number(linhas.find((l) => l.time_id === t && l.posicao === p)?.n ?? 0);
    const total = (['GOL', 'ZAG', 'MEI', 'ATA'] as const).reduce((s, p) => s + de(p), 0);
    console.log(`   ${nomeCurto(t).padEnd(10)} ${String(de('GOL')).padStart(3)} ${String(de('ZAG')).padStart(3)} ${String(de('MEI')).padStart(3)} ${String(de('ATA')).padStart(3)}  ${String(total).padStart(5)}`);
  }
}

async function mostrarCalendario(b: Banco): Promise<void> {
  const t = await temporadaAtual(b);
  const linhas = (
    await b.query<{ numero: number; data: string | Date; mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date; status: string; gols_mandante: number | null; gols_visitante: number | null }>(
      `SELECT r.numero, r.data, p.mandante_id, p.visitante_id, p.apito_inicial, p.status, p.gols_mandante, p.gols_visitante
       FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 ORDER BY p.apito_inicial`,
      [t.id],
    )
  ).rows;
  let atual = -1;
  for (const l of linhas) {
    if (l.numero !== atual) {
      atual = l.numero;
      console.log(`\nRodada ${l.numero} (${new Date(l.data).toISOString().slice(0, 10)})`);
    }
    const hora = (new Date(l.apito_inicial).getUTCHours() + 21) % 24;
    const placar = l.gols_mandante === null ? 'x' : `${l.gols_mandante} x ${l.gols_visitante}`;
    console.log(`  ${hora}h  ${nomeCurto(l.mandante_id).padStart(9)} ${placar.padEnd(5)} ${nomeCurto(l.visitante_id).padEnd(9)}  ${l.status}`);
  }
  console.log(`\n(hoje é ${hojeEmBrasilia()})`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

function linhaDoAfastado(a: PerfilDoTimeAfastado, gravado: boolean): string {
  const feito = a.acao === 'REMOVIDO' ? (gravado ? 'removido' : 'seria removido') : `${gravado ? 'banido' : 'seria banido'} (já jogou: o histórico fica, sai do Elenco)`;
  return `@${a.username} (${a.posicao} do ${a.time}, id ${a.id}): Perfil do Time, ${feito}.`;
}
