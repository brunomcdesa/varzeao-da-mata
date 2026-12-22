import type { Visao3D } from '@liga/renderer/visao3d';

/** Baixa o `visao3d.js` do mesmo deploy (o `?v=` do app.js vai junto). */
export async function carregarVisao3d(): Promise<typeof Visao3D> {
  const endereco = new URL('visao3d.js', import.meta.url);
  endereco.search = new URL(import.meta.url).search;
  return ((await import(endereco.href)) as { Visao3D: typeof Visao3D }).Visao3D;
}
