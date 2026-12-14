/**
 * Apoiador (ADR-0108 e ADR-0168, GLOSSARY: Apoio, Apoiador, Selo de Apoiador, Item de Apoiador).
 *
 * O apoio é só por Pix (ADR-0167, ADR-0168): cada Apoio aprovado conta na Temporada em que foi
 * aprovado e dá:
 * - o Selo de Apoiador na Carreira ("Apoiou na T3", com as Temporadas em que apoiou);
 * - o nome nos créditos do Resumo da Temporada;
 * - o Item de Apoiador, para quem somou R$ 30 em Apoios numa mesma Temporada (ADR-0169) (a partir da
 *   segunda fase da Loja).
 * A tabela `apoio` (do Apoia-se, que não seguiu) só é lida como histórico.
 * Nada disso mexe em OVR, Habilidade, Escalação, Transferência nem Moedas.
 */
import { ITEM_DE_APOIADOR } from '@liga/shared';
import type { Banco } from './banco.js';

/** Soma de Apoios numa mesma Temporada que dá o Item de Apoiador (R$ 30, ADR-0169). */
export const VALOR_DO_ITEM_CENTAVOS = 3000;

/** O @ como fica guardado: sem @, sem espaços, minúsculo. */
export const normalizarArroba = (u: string) => u.trim().replace(/^@+/, '').toLowerCase();

/** O Apoiador só vale a partir da T3: apoio de antes conta como da T3. */
export const PRIMEIRA_TEMPORADA_DO_APOIO = 3;

/**
 * A Temporada em que o apoio conta: a mais recente já criada (a da Pré-temporada, se ela já
 * existe), mas nunca antes da T3. Quem apoia durante a T2 aparece como Apoiador da T3.
 */
async function temporadaMaisRecente(b: Banco): Promise<number> {
  const n = (await b.query<{ numero: number | null }>(`SELECT max(numero) AS numero FROM temporada`)).rows[0]?.numero;
  if (n == null) throw new Error('Nenhuma Temporada criada.');
  return Math.max(n, PRIMEIRA_TEMPORADA_DO_APOIO);
}

/** A Temporada em que um apoio feito agora conta (ADR-0167). */
export const temporadaDoApoio = (b: Banco) => temporadaMaisRecente(b);

export interface ApoioPublico {
  /** Sempre falso desde o ADR-0168 (sem apoio mensal); fica para o site antigo. */
  ativo: boolean;
  /** Temporadas em que apoiou, em ordem (o Selo de quem parou diz "Apoiou na T3"). */
  temporadas: number[];
}

interface LinhaDeApoio {
  username: string;
  nivel: number;
  temporada_inicio: number;
  temporada_fim: number | null;
}
/**
 * Os Apoios aprovados (ADR-0167), como períodos de uma Temporada só, e os períodos antigos da
 * tabela `apoio` (Apoia-se), sempre como histórico.
 */
async function periodos(b: Banco): Promise<LinhaDeApoio[]> {
  const antigos = (await b.query<LinhaDeApoio>(`SELECT username, nivel, temporada_inicio, temporada_fim FROM apoio ORDER BY inicio, id`)).rows;
  const apoios = (
    await b.query<{ username: string; temporada: number }>(`SELECT username, temporada FROM apoio_avulso WHERE situacao = 'APROVADO' ORDER BY decidido_em, id`)
  ).rows.map((a) => ({ username: a.username, nivel: 0, temporada_inicio: a.temporada, temporada_fim: a.temporada }));
  return [...antigos, ...apoios];
}

/** Monta o Selo de cada @ a partir dos períodos (puro, para testar sem banco). */
export function selosDeApoiador(linhas: readonly LinhaDeApoio[], temporadaAtual: number): Map<string, ApoioPublico> {
  const selos = new Map<string, { ativo: boolean; temporadas: Set<number> }>();
  for (const l of linhas) {
    const s = selos.get(l.username) ?? { ativo: false, temporadas: new Set<number>() };
    const fim = l.temporada_fim ?? temporadaAtual;
    for (let n = l.temporada_inicio; n <= fim; n++) s.temporadas.add(n);
    selos.set(l.username, s);
  }
  return new Map([...selos].map(([u, s]) => [u, { ativo: s.ativo, temporadas: [...s.temporadas].sort((a, c) => a - c) }]));
}

/** O Selo de Apoiador de cada @ (minúsculo) que já apoiou. */
export async function apoiadores(b: Banco): Promise<Map<string, ApoioPublico>> {
  const linhas = await periodos(b);
  if (!linhas.length) return new Map();
  return selosDeApoiador(linhas, await temporadaMaisRecente(b));
}

/** Os @ que apoiaram em algum momento da Temporada, em ordem alfabética (créditos do Resumo). */
export async function creditosDaTemporada(b: Banco, numero: number): Promise<string[]> {
  const linhas = await periodos(b);
  if (!linhas.length) return [];
  const selos = selosDeApoiador(linhas, await temporadaMaisRecente(b));
  return [...selos].filter(([, s]) => s.temporadas.includes(numero)).map(([u]) => u).sort();
}

/**
 * O Jogador somou R$ 30 em Apoios aprovados numa mesma Temporada (ou teve o nível de R$ 15 no
 * Apoia-se antigo): é dono do Item de Apoiador, quando a fase abrir. Fica para sempre.
 */
export async function temItemDeApoiador(b: Banco, jogadorId: string): Promise<boolean> {
  const r = await b.query(
    `SELECT 1 FROM jogador j
      WHERE j.id = $1 AND (
        EXISTS (SELECT 1 FROM apoio a WHERE a.username = lower(j.username) AND a.nivel >= 15)
        OR EXISTS (SELECT 1 FROM apoio_avulso v WHERE v.username = lower(j.username) AND v.situacao = 'APROVADO'
                    GROUP BY v.temporada HAVING sum(v.valor_centavos) >= $2))`,
    [jogadorId, VALOR_DO_ITEM_CENTAVOS],
  );
  return r.rows.length > 0;
}

/** O código do Item de Apoiador, para quem é dono. */
export const CODIGO_DO_ITEM_DE_APOIADOR = ITEM_DE_APOIADOR.codigo;
