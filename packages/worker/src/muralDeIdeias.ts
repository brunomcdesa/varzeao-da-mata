import { MARCA_DO_MURAL_DE_IDEIAS } from '@liga/shared';
import type { ComentarioBruto, Instagram, Midia } from './instagram.js';

/** Uma ideia deixada nos comentários do Reels de ideias (ADR-0196). */
export interface IdeiaDoMural {
  usuario: string;
  texto: string;
  curtidas: number;
  quando: string;
  resposta: boolean;
}

export interface MuralDeIdeias {
  midia: Midia;
  ideias: IdeiaDoMural[];
}

/**
 * Lê os comentários do Reels de ideias (o post cuja legenda começa com a marca do mural), com
 * as respostas e as curtidas. Os comentários da própria conta da Liga ficam de fora. Só leitura.
 */
export async function lerMuralDeIdeias(
  ig: Pick<Instagram, 'midiasDesde' | 'comentariosCrus'>,
  o: { desde: Date; contaDaLiga?: string },
): Promise<MuralDeIdeias | null> {
  const midia = (await ig.midiasDesde(o.desde)).find((m) => m.caption?.startsWith(MARCA_DO_MURAL_DE_IDEIAS));
  if (!midia) return null;
  const brutos = await ig.comentariosCrus(midia.id);
  const respostas = new Set(brutos.flatMap((c) => c.replies?.data ?? []).map((c) => c.id));
  const liga = o.contaDaLiga?.toLowerCase();
  const ideias = brutos
    .map((c: ComentarioBruto) => ({
      usuario: c.from?.username ?? c.username ?? '?',
      texto: (c.text ?? '').trim(),
      curtidas: c.like_count ?? 0,
      quando: c.timestamp,
      resposta: respostas.has(c.id),
    }))
    .filter((i) => i.texto && i.usuario.toLowerCase() !== liga)
    .sort((a, b) => b.curtidas - a.curtidas || a.quando.localeCompare(b.quando));
  return { midia, ideias };
}

/** O mural como tabela em Markdown, no formato de `docs/ideias-da-comunidade.md`. */
export function tabelaDoMural(m: MuralDeIdeias): string {
  const celula = (s: string) => s.replace(/\s+/g, ' ').replace(/\|/g, '\\|');
  const linhas = m.ideias.map((i) => `| ${celula(i.texto)}${i.resposta ? ' (resposta)' : ''} | @${celula(i.usuario)} | ${i.curtidas} | nova |`);
  return [
    `Reels ${m.midia.permalink ?? m.midia.id} (${m.midia.timestamp.slice(0, 10)}): ${m.ideias.length} comentário(s).`,
    '',
    '| Ideia | Quem | Apoio (curtidas) | Status |',
    '|---|---|---|---|',
    ...linhas,
  ].join('\n');
}
