/**
 * Cloudflare: R2 (arquivos) e KV (agenda de publicações e o token do Instagram para o
 * worker na borda). Cada um tem uma versão local, usada nos testes e no `pnpm liga`.
 *
 * R2 público: vídeos (nome aleatório, para ninguém achar antes da hora) e os JSON do site.
 * R2 privado: a Partida completa (com lances), que a borda só entrega depois do Apito.
 */
import { AwsClient } from 'aws4fetch';

export type Bucket = 'publico' | 'privado';

export interface Armazenamento {
  enviar(bucket: Bucket, chave: string, corpo: Uint8Array | string, o?: { tipo?: string; cache?: string }): Promise<void>;
  /** URL pública de um arquivo do bucket público. */
  urlPublica(chave: string): string;
}

export interface Agenda {
  /** `validadeS`: o KV apaga sozinho depois desse tempo (mínimo de 60 s na Cloudflare). */
  gravar(chave: string, valor: unknown, o?: { validadeS?: number }): Promise<void>;
  ler<T>(chave: string): Promise<T | null>;
  listar(prefixo: string): Promise<string[]>;
  /** Chaves com os metadados que a borda grava junto (o voto do site vai neles). */
  listarComMetadados<M>(prefixo: string): Promise<{ nome: string; metadados: M | null }[]>;
  apagar(chave: string): Promise<void>;
}

const TIPOS: Record<string, string> = { json: 'application/json', mp4: 'video/mp4', png: 'image/png', html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css' };
export const tipoDe = (chave: string) => TIPOS[chave.split('.').pop() ?? ''] ?? 'application/octet-stream';

export interface ConfigR2 {
  contaId: string;
  chaveId: string;
  segredo: string;
  bucketPublico: string;
  bucketPrivado: string;
  /** Domínio público do bucket público (r2.dev ou domínio próprio). */
  urlPublica: string;
  fetch?: typeof fetch;
  /** Espera entre as tentativas de envio (nos testes, sem esperar de verdade). */
  dormir?: (ms: number) => Promise<void>;
}

/**
 * Espera antes de cada nova tentativa de envio ao R2. Um 503 da Cloudflare costuma passar em
 * segundos; sem repetir, a narração do Ao Vivo de 20/11 (Partida 44) se perdeu por um 503 só.
 */
export const ESPERAS_DO_ENVIO_MS = [2_000, 8_000] as const;

export class R2 implements Armazenamento {
  private readonly aws: AwsClient;
  constructor(private readonly c: ConfigR2) {
    this.aws = new AwsClient({ accessKeyId: c.chaveId, secretAccessKey: c.segredo, service: 's3', region: 'auto' });
  }
  async enviar(bucket: Bucket, chave: string, corpo: Uint8Array | string, o: { tipo?: string; cache?: string } = {}): Promise<void> {
    const nome = bucket === 'publico' ? this.c.bucketPublico : this.c.bucketPrivado;
    const url = `https://${this.c.contaId}.r2.cloudflarestorage.com/${nome}/${chave.split('/').map(encodeURIComponent).join('/')}`;
    const dormir = this.c.dormir ?? ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)));
    let ultimoErro: Error | null = null;
    // Instabilidade (5xx, 429 ou falha de rede) tenta de novo; recusa (4xx) não adianta repetir.
    for (let tentativa = 0; tentativa <= ESPERAS_DO_ENVIO_MS.length; tentativa++) {
      if (tentativa > 0) await dormir(ESPERAS_DO_ENVIO_MS[tentativa - 1]!);
      const pedido = await this.aws.sign(url, {
        method: 'PUT',
        body: corpo as BodyInit,
        headers: { 'content-type': o.tipo ?? tipoDe(chave), ...(o.cache ? { 'cache-control': o.cache } : {}) },
      });
      let r: Response;
      try {
        r = await (this.c.fetch ?? fetch)(pedido);
      } catch (e) {
        ultimoErro = new Error(`R2 sem resposta ao enviar ${nome}/${chave}: ${(e as Error).message}`);
        continue;
      }
      if (r.ok) return;
      ultimoErro = new Error(`R2 ${r.status} ao enviar ${nome}/${chave}: ${(await r.text()).slice(0, 300)}`);
      if (r.status < 500 && r.status !== 429) break;
    }
    throw ultimoErro!;
  }
  urlPublica(chave: string): string {
    return `${this.c.urlPublica.replace(/\/$/, '')}/${chave}`;
  }
}

export interface ConfigKV {
  contaId: string;
  namespaceId: string;
  token: string;
  fetch?: typeof fetch;
  /** Espera entre as tentativas (nos testes, sem esperar de verdade). */
  dormir?: (ms: number) => Promise<void>;
}

/** Chamadas ao KV ao mesmo tempo (ADR-0136): uma rajada de ~70 leituras levou um 401 da API. */
export const KV_EM_PARALELO = 6;

/**
 * Respostas do KV que passam se repetir: 5xx, 429 e o 401 "Authentication error" (código 10000)
 * que a API da Cloudflare devolve numa rajada mesmo com o token certo (job partida de 01/12).
 */
const kvRepete = (status: number) => status >= 500 || status === 429 || status === 401;

export class KV implements Agenda {
  private ativas = 0;
  private readonly fila: (() => void)[] = [];
  constructor(private readonly c: ConfigKV) {}
  private url(resto: string): string {
    return `https://api.cloudflare.com/client/v4/accounts/${this.c.contaId}/storage/kv/namespaces/${this.c.namespaceId}/${resto}`;
  }
  private async vaga(): Promise<void> {
    if (this.ativas < KV_EM_PARALELO) {
      this.ativas++;
      return;
    }
    await new Promise<void>((ok) => this.fila.push(ok));
  }
  private soltar(): void {
    const proxima = this.fila.shift();
    if (proxima) proxima();
    else this.ativas--;
  }
  private async chamar(url: string, init: RequestInit = {}): Promise<Response> {
    const dormir = this.c.dormir ?? ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)));
    await this.vaga();
    try {
      for (let tentativa = 0; ; tentativa++) {
        const ultima = tentativa >= ESPERAS_DO_ENVIO_MS.length;
        let r: Response;
        try {
          r = await (this.c.fetch ?? fetch)(url, { ...init, headers: { authorization: `Bearer ${this.c.token}`, ...(init.headers ?? {}) } });
        } catch (e) {
          if (ultima) throw e;
          await dormir(ESPERAS_DO_ENVIO_MS[tentativa]!);
          continue;
        }
        if (r.ok || r.status === 404) return r;
        if (ultima || !kvRepete(r.status)) throw new Error(`KV ${r.status}: ${(await r.text()).slice(0, 300)}`);
        await dormir(ESPERAS_DO_ENVIO_MS[tentativa]!);
      }
    } finally {
      this.soltar();
    }
  }
  async gravar(chave: string, valor: unknown, o: { validadeS?: number } = {}): Promise<void> {
    const ttl = o.validadeS ? `?expiration_ttl=${Math.max(60, Math.round(o.validadeS))}` : '';
    await this.chamar(this.url(`values/${encodeURIComponent(chave)}${ttl}`), { method: 'PUT', body: JSON.stringify(valor), headers: { 'content-type': 'application/json' } });
  }
  async ler<T>(chave: string): Promise<T | null> {
    const r = await this.chamar(this.url(`values/${encodeURIComponent(chave)}`));
    return r.status === 404 ? null : ((await r.json()) as T);
  }
  async listar(prefixo: string): Promise<string[]> {
    return (await this.listarComMetadados(prefixo)).map((k) => k.nome);
  }
  async listarComMetadados<M>(prefixo: string): Promise<{ nome: string; metadados: M | null }[]> {
    const chaves: { nome: string; metadados: M | null }[] = [];
    let cursor = '';
    do {
      const r = await this.chamar(this.url(`keys?prefix=${encodeURIComponent(prefixo)}&limit=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`));
      const j = (await r.json()) as { result: { name: string; metadata?: M }[]; result_info?: { cursor?: string } };
      chaves.push(...j.result.map((k) => ({ nome: k.name, metadados: k.metadata ?? null })));
      cursor = j.result_info?.cursor ?? '';
    } while (cursor);
    return chaves;
  }
  async apagar(chave: string): Promise<void> {
    await this.chamar(this.url(`values/${encodeURIComponent(chave)}`), { method: 'DELETE' });
  }
}

/** Grava numa pasta (pasta/publico, pasta/privado): para rodar tudo sem nuvem. */
export class PastaLocal implements Armazenamento {
  constructor(private readonly pasta: string) {}
  async enviar(bucket: Bucket, chave: string, corpo: Uint8Array | string): Promise<void> {
    const { mkdir, writeFile } = await import('node:fs/promises');
    const { dirname, join } = await import('node:path');
    const destino = join(this.pasta, bucket, chave);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, corpo);
  }
  urlPublica(chave: string): string {
    return `file://${this.pasta}/publico/${chave}`;
  }
}

export class AgendaNaMemoria implements Agenda {
  readonly itens = new Map<string, string>();
  readonly metadados = new Map<string, unknown>();
  async listarComMetadados<M>(prefixo: string): Promise<{ nome: string; metadados: M | null }[]> {
    return (await this.listar(prefixo)).map((nome) => ({ nome, metadados: (this.metadados.get(nome) as M | undefined) ?? null }));
  }
  /** Validade de cada chave gravada com `validadeS` (para os testes conferirem). */
  readonly validades = new Map<string, number>();
  async gravar(chave: string, valor: unknown, o: { validadeS?: number } = {}): Promise<void> {
    this.itens.set(chave, JSON.stringify(valor));
    if (o.validadeS) this.validades.set(chave, o.validadeS);
  }
  async ler<T>(chave: string): Promise<T | null> {
    const v = this.itens.get(chave);
    return v === undefined ? null : (JSON.parse(v) as T);
  }
  async listar(prefixo: string): Promise<string[]> {
    return [...this.itens.keys()].filter((k) => k.startsWith(prefixo)).sort();
  }
  async apagar(chave: string): Promise<void> {
    this.itens.delete(chave);
    this.metadados.delete(chave);
  }
}

/** Configuração a partir do ambiente; null quando faltar algo (aí o job roda local). */
export function nuvemDoAmbiente(env = process.env): { armazenamento: R2; agenda: KV } | null {
  const precisa = ['CF_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_PUBLICO', 'R2_BUCKET_PRIVADO', 'R2_URL_PUBLICA', 'CF_API_TOKEN', 'CF_KV_NAMESPACE_ID'];
  if (precisa.some((k) => !env[k])) return null;
  return {
    armazenamento: new R2({
      contaId: env.CF_ACCOUNT_ID!,
      chaveId: env.R2_ACCESS_KEY_ID!,
      segredo: env.R2_SECRET_ACCESS_KEY!,
      bucketPublico: env.R2_BUCKET_PUBLICO!,
      bucketPrivado: env.R2_BUCKET_PRIVADO!,
      urlPublica: env.R2_URL_PUBLICA!,
    }),
    agenda: new KV({ contaId: env.CF_ACCOUNT_ID!, namespaceId: env.CF_KV_NAMESPACE_ID!, token: env.CF_API_TOKEN! }),
  };
}

/** Formato de um item da agenda (lido pelo worker na borda). */
export interface ItemDaAgenda {
  tipo: 'PARTIDA' | 'RESUMO' | 'CRAQUE' | 'APRESENTACAO' | 'AGRADECIMENTO';
  /** partidaId, rodadaId ou temporadaId (CRAQUE e APRESENTACAO). */
  ref: number;
  containerId: string;
  publicarEm: string;
  publicadoEm?: string;
  mediaId?: string;
}

/** Chave ordenável por horário: agenda/2026-11-07T15:06:00.000Z/partida-1 */
export const chaveDaAgenda = (i: Pick<ItemDaAgenda, 'tipo' | 'ref' | 'publicarEm'>) => `agenda/${i.publicarEm}/${i.tipo.toLowerCase()}-${i.ref}`;
export const CHAVE_TOKEN = 'ig/token';
/** Horário do próximo item pendente; o worker da borda só lista a agenda quando ele vence. */
export const CHAVE_PROXIMA = 'agenda-proxima';

/** Grava o item e adianta a "próxima" se ele vier antes. */
export async function gravarNaAgenda(agenda: Agenda, item: ItemDaAgenda): Promise<void> {
  await agenda.gravar(chaveDaAgenda(item), item);
  const atual = await agenda.ler<{ em: string }>(CHAVE_PROXIMA);
  if (!atual || Date.parse(item.publicarEm) < Date.parse(atual.em)) await agenda.gravar(CHAVE_PROXIMA, { em: item.publicarEm });
}
