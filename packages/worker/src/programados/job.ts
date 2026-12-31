/**
 * Job `programados` (ADR-0051): grava e agenda os Reels Programados, os de data marcada
 * (REELS_PROGRAMADOS, no shared) e os da virada da Temporada (ADR-0226, pelo banco).
 * Retomável: a marca `programados/<id>` na agenda diz que já foi agendado, e a chave da agenda
 * (tipo + ref + horário) é a mesma em toda tentativa, então nunca publica duas vezes.
 */
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { programadosDaVez, REELS_PROGRAMADOS, type ReelsProgramado } from '@liga/shared';
import type { Banco } from '../banco.js';
import type { Instagram } from '../instagram.js';
import { gravarNaAgenda, type Agenda, type Armazenamento, type ItemDaAgenda } from '../nuvem.js';
import { programadoDoCatalogo, type ContextoDoReels } from './catalogo.js';
import { AindaNaoDa } from './numeros.js';
import { viradasNoBanco } from './virada.js';

/** Grava o vídeo de um Programado em `saida`. */
export type GravarProgramado = (id: string, o: ContextoDoReels, saida: string) => Promise<void>;

export interface ContextoDosProgramados {
  banco: Banco;
  armazenamento: Armazenamento;
  agenda: Agenda;
  ig: Instagram | null;
  gravar?: GravarProgramado;
  /** Padrão: os de data marcada e os da virada da Temporada. */
  lista?: readonly ReelsProgramado[];
  agora?: () => Date;
  log?: (m: string) => void;
}

const CAPA_EM_MS = 1500;
const marca = (id: string) => `programados/${id}`;

/** A gravação de verdade, pelo catálogo. */
export const gravarPeloCatalogo =
  (gravacao: typeof import('@liga/renderer/gravacao')): GravarProgramado =>
  async (id, o, saida) => {
    await programadoDoCatalogo(id).gravar(gravacao, o, saida);
  };

/** O primeiro dia da Temporada de que o Reels fala: o do banco ou, se ela ainda não nasceu, o previsto. */
async function estreiaDe(banco: Banco, id: string): Promise<string> {
  const { temporada, estreiaPrevista } = programadoDoCatalogo(id);
  const t = (await banco.query<{ inicio: string }>(`SELECT to_char(inicio, 'YYYY-MM-DD') AS inicio FROM temporada WHERE numero = $1`, [temporada])).rows[0];
  const estreia = t?.inicio ?? estreiaPrevista;
  if (!estreia) throw new AindaNaoDa(`A Temporada ${temporada} ainda não nasceu.`);
  return estreia;
}

/** Grava, sobe e agenda os Programados da vez. Devolve os ids agendados nesta rodada. */
export async function jobProgramados(c: ContextoDosProgramados): Promise<string[]> {
  const log = c.log ?? ((m: string) => console.log(m));
  const agora = c.agora ? c.agora() : new Date();
  const feitos: string[] = [];
  const daVez = programadosDaVez(agora, c.lista ?? [...REELS_PROGRAMADOS, ...(await viradasNoBanco(c.banco))]);
  if (!daVez.length) log('programados: nada a fazer agora.');
  for (const p of daVez) {
    if (await c.agenda.ler(marca(p.id))) {
      log(`${p.id}: já agendado.`);
      continue;
    }
    if (!c.ig) {
      log(`${p.id}: sem Instagram configurado, não agendou.`);
      continue;
    }
    if (!c.gravar) throw new Error('programados: falta a gravação');
    try {
      const publicarEm = await agendarProgramado({ ...c, ig: c.ig, gravar: c.gravar }, p, agora, log);
      feitos.push(p.id);
      log(`${p.id}: agendado para ${publicarEm}.`);
    } catch (e) {
      // Antes da hora, ainda há outra tentativa: espera calado. Depois dela, falha para o dono ver.
      if (!(e instanceof AindaNaoDa) || agora.getTime() >= Date.parse(p.publicarEm)) throw e;
      log(`${p.id}: ${e.message} Tenta de novo na próxima.`);
    }
  }
  return feitos;
}

type ContextoCompleto = ContextoDosProgramados & { ig: Instagram; gravar: GravarProgramado };

/** Grava o vídeo, cria o container e põe na agenda da borda. Devolve quando sai. */
async function agendarProgramado(c: ContextoCompleto, p: ReelsProgramado, agora: Date, log: (m: string) => void): Promise<string> {
  const contexto: ContextoDoReels = { banco: c.banco, id: p.id, estreia: await estreiaDe(c.banco, p.id), publicarEm: p.publicarEm, agora };
  const pasta = await mkdtemp(join(tmpdir(), 'varzea-programado-'));
  try {
    const saida = join(pasta, `${p.id}.mp4`);
    log(`${p.id}: gravando (estreia ${contexto.estreia})...`);
    await c.gravar(p.id, contexto, saida);
    const chave = `videos/${p.id}-${randomUUID()}.mp4`;
    await c.armazenamento.enviar('publico', chave, new Uint8Array(await readFile(saida)), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
    const container = await c.ig.criarReels({ videoUrl: c.armazenamento.urlPublica(chave), legenda: await programadoDoCatalogo(p.id).legenda(contexto), capaEmMs: programadoDoCatalogo(p.id).capaEmMs ?? CAPA_EM_MS });
    await c.ig.esperarContainer(container);
    // Atrasado (a reserva rodou depois do horário): publica no próximo minuto.
    const publicarEm = new Date(Math.max(Date.parse(p.publicarEm), agora.getTime() + 60_000)).toISOString();
    const item: ItemDaAgenda = { tipo: 'APRESENTACAO', ref: p.ref, containerId: container, publicarEm };
    await gravarNaAgenda(c.agenda, item);
    await c.agenda.gravar(marca(p.id), { agendadoEm: agora.toISOString(), publicarEm });
    return publicarEm;
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}
