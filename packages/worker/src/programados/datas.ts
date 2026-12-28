/** Datas e listas por escrito, para as legendas dos Reels. */
import { FALA_DO_TIME, type TimeId } from '@liga/shared';

export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIA_MS = 86_400_000;

/** O instante no relógio de Brasília (UTC−3), para ler com os métodos UTC. */
export const emBrasilia = (ms: number): Date => new Date(ms - 3 * 3600_000);

/** "segunda, 30/11" e se é amanhã em relação ao post. */
export function diaEscrito(dia: string, publicarEm?: string): { texto: string; amanha: boolean } {
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  const meioDia = Date.UTC(a, m - 1, d, 12);
  const post = publicarEm ? emBrasilia(Date.parse(publicarEm)) : null;
  const amanha = post !== null && meioDia - Date.UTC(post.getUTCFullYear(), post.getUTCMonth(), post.getUTCDate(), 12) === DIA_MS;
  return { texto: `${DIAS[new Date(meioDia).getUTCDay()]!}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`, amanha };
}

/** A hora de `depois` em Brasília, se cair no mesmo dia que `antes` e mais tarde. */
export function horaNoMesmoDiaDepois(antes: number, depois: number): number | undefined {
  if (!Number.isFinite(antes) || !Number.isFinite(depois) || depois <= antes) return undefined;
  const mesmoDia = emBrasilia(depois).toISOString().slice(0, 10) === emBrasilia(antes).toISOString().slice(0, 10);
  return mesmoDia ? emBrasilia(depois).getUTCHours() : undefined;
}

/** "Onça, Tatu e Sagui". */
export const lista = (times: readonly TimeId[]): string => {
  const nomes = times.map((t) => FALA_DO_TIME[t].curto);
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : (nomes[0] ?? '');
};
