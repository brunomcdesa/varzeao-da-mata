/**
 * Apoio (ADR-0154 e ADR-0155, GLOSSARY: Apoio): Pix de qualquer valor, pela página Apoie. Quem paga avisa no site (@, valor e nome do pagador); o aviso fica pendente no Painel
 * do Dono até o dono conferir no extrato e aprovar ou recusar. Sem decisão, expira em 7 dias.
 *
 * Aprovado, dá o Selo de Apoiador ("Apoiou na T3") e o nome nos créditos do Resumo da
 * Temporada; quem soma R$ 15 numa Temporada ganha o Item de Apoiador. Nunca mexe em OVR,
 * Habilidade, Escalação, Transferência nem Moedas (ADR-0108). O Pix que chega sem aviso o dono
 * registra pelo workflow apoiador (`registrarApoioManual`).
 *
 * O nome do pagador só serve para conferir: é apagado quando o aviso é decidido ou expira.
 */
import type { Banco } from './banco.js';
import { normalizarArroba, temporadaDoApoio } from './apoiador.js';
import { avisarPessoas } from './avisosPessoais.js';

/** Quanto tempo o aviso espera a conferência do dono. */
export const VALIDADE_DO_AVISO_MS = 7 * 24 * 60 * 60_000;
/** Teto de um aviso (R$ 10 mil), só para barrar valor digitado errado. */
export const VALOR_MAXIMO_CENTAVOS = 1_000_000;
/** Avisos pendentes por @ ao mesmo tempo, para ninguém encher o Painel. */
export const PENDENTES_POR_ARROBA = 3;

export interface AvisoDeApoio {
  username: string;
  valorCentavos: number;
  nomePagador: string;
}

/** Confere o aviso como chegou do site. Devolve o aviso limpo ou a mensagem do erro. */
export function validarAviso(bruto: { username?: unknown; valorCentavos?: unknown; nomePagador?: unknown }): { ok: true; aviso: AvisoDeApoio } | { ok: false; mensagem: string } {
  const username = normalizarArroba(String(bruto.username ?? ''));
  if (!/^[a-z0-9._]{1,30}$/.test(username)) return { ok: false, mensagem: 'Confira o @ do Instagram.' };
  const valor = Number(bruto.valorCentavos);
  if (!Number.isInteger(valor) || valor <= 0) return { ok: false, mensagem: 'Informe o valor do Pix.' };
  if (valor > VALOR_MAXIMO_CENTAVOS) return { ok: false, mensagem: 'Valor alto demais: confira o valor do Pix.' };
  const nomePagador = String(bruto.nomePagador ?? '').trim().replace(/\s+/g, ' ');
  if (nomePagador.length < 2 || nomePagador.length > 60) return { ok: false, mensagem: 'Informe o nome que aparece no Pix (primeiro nome e inicial bastam).' };
  return { ok: true, aviso: { username, valorCentavos: valor, nomePagador } };
}

/** Marca como expirados (e apaga o nome) os avisos com mais de 7 dias sem decisão. */
export async function expirarAvisos(b: Banco, agora: Date): Promise<number> {
  const limite = new Date(agora.getTime() - VALIDADE_DO_AVISO_MS).toISOString();
  const r = await b.query<{ id: string }>(
    `UPDATE apoio_avulso SET situacao = 'EXPIRADO', nome_pagador = NULL, decidido_em = $2
      WHERE situacao = 'PENDENTE' AND avisado_em < $1 RETURNING id::text AS id`,
    [limite, agora.toISOString()],
  );
  return r.rows.length;
}

/** Guarda o aviso que veio da página Apoie. */
export async function avisarApoio(b: Banco, bruto: Parameters<typeof validarAviso>[0], agora: Date): Promise<{ ok: boolean; mensagem: string }> {
  const v = validarAviso(bruto);
  if (!v.ok) return v;
  const { username, valorCentavos, nomePagador } = v.aviso;
  await expirarAvisos(b, agora);
  const pendentes = (await b.query<{ n: number }>(`SELECT count(*)::int AS n FROM apoio_avulso WHERE username = $1 AND situacao = 'PENDENTE'`, [username])).rows[0]?.n ?? 0;
  if (pendentes >= PENDENTES_POR_ARROBA) return { ok: false, mensagem: 'Já tem aviso esperando conferência para esse @. Aguarde a conferência.' };
  await b.query(`INSERT INTO apoio_avulso (username, valor_centavos, nome_pagador, avisado_em) VALUES ($1, $2, $3, $4)`, [username, valorCentavos, nomePagador, agora.toISOString()]);
  return { ok: true, mensagem: 'Valeu! O aviso chegou. Depois da conferência, o apoio aparece na Carreira e nos créditos da Temporada.' };
}

export interface AvisoPendente {
  id: number;
  username: string;
  valorCentavos: number;
  nomePagador: string;
  avisadoEm: string;
  /** O @ joga na Liga (só quem joga ganha o Selo; os outros ficam só nos créditos). */
  jogador: boolean;
}

/** Avisos esperando conferência, do mais antigo ao mais novo (já sem os expirados). */
export async function avisosPendentes(b: Banco, agora: Date): Promise<AvisoPendente[]> {
  await expirarAvisos(b, agora);
  const r = await b.query<{ id: string; username: string; valor_centavos: number; nome_pagador: string; avisado_em: string | Date; jogador: boolean }>(
    `SELECT a.id::text AS id, a.username, a.valor_centavos, a.nome_pagador, a.avisado_em,
            EXISTS (SELECT 1 FROM jogador j WHERE lower(j.username) = a.username AND NOT j.banido) AS jogador
       FROM apoio_avulso a WHERE a.situacao = 'PENDENTE' ORDER BY a.avisado_em, a.id`,
  );
  return r.rows.map((l) => ({
    id: Number(l.id),
    username: l.username,
    valorCentavos: l.valor_centavos,
    nomePagador: l.nome_pagador,
    avisadoEm: new Date(l.avisado_em).toISOString(),
    jogador: l.jogador,
  }));
}

/** Aprova (conferido no extrato) ou recusa um aviso pendente. Devolve se mudou algo. */
export async function decidirApoioAvulso(b: Banco, id: number, decisao: 'APROVADO' | 'RECUSADO', agora: Date): Promise<boolean> {
  await expirarAvisos(b, agora);
  const temporada = decisao === 'APROVADO' ? await temporadaDoApoio(b) : null;
  const r = await b.query<{ username: string }>(
    `UPDATE apoio_avulso SET situacao = $2, nome_pagador = NULL, decidido_em = $3, temporada = $4
      WHERE id = $1 AND situacao = 'PENDENTE' RETURNING username`,
    [id, decisao, agora.toISOString(), temporada],
  );
  const username = r.rows[0]?.username;
  if (!username) return false;
  if (decisao === 'APROVADO') await agradecer(b, username, temporada!);
  return true;
}

async function agradecer(b: Banco, username: string, temporada: number): Promise<void> {
  const jogador = (await b.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE lower(username) = $1 AND NOT banido`, [username])).rows[0];
  if (!jogador) return;
  await avisarPessoas(b, [jogador.id], {
    tipo: 'APOIO',
    titulo: 'Valeu pelo apoio!',
    corpo: `Seu Pix foi conferido: o Selo de Apoiador já está na sua Carreira e seu @ entra nos créditos da T${temporada}.`,
    url: `#/jogador/${jogador.id}`,
  });
}

export interface ResultadoManual {
  username: string;
  valorCentavos: number;
  /** O @ joga na Liga (só quem joga ganha o Selo; os outros ficam só nos créditos). */
  jogador: boolean;
  temporada: number;
  gravado: boolean;
}

/**
 * Workflow apoiador (ADR-0155): registra já aprovado um Pix que o dono achou no extrato sem
 * aviso no site (a pessoa mandou o @ pela DM, por exemplo). Sem `gravar`, só diz o que faria.
 */
export async function registrarApoioManual(b: Banco, o: { username: string; valorCentavos: number; agora: Date; gravar: boolean }): Promise<ResultadoManual> {
  const v = validarAviso({ username: o.username, valorCentavos: o.valorCentavos, nomePagador: 'manual' });
  if (!v.ok) throw new Error(v.mensagem);
  const { username, valorCentavos } = v.aviso;
  const jogador = (await b.query(`SELECT 1 FROM jogador WHERE lower(username) = $1 AND NOT banido`, [username])).rows.length > 0;
  const temporada = await temporadaDoApoio(b);
  if (!o.gravar) return { username, valorCentavos, jogador, temporada, gravado: false };
  const quando = o.agora.toISOString();
  await b.query(
    `INSERT INTO apoio_avulso (username, valor_centavos, nome_pagador, avisado_em, situacao, decidido_em, temporada) VALUES ($1, $2, NULL, $3, 'APROVADO', $3, $4)`,
    [username, valorCentavos, quando, temporada],
  );
  await agradecer(b, username, temporada);
  return { username, valorCentavos, jogador, temporada, gravado: true };
}
